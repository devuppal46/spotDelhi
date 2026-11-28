import { CATEGORY_META } from '@/lib/categories';
/**
 * EventsMap — map version of the Home feed.
 * Gets the same events the list shows (no extra fetch). One Marker per event;
 * tapping a marker shows that event's card at the bottom, tapping the card
 * opens the detail screen.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import MapView, { Marker } from 'react-native-maps';

import { EventCard } from '@/components/EventCard';
import { Fonts, Gap, Radius, minimalMapStyle, useTheme } from '@/lib/theme';
import type { EventView } from '@/types/event';

interface EventsMapProps {
  events: EventView[];
  center: { lat: number; lng: number };
  showsUserLocation?: boolean;
  onOpenEvent: (id: string) => void;
}

const DELTA = 0.12; // ~13 km view, roughly the feed radius around you

export function EventsMap({ events, center, showsUserLocation, onOpenEvent }: EventsMapProps) {
  const { colors, dark } = useTheme();
  const mapRef = useRef<MapView>(null);
  useEffect(() => {
    mapRef.current?.animateToRegion({ latitude: center.lat, longitude: center.lng, latitudeDelta: DELTA, longitudeDelta: DELTA }, 300);
  }, [center.lat, center.lng]);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const withCoords = useMemo(
    () => events.filter((e): e is EventView & { lat: number; lng: number } => e.lat != null && e.lng != null),
    [events],
  );
  // If the filter changes and the selected event is gone, hide the card.
  const selected = withCoords.find((e) => e.id === selectedId) ?? null;

  return (
    <View style={styles.wrap}>
      <MapView
        ref={mapRef}
        style={StyleSheet.absoluteFill}
        initialRegion={{
          latitude: center.lat,
          longitude: center.lng,
          latitudeDelta: DELTA,
          longitudeDelta: DELTA,
        }}
        showsUserLocation={showsUserLocation}
        toolbarEnabled={false}
        customMapStyle={minimalMapStyle(dark)}
        showsPointsOfInterests={false}
        showsTraffic={false}
        showsBuildings={false}
        showsIndoors={false}
        onPress={() => setSelectedId(null)}
      >
        {withCoords.map((e) => (
          <EventPin key={e.id} event={e} selected={selectedId === e.id}
            onSelect={() => setSelectedId(e.id)} />
        ))}
      </MapView>

      {withCoords.length === 0 && (
        <View style={[styles.emptyPill, { backgroundColor: colors.card, borderColor: colors.outlineVariant }]}>
          <Text style={[styles.emptyText, { color: colors.onSurface, fontFamily: Fonts.bodyMedium }]}>
            No events nearby to show on the map
          </Text>
        </View>
      )}

      {selected && (
        <ScrollView style={styles.cardWrap} contentContainerStyle={styles.cardContent}>

          <Pressable
            onPress={() => setSelectedId(null)}
            style={[styles.closeBtn, { backgroundColor: colors.card, borderColor: colors.outlineVariant }]}
            accessibilityRole="button"
            accessibilityLabel="Close event card"
            hitSlop={8}
          >
            <Text style={[styles.closeText, { color: colors.onSurfaceVariant }]}>✕</Text>
          </Pressable>
          <EventCard view={selected} onPress={() => onOpenEvent(selected.id)} />
        </ScrollView>
      )}
    </View>
  );
}

function EventPin({ event, selected, onSelect }: {
  event: EventView & { lat: number; lng: number }; selected: boolean; onSelect: () => void;
}) {
  const { colors } = useTheme();
  return <Marker coordinate={{ latitude: event.lat, longitude: event.lng }}
    pinColor={selected ? colors.accentDark : colors.brand}
    zIndex={selected ? 2 : 1}
    accessibilityLabel={`${event.title}, ${CATEGORY_META[event.category].label}`}
    onPress={ev => { ev.stopPropagation(); onSelect(); }} />;
}

const styles = StyleSheet.create({
  wrap: { flex: 1 },
  emptyPill: {
    position: 'absolute',
    top: Gap.md,
    alignSelf: 'center',
    paddingHorizontal: Gap.md,
    paddingVertical: Gap.sm,
    borderRadius: Radius.full,
    borderWidth: 1,
  },
  emptyText: { fontSize: 13, lineHeight: 18 },
  cardContent: { paddingTop: Gap.sm, paddingBottom: Gap.xs },
  cardWrap: {
    maxHeight: '85%',
    maxWidth: 600,    position: 'absolute',
    left: Gap.md,
    right: Gap.md,
    bottom: Gap.md,
  },
  closeBtn: {
    alignSelf: 'flex-end',
    marginBottom: Gap.xs,
    width: 48,
    height: 48,
    borderRadius: Radius.full,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeText: { fontSize: 13, lineHeight: 16 },
});
