import { getDatabase } from '@/database/client';
import { Transfer } from '@/types';
import { nowLocalIso } from '@/utils/date';
import { generateId } from '@/utils/id';

interface RawTransferRow {
  id: string;
  from_account_id: string;
  to_account_id: string;
  amount_minor: number;
  description: string;
  transfer_date: string;
  created_at: string;
  updated_at: string;
  from_account_name?: string;
  from_account_color?: string;
  to_account_name?: string;
  to_account_color?: string;
}

function mapRow(r: RawTransferRow): Transfer {
  return {
    id: r.id,
    fromAccountId: r.from_account_id,
    toAccountId: r.to_account_id,
    amountMinor: r.amount_minor,
    description: r.description,
    transferDate: r.transfer_date,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
    fromAccountName: r.from_account_name,
    fromAccountColor: r.from_account_color,
    toAccountName: r.to_account_name,
    toAccountColor: r.to_account_color,
  };
}

const BASE_SELECT = `
  SELECT
    tr.*,
    fa.name AS from_account_name,
    fa.color AS from_account_color,
    ta.name AS to_account_name,
    ta.color AS to_account_color
  FROM transfers tr
  JOIN accounts fa ON fa.id = tr.from_account_id
  JOIN accounts ta ON ta.id = tr.to_account_id
`;

export const transferRepository = {
  async getAll(options?: {
    accountId?: string;
    startDate?: string;
    endDate?: string;
    limit?: number;
  }): Promise<Transfer[]> {
    const db = await getDatabase();
    const conditions: string[] = [];
    const args: (string | number)[] = [];

    if (options?.accountId) {
      conditions.push('(tr.from_account_id = ? OR tr.to_account_id = ?)');
      args.push(options.accountId, options.accountId);
    }
    if (options?.startDate) {
      conditions.push('substr(tr.transfer_date, 1, 10) >= ?');
      args.push(options.startDate);
    }
    if (options?.endDate) {
      conditions.push('substr(tr.transfer_date, 1, 10) <= ?');
      args.push(options.endDate);
    }

    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    let limitClause = '';
    if (options?.limit !== undefined) {
      limitClause = 'LIMIT ?';
      args.push(options.limit);
    }

    const rows = await db.getAllAsync<RawTransferRow>(
      `${BASE_SELECT} ${where} ORDER BY tr.transfer_date DESC, tr.created_at DESC ${limitClause}`,
      args,
    );
    return rows.map(mapRow);
  },

  async getById(id: string): Promise<Transfer | null> {
    const db = await getDatabase();
    const row = await db.getFirstAsync<RawTransferRow>(
      `${BASE_SELECT} WHERE tr.id = ?`,
      [id],
    );
    return row ? mapRow(row) : null;
  },

  async create(input: {
    fromAccountId: string;
    toAccountId: string;
    amountMinor: number;
    description?: string;
    transferDate: string;
  }): Promise<Transfer> {
    if (input.fromAccountId === input.toAccountId) {
      throw new Error('Cannot transfer money to the same account.');
    }
    if (input.amountMinor <= 0) {
      throw new Error('Transfer amount must be greater than zero.');
    }

    const db = await getDatabase();
    const id = generateId('trf');
    const now = nowLocalIso();

    await db.withTransactionAsync(async () => {
      await db.runAsync(
        `INSERT INTO transfers (
          id, from_account_id, to_account_id, amount_minor, description,
          transfer_date, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          id,
          input.fromAccountId,
          input.toAccountId,
          Math.trunc(input.amountMinor),
          (input.description ?? '').trim(),
          input.transferDate,
          now,
          now,
        ],
      );
    });

    const created = await this.getById(id);
    if (!created) throw new Error('Failed to load created transfer.');
    return created;
  },

  async delete(id: string): Promise<void> {
    const db = await getDatabase();
    await db.runAsync('DELETE FROM transfers WHERE id = ?', [id]);
  },
};
