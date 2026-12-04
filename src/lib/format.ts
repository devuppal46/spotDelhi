/**
 * Formatting utilities — port of spot_flutter/lib/util/format.dart.
 * All date/time output is in IST (UTC+5:30).
 *
 * EventView is now flat (Phase 2): fields like `status`, `spotsLeft` are
 * top-level instead of nested under `.event`.
 */

import type { EventView } from '@/types/event';

// ─── Distance ─────────────────────────────────────────────────────────────────

export function formatDistance(km: number | null | undefined): string {
  if (km == null) return '';
  if (km < 1) return `${Math.round(km * 1000)} m`;
  return `${km.toFixed(km < 10 ? 1 : 0)} km`;
}

// ─── Date / time (IST = UTC+5:30) ────────────────────────────────────────────

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

function toIST(utcDate: Date): Date {
  return new Date(utcDate.getTime() + IST_OFFSET_MS);
}

function startOfDayIST(utcDate: Date): Date {
  const ist = toIST(utcDate);
  return new Date(Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth(), ist.getUTCDate()));
}

const WEEKDAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const WEEKDAY_LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTH_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

function formatTime12(ist: Date): string {
  let h = ist.getUTCHours();
  const m = ist.getUTCMinutes();
  const ampm = h >= 12 ? 'PM' : 'AM';
  h = h % 12 || 12;
  const mm = m === 0 ? '' : `:${m.toString().padStart(2, '0')}`;
  return `${h}${mm} ${ampm}`;
}

export function formatEventTime(utcIso: string): string {
  return formatTime12(toIST(new Date(utcIso)));
}

export function eventDayKey(date: Date): string {
  return startOfDayIST(date).toISOString().slice(0, 10);
}

/** The feed is already ordered by start time across pages. */
export function groupEventsByDay(events: EventView[]) {
  const days = new Map<string, { key: string; date: string; weekday: string; data: EventView[] }>();
  for (const event of events) {
    const start = new Date(event.startsAt);
    const key = eventDayKey(start);
    let section = days.get(key);
    if (!section) {
      const ist = toIST(start);
      section = { key, date: `${ist.getUTCDate()} ${MONTH_SHORT[ist.getUTCMonth()]}`, weekday: WEEKDAY_LONG[ist.getUTCDay()], data: [] };
      days.set(key, section);
    }
    section.data.push(event);
  }
  return Array.from(days.values());
}

/**
 * "Today · 6:30 PM", "Tomorrow · 10:00 AM", or "Sat 12 Oct · 7:00 PM"
 * — all in IST.
 */
export function formatWhen(utcIso: string): string {
  const utcDate = new Date(utcIso);
  const ist = toIST(utcDate);
  const time = formatTime12(ist);

  const todayStart = startOfDayIST(new Date());
  const eventDayStart = startOfDayIST(utcDate);
  const diffDays = Math.round(
    (eventDayStart.getTime() - todayStart.getTime()) / (24 * 60 * 60 * 1000),
  );

  let dateStr: string;
  if (diffDays === 0) {
    dateStr = 'Today';
  } else if (diffDays === 1) {
    dateStr = 'Tomorrow';
  } else {
    dateStr = `${WEEKDAY_SHORT[ist.getUTCDay()]} ${ist.getUTCDate()} ${MONTH_SHORT[ist.getUTCMonth()]}`;
  }

  return `${dateStr} · ${time}`;
}

/**
 * "Saturday, 12 October 2026 · 7:00 PM" — IST.
 */
export function formatWhenLong(utcIso: string): string {
  const ist = toIST(new Date(utcIso));
  const time = formatTime12(ist);
  const day = ist.getUTCDate();
  const month = MONTH_LONG[ist.getUTCMonth()];
  const year = ist.getUTCFullYear();
  const weekday = WEEKDAY_LONG[ist.getUTCDay()];
  return `${weekday}, ${day} ${month} ${year} · ${time}`;
}

// ─── Spots label ──────────────────────────────────────────────────────────────

/** Works with the new flat EventView (Phase 2). */
export function spotsLeftLabel(view: EventView): string {
  if (view.status === 'cancelled') return 'Cancelled';
  if (view.spotsLeft === 0) return 'Full';
  return view.spotsLeft === 1 ? '1 spot left' : `${view.spotsLeft} spots left`;
}

// ─── Friendly error ───────────────────────────────────────────────────────────

/**
 * Turns any error into a sentence that's safe to show to the user.
 * Port of format.dart friendlyError().
 */
export function friendlyError(error: unknown): string {
  if (error == null) return 'Something went wrong. Please try again.';
  const message = typeof error === 'object' && 'message' in error
    ? (error as { message: unknown }).message
    : undefined;
  const s = typeof message === 'string' ? message : String(error);
  if (
    s.includes('NetworkError') ||
    s.includes('SocketException') ||
    s.includes('Connection refused') ||
    s.includes('Failed to fetch') ||
    s.includes('Network request failed')
  ) {
    return "Can't reach Spot right now. Check your connection and try again.";
  }
  // Supabase AuthError / PostgrestError have a .message
  if (typeof message === 'string' && message.length > 0) return message;
  return 'Something went wrong. Please try again.';
}

export type DateFilter = 'anytime' | 'today' | 'weekend';

/** IST calendar days, independent of the phone timezone. Weekend = Sat/Sun. */
export function browseDateRange(filter: DateFilter, now = new Date()): { from?: string; to?: string } {
  if (filter === 'anytime') return {};
  const day = new Date(startOfDayIST(now).getTime() - IST_OFFSET_MS);
  const weekday = toIST(now).getUTCDay();
  const offset = filter === 'today' || weekday === 0 ? 0 : (6 - weekday + 7) % 7;
  const days = filter === 'today' || weekday === 0 ? 1 : 2;
  const from = new Date(day.getTime() + offset * 86_400_000);
  return { from: from.toISOString(), to: new Date(from.getTime() + days * 86_400_000).toISOString() };
}
