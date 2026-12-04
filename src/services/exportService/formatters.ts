import type { ComprehensiveReport } from '@/services/analyticsService';
import type { Account, Category, DateFormatPreference, Transaction } from '@/types';
import { formatCurrency } from '@/utils/currency';
import { formatDisplayDate, formatDisplayDateTime } from '@/utils/date';

export function escapeCsvCell(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return '';
  const str = String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildCsvString(
  headers: string[],
  rows: (string | number | null | undefined)[][],
): string {
  const lines: string[] = [headers.map(escapeCsvCell).join(',')];
  for (const row of rows) {
    lines.push(row.map(escapeCsvCell).join(','));
  }
  return lines.join('\r\n');
}

export function buildTransactionsCsv(
  transactions: Transaction[],
  currencyCode: string,
  dateFormat: DateFormatPreference,
): string {
  const headers = [
    'ID',
    'Date',
    'Type',
    'Category',
    'Account',
    'Payment Method',
    'Source',
    'Description',
    `Amount (${currencyCode})`,
    'Minor Units',
  ];

  const rows = transactions.map((t) => [
    t.id,
    formatDisplayDateTime(t.transactionDate, dateFormat),
    t.type.toUpperCase(),
    t.categoryName ?? t.categoryId,
    t.accountName ?? t.accountId,
    t.paymentMethod,
    t.source,
    t.description,
    formatCurrency(t.amountMinor, currencyCode),
    t.amountMinor,
  ]);

  return buildCsvString(headers, rows);
}

export function buildAccountsCsv(accounts: Account[], currencyCode: string): string {
  const headers = [
    'ID',
    'Name',
    'Type',
    'Provider',
    'Opening Balance',
    'Current Balance',
    'Active',
    'Include In Total',
  ];
  const rows = accounts.map((a) => [
    a.id,
    a.name,
    a.type,
    a.provider,
    formatCurrency(a.openingBalanceMinor, currencyCode),
    formatCurrency(a.currentBalanceMinor, currencyCode),
    a.isActive ? 'Yes' : 'No',
    a.includeInTotal ? 'Yes' : 'No',
  ]);
  return buildCsvString(headers, rows);
}

export function buildCategoriesCsv(
  categories: Category[],
  totalsMap: Map<string, { totalMinor: number; txCount: number }>,
  currencyCode: string,
): string {
  const headers = ['ID', 'Name', 'Type', 'Transactions', 'Total Amount'];
  const rows = categories.map((c) => {
    const stat = totalsMap.get(c.id);
    return [
      c.id,
      c.name,
      c.type.toUpperCase(),
      stat?.txCount ?? 0,
      formatCurrency(stat?.totalMinor ?? 0, currencyCode),
    ];
  });
  return buildCsvString(headers, rows);
}

export function buildReportSummaryCsv(
  report: ComprehensiveReport,
  currencyCode: string,
  dateFormat: DateFormatPreference,
): string {
  const headers = ['Metric', 'Value'];
  const rows: [string, string][] = [
    ['Report Title', report.title],
    [
      'Period',
      `${formatDisplayDate(report.startDate, dateFormat)} - ${formatDisplayDate(report.endDate, dateFormat)}`,
    ],
    ['Total Income', formatCurrency(report.totalIncomeMinor, currencyCode)],
    ['Total Expenses', formatCurrency(report.totalExpenseMinor, currencyCode)],
    ['Net Savings', formatCurrency(report.netSavingsMinor, currencyCode)],
    ['Average Daily Spending', formatCurrency(report.averageDailySpendingMinor, currencyCode)],
    [
      'Highest Spending Category',
      report.highestCategory
        ? `${report.highestCategory.categoryName} (${formatCurrency(report.highestCategory.totalMinor, currencyCode)})`
        : 'N/A',
    ],
  ];

  const summarySection = buildCsvString(headers, rows);
  const categoryHeaders = ['Category', 'Transactions', 'Share (%)', 'Total'];
  const categoryRows = report.categoryBreakdown.map((c) => [
    c.categoryName,
    c.transactionCount,
    `${c.percentage}%`,
    formatCurrency(c.totalMinor, currencyCode),
  ]);
  const categorySection = buildCsvString(categoryHeaders, categoryRows);

  return `${summarySection}\r\n\r\n${categorySection}`;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function buildReportPdfHtml(params: {
  report: ComprehensiveReport;
  currencyCode: string;
  dateFormat: DateFormatPreference;
  userName?: string;
}): string {
  const { report, currencyCode, dateFormat, userName } = params;
  const periodLabel = `${formatDisplayDate(report.startDate, dateFormat)} – ${formatDisplayDate(report.endDate, dateFormat)}`;

  const maxCatTotal = Math.max(
    1,
    ...report.categoryBreakdown.map((c) => c.totalMinor),
  );
  const categoryBarsSvg = report.categoryBreakdown
    .slice(0, 8)
    .map((c, idx) => {
      const barWidth = Math.max(8, Math.round((c.totalMinor * 280) / maxCatTotal));
      const y = idx * 28 + 8;
      return `
        <text x="0" y="${y + 13}" font-size="11" fill="#1F2937" font-family="sans-serif">${escapeHtml(c.categoryName)}</text>
        <rect x="145" y="${y}" width="${barWidth}" height="16" rx="4" fill="${escapeHtml(c.categoryColor)}" />
        <text x="${152 + barWidth}" y="${y + 12}" font-size="10" fill="#4B5563" font-family="sans-serif">${escapeHtml(formatCurrency(c.totalMinor, currencyCode))} (${c.percentage}%)</text>
      `;
    })
    .join('');

  const svgHeight = Math.max(40, Math.min(8, report.categoryBreakdown.length) * 28 + 16);

  const categoryRowsHtml = report.categoryBreakdown
    .map(
      (c) => `
      <tr>
        <td><span class="dot" style="background:${escapeHtml(c.categoryColor)}"></span>${escapeHtml(c.categoryName)}</td>
        <td class="num">${c.transactionCount}</td>
        <td class="num">${c.percentage}%</td>
        <td class="num bold">${escapeHtml(formatCurrency(c.totalMinor, currencyCode))}</td>
      </tr>
    `,
    )
    .join('');

  const txRowsHtml = report.allTransactions
    .slice(0, 120)
    .map(
      (t) => `
      <tr>
        <td>${escapeHtml(formatDisplayDate(t.transactionDate, dateFormat))}</td>
        <td>${escapeHtml(t.categoryName ?? '')}</td>
        <td>${escapeHtml(t.accountName ?? '')}</td>
        <td>${escapeHtml(t.description || t.source || '-')}</td>
        <td class="num ${t.type === 'income' ? 'inc' : 'exp'}">
          ${t.type === 'income' ? '+' : '-'}${escapeHtml(formatCurrency(t.amountMinor, currencyCode))}
        </td>
      </tr>
    `,
    )
    .join('');

  return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; color: #1A2016; padding: 28px; margin: 0; }
    .header { display: flex; justify-content: space-between; align-items: flex-end; border-bottom: 3px solid #65A30D; padding-bottom: 14px; margin-bottom: 20px; }
    .brand { font-size: 22px; font-weight: 800; color: #4D7C0F; }
    .sub { font-size: 12px; color: #5A6454; margin-top: 4px; }
    .meta { text-align: right; font-size: 12px; color: #5A6454; }
    .kpis { display: flex; gap: 12px; margin-bottom: 22px; }
    .kpi { flex: 1; background: #F6F8F3; border: 1px solid #DCE3D3; border-radius: 10px; padding: 12px; }
    .kpi-label { font-size: 11px; color: #5A6454; text-transform: uppercase; letter-spacing: 0.4px; }
    .kpi-val { font-size: 18px; font-weight: 700; margin-top: 4px; }
    .inc { color: #15803D; }
    .exp { color: #E11D48; }
    h2 { font-size: 15px; margin: 20px 0 10px; color: #1A2016; border-left: 4px solid #65A30D; padding-left: 8px; }
    table { width: 100%; border-collapse: collapse; font-size: 12px; margin-bottom: 16px; }
    th { background: #ECFCCB; color: #365314; text-align: left; padding: 8px; font-weight: 700; }
    td { padding: 7px 8px; border-bottom: 1px solid #E5EADF; }
    .num { text-align: right; }
    .bold { font-weight: 700; }
    .dot { display: inline-block; width: 8px; height: 8px; border-radius: 99px; margin-right: 6px; }
    .footer { margin-top: 24px; font-size: 10px; color: #889282; text-align: center; }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <div class="brand">PocketWallet Financial Report</div>
      <div class="sub">${escapeHtml(report.title)} • ${escapeHtml(periodLabel)}</div>
    </div>
    <div class="meta">
      ${userName ? `<div>Prepared for: <strong>${escapeHtml(userName)}</strong></div>` : ''}
      <div>Currency: ${escapeHtml(currencyCode)}</div>
    </div>
  </div>

  <div class="kpis">
    <div class="kpi">
      <div class="kpi-label">Total Income</div>
      <div class="kpi-val inc">${escapeHtml(formatCurrency(report.totalIncomeMinor, currencyCode))}</div>
    </div>
    <div class="kpi">
      <div class="kpi-label">Total Expenses</div>
      <div class="kpi-val exp">${escapeHtml(formatCurrency(report.totalExpenseMinor, currencyCode))}</div>
    </div>
    <div class="kpi">
      <div class="kpi-label">Net Savings</div>
      <div class="kpi-val">${escapeHtml(formatCurrency(report.netSavingsMinor, currencyCode))}</div>
    </div>
    <div class="kpi">
      <div class="kpi-label">Avg Daily Spend</div>
      <div class="kpi-val">${escapeHtml(formatCurrency(report.averageDailySpendingMinor, currencyCode))}</div>
    </div>
  </div>

  ${
    report.categoryBreakdown.length > 0
      ? `
      <h2>Category Spending Breakdown</h2>
      <svg width="560" height="${svgHeight}" xmlns="http://www.w3.org/2000/svg">${categoryBarsSvg}</svg>
      <table>
        <thead>
          <tr><th>Category</th><th class="num">Count</th><th class="num">Share</th><th class="num">Total</th></tr>
        </thead>
        <tbody>${categoryRowsHtml}</tbody>
      </table>
      `
      : '<p>No expense transactions recorded in this period.</p>'
  }

  <h2>Transactions (${report.allTransactions.length}${report.allTransactions.length > 120 ? ', showing first 120' : ''})</h2>
  <table>
    <thead>
      <tr><th>Date</th><th>Category</th><th>Account</th><th>Details</th><th class="num">Amount</th></tr>
    </thead>
    <tbody>${txRowsHtml || '<tr><td colspan="5">No transactions in this period.</td></tr>'}</tbody>
  </table>

  <div class="footer">Generated offline by PocketWallet • All figures computed from local SQLite records.</div>
</body>
</html>
`;
}
