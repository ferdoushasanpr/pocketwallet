import { CheckCircle2, Download, ShieldAlert, Upload } from 'lucide-react-native';
import React, { useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';

import {
  AppHeader,
  Card,
  ConfirmModal,
  PrimaryButton,
  ScreenContainer,
} from '@/components/common/Primitives';
import { useApp } from '@/context/AppContext';
import { backupService, BackupValidationSummary } from '@/services/backupService';
import { Spacing, Typography } from '@/theme/tokens';

export default function BackupRestoreScreen() {
  const { palette, invalidateData, refreshSettings } = useApp();
  const [busy, setBusy] = useState(false);
  const [pendingRestore, setPendingRestore] = useState<BackupValidationSummary | null>(null);

  const handleCreateBackup = async () => {
    setBusy(true);
    try {
      await backupService.exportBackup();
    } catch (err) {
      Alert.alert(
        'Backup Failed',
        err instanceof Error ? err.message : 'Unable to create backup file.',
      );
    } finally {
      setBusy(false);
    }
  };

  const handlePickRestore = async () => {
    setBusy(true);
    try {
      const picked = await backupService.pickAndValidateBackup();
      if (picked.canceled || !picked.validation) {
        setBusy(false);
        return;
      }
      if (!picked.validation.valid) {
        Alert.alert('Invalid Backup File', picked.validation.error ?? 'Validation failed.');
        setBusy(false);
        return;
      }
      setPendingRestore(picked.validation);
    } catch (err) {
      Alert.alert(
        'Restore Error',
        err instanceof Error ? err.message : 'Could not read selected backup file.',
      );
    } finally {
      setBusy(false);
    }
  };

  const executeRestore = async () => {
    if (!pendingRestore?.payload) return;
    setBusy(true);
    try {
      await backupService.restoreBackup(pendingRestore.payload);
      setPendingRestore(null);
      await refreshSettings();
      invalidateData();
      Alert.alert(
        'Restore Complete',
        'Your PocketWallet database has been safely restored from backup.',
      );
    } catch (err) {
      Alert.alert(
        'Restore Failed',
        err instanceof Error ? err.message : 'Database restoration failed. No partial changes were applied.',
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <ScreenContainer>
      <AppHeader title="Backup & Restore" />
      <ScrollView contentContainerStyle={styles.scroll}>
        <Card style={{ gap: Spacing.md }}>
          <View style={styles.iconRow}>
            <Download size={22} color={palette.primary} />
            <Text style={[Typography.h3, { color: palette.text }]}>
              Create Verified Backup
            </Text>
          </View>
          <Text style={[Typography.body, { color: palette.textSecondary }]}>
            Exports all accounts, transactions, transfers, categories, budgets, savings goals,
            reminders, and preferences into a SHA-256 verified backup file you can save to
            Downloads, Drive, or local storage.
          </Text>
          <PrimaryButton
            title="Create & Share Backup"
            loading={busy}
            onPress={handleCreateBackup}
          />
        </Card>

        <Card style={{ gap: Spacing.md }}>
          <View style={styles.iconRow}>
            <Upload size={22} color={palette.info} />
            <Text style={[Typography.h3, { color: palette.text }]}>
              Restore from Backup
            </Text>
          </View>
          <Text style={[Typography.body, { color: palette.textSecondary }]}>
            Select a PocketWallet JSON backup file. The checksum and schema integrity are verified
            before any existing data is replaced.
          </Text>
          <PrimaryButton
            title="Select Backup File"
            variant="secondary"
            loading={busy}
            onPress={handlePickRestore}
          />
        </Card>

        <Card style={{ backgroundColor: palette.warningSoft }}>
          <View style={styles.iconRow}>
            <ShieldAlert size={20} color={palette.warning} />
            <Text style={[Typography.bodyBold, { color: palette.warning }]}>
              Before Restoring
            </Text>
          </View>
          <Text style={[Typography.caption, { color: palette.textSecondary, marginTop: 6 }]}>
            Restoring replaces your current local database inside an atomic SQLite transaction.
            Create a fresh backup first if you want to keep your current records.
          </Text>
        </Card>

        <Card style={{ backgroundColor: palette.primarySoft }}>
          <View style={styles.iconRow}>
            <CheckCircle2 size={20} color={palette.primaryDark} />
            <Text style={[Typography.caption, { color: palette.primaryDark, flex: 1 }]}>
              Note: PIN credentials remain stored safely in device SecureStore and are never
              exported inside backup files.
            </Text>
          </View>
        </Card>
      </ScrollView>

      <ConfirmModal
        visible={Boolean(pendingRestore?.counts)}
        title="Confirm Database Restore"
        message={
          pendingRestore?.counts
            ? `Backup integrity verified!\n\nAccounts: ${pendingRestore.counts.accounts}\nCategories: ${pendingRestore.counts.categories}\nTransactions: ${pendingRestore.counts.transactions}\nTransfers: ${pendingRestore.counts.transfers}\nBudgets: ${pendingRestore.counts.budgets}\nSavings Goals: ${pendingRestore.counts.savingsGoals}\n\nProceeding will overwrite your current local data.`
            : ''
        }
        confirmLabel="Overwrite & Restore"
        destructive
        onConfirm={executeRestore}
        onCancel={() => setPendingRestore(null)}
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  scroll: {
    padding: Spacing.lg,
    gap: Spacing.lg,
    paddingBottom: 40,
  },
  iconRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
});
