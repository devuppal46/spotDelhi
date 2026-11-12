/**
 * API layer — the ONLY file that calls supabase.rpc() / supabase.from().
 *
 * All functions map snake_case DB rows → camelCase EventView.
 * Errors are re-thrown so friendlyError() can surface the Postgres message.
 *
 * DB category   → UI category
 * 'book_reading' → 'bookReading'
 * (all others are identical)
 *
 * DB status: 'open' | 'cancelled'
 */

import { supabase } from '@/lib/supabase';
import type { Enums, CompositeTypes } from '@/types/database';
import type { EventView } from '@/types/event';

// ─── Internal helpers ─────────────────────────────────────────────────────────

type DbRow = CompositeTypes<'event_row'>;

/** Converts a DB category string → UI camelCase category. */
function mapCategory(cat: Enums<'event_category'> | null): EventView['category'] {
  if (cat === 'book_reading') return 'bookReading';
  return (cat ?? 'other') as EventView['category'];
}

/** Maps a DB event_row → flat EventView. Throws if required fields are missing. */
function rowToView(row: DbRow): EventView {
  if (!row.id || !row.host_id || !row.title || !row.category || !row.starts_at ||
    !row.location_name || row.capacity == null || !row.status || !row.created_at ||
    !row.host_name) {
    throw new Error('Unexpected null in event row from database.');
  }
  return {
    id: row.id,
    hostId: row.host_id,
    hostName: row.host_name,
    title: row.title,
    description: row.description ?? '',
    category: mapCategory(row.category),
    startsAt: row.starts_at,
    lat: row.lat ?? null,
    lng: row.lng ?? null,
    locationName: row.location_name,
    capacity: row.capacity,
    status: row.status,
    createdAt: row.created_at,
    distanceKm: row.distance_km ?? null,
    attendeeCount: row.attendee_count ?? 0,
    spotsLeft: row.spots_left ?? 0,
    joinedByMe: row.joined_by_me ?? false,
    hostedByMe: row.hosted_by_me ?? false,
  };
}

// ─── get_nearby_events ────────────────────────────────────────────────────────

export interface NearbyEventsArgs {
  lat: number;
  lng: number;
  radiusKm?: number;
  category?: EventView['category'] | null;
  limit?: number;
  offset?: number;
  from?: string;
  to?: string;
}

/** Maps UI category → DB category string. */
function toDbCategory(cat: EventView['category'] | null | undefined): Enums<'event_category'> | undefined {
  if (!cat) return undefined;
  if (cat === 'bookReading') return 'book_reading';
  return cat as Enums<'event_category'>;
}

export async function getNearbyEvents(args: NearbyEventsArgs): Promise<EventView[]> {
  const { data, error } = await supabase.rpc('get_nearby_events', {
    p_lat: args.lat,
    p_lng: args.lng,
    p_radius_km: args.radiusKm ?? 20,
    p_category: toDbCategory(args.category) ?? null,
    p_limit: args.limit ?? 20,
    p_offset: args.offset ?? 0,
    p_from: args.from ?? null,
    p_to: args.to ?? null,
  });
  if (error) throw error;
  return ((data as DbRow[]) ?? []).map(rowToView);
}

// ─── get_event ────────────────────────────────────────────────────────────────

export async function getEvent(id: string, lat?: number, lng?: number): Promise<EventView> {
  const { data, error } = await supabase.rpc('get_event', {
    p_id: id,
    p_lat: lat ?? null,
    p_lng: lng ?? null,
  });
  if (error) throw error;
  return rowToView(data as DbRow);
}

// ─── join_event ───────────────────────────────────────────────────────────────

export async function joinEvent(eventId: string): Promise<EventView> {
  const { data, error } = await supabase.rpc('join_event', { p_event_id: eventId });
  if (error) throw error;
  return rowToView(data as DbRow);
}

// ─── leave_event ──────────────────────────────────────────────────────────────

export async function leaveEvent(eventId: string): Promise<EventView> {
  const { data, error } = await supabase.rpc('leave_event', { p_event_id: eventId });
  if (error) throw error;
  return rowToView(data as DbRow);
}

// ─── cancel_event ─────────────────────────────────────────────────────────────

