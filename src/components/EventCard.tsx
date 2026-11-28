/** Editorial event card: strong date column, readable title, quiet metadata. */
import { Ionicons } from '@expo/vector-icons';
import { memo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Card } from 'react-native-paper';
import { CATEGORY_META } from '@/lib/categories';
import { formatDistance, formatWhen, spotsLeftLabel } from '@/lib/format';
import { Fonts, Gap, Radius, Typography, useTheme } from '@/lib/theme';
import type { EventView } from '@/types/event';

interface EventCardProps {
  view: EventView;
  onPress?: () => void;
  onOpenEvent?: (id: string) => void;
}

export const EventCard = memo(function EventCard({ view, onPress, onOpenEvent }: EventCardProps) {
  const { colors } = useTheme();
  const cancelled = view.status === 'cancelled';
  const joined = view.joinedByMe && !cancelled;
  const meta = CATEGORY_META[view.category];
  const spots = spotsLeftLabel(view);
  const date = new Date(view.startsAt);
  const datePart = (options: Intl.DateTimeFormatOptions) => date.toLocaleDateString('en-GB', { ...options, timeZone: 'Asia/Kolkata' });
  return <Card mode="contained" onPress={onOpenEvent ? () => onOpenEvent(view.id) : onPress}
    accessibilityRole="button" accessibilityHint="Open event details"
    accessibilityLabel={`${view.title}. ${formatWhen(view.startsAt)}. ${view.locationName}. ${spots}${joined ? '. You are going.' : ''}`}
    style={[styles.card, { backgroundColor: colors.card, borderColor: joined ? colors.accent : colors.cardBorder }, cancelled && styles.cancelled]}>
    <View style={styles.content}>
      <View style={[styles.date, { borderRightColor: colors.cardBorder }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Text style={[styles.dayName, { color: colors.onSurfaceVariant }]}>{datePart({ weekday: 'short' })}</Text>
        <Text style={[styles.day, { color: colors.accent }]}>{datePart({ day: '2-digit' })}</Text>
        <Text style={[styles.month, { color: colors.onSurfaceVariant }]}>{datePart({ month: 'short' })}</Text>
      </View>
      <View style={styles.summary}>
        <Text style={[styles.category, { color: colors.accent }]}>{meta.label}</Text>
        <Text numberOfLines={3} style={[styles.title, { color: colors.onSurface }, cancelled && styles.cancelledTitle]}>{view.title}</Text>
        <View style={styles.meta}>
          <Ionicons name="time-outline" size={15} color={colors.onSurfaceVariant} />
          <Text style={[styles.metaText, { color: colors.onSurfaceVariant }]}>{formatWhen(view.startsAt)}</Text>
        </View>
        <View style={styles.meta}>
          <Ionicons name="location-outline" size={15} color={colors.onSurfaceVariant} />
          <Text numberOfLines={2} style={[styles.metaText, { color: colors.onSurfaceVariant }]}>
            {view.locationName}{view.distanceKm != null ? ` · ${formatDistance(view.distanceKm)}` : ''}
          </Text>
        </View>
        <View style={styles.footer}>
          <Text numberOfLines={1} style={[styles.host, { color: colors.onSurfaceVariant }]}>
            {joined ? '✓ Going' : view.hostedByMe ? 'Hosted by you' : `By ${view.hostName}`}
          </Text>
          <View style={[styles.spots, { backgroundColor: colors.skeletonHighlight }]}>
            <Text style={[styles.spotsText, { color: cancelled || view.spotsLeft === 0 ? colors.error : colors.accent }]}>{spots}</Text>
          </View>
        </View>
      </View>
    </View>
  </Card>;
});

const styles = StyleSheet.create({
  card: { borderRadius: Radius.lg, borderWidth: StyleSheet.hairlineWidth, overflow: 'hidden' },
  content: { flexDirection: 'row', paddingVertical: Gap.lg, paddingRight: Gap.md },
  date: { width: 68, paddingHorizontal: Gap.sm, alignItems: 'center', borderRightWidth: StyleSheet.hairlineWidth },
  dayName: { ...Typography.caption, fontFamily: Fonts.bodyMedium, textTransform: 'uppercase' },
  day: { fontSize: 32, lineHeight: 40, fontFamily: Fonts.display, marginVertical: Gap.xs },
  month: { ...Typography.caption, fontFamily: Fonts.bodyMedium, textTransform: 'uppercase' },
  summary: { flex: 1, minWidth: 0, paddingLeft: Gap.md },
  category: { ...Typography.caption, fontFamily: Fonts.bodySemiBold, marginBottom: Gap.xs },
  title: { ...Typography.title, fontFamily: Fonts.display, marginBottom: Gap.control },
  meta: { flexDirection: 'row', alignItems: 'flex-start', gap: Gap.xs, marginTop: Gap.xs },
  metaText: { ...Typography.caption, fontFamily: Fonts.body, flex: 1 },
  footer: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: Gap.sm, marginTop: Gap.control },
  host: { ...Typography.caption, fontFamily: Fonts.body, flexGrow: 1, flexShrink: 1 },
  spots: { paddingHorizontal: Gap.sm, paddingVertical: Gap.xs, borderRadius: Radius.full },
  spotsText: { ...Typography.caption, fontFamily: Fonts.bodySemiBold },
  cancelled: { opacity: 0.7 },
  cancelledTitle: { textDecorationLine: 'line-through' },
});
