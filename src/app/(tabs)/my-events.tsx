/**
 * My Events tab — Hosting / Joined segmented control.
 * Upcoming first, then past (RPC ordering). Past and cancelled events dimmed.
 */

import { useRouter } from 'expo-router';
import React, { useCallback, useState } from 'react';
import {
  FlatList,
  Pressable,
  RefreshControl,
  SafeAreaView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { EventCard } from '@/components/EventCard';
import { MessageState } from '@/components/MessageState';
import { SkeletonCard } from '@/components/SkeletonCard';
import { useHostingEvents, useJoinedEvents } from '@/hooks/useEvents';
import { friendlyError } from '@/lib/format';
import { Fonts, Gap, Radius, useTheme } from '@/lib/theme';
import type { EventView } from '@/types/event';

type Segment = 'hosting' | 'joined';

function isPast(e: EventView): boolean {
  return new Date(e.startsAt).getTime() <= Date.now();
}

export default function MyEventsScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const [segment, setSegment] = useState<Segment>('hosting');
  const [refreshing, setRefreshing] = useState(false);

  const hosting = useHostingEvents();
  const joined = useJoinedEvents();
  const query = segment === 'hosting' ? hosting : joined;
  const events = query.data ?? [];

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    await query.refetch();
    setRefreshing(false);
  }, [query]);

  const openEvent = useCallback(
    (id: string) => router.push({ pathname: '/event/[id]', params: { id } }),
    [router],
  );

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.surface }]}>
      <View style={[styles.header, { borderBottomColor: colors.outlineVariant }]}>
        <Text style={[styles.headerTitle, { color: colors.onSurface, fontFamily: Fonts.display }]}>
          My events
        </Text>
      </View>

      {/* ── Segmented control ── */}
      <View style={[styles.segmented, { backgroundColor: colors.card, borderColor: colors.outlineVariant }]}>
        {(['hosting', 'joined'] as const).map((s) => {
          const active = segment === s;
          return (
            <Pressable
              key={s}
              onPress={() => setSegment(s)}
              style={[styles.segment, active && { backgroundColor: colors.accent }]}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
            >
              <Text
                style={[
                  styles.segmentText,
                  {
                    color: active ? colors.onAccent : colors.onSurface,
                    fontFamily: active ? Fonts.bodySemiBold : Fonts.bodyMedium,
                  },
                ]}
              >
                {s === 'hosting' ? 'Hosting' : 'Joined'}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {/* ── Content ── */}
      {query.isLoading ? (
        <View style={styles.list}>
          {[0, 1, 2].map((i) => (
            <View key={i} style={{ marginBottom: Gap.md }}>
              <SkeletonCard />
            </View>
          ))}
        </View>
      ) : query.isError ? (
        <MessageState
          emoji="⚠️"
          title="Couldn't load your events"
          message={friendlyError(query.error)}
          actionLabel="Try again"
          onAction={() => void query.refetch()}
        />
      ) : (
        <FlatList
          data={events}
          keyExtractor={(item) => item.id}
          contentContainerStyle={[styles.list, events.length === 0 && styles.emptyList]}
          ItemSeparatorComponent={() => <View style={{ height: Gap.md }} />}
          renderItem={({ item }) => (
            <View style={{ opacity: isPast(item) || item.status === 'cancelled' ? 0.5 : 1 }}>
              <EventCard view={item} onPress={() => openEvent(item.id)} />
            </View>
          )}
          ListEmptyComponent={
            segment === 'hosting' ? (
              <MessageState
                emoji="🎤"
                title="You're not hosting anything yet"
                message="Post an event and people nearby can join."
                actionLabel="Post an event"
                onAction={() => router.push('/post')}
              />
            ) : (
              <MessageState
                emoji="🎟️"
                title="No joined events"
                message="Events you join will show up here."
                actionLabel="Browse events"
                onAction={() => router.push('/')}
              />
            )
          }
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={handleRefresh}
              tintColor={colors.accent}
              colors={[colors.accent]}
            />
          }
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  header: {
    paddingHorizontal: Gap.md,
    paddingTop: Gap.md,
    paddingBottom: Gap.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerTitle: { fontSize: 28, lineHeight: 34, fontWeight: '600' },
  segmented: {
    flexDirection: 'row',
    marginHorizontal: Gap.md,
    marginTop: Gap.md,
    padding: 3,
    borderRadius: Radius.full,
    borderWidth: 1,
  },
  segment: {
    flex: 1,
    height: 36,
    borderRadius: Radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentText: { fontSize: 14, lineHeight: 18 },
  list: { padding: Gap.md },
  emptyList: { flexGrow: 1 },
});
