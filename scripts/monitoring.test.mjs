import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';
import ts from 'typescript';

function setup(dev = false, env = {}) {
  const calls = [];
  let sentryOptions, posthogOptions;
  const sentry = { init: options => { sentryOptions = options; }, captureException: error => calls.push(error) };
  class PostHog {
    constructor(key, options) { posthogOptions = options; }
    capture(...args) { calls.push(args); }
    reset() { calls.push('reset'); }
  }
  const module = { exports: {} };
  const source = readFileSync(new URL('../src/lib/monitoring.ts', import.meta.url), 'utf8');
  runInNewContext(ts.transpileModule(source, { compilerOptions: {
    module: ts.ModuleKind.CommonJS, esModuleInterop: true,
  } }).outputText, { module, exports: module.exports, __DEV__: dev, process: { env },
    require: name => name === '@sentry/react-native' ? sentry : PostHog });
  module.exports.initializeMonitoring();
  return { api: module.exports, calls, sentryOptions, posthogOptions };
}
const configured = { EXPO_PUBLIC_SENTRY_DSN: 'test', EXPO_PUBLIC_POSTHOG_KEY: 'test', EXPO_PUBLIC_POSTHOG_HOST: 'https://example.invalid' };
test('monitoring is disabled in development and without configuration', () => {
  for (const result of [setup(true, configured), setup()]) {
    result.api.trackEvent('event_joined');
    assert.equal(result.sentryOptions, undefined);
    assert.equal(result.posthogOptions, undefined);
    assert.equal(result.calls.length, 0);
  }
});
test('analytics sends event names only and disables replay and location enrichment', () => {
  const result = setup(false, configured);
  result.api.trackEvent('report_submitted');
  assert.equal(JSON.stringify(result.calls), '[["report_submitted"]]');
  assert.equal(result.posthogOptions.enableSessionReplay, false);
  assert.equal(result.posthogOptions.disableGeoip, true);
  assert.equal(result.posthogOptions.personProfiles, 'never');
  result.api.resetAnalytics();
  assert.equal(result.calls[1], 'reset');
});
test('Sentry strips identity, requests, text and frame variables while preserving stack location', () => {
  const { sentryOptions } = setup(false, configured);
  const event = { user: { email: 'private' }, request: { url: 'secret' }, extra: {}, contexts: {}, tags: {},
    message: 'private', breadcrumbs: [], exception: { values: [{ value: 'private',
      stacktrace: { frames: [{ filename: 'app.js', lineno: 10, vars: { token: 'secret' } }] } }] } };
  const clean = sentryOptions.beforeSend(event);
  assert.equal(JSON.stringify(clean).includes('private'), false);
  assert.equal(JSON.stringify(clean).includes('secret'), false);
  assert.equal(clean.exception.values[0].stacktrace.frames[0].lineno, 10);
});
