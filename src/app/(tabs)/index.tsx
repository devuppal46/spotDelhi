/**
 * Home tab — Category filter, skeleton → event cards, "Browsing Delhi" banner.
 *
 * Redesign:
 * - Non-sticky navbar (header & filters scroll naturally with the feed)
 * - Clean text wordmark without icons/emojis in headings
 * - Tab bar safe area paddingBottom (88dp)
 * - Tactile press feedback on toggle
 */

import { useRouter } from 'expo-router';
import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Platform,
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
import { Fonts, Gap, Radius, useTheme } from '@/lib/theme';
import type { EventView } from '@/types/event';

// ─── Inline browsing indicator (fallback only, no box/border, no emoji) ───────

function BrowsingBanner({
  location,
  onRetry,
}: {
  location: BrowseLocation | null;
  onRetry: () => void;
}) {
  const { colors } = useTheme();
  if (!location || !location.isFallback) return null;

  return (
    <View style={styles.bannerRow}>
      <Text style={[styles.bannerText, { color: colors.onSurfaceVariant, fontFamily: Fonts.body }]}>
        Near Connaught Place · 20 km
        {location.reason ? ` (${location.reason})` : ''}
        {'  '}
        <Text
          style={[styles.bannerRetry, { color: colors.accent, fontFamily: Fonts.bodyMedium }]}
          onPress={onRetry}
        >
          Retry
        </Text>
      </Text>
    </View>
  );
}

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

  const retryLocation = useCallback(async () => {
    setLocationLoading(true);
    const loc = await resolveBrowseLocation();
    setLocation(loc);
    setLocationLoading(false);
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
    const loc = await resolveBrowseLocation();
    setLocation(loc);
    await refetch();
    setRefreshing(false);
  }, [refetch]);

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
      <View style={[styles.header, { borderBottomColor: colors.outlineVariant }]}>
        <Text style={[styles.wordmark, { color: colors.accent, fontFamily: Fonts.display }]}>
          spot
        </Text>
        <View style={[styles.toggle, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}>
          {(['list', 'map'] as const).map((v) => {
            const active = view === v;
            return (
              <Pressable
                key={v}
                onPress={() => setView(v)}
                android_ripple={{ color: colors.ripple, borderless: false }}
                style={({ pressed }) => [
                  styles.toggleBtn,
                  active && { backgroundColor: colors.accent },
                  Platform.OS === 'ios' && pressed && styles.iosPressed,
                ]}
                accessibilityRole="tab"
                accessibilityState={{ selected: active }}
                accessibilityLabel={v === 'list' ? 'List view' : 'Map view'}
              >
                <Text
                  style={[
                    styles.toggleText,
                    {
                      color: active ? colors.onAccent : colors.onSurface,
                      fontFamily: active ? Fonts.bodySemiBold : Fonts.bodyMedium,
                    },
                  ]}
                >
                  {v === 'list' ? 'List' : 'Map'}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <CategoryFilterBar
        selected={selectedCategory}
        onChanged={setSelectedCategory}
        style={{ paddingTop: Gap.sm }}
      />

      <View style={styles.dateFilters}>
        {([['anytime', 'Anytime'], ['today', 'Today'], ['weekend', 'This weekend']] as const).map(([value, label]) => (
          <Pressable key={value} accessibilityRole="button" accessibilityState={{ selected: dateFilter === value }}
            onPress={() => setDateFilter(value)}
            style={[styles.dateChip, { backgroundColor: dateFilter === value ? colors.accent : colors.card, borderColor: colors.cardBorder }]}>
            <Text style={{ fontFamily: Fonts.bodyMedium, color: dateFilter === value ? colors.onAccent : colors.onSurface }}>{label}</Text>
          </Pressable>
        ))}
      </View>
      <BrowsingBanner location={location} onRetry={retryLocation} />
      {isError && !!data && !isFetchNextPageError && (
        <MessageState emoji="⚠️" title="Couldn't refresh events" message={friendlyError(error)}
          actionLabel="Try again" onAction={() => void refetch()} />
      )}
    </View>
  );

  return (
    <SafeAreaView edges={['top']} style={[styles.safe, { backgroundColor: colors.surface }]}>
      {showSkeletons ? (
        <ScrollView contentContainerStyle={styles.scroll}>
          {TopControls}
          <View style={styles.skeletonList}>
            {[0, 1, 2].map((i) => (
              <View key={i} style={styles.cardWrapper}>
                <SkeletonCard />
              </View>
            ))}
            <View style={{ height: Gap.md }} />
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
          {TopControls}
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
          ItemSeparatorComponent={() => <View style={{ height: Gap.md }} />}
          ListHeaderComponent={TopControls}
          ListEmptyComponent={
            <MessageState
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
  dateFilters: { flexDirection: 'row', flexWrap: 'wrap', gap: Gap.sm, paddingHorizontal: Gap.md, paddingVertical: Gap.sm },
  dateChip: { borderWidth: 1, borderRadius: Radius.full, paddingHorizontal: Gap.sm, paddingVertical: Gap.sm },
  safe: {
    flex: 1,
  },
  flex: {
    flex: 1,
  },
  scroll: {
    paddingBottom: 88,
  },
  topControls: {
    marginBottom: Gap.sm,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Gap.md,
    paddingTop: Gap.sm,
    paddingBottom: Gap.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  wordmark: {
    fontSize: 28,
    lineHeight: 34,
    fontWeight: '600',
  },
  list: {
    paddingHorizontal: Gap.md,
    paddingBottom: 88, // tab bar clearance so last card is never obscured
  },
  skeletonList: {
    paddingHorizontal: Gap.md,
    paddingTop: Gap.sm,
  },
  cardWrapper: {
    maxWidth: 600,
    width: '100%',
    alignSelf: 'center',
  },
  bannerRow: {
    paddingHorizontal: Gap.md,
    paddingTop: Gap.xs + 2,
    paddingBottom: Gap.xs,
  },
  bannerText: {
    fontSize: 13,
    lineHeight: 18,
  },
  bannerRetry: {
    fontSize: 13,
    lineHeight: 18,
  },
  toggle: {
    flexDirection: 'row',
    padding: 3,
    borderRadius: Radius.full,
    borderWidth: 1,
  },
  toggleBtn: {
    paddingHorizontal: 14,
    height: 30,
    borderRadius: Radius.full,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  toggleText: {
    fontSize: 13,
    lineHeight: 17,
  },
  iosPressed: {
    transform: [{ scale: 0.96 }],
    opacity: 0.9,
  },
  mapArea: {
    flex: 1,
  },
  footer: {
    paddingVertical: Gap.md,
    alignItems: 'center',
  },
});
