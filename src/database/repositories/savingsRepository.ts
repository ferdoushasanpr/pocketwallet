import { getDatabase } from '@/database/client';
import {
  SavingsContribution,
  SavingsContributionType,
  SavingsGoal,
} from '@/types';
import { nowLocalIso } from '@/utils/date';
import { generateId } from '@/utils/id';

interface RawGoalRow {
  id: string;
  name: string;
  target_amount_minor: number;
  current_amount_minor: number;
  target_date: string | null;
  is_emergency_fund: number;
  icon: string;
  color: string;
  is_completed: number;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
}

interface RawContributionRow {
  id: string;
  goal_id: string;
  account_id: string | null;
  type: SavingsContributionType;
  amount_minor: number;
  note: string;
  contribution_date: string;
  created_at: string;
  account_name?: string | null;
}

function mapGoal(r: RawGoalRow): SavingsGoal {
  return {
    id: r.id,
    name: r.name,
    targetAmountMinor: r.target_amount_minor,
    currentAmountMinor: r.current_amount_minor,
    targetDate: r.target_date,
    isEmergencyFund: r.is_emergency_fund === 1,
    icon: r.icon,
    color: r.color,
    isCompleted: r.is_completed === 1,
    completedAt: r.completed_at,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

function mapContribution(r: RawContributionRow): SavingsContribution {
  return {
    id: r.id,
    goalId: r.goal_id,
    accountId: r.account_id,
    type: r.type,
    amountMinor: r.amount_minor,
    note: r.note,
    contributionDate: r.contribution_date,
    createdAt: r.created_at,
    accountName: r.account_name ?? null,
  };
}

export const savingsRepository = {
  async getAllGoals(): Promise<SavingsGoal[]> {
    const db = await getDatabase();
    const rows = await db.getAllAsync<RawGoalRow>(
      'SELECT * FROM savings_goals ORDER BY is_completed ASC, is_emergency_fund DESC, created_at DESC',
    );
    return rows.map(mapGoal);
  },

  async getGoalById(id: string): Promise<SavingsGoal | null> {
    const db = await getDatabase();
    const row = await db.getFirstAsync<RawGoalRow>(
      'SELECT * FROM savings_goals WHERE id = ?',
      [id],
    );
    return row ? mapGoal(row) : null;
  },

  async createGoal(input: {
    name: string;
    targetAmountMinor: number;
    targetDate: string | null;
    isEmergencyFund: boolean;
    icon: string;
    color: string;
  }): Promise<SavingsGoal> {
    const db = await getDatabase();
    const id = generateId('sav');
    const now = nowLocalIso();

    await db.runAsync(
      `INSERT INTO savings_goals (
        id, name, target_amount_minor, current_amount_minor, target_date,
        is_emergency_fund, icon, color, is_completed, completed_at, created_at, updated_at
      ) VALUES (?, ?, ?, 0, ?, ?, ?, ?, 0, NULL, ?, ?)`,
      [
        id,
        input.name.trim(),
        Math.trunc(input.targetAmountMinor),
        input.targetDate,
        input.isEmergencyFund ? 1 : 0,
        input.icon,
        input.color,
        now,
        now,
      ],
    );

    const created = await this.getGoalById(id);
    if (!created) throw new Error('Failed to load created savings goal.');
    return created;
  },

  async updateGoal(
    id: string,
    patch: Partial<{
      name: string;
      targetAmountMinor: number;
      targetDate: string | null;
      isEmergencyFund: boolean;
      icon: string;
      color: string;
    }>,
  ): Promise<SavingsGoal> {
    const db = await getDatabase();
    const existing = await this.getGoalById(id);
    if (!existing) throw new Error('Savings goal not found.');

    const nextTarget =
      patch.targetAmountMinor !== undefined
        ? Math.trunc(patch.targetAmountMinor)
        : existing.targetAmountMinor;
    const isCompleted = existing.currentAmountMinor >= nextTarget;
    const now = nowLocalIso();

    await db.runAsync(
      `UPDATE savings_goals SET
        name = ?, target_amount_minor = ?, target_date = ?, is_emergency_fund = ?,
        icon = ?, color = ?, is_completed = ?, completed_at = ?, updated_at = ?
       WHERE id = ?`,
      [
        patch.name !== undefined ? patch.name.trim() : existing.name,
        nextTarget,
        patch.targetDate !== undefined ? patch.targetDate : existing.targetDate,
        patch.isEmergencyFund !== undefined
          ? patch.isEmergencyFund
            ? 1
            : 0
          : existing.isEmergencyFund
            ? 1
            : 0,
        patch.icon ?? existing.icon,
        patch.color ?? existing.color,
        isCompleted ? 1 : 0,
        isCompleted ? existing.completedAt ?? now : null,
        now,
        id,
      ],
    );

    const updated = await this.getGoalById(id);
    if (!updated) throw new Error('Failed to load updated savings goal.');
    return updated;
  },

  async deleteGoal(id: string): Promise<void> {
    const db = await getDatabase();
    await db.runAsync('DELETE FROM savings_goals WHERE id = ?', [id]);
  },

  async getContributions(goalId: string): Promise<SavingsContribution[]> {
    const db = await getDatabase();
    const rows = await db.getAllAsync<RawContributionRow>(
      `SELECT sc.*, a.name AS account_name
       FROM savings_contributions sc
       LEFT JOIN accounts a ON a.id = sc.account_id
       WHERE sc.goal_id = ?
       ORDER BY sc.contribution_date DESC, sc.created_at DESC`,
      [goalId],
    );
    return rows.map(mapContribution);
  },

  async recordContribution(input: {
    goalId: string;
    accountId: string | null;
    type: SavingsContributionType;
    amountMinor: number;
    note?: string;
    contributionDate?: string;
  }): Promise<{ goal: SavingsGoal; justCompleted: boolean }> {
    const db = await getDatabase();
    const amount = Math.trunc(input.amountMinor);
    if (amount <= 0) {
      throw new Error('Contribution amount must be greater than zero.');
    }

    let justCompleted = false;
    await db.withTransactionAsync(async () => {
      const goalRow = await db.getFirstAsync<RawGoalRow>(
        'SELECT * FROM savings_goals WHERE id = ?',
        [input.goalId],
      );
      if (!goalRow) throw new Error('Savings goal not found.');

      const nextAmount =
        input.type === 'deposit'
          ? goalRow.current_amount_minor + amount
          : goalRow.current_amount_minor - amount;

      if (nextAmount < 0) {
        throw new Error('Cannot withdraw more than the current saved amount.');
      }

      const wasCompleted = goalRow.is_completed === 1;
      const nowCompleted = nextAmount >= goalRow.target_amount_minor;
      justCompleted = !wasCompleted && nowCompleted;
      const now = nowLocalIso();

      await db.runAsync(
        `INSERT INTO savings_contributions (
          id, goal_id, account_id, type, amount_minor, note, contribution_date, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          generateId('sc'),
          input.goalId,
          input.accountId,
          input.type,
          amount,
          (input.note ?? '').trim(),
          input.contributionDate ?? now,
          now,
        ],
      );

      await db.runAsync(
        `UPDATE savings_goals SET
          current_amount_minor = ?,
          is_completed = ?,
          completed_at = ?,
          updated_at = ?
         WHERE id = ?`,
        [
          nextAmount,
          nowCompleted ? 1 : 0,
          nowCompleted ? goalRow.completed_at ?? now : null,
          now,
          input.goalId,
        ],
      );
    });

    const updated = await this.getGoalById(input.goalId);
    if (!updated) throw new Error('Failed to reload savings goal.');
    return { goal: updated, justCompleted };
  },
};
