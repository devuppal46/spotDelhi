import { useSafeAreaInsets } from 'react-native-safe-area-context';
/**
 * SafetyTipsCard — shown once on the first Join and the first Post.
 *
 * Persisted via AsyncStorage keys:
 *   spot_safety_join_shown  — set after acknowledging join tips
 *   spot_safety_post_shown  — set after acknowledging post tips
 *
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { Button } from '@/components/Button';
import { Fonts, Gap, Radius, useTheme } from '@/lib/theme';

// ─── Storage keys ─────────────────────────────────────────────────────────────

const KEYS = {
  join: 'spot_safety_join_shown',
  post: 'spot_safety_post_shown',
} as const;

// ─── Hook: should we show? ────────────────────────────────────────────────────

/**
 * Call before the first join / post mutation.
 * Returns true until the user explicitly acknowledges the tips.
 */
export async function checkShowSafetyTips(
  context: 'join' | 'post',
): Promise<boolean> {
  const key = KEYS[context];
  try {
    const already = await AsyncStorage.getItem(key);
    if (already) return false;
  } catch {
    // If persistence fails, still show the tips and allow joining/posting.
  }
  return true;
}

export async function acknowledgeSafetyTips(context: 'join' | 'post'): Promise<void> {
  try {
    await AsyncStorage.setItem(KEYS[context], '1');
  } catch {
    // Storage failure must not block the action; show the tips again next time.
  }
}

// ─── Tips content ─────────────────────────────────────────────────────────────

const TIPS = [
  { emoji: '🏙️', text: 'Meet in public places like cafés, parks, or libraries.' },
  { emoji: '📲', text: "Tell a friend where you're going and who you'll be with." },
  { emoji: '🤝', text: 'Trust your gut — leave if something feels off.' },
  { emoji: '🚩', text: 'Report anything unsafe using the overflow menu on any event.' },
];

// ─── Component ────────────────────────────────────────────────────────────────

interface SafetyTipsCardProps {
  visible: boolean;
  onDismiss: () => void;
  onCancel: () => void;
}

export function SafetyTipsCard({ visible, onDismiss, onCancel }: SafetyTipsCardProps) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onCancel}
      statusBarTranslucent
    >
      <View style={[styles.backdrop, { backgroundColor: colors.overlay }]}>
        <View style={[styles.sheet, { backgroundColor: colors.card, paddingBottom: Gap.lg + insets.bottom }]}>
          {/* Header */}
          <Text style={[styles.heading, { color: colors.onSurface, fontFamily: Fonts.display }]}>
            Good company starts with care
          </Text>
          <Text
            style={[styles.subtitle, { color: colors.onSurfaceVariant, fontFamily: Fonts.body }]}
          >
            Spot is about meeting people in person. A few reminders:
          </Text>

          <ScrollView
            style={styles.tipsScroll}
            contentContainerStyle={styles.tipsContent}
            showsVerticalScrollIndicator={false}
          >
            {TIPS.map((tip, i) => (
              <View key={i} style={styles.tipRow}>
                <Text style={styles.tipEmoji}>{tip.emoji}</Text>
                <Text
                  style={[
                    styles.tipText,
                    { color: colors.onSurface, fontFamily: Fonts.body },
                  ]}
                >
                  {tip.text}
                </Text>
              </View>
            ))}
          </ScrollView>

          <View style={styles.actions}>
            <Button label="Got it, let's go!" onPress={onDismiss} />
            <Button label="Cancel" variant="secondary" onPress={onCancel} />
          </View>
        </View>
      </View>
    </Modal>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  sheet: {
    maxHeight: '90%',
    maxWidth: 600,
    width: '100%',
    alignSelf: 'center',
    borderTopLeftRadius: Radius.lg,
    borderTopRightRadius: Radius.lg,
    padding: Gap.lg,
    paddingBottom: Gap.xl,
  },
  heading: {
    fontSize: 22,
    fontWeight: '600',
    lineHeight: 28,
    marginBottom: Gap.sm,
  },
  subtitle: {
    fontSize: 14,
    lineHeight: 20,
    marginBottom: Gap.md,
  },
  tipsScroll: {
    maxHeight: 220,
  },
  tipsContent: {
    gap: Gap.md,
    paddingBottom: Gap.sm,
  },
  tipRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Gap.sm,
  },
  tipEmoji: {
    fontSize: 20,
    lineHeight: 26,
    width: 28,
  },
  tipText: {
    flex: 1,
    fontSize: 14,
    lineHeight: 21,
  },
  actions: { marginTop: Gap.lg, gap: Gap.sm },
});
