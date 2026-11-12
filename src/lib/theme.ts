/**
 * Spot design system. Warm surfaces, quiet borders and generous touch targets.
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
  control: 12,
  md: 16,
  page: 20,
  lg: 24,
  xl: 32,
} as const;

// ─── Radii ───────────────────────────────────────────────────────────────────

export const Radius = {
  sm: 10,
  md: 12,
  lg: 20,
  full: 999,
} as const;

// ─── Button height ───────────────────────────────────────────────────────────

export const ButtonHeight = 48;
export const TouchTarget = 48;
export const ContentWidth = 600;
export const Typography = {
  hero: { fontSize: 32, lineHeight: 40, letterSpacing: -0.8 },
  heading: { fontSize: 26, lineHeight: 34, letterSpacing: -0.5 },
  title: { fontSize: 20, lineHeight: 28, letterSpacing: -0.3 },
  body: { fontSize: 15, lineHeight: 22 },
  label: { fontSize: 13, lineHeight: 18 },
  caption: { fontSize: 12, lineHeight: 18 },
} as const;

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
  brand: string;
  /** Contrast-adjusted accent for text and filled controls. */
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
  brand: ACCENT,
  overlay: 'rgba(0,0,0,0.55)',
  accent: ACCENT_DARK,
  accentDark: ACCENT_DARK,
  onAccent: '#FFFFFF',
  surface: '#FBF8F3',
  card: '#FFFFFF',
  cardBorder: '#E8DFD4',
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
  brand: ACCENT,
  overlay: 'rgba(0,0,0,0.55)',
  accent: '#F39A78',
  accentDark: ACCENT_DARK,
  onAccent: '#29170F',
  surface: '#16130F',
  card: '#221E19',
  cardBorder: '#443B32',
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
    elevation: 1,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 12,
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
