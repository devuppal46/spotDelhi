import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { Redirect, useRouter } from 'expo-router';
import { useURL } from 'expo-linking';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MessageState } from '@/components/MessageState';
import { useSession } from '@/lib/auth';
import { completeGoogleSignIn } from '@/lib/googleAuth';
import { friendlyError } from '@/lib/format';
import { Typography, Fonts, Gap, useTheme } from '@/lib/theme';

export default function AuthCallbackScreen() {
  const url = useURL();
  const { session } = useSession();
  const { colors } = useTheme();
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (session) return;
    let mounted = true;
    const timeout = setTimeout(() => {
      if (mounted) setError(friendlyError(new Error('Sign-in has not finished. Check your connection and start again.')));
    }, 20_000);
    if (url) completeGoogleSignIn(url).catch((err) => { if (mounted) setError(friendlyError(err)); });
    return () => { mounted = false; clearTimeout(timeout); };
  }, [url, session]);
  if (session) return <Redirect href="/" />;
  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.surface }]}>
      {error ? <MessageState emoji="⚠️" title="Couldn't sign in" message={error}
        actionLabel="Back to sign in" onAction={() => router.replace('/sign-in')} />
        : <View style={styles.screen}><ActivityIndicator color={colors.accent} accessibilityLabel="Finishing Google sign-in" /><Text accessibilityLiveRegion="polite" style={[styles.label, { color: colors.onSurfaceVariant }]}>Finishing your sign-in…</Text></View>}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({ label: { fontFamily: Fonts.body, ...Typography.label, textAlign: 'center', marginTop: Gap.md }, screen: { flex: 1, justifyContent: 'center' } });
