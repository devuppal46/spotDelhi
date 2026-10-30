/**
 * Profile tab — display name, email, settings (blocked users, legal, delete account), sign out.
 *
 * Reads session from AuthProvider. Profile reads/writes go through
 * useDisplayName / useUpdateDisplayName (src/hooks/useProfile.ts → api.ts).
 */

import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Linking,
  Modal,
  Platform,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { useQueryClient } from '@tanstack/react-query';

import { useDisplayName, useUpdateDisplayName } from '@/hooks/useProfile';
import {
  useBlockedUsers,
  useDeleteAccount,
  useUnblockUser,
} from '@/hooks/useTrustSafety';
import { useSession } from '@/lib/auth';
import { friendlyError } from '@/lib/format';
import { Links } from '@/lib/links';
import { supabase } from '@/lib/supabase';
import { ButtonHeight, Fonts, Gap, Radius, useTheme } from '@/lib/theme';
import { showToast } from '@/lib/toast';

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

  // Settings modals
  const [blockedModalVisible, setBlockedModalVisible] = useState(false);
  const [deleteModalVisible, setDeleteModalVisible] = useState(false);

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

  const handleOpenLink = async (url: string) => {
    try {
      const canOpen = await Linking.canOpenURL(url);
      if (canOpen) {
        await Linking.openURL(url);
      } else {
        Alert.alert('Unable to open link', url);
      }
    } catch {
      Alert.alert('Unable to open link', url);
    }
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

        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          {/* ── Avatar placeholder ── */}
          <View style={[styles.avatarRing, { borderColor: colors.accent + '40' }]}>
            <View style={[styles.avatar, { backgroundColor: colors.accent + '20' }]}>
              <Text style={styles.avatarEmoji}>👤</Text>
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

          {/* ── Settings Section ── */}
          <View style={{ height: Gap.lg }} />
          <Text style={[styles.sectionHeading, { color: colors.onSurfaceVariant, fontFamily: Fonts.bodyMedium }]}>
            SETTINGS & SAFETY
          </Text>

          <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.outlineVariant, marginTop: Gap.xs }]}>
            {/* Blocked users */}
            <Pressable
              onPress={() => setBlockedModalVisible(true)}
              style={({ pressed }) => [
                styles.settingRow,
                { opacity: pressed ? 0.7 : 1, borderBottomColor: colors.outlineVariant, borderBottomWidth: StyleSheet.hairlineWidth },
              ]}
              accessibilityRole="button"
              accessibilityLabel="Blocked users"
            >
              <Text style={styles.settingIcon}>🚫</Text>
              <Text style={[styles.settingLabel, { color: colors.onSurface, fontFamily: Fonts.body }]}>
                Blocked users
              </Text>
              <Text style={[styles.settingChevron, { color: colors.onSurfaceVariant }]}>›</Text>
            </Pressable>

            {/* Privacy policy */}
            <Pressable
              onPress={() => handleOpenLink(Links.privacyPolicy)}
              style={({ pressed }) => [
                styles.settingRow,
                { opacity: pressed ? 0.7 : 1, borderBottomColor: colors.outlineVariant, borderBottomWidth: StyleSheet.hairlineWidth },
              ]}
              accessibilityRole="button"
              accessibilityLabel="Privacy policy"
            >
              <Text style={styles.settingIcon}>🔒</Text>
              <Text style={[styles.settingLabel, { color: colors.onSurface, fontFamily: Fonts.body }]}>
                Privacy Policy
              </Text>
              <Text style={[styles.settingChevron, { color: colors.onSurfaceVariant }]}>›</Text>
            </Pressable>

            {/* Terms of service */}
            <Pressable
              onPress={() => handleOpenLink(Links.terms)}
              style={({ pressed }) => [
                styles.settingRow,
                { opacity: pressed ? 0.7 : 1, borderBottomColor: colors.outlineVariant, borderBottomWidth: StyleSheet.hairlineWidth },
              ]}
              accessibilityRole="button"
              accessibilityLabel="Terms of service"
            >
              <Text style={styles.settingIcon}>📄</Text>
              <Text style={[styles.settingLabel, { color: colors.onSurface, fontFamily: Fonts.body }]}>
                Terms of Service
              </Text>
              <Text style={[styles.settingChevron, { color: colors.onSurfaceVariant }]}>›</Text>
            </Pressable>

            {/* Delete account */}
            <Pressable
              onPress={() => setDeleteModalVisible(true)}
              style={({ pressed }) => [styles.settingRow, { opacity: pressed ? 0.7 : 1 }]}
              accessibilityRole="button"
              accessibilityLabel="Delete account"
            >
              <Text style={styles.settingIcon}>⚠️</Text>
              <Text style={[styles.settingLabel, { color: colors.error, fontFamily: Fonts.body }]}>
                Delete account
              </Text>
              <Text style={[styles.settingChevron, { color: colors.onSurfaceVariant }]}>›</Text>
            </Pressable>
          </View>

          <View style={{ height: Gap.xl }} />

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

          <View style={{ height: Gap.xl }} />
        </ScrollView>

        {/* ── Blocked Users Modal ── */}
        <BlockedUsersModal
          visible={blockedModalVisible}
          onClose={() => setBlockedModalVisible(false)}
        />

        {/* ── Delete Account Modal ── */}
        <DeleteAccountModal
          visible={deleteModalVisible}
          onClose={() => setDeleteModalVisible(false)}
        />
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

