/** Nearby discovery with shared category, date and List/Map controls. */

import { Ionicons } from '@expo/vector-icons';
import { Button } from '@/components/Button';
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  AppState,
  SectionList,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Chip } from 'react-native-paper';
import { EventFilters } from '@/components/EventFilters';
import { HomeEventRow } from '@/components/HomeEventRow';
import { EventsMap } from '@/components/EventsMap';
import { MessageState } from '@/components/MessageState';
import { SkeletonCard } from '@/components/SkeletonCard';
import { useNearbyEvents } from '@/hooks/useEvents';
import { CATEGORY_META, type EventCategory } from '@/lib/categories';
import { browseDateRange, eventDayKey, groupEventsByDay, type DateFilter, friendlyError } from '@/lib/format';
import { CONNAUGHT_PLACE, resolveBrowseLocation, type BrowseLocation } from '@/lib/location';
import { Fonts, Gap, Radius, TouchTarget, Typography, useTheme } from '@/lib/theme';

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

/** Draw real dots so the rail also renders consistently on Android. */
function TimelineRail({ header = false, first = false }: { header?: boolean; first?: boolean }) {
  const { colors } = useTheme();
  const [height, setHeight] = useState(0);
  return <View pointerEvents="none" importantForAccessibility="no-hide-descendants" accessibilityElementsHidden
    style={styles.rail} onLayout={({ nativeEvent }) => setHeight(nativeEvent.layout.height)}>
    {Array.from({ length: Math.ceil(height / Gap.sm) }, (_, i) => {
      const top = i * Gap.sm;
      if (first && top < height / 2) return null;
      return <View key={i} style={[styles.railDot, { top, backgroundColor: colors.outlineVariant }]} />;
    })}
    {header && <View style={[styles.dayMark, { backgroundColor: colors.brand }]} />}
  </View>;
}

