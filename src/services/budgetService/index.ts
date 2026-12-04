import { budgetRepository } from '@/database/repositories/budgetRepository';
import { categoryRepository } from '@/database/repositories/categoryRepository';
import { settingsRepository } from '@/database/repositories/settingsRepository';
import { notificationService } from '@/services/notificationService';
import { BudgetProgress, FirstDayOfWeek } from '@/types';
import { calculateBudgetProgress } from '@/utils/calculations';
import {
  getBudgetPeriodRange,
  getPreviousBudgetPeriodRange,
  todayDateString,
} from '@/utils/date';

export const budgetService = {
  async getBudgetsWithProgress(
    firstDayOfWeek: FirstDayOfWeek,
    referenceDate = todayDateString(),
    includeInactive = true,
  ): Promise<BudgetProgress[]> {
    const [budgets, categories] = await Promise.all([
      budgetRepository.getAll(includeInactive),
      categoryRepository.getAll('expense'),
    ]);

    const catMap = new Map(categories.map((c) => [c.id, c]));
    const results: BudgetProgress[] = [];

    for (const budget of budgets) {
      const range = getBudgetPeriodRange(budget.periodType, referenceDate, firstDayOfWeek);
      const spentMinor = await budgetRepository.getSpentForRange(
        budget.categoryId,
        range.start,
        range.end,
      );

      let carryForwardMinor = 0;
      if (budget.carryForward) {
        const prevRange = getPreviousBudgetPeriodRange(
          budget.periodType,
          referenceDate,
          firstDayOfWeek,
        );
        // Only carry forward if budget existed before or during previous period
        if (budget.startDate <= prevRange.end) {
          const prevSpent = await budgetRepository.getSpentForRange(
            budget.categoryId,
            prevRange.start,
            prevRange.end,
          );
          carryForwardMinor = Math.max(0, budget.amountMinor - prevSpent);
        }
      }

      const cat = budget.categoryId ? catMap.get(budget.categoryId) ?? null : null;
      results.push(
        calculateBudgetProgress(
          budget,
          spentMinor,
          carryForwardMinor,
          range.start,
          range.end,
          range.periodKey,
          cat ? { name: cat.name, color: cat.color, icon: cat.icon } : null,
        ),
      );
    }

    return results;
  },

  /**
   * Checks active budgets against their configured alert thresholds and triggers
   * deduplicated local notifications (at most once per threshold per budget period).
   */
  async evaluateAndNotifyAlerts(firstDayOfWeek: FirstDayOfWeek): Promise<void> {
    const notifSettings = await settingsRepository.getNotificationSettings();
    const alertsEnabled =
      notifSettings.find((s) => s.type === 'budget_alerts')?.enabled ?? true;
    if (!alertsEnabled) return;

    const progressList = await this.getBudgetsWithProgress(
      firstDayOfWeek,
      todayDateString(),
      false,
    );

    for (const bp of progressList) {
      if (bp.effectiveBudgetMinor <= 0) continue;
      const alreadyTriggered = new Set(
        await budgetRepository.getTriggeredThresholds(bp.id, bp.periodKey),
      );

      // Find the highest crossed threshold that hasn't been triggered yet
      const crossed = bp.alertThresholds
        .filter((t) => bp.usagePercent >= t && !alreadyTriggered.has(t))
        .sort((a, b) => b - a);

      if (crossed.length === 0) continue;

      const highest = crossed[0];
      // Mark all newly crossed thresholds so we don't fire lower ones later
      for (const t of crossed) {
        await budgetRepository.markThresholdTriggered(bp.id, bp.periodKey, t);
      }

      const title =
        highest >= 100
          ? `Budget Exceeded: ${bp.name}`
          : `Budget Alert (${highest}%): ${bp.name}`;
      const body =
        highest >= 100
          ? `You have reached ${bp.usagePercent.toFixed(0)}% of your ${bp.periodType} budget for ${bp.name}.`
          : `You have used ${bp.usagePercent.toFixed(0)}% of your ${bp.periodType} budget for ${bp.name}.`;

      await notificationService.sendImmediateAlert(title, body, {
        budgetId: bp.id,
        threshold: String(highest),
      });
    }
  },
};
