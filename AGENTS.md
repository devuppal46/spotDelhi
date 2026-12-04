# Spot (React Native): agent guide

Delhi NCR in-person events app. People discover events near them, join with one tap, or host their own. Goal: get people off their phones and meeting offline (book readings, debates, poetry, sports, games, festive stuff).

Stack: Expo SDK 58, TypeScript, Expo Router, Supabase (Postgres + PostGIS, Auth, RLS, RPCs). Android first.
Scale targets: 100 testers now, 10,000 users later without a rewrite.
The owner is a student developer, beginner at app dev. Environment is Windows PowerShell. Keep user-facing summaries short and casual, and give exact commands for anything manual.

---

## 1. How to work

1. The user says "Run Phase N". Do only that phase. Never start the next one.
2. Before coding: read this file, the phase spec, the existing code it touches, and the migrations in `supabase/migrations/` when backend behavior matters. Write a short plan (5 to 10 lines) and then execute. Do not ask questions unless a "STOP AND ASK" item applies.
3. Work in small steps. After each logical chunk run `npx tsc --noEmit`.
4. Finish with the Definition of Done (section 3).
5. End your reply with: (a) files created or changed, (b) a "Manual steps for you" list with exact commands, (c) a "Test checklist" the user can run on a phone, (d) any bug you noticed but did not fix.
6. Update the Status checklist (section 2) when a phase passes its checks.
7. Never invent requirements. If a spec is silent, choose the simplest option and mention it in your summary.

### STOP AND ASK the user before:
- choosing the Android package name / bundle id (permanent once published)
- creating or using any API key, service account, or paid service
- anything that deletes data, drops tables, or edits an already pushed migration
- adding a dependency that needs a custom native build, unless the phase says so

---

## 2. Status

- [x] Phase 0: foundation (theme, fonts, tabs, Supabase client, Query)
- [x] Phase 1: database (schema, RLS, RPCs, seed)
- [x] Phase 2: auth (email OTP), real feed, event detail, join/leave, profile
- [x] Phase 3: post event, location picker, My Events, manage, map view
- [x] Phase 3 hotfix: fix get_nearby_events paging (LIMIT/OFFSET in CTE before ARRAY_AGG), revoke _build_event_rows from authenticated, auth.tsx INITIAL_SESSION race fix, sign-in double-submit guard
- [x] Phase 4: trust and safety, account deletion, legal pages (store submission blockers)
- [x] Phase 5: Google sign-in and PhonePe AppStore identity foundation (completed by owner)
- [ ] Phase 6: notifications, polish, sharing, tests, resilience (non-notification work implemented; DB/device verification pending; notifications deferred by owner)
- [ ] Phase 7: PhonePe AppStore release (monitoring, Android identity, EAS profiles, assets and release guide implemented; credentials, legal deployment, signed-device verification and store submission pending)

Review hardening (Phases 0–4): implemented. Owner confirmed remote migrations are up to date and regenerated database types. Legal pages are deployed at https://spotdelhi.vercel.app. Physical-device verification remains pending.

Pre-build reliability review (2026-11-28): offline writes fail without queuing, foreground refresh is connected, join/post safety confirmations are guarded, map pagination and fallback-location feedback are available, and EAS validates required build variables. SDK-compatible dependencies updated; TypeScript, 20 local regression tests, Expo Doctor (20/20), and Android prebuild pass. The Room startup fix still needs a fresh signed APK test. Six moderate npm audit findings remain in transitive Expo/Sentry tooling dependencies; no forced downgrades applied. Notifications remain deferred.

UI migration (2026-11-28): owner approved React Native Paper and chose concept A (editorial). Paper 5 is integrated with the existing light/dark theme and shared Button. Home uses a single Filters control, a draft/apply filter sheet, removable active chips, and editorial Paper event cards. Layout still needs physical-device/large-text visual verification; remaining screen redesigns are not complete. Keep plain StyleSheet and theme tokens for custom layouts.

---

## 3. Hard rules and Definition of Done