export async function cancelEvent(eventId: string): Promise<EventView> {
  const { data, error } = await supabase.rpc('cancel_event', { p_event_id: eventId });
  if (error) throw error;
  return rowToView(data as DbRow);
}

// ─── get_hosting_events ───────────────────────────────────────────────────────

export async function getHostingEvents(): Promise<EventView[]> {
  const { data, error } = await supabase.rpc('get_hosting_events');
  if (error) throw error;
  return ((data as DbRow[]) ?? []).map(rowToView);
}

// ─── get_joined_events ────────────────────────────────────────────────────────

export async function getJoinedEvents(): Promise<EventView[]> {
  const { data, error } = await supabase.rpc('get_joined_events');
  if (error) throw error;
  return ((data as DbRow[]) ?? []).map(rowToView);
}

// ─── get_attendees ────────────────────────────────────────────────────────────

export interface AttendeeRow {
  userId: string;
  name: string;
  joinedAt: string;
}

export async function getAttendees(eventId: string): Promise<AttendeeRow[]> {
  const { data, error } = await supabase.rpc('get_attendees', { p_event_id: eventId });
  if (error) throw error;
  return ((data as { user_id: string; name: string; joined_at: string }[]) ?? []).map((r) => ({
    userId: r.user_id,
    name: r.name,
    joinedAt: r.joined_at,
  }));
}

// ─── create_event ─────────────────────────────────────────────────────────────

export interface CreateEventArgs {
  title: string;
  description: string;
  category: EventView['category'];
  startsAt: string;
  lat: number;
  lng: number;
  locationName: string;
  capacity: number;
}

export async function createEvent(args: CreateEventArgs): Promise<EventView> {
  const { data, error } = await supabase.rpc('create_event', {
    p_title: args.title,
    p_description: args.description,
    p_category: toDbCategory(args.category) as Enums<'event_category'>,
    p_starts_at: args.startsAt,
    p_lat: args.lat,
    p_lng: args.lng,
    p_location_name: args.locationName,
    p_capacity: args.capacity,
  });
  if (error) throw error;
  return rowToView(data as DbRow);
}

// ─── profiles (table, not RPC) ────────────────────────────────────────────────
// RLS allows authenticated users to read all profiles and update only their own.

export async function getMyDisplayName(userId: string): Promise<string> {
  const { data, error } = await supabase
    .from('profiles')
    .select('display_name')
    .eq('id', userId)
    .single();
  if (error) throw error;
  return data?.display_name ?? '';
}

export async function updateMyDisplayName(userId: string, displayName: string): Promise<void> {
  const { error } = await supabase
    .from('profiles')
    .update({ display_name: displayName })
    .eq('id', userId);
  if (error) throw error;
}

// ─── report_event ──────────────────────────────────────────────────────────────

export type ReportReason = 'spam' | 'unsafe' | 'inappropriate' | 'fake' | 'other';

export async function reportEvent(
  eventId: string,
  reason: ReportReason,
  details = '',
): Promise<void> {
  const { error } = await supabase.rpc('report_event', {
    p_event_id: eventId,
    p_reason: reason,
    p_details: details,
  });
  if (error) throw error;
}

// ─── block_user ───────────────────────────────────────────────────────────────

export async function blockUser(blockedId: string): Promise<void> {
  const { error } = await supabase.rpc('block_user', { p_blocked_id: blockedId });
  if (error) throw error;
}

// ─── unblock_user ─────────────────────────────────────────────────────────────

export async function unblockUser(blockedId: string): Promise<void> {
  const { error } = await supabase.rpc('unblock_user', { p_blocked_id: blockedId });
  if (error) throw error;
}

// ─── get_blocked_users ────────────────────────────────────────────────────────

export interface BlockedUser {
  userId: string;
  name: string;
  blockedAt: string;
}

export async function getBlockedUsers(): Promise<BlockedUser[]> {
  const { data, error } = await supabase.rpc('get_blocked_users');
  if (error) throw error;
  return ((data as { user_id: string; name: string; blocked_at: string }[]) ?? []).map((r) => ({
    userId: r.user_id,
    name: r.name,
    blockedAt: r.blocked_at,
  }));
}

// ─── delete_account ───────────────────────────────────────────────────────────

export async function deleteAccount(): Promise<void> {
  const { error } = await supabase.rpc('delete_account');
  if (error) throw error;
}
