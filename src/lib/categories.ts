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

/** Large background emoji for the category banner. */
export const BANNER_EMOJI: Record<EventCategory, string> = {
  debate:      '🎙️',
  bookReading: '📖',
  games:       '🎲',
  festive:     '🎉',
  other:       '✨',
};
