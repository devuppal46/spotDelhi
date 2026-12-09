import { Button } from '@/components/Button';
import { Divider, List } from 'react-native-paper';
import { ScreenHeading } from '@/components/ScreenHeading';
import { FormInput as TextInput } from '@/components/FormInput';
/** Profile editing, account settings and trust/safety controls. */

import React, { useState } from 'react';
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

import { useThemePreference, type ThemeMode } from '@/lib/themePreference';
import {
  useBlockedUsers,
  useDeleteAccount,
  useUnblockUser,
} from '@/hooks/useTrustSafety';
import { friendlyError } from '@/lib/format';
import { Links } from '@/lib/links';
import { clearDeletedAccountSession, signOut } from '@/lib/authActions';
import { Typography, ButtonHeight, Fonts, Gap, Radius, useTheme } from '@/lib/theme';
import { showToast } from '@/lib/toast';

const themeOptions = [
  { mode: 'system', label: 'System', icon: 'theme-light-dark' },
  { mode: 'light', label: 'Light', icon: 'white-balance-sunny' },
  { mode: 'dark', label: 'Dark', icon: 'moon-waning-crescent' },
] as const;

export default function ProfileScreen() {
  const { colors } = useTheme();
  const queryClient = useQueryClient();
  const { mode, setMode } = useThemePreference();
  async function chooseTheme(next: ThemeMode) {
    try { await setMode(next); }
    catch (err) { Alert.alert('Couldn’t save theme', friendlyError(err)); }
  }

  // Settings modals
  const [blockedModalVisible, setBlockedModalVisible] = useState(false);
  const [deleteModalVisible, setDeleteModalVisible] = useState(false);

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
          <ScreenHeading title="Settings" />
          <Text accessibilityRole="header" style={[styles.sectionHeading, { color: colors.onSurfaceVariant }]}>Theme</Text>
          <View style={[styles.settingsGroup, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}>
            {themeOptions.map(({ mode: option, label, icon }, index) => (
              <React.Fragment key={option}>
                {index > 0 && <Divider />}
                <List.Item title={label} description={option === 'system' ? 'Follow device appearance' : undefined}
                  accessibilityRole="radio" accessibilityState={{ checked: option === mode }}
                  onPress={() => void chooseTheme(option)} titleStyle={styles.settingTitle} descriptionStyle={styles.settingDescription}
                  left={props => <List.Icon {...props} icon={icon} />}
                  right={props => <List.Icon {...props} icon={option === mode ? 'radiobox-marked' : 'radiobox-blank'}
                    color={option === mode ? colors.accent : colors.onSurfaceVariant} />} />
              </React.Fragment>
            ))}
          </View>
          <Text style={[styles.sectionHeading, { color: colors.onSurfaceVariant, fontFamily: Fonts.bodySemiBold }]}>
            Privacy & safety
          </Text>

          <View style={[styles.settingsGroup, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}>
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
          </View>
          <Text accessibilityRole="header" style={[styles.sectionHeading, { color: colors.onSurfaceVariant }]}>Account</Text>
          <View style={[styles.settingsGroup, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}>
            <List.Item title="Sign out" onPress={handleSignOut} titleStyle={styles.settingTitle}
              left={props => <List.Icon {...props} icon="logout" />} />
            <Divider />
            <List.Item title="Delete account" description="Permanently remove your account"
              onPress={() => setDeleteModalVisible(true)}
              left={props => <List.Icon {...props} color={colors.error} icon="delete-outline" />}
              titleStyle={[styles.settingTitle, { color: colors.error }]} descriptionStyle={styles.settingDescription} />
          </View>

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
  settingsGroup: { paddingHorizontal: Gap.sm, borderRadius: Radius.md, borderWidth: StyleSheet.hairlineWidth, marginBottom: Gap.lg },
  settingTitle: { fontFamily: Fonts.bodyMedium, ...Typography.body },
  settingDescription: { fontFamily: Fonts.body, ...Typography.caption },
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
  sectionHeading: {
    ...Typography.caption,
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginLeft: Gap.xs,
    marginBottom: Gap.xs,
  },
  editLink: {
    ...Typography.label,
  },
  input: {
    minHeight: ButtonHeight,
    paddingVertical: Gap.control,
    borderWidth: 1.5,
    borderRadius: Radius.sm,
    paddingHorizontal: Gap.sm + 4,
    ...Typography.label,
  },
  errorText: {
    ...Typography.metadata,
    marginTop: Gap.xs,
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
    ...Typography.title,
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
    ...Typography.body,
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
    ...Typography.title,
    marginBottom: Gap.xs,
  },
  emptySubtitle: {
    ...Typography.label,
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
    ...Typography.body,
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
    ...Typography.title,
    fontWeight: '600',
    marginBottom: Gap.xs,
  },
  deleteWarning: {
    ...Typography.label,
    marginBottom: Gap.md,
  },
  deleteInstruction: {
    ...Typography.label,
  },
  deleteActions: {
    flexWrap: 'wrap',    flexDirection: 'row',
    gap: Gap.sm,
    marginTop: Gap.lg,
  },
});
