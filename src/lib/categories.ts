/**
 * Event categories — port of spot_flutter EventCategory enum + CategoryUi extension.
 */

export type EventCategory =
  | 'debate'
  | 'bookReading'
  | 'games'
  | 'festive'
  | 'other';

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
