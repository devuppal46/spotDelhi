/**
 * Event detail screen — shows full event info + join/leave action.
 *
 * Route: /event/[id]  (file: event/[id]/index.tsx; host tools at event/[id]/manage)
 * Uses useEvent() with placeholderData from the list cache for instant display.
 *
 * Button states:
 *  - "Join"          → not joined, not host, not full, status=open, future
 *  - "Leave"         → joined and event hasn't started
 *  - "Event full"    → full and not joined (disabled)
 *  - "You're hosting"→ hostedByMe (disabled) + Manage button → /event/[id]/manage
 *  - "Cancelled"     → status=cancelled (disabled)
 *  - "Event ended"   → starts_at <= now (disabled)
 */

import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { MessageState } from '@/components/MessageState';
import { SkeletonCard } from '@/components/SkeletonCard';
import { useJoinEvent, useLeaveEvent, useEvent } from '@/hooks/useEvents';
import { CATEGORY_META } from '@/lib/categories';
import { friendlyError, formatWhenLong, formatDistance } from '@/lib/format';
import { ButtonHeight, Fonts, Gap, Radius, useTheme } from '@/lib/theme';
import type { EventView } from '@/types/event';

// ─── Helpers ──────────────────────────────────────────────────────────────────

function isEventStarted(startsAt: string): boolean {
  return new Date(startsAt) <= new Date();
}

// ─── Screen ───────────────────────────────────────────────────────────────────

export default function EventDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { colors } = useTheme();

  const { data: event, isLoading, isError, error } = useEvent(id ?? '');

  // ─── Loading ──────────────────────────────────────────────────────────────

  if (isLoading && !event) {
    return (
      <SafeAreaView style={[styles.safe, { backgroundColor: colors.surface }]}>
        <BackButton colors={colors} onPress={() => router.back()} />
        <View style={styles.skeletonWrap}>
          <SkeletonCard />
        </View>
      </SafeAreaView>
    );
  }

  if (isError || !event) {
    return (
      <SafeAreaView style={[styles.safe, { backgroundColor: colors.surface }]}>
        <BackButton colors={colors} onPress={() => router.back()} />
        <MessageState
          emoji="⚠️"
          title="Event not found"
          message={isError ? friendlyError(error) : 'This event may have been removed.'}
          actionLabel="Go back"
          onAction={() => router.back()}
        />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.surface }]}>
      <BackButton colors={colors} onPress={() => router.back()} />
      <ScrollView contentContainerStyle={styles.scroll}>
        <EventDetail
          event={event}
          colors={colors}
          onManage={() => router.push({ pathname: '/event/[id]/manage', params: { id: event.id } })}
        />
      </ScrollView>
    </SafeAreaView>
  );
}

// ─── BackButton ───────────────────────────────────────────────────────────────

function BackButton({
  colors,
  onPress,
}: {
  colors: ReturnType<typeof useTheme>['colors'];
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.backBtn,
        { opacity: pressed ? 0.6 : 1 },
      ]}
      accessibilityRole="button"
      accessibilityLabel="Go back"
    >
      <Text style={[styles.backIcon, { color: colors.accent }]}>←</Text>
    </Pressable>
  );
}

// ─── EventDetail ─────────────────────────────────────────────────────────────

