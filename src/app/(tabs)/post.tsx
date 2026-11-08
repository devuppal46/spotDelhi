/**
 * Post tab — create an event.
 *
 * Client validation mirrors create_event in
 * supabase/migrations/20240003000000_functions.sql (same rules, same messages).
 *
 * Redesign:
 * - Non-sticky header (scrolls with form content)
 * - Clean text headings without icons/emojis
 * - 24px Fraunces header with 2px letterSpacing
 * - Field labels uppercase 12px with letterSpacing: 1
 * - Ionicons checkmark-circle-outline on submit button
 * - Tactile press feedback on buttons and chips
 * - Safe area tab bar clearance (96dp)
 */

import { Ionicons } from '@expo/vector-icons';
import DateTimePicker, {
  DateTimePickerAndroid,
  type DateTimePickerEvent,
} from '@react-native-community/datetimepicker';
import { useRouter } from 'expo-router';
import React, { useRef, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useCreateEvent } from '@/hooks/useEvents';
import { ALL_CATEGORIES, CATEGORY_META, type EventCategory } from '@/lib/categories';
import { formatWhenLong, friendlyError } from '@/lib/format';
import { setPickedLocation, usePickedLocation } from '@/lib/pickedLocation';
import { ButtonHeight, Fonts, Gap, Radius, Shadow, useTheme, type SpotColors } from '@/lib/theme';
import { showToast } from '@/lib/toast';
import { SafetyTipsCard, checkShowSafetyTips } from '@/components/SafetyTipsCard';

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
  const [errors, setErrors] = useState<FieldErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [iosPickerOpen, setIosPickerOpen] = useState(false);
  const [safetyVisible, setSafetyVisible] = useState(false);
  const submittingRef = useRef(false);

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
    if (submittingRef.current || create.isPending) return;
    if (!location || !form.category || !form.startsAt) return;

    submittingRef.current = true;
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
    setSubmitError(null);
    if (Object.values(e).some(Boolean) || !location || !form.category || !form.startsAt) return;

    const shouldShow = await checkShowSafetyTips('post');
    if (shouldShow) {
      setSafetyVisible(true);
      return;
    }

    await doCreate();
  };

  const handleSafetyDismiss = async () => {
    setSafetyVisible(false);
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
          {/* ── Non-sticky Header (scrolls with form) ── */}
          <View style={[styles.header, { borderBottomColor: colors.outlineVariant }]}>
            <Text style={[styles.headerTitle, { color: colors.onSurface, fontFamily: Fonts.display }]}>
              Post an event
            </Text>
          </View>

          {/* ── Title ── */}
          <FieldLabel colors={colors} label="Title" counter={`${form.title.length}/${TITLE_MAX}`} />
          <TextInput
            value={form.title}
            onChangeText={(t) => update('title', t)}
            maxLength={TITLE_MAX}
            placeholder="e.g. Sunday chess in Lodhi Garden"
            placeholderTextColor={colors.onSurfaceVariant}
            editable={!busy}
            style={[inputStyle(colors, !!errors.title), styles.input]}
            accessibilityLabel="Title"
          />
          <FieldError colors={colors} message={errors.title} />

          {/* ── Description ── */}
          <FieldLabel
            colors={colors}
            label="Description (optional)"
            counter={`${form.description.length}/${DESC_MAX}`}
          />
          <TextInput
            value={form.description}
            onChangeText={(t) => update('description', t)}
            maxLength={DESC_MAX}
            multiline
            textAlignVertical="top"
            placeholder="What will you do? Anything people should bring?"
            placeholderTextColor={colors.onSurfaceVariant}
            editable={!busy}
            style={[inputStyle(colors, !!errors.description), styles.multiline]}
            accessibilityLabel="Description"
          />
          <FieldError colors={colors} message={errors.description} />

          {/* ── Category ── */}
          <FieldLabel colors={colors} label="Category" />
          <View style={styles.chips}>
            {ALL_CATEGORIES.map((cat) => {
              const selected = form.category === cat;
              const meta = CATEGORY_META[cat];
              return (
                <Pressable
                  key={cat}
                  onPress={() => update('category', cat)}
                  disabled={busy}
                  android_ripple={{ color: colors.ripple, borderless: false }}
                  style={({ pressed }) => [
                    styles.chip,
                    {
                      backgroundColor: selected ? colors.accent : colors.card,
                      borderColor: selected ? colors.accent : errors.category ? colors.error : colors.cardBorder,
                    },
                    Platform.OS === 'ios' && pressed && styles.iosChipPressed,
                  ]}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                >
                  <Text style={styles.chipEmoji}>{meta.emoji}</Text>
                  <Text
                    style={[
                      styles.chipLabel,
                      {
                        color: selected ? colors.onAccent : colors.onSurface,
                        fontFamily: selected ? Fonts.bodySemiBold : Fonts.bodyMedium,
                      },
                    ]}
                  >
                    {meta.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          <FieldError colors={colors} message={errors.category} />

          {/* ── Date & time ── */}
          <FieldLabel colors={colors} label="Date & time (IST)" />
          <RowButton
            colors={colors}
            icon="🗓️"
            text={form.startsAt ? formatWhenLong(form.startsAt.toISOString()) : 'Pick date and time'}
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

          {/* ── Capacity ── */}
          <FieldLabel colors={colors} label="Capacity" />
          <View style={styles.stepperRow}>
            <StepButton colors={colors} label="−" disabled={busy || capacity <= CAP_MIN} onPress={() => stepCapacity(-1)} />
            <TextInput
              value={form.capacityText}
              onChangeText={(t) => update('capacityText', t.replace(/\D/g, ''))}
              keyboardType="number-pad"
              maxLength={3}
              editable={!busy}
              style={[inputStyle(colors, !!errors.capacity), styles.capacityInput]}
              accessibilityLabel="Capacity"
            />
            <StepButton colors={colors} label="+" disabled={busy || capacity >= CAP_MAX} onPress={() => stepCapacity(1)} />
            <Text style={[styles.hint, { color: colors.onSurfaceVariant, fontFamily: Fonts.body }]}>
              spots for attendees ({CAP_MIN}–{CAP_MAX})
            </Text>
          </View>
          <FieldError colors={colors} message={errors.capacity} />

          {/* ── Location ── */}
          <FieldLabel colors={colors} label="Location" />
          <RowButton
            colors={colors}
            icon="📌"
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

          {/* ── Submit button with checkmark icon ── */}
          <View style={{ height: Gap.lg }} />
          {!!submitError && (
            <Text style={[styles.submitError, { color: colors.error, fontFamily: Fonts.body }]}>
              {submitError}
            </Text>
          )}
          <Pressable
            onPress={handleSubmit}
            disabled={busy}
            android_ripple={{ color: colors.ripple, borderless: false }}
            style={({ pressed }) => [
              styles.submitBtn,
              Shadow.button,
              { backgroundColor: colors.accent, opacity: busy ? 0.7 : 1 },
              Platform.OS === 'ios' && pressed && styles.iosBtnPressed,
            ]}
            accessibilityRole="button"
            accessibilityLabel="Post event"
          >
            {busy ? (
              <ActivityIndicator color={colors.onAccent} />
            ) : (
              <View style={styles.submitRow}>
                <Ionicons
                  name="checkmark-circle-outline"
                  size={20}
                  color={colors.onAccent}
                  style={{ marginRight: Gap.xs + 2 }}
                />
                <Text style={[styles.submitText, { color: colors.onAccent, fontFamily: Fonts.bodySemiBold }]}>
                  Post event
                </Text>
              </View>
            )}
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
      <SafetyTipsCard visible={safetyVisible} onDismiss={handleSafetyDismiss} />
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
  return <Text style={[styles.fieldError, { color: colors.error, fontFamily: Fonts.body }]}>{message}</Text>;
}

function RowButton({
  colors, icon, text, placeholder, hasError, disabled, onPress, accessibilityLabel,
}: {
  colors: SpotColors;
  icon: string;
  text: string;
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
        Platform.OS === 'ios' && pressed && styles.iosBtnPressed,
      ]}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
    >
      <Text style={styles.rowIcon}>{icon}</Text>
      <Text
        numberOfLines={1}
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
      <Text style={[styles.rowChevron, { color: colors.onSurfaceVariant }]}>›</Text>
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
        Platform.OS === 'ios' && pressed && styles.iosBtnPressed,
      ]}
      accessibilityRole="button"
      accessibilityLabel={label === '+' ? 'Increase capacity' : 'Decrease capacity'}
    >
      <Text style={[styles.stepText, { color: colors.accent, fontFamily: Fonts.bodySemiBold }]}>{label}</Text>
    </Pressable>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  safe: { flex: 1 },
  flex: { flex: 1 },
  header: {
    paddingTop: Gap.sm,
    paddingBottom: Gap.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    marginBottom: Gap.sm,
  },
  headerTitle: {
    fontSize: 24,
    lineHeight: 30,
    letterSpacing: 2,
    fontWeight: '600',
  },
  scroll: {
    padding: Gap.md,
    paddingBottom: 96, // Tab bar safe clearance
  },
  labelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    marginTop: Gap.md,
    marginBottom: Gap.xs + 2,
  },
  label: {
    fontSize: 12,
    lineHeight: 16,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  counter: { fontSize: 12, lineHeight: 16 },
  input: {
    height: ButtonHeight,
    borderWidth: 1,
    borderRadius: Radius.md,
    paddingHorizontal: Gap.md,
    fontSize: 16,
  },
  multiline: {
    minHeight: 110,
    borderWidth: 1,
    borderRadius: Radius.md,
    paddingHorizontal: Gap.md,
    paddingTop: Gap.sm + 4,
    paddingBottom: Gap.sm + 4,
    fontSize: 15,
    lineHeight: 22,
  },
  fieldError: { fontSize: 13, lineHeight: 18, marginTop: Gap.xs },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Gap.sm },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Gap.xs,
    height: 36,
    paddingHorizontal: 12,
    borderRadius: Radius.full,
    borderWidth: 1,
    overflow: 'hidden',
  },
  iosChipPressed: {
    transform: [{ scale: 0.96 }],
    opacity: 0.9,
  },
  chipEmoji: { fontSize: 16, lineHeight: 20 },
  chipLabel: { fontSize: 14, lineHeight: 18 },
  rowBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Gap.sm,
    height: ButtonHeight,
    borderWidth: 1,
    borderRadius: Radius.md,
    paddingHorizontal: Gap.md,
    overflow: 'hidden',
  },
  rowIcon: { fontSize: 16 },
  rowText: { flex: 1, fontSize: 15, lineHeight: 20 },
  rowChevron: { fontSize: 22, lineHeight: 24 },
  stepperRow: { flexDirection: 'row', alignItems: 'center', gap: Gap.sm },
  stepBtn: {
    width: 44,
    height: 44,
    borderRadius: Radius.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  stepText: { fontSize: 22, lineHeight: 26 },
  capacityInput: {
    width: 72,
    height: 44,
    borderWidth: 1,
    borderRadius: Radius.md,
    textAlign: 'center',
    fontSize: 16,
  },
  hint: { flex: 1, fontSize: 12, lineHeight: 16 },
  submitError: { fontSize: 14, lineHeight: 20, textAlign: 'center', marginBottom: Gap.sm },
  submitBtn: {
    height: ButtonHeight,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  submitRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  submitText: { fontSize: 16, lineHeight: 22, fontWeight: '600' },
  iosBtnPressed: {
    transform: [{ scale: 0.98 }],
    opacity: 0.9,
  },
});
