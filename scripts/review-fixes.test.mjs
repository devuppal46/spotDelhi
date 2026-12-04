import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';
import ts from 'typescript';

// Exercise the real helpers with platform adapters; no app startup or credentials.
function loadModule(path, imports = {}) {
  const source = readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.React, esModuleInterop: true },
  });
  const module = { exports: {} };
  runInNewContext(outputText, {
    URL,
    setTimeout,
    clearTimeout,
    module,
    exports: module.exports,
    require(name) {
      assert.ok(name in imports, `Unexpected import: ${name}`);
      return imports[name];
    },
  }, { filename: path });
  return module.exports;
}

test('auth helpers send OTP and verification inputs without managing sessions', async () => {
  const calls = [];
  const actions = loadModule('src/lib/authActions.ts', {
    '@/lib/supabase': { supabase: { auth: {
      signInWithOtp: async (args) => { calls.push(args); return { error: null }; },
      verifyOtp: async (args) => { calls.push(args); return { error: null }; },
    } } },
  });
  await actions.sendEmailCode('tester@example.invalid');
  await actions.verifyEmailCode('tester@example.invalid', '123456');
  assert.equal(calls[0].email, 'tester@example.invalid');
  assert.equal(calls[0].options.shouldCreateUser, true);
  assert.equal(calls[1].type, 'email');
  assert.equal(calls[1].token, '123456');
});

test('auth failures propagate, including unexpected network rejections', async () => {
  const failure = new Error('Network request failed');
  const actions = loadModule('src/lib/authActions.ts', {
    '@/lib/supabase': { supabase: { auth: {
      signInWithOtp: async () => ({ error: failure }),
      verifyOtp: async () => { throw failure; },
      signOut: async () => ({ error: failure }),
    } } },
  });
  await assert.rejects(actions.sendEmailCode('tester@example.invalid'), (err) => err === failure);
  await assert.rejects(actions.verifyEmailCode('tester@example.invalid', '123456'), (err) => err === failure);
  await assert.rejects(actions.signOut(), (err) => err === failure);
});

test('deletion clears the local session without a global sign-out request', async () => {
  const calls = [];
  const actions = loadModule('src/lib/authActions.ts', {
    '@/lib/supabase': { supabase: { auth: {
      signOut: async (args) => { calls.push(args); return { error: null }; },
    } } },
  });
  await actions.clearDeletedAccountSession();
  assert.equal(calls[0].scope, 'local');
});

function safety(storage) {
  return loadModule('src/components/SafetyTipsCard.tsx', {
    '@react-native-async-storage/async-storage': storage,
    'react-native-safe-area-context': { useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) },
    react: {},
    'react-native': { StyleSheet: { create: (styles) => styles } },
    '@/lib/theme': loadModule('src/lib/theme.ts', { '@/lib/themePreference': {} }),
    '@/components/Button': {},
  });
}

test('safety tips show on storage read/write failures instead of blocking an action', async () => {
  const readFails = safety({ getItem: async () => { throw new Error('Storage unavailable'); } });
  assert.equal(await readFails.checkShowSafetyTips('join'), true);
  const writeFails = safety({ getItem: async () => null, setItem: async () => { throw new Error('Disk full'); } });
  assert.equal(await writeFails.checkShowSafetyTips('post'), true);
  await writeFails.acknowledgeSafetyTips('post');
  assert.equal(await writeFails.checkShowSafetyTips('post'), true);
});

test('join and post safety tips have separate persisted flags', async () => {
  const flags = new Map();
  const tips = safety({ getItem: async (key) => flags.get(key), setItem: async (key, value) => flags.set(key, value) });
  assert.equal(await tips.checkShowSafetyTips('join'), true);
  assert.equal(await tips.checkShowSafetyTips('join'), true);
  await tips.acknowledgeSafetyTips('join');
  assert.equal(await tips.checkShowSafetyTips('join'), false);
  assert.equal(await tips.checkShowSafetyTips('post'), true);
});

test('friendlyError recognises plain Supabase network errors and preserves RPC messages', () => {
  const { friendlyError } = loadModule('src/lib/format.ts');
  assert.equal(friendlyError({ message: 'Failed to fetch' }), "Can't reach Spot right now. Check your connection and try again.");
  assert.equal(friendlyError({ message: 'Sorry, this event is full.' }), 'Sorry, this event is full.');
});