### Architecture
- Source lives in `src/`: `src/app` (routes), `src/components`, `src/hooks`, `src/lib`, `src/types`.
- Styling: plain `StyleSheet` only. Colors, spacing, radii, fonts come from `src/lib/theme.ts` (`useTheme()`). No hardcoded hex colors outside `theme.ts`. No NativeWind or Tailwind.
- Brand: blue accents (`#2459D3` light, `#82ABFF` dark), neutral surfaces, monochrome primary buttons, DM Sans throughout. Light and dark mode both must look right.
- All Supabase RPC and table calls live ONLY in `src/lib/api.ts`. Screens use hooks in `src/hooks/`. Hooks use TanStack Query with a query key factory. Every mutation invalidates the affected queries.
- All errors shown to users go through `friendlyError()` in `src/lib/format.ts`. Postgres `raise exception` messages are the user-facing messages, so keep them friendly.
- Auth: `src/lib/auth.tsx` uses `onAuthStateChange` as the single source of truth. Never `await` a Supabase call inside that callback (deadlock). Route protection uses `Stack.Protected`. Google is the primary sign-in option; email OTP remains available as a fallback.
- Time: store UTC (timestamptz), display in IST (Asia/Kolkata).
- Fallback location when GPS is off, denied, or outside Delhi NCR: Connaught Place (28.6315, 77.2167). Delhi box: lat 28.40 to 28.89, lng 76.83 to 77.35.
- Install packages with `npx expo install` (not plain npm) so versions match SDK 58. TanStack Query is the exception (`npm install`).
- `.expo/` is generated. Never edit it.
- Do not leave `console.log` in code, except the two temporary auth logs in `sign-in.tsx` which Phase 7 removes.

### Database
- Backend logic = Postgres RPC functions (`security definer`, `set search_path = public, extensions`, `revoke execute from public, anon`, `grant execute to authenticated`). The Supabase client cannot do transactions, so multi-step rules (join, create, cancel, report, delete) must be RPCs.
- Direct table writes from the app are blocked by RLS. New tables get RLS enabled and policies written in the same migration.
- NEVER edit a migration that was already pushed (`20240001`, `20240002`, `20240003` and any later pushed one). Always add a new file with `npx supabase migration new <name>` and use `create or replace function` / `alter table`. If you change a function signature, drop the old signature explicitly so there is no ambiguous overload.
- PostGIS names MUST be schema qualified in migrations and seed: `extensions.geometry`, `extensions.geography`, `extensions.ST_DWithin`, etc. (the push session does not have `extensions` on its search_path).
- Helper functions that start with `_` must not be executable by `anon` or `authenticated`.
- The agent cannot push to the remote DB. The user runs:
  `npx supabase db push --linked`
  then regenerates types:
  `npx supabase gen types typescript --linked | Out-File -Encoding utf8 src/types/database.ts`
  (Windows: plain `>` writes the wrong encoding.) No Docker, so never run `supabase start`.
- Existing schema: tables `profiles`, `events` (host_id, title, description, category, starts_at, location geography, lat/lng generated, location_name, capacity, status, created_at), `attendance` (event_id, user_id, joined_at). Enums `event_category` (debate, book_reading, games, festive, other), `event_status` (open, cancelled). RPCs: `create_event`, `get_nearby_events`, `get_event`, `join_event`, `leave_event`, `cancel_event`, `get_hosting_events`, `get_joined_events`, `get_attendees`, helper `_build_event_rows`, composite type `event_row`. Read `supabase/migrations/` to confirm exact signatures before use.
- Business rules (enforced inside the RPCs; exact error messages are in `supabase/migrations/`): title 1 to 80, description max 2000, location name 1 to 120, capacity 2 to 500, start must be in the future, max 5 events created per user per 24 hours, join uses `SELECT ... FOR UPDATE` on the event row, host cannot join own event, no leave after start, cancel only by host before start.

