import { StyleSheet, Text, View } from 'react-native';
import { Fonts, Gap, Typography, useTheme } from '@/lib/theme';

/** Consistent heading rhythm for the main task screens. */
export function ScreenHeading({ title, subtitle }: { title: string; subtitle?: string }) {
  const { colors } = useTheme();
  return <View style={styles.container}>
    <Text accessibilityRole="header" style={[styles.title, { color: colors.onSurface }]}>{title}</Text>
    {!!subtitle && <Text style={[styles.subtitle, { color: colors.onSurfaceVariant }]}>{subtitle}</Text>}
  </View>;
}
const styles = StyleSheet.create({
  container: { paddingTop: Gap.lg, paddingBottom: Gap.md, gap: Gap.xs },
  title: { ...Typography.heading, fontFamily: Fonts.bodyBold },
  subtitle: { ...Typography.label, fontFamily: Fonts.body },
});