function google(auth, browser) {
  return loadModule('src/lib/googleAuth.ts', {
    '@/lib/supabase': { supabase: { auth } },
    'expo-web-browser': { openAuthSessionAsync: browser },
  });
}

test('Google uses the browser code flow and deduplicates simultaneous requests/exchanges', async () => {
  let starts = 0;
  let exchanges = 0;
  const actions = google({
    signInWithOAuth: async (args) => {
      starts++;
      assert.equal(args.provider, 'google');
      assert.equal(args.options.skipBrowserRedirect, true);
      assert.equal(args.options.redirectTo, 'spotrn://auth/callback');
      return { data: { url: 'https://provider.invalid/authorize' }, error: null };
    },
    exchangeCodeForSession: async (code, options) => {
      exchanges++;
      assert.equal(code, 'test-code');
      assert.equal(options.flowId, 'test-flow');
      return { error: null };
    },
  }, async () => ({ type: 'success', url: 'spotrn://auth/callback?code=test-code&sb_flow_id=test-flow' }));
  const first = actions.signInWithGoogle();
  assert.equal(first, actions.signInWithGoogle());
  assert.equal(await first, 'success');
  await actions.completeGoogleSignIn('spotrn://auth/callback?code=test-code&sb_flow_id=test-flow');
  assert.equal(starts, 1);
  assert.equal(exchanges, 1);
});

test('Google cancellation permits a fresh attempt and never exchanges a code', async () => {
  let opens = 0;
  const actions = google({
    signInWithOAuth: async () => ({ data: { url: 'https://provider.invalid' }, error: null }),
    exchangeCodeForSession: async () => assert.fail('Cancelled flow exchanged code'),
  }, async () => { opens++; return { type: 'cancel' }; });
  assert.equal(await actions.signInWithGoogle(), 'cancelled');
  assert.equal(await actions.signInWithGoogle(), 'cancelled');
  assert.equal(opens, 2);
});

test('Google rejects wrong callbacks, missing codes, provider errors and network failures', async () => {
  const actions = google({ exchangeCodeForSession: async () => assert.fail('Invalid callback exchanged code') });
  await assert.rejects(actions.completeGoogleSignIn('not-a-url'));
  await assert.rejects(actions.completeGoogleSignIn('https://other.invalid/auth/callback?code=x'));
  await assert.rejects(actions.completeGoogleSignIn('spotrn://auth/callback'));
  await assert.rejects(actions.completeGoogleSignIn('spotrn://auth/callback?error=access_denied'));
  const offline = google({ signInWithOAuth: async () => { throw new Error('Network request failed'); } });
  await assert.rejects(offline.signInWithGoogle(), /Network request failed/);
  await assert.rejects(offline.signInWithGoogle(), /Network request failed/);
});


test('browse date ranges use IST midnights and the current Sat/Sun weekend', () => {
  const { browseDateRange } = loadModule('src/lib/format.ts');
  assert.deepEqual(JSON.parse(JSON.stringify(browseDateRange('anytime'))), {});
  const today = browseDateRange('today', new Date('2026-11-12T20:00:00Z'));
  assert.equal(today.from, '2026-11-12T18:30:00.000Z');
  assert.equal(today.to, '2026-11-13T18:30:00.000Z');
  for (const instant of ['2026-11-12T10:00:00Z', '2026-11-14T10:00:00Z']) {
    const weekend = browseDateRange('weekend', new Date(instant));
    assert.equal(weekend.from, '2026-11-13T18:30:00.000Z');
    assert.equal(weekend.to, '2026-11-15T18:30:00.000Z');
  }
  const sunday = browseDateRange('weekend', new Date('2026-11-15T10:00:00Z'));
  assert.equal(sunday.from, '2026-11-14T18:30:00.000Z');
  assert.equal(sunday.to, '2026-11-15T18:30:00.000Z');
  assert.equal(browseDateRange('today', new Date('2026-12-31T20:00:00Z')).to, '2027-01-01T18:30:00.000Z');
});

test('nearby API sends date bounds and preserves the page size', async () => {
  const calls = [];
  const { getNearbyEvents } = loadModule('src/lib/api.ts', {
    '@/lib/supabase': { supabase: { rpc: async (name, args) => { calls.push({ name, args }); return { data: [], error: null }; } } },
  });
  await getNearbyEvents({ lat: 28.63, lng: 77.21, from: '2026-11-13T18:30:00Z', to: '2026-11-15T18:30:00Z' });
  assert.equal(calls[0].args.p_from, '2026-11-13T18:30:00Z');
  assert.equal(calls[0].args.p_to, '2026-11-15T18:30:00Z');
  assert.equal(calls[0].args.p_limit, 20);
  await getNearbyEvents({ lat: 28.63, lng: 77.21 });
  assert.equal(calls[1].args.p_from, null);
  assert.equal(calls[1].args.p_to, null);
});

