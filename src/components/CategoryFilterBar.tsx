/**
 * CategoryFilterBar — horizontal scrolling chip row.
 * "All" + 5 categories.
 *
 * Consumer-grade redesign:
 * - "All" chip has no emoji (cleaner label)
 * - 2px bottom indicator line under selected chip
 * - Android ripple / iOS scale tactile feedback
 */

import React from 'react';
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type ViewStyle,
} from 'react-native';

import { ALL_CATEGORIES, CATEGORY_META, type EventCategory } from '@/lib/categories';
import { Fonts, Gap, Radius, useTheme } from '@/lib/theme';

interface CategoryFilterBarProps {
  selected: EventCategory | null;
  onChanged: (category: EventCategory | null) => void;
  style?: ViewStyle;
}

export function CategoryFilterBar({ selected, onChanged, style }: CategoryFilterBarProps) {
  const { colors } = useTheme();

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={[styles.row, { paddingHorizontal: Gap.md }]}
      style={[{ flexGrow: 0 }, style]}
    >
      {/* "All" chip — no emoji */}
      <Chip
        label="All"
        emoji=""
        isSelected={selected === null}
        onPress={() => onChanged(null)}
        colors={colors}
      />

      {ALL_CATEGORIES.map((cat) => {
        const meta = CATEGORY_META[cat];
        return (
          <Chip
            key={cat}
            label={meta.label}
            emoji={meta.emoji}
            isSelected={selected === cat}
            onPress={() => onChanged(cat)}
            colors={colors}
          />
        );
      })}
    </ScrollView>
  );
}

interface ChipProps {
  label: string;
  emoji: string;
  isSelected: boolean;
  onPress: () => void;
  colors: ReturnType<typeof useTheme>['colors'];
}

function Chip({ label, emoji, isSelected, onPress, colors }: ChipProps) {
  return (
    <Pressable
      onPress={onPress}
      android_ripple={{ color: colors.ripple, borderless: false }}
      style={({ pressed }) => [
        styles.chip,
        {
          backgroundColor: isSelected ? colors.accent : colors.card,
          borderColor: isSelected ? colors.accent : colors.cardBorder,
        },
        Platform.OS === 'ios' && pressed && styles.iosPressed,
      ]}
      accessibilityRole="button"
      accessibilityState={{ selected: isSelected }}
    >
      {!!emoji && <Text style={styles.emoji}>{emoji}</Text>}
      <Text
        style={[
          styles.label,
          {
            color: isSelected ? colors.onAccent : colors.onSurface,
            fontFamily: isSelected ? Fonts.bodySemiBold : Fonts.bodyMedium,
          },
        ]}
      >
        {label}
      </Text>
      {isSelected && (
        <View style={[styles.bottomIndicator, { backgroundColor: colors.onAccent }]} />
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: Gap.sm,
    paddingVertical: Gap.xs,
    alignItems: 'center',
  },
  chip: {
    position: 'relative',
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'center',
    gap: Gap.xs,
    height: 36,
    paddingHorizontal: 14,
    borderRadius: Radius.full,
    borderWidth: 1,
    overflow: 'hidden',
  },
  iosPressed: {
    transform: [{ scale: 0.96 }],
    opacity: 0.9,
  },
  emoji: {
    fontSize: 15,
    lineHeight: 18,
  },
  label: {
    fontSize: 14,
    lineHeight: 18,
  },
  bottomIndicator: {
    position: 'absolute',
    bottom: 3,
    left: 12,
    right: 12,
    height: 2,
    borderRadius: 1,
  },
});
