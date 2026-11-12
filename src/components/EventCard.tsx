/** Memoized event summary with category, date, place and attendance status. */

import { Ionicons } from '@expo/vector-icons';
import { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { CATEGORY_META } from '@/lib/categories';
import { formatDistance, formatWhen, spotsLeftLabel } from '@/lib/format';
import { Fonts, Gap, Radius, Shadow, Typography, useTheme } from '@/lib/theme';
import type { EventView } from '@/types/event';

interface EventCardProps {
  view: EventView;
  onPress?: () => void;
  onOpenEvent?: (id: string) => void;
}

export const EventCard = memo(function EventCard({ view, onPress, onOpenEvent }: EventCardProps) {
  const { colors } = useTheme();
  const isCancelled = view.status === 'cancelled';
  const isFull = view.spotsLeft === 0;
  const meta = CATEGORY_META[view.category];
  const spotsLabel = spotsLeftLabel(view);
  const spotsColor = isCancelled || isFull ? colors.error : colors.onSurfaceVariant;
  const date = new Date(view.startsAt);
  const day = date.toLocaleDateString('en-GB', { day: '2-digit', timeZone: 'Asia/Kolkata' });
  const month = date.toLocaleDateString('en-GB', { month: 'short', timeZone: 'Asia/Kolkata' });
  const hasJoined = view.joinedByMe && !isCancelled;

  return (
    <Pressable
      onPress={onOpenEvent ? () => onOpenEvent(view.id) : onPress}
      android_ripple={{ color: colors.ripple, borderless: false }}
      style={({ pressed }) => [
        styles.card,
        Shadow.card,
        {
          backgroundColor: colors.card,
          borderColor: colors.cardBorder,
        },
        hasJoined && {
          borderLeftWidth: 3,
          borderLeftColor: colors.accent,
        },
        isCancelled && styles.cancelledCard,
        pressed && styles.iosPressed,
      ]}
      accessibilityRole="button"
      accessibilityLabel={`${view.title}. ${formatWhen(view.startsAt)}. ${view.locationName}. ${spotsLabel}${hasJoined ? ". You’re going." : ""}`}
      accessibilityHint="Open event details"
    >
      {/* ── Row 1: category chip + distance ── */}
      <View style={styles.topRow}>
        {/* Category chip */}
        <View style={[styles.categoryChip, { backgroundColor: colors.accentSubtle }]}>
          <Ionicons name={meta.icon} size={14} color={colors.accent} />
          <Text style={[styles.categoryLabel, { color: colors.accent, fontFamily: Fonts.bodySemiBold }]}>
            {meta.label}
          </Text>
        </View>

        <View style={styles.spacer} />

        {/* Distance */}
        {view.distanceKm != null && (
          <View style={styles.metaRow}>
            <Ionicons name="navigate-outline" size={16} color={colors.onSurfaceVariant} />
            <Text style={[styles.metaText, { color: colors.onSurfaceVariant, fontFamily: Fonts.body }]}>
              {formatDistance(view.distanceKm)}
            </Text>
          </View>
        )}
      </View>

      <View style={styles.eventBody}>
      <View style={[styles.dateBadge, { backgroundColor: colors.accentSubtle }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Text style={[styles.dateDay, { color: colors.accent }]}>{day}</Text>
        <Text style={[styles.dateMonth, { color: colors.accent }]}>{month}</Text>
      </View>
      <View style={styles.eventSummary}>
      {/* ── Title ── */}
      <Text
        style={[
          styles.title,
          { color: colors.onSurface, fontFamily: Fonts.display },
          isCancelled && styles.cancelledTitle,
        ]}
        numberOfLines={2}
      >
        {view.title}
      </Text>

      {/* ── Time ── */}
      <View style={[styles.metaRow, { marginTop: Gap.sm }]}>
        <Ionicons name="calendar-outline" size={16} color={colors.onSurfaceVariant} />
        <Text style={[styles.metaText, { color: colors.onSurfaceVariant, fontFamily: Fonts.body }]}>
          {formatWhen(view.startsAt)}
        </Text>
      </View>

      {/* ── Location ── */}
      <View style={[styles.metaRow, { marginTop: Gap.xs }]}>
        <Ionicons name="location-outline" size={16} color={colors.onSurfaceVariant} />
        <Text
          style={[styles.metaText, { color: colors.onSurfaceVariant, fontFamily: Fonts.body }]}
          numberOfLines={1}
        >
          {view.locationName}
        </Text>
      </View>

      </View>
      </View>
      {/* ── Bottom row: host + spots pill ── */}
      <View style={[styles.bottomRow, { marginTop: Gap.sm, borderTopColor: colors.cardBorder }]}>
        <View style={[styles.hostAvatar, { backgroundColor: colors.skeletonHighlight }]}>
          <Text style={[styles.hostInitial, { color: colors.onSurfaceVariant }]}>{view.hostName.trim().charAt(0).toUpperCase() || '?'}</Text>
        </View>
        <Text
          style={[styles.hostText, { color: colors.onSurfaceVariant, fontFamily: Fonts.body }]}
          numberOfLines={1}
        >
          {hasJoined ? '✓ Going · ' : 'Hosted by '}{view.hostedByMe ? 'you' : view.hostName}
        </Text>
        <View
          style={[
            styles.spotsPill,
            { borderColor: colors.cardBorder, backgroundColor: colors.surface },
          ]}
        >
          <Text style={[styles.spotsText, { color: spotsColor, fontFamily: Fonts.bodySemiBold }]}>
            {spotsLabel}
          </Text>
        </View>
      </View>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  eventBody: { flexDirection: 'row', alignItems: 'flex-start', gap: Gap.control },
  eventSummary: { flex: 1, minWidth: 0 },
  dateBadge: { minWidth: 46, paddingHorizontal: Gap.sm, paddingVertical: Gap.sm, alignItems: 'center', borderRadius: Radius.sm },
  dateDay: { fontFamily: Fonts.bodySemiBold, fontSize: 20, lineHeight: 25 },
  dateMonth: { fontFamily: Fonts.bodyMedium, fontSize: 11, lineHeight: 16, textTransform: 'uppercase' },
  hostAvatar: { width: 24, height: 24, borderRadius: Radius.full, alignItems: 'center', justifyContent: 'center' },
  hostInitial: { fontFamily: Fonts.bodySemiBold, fontSize: 11 },
  card: {
    borderRadius: Radius.lg,
    borderWidth: 1,
    padding: Gap.control,
    overflow: 'hidden',
  },
  cancelledCard: {
    opacity: 0.75,
  },
  iosPressed: {
    transform: [{ scale: 0.98 }],
    opacity: 0.9,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: Gap.sm,
    marginBottom: Gap.sm,
  },
  spacer: {
    flex: 1,
  },
  categoryChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Gap.xs,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radius.full,
  },
  categoryEmoji: {
    fontSize: 12,
  },
  categoryLabel: {
    fontSize: 12,
    lineHeight: 16,
  },
  title: {
    ...Typography.title,
    fontSize: 18,
    lineHeight: 24,
  },
  cancelledTitle: {
    textDecorationLine: 'line-through',
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  metaIcon: {
    fontSize: 14,
  },
  metaText: {
    fontSize: 13,
    lineHeight: 18,
    flexShrink: 1,
  },
  bottomRow: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: Gap.sm,
    flexWrap: 'wrap',
    flexDirection: 'row',
    alignItems: 'center',
    gap: Gap.sm,
  },
  hostText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 18,
  },
  spotsPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radius.full,
    borderWidth: 1,
    opacity: 0.85,
  },
  spotsText: {
    fontSize: 12,
    lineHeight: 16,
  },
});
