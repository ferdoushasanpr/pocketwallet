import * as Crypto from 'expo-crypto';
import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

import { getDatabase } from '@/database/client';
import { nowLocalIso, todayDateString } from '@/utils/date';

const BACKUP_FORMAT_VERSION = 1;

export interface BackupTablesPayload {
  accounts: Record<string, unknown>[];
  categories: Record<string, unknown>[];
  transactions: Record<string, unknown>[];
  transfers: Record<string, unknown>[];
  budgets: Record<string, unknown>[];
  budget_alert_logs: Record<string, unknown>[];
  savings_goals: Record<string, unknown>[];
  savings_contributions: Record<string, unknown>[];
  reminders: Record<string, unknown>[];
  recurring_payments: Record<string, unknown>[];
  notification_settings: Record<string, unknown>[];
  app_settings: Record<string, unknown>[];
}

export interface BackupEnvelope {
  app: 'PocketWallet';
  formatVersion: number;
  createdAt: string;
  checksumSha256: string;
  tables: BackupTablesPayload;
}

const REQUIRED_TABLES: (keyof BackupTablesPayload)[] = [
  'accounts',
  'categories',
  'transactions',
  'transfers',
  'budgets',
  'budget_alert_logs',
  'savings_goals',
  'savings_contributions',
  'reminders',
  'recurring_payments',
  'notification_settings',
  'app_settings',
];

async function computePayloadChecksum(tables: BackupTablesPayload): Promise<string> {
  const serialized = JSON.stringify(tables);
  return Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, serialized);
}

export interface BackupValidationSummary {
  valid: boolean;
  error?: string;
  payload?: BackupEnvelope;
  counts?: {
    accounts: number;
    categories: number;
    transactions: number;
    transfers: number;
    budgets: number;
    savingsGoals: number;
  };
}

