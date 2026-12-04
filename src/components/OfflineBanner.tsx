import { useNetInfo } from '@react-native-community/netinfo';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Fonts, Gap, Typography, useTheme } from '@/lib/theme';

export function OfflineBanner() {
  const network = useNetInfo();
  const { colors } = useTheme();
  if (network.isConnected !== false && network.isInternetReachable !== false) return null;
  return (
    <SafeAreaView edges={['top']} style={{ backgroundColor: colors.accentSubtle }}>
      <View style={styles.banner} accessibilityRole="alert" accessibilityLiveRegion="polite">
        <Text style={[Typography.body, { color: colors.onSurface, fontFamily: Fonts.body }]}>You're offline. Reconnect to refresh or make changes.</Text>
      </View>
    </SafeAreaView>
  );
}
const styles = StyleSheet.create({ banner: { paddingHorizontal: Gap.md, paddingVertical: Gap.sm } });
