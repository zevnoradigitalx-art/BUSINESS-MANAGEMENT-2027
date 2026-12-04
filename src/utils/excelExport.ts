import XLSX from 'xlsx-js-style';
import type {
  ClosingValueRecord,
  ExpenseRecord,
  NetProfitRecord,
  OpeningValueRecord,
  Product,
  PurchaseValueRecord,
  SalesRecord,
  StockCountRecord,
  StockPurchaseRecord,
} from '../types/business';
import { getMonthName, numVal, recordBelongsToPeriod } from './format';

export interface ParsedExcelProductRow {
  rowNumber: number;
  category: string;
  company: string;
  name: string;
  unit: string;
  error: string;
  duplicate: boolean;
  existingId?: string;
  action: 'add' | 'skip' | 'update';
}

function normalizeHeader(value: unknown): string {
  return String(value ?? '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

function getColumn(row: Record<string, unknown>, possibleNames: string[]): string {
  const keys = Object.keys(row);
  for (const name of possibleNames) {
    const expected = normalizeHeader(name);
    const found = keys.find((k) => normalizeHeader(k) === expected);
    if (found !== undefined) {
      return String(row[found] ?? '').trim();
    }
  }
  return '';
}

export function getProductDuplicateKey(name: string, company: string): string {
  return `${company.trim().toLowerCase()}|||${name.trim().toLowerCase()}`;
}

export async function parseProductExcelFile(
  file: File,
  existingProducts: Product[]
): Promise<ParsedExcelProductRow[]> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array' });
  if (!workbook.SheetNames.length) {
    throw new Error('No worksheet found in file.');
  }
  const sheet = workbook.Sheets[workbook.SheetNames[0]];
  const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, {
    defval: '',
    raw: false,
  });
  if (!rawRows.length) {
    throw new Error('Excel file contains no product records.');
  }

  const seenKeys = new Set<string>();
  return rawRows.map((row, index) => {
    const category = getColumn(row, ['Category', 'Product Category']);
    const company = getColumn(row, ['Company', 'Company Name', 'Manufacturer']);
    const name = getColumn(row, ['Product Name', 'Product', 'Name', 'Item Name']);
    const rawUnit = getColumn(row, ['Unit', 'Measurement Unit', 'Units', 'UOM']);
    const unit = rawUnit ? rawUnit.slice(0, 30) : 'Pcs';

    if (!category || !company || !name) {
      return {
        rowNumber: index + 2,
        category,
        company,
        name,
        unit,
        error: 'Category, Company or Product Name missing.',
        duplicate: false,
        action: 'skip',
      };
    }

    const key = getProductDuplicateKey(name, company);
    const existing = existingProducts.find(
      (item) => getProductDuplicateKey(item.name, item.company) === key
    );
    const duplicate = Boolean(existing || seenKeys.has(key));
    seenKeys.add(key);

    return {
      rowNumber: index + 2,
      category,
      company,
      name,
      unit,
      error: '',
      duplicate,
      existingId: existing?.id,
      action: duplicate ? 'skip' : 'add',
    };
  });
}

