/**
 * MessageState — full-area icon + title + optional message + optional action button.
 * Port of Flutter MessageState widget.
 *
 * Consumer-grade redesign:
 * - 80px icon circle with 2px accent border (30% opacity) for depth
 * - Tactile press feedback on action button
 */

import React from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { Fonts, Gap, Radius, useTheme } from '@/lib/theme';

interface MessageStateProps {
  /** Large emoji or single character rendered as the "icon". */
  emoji: string;
  title: string;
  message?: string;
  actionLabel?: string;
  onAction?: () => void;
}

export function MessageState({ emoji, title, message, actionLabel, onAction }: MessageStateProps) {
  const { colors } = useTheme();

  return (
    <View style={styles.container}>
      {/* Circular icon background with subtle depth ring */}
      <View
        style={[
          styles.iconCircle,
          {
            backgroundColor: colors.accentSubtle,
            borderColor: colors.accentBorder30,
          },
        ]}
      >
        <Text style={styles.iconEmoji}>{emoji}</Text>
      </View>

      <View style={{ height: Gap.md }} />

      <Text style={[styles.title, { color: colors.onSurface, fontFamily: Fonts.display }]}>
        {title}
      </Text>

      {!!message && (
        <>
          <View style={{ height: Gap.sm }} />
          <Text style={[styles.message, { color: colors.onSurfaceVariant, fontFamily: Fonts.body }]}>
            {message}
          </Text>
        </>
      )}

      {!!actionLabel && !!onAction && (
        <>
          <View style={{ height: Gap.lg }} />
          <Pressable
            onPress={onAction}
            android_ripple={{ color: colors.ripple, borderless: false }}
            style={({ pressed }) => [
              styles.button,
              { backgroundColor: colors.accent },
              Platform.OS === 'ios' && pressed && styles.iosPressed,
            ]}
            accessibilityRole="button"
          >
            <Text style={[styles.buttonText, { color: colors.onAccent, fontFamily: Fonts.bodySemiBold }]}>
              {actionLabel}
            </Text>
          </Pressable>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: Gap.xl,
  },
  iconCircle: {
    width: 80,
    height: 80,
    borderRadius: 40,
    borderWidth: 2,
    justifyContent: 'center',
    alignItems: 'center',
  },
  iconEmoji: {
    fontSize: 34,
  },
  title: {
    fontSize: 20,
    fontWeight: '600',
    textAlign: 'center',
    lineHeight: 26,
  },
  message: {
    fontSize: 15,
    lineHeight: 22,
    textAlign: 'center',
  },
  button: {
    paddingHorizontal: Gap.xl,
    paddingVertical: 14,
    borderRadius: Radius.md,
    minWidth: 160,
    alignItems: 'center',
    overflow: 'hidden',
  },
  iosPressed: {
    transform: [{ scale: 0.98 }],
    opacity: 0.9,
  },
  buttonText: {
    fontSize: 15,
    lineHeight: 20,
    fontWeight: '600',
  },
});
