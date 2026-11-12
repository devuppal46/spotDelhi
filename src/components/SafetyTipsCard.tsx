import { useSafeAreaInsets } from 'react-native-safe-area-context';
/**
 * SafetyTipsCard — shown once on the first Join and the first Post.
 *
 * Persisted via AsyncStorage keys:
 *   spot_safety_join_shown  — set after first join
 *   spot_safety_post_shown  — set after first post
 *
 * Usage:
 *   <SafetyTipsCard context="join" onDismiss={...} />
 *   <SafetyTipsCard context="post" onDismiss={...} />
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { ButtonHeight, Fonts, Gap, Radius, useTheme } from '@/lib/theme';

// ─── Storage keys ─────────────────────────────────────────────────────────────

const KEYS = {
  join: 'spot_safety_join_shown',
  post: 'spot_safety_post_shown',
} as const;

// ─── Hook: should we show? ────────────────────────────────────────────────────

/**
 * Call before the first join / post mutation.
 * Returns true if the card should be shown, and marks it as shown.
 */
export async function checkShowSafetyTips(
  context: 'join' | 'post',
): Promise<boolean> {
  const key = KEYS[context];
  try {
    const already = await AsyncStorage.getItem(key);
    if (already) return false;
    await AsyncStorage.setItem(key, '1');
  } catch {
    // If persistence fails, still show the tips and allow joining/posting.
  }
  return true;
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
}

export function SafetyTipsCard({ visible, onDismiss }: SafetyTipsCardProps) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onDismiss}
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

          {/* Got it */}
          <Pressable
            onPress={onDismiss}
            style={({ pressed }) => [
              styles.btn,
              { backgroundColor: colors.accent, opacity: pressed ? 0.8 : 1 },
            ]}
            accessibilityRole="button"
            accessibilityLabel="Got it"
          >
            <Text style={[styles.btnText, { color: colors.onAccent, fontFamily: Fonts.bodySemiBold }]}>
              Got it, let's go!
            </Text>
          </Pressable>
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
  btn: {
    marginTop: Gap.lg,
    minHeight: ButtonHeight,
    paddingVertical: Gap.control,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnText: {
    fontSize: 16,
    lineHeight: 22,
    fontWeight: '600',
  },
});

