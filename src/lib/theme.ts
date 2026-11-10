/**
 * Spot design tokens — port of spot_flutter/lib/theme.dart.
 * Light and dark colours, Gap scale, radii, button height, font names.
 */

import { useColorScheme } from 'react-native';

// ─── Accent ──────────────────────────────────────────────────────────────────

/** Spot's single accent colour: warm vermilion, like a festival marigold. */
export const ACCENT = '#E4572E';
export const ACCENT_DARK = '#C43E1F';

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
  accentDark: string;
  onAccent: string;
  surface: string;
  card: string;
  cardBorder: string;
  onSurface: string;
  onSurfaceVariant: string;
  outlineVariant: string;
  error: string;
  /** Placeholder bars in SkeletonCard. */
  skeleton: string;
  skeletonHighlight: string;
  ripple: string;
  accentSubtle: string;
  accentBorder30: string;
  shadowColor: string;
  overlay: string;
}

export const LightColors: SpotColors = {
  overlay: 'rgba(0,0,0,0.55)',
  accent: ACCENT,
  accentDark: ACCENT_DARK,
  onAccent: '#FFFFFF',
  surface: '#FBF8F3',
  card: '#FFFFFF',
  cardBorder: '#D9CFC466',
  onSurface: '#1C1B1B',
  onSurfaceVariant: '#6B5E4E',
  outlineVariant: '#D9CFC4',
  error: '#BA1A1A',
  skeleton: '#E8E1D8',
  skeletonHighlight: '#F5EFE8',
  ripple: '#E4572E22',
  accentSubtle: '#E4572E1A',
  accentBorder30: '#E4572E4D',
  shadowColor: '#000000',
};

export const DarkColors: SpotColors = {
  overlay: 'rgba(0,0,0,0.55)',
  accent: ACCENT,
  accentDark: ACCENT_DARK,
  onAccent: '#FFFFFF',
  surface: '#16130F',
  card: '#221E19',
  cardBorder: '#4A403666',
  onSurface: '#EDE0D4',
  onSurfaceVariant: '#A49282',
  outlineVariant: '#4A4036',
  error: '#FFB4AB',
  skeleton: '#3A3530',
  skeletonHighlight: '#4A433D',
  ripple: '#E4572E22',
  accentSubtle: '#E4572E1A',
  accentBorder30: '#E4572E4D',
  shadowColor: '#000000',
};

// ─── Shadow presets ─────────────────────────────────────────────────────────

export const Shadow = {
  card: {
    elevation: 3,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.07,
    shadowRadius: 6,
  },
  button: {
    elevation: 2,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
  },
} as const;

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
