/**
 * Tiny module store that carries the location chosen in /location-picker
 * back to the Post form. No context, no params serialisation.
 */

import { useSyncExternalStore } from 'react';

export interface PickedLocation {
  lat: number;
  lng: number;
  name: string;
}

let current: PickedLocation | null = null;
const listeners = new Set<() => void>();

export function setPickedLocation(value: PickedLocation | null): void {
  current = value;
  listeners.forEach((l) => l());
}

export function getPickedLocation(): PickedLocation | null {
  return current;
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function usePickedLocation(): PickedLocation | null {
  return useSyncExternalStore(subscribe, getPickedLocation, getPickedLocation);
}
