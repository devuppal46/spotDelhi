import { Ionicons } from '@expo/vector-icons';
/** Shared empty and error state with an optional recovery action. */

import { Button } from '@/components/Button';
import { StyleSheet, Text, View } from 'react-native';

import { Typography, Fonts, Gap, useTheme } from '@/lib/theme';

interface MessageStateProps {
  /** Legacy state identifier mapped to a consistent outline icon. */
  emoji: string;
  title: string;
  message?: string;
  actionLabel?: string;
  onAction?: () => void;
}

export function MessageState({ emoji, title, message, actionLabel, onAction }: MessageStateProps) {
  const { colors } = useTheme();
  const icons: Record<string, React.ComponentProps<typeof Ionicons>['name']> = {
    '⚠️': 'alert-circle-outline', '🔍': 'search-outline', '🎤': 'mic-outline',
    '🎟️': 'ticket-outline', '👥': 'people-outline', '🗺️': 'map-outline', '👍': 'shield-checkmark-outline',
  };

  return (
    <View style={styles.container}>
      {/* Circular icon background with subtle depth ring */}
      <View
        style={[
          styles.iconCircle,
          {
            backgroundColor: colors.accentSubtle,
            borderColor: colors.accentBorder30,
          },
        ]}
      >
        <Ionicons name={icons[emoji] ?? 'information-circle-outline'} size={32} color={colors.accent} />
      </View>

      <View style={{ height: Gap.md }} />

      <Text style={[styles.title, { color: colors.onSurface, fontFamily: Fonts.display }]}>
        {title}
      </Text>

      {!!message && (
        <>
          <View style={{ height: Gap.sm }} />
          <Text style={[styles.message, { color: colors.onSurfaceVariant, fontFamily: Fonts.body }]}>
            {message}
          </Text>
        </>
      )}

      {!!actionLabel && !!onAction && (
        <>
          <View style={{ height: Gap.lg }} />
          <Button label={actionLabel} onPress={onAction} />
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: Gap.lg,
    paddingVertical: Gap.xl,
    width: '100%',
    maxWidth: 480,
    alignSelf: 'center',
  },
  iconCircle: {
    width: 80,
    height: 80,
    borderRadius: 40,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  title: {
    ...Typography.title,
    fontWeight: '600',
    textAlign: 'center',
    lineHeight: 26,
  },
  message: {
    ...Typography.body,
    textAlign: 'center',
  },
});
