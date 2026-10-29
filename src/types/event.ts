/**
 * EventView — flat camelCase mirror of the Supabase event_row composite type.
 *
 * DB enum `event_category`: "debate" | "book_reading" | "games" | "festive" | "other"
 * DB enum `event_status`:   "open" | "cancelled"
 *
 * We store categories in camelCase in the UI (bookReading) and convert at the
 * API boundary in src/lib/api.ts.
 */

import type { Enums } from './database';

/** Raw DB category string — keep this type for use in api.ts. */
export type DbEventCategory = Enums<'event_category'>; // 'debate' | 'book_reading' | 'games' | 'festive' | 'other'

/** Raw DB status string. */
export type DbEventStatus = Enums<'event_status'>; // 'open' | 'cancelled'

/**
 * Flat, camelCase event view as used throughout the UI.
 * All nullable DB fields become `| null` here.
 */
export interface EventView {
  id: string;
  hostId: string;
  hostName: string;
  title: string;
  description: string;
  /** DB 'book_reading' → 'bookReading' in UI */
  category: 'debate' | 'bookReading' | 'games' | 'festive' | 'other';
  startsAt: string;
  lat: number | null;
  lng: number | null;
  locationName: string;
  capacity: number;
  /** DB 'open' or 'cancelled' */
  status: 'open' | 'cancelled';
  createdAt: string;
  distanceKm: number | null;
  attendeeCount: number;
  spotsLeft: number;
  joinedByMe: boolean;
  hostedByMe: boolean;
}

/** UI-side category type (camelCase). Matches keys in CATEGORY_META. */
export type EventCategory = EventView['category'];