export default function HomeScreen() {
  const { colors } = useTheme();
  const router = useRouter();

  const [selectedCategory, setSelectedCategory] = useState<EventCategory | null>(null);
  const [location, setLocation] = useState<BrowseLocation | null>(null);
  const [locationLoading, setLocationLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [dateFilter, setDateFilter] = useState<DateFilter>('anytime');
  const [filtersVisible, setFiltersVisible] = useState(false);
  const [radiusKm, setRadiusKm] = useState(0);
  const filterCount = Number(!!selectedCategory) + Number(dateFilter !== 'anytime');
  const [, tick] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => tick((n) => n + 1), 30_000);
    return () => clearInterval(timer);
  }, []);
  const range = browseDateRange(dateFilter);
  const [view, setView] = useState<'list' | 'map'>('list');

  const pendingLocation = useRef<Promise<BrowseLocation> | null>(null);
  const updateLocation = useCallback((interactive: boolean) => {
    if (!pendingLocation.current) {
      pendingLocation.current = resolveBrowseLocation(interactive).then(loc => {
        setLocation(loc);
        setLocationLoading(false);
        return loc;
      }).finally(() => { pendingLocation.current = null; });
    }
    return pendingLocation.current;
  }, []);

  useEffect(() => {
    void updateLocation(true);
    let previous = AppState.currentState;
    const subscription = AppState.addEventListener('change', next => {
      if (previous === 'background' && next === 'active') void updateLocation(false);
      previous = next;
    });
    return () => subscription.remove();
  }, [updateLocation]);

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
    isFetching,
    isFetchingNextPage,
    isFetchNextPageError,
  } = useNearbyEvents(lat, lng, view === 'map' ? null : selectedCategory, !!location,
    view === 'map' ? {} : range, view === 'map' ? radiusKm : 20);

  const events = useMemo(() => Array.from(new Map(
    (data?.pages.flat() ?? []).map(event => [event.id, event]),
  ).values()), [data]);
  const sections = useMemo(() => view === 'list' ? groupEventsByDay(events) : [], [events, view]);
  const today = eventDayKey(new Date());
  useEffect(() => {
    if (view === 'map' && hasNextPage && !isFetching && !isError) void fetchNextPage();
  }, [view, hasNextPage, isFetching, isError, fetchNextPage]);

  // ─── Pull to refresh ──────────────────────────────────────────────────────

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      const loc = await updateLocation(true);
      // A changed query key fetches the new location automatically.
      if (loc.lat === lat && loc.lng === lng) await refetch();
    } finally {
      setRefreshing(false);
    }
  }, [lat, lng, refetch, updateLocation]);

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
      <View style={styles.discoveryRow}>
        <Text accessibilityRole="header" numberOfLines={1} adjustsFontSizeToFit
          style={[styles.headline, { color: colors.onSurface }]}>Explore Events</Text>
        <View style={[styles.viewSwitch, { backgroundColor: colors.skeleton }]}>
          {(['list', 'map'] as const).map(mode => (
            <Pressable key={mode} accessibilityRole="button" accessibilityLabel={mode === 'list' ? 'List view' : 'Map view'}
              accessibilityState={{ selected: mode === view }} onPress={() => setView(mode)}
              style={[styles.iconButton, mode === view && { backgroundColor: colors.accentSubtle }]}>
              <Ionicons name={mode === 'list' ? 'list-outline' : 'map-outline'} size={20}
                color={mode === view ? colors.accent : colors.onSurfaceVariant} />
            </Pressable>
          ))}
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel={filterCount ? `List filters, ${filterCount} active` : 'List filters'}
          onPress={() => setFiltersVisible(true)} style={[styles.iconButton, { backgroundColor: colors.card }]}>
          <Ionicons name="options-outline" size={20} color={filterCount ? colors.accent : colors.onSurface} />
        </Pressable>
      </View>
      {view === 'list' && filterCount > 0 && <View style={styles.activeFilters}>
        {selectedCategory && <Chip onClose={() => setSelectedCategory(null)} closeIconAccessibilityLabel="Remove category filter"
          onPress={() => setFiltersVisible(true)} textStyle={styles.activeFilterText}>
          {CATEGORY_META[selectedCategory].label}
        </Chip>}
        {dateFilter !== 'anytime' && <Chip onClose={() => setDateFilter('anytime')} closeIconAccessibilityLabel="Remove date filter"
          onPress={() => setFiltersVisible(true)} textStyle={styles.activeFilterText}>
          {dateFilter === 'today' ? 'Today' : 'This weekend'}
        </Chip>}
      </View>}

      {location?.isFallback && (
        <View style={styles.locationNotice}>
          <Text style={[styles.subtitle, { color: colors.onSurfaceVariant }]}>
            {location.reason ? `${location.reason}. ` : ''}Distances are measured from Connaught Place.
          </Text>
          <Button label="Retry location" variant="secondary" busy={refreshing}
            onPress={() => void handleRefresh()} />
        </View>
      )}
      {isError && !!data && !isFetchNextPageError && (
        <MessageState emoji="⚠️" title="Couldn't refresh events" message={friendlyError(error)}
          actionLabel="Try again" onAction={() => void refetch()} />
      )}
    </View>
  );

  return (
    <SafeAreaView edges={['top']} style={[styles.safe, { backgroundColor: colors.surface }]}>
      {filtersVisible && <EventFilters category={selectedCategory} date={dateFilter}
        onDismiss={() => setFiltersVisible(false)}
        onApply={(category, date) => { setView('list'); setSelectedCategory(category); setDateFilter(date); setFiltersVisible(false); }} />}
      <View style={[styles.header, { backgroundColor: colors.surface, borderBottomColor: colors.cardBorder }]}>
        <View style={styles.brandGroup}>
        <View style={[styles.brandDot, { backgroundColor: colors.brand }]} />
        <Text style={[styles.wordmark, { color: colors.brand, fontFamily: Fonts.display }]}>
          spot
        </Text>
        </View>
        <View style={[styles.locationLabel, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}>
          <Ionicons name="location-outline" size={16} color={colors.onSurfaceVariant} />
          <Text style={[styles.locationText, { color: colors.onSurfaceVariant }]}>{!location ? 'Locating…' : location.isFallback ? 'Connaught Place' : 'Your location'}</Text>
        </View>
      </View>
      {view === 'list' && showSkeletons ? (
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
      ) : view === 'list' && isError && !data ? (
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
              {showSkeletons ? 'Loading events…' : `${events.length} ${events.length === 1 ? 'event' : 'events'}${radiusKm ? ` within ${radiusKm} km` : ' across all distances'}${hasNextPage ? ' loaded' : ''}`}
            </Text>
            {isFetchNextPageError && <Text accessibilityRole="alert" style={{ color: colors.error, fontFamily: Fonts.body }}>
              {friendlyError(error)}
            </Text>}
            {isFetchNextPageError && <Button
              label="Retry loading events"
              variant="secondary" busy={isFetchingNextPage}
              onPress={() => { if (!isFetchingNextPage) void fetchNextPage(); }} />}
          </View>
          <View style={styles.distanceRow}>
            <Text style={[styles.distanceLabel, { color: colors.onSurfaceVariant }]}>Within</Text>
            {[0, 1, 5, 10].map(km => <Pressable key={km} accessibilityRole="button"
              accessibilityLabel={km ? `Within ${km} kilometres` : 'All distances'}
              accessibilityState={{ selected: radiusKm === km }} onPress={() => setRadiusKm(km)}
              style={styles.distanceTarget}>
              <View style={[styles.distancePill, { backgroundColor: radiusKm === km ? colors.accentSubtle : colors.skeleton }]}>
                <Text style={[styles.distanceLabel, { color: radiusKm === km ? colors.accent : colors.onSurface }]}>
                  {km ? `${km} km` : 'All'}
                </Text>
              </View>
            </Pressable>)}
          </View>
          <View style={styles.mapArea}>
            {isError && !data ? <MessageState emoji="⚠️" title="Couldn't load events" message={friendlyError(error)}
              actionLabel="Try again" onAction={() => void refetch()} /> :
            <EventsMap
              key={JSON.stringify([lat, lng, radiusKm])}
              radiusKm={radiusKm}
              loading={showSkeletons}
              events={events}
              center={{ lat, lng }}
              showsUserLocation={!!location && !location.isFallback}
              onOpenEvent={openEvent}
            />}
          </View>
        </View>
      ) : (
        <SectionList
          initialNumToRender={6}
          maxToRenderPerBatch={6}
          windowSize={7}
          sections={sections}
          stickySectionHeadersEnabled
          renderSectionHeader={({ section }) => (
            <View accessibilityRole="header" style={[styles.cardWrapper, styles.timelineInset, styles.dayHeader, { backgroundColor: colors.surface }]}>
              <TimelineRail header first={section.key === sections[0]?.key} />
              <Text style={[styles.dayTitle, { color: colors.onSurface }]}>
                {section.key === today ? 'Today' : section.date}{'  '}
                <Text style={{ color: colors.onSurfaceVariant }}>{section.weekday}</Text>
              </Text>
            </View>
          )}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          ListHeaderComponent={TopControls}
          ListEmptyComponent={
            <MessageState
              actionLabel={filterCount > 0 ? 'Clear filters' : 'Post an event'}
              onAction={() => { if (filterCount > 0) { setSelectedCategory(null); setDateFilter('anytime'); } else router.push('/post'); }}
              emoji="🔍"
              title="No events nearby"
              message="No matching upcoming events within 20 km."
            />
          }
          ListFooterComponent={isFetchingNextPage ? <LoadMoreFooter /> : isFetchNextPageError ? (
            <MessageState emoji="⚠️" title="Couldn't load more events" message={friendlyError(error)}
              actionLabel="Try again" onAction={() => void fetchNextPage()} />
          ) : undefined}
          renderItem={({ item, index, section }) => (
            <View style={[styles.cardWrapper, styles.timelineInset, index < section.data.length - 1 && styles.rowGap]}>
              <TimelineRail />
              <HomeEventRow event={item} onOpen={openEvent} />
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
  timelineInset: { paddingLeft: Gap.page + Gap.md },
  rowGap: { paddingBottom: Gap.control },
  dayHeader: { paddingVertical: Gap.control },
  rail: { position: 'absolute', left: Gap.page - Gap.xs, top: 0, bottom: 0, width: Gap.sm, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  railDot: { position: 'absolute', width: 2, height: 2, borderRadius: Radius.full },
  dayMark: { width: Gap.sm, height: Gap.sm, borderRadius: Radius.full },
  dayTitle: { ...Typography.title, fontFamily: Fonts.display },
  distanceRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: Gap.xs, paddingHorizontal: Gap.page },
  distanceTarget: { minHeight: 48, justifyContent: 'center' },
  distancePill: { borderRadius: Radius.full, paddingHorizontal: Gap.control, paddingVertical: Gap.xs },
  distanceLabel: { fontFamily: Fonts.bodySemiBold, ...Typography.caption },
  activeFilters: { flexDirection: 'row', flexWrap: 'wrap', gap: Gap.sm, paddingHorizontal: Gap.page, paddingTop: Gap.control },
  activeFilterText: { fontFamily: Fonts.bodyMedium },
  locationNotice: { paddingHorizontal: Gap.page, gap: Gap.sm, marginVertical: Gap.sm },
  mapPaging: { paddingHorizontal: Gap.page, paddingBottom: Gap.sm, gap: Gap.xs },
  brandGroup: { flexDirection: 'row', alignItems: 'center', gap: Gap.sm },
  brandDot: { width: 8, height: 8, borderRadius: Radius.full },
  locationLabel: { borderWidth: 1, borderRadius: Radius.full, paddingHorizontal: Gap.sm, paddingVertical: Gap.xs, flexDirection: 'row', alignItems: 'center', gap: Gap.xs },
  locationText: { ...Typography.caption, fontFamily: Fonts.bodyMedium },
  headline: { flex: 1, ...Typography.heading, fontFamily: Fonts.bodyBold },
  subtitle: { ...Typography.body, fontFamily: Fonts.body, marginTop: Gap.xs },
  discoveryRow: { flexDirection: 'row', alignItems: 'center', gap: Gap.xs, paddingHorizontal: Gap.control, paddingVertical: Gap.sm },
  viewSwitch: { flexDirection: 'row', borderRadius: Radius.full },
  iconButton: { width: TouchTarget, height: TouchTarget, borderRadius: Radius.full, alignItems: 'center', justifyContent: 'center' },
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
    ...Typography.heading,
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
