-- ============================================================
-- Seed data
-- ============================================================
-- Idempotent: safe to run multiple times.
-- Seed user UUID: 00000000-5eed-7000-8000-000000000001
-- ============================================================

-- --------------------------------------------------------
-- Seed auth user (minimal required columns)
-- --------------------------------------------------------
INSERT INTO auth.users (
  id,
  instance_id,
  aud,
  role,
  email,
  encrypted_password,
  email_confirmed_at,
  created_at,
  updated_at,
  raw_app_meta_data,
  raw_user_meta_data,
  is_super_admin,
  confirmation_token,
  recovery_token,
  email_change_token_new,
  email_change
)
VALUES (
  '00000000-5eed-7000-8000-000000000001',
  '00000000-0000-0000-0000-000000000000',
  'authenticated',
  'authenticated',
  'seed@spot.internal',
  '',
  now(),
  now(),
  now(),
  '{"provider":"email","providers":["email"]}',
  '{}',
  false,
  '',
  '',
  '',
  ''
)
ON CONFLICT (id) DO NOTHING;

-- --------------------------------------------------------
-- Seed profile (display_name "Spot Team")
-- --------------------------------------------------------
INSERT INTO public.profiles (id, display_name)
VALUES ('00000000-5eed-7000-8000-000000000001', 'Spot Team')
ON CONFLICT (id) DO UPDATE SET display_name = 'Spot Team';

-- --------------------------------------------------------
-- Temporary helper: IST (hour:minute, today+inDays) -> UTC timestamptz
-- India Standard Time = UTC + 05:30
-- --------------------------------------------------------
CREATE OR REPLACE FUNCTION pg_temp.ist_to_utc(in_days int, hour int, mins int)
RETURNS timestamptz
LANGUAGE sql
STABLE
AS $$
  SELECT (CURRENT_DATE + in_days)::timestamp
         + make_interval(hours => hour, mins => mins)
         - interval '5 hours 30 minutes';
$$;

-- --------------------------------------------------------
-- 12 Demo events
-- Skip any event whose title already exists for the seed host
-- with status=open and starts_at in the future.
-- --------------------------------------------------------
DO $$
DECLARE
  v_host_id  uuid    := '00000000-5eed-7000-8000-000000000001';
  v_existing text[];
