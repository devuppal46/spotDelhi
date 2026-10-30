/**
 * Profile tab — display name, email, edit display name, sign out.
 *
 * Reads session from AuthProvider. Profile reads/writes go through
 * useDisplayName / useUpdateDisplayName (src/hooks/useProfile.ts → api.ts).
 */

import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  SafeAreaView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { useQueryClient } from '@tanstack/react-query';

import { useDisplayName, useUpdateDisplayName } from '@/hooks/useProfile';
import { useSession } from '@/lib/auth';
import { friendlyError } from '@/lib/format';
import { supabase } from '@/lib/supabase';
import { ButtonHeight, Fonts, Gap, Radius, useTheme } from '@/lib/theme';

// ─── Constants ────────────────────────────────────────────────────────────────

const MIN_NAME_LEN = 1;
const MAX_NAME_LEN = 40;

// ─── Screen ───────────────────────────────────────────────────────────────────

export default function ProfileScreen() {
  const { colors } = useTheme();
  const { user } = useSession();
  const queryClient = useQueryClient();

  const profile = useDisplayName(user?.id);
  const updateName = useUpdateDisplayName(user?.id);
  const displayName = profile.data ?? '';
  const loadingProfile = profile.isLoading;
  const saving = updateName.isPending;

  const [editName, setEditName] = useState('');
  const [editing, setEditing] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const inputRef = useRef<React.ElementRef<typeof TextInput>>(null);

  // Focus input when entering edit mode.
  useEffect(() => {
    if (editing) {
      setEditName(displayName);
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [editing, displayName]);

  // ─── Handlers ──────────────────────────────────────────────────────────────

  const handleSave = async () => {
    if (!user || saving) return;
    const trimmed = editName.trim();
    if (trimmed.length < MIN_NAME_LEN || trimmed.length > MAX_NAME_LEN) {
      setSaveError(`Name must be ${MIN_NAME_LEN}–${MAX_NAME_LEN} characters.`);
      return;
    }
    setSaveError(null);
    try {
      await updateName.mutateAsync(trimmed);
      setEditing(false);
    } catch (e) {
      setSaveError(friendlyError(e));
    }
  };

  const handleCancel = () => {
    setSaveError(null);
    setEditing(false);
  };

  const handleSignOut = () => {
    Alert.alert('Sign out', 'Are you sure you want to sign out?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Sign out',
        style: 'destructive',
        onPress: async () => {
          await supabase.auth.signOut();
          // Drop cached data so the next account never sees this one's events.
          queryClient.clear();
        },
      },
    ]);
  };

  // ─── Render ────────────────────────────────────────────────────────────────

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.surface }]}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={{ flex: 1 }}
      >
        {/* ── Header ── */}
        <View style={[styles.header, { borderBottomColor: colors.outlineVariant }]}>
          <Text style={[styles.headerTitle, { color: colors.onSurface, fontFamily: Fonts.display }]}>
            Profile
          </Text>
        </View>

        <View style={styles.body}>
          {/* ── Avatar placeholder ── */}
          <View style={[styles.avatarRing, { borderColor: colors.accent + '40' }]}>
            <View style={[styles.avatar, { backgroundColor: colors.accent + '20' }]}>
              <Text style={[styles.avatarEmoji]}>👤</Text>
            </View>
          </View>

          <View style={{ height: Gap.lg }} />

          {/* ── Display name ── */}
          <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.outlineVariant }]}>
            <Text style={[styles.fieldLabel, { color: colors.onSurfaceVariant, fontFamily: Fonts.bodyMedium }]}>
              Display name
            </Text>

            {loadingProfile ? (
              <ActivityIndicator color={colors.accent} style={{ marginTop: Gap.sm }} />
            ) : profile.isError && !editing ? (
              <View style={styles.nameRow}>
                <Text style={[styles.nameText, { color: colors.error, fontFamily: Fonts.body }]}>
                  {friendlyError(profile.error)}
                </Text>
                <Pressable onPress={() => void profile.refetch()} accessibilityRole="button">
                  <Text style={[styles.editLink, { color: colors.accent, fontFamily: Fonts.bodyMedium }]}>
                    Retry
                  </Text>
                </Pressable>
              </View>
            ) : editing ? (
              <>
                <TextInput
                  ref={inputRef}
                  value={editName}
                  onChangeText={(t) => {
                    setEditName(t);
                    setSaveError(null);
                  }}
                  maxLength={MAX_NAME_LEN}
                  returnKeyType="done"
                  onSubmitEditing={handleSave}
                  style={[
                    styles.input,
                    {
                      color: colors.onSurface,
                      borderColor: saveError ? colors.error : colors.accent,
                      fontFamily: Fonts.body,
                    },
                  ]}
                  placeholder="Your name"
                  placeholderTextColor={colors.onSurfaceVariant}
                  autoCapitalize="words"
                />
                {saveError ? (
                  <Text style={[styles.errorText, { color: colors.error, fontFamily: Fonts.body }]}>
                    {saveError}
                  </Text>
                ) : null}
                <View style={styles.editActions}>
                  <Pressable
                    onPress={handleCancel}
                    style={({ pressed }) => [styles.cancelBtn, { borderColor: colors.outlineVariant, opacity: pressed ? 0.6 : 1 }]}
                    disabled={saving}
                  >
                    <Text style={[styles.cancelBtnText, { color: colors.onSurface, fontFamily: Fonts.bodyMedium }]}>
                      Cancel
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={handleSave}
                    style={({ pressed }) => [
                      styles.saveBtn,
                      { backgroundColor: colors.accent, opacity: saving || pressed ? 0.7 : 1 },
                    ]}
                    disabled={saving}
                  >
                    {saving ? (
                      <ActivityIndicator color={colors.onAccent} />
                    ) : (
                      <Text style={[styles.saveBtnText, { color: colors.onAccent, fontFamily: Fonts.bodySemiBold }]}>
                        Save
                      </Text>
                    )}
                  </Pressable>
                </View>
              </>
            ) : (
              <View style={styles.nameRow}>
                <Text
                  style={[styles.nameText, { color: colors.onSurface, fontFamily: Fonts.bodyMedium }]}
                  numberOfLines={1}
                >
                  {displayName || '—'}
                </Text>
                <Pressable
                  onPress={() => setEditing(true)}
                  style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}
                  accessibilityRole="button"
                  accessibilityLabel="Edit display name"
                >
                  <Text style={[styles.editLink, { color: colors.accent, fontFamily: Fonts.bodyMedium }]}>
                    Edit
                  </Text>
                </Pressable>
              </View>
            )}
          </View>

          {/* ── Email (read-only) ── */}
          <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.outlineVariant, marginTop: Gap.md }]}>
            <Text style={[styles.fieldLabel, { color: colors.onSurfaceVariant, fontFamily: Fonts.bodyMedium }]}>
              Email
            </Text>
            <Text style={[styles.emailText, { color: colors.onSurface, fontFamily: Fonts.body }]}>
              {user?.email ?? '—'}
            </Text>
          </View>

          <View style={{ flex: 1 }} />

          {/* ── Sign out ── */}
          <Pressable
            onPress={handleSignOut}
            style={({ pressed }) => [
              styles.signOutBtn,
              { borderColor: colors.error + '60', opacity: pressed ? 0.7 : 1 },
            ]}
            accessibilityRole="button"
            accessibilityLabel="Sign out"
          >
            <Text style={[styles.signOutText, { color: colors.error, fontFamily: Fonts.bodySemiBold }]}>
              Sign out
            </Text>
          </Pressable>

          <View style={{ height: Gap.md }} />
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  header: {
    paddingHorizontal: Gap.md,
    paddingTop: Gap.md,
    paddingBottom: Gap.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerTitle: {
    fontSize: 28,
    lineHeight: 34,
    fontWeight: '600',
  },
  body: {
    flex: 1,
    paddingHorizontal: Gap.md,
    paddingTop: Gap.lg,
  },
  avatarRing: {
    width: 80,
    height: 80,
    borderRadius: 40,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
  },
  avatar: {
    width: 68,
    height: 68,
    borderRadius: 34,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarEmoji: {
    fontSize: 32,
    lineHeight: 38,
  },
  card: {
    borderRadius: Radius.md,
    borderWidth: 1,
    padding: Gap.md,
  },
  fieldLabel: {
    fontSize: 12,
    lineHeight: 16,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: Gap.sm,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Gap.sm,
  },
  nameText: {
    flex: 1,
    fontSize: 16,
    lineHeight: 22,
  },
  editLink: {
    fontSize: 14,
    lineHeight: 20,
  },
  emailText: {
    fontSize: 15,
    lineHeight: 21,
  },
  input: {
    height: 44,
    borderWidth: 1.5,
    borderRadius: Radius.sm,
    paddingHorizontal: Gap.sm + 4,
    fontSize: 15,
    lineHeight: 20,
  },
  errorText: {
    fontSize: 13,
    lineHeight: 18,
    marginTop: Gap.xs,
  },
  editActions: {
    flexDirection: 'row',
    gap: Gap.sm,
    marginTop: Gap.md,
  },
  cancelBtn: {
    flex: 1,
    height: ButtonHeight - 8,
    borderWidth: 1,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelBtnText: {
    fontSize: 15,
    lineHeight: 20,
  },
  saveBtn: {
    flex: 1,
    height: ButtonHeight - 8,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveBtnText: {
    fontSize: 15,
    lineHeight: 20,
  },
  signOutBtn: {
    height: ButtonHeight,
    borderRadius: Radius.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  signOutText: {
    fontSize: 16,
    lineHeight: 22,
    fontWeight: '600',
  },
});
