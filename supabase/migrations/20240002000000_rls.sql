-- ============================================================
-- Migration 2: Row Level Security
-- ============================================================

-- --------------------------------------------------------
-- profiles
-- --------------------------------------------------------
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- Any signed-in user can view all profiles (needed for host_name lookups)
CREATE POLICY "profiles: authenticated can select"
  ON public.profiles
  FOR SELECT
  TO authenticated
  USING (true);

-- Users can only update their own profile row
CREATE POLICY "profiles: owner can update"
  ON public.profiles
  FOR UPDATE
  TO authenticated
  USING (id = auth.uid())
  WITH CHECK (id = auth.uid());

-- --------------------------------------------------------
-- events
-- --------------------------------------------------------
ALTER TABLE public.events ENABLE ROW LEVEL SECURITY;

-- Any signed-in user can read events; all writes go through RPCs
CREATE POLICY "events: authenticated can select"
  ON public.events
  FOR SELECT
  TO authenticated
  USING (true);

-- --------------------------------------------------------
-- attendance
-- --------------------------------------------------------
ALTER TABLE public.attendance ENABLE ROW LEVEL SECURITY;

-- Users can only see their own attendance rows; all writes go through RPCs
CREATE POLICY "attendance: users can select own rows"
  ON public.attendance
  FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());
