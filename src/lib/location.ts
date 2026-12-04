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

const CURRENT_LOCATION_TIMEOUT_MS = 20_000;
const LAST_KNOWN_MAX_AGE_MS = 2 * 60_000;
const LAST_KNOWN_MAX_ACCURACY_METERS = 1_000;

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

async function getCurrentPosition(accuracy: ExpoLocation.Accuracy, interactive: boolean): Promise<ExpoLocation.LocationObject | null> {
  let timeout: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      ExpoLocation.getCurrentPositionAsync({ accuracy, mayShowUserSettingsDialog: interactive }),
      new Promise<null>((resolve) => {
        timeout = setTimeout(() => resolve(null), CURRENT_LOCATION_TIMEOUT_MS);
      }),
    ]);
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

// ─── Main export ─────────────────────────────────────────────────────────────

/**
 * Resolves the browse-from location.
 * Requests foreground permission and prefers a current position. A recent
 * reading can recover a slow or unavailable fix. Always checks the Delhi bounds.
 */
export async function resolveBrowseLocation(interactive = true): Promise<BrowseLocation> {
  try {
    // 1. Check if location services are enabled.
    const serviceEnabled = await ExpoLocation.hasServicesEnabledAsync();
    if (!serviceEnabled) {
      return fallback('Location is turned off');
    }

    // 2. Request permission (foreground only).
    const permission = interactive
      ? await ExpoLocation.requestForegroundPermissionsAsync()
      : await ExpoLocation.getForegroundPermissionsAsync();
    const { status, canAskAgain } = permission;
    if (status !== ExpoLocation.PermissionStatus.GRANTED) {
      return fallback(canAskAgain
        ? 'Allow location to find events near you'
        : 'Allow location in Android app settings to find events near you');
    }

    // 3. Try a recent reading if the current fix fails or times out.
    const accuracy = permission.android?.accuracy === 'fine'
      ? ExpoLocation.Accuracy.High
      : ExpoLocation.Accuracy.Balanced;
    const current = await getCurrentPosition(accuracy, interactive);
    const position = current ?? await ExpoLocation.getLastKnownPositionAsync({
      maxAge: LAST_KNOWN_MAX_AGE_MS,
      requiredAccuracy: LAST_KNOWN_MAX_ACCURACY_METERS,
    });

    if (position === null) {
      return fallback("Couldn't get your location");
    }

    const { latitude, longitude } = position.coords;

    // 4. Validate Delhi bounding box.
    if (!isInDelhi(latitude, longitude)) {
      return fallback("Your device location is outside Spot’s supported Delhi area");
    }

    return { lat: latitude, lng: longitude, isFallback: false, reason: null };
  } catch {
    return fallback("Couldn't get your location");
  }
}
