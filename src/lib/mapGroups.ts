import type { Region } from 'react-native-maps';
import type { EventView } from '@/types/event';

export type VenueEvent = EventView & { lat: number; lng: number };
export type MapGroup = { anchor: VenueEvent; events: VenueEvent[] };

export const MAP_MARKER_SIZE = { width: 60, height: 54 } as const;

/** Group venue pins within a marker width, including pins across cell edges. */
export function groupVenues(events: VenueEvent[], region: Region, width: number, height: number) {
  const cells = new Map<string, MapGroup[]>();
  const groups: MapGroup[] = [];
  const dx = region.longitudeDelta * MAP_MARKER_SIZE.width / width;
  const dy = region.latitudeDelta * MAP_MARKER_SIZE.height / height;
  for (const event of events) {
    const x = Math.floor(event.lng / dx);
    const y = Math.floor(event.lat / dy);
    let match: MapGroup | undefined;
    for (let i = x - 1; i <= x + 1 && !match; i++) {
      for (let j = y - 1; j <= y + 1 && !match; j++) {
        match = cells.get(`${i},${j}`)?.find(({ anchor }) =>
          Math.abs(event.lng - anchor.lng) <= dx && Math.abs(event.lat - anchor.lat) <= dy);
      }
    }
    if (match) {
      match.events.push(event);
    } else {
      const group = { anchor: event, events: [event] };
      const key = `${x},${y}`;
      const bucket = cells.get(key) ?? [];
      bucket.push(group);
      cells.set(key, bucket);
      groups.push(group);
    }
  }
  return groups;
}
