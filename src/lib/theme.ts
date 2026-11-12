/**
 * Spot design system. Warm surfaces, quiet borders and generous touch targets.
 */

import { useColorScheme } from 'react-native';

// ─── Accent ──────────────────────────────────────────────────────────────────

/** Burnt terracotta anchors Spot's ivory and charcoal palette. */
export const ACCENT = '#B64F35';
export const ACCENT_DARK = '#963C28';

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
export const FilterChip = {
  minHeight: 36,
  paddingVertical: Gap.xs,
  paddingHorizontal: Gap.control,
  fontSize: 12,
  lineHeight: 18,
  iconSize: 14,
} as const;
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
  accent: ACCENT,
  accentDark: ACCENT_DARK,
  onAccent: '#FFFFFF',
  surface: '#F8F5EE',
  card: '#FFFFFF',
  cardBorder: '#E5DED3',
  onSurface: '#292824',
  onSurfaceVariant: '#70685F',
  outlineVariant: '#D4CABD',
  error: '#BA1A1A',
  skeleton: '#E6DFD4',
  skeletonHighlight: '#F0EADF',
  ripple: '#B64F3522',
  accentSubtle: '#B64F3514',
  accentBorder30: '#B64F354D',
  shadowColor: '#000000',
};

export const DarkColors: SpotColors = {
  brand: ACCENT,
  overlay: 'rgba(0,0,0,0.55)',
  accent: '#ECA58B',
  accentDark: ACCENT_DARK,
  onAccent: '#302019',
  surface: '#1B1B18',
  card: '#252521',
  cardBorder: '#424039',
  onSurface: '#F0E9DE',
  onSurfaceVariant: '#B9AFA2',
  outlineVariant: '#514B42',
  error: '#FFB4AB',
  skeleton: '#35352F',
  skeletonHighlight: '#404038',
  ripple: '#ECA58B22',
  accentSubtle: '#ECA58B18',
  accentBorder30: '#ECA58B4D',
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

/** Quiet Google Maps basemap; keep street and neighborhood names for orientation. */
export function minimalMapStyle(dark: boolean) {
  const palette = dark ? DarkColors : LightColors;
  return [
    { elementType: 'geometry', stylers: [{ color: palette.surface }] },
    { elementType: 'labels.text.fill', stylers: [{ color: palette.onSurfaceVariant }] },
    { elementType: 'labels.text.stroke', stylers: [{ color: palette.surface }] },
    { featureType: 'poi', elementType: 'labels', stylers: [{ visibility: 'off' }] },
    { featureType: 'transit', elementType: 'labels.icon', stylers: [{ visibility: 'off' }] },
    { featureType: 'road', elementType: 'geometry', stylers: [{ color: palette.card }] },
    { featureType: 'road', elementType: 'labels.icon', stylers: [{ visibility: 'off' }] },
    { featureType: 'water', elementType: 'geometry', stylers: [{ color: dark ? '#25383C' : '#DCE9E8' }] },
    { featureType: 'poi.park', elementType: 'geometry', stylers: [{ color: dark ? '#263229' : '#E7EBDD' }] },
  ];
}
