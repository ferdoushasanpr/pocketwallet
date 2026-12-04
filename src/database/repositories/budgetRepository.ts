import { getDatabase } from '@/database/client';
import { Budget, BudgetPeriodType } from '@/types';
import { nowLocalIso, todayDateString } from '@/utils/date';
import { generateId } from '@/utils/id';

interface RawBudgetRow {
  id: string;
  name: string;
  category_id: string | null;
  period_type: BudgetPeriodType;
  amount_minor: number;
  carry_forward: number;
  alert_thresholds: string;
  is_active: number;
  start_date: string;
  created_at: string;
  updated_at: string;
}

function parseThresholds(raw: string): number[] {
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed
        .map((n) => Number(n))
        .filter((n) => Number.isFinite(n) && n > 0)
        .sort((a, b) => a - b);
    }
  } catch {
    // Fallback
  }
  return [50, 75, 90, 100];
}

function mapRow(r: RawBudgetRow): Budget {
  return {
    id: r.id,
    name: r.name,
    categoryId: r.category_id,
    periodType: r.period_type,
    amountMinor: r.amount_minor,
    carryForward: r.carry_forward === 1,
    alertThresholds: parseThresholds(r.alert_thresholds),
    isActive: r.is_active === 1,
    startDate: r.start_date,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

export const budgetRepository = {
  async getAll(includeInactive = true): Promise<Budget[]> {
    const db = await getDatabase();
    const where = includeInactive ? '' : 'WHERE is_active = 1';
    const rows = await db.getAllAsync<RawBudgetRow>(
      `SELECT * FROM budgets ${where} ORDER BY is_active DESC, created_at DESC`,
    );
    return rows.map(mapRow);
  },

  async getById(id: string): Promise<Budget | null> {
    const db = await getDatabase();
    const row = await db.getFirstAsync<RawBudgetRow>(
      'SELECT * FROM budgets WHERE id = ?',
      [id],
    );
    return row ? mapRow(row) : null;
  },

  async create(input: {
    name: string;
    categoryId: string | null;
    periodType: BudgetPeriodType;
    amountMinor: number;
    carryForward: boolean;
    alertThresholds: number[];
    startDate?: string;
  }): Promise<Budget> {
    const db = await getDatabase();
    const id = generateId('bdg');
    const now = nowLocalIso();
    const thresholds = JSON.stringify(
      Array.from(new Set(input.alertThresholds)).sort((a, b) => a - b),
    );

    await db.runAsync(
      `INSERT INTO budgets (
        id, name, category_id, period_type, amount_minor, carry_forward,
        alert_thresholds, is_active, start_date, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?)`,
      [
        id,
        input.name.trim(),
        input.categoryId,
        input.periodType,
        Math.trunc(input.amountMinor),
        input.carryForward ? 1 : 0,
        thresholds,
        input.startDate ?? todayDateString(),
        now,
        now,
      ],
    );

    const created = await this.getById(id);
    if (!created) throw new Error('Failed to load created budget.');
    return created;
  },

  async update(
    id: string,
    patch: Partial<{
      name: string;
      categoryId: string | null;
      periodType: BudgetPeriodType;
      amountMinor: number;
      carryForward: boolean;
      alertThresholds: number[];
      isActive: boolean;
    }>,
  ): Promise<Budget> {
    const db = await getDatabase();
    const existing = await this.getById(id);
    if (!existing) throw new Error('Budget not found.');

    const thresholds = patch.alertThresholds
      ? JSON.stringify(Array.from(new Set(patch.alertThresholds)).sort((a, b) => a - b))
      : JSON.stringify(existing.alertThresholds);

    await db.runAsync(
      `UPDATE budgets SET
        name = ?, category_id = ?, period_type = ?, amount_minor = ?,
        carry_forward = ?, alert_thresholds = ?, is_active = ?, updated_at = ?
       WHERE id = ?`,
      [
        patch.name !== undefined ? patch.name.trim() : existing.name,
        patch.categoryId !== undefined ? patch.categoryId : existing.categoryId,
        patch.periodType ?? existing.periodType,
        patch.amountMinor !== undefined ? Math.trunc(patch.amountMinor) : existing.amountMinor,
        patch.carryForward !== undefined
          ? patch.carryForward
            ? 1
            : 0
          : existing.carryForward
            ? 1
            : 0,
        thresholds,
        patch.isActive !== undefined ? (patch.isActive ? 1 : 0) : existing.isActive ? 1 : 0,
        nowLocalIso(),
        id,
      ],
    );

    const updated = await this.getById(id);
    if (!updated) throw new Error('Failed to load updated budget.');
    return updated;
  },

  async delete(id: string): Promise<void> {
    const db = await getDatabase();
    await db.runAsync('DELETE FROM budgets WHERE id = ?', [id]);
  },

  async getSpentForRange(
    categoryId: string | null,
    startDate: string,
    endDate: string,
  ): Promise<number> {
    const db = await getDatabase();
    const row = categoryId
      ? await db.getFirstAsync<{ spent: number }>(
          `SELECT COALESCE(SUM(amount_minor), 0) AS spent
           FROM transactions
           WHERE type = 'expense' AND category_id = ?
             AND substr(transaction_date, 1, 10) >= ?
             AND substr(transaction_date, 1, 10) <= ?`,
          [categoryId, startDate, endDate],
        )
      : await db.getFirstAsync<{ spent: number }>(
          `SELECT COALESCE(SUM(amount_minor), 0) AS spent
           FROM transactions
           WHERE type = 'expense'
             AND substr(transaction_date, 1, 10) >= ?
             AND substr(transaction_date, 1, 10) <= ?`,
          [startDate, endDate],
        );

    return row?.spent ?? 0;
  },

  async getTriggeredThresholds(budgetId: string, periodKey: string): Promise<number[]> {
    const db = await getDatabase();
    const rows = await db.getAllAsync<{ threshold: number }>(
      'SELECT threshold FROM budget_alert_logs WHERE budget_id = ? AND period_key = ?',
      [budgetId, periodKey],
    );
    return rows.map((r) => r.threshold);
  },

  async markThresholdTriggered(
    budgetId: string,
    periodKey: string,
    threshold: number,
  ): Promise<boolean> {
    const db = await getDatabase();
    const res = await db.runAsync(
      `INSERT OR IGNORE INTO budget_alert_logs (id, budget_id, period_key, threshold, triggered_at)
       VALUES (?, ?, ?, ?, ?)`,
      [generateId('bal'), budgetId, periodKey, threshold, nowLocalIso()],
    );
    return res.changes > 0;
  },
};
