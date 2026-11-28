/** Nearby discovery with shared category, date and List/Map controls. */

import { Ionicons } from '@expo/vector-icons';
import { Button } from '@/components/Button';
import { SegmentedControl } from '@/components/SegmentedControl';
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { CategoryFilterBar } from '@/components/CategoryFilterBar';
import { EventCard } from '@/components/EventCard';
import { EventsMap } from '@/components/EventsMap';
import { MessageState } from '@/components/MessageState';
import { SkeletonCard } from '@/components/SkeletonCard';
import { useNearbyEvents } from '@/hooks/useEvents';
import type { EventCategory } from '@/lib/categories';
import { browseDateRange, type DateFilter, friendlyError } from '@/lib/format';
import { CONNAUGHT_PLACE, resolveBrowseLocation, type BrowseLocation } from '@/lib/location';
import { Fonts, Gap, Radius, Typography, useTheme } from '@/lib/theme';
import type { EventView } from '@/types/event';

// ─── Footer spinner (infinite scroll) ────────────────────────────────────────

function LoadMoreFooter() {
  const { colors } = useTheme();
  return (
    <View style={styles.footer}>
      <ActivityIndicator color={colors.accent} />
    </View>
  );
}

// ─── Screen ───────────────────────────────────────────────────────────────────

