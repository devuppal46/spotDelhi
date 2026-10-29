/**
 * Event categories — UI labels and emojis.
 *
 * DB stores 'book_reading'; the UI uses 'bookReading'.
 * The mapping lives in src/lib/api.ts at the fetch boundary.
 */

import type { EventCategory } from '@/types/event';

export type { EventCategory };

export const ALL_CATEGORIES: EventCategory[] = [
  'debate',
  'bookReading',
  'games',
  'festive',
  'other',
];

export const CATEGORY_META: Record<EventCategory, { label: string; emoji: string }> = {
  debate: { label: 'Debate', emoji: '🎙️' },
  bookReading: { label: 'Book reading', emoji: '📖' },
  games: { label: 'Games', emoji: '🎲' },
  festive: { label: 'Festive', emoji: '🎉' },
  other: { label: 'Other', emoji: '✨' },
};
