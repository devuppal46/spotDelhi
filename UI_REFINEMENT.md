# Spot UI refinement

This is a presentation and accessibility pass, not a phase completion or release sign-off. Existing authentication, queries, navigation and event rules are preserved. No backend, migration, dependency or credential changes were made.

## Design decisions

- Keep the cream surfaces, vermilion brand mark, Fraunces headings and DM Sans body copy. Use contrast-adjusted terracotta for light-mode controls and a lighter warm accent in dark mode.
- Use quiet borders, subtle elevation, rounded cards, 48 dp minimum touch targets and content-sized buttons/inputs. Main content is bounded on larger screens.
- Share focus/error input styling, buttons and segmented controls. Category and utility icons use the existing Ionicons dependency.
- Home separates discovery, category and date controls. Empty feeds offer a relevant next step. Map controls and selected cards can scroll independently.
- Post separates the idea from planning details. Date/location rows accommodate wrapping; capacity controls wrap on narrow screens.
- My Events uses the same selection control as Home and labels upcoming/past sections. Past and cancelled cards avoid double dimming.
- Event details group practical information, distinguish descriptive content and retain all host/safety/share actions.
- Android ripples and press feedback provide interaction feedback. Skeleton shimmer and the event action spring respect reduced motion.

## Files created

- `src/components/Button.tsx`
- `src/components/FormInput.tsx`
- `src/components/SegmentedControl.tsx`
- `src/hooks/useReducedMotion.ts`
- `UI_REFINEMENT.md`

## Files refined

- `src/lib/theme.ts`, `src/lib/categories.ts`
- `src/components/CategoryFilterBar.tsx`, `EventCard.tsx`, `EventsMap.tsx`, `MessageState.tsx`, `SafetyTipsCard.tsx`, `SkeletonCard.tsx`
- `src/app/(tabs)/_layout.tsx`, `index.tsx`, `post.tsx`, `my-events.tsx`, `profile.tsx`
- `src/app/sign-in.tsx`, `src/app/auth/callback.tsx`, `src/app/location-picker.tsx`
- `src/app/event/[id]/index.tsx`, `src/app/event/[id]/manage.tsx`
- `scripts/review-fixes.test.mjs` (safe-area adapter for the existing safety-storage tests)

## Verification

- TypeScript, including unused-local checks: passed.
- Existing `scripts/review-fixes.test.mjs`: all 13 tests passed.
- Android production JS/Hermes export: passed using a repository-local temporary directory to avoid a sandbox temp-file permission failure.
- Source color and Supabase call-boundary checks: passed.
- Expo Doctor: 19/20 passed. Existing versions flagged: `expo` 58.0.24 (expected ~58.0.25), `expo-dev-client` 58.0.19 (expected ~58.0.20), `expo-location` 58.0.21 (expected ~58.0.22). Dependencies were not updated during the UI pass.
- No Android emulator/device was connected. Visual appearance, TalkBack, keyboard behavior and actual interactions still need device verification. An export is not an installed-device test.

## Manual steps for you

From PowerShell in this repo:

```powershell
npx expo start --dev-client
```

Open the existing development build on your phone. No database push or type generation is needed for these UI changes.

To resolve the existing Expo Doctor patch-version warning separately:

```powershell
npx expo install expo expo-dev-client expo-location
npx tsc --noEmit
npx expo-doctor@latest
```

## Phone checklist

- Check every tab and event screen in light and dark mode on a narrow phone and a larger display.
- Increase Android font/display size. Verify buttons, filter labels, dates, long titles/names and form fields wrap without overlap.
- Enable TalkBack: check tab labels, category/segment selection, inputs, disabled actions and loading states.
- Enable reduced motion: verify shimmer and the join/leave spring stop animating.
- Home: category/date filtering, clear filters, List/Map switching, pin selection, card dismissal, refresh and pagination.
- Post: empty-form errors, text counters, category, date/time, capacity limits, location picker, keyboard and successful posting.
- My Events: Hosting/Joined, upcoming/past, empty states and retry.
- Event: join/leave, safety sheet, sharing, host management and cancellation; open report dialog with keyboard and large text.
- Profile: edit/save/cancel, blocked users and unblock, legal links, sign out. Inspect delete confirmation without deleting a real account.
- Authentication: Google start/cancel/return, email code, resend countdown, error recovery and keyboard.
- Airplane mode: offline banner, retained content, errors and recovery after reconnecting.

## Remaining limitations

The existing legal URLs are still unpublished. Device/database verification and deferred release work remain pending as recorded in AGENTS.md. No phase status was marked complete by this UI pass.

Suggested commit: `style: refine Spot screens and accessible shared controls`

## Reference-informed refinement (13 November 2026)

Reviewed public visuals, not signed-in app sessions:
- Instagram's official feed-control mock (2022): https://about.fb.com/news/2022/03/two-new-ways-to-control-your-instagram-feed/
- MakeMyTrip's current Google Play screenshot gallery: https://play.google.com/store/apps/details?id=com.makemytrip

Applied compact navigation, explicit feed controls, scan-friendly date/host information, and shared task-screen headings. These are design interpretations of the references, not copies of their layouts. Spot keeps its own palette, typography, classic map pins and compact sizing. No invented social counts, promotional tiles or nonfunctional buttons were added.

Changed Home to keep its brand header outside the scrolling feed; added an active-filter reset; added IST date badges and host monograms to the shared event card; created ScreenHeading for Post, My Events and Profile. NativeWind was not added: the existing token-based StyleSheet system already supports these changes without a styling migration.

Validation: TypeScript (including unused locals), all 13 existing regression tests, source-boundary checks and diff whitespace checks passed. Expo Doctor remains 19/20 because of the three existing patch-version mismatches listed above. Device screenshot review, TalkBack, large text and keyboard checks remain manual; no physical Android device is connected.

Phone checks for this pass: scroll Home and confirm the brand bar stays visible; change category/date and reset; compare date badges with event details in IST; open cards from Home, My Events and Map; check consistent headings and large-text wrapping in every tab.
Android production JS/Hermes export also passed for this refinement.
