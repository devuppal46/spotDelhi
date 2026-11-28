import { Button } from '@/components/Button';
import { Avatar, Divider, List } from 'react-native-paper';
import { ScreenHeading } from '@/components/ScreenHeading';
import { FormInput as TextInput } from '@/components/FormInput';
/** Profile editing, account settings and trust/safety controls. */

import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Linking,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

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
import { clearDeletedAccountSession, signOut } from '@/lib/authActions';
import { ButtonHeight, Fonts, Gap, Radius, Shadow, useTheme } from '@/lib/theme';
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
  const loadingProfile = profile.isPending;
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

  // Monogram letter
  const initial = displayName?.trim() ? displayName.trim()[0].toUpperCase() : '?';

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

  const handleOpenLink = async (url: string | null) => {
    try {
      if (!url) throw new Error('Our legal pages are not published yet. Please try again later.');
      await Linking.openURL(url);
    } catch (err) {
      Alert.alert('Unable to open link', friendlyError(err));
    }
  };

  const handleSignOut = () => {
    Alert.alert('Sign out', 'Are you sure you want to sign out?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Sign out',
        style: 'destructive',
        onPress: async () => {
          try {
            await signOut();
            queryClient.clear();
          } catch (err) {
            Alert.alert('Couldn’t sign out', friendlyError(err));
          }
        },
      },
    ]);
  };

  // ─── Render ────────────────────────────────────────────────────────────────

  return (
    <SafeAreaView edges={['top']} style={[styles.safe, { backgroundColor: colors.surface }]}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={{ flex: 1 }}
      >
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          {/* ── Non-sticky Header (scrolls with content) ── */}
          <ScreenHeading title="Profile" subtitle="Your identity, preferences and safety." />
          <View style={{ height: Gap.md }} />

          <View style={[styles.identity, { backgroundColor: colors.skeletonHighlight }]}>
            <Avatar.Text size={64} label={initial} style={{ backgroundColor: colors.accent }} color={colors.onAccent} labelStyle={{ fontFamily: Fonts.display }} />
            <View style={{ flex: 1 }}>
              <Text style={[styles.identityTitle, { color: colors.onSurface }]}>{displayName || 'Your Spot profile'}</Text>
              <Text style={[styles.identitySubtitle, { color: colors.onSurfaceVariant }]}>A familiar face at your next gathering.</Text>
            </View>
          </View>

          {/* ── Display name ── */}
          <View
            style={[
              styles.card,
              Shadow.card,
              { backgroundColor: colors.card, borderColor: colors.cardBorder },
            ]}
          >
            <Text style={[styles.fieldLabel, { color: colors.onSurfaceVariant, fontFamily: Fonts.bodySemiBold }]}>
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
                  accessibilityLabel="Display name"
                  invalid={!!saveError}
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
                  <Button label="Cancel" variant="secondary" onPress={handleCancel} disabled={saving} style={{ flex: 1 }} />
                  <Button label="Save name" onPress={handleSave} busy={saving} style={{ flex: 1 }} />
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
                  android_ripple={{ color: colors.ripple, borderless: false }}
                  style={({ pressed }) => [
                    styles.editPressable,
                    pressed && styles.iosBtnPressed,
                  ]}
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
          <View
            style={[
              styles.card,
              Shadow.card,
              { backgroundColor: colors.card, borderColor: colors.cardBorder, marginTop: Gap.md },
            ]}
          >
            <Text style={[styles.fieldLabel, { color: colors.onSurfaceVariant, fontFamily: Fonts.bodySemiBold }]}>
              Email
            </Text>
            <Text style={[styles.emailText, { color: colors.onSurface, fontFamily: Fonts.body }]}>
              {user?.email ?? '—'}
            </Text>
          </View>

          {/* ── Settings Section ── */}
          <View style={{ height: Gap.md }} />
          <Text style={[styles.sectionHeading, { color: colors.onSurfaceVariant, fontFamily: Fonts.bodySemiBold }]}>
            Privacy & safety
          </Text>

          <View
            style={[
              styles.card,
              Shadow.card,
              { backgroundColor: colors.card, borderColor: colors.cardBorder, marginTop: Gap.xs },
            ]}
          >
            <List.Item title="Blocked users" description="Manage who can interact with you"
              onPress={() => setBlockedModalVisible(true)}
              left={props => <List.Icon {...props} icon="account-cancel-outline" />}
              right={props => <List.Icon {...props} icon="chevron-right" />} titleStyle={styles.settingTitle} descriptionStyle={styles.settingDescription} />
            <Divider />
            <List.Item title="Privacy policy" onPress={() => handleOpenLink(Links.privacyPolicy)}
              left={props => <List.Icon {...props} icon="shield-check-outline" />} right={props => <List.Icon {...props} icon="open-in-new" />} titleStyle={styles.settingTitle} />
            <Divider />
            <List.Item title="Terms of service" onPress={() => handleOpenLink(Links.terms)}
              left={props => <List.Icon {...props} icon="file-document-outline" />} right={props => <List.Icon {...props} icon="open-in-new" />} titleStyle={styles.settingTitle} />
            <Divider />
            <List.Item title="Delete account" description="Permanently remove your account"
              onPress={() => setDeleteModalVisible(true)}
              left={props => <List.Icon {...props} color={colors.error} icon="delete-outline" />}
              titleStyle={[styles.settingTitle, { color: colors.error }]} descriptionStyle={styles.settingDescription} />
          </View>

          {/* ── Spacing and hairline divider before destructive sign out ── */}
          <View style={{ height: Gap.md }} />
          <View style={[styles.divider, { backgroundColor: colors.outlineVariant }]} />
          <View style={{ height: Gap.md }} />

          {/* ── Sign out ── */}
          <Button label="Sign out" variant="secondary" icon="log-out-outline" onPress={handleSignOut} />

          <View style={{ height: Gap.sm }} />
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
  const { data: blockedList, isPending: isLoading, isError, error, refetch } = useBlockedUsers();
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
      <SafeAreaView edges={['top', 'bottom']} style={[styles.modalSafe, { backgroundColor: colors.surface }]}>
        <View style={[styles.modalHeader, { borderBottomColor: colors.outlineVariant }]}>
          <Text style={[styles.modalTitle, { color: colors.onSurface, fontFamily: Fonts.display }]}>
            Blocked users
          </Text>
          <Pressable
            onPress={onClose}
            android_ripple={{ color: colors.ripple, borderless: true }}
            style={({ pressed }) => [
              styles.closeBtn,
              pressed && styles.iosBtnPressed,
            ]}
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
                  { backgroundColor: colors.card, borderColor: colors.cardBorder },
                ]}
              >
                <View style={{ flex: 1 }}>
                  <Text style={[styles.blockedName, { color: colors.onSurface, fontFamily: Fonts.bodyMedium }]}>
                    {item.name}
                  </Text>
                </View>
                <Button label="Unblock" variant="secondary" onPress={() => handleUnblock(item.userId, item.name)} disabled={unblock.isPending} />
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
      await clearDeletedAccountSession();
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
      <KeyboardAvoidingView style={styles.safe} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={[styles.modalBackdrop, { backgroundColor: colors.overlay }]}>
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
            accessibilityLabel="Type DELETE to confirm account deletion"
            placeholder="DELETE"
            placeholderTextColor={colors.onSurfaceVariant}
            autoCapitalize="characters"
            autoCorrect={false}
            editable={!deleteAccount.isPending}
            style={[
              styles.input,
              {
                color: colors.onSurface,
                borderColor: confirmText === 'DELETE' ? colors.error : colors.cardBorder,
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
            <Button label="Keep account" variant="secondary" onPress={handleModalClose} disabled={deleteAccount.isPending} />

            <Button label="Permanently delete" variant="danger" onPress={handleDelete} disabled={!canDelete} busy={deleteAccount.isPending} />
          </View>
        </View>
      </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  identity: { flexDirection: 'row', alignItems: 'center', gap: Gap.md, padding: Gap.lg, borderRadius: Radius.lg, marginBottom: Gap.lg },
  identityTitle: { fontFamily: Fonts.display, fontSize: 24, lineHeight: 32 },
  identitySubtitle: { fontFamily: Fonts.body, fontSize: 13, lineHeight: 20, marginTop: Gap.xs },
  settingTitle: { fontFamily: Fonts.bodyMedium, fontSize: 15 },
  settingDescription: { fontFamily: Fonts.body, fontSize: 12 },
  safe: {
    flex: 1,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: Gap.page,
    paddingBottom: Gap.md,
    width: '100%',
    maxWidth: 640,
    alignSelf: 'center',
  },
  card: {
    borderRadius: Radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    padding: Gap.md,
    overflow: 'hidden',
  },
  fieldLabel: {
    fontSize: 12,
    lineHeight: 16,
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginBottom: Gap.sm,
  },
  sectionHeading: {
    fontSize: 12,
    lineHeight: 16,
    textTransform: 'uppercase',
    letterSpacing: 1,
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
    fontSize: 15,
    lineHeight: 22,
  },
  editPressable: {
    paddingHorizontal: Gap.xs,
    minHeight: 48,
    minWidth: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Radius.sm,
    overflow: 'hidden',
  },
  editLink: {
    fontSize: 14,
    lineHeight: 20,
  },
  emailText: {
    fontSize: 14,
    lineHeight: 21,
  },
  input: {
    minHeight: ButtonHeight,
    paddingVertical: Gap.control,
    borderWidth: 1.5,
    borderRadius: Radius.sm,
    paddingHorizontal: Gap.sm + 4,
    fontSize: 14,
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
  divider: {
    height: StyleSheet.hairlineWidth,
  },
  iosBtnPressed: {
    transform: [{ scale: 0.98 }],
    opacity: 0.9,
  },
  // Modal styles
  modalSafe: {
    flex: 1,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Gap.page,
    paddingVertical: Gap.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '600',
    lineHeight: 28,
  },
  closeBtn: {
    minHeight: 48,
    minWidth: 48,
    justifyContent: 'center',
    alignItems: 'center',    padding: Gap.xs,
    borderRadius: Radius.sm,
    overflow: 'hidden',
  },
  closeBtnText: {
    fontSize: 15,
    lineHeight: 22,
  },
  centerBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Gap.xl,
  },
  emptyEmoji: {
    fontSize: 48,
    marginBottom: Gap.sm,
  },
  emptyTitle: {
    fontSize: 17,
    lineHeight: 24,
    marginBottom: Gap.xs,
  },
  emptySubtitle: {
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
  },
  blockedListContent: {
    padding: Gap.md,
  },
  blockedItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: Gap.md,
    borderRadius: Radius.md,
    borderWidth: 1,
    marginBottom: Gap.sm,
    overflow: 'hidden',
  },
  blockedName: {
    fontSize: 15,
    lineHeight: 22,
  },
  modalBackdrop: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Gap.lg,
  },
  deleteCard: {
    maxWidth: 480,    width: '100%',
    borderRadius: Radius.lg,
    padding: Gap.lg,
  },
  deleteTitle: {
    fontSize: 20,
    lineHeight: 28,
    fontWeight: '600',
    marginBottom: Gap.xs,
  },
  deleteWarning: {
    fontSize: 14,
    lineHeight: 20,
    marginBottom: Gap.md,
  },
  deleteInstruction: {
    fontSize: 14,
    lineHeight: 20,
  },
  deleteActions: {
    flexWrap: 'wrap',    flexDirection: 'row',
    gap: Gap.sm,
    marginTop: Gap.lg,
  },
});
