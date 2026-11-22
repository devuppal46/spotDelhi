# SpotDelhi — PhonePe AppStore release

Confirmed identity: `com.dev.uppal`, SpotDelhi, worldneedsdev@gmail.com. Keep the existing `spotrn` scheme and `spotrn://auth/callback` redirect. Phase 7 is not complete until credentials, legal deployment, signed-device testing and store review are finished.

## 1. Configure EAS

Run from the repository in PowerShell:

```powershell
npx eas-cli login
npx eas-cli init
npx eas-cli build:configure
```

Retain the profiles already in eas.json. EAS init must link a real project; do not invent its project ID. In Expo dashboard > project > Environment variables, create variables for development, preview and production:

- EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY: plaintext (publishable key only).
- GOOGLE_MAPS_API_KEY: sensitive, available during config resolution. The key is embedded in Android; restrictions, not secrecy, protect it.
- EXPO_PUBLIC_SENTRY_DSN, EXPO_PUBLIC_POSTHOG_KEY and EXPO_PUBLIC_POSTHOG_HOST: plaintext. Use the ingestion host from PostHog, matching your project's region.
- SENTRY_ORG and SENTRY_PROJECT: plaintext.
- SENTRY_AUTH_TOKEN: secret, never EXPO_PUBLIC_. Used only for build-time source map upload.

For local work, fill .env.local using .env.example as a reference. Do not overwrite your existing Supabase values.

Sentry: Settings > Projects > your React Native project > Client Keys (DSN). Settings > Auth Tokens: create a source-map/release upload token. PostHog: Project settings > project API key and ingestion host. No accounts or paid plans were created by this task.

## 2. Maps and signing

```powershell
npx eas-cli credentials --platform android
```

Keep/download the release signing credentials securely. Google Cloud Console > APIs & Services > Library > Maps SDK for Android: enable it. Credentials > your API key > Application restrictions > Android apps: add com.dev.uppal and the EAS signing certificate SHA-1. API restrictions: Maps SDK for Android. If PhonePe re-signs the AAB, also register the store-distributed signing certificate SHA-1 before release. Test the store-installed build; a locally working Maps key may not authorize a re-signed build.

## 3. Legal website and backend

Legal HTML in web/ now has the real app/contact details. These remain drafts, not legal advice. Review retention promises and provider settings before publishing. Monitoring is integrated but only activates in non-development JS with its environment variables; notifications remain deferred and no push tokens are collected.

Deploy web/ as a static site. For example, in Vercel: Add New > Project > import repository > Root Directory web > Framework Other > no build command > deploy. Then set the real HTTPS origin in src/lib/links.ts (SITE_URL). Verify privacy.html, terms.html and delete-account.html from an incognito browser and from Profile. Do not submit while these links are null.

Supabase Dashboard > Authentication > Email/SMTP settings: configure your verified Resend domain and sender; check Authentication > Rate Limits and URL Configuration. Retain spotrn://auth/callback in allowed redirects. Review project production/security checks and consider Pro before public launch; Free projects may pause after low activity. Owner must approve any paid upgrade.

Previous database/device checks are still pending. Only the owner runs:

```powershell
npx supabase db push --linked
npx supabase gen types typescript --linked | Out-File -Encoding utf8 src/types/database.ts
```

## 4. Build and test

```powershell
npx tsc --noEmit
node --test scripts/review-fixes.test.mjs scripts/monitoring.test.mjs
npx expo-doctor@latest
npx tsc --noEmit
node --test scripts/review-fixes.test.mjs scripts/monitoring.test.mjs
npx expo-doctor@latest
npx eas-cli build --platform android --profile preview
npx eas-cli build --platform android --profile production
```

Development and preview produce APKs. Production produces an AAB with remotely incremented versionCode. An AAB cannot be installed directly: use PhonePe's test distribution or generate signed device APKs with Android bundletool, preserving the signing identity. A preview APK is a smoke test, not proof that the submitted AAB works. Fresh cloud builds apply config plugins; do not reuse the old native binary. Ignored local android/ios directories must not be included in the EAS upload.

On a physical low-end Android phone and mobile data: test Google sign-in and email OTP, cancellation/retry, profile creation, feed/date filters, maps with foreground permission denied and granted, post/join/leave/cancel, report/block/unblock, sharing/deep links, sign out and test-account deletion. Check release icon, splash and launcher name. Verify all six events in PostHog without account/content properties. In a private test build trigger a synthetic error and verify a readable Sentry stack/source map, then remove the trigger before submission. No intentional crash button is included in the app.

## 5. PhonePe submission

Developer Console > create app/listing > upload production AAB > enter SpotDelhi, accurate category/description, icon, actual device screenshots and live privacy/terms/deletion URLs. Review automatically translated listings. Supply reviewer access as required through the console, never commit login codes or credentials. Submit after the device checklist passes; retain signing keys and respond to review feedback.

Suggested description: Discover nearby book readings, debates, games and community meetups across Delhi NCR. Join a gathering or host your own. Manage your plans and use built-in report and block controls.

Do not advertise push reminders, cover images or features that are not shipped. Replace seed data with genuine events or clearly identified test gatherings before launch.

## Local verification (13 November 2026)

TypeScript, all 16 regression/monitoring tests, Expo Doctor (20/20), source boundary checks and the Android Hermes export passed. The export does not verify a signed native build. Expo warns that the existing local prebuilt Android project lacks Sentry native configuration; rebuild through the fresh EAS workflow above. Dependency audit reports six moderate advisories in Expo/Sentry tooling chains; no high or critical advisories. Automatic remediation proposed incompatible package downgrades, so those advisories remain unresolved.

## Official documentation

- https://docs.expo.dev/eas/json/
- https://docs.expo.dev/eas/environment-variables/
- https://docs.expo.dev/guides/using-sentry/
- https://posthog.com/docs/libraries/react-native
- https://developer.indusappstore.com/docs/aab
- https://supabase.com/docs/guides/deployment/going-into-prod
