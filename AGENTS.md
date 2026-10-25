# Spot (React Native)
Delhi in-person events app. Expo (SDK 58) + TypeScript + Expo Router + Supabase.

## Rules
- Styling: plain StyleSheet + tokens from lib/theme.ts. No NativeWind/Tailwind.
- Backend: Supabase only. Multi-step rules (join, create, cancel) live in Postgres RPC functions, not in app code.
- Data fetching: TanStack Query. After any mutation, invalidate the relevant queries.
- Types: generated via `npx supabase gen types typescript` into types/database.ts. Never hand-write DB types.
- docs/reference/ is the old Flutter app. Read it for business rules, never edit it, never copy Dart style.
- Install packages with `npx expo install`, not plain npm, for Expo-compatible versions.
- After each task run `npx tsc --noEmit` and fix errors.
- Android first. Delhi fallback location: Connaught Place (28.6315, 77.2167).