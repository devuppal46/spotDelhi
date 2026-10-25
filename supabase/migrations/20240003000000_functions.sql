-- ============================================================
-- Migration 3: RPC Functions
-- ============================================================
-- All functions are SECURITY DEFINER so they bypass RLS for writes.
-- search_path = public, extensions so PostGIS names resolve unambiguously.
-- All PostGIS types and functions are also schema-qualified (extensions.*)
-- for defence-in-depth — they must resolve at function-creation time too.
-- REVOKE from public/anon, GRANT to authenticated only.
-- ============================================================

-- ============================================================
-- Shared return type  (event row + computed fields)
-- ============================================================
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'event_row') THEN
    CREATE TYPE public.event_row AS (
      id             uuid,
      host_id        uuid,
      host_name      text,
      title          text,
      description    text,
      category       public.event_category,
      starts_at      timestamptz,
      lat            double precision,
      lng            double precision,
      location_name  text,
      capacity       integer,
      status         public.event_status,
      created_at     timestamptz,
      distance_km    double precision,
      attendee_count integer,
      spots_left     integer,
      joined_by_me   boolean,
      hosted_by_me   boolean
    );
  END IF;
END
$$;

-- ============================================================
-- Internal helper: build event_row from a set of event ids
-- ============================================================
CREATE OR REPLACE FUNCTION public._build_event_rows(
  p_event_ids  uuid[],
  p_caller_id  uuid,
  p_lat        double precision DEFAULT NULL,
  p_lng        double precision DEFAULT NULL
)
RETURNS SETOF public.event_row
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, extensions
AS $$
  SELECT
    e.id,
    e.host_id,
    p.display_name                                                AS host_name,
    e.title,
    e.description,
    e.category,
    e.starts_at,
    e.lat,
    e.lng,
    e.location_name,
    e.capacity,
    e.status,
    e.created_at,
    CASE
      WHEN p_lat IS NOT NULL AND p_lng IS NOT NULL
        THEN ROUND(
          (extensions.ST_Distance(
            e.location,
            extensions.ST_SetSRID(extensions.ST_MakePoint(p_lng, p_lat), 4326)::extensions.geography
          ) / 1000.0)::numeric, 2
        )::double precision
      ELSE NULL
    END                                                           AS distance_km,
    COUNT(a.user_id)::integer                                     AS attendee_count,
    GREATEST(0, e.capacity - COUNT(a.user_id)::integer)           AS spots_left,
    COALESCE(BOOL_OR(a.user_id = p_caller_id), false)             AS joined_by_me,
    (e.host_id = p_caller_id)                                     AS hosted_by_me
  FROM public.events e
  JOIN public.profiles p ON p.id = e.host_id
  LEFT JOIN public.attendance a ON a.event_id = e.id
  WHERE e.id = ANY(p_event_ids)
  GROUP BY e.id, p.display_name, p_lat, p_lng, p_caller_id
$$;

-- ============================================================
-- create_event
-- ============================================================
CREATE OR REPLACE FUNCTION public.create_event(
  p_title         text,
  p_description   text,
  p_category      public.event_category,
  p_starts_at     timestamptz,
  p_lat           double precision,
  p_lng           double precision,
  p_location_name text,
  p_capacity      integer
)
RETURNS public.event_row
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_caller_id  uuid := auth.uid();
  v_title      text := trim(p_title);
  v_desc       text := trim(p_description);
  v_loc_name   text := trim(p_location_name);
  v_event_id   uuid;
  v_rate_count integer;
