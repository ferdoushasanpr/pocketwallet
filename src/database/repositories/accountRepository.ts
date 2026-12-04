import { getDatabase } from '@/database/client';
import { Account, AccountType } from '@/types';
import { calculateAccountBalance } from '@/utils/calculations';
import { nowLocalIso } from '@/utils/date';
import { generateId } from '@/utils/id';

interface RawAccountRow {
  id: string;
  name: string;
  type: AccountType;
  provider: string;
  icon: string;
  color: string;
  opening_balance_minor: number;
  currency: string;
  is_active: number;
  include_in_total: number;
  created_at: string;
  updated_at: string;
  income_minor: number;
  expense_minor: number;
  incoming_transfers_minor: number;
  outgoing_transfers_minor: number;
  net_savings_minor: number;
}

const ACCOUNT_WITH_BALANCES_QUERY = `
  SELECT
    a.*,
    COALESCE((SELECT SUM(t.amount_minor) FROM transactions t WHERE t.account_id = a.id AND t.type = 'income'), 0) AS income_minor,
    COALESCE((SELECT SUM(t.amount_minor) FROM transactions t WHERE t.account_id = a.id AND t.type = 'expense'), 0) AS expense_minor,
    COALESCE((SELECT SUM(tr.amount_minor) FROM transfers tr WHERE tr.to_account_id = a.id), 0) AS incoming_transfers_minor,
    COALESCE((SELECT SUM(tr.amount_minor) FROM transfers tr WHERE tr.from_account_id = a.id), 0) AS outgoing_transfers_minor,
    COALESCE((
      SELECT SUM(CASE WHEN sc.type = 'deposit' THEN sc.amount_minor ELSE -sc.amount_minor END)
      FROM savings_contributions sc
      WHERE sc.account_id = a.id
    ), 0) AS net_savings_minor
  FROM accounts a
`;

