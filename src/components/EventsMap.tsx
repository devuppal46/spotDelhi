import { Ionicons } from '@expo/vector-icons';
import { useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import MapView, { Circle, Marker, type Region } from 'react-native-maps';
import { EventCard } from '@/components/EventCard';
import { CATEGORY_META } from '@/lib/categories';
import { MAP_MARKER_SIZE, groupVenues, type MapGroup, type VenueEvent } from '@/lib/mapGroups';
import { Typography, CATEGORY_PALETTE, Fonts, Gap, Radius, minimalMapStyle, useTheme } from '@/lib/theme';
import type { EventView } from '@/types/event';

const venueIcons = {
  debate: 'chatbubbles', bookReading: 'book', games: 'dice', festive: 'sparkles', other: 'compass',
} as const;

interface EventsMapProps {
  events: EventView[];
  center: { lat: number; lng: number };
  loading: boolean;
  radiusKm: number;
  showsUserLocation?: boolean;
  onOpenEvent: (id: string) => void;
}

function coordinate(event: VenueEvent) {
  return { latitude: event.lat, longitude: event.lng };
}

export function EventsMap({ events, loading, center, radiusKm, showsUserLocation, onOpenEvent }: EventsMapProps) {
  const { colors, dark } = useTheme();
  const map = useRef<MapView>(null);
  const explored = useRef(false);
  const [ready, setReady] = useState(false);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [region, setRegion] = useState<Region>({
    latitude: center.lat, longitude: center.lng, latitudeDelta: 0.3, longitudeDelta: 0.3,
  });
  const [selection, setSelection] = useState<string[]>([]);
  const venues = useMemo(() => events.filter((e): e is VenueEvent => e.lat != null && e.lng != null), [events]);
  const groups = useMemo(() => size.width && size.height ? groupVenues(venues, region, size.width, size.height) : [],
    [venues, region, size]);
  const selected = useMemo(() => {
    const ids = new Set(selection);
    return venues.filter(event => ids.has(event.id));
  }, [selection, venues]);

  useEffect(() => {
    if (!ready || !size.width || !size.height || explored.current) return;
    const origin = { latitude: center.lat, longitude: center.lng };
    if (radiusKm) {
      const latitudeSpan = 2.5 * radiusKm / 111;
      const longitudeSpan = latitudeSpan / Math.cos(center.lat * Math.PI / 180);
      const aspect = size.width / size.height;
      map.current?.animateToRegion({ ...origin, latitudeDelta: Math.max(latitudeSpan, longitudeSpan / aspect),
        longitudeDelta: Math.max(longitudeSpan, latitudeSpan * aspect) }, 250);
    } else if (venues.length && venues.some(e => e.lat !== venues[0].lat || e.lng !== venues[0].lng)) {
      map.current?.fitToCoordinates(venues.map(coordinate), {
        edgePadding: { top: 54, right: 40, bottom: 54, left: 40 }, animated: false,
      });
    } else if (venues.length) {
      map.current?.animateToRegion({ ...coordinate(venues[0]), latitudeDelta: 0.012, longitudeDelta: 0.012 }, 250);
    }
  }, [center.lat, center.lng, radiusKm, ready, size, venues]);

  function openGroup({ anchor, events: members }: MapGroup) {
    explored.current = true;
    if (region.longitudeDelta > 0.001 && members.some(e => Math.abs(e.lat - anchor.lat) + Math.abs(e.lng - anchor.lng) > 0.0001)) {
      setSelection([]);
      map.current?.fitToCoordinates(members.map(coordinate), {
        edgePadding: { top: 54, bottom: 54, left: 40, right: 40 }, animated: true,
      });
    } else {
      setSelection(members.map(event => event.id));
    }
  }

  return <View style={styles.wrap} onLayout={({ nativeEvent: { layout } }) => {
    setSize(prev => prev.width === layout.width && prev.height === layout.height ? prev : layout);
  }}>
    <MapView ref={map} style={StyleSheet.absoluteFill} initialRegion={region}
      onMapReady={() => setReady(true)} onPanDrag={() => { explored.current = true; }}
      onRegionChangeComplete={(next, details) => {
        if (details?.isGesture) explored.current = true;
        if (next.latitudeDelta > 0 && next.longitudeDelta > 0) setRegion(next);
      }}
      toolbarEnabled={false} moveOnMarkerPress={false} showsUserLocation={showsUserLocation}
      customMapStyle={minimalMapStyle(dark)} showsPointsOfInterests={false}
      onPress={() => setSelection([])}>
      {!!radiusKm && <Circle center={{ latitude: center.lat, longitude: center.lng }}
        radius={radiusKm * 1000} strokeColor={colors.accent} fillColor={colors.accentBorder30} strokeWidth={2} />}
      {groups.map(group => {
        const palette = CATEGORY_PALETTE[group.anchor.category][dark ? 'dark' : 'light'];
        const clustered = group.events.length > 1;
        const fill = clustered ? colors.card : palette.badge;
        const ink = clustered ? colors.accent : palette.bg;
        const categories = clustered ? Array.from(new Set(group.events.map(event => event.category))) : [];
        return (
          <Marker key={`${group.anchor.id}-${group.events.length}-${dark}`} coordinate={coordinate(group.anchor)}
            accessibilityLabel={clustered ? `${group.events.length} events, expand group` : `${CATEGORY_META[group.anchor.category].label}, ${group.anchor.title}`}
            onPress={e => { e.stopPropagation(); openGroup(group); }}>
            <View collapsable={false} style={styles.marker}>
              <View style={[styles.head, { backgroundColor: fill, borderColor: clustered ? colors.accent : palette.bg }]}>
                <Ionicons size={21} color={ink}
                  name={clustered ? 'layers' : venueIcons[group.anchor.category]} />
                {clustered && <View style={styles.clusterPalette}>
                  {categories.map(category => <View key={category} style={[styles.swatch, {
                    backgroundColor: CATEGORY_PALETTE[category][dark ? 'dark' : 'light'].badge,
                  }]} />)}
                </View>}
              </View>
              <View style={[styles.tip, { borderTopColor: clustered ? colors.accent : fill }]} />
              {clustered && <View style={[styles.badge, { backgroundColor: colors.onSurface }]}>
                <Text style={[styles.count, { color: colors.surface }]}>{group.events.length}</Text>
              </View>}
            </View>
          </Marker>
        );
      })}
    </MapView>
    {!loading && !venues.length && <Text style={[styles.empty, { backgroundColor: colors.card, color: colors.onSurface }]}>No matching events on the map</Text>}
    {!!selected.length && <>
      <Pressable style={StyleSheet.absoluteFill} accessibilityRole="button"
        accessibilityLabel="Dismiss event preview" onPress={() => setSelection([])} />
      <FlatList style={styles.panel} data={selected} keyExtractor={event => event.id}
        renderItem={({ item }) => <EventCard view={item} onOpenEvent={onOpenEvent} />} />
    </>}
  </View>;
}

const styles = StyleSheet.create({
  wrap: { flex: 1, overflow: 'hidden', margin: Gap.md, borderRadius: Radius.lg },
  marker: { ...MAP_MARKER_SIZE, alignItems: 'center', justifyContent: 'flex-end' },
  head: { width: 38, height: 38, borderRadius: 19, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  clusterPalette: { flexDirection: 'row', gap: 2, justifyContent: 'center' },
  swatch: { width: 4, height: 4, borderRadius: Radius.full },
  tip: { borderLeftWidth: 6, borderRightWidth: 6, borderTopWidth: 7, borderLeftColor: 'transparent', borderRightColor: 'transparent' },
  badge: { position: 'absolute', right: 0, top: 0, minWidth: 22, alignItems: 'center', paddingHorizontal: 4, borderRadius: Radius.full },
  count: { fontFamily: Fonts.bodyBold, ...Typography.caption },
  empty: { alignSelf: 'center', marginTop: Gap.md, padding: Gap.sm, borderRadius: Radius.md },
  panel: { position: 'absolute', bottom: 0, left: 0, right: 0, maxHeight: '80%', flexGrow: 0 },
});
