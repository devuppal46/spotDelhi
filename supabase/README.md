# Supabase – Spot RN

## Prerequisites

- Supabase CLI installed (`npx supabase --version`)
- A Supabase project created at [supabase.com](https://supabase.com)
- Project ref and database password from **Project Settings → Database**

---

## Link, push migrations, and seed

```powershell
# 1. Link to your remote project (run once)
npx supabase link --project-ref <your-project-ref>

# 2. Push all migrations to the remote database
npx supabase db push --linked

# 3. Seed the database (seed user + 12 demo events)
#    Get the DB connection string from Supabase Dashboard → Settings → Database → Connection string (URI mode)
psql "<your-connection-string>" -f supabase/seed.sql
```

> **Note:** `supabase start` requires Docker and is not needed here.  
> All operations target the remote Supabase project directly.

---

## Generate TypeScript types

After pushing migrations, regenerate `src/types/database.ts`. Use UTF-8 output on Windows:

```powershell
npx supabase gen types typescript --linked | Out-File -Encoding utf8 src/types/database.ts
```

---

## Migration files

| File | Description |
|------|-------------|
| `migrations/20240001000000_schema.sql` | PostGIS extension, enums (`event_category`, `event_status`), tables (`profiles`, `events`, `attendance`), generated `lat`/`lng` columns, indexes, auto-profile trigger |
| `migrations/20240002000000_rls.sql` | Row Level Security policies on all three tables |
| `migrations/20240003000000_functions.sql` | Shared `event_row` type, helper `_build_event_rows`, and base RPC functions |
| `migrations/20261030155337_fix_paging_and_helper_grants.sql` | Page event IDs before aggregation; revoke client access to `_build_event_rows` |
| `migrations/20261030160000_trust_safety.sql` | Reports, blocks, hidden events, account deletion, safety-aware feed/detail/join |
| `migrations/20261110190305_review_hardening.sql` | RPC-only event reads, safety-aware Joined list, serialised reports and per-host creation limits |

---

## RPC functions

All functions are `SECURITY DEFINER`, `search_path = public, extensions`.  
App RPCs are callable only by `authenticated` users (`REVOKE` from `public` and `anon`). Internal `_` helpers cannot be called by clients. The profile-creation trigger runs automatically. Direct event SELECT returns no rows, including for hosts; event reads must use RPCs. Profiles still allow owner-only display-name updates.

| Function | Arguments | Returns | Notes |
|----------|-----------|---------|-------|
| `create_event` | `p_title text, p_description text, p_category event_category, p_starts_at timestamptz, p_lat float8, p_lng float8, p_location_name text, p_capacity int` | `event_row` | Validates all fields; rate-limit: max 5 events per user per 24 h |
| `get_nearby_events` | `p_lat float8, p_lng float8, p_radius_km float8, p_category event_category = NULL, p_limit int = 20, p_offset int = 0, p_from timestamptz = NULL, p_to timestamptz = NULL` | `SETOF event_row` | Radius clamped to [0.5, 50] km; limit clamped to [1, 50]; `ST_DWithin`; open + future only; sorted by `starts_at` |
| `get_event` | `p_id uuid, p_lat float8 = NULL, p_lng float8 = NULL` | `event_row` | Returns single event with computed fields |
| `join_event` | `p_event_id uuid` | `event_row` | `SELECT FOR UPDATE` lock; checks: not cancelled, not started, not host, not already joined, not full |
| `leave_event` | `p_event_id uuid` | `event_row` | Not allowed after event start |
| `cancel_event` | `p_event_id uuid` | `event_row` | Host only; must be open and not started |
| `get_hosting_events` | _(none)_ | `SETOF event_row` | Upcoming first (soonest), then past (most recent) |
| `get_joined_events` | _(none)_ | `SETOF event_row` | Excludes hidden events and blocked hosts in either direction; upcoming first, then past |
| `get_attendees` | `p_event_id uuid` | `TABLE(user_id uuid, name text, joined_at timestamptz)` | Host only; ordered by `joined_at ASC` |
| `report_event` | `p_event_id uuid, p_reason text, p_details text = ''` | `void` | One report per user/event; locks the event before counting; hides at 3 distinct reporters |
| `block_user` / `unblock_user` | `p_blocked_id uuid` | `void` | Updates caller-owned block relationships |
| `get_blocked_users` | _(none)_ | `TABLE(user_id uuid, name text, blocked_at timestamptz)` | Caller-owned blocks |
| `delete_account` | _(none)_ | `void` | Deletes the caller's auth account; cascades profile, hosted events, attendance, reports and blocks |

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


## Refresh demo events

Run the seed again to add future replacements for expired demo events:

```powershell
psql "<your-connection-string>" -v ON_ERROR_STOP=1 -f supabase/seed.sql
```

The seed skips matching open future events. It leaves historical events and real user data intact; repeated runs while those events are upcoming do not duplicate them.

## Review regression checks

Local app checks (no credentials):

```powershell
node --test scripts/review-fixes.test.mjs
npx tsc --noEmit
npx expo-doctor@latest
```

After applying migrations, run the SQL regression on a test project using psql:

```powershell
psql "<test-project-connection-string>" -v ON_ERROR_STOP=1 -f supabase/tests/review_hardening.sql
```

It uses temporary test accounts inside a transaction and rolls back all test changes. It verifies RLS, bidirectional blocks, hidden Joined events, reporting thresholds and the creation limit. Parallel request behaviour still needs multi-session verification; these SQL checks are sequential.

## Legal site configuration

The site is not deployed yet. Replace `{{APP_NAME}}` and `{{CONTACT_EMAIL}}` throughout `web/`, review the drafts, deploy that folder, then set `SITE_URL` in `src/lib/links.ts` to the HTTPS origin (without a trailing slash). Until then the app shows an unpublished-page message instead of opening a placeholder domain. The legal pages are drafts, not legal advice.

## Edge Functions

Notifications are deferred by the owner. No Edge Function exists to deploy or schedule yet. When implemented, deployment will use `npx supabase functions deploy send-push`; do not run it now.


## Phase 5: Google sign-in setup

Confirmed Android identity: package `com.dev.uppal`, display name `Spot`, scheme `spotrn`.
No new database migration or Google secret in the app is needed.

### Google Cloud Console

1. Open Google Cloud Console, use the project selector, and select or create the project for Spot.
2. Open **Google Auth Platform > Branding** (or **APIs & Services > OAuth consent screen > Get started**). Enter `Spot`, your support email and developer contact email.
3. Open **Audience**, choose **External** if this is a personal Google account, and add your tester Google accounts under **Test users** while the app is in Testing.
4. Open **Data Access > Add or remove scopes** and select `openid`, `userinfo.email` and `userinfo.profile` only.
5. Open **Clients > Create client > Web application**. Name it `Spot Supabase`.
6. In another tab open **Supabase Dashboard > your project > Authentication > Sign In / Providers > Google**. Copy its **Callback URL (for OAuth)**, normally `https://<project-ref>.supabase.co/auth/v1/callback`.
7. In the Google Web client, add that HTTPS URL under **Authorized redirect URIs**, then create the client. This is the Supabase URL, not the `spotrn` URL. No JavaScript origin is needed for this native browser flow.
8. Copy the client ID and secret into the Supabase Google provider form, enable it and save. Keep the secret only in Supabase; never add it to app env variables, source files, screenshots or chat.

### Supabase redirects and accounts

1. Open **Authentication > URL Configuration > Redirect URLs > Add URL**.
2. Add exactly `spotrn://auth/callback` and save.
3. Leave email authentication and the current OTP email template enabled.
4. Supabase automatically links identities sharing a verified email. Do not insert a second profile or manually copy profile rows. Test the same-email path with an existing OTP account and confirm its auth user ID/profile stays the same in **Authentication > Users** and **Table Editor > profiles**.

### Physical Android test

Expo Go cannot register this app's custom scheme. Rebuild the app after setting the package/name; restarting Metro alone does not update native identity. With Android Studio/Android SDK and JDK installed, enable USB debugging on the phone and connect it:

```powershell
npx expo run:android --device
```

For later sessions with that development build:

```powershell
npx expo start --dev-client
```

Check Google success returns to Home; browser Back/cancel returns cleanly; failed network permits retry; email OTP still works; sign-out/relogin works with both methods; an existing verified-email account keeps its profile and events. Test light and dark modes. A callback after the app was closed should finish sign-in if its stored PKCE verifier is still available; otherwise start a fresh sign-in from the error screen.

References: https://supabase.com/docs/guides/auth/social-sign-in/auth-google and https://supabase.com/docs/guides/auth/native-mobile-deep-linking


## Phase 6 (notifications deferred)

Push the new `20261112145559_event_date_filters.sql` migration before running this app version.
It replaces the old six-argument feed RPC with an eight-argument RPC with optional bounds.
Existing callers omitting those bounds still work. No public/anonymous event access was added.
`p_from` is inclusive and `p_to` exclusive; both are UTC instants. Home calculates IST calendar days.
Today ends at the next IST midnight. This weekend means Sat/Sun; on Sunday it shows the rest of Sunday.
Anytime still excludes past, cancelled, hidden and blocked events. Feed pages remain 20 events.
The checked-in database types include the new arguments provisionally; regenerate from your database:

```powershell
npx supabase db push --linked
npx supabase gen types typescript --linked | Out-File -Encoding utf8 src/types/database.ts
npx tsc --noEmit
```

### Share links

Until `SITE_URL` is configured in `src/lib/links.ts`, sharing sends the native `spotrn://event/<id>` link.
Deploy `web/` as the root directory of a static Vercel project; `web/vercel.json` routes `/e/<id>` to
`event.html`. Set `SITE_URL` to its HTTPS origin. Messages then include both the HTTPS and app links.
The page only offers Open in Spot; it makes no Supabase request and displays no public event preview.
If using another static host, configure the equivalent `/e/*` rewrite to `/event.html` yourself.
GitHub Pages has no equivalent rewrite by default. Android App Links are not configured: HTTPS opens
this page, and its button opens the installed app. Test both a signed-in and signed-out recipient.

NetInfo is a new native dependency. Rebuild the installed development client, then start Metro:

```powershell
npx expo run:android --device
npx expo start --dev-client
```

### Automated checks

Local regression checks need no credentials:

```powershell
node --test scripts/review-fixes.test.mjs
npx tsc --noEmit
npx expo-doctor@latest
```

Use a **disposable Supabase test project** with all migrations applied for the live tests.
They create temporary confirmed users and events, sign in using password authentication (enable that
on the test project), then delete only the accounts they created in a `finally` block.
The concurrency test creates 11 accounts: one host and ten competing attendees.
Security tests require actual permission-denied codes, so a missing RPC cannot silently pass.
Never use production credentials or put keys in files, Expo env variables, or chat.
PowerShell 7.3+ commands (masked input):

```powershell
$env:SUPABASE_URL = Read-Host 'Test project URL'
$env:SUPABASE_PUBLISHABLE_KEY = Read-Host -MaskInput 'Test project publishable key'
$env:SUPABASE_SERVICE_ROLE_KEY = Read-Host -MaskInput 'Test project service role key'
node scripts/test-concurrency.mjs
node scripts/test-security.mjs
Remove-Item Env:SUPABASE_SERVICE_ROLE_KEY
Remove-Item Env:SUPABASE_PUBLISHABLE_KEY
Remove-Item Env:SUPABASE_URL
```

Keys come only from the shell; scripts do not load `.env.local`. Auth rate limits can fail fixture
sign-ins: wait and retry on the test project rather than weakening production settings. If a process
is forcibly stopped or cleanup reports failure, remove only its `spot-test-` accounts in the test
project's Authentication > Users. Successful cleanup cascades their events and attendance.

Phone checks: change date/category filters in List and Map, scroll more than 20 events, share an event,
open its link signed in and after sign-in, turn airplane mode on/off and retry, deny location, and
repeat in dark mode. Verify date boundaries using events around IST midnight and the weekend.
Notifications and optional cover images are not implemented in this phase slice.
