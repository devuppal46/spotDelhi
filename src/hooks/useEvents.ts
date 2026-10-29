/**
 * TanStack Query hooks for event data.
 *
 * Query key factory keeps keys consistent across hooks so
 * invalidation in mutations hits the right caches.
 */

import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';

import {
  getEvent,
  getNearbyEvents,
  joinEvent,
  leaveEvent,
} from '@/lib/api';
import type { EventView } from '@/types/event';

// ─── Query key factory ────────────────────────────────────────────────────────

export const eventKeys = {
  /** All event-related queries. */
  all: ['events'] as const,
  /** Nearby feed queries. */
  nearby: (lat: number, lng: number, category: EventView['category'] | null) =>
    ['events', 'nearby', lat, lng, category] as const,
  /** Single event detail. */
  detail: (id: string) => ['events', 'detail', id] as const,
  /** My events list. */
  myEvents: () => ['events', 'myEvents'] as const,
};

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
) {
  return useInfiniteQuery({
    queryKey: eventKeys.nearby(lat, lng, category),
    queryFn: ({ pageParam = 0 }) =>
      getNearbyEvents({ lat, lng, radiusKm: 20, category, limit: PAGE_SIZE, offset: pageParam as number }),
    initialPageParam: 0,
    getNextPageParam: (lastPage: EventView[], allPages: EventView[][]) => {
      if (lastPage.length < PAGE_SIZE) return undefined;
      return allPages.length * PAGE_SIZE;
    },
    staleTime: 60_000, // 1 min — events don't change that fast
    enabled: true,
  });
}

// ─── useEvent ─────────────────────────────────────────────────────────────────

/**
 * Single-event detail query.
 * Uses cached list items as placeholderData for instant display while fetching.
 */
export function useEvent(id: string, lat?: number, lng?: number) {
  const queryClient = useQueryClient();

  return useQuery({
    queryKey: eventKeys.detail(id),
    queryFn: () => getEvent(id, lat, lng),
    placeholderData: () => {
      // Search all nearby pages for a cached match.
      const cached = queryClient
        .getQueriesData<{ pages: EventView[][] }>({ queryKey: eventKeys.all })
        .flatMap(([, data]) => data?.pages?.flat() ?? [])
        .find((e) => e.id === id);
      return cached;
    },
    staleTime: 30_000,
  });
}

// ─── useJoinEvent ─────────────────────────────────────────────────────────────

export function useJoinEvent() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (eventId: string) => joinEvent(eventId),
    onSuccess: (_data, eventId) => {
      // Invalidate everything: feed, detail, my events.
      void queryClient.invalidateQueries({ queryKey: eventKeys.all });
      void queryClient.invalidateQueries({ queryKey: eventKeys.detail(eventId) });
      void queryClient.invalidateQueries({ queryKey: eventKeys.myEvents() });
    },
  });
}

// ─── useLeaveEvent ────────────────────────────────────────────────────────────

export function useLeaveEvent() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (eventId: string) => leaveEvent(eventId),
    onSuccess: (_data, eventId) => {
      void queryClient.invalidateQueries({ queryKey: eventKeys.all });
      void queryClient.invalidateQueries({ queryKey: eventKeys.detail(eventId) });
      void queryClient.invalidateQueries({ queryKey: eventKeys.myEvents() });
    },
  });
}