### Secrets
- App env vars are `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY` (value is a `sb_publishable_...` key; the variable name stays `ANON_KEY`). Stored in `.env.local` (gitignored).
- NEVER put in the repo or any `EXPO_PUBLIC_` var: Supabase secret key / service_role, DB password, Resend API key, Firebase service account JSON, signing keystores. Scripts that need the service role key read it from the shell environment only.

### Definition of Done (every phase)
1. `npx tsc --noEmit` clean.
2. `npx expo-doctor@latest` clean.
3. `Get-ChildItem src -Recurse -Include *.ts,*.tsx | Where-Object { $_.Name -ne "theme.ts" } | Select-String "#[0-9A-Fa-f]{6}"` returns nothing.
4. `Get-ChildItem src -Recurse -Include *.ts,*.tsx | Select-String "supabase\.(rpc|from)"` shows only `src/lib/api.ts` (plus `auth.tsx` for auth calls).
5. Every new screen has loading, empty, and error states, and works in light and dark mode.
6. Every new table has RLS on; every new function is locked to `authenticated`.
7. Suggested commit message given to the user, e.g. `feat: phase 3 post, my events, manage, map`.

---

## 4. Source of truth

Work only inside this repo. Never read, copy from, or modify anything outside it (parent folders, other projects, any older app). If a `docs/` folder exists, ignore it.

Truth lives here:
- `supabase/migrations/`: schema, RLS, RPC signatures, exact error messages
- `src/types/database.ts`: generated DB types
- `src/lib/theme.ts`, `src/lib/categories.ts`, `src/lib/format.ts`, `src/lib/api.ts`, `src/components/`: existing tokens and reusable pieces. Reuse them, do not duplicate.
- The phase specs below

---

## 5. Phases

### Phase 3: Post event, location picker, My Events, Manage, Map view

No new migrations expected. If an RPC has a bug, report it, do not silently patch an applied migration.
Reuse the existing `EventCard`, `CategoryFilterBar`, `SkeletonCard`, and `MessageState` components.

1. Hooks (`src/hooks/useEvents.ts`): `useHostingEvents`, `useJoinedEvents`, `useAttendees(eventId)`, `useCreateEvent`, `useCancelEvent`. Mutations invalidate feed, event detail, my-events.
2. Post tab: scrollable form inside `KeyboardAvoidingView`.
   - Title (counter, max 80), description (multiline, max 2000), category chips (5, no "All").
   - Date and time via `@react-native-community/datetimepicker`, must be in the future, shown in IST.
   - Capacity stepper (min 2, max 500, default 10).
   - "Choose location" row opens the picker and shows the chosen name.
   - Client validation mirrors server rules and messages, inline errors, no double submit.
   - Success: reset form, go to `/event/[id]`, show a success toast.
3. `src/app/location-picker.tsx`: full screen modal, `react-native-maps` `MapView` starting at `resolveBrowseLocation()`. Tap or drag a marker, name input (required, max 120), Confirm disabled until pin and name exist. Return `{lat, lng, name}` to Post (router params or a tiny module store, keep it simple).
4. My Events tab: segmented control Hosting / Joined, `FlatList` of `EventCard`, pull to refresh, skeletons, empty and error states with retry. Past events dimmed.
5. Restructure `event/[id].tsx` into `event/[id]/index.tsx` and add `event/[id]/manage.tsx`. Manage is host only (redirect back otherwise): attendee list (name, joined time, count vs capacity) and "Cancel event" with a confirm `Alert`. After cancel go back and refresh. Enable the Manage button on the detail screen for hosts.
6. Home map view: List / Map toggle. `components/EventsMap.tsx` centers on the browse location, one `Marker` per event, tapping a marker shows a bottom card that opens `/event/[id]`. Uses the same data and category filter as the list (no second fetch).

Test checklist: empty form errors, past date rejected, capacity 1 rejected, create event end to end, it appears on Home and in Hosting, Manage shows attendees from a second account, Cancel removes it from Home, 6th event in 24 hours is rejected, map pins open details.

---

### Phase 4: Trust and safety, account deletion, legal pages

