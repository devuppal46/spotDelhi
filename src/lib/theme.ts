import type { EventCategory } from '@/types/event';
/**
 * Spot design system. Neutral surfaces, quiet borders and generous touch targets.
 */

import { useAppColorScheme } from '@/lib/themePreference';

// ─── Accent ──────────────────────────────────────────────────────────────────

/** Spot blue for light surfaces. */
export const ACCENT = '#2459D3';
export const ACCENT_DARK = '#2459D3';

// ─── Gap scale ───────────────────────────────────────────────────────────────

export const Gap = {
  xs: 4,
  sm: 8,
  control: 12,
  md: 16,
  page: 16,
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
  heading: { fontSize: 24, lineHeight: 30, letterSpacing: -0.5 },
  title: { fontSize: 18, lineHeight: 24, letterSpacing: -0.3 },
  body: { fontSize: 16, lineHeight: 22 },
  metadata: { fontSize: 13, lineHeight: 18 },
  label: { fontSize: 14, lineHeight: 20 },
  caption: { fontSize: 12, lineHeight: 16 },
} as const;

// ─── Font names (loaded via expo-font in _layout.tsx) ────────────────────────

export const Fonts = {
  /** Body copy — DM Sans */
  body: 'DMSans_400Regular',
  bodyMedium: 'DMSans_500Medium',
  bodySemiBold: 'DMSans_600SemiBold',
  bodyBold: 'DMSans_700Bold',
  /** Display / headings — DM Sans */
  display: 'DMSans_600SemiBold',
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
  surface: '#FFFFFF',
  card: '#F5F5F6',
  cardBorder: '#E3E4E7',
  onSurface: '#17181A',
  onSurfaceVariant: '#62656B',
  outlineVariant: '#C9CBD0',
  error: '#BA1A1A',
  skeleton: '#E3E4E7',
  skeletonHighlight: '#F5F5F6',
  ripple: '#2459D322',
  accentSubtle: '#EAF0FF',
  accentBorder30: '#2459D34D',
  shadowColor: '#000000',
};

export const DarkColors: SpotColors = {
  brand: '#82ABFF',
  overlay: 'rgba(0,0,0,0.55)',
  accent: '#82ABFF',
  accentDark: '#82ABFF',
  onAccent: '#101113',
  surface: '#000000',
  card: '#171719',
  cardBorder: '#34363B',
  onSurface: '#F5F5F6',
  onSurfaceVariant: '#ADB0B7',
  outlineVariant: '#555860',
  error: '#FFB4AB',
  skeleton: '#34363B',
  skeletonHighlight: '#27292D',
  ripple: '#82ABFF22',
  accentSubtle: '#1C2B46',
  accentBorder30: '#82ABFF4D',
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
  const scheme = useAppColorScheme();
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

export interface CategoryPaletteVariant { bg: string; badge: string; sub: string; }
export interface CategoryPalette { light: CategoryPaletteVariant; dark: CategoryPaletteVariant; }

/** Background colour for the event card / detail banner per category. */
export const CATEGORY_PALETTE: Record<EventCategory, CategoryPalette> = {
  debate: {
    light: { bg: '#D6E8F5', badge: '#1A6090', sub: '#3A7DA8' },
    dark:  { bg: '#1A3348', badge: '#6DB8E8', sub: '#4A8DB0' },
  },
  bookReading: {
    light: { bg: '#F5EDD6', badge: '#8A6020', sub: '#A07838' },
    dark:  { bg: '#3D2E0A', badge: '#E8C06A', sub: '#C09848' },
  },
  games: {
    light: { bg: '#E8D6F5', badge: '#6020A0', sub: '#7838B8' },
    dark:  { bg: '#2A1A3D', badge: '#C880F0', sub: '#A060C8' },
  },
  festive: {
    light: { bg: '#F5D6D6', badge: '#A02020', sub: '#B83838' },
    dark:  { bg: '#3D1A1A', badge: '#F08080', sub: '#C86060' },
  },
  other: {
    light: { bg: '#D6F5E0', badge: '#207040', sub: '#388858' },
    dark:  { bg: '#1A3D24', badge: '#70E0A0', sub: '#50B878' },
  },
};
