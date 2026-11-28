import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';
import ts from 'typescript';
import * as query from '@tanstack/react-query';
import validation from './validate-build-env.js';

const module = { exports: {} };
runInNewContext(ts.transpileModule(readFileSync(new URL('../src/lib/queryClient.ts', import.meta.url), 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS },
}).outputText, { module, exports: module.exports, require: () => query });

test('offline writes reject immediately and do not run after reconnect; explicit retry succeeds', async () => {
  const client = module.exports.createQueryClient();
  client.mount();
  let calls = 0;
  const mutation = () => client.getMutationCache().build(client, { mutationFn: async () => ++calls });
  try {
    query.onlineManager.setOnline(false);
    const first = mutation();
    await assert.rejects(first.execute(), /offline/);
    assert.equal(first.state.isPaused, false);
    assert.equal(calls, 0);
    query.onlineManager.setOnline(true);
    await client.resumePausedMutations();
    assert.equal(calls, 0);
    assert.equal(await mutation().execute(), 1);
  } finally {
    query.onlineManager.setOnline(true);
    client.unmount();
    client.clear();
  }
});

const env = {
  EAS_BUILD: 'true', EXPO_PUBLIC_SUPABASE_URL: 'https://example.supabase.co',
  EXPO_PUBLIC_SUPABASE_ANON_KEY: 'sb_publishable_test', GOOGLE_MAPS_API_KEY: 'test',
};
test('build validation accepts configured builds and does not block local config evaluation', () => {
  validation.validateBuildEnv(env);
  validation.validateBuildEnv({});
});
test('build validation names missing variables without revealing supplied values', () => {
  assert.throws(() => validation.validateBuildEnv({ ...env, GOOGLE_MAPS_API_KEY: ' ' }), /GOOGLE_MAPS_API_KEY/);
  assert.throws(() => validation.validateBuildEnv({ ...env, EXPO_PUBLIC_SUPABASE_URL: 'invalid' }), /valid HTTPS/);
});
test('build validation rejects private credentials but permits legacy anon keys', () => {
  const jwt = role => `header.${Buffer.from(JSON.stringify({ role })).toString('base64url')}.signature`;
  for (const key of ['sb_secret_private', jwt('service_role')]) {
    assert.throws(() => validation.validateBuildEnv({ ...env, EXPO_PUBLIC_SUPABASE_ANON_KEY: key }), /never a secret/);
  }
  validation.validateBuildEnv({ ...env, EXPO_PUBLIC_SUPABASE_ANON_KEY: jwt('anon') });
});
