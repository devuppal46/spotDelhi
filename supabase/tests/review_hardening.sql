-- Run against a test project after migrations, with psql -v ON_ERROR_STOP=1.
-- All fixtures and changes are rolled back. These are sequential checks;
-- concurrent requests still require separate database sessions.
BEGIN;

DO $$
DECLARE
  v_id uuid;
BEGIN
  FOR i IN 0..3 LOOP
    v_id := gen_random_uuid();
    PERFORM set_config('spot_test.user' || i, v_id::text, true);
    INSERT INTO auth.users (id, email, aud, role, email_confirmed_at)
    VALUES (v_id, v_id::text || '@review.invalid', 'authenticated', 'authenticated', now());
  END LOOP;
END;
$$;

SET LOCAL ROLE authenticated;

DO $$
DECLARE
  v_event public.event_row;
BEGIN
  PERFORM set_config('request.jwt.claim.sub', current_setting('spot_test.user0'), true);
  FOR i IN 1..5 LOOP
    v_event := public.create_event(
      'Review fixture ' || i, '', 'other', now() + interval '2 days',
      28.6315, 77.2167, 'Review test place', 10
    );
    IF i = 1 THEN
      PERFORM set_config('spot_test.event', v_event.id::text, true);
    END IF;
  END LOOP;
  BEGIN
    PERFORM public.create_event(
      'Sixth fixture', '', 'other', now() + interval '2 days',
      28.6315, 77.2167, 'Review test place', 10
    );
    RAISE EXCEPTION 'FAIL: sixth event was accepted';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM <> 'You can only create 5 events per 24 hours.' THEN RAISE; END IF;
  END;
  IF EXISTS (SELECT 1 FROM public.events) THEN
    RAISE EXCEPTION 'FAIL: direct event SELECT bypassed RPCs';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.get_hosting_events()
                 WHERE id = current_setting('spot_test.event')::uuid) THEN
    RAISE EXCEPTION 'FAIL: host RPC cannot read its own event';
  END IF;
END;
$$;

DO $$
DECLARE
  v_host uuid := current_setting('spot_test.user0')::uuid;
  v_guest uuid := current_setting('spot_test.user1')::uuid;
  v_id uuid := current_setting('spot_test.event')::uuid;
BEGIN
  PERFORM set_config('request.jwt.claim.sub', v_guest::text, true);
  PERFORM public.join_event(v_id);
  IF NOT EXISTS (SELECT 1 FROM public.get_joined_events() WHERE id = v_id) THEN
    RAISE EXCEPTION 'FAIL: visible joined event missing';
  END IF;

  -- Outbound block.
  PERFORM public.block_user(v_host);
  IF EXISTS (SELECT 1 FROM public.get_joined_events() WHERE id = v_id) OR
     EXISTS (SELECT 1 FROM public.get_nearby_events(28.6315, 77.2167, 20) WHERE id = v_id) THEN
    RAISE EXCEPTION 'FAIL: outbound-blocked event is visible';
  END IF;
  BEGIN
    PERFORM public.get_event(v_id);
    RAISE EXCEPTION 'FAIL: blocked detail is visible';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM <> 'This event is no longer available.' THEN RAISE; END IF;
  END;
  PERFORM public.unblock_user(v_host);

  -- Inbound block: this row is intentionally invisible to the guest's RLS.
  PERFORM set_config('request.jwt.claim.sub', v_host::text, true);
  PERFORM public.block_user(v_guest);
  PERFORM set_config('request.jwt.claim.sub', v_guest::text, true);
  IF EXISTS (SELECT 1 FROM public.get_joined_events() WHERE id = v_id) OR
     EXISTS (SELECT 1 FROM public.get_nearby_events(28.6315, 77.2167, 20) WHERE id = v_id) THEN
    RAISE EXCEPTION 'FAIL: inbound-blocked event is visible';
  END IF;
  PERFORM set_config('request.jwt.claim.sub', v_host::text, true);
  PERFORM public.unblock_user(v_guest);

  PERFORM set_config('request.jwt.claim.sub', v_guest::text, true);
  IF NOT EXISTS (SELECT 1 FROM public.get_joined_events() WHERE id = v_id) THEN
    RAISE EXCEPTION 'FAIL: unblocking did not restore joined event';
  END IF;

  -- Duplicate reports must not count as distinct reporters.
  PERFORM public.report_event(v_id, 'spam', '');
  PERFORM public.report_event(v_id, 'spam', '');
  PERFORM set_config('request.jwt.claim.sub', current_setting('spot_test.user2'), true);
  PERFORM public.report_event(v_id, 'unsafe', '');
  PERFORM public.get_event(v_id);
  PERFORM set_config('request.jwt.claim.sub', current_setting('spot_test.user3'), true);
  PERFORM public.report_event(v_id, 'fake', '');

  PERFORM set_config('request.jwt.claim.sub', v_guest::text, true);
  IF EXISTS (SELECT 1 FROM public.get_joined_events() WHERE id = v_id) OR
     EXISTS (SELECT 1 FROM public.get_nearby_events(28.6315, 77.2167, 20) WHERE id = v_id) THEN
    RAISE EXCEPTION 'FAIL: hidden event remains visible';
  END IF;
  BEGIN
    PERFORM public.get_event(v_id);
    RAISE EXCEPTION 'FAIL: hidden detail is visible';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM <> 'This event is no longer available.' THEN RAISE; END IF;
  END;
  PERFORM set_config('request.jwt.claim.sub', v_host::text, true);
  PERFORM public.get_event(v_id);
  IF NOT EXISTS (SELECT 1 FROM public.get_hosting_events() WHERE id = v_id) THEN
    RAISE EXCEPTION 'FAIL: host cannot access hidden event';
  END IF;

  IF has_function_privilege('authenticated', 'public._blocked_pair(uuid,uuid)', 'EXECUTE') OR
     has_function_privilege('authenticated', 'public._build_event_rows(uuid[],uuid,double precision,double precision)', 'EXECUTE') THEN
    RAISE EXCEPTION 'FAIL: internal helpers are client callable';
  END IF;
END;
$$;

RESET ROLE;
SET LOCAL ROLE anon;
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.events) THEN
    RAISE EXCEPTION 'FAIL: anonymous event read';
  END IF;
  BEGIN
    PERFORM public.get_event(current_setting('spot_test.event')::uuid);
    RAISE EXCEPTION 'FAIL: anonymous event RPC allowed';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
END;
$$;
RESET ROLE;
ROLLBACK;
