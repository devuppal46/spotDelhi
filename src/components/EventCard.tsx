/** Swiggy-style event card: coloured category banner, compact content below. */
import { Ionicons } from '@expo/vector-icons';
import { memo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Card } from 'react-native-paper';
import { CATEGORY_META } from '@/lib/categories';
import { formatDistance, formatWhen, spotsLeftLabel } from '@/lib/format';
import { Fonts, Gap, Radius, Typography, useTheme } from '@/lib/theme';
import type { EventCategory } from '@/types/event';
import type { EventView } from '@/types/event';

// ─── Category banner colours (light + dark variants) ─────────────────────────

type Palette = { bg: string; text: string; sub: string; badge: string };

const CATEGORY_PALETTE: Record<EventCategory, { light: Palette; dark: Palette }> = {
  debate: {
    light: { bg: '#E8ECF8', text: '#3B4FA0', sub: '#6272C0', badge: '#3B4FA0' },
    dark:  { bg: '#1E2340', text: '#A5B2F0', sub: '#7888D8', badge: '#A5B2F0' },
  },
  bookReading: {
    light: { bg: '#FEF3DC', text: '#92600A', sub: '#B8820E', badge: '#92600A' },
    dark:  { bg: '#2C1E06', text: '#F5C96A', sub: '#D4A440', badge: '#F5C96A' },
  },
  games: {
    light: { bg: '#E2F4EC', text: '#1A6E44', sub: '#2D9460', badge: '#1A6E44' },
    dark:  { bg: '#0E2A1C', text: '#6EDBA8', sub: '#4EBB88', badge: '#6EDBA8' },
  },
  festive: {
    light: { bg: '#FDE8EE', text: '#A02050', sub: '#C83C6C', badge: '#A02050' },
    dark:  { bg: '#2A0E18', text: '#F0A0C0', sub: '#D87098', badge: '#F0A0C0' },
  },
  other: {
    light: { bg: '#F0EDEA', text: '#5C5248', sub: '#7A6E66', badge: '#5C5248' },
    dark:  { bg: '#1E1A17', text: '#C8BFBA', sub: '#A09890', badge: '#C8BFBA' },
  },
};

// ─── Large emoji per category (decorates the banner) ─────────────────────────

const BANNER_EMOJI: Record<EventCategory, string> = {
  debate: '🎙️',
  bookReading: '📖',
  games: '🎲',
  festive: '🎉',
  other: '✨',
};

// ─── Component ────────────────────────────────────────────────────────────────

interface EventCardProps {
  view: EventView;
  onPress?: () => void;
  onOpenEvent?: (id: string) => void;
}

