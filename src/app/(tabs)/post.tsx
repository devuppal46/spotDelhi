import { Chip } from 'react-native-paper';
import { ScreenHeading } from '@/components/ScreenHeading';
import { Button } from '@/components/Button';
import { FormInput as TextInput } from '@/components/FormInput';
/** Event creation. Validation and submission follow the existing create_event contract. */

import { Ionicons } from '@expo/vector-icons';
import DateTimePicker, {
  DateTimePickerAndroid,
  type DateTimePickerEvent,
} from '@react-native-community/datetimepicker';
import { useRouter } from 'expo-router';
import React, { useRef, useState } from 'react';
import {
  Image,
  KeyboardAvoidingView,
  TextInput as NativeInput,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useCreateEvent } from '@/hooks/useEvents';
import { categoryPhotos } from '@/lib/categoryPhotos';
import { ALL_CATEGORIES, CATEGORY_META, type EventCategory } from '@/lib/categories';
import { formatWhenLong, friendlyError } from '@/lib/format';
import { setPickedLocation, usePickedLocation } from '@/lib/pickedLocation';
import { ButtonHeight, Fonts, Gap, Radius, Typography, useTheme, type SpotColors } from '@/lib/theme';
import { showToast } from '@/lib/toast';
import { SafetyTipsCard, checkShowSafetyTips, acknowledgeSafetyTips } from '@/components/SafetyTipsCard';

// ─── Rules (mirror create_event) ──────────────────────────────────────────────

const TITLE_MAX = 80;
const DESC_MAX = 2000;
const CAP_MIN = 2;
const CAP_MAX = 500;
const CAP_DEFAULT = 10;
const IST_TZ = 'Asia/Kolkata';

const MSG = {
  title: 'Title must be 1–80 characters.',
  description: 'Description is too long.',
  location: 'Add a place name (up to 120 characters).',
  capacity: 'Capacity must be between 2 and 500.',
  past: 'The event must start in the future.',
  category: 'Pick a category.',
  date: 'Pick a date and time.',
} as const;

type FieldErrors = Partial<Record<'title' | 'description' | 'category' | 'startsAt' | 'capacity' | 'location', string>>;

interface FormState {
  title: string;
  description: string;
  category: EventCategory | null;
  startsAt: Date | null;
  capacityText: string;
}

const EMPTY_FORM: FormState = {
  title: '',
  description: '',
  category: null,
  startsAt: null,
  capacityText: String(CAP_DEFAULT),
};

function defaultStart(): Date {
  const d = new Date(Date.now() + 60 * 60 * 1000);
  d.setMinutes(0, 0, 0);
  return d;
}

// ─── Screen ───────────────────────────────────────────────────────────────────

