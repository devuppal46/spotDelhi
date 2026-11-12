import assert from 'node:assert/strict';
import { fixture, event } from './test-support.mjs';
const f = fixture();
try {
  const host = await f.user();
  const attendees = [];
  for (let i = 0; i < 10; i++) attendees.push(await f.user());
  const id = await event(host);
  const results = await Promise.all(attendees.map(({ client }) => client.rpc('join_event', { p_event_id: id })));
  assert.equal(results.filter((r) => !r.error).length, 3);
  const failures = results.filter((r) => r.error);
  assert.equal(failures.length, 7);
  for (const r of failures) assert.equal(r.error.message, 'Sorry, this event is full.');
  const stored = await host.client.rpc('get_attendees', { p_event_id: id });
  assert.ifError(stored.error);
  assert.equal(stored.data.length, 3);
  console.info('PASS: exactly 3 joined, 7 full; stored attendance is 3.');
} finally {
  await f.cleanup();
}
