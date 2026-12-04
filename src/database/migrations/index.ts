import { SQLiteDatabase } from 'expo-sqlite';

import {
  DEFAULT_EXPENSE_CATEGORIES,
  DEFAULT_INCOME_CATEGORIES,
} from '@/constants/defaults';
import { SCHEMA_V1_SQL } from '@/database/schema/v1';
import { NotificationSettingType } from '@/types';
import { nowLocalIso } from '@/utils/date';

export interface Migration {
  version: number;
  name: string;
  up: (db: SQLiteDatabase) => Promise<void>;
}

const DEFAULT_NOTIFICATION_SETTINGS: {
  id: string;
  type: NotificationSettingType;
  enabled: number;
  preferredTime: string;
  frequency: string;
}[] = [
  { id: 'ns_daily_exp', type: 'daily_expense_reminder', enabled: 1, preferredTime: '20:30', frequency: 'daily' },
  { id: 'ns_budget', type: 'budget_alerts', enabled: 1, preferredTime: '09:00', frequency: 'daily' },
  { id: 'ns_recurring', type: 'recurring_payments', enabled: 1, preferredTime: '09:00', frequency: 'daily' },
  { id: 'ns_bills', type: 'upcoming_bills', enabled: 1, preferredTime: '09:00', frequency: 'daily' },
  { id: 'ns_subs', type: 'subscriptions', enabled: 1, preferredTime: '10:00', frequency: 'monthly' },
  { id: 'ns_savings', type: 'savings_goals', enabled: 1, preferredTime: '18:00', frequency: 'weekly' },
  { id: 'ns_weekly', type: 'weekly_summary', enabled: 1, preferredTime: '19:00', frequency: 'weekly' },
  { id: 'ns_monthly', type: 'monthly_summary', enabled: 1, preferredTime: '19:00', frequency: 'monthly' },
];

const DEFAULT_APP_SETTINGS: Record<string, string> = {
  theme: 'system',
  currency: 'BDT',
  date_format: 'DD/MM/YYYY',
  first_day_of_week: '6', // Saturday default (configurable in Onboarding & Settings)
  profile_name: '',
  profile_email: '',
  profile_phone: '',
  profile_bio: '',
  profile_photo_uri: '',
  onboarding_completed: 'false',
  pin_enabled: 'false',
  biometric_enabled: 'false',
  auto_lock_seconds: '0',
};

export const MIGRATIONS: Migration[] = [
  {
    version: 1,
    name: 'initial_schema_and_seeds',
    up: async (db: SQLiteDatabase) => {
      await db.execAsync(SCHEMA_V1_SQL);
      const now = nowLocalIso();

      // Seed default expense & income categories
      const allCategories = [
        ...DEFAULT_EXPENSE_CATEGORIES,
        ...DEFAULT_INCOME_CATEGORIES,
      ];
      for (const cat of allCategories) {
        await db.runAsync(
          `INSERT OR IGNORE INTO categories (id, name, type, icon, color, is_default, sort_order, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, 1, ?, ?, ?)`,
          [cat.id, cat.name, cat.type, cat.icon, cat.color, cat.sortOrder, now, now],
        );
      }

      // Seed default Cash Wallet account so users always have a ready account
      await db.runAsync(
        `INSERT OR IGNORE INTO accounts (id, name, type, provider, icon, color, opening_balance_minor, currency, is_active, include_in_total, created_at, updated_at)
         VALUES ('acc_default_cash', 'Cash Wallet', 'cash', 'Cash', 'Banknote', '#65A30D', 0, 'BDT', 1, 1, ?, ?)`,
        [now, now],
      );

      // Seed notification settings
      for (const ns of DEFAULT_NOTIFICATION_SETTINGS) {
        await db.runAsync(
          `INSERT OR IGNORE INTO notification_settings (id, type, enabled, preferred_time, frequency, updated_at)
           VALUES (?, ?, ?, ?, ?, ?)`,
          [ns.id, ns.type, ns.enabled, ns.preferredTime, ns.frequency, now],
        );
      }

      // Seed default app settings
      for (const [key, value] of Object.entries(DEFAULT_APP_SETTINGS)) {
        await db.runAsync(
          `INSERT OR IGNORE INTO app_settings (key, value, updated_at) VALUES (?, ?, ?)`,
          [key, value, now],
        );
      }
    },
  },
];

export async function runMigrations(db: SQLiteDatabase): Promise<void> {
  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version INTEGER PRIMARY KEY,
      name TEXT NOT NULL,
      applied_at TEXT NOT NULL
    );
  `);

  const rows = await db.getAllAsync<{ version: number }>(
    'SELECT version FROM schema_migrations ORDER BY version ASC',
  );
  const applied = new Set(rows.map((r) => r.version));

  for (const migration of MIGRATIONS) {
    if (applied.has(migration.version)) continue;

    await db.withTransactionAsync(async () => {
      await migration.up(db);
      await db.runAsync(
        'INSERT INTO schema_migrations (version, name, applied_at) VALUES (?, ?, ?)',
        [migration.version, migration.name, nowLocalIso()],
      );
    });
  }
}