BEGIN
  -- Validate title
  IF char_length(v_title) < 1 OR char_length(v_title) > 80 THEN
    RAISE EXCEPTION 'Title must be 1–80 characters.';
  END IF;

  -- Validate description
  IF char_length(v_desc) > 2000 THEN
    RAISE EXCEPTION 'Description is too long.';
  END IF;

  -- Validate location name
  IF char_length(v_loc_name) < 1 OR char_length(v_loc_name) > 120 THEN
    RAISE EXCEPTION 'Add a place name (up to 120 characters).';
  END IF;

  -- Validate capacity
  IF p_capacity < 2 OR p_capacity > 500 THEN
    RAISE EXCEPTION 'Capacity must be between 2 and 500.';
  END IF;

  -- Validate starts_at is in future
  IF p_starts_at <= now() THEN
    RAISE EXCEPTION 'The event must start in the future.';
  END IF;

  -- Validate lat/lng
  IF p_lat < -90 OR p_lat > 90 OR p_lng < -180 OR p_lng > 180 THEN
    RAISE EXCEPTION 'Invalid location.';
  END IF;

  -- Rate limit: max 5 events created per user in last 24 hours
  SELECT COUNT(*) INTO v_rate_count
  FROM public.events
  WHERE host_id = v_caller_id
    AND created_at >= now() - INTERVAL '24 hours';

  IF v_rate_count >= 5 THEN
    RAISE EXCEPTION 'You can only create 5 events per 24 hours.';
  END IF;

  INSERT INTO public.events (
    host_id, title, description, category,
    starts_at, location, location_name, capacity
  )
  VALUES (
    v_caller_id, v_title, v_desc, p_category,
    p_starts_at,
    extensions.ST_SetSRID(extensions.ST_MakePoint(p_lng, p_lat), 4326)::extensions.geography,
    v_loc_name, p_capacity
  )
  RETURNING id INTO v_event_id;

  RETURN (SELECT r FROM public._build_event_rows(ARRAY[v_event_id], v_caller_id) r);
END;
$$;

REVOKE EXECUTE ON FUNCTION public.create_event(text, text, public.event_category, timestamptz, double precision, double precision, text, integer) FROM PUBLIC, anon;
GRANT  EXECUTE ON FUNCTION public.create_event(text, text, public.event_category, timestamptz, double precision, double precision, text, integer) TO authenticated;

-- ============================================================
-- get_nearby_events
-- ============================================================
CREATE OR REPLACE FUNCTION public.get_nearby_events(
  p_lat       double precision,
  p_lng       double precision,
  p_radius_km double precision,
  p_category  public.event_category DEFAULT NULL,
  p_limit     integer               DEFAULT 20,
  p_offset    integer               DEFAULT 0
)
RETURNS SETOF public.event_row
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_caller_id uuid             := auth.uid();
  v_radius_km double precision := GREATEST(0.5, LEAST(50.0, p_radius_km));
  v_limit     integer          := LEAST(50, GREATEST(1, p_limit));
  v_center    extensions.geography;
  v_event_ids uuid[];
BEGIN
  v_center := extensions.ST_SetSRID(extensions.ST_MakePoint(p_lng, p_lat), 4326)::extensions.geography;

  SELECT ARRAY_AGG(e.id ORDER BY e.starts_at ASC)
  INTO v_event_ids
  FROM public.events e
  WHERE e.status = 'open'
    AND e.starts_at > now()
    AND extensions.ST_DWithin(e.location, v_center, v_radius_km * 1000.0)
    AND (p_category IS NULL OR e.category = p_category)
  LIMIT  v_limit
  OFFSET p_offset;

  RETURN QUERY
    SELECT r.*
    FROM public._build_event_rows(COALESCE(v_event_ids, ARRAY[]::uuid[]), v_caller_id, p_lat, p_lng) r
    ORDER BY r.starts_at ASC;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.get_nearby_events(double precision, double precision, double precision, public.event_category, integer, integer) FROM PUBLIC, anon;
GRANT  EXECUTE ON FUNCTION public.get_nearby_events(double precision, double precision, double precision, public.event_category, integer, integer) TO authenticated;

-- ============================================================
-- get_event
-- ============================================================
CREATE OR REPLACE FUNCTION public.get_event(
  p_id  uuid,
  p_lat double precision DEFAULT NULL,
  p_lng double precision DEFAULT NULL
)
RETURNS public.event_row
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_caller_id uuid := auth.uid();
  v_result    public.event_row;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.events WHERE id = p_id) THEN
    RAISE EXCEPTION 'Event not found.';
  END IF;

  SELECT r.* INTO v_result
  FROM public._build_event_rows(ARRAY[p_id], v_caller_id, p_lat, p_lng) r;

  RETURN v_result;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.get_event(uuid, double precision, double precision) FROM PUBLIC, anon;
