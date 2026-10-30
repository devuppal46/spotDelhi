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
 *
 * Overflow menu (non-host only): "Report event", "Block host".
 */

import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useCallback, useState } from 'react';
import {
  ActionSheetIOS,
  ActivityIndicator,
  Alert,
  Modal,
  Platform,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { MessageState } from '@/components/MessageState';
import { SafetyTipsCard, checkShowSafetyTips } from '@/components/SafetyTipsCard';
import { SkeletonCard } from '@/components/SkeletonCard';
import { useJoinEvent, useLeaveEvent, useEvent } from '@/hooks/useEvents';
import { useReportEvent, useBlockUser } from '@/hooks/useTrustSafety';
import { CATEGORY_META } from '@/lib/categories';
import { friendlyError, formatWhenLong, formatDistance } from '@/lib/format';
import { showToast } from '@/lib/toast';
import { ButtonHeight, Fonts, Gap, Radius, useTheme } from '@/lib/theme';
import type { ReportReason } from '@/lib/api';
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
      <View style={styles.topBar}>
        <BackButton colors={colors} onPress={() => router.back()} />
        {/* Overflow menu — only for non-hosts */}
        {!event.hostedByMe && (
          <OverflowMenu event={event} colors={colors} onBlockSuccess={() => router.back()} />
        )}
      </View>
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

// ─── OverflowMenu ─────────────────────────────────────────────────────────────

const REPORT_REASONS: { label: string; value: ReportReason }[] = [
  { label: 'Spam', value: 'spam' },
  { label: 'Unsafe', value: 'unsafe' },
  { label: 'Inappropriate', value: 'inappropriate' },
  { label: 'Fake event', value: 'fake' },
  { label: 'Other', value: 'other' },
];

function OverflowMenu({
  event,
  colors,
  onBlockSuccess,
}: {
  event: EventView;
  colors: ReturnType<typeof useTheme>['colors'];
  onBlockSuccess: () => void;
}) {
  const reportMutation = useReportEvent();
  const blockMutation = useBlockUser();

  // Report detail modal state
  const [reportVisible, setReportVisible] = useState(false);
  const [selectedReason, setSelectedReason] = useState<ReportReason | null>(null);
  const [details, setDetails] = useState('');
  const [reportError, setReportError] = useState<string | null>(null);

  const openMenu = useCallback(() => {
    const options = ['Report event', 'Block host', 'Cancel'];
    if (Platform.OS === 'ios') {
      ActionSheetIOS.showActionSheetWithOptions(
        { options, cancelButtonIndex: 2, destructiveButtonIndex: 1, title: 'More options' },
        (idx) => {
          if (idx === 0) setReportVisible(true);
          if (idx === 1) handleBlockHost();
        },
      );
    } else {
      // Android: use Alert as a simple action picker
      Alert.alert('More options', undefined, [
        { text: 'Report event', onPress: () => setReportVisible(true) },
        { text: 'Block host', style: 'destructive', onPress: handleBlockHost },
        { text: 'Cancel', style: 'cancel' },
      ]);
    }
  }, []);

  const handleBlockHost = () => {
    Alert.alert(
      'Block host?',
      `You won't see events from ${event.hostName} and they won't see yours.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Block',
          style: 'destructive',
          onPress: async () => {
            try {
              await blockMutation.mutateAsync(event.hostId);
              showToast(`${event.hostName} blocked.`);
              onBlockSuccess();
            } catch (e) {
              Alert.alert('Error', friendlyError(e));
            }
          },
        },
      ],
    );
  };

  const handleSubmitReport = async () => {
    if (!selectedReason) {
      setReportError('Please select a reason.');
      return;
    }
    setReportError(null);
    try {
      await reportMutation.mutateAsync({ eventId: event.id, reason: selectedReason, details });
      setReportVisible(false);
      setSelectedReason(null);
      setDetails('');
      showToast('Report submitted. Thanks for keeping Spot safe.');
    } catch (e) {
      setReportError(friendlyError(e));
    }
  };

  return (
    <>
      <Pressable
        onPress={openMenu}
        style={({ pressed }) => [styles.overflowBtn, { opacity: pressed ? 0.6 : 1 }]}
        accessibilityRole="button"
        accessibilityLabel="More options"
      >
        <Text style={[styles.overflowIcon, { color: colors.onSurfaceVariant }]}>⋯</Text>
      </Pressable>

      {/* Report modal */}
      {reportVisible && (
        <ReportModal
          colors={colors}
          selectedReason={selectedReason}
          details={details}
          error={reportError}
          submitting={reportMutation.isPending}
          onSelectReason={(r) => { setSelectedReason(r); setReportError(null); }}
          onChangeDetails={setDetails}
          onSubmit={handleSubmitReport}
          onCancel={() => { setReportVisible(false); setSelectedReason(null); setDetails(''); setReportError(null); }}
        />
      )}
    </>
  );
}

// ─── ReportModal ──────────────────────────────────────────────────────────────

interface ReportModalProps {
  colors: ReturnType<typeof useTheme>['colors'];
  selectedReason: ReportReason | null;
  details: string;
  error: string | null;
  submitting: boolean;
  onSelectReason: (r: ReportReason) => void;
  onChangeDetails: (s: string) => void;
  onSubmit: () => void;
  onCancel: () => void;
}

function ReportModal({
  colors,
  selectedReason,
  details,
  error,
  submitting,
  onSelectReason,
  onChangeDetails,
  onSubmit,
  onCancel,
}: ReportModalProps) {
  return (
    <Modal
      visible
      transparent
      animationType="fade"
      onRequestClose={onCancel}
    >
      <View style={styles.reportOverlay}>
        <View style={[styles.reportSheet, { backgroundColor: colors.card }]}>
          <Text style={[styles.reportTitle, { color: colors.onSurface, fontFamily: Fonts.display }]}>
            Report event
          </Text>
          <Text style={[styles.reportSubtitle, { color: colors.onSurfaceVariant, fontFamily: Fonts.body }]}>
            Why are you reporting this event?
          </Text>

          {REPORT_REASONS.map((r) => (
            <Pressable
              key={r.value}
              onPress={() => onSelectReason(r.value)}
              style={({ pressed }) => [
                styles.reasonRow,
                {
                  borderColor:
                    selectedReason === r.value ? colors.accent : colors.outlineVariant,
                  opacity: pressed ? 0.7 : 1,
                },
              ]}
              accessibilityRole="radio"
              accessibilityState={{ checked: selectedReason === r.value }}
            >
              <View
                style={[
                  styles.radio,
                  {
                    borderColor:
                      selectedReason === r.value ? colors.accent : colors.outlineVariant,
                  },
                ]}
              >
                {selectedReason === r.value && (
                  <View style={[styles.radioDot, { backgroundColor: colors.accent }]} />
                )}
              </View>
              <Text style={[styles.reasonLabel, { color: colors.onSurface, fontFamily: Fonts.body }]}>
                {r.label}
              </Text>
            </Pressable>
          ))}

          <TextInput
            value={details}
            onChangeText={onChangeDetails}
            placeholder="Additional details (optional)"
            placeholderTextColor={colors.onSurfaceVariant}
            multiline
            maxLength={500}
            style={[
              styles.detailsInput,
              { color: colors.onSurface, borderColor: colors.outlineVariant, fontFamily: Fonts.body },
            ]}
          />

          {!!error && (
            <Text style={[styles.reportError, { color: colors.error, fontFamily: Fonts.body }]}>
              {error}
            </Text>
          )}

          <View style={styles.reportActions}>
            <Pressable
              onPress={onCancel}
              disabled={submitting}
              style={({ pressed }) => [
                styles.reportCancelBtn,
                { borderColor: colors.outlineVariant, opacity: pressed ? 0.6 : 1 },
              ]}
            >
              <Text style={[styles.reportCancelText, { color: colors.onSurface, fontFamily: Fonts.bodyMedium }]}>
                Cancel
              </Text>
            </Pressable>
            <Pressable
              onPress={onSubmit}
              disabled={submitting}
              style={({ pressed }) => [
                styles.reportSubmitBtn,
                { backgroundColor: colors.accent, opacity: submitting || pressed ? 0.7 : 1 },
              ]}
            >
              {submitting ? (
                <ActivityIndicator color={colors.onAccent} />
              ) : (
                <Text style={[styles.reportSubmitText, { color: colors.onAccent, fontFamily: Fonts.bodySemiBold }]}>
                  Submit
                </Text>
              )}
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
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
  const [safetyVisible, setSafetyVisible] = useState(false);
  const [pendingJoin, setPendingJoin] = useState(false);

  const join = useJoinEvent();
  const leave = useLeaveEvent();
  const busy = join.isPending || leave.isPending;

  const meta = CATEGORY_META[event.category];
  const started = isEventStarted(event.startsAt);
  const cancelled = event.status === 'cancelled';

  const handleJoin = useCallback(async () => {
    setActionError(null);
    // Check safety tip flag before joining
    const shouldShow = await checkShowSafetyTips('join');
    if (shouldShow) {
      setPendingJoin(true);
      setSafetyVisible(true);
      return;
    }
    await doJoin();
  }, [event.id, join]);

  const doJoin = useCallback(async () => {
    try {
      await join.mutateAsync(event.id);
    } catch (e) {
      setActionError(friendlyError(e));
    }
  }, [event.id, join]);

  const handleSafetyDismiss = useCallback(async () => {
    setSafetyVisible(false);
    if (pendingJoin) {
      setPendingJoin(false);
      await doJoin();
    }
  }, [pendingJoin, doJoin]);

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

      {/* ── Safety tips ── */}
      <SafetyTipsCard visible={safetyVisible} onDismiss={handleSafetyDismiss} />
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
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingRight: Gap.sm,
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
  overflowBtn: {
    paddingHorizontal: Gap.md,
    paddingVertical: Gap.sm,
  },
  overflowIcon: {
    fontSize: 22,
    lineHeight: 26,
    letterSpacing: 2,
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
  // Report modal styles
  reportOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.55)',
    justifyContent: 'flex-end',
  },
  reportSheet: {
    borderTopLeftRadius: Radius.lg,
    borderTopRightRadius: Radius.lg,
    padding: Gap.lg,
    paddingBottom: Gap.xl,
  },
  reportTitle: {
    fontSize: 20,
    fontWeight: '600',
    lineHeight: 26,
    marginBottom: Gap.xs,
  },
  reportSubtitle: {
    fontSize: 14,
    lineHeight: 20,
    marginBottom: Gap.md,
  },
  reasonRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Gap.sm,
    borderWidth: 1,
    borderRadius: Radius.sm,
    paddingHorizontal: Gap.sm,
    paddingVertical: Gap.sm,
    marginBottom: Gap.sm,
  },
  radio: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  reasonLabel: {
    fontSize: 15,
    lineHeight: 22,
  },
  detailsInput: {
    borderWidth: 1,
    borderRadius: Radius.sm,
    padding: Gap.sm,
    minHeight: 72,
    fontSize: 14,
    lineHeight: 20,
    textAlignVertical: 'top',
    marginTop: Gap.xs,
  },
  reportError: {
    fontSize: 13,
    lineHeight: 18,
    marginTop: Gap.xs,
  },
  reportActions: {
    flexDirection: 'row',
    gap: Gap.sm,
    marginTop: Gap.md,
  },
  reportCancelBtn: {
    flex: 1,
    height: ButtonHeight - 8,
    borderWidth: 1,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  reportCancelText: {
    fontSize: 15,
    lineHeight: 20,
  },
  reportSubmitBtn: {
    flex: 1,
    height: ButtonHeight - 8,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  reportSubmitText: {
    fontSize: 15,
    lineHeight: 20,
  },
});