A public app-store submission requires report/block controls for user-generated content, in-app account deletion plus a public deletion URL, and a privacy policy URL. Events are meetings between strangers, so safety tips matter.

Migration `<ts>_trust_safety`:
- `event_reports` (id, event_id fk cascade, reporter_id fk profiles cascade, reason check in ('spam','unsafe','inappropriate','fake','other'), details text max 500, created_at, unique(event_id, reporter_id)).
- `user_blocks` (blocker_id, blocked_id, created_at, primary key both, check blocker <> blocked).
- `events.is_hidden boolean not null default false`.
- RLS on both new tables: users can select only their own rows, no direct writes.
- RPCs: `report_event(event_id, reason, details)` (auto-sets `is_hidden = true` when 3 distinct users reported it), `block_user(user_id)`, `unblock_user(user_id)`, `get_blocked_users()`, `delete_account()` (security definer, deletes the caller from `auth.users`; cascades clean up profile, hosted events, attendance).
- Recreate `get_nearby_events`, `get_event`, `join_event` (via `create or replace`) so they exclude hidden events and hide events where host and caller have blocked each other in either direction. `get_hosting_events` still shows the host their own hidden events.

App:
- Event detail: overflow menu with "Report event" (reason picker plus optional details) and "Block host". Confirm dialogs, success toasts.
- Profile: Settings section with Blocked users (list plus unblock), Privacy Policy and Terms (open URLs from a `src/lib/links.ts` constants file, placeholder until the site is live), Delete account (confirm screen, user types `DELETE`, calls `delete_account`, signs out, clears the Query cache).
- Meeting safety tips: short card shown on the first Join and on the first Post (flag in AsyncStorage): meet in public places, tell a friend, trust your gut, report anything off.
- `web/` folder with a plain static site (no framework): `index.html` (landing), `privacy.html`, `terms.html`, `delete-account.html` (explains in-app deletion steps and how to request deletion by email). Use `{{CONTACT_EMAIL}}` and `{{APP_NAME}}` placeholders. Privacy must cover: Google and email OTP authentication, email, display name, events and RSVPs, location used on-device to find nearby events (user location is not stored on the server, event locations are), Supabase hosting, Resend for email, push tokens (Phase 6), crash and analytics tools (Phase 7), deletion rights. Mention in your summary that these are drafts, not legal advice.

Manual steps for the user: run `db push` and type generation; fill the contact email in `web/`; deploy `web/` free on Vercel or GitHub Pages; put the real URLs into `src/lib/links.ts`.

Test checklist: report an event 3 times from 3 accounts and it disappears from the feed; block a host and their events vanish both ways; delete account fully signs out and the user's events are gone; links open.

---

### Phase 5: Google sign-in and PhonePe AppStore identity foundation

Google is the main sign-in path. Email OTP stays available for users who prefer it or cannot use Google. This phase establishes the permanent Android identity before any PhonePe AppStore release work.

STOP AND ASK first: Android package name, app display name, and confirmation that the user can configure the required Google Cloud and Supabase Auth settings. Do not choose the package name. It is permanent after the first store release.

App:
- Add a prominent `Continue with Google` button above an `or continue with email` divider on `sign-in.tsx`. Keep the existing email OTP flow unchanged below it.
- Use Supabase Google OAuth with the authorization-code + PKCE flow, opened through Expo's browser flow and returned to the existing custom scheme at `spotrn://auth/callback`. Exchange the returned code for the normal Supabase session; `AuthProvider` remains the only session authority.
- Add a small auth helper in `src/lib/` and keep all Supabase Auth calls there or in `auth.tsx`; the screen must not implement token exchange logic itself.
- Add loading, cancellation, browser-return, and friendly error states. Prevent double taps while a Google authorization request is in progress.
- Existing accounts with the same verified email must continue to reach the same profile. Do not create duplicate profile rows or change RLS.

