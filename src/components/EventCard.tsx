/**
 * EventCard — port of Flutter EventCard widget.
 * Shows category chip, title, host, time, distance, spots-left pill.
 *
 * Phase 2: EventView is now flat (no nested .event).
 */

import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { CATEGORY_META } from '@/lib/categories';
import { formatDistance, formatWhen, spotsLeftLabel } from '@/lib/format';
import { Fonts, Gap, Radius, useTheme } from '@/lib/theme';
import type { EventView } from '@/types/event';

interface EventCardProps {
  view: EventView;
  onPress?: () => void;
}

export function EventCard({ view, onPress }: EventCardProps) {
  const { colors } = useTheme();
  const isCancelled = view.status === 'cancelled';
  const isFull = view.spotsLeft === 0;
  const meta = CATEGORY_META[view.category];
  const spotsLabel = spotsLeftLabel(view);
  const spotsColor = isCancelled || isFull ? colors.error : colors.onSurfaceVariant;

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.card,
        {
          backgroundColor: colors.card,
          borderColor: colors.outlineVariant,
          opacity: pressed ? 0.88 : 1,
        },
      ]}
      accessibilityRole="button"
    >
      {/* ── Row 1: category chip + distance ── */}
      <View style={styles.topRow}>
        {/* Category chip */}
        <View style={[styles.categoryChip, { backgroundColor: colors.accent + '1A' }]}>
          <Text style={styles.categoryEmoji}>{meta.emoji}</Text>
          <Text style={[styles.categoryLabel, { color: colors.accent, fontFamily: Fonts.bodySemiBold }]}>
            {meta.label}
          </Text>
        </View>

        {/* "Going" badge */}
        {view.joinedByMe && !isCancelled && (
          <View style={[styles.pill, { backgroundColor: colors.accent }]}>
            <Text style={[styles.pillText, { color: colors.onAccent, fontFamily: Fonts.bodySemiBold }]}>
              Going
            </Text>
          </View>
        )}

        <View style={styles.spacer} />

        {/* Distance */}
        {view.distanceKm != null && (
          <View style={styles.metaRow}>
            <Text style={[styles.metaIcon]}>📍</Text>
            <Text style={[styles.metaText, { color: colors.onSurfaceVariant, fontFamily: Fonts.body }]}>
              {formatDistance(view.distanceKm)}
            </Text>
          </View>
        )}
      </View>

      {/* ── Title ── */}
      <Text
        style={[styles.title, { color: colors.onSurface, fontFamily: Fonts.display }]}
        numberOfLines={2}
      >
        {view.title}
      </Text>

      {/* ── Time ── */}
      <View style={[styles.metaRow, { marginTop: Gap.sm }]}>
        <Text style={styles.metaIcon}>🕐</Text>
        <Text style={[styles.metaText, { color: colors.onSurfaceVariant, fontFamily: Fonts.body }]}>
          {formatWhen(view.startsAt)}
        </Text>
      </View>

      {/* ── Location ── */}
      <View style={[styles.metaRow, { marginTop: Gap.xs }]}>
        <Text style={styles.metaIcon}>📌</Text>
        <Text
          style={[styles.metaText, { color: colors.onSurfaceVariant, fontFamily: Fonts.body }]}
          numberOfLines={1}
        >
          {view.locationName}
        </Text>
      </View>

      {/* ── Bottom row: host + spots pill ── */}
      <View style={[styles.bottomRow, { marginTop: Gap.md }]}>
        <Text
          style={[styles.hostText, { color: colors.onSurfaceVariant, fontFamily: Fonts.body }]}
          numberOfLines={1}
        >
          Hosted by {view.hostedByMe ? 'you' : view.hostName}
        </Text>
        <View
          style={[
            styles.spotsPill,
            { borderColor: spotsColor + '80' },
          ]}
        >
          <Text style={[styles.spotsText, { color: spotsColor, fontFamily: Fonts.bodySemiBold }]}>
            {spotsLabel}
          </Text>
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: Radius.lg,
    borderWidth: 1,
    padding: Gap.md,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Gap.xs + 2,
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
  pill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radius.full,
  },
  pillText: {
    fontSize: 12,
    lineHeight: 16,
  },
  title: {
    fontSize: 18,
    lineHeight: 22,
    fontWeight: '600',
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
  },
  spotsText: {
    fontSize: 12,
    lineHeight: 16,
  },
});