function mapRow(row: RawAccountRow): Account {
  const currentBalanceMinor = calculateAccountBalance({
    openingBalanceMinor: row.opening_balance_minor,
    incomeMinor: row.income_minor,
    expenseMinor: row.expense_minor,
    incomingTransfersMinor: row.incoming_transfers_minor,
    outgoingTransfersMinor: row.outgoing_transfers_minor,
    netSavingsAllocatedMinor: row.net_savings_minor,
  });

  return {
    id: row.id,
    name: row.name,
    type: row.type,
    provider: row.provider,
    icon: row.icon,
    color: row.color,
    openingBalanceMinor: row.opening_balance_minor,
    currentBalanceMinor,
    currency: row.currency,
    isActive: row.is_active === 1,
    includeInTotal: row.include_in_total === 1,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export const accountRepository = {
  async getAll(includeInactive = true): Promise<Account[]> {
    const db = await getDatabase();
    const whereClause = includeInactive ? '' : 'WHERE a.is_active = 1';
    const rows = await db.getAllAsync<RawAccountRow>(
      `${ACCOUNT_WITH_BALANCES_QUERY} ${whereClause} ORDER BY a.is_active DESC, a.created_at ASC`,
    );
    return rows.map(mapRow);
  },

  async getById(id: string): Promise<Account | null> {
    const db = await getDatabase();
    const row = await db.getFirstAsync<RawAccountRow>(
      `${ACCOUNT_WITH_BALANCES_QUERY} WHERE a.id = ?`,
      [id],
    );
    return row ? mapRow(row) : null;
  },

  async create(input: {
    name: string;
    type: AccountType;
    provider: string;
    icon: string;
    color: string;
    openingBalanceMinor: number;
    currency: string;
    includeInTotal?: boolean;
  }): Promise<Account> {
    const db = await getDatabase();
    const id = generateId('acc');
    const now = nowLocalIso();

    await db.runAsync(
      `INSERT INTO accounts (
        id, name, type, provider, icon, color, opening_balance_minor,
        currency, is_active, include_in_total, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?)`,
      [
        id,
        input.name.trim(),
        input.type,
        input.provider.trim(),
        input.icon,
        input.color,
        Math.trunc(input.openingBalanceMinor),
        input.currency,
        input.includeInTotal === false ? 0 : 1,
        now,
        now,
      ],
    );

    const created = await this.getById(id);
    if (!created) throw new Error('Failed to load created account.');
    return created;
  },

  async update(
    id: string,
    patch: Partial<{
      name: string;
      type: AccountType;
      provider: string;
      icon: string;
      color: string;
      openingBalanceMinor: number;
      isActive: boolean;
      includeInTotal: boolean;
    }>,
  ): Promise<Account> {
    const db = await getDatabase();
    const existing = await this.getById(id);
    if (!existing) throw new Error('Account not found.');

    await db.runAsync(
      `UPDATE accounts SET
        name = ?, type = ?, provider = ?, icon = ?, color = ?,
        opening_balance_minor = ?, is_active = ?, include_in_total = ?, updated_at = ?
       WHERE id = ?`,
      [
        patch.name !== undefined ? patch.name.trim() : existing.name,
        patch.type ?? existing.type,
        patch.provider !== undefined ? patch.provider.trim() : existing.provider,
        patch.icon ?? existing.icon,
        patch.color ?? existing.color,
        patch.openingBalanceMinor !== undefined
          ? Math.trunc(patch.openingBalanceMinor)
          : existing.openingBalanceMinor,
        patch.isActive !== undefined ? (patch.isActive ? 1 : 0) : existing.isActive ? 1 : 0,
        patch.includeInTotal !== undefined
          ? patch.includeInTotal
            ? 1
            : 0
          : existing.includeInTotal
            ? 1
            : 0,
        nowLocalIso(),
        id,
      ],
    );

    const updated = await this.getById(id);
    if (!updated) throw new Error('Failed to reload updated account.');
    return updated;
  },

  async getReferenceCounts(id: string): Promise<{
    transactions: number;
    transfers: number;
    savingsLinks: number;
  }> {
    const db = await getDatabase();
    const txRes = await db.getFirstAsync<{ cnt: number }>(
      'SELECT COUNT(*) AS cnt FROM transactions WHERE account_id = ?',
      [id],
    );
    const trRes = await db.getFirstAsync<{ cnt: number }>(
      'SELECT COUNT(*) AS cnt FROM transfers WHERE from_account_id = ? OR to_account_id = ?',
      [id, id],
    );
    const savRes = await db.getFirstAsync<{ cnt: number }>(
      'SELECT COUNT(*) AS cnt FROM savings_contributions WHERE account_id = ?',
      [id],
    );
    return {
      transactions: txRes?.cnt ?? 0,
      transfers: trRes?.cnt ?? 0,
      savingsLinks: savRes?.cnt ?? 0,
    };
  },

  async deleteSafe(id: string): Promise<{ deleted: boolean; reason?: string }> {
    const db = await getDatabase();
    const totalAccounts = await db.getFirstAsync<{ cnt: number }>(
      'SELECT COUNT(*) AS cnt FROM accounts WHERE is_active = 1',
    );
    const target = await this.getById(id);
    if (!target) return { deleted: false, reason: 'Account not found.' };

    if (target.isActive && (totalAccounts?.cnt ?? 0) <= 1) {
      return {
        deleted: false,
        reason: 'At least one active account must remain in PocketWallet.',
      };
    }

    const refs = await this.getReferenceCounts(id);
    if (refs.transactions > 0 || refs.transfers > 0) {
      return {
        deleted: false,
        reason: `This account has ${refs.transactions} transaction(s) and ${refs.transfers} transfer(s). Archive it instead to preserve historical balances, or delete its records first.`,
      };
    }

    await db.runAsync('DELETE FROM accounts WHERE id = ?', [id]);
    return { deleted: true };
  },
};
