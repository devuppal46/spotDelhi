/**
 * Manage event — host only.
 * Attendee list (name, joined time, count vs capacity) and "Cancel event".
 * Non-hosts are sent back as soon as we know they aren't the host.
 */

import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Pressable,
  RefreshControl,
  SafeAreaView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { MessageState } from '@/components/MessageState';
import { SkeletonCard } from '@/components/SkeletonCard';
import { useAttendees, useCancelEvent, useEvent } from '@/hooks/useEvents';
import { formatWhen, friendlyError } from '@/lib/format';
import { ButtonHeight, Fonts, Gap, Radius, useTheme } from '@/lib/theme';
import { showToast } from '@/lib/toast';

export default function ManageEventScreen() {
  const { id = '' } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { colors } = useTheme();

  const eventQuery = useEvent(id);
  const event = eventQuery.data;
  // Only trust real server data (not list placeholders) for the host check.
  const confirmedHost = !!event && !eventQuery.isPlaceholderData && event.hostedByMe;
  const notHost = !!event && !eventQuery.isPlaceholderData && !event.hostedByMe;

  const attendees = useAttendees(id, confirmedHost);
  const cancel = useCancelEvent();
  const [refreshing, setRefreshing] = useState(false);
  const [cancelError, setCancelError] = useState<string | null>(null);

  // Host only: redirect back otherwise.
  useEffect(() => {
    if (notHost) router.back();
  }, [notHost, router]);

  const goBack = () => router.back();

  const header = (
    <View style={[styles.header, { borderBottomColor: colors.outlineVariant }]}>
      <Pressable
        onPress={goBack}
        style={({ pressed }) => [styles.backBtn, { opacity: pressed ? 0.6 : 1 }]}
        accessibilityRole="button"
        accessibilityLabel="Go back"
      >
        <Text style={[styles.backIcon, { color: colors.accent }]}>←</Text>
      </Pressable>
      <Text style={[styles.headerTitle, { color: colors.onSurface, fontFamily: Fonts.display }]}>
        Manage event
      </Text>
    </View>
  );

  // ─── Loading / error / not host ──────────────────────────────────────────

  if (eventQuery.isError) {
    return (
      <SafeAreaView style={[styles.safe, { backgroundColor: colors.surface }]}>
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

  if (!event || !confirmedHost) {
    return (
      <SafeAreaView style={[styles.safe, { backgroundColor: colors.surface }]}>
        {header}
        <View style={styles.pad}>
          <SkeletonCard />
        </View>
      </SafeAreaView>
    );
  }

  // ─── Cancel ──────────────────────────────────────────────────────────────

  const started = new Date(event.startsAt).getTime() <= Date.now();
  const cancelled = event.status === 'cancelled';
  const canCancel = !started && !cancelled;

  const handleCancel = () => {
    setCancelError(null);
    Alert.alert(
      'Cancel this event?',
      'It will disappear from the feed and attendees will see it as cancelled. This can’t be undone.',
      [
        { text: 'Keep event', style: 'cancel' },
        {
          text: 'Cancel event',
          style: 'destructive',
          onPress: async () => {
            try {
              await cancel.mutateAsync(event.id);
              showToast('Event cancelled');
              router.back();
            } catch (e) {
              setCancelError(friendlyError(e));
            }
          },
        },
      ],
    );
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    await Promise.all([attendees.refetch(), eventQuery.refetch()]);
    setRefreshing(false);
  };

  const list = attendees.data ?? [];

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.surface }]}>
      {header}

      <FlatList
        data={list}
        keyExtractor={(a) => a.userId}
        contentContainerStyle={[styles.pad, list.length === 0 && styles.grow]}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor={colors.accent}
            colors={[colors.accent]}
          />
        }
        ListHeaderComponent={
          <View style={{ marginBottom: Gap.md }}>
            <Text style={[styles.eventTitle, { color: colors.onSurface, fontFamily: Fonts.display }]} numberOfLines={2}>
              {event.title}
            </Text>
            <Text style={[styles.sub, { color: colors.onSurfaceVariant, fontFamily: Fonts.body }]}>
              {formatWhen(event.startsAt)}
              {cancelled ? ' · Cancelled' : started ? ' · Started' : ''}
            </Text>
            <View style={[styles.countPill, { borderColor: colors.outlineVariant, backgroundColor: colors.card }]}>
              <Text style={[styles.countText, { color: colors.onSurface, fontFamily: Fonts.bodySemiBold }]}>
                👥 {event.attendeeCount} / {event.capacity} going
              </Text>
            </View>
            <Text style={[styles.sectionLabel, { color: colors.onSurfaceVariant, fontFamily: Fonts.bodyMedium }]}>
              Attendees
            </Text>
          </View>
        }
        ItemSeparatorComponent={() => (
          <View style={[styles.separator, { backgroundColor: colors.outlineVariant }]} />
        )}
        renderItem={({ item }) => (
          <View style={styles.row}>
            <View style={[styles.avatar, { backgroundColor: colors.accent + '1A' }]}>
              <Text style={[styles.avatarText, { color: colors.accent, fontFamily: Fonts.bodySemiBold }]}>
                {item.name.charAt(0).toUpperCase()}
              </Text>
            </View>
            <Text style={[styles.name, { color: colors.onSurface, fontFamily: Fonts.bodyMedium }]} numberOfLines={1}>
              {item.name}
            </Text>
            <Text style={[styles.joined, { color: colors.onSurfaceVariant, fontFamily: Fonts.body }]}>
              Joined {formatWhen(item.joinedAt)}
            </Text>
          </View>
        )}
        ListEmptyComponent={
          attendees.isLoading ? (
            <ActivityIndicator color={colors.accent} style={{ marginTop: Gap.lg }} />
          ) : attendees.isError ? (
            <MessageState
              emoji="⚠️"
              title="Couldn't load attendees"
              message={friendlyError(attendees.error)}
              actionLabel="Try again"
              onAction={() => void attendees.refetch()}
            />
          ) : (
            <MessageState emoji="🪑" title="No one yet" message="People who join will show up here." />
          )
        }
        ListFooterComponent={
          <View style={{ marginTop: Gap.xl }}>
            {!!cancelError && (
              <Text style={[styles.error, { color: colors.error, fontFamily: Fonts.body }]}>{cancelError}</Text>
            )}
            <Pressable
              onPress={handleCancel}
              disabled={!canCancel || cancel.isPending}
              style={({ pressed }) => [
                styles.cancelBtn,
                {
                  borderColor: colors.error,
                  opacity: !canCancel || cancel.isPending ? 0.4 : pressed ? 0.7 : 1,
                },
              ]}
              accessibilityRole="button"
              accessibilityLabel="Cancel event"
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
    gap: Gap.xs,
    paddingHorizontal: Gap.sm,
    paddingVertical: Gap.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  backBtn: { paddingHorizontal: Gap.sm, paddingVertical: Gap.xs },
  backIcon: { fontSize: 24, lineHeight: 28 },
  headerTitle: { fontSize: 22, lineHeight: 28, fontWeight: '600' },
  pad: { padding: Gap.md },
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
    letterSpacing: 0.5,
  },
  separator: { height: StyleSheet.hairlineWidth },
  row: { flexDirection: 'row', alignItems: 'center', gap: Gap.sm, paddingVertical: Gap.sm + 2 },
  avatar: {
    width: 36,
    height: 36,
    borderRadius: Radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { fontSize: 15, lineHeight: 20 },
  name: { flex: 1, fontSize: 15, lineHeight: 20 },
  joined: { fontSize: 12, lineHeight: 16 },
  error: { fontSize: 14, lineHeight: 20, textAlign: 'center', marginBottom: Gap.sm },
  cancelBtn: {
    height: ButtonHeight,
    borderRadius: Radius.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelText: { fontSize: 16, lineHeight: 22, fontWeight: '600' },
});