export const backupService = {
  async createBackupEnvelope(): Promise<BackupEnvelope> {
    const db = await getDatabase();
    const tables: BackupTablesPayload = {
      accounts: await db.getAllAsync('SELECT * FROM accounts'),
      categories: await db.getAllAsync('SELECT * FROM categories'),
      transactions: await db.getAllAsync('SELECT * FROM transactions'),
      transfers: await db.getAllAsync('SELECT * FROM transfers'),
      budgets: await db.getAllAsync('SELECT * FROM budgets'),
      budget_alert_logs: await db.getAllAsync('SELECT * FROM budget_alert_logs'),
      savings_goals: await db.getAllAsync('SELECT * FROM savings_goals'),
      savings_contributions: await db.getAllAsync('SELECT * FROM savings_contributions'),
      reminders: await db.getAllAsync('SELECT * FROM reminders'),
      recurring_payments: await db.getAllAsync('SELECT * FROM recurring_payments'),
      notification_settings: await db.getAllAsync('SELECT * FROM notification_settings'),
      app_settings: await db.getAllAsync('SELECT * FROM app_settings'),
    };

    const checksumSha256 = await computePayloadChecksum(tables);
    return {
      app: 'PocketWallet',
      formatVersion: BACKUP_FORMAT_VERSION,
      createdAt: nowLocalIso(),
      checksumSha256,
      tables,
    };
  },

  async exportBackup(): Promise<string> {
    const envelope = await this.createBackupEnvelope();
    const filename = `pocketwallet-backup-${todayDateString()}.json`;
    const file = new File(Paths.cache, filename);
    file.create({ overwrite: true, intermediates: true });
    await file.write(JSON.stringify(envelope, null, 2));

    const available = await Sharing.isAvailableAsync();
    if (!available) {
      throw new Error('File sharing is not available on this device.');
    }
    await Sharing.shareAsync(file.uri, {
      mimeType: 'application/json',
      dialogTitle: 'Save PocketWallet Backup',
    });
    return file.uri;
  },

  async validateBackupJson(rawText: string): Promise<BackupValidationSummary> {
    let parsed: unknown;
    try {
      parsed = JSON.parse(rawText);
    } catch {
      return { valid: false, error: 'Selected file is not valid JSON.' };
    }

    if (!parsed || typeof parsed !== 'object') {
      return { valid: false, error: 'Backup file structure is invalid.' };
    }

    const env = parsed as Partial<BackupEnvelope>;
    if (env.app !== 'PocketWallet' || typeof env.formatVersion !== 'number') {
      return { valid: false, error: 'This file is not a recognized PocketWallet backup.' };
    }
    if (env.formatVersion > BACKUP_FORMAT_VERSION) {
      return {
        valid: false,
        error: `Backup version ${env.formatVersion} is newer than this app supports.`,
      };
    }
    if (!env.tables || typeof env.tables !== 'object') {
      return { valid: false, error: 'Backup file is missing database tables.' };
    }

    for (const tableName of REQUIRED_TABLES) {
      if (!Array.isArray(env.tables[tableName])) {
        return { valid: false, error: `Backup is missing valid "${tableName}" data.` };
      }
    }

    const expectedChecksum = await computePayloadChecksum(env.tables);
    if (expectedChecksum !== env.checksumSha256) {
      return {
        valid: false,
        error: 'Backup integrity check failed (checksum mismatch). The file may be corrupted or modified.',
      };
    }

    return {
      valid: true,
      payload: env as BackupEnvelope,
      counts: {
        accounts: env.tables.accounts.length,
        categories: env.tables.categories.length,
        transactions: env.tables.transactions.length,
        transfers: env.tables.transfers.length,
        budgets: env.tables.budgets.length,
        savingsGoals: env.tables.savings_goals.length,
      },
    };
  },

  async pickAndValidateBackup(): Promise<{
    canceled: boolean;
    validation?: BackupValidationSummary;
  }> {
    const picked = await DocumentPicker.getDocumentAsync({
      type: ['application/json', 'text/plain', '*/*'],
      copyToCacheDirectory: true,
    });

    if (picked.canceled || !picked.assets?.[0]?.uri) {
      return { canceled: true };
    }

    const file = new File(picked.assets[0].uri);
    const content = await file.text();
    const validation = await this.validateBackupJson(content);
    return { canceled: false, validation };
  },

  async restoreBackup(envelope: BackupEnvelope): Promise<void> {
    const db = await getDatabase();
    const t = envelope.tables;

    await db.withTransactionAsync(async () => {
      // Delete leaf tables first to preserve foreign key integrity
      await db.execAsync(`
        DELETE FROM budget_alert_logs;
        DELETE FROM budgets;
        DELETE FROM savings_contributions;
        DELETE FROM savings_goals;
        DELETE FROM recurring_payments;
        DELETE FROM reminders;
        DELETE FROM transfers;
        DELETE FROM transactions;
        DELETE FROM categories;
        DELETE FROM accounts;
        DELETE FROM notification_settings;
        DELETE FROM app_settings;
      `);

      for (const r of t.accounts) {
        await db.runAsync(
          `INSERT INTO accounts (id, name, type, provider, icon, color, opening_balance_minor, currency, is_active, include_in_total, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            r.id as string,
            r.name as string,
            r.type as string,
            (r.provider as string) ?? '',
            (r.icon as string) ?? 'Wallet',
            (r.color as string) ?? '#65A30D',
            Number(r.opening_balance_minor ?? 0),
            (r.currency as string) ?? 'BDT',
            Number(r.is_active ?? 1),
            Number(r.include_in_total ?? 1),
            r.created_at as string,
            r.updated_at as string,
          ],
        );
      }

      for (const r of t.categories) {
        await db.runAsync(
          `INSERT INTO categories (id, name, type, icon, color, is_default, sort_order, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            r.id as string,
            r.name as string,
            r.type as string,
            (r.icon as string) ?? 'Tag',
            (r.color as string) ?? '#65A30D',
            Number(r.is_default ?? 0),
            Number(r.sort_order ?? 0),
            r.created_at as string,
            r.updated_at as string,
          ],
        );
      }

      for (const r of t.transactions) {
        await db.runAsync(
          `INSERT INTO transactions (id, account_id, category_id, type, amount_minor, description, source, transaction_date, payment_method, receipt_uri, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            r.id as string,
            r.account_id as string,
            r.category_id as string,
            r.type as string,
            Number(r.amount_minor ?? 0),
            (r.description as string) ?? '',
            (r.source as string) ?? '',
            r.transaction_date as string,
            (r.payment_method as string) ?? 'cash',
            (r.receipt_uri as string | null) ?? null,
            r.created_at as string,
            r.updated_at as string,
          ],
        );
      }

      for (const r of t.transfers) {
        await db.runAsync(
          `INSERT INTO transfers (id, from_account_id, to_account_id, amount_minor, description, transfer_date, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            r.id as string,
            r.from_account_id as string,
            r.to_account_id as string,
            Number(r.amount_minor ?? 0),
            (r.description as string) ?? '',
            r.transfer_date as string,
            r.created_at as string,
            r.updated_at as string,
          ],
        );
      }

      for (const r of t.budgets) {
        await db.runAsync(
          `INSERT INTO budgets (id, name, category_id, period_type, amount_minor, carry_forward, alert_thresholds, is_active, start_date, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            r.id as string,
            r.name as string,
            (r.category_id as string | null) ?? null,
            r.period_type as string,
            Number(r.amount_minor ?? 0),
            Number(r.carry_forward ?? 0),
            (r.alert_thresholds as string) ?? '[50,75,90,100]',
            Number(r.is_active ?? 1),
            r.start_date as string,
            r.created_at as string,
            r.updated_at as string,
          ],
        );
      }

      for (const r of t.budget_alert_logs) {
        await db.runAsync(
          `INSERT INTO budget_alert_logs (id, budget_id, period_key, threshold, triggered_at)
           VALUES (?, ?, ?, ?, ?)`,
          [
            r.id as string,
            r.budget_id as string,
            r.period_key as string,
            Number(r.threshold ?? 0),
            r.triggered_at as string,
          ],
        );
      }

      for (const r of t.savings_goals) {
        await db.runAsync(
          `INSERT INTO savings_goals (id, name, target_amount_minor, current_amount_minor, target_date, is_emergency_fund, icon, color, is_completed, completed_at, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            r.id as string,
            r.name as string,
            Number(r.target_amount_minor ?? 0),
            Number(r.current_amount_minor ?? 0),
            (r.target_date as string | null) ?? null,
            Number(r.is_emergency_fund ?? 0),
            (r.icon as string) ?? 'PiggyBank',
            (r.color as string) ?? '#65A30D',
            Number(r.is_completed ?? 0),
            (r.completed_at as string | null) ?? null,
            r.created_at as string,
            r.updated_at as string,
          ],
        );
      }

      for (const r of t.savings_contributions) {
        await db.runAsync(
          `INSERT INTO savings_contributions (id, goal_id, account_id, type, amount_minor, note, contribution_date, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            r.id as string,
            r.goal_id as string,
            (r.account_id as string | null) ?? null,
            r.type as string,
            Number(r.amount_minor ?? 0),
            (r.note as string) ?? '',
            r.contribution_date as string,
            r.created_at as string,
          ],
        );
      }

      for (const r of t.reminders) {
        await db.runAsync(
          `INSERT INTO reminders (id, title, type, amount_minor, frequency, scheduled_date, scheduled_time, day_of_week, day_of_month, is_enabled, notification_id, related_id, notes, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            r.id as string,
            r.title as string,
            r.type as string,
            r.amount_minor !== null && r.amount_minor !== undefined ? Number(r.amount_minor) : null,
            r.frequency as string,
            r.scheduled_date as string,
            (r.scheduled_time as string) ?? '09:00',
            r.day_of_week !== null && r.day_of_week !== undefined ? Number(r.day_of_week) : null,
            r.day_of_month !== null && r.day_of_month !== undefined ? Number(r.day_of_month) : null,
            Number(r.is_enabled ?? 1),
            (r.notification_id as string | null) ?? null,
            (r.related_id as string | null) ?? null,
            (r.notes as string) ?? '',
            r.created_at as string,
            r.updated_at as string,
          ],
        );
      }

      for (const r of t.recurring_payments) {
        await db.runAsync(
          `INSERT INTO recurring_payments (id, title, account_id, category_id, amount_minor, frequency, next_due_date, is_subscription, is_active, notes, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            r.id as string,
            r.title as string,
            (r.account_id as string | null) ?? null,
            (r.category_id as string | null) ?? null,
            Number(r.amount_minor ?? 0),
            r.frequency as string,
            r.next_due_date as string,
            Number(r.is_subscription ?? 0),
            Number(r.is_active ?? 1),
            (r.notes as string) ?? '',
            r.created_at as string,
            r.updated_at as string,
          ],
        );
      }

      for (const r of t.notification_settings) {
        await db.runAsync(
          `INSERT INTO notification_settings (id, type, enabled, preferred_time, frequency, updated_at)
           VALUES (?, ?, ?, ?, ?, ?)`,
          [
            r.id as string,
            r.type as string,
            Number(r.enabled ?? 1),
            (r.preferred_time as string) ?? '20:00',
            (r.frequency as string) ?? 'daily',
            r.updated_at as string,
          ],
        );
      }

      for (const r of t.app_settings) {
        await db.runAsync(
          `INSERT INTO app_settings (key, value, updated_at)
           VALUES (?, ?, ?)`,
          [r.key as string, r.value as string, r.updated_at as string],
        );
      }
    });
  },
};