export default function HomeScreen() {
  const { colors } = useTheme();
  const router = useRouter();

  const [selectedCategory, setSelectedCategory] = useState<EventCategory | null>(null);
  const [location, setLocation] = useState<BrowseLocation | null>(null);
  const [locationLoading, setLocationLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [dateFilter, setDateFilter] = useState<DateFilter>('anytime');
  const [, tick] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => tick((n) => n + 1), 30_000);
    return () => clearInterval(timer);
  }, []);
  const range = browseDateRange(dateFilter);
  const [view, setView] = useState<'list' | 'map'>('list');

  // Resolve browse location once on mount.
  useEffect(() => {
    resolveBrowseLocation().then((loc) => {
      setLocation(loc);
      setLocationLoading(false);
    });
  }, []);

  // Only query once we have a location (avoids a wasted Connaught Place fetch).
  const lat = location?.lat ?? CONNAUGHT_PLACE.lat;
  const lng = location?.lng ?? CONNAUGHT_PLACE.lng;

  const {
    data,
    isPending: isLoading,
    isError,
    error,
    refetch,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
    isFetchNextPageError,
  } = useNearbyEvents(lat, lng, selectedCategory, !!location, range);

  const events: EventView[] = data?.pages.flat() ?? [];

  // ─── Pull to refresh ──────────────────────────────────────────────────────

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      const loc = await resolveBrowseLocation();
      setLocation(loc);
      // A changed query key fetches the new location automatically.
      if (loc.lat === lat && loc.lng === lng) await refetch();
    } finally {
      setRefreshing(false);
    }
  }, [lat, lng, refetch]);

  // ─── Infinite scroll ──────────────────────────────────────────────────────

  const handleEndReached = useCallback(() => {
    if (hasNextPage && !isFetchingNextPage && !isFetchNextPageError) {
      void fetchNextPage();
    }
  }, [fetchNextPage, hasNextPage, isFetchingNextPage, isFetchNextPageError]);

  const showSkeletons = (isLoading || locationLoading || !location) && events.length === 0;
  const openEvent = useCallback(
    (id: string) => router.push({ pathname: '/event/[id]', params: { id } }),
    [router],
  );

  // ─── Header & Top Controls (scrolls with feed when in list view) ───────────
  const TopControls = (
    <View style={styles.topControls}>
      {view === 'list' && <View style={styles.intro}>
        <Text accessibilityRole="header" style={[styles.headline, { color: colors.onSurface }]}>{'Make room for real life.'}</Text>
        <Text style={[styles.subtitle, { color: colors.onSurfaceVariant }]}>Local plans. New faces. Good times.</Text>
      </View>}
      <View style={styles.discoveryRow}>
        <View style={styles.feedHeading}>
          <Text style={[styles.sectionLabel, { color: colors.onSurface }]}>Explore nearby</Text>
          {(selectedCategory || dateFilter !== 'anytime') && <Pressable accessibilityRole="button"
            accessibilityLabel="Clear all event filters" onPress={() => { setSelectedCategory(null); setDateFilter('anytime'); }}
            style={styles.clearFilters} android_ripple={{ color: colors.ripple }}>
            <Text style={[styles.clearText, { color: colors.accent }]}>Reset filters</Text>
          </Pressable>}
        </View>
        <View style={styles.viewSwitch}>
          <SegmentedControl value={view} onChange={setView} options={[
            { value: 'list', label: 'List', icon: 'list-outline' },
            { value: 'map', label: 'Map', icon: 'map-outline' },
          ]} />
        </View>
      </View>

      {location?.isFallback && (
        <View style={styles.locationNotice}>
          <Text style={[styles.subtitle, { color: colors.onSurfaceVariant }]}>
            {location.reason ? `${location.reason}. ` : ''}Showing events around Connaught Place.
          </Text>
          <Button label="Retry location" variant="secondary" busy={refreshing}
            onPress={() => void handleRefresh()} />
        </View>
      )}
      <CategoryFilterBar
        selected={selectedCategory}
        onChanged={setSelectedCategory}
        style={{ paddingTop: Gap.xs }}
      />

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.dateFilters} style={{ flexGrow: 0 }}>
        {([['anytime', 'Anytime'], ['today', 'Today'], ['weekend', 'This weekend']] as const).map(([value, label]) => (
          <Pressable key={value} accessibilityRole="button" accessibilityState={{ selected: dateFilter === value }}
            android_ripple={{ color: colors.ripple }}
            onPress={() => setDateFilter(value)}
            style={[styles.dateChip, { backgroundColor: dateFilter === value ? colors.accentSubtle : colors.surface, borderColor: dateFilter === value ? colors.accentBorder30 : colors.cardBorder }]}>
            <Text style={{ fontFamily: Fonts.bodyMedium, fontSize: 12, lineHeight: 16, color: dateFilter === value ? colors.accent : colors.onSurfaceVariant }}>{label}</Text>
          </Pressable>
        ))}
      </ScrollView>
      {isError && !!data && !isFetchNextPageError && (
        <MessageState emoji="⚠️" title="Couldn't refresh events" message={friendlyError(error)}
          actionLabel="Try again" onAction={() => void refetch()} />
      )}
    </View>
  );

  return (
    <SafeAreaView edges={['top']} style={[styles.safe, { backgroundColor: colors.surface }]}>
      <View style={[styles.header, { backgroundColor: colors.skeletonHighlight, borderBottomColor: colors.cardBorder }]}>
        <View style={styles.brandGroup}>
        <View style={[styles.brandDot, { backgroundColor: colors.brand }]} />
        <Text style={[styles.wordmark, { color: colors.brand, fontFamily: Fonts.display }]}>
          spot
        </Text>
        </View>
        <View style={[styles.locationLabel, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}>
          <Ionicons name="location-outline" size={16} color={colors.onSurfaceVariant} />
          <Text style={[styles.locationText, { color: colors.onSurfaceVariant }]}>{location?.isFallback ? 'Connaught Place' : 'Delhi NCR'}</Text>
        </View>
      </View>
      {showSkeletons ? (
        <ScrollView contentContainerStyle={styles.scroll}>
          {TopControls}
          <View style={styles.skeletonList}>
            {[0, 1, 2].map((i) => (
              <View key={i} style={styles.cardWrapper}>
                <SkeletonCard />
              </View>
            ))}
            <View style={{ height: Gap.control }} />
          </View>
        </ScrollView>
      ) : isError && !data ? (
        <ScrollView contentContainerStyle={styles.scroll}>
          {TopControls}
          <MessageState
            emoji="⚠️"
            title="Couldn't load events"
            message={friendlyError(error)}
            actionLabel="Try again"
            onAction={() => void refetch()}
          />
        </ScrollView>
      ) : view === 'map' ? (
        <View style={styles.flex}>
          <ScrollView style={styles.mapControls} contentContainerStyle={{ flexGrow: 1 }}>{TopControls}</ScrollView>
          <View style={styles.mapPaging}>
            <Text style={[styles.subtitle, { color: colors.onSurfaceVariant }]}>
              {events.length} events loaded{hasNextPage ? ' · More available' : ''}
            </Text>
            {isFetchNextPageError && <Text accessibilityRole="alert" style={{ color: colors.error, fontFamily: Fonts.body }}>
              {friendlyError(error)}
            </Text>}
            {(hasNextPage || isFetchNextPageError) && <Button
              label={isFetchNextPageError ? 'Retry loading events' : 'Load more events'}
              variant="secondary" busy={isFetchingNextPage}
              onPress={() => { if (!isFetchingNextPage) void fetchNextPage(); }} />}
          </View>
          <View style={styles.mapArea}>
            <EventsMap
              events={events}
              center={{ lat, lng }}
              showsUserLocation={!!location && !location.isFallback}
              onOpenEvent={openEvent}
            />
          </View>
        </View>
      ) : (
        <FlatList
          initialNumToRender={6}
          maxToRenderPerBatch={6}
          windowSize={7}
          data={events}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          ItemSeparatorComponent={() => <View style={{ height: Gap.control }} />}
          ListHeaderComponent={TopControls}
          ListEmptyComponent={
            <MessageState
              actionLabel={selectedCategory || dateFilter !== 'anytime' ? 'Clear filters' : 'Post an event'}
              onAction={() => { if (selectedCategory || dateFilter !== 'anytime') { setSelectedCategory(null); setDateFilter('anytime'); } else router.push('/post'); }}
              emoji="🔍"
              title="No events nearby"
              message={
                dateFilter !== 'anytime' ? 'No events in this date range within 20 km. Try Anytime.' : selectedCategory
                  ? 'No events in this category within 20 km.'
                  : 'No upcoming events within 20 km of you.'
              }
            />
          }
          ListFooterComponent={isFetchingNextPage ? <LoadMoreFooter /> : isFetchNextPageError ? (
            <MessageState emoji="⚠️" title="Couldn't load more events" message={friendlyError(error)}
              actionLabel="Try again" onAction={() => void fetchNextPage()} />
          ) : undefined}
          renderItem={({ item }) => (
            <View style={styles.cardWrapper}>
              <EventCard
                view={item}
                onOpenEvent={openEvent}
              />
            </View>
          )}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={handleRefresh}
              tintColor={colors.accent}
              colors={[colors.accent]}
            />
          }
          onEndReached={handleEndReached}
          onEndReachedThreshold={0.4}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  locationNotice: { paddingHorizontal: Gap.page, gap: Gap.sm, marginVertical: Gap.sm },
  mapPaging: { paddingHorizontal: Gap.page, paddingBottom: Gap.sm, gap: Gap.xs },
  feedHeading: { flexShrink: 1 },
  clearFilters: { minHeight: 36, justifyContent: 'center', paddingRight: Gap.sm },
  clearText: { ...Typography.caption, fontFamily: Fonts.bodyMedium },
  brandGroup: { flexDirection: 'row', alignItems: 'center', gap: Gap.sm },
  brandDot: { width: 8, height: 8, borderRadius: Radius.full },
  locationLabel: { borderWidth: 1, borderRadius: Radius.full, paddingHorizontal: Gap.sm, paddingVertical: Gap.xs, flexDirection: 'row', alignItems: 'center', gap: Gap.xs },
  locationText: { ...Typography.caption, fontFamily: Fonts.bodyMedium },
  intro: { paddingHorizontal: Gap.page, paddingTop: Gap.sm, paddingBottom: Gap.control },
  headline: { ...Typography.heading, fontFamily: Fonts.display },
  subtitle: { ...Typography.body, fontFamily: Fonts.body, marginTop: Gap.xs },
  discoveryRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: Gap.sm, paddingHorizontal: Gap.page },
  sectionLabel: { ...Typography.label, fontFamily: Fonts.bodySemiBold },
  viewSwitch: { width: 160 },
  dateFilters: { flexDirection: 'row', gap: Gap.sm, paddingHorizontal: Gap.page, paddingVertical: Gap.xs },
  dateChip: { minHeight: 36, justifyContent: 'center', overflow: 'hidden', borderWidth: 1, borderRadius: Radius.full, paddingHorizontal: Gap.sm, paddingVertical: Gap.sm },
  safe: {
    flex: 1,
  },
  flex: {
    flex: 1,
  },
  scroll: {
    paddingBottom: Gap.md,
  },
  topControls: {
    marginBottom: Gap.sm,
    width: '100%',
    maxWidth: 640,
    alignSelf: 'center',
  },
  header: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: Gap.page,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: Gap.sm,
    paddingBottom: Gap.sm,
    flexWrap: 'wrap',
    gap: Gap.sm,
  },
  wordmark: {
    fontSize: 25,
    lineHeight: 34,
    fontWeight: '600',
  },
  list: {
    paddingBottom: Gap.lg, // navigator handles bottom safe area
  },
  skeletonList: {
    paddingTop: Gap.sm,
  },
  cardWrapper: {
    maxWidth: 640,
    paddingHorizontal: Gap.page,
    width: '100%',
    alignSelf: 'center',
  },
  mapControls: { maxHeight: '48%', flexGrow: 0 },
  mapArea: {
    flex: 1,
  },
  footer: {
    paddingVertical: Gap.md,
    alignItems: 'center',
  },
});
