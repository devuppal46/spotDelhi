/**
 * Post tab — placeholder screen.
 */

import React from 'react';
import { SafeAreaView, StyleSheet } from 'react-native';

import { MessageState } from '@/components/MessageState';
import { useTheme } from '@/lib/theme';

export default function PostScreen() {
  const { colors } = useTheme();
  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.surface }]}>
      <MessageState
        emoji="➕"
        title="Post an event"
        message="Create a new in-person event for Delhi. Coming soon!"
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
});
