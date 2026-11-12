/**
 * EventCard — port of Flutter EventCard widget.
 * Shows category chip, title, host, time, distance, spots-left pill.
 *
 * Consumer-grade redesign:
 * - Native shadow (Android elevation 3, iOS shadow)
 * - Android ripple / iOS scale press feedback
 * - Left vermilion border indicator for joined events
 * - Line height 26 on title
 * - Cancelled events dimmed with strikethrough title
 * - Robust spots pill border styling (no hex concat)
 */

import { Ionicons } from '@expo/vector-icons';
import React, { memo } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';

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
          <Text style={styles.categoryEmoji}>{meta.emoji}</Text>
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

      {/* ── Bottom row: host + spots pill ── */}
      <View style={[styles.bottomRow, { marginTop: Gap.md, borderTopColor: colors.cardBorder }]}>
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
  card: {
    borderRadius: Radius.lg,
    borderWidth: 1,
    padding: Gap.page,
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
    marginBottom: Gap.sm + 4,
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
    fontSize: 14,
    lineHeight: 20,
    flexShrink: 1,
  },
  bottomRow: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: Gap.md,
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
