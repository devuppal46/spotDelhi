/**
 * Profile tab — placeholder screen.
 */

import React from 'react';
import { SafeAreaView, StyleSheet } from 'react-native';

import { MessageState } from '@/components/MessageState';
import { useTheme } from '@/lib/theme';

export default function ProfileScreen() {
  const { colors } = useTheme();
  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.surface }]}>
      <MessageState
        emoji="👤"
        title="Your profile"
        message="Sign in to see and manage your Spot profile. Coming soon!"
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
});