Manual steps for the user (give exact click paths):
1. In Google Cloud Console, create or select the project, configure the OAuth consent screen, and create the Web OAuth client used by Supabase.
2. In Supabase Dashboard, enable the Google provider, enter the client ID and secret, and add the app callback redirect URL. The client secret stays in Supabase and never enters the repo or an Expo public environment variable.
3. Add the final `spotrn://auth/callback` redirect URL to Supabase Auth's allowed redirects, then test on a physical Android build.

Test checklist: Google button starts the browser flow; success returns to Home with a profile; cancel returns cleanly to sign-in; bad network has a friendly retryable error; email OTP still works; sign out and sign back in with either method; a same-email Google login does not duplicate the profile.

---

### Phase 6: Notifications, polish, sharing, tests, resilience

Android push does not work in Expo Go on SDK 53 and later. This phase needs a development build (`npx expo install expo-dev-client` is already present). Reminders drive retention.

STOP AND ASK first: Firebase project and FCM service-account setup, because it uses external credentials.

Migration `<ts>_push`:
- `push_tokens` (token text primary key, user_id fk profiles cascade, platform, updated_at). RLS: users see only their own rows.
- `notification_queue` (id, user_id, event_id, kind check in ('reminder','cancelled'), title, body, created_at, sent_at, unique(user_id, event_id, kind)). No client access at all (no policies).
- RPCs: `register_push_token(token, platform)` (upsert, moves token to current user), `unregister_push_token(token)`.
- Update `cancel_event` (via `create or replace`) to enqueue a `cancelled` row for every attendee.
- `enqueue_reminders()` plain SQL function: for open events starting in 55 to 65 minutes, enqueue a `reminder` for host and attendees (unique constraint prevents duplicates). Enable `pg_cron` and schedule it every 5 minutes inside the migration.

Edge Function `supabase/functions/send-push/index.ts` (Deno): reads unsent queue rows, joins push tokens, sends via the Expo Push API (`https://exp.host/--/api/v2/push/send`, batches of 100), marks `sent_at`, deletes tokens that return `DeviceNotRegistered`. Uses the function's built-in service role env, never a hardcoded key.

App:
- `expo-notifications` setup, Android notification channel, ask permission after the first successful join or event creation (not on app launch), register token after login, unregister on sign out.
- Tapping a notification opens `/event/[id]` (deep link by data payload).
- Profile settings toggle for notifications.

Manual steps for the user (give exact commands and click paths):
1. Firebase console: create project, add Android app with the package name, download `google-services.json`, add it to the project root (gitignored, or use an EAS file secret).
2. Create an FCM v1 service account key and upload it with `eas credentials`.
3. `npx eas-cli login`, `npx eas-cli build:configure`, `eas build --profile development --platform android`, install the APK on the phone.
4. `npx supabase functions deploy send-push`, then in Supabase Dashboard, Integrations, Cron: schedule an Edge Function call to `send-push` every minute.
5. `db push` and type generation.

Test checklist: create an event starting in about 1 hour, join with a second account, reminder arrives for both; cancel an event, attendees get a notification; tapping opens the event; disabling the toggle stops pushes.

---

1. Date filter chips on Home: Today, This weekend, Anytime. Needs new optional args on `get_nearby_events` (`from`, `to`) in a new migration; drop the old signature explicitly, update `api.ts`, hooks, and regenerate types.
2. Share: share button on event detail using React Native `Share` with a link to `https://<site>/e/<id>` (the `web/` site) and the existing custom scheme `spotrn://event/<id>` handled by Expo Router. If you add a public web preview page, it needs an anon-callable `get_public_event(id)` returning only title, category, start time, place name, spots left, and host display name. STOP AND ASK the user before enabling any anon access.
3. Resilience: global offline banner (`@react-native-community/netinfo`), Expo Router `ErrorBoundary` export, retry buttons everywhere, no crash on slow network or denied permissions.
4. Performance: memoize `EventCard`, `FlatList` tuning (`keyExtractor`, `getItemLayout` if fixed height, `initialNumToRender`), keep the feed page size at 20.
5. Optional (only if the user says yes): event cover image. Supabase Storage bucket `event-covers` (public read, authenticated write to own folder), `events.cover_url`, compress to about 800 px wide WebP (under 150 KB) with `expo-image-manipulator` before upload, thumbnail in the feed, full image on detail. This protects the 5 GB free egress limit.
6. Test scripts in `scripts/` (Node, `.mjs`), reading `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` from the shell environment only:
   - `test-concurrency.mjs`: creates 10 test users, a capacity 3 event, fires 10 parallel `join_event` calls, asserts exactly 3 succeed and 7 get "Sorry, this event is full", then cleans up.
   - `test-security.mjs`: with only the publishable key and no login, asserts `events` and `attendance` return no rows and every RPC is denied; as a normal user asserts they cannot read other users' attendance or call `_` helpers.
