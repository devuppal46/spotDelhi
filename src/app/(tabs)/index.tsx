/**
 * Home tab — Category filter, skeleton → event cards, "Browsing Delhi" banner.
 *
 * Phase 2: real data via useNearbyEvents (infinite scroll, 20km radius).
 * Phase 3: List / Map toggle. The map reuses the same query data and
 * category filter (no second fetch).
 */

import { useRouter } from 'expo-router';
import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  SafeAreaView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { CategoryFilterBar } from '@/components/CategoryFilterBar';
import { EventCard } from '@/components/EventCard';
import { EventsMap } from '@/components/EventsMap';
import { MessageState } from '@/components/MessageState';
import { SkeletonCard } from '@/components/SkeletonCard';
import { useNearbyEvents } from '@/hooks/useEvents';
import type { EventCategory } from '@/lib/categories';
import { friendlyError } from '@/lib/format';
import { CONNAUGHT_PLACE, resolveBrowseLocation, type BrowseLocation } from '@/lib/location';
import { Fonts, Gap, Radius, useTheme } from '@/lib/theme';
import type { EventView } from '@/types/event';

// ─── Browsing banner ──────────────────────────────────────────────────────────

function BrowsingBanner({
  location,
  onRetry,
}: {
  location: BrowseLocation | null;
  onRetry: () => void;
}) {
  const { colors } = useTheme();
  if (!location) return null;

  return (
    <View style={[styles.banner, { backgroundColor: colors.accent + '15', borderColor: colors.accent + '30' }]}>
      <Text style={styles.bannerEmoji}>📍</Text>
      <View style={{ flex: 1 }}>
        <Text style={[styles.bannerTitle, { color: colors.onSurface, fontFamily: Fonts.bodySemiBold }]}>
          {location.isFallback ? 'Browsing Delhi' : 'Browsing near you'}
        </Text>
        {location.isFallback && location.reason && (
          <Text style={[styles.bannerSub, { color: colors.onSurfaceVariant, fontFamily: Fonts.body }]}>
            {location.reason} — showing Connaught Place
            {'  '}
            <Text
              style={{ color: colors.accent, fontFamily: Fonts.bodyMedium }}
              onPress={onRetry}
            >
              Retry
            </Text>
          </Text>
        )}
      </View>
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
    isLoading,
    isError,
    error,
    refetch,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useNearbyEvents(lat, lng, selectedCategory, !!location);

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
    if (hasNextPage && !isFetchingNextPage) {
      void fetchNextPage();
    }
  }, [fetchNextPage, hasNextPage, isFetchingNextPage]);

  // ─── Render ───────────────────────────────────────────────────────────────

  const showSkeletons = (isLoading || locationLoading || !location) && events.length === 0;
  const openEvent = useCallback(
    (id: string) => router.push({ pathname: '/event/[id]', params: { id } }),
    [router],
  );

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.surface }]}>
      {/* ── Header ── */}
      <View style={[styles.header, { borderBottomColor: colors.outlineVariant }]}>
        <Text style={[styles.wordmark, { color: colors.accent, fontFamily: Fonts.display }]}>
          spot
        </Text>
        <View style={[styles.toggle, { backgroundColor: colors.card, borderColor: colors.outlineVariant }]}>
          {(['list', 'map'] as const).map((v) => {
            const active = view === v;
            return (
              <Pressable
                key={v}
                onPress={() => setView(v)}
                style={[styles.toggleBtn, active && { backgroundColor: colors.accent }]}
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

      {/* ── Category filter ── */}
      <CategoryFilterBar
        selected={selectedCategory}
        onChanged={setSelectedCategory}
        style={{ paddingTop: Gap.sm }}
      />

      {/* ── Content ── */}
      {showSkeletons ? (
        <View style={styles.list}>
          {[0, 1, 2].map((i) => (
            <SkeletonCard key={i} />
          ))}
          <View style={{ height: Gap.md }} />
        </View>
      ) : isError ? (
        <MessageState
          emoji="⚠️"
          title="Couldn't load events"
          message={friendlyError(error)}
          actionLabel="Try again"
          onAction={() => void refetch()}
        />
      ) : view === 'map' ? (
        <View style={styles.mapArea}>
          <EventsMap
            events={events}
            center={{ lat, lng }}
            showsUserLocation={!!location && !location.isFallback}
            onOpenEvent={openEvent}
          />
        </View>
      ) : (
        <FlatList
          data={events}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          ItemSeparatorComponent={() => <View style={{ height: Gap.md }} />}
          ListHeaderComponent={
            <BrowsingBanner location={location} onRetry={retryLocation} />
          }
          ListHeaderComponentStyle={{ marginBottom: events.length > 0 ? Gap.md : 0 }}
          ListEmptyComponent={
            <MessageState
              emoji="🔍"
              title="No events nearby"
              message={
                selectedCategory
                  ? 'No events in this category within 20 km.'
                  : 'No upcoming events within 20 km of you.'
              }
            />
          }
          ListFooterComponent={isFetchingNextPage ? <LoadMoreFooter /> : undefined}
          renderItem={({ item }) => (
            <EventCard
              view={item}
              onPress={() => openEvent(item.id)}
            />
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
  safe: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Gap.md,
    paddingTop: Gap.md,
    paddingBottom: Gap.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  wordmark: {
    fontSize: 28,
    lineHeight: 34,
    fontWeight: '600',
  },
  list: {
    padding: Gap.md,
  },
  banner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Gap.sm,
    padding: Gap.sm + 4,
    borderRadius: Radius.md,
    borderWidth: 1,
  },
  bannerEmoji: {
    fontSize: 16,
    marginTop: 2,
  },
  bannerTitle: {
    fontSize: 14,
    lineHeight: 20,
  },
  bannerSub: {
    fontSize: 12,
    lineHeight: 17,
    marginTop: 1,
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
  },
  toggleText: {
    fontSize: 13,
    lineHeight: 17,
  },
  mapArea: {
    flex: 1,
    marginTop: Gap.sm,
  },
  footer: {
    paddingVertical: Gap.md,
    alignItems: 'center',
  },
});
