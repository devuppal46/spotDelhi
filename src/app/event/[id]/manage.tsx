/** Host-only attendee list and event cancellation. */

import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { MessageState } from '@/components/MessageState';
import { SkeletonCard } from '@/components/SkeletonCard';
import { useAttendees, useCancelEvent, useEvent } from '@/hooks/useEvents';
import { formatWhen, friendlyError } from '@/lib/format';
import { ButtonHeight, Fonts, Gap, Radius, Shadow, useTheme } from '@/lib/theme';
import { showToast } from '@/lib/toast';

export default function ManageEventScreen() {
  const { id = '' } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { colors } = useTheme();

  const eventQuery = useEvent(id);
  const event = eventQuery.data;
  const confirmedHost = !!event && !eventQuery.isPlaceholderData && event.hostedByMe;
  const notHost = !!event && !eventQuery.isPlaceholderData && !event.hostedByMe;

  const attendees = useAttendees(id, confirmedHost);
  const cancel = useCancelEvent();
  const [refreshing, setRefreshing] = useState(false);
  const [cancelError, setCancelError] = useState<string | null>(null);

  useEffect(() => {
    if (notHost) router.back();
  }, [notHost, router]);

  const goBack = () => router.back();

  const header = (
    <View style={[styles.header, { borderBottomColor: colors.outlineVariant }]}>
      <Pressable
        onPress={goBack}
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
      <Text style={[styles.headerTitle, { color: colors.onSurface, fontFamily: Fonts.display }]}>
        Manage event
      </Text>
    </View>
  );

  // ─── Loading / error / not host ──────────────────────────────────────────

  if (eventQuery.isError) {
    return (
      <SafeAreaView edges={['top', 'bottom']} style={[styles.safe, { backgroundColor: colors.surface }]}>
        {header}
        <MessageState
          emoji="⚠️"
          title="Couldn't load this event"
          message={friendlyError(eventQuery.error)}
          actionLabel="Try again"
          onAction={() => void eventQuery.refetch()}
        />
      </SafeAreaView>
    );
  }

  if (attendees.isError) {
    return (
      <SafeAreaView edges={['top', 'bottom']} style={[styles.safe, { backgroundColor: colors.surface }]}>
        {header}
        <MessageState
          emoji="⚠️"
          title="Couldn't load attendees"
          message={friendlyError(attendees.error)}
          actionLabel="Try again"
          onAction={() => void attendees.refetch()}
        />
      </SafeAreaView>
    );
  }

  if (!event || eventQuery.isPending) {
    return (
      <SafeAreaView edges={['top', 'bottom']} style={[styles.safe, { backgroundColor: colors.surface }]}>
        {header}
        <View style={styles.pad}>
          <SkeletonCard />
        </View>
      </SafeAreaView>
    );
  }

  // ─── Handlers ────────────────────────────────────────────────────────────

  const handleRefresh = async () => {
    setRefreshing(true);
    await Promise.all([eventQuery.refetch(), attendees.refetch()]);
    setRefreshing(false);
  };

  const handleCancel = () => {
    Alert.alert(
      'Cancel this event?',
      'Everyone going will be removed and the event will be marked as cancelled.',
      [
        { text: 'Keep event', style: 'cancel' },
        {
          text: 'Cancel event',
          style: 'destructive',
          onPress: async () => {
            setCancelError(null);
            try {
              await cancel.mutateAsync(id);
              showToast('Event cancelled.');
              router.back();
            } catch (e) {
              setCancelError(friendlyError(e));
            }
          },
        },
      ],
    );
  };

  const attendeeList = attendees.data ?? [];
  const started = new Date(event.startsAt).getTime() <= Date.now();
  const cancelled = event.status === 'cancelled';
  const canCancel = !cancelled && !started;

  return (
    <SafeAreaView edges={['top', 'bottom']} style={[styles.safe, { backgroundColor: colors.surface }]}>
      <FlatList
        data={attendeeList}
        keyExtractor={(item) => item.userId}
        contentContainerStyle={[styles.pad, styles.grow]}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor={colors.accent}
            colors={[colors.accent]}
          />
        }
        ListHeaderComponent={
          <View>
            {header}
            <View style={{ height: Gap.md }} />
            <Text style={[styles.eventTitle, { color: colors.onSurface, fontFamily: Fonts.display }]}>
              {event.title}
            </Text>
            <Text style={[styles.sub, { color: colors.onSurfaceVariant, fontFamily: Fonts.body }]}>
              {formatWhen(event.startsAt)} · {event.locationName}
            </Text>

            <View style={[styles.countPill, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}>
              <Text style={[styles.countText, { color: colors.onSurface, fontFamily: Fonts.bodySemiBold }]}>
                {event.attendeeCount} / {event.capacity} spots filled
              </Text>
            </View>

            <Text style={[styles.sectionLabel, { color: colors.onSurfaceVariant, fontFamily: Fonts.bodySemiBold }]}>
              Attendees ({attendeeList.length})
            </Text>
          </View>
        }
        ItemSeparatorComponent={() => (
          <View style={[styles.separator, { backgroundColor: colors.outlineVariant }]} />
        )}
        renderItem={({ item }) => (
          <View style={styles.row}>
            <View style={[styles.avatar, { backgroundColor: colors.accentSubtle }]}>
              <Text style={[styles.avatarText, { color: colors.accent, fontFamily: Fonts.bodySemiBold }]}>
                {(item.name.trim()[0] ?? '?').toUpperCase()}
              </Text>
            </View>
            <View style={{ flex: 1, gap: Gap.xs }}>
            <Text style={[styles.name, { color: colors.onSurface, fontFamily: Fonts.bodyMedium }]}>
              {item.name}
            </Text>
            <Text style={[styles.joined, { color: colors.onSurfaceVariant, fontFamily: Fonts.body }]}>
              Joined {formatWhen(item.joinedAt)}
            </Text>
            </View>
          </View>
        )}
        ListEmptyComponent={
          attendees.isPending ? (
            <ActivityIndicator color={colors.accent} style={{ marginTop: Gap.lg }} />
          ) : (
            <MessageState
              emoji="👥"
              title="No one has joined yet"
              message="When people join your event, they'll show up here."
            />
          )
        }
        ListFooterComponent={
          <View style={{ marginTop: Gap.xl, paddingBottom: 40 }}>
            {!!cancelError && (
              <Text style={[styles.error, { color: colors.error, fontFamily: Fonts.body }]}>{cancelError}</Text>
            )}
            <Pressable
              onPress={handleCancel}
              disabled={!canCancel || cancel.isPending}
              android_ripple={{ color: colors.ripple, borderless: false }}
              style={({ pressed }) => [
                styles.cancelBtn,
                {
                  borderColor: colors.error,
                  backgroundColor: colors.card,
                  opacity: !canCancel || cancel.isPending ? 0.4 : 1,
                },
                pressed && styles.iosBtnPressed,
              ]}
              accessibilityRole="button"
              accessibilityLabel="Cancel event"
              accessibilityState={{ disabled: !canCancel || cancel.isPending, busy: cancel.isPending }}
            >
              {cancel.isPending ? (
                <ActivityIndicator color={colors.error} />
              ) : (
                <Text style={[styles.cancelText, { color: colors.error, fontFamily: Fonts.bodySemiBold }]}>
                  {cancelled ? 'Event cancelled' : started ? 'Event already started' : 'Cancel event'}
                </Text>
              )}
            </Pressable>
          </View>
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Gap.sm,
    paddingHorizontal: Gap.md,
    paddingVertical: Gap.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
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
  headerTitle: {
    fontSize: 30,
    lineHeight: 38,
    letterSpacing: -0.5,
    fontWeight: '600',
  },
  pad: { padding: Gap.page, width: '100%', maxWidth: 640, alignSelf: 'center' },
  grow: { flexGrow: 1 },
  eventTitle: { fontSize: 22, lineHeight: 28, fontWeight: '600' },
  sub: { fontSize: 14, lineHeight: 20, marginTop: Gap.xs },
  countPill: {
    alignSelf: 'flex-start',
    marginTop: Gap.md,
    paddingHorizontal: Gap.md,
    paddingVertical: Gap.sm,
    borderRadius: Radius.full,
    borderWidth: 1,
  },
  countText: { fontSize: 14, lineHeight: 18 },
  sectionLabel: {
    marginTop: Gap.lg,
    fontSize: 12,
    lineHeight: 16,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  separator: { height: StyleSheet.hairlineWidth },
  row: { flexDirection: 'row', alignItems: 'center', gap: Gap.md, paddingVertical: Gap.md },
  avatar: {
    width: 36,
    height: 36,
    borderRadius: Radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { fontSize: 15, lineHeight: 20 },
  name: { fontSize: 15, lineHeight: 20 },
  joined: { fontSize: 12, lineHeight: 16 },
  error: { fontSize: 14, lineHeight: 20, textAlign: 'center', marginBottom: Gap.sm },
  cancelBtn: {
    minHeight: ButtonHeight,
    paddingVertical: Gap.control,
    borderRadius: Radius.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  cancelText: { fontSize: 16, lineHeight: 22, fontWeight: '600' },
  iosBtnPressed: {
    transform: [{ scale: 0.98 }],
    opacity: 0.9,
  },
});
