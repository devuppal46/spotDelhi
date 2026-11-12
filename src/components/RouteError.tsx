import { useEffect } from 'react';
import { captureAppError } from '@/lib/monitoring';
import type { ErrorBoundaryProps } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MessageState } from '@/components/MessageState';
import { friendlyError } from '@/lib/format';
import { useTheme } from '@/lib/theme';

export function RouteError({ error, retry }: ErrorBoundaryProps) {
  const { colors } = useTheme();
  useEffect(() => { captureAppError(error); }, [error]);
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.surface }}>
      <MessageState emoji="⚠️" title="Something went wrong" message={friendlyError(error)}
        actionLabel="Try again" onAction={() => void retry()} />
    </SafeAreaView>
  );
}