function EventDetail({
  event,
  colors,
  onManage,
}: {
  event: EventView;
  colors: ReturnType<typeof useTheme>['colors'];
  onManage: () => void;
}) {
  const [actionError, setActionError] = useState<string | null>(null);

  const join = useJoinEvent();
  const leave = useLeaveEvent();
  const busy = join.isPending || leave.isPending;

  const meta = CATEGORY_META[event.category];
  const started = isEventStarted(event.startsAt);
  const cancelled = event.status === 'cancelled';

  const handleJoin = useCallback(async () => {
    setActionError(null);
    try {
      await join.mutateAsync(event.id);
    } catch (e) {
      setActionError(friendlyError(e));
    }
  }, [event.id, join]);

  const handleLeave = useCallback(async () => {
    setActionError(null);
    Alert.alert('Leave event?', 'Your spot will be freed up.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Leave',
        style: 'destructive',
        onPress: async () => {
          try {
            await leave.mutateAsync(event.id);
          } catch (e) {
            setActionError(friendlyError(e));
          }
        },
      },
    ]);
  }, [event.id, leave]);

  // Determine button state
  type BtnState = 'join' | 'leave' | 'full' | 'hosting' | 'cancelled' | 'ended';
  let btnState: BtnState;
  if (cancelled) {
    btnState = 'cancelled';
  } else if (started) {
    btnState = 'ended';
  } else if (event.hostedByMe) {
    btnState = 'hosting';
  } else if (event.joinedByMe) {
    btnState = 'leave';
  } else if (event.spotsLeft === 0) {
    btnState = 'full';
  } else {
    btnState = 'join';
  }

  return (
    <View style={styles.content}>
      {/* ── Category chip ── */}
      <View style={[styles.categoryChip, { backgroundColor: colors.accent + '1A' }]}>
        <Text style={styles.chipEmoji}>{meta.emoji}</Text>
        <Text style={[styles.chipLabel, { color: colors.accent, fontFamily: Fonts.bodySemiBold }]}>
          {meta.label}
        </Text>
      </View>

      <View style={{ height: Gap.md }} />

      {/* ── Title ── */}
      <Text style={[styles.title, { color: colors.onSurface, fontFamily: Fonts.display }]}>
        {event.title}
      </Text>

      <View style={{ height: Gap.sm }} />

      {/* ── Host ── */}
      <View style={styles.metaRow}>
        <Text style={styles.metaIcon}>👤</Text>
        <Text style={[styles.metaText, { color: colors.onSurfaceVariant, fontFamily: Fonts.body }]}>
          Hosted by{' '}
          <Text style={{ fontFamily: Fonts.bodyMedium, color: colors.onSurface }}>
            {event.hostedByMe ? 'you' : event.hostName}
          </Text>
        </Text>
      </View>

      <View style={{ height: Gap.sm }} />

      {/* ── Date & time ── */}
      <View style={styles.metaRow}>
        <Text style={styles.metaIcon}>🗓️</Text>
        <Text style={[styles.metaText, { color: colors.onSurfaceVariant, fontFamily: Fonts.body }]}>
          {formatWhenLong(event.startsAt)}
        </Text>
      </View>

      <View style={{ height: Gap.sm }} />

      {/* ── Location ── */}
      <View style={styles.metaRow}>
        <Text style={styles.metaIcon}>📌</Text>
        <View style={{ flex: 1 }}>
          <Text style={[styles.metaText, { color: colors.onSurfaceVariant, fontFamily: Fonts.body }]}>
            {event.locationName}
          </Text>
          {event.distanceKm != null && (
            <Text style={[styles.metaSub, { color: colors.onSurfaceVariant, fontFamily: Fonts.body }]}>
              {formatDistance(event.distanceKm)} away
            </Text>
          )}
        </View>
      </View>

      <View style={{ height: Gap.sm }} />

      {/* ── Attendees ── */}
      <View style={styles.metaRow}>
        <Text style={styles.metaIcon}>👥</Text>
        <Text style={[styles.metaText, { color: colors.onSurfaceVariant, fontFamily: Fonts.body }]}>
          {event.attendeeCount} going
          {event.spotsLeft > 0 && ` · ${event.spotsLeft} spot${event.spotsLeft === 1 ? '' : 's'} left`}
          {event.spotsLeft === 0 && !cancelled && ' · Full'}
        </Text>
      </View>

      {/* ── Description ── */}
      {!!event.description && (
        <>
          <View
            style={[styles.divider, { backgroundColor: colors.outlineVariant }]}
          />
          <Text style={[styles.description, { color: colors.onSurface, fontFamily: Fonts.body }]}>
            {event.description}
          </Text>
        </>
      )}

      <View style={[styles.divider, { backgroundColor: colors.outlineVariant }]} />

      {/* ── Action error ── */}
      {!!actionError && (
        <Text style={[styles.errorText, { color: colors.error, fontFamily: Fonts.body }]}>
          {actionError}
        </Text>
      )}

      {/* ── Action button ── */}
      <ActionButton
        state={btnState}
        busy={busy}
        colors={colors}
        onJoin={handleJoin}
        onLeave={handleLeave}
      />

      {/* ── Manage button (host only) ── */}
      {event.hostedByMe && (
        <Pressable
          onPress={onManage}
          style={({ pressed }) => [
            styles.manageBtn,
            { borderColor: colors.accent, opacity: pressed ? 0.7 : 1 },
          ]}
          accessibilityRole="button"
          accessibilityLabel="Manage event"
        >
          <Text style={[styles.manageBtnText, { color: colors.accent, fontFamily: Fonts.bodySemiBold }]}>
            Manage
          </Text>
        </Pressable>
      )}
    </View>
  );
}

