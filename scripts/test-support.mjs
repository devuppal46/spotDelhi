import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';

export function fixture() {
  const url = process.env.SUPABASE_URL;
  const secret = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const publishable = process.env.SUPABASE_PUBLISHABLE_KEY;
  assert.ok(url && secret && publishable, 'Set SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY and SUPABASE_PUBLISHABLE_KEY in the shell. Use a disposable test project.');
  const options = { auth: { persistSession: false, autoRefreshToken: false } };
  const admin = createClient(url, secret, options);
  const users = [];
  const client = () => createClient(url, publishable, options);
  return {
    admin, client,
    async user() {
      const email = `spot-test-${randomUUID()}@example.com`;
      const password = randomUUID() + 'aA1!';
      const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
      assert.ifError(error);
      users.push(data.user.id);
      const signedIn = client();
      const login = await signedIn.auth.signInWithPassword({ email, password });
      assert.ifError(login.error);
      return { id: data.user.id, client: signedIn };
    },
    async cleanup() {
      // Delete only accounts created in this run; FK cascades remove their fixtures.
      const results = await Promise.all(users.map(async (id) => {
        const { error } = await admin.auth.admin.deleteUser(id);
        if (error) throw new Error(`Cleanup failed for test user ${id}: ${error.message}`);
      }));
      return results;
    },
  };
}

export async function event(host) {
  const result = await host.client.rpc('create_event', {
    p_title: 'Automated test - temporary', p_description: '', p_category: 'games',
    p_starts_at: new Date(Date.now() + 86_400_000).toISOString(),
    p_lat: 28.6315, p_lng: 77.2167, p_location_name: 'Test fixture', p_capacity: 3,
  });
  assert.ifError(result.error);
  assert.ok(result.data?.id);
  return result.data.id;
}
