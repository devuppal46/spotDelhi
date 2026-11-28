/**
 * Event categories — UI labels and emojis.
 *
 * DB stores 'book_reading'; the UI uses 'bookReading'.
 * The mapping lives in src/lib/api.ts at the fetch boundary.
 */

import type { Ionicons } from '@expo/vector-icons';
import type { ComponentProps } from 'react';
import type { EventCategory } from '@/types/event';

export type { EventCategory };

// ─── Category banner palette (shared between EventCard and detail screen) ─────

type Palette = { bg: string; text: string; sub: string; badge: string };
export type { Palette as CategoryPalette };

export const CATEGORY_PALETTE: Record<EventCategory, { light: Palette; dark: Palette }> = {
  debate:      { light: { bg: '#E8ECF8', text: '#3B4FA0', sub: '#6272C0', badge: '#3B4FA0' }, dark: { bg: '#1E2340', text: '#A5B2F0', sub: '#7888D8', badge: '#A5B2F0' } },
  bookReading: { light: { bg: '#FEF3DC', text: '#92600A', sub: '#B8820E', badge: '#92600A' }, dark: { bg: '#2C1E06', text: '#F5C96A', sub: '#D4A440', badge: '#F5C96A' } },
  games:       { light: { bg: '#E2F4EC', text: '#1A6E44', sub: '#2D9460', badge: '#1A6E44' }, dark: { bg: '#0E2A1C', text: '#6EDBA8', sub: '#4EBB88', badge: '#6EDBA8' } },
  festive:     { light: { bg: '#FDE8EE', text: '#A02050', sub: '#C83C6C', badge: '#A02050' }, dark: { bg: '#2A0E18', text: '#F0A0C0', sub: '#D87098', badge: '#F0A0C0' } },
  other:       { light: { bg: '#F0EDEA', text: '#5C5248', sub: '#7A6E66', badge: '#5C5248' }, dark: { bg: '#1E1A17', text: '#C8BFBA', sub: '#A09890', badge: '#C8BFBA' } },
};

export const BANNER_EMOJI: Record<EventCategory, string> = {
  debate: '🎙️', bookReading: '📖', games: '🎲', festive: '🎉', other: '✨',
};

export const ALL_CATEGORIES: EventCategory[] = [
  'debate',
  'bookReading',
  'games',
  'festive',
  'other',
];

export const CATEGORY_META: Record<EventCategory, { label: string; emoji: string; icon: ComponentProps<typeof Ionicons>['name'] }> = {
  debate: { icon: 'chatbubbles-outline', label: 'Debate', emoji: '🎙️' },
  bookReading: { icon: 'book-outline', label: 'Book reading', emoji: '📖' },
  games: { icon: 'dice-outline', label: 'Games', emoji: '🎲' },
  festive: { icon: 'sparkles-outline', label: 'Festive', emoji: '🎉' },
  other: { icon: 'ellipse-outline', label: 'Other', emoji: '✨' },
};
