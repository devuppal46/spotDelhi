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
    react: {},
    'react-native': { StyleSheet: { create: (styles) => styles } },
    '@/lib/theme': { Gap: {}, Radius: {} },
  });
}

test('safety tips show on storage read/write failures instead of blocking an action', async () => {
  const readFails = safety({ getItem: async () => { throw new Error('Storage unavailable'); } });
  assert.equal(await readFails.checkShowSafetyTips('join'), true);
  const writeFails = safety({ getItem: async () => null, setItem: async () => { throw new Error('Disk full'); } });
  assert.equal(await writeFails.checkShowSafetyTips('post'), true);
});

test('join and post safety tips have separate persisted flags', async () => {
  const flags = new Map();
  const tips = safety({ getItem: async (key) => flags.get(key), setItem: async (key, value) => flags.set(key, value) });
  assert.equal(await tips.checkShowSafetyTips('join'), true);
  assert.equal(await tips.checkShowSafetyTips('join'), false);
  assert.equal(await tips.checkShowSafetyTips('post'), true);
});

test('friendlyError recognises plain Supabase network errors and preserves RPC messages', () => {
  const { friendlyError } = loadModule('src/lib/format.ts');
  assert.equal(friendlyError({ message: 'Failed to fetch' }), "Can't reach Spot right now. Check your connection and try again.");
  assert.equal(friendlyError({ message: 'Sorry, this event is full.' }), 'Sorry, this event is full.');
});
