/**
 * MessageState — full-area icon + title + optional message + optional action button.
 * Port of Flutter MessageState widget.
 */

import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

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
      {/* Circular icon background */}
      <View style={[styles.iconCircle, { backgroundColor: colors.accent + '1A' }]}>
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
            style={({ pressed }) => [
              styles.button,
              { backgroundColor: colors.accent, opacity: pressed ? 0.8 : 1 },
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
    width: 72,
    height: 72,
    borderRadius: Radius.full,
    justifyContent: 'center',
    alignItems: 'center',
  },
  iconEmoji: {
    fontSize: 32,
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
  },
  buttonText: {
    fontSize: 15,
    lineHeight: 20,
    fontWeight: '600',
  },
});
