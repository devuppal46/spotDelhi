/**
 * Home tab — Category filter, skeleton → event cards, "Browsing Delhi" banner.
 */

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Animated,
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
import { SkeletonCard } from '@/components/SkeletonCard';
import type { EventCategory } from '@/lib/categories';
import { resolveBrowseLocation, type BrowseLocation } from '@/lib/location';
import { Fonts, Gap, Radius, useTheme } from '@/lib/theme';
import type { EventView } from '@/types/event';

// ─── Mock data (Phase 0) ──────────────────────────────────────────────────────

const MOCK_EVENTS: EventView[] = [
  {
    event: {
      id: '1',
      title: 'CP Saturday Debate Club: AI & the future of work',
      category: 'debate',
      status: 'active',
      hostName: 'Priya Sharma',
      locationName: 'Starbucks, Connaught Place',
      startsAt: new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString(),
      maxAttendees: 20,
    },
    distanceKm: 1.2,
    attendeeCount: 14,
    spotsLeft: 6,
    joinedByMe: false,
    hostedByMe: false,
  },
  {
    event: {
      id: '2',
      title: 'Board Games Evening @ Hauz Khas',
      category: 'games',
      status: 'active',
      hostName: 'Rohan Mehta',
      locationName: 'The Lazy Dog Cafe, Hauz Khas Village',
      startsAt: new Date(Date.now() + 25 * 60 * 60 * 1000).toISOString(),
      maxAttendees: 12,
    },
    distanceKm: 5.4,
    attendeeCount: 11,
    spotsLeft: 1,
    joinedByMe: true,
    hostedByMe: false,
  },
  {
    event: {
      id: '3',
      title: 'Diwali Mithai & Stories — share a sweet, share a tale',
      category: 'festive',
      status: 'active',
      hostName: 'Ananya Gupta',
      locationName: 'Lodhi Garden Amphitheatre',
      startsAt: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString(),
      maxAttendees: 50,
    },
    distanceKm: 3.1,
    attendeeCount: 33,
    spotsLeft: 17,
    joinedByMe: false,
    hostedByMe: false,
  },
  {
    event: {
      id: '4',
      title: 'Book club: "The God of Small Things" — final session',
      category: 'bookReading',
      status: 'active',
      hostName: 'you',
      locationName: 'Kunzum Travel Cafe, Khan Market',
      startsAt: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000).toISOString(),
      maxAttendees: 15,
    },
    distanceKm: 2.8,
    attendeeCount: 9,
    spotsLeft: 6,
    joinedByMe: false,
    hostedByMe: true,
  },
];

// ─── Browsing banner ──────────────────────────────────────────────────────────

function BrowsingBanner({ location }: { location: BrowseLocation | null }) {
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
          </Text>
        )}
      </View>
    </View>
  );
}

// ─── Screen ───────────────────────────────────────────────────────────────────

export default function HomeScreen() {
  const { colors } = useTheme();
  const [selectedCategory, setSelectedCategory] = useState<EventCategory | null>(null);
  const [loading, setLoading] = useState(true);
  const [location, setLocation] = useState<BrowseLocation | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  // Resolve browse location once on mount.
  useEffect(() => {
    resolveBrowseLocation().then(setLocation);
  }, []);

  // Fake 1-second skeleton delay.
  useEffect(() => {
    const t = setTimeout(() => setLoading(false), 1000);
    return () => clearTimeout(t);
  }, []);

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    setLoading(true);
    const loc = await resolveBrowseLocation();
    setLocation(loc);
    await new Promise((r) => setTimeout(r, 800));
    setLoading(false);
    setRefreshing(false);
  }, []);

  const filtered = selectedCategory
    ? MOCK_EVENTS.filter((v) => v.event.category === selectedCategory)
    : MOCK_EVENTS;

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.surface }]}>
      {/* ── Header ── */}
      <View style={[styles.header, { borderBottomColor: colors.outlineVariant }]}>
        <Text style={[styles.wordmark, { color: colors.accent, fontFamily: Fonts.display }]}>
          spot
        </Text>
      </View>

      {/* ── Category filter ── */}
      <CategoryFilterBar
        selected={selectedCategory}
        onChanged={setSelectedCategory}
        style={{ paddingTop: Gap.sm }}
      />

      {/* ── Content ── */}
      {loading ? (
        <View style={styles.list}>
          {[0, 1, 2].map((i) => (
            <SkeletonCard key={i} />
          ))}
          <View style={{ height: Gap.md }} />
        </View>
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(item) => item.event.id}
          contentContainerStyle={styles.list}
          ItemSeparatorComponent={() => <View style={{ height: Gap.md }} />}
          ListHeaderComponent={<BrowsingBanner location={location} />}
          ListHeaderComponentStyle={{ marginBottom: filtered.length > 0 ? Gap.md : 0 }}
          ListEmptyComponent={
            <View style={styles.emptyWrap}>
              <Text style={[styles.emptyEmoji]}>🔍</Text>
              <Text style={[styles.emptyText, { color: colors.onSurfaceVariant, fontFamily: Fonts.body }]}>
                No events in this category yet
              </Text>
            </View>
          }
          renderItem={({ item }) => <EventCard view={item} />}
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
  safe: {
    flex: 1,
  },
  header: {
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
  emptyWrap: {
    alignItems: 'center',
    paddingTop: Gap.xl,
    gap: Gap.sm,
  },
  emptyEmoji: {
    fontSize: 40,
  },
  emptyText: {
    fontSize: 15,
    lineHeight: 22,
  },
});
