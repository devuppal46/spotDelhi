# Supabase – Spot RN

## Prerequisites

- Supabase CLI installed (`npx supabase --version`)
- A Supabase project created at [supabase.com](https://supabase.com)
- Project ref and database password from **Project Settings → Database**

---

## Link, push migrations, and seed

```bash
# 1. Link to your remote project (run once)
npx supabase link --project-ref <your-project-ref>

# 2. Push all migrations to the remote database
npx supabase db push

# 3. Seed the database (seed user + 12 demo events)
#    Get the DB connection string from Supabase Dashboard → Settings → Database → Connection string (URI mode)
psql "<your-connection-string>" -f supabase/seed.sql
```

> **Note:** `supabase start` requires Docker and is not needed here.  
> All operations target the remote Supabase project directly.

---

## Generate TypeScript types

After pushing migrations, regenerate `types/database.ts`:

```bash
npx supabase gen types typescript \
  --project-id <your-project-ref> \
  > src/types/database.ts
```

---

## Migration files

| File | Description |
|------|-------------|
| `migrations/20240001000000_schema.sql` | PostGIS extension, enums (`event_category`, `event_status`), tables (`profiles`, `events`, `attendance`), generated `lat`/`lng` columns, indexes, auto-profile trigger |
| `migrations/20240002000000_rls.sql` | Row Level Security policies on all three tables |
| `migrations/20240003000000_functions.sql` | Shared `event_row` type, helper `_build_event_rows`, and all RPC functions |

---

## RPC functions

All functions are `SECURITY DEFINER`, `search_path = public, extensions`.  
They are callable only by `authenticated` users (`REVOKE` from `public` and `anon`).

| Function | Arguments | Returns | Notes |
|----------|-----------|---------|-------|
| `create_event` | `p_title text, p_description text, p_category event_category, p_starts_at timestamptz, p_lat float8, p_lng float8, p_location_name text, p_capacity int` | `event_row` | Validates all fields; rate-limit: max 5 events per user per 24 h |
| `get_nearby_events` | `p_lat float8, p_lng float8, p_radius_km float8, p_category event_category = NULL, p_limit int = 20, p_offset int = 0` | `SETOF event_row` | Radius clamped to [0.5, 50] km; limit clamped to [1, 50]; `ST_DWithin`; open + future only; sorted by `starts_at` |
| `get_event` | `p_id uuid, p_lat float8 = NULL, p_lng float8 = NULL` | `event_row` | Returns single event with computed fields |
| `join_event` | `p_event_id uuid` | `event_row` | `SELECT FOR UPDATE` lock; checks: not cancelled, not started, not host, not already joined, not full |
| `leave_event` | `p_event_id uuid` | `event_row` | Not allowed after event start |
| `cancel_event` | `p_event_id uuid` | `event_row` | Host only; must be open and not started |
| `get_hosting_events` | _(none)_ | `SETOF event_row` | Upcoming first (soonest), then past (most recent) |
| `get_joined_events` | _(none)_ | `SETOF event_row` | Upcoming first (soonest), then past (most recent) |
| `get_attendees` | `p_event_id uuid` | `TABLE(user_id uuid, name text, joined_at timestamptz)` | Host only; ordered by `joined_at ASC` |

### `event_row` shape

```
id, host_id, host_name, title, description, category, starts_at,
lat, lng, location_name, capacity, status, created_at,
distance_km (null if no coords passed),
attendee_count, spots_left, joined_by_me, hosted_by_me
```

---

## Error messages (match Flutter original)

| Situation | Message |
|-----------|---------|
| Event not found | `Event not found.` |
| Event cancelled | `This event has been cancelled.` |
| Event already started | `This event has already started.` |
| Caller is the host | `You're hosting this event.` |
| Already joined | `You've already joined this event.` |
| Event full | `Sorry, this event is full.` |
| Not joined (leave) | `You haven't joined this event.` |
| Not host (cancel) | `Only the host can cancel this event.` |
| Already cancelled | `This event is already cancelled.` |
| Not host (attendees) | `Only the host can see the attendee list.` |
| Invalid title | `Title must be 1–80 characters.` |
| Description too long | `Description is too long.` |
| Invalid location name | `Add a place name (up to 120 characters).` |
| Invalid capacity | `Capacity must be between 2 and 500.` |
| Event in past | `The event must start in the future.` |
| Invalid lat/lng | `Invalid location.` |
| Rate limited | `You can only create 5 events per 24 hours.` |
