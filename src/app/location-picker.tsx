import { IconButton } from 'react-native-paper';
import { Button } from '@/components/Button';
import { FormInput as TextInput } from '@/components/FormInput';
/**
 * Location picker — full screen modal.
 *
 * Map starts at resolveBrowseLocation() (Connaught Place fallback).
 * Tap the map or drag the marker to place the pin, type a place name,
 * Confirm writes { lat, lng, name } to the pickedLocation store and goes back.
 */

import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import MapView, { Marker, type LatLng, type MapPressEvent, type MarkerDragStartEndEvent } from 'react-native-maps';

import { MessageState } from '@/components/MessageState';
import { resolveBrowseLocation, type BrowseLocation } from '@/lib/location';
import { getPickedLocation, setPickedLocation } from '@/lib/pickedLocation';
import { ButtonHeight, Fonts, Gap, Radius, minimalMapStyle, useTheme } from '@/lib/theme';

const NAME_MAX = 120;
const DELTA = 0.02; // ~2 km view

export default function LocationPickerScreen() {
  const { colors, dark } = useTheme();
  const router = useRouter();

  // Re-opening the picker keeps the previous choice.
  const previous = getPickedLocation();
  const [center, setCenter] = useState<BrowseLocation | null>(null);
  const [failed, setFailed] = useState(false);
  const [pin, setPin] = useState<LatLng | null>(
    previous ? { latitude: previous.lat, longitude: previous.lng } : null,
  );
  const [name, setName] = useState(previous?.name ?? '');

  const loadCenter = () => {
    setFailed(false);
    setCenter(null);
    resolveBrowseLocation()
      .then(setCenter)
      .catch(() => setFailed(true));
  };

  useEffect(loadCenter, []);

  const trimmed = name.trim();
  const canConfirm = !!pin && trimmed.length >= 1 && trimmed.length <= NAME_MAX;

  const handleConfirm = () => {
    if (!pin || !canConfirm) return;
    setPickedLocation({ lat: pin.latitude, lng: pin.longitude, name: trimmed });
    router.back();
  };

  const onMapPress = (e: MapPressEvent) => setPin(e.nativeEvent.coordinate);
  const onDragEnd = (e: MarkerDragStartEndEvent) => setPin(e.nativeEvent.coordinate);

  return (
    <SafeAreaView edges={['top', 'bottom']} style={[styles.safe, { backgroundColor: colors.surface }]}>
      {/* ── Header ── */}
      <View style={[styles.header, { borderBottomColor: colors.outlineVariant }]}>
        <IconButton icon="close" accessibilityLabel="Close location picker" onPress={() => router.back()} />
        <Text style={[styles.headerTitle, { color: colors.onSurface, fontFamily: Fonts.display }]}>
          Choose location
        </Text>
      </View>

      {/* ── Map ── */}
      <View style={styles.mapWrap}>
        {failed ? (
          <MessageState
            emoji="🗺️"
            title="Couldn't load the map"
            message="Check your connection and try again."
            actionLabel="Try again"
            onAction={loadCenter}
          />
        ) : !center ? (
          <View style={styles.loading}>
            <ActivityIndicator color={colors.accent} size="large" />
            <Text style={[styles.loadingText, { color: colors.onSurfaceVariant, fontFamily: Fonts.body }]}>
              Finding you…
            </Text>
          </View>
        ) : (
          <>
            <MapView
              style={StyleSheet.absoluteFill}
              initialRegion={{
                latitude: pin?.latitude ?? center.lat,
                longitude: pin?.longitude ?? center.lng,
                latitudeDelta: DELTA,
                longitudeDelta: DELTA,
              }}
              onPress={onMapPress}
              showsUserLocation={!center.isFallback}
              toolbarEnabled={false}
              customMapStyle={minimalMapStyle(dark)}
              showsPointsOfInterests={false}
              showsTraffic={false}
              showsBuildings={false}
              showsIndoors={false}
            >
              {pin && (
                <Marker coordinate={pin} draggable onDragEnd={onDragEnd} pinColor={colors.accent} />
              )}
            </MapView>
            {!pin && (
              <View style={[styles.hintPill, { backgroundColor: colors.card, borderColor: colors.outlineVariant }]}>
                <Text style={[styles.hintText, { color: colors.onSurface, fontFamily: Fonts.bodyMedium }]}>
                  Tap the map to drop a pin
                </Text>
              </View>
            )}
          </>
        )}
      </View>

      {/* ── Name + confirm ── */}
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <View style={[styles.sheet, { backgroundColor: colors.card, borderTopColor: colors.outlineVariant }]}>
          <Text accessibilityRole="header" style={[styles.sheetTitle, { color: colors.onSurface }]}>Pick a place to connect</Text>
          <View style={styles.labelRow}>
            <Text style={[styles.label, { color: colors.onSurface, fontFamily: Fonts.bodyMedium }]}>Place name</Text>
            <Text style={[styles.counter, { color: colors.onSurfaceVariant, fontFamily: Fonts.body }]}>
              {name.length}/{NAME_MAX}
            </Text>
          </View>
          <TextInput
            value={name}
            onChangeText={setName}
            maxLength={NAME_MAX}
            placeholder="e.g. Cafe Turtle, Khan Market"
            placeholderTextColor={colors.onSurfaceVariant}
            returnKeyType="done"
            onSubmitEditing={handleConfirm}
            style={[
              styles.input,
              {
                backgroundColor: colors.surface,
                borderColor: colors.outlineVariant,
                color: colors.onSurface,
                fontFamily: Fonts.body,
              },
            ]}
            accessibilityLabel="Place name"
          />
          <Text accessibilityLiveRegion="polite" style={[styles.hintText, { color: colors.onSurfaceVariant, fontFamily: Fonts.body }]}>
            {!pin ? 'First, tap the map to choose your meeting point.' : !trimmed ? 'Add a place name so people know where to meet.' : 'Pin selected. You can drag it to adjust.'}
          </Text>
          <Button label="Confirm location" onPress={handleConfirm} disabled={!canConfirm} icon="checkmark-outline" />
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  sheetTitle: { fontFamily: Fonts.display, fontSize: 22, lineHeight: 30, marginBottom: Gap.sm },
  safe: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Gap.sm,
    paddingHorizontal: Gap.md,
    paddingVertical: Gap.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerTitle: { fontSize: 20, lineHeight: 28, fontWeight: '600' },
  mapWrap: { flex: 1 },
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: Gap.sm },
  loadingText: { fontSize: 14, lineHeight: 20 },
  hintPill: {
    position: 'absolute',
    top: Gap.md,
    alignSelf: 'center',
    paddingHorizontal: Gap.md,
    paddingVertical: Gap.sm,
    borderRadius: Radius.full,
    borderWidth: 1,
  },
  hintText: { fontSize: 13, lineHeight: 18 },
  sheet: {
    padding: Gap.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopLeftRadius: Radius.lg,
    borderTopRightRadius: Radius.lg,
    width: '100%',
    maxWidth: 640,
    alignSelf: 'center',
    gap: Gap.sm,
  },
  labelRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  label: { fontSize: 14, lineHeight: 20 },
  counter: { fontSize: 12, lineHeight: 16 },
  input: {
    minHeight: ButtonHeight,
    paddingVertical: Gap.control,
    borderWidth: 1,
    borderRadius: Radius.md,
    paddingHorizontal: Gap.md,
    fontSize: 15,
  },
});
