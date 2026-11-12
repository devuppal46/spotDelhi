/**
 * My Events tab — Hosting / Joined segmented control.
 *
 * Redesign:
 * - Non-sticky navbar (header and segmented control scroll with list)
 * - Clean text headings without icons/emojis
 * - Full-width animated sliding pill segmented control (Animated.spring)
 * - Past events grouped under a "Past" section header and dimmed (opacity: 0.5)
 * - 24px Fraunces header with 2px letterSpacing
 * - Tab bar safe area paddingBottom (88dp)
 */

import { useRouter } from 'expo-router';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Animated,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  SectionList,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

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
  const [containerWidth, setContainerWidth] = useState(0);

  const hosting = useHostingEvents();
  const joined = useJoinedEvents();
  const query = segment === 'hosting' ? hosting : joined;
  const events = query.data ?? [];

  // ─── Sliding pill animation ────────────────────────────────────────────────
  const slideAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.spring(slideAnim, {
      toValue: segment === 'hosting' ? 0 : 1,
      useNativeDriver: true,
      bounciness: 4,
      speed: 14,
    }).start();
  }, [segment, slideAnim]);

  const innerWidth = Math.max(0, containerWidth - 6);
  const tabWidth = innerWidth / 2;
  const translateX = slideAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, tabWidth],
  });

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    await query.refetch();
    setRefreshing(false);
  }, [query]);

  const openEvent = useCallback(
    (id: string) => router.push({ pathname: '/event/[id]', params: { id } }),
    [router],
  );

  // ─── Group into Upcoming and Past ──────────────────────────────────────────
  const upcomingEvents = events.filter((e) => !isPast(e));
  const pastEvents = events.filter((e) => isPast(e));

  interface EventSection {
    title: string;
    data: EventView[];
    isPast: boolean;
  }

  const sections: EventSection[] = [
    ...(upcomingEvents.length > 0 ? [{ title: 'Upcoming', data: upcomingEvents, isPast: false }] : []),
    ...(pastEvents.length > 0 ? [{ title: 'Past', data: pastEvents, isPast: true }] : []),
  ];

  // ─── Header & Segmented Control (scrolls with content) ────────────────────
  const ListHeader = (
    <View style={styles.topControls}>
      <View style={[styles.header, { borderBottomColor: colors.outlineVariant }]}>
        <Text style={[styles.headerTitle, { color: colors.onSurface, fontFamily: Fonts.display }]}>
          My events
        </Text>
      </View>

      <View
        style={[
          styles.segmentedContainer,
          { backgroundColor: colors.card, borderColor: colors.cardBorder },
        ]}
        onLayout={(e) => setContainerWidth(e.nativeEvent.layout.width)}
      >
        {tabWidth > 0 && (
          <Animated.View
            style={[
              styles.slidingPill,
              {
                width: tabWidth,
                backgroundColor: colors.accent,
                transform: [{ translateX }],
              },
            ]}
          />
        )}
        {(['hosting', 'joined'] as const).map((s) => {
          const active = segment === s;
          return (
            <Pressable
              key={s}
              onPress={() => setSegment(s)}
              android_ripple={{ color: colors.ripple, borderless: false }}
              style={({ pressed }) => [
                styles.segmentTab,
                Platform.OS === 'ios' && pressed && styles.iosPressed,
              ]}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
            >
              <Text
                style={[
                  styles.segmentText,
                  {
                    color: active ? colors.onAccent : colors.onSurfaceVariant,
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
    </View>
  );

  return (
    <SafeAreaView edges={['top']} style={[styles.safe, { backgroundColor: colors.surface }]}>
      {query.isPending ? (
        <ScrollView contentContainerStyle={styles.list}>
          {ListHeader}
          {[0, 1, 2].map((i) => (
            <View key={i} style={[styles.cardWrapper, { marginBottom: Gap.md }]}>
              <SkeletonCard />
            </View>
          ))}
        </ScrollView>
      ) : query.isError ? (
        <ScrollView contentContainerStyle={styles.list}>
          {ListHeader}
          <MessageState
            emoji="⚠️"
            title="Couldn't load your events"
            message={friendlyError(query.error)}
            actionLabel="Try again"
            onAction={() => void query.refetch()}
          />
        </ScrollView>
      ) : (
        <SectionList
          initialNumToRender={6}
          maxToRenderPerBatch={6}
          windowSize={7}
          sections={sections}
          keyExtractor={(item) => item.id}
          contentContainerStyle={[styles.list, events.length === 0 && styles.emptyList]}
          ItemSeparatorComponent={() => <View style={{ height: Gap.md }} />}
          ListHeaderComponent={ListHeader}
          renderSectionHeader={({ section }) =>
            section.isPast ? (
              <View style={styles.sectionHeader}>
                <Text style={[styles.sectionTitle, { color: colors.onSurfaceVariant, fontFamily: Fonts.bodyMedium }]}>
                  Past
                </Text>
              </View>
            ) : null
          }
          renderItem={({ item, section }) => (
            <View style={styles.cardWrapper}>
              <View style={section.isPast || item.status === 'cancelled' ? styles.pastDimmed : undefined}>
                <EventCard view={item} onOpenEvent={openEvent} />
              </View>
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
  topControls: {
    marginBottom: Gap.sm,
  },
  header: {
    paddingTop: Gap.sm,
    paddingBottom: Gap.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerTitle: {
    fontSize: 24,
    lineHeight: 30,
    letterSpacing: 2,
    fontWeight: '600',
  },
  segmentedContainer: {
    flexDirection: 'row',
    marginTop: Gap.md,
    height: 42,
    borderRadius: Radius.full,
    borderWidth: 1,
    padding: 3,
    position: 'relative',
    overflow: 'hidden',
  },
  slidingPill: {
    position: 'absolute',
    top: 3,
    bottom: 3,
    left: 3,
    borderRadius: Radius.full,
  },
  segmentTab: {
    flex: 1,
    height: '100%',
    borderRadius: Radius.full,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1,
    overflow: 'hidden',
  },
  segmentText: {
    fontSize: 14,
    lineHeight: 18,
  },
  iosPressed: {
    transform: [{ scale: 0.98 }],
    opacity: 0.9,
  },
  list: {
    paddingHorizontal: Gap.md,
    paddingBottom: 88, // tab bar clearance
  },
  cardWrapper: {
    maxWidth: 600,
    width: '100%',
    alignSelf: 'center',
  },
  emptyList: {
    flexGrow: 1,
  },
  pastDimmed: {
    opacity: 0.5,
  },
  sectionHeader: {
    paddingTop: Gap.lg,
    paddingBottom: Gap.sm,
    alignSelf: 'flex-start',
  },
  sectionTitle: {
    fontSize: 13,
    lineHeight: 18,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
});