export function exportStockWorkbook(params: {
  mode: 'month' | 'year' | 'all';
  year: number;
  month: string;
  products: Product[];
  openingStockList: StockCountRecord[];
  purchaseStockList: StockPurchaseRecord[];
  closingStockList: StockCountRecord[];
}): { fileName: string; productCount: number; purchaseCount: number } {
  const { mode, year, month, products, openingStockList, purchaseStockList, closingStockList } = params;

  const filterList = <T extends { year: number; month: string }>(list: T[]) =>
    list.filter((item) => {
      if (mode === 'all') return true;
      if (mode === 'year') return Number(item.year) === Number(year);
      return Number(item.year) === Number(year) && getMonthName(item.month) === getMonthName(month);
    });

  const openings = filterList(openingStockList);
  const purchases = filterList(purchaseStockList);
  const closings = filterList(closingStockList);

  const getProductName = (id: string) => products.find((p) => p.id === id)?.name || 'Unknown Product';
  const getProductUnit = (id: string) => products.find((p) => p.id === id)?.unit || '';

  const workbook = XLSX.utils.book_new();

  const addSheet = (name: string, rows: unknown[][], widths: number[]) => {
    const sheet = XLSX.utils.aoa_to_sheet(rows);
    sheet['!cols'] = widths.map((wch) => ({ wch }));
    if (sheet['!ref']) {
      const range = XLSX.utils.decode_range(sheet['!ref']);
      for (let col = range.s.c; col <= range.e.c; col++) {
        const cell = XLSX.utils.encode_cell({ r: 0, c: col });
        if (sheet[cell]) {
          sheet[cell].s = {
            font: { bold: true, color: { rgb: 'FFFFFF' } },
            fill: { patternType: 'solid', fgColor: { rgb: '174F64' } },
            alignment: { horizontal: 'center' },
          };
        }
      }
      sheet['!autofilter'] = { ref: sheet['!ref'] };
    }
    XLSX.utils.book_append_sheet(workbook, sheet, name);
  };

  const summaryRows: unknown[][] = [
    ['Product Name', 'Unit', 'Opening Stock', 'Purchase Stock', 'Closing Stock', 'Out of Stock'],
  ];
  const outRows: unknown[][] = [['Product Name', 'Opening', 'Purchase', 'Closing', 'Out of Stock']];

  products.forEach((product) => {
    let openingQty = 0;
    let purchaseQty = 0;
    let closingQty = 0;
    let outOfStock = 0;

    if (mode === 'month') {
      const op = openings.find((x) => x.productId === product.id);
      const cl = closings.find((x) => x.productId === product.id);
      openingQty = numVal(op?.qty);
      closingQty = numVal(cl?.qty);
      purchaseQty = purchases
        .filter((x) => x.productId === product.id)
        .reduce((sum, x) => sum + numVal(x.qty), 0);
      outOfStock = Math.max(0, openingQty + purchaseQty - closingQty);
    } else if (mode === 'year') {
      const yearOpenings = openings
        .filter((x) => x.productId === product.id)
        .sort((a, b) => String(a.month).localeCompare(String(b.month)));
      const yearClosings = closings
        .filter((x) => x.productId === product.id)
        .sort((a, b) => String(a.month).localeCompare(String(b.month)));
      purchaseQty = purchases
        .filter((x) => x.productId === product.id)
        .reduce((sum, x) => sum + numVal(x.qty), 0);
      openingQty = numVal(yearOpenings[0]?.qty);
      closingQty = numVal(yearClosings[yearClosings.length - 1]?.qty);
      outOfStock = Math.max(0, openingQty + purchaseQty - closingQty);
    } else {
      purchaseQty = purchases
        .filter((x) => x.productId === product.id)
        .reduce((sum, x) => sum + numVal(x.qty), 0);
    }

    summaryRows.push([product.name, product.unit, openingQty, purchaseQty, closingQty, outOfStock]);
    if (outOfStock > 0) {
      outRows.push([product.name, openingQty, purchaseQty, closingQty, outOfStock]);
    }
  });

  const openingRows: unknown[][] = [['Date', 'Product', 'Quantity', 'Unit', 'Year', 'Month']];
  openings.forEach((item) => {
    openingRows.push([
      item.date || '',
      getProductName(item.productId),
      numVal(item.qty),
      getProductUnit(item.productId),
      item.year,
      item.month,
    ]);
  });

  const purchaseRows: unknown[][] = [
    ['Purchase Date', 'Product', 'Purchase Rate', 'Quantity', 'Unit', 'Total Amount', 'Year', 'Month'],
  ];
  [...purchases]
    .sort((a, b) => String(a.date).localeCompare(String(b.date)))
    .forEach((item) => {
      purchaseRows.push([
        item.date,
        getProductName(item.productId),
        numVal(item.rate),
        numVal(item.qty),
        getProductUnit(item.productId),
        numVal(item.total ?? item.rate * item.qty),
        item.year,
        item.month,
      ]);
    });

  const closingRows: unknown[][] = [['Date', 'Product', 'Quantity', 'Unit', 'Year', 'Month']];
  closings.forEach((item) => {
    closingRows.push([
      item.date || '',
      getProductName(item.productId),
      numVal(item.qty),
      getProductUnit(item.productId),
      item.year,
      item.month,
    ]);
  });

  addSheet('Stock Summary', summaryRows, [25, 14, 18, 18, 18, 18]);
  addSheet('Opening Stock', openingRows, [16, 25, 16, 14, 12, 16]);
  addSheet('Purchase Details', purchaseRows, [16, 25, 16, 16, 14, 18, 12, 16]);
  addSheet('Closing Stock', closingRows, [16, 25, 16, 14, 12, 16]);
  addSheet('Out of Stock', outRows, [25, 18, 18, 18, 18]);

  const reportName =
    mode === 'month' ? `${month}_${year}` : mode === 'year' ? `Year_${year}` : 'All_Records';
  const fileName = `Stock_Report_${reportName}.xlsx`;
  XLSX.writeFile(workbook, fileName);

  return { fileName, productCount: products.length, purchaseCount: purchases.length };
}

