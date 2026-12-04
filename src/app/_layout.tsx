import { MaterialCommunityIcons } from '@expo/vector-icons';
import { PaperProvider } from 'react-native-paper';
import { paperDarkTheme, paperLightTheme } from '@/lib/paperTheme';
import { initializeMonitoring } from '@/lib/monitoring';
import * as Sentry from '@sentry/react-native';
/**
 * Root layout — loads fonts, waits for auth session, holds splash screen
 * until BOTH are ready, then gates routes with Stack.Protected.
 *
 * Signed-out  → sign-in screen only.
 * Signed-in   → (tabs), event/[id], event/[id]/manage, location-picker (modal).
 */

import {
  DMSans_400Regular,
  DMSans_500Medium,
  DMSans_600SemiBold,
  DMSans_700Bold,
} from '@expo-google-fonts/dm-sans';
import NetInfo from '@react-native-community/netinfo';
import { OfflineBanner } from '@/components/OfflineBanner';
import * as Linking from 'expo-linking';
import { QueryClientProvider, onlineManager, focusManager } from '@tanstack/react-query';
import { createQueryClient } from '@/lib/queryClient';
import { useFonts } from 'expo-font';
import { Stack, useRouter, useRootNavigationState } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useState } from 'react';
import { AppState, Platform } from 'react-native';

import { ThemePreferenceProvider, useAppColorScheme } from '@/lib/themePreference';
import { AuthProvider, useSession } from '@/lib/auth';
import { DarkColors, LightColors } from '@/lib/theme';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';

export { RouteError as ErrorBoundary } from '@/components/RouteError';

initializeMonitoring();

SplashScreen.preventAutoHideAsync().catch(() => {});
onlineManager.setEventListener((setOnline) => NetInfo.addEventListener((state) => {
  setOnline(state.isConnected !== false && state.isInternetReachable !== false);
}));

const queryClient = createQueryClient();

// ─── Inner layout (uses auth context) ────────────────────────────────────────

function AppStack() {
  const { session, loading: authLoading } = useSession();
  const router = useRouter();
  const navigation = useRootNavigationState();
  const url = Linking.useURL();
  const [pendingEvent, setPendingEvent] = useState<string | null>(null);
  useEffect(() => {
    const id = url?.match(/^spotrn:\/\/event\/([0-9a-f-]{36})\/?(?:[?#].*)?$/i)?.[1];
    if (id) setPendingEvent(id);
  }, [url]);
  const colorScheme = useAppColorScheme();
  const colors = colorScheme === 'dark' ? DarkColors : LightColors;

  const [fontsLoaded, fontError] = useFonts({
    DMSans_400Regular,
    DMSans_500Medium,
    DMSans_600SemiBold,
    DMSans_700Bold,
  });

  const ready = (fontsLoaded || !!fontError) && !authLoading;

  useEffect(() => {
    if (ready) {
      SplashScreen.hideAsync().catch(() => {});
    }
  }, [ready]);

  useEffect(() => {
    if (ready && navigation?.key && session && pendingEvent) {
      router.replace({ pathname: '/event/[id]', params: { id: pendingEvent } });
      setPendingEvent(null);
    }
  }, [ready, navigation?.key, session, pendingEvent, router]);

  if (!ready) {
    // Keep splash visible — don't render anything.
    return null;
  }

  return (
    <>
      <StatusBar style={colorScheme === 'dark' ? 'light' : 'dark'} />
      <OfflineBanner />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.surface },
        }}
      >
        <Stack.Protected guard={!session}>
          <Stack.Screen name="sign-in" />
        </Stack.Protected>

        {/* Protected routes — only when signed in */}
        <Stack.Protected guard={!!session}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="event/[id]/index" />
          <Stack.Screen name="event/[id]/manage" />
          <Stack.Screen
            name="location-picker"
            options={{ presentation: 'fullScreenModal', animation: 'slide_from_bottom' }}
          />
        </Stack.Protected>
        <Stack.Screen name="auth/callback" />
      </Stack>
    </>
  );
}

// ─── Root ─────────────────────────────────────────────────────────────────────

function ThemedRoot() {
  const scheme = useAppColorScheme();
  useEffect(() => {
    if (Platform.OS === 'web') return;
    focusManager.setFocused(AppState.currentState === 'active');
    const subscription = AppState.addEventListener('change', (state) => {
      focusManager.setFocused(state === 'active');
    });
    return () => subscription.remove();
  }, []);
  return (
    <SafeAreaProvider>
      <PaperProvider theme={scheme === 'dark' ? paperDarkTheme : paperLightTheme}
        settings={{ icon: (props) => <MaterialCommunityIcons {...props} /> }}>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <AppStack />
        </AuthProvider>
      </QueryClientProvider>
      </PaperProvider>
    </SafeAreaProvider>
  );
}

function RootLayout() {
  return <ThemePreferenceProvider><ThemedRoot /></ThemePreferenceProvider>;
}

export default Sentry.wrap(RootLayout);
