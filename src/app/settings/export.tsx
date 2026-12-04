import { FileSpreadsheet, FileText } from 'lucide-react-native';
import React, { useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';

import {
  AppHeader,
  Card,
  FormField,
  PrimaryButton,
  ScreenContainer,
} from '@/components/common/Primitives';
import { useApp } from '@/context/AppContext';
import { analyticsService } from '@/services/analyticsService';
import { exportService } from '@/services/exportService';
import { Spacing, Typography } from '@/theme/tokens';
import {
  addDays,
  getMonthRange,
  getWeekRange,
  getYearRange,
  parseLocalDate,
  todayDateString,
} from '@/utils/date';
import { validateDate } from '@/utils/validation';

export default function ExportDataScreen() {
  const { palette, settings } = useApp();
  const today = todayDateString();
  const [customStart, setCustomStart] = useState(addDays(today, -30));
  const [customEnd, setCustomEnd] = useState(today);
  const [busy, setBusy] = useState(false);

  const runAction = async (fn: () => Promise<unknown>) => {
    setBusy(true);
    try {
      await fn();
    } catch (err) {
      Alert.alert('Export Error', err instanceof Error ? err.message : 'Export failed.');
    } finally {
      setBusy(false);
    }
  };

  const exportPdfPreset = async (
    preset: 'daily' | 'weekly' | 'monthly' | 'yearly' | 'custom',
  ) => {
    const dt = parseLocalDate(today);
    let startDate = today;
    let endDate = today;
    let title = 'Daily Expense Report';
    let groupBy: 'day' | 'month' = 'day';

    if (preset === 'weekly') {
      const wk = getWeekRange(today, settings.firstDayOfWeek);
      startDate = wk.start;
      endDate = wk.end;
      title = 'Weekly Financial Report';
    } else if (preset === 'monthly') {
      const mo = getMonthRange(dt.getFullYear(), dt.getMonth());
      startDate = mo.start;
      endDate = mo.end;
      title = 'Monthly Financial Report';
    } else if (preset === 'yearly') {
      const yr = getYearRange(dt.getFullYear());
      startDate = yr.start;
      endDate = yr.end;
      title = `Yearly Financial Report (${dt.getFullYear()})`;
      groupBy = 'month';
    } else if (preset === 'custom') {
      if (!validateDate(customStart).valid || !validateDate(customEnd).valid) {
        Alert.alert('Invalid Dates', 'Please enter valid YYYY-MM-DD start and end dates.');
        return;
      }
      startDate = customStart;
      endDate = customEnd;
      title = 'Custom Date-Range Report';
    }

    await runAction(async () => {
      const report = await analyticsService.generateReport({
        title,
        startDate,
        endDate,
        groupBy,
      });
      await exportService.exportReportPdf({
        report,
        currencyCode: settings.currency,
        dateFormat: settings.dateFormat,
        userName: settings.profileName,
      });
    });
  };

  return (
    <ScreenContainer>
      <AppHeader title="Export Data" subtitle="CSV spreadsheets & formatted PDF reports" />
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <Card style={{ gap: Spacing.md }}>
          <View style={styles.titleRow}>
            <FileSpreadsheet size={21} color={palette.income} />
            <Text style={[Typography.h3, { color: palette.text }]}>CSV Data Exports</Text>
          </View>
          <View style={styles.btnGrid}>
            <PrimaryButton
              title="All Transactions"
              variant="secondary"
              disabled={busy}
              onPress={() =>
                runAction(() =>
                  exportService.exportTransactionsCsv(
                    { type: 'all' },
                    settings.currency,
                    settings.dateFormat,
                    'pocketwallet-all-transactions',
                  ),
                )
              }
              style={{ width: '48%' }}
            />
            <PrimaryButton
              title="Expense Records"
              variant="secondary"
              disabled={busy}
              onPress={() =>
                runAction(() =>
                  exportService.exportTransactionsCsv(
                    { type: 'expense' },
                    settings.currency,
                    settings.dateFormat,
                    'pocketwallet-expenses',
                  ),
                )
              }
              style={{ width: '48%' }}
            />
            <PrimaryButton
              title="Income Records"
              variant="secondary"
              disabled={busy}
              onPress={() =>
                runAction(() =>
                  exportService.exportTransactionsCsv(
                    { type: 'income' },
                    settings.currency,
                    settings.dateFormat,
                    'pocketwallet-income',
                  ),
                )
              }
              style={{ width: '48%' }}
            />
            <PrimaryButton
              title="Accounts List"
              variant="secondary"
              disabled={busy}
              onPress={() =>
                runAction(() => exportService.exportAccountsCsv(settings.currency))
              }
              style={{ width: '48%' }}
            />
            <PrimaryButton
              title="Categories Summary"
              variant="secondary"
              disabled={busy}
              onPress={() =>
                runAction(() => exportService.exportCategoriesCsv(settings.currency))
              }
              style={{ width: '100%' }}
            />
          </View>
        </Card>

        <Card style={{ gap: Spacing.md }}>
          <View style={styles.titleRow}>
            <FileText size={21} color={palette.expense} />
            <Text style={[Typography.h3, { color: palette.text }]}>PDF Financial Reports</Text>
          </View>
          <Text style={[Typography.caption, { color: palette.textSecondary }]}>
            Includes summary KPIs, category chart, category breakdown table, and transaction log.
          </Text>

          <View style={styles.btnGrid}>
            <PrimaryButton
              title="Daily PDF"
              disabled={busy}
              onPress={() => exportPdfPreset('daily')}
              style={{ width: '48%' }}
            />
            <PrimaryButton
              title="Weekly PDF"
              disabled={busy}
              onPress={() => exportPdfPreset('weekly')}
              style={{ width: '48%' }}
            />
            <PrimaryButton
              title="Monthly PDF"
              disabled={busy}
              onPress={() => exportPdfPreset('monthly')}
              style={{ width: '48%' }}
            />
            <PrimaryButton
              title="Yearly PDF"
              disabled={busy}
              onPress={() => exportPdfPreset('yearly')}
              style={{ width: '48%' }}
            />
          </View>

          <View style={{ flexDirection: 'row', gap: Spacing.md, marginTop: Spacing.sm }}>
            <View style={{ flex: 1 }}>
              <FormField
                label="Custom Start"
                value={customStart}
                onChangeText={setCustomStart}
              />
            </View>
            <View style={{ flex: 1 }}>
              <FormField
                label="Custom End"
                value={customEnd}
                onChangeText={setCustomEnd}
              />
            </View>
          </View>

          <PrimaryButton
            title="Export Custom Date-Range PDF"
            variant="secondary"
            loading={busy}
            onPress={() => exportPdfPreset('custom')}
          />
        </Card>
      </ScrollView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  scroll: {
    padding: Spacing.lg,
    gap: Spacing.lg,
    paddingBottom: 40,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  btnGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
});