BEGIN
  SELECT ARRAY_AGG(title)
  INTO v_existing
  FROM public.events
  WHERE host_id = v_host_id
    AND status  = 'open'
    AND starts_at > now();

  v_existing := COALESCE(v_existing, ARRAY[]::text[]);

  -- Event 1: debate, +2 days
  IF NOT ('Is Delhi the best food city in India? - Open debate' = ANY(v_existing)) THEN
    INSERT INTO public.events (host_id, title, description, category, starts_at, location, location_name, capacity)
    VALUES (
      v_host_id,
      'Is Delhi the best food city in India? - Open debate',
      'Two teams, one burning question. Bring your strongest arguments (and your favourite chaat spot). Moderated, friendly, loud. Snacks are on the losing side.',
      'debate',
      pg_temp.ist_to_utc(2, 18, 30),
      extensions.ST_SetSRID(extensions.ST_MakePoint(77.1940, 28.5535), 4326)::extensions.geography,
      'Kunzum Travel Cafe, Hauz Khas Village',
      24
    );
  END IF;

  -- Event 2: book_reading, +3 days
  IF NOT ('Sunday book swap & reading circle' = ANY(v_existing)) THEN
    INSERT INTO public.events (host_id, title, description, category, starts_at, location, location_name, capacity)
    VALUES (
      v_host_id,
      'Sunday book swap & reading circle',
      'Bring a book you loved and swap it for one you haven''t read. We read short passages aloud and talk about why they stuck with us. All languages welcome.',
      'book_reading',
      pg_temp.ist_to_utc(3, 10, 0),
      extensions.ST_SetSRID(extensions.ST_MakePoint(77.2197, 28.6328), 4326)::extensions.geography,
      'Central Park, Connaught Place',
      20
    );
  END IF;

  -- Event 3: games, +3 days
  IF NOT ('Board games night: Catan, Codenames & chai' = ANY(v_existing)) THEN
    INSERT INTO public.events (host_id, title, description, category, starts_at, location, location_name, capacity)
    VALUES (
      v_host_id,
      'Board games night: Catan, Codenames & chai',
      'Beginners welcome - we teach every game. Tables for 4-6 players. Chai and Maggi available at the cafe.',
      'games',
      pg_temp.ist_to_utc(3, 19, 0),
      extensions.ST_SetSRID(extensions.ST_MakePoint(77.2190, 28.5286), 4326)::extensions.geography,
      'Select Citywalk, Saket',
      18
    );
  END IF;

  -- Event 4: festive, +4 days
  IF NOT ('Lajpat Nagar Diwali lights walk' = ANY(v_existing)) THEN
    INSERT INTO public.events (host_id, title, description, category, starts_at, location, location_name, capacity)
    VALUES (
      v_host_id,
      'Lajpat Nagar Diwali lights walk',
      'An evening stroll through the market''s lights and stalls, with stops for jalebi and kachori. Meet at the metro gate 4. Wear comfy shoes.',
      'festive',
      pg_temp.ist_to_utc(4, 18, 0),
      extensions.ST_SetSRID(extensions.ST_MakePoint(77.2433, 28.5677), 4326)::extensions.geography,
      'Central Market, Lajpat Nagar',
      30
    );
  END IF;

  -- Event 5: debate, +5 days
  IF NOT ('Campus debate: Should attendance be optional?' = ANY(v_existing)) THEN
    INSERT INTO public.events (host_id, title, description, category, starts_at, location, location_name, capacity)
    VALUES (
      v_host_id,
      'Campus debate: Should attendance be optional?',
      'Parliamentary-style debate open to all colleges. Motion released 15 minutes before. Teams formed on the spot - come solo or with friends.',
      'debate',
      pg_temp.ist_to_utc(5, 16, 0),
      extensions.ST_SetSRID(extensions.ST_MakePoint(77.2090, 28.6889), 4326)::extensions.geography,
      'Arts Faculty lawns, DU North Campus',
      40
    );
  END IF;

  -- Event 6: book_reading, +6 days
  IF NOT ('Poetry under the trees - Urdu & Hindi' = ANY(v_existing)) THEN
    INSERT INTO public.events (host_id, title, description, category, starts_at, location, location_name, capacity)
    VALUES (
      v_host_id,
      'Poetry under the trees - Urdu & Hindi',
      'An unplugged reading of Faiz, Ghalib, Gulzar and your own work. Sign up for a 5-minute slot when you arrive, or just come to listen.',
      'book_reading',
      pg_temp.ist_to_utc(6, 17, 30),
      extensions.ST_SetSRID(extensions.ST_MakePoint(77.2197, 28.5931), 4326)::extensions.geography,
      'Lodhi Garden, near Khan Market',
      25
    );
  END IF;

  -- Event 7: games, +7 days
  IF NOT ('Chess in the park' = ANY(v_existing)) THEN
    INSERT INTO public.events (host_id, title, description, category, starts_at, location, location_name, capacity)
    VALUES (
      v_host_id,
      'Chess in the park',
      'Casual and rapid games, all levels. A few boards provided; bring your own if you have one. Mini blitz tournament at 5 pm.',
      'games',
      pg_temp.ist_to_utc(7, 15, 0),
      extensions.ST_SetSRID(extensions.ST_MakePoint(77.2003, 28.5562), 4326)::extensions.geography,
      'Deer Park, Hauz Khas',
      16
    );
  END IF;

  -- Event 8: book_reading, +8 days
  IF NOT ('Khan Market bookshop crawl' = ANY(v_existing)) THEN
    INSERT INTO public.events (host_id, title, description, category, starts_at, location, location_name, capacity)
    VALUES (
      v_host_id,
      'Khan Market bookshop crawl',
      'Faqir Chand, Bahrisons and a couple of hidden gems, with coffee in between. Each stop we share one recommendation.',
      'book_reading',
      pg_temp.ist_to_utc(8, 11, 0),
      extensions.ST_SetSRID(extensions.ST_MakePoint(77.2270, 28.6002), 4326)::extensions.geography,
      'Bahrisons Booksellers, Khan Market',
      12
    );
  END IF;

  -- Event 9: games, +9 days
  IF NOT ('Quiz night: All things Delhi' = ANY(v_existing)) THEN
    INSERT INTO public.events (host_id, title, description, category, starts_at, location, location_name, capacity)
    VALUES (
      v_host_id,
      'Quiz night: All things Delhi',
      'History, food, metro trivia and Bollywood. Teams of up to 4. Winning team picks next month''s theme.',
      'games',
      pg_temp.ist_to_utc(9, 20, 0),
      extensions.ST_SetSRID(extensions.ST_MakePoint(77.2167, 28.6315), 4326)::extensions.geography,
      'The Imperial Spice, Connaught Place',
      32
    );
  END IF;

  -- Event 10: festive, +11 days
  IF NOT ('Garba & dandiya evening' = ANY(v_existing)) THEN
    INSERT INTO public.events (host_id, title, description, category, starts_at, location, location_name, capacity)
    VALUES (
      v_host_id,
      'Garba & dandiya evening',
      'Live dhol, beginner-friendly steps taught for the first 30 minutes. Dandiya sticks available. Traditional wear encouraged, not required.',
      'festive',
      pg_temp.ist_to_utc(11, 19, 0),
      extensions.ST_SetSRID(extensions.ST_MakePoint(77.1980, 28.5134), 4326)::extensions.geography,
      'Garden of Five Senses, Saket',
      60
    );
  END IF;

  -- Event 11: other, +12 days
  IF NOT ('Street photography walk: Old & New' = ANY(v_existing)) THEN
    INSERT INTO public.events (host_id, title, description, category, starts_at, location, location_name, capacity)
    VALUES (
      v_host_id,
      'Street photography walk: Old & New',
      'From Kamla Nagar''s lanes to the campus. Any camera or phone works. We''ll share our favourite shots over momos at the end.',
      'other',
      pg_temp.ist_to_utc(12, 8, 0),
      extensions.ST_SetSRID(extensions.ST_MakePoint(77.2051, 28.6814), 4326)::extensions.geography,
      'Kamla Nagar Market, near North Campus',
      15
    );
  END IF;

  -- Event 12: debate, +14 days
  IF NOT ('Startup ideas: Friendly roast' = ANY(v_existing)) THEN
    INSERT INTO public.events (host_id, title, description, category, starts_at, location, location_name, capacity)
    VALUES (
      v_host_id,
      'Startup ideas: Friendly roast',
      'Pitch an idea in 2 minutes, get kind but honest feedback. Not a networking event - just people who like ideas.',
      'debate',
      pg_temp.ist_to_utc(14, 18, 30),
      extensions.ST_SetSRID(extensions.ST_MakePoint(77.2050, 28.5500), 4326)::extensions.geography,
      'Social, Hauz Khas Village',
      20
    );
  END IF;

END;
$$;
