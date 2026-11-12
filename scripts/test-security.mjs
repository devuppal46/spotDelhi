import assert from 'node:assert/strict';
import { fixture, event } from './test-support.mjs';
const f = fixture();
const denied = (result, name) => assert.equal(result.error?.code, '42501', `${name}: expected permission denied; got ${result.error?.code ?? 'success'}`);
try {
  const host = await f.user();
  const attendee = await f.user();
  const outsider = await f.user();
  const id = await event(host);
  assert.ifError((await attendee.client.rpc('join_event', { p_event_id: id })).error);
  const anonymous = f.client();
  for (const table of ['events', 'attendance']) {
    const result = await anonymous.from(table).select('*');
    assert.ifError(result.error);
    assert.deepEqual(result.data, [], `Anonymous ${table} read leaked data`);
  }
  const helpers = {
    _build_event_rows: { p_event_ids: [id], p_caller_id: host.id },
    _blocked_pair: { p_a: host.id, p_b: attendee.id },
  };
  const rpcs = {
    create_event: { p_title: 'Denied', p_description: '', p_category: 'games', p_starts_at: new Date(Date.now() + 86_400_000).toISOString(), p_lat: 28.6315, p_lng: 77.2167, p_location_name: 'Test', p_capacity: 3 },
    get_nearby_events: { p_lat: 28.6315, p_lng: 77.2167, p_radius_km: 20, p_from: null, p_to: null },
    get_event: { p_id: id }, join_event: { p_event_id: id }, leave_event: { p_event_id: id },
    cancel_event: { p_event_id: id }, get_hosting_events: {}, get_joined_events: {}, get_attendees: { p_event_id: id },
    report_event: { p_event_id: id, p_reason: 'spam', p_details: '' },
    block_user: { p_blocked_id: host.id }, unblock_user: { p_blocked_id: host.id }, get_blocked_users: {}, delete_account: {},
    ...helpers,
  };
  for (const [name, args] of Object.entries(rpcs)) denied(await anonymous.rpc(name, args), name);
  for (const [name, args] of Object.entries(helpers)) denied(await outsider.client.rpc(name, args), name);
  const otherAttendance = await outsider.client.from('attendance').select('*').eq('user_id', attendee.id).eq('event_id', id);
  assert.ifError(otherAttendance.error);
  assert.deepEqual(otherAttendance.data, []);
  const ownAttendance = await attendee.client.from('attendance').select('*').eq('event_id', id);
  assert.ifError(ownAttendance.error);
  assert.equal(ownAttendance.data.length, 1, 'Positive control: attendance fixture must exist');
  const directEvents = await outsider.client.from('events').select('*').eq('id', id);
  assert.ifError(directEvents.error);
  assert.deepEqual(directEvents.data, []);
  console.info('PASS: anonymous RPCs denied, helpers private, RLS isolates attendance and events.');
} finally {
  await f.cleanup();
}
