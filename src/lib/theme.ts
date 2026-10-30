/**
 * Spot design tokens — port of spot_flutter/lib/theme.dart.
 * Light and dark colours, Gap scale, radii, button height, font names.
 */

import { useColorScheme } from 'react-native';

// ─── Accent ──────────────────────────────────────────────────────────────────

/** Spot's single accent colour: warm vermilion, like a festival marigold. */
export const ACCENT = '#E4572E';

// ─── Gap scale ───────────────────────────────────────────────────────────────

export const Gap = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
} as const;

// ─── Radii ───────────────────────────────────────────────────────────────────

export const Radius = {
  sm: 8,
  md: 14,
  lg: 18,
  full: 999,
} as const;

// ─── Button height ───────────────────────────────────────────────────────────

export const ButtonHeight = 52;

// ─── Font names (loaded via expo-font in _layout.tsx) ────────────────────────

export const Fonts = {
  /** Body copy — DM Sans */
  body: 'DMSans_400Regular',
  bodyMedium: 'DMSans_500Medium',
  bodySemiBold: 'DMSans_600SemiBold',
  bodyBold: 'DMSans_700Bold',
  /** Display / headings — Fraunces */
  display: 'Fraunces_600SemiBold',
} as const;

// ─── Colour palettes ─────────────────────────────────────────────────────────

export interface SpotColors {
  accent: string;
  onAccent: string;
  surface: string;
  card: string;
  onSurface: string;
  onSurfaceVariant: string;
  outlineVariant: string;
  error: string;
  /** Placeholder bars in SkeletonCard. */
  skeleton: string;
}

export const LightColors: SpotColors = {
  accent: ACCENT,
  onAccent: '#FFFFFF',
  surface: '#FBF8F3',
  card: '#FFFFFF',
  onSurface: '#1C1B1B',
  onSurfaceVariant: '#6B5E4E',
  outlineVariant: '#D9CFC4',
  error: '#BA1A1A',
  skeleton: '#E8E1D8',
};

export const DarkColors: SpotColors = {
  accent: ACCENT,
  onAccent: '#FFFFFF',
  surface: '#16130F',
  card: '#221E19',
  onSurface: '#EDE0D4',
  onSurfaceVariant: '#A49282',
  outlineVariant: '#4A4036',
  error: '#FFB4AB',
  skeleton: '#3A3530',
};

// ─── useTheme hook ────────────────────────────────────────────────────────────

export interface SpotTheme {
  colors: SpotColors;
  dark: boolean;
}

export function useTheme(): SpotTheme {
  const scheme = useColorScheme();
  const dark = scheme === 'dark';
  return {
    colors: dark ? DarkColors : LightColors,
    dark,
  };
}
