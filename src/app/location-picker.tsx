/**
 * Location picker — full screen modal.
 *
 * Map starts at resolveBrowseLocation() (Connaught Place fallback).
 * Tap the map or drag the marker to place the pin, type a place name,
 * Confirm writes { lat, lng, name } to the pickedLocation store and goes back.
 */

import { useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import MapView, { Marker, type LatLng, type MapPressEvent, type MarkerDragStartEndEvent } from 'react-native-maps';

import { MessageState } from '@/components/MessageState';
import { resolveBrowseLocation, type BrowseLocation } from '@/lib/location';
import { getPickedLocation, setPickedLocation } from '@/lib/pickedLocation';
import { ButtonHeight, Fonts, Gap, Radius, useTheme } from '@/lib/theme';

const NAME_MAX = 120;
const DELTA = 0.02; // ~2 km view

export default function LocationPickerScreen() {
  const { colors } = useTheme();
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
    <SafeAreaView edges={['top']} style={[styles.safe, { backgroundColor: colors.surface }]}>
      {/* ── Header ── */}
      <View style={[styles.header, { borderBottomColor: colors.outlineVariant }]}>
        <Pressable
          onPress={() => router.back()}
          style={({ pressed }) => [styles.closeBtn, { opacity: pressed ? 0.6 : 1 }]}
          accessibilityRole="button"
          accessibilityLabel="Close"
        >
          <Text style={[styles.closeText, { color: colors.accent }]}>✕</Text>
        </Pressable>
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
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={[styles.sheet, { backgroundColor: colors.card, borderTopColor: colors.outlineVariant }]}>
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
          <Pressable
            onPress={handleConfirm}
            disabled={!canConfirm}
            style={({ pressed }) => [
              styles.confirmBtn,
              {
                backgroundColor: canConfirm ? colors.accent : colors.outlineVariant,
                opacity: !canConfirm ? 0.6 : pressed ? 0.85 : 1,
              },
            ]}
            accessibilityRole="button"
            accessibilityLabel="Confirm location"
            accessibilityState={{ disabled: !canConfirm }}
          >
            <Text
              style={[
                styles.confirmText,
                { color: canConfirm ? colors.onAccent : colors.onSurfaceVariant, fontFamily: Fonts.bodySemiBold },
              ]}
            >
              Confirm
            </Text>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Gap.sm,
    paddingHorizontal: Gap.md,
    paddingVertical: Gap.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  closeBtn: { padding: Gap.xs },
  closeText: { fontSize: 20, lineHeight: 24 },
  headerTitle: { fontSize: 22, lineHeight: 28, fontWeight: '600' },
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
    gap: Gap.sm,
  },
  labelRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  label: { fontSize: 14, lineHeight: 20 },
  counter: { fontSize: 12, lineHeight: 16 },
  input: {
    height: ButtonHeight,
    borderWidth: 1,
    borderRadius: Radius.md,
    paddingHorizontal: Gap.md,
    fontSize: 16,
  },
  confirmBtn: {
    height: ButtonHeight,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmText: { fontSize: 16, lineHeight: 22, fontWeight: '600' },
});
