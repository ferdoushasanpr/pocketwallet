import { getDatabase } from '@/database/client';
import { Reminder, ReminderFrequency, ReminderType } from '@/types';
import { nowLocalIso } from '@/utils/date';
import { generateId } from '@/utils/id';

interface RawReminderRow {
  id: string;
  title: string;
  type: ReminderType;
  amount_minor: number | null;
  frequency: ReminderFrequency;
  scheduled_date: string;
  scheduled_time: string;
  day_of_week: number | null;
  day_of_month: number | null;
  is_enabled: number;
  notification_id: string | null;
  related_id: string | null;
  notes: string;
  created_at: string;
  updated_at: string;
}

function mapRow(r: RawReminderRow): Reminder {
  return {
    id: r.id,
    title: r.title,
    type: r.type,
    amountMinor: r.amount_minor,
    frequency: r.frequency,
    scheduledDate: r.scheduled_date,
    scheduledTime: r.scheduled_time,
    dayOfWeek: r.day_of_week,
    dayOfMonth: r.day_of_month,
    isEnabled: r.is_enabled === 1,
    notificationId: r.notification_id,
    relatedId: r.related_id,
    notes: r.notes,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

export const reminderRepository = {
  async getAll(): Promise<Reminder[]> {
    const db = await getDatabase();
    const rows = await db.getAllAsync<RawReminderRow>(
      'SELECT * FROM reminders ORDER BY is_enabled DESC, scheduled_date ASC, scheduled_time ASC',
    );
    return rows.map(mapRow);
  },

  async getById(id: string): Promise<Reminder | null> {
    const db = await getDatabase();
    const row = await db.getFirstAsync<RawReminderRow>(
      'SELECT * FROM reminders WHERE id = ?',
      [id],
    );
    return row ? mapRow(row) : null;
  },

  async create(input: {
    title: string;
    type: ReminderType;
    amountMinor?: number | null;
    frequency: ReminderFrequency;
    scheduledDate: string;
    scheduledTime: string;
    dayOfWeek?: number | null;
    dayOfMonth?: number | null;
    isEnabled?: boolean;
    notificationId?: string | null;
    relatedId?: string | null;
    notes?: string;
  }): Promise<Reminder> {
    const db = await getDatabase();
    const id = generateId('rem');
    const now = nowLocalIso();

    await db.runAsync(
      `INSERT INTO reminders (
        id, title, type, amount_minor, frequency, scheduled_date, scheduled_time,
        day_of_week, day_of_month, is_enabled, notification_id, related_id, notes,
        created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        input.title.trim(),
        input.type,
        input.amountMinor ?? null,
        input.frequency,
        input.scheduledDate,
        input.scheduledTime,
        input.dayOfWeek ?? null,
        input.dayOfMonth ?? null,
        input.isEnabled === false ? 0 : 1,
        input.notificationId ?? null,
        input.relatedId ?? null,
        (input.notes ?? '').trim(),
        now,
        now,
      ],
    );

    const created = await this.getById(id);
    if (!created) throw new Error('Failed to load created reminder.');
    return created;
  },

  async update(
    id: string,
    patch: Partial<{
      title: string;
      type: ReminderType;
      amountMinor: number | null;
      frequency: ReminderFrequency;
      scheduledDate: string;
      scheduledTime: string;
      dayOfWeek: number | null;
      dayOfMonth: number | null;
      isEnabled: boolean;
      notificationId: string | null;
      notes: string;
    }>,
  ): Promise<Reminder> {
    const db = await getDatabase();
    const existing = await this.getById(id);
    if (!existing) throw new Error('Reminder not found.');

    await db.runAsync(
      `UPDATE reminders SET
        title = ?, type = ?, amount_minor = ?, frequency = ?, scheduled_date = ?,
        scheduled_time = ?, day_of_week = ?, day_of_month = ?, is_enabled = ?,
        notification_id = ?, notes = ?, updated_at = ?
       WHERE id = ?`,
      [
        patch.title !== undefined ? patch.title.trim() : existing.title,
        patch.type ?? existing.type,
        patch.amountMinor !== undefined ? patch.amountMinor : existing.amountMinor,
        patch.frequency ?? existing.frequency,
        patch.scheduledDate ?? existing.scheduledDate,
        patch.scheduledTime ?? existing.scheduledTime,
        patch.dayOfWeek !== undefined ? patch.dayOfWeek : existing.dayOfWeek,
        patch.dayOfMonth !== undefined ? patch.dayOfMonth : existing.dayOfMonth,
        patch.isEnabled !== undefined ? (patch.isEnabled ? 1 : 0) : existing.isEnabled ? 1 : 0,
        patch.notificationId !== undefined ? patch.notificationId : existing.notificationId,
        patch.notes !== undefined ? patch.notes.trim() : existing.notes,
        nowLocalIso(),
        id,
      ],
    );

    const updated = await this.getById(id);
    if (!updated) throw new Error('Failed to load updated reminder.');
    return updated;
  },

  async delete(id: string): Promise<void> {
    const db = await getDatabase();
    await db.runAsync('DELETE FROM reminders WHERE id = ?', [id]);
  },
};
