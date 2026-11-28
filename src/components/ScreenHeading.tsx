import { StyleSheet, Text, View } from 'react-native';
import { Fonts, Gap, Typography, useTheme } from '@/lib/theme';

/** Consistent heading rhythm for the main task screens. */
export function ScreenHeading({ title, subtitle }: { title: string; subtitle: string }) {
  const { colors } = useTheme();
  return <View style={styles.container}>
    <Text accessibilityRole="header" style={[styles.title, { color: colors.onSurface }]}>{title}</Text>
    <Text style={[styles.subtitle, { color: colors.onSurfaceVariant }]}>{subtitle}</Text>
  </View>;
}
const styles = StyleSheet.create({
  container: { paddingTop: Gap.lg, paddingBottom: Gap.lg, gap: Gap.sm },
  title: { ...Typography.hero, fontFamily: Fonts.display },
  subtitle: { ...Typography.body, fontFamily: Fonts.body },
});
