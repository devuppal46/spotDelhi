/**
 * Location utilities — port of spot_flutter/lib/util/location.dart.
 * Uses expo-location. Never throws.
 */

import * as ExpoLocation from 'expo-location';

// ─── Types ────────────────────────────────────────────────────────────────────

export interface BrowseLocation {
  lat: number;
  lng: number;
  /** True when we fell back to Connaught Place. */
  isFallback: boolean;
  /** Human-readable reason shown under the "Browsing Delhi" banner. */
  reason: string | null;
}

// ─── Constants ────────────────────────────────────────────────────────────────

/** Delhi NCT rough bounding box. */
const DELHI_BOX = {
  latMin: 28.4,
  latMax: 28.89,
  lngMin: 76.83,
  lngMax: 77.35,
} as const;

/** Connaught Place — default browse origin when we can't get real GPS. */
export const CONNAUGHT_PLACE: BrowseLocation = {
  lat: 28.6315,
  lng: 77.2167,
  isFallback: true,
  reason: null,
};

// ─── Helpers ──────────────────────────────────────────────────────────────────

function fallback(reason: string): BrowseLocation {
  return { ...CONNAUGHT_PLACE, reason };
}

export function isInDelhi(lat: number, lng: number): boolean {
  return (
    lat >= DELHI_BOX.latMin &&
    lat <= DELHI_BOX.latMax &&
    lng >= DELHI_BOX.lngMin &&
    lng <= DELHI_BOX.lngMax
  );
}

// ─── Main export ─────────────────────────────────────────────────────────────

/**
 * Resolves the browse-from location.
 * Requests permission, uses medium accuracy with an 8-second timeout,
 * validates against the Delhi bounding box, and falls back to Connaught Place
 * with a readable reason string. Never throws.
 */
export async function resolveBrowseLocation(): Promise<BrowseLocation> {
  try {
    // 1. Check if location services are enabled.
    const serviceEnabled = await ExpoLocation.hasServicesEnabledAsync();
    if (!serviceEnabled) {
      return fallback('Location is turned off');
    }

    // 2. Request permission (foreground only).
    const { status } = await ExpoLocation.requestForegroundPermissionsAsync();
    if (status !== ExpoLocation.PermissionStatus.GRANTED) {
      return fallback('Location permission not granted');
    }

    // 3. Get position — medium accuracy, 8 s timeout.
    const position = await Promise.race([
      ExpoLocation.getCurrentPositionAsync({
        accuracy: ExpoLocation.Accuracy.Balanced, // "medium" in Flutter
      }),
      new Promise<null>((resolve) => setTimeout(() => resolve(null), 8_000)),
    ]);

    if (position === null) {
      return fallback("Couldn't get your location");
    }

    const { latitude, longitude } = position.coords;

    // 4. Validate Delhi bounding box.
    if (!isInDelhi(latitude, longitude)) {
      return fallback("You're outside Delhi");
    }

    return { lat: latitude, lng: longitude, isFallback: false, reason: null };
  } catch {
    return fallback("Couldn't get your location");
  }
}
