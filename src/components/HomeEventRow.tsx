import { memo } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { formatDistance, formatEventTime, formatWhen, spotsLeftLabel } from '@/lib/format';
import { Fonts, Gap, Radius, Typography, useTheme } from '@/lib/theme';
import { categoryPhotos } from '@/lib/categoryPhotos';
import type { EventView } from '@/types/event';

export const HomeEventRow = memo(function HomeEventRow({ event, onOpen, showDate = false }: {
  event: EventView;
  showDate?: boolean;
  onOpen: (id: string) => void;
}) {
  const { colors } = useTheme();
  const cancelled = event.status === 'cancelled';
  const availability = event.joinedByMe && !cancelled ? 'Going' : spotsLeftLabel(event);
  const venue = event.locationName + (event.distanceKm == null ? '' : ` · ${formatDistance(event.distanceKm)}`);
  return <Pressable onPress={() => onOpen(event.id)} accessibilityRole="button"
    accessibilityLabel={`${formatWhen(event.startsAt)}. ${event.title}. Hosted by ${event.hostName}. ${venue}. ${availability}.`}
    style={({ pressed }) => [styles.card, { backgroundColor: colors.card, borderColor: colors.cardBorder, opacity: pressed ? 0.8 : 1 }]}>
    <View style={styles.details}>
      <Text style={[styles.time, { color: colors.accentDark }]}>{showDate ? formatWhen(event.startsAt) : formatEventTime(event.startsAt)}</Text>
      <Text style={[styles.title, cancelled && styles.cancelledTitle, { color: colors.onSurface }]}>{event.title}</Text>
      <View style={styles.meta}>
        <Ionicons name="person-outline" size={14} style={styles.metaIcon} color={colors.onSurfaceVariant} />
        <Text numberOfLines={1} style={[styles.metaText, { color: colors.onSurfaceVariant }]}>{event.hostName}</Text>
      </View>
      <View style={styles.meta}>
        <Ionicons name="location-outline" size={14} style={styles.metaIcon} color={colors.onSurfaceVariant} />
        <Text numberOfLines={2} style={[styles.metaText, { color: colors.onSurfaceVariant }]}>{venue}</Text>
      </View>
      <Text style={[styles.time, { color: colors.onSurfaceVariant }]}>{availability}</Text>
    </View>
    <Image accessible={false} source={categoryPhotos[event.category]} resizeMode="cover" style={styles.photo} />
  </Pressable>;
});

const styles = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', padding: Gap.control, gap: Gap.control, borderRadius: Radius.md, borderWidth: StyleSheet.hairlineWidth },
  details: { flex: 1, gap: Gap.xs },
  photo: { width: '27%', maxWidth: 112, aspectRatio: 1, borderRadius: Radius.sm },
  time: { ...Typography.caption, fontFamily: Fonts.bodySemiBold },
  cancelledTitle: { textDecorationLine: 'line-through' },
  title: { ...Typography.title, fontFamily: Fonts.display, marginBottom: Gap.xs },
  meta: { flexDirection: 'row', gap: Gap.xs, alignItems: 'flex-start' },
  metaIcon: { lineHeight: Typography.metadata.lineHeight, includeFontPadding: false },
  metaText: { flex: 1, ...Typography.metadata, fontFamily: Fonts.body },
});
