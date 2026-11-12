import { Ionicons } from '@expo/vector-icons';
import { ActivityIndicator, Pressable, StyleSheet, Text, type StyleProp, type ViewStyle } from 'react-native';
import { ButtonHeight, Fonts, Gap, Radius, Typography, useTheme } from '@/lib/theme';

interface Props {
  label: string;
  onPress?: () => void;
  busy?: boolean;
  disabled?: boolean;
  variant?: 'primary' | 'secondary' | 'danger';
  icon?: React.ComponentProps<typeof Ionicons>['name'];
  style?: StyleProp<ViewStyle>;
}
export function Button({ label, onPress, busy, disabled, variant = 'primary', icon, style }: Props) {
  const { colors } = useTheme();
  const inactive = !!disabled || !!busy;
  const foreground = variant === 'primary' ? colors.onAccent : variant === 'danger' ? colors.error : colors.onSurface;
  return <Pressable onPress={onPress} disabled={inactive} accessibilityRole="button"
    accessibilityLabel={label} accessibilityState={{ disabled: inactive, busy: !!busy }}
    android_ripple={{ color: colors.ripple }}
    style={({ pressed }) => [styles.button, { backgroundColor: variant === 'primary' ? colors.accent : colors.card,
      borderColor: variant === 'primary' ? colors.accent : colors.outlineVariant }, style,
      (inactive || pressed) && { opacity: inactive ? 0.55 : 0.8 }]}>
    {busy ? <ActivityIndicator color={foreground} /> : icon ? <Ionicons name={icon} size={20} color={foreground} /> : null}
    <Text style={[styles.label, { color: foreground }]}>{busy ? `${label}…` : label}</Text>
  </Pressable>;
}
const styles = StyleSheet.create({
  button: { minHeight: ButtonHeight, paddingVertical: Gap.control, paddingHorizontal: Gap.md,
    borderRadius: Radius.md, borderWidth: 1, flexDirection: 'row', alignItems: 'center',
    justifyContent: 'center', gap: Gap.sm, overflow: 'hidden' },
  label: { ...Typography.label, fontFamily: Fonts.bodySemiBold, flexShrink: 1, textAlign: 'center' },
});
