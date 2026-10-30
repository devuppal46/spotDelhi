-- ============================================================
-- Migration: trust_safety (Phase 4)
-- ============================================================
-- 1.  New tables: event_reports, user_blocks
-- 2.  events.is_hidden column
-- 3.  RPCs: report_event, block_user, unblock_user, get_blocked_users,
--     delete_account
-- 4.  Recreate get_nearby_events, get_event, join_event to exclude
--     hidden events and events where the host/caller have mutually blocked
--     each other.
-- ============================================================

-- ============================================================
-- 1. event_reports
-- ============================================================
CREATE TABLE IF NOT EXISTS public.event_reports (
  id          uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id    uuid        NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  reporter_id uuid        NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  reason      text        NOT NULL
                CONSTRAINT event_reports_reason_check
                CHECK (reason IN ('spam','unsafe','inappropriate','fake','other')),
  details     text        NOT NULL DEFAULT ''
                CONSTRAINT event_reports_details_length
                CHECK (char_length(details) <= 500),
  created_at  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (event_id, reporter_id)
);

ALTER TABLE public.event_reports ENABLE ROW LEVEL SECURITY;

-- Users can only read their own report rows; all writes go through RPCs.
CREATE POLICY "event_reports: users can select own rows"
  ON public.event_reports
  FOR SELECT
  TO authenticated
  USING (reporter_id = auth.uid());

-- ============================================================
-- 2. user_blocks
-- ============================================================
CREATE TABLE IF NOT EXISTS public.user_blocks (
  blocker_id uuid        NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  blocked_id uuid        NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (blocker_id, blocked_id),
  CONSTRAINT user_blocks_no_self_block CHECK (blocker_id <> blocked_id)
);

ALTER TABLE public.user_blocks ENABLE ROW LEVEL SECURITY;

-- Users can only read their own block rows; all writes go through RPCs.
CREATE POLICY "user_blocks: users can select own rows"
  ON public.user_blocks
  FOR SELECT
  TO authenticated
  USING (blocker_id = auth.uid());

-- ============================================================
-- 3. events.is_hidden
-- ============================================================
ALTER TABLE public.events
  ADD COLUMN IF NOT EXISTS is_hidden boolean NOT NULL DEFAULT false;

-- ============================================================
-- 4. report_event RPC
-- ============================================================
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
  IF p_reason NOT IN ('spam','unsafe','inappropriate','fake','other') THEN
    RAISE EXCEPTION 'Invalid report reason.';
  END IF;

  -- Validate details length
  IF char_length(p_details) > 500 THEN
    RAISE EXCEPTION 'Details must be 500 characters or fewer.';
  END IF;

  -- Check event exists
  IF NOT EXISTS (SELECT 1 FROM public.events WHERE id = p_event_id) THEN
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

-- ============================================================
-- 5. block_user RPC
-- ============================================================
CREATE OR REPLACE FUNCTION public.block_user(p_blocked_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_caller_id uuid := auth.uid();
BEGIN
  IF p_blocked_id = v_caller_id THEN
    RAISE EXCEPTION 'You cannot block yourself.';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = p_blocked_id) THEN
    RAISE EXCEPTION 'User not found.';
  END IF;

  INSERT INTO public.user_blocks (blocker_id, blocked_id)
  VALUES (v_caller_id, p_blocked_id)
  ON CONFLICT DO NOTHING;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.block_user(uuid) FROM PUBLIC, anon;
GRANT  EXECUTE ON FUNCTION public.block_user(uuid) TO authenticated;

