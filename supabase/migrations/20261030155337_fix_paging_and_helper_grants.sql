-- ============================================================
-- Migration: fix_paging_and_helper_grants
-- ============================================================
-- 1. Fix get_nearby_events: LIMIT/OFFSET were applied to the ARRAY_AGG
--    aggregate query, which always returns exactly 1 row (the array), so
--    paging was completely broken. Fix: use a CTE to filter/order/page
--    BEFORE building event_row composites.
-- 2. _build_event_rows must not be callable by authenticated users either
--    (it is an internal helper; only SECURITY DEFINER public RPCs should
--    call it). Revoke EXECUTE from authenticated.
-- 3. get_hosting_events and get_joined_events use ARRAY_AGG without
--    LIMIT/OFFSET (they are not paginated), so they are fine — no change.
-- 4. get_attendees does not use ARRAY_AGG; simple join — no change.
-- ============================================================

-- ============================================================
-- 1.  Fix get_nearby_events paging
-- ============================================================
-- The old implementation applied LIMIT/OFFSET on the ARRAY_AGG query.
-- Because ARRAY_AGG is an aggregate, the query always returns exactly
-- one row regardless of input cardinality, so LIMIT n only ever keeps
-- that one row and OFFSET k > 0 returns nothing.  The fix is to put
-- filtering + ordering + LIMIT/OFFSET in a CTE that returns individual
-- event rows, then collect the IDs with ARRAY_AGG from that bounded set.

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
  -- Clamp to 1..50; never accept 0 or negative
  v_limit     integer          := LEAST(50, GREATEST(1, p_limit));
  v_offset    integer          := GREATEST(0, p_offset);
  v_center    extensions.geography;
  v_event_ids uuid[];
BEGIN
  v_center := extensions.ST_SetSRID(
    extensions.ST_MakePoint(p_lng, p_lat), 4326
  )::extensions.geography;

  -- CTE: filter, order, and page INDIVIDUAL event rows first, THEN collect
  -- their IDs.  This is the key fix — LIMIT/OFFSET now applies to individual
  -- rows, not to the single aggregate row that ARRAY_AGG would produce.
  WITH paged AS (
    SELECT e.id
    FROM public.events e
    WHERE e.status = 'open'
      AND e.starts_at > now()
      AND extensions.ST_DWithin(e.location, v_center, v_radius_km * 1000.0)
      AND (p_category IS NULL OR e.category = p_category)
    ORDER BY e.starts_at ASC, e.id ASC   -- stable secondary sort prevents duplicates across pages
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

-- Keep the same grants as the original (same signature, no change needed).
REVOKE EXECUTE ON FUNCTION public.get_nearby_events(double precision, double precision, double precision, public.event_category, integer, integer) FROM PUBLIC, anon;
GRANT  EXECUTE ON FUNCTION public.get_nearby_events(double precision, double precision, double precision, public.event_category, integer, integer) TO authenticated;

-- ============================================================
-- 2.  Lock down _build_event_rows
-- ============================================================
-- Per AGENTS.md: helper functions whose name starts with _ must not be
-- executable by anon OR authenticated.  The original migration revoked
-- from public/anon but still granted to authenticated.  Remove that grant.

REVOKE EXECUTE ON FUNCTION public._build_event_rows(uuid[], uuid, double precision, double precision) FROM PUBLIC, anon, authenticated;
-- Do NOT re-grant to authenticated — internal helpers are called only from
-- SECURITY DEFINER functions which run as the function owner (postgres),
-- so they bypass this restriction and work fine without the grant.

-- ============================================================
-- Verification queries (run manually in Supabase SQL editor)
-- ============================================================
-- Expect auth_can = false AND anon_can = false for every _ function:
--
-- select p.proname,
--        has_function_privilege('authenticated', p.oid, 'execute') as auth_can,
--        has_function_privilege('anon',          p.oid, 'execute') as anon_can
-- from pg_proc p
-- join pg_namespace n on n.oid = p.pronamespace
-- where n.nspname = 'public'
--   and p.proname like '\_%';

