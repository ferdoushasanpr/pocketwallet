import { getDatabase } from '@/database/client';
import {
  PaymentMethod,
  Transaction,
  TransactionFilter,
  TransactionType,
} from '@/types';
import { nowLocalIso } from '@/utils/date';
import { generateId } from '@/utils/id';

interface RawTransactionRow {
  id: string;
  account_id: string;
  category_id: string;
  type: TransactionType;
  amount_minor: number;
  description: string;
  source: string;
  transaction_date: string;
  payment_method: PaymentMethod;
  receipt_uri: string | null;
  created_at: string;
  updated_at: string;
  account_name?: string;
  account_color?: string;
  account_icon?: string;
  category_name?: string;
  category_icon?: string;
  category_color?: string;
}

function mapRow(r: RawTransactionRow): Transaction {
  return {
    id: r.id,
    accountId: r.account_id,
    categoryId: r.category_id,
    type: r.type,
    amountMinor: r.amount_minor,
    description: r.description,
    source: r.source,
    transactionDate: r.transaction_date,
    paymentMethod: r.payment_method,
    receiptUri: r.receipt_uri,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
    accountName: r.account_name,
    accountColor: r.account_color,
    accountIcon: r.account_icon,
    categoryName: r.category_name,
    categoryIcon: r.category_icon,
    categoryColor: r.category_color,
  };
}

const BASE_SELECT = `
  SELECT
    t.*,
    a.name AS account_name,
    a.color AS account_color,
    a.icon AS account_icon,
    c.name AS category_name,
    c.icon AS category_icon,
    c.color AS category_color
  FROM transactions t
  JOIN accounts a ON a.id = t.account_id
  JOIN categories c ON c.id = t.category_id
`;

