/**
 * Temporary EventView and EventCategory types, matching:
 *   spot_server/lib/src/events/event_view.spy.yaml
 *   spot_server/lib/src/events/event_category.spy.yaml
 *
 * TODO: Replace this file with the output of:
 *   npx supabase gen types typescript --project-id <id> > src/types/database.ts
 * and import generated types from there. Never hand-write DB types.
 */

export type EventCategory =
  | 'debate'
  | 'bookReading'
  | 'games'
  | 'festive'
  | 'other';

export type EventStatus = 'active' | 'cancelled';

/** Mirrors the Event model exposed by the server. */
export interface EventRecord {
  id: string;
  title: string;
  category: EventCategory;
  status: EventStatus;
  hostName: string;
  locationName: string;
  /** UTC ISO-8601 string */
  startsAt: string;
  maxAttendees: number;
}

/**
 * An event as seen by the signed-in user, with computed fields.
 * Mirrors event_view.spy.yaml.
 */
export interface EventView {
  event: EventRecord;
  /** Distance from the point the user searched from, if one was given. */
  distanceKm: number | null;
  attendeeCount: number;
  spotsLeft: number;
  joinedByMe: boolean;
  hostedByMe: boolean;
}
