/**
 * My Events tab — placeholder screen.
 */

import React from 'react';
import { SafeAreaView, StyleSheet } from 'react-native';

import { MessageState } from '@/components/MessageState';
import { useTheme } from '@/lib/theme';

export default function MyEventsScreen() {
  const { colors } = useTheme();
  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.surface }]}>
      <MessageState
        emoji="📅"
        title="Your events"
        message="Events you've joined or hosted will appear here. Coming soon!"
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
});
