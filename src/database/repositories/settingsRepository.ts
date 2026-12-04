import { getDatabase } from '@/database/client';
import {
  AppSettings,
  DateFormatPreference,
  FirstDayOfWeek,
  NotificationSetting,
  NotificationSettingType,
  ReminderFrequency,
  ThemePreference,
} from '@/types';
import { nowLocalIso } from '@/utils/date';

export const settingsRepository = {
  async getAppSettings(): Promise<AppSettings> {
    const db = await getDatabase();
    const rows = await db.getAllAsync<{ key: string; value: string }>(
      'SELECT key, value FROM app_settings',
    );
    const map = Object.fromEntries(rows.map((r) => [r.key, r.value]));

    const firstDayRaw = parseInt(map.first_day_of_week ?? '6', 10);
    const firstDayOfWeek: FirstDayOfWeek =
      firstDayRaw === 0 || firstDayRaw === 1 || firstDayRaw === 6
        ? firstDayRaw
        : 6;

    return {
      theme: (map.theme as ThemePreference) || 'system',
      currency: map.currency || 'BDT',
      dateFormat: (map.date_format as DateFormatPreference) || 'DD/MM/YYYY',
      firstDayOfWeek,
      profileName: map.profile_name ?? '',
      profileEmail: map.profile_email ?? '',
      profilePhone: map.profile_phone ?? '',
      profileBio: map.profile_bio ?? '',
      profilePhotoUri: map.profile_photo_uri || null,
      onboardingCompleted: map.onboarding_completed === 'true',
      pinEnabled: map.pin_enabled === 'true',
      biometricEnabled: map.biometric_enabled === 'true',
      autoLockSeconds: parseInt(map.auto_lock_seconds ?? '0', 10) || 0,
    };
  },

  async setSetting(key: string, value: string): Promise<void> {
    const db = await getDatabase();
    await db.runAsync(
      `INSERT INTO app_settings (key, value, updated_at)
       VALUES (?, ?, ?)
       ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
      [key, value, nowLocalIso()],
    );
  },

  async setMultipleSettings(entries: Record<string, string>): Promise<void> {
    const db = await getDatabase();
    const now = nowLocalIso();
    await db.withTransactionAsync(async () => {
      for (const [key, value] of Object.entries(entries)) {
        await db.runAsync(
          `INSERT INTO app_settings (key, value, updated_at)
           VALUES (?, ?, ?)
           ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
          [key, value, now],
        );
      }
    });
  },

  async getNotificationSettings(): Promise<NotificationSetting[]> {
    const db = await getDatabase();
    const rows = await db.getAllAsync<{
      id: string;
      type: NotificationSettingType;
      enabled: number;
      preferred_time: string;
      frequency: ReminderFrequency;
      updated_at: string;
    }>('SELECT * FROM notification_settings ORDER BY id ASC');

    return rows.map((r) => ({
      id: r.id,
      type: r.type,
      enabled: r.enabled === 1,
      preferredTime: r.preferred_time,
      frequency: r.frequency,
      updatedAt: r.updated_at,
    }));
  },

  async updateNotificationSetting(
    type: NotificationSettingType,
    patch: { enabled?: boolean; preferredTime?: string; frequency?: ReminderFrequency },
  ): Promise<void> {
    const db = await getDatabase();
    const existing = await db.getFirstAsync<{
      enabled: number;
      preferred_time: string;
      frequency: string;
    }>('SELECT enabled, preferred_time, frequency FROM notification_settings WHERE type = ?', [type]);
    if (!existing) return;

    await db.runAsync(
      `UPDATE notification_settings
       SET enabled = ?, preferred_time = ?, frequency = ?, updated_at = ?
       WHERE type = ?`,
      [
        patch.enabled !== undefined ? (patch.enabled ? 1 : 0) : existing.enabled,
        patch.preferredTime ?? existing.preferred_time,
        patch.frequency ?? existing.frequency,
        nowLocalIso(),
        type,
      ],
    );
  },
};