export const transactionRepository = {
  async query(filter: TransactionFilter = {}): Promise<Transaction[]> {
    const db = await getDatabase();
    const conditions: string[] = [];
    const args: (string | number)[] = [];

    if (filter.type && filter.type !== 'all') {
      conditions.push('t.type = ?');
      args.push(filter.type);
    }
    if (filter.categoryId) {
      conditions.push('t.category_id = ?');
      args.push(filter.categoryId);
    }
    if (filter.accountId) {
      conditions.push('t.account_id = ?');
      args.push(filter.accountId);
    }
    if (filter.paymentMethod) {
      conditions.push('t.payment_method = ?');
      args.push(filter.paymentMethod);
    }
    if (filter.startDate) {
      conditions.push('substr(t.transaction_date, 1, 10) >= ?');
      args.push(filter.startDate);
    }
    if (filter.endDate) {
      conditions.push('substr(t.transaction_date, 1, 10) <= ?');
      args.push(filter.endDate);
    }
    if (filter.minAmountMinor !== undefined && filter.minAmountMinor !== null) {
      conditions.push('t.amount_minor >= ?');
      args.push(filter.minAmountMinor);
    }
    if (filter.maxAmountMinor !== undefined && filter.maxAmountMinor !== null) {
      conditions.push('t.amount_minor <= ?');
      args.push(filter.maxAmountMinor);
    }
    if (filter.search && filter.search.trim().length > 0) {
      const term = `%${filter.search.trim()}%`;
      conditions.push(
        '(t.description LIKE ? OR t.source LIKE ? OR c.name LIKE ? OR a.name LIKE ?)',
      );
      args.push(term, term, term, term);
    }

    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    let orderBy = 't.transaction_date DESC, t.created_at DESC';
    switch (filter.sortBy) {
      case 'oldest':
        orderBy = 't.transaction_date ASC, t.created_at ASC';
        break;
      case 'highest_amount':
        orderBy = 't.amount_minor DESC, t.transaction_date DESC';
        break;
      case 'lowest_amount':
        orderBy = 't.amount_minor ASC, t.transaction_date DESC';
        break;
      case 'newest':
      default:
        orderBy = 't.transaction_date DESC, t.created_at DESC';
        break;
    }

    let limitClause = '';
    if (filter.limit !== undefined) {
      limitClause = 'LIMIT ?';
      args.push(filter.limit);
      if (filter.offset !== undefined) {
        limitClause += ' OFFSET ?';
        args.push(filter.offset);
      }
    }

    const rows = await db.getAllAsync<RawTransactionRow>(
      `${BASE_SELECT} ${where} ORDER BY ${orderBy} ${limitClause}`,
      args,
    );
    return rows.map(mapRow);
  },

  async getById(id: string): Promise<Transaction | null> {
    const db = await getDatabase();
    const row = await db.getFirstAsync<RawTransactionRow>(
      `${BASE_SELECT} WHERE t.id = ?`,
      [id],
    );
    return row ? mapRow(row) : null;
  },

  async create(input: {
    accountId: string;
    categoryId: string;
    type: TransactionType;
    amountMinor: number;
    description?: string;
    source?: string;
    transactionDate: string;
    paymentMethod: PaymentMethod;
    receiptUri?: string | null;
  }): Promise<Transaction> {
    const db = await getDatabase();
    const id = generateId('tx');
    const now = nowLocalIso();

    await db.runAsync(
      `INSERT INTO transactions (
        id, account_id, category_id, type, amount_minor,
        description, source, transaction_date, payment_method, receipt_uri,
        created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        input.accountId,
        input.categoryId,
        input.type,
        Math.trunc(input.amountMinor),
        (input.description ?? '').trim(),
        (input.source ?? '').trim(),
        input.transactionDate,
        input.paymentMethod,
        input.receiptUri ?? null,
        now,
        now,
      ],
    );

    const created = await this.getById(id);
    if (!created) throw new Error('Failed to load created transaction.');
    return created;
  },

  async update(
    id: string,
    patch: Partial<{
      accountId: string;
      categoryId: string;
      type: TransactionType;
      amountMinor: number;
      description: string;
      source: string;
      transactionDate: string;
      paymentMethod: PaymentMethod;
      receiptUri: string | null;
    }>,
  ): Promise<Transaction> {
    const db = await getDatabase();
    const existing = await this.getById(id);
    if (!existing) throw new Error('Transaction not found.');

    await db.runAsync(
      `UPDATE transactions SET
        account_id = ?, category_id = ?, type = ?, amount_minor = ?,
        description = ?, source = ?, transaction_date = ?, payment_method = ?,
        receipt_uri = ?, updated_at = ?
       WHERE id = ?`,
      [
        patch.accountId ?? existing.accountId,
        patch.categoryId ?? existing.categoryId,
        patch.type ?? existing.type,
        patch.amountMinor !== undefined ? Math.trunc(patch.amountMinor) : existing.amountMinor,
        patch.description !== undefined ? patch.description.trim() : existing.description,
        patch.source !== undefined ? patch.source.trim() : existing.source,
        patch.transactionDate ?? existing.transactionDate,
        patch.paymentMethod ?? existing.paymentMethod,
        patch.receiptUri !== undefined ? patch.receiptUri : existing.receiptUri,
        nowLocalIso(),
        id,
      ],
    );

    const updated = await this.getById(id);
    if (!updated) throw new Error('Failed to load updated transaction.');
    return updated;
  },

  async delete(id: string): Promise<void> {
    const db = await getDatabase();
    await db.runAsync('DELETE FROM transactions WHERE id = ?', [id]);
  },

  async getTotalsForRange(
    startDate?: string,
    endDate?: string,
    accountId?: string,
  ): Promise<{ incomeMinor: number; expenseMinor: number; count: number }> {
    const db = await getDatabase();
    const conditions: string[] = [];
    const args: (string | number)[] = [];

    if (startDate) {
      conditions.push('substr(transaction_date, 1, 10) >= ?');
      args.push(startDate);
    }
    if (endDate) {
      conditions.push('substr(transaction_date, 1, 10) <= ?');
      args.push(endDate);
    }
    if (accountId) {
      conditions.push('account_id = ?');
      args.push(accountId);
    }

    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const row = await db.getFirstAsync<{
      income_minor: number;
      expense_minor: number;
      cnt: number;
    }>(
      `SELECT
        COALESCE(SUM(CASE WHEN type = 'income' THEN amount_minor ELSE 0 END), 0) AS income_minor,
        COALESCE(SUM(CASE WHEN type = 'expense' THEN amount_minor ELSE 0 END), 0) AS expense_minor,
        COUNT(*) AS cnt
       FROM transactions ${where}`,
      args,
    );

    return {
      incomeMinor: row?.income_minor ?? 0,
      expenseMinor: row?.expense_minor ?? 0,
      count: row?.cnt ?? 0,
    };
  },

  async getDailyTotalsForRange(
    startDate: string,
    endDate: string,
    accountId?: string,
  ): Promise<{ date: string; incomeMinor: number; expenseMinor: number }[]> {
    const db = await getDatabase();
    const conditions = [
      'substr(transaction_date, 1, 10) >= ?',
      'substr(transaction_date, 1, 10) <= ?',
    ];
    const args: (string | number)[] = [startDate, endDate];
    if (accountId) {
      conditions.push('account_id = ?');
      args.push(accountId);
    }

    const rows = await db.getAllAsync<{
      day: string;
      income_minor: number;
      expense_minor: number;
    }>(
      `SELECT
        substr(transaction_date, 1, 10) AS day,
        COALESCE(SUM(CASE WHEN type = 'income' THEN amount_minor ELSE 0 END), 0) AS income_minor,
        COALESCE(SUM(CASE WHEN type = 'expense' THEN amount_minor ELSE 0 END), 0) AS expense_minor
       FROM transactions
       WHERE ${conditions.join(' AND ')}
       GROUP BY day
       ORDER BY day ASC`,
      args,
    );

    return rows.map((r) => ({
      date: r.day,
      incomeMinor: r.income_minor,
      expenseMinor: r.expense_minor,
    }));
  },

  async getMonthlyTotalsForRange(
    startMonthKey: string,
    endMonthKey: string,
    accountId?: string,
  ): Promise<{ monthKey: string; incomeMinor: number; expenseMinor: number }[]> {
    const db = await getDatabase();
    const conditions = [
      'substr(transaction_date, 1, 7) >= ?',
      'substr(transaction_date, 1, 7) <= ?',
    ];
    const args: (string | number)[] = [startMonthKey, endMonthKey];
    if (accountId) {
      conditions.push('account_id = ?');
      args.push(accountId);
    }

    const rows = await db.getAllAsync<{
      month_key: string;
      income_minor: number;
      expense_minor: number;
    }>(
      `SELECT
        substr(transaction_date, 1, 7) AS month_key,
        COALESCE(SUM(CASE WHEN type = 'income' THEN amount_minor ELSE 0 END), 0) AS income_minor,
        COALESCE(SUM(CASE WHEN type = 'expense' THEN amount_minor ELSE 0 END), 0) AS expense_minor
       FROM transactions
       WHERE ${conditions.join(' AND ')}
       GROUP BY month_key
       ORDER BY month_key ASC`,
      args,
    );

    return rows.map((r) => ({
      monthKey: r.month_key,
      incomeMinor: r.income_minor,
      expenseMinor: r.expense_minor,
    }));
  },

  async getHistoricalExpenseByMonthAndCategory(
    beforeMonthKey: string,
    accountId?: string,
  ): Promise<{ monthKey: string; categoryId: string; totalMinor: number }[]> {
    const db = await getDatabase();
    const conditions = [
      "type = 'expense'",
      'substr(transaction_date, 1, 7) < ?',
    ];
    const args: (string | number)[] = [beforeMonthKey];
    if (accountId) {
      conditions.push('account_id = ?');
      args.push(accountId);
    }

    const rows = await db.getAllAsync<{
      month_key: string;
      category_id: string;
      total_minor: number;
    }>(
      `SELECT
        substr(transaction_date, 1, 7) AS month_key,
        category_id,
        COALESCE(SUM(amount_minor), 0) AS total_minor
       FROM transactions
       WHERE ${conditions.join(' AND ')}
       GROUP BY month_key, category_id
       ORDER BY month_key DESC`,
      args,
    );

    return rows.map((r) => ({
      monthKey: r.month_key,
      categoryId: r.category_id,
      totalMinor: r.total_minor,
    }));
  },
};
