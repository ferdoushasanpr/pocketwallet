import { File, Paths } from 'expo-file-system';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';

import { accountRepository } from '@/database/repositories/accountRepository';
import { categoryRepository } from '@/database/repositories/categoryRepository';
import { transactionRepository } from '@/database/repositories/transactionRepository';
import { ComprehensiveReport } from '@/services/analyticsService';
import {
  buildAccountsCsv,
  buildCategoriesCsv,
  buildReportPdfHtml,
  buildReportSummaryCsv,
  buildTransactionsCsv,
} from '@/services/exportService/formatters';
import { DateFormatPreference, TransactionFilter } from '@/types';
import { todayDateString } from '@/utils/date';

async function shareFileUri(uri: string, mimeType: string, dialogTitle: string): Promise<void> {
  if (Platform.OS === 'web') {
    throw new Error('File sharing is intended for Android/mobile devices.');
  }
  const available = await Sharing.isAvailableAsync();
  if (!available) {
    throw new Error('Sharing is not available on this device.');
  }
  await Sharing.shareAsync(uri, { mimeType, dialogTitle });
}

async function writeAndShareTextFile(
  filename: string,
  content: string,
  mimeType: string,
  dialogTitle: string,
): Promise<string> {
  const file = new File(Paths.cache, filename);
  file.create({ overwrite: true, intermediates: true });
  await file.write(content);
  await shareFileUri(file.uri, mimeType, dialogTitle);
  return file.uri;
}

export const exportService = {
  async exportTransactionsCsv(
    filter: TransactionFilter,
    currencyCode: string,
    dateFormat: DateFormatPreference,
    filenamePrefix = 'pocketwallet-transactions',
  ): Promise<string> {
    const txs = await transactionRepository.query(filter);
    const csv = buildTransactionsCsv(txs, currencyCode, dateFormat);
    const filename = `${filenamePrefix}-${todayDateString()}.csv`;
    return writeAndShareTextFile(filename, csv, 'text/csv', 'Export Transactions CSV');
  },

  async exportAccountsCsv(currencyCode: string): Promise<string> {
    const accounts = await accountRepository.getAll(true);
    const csv = buildAccountsCsv(accounts, currencyCode);
    const filename = `pocketwallet-accounts-${todayDateString()}.csv`;
    return writeAndShareTextFile(filename, csv, 'text/csv', 'Export Accounts CSV');
  },

  async exportCategoriesCsv(currencyCode: string): Promise<string> {
    const [categories, totals] = await Promise.all([
      categoryRepository.getAll(),
      categoryRepository.getSpendingTotalsByCategory(),
    ]);
    const map = new Map(
      totals.map((t) => [t.categoryId, { totalMinor: t.totalMinor, txCount: t.txCount }]),
    );
    const csv = buildCategoriesCsv(categories, map, currencyCode);
    const filename = `pocketwallet-categories-${todayDateString()}.csv`;
    return writeAndShareTextFile(filename, csv, 'text/csv', 'Export Categories CSV');
  },

  async exportReportSummaryCsv(
    report: ComprehensiveReport,
    currencyCode: string,
    dateFormat: DateFormatPreference,
  ): Promise<string> {
    const csv = buildReportSummaryCsv(report, currencyCode, dateFormat);
    const filename = `pocketwallet-report-${todayDateString()}.csv`;
    return writeAndShareTextFile(filename, csv, 'text/csv', 'Export Report CSV');
  },

  async exportReportPdf(params: {
    report: ComprehensiveReport;
    currencyCode: string;
    dateFormat: DateFormatPreference;
    userName?: string;
  }): Promise<string> {
    const html = buildReportPdfHtml(params);
    const { uri } = await Print.printToFileAsync({ html });
    await shareFileUri(uri, 'application/pdf', `Share ${params.report.title} (PDF)`);
    return uri;
  },
};
