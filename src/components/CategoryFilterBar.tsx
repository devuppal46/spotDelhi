/**
 * CategoryFilterBar — horizontal scrolling chip row.
 * "All" + 5 categories. Port of Flutter CategoryFilterBar widget.
 *
 * Fix (Phase 2): ScrollView flexGrow:0 prevents the bar from expanding
 * vertically on Android. Each chip has a fixed height of 36.
 */

import React from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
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
      // Fix: prevents the ScrollView from taking up more vertical space than needed
      style={[{ flexGrow: 0 }, style]}
    >
      {/* "All" chip */}
      <Chip
        label="All"
        emoji="🔍"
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
      style={({ pressed }) => [
        styles.chip,
        {
          backgroundColor: isSelected ? colors.accent : colors.card,
          borderColor: isSelected ? colors.accent : colors.outlineVariant,
          opacity: pressed ? 0.75 : 1,
        },
      ]}
      accessibilityRole="button"
      accessibilityState={{ selected: isSelected }}
    >
      {/* Explicit fontSize + lineHeight prevents OS emoji scaling on Android */}
      <Text style={styles.emoji}>{emoji}</Text>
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
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'center',
    gap: Gap.xs,
    height: 36,
    paddingHorizontal: 12,
    borderRadius: Radius.full,
    borderWidth: 1,
  },
  emoji: {
    fontSize: 16,
    lineHeight: 20,
  },
  label: {
    fontSize: 14,
    lineHeight: 18,
  },
});
