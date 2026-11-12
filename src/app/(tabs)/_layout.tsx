/** Android-first tabs with theme-aware active indicators and safe-area spacing. */

import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Fonts, Gap, Radius, useTheme } from '@/lib/theme';

type IoniconsName = React.ComponentProps<typeof Ionicons>['name'];

interface TabConfig {
  name: string;
  title: string;
  icon: IoniconsName;
  iconActive: IoniconsName;
}

const TABS: TabConfig[] = [
  { name: 'index', title: 'Home', icon: 'compass-outline', iconActive: 'compass' },
  { name: 'post', title: 'Post', icon: 'add-circle-outline', iconActive: 'add-circle' },
  { name: 'my-events', title: 'My Events', icon: 'calendar-outline', iconActive: 'calendar' },
  { name: 'profile', title: 'Profile', icon: 'person-outline', iconActive: 'person' },
];

export default function TabLayout() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { fontScale } = useWindowDimensions();

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.accent,
        tabBarLabelPosition: 'below-icon',
        tabBarInactiveTintColor: colors.onSurfaceVariant,
        tabBarStyle: {
          backgroundColor: colors.card,
          borderTopColor: colors.cardBorder,
          height: 56 + Math.max(0, fontScale - 1) * 16 + insets.bottom,
          paddingTop: Gap.xs,
          paddingBottom: Math.max(insets.bottom, Gap.xs),
          elevation: 0,
        },
        tabBarLabelStyle: {
          fontFamily: Fonts.bodySemiBold,
          fontSize: 11,
          lineHeight: 14,
        },
      }}
    >
      {TABS.map((tab) => (
        <Tabs.Screen
          key={tab.name}
          name={tab.name}
          options={{
            title: tab.title,
            tabBarIcon: ({ focused, color }) => (
              <View style={[styles.icon, focused && { backgroundColor: colors.accentSubtle }]}>
              <Ionicons
                name={focused ? tab.iconActive : tab.icon}
                size={21}
                color={color as string}
              />
              </View>
            ),
          }}
        />
      ))}
    </Tabs>
  );
}

const styles = StyleSheet.create({ icon: { width: 42, height: 26, borderRadius: Radius.full, alignItems: 'center', justifyContent: 'center' } });
