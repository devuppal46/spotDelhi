import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import { Button as PaperButton } from 'react-native-paper';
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

/** Preserve the app's button API while Paper owns interaction and loading states. */
export function Button({ label, onPress, busy, disabled, variant = 'primary', icon, style }: Props) {
  const { colors } = useTheme();
  const inactive = !!disabled || !!busy;
  const foreground = variant === 'primary' ? colors.surface : variant === 'danger' ? colors.error : colors.onSurface;
  return <PaperButton
    mode={variant === 'primary' ? 'contained' : 'outlined'}
    onPress={onPress} disabled={inactive} loading={busy}
    accessibilityLabel={label} accessibilityState={{ disabled: inactive, busy: !!busy }}
    buttonColor={variant === 'primary' ? colors.onSurface : colors.card}
    textColor={foreground} rippleColor={colors.ripple}
    icon={icon && !busy ? ({ size, color }) => <Ionicons name={icon} size={size} color={color} /> : undefined}
    contentStyle={styles.content} labelStyle={styles.label}
    style={[styles.button, variant !== 'primary' && { borderColor: colors.outlineVariant }, style]}>
    {busy ? `${label}…` : label}
  </PaperButton>;
}

const styles = StyleSheet.create({
  button: { borderRadius: Radius.md },
  content: { minHeight: ButtonHeight, paddingVertical: Gap.xs },
  label: { ...Typography.label, fontFamily: Fonts.bodySemiBold, marginHorizontal: Gap.md, flexShrink: 1 },
});