GRANT  EXECUTE ON FUNCTION public.get_event(uuid, double precision, double precision) TO authenticated;

-- ============================================================
-- join_event
-- ============================================================
CREATE OR REPLACE FUNCTION public.join_event(p_event_id uuid)
RETURNS public.event_row
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_caller_id      uuid := auth.uid();
  v_event          public.events%ROWTYPE;
  v_attendee_count integer;
BEGIN
  -- Lock the event row to serialise concurrent joins
  SELECT * INTO v_event
  FROM public.events
  WHERE id = p_event_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Event not found.';
  END IF;

  IF v_event.status = 'cancelled' THEN
    RAISE EXCEPTION 'This event has been cancelled.';
  END IF;

  IF v_event.starts_at <= now() THEN
    RAISE EXCEPTION 'This event has already started.';
  END IF;

  IF v_event.host_id = v_caller_id THEN
    RAISE EXCEPTION 'You''re hosting this event.';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.attendance
    WHERE event_id = p_event_id AND user_id = v_caller_id
  ) THEN
    RAISE EXCEPTION 'You''ve already joined this event.';
  END IF;

  SELECT COUNT(*) INTO v_attendee_count
  FROM public.attendance
  WHERE event_id = p_event_id;

  IF v_attendee_count >= v_event.capacity THEN
    RAISE EXCEPTION 'Sorry, this event is full.';
  END IF;

  INSERT INTO public.attendance (event_id, user_id)
  VALUES (p_event_id, v_caller_id);

  RETURN (SELECT r FROM public._build_event_rows(ARRAY[p_event_id], v_caller_id) r);
END;
$$;

REVOKE EXECUTE ON FUNCTION public.join_event(uuid) FROM PUBLIC, anon;
GRANT  EXECUTE ON FUNCTION public.join_event(uuid) TO authenticated;

-- ============================================================
-- leave_event
-- ============================================================
CREATE OR REPLACE FUNCTION public.leave_event(p_event_id uuid)
RETURNS public.event_row
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_caller_id uuid := auth.uid();
  v_event     public.events%ROWTYPE;
  v_deleted   integer;
BEGIN
  SELECT * INTO v_event
  FROM public.events
  WHERE id = p_event_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Event not found.';
  END IF;

  IF v_event.starts_at <= now() THEN
    RAISE EXCEPTION 'This event has already started.';
  END IF;

  DELETE FROM public.attendance
  WHERE event_id = p_event_id AND user_id = v_caller_id;

  GET DIAGNOSTICS v_deleted = ROW_COUNT;

  IF v_deleted = 0 THEN
    RAISE EXCEPTION 'You haven''t joined this event.';
  END IF;

  RETURN (SELECT r FROM public._build_event_rows(ARRAY[p_event_id], v_caller_id) r);
END;
$$;

REVOKE EXECUTE ON FUNCTION public.leave_event(uuid) FROM PUBLIC, anon;
GRANT  EXECUTE ON FUNCTION public.leave_event(uuid) TO authenticated;

-- ============================================================
-- cancel_event
-- ============================================================
CREATE OR REPLACE FUNCTION public.cancel_event(p_event_id uuid)
RETURNS public.event_row
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_caller_id uuid := auth.uid();
  v_event     public.events%ROWTYPE;
BEGIN
  SELECT * INTO v_event
  FROM public.events
  WHERE id = p_event_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Event not found.';
  END IF;

  IF v_event.host_id <> v_caller_id THEN
    RAISE EXCEPTION 'Only the host can cancel this event.';
  END IF;

  IF v_event.status = 'cancelled' THEN
    RAISE EXCEPTION 'This event is already cancelled.';
  END IF;

  IF v_event.starts_at <= now() THEN
    RAISE EXCEPTION 'This event has already started.';
  END IF;

  UPDATE public.events SET status = 'cancelled' WHERE id = p_event_id;

  RETURN (SELECT r FROM public._build_event_rows(ARRAY[p_event_id], v_caller_id) r);