// ─── ActionButton ─────────────────────────────────────────────────────────────

interface ActionButtonProps {
  state: 'join' | 'leave' | 'full' | 'hosting' | 'cancelled' | 'ended';
  busy: boolean;
  colors: ReturnType<typeof useTheme>['colors'];
  onJoin: () => void;
  onLeave: () => void;
}

function ActionButton({ state, busy, colors, onJoin, onLeave }: ActionButtonProps) {
  const labelMap = {
    join: 'Join event',
    leave: 'Leave event',
    full: 'Event full',
    hosting: "You're hosting",
    cancelled: 'Cancelled',
    ended: 'Event ended',
  };

  const isActive = state === 'join' || state === 'leave';
  const isDestructive = state === 'leave';

  const bg = isDestructive
    ? colors.error
    : isActive
    ? colors.accent
    : colors.outlineVariant;
  const fg = isDestructive || isActive ? colors.onAccent : colors.onSurfaceVariant;

  return (
    <Pressable
      onPress={state === 'join' ? onJoin : state === 'leave' ? onLeave : undefined}
      disabled={!isActive || busy}
      style={({ pressed }) => [
        styles.actionBtn,
        {
          backgroundColor: bg,
          opacity: (!isActive || busy) ? 0.6 : pressed ? 0.8 : 1,
        },
      ]}
      accessibilityRole="button"
      accessibilityLabel={labelMap[state]}
    >
      {busy ? (
        <ActivityIndicator color={fg} />
      ) : (
        <Text style={[styles.actionBtnText, { color: fg, fontFamily: Fonts.bodySemiBold }]}>
          {labelMap[state]}
        </Text>
      )}
    </Pressable>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  skeletonWrap: {
    padding: Gap.md,
  },
  scroll: {
    paddingBottom: Gap.xl,
  },
  backBtn: {
    paddingHorizontal: Gap.md,
    paddingVertical: Gap.sm,
    alignSelf: 'flex-start',
  },
  backIcon: {
    fontSize: 24,
    lineHeight: 28,
  },
  content: {
    padding: Gap.md,
  },
  categoryChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Gap.xs,
    alignSelf: 'flex-start',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: Radius.full,
  },
  chipEmoji: {
    fontSize: 14,
    lineHeight: 18,
  },
  chipLabel: {
    fontSize: 13,
    lineHeight: 17,
  },
  title: {
    fontSize: 24,
    lineHeight: 30,
    fontWeight: '600',
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Gap.sm,
  },
  metaIcon: {
    fontSize: 16,
    lineHeight: 22,
    marginTop: 1,
  },
  metaText: {
    flex: 1,
    fontSize: 15,
    lineHeight: 22,
  },
  metaSub: {
    fontSize: 13,
    lineHeight: 18,
    marginTop: 2,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    marginVertical: Gap.lg,
  },
  description: {
    fontSize: 15,
    lineHeight: 24,
  },
  errorText: {
    fontSize: 14,
    lineHeight: 20,
    marginBottom: Gap.sm,
    textAlign: 'center',
  },
  actionBtn: {
    height: ButtonHeight,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionBtnText: {
    fontSize: 16,
    lineHeight: 22,
    fontWeight: '600',
  },
  manageBtn: {
    height: ButtonHeight,
    borderRadius: Radius.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: Gap.sm,
  },
  manageBtnText: {
    fontSize: 15,
    lineHeight: 22,
  },
});
