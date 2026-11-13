import * as Sentry from '@sentry/react-native';
import PostHog from 'posthog-react-native';

export type AnalyticsEvent = 'sign_in' | 'event_created' | 'event_joined' | 'event_left' | 'event_cancelled' | 'report_submitted';
let analytics: PostHog | undefined;
let initialized = false;

export function initializeMonitoring() {
  if (initialized || __DEV__) return;
  initialized = true;
  const dsn = process.env.EXPO_PUBLIC_SENTRY_DSN;
  try { if (dsn) Sentry.init({
    dsn,
    sendDefaultPii: false,
    tracesSampleRate: 0,
    enableAutoSessionTracking: false,
    attachScreenshot: false,
    attachViewHierarchy: false,
    beforeBreadcrumb: () => null,
    beforeSend(event) {
      // Keep diagnostic stacks, never user content, URLs, requests or identity.
      delete event.user;
      delete event.request;
      delete event.extra;
      delete event.breadcrumbs;
      delete event.message;
      delete event.contexts;
      delete event.tags;
      for (const exception of event.exception?.values ?? []) {
        exception.value = 'Application error (message redacted)';
        for (const frame of exception.stacktrace?.frames ?? []) delete frame.vars;
      }
      return event;
    },
  });
  } catch { /* Invalid optional monitoring config must not prevent startup. */ }
  const key = process.env.EXPO_PUBLIC_POSTHOG_KEY;
  const host = process.env.EXPO_PUBLIC_POSTHOG_HOST;
  try { if (key && host) analytics = new PostHog(key, {
    host,
    captureAppLifecycleEvents: false,
    enableSessionReplay: false,
    preloadFeatureFlags: false,
    personProfiles: 'never',
    disableGeoip: true,
    errorTracking: { autocapture: false },
  }); } catch { /* The app works without analytics. */ }
}

/** Deliberately accepts no event properties, IDs, names or coordinates. */
export function trackEvent(event: AnalyticsEvent) {
  try { analytics?.capture(event); } catch { /* Analytics cannot block an app action. */ }
}

export function resetAnalytics() {
  try { analytics?.reset(); } catch { /* Session cleanup must still succeed. */ }
}

export function captureAppError(error: Error) {
  if (!__DEV__ && process.env.EXPO_PUBLIC_SENTRY_DSN) Sentry.captureException(error);
}
