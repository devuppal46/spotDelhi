import { Ionicons } from '@expo/vector-icons';
/** Accessible horizontal category filters using the shared category metadata. */

import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  type ViewStyle,
} from 'react-native';

import { ALL_CATEGORIES, CATEGORY_META, type EventCategory } from '@/lib/categories';
import { Typography, FilterChip, Fonts, Gap, Radius, useTheme } from '@/lib/theme';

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
      contentContainerStyle={[styles.row, { paddingHorizontal: Gap.page }]}
      style={[{ flexGrow: 0 }, style]}
    >
      {/* "All" chip — no emoji */}
      <Chip
        label="All"
        icon="grid-outline"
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
            icon={meta.icon}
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
  icon: React.ComponentProps<typeof Ionicons>['name'];
  isSelected: boolean;
  onPress: () => void;
  colors: ReturnType<typeof useTheme>['colors'];
}

function Chip({ label, icon, isSelected, onPress, colors }: ChipProps) {
  return (
    <Pressable
      onPress={onPress}
      android_ripple={{ color: colors.ripple, borderless: false }}
      style={({ pressed }) => [
        styles.chip,
        {
          backgroundColor: isSelected ? colors.accentSubtle : colors.card,
          borderColor: isSelected ? colors.accent : colors.cardBorder,
        },
        pressed && styles.iosPressed,
      ]}
      accessibilityRole="button"
      accessibilityState={{ selected: isSelected }}
    >
      <Ionicons name={icon} size={FilterChip.iconSize} color={isSelected ? colors.accent : colors.onSurfaceVariant} />
      <Text
        style={[
          styles.label,
          {
            color: isSelected ? colors.accent : colors.onSurface,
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
    position: 'relative',
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'center',
    gap: Gap.xs,
    minHeight: FilterChip.minHeight,
    paddingVertical: FilterChip.paddingVertical,
    paddingHorizontal: FilterChip.paddingHorizontal,
    borderRadius: Radius.full,
    borderWidth: 1,
    overflow: 'hidden',
  },
  iosPressed: {
    transform: [{ scale: 0.96 }],
    opacity: 0.9,
  },
  emoji: {
    ...Typography.body,
  },
  label: {
    fontSize: FilterChip.fontSize,
    lineHeight: FilterChip.lineHeight,
  },
});
