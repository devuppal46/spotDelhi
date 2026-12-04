import { trackEvent } from '@/lib/monitoring';
/**
 * TanStack Query hooks for event data.
 *
 * Query key factory keeps keys consistent across hooks so
 * invalidation in mutations hits the right caches. Every key starts with
 * 'events', so invalidating `eventKeys.all` refreshes feed, detail,
 * my-events and attendees in one go.
 */

import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from '@tanstack/react-query';

import {
  cancelEvent,
  createEvent,
  getAttendees,
  getEvent,
  getHostingEvents,
  getJoinedEvents,
  getNearbyEvents,
  joinEvent,
  leaveEvent,
  type CreateEventArgs,
} from '@/lib/api';
import type { EventView } from '@/types/event';

// ─── Query key factory ────────────────────────────────────────────────────────

export const eventKeys = {
  /** All event-related queries. */
  all: ['events'] as const,
  /** Nearby feed queries. */
  nearbyAll: ['events', 'nearby'] as const,
  nearby: (lat: number, lng: number, category: EventView['category'] | null, from?: string, to?: string, radiusKm = 20) =>
    ['events', 'nearby', lat, lng, category, from, to, radiusKm] as const,
  /** Single event detail. */
  detail: (id: string) => ['events', 'detail', id] as const,
  /** My events lists (hosting + joined). */
  myEvents: () => ['events', 'myEvents'] as const,
  hosting: () => ['events', 'myEvents', 'hosting'] as const,
  joined: () => ['events', 'myEvents', 'joined'] as const,
  /** Host-only attendee list. */
  attendees: (id: string) => ['events', 'attendees', id] as const,
};

/** Refreshes feed, detail, my-events and attendees after any mutation. */
function invalidateEventQueries(queryClient: QueryClient, updated?: EventView) {
  if (updated) {
    queryClient.setQueryData(eventKeys.detail(updated.id), (old: EventView | undefined) =>
      // Keep the distance from the old value; mutation RPCs don't return it.
      old ? { ...updated, distanceKm: old.distanceKm } : updated,
    );
  }
  void queryClient.invalidateQueries({ queryKey: eventKeys.all });
}

// ─── useNearbyEvents ──────────────────────────────────────────────────────────

const PAGE_SIZE = 20;

/**
 * Infinite-scroll query for the home feed.
 * Uses offset-based pagination matching the RPC's p_limit / p_offset args.
 */
export function useNearbyEvents(
  lat: number,
  lng: number,
  category: EventView['category'] | null,
  enabled = true,
  range: { from?: string; to?: string } = {},
  radiusKm = 20,
) {
  return useInfiniteQuery({
    queryKey: eventKeys.nearby(lat, lng, category, range.from, range.to, radiusKm),
    queryFn: ({ pageParam = 0 }) =>
      getNearbyEvents({ ...range, lat, lng, radiusKm, category, limit: PAGE_SIZE, offset: pageParam as number }),
    initialPageParam: 0,
    getNextPageParam: (lastPage: EventView[], allPages: EventView[][]) => {
      if (lastPage.length < PAGE_SIZE) return undefined;
      return allPages.length * PAGE_SIZE;
    },
    staleTime: 60_000, // 1 min — events don't change that fast
    enabled,
  });
}

// ─── useEvent ─────────────────────────────────────────────────────────────────

/** Finds an event in any cached list (feed pages or my-events arrays). */
function findCachedEvent(queryClient: QueryClient, id: string): EventView | undefined {
  for (const [, data] of queryClient.getQueriesData<unknown>({ queryKey: eventKeys.all })) {
    let list: EventView[] = [];
    if (Array.isArray(data)) {
      list = data as EventView[];
    } else if (data && typeof data === 'object' && 'pages' in data) {
      list = ((data as { pages: EventView[][] }).pages ?? []).flat();
    }
    const hit = list.find((e) => e && typeof e === 'object' && 'id' in e && e.id === id);
    if (hit) return hit;
  }
  return undefined;
}

/**
 * Single-event detail query.
 * Uses cached list items as placeholderData for instant display while fetching.
 */
export function useEvent(id: string, lat?: number, lng?: number) {
  const queryClient = useQueryClient();

  return useQuery({
    queryKey: eventKeys.detail(id),
    queryFn: () => getEvent(id, lat, lng),
    placeholderData: () => findCachedEvent(queryClient, id),
    staleTime: 30_000,
    enabled: !!id,
  });
}

// ─── My events ────────────────────────────────────────────────────────────────

export function useHostingEvents() {
  return useQuery({
    queryKey: eventKeys.hosting(),
    queryFn: getHostingEvents,
    staleTime: 30_000,
  });
}

export function useJoinedEvents() {
  return useQuery({
    queryKey: eventKeys.joined(),
    queryFn: getJoinedEvents,
    staleTime: 30_000,
  });
}

// ─── useAttendees (host only) ────────────────────────────────────────────────

export function useAttendees(eventId: string, enabled = true) {
  return useQuery({
    queryKey: eventKeys.attendees(eventId),
    queryFn: () => getAttendees(eventId),
    enabled: enabled && !!eventId,
    staleTime: 15_000,
  });
}

// ─── Mutations ────────────────────────────────────────────────────────────────

export function useJoinEvent() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (eventId: string) => joinEvent(eventId),
    onSuccess: (data) => { trackEvent('event_joined'); invalidateEventQueries(queryClient, data); },
  });
}

export function useLeaveEvent() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (eventId: string) => leaveEvent(eventId),
    onSuccess: (data) => { trackEvent('event_left'); invalidateEventQueries(queryClient, data); },
  });
}

export function useCreateEvent() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (args: CreateEventArgs) => createEvent(args),
    onSuccess: (data) => { trackEvent('event_created'); invalidateEventQueries(queryClient, data); },
  });
}

export function useCancelEvent() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (eventId: string) => cancelEvent(eventId),
    onSuccess: (data) => { trackEvent('event_cancelled'); invalidateEventQueries(queryClient, data); },
  });
}
