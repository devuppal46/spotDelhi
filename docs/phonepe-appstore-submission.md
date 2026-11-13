# PhonePe AppStore submission draft — SpotDelhi

Package: com.dev.uppal. Support: worldneedsdev@gmail.com. Developer verification reported ready by owner. Signed release, real screenshots, public URLs and device checks remain pending. See ../RELEASE.md for commands.

Disclose authentication email/Google identity, display name, event content, attendance, reports/blocks and hosted-event coordinates. Device approximate/precise location is read with permission and sent over HTTPS to Supabase for nearby-event queries; it is NOT stored with the account or as browse-location history. Do not claim it is processed only on-device.

Configured release builds use Sentry crash diagnostics and PostHog anonymous installation identifiers/device-app metadata with six usage events. No account ID, email, display name, event/report text or coordinates are supplied as analytics properties. No session replay, screen/touch autocapture or geolocation enrichment. Providers process network metadata. Verify actual vendor retention settings before completing disclosures.

Notifications are deferred: no push-token collection or reminders in this build. No ads and no data sold. Transport uses HTTPS. Account deletion is available in Profile and by email via the public deletion-help page. Backend deletion removes account/profile, hosted events, attendance and cascaded reports/blocks; provider diagnostic/aggregate records follow vendor retention settings.

Required URLs: privacy, terms, account deletion — NOT DEPLOYED. Review the legal drafts; this is implementation-based disclosure guidance, not legal advice.

Prelaunch: refresh real event dates; start with 2–3 categories in 2–3 neighborhoods; run backend security/concurrency checks with owner credentials; test signed artifact and store signing certificate for Maps; confirm both login methods; verify Sentry source maps and all six analytics events; review translated listings. Do not mark Phase 7 complete before submission and required checks pass.
