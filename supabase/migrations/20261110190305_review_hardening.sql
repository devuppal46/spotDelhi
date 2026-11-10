-- Review hardening for Phases 0-4. Existing migrations remain unchanged.
-- Event reads use the security-definer RPCs exclusively. A direct SELECT must
-- not bypass the bidirectional block check (user_blocks RLS hides other users'
-- rows, so an inline client-visible block query would be insufficient).
ALTER POLICY "events: authenticated can select"
  ON public.events USING (false);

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

  -- Serialise creates per host before counting. A later statement sees the
  -- previous transaction's insert after this row lock is released.
  IF v_caller_id IS NULL THEN
    RAISE EXCEPTION 'Not authenticated.';
  END IF;
  PERFORM 1 FROM public.profiles WHERE id = v_caller_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Profile not found. Please sign in again.';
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

CREATE OR REPLACE FUNCTION public.report_event(
  p_event_id uuid,
  p_reason   text,
  p_details  text DEFAULT ''
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_caller_id uuid := auth.uid();
  v_report_count integer;
BEGIN
  -- Validate reason
  IF p_reason IS NULL OR p_reason NOT IN ('spam','unsafe','inappropriate','fake','other') THEN
    RAISE EXCEPTION 'Invalid report reason.';
  END IF;

  -- Validate details length
  IF char_length(p_details) > 500 THEN
    RAISE EXCEPTION 'Details must be 500 characters or fewer.';
  END IF;

  IF v_caller_id IS NULL THEN
    RAISE EXCEPTION 'Not authenticated.';
  END IF;

  -- Serialise reports on the same event before inserting and counting.
  PERFORM 1 FROM public.events WHERE id = p_event_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Event not found.';
  END IF;

  -- Insert report (unique constraint prevents duplicates)
  INSERT INTO public.event_reports (event_id, reporter_id, reason, details)
  VALUES (p_event_id, v_caller_id, p_reason, COALESCE(p_details, ''))
  ON CONFLICT (event_id, reporter_id) DO NOTHING;

  -- Auto-hide when 3 distinct users have reported
  SELECT COUNT(DISTINCT reporter_id) INTO v_report_count
  FROM public.event_reports
  WHERE event_id = p_event_id;

  IF v_report_count >= 3 THEN
    UPDATE public.events SET is_hidden = true WHERE id = p_event_id;
  END IF;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.report_event(uuid, text, text) FROM PUBLIC, anon;
GRANT  EXECUTE ON FUNCTION public.report_event(uuid, text, text) TO authenticated;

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
  WHERE a.user_id = v_caller_id
    AND NOT e.is_hidden
    AND NOT public._blocked_pair(e.host_id, v_caller_id);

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

-- Repair any events that reached the threshold before report serialisation.
UPDATE public.events e
SET is_hidden = true
WHERE NOT e.is_hidden
  AND (SELECT count(*) FROM public.event_reports r WHERE r.event_id = e.id) >= 3;
