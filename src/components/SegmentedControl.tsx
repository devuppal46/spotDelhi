import { Ionicons } from '@expo/vector-icons';
import { StyleSheet } from 'react-native';
import { SegmentedButtons } from 'react-native-paper';
import { Typography, Fonts, TouchTarget, useTheme } from '@/lib/theme';

export function SegmentedControl<T extends string>({ value, options, onChange }: {
  value: T;
  options: readonly { value: T; label: string; icon?: React.ComponentProps<typeof Ionicons>['name'] }[];
  onChange: (value: T) => void;
}) {
  const { colors } = useTheme();
  return <SegmentedButtons value={value} onValueChange={value => onChange(value as T)}
    buttons={options.map(option => ({
      value: option.value, label: option.label,
      accessibilityLabel: option.label,
      checkedColor: colors.accent, uncheckedColor: colors.onSurfaceVariant,
      icon: option.icon ? ({ size, color }) => <Ionicons name={option.icon} size={size} color={color} /> : undefined,
      style: styles.option, labelStyle: styles.label,
    }))} />;
}
const styles = StyleSheet.create({
  option: { minHeight: TouchTarget, justifyContent: 'center' },
  label: { fontFamily: Fonts.bodySemiBold, ...Typography.caption },
});
