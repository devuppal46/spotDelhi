import { useReducedMotion } from '@/hooks/useReducedMotion';
import { FormInput as TextInput } from '@/components/FormInput';
/** Event details, sharing, join/leave, host tools and reporting. */

import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import {
  ActionSheetIOS,
  ActivityIndicator,
  Alert,
  Animated,
  Modal,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { MessageState } from '@/components/MessageState';
import { SafetyTipsCard, checkShowSafetyTips, acknowledgeSafetyTips } from '@/components/SafetyTipsCard';
import { SkeletonCard } from '@/components/SkeletonCard';
import { useJoinEvent, useLeaveEvent, useEvent } from '@/hooks/useEvents';
import { useReportEvent, useBlockUser } from '@/hooks/useTrustSafety';
import { CATEGORY_META } from '@/lib/categories';
import { friendlyError, formatWhenLong, formatDistance } from '@/lib/format';
import { eventShareLinks } from '@/lib/links';
import { showToast } from '@/lib/toast';
import { ButtonHeight, Fonts, Gap, Radius, Shadow, useTheme } from '@/lib/theme';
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
  const goBack = () => { if (router.canGoBack()) router.back(); else router.replace('/(tabs)'); };

  const { data: event, isPending: isLoading, isError, error, refetch } = useEvent(id ?? '');

  // ─── Loading ──────────────────────────────────────────────────────────────

  if (isLoading && !event) {
    return (
      <SafeAreaView edges={['top', 'bottom']} style={[styles.safe, { backgroundColor: colors.surface }]}>
        <View style={styles.topBar}>
          <BackButton colors={colors} onPress={goBack} />
        </View>
        <View style={styles.skeletonWrap}>
          <SkeletonCard />
        </View>
      </SafeAreaView>
    );
  }

  if (isError || !event) {
    return (
      <SafeAreaView edges={['top', 'bottom']} style={[styles.safe, { backgroundColor: colors.surface }]}>
        <View style={styles.topBar}>
          <BackButton colors={colors} onPress={goBack} />
        </View>
        <MessageState
          emoji="⚠️"
          title={isError ? "Couldn't load event" : 'Event not found'}
          message={isError ? friendlyError(error) : 'This event may have been removed.'}
          actionLabel={isError ? 'Try again' : 'Go back'}
          onAction={() => { if (isError) void refetch(); else goBack(); }}
        />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView edges={['top', 'bottom']} style={[styles.safe, { backgroundColor: colors.surface }]}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.topBar}>
          <BackButton colors={colors} onPress={goBack} />
          <Pressable accessibilityRole="button" accessibilityLabel="Share event"
            style={[styles.circleBtn, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}
            onPress={async () => {
              try {
                const links = eventShareLinks(event.id);
                await Share.share({ message: `${event.title}\n${formatWhenLong(event.startsAt)}\n${event.locationName}\n${links.web ? `${links.web}\nOpen in Spot: ` : ''}${links.app}` });
              } catch (err) {
                Alert.alert('Could not share event', friendlyError(err));
              }
            }}>
            <Ionicons name="share-outline" size={20} color={colors.onSurface} />
          </Pressable>
          {/* Overflow menu — only for non-hosts */}
          {!event.hostedByMe && (
            <OverflowMenu event={event} colors={colors} onBlockSuccess={goBack} />
          )}
        </View>
        <EventDetail
          event={event}
          colors={colors}
          onManage={() => router.push({ pathname: '/event/[id]/manage', params: { id: event.id } })}
        />
      </ScrollView>
    </SafeAreaView>
  );
}

// ─── 36x36 Circular BackButton ───────────────────────────────────────────────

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
      android_ripple={{ color: colors.ripple, borderless: true }}
      style={({ pressed }) => [
        styles.circleBtn,
        Shadow.button,
        {
          backgroundColor: colors.card,
          borderColor: colors.cardBorder,
        },
        pressed && styles.iosCirclePressed,
      ]}
      accessibilityRole="button"
      accessibilityLabel="Go back"
    >
      <Ionicons name="chevron-back" size={20} color={colors.onSurface} style={{ marginLeft: -1 }} />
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
        android_ripple={{ color: colors.ripple, borderless: true }}
        style={({ pressed }) => [
          styles.circleBtn,
          Shadow.button,
          {
            backgroundColor: colors.card,
            borderColor: colors.cardBorder,
          },
          pressed && styles.iosCirclePressed,
        ]}
        accessibilityRole="button"
        accessibilityLabel="More options"
      >
        <Ionicons name="ellipsis-horizontal" size={18} color={colors.onSurface} />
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
      <KeyboardAvoidingView style={styles.safe} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={[styles.reportOverlay, { backgroundColor: colors.overlay }]}>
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
            accessibilityLabel="Additional report details"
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
              accessibilityRole="button"
              accessibilityState={{ disabled: submitting }}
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
              accessibilityRole="button"
              accessibilityState={{ disabled: submitting, busy: submitting }}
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
      </ScrollView>
      </KeyboardAvoidingView>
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
  const pendingJoin = useRef(false);
  const joiningRef = useRef(false);

  const join = useJoinEvent();
  const leave = useLeaveEvent();
  const busy = join.isPending || leave.isPending;

  const meta = CATEGORY_META[event.category];
  const started = isEventStarted(event.startsAt);
  const cancelled = event.status === 'cancelled';

  const doJoin = useCallback(async () => {
    try {
      await join.mutateAsync(event.id);
    } catch (e) {
      setActionError(friendlyError(e));
    } finally {
      joiningRef.current = false;
    }
  }, [event.id, join]);

  const handleJoin = useCallback(async () => {
    if (joiningRef.current || busy) return;
    joiningRef.current = true;
    setActionError(null);
    const shouldShow = await checkShowSafetyTips('join');
    if (shouldShow) {
      pendingJoin.current = true;
      setSafetyVisible(true);
      return;
    }
    await doJoin();
  }, [busy, doJoin]);

  const handleSafetyDismiss = useCallback(async () => {
    if (!pendingJoin.current) return;
    pendingJoin.current = false;
    setSafetyVisible(false);
    await acknowledgeSafetyTips('join');
    await doJoin();
  }, [doJoin]);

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
      <View style={[styles.categoryChip, { backgroundColor: colors.accentSubtle }]}>
        <Ionicons name={meta.icon} size={16} color={colors.accent} />
        <Text style={[styles.chipLabel, { color: colors.accent, fontFamily: Fonts.bodySemiBold }]}>
          {meta.label}
        </Text>
      </View>

      <View style={{ height: Gap.md }} />

      {/* ── Title ── */}
      <Text style={[styles.title, { color: colors.onSurface, fontFamily: Fonts.display }]}>
        {event.title}
      </Text>

      <View style={{ height: Gap.md }} />

      <View style={[styles.infoPanel, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}>
      {/* ── Host ── */}
      <View style={styles.metaRow}>
        <Ionicons name="person-outline" size={18} color={colors.onSurfaceVariant} style={styles.metaIonicIcon} />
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
        <Ionicons name="calendar-outline" size={18} color={colors.onSurfaceVariant} style={styles.metaIonicIcon} />
        <Text style={[styles.metaText, { color: colors.onSurfaceVariant, fontFamily: Fonts.body }]}>
          {formatWhenLong(event.startsAt)}
        </Text>
      </View>

      <View style={{ height: Gap.sm }} />

      {/* ── Location ── */}
      <View style={styles.metaRow}>
        <Ionicons name="location-outline" size={18} color={colors.onSurfaceVariant} style={styles.metaIonicIcon} />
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
        <Ionicons name="people-outline" size={18} color={colors.onSurfaceVariant} style={styles.metaIonicIcon} />
        <Text style={[styles.metaText, { color: colors.onSurfaceVariant, fontFamily: Fonts.body }]}>
          {event.attendeeCount} going
          {event.spotsLeft > 0 && ` · ${event.spotsLeft} spot${event.spotsLeft === 1 ? '' : 's'} left`}
          {event.spotsLeft === 0 && !cancelled && ' · Full'}
        </Text>
      </View>

      </View>
      {/* ── Description ── */}
      {!!event.description && (
        <>
          <View
            style={[styles.divider, { backgroundColor: colors.outlineVariant }]}
          />
          <Text accessibilityRole="header" style={[styles.aboutTitle, { color: colors.onSurface }]}>About this gathering</Text>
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

      {/* ── Tactile Animated Action button ── */}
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
          android_ripple={{ color: colors.ripple, borderless: false }}
          style={({ pressed }) => [
            styles.manageBtn,
            { borderColor: colors.accent },
            pressed && styles.iosCirclePressed,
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
      <SafetyTipsCard visible={safetyVisible} onDismiss={handleSafetyDismiss} onCancel={() => {
        if (!pendingJoin.current) return;
        pendingJoin.current = false;
        joiningRef.current = false;
        setSafetyVisible(false);
      }} />
    </View>
  );
}

// ─── ActionButton with Tactile Spring Animation ──────────────────────────────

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
    ended: 'Event started',
  };

  const isActive = state === 'join' || state === 'leave';
  const isDestructive = state === 'leave';

  const bg = isDestructive
    ? colors.card
    : isActive
    ? colors.accent
    : colors.outlineVariant;
  const fg = isDestructive ? colors.error : isActive ? colors.onAccent : colors.onSurfaceVariant;

  const reducedMotion = useReducedMotion();
  const scaleAnim = useRef(new Animated.Value(1)).current;

  const handlePressIn = () => {
    if (!isActive || busy || reducedMotion) return;
    Animated.spring(scaleAnim, {
      toValue: 0.97,
      useNativeDriver: true,
      speed: 20,
      bounciness: 0,
    }).start();
  };

  const handlePressOut = () => {
    if (reducedMotion) { scaleAnim.setValue(1); return; }
    Animated.spring(scaleAnim, {
      toValue: 1.0,
      useNativeDriver: true,
      speed: 16,
      bounciness: 4,
    }).start();
  };

  return (
    <Animated.View style={{ transform: [{ scale: scaleAnim }] }}>
      <Pressable
        onPress={state === 'join' ? onJoin : state === 'leave' ? onLeave : undefined}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        disabled={!isActive || busy}
        android_ripple={{ color: colors.ripple, borderless: false }}
        style={({ pressed }) => [
          styles.actionBtn,
          {
            backgroundColor: bg,
            borderColor: isDestructive ? colors.error : bg,
            borderWidth: 1,
            opacity: !isActive || busy ? 0.6 : pressed ? 0.9 : 1,
          },
        ]}
        accessibilityRole="button"
        accessibilityLabel={labelMap[state]}
        accessibilityState={{ disabled: !isActive || busy, busy }}
      >
        {busy ? (
          <ActivityIndicator color={fg} />
        ) : (
          <Text style={[styles.actionBtnText, { color: fg, fontFamily: Fonts.bodySemiBold }]}>
            {labelMap[state]}
          </Text>
        )}
      </Pressable>
    </Animated.View>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  infoPanel: { padding: Gap.page, borderRadius: Radius.lg, borderWidth: 1, gap: Gap.xs },
  aboutTitle: { fontFamily: Fonts.display, fontSize: 20, lineHeight: 30, marginBottom: Gap.sm },
  safe: {
    flex: 1,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Gap.md,
    paddingTop: Gap.xs,
    paddingBottom: Gap.sm,
  },
  circleBtn: {
    width: 48,
    height: 48,
    borderRadius: Radius.full,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  iosCirclePressed: {
    transform: [{ scale: 0.94 }],
    opacity: 0.85,
  },
  skeletonWrap: {
    padding: Gap.md,
  },
  scroll: {
    paddingBottom: Gap.xl,
    width: '100%',
    maxWidth: 640,
    alignSelf: 'center',
  },
  content: {
    paddingHorizontal: Gap.md,
    paddingTop: Gap.xs,
    paddingBottom: Gap.lg,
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
    fontSize: 28,
    lineHeight: 36,
    fontWeight: '600',
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Gap.sm,
  },
  metaIonicIcon: {
    width: 20,
    marginTop: 2,
    textAlign: 'center',
  },
  metaText: {
    flex: 1,
    fontSize: 14,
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
    fontSize: 14,
    lineHeight: 24,
  },
  errorText: {
    fontSize: 14,
    lineHeight: 20,
    marginBottom: Gap.sm,
    textAlign: 'center',
  },
  actionBtn: {
    minHeight: ButtonHeight,
    paddingVertical: Gap.control,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  actionBtnText: {
    fontSize: 15,
    lineHeight: 22,
    fontWeight: '600',
  },
  manageBtn: {
    minHeight: ButtonHeight,
    paddingVertical: Gap.control,
    borderRadius: Radius.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: Gap.sm,
    overflow: 'hidden',
  },
  manageBtnText: {
    fontSize: 14,
    lineHeight: 22,
  },
  // Report modal styles
  reportOverlay: {
    flexGrow: 1,
    justifyContent: 'flex-end',
  },
  reportSheet: {
    width: '100%',
    maxWidth: 600,
    alignSelf: 'center',    borderTopLeftRadius: Radius.lg,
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
    minHeight: 48,    flexDirection: 'row',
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
    fontSize: 14,
    lineHeight: 20,
  },
  detailsInput: {
    height: 80,
    borderWidth: 1,
    borderRadius: Radius.sm,
    paddingHorizontal: Gap.sm,
    paddingVertical: Gap.sm,
    textAlignVertical: 'top',
    fontSize: 14,
    lineHeight: 20,
    marginTop: Gap.xs,
    marginBottom: Gap.sm,
  },
  reportError: {
    fontSize: 13,
    lineHeight: 18,
    marginBottom: Gap.sm,
  },
  reportActions: {
    flexDirection: 'row',
    gap: Gap.sm,
    marginTop: Gap.xs,
  },
  reportCancelBtn: {
    flex: 1,
    minHeight: ButtonHeight,
    paddingVertical: Gap.sm,
    paddingHorizontal: Gap.sm,
    borderWidth: 1,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  reportCancelText: {
    fontSize: 14,
    lineHeight: 20,
  },
  reportSubmitBtn: {
    flex: 1,
    minHeight: ButtonHeight,
    paddingVertical: Gap.sm,
    paddingHorizontal: Gap.sm,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  reportSubmitText: {
    fontSize: 14,
    lineHeight: 20,
  },
});