test('share links work before site deployment without a placeholder domain', () => {
  const { eventShareLinks } = loadModule('src/lib/links.ts');
  const links = eventShareLinks('9dcfa133-6730-4a30-918a-1f4262432b75');
  assert.equal(links.app, 'spotrn://event/9dcfa133-6730-4a30-918a-1f4262432b75');
  if (links.web !== null) assert.match(links.web, /^https:\/\//);
});


test('event web handoff accepts only UUID paths and builds the native link safely', () => {
  const html = readFileSync(new URL('../web/event.html', import.meta.url), 'utf8');
  const script = html.match(/<script>([\s\S]*?)<\/script>/)[1];
  for (const path of ['/e/9dcfa133-6730-4a30-918a-1f4262432b75', '/e/invalid', '/e/<script>']) {
    const elements = { open: { hidden: true }, help: {} };
    runInNewContext(script, { location: { pathname: path }, document: { getElementById: (id) => elements[id] } });
    if (path.endsWith('1f4262432b75')) {
      assert.equal(elements.open.href, 'spotrn://event/9dcfa133-6730-4a30-918a-1f4262432b75');
      assert.equal(elements.open.hidden, false);
    } else {
      assert.equal(elements.open.hidden, true);
      assert.match(elements.help.textContent, /invalid/);
    }
  }
});

test('venue markers merge across cell boundaries and separate on zoom, preserving same-venue events', () => {
  const { groupVenues } = loadModule('src/lib/mapGroups.ts');
  const events = [
    { id: 'a', category: 'games', lat: 28.6, lng: 77.1999 },
    { id: 'b', category: 'debate', lat: 28.6, lng: 77.2001 },
    { id: 'c', category: 'other', lat: 28.6, lng: 77.1999 },
  ];
  const groupAt = delta => groupVenues(events, { latitudeDelta: delta, longitudeDelta: delta }, 440, 440);
  assert.deepEqual(Array.from(groupAt(0.1), group => group.events.length), [3]);
  const zoomed = groupAt(0.001);
  assert.deepEqual(Array.from(zoomed, group => group.events.length), [2, 1]);
  assert.deepEqual(Array.from(zoomed[0].events, event => event.id), ['a', 'c']);
});

test('Home groups events across UTC dates by Delhi midnight', () => {
  const { groupEventsByDay, formatEventTime } = loadModule('src/lib/format.ts');
  const events = [
    { startsAt: '2026-12-05T18:29:00Z' },
    { startsAt: '2026-12-05T18:30:00Z' },
    { startsAt: '2026-12-06T01:00:00Z' },
  ];
  const sections = groupEventsByDay(events);
  assert.deepEqual(Array.from(sections, day => [day.key, day.weekday, day.data.length]), [
    ['2026-12-05', 'Saturday', 1],
    ['2026-12-06', 'Sunday', 2],
  ]);
  assert.equal(formatEventTime(events[1].startsAt), '12 AM');
});

test('returning from settings recovers device location without a second permission prompt', async () => {
  let granted = false;
  const api = {
    PermissionStatus: { GRANTED: 'granted' },
    Accuracy: { High: 5, Balanced: 3 },
    hasServicesEnabledAsync: async () => true,
    getForegroundPermissionsAsync: async () => ({
      status: granted ? 'granted' : 'denied', canAskAgain: false, android: { accuracy: 'fine' },
    }),
    getCurrentPositionAsync: async options => {
      assert.equal(options.accuracy, 5);
      assert.equal(options.mayShowUserSettingsDialog, false);
      return { coords: { latitude: 28.65, longitude: 77.23 } };
    },
  };
  const { resolveBrowseLocation } = loadModule('src/lib/location.ts', { 'expo-location': api });
  assert.equal((await resolveBrowseLocation(false)).isFallback, true);
  granted = true;
  const result = await resolveBrowseLocation(false);
  assert.equal(result.isFallback, false);
  assert.equal(result.lat, 28.65);
  assert.equal(result.lng, 77.23);
});
