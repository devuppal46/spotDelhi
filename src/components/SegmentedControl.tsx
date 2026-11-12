import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Fonts, Gap, Radius, TouchTarget, Typography, useTheme } from '@/lib/theme';

export function SegmentedControl<T extends string>({ value, options, onChange }: {
  value: T;
  options: readonly { value: T; label: string; icon?: React.ComponentProps<typeof Ionicons>['name'] }[];
  onChange: (value: T) => void;
}) {
  const { colors } = useTheme();
  return <View style={[styles.track, { backgroundColor: colors.skeletonHighlight, borderColor: colors.cardBorder }]}>
    {options.map(option => {
      const selected = value === option.value;
      const color = selected ? colors.accent : colors.onSurfaceVariant;
      return <Pressable key={option.value} onPress={() => onChange(option.value)}
        accessibilityRole="tab" accessibilityState={{ selected }} accessibilityLabel={option.label}
        android_ripple={{ color: colors.ripple }}
        style={({ pressed }) => [styles.option, selected && { backgroundColor: colors.card }, pressed && styles.pressed]}>
        {option.icon && <Ionicons name={option.icon} color={color} size={18} />}
        <Text style={[styles.label, { color }]}>{option.label}</Text>
      </Pressable>;
    })}
  </View>;
}
const styles = StyleSheet.create({
  track: { flexDirection: 'row', borderWidth: 1, padding: Gap.xs, borderRadius: Radius.md },
  option: { flex: 1, minHeight: TouchTarget, paddingHorizontal: Gap.control, paddingVertical: Gap.sm,
    flexDirection: 'row', gap: Gap.xs, alignItems: 'center', justifyContent: 'center',
    borderRadius: Radius.sm, overflow: 'hidden' },
  label: { ...Typography.label, fontFamily: Fonts.bodySemiBold, flexShrink: 1, textAlign: 'center' },
  pressed: { opacity: 0.7 },
});