export default function PostScreen() {
  const { colors, dark } = useTheme();
  const router = useRouter();
  const location = usePickedLocation();
  const create = useCreateEvent();

  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [expanded, setExpanded] = useState<'description' | 'category' | 'capacity' | null>(null);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [iosPickerOpen, setIosPickerOpen] = useState(false);
  const [safetyVisible, setSafetyVisible] = useState(false);
  const submittingRef = useRef(false);
  const pendingSafety = useRef(false);

  const update = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm((f) => ({ ...f, [key]: value }));
    setSubmitError(null);
    const errKey = key === 'capacityText' ? 'capacity' : key;
    setErrors((e) => ({ ...e, [errKey]: undefined }));
  };

  const capacity = Number.parseInt(form.capacityText, 10);

  // ─── Date / time ───────────────────────────────────────────────────────────

  const openPicker = () => {
    const initial = form.startsAt ?? defaultStart();
    if (Platform.OS === 'android') {
      DateTimePickerAndroid.open({
        value: initial,
        mode: 'date',
        minimumDate: new Date(),
        timeZoneName: IST_TZ,
        onChange: (event: DateTimePickerEvent, date?: Date) => {
          if (event.type !== 'set' || !date) return;
          DateTimePickerAndroid.open({
            value: date,
            mode: 'time',
            is24Hour: false,
            timeZoneName: IST_TZ,
            onChange: (e2: DateTimePickerEvent, dateTime?: Date) => {
              if (e2.type !== 'set' || !dateTime) return;
              update('startsAt', dateTime);
            },
          });
        },
      });
    } else {
      if (!form.startsAt) update('startsAt', initial);
      setIosPickerOpen((o) => !o);
    }
  };

  // ─── Validation ────────────────────────────────────────────────────

  const validate = (): FieldErrors => {
    const e: FieldErrors = {};
    const title = form.title.trim();
    if (title.length < 1 || title.length > TITLE_MAX) e.title = MSG.title;
    if (form.description.trim().length > DESC_MAX) e.description = MSG.description;
    if (!form.category) e.category = MSG.category;
    if (!form.startsAt) e.startsAt = MSG.date;
    else if (form.startsAt.getTime() <= Date.now()) e.startsAt = MSG.past;
    if (!Number.isInteger(capacity) || capacity < CAP_MIN || capacity > CAP_MAX) e.capacity = MSG.capacity;
    const locName = location?.name.trim() ?? '';
    if (!location || locName.length < 1 || locName.length > 120) e.location = MSG.location;
    return e;
  };

  const doCreate = async () => {
    if (!location || !form.category || !form.startsAt) {
      submittingRef.current = false;
      return;
    }
    try {
      const created = await create.mutateAsync({
        title: form.title.trim(),
        description: form.description.trim(),
        category: form.category,
        startsAt: form.startsAt.toISOString(),
        lat: location.lat,
        lng: location.lng,
        locationName: location.name.trim(),
        capacity,
      });
      setForm(EMPTY_FORM);
      setExpanded(null);
      setErrors({});
      setIosPickerOpen(false);
      setPickedLocation(null);
      showToast('Event posted 🎉');
      router.push({ pathname: '/event/[id]', params: { id: created.id } });
    } catch (err) {
      setSubmitError(friendlyError(err));
    } finally {
      submittingRef.current = false;
    }
  };

  const handleSubmit = async () => {
    if (submittingRef.current || create.isPending) return;
    const e = validate();
    setErrors(e);
    if (e.category) setExpanded('category');
    else if (e.capacity) setExpanded('capacity');
    setSubmitError(null);
    if (Object.values(e).some(Boolean) || !location || !form.category || !form.startsAt) return;

    submittingRef.current = true;
    const shouldShow = await checkShowSafetyTips('post');
    if (shouldShow) {
      pendingSafety.current = true;
      setSafetyVisible(true);
      return;
    }

    await doCreate();
  };

  const handleSafetyDismiss = async () => {
    if (!pendingSafety.current) return;
    pendingSafety.current = false;
    setSafetyVisible(false);
    await acknowledgeSafetyTips('post');
    await doCreate();
  };

  // ─── Capacity stepper ──────────────────────────────────────────────────────

  const stepCapacity = (delta: number) => {
    const base = Number.isInteger(capacity) ? capacity : CAP_DEFAULT;
    const next = Math.min(CAP_MAX, Math.max(CAP_MIN, base + delta));
    update('capacityText', String(next));
  };

  const busy = create.isPending;

  // ─── Render ────────────────────────────────────────────────────────────────

  return (
    <SafeAreaView edges={['top']} style={[styles.safe, { backgroundColor: colors.surface }]}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.flex}
      >
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <ScreenHeading title="Create an event" />
          <View style={styles.formSection}>
            <Pressable disabled={busy} accessibilityRole="button"
              accessibilityLabel={form.category ? `Change category: ${CATEGORY_META[form.category].label}` : 'Choose event category'}
              accessibilityState={{ expanded: expanded === 'category', disabled: busy }}
              onPress={() => setExpanded(expanded === 'category' ? null : 'category')}
              style={[styles.cover, { backgroundColor: colors.skeleton, borderColor: errors.category ? colors.error : colors.cardBorder }]}>
              <Image accessible={false} resizeMode="cover" source={categoryPhotos[form.category ?? 'other']} style={styles.coverImage} />
              <View style={[styles.coverAction, { backgroundColor: colors.card }]}>
                <Ionicons name={form.category ? CATEGORY_META[form.category].icon : 'images-outline'} size={16} color={colors.accent} />
                <Text style={[styles.coverLabel, { color: colors.onSurface }]}>{form.category ? CATEGORY_META[form.category].label : 'Choose category'}</Text>
                <Ionicons name={expanded === 'category' ? 'chevron-up' : 'chevron-down'} size={14} color={colors.onSurfaceVariant} />
              </View>
            </Pressable>
            {expanded === 'category' && <View style={styles.chips}>
              {ALL_CATEGORIES.map((cat) => {
                const selected = form.category === cat;
                const meta = CATEGORY_META[cat];
                return (
                  <Chip key={cat} selected={selected} disabled={busy} mode="outlined"
                    onPress={() => { update('category', cat); setExpanded(null); }} accessibilityState={{ selected, disabled: busy }}
                    icon={({ size, color }) => <Ionicons name={meta.icon} size={size} color={color} />}
                    style={{ minHeight: 48, justifyContent: 'center', backgroundColor: selected ? colors.accentSubtle : colors.card,
                      borderColor: errors.category ? colors.error : colors.outlineVariant }}
                    textStyle={{ fontFamily: Fonts.bodyMedium }}>{meta.label}</Chip>
                );
              })}
            </View>}
            <FieldError colors={colors} message={errors.category} />
            <View>
              <FieldLabel colors={colors} label="Event name" counter={`${form.title.length}/${TITLE_MAX}`} />
              <NativeInput value={form.title} onChangeText={text => update('title', text)}
                editable={!busy} accessibilityLabel="Event name" maxLength={TITLE_MAX}
                placeholder="Name your event" placeholderTextColor={colors.onSurfaceVariant}
                multiline textAlignVertical="top" underlineColorAndroid="transparent"
                style={[styles.nameInput, { color: colors.onSurface, borderBottomColor: errors.title ? colors.error : colors.outlineVariant }]} />
            </View>
            <FieldError colors={colors} message={errors.title} />
            <Text accessibilityRole="header" style={[styles.sectionTitle, { color: colors.onSurface }]}>When and where</Text>
            <RowButton
              colors={colors}
              icon="calendar-outline"
              text={form.startsAt ? `${formatWhenLong(form.startsAt.toISOString())} IST` : 'Start date and time · IST'}
              placeholder={!form.startsAt}
              hasError={!!errors.startsAt}
              disabled={busy}
              onPress={openPicker}
              accessibilityLabel="Pick date and time"
            />
            {Platform.OS === 'ios' && iosPickerOpen && form.startsAt && (
              <DateTimePicker
                value={form.startsAt}
                mode="datetime"
                display="inline"
                minimumDate={new Date()}
                timeZoneName={IST_TZ}
                themeVariant={dark ? 'dark' : 'light'}
                accentColor={colors.accent}
                onChange={(_e, d) => d && update('startsAt', d)}
              />
            )}
            <FieldError colors={colors} message={errors.startsAt} />
            {/* ── Location ── */}
            <RowButton
              colors={colors}
              icon="location-outline"
              text={location ? location.name : 'Choose location'}
              placeholder={!location}
              hasError={!!errors.location}
              disabled={busy}
              onPress={() => {
                setErrors((e) => ({ ...e, location: undefined }));
                router.push('/location-picker');
              }}
              accessibilityLabel="Choose location"
            />
            <FieldError colors={colors} message={errors.location} />
            <Text accessibilityRole="header" style={[styles.sectionTitle, { color: colors.onSurface }]}>Event details</Text>
            <RowButton colors={colors} icon="document-text-outline" text={form.description.trim() || 'Add description'}
              placeholder={!form.description.trim()} hasError={!!errors.description} disabled={busy}
              expanded={expanded === 'description'} onPress={() => setExpanded(expanded === 'description' ? null : 'description')}
              accessibilityLabel="Description" />
            {expanded === 'description' && <View>
              <FieldLabel
                colors={colors}
                label="Description (optional)"
                counter={`${form.description.length}/${DESC_MAX}`}
              />
              <TextInput
                autoFocus
                value={form.description}
                onChangeText={(t) => update('description', t)}
                maxLength={DESC_MAX}
                multiline
                textAlignVertical="top"
                placeholder="What will you do? Anything people should bring?"
                placeholderTextColor={colors.onSurfaceVariant}
                editable={!busy}
                invalid={!!errors.description}
                style={[inputStyle(colors, !!errors.description), styles.multiline]}
                accessibilityLabel="Description"
              />
            </View>}
            <FieldError colors={colors} message={errors.description} />
            {/* ── Capacity ── */}
            <RowButton colors={colors} icon="people-outline" text={`Capacity · ${form.capacityText || '0'} spots`}
              placeholder={false} hasError={!!errors.capacity} disabled={busy}
              expanded={expanded === 'capacity'} onPress={() => setExpanded(expanded === 'capacity' ? null : 'capacity')}
              accessibilityLabel="Edit capacity" />
            {expanded === 'capacity' && <View style={styles.stepperRow}>
              <StepButton colors={colors} label="−" disabled={busy || capacity <= CAP_MIN} onPress={() => stepCapacity(-1)} />
              <TextInput
                value={form.capacityText}
                onChangeText={(t) => update('capacityText', t.replace(/\D/g, ''))}
                keyboardType="number-pad"
                maxLength={3}
                editable={!busy}
                invalid={!!errors.capacity}
                style={[inputStyle(colors, !!errors.capacity), styles.capacityInput]}
                accessibilityLabel="Capacity"
              />
              <StepButton colors={colors} label="+" disabled={busy || capacity >= CAP_MAX} onPress={() => stepCapacity(1)} />
              <Text style={[styles.hint, { color: colors.onSurfaceVariant, fontFamily: Fonts.body }]}>
                spots for attendees ({CAP_MIN}–{CAP_MAX})
              </Text>
            </View>}
            <FieldError colors={colors} message={errors.capacity} />
          </View>
          {!!submitError && (
            <Text style={[styles.submitError, { color: colors.error, fontFamily: Fonts.body }]}>
              {submitError}
            </Text>
          )}
          <Button label="Create event" onPress={handleSubmit} busy={busy} icon="add-circle-outline" />
          <Text style={[styles.publishHint, { color: colors.onSurfaceVariant }]}>Your event will be visible to people nearby.</Text>
        </ScrollView>
      </KeyboardAvoidingView>
      <SafetyTipsCard visible={safetyVisible} onDismiss={handleSafetyDismiss} onCancel={() => {
        if (!pendingSafety.current) return;
        pendingSafety.current = false;
        submittingRef.current = false;
        setSafetyVisible(false);
      }} />
    </SafeAreaView>
  );
}

