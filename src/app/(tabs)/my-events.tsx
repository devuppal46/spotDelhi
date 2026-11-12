/** Hosting and joined events, grouped into upcoming and past plans. */

import { SegmentedControl } from '@/components/SegmentedControl';
import { useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import {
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
import { Fonts, Gap, useTheme } from '@/lib/theme';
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

      <Text style={[styles.subtitle, { color: colors.onSurfaceVariant }]}>Your plans, all in one place.</Text>
      <SegmentedControl value={segment} onChange={setSegment} options={[
        { value: 'hosting', label: 'Hosting', icon: 'people-outline' },
        { value: 'joined', label: 'Joined', icon: 'ticket-outline' },
      ]} />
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
          stickySectionHeadersEnabled={false}
          initialNumToRender={6}
          maxToRenderPerBatch={6}
          windowSize={7}
          sections={sections}
          keyExtractor={(item) => item.id}
          contentContainerStyle={[styles.list, events.length === 0 && styles.emptyList]}
          ItemSeparatorComponent={() => <View style={{ height: Gap.control }} />}
          ListHeaderComponent={ListHeader}
          renderSectionHeader={({ section }) =>
            (
              <View style={styles.sectionHeader}>
                <Text style={[styles.sectionTitle, { color: colors.onSurfaceVariant, fontFamily: Fonts.bodyMedium }]}>
                  {section.title}
                </Text>
              </View>
            )
          }
          renderItem={({ item, section }) => (
            <View style={styles.cardWrapper}>
              <View style={section.isPast && item.status !== 'cancelled' ? styles.pastDimmed : undefined}>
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
  subtitle: { fontFamily: Fonts.body, fontSize: 15, lineHeight: 22, marginBottom: Gap.control },
  safe: { flex: 1 },
  topControls: {
    marginBottom: Gap.sm,
  },
  header: {
    paddingTop: Gap.sm,
    paddingBottom: Gap.sm,
  },
  headerTitle: {
    fontSize: 30,
    lineHeight: 38,
    letterSpacing: -0.5,
    fontWeight: '600',
  },
  list: {
    paddingHorizontal: Gap.page,
    paddingBottom: Gap.md,
    width: '100%',
    maxWidth: 640,
    alignSelf: 'center',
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
    opacity: 0.75,
  },
  sectionHeader: {
    paddingTop: Gap.md,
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