-- ============================================================
-- 6. unblock_user RPC
-- ============================================================
CREATE OR REPLACE FUNCTION public.unblock_user(p_blocked_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_caller_id uuid := auth.uid();
BEGIN
  DELETE FROM public.user_blocks
  WHERE blocker_id = v_caller_id AND blocked_id = p_blocked_id;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.unblock_user(uuid) FROM PUBLIC, anon;
GRANT  EXECUTE ON FUNCTION public.unblock_user(uuid) TO authenticated;

-- ============================================================
-- 7. get_blocked_users RPC
-- ============================================================
CREATE OR REPLACE FUNCTION public.get_blocked_users()
RETURNS TABLE (
  user_id    uuid,
  name       text,
  blocked_at timestamptz
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_caller_id uuid := auth.uid();
BEGIN
  RETURN QUERY
    SELECT
      ub.blocked_id                                                   AS user_id,
      COALESCE(NULLIF(p.display_name, ''), 'Spot user')              AS name,
      ub.created_at                                                   AS blocked_at
    FROM public.user_blocks ub
    JOIN public.profiles p ON p.id = ub.blocked_id
    WHERE ub.blocker_id = v_caller_id
    ORDER BY ub.created_at DESC;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.get_blocked_users() FROM PUBLIC, anon;
GRANT  EXECUTE ON FUNCTION public.get_blocked_users() TO authenticated;

-- ============================================================
-- 8. delete_account RPC
-- ============================================================
-- SECURITY DEFINER so it can delete from auth.users.
-- Cascades on profiles (→ events, attendance) clean up the rest.
CREATE OR REPLACE FUNCTION public.delete_account()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions, auth
AS $$
DECLARE
  v_caller_id uuid := auth.uid();
BEGIN
  IF v_caller_id IS NULL THEN
    RAISE EXCEPTION 'Not authenticated.';
  END IF;

  -- Delete from auth.users. CASCADE on profiles handles the rest.
  DELETE FROM auth.users WHERE id = v_caller_id;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.delete_account() FROM PUBLIC, anon;
GRANT  EXECUTE ON FUNCTION public.delete_account() TO authenticated;

-- ============================================================
-- 9. Helper: blocked relationship check (internal, not callable)
-- ============================================================
-- Returns true if either user has blocked the other.
CREATE OR REPLACE FUNCTION public._blocked_pair(p_a uuid, p_b uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, extensions
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_blocks
    WHERE (blocker_id = p_a AND blocked_id = p_b)
       OR (blocker_id = p_b AND blocked_id = p_a)
  );
$$;

REVOKE EXECUTE ON FUNCTION public._blocked_pair(uuid, uuid) FROM PUBLIC, anon, authenticated;

-- ============================================================
-- 10. Recreate get_nearby_events — exclude hidden + blocked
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
  v_offset    integer          := GREATEST(0, p_offset);
  v_center    extensions.geography;
  v_event_ids uuid[];
BEGIN
  v_center := extensions.ST_SetSRID(
    extensions.ST_MakePoint(p_lng, p_lat), 4326
  )::extensions.geography;

  WITH paged AS (
    SELECT e.id
    FROM public.events e
    WHERE e.status = 'open'
      AND e.starts_at > now()
      AND e.is_hidden = false
      AND extensions.ST_DWithin(e.location, v_center, v_radius_km * 1000.0)
      AND (p_category IS NULL OR e.category = p_category)
      -- Exclude events where host and caller have blocked each other
      AND NOT public._blocked_pair(e.host_id, v_caller_id)
    ORDER BY e.starts_at ASC, e.id ASC
    LIMIT  v_limit
    OFFSET v_offset
  )
  SELECT ARRAY_AGG(id)
  INTO v_event_ids
  FROM paged;

  RETURN QUERY
    SELECT r.*
    FROM public._build_event_rows(
      COALESCE(v_event_ids, ARRAY[]::uuid[]),
      v_caller_id,
      p_lat,
      p_lng
    ) r
    ORDER BY r.starts_at ASC, r.id ASC;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.get_nearby_events(double precision, double precision, double precision, public.event_category, integer, integer) FROM PUBLIC, anon;
GRANT  EXECUTE ON FUNCTION public.get_nearby_events(double precision, double precision, double precision, public.event_category, integer, integer) TO authenticated;

-- ============================================================
-- 11. Recreate get_event — exclude hidden + blocked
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
  v_event     public.events%ROWTYPE;
  v_result    public.event_row;
BEGIN
  SELECT * INTO v_event FROM public.events WHERE id = p_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Event not found.';
  END IF;

  -- Hosts can always view their own event (even if hidden)
  IF v_event.host_id <> v_caller_id THEN
    IF v_event.is_hidden THEN
      RAISE EXCEPTION 'This event is no longer available.';
    END IF;
    IF public._blocked_pair(v_event.host_id, v_caller_id) THEN
      RAISE EXCEPTION 'This event is no longer available.';
    END IF;
  END IF;

  SELECT r.* INTO v_result
  FROM public._build_event_rows(ARRAY[p_id], v_caller_id, p_lat, p_lng) r;

  RETURN v_result;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.get_event(uuid, double precision, double precision) FROM PUBLIC, anon;
GRANT  EXECUTE ON FUNCTION public.get_event(uuid, double precision, double precision) TO authenticated;

-- ============================================================
-- 12. Recreate join_event — exclude hidden + blocked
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

  IF v_event.is_hidden THEN
    RAISE EXCEPTION 'This event is no longer available.';
  END IF;

  IF public._blocked_pair(v_event.host_id, v_caller_id) THEN
    RAISE EXCEPTION 'This event is no longer available.';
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
-- 13. get_hosting_events — hosts still see their own hidden events
--     (no change needed to logic, but re-grant to be explicit)
-- ============================================================
-- No signature change; existing function is correct — hosts see all their
-- events including hidden ones. Nothing to change here.

