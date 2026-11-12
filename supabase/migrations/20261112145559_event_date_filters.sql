-- Inclusive lower bound, exclusive upper bound. Preserve safety checks and paging.
DROP FUNCTION public.get_nearby_events(double precision, double precision, double precision, public.event_category, integer, integer);

CREATE OR REPLACE FUNCTION public.get_nearby_events(
  p_lat       double precision,
  p_lng       double precision,
  p_radius_km double precision,
  p_category  public.event_category DEFAULT NULL,
  p_limit     integer               DEFAULT 20,
  p_offset    integer               DEFAULT 0,
  p_from      timestamptz           DEFAULT NULL,
  p_to        timestamptz           DEFAULT NULL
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
  IF v_caller_id IS NULL THEN
    RAISE EXCEPTION 'Not authenticated.';
  END IF;
  IF p_from IS NOT NULL AND p_to IS NOT NULL AND p_from >= p_to THEN
    RAISE EXCEPTION 'Choose a valid date range.';
  END IF;
  v_center := extensions.ST_SetSRID(
    extensions.ST_MakePoint(p_lng, p_lat), 4326
  )::extensions.geography;

  WITH paged AS (
    SELECT e.id
    FROM public.events e
    WHERE e.status = 'open'
      AND e.starts_at > now()
      AND (p_from IS NULL OR e.starts_at >= p_from)
      AND (p_to IS NULL OR e.starts_at < p_to)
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

REVOKE EXECUTE ON FUNCTION public.get_nearby_events(double precision, double precision, double precision, public.event_category, integer, integer, timestamptz, timestamptz) FROM PUBLIC, anon;
GRANT  EXECUTE ON FUNCTION public.get_nearby_events(double precision, double precision, double precision, public.event_category, integer, integer, timestamptz, timestamptz) TO authenticated;