END;
$$;

REVOKE EXECUTE ON FUNCTION public.cancel_event(uuid) FROM PUBLIC, anon;
GRANT  EXECUTE ON FUNCTION public.cancel_event(uuid) TO authenticated;

-- ============================================================
-- get_hosting_events
-- ============================================================
CREATE OR REPLACE FUNCTION public.get_hosting_events()
RETURNS SETOF public.event_row
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_caller_id uuid := auth.uid();
  v_event_ids uuid[];
BEGIN
  -- Collect all event ids for this host (ordering applied in RETURN QUERY)
  SELECT ARRAY_AGG(e.id)
  INTO v_event_ids
  FROM public.events e
  WHERE e.host_id = v_caller_id;

  RETURN QUERY
    SELECT r.*
    FROM public._build_event_rows(COALESCE(v_event_ids, ARRAY[]::uuid[]), v_caller_id) r
    ORDER BY
      CASE WHEN r.starts_at > now() THEN 0 ELSE 1 END,
      CASE WHEN r.starts_at > now() THEN r.starts_at ELSE NULL END ASC NULLS LAST,
      CASE WHEN r.starts_at <= now() THEN r.starts_at ELSE NULL END DESC NULLS LAST;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.get_hosting_events() FROM PUBLIC, anon;
GRANT  EXECUTE ON FUNCTION public.get_hosting_events() TO authenticated;

-- ============================================================
-- get_joined_events
-- ============================================================
CREATE OR REPLACE FUNCTION public.get_joined_events()
RETURNS SETOF public.event_row
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_caller_id uuid := auth.uid();
  v_event_ids uuid[];
BEGIN
  SELECT ARRAY_AGG(e.id)
  INTO v_event_ids
  FROM public.attendance a
  JOIN public.events e ON e.id = a.event_id
  WHERE a.user_id = v_caller_id;

  RETURN QUERY
    SELECT r.*
    FROM public._build_event_rows(COALESCE(v_event_ids, ARRAY[]::uuid[]), v_caller_id) r
    ORDER BY
      CASE WHEN r.starts_at > now() THEN 0 ELSE 1 END,
      CASE WHEN r.starts_at > now() THEN r.starts_at ELSE NULL END ASC NULLS LAST,
      CASE WHEN r.starts_at <= now() THEN r.starts_at ELSE NULL END DESC NULLS LAST;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.get_joined_events() FROM PUBLIC, anon;
GRANT  EXECUTE ON FUNCTION public.get_joined_events() TO authenticated;

-- ============================================================
-- get_attendees  (host only)
-- ============================================================
CREATE OR REPLACE FUNCTION public.get_attendees(p_event_id uuid)
RETURNS TABLE (
  user_id   uuid,
  name      text,
  joined_at timestamptz
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_caller_id uuid := auth.uid();
  v_event     public.events%ROWTYPE;
BEGIN
  SELECT * INTO v_event FROM public.events WHERE id = p_event_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Event not found.';
  END IF;

  IF v_event.host_id <> v_caller_id THEN
    RAISE EXCEPTION 'Only the host can see the attendee list.';
  END IF;

  RETURN QUERY
    SELECT
      a.user_id,
      COALESCE(NULLIF(p.display_name, ''), 'Spot user') AS name,
      a.joined_at
    FROM public.attendance a
    JOIN public.profiles p ON p.id = a.user_id
    WHERE a.event_id = p_event_id
    ORDER BY a.joined_at ASC;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.get_attendees(uuid) FROM PUBLIC, anon;
GRANT  EXECUTE ON FUNCTION public.get_attendees(uuid) TO authenticated;

-- ============================================================
-- Also revoke/grant the internal helper
-- ============================================================
REVOKE EXECUTE ON FUNCTION public._build_event_rows(uuid[], uuid, double precision, double precision) FROM PUBLIC, anon;
GRANT  EXECUTE ON FUNCTION public._build_event_rows(uuid[], uuid, double precision, double precision) TO authenticated;
