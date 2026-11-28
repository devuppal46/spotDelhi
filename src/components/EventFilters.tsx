import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Chip, IconButton, RadioButton } from 'react-native-paper';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from '@/components/Button';
import { ALL_CATEGORIES, CATEGORY_META, type EventCategory } from '@/lib/categories';
import type { DateFilter } from '@/lib/format';
import { Fonts, Gap, Radius, Typography, useTheme } from '@/lib/theme';

interface Props {
  category: EventCategory | null;
  date: DateFilter;
  onApply: (category: EventCategory | null, date: DateFilter) => void;
  onDismiss: () => void;
}

/** Mount only while open: dismiss discards the draft; Apply changes both filters together. */
export function EventFilters({ category, date, onApply, onDismiss }: Props) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [draftCategory, setDraftCategory] = useState(category);
  const [draftDate, setDraftDate] = useState(date);
  return <Modal transparent visible animationType="slide" onRequestClose={onDismiss}>
    <View style={[styles.overlay, { backgroundColor: colors.overlay, paddingTop: insets.top + Gap.lg }]}>
      <Pressable style={StyleSheet.absoluteFill} onPress={onDismiss}
        accessibilityRole="button" accessibilityLabel="Close filters without applying" />
      <View accessibilityViewIsModal style={[styles.sheet, { backgroundColor: colors.card, paddingBottom: insets.bottom + Gap.md }]}>
        <View style={styles.header}>
          <View style={styles.heading}>
            <Text accessibilityRole="header" style={[styles.title, { color: colors.onSurface }]}>Find your kind of plan</Text>
            <Text style={[styles.caption, { color: colors.onSurfaceVariant }]}>Events within 20 km of your browse location</Text>
          </View>
          <IconButton icon="close" accessibilityLabel="Close filters" onPress={onDismiss} />
        </View>
        <ScrollView style={styles.scroll} contentContainerStyle={styles.body}>
          <Text accessibilityRole="header" style={[styles.label, { color: colors.onSurface }]}>What are you into?</Text>
          <View style={styles.categories}>
            {([null, ...ALL_CATEGORIES] as const).map(value => <Chip key={value ?? 'all'}
              mode="outlined" selected={draftCategory === value}
              accessibilityLabel={value ? CATEGORY_META[value].label : 'All categories'}
              accessibilityState={{ selected: draftCategory === value }}
              onPress={() => setDraftCategory(value)}
              style={[styles.chip, { backgroundColor: draftCategory === value ? colors.skeletonHighlight : colors.card }]}
              textStyle={styles.chipText}>
              {value ? CATEGORY_META[value].label : 'All categories'}
            </Chip>)}
          </View>
          <Text accessibilityRole="header" style={[styles.label, { color: colors.onSurface }]}>When works for you?</Text>
          <RadioButton.Group value={draftDate} onValueChange={value => setDraftDate(value as DateFilter)}>
            <RadioButton.Item label="Anytime" value="anytime" labelStyle={styles.radioLabel} />
            <RadioButton.Item label="Today" value="today" labelStyle={styles.radioLabel} />
            <RadioButton.Item label="This weekend" value="weekend" labelStyle={styles.radioLabel} />
          </RadioButton.Group>
        </ScrollView>
        <View style={[styles.actions, { borderTopColor: colors.cardBorder }]}>
          <Button label="Reset" variant="secondary" onPress={() => { setDraftCategory(null); setDraftDate('anytime'); }} style={styles.reset} />
          <Button label="Show events" onPress={() => onApply(draftCategory, draftDate)} style={styles.apply} />
        </View>
      </View>
    </View>
  </Modal>;
}
const styles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'flex-end' },
  sheet: { maxHeight: '90%', maxWidth: 600, width: '100%', alignSelf: 'center', borderTopLeftRadius: Radius.lg, borderTopRightRadius: Radius.lg },
  header: { paddingLeft: Gap.lg, paddingTop: Gap.md, paddingBottom: Gap.sm, paddingRight: Gap.sm, flexDirection: 'row', alignItems: 'flex-start' },
  heading: { flex: 1, paddingTop: Gap.sm },
  title: { ...Typography.title, fontFamily: Fonts.display },
  caption: { ...Typography.caption, fontFamily: Fonts.body, marginTop: Gap.xs },
  scroll: { flexShrink: 1 },
  body: { paddingHorizontal: Gap.lg, paddingBottom: Gap.md },
  label: { ...Typography.body, fontFamily: Fonts.bodySemiBold, marginTop: Gap.lg, marginBottom: Gap.control },
  categories: { flexDirection: 'row', flexWrap: 'wrap', gap: Gap.sm },
  chip: { minHeight: 48, justifyContent: 'center', borderRadius: Radius.md },
  chipText: { fontFamily: Fonts.bodyMedium },
  radioLabel: { fontFamily: Fonts.body, textAlign: 'left' },
  actions: { flexDirection: 'row', gap: Gap.control, padding: Gap.md, borderTopWidth: StyleSheet.hairlineWidth },
  reset: { flex: 1 }, apply: { flex: 2 },
});
