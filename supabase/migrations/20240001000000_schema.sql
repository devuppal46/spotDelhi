-- ============================================================
-- Migration 1: Schema
-- ============================================================

-- --------------------------------------------------------
-- PostGIS
-- --------------------------------------------------------
CREATE EXTENSION IF NOT EXISTS postgis WITH SCHEMA extensions;

-- --------------------------------------------------------
-- Enums
-- --------------------------------------------------------
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'event_category') THEN
    CREATE TYPE public.event_category AS ENUM (
      'debate',
      'book_reading',
      'games',
      'festive',
      'other'
    );
  END IF;
END
$$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'event_status') THEN
    CREATE TYPE public.event_status AS ENUM (
      'open',
      'cancelled'
    );
  END IF;
END
$$;

-- --------------------------------------------------------
-- profiles
-- --------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.profiles (
  id           uuid        PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name text        NOT NULL DEFAULT '',
  created_at   timestamptz NOT NULL DEFAULT now()
);

-- Trigger: create a profile row whenever a new auth user is inserted.
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
BEGIN
  INSERT INTO public.profiles (id, display_name)
  VALUES (
    NEW.id,
    SPLIT_PART(COALESCE(NEW.email, ''), '@', 1)
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE PROCEDURE public.handle_new_user();

-- --------------------------------------------------------
-- events
-- --------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.events (
  id            uuid                              PRIMARY KEY DEFAULT gen_random_uuid(),
  host_id       uuid                              NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title         text                              NOT NULL
                  CONSTRAINT events_title_length CHECK (char_length(trim(title)) BETWEEN 1 AND 80),
  description   text                              NOT NULL DEFAULT ''
                  CONSTRAINT events_description_length CHECK (char_length(description) <= 2000),
  category      public.event_category             NOT NULL,
  starts_at     timestamptz                       NOT NULL,
  -- geography stored in extensions schema (PostGIS lives there on Supabase)
  location      extensions.geography(Point, 4326) NOT NULL,
  -- Fully schema-qualified so the expression is valid at table-definition time
  -- regardless of the session search_path.
  lat           double precision                  GENERATED ALWAYS AS (
                  extensions.ST_Y(location::extensions.geometry)
                ) STORED,
  lng           double precision                  GENERATED ALWAYS AS (
                  extensions.ST_X(location::extensions.geometry)
                ) STORED,
  location_name text                              NOT NULL
                  CONSTRAINT events_location_name_length CHECK (char_length(trim(location_name)) BETWEEN 1 AND 120),
  capacity      integer                           NOT NULL
                  CONSTRAINT events_capacity_range CHECK (capacity BETWEEN 2 AND 500),
  status        public.event_status               NOT NULL DEFAULT 'open',
  created_at    timestamptz                       NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS events_starts_at_idx ON public.events (starts_at);
CREATE INDEX IF NOT EXISTS events_host_id_idx   ON public.events (host_id);
-- Opclass names cannot be schema-qualified; PostGIS registers geography_ops
-- as the default GiST opclass for geography columns automatically.
CREATE INDEX IF NOT EXISTS events_location_idx  ON public.events USING GIST (location);

-- --------------------------------------------------------
-- attendance
-- --------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.attendance (
  event_id  uuid        NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  user_id   uuid        NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  joined_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (event_id, user_id)
);

CREATE INDEX IF NOT EXISTS attendance_user_id_idx ON public.attendance (user_id);