7. `supabase/README.md`: how to refresh seed event dates (re-run `seed.sql`, it is idempotent), plus commands for push, types, and functions.

Test checklist: filters change results, sharing opens the app on the right event, airplane mode shows the banner and recovers, both test scripts pass.

---

### Phase 7: PhonePe AppStore release

PhonePe AppStore is the first public distribution target. It accepts APK, AAB, and APKS uploads; create a signed production AAB for the store and use APKs only for internal device testing. Google Play is a later distribution channel, not a Phase 7 requirement.

STOP AND ASK first: confirm the already chosen Android package name, app display name, contact email, Google Maps API key readiness, and that the PhonePe AppStore developer account verification is ready.

Code:
- Remove all temporary `console.log`. Add Sentry (`@sentry/react-native`, follow the Expo setup via `npx expo install` and the config plugin) and PostHog (`posthog-react-native`) with events: `sign_in`, `event_created`, `event_joined`, `event_left`, `event_cancelled`, `report_submitted`. No PII in event properties. DSN and key come from `EXPO_PUBLIC_` env vars (they are public by design). Mention both tools in `web/privacy.html`.
- `app.config.ts` replacing `app.json`: name, slug, scheme, `android.package`, `versionCode`, adaptive icon, splash, `android.config.googleMaps.apiKey` from `process.env.GOOGLE_MAPS_API_KEY`. Permissions: only coarse and fine location (foreground) and notifications. Remove everything unused.
- `eas.json`: `development` (dev client, APK), `preview` (APK, internal), `production` (AAB, `autoIncrement` on versionCode). EAS secrets for the Maps key and any env vars.
- Icon and splash assets (provide a simple blue placeholder if the user has none).

Manual steps for the user (give click paths):
1. Google Cloud: create a Maps SDK for Android key, restrict it to the package name and the EAS signing SHA-1 (`eas credentials`), set `eas secret:create`.
2. Supabase: verify the Resend domain, switch custom SMTP sender to it, check Auth rate limits, upgrade to Pro before public launch (free projects pause after a week of inactivity).
3. Run `eas build --platform android --profile production` and test the resulting signed build on a physical Android phone before upload.
4. PhonePe AppStore Developer Console: complete developer verification; create the app listing; upload the AAB; add a truthful title, description, category, icon, screenshots, privacy-policy URL, terms URL, and account-deletion URL; review the automatically translated listings before submission.
5. Submit for PhonePe AppStore review, respond to any review feedback, and retain the signed-release credentials for future version updates. The exact verification documents depend on whether the account is registered as an individual or organisation.

Draft PhonePe AppStore disclosure notes to include in `docs/phonepe-appstore-submission.md`: collects Google account identity or email address for authentication, display name, user content (events), approximate and precise location (used to show nearby events, processed on device, not stored with the account), push token and diagnostics; data encrypted in transit; users can request deletion in app and on the web; no data sold; no ads.

Final pre-launch checklist: deployed legal pages have real app and contact details; seed events are refreshed or replaced with real ones; 2 or 3 categories are seeded in 2 or 3 neighborhoods first; Google and email OTP login both work in the signed build; crash-free test run on one low-end Android phone and on mobile data; PhonePe AppStore listing accurately matches the app.