export const EventCard = memo(function EventCard({ view, onPress, onOpenEvent }: EventCardProps) {
  const { colors, dark } = useTheme();
  const cancelled = view.status === 'cancelled';
  const joined = view.joinedByMe && !cancelled;
  const meta = CATEGORY_META[view.category];
  const spots = spotsLeftLabel(view);
  const palette = (CATEGORY_PALETTE[view.category] ?? CATEGORY_PALETTE.other)[dark ? 'dark' : 'light'];

  const date = new Date(view.startsAt);
  const tz = 'Asia/Kolkata';
  const dayName = date.toLocaleDateString('en-GB', { weekday: 'short', timeZone: tz });
  const dayNum  = date.toLocaleDateString('en-GB', { day: '2-digit', timeZone: tz });
  const month   = date.toLocaleDateString('en-GB', { month: 'short', timeZone: tz });

  const spotsColor = cancelled || view.spotsLeft === 0 ? colors.error : palette.badge;

  return (
    <Card
      mode="contained"
      onPress={onOpenEvent ? () => onOpenEvent(view.id) : onPress}
      accessibilityRole="button"
      accessibilityHint="Open event details"
      accessibilityLabel={`${view.title}. ${formatWhen(view.startsAt)}. ${view.locationName}. ${spots}${joined ? '. You are going.' : ''}`}
      style={[
        styles.card,
        { backgroundColor: colors.card, borderColor: joined ? colors.accent : colors.cardBorder },
        cancelled && styles.cancelled,
      ]}
    >
      {/* ── Banner ── */}
      <View style={[styles.banner, { backgroundColor: palette.bg }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {/* Big decorative emoji */}
        <Text style={styles.bannerEmoji}>{BANNER_EMOJI[view.category]}</Text>

        {/* Date badge — top left */}
        <View style={[styles.dateBadge, { backgroundColor: colors.card }]}>
          <Text style={[styles.dateBadgeDay, { color: palette.badge, fontFamily: Fonts.display }]}>{dayNum}</Text>
          <Text style={[styles.dateBadgeSub, { color: palette.sub, fontFamily: Fonts.bodyMedium }]}>
            {dayName.toUpperCase()} · {month.toUpperCase()}
          </Text>
        </View>

        {/* Spots pill — top right */}
        <View style={[styles.spotsPill, { backgroundColor: colors.card }]}>
          <Text style={[styles.spotsPillText, { color: spotsColor, fontFamily: Fonts.bodySemiBold }]}>
            {spots}
          </Text>
        </View>

        {/* Category label — bottom left */}
        <View style={[styles.categoryChip, { backgroundColor: palette.badge }]}>
          <Ionicons name={meta.icon} size={11} color="#fff" />
          <Text style={[styles.categoryChipText, { fontFamily: Fonts.bodySemiBold }]}>{meta.label}</Text>
        </View>

        {/* "Going" badge */}
        {joined && (
          <View style={[styles.goingBadge, { backgroundColor: colors.accent }]}>
            <Text style={[styles.goingText, { color: colors.onAccent, fontFamily: Fonts.bodySemiBold }]}>✓ Going</Text>
          </View>
        )}
      </View>

      {/* ── Content ── */}
      <View style={styles.content}>
        <Text numberOfLines={2} style={[styles.title, { color: colors.onSurface, fontFamily: Fonts.display }, cancelled && styles.cancelledTitle]}>
          {view.title}
        </Text>

        <View style={styles.metaRow}>
          <Ionicons name="time-outline" size={13} color={colors.onSurfaceVariant} />
          <Text style={[styles.metaText, { color: colors.onSurfaceVariant, fontFamily: Fonts.body }]}>
            {formatWhen(view.startsAt)}
          </Text>
        </View>

        <View style={styles.metaRow}>
          <Ionicons name="location-outline" size={13} color={colors.onSurfaceVariant} />
          <Text numberOfLines={1} style={[styles.metaText, { color: colors.onSurfaceVariant, fontFamily: Fonts.body }]}>
            {view.locationName}{view.distanceKm != null ? ` · ${formatDistance(view.distanceKm)}` : ''}
          </Text>
        </View>

        <Text numberOfLines={1} style={[styles.host, { color: colors.onSurfaceVariant, fontFamily: Fonts.body }]}>
          {view.hostedByMe ? 'Hosted by you' : `By ${view.hostName}`}
        </Text>
      </View>
    </Card>
  );
});


const styles = StyleSheet.create({
  card: {
    borderRadius: Radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  cancelled: { opacity: 0.65 },
  cancelledTitle: { textDecorationLine: 'line-through' },

  // ── Banner ──
  banner: {
    height: 110,
    justifyContent: 'flex-end',
    alignItems: 'flex-start',
    padding: Gap.sm,
    overflow: 'hidden',
  },
  bannerEmoji: {
    position: 'absolute',
    right: Gap.sm,
    top: '50%',
    marginTop: -32,
    fontSize: 64,
    lineHeight: 72,
    opacity: 0.25,
  },
  dateBadge: {
    position: 'absolute',
    top: Gap.sm,
    left: Gap.sm,
    borderRadius: Radius.sm,
    paddingHorizontal: Gap.sm,
    paddingVertical: Gap.xs,
    alignItems: 'center',
  },
  dateBadgeDay: {
    fontSize: 18,
    lineHeight: 22,
    letterSpacing: -0.5,
  },
  dateBadgeSub: {
    fontSize: 9,
    lineHeight: 12,
    letterSpacing: 0.5,
  },
  spotsPill: {
    position: 'absolute',
    top: Gap.sm,
    right: Gap.sm,
    borderRadius: Radius.full,
    paddingHorizontal: Gap.sm,
    paddingVertical: Gap.xs,
  },
  spotsPillText: { fontSize: 11, lineHeight: 16 },
  categoryChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Gap.xs,
    borderRadius: Radius.full,
    paddingHorizontal: Gap.sm,
    paddingVertical: Gap.xs,
  },
  categoryChipText: { fontSize: 11, lineHeight: 16, color: '#fff' },
  goingBadge: {
    position: 'absolute',
    bottom: Gap.sm,
    right: Gap.sm,
    borderRadius: Radius.full,
    paddingHorizontal: Gap.sm,
    paddingVertical: Gap.xs,
  },
  goingText: { fontSize: 11, lineHeight: 16 },

  // ── Content ──
  content: {
    paddingHorizontal: Gap.md,
    paddingTop: Gap.sm,
    paddingBottom: Gap.md,
    gap: Gap.xs,
  },
  title: {
    ...Typography.title,
    marginBottom: Gap.xs,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Gap.xs,
  },
  metaText: {
    ...Typography.caption,
    flex: 1,
  },
  host: {
    ...Typography.caption,
    marginTop: Gap.xs,
  },
});