export function exportMoneyWorkbook(params: {
  year: number;
  month: string;
  expenseList: ExpenseRecord[];
  salesList: SalesRecord[];
  purchaseValueList: PurchaseValueRecord[];
  openingValueProducts: OpeningValueRecord[];
  closingValueRecords: ClosingValueRecord[];
  profitHistoryList: NetProfitRecord[];
}): string {
  const {
    year,
    month,
    expenseList,
    salesList,
    purchaseValueList,
    openingValueProducts,
    closingValueRecords,
    profitHistoryList,
  } = params;

  const expenses = expenseList.filter((r) => recordBelongsToPeriod(r, year, month));
  const sales = salesList.filter((r) => recordBelongsToPeriod(r, year, month));
  const purchases = purchaseValueList.filter((r) => recordBelongsToPeriod(r, year, month));
  const opening = openingValueProducts.filter((r) => recordBelongsToPeriod(r, year, month));
  const closing = closingValueRecords.filter((r) => recordBelongsToPeriod(r, year, month));
  const profits = profitHistoryList.filter((r) => recordBelongsToPeriod(r, year, month));

  let latestClosing: ClosingValueRecord[] = [];
  if (closing.length) {
    const latestBatchId = closing[closing.length - 1].batchId;
    latestClosing = closing.filter((c) => c.batchId === latestBatchId);
  }

  const expenseTotal = expenses.reduce((s, r) => s + numVal(r.amount), 0);
  const salesTotal = sales.reduce((s, r) => s + numVal(r.total), 0);
  const purchaseTotal = purchases.reduce((s, r) => s + numVal(r.amount), 0);
  const openingTotal = opening.reduce((s, r) => s + numVal(r.totalOpeningValue), 0);
  const closingTotal = latestClosing.reduce((s, r) => s + numVal(r.closingValue), 0);
  const profitRecord = profits.length ? profits[profits.length - 1] : null;
  const netProfit = profitRecord ? numVal(profitRecord.net) : 0;

  const styles = {
    title: {
      font: { bold: true, color: { rgb: 'FFFFFF' }, sz: 20 },
      fill: { patternType: 'solid', fgColor: { rgb: '142D4E' } },
      alignment: { horizontal: 'center', vertical: 'center' },
    },
    subtitle: {
      font: { bold: true, color: { rgb: 'FFFFFF' }, sz: 11 },
      fill: { patternType: 'solid', fgColor: { rgb: '167C70' } },
      alignment: { horizontal: 'center', vertical: 'center' },
    },
    header: {
      font: { bold: true, color: { rgb: 'FFFFFF' } },
      fill: { patternType: 'solid', fgColor: { rgb: '203C5B' } },
      alignment: { horizontal: 'center', vertical: 'center', wrapText: true },
      border: { bottom: { style: 'thin', color: { rgb: '142D4E' } } },
    },
    total: {
      font: { bold: true, color: { rgb: 'FFFFFF' } },
      fill: { patternType: 'solid', fgColor: { rgb: '167C70' } },
    },
    normal: {
      font: { color: { rgb: '263445' } },
      alignment: { vertical: 'center' },
    },
  };

  const workbook = XLSX.utils.book_new();
  const periodLabel = `${month} ${year}`;

  // Cover Page
  const coverRows: unknown[][] = [
    ['BUSINESS MANAGEMENT'],
    ['MONTHLY FINANCIAL REPORT'],
    [periodLabel],
    [],
    ['REPORT INFORMATION', 'DETAILS'],
    ['Report Type', 'Monthly Money Report'],
    ['Reporting Month', month],
    ['Reporting Year', year],
    ['Generated On', new Date().toLocaleDateString('en-IN')],
    [],
    ['FINANCIAL HIGHLIGHTS', 'AMOUNT (₹)'],
    ['Total Sales', salesTotal],
    ['Total Expenses', expenseTotal],
    ['Purchase Value', purchaseTotal],
    ['Opening Stock Value', openingTotal],
    ['Closing Stock Value', closingTotal],
    ['Net Profit', netProfit],
    [],
    ['WORKBOOK CONTENTS'],
    ['01', 'Dashboard & Analysis'],
    ['02', 'Expense Report'],
    ['03', 'Sales Report'],
    ['04', 'Opening Stock'],
    ['05', 'Opening Bill Details'],
    ['06', 'Purchase Value'],
    ['07', 'Closing Stock'],
    ['08', 'Net Profit Report'],
  ];

  const coverSheet = XLSX.utils.aoa_to_sheet(coverRows);
  coverSheet['!cols'] = [{ wch: 32 }, { wch: 35 }];
  coverSheet['!rows'] = coverRows.map((_, i) => ({ hpt: [0, 1, 2].includes(i) ? 30 : 22 }));
  coverSheet['!merges'] = [
    { s: { r: 0, c: 0 }, e: { r: 0, c: 1 } },
    { s: { r: 1, c: 0 }, e: { r: 1, c: 1 } },
    { s: { r: 2, c: 0 }, e: { r: 2, c: 1 } },
  ];
  if (coverSheet['!ref']) {
    const range = XLSX.utils.decode_range(coverSheet['!ref']);
    for (let r = range.s.r; r <= range.e.r; r++) {
      for (let c = range.s.c; c <= range.e.c; c++) {
        const addr = XLSX.utils.encode_cell({ r, c });
        const cell = coverSheet[addr];
        if (!cell) continue;
        cell.s = styles.normal;
        if (r === 0) cell.s = styles.title;
        if (r === 1 || r === 2) cell.s = styles.subtitle;
        if ([4, 10, 18].includes(r)) cell.s = styles.header;
        if ([11, 12, 13, 14, 15, 16].includes(r) && c === 1) {
          cell.z = '₹#,##0.00';
          cell.s = styles.total;
        }
      }
    }
  }
  XLSX.utils.book_append_sheet(workbook, coverSheet, 'Cover Page');

  // Dashboard
  const dashRows: unknown[][] = [
    ['MONEY DASHBOARD & ANALYSIS'],
    [`${periodLabel} | BUSINESS MANAGEMENT`],
    [],
    ['FINANCIAL PERFORMANCE', 'AMOUNT (₹)', 'ANALYSIS'],
    ['Total Sales', salesTotal, 'Monthly sales collection'],
    ['Total Expenses', expenseTotal, 'Monthly operating expenses'],
    ['Purchase Value', purchaseTotal, 'Company-wise purchase value'],
    ['Opening Stock', openingTotal, 'Opening stock valuation'],
    ['Closing Stock', closingTotal, 'Latest saved closing stock batch'],
    ['Net Profit', netProfit, 'Saved monthly net profit'],
    [],
    ['PERFORMANCE INDICATORS', 'VALUE'],
    ['Expense to Sales Ratio', salesTotal > 0 ? expenseTotal / salesTotal : 0],
    ['Purchase to Sales Ratio', salesTotal > 0 ? purchaseTotal / salesTotal : 0],
    ['Net Profit Margin', salesTotal > 0 ? netProfit / salesTotal : 0],
    [],
    ['REPORT STATUS', 'DETAILS'],
    ['Selected Month', month],
    ['Selected Year', year],
    ['Expense Entries', expenses.length],
    ['Sales Entries', sales.length],
    ['Purchase Entries', purchases.length],
    ['Opening Products', opening.length],
    ['Closing Product Records', closing.length],
  ];
  const dashSheet = XLSX.utils.aoa_to_sheet(dashRows);
  dashSheet['!cols'] = [{ wch: 31 }, { wch: 21 }, { wch: 39 }];
  dashSheet['!merges'] = [
    { s: { r: 0, c: 0 }, e: { r: 0, c: 2 } },
    { s: { r: 1, c: 0 }, e: { r: 1, c: 2 } },
  ];
  if (dashSheet['!ref']) {
    const range = XLSX.utils.decode_range(dashSheet['!ref']);
    for (let r = range.s.r; r <= range.e.r; r++) {
      for (let c = range.s.c; c <= range.e.c; c++) {
        const addr = XLSX.utils.encode_cell({ r, c });
        const cell = dashSheet[addr];
        if (!cell) continue;
        cell.s = styles.normal;
        if (r === 0) cell.s = styles.title;
        if (r === 1) cell.s = styles.subtitle;
        if ([3, 11, 16].includes(r)) cell.s = styles.header;
        if (r >= 4 && r <= 9 && c === 1) cell.z = '₹#,##0.00';
        if ([12, 13, 14].includes(r) && c === 1) cell.z = '0.00%';
      }
    }
  }
  XLSX.utils.book_append_sheet(workbook, dashSheet, 'Dashboard');

  const createSheet = (
    sheetName: string,
    title: string,
    subtitle: string,
    headers: string[],
    rows: unknown[][],
    widths: number[]
  ) => {
    const data = [[title], [subtitle], [], headers, ...rows];
    const ws = XLSX.utils.aoa_to_sheet(data);
    const lastCol = Math.max(headers.length - 1, 0);
    ws['!merges'] = [
      { s: { r: 0, c: 0 }, e: { r: 0, c: lastCol } },
      { s: { r: 1, c: 0 }, e: { r: 1, c: lastCol } },
    ];
    ws['!cols'] = widths.map((wch) => ({ wch }));
    ws['!rows'] = [{ hpt: 34 }, { hpt: 23 }, { hpt: 8 }, { hpt: 26 }];
    if (ws['!ref']) {
      const range = XLSX.utils.decode_range(ws['!ref']);
      for (let r = range.s.r; r <= range.e.r; r++) {
        for (let c = range.s.c; c <= range.e.c; c++) {
          const addr = XLSX.utils.encode_cell({ r, c });
          const cell = ws[addr];
          if (!cell) continue;
          if (r === 0) cell.s = styles.title;
          else if (r === 1) cell.s = styles.subtitle;
          else if (r === 3) cell.s = styles.header;
          else cell.s = styles.normal;
          if (r >= 4 && typeof cell.v === 'number') {
            cell.z = '#,##0.00;[Red]-#,##0.00';
          }
        }
      }
    }
    if (rows.length > 0) {
      ws['!autofilter'] = {
        ref: XLSX.utils.encode_range({ s: { r: 3, c: 0 }, e: { r: 3 + rows.length, c: lastCol } }),
      };
    }
    XLSX.utils.book_append_sheet(workbook, ws, sheetName);
  };

  createSheet(
    'Expenses',
    'MONTHLY EXPENSE REPORT',
    periodLabel,
    ['Date', 'Amount (₹)'],
    expenses.map((item) => [item.date || '', numVal(item.amount)]),
    [20, 20]
  );

  createSheet(
    'Sales',
    'MONTHLY SALES REPORT',
    periodLabel,
    ['Date', 'Wholesale (₹)', 'Retail (₹)', 'Total (₹)'],
    sales.map((item) => [item.date || '', numVal(item.wholesale), numVal(item.retail), numVal(item.total)]),
    [18, 20, 20, 20]
  );

  createSheet(
    'Opening Stock',
    'OPENING STOCK REPORT',
    periodLabel,
    ['Product Name', 'Opening Qty', 'Total Qty', 'Average Rate', 'Opening Value (₹)'],
    opening.map((item) => [
      item.name || '',
      numVal(item.openingQty),
      numVal(item.totalOpeningQty),
      numVal(item.averageRate),
      numVal(item.totalOpeningValue),
    ]),
    [30, 16, 16, 18, 22]
  );

  const openingBills: unknown[][] = [];
  opening.forEach((product) => {
    (product.bills || []).forEach((bill) => {
      openingBills.push([
        product.name || '',
        numVal(bill.qty),
        numVal(bill.rate),
        numVal(bill.qty) * numVal(bill.rate),
      ]);
    });
  });

  createSheet(
    'Opening Bill Details',
    'OPENING STOCK BILL DETAILS',
    periodLabel,
    ['Product Name', 'Bill Qty', 'Bill Rate (₹)', 'Bill Value (₹)'],
    openingBills,
    [30, 16, 18, 20]
  );

  createSheet(
    'Purchase Value',
    'COMPANY-WISE PURCHASE VALUE',
    periodLabel,
    ['Date', 'Company', 'Amount (₹)'],
    purchases.map((item) => [item.date || '', item.company || '', numVal(item.amount)]),
    [18, 30, 22]
  );

  createSheet(
    'Closing Stock',
    'CLOSING STOCK REPORT',
    periodLabel,
    ['Date', 'Product Name', 'Opening Qty', 'Purchase Qty', 'Available Qty', 'Closing Qty', 'Average Rate', 'Closing Value (₹)'],
    closing.map((item) => [
      item.date || '',
      item.productName || '',
      numVal(item.openingQty),
      numVal(item.purchaseQty),
      numVal(item.availableQty),
      numVal(item.closingQty),
      numVal(item.averageRate),
      numVal(item.closingValue),
    ]),
    [17, 27, 15, 15, 16, 15, 17, 22]
  );

  createSheet(
    'Net Profit',
    'MONTHLY NET PROFIT REPORT',
    periodLabel,
    ['Month', 'Year', 'Sales (₹)', 'Opening (₹)', 'Purchase (₹)', 'Closing (₹)', 'Expense (₹)', 'Net Profit (₹)'],
    profits.map((item) => [
      item.month || month,
      numVal(item.year || year),
      numVal(item.sales),
      numVal(item.opening),
      numVal(item.purchase),
      numVal(item.closing),
      numVal(item.expense),
      numVal(item.net),
    ]),
    [16, 12, 19, 19, 19, 19, 19, 21]
  );

  const fileMonth = month.replace(/\s+/g, '_');
  const fileName = `Money_Report_${fileMonth}_${year}.xlsx`;
  XLSX.writeFile(workbook, fileName);
  return fileName;
}