// ─── BlockedUsersModal ────────────────────────────────────────────────────────

function BlockedUsersModal({
  visible,
  onClose,
}: {
  visible: boolean;
  onClose: () => void;
}) {
  const { colors } = useTheme();
  const { data: blockedList, isLoading, isError, error, refetch } = useBlockedUsers();
  const unblock = useUnblockUser();

  const handleUnblock = (id: string, name: string) => {
    Alert.alert('Unblock user?', `You will be able to see events from ${name} again.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Unblock',
        onPress: async () => {
          try {
            await unblock.mutateAsync(id);
            showToast(`${name} unblocked.`);
          } catch (e) {
            Alert.alert('Error', friendlyError(e));
          }
        },
      },
    ]);
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <SafeAreaView style={[styles.modalSafe, { backgroundColor: colors.surface }]}>
        <View style={[styles.modalHeader, { borderBottomColor: colors.outlineVariant }]}>
          <Text style={[styles.modalTitle, { color: colors.onSurface, fontFamily: Fonts.display }]}>
            Blocked users
          </Text>
          <Pressable
            onPress={onClose}
            style={({ pressed }) => [styles.closeBtn, { opacity: pressed ? 0.6 : 1 }]}
            accessibilityRole="button"
            accessibilityLabel="Close"
          >
            <Text style={[styles.closeBtnText, { color: colors.accent, fontFamily: Fonts.bodySemiBold }]}>
              Done
            </Text>
          </Pressable>
        </View>

        {isLoading ? (
          <View style={styles.centerBox}>
            <ActivityIndicator color={colors.accent} size="large" />
          </View>
        ) : isError ? (
          <View style={styles.centerBox}>
            <Text style={[styles.errorText, { color: colors.error, fontFamily: Fonts.body }]}>
              {friendlyError(error)}
            </Text>
            <Pressable onPress={() => void refetch()} style={{ marginTop: Gap.sm }}>
              <Text style={[styles.editLink, { color: colors.accent, fontFamily: Fonts.bodyMedium }]}>
                Retry
              </Text>
            </Pressable>
          </View>
        ) : !blockedList || blockedList.length === 0 ? (
          <View style={styles.centerBox}>
            <Text style={styles.emptyEmoji}>👍</Text>
            <Text style={[styles.emptyTitle, { color: colors.onSurface, fontFamily: Fonts.bodySemiBold }]}>
              No blocked users
            </Text>
            <Text style={[styles.emptySubtitle, { color: colors.onSurfaceVariant, fontFamily: Fonts.body }]}>
              Users you block from event details will appear here.
            </Text>
          </View>
        ) : (
          <ScrollView contentContainerStyle={styles.blockedListContent}>
            {blockedList.map((item) => (
              <View
                key={item.userId}
                style={[
                  styles.blockedItem,
                  { backgroundColor: colors.card, borderColor: colors.outlineVariant },
                ]}
              >
                <View style={{ flex: 1 }}>
                  <Text style={[styles.blockedName, { color: colors.onSurface, fontFamily: Fonts.bodyMedium }]}>
                    {item.name}
                  </Text>
                </View>
                <Pressable
                  onPress={() => handleUnblock(item.userId, item.name)}
                  disabled={unblock.isPending}
                  style={({ pressed }) => [
                    styles.unblockBtn,
                    { borderColor: colors.outlineVariant, opacity: pressed ? 0.6 : 1 },
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel={`Unblock ${item.name}`}
                >
                  <Text style={[styles.unblockText, { color: colors.onSurface, fontFamily: Fonts.bodyMedium }]}>
                    Unblock
                  </Text>
                </Pressable>
              </View>
            ))}
          </ScrollView>
        )}
      </SafeAreaView>
    </Modal>
  );
}

// ─── DeleteAccountModal ───────────────────────────────────────────────────────

function DeleteAccountModal({
  visible,
  onClose,
}: {
  visible: boolean;
  onClose: () => void;
}) {
  const { colors } = useTheme();
  const queryClient = useQueryClient();
  const deleteAccount = useDeleteAccount();

  const [confirmText, setConfirmText] = useState('');
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const canDelete = confirmText.trim() === 'DELETE' && !deleteAccount.isPending;

  const handleDelete = async () => {
    if (!canDelete) return;
    setDeleteError(null);
    try {
      await deleteAccount.mutateAsync();
      await supabase.auth.signOut();
      queryClient.clear();
      showToast('Account deleted.');
      onClose();
    } catch (e) {
      setDeleteError(friendlyError(e));
    }
  };

  const handleModalClose = () => {
    if (deleteAccount.isPending) return;
    setConfirmText('');
    setDeleteError(null);
    onClose();
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={handleModalClose}
    >
      <View style={styles.modalBackdrop}>
        <View style={[styles.deleteCard, { backgroundColor: colors.card }]}>
          <Text style={[styles.deleteTitle, { color: colors.error, fontFamily: Fonts.display }]}>
            Delete account?
          </Text>
          <Text style={[styles.deleteWarning, { color: colors.onSurface, fontFamily: Fonts.body }]}>
            This action is permanent and cannot be undone. All your hosted events, attendance, and account data will be permanently wiped.
          </Text>

          <Text style={[styles.deleteInstruction, { color: colors.onSurfaceVariant, fontFamily: Fonts.bodyMedium }]}>
            Type DELETE below to confirm:
          </Text>

          <TextInput
            value={confirmText}
            onChangeText={(t) => {
              setConfirmText(t);
              setDeleteError(null);
            }}
            placeholder="DELETE"
            placeholderTextColor={colors.onSurfaceVariant}
            autoCapitalize="characters"
            autoCorrect={false}
            editable={!deleteAccount.isPending}
            style={[
              styles.input,
              {
                color: colors.onSurface,
                borderColor: confirmText === 'DELETE' ? colors.error : colors.outlineVariant,
                fontFamily: Fonts.body,
                marginTop: Gap.sm,
              },
            ]}
          />

          {!!deleteError && (
            <Text style={[styles.errorText, { color: colors.error, fontFamily: Fonts.body }]}>
              {deleteError}
            </Text>
          )}

          <View style={styles.deleteActions}>
            <Pressable
              onPress={handleModalClose}
              disabled={deleteAccount.isPending}
              style={({ pressed }) => [
                styles.cancelBtn,
                { borderColor: colors.outlineVariant, opacity: pressed ? 0.6 : 1 },
              ]}
            >
              <Text style={[styles.cancelBtnText, { color: colors.onSurface, fontFamily: Fonts.bodyMedium }]}>
                Cancel
              </Text>
            </Pressable>

            <Pressable
              onPress={handleDelete}
              disabled={!canDelete}
              style={({ pressed }) => [
                styles.deleteBtn,
                {
                  backgroundColor: colors.error,
                  opacity: !canDelete ? 0.4 : pressed ? 0.7 : 1,
                },
              ]}
            >
              {deleteAccount.isPending ? (
                <ActivityIndicator color={colors.onAccent} />
              ) : (
                <Text style={[styles.deleteBtnText, { color: colors.onAccent, fontFamily: Fonts.bodySemiBold }]}>
                  Permanently delete
                </Text>
              )}
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: Gap.md,
    paddingTop: Gap.lg,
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
  sectionHeading: {
    fontSize: 12,
    lineHeight: 16,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginLeft: Gap.xs,
    marginBottom: Gap.xs,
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
  settingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: Gap.md - 2,
    gap: Gap.sm,
  },
  settingIcon: {
    fontSize: 18,
    width: 26,
  },
  settingLabel: {
    flex: 1,
    fontSize: 15,
    lineHeight: 20,
  },
  settingChevron: {
    fontSize: 20,
    lineHeight: 22,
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
  // Modal styles
  modalSafe: {
    flex: 1,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Gap.md,
    paddingVertical: Gap.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  modalTitle: {
    fontSize: 22,
    fontWeight: '600',
    lineHeight: 28,
  },
  closeBtn: {
    padding: Gap.xs,
  },
  closeBtnText: {
    fontSize: 16,
    lineHeight: 22,
  },
  centerBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Gap.xl,
  },
  emptyEmoji: {
    fontSize: 40,
    marginBottom: Gap.sm,
  },
  emptyTitle: {
    fontSize: 17,
    lineHeight: 22,
    marginBottom: Gap.xs,
  },
  emptySubtitle: {
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
  },
  blockedListContent: {
    padding: Gap.md,
    gap: Gap.sm,
  },
  blockedItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: Gap.md,
    borderRadius: Radius.md,
    borderWidth: 1,
  },
  blockedName: {
    fontSize: 15,
    lineHeight: 20,
  },
  unblockBtn: {
    borderWidth: 1,
    borderRadius: Radius.sm,
    paddingHorizontal: Gap.md,
    paddingVertical: 6,
  },
  unblockText: {
    fontSize: 13,
    lineHeight: 18,
  },
  // Delete modal
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: Gap.lg,
  },
  deleteCard: {
    width: '100%',
    maxWidth: 380,
    borderRadius: Radius.lg,
    padding: Gap.lg,
  },
  deleteTitle: {
    fontSize: 20,
    fontWeight: '600',
    lineHeight: 26,
    marginBottom: Gap.sm,
  },
  deleteWarning: {
    fontSize: 14,
    lineHeight: 21,
    marginBottom: Gap.md,
  },
  deleteInstruction: {
    fontSize: 13,
    lineHeight: 18,
    marginTop: Gap.xs,
  },
  deleteActions: {
    flexDirection: 'row',
    gap: Gap.sm,
    marginTop: Gap.lg,
  },
  deleteBtn: {
    flex: 1.4,
    height: ButtonHeight - 8,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  deleteBtnText: {
    fontSize: 14,
    lineHeight: 18,
  },
});