// ─── Small pieces ─────────────────────────────────────────────────────────────

function inputStyle(colors: SpotColors, hasError: boolean) {
  return {
    backgroundColor: colors.card,
    borderColor: hasError ? colors.error : colors.cardBorder,
    color: colors.onSurface,
    fontFamily: Fonts.body,
  };
}

function FieldLabel({ colors, label, counter }: { colors: SpotColors; label: string; counter?: string }) {
  return (
    <View style={styles.labelRow}>
      <Text style={[styles.label, { color: colors.onSurfaceVariant, fontFamily: Fonts.bodySemiBold }]}>
        {label}
      </Text>
      {!!counter && (
        <Text style={[styles.counter, { color: colors.onSurfaceVariant, fontFamily: Fonts.body }]}>{counter}</Text>
      )}
    </View>
  );
}

function FieldError({ colors, message }: { colors: SpotColors; message?: string }) {
  if (!message) return null;
  return <Text accessibilityLiveRegion="polite" style={[styles.fieldError, { color: colors.error, fontFamily: Fonts.body }]}>{message}</Text>;
}

function RowButton({
  colors, icon, text, placeholder, hasError, disabled, onPress, accessibilityLabel, expanded,
}: {
  colors: SpotColors;
  icon: React.ComponentProps<typeof Ionicons>['name'];
  text: string;
  expanded?: boolean;
  placeholder: boolean;
  hasError: boolean;
  disabled: boolean;
  onPress: () => void;
  accessibilityLabel: string;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      android_ripple={{ color: colors.ripple, borderless: false }}
      style={({ pressed }) => [
        styles.rowBtn,
        {
          backgroundColor: colors.card,
          borderColor: hasError ? colors.error : colors.cardBorder,
        },
        pressed && styles.iosBtnPressed,
      ]}
      accessibilityRole="button"
      accessibilityState={{ expanded, disabled }}
      accessibilityLabel={accessibilityLabel + (placeholder ? '' : `, ${text}`)}
    >
      <Ionicons name={icon} size={20} color={colors.accent} />
      <Text numberOfLines={expanded !== undefined ? 1 : undefined}
        style={[
          styles.rowText,
          {
            color: placeholder ? colors.onSurfaceVariant : colors.onSurface,
            fontFamily: placeholder ? Fonts.body : Fonts.bodyMedium,
          },
        ]}
      >
        {text}
      </Text>
      <Ionicons name={expanded === undefined ? 'chevron-forward' : expanded ? 'chevron-up' : 'chevron-down'}
        size={16} color={colors.onSurfaceVariant} />
    </Pressable>
  );
}

