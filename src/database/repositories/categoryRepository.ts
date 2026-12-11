import { getDatabase } from '@/database/client';
import { Category, CategoryType } from '@/types';
import { nowLocalIso } from '@/utils/date';
import { generateId } from '@/utils/id';

interface RawCategoryRow {
  id: string;
  name: string;
  type: CategoryType;
  icon: string;
  color: string;
  is_default: number;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

function mapRow(r: RawCategoryRow): Category {
  return {
    id: r.id,
    name: r.name,
    type: r.type,
    icon: r.icon,
    color: r.color,
    isDefault: r.is_default === 1,
    sortOrder: r.sort_order,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

export const categoryRepository = {
  async getAll(type?: CategoryType): Promise<Category[]> {
    const db = await getDatabase();
    const query = type
      ? 'SELECT * FROM categories WHERE type = ? ORDER BY sort_order ASC, name ASC'
      : 'SELECT * FROM categories ORDER BY type ASC, sort_order ASC, name ASC';
    const rows = type
      ? await db.getAllAsync<RawCategoryRow>(query, [type])
      : await db.getAllAsync<RawCategoryRow>(query);
    return rows.map(mapRow);
  },

  async getById(id: string): Promise<Category | null> {
    const db = await getDatabase();
    const row = await db.getFirstAsync<RawCategoryRow>(
      'SELECT * FROM categories WHERE id = ?',
      [id],
    );
    return row ? mapRow(row) : null;
  },

  async create(input: {
    name: string;
    type: CategoryType;
    icon: string;
    color: string;
  }): Promise<Category> {
    const db = await getDatabase();
    const id = generateId('cat');
    const now = nowLocalIso();
    const maxOrder = await db.getFirstAsync<{ maxOrder: number | null }>(
      'SELECT MAX(sort_order) AS maxOrder FROM categories WHERE type = ?',
      [input.type],
    );
    const nextOrder = (maxOrder?.maxOrder ?? 0) + 1;

    await db.runAsync(
      `INSERT INTO categories (id, name, type, icon, color, is_default, sort_order, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, 0, ?, ?, ?)`,
      [id, input.name.trim(), input.type, input.icon, input.color, nextOrder, now, now],
    );

    const created = await this.getById(id);
    if (!created) throw new Error('Failed to load created category.');
    return created;
  },

  async update(
    id: string,
    patch: Partial<{ name: string; icon: string; color: string; sortOrder: number }>,
  ): Promise<Category> {
    const db = await getDatabase();
    const existing = await this.getById(id);
    if (!existing) throw new Error('Category not found.');

    await db.runAsync(
      `UPDATE categories SET name = ?, icon = ?, color = ?, sort_order = ?, updated_at = ?
       WHERE id = ?`,
      [
        patch.name !== undefined ? patch.name.trim() : existing.name,
        patch.icon ?? existing.icon,
        patch.color ?? existing.color,
        patch.sortOrder ?? existing.sortOrder,
        nowLocalIso(),
        id,
      ],
    );

    const updated = await this.getById(id);
    if (!updated) throw new Error('Failed to load updated category.');
    return updated;
  },

  async getTransactionCount(id: string): Promise<number> {
    const db = await getDatabase();
    const res = await db.getFirstAsync<{ cnt: number }>(
      'SELECT COUNT(*) AS cnt FROM transactions WHERE category_id = ?',
      [id],
    );
    return res?.cnt ?? 0;
  },

  async getSpendingTotalsByCategory(params?: {
    startDate?: string;
    endDate?: string;
    type?: CategoryType;
    accountId?: string;
  }): Promise<{ categoryId: string; totalMinor: number; txCount: number }[]> {
    const db = await getDatabase();
    const conditions: string[] = [];
    const args: (string | number)[] = [];

    if (params?.type) {
      conditions.push('type = ?');
      args.push(params.type);
    }
    if (params?.startDate) {
      conditions.push('substr(transaction_date, 1, 10) >= ?');
      args.push(params.startDate);
    }
    if (params?.endDate) {
      conditions.push('substr(transaction_date, 1, 10) <= ?');
      args.push(params.endDate);
    }
    if (params?.accountId) {
      conditions.push('account_id = ?');
      args.push(params.accountId);
    }

    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const rows = await db.getAllAsync<{
      category_id: string;
      total_minor: number;
      tx_count: number;
    }>(
      `SELECT category_id, COALESCE(SUM(amount_minor), 0) AS total_minor, COUNT(*) AS tx_count
       FROM transactions ${where}
       GROUP BY category_id`,
      args,
    );

    return rows.map((r) => ({
      categoryId: r.category_id,
      totalMinor: r.total_minor,
      txCount: r.tx_count,
    }));
  },

  async deleteWithOptionalReassignment(
    categoryId: string,
    reassignToCategoryId?: string,
  ): Promise<{ deleted: boolean; reason?: string }> {
    const db = await getDatabase();
    const existing = await this.getById(categoryId);
    if (!existing) return { deleted: false, reason: 'Category not found.' };

    const sameTypeCountRes = await db.getFirstAsync<{ cnt: number }>(
      'SELECT COUNT(*) AS cnt FROM categories WHERE type = ?',
      [existing.type],
    );
    if ((sameTypeCountRes?.cnt ?? 0) <= 1) {
      return {
        deleted: false,
        reason: `At least one ${existing.type} category must exist.`,
      };
    }

    const txCount = await this.getTransactionCount(categoryId);
    if (txCount > 0 && !reassignToCategoryId) {
      return {
        deleted: false,
        reason: `This category is used by ${txCount} transaction(s). Please choose a replacement category first.`,
      };
    }

    if (reassignToCategoryId === categoryId) {
      return {
        deleted: false,
        reason: 'Replacement category must be different from the deleted category.',
      };
    }

    await db.withTransactionAsync(async () => {
      if (txCount > 0 && reassignToCategoryId) {
        const target = await db.getFirstAsync<{ id: string; type: CategoryType }>(
          'SELECT id, type FROM categories WHERE id = ?',
          [reassignToCategoryId],
        );
        if (!target || target.type !== existing.type) {
          throw new Error('Replacement category must match the same category type.');
        }
        const now = nowLocalIso();
        await db.runAsync(
          'UPDATE transactions SET category_id = ?, updated_at = ? WHERE category_id = ?',
          [reassignToCategoryId, now, categoryId],
        );
        await db.runAsync(
          'UPDATE recurring_payments SET category_id = ?, updated_at = ? WHERE category_id = ?',
          [reassignToCategoryId, now, categoryId],
        );
      }
      await db.runAsync('DELETE FROM categories WHERE id = ?', [categoryId]);
    });

    return { deleted: true };
  },
};