function StepButton({
  colors, label, disabled, onPress,
}: { colors: SpotColors; label: string; disabled: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      android_ripple={{ color: colors.ripple, borderless: false }}
      style={({ pressed }) => [
        styles.stepBtn,
        {
          borderColor: colors.cardBorder,
          backgroundColor: colors.card,
          opacity: disabled ? 0.4 : 1,
        },
        pressed && styles.iosBtnPressed,
      ]}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      accessibilityLabel={label === '+' ? 'Increase capacity' : 'Decrease capacity'}
    >
      <Text style={[styles.stepText, { color: colors.accent, fontFamily: Fonts.bodySemiBold }]}>{label}</Text>
    </Pressable>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  formSection: { gap: Gap.sm, marginBottom: Gap.md },
  sectionTitle: { ...Typography.title, fontFamily: Fonts.bodySemiBold, marginTop: Gap.control },
  cover: { width: '100%', aspectRatio: 2.8, minHeight: 112, maxHeight: 176, overflow: 'hidden',
    borderRadius: Radius.lg, borderWidth: StyleSheet.hairlineWidth, justifyContent: 'flex-end', alignItems: 'flex-start', padding: Gap.control },
  coverImage: { ...StyleSheet.absoluteFill, width: '100%', height: '100%' },
  coverAction: { flexDirection: 'row', alignItems: 'center', gap: Gap.xs, borderRadius: Radius.full, paddingVertical: Gap.xs, paddingHorizontal: Gap.control },
  coverLabel: { ...Typography.label, fontFamily: Fonts.bodySemiBold },
  nameInput: { ...Typography.heading, fontFamily: Fonts.display, minHeight: ButtonHeight, paddingVertical: Gap.sm, borderBottomWidth: 1 },
  publishHint: { fontFamily: Fonts.body, ...Typography.caption, textAlign: 'center', marginTop: Gap.control },
  safe: { flex: 1 },
  flex: { flex: 1 },
  scroll: {
    paddingHorizontal: Gap.page,
    paddingBottom: Gap.md,
    width: '100%',
    maxWidth: 640,
    alignSelf: 'center',
  },
  labelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    flexWrap: 'wrap',
    marginTop: Gap.control,
    marginBottom: Gap.xs + 2,
  },
  label: {
    ...Typography.label,
  },
  counter: { ...Typography.caption },
  multiline: {
    minHeight: 110,
    borderWidth: 1,
    borderRadius: Radius.md,
    paddingHorizontal: Gap.page,
    paddingTop: Gap.sm + 4,
    paddingBottom: Gap.sm + 4,
    ...Typography.label,
  },
  fieldError: { ...Typography.metadata, marginTop: Gap.xs },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Gap.sm },
  rowBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Gap.sm,
    minHeight: ButtonHeight,
    paddingVertical: Gap.control,
    borderWidth: 1,
    borderRadius: Radius.md,
    paddingHorizontal: Gap.page,
    overflow: 'hidden',
  },
  rowText: { flex: 1, ...Typography.label },
  stepperRow: { flexWrap: 'wrap', flexDirection: 'row', alignItems: 'center', gap: Gap.sm },
  stepBtn: {
    width: 48,
    minHeight: 48,
    borderRadius: Radius.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  stepText: { ...Typography.title },
  capacityInput: {
    width: 72,
    minHeight: 52,
    borderWidth: 1,
    borderRadius: Radius.md,
    textAlign: 'center',
    ...Typography.body,
  },
  hint: { flex: 1, minWidth: 120, ...Typography.caption },
  submitError: { ...Typography.label, textAlign: 'center', marginBottom: Gap.sm },
  iosBtnPressed: {
    transform: [{ scale: 0.98 }],
    opacity: 0.9,
  },
});
