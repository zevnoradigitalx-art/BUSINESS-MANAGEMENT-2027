import React, { useEffect, useMemo, useState } from 'react';
import { Calculator, Download, Pencil, Plus, Save, Trash2 } from 'lucide-react';
import { useBusinessData } from '../contexts/BusinessDataContext';
import { exportMoneyWorkbook } from '../utils/excelExport';
import {
  dateBelongsToPeriod,
  formatMoney,
  getDefaultActiveYear,
  getDefaultDateForPeriod,
  getMonthName,
  getPeriodKey,
  MONTHS,
  nonNegNum,
  numVal,
  recordBelongsToPeriod,
  uid,
  YEAR_OPTIONS,
} from '../utils/format';
import { OpeningValueSection } from './money/OpeningValueSection';
import { ClosingValueSection } from './money/ClosingValueSection';

export type MoneyTab =
  | 'dashboard'
  | 'expense'
  | 'sales'
  | 'opening'
  | 'purchase'
  | 'closing'
  | 'profit';

interface MoneyModuleProps {
  activeTab: MoneyTab;
  onNotify: (type: 'success' | 'error', text: string) => void;
}

interface DraftExpenseRow {
  tempId: string;
  date: string;
  amount: string;
}

interface DraftSalesRow {
  tempId: string;
  date: string;
  wholesale: string;
  retail: string;
}

interface DraftPurchaseRow {
  tempId: string;
  date: string;
  company: string;
  amount: string;
}

export const MoneyModule: React.FC<MoneyModuleProps> = ({ activeTab, onNotify }) => {
  const {
    products,
    expenseList,
    salesList,
    purchaseValueList,
    openingValueProducts,
    closingValueRecords,
    profitHistoryList,
    saveExpense,
    deleteExpense,
    saveSale,
    deleteSale,
    savePurchaseValue,
    deletePurchaseValue,
    saveNetProfit,
    deleteNetProfit,
  } = useBusinessData();

  const now = new Date();
  const initialYear = getDefaultActiveYear();
  const [draftMonth, setDraftMonth] = useState<string>(MONTHS[now.getMonth()]);
  const [draftYear, setDraftYear] = useState<number>(initialYear);
  const [activeMonth, setActiveMonth] = useState<string>(MONTHS[now.getMonth()]);
  const [activeYear, setActiveYear] = useState<number>(initialYear);

  // Draft rows for unsaved additions
  const [draftExpenses, setDraftExpenses] = useState<DraftExpenseRow[]>([]);
  const [editedExpenses, setEditedExpenses] = useState<Record<string, { date: string; amount: string }>>({});

  const [draftSales, setDraftSales] = useState<DraftSalesRow[]>([]);
  const [editedSales, setEditedSales] = useState<
    Record<string, { date: string; wholesale: string; retail: string }>
  >({});

  const [draftPurchases, setDraftPurchases] = useState<DraftPurchaseRow[]>([]);
  const [editedPurchases, setEditedPurchases] = useState<
    Record<string, { date: string; company: string; amount: string }>
  >({});

  // Net Profit Form State
  const [showProfitForm, setShowProfitForm] = useState(false);
  const [profitSalesInput, setProfitSalesInput] = useState('');
  const [profitOpeningInput, setProfitOpeningInput] = useState('');
  const [profitPurchaseInput, setProfitPurchaseInput] = useState('');
  const [profitClosingInput, setProfitClosingInput] = useState('');
  const [profitExpenseInput, setProfitExpenseInput] = useState('');
  const [calculatedProfit, setCalculatedProfit] = useState<number | null>(null);
  const [exportStatus, setExportStatus] = useState('Ready to export selected month.');

  const periodExpenses = useMemo(
    () => expenseList.filter((r) => recordBelongsToPeriod(r, activeYear, activeMonth)),
    [expenseList, activeYear, activeMonth]
  );

  const periodSales = useMemo(
    () => salesList.filter((r) => recordBelongsToPeriod(r, activeYear, activeMonth)),
    [salesList, activeYear, activeMonth]
  );

  const periodPurchases = useMemo(
    () => purchaseValueList.filter((r) => recordBelongsToPeriod(r, activeYear, activeMonth)),
    [purchaseValueList, activeYear, activeMonth]
  );

  const periodOpeningTotal = useMemo(
    () =>
      openingValueProducts
        .filter((r) => recordBelongsToPeriod(r, activeYear, activeMonth))
        .reduce((s, r) => s + nonNegNum(r.totalOpeningValue), 0),
    [openingValueProducts, activeYear, activeMonth]
  );

  const periodClosingTotal = useMemo(() => {
    const filtered = closingValueRecords.filter((r) => recordBelongsToPeriod(r, activeYear, activeMonth));
    if (!filtered.length) return 0;
    const latestBatch = filtered[filtered.length - 1].batchId;
    return filtered
      .filter((r) => r.batchId === latestBatch)
      .reduce((s, r) => s + nonNegNum(r.closingValue), 0);
  }, [closingValueRecords, activeYear, activeMonth]);

  const totalExpense = useMemo(
    () => periodExpenses.reduce((s, r) => s + nonNegNum(r.amount), 0),
    [periodExpenses]
  );

  const totalSales = useMemo(
    () => periodSales.reduce((s, r) => s + nonNegNum(r.total), 0),
    [periodSales]
  );

  const totalPurchaseVal = useMemo(
    () => periodPurchases.reduce((s, r) => s + nonNegNum(r.amount), 0),
    [periodPurchases]
  );

  const activePeriodKey = getPeriodKey(activeYear, activeMonth);
  const currentProfitRecord = useMemo(
    () =>
      profitHistoryList.find(
        (item) =>
          item.period === activePeriodKey ||
          (Number(item.year) === activeYear && getMonthName(item.month) === activeMonth)
      ),
    [profitHistoryList, activePeriodKey, activeYear, activeMonth]
  );

  const uniqueCompanies = useMemo(() => {
    const map = new Map<string, string>();
    products.forEach((p) => {
      const c = (p.company || '').trim();
      if (c && !map.has(c.toLowerCase())) {
        map.set(c.toLowerCase(), c);
      }
    });
    return Array.from(map.values());
  }, [products]);

  const populateProfitForm = (targetYear: number, targetMonth: string) => {
    const key = getPeriodKey(targetYear, targetMonth);
    const saved = profitHistoryList.find(
      (i) => i.period === key || (Number(i.year) === targetYear && getMonthName(i.month) === targetMonth)
    );
    const s = salesList
      .filter((r) => recordBelongsToPeriod(r, targetYear, targetMonth))
      .reduce((sum, r) => sum + nonNegNum(r.total), 0);
    const p = purchaseValueList
      .filter((r) => recordBelongsToPeriod(r, targetYear, targetMonth))
      .reduce((sum, r) => sum + nonNegNum(r.amount), 0);
    const e = expenseList
      .filter((r) => recordBelongsToPeriod(r, targetYear, targetMonth))
      .reduce((sum, r) => sum + nonNegNum(r.amount), 0);
    const o = openingValueProducts
      .filter((r) => recordBelongsToPeriod(r, targetYear, targetMonth))
      .reduce((sum, r) => sum + nonNegNum(r.totalOpeningValue), 0);
    const clsFiltered = closingValueRecords.filter((r) => recordBelongsToPeriod(r, targetYear, targetMonth));
    const c = clsFiltered.length
      ? clsFiltered
          .filter((r) => r.batchId === clsFiltered[clsFiltered.length - 1].batchId)
          .reduce((sum, r) => sum + nonNegNum(r.closingValue), 0)
      : 0;

    setProfitSalesInput((saved ? numVal(saved.sales) : s).toFixed(2));
    setProfitOpeningInput((saved ? numVal(saved.opening) : o).toFixed(2));
    setProfitPurchaseInput((saved ? numVal(saved.purchase) : p).toFixed(2));
    setProfitClosingInput((saved ? numVal(saved.closing) : c).toFixed(2));
    setProfitExpenseInput((saved ? numVal(saved.expense) : e).toFixed(2));
    setCalculatedProfit(saved ? numVal(saved.net) : null);
    setShowProfitForm(true);
  };

  useEffect(() => {
    if (showProfitForm) {
      populateProfitForm(activeYear, activeMonth);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeYear, activeMonth]);

  const applyPeriod = () => {
    setActiveMonth(draftMonth);
    setActiveYear(Number(draftYear) || now.getFullYear());
    setDraftExpenses([]);
    setDraftSales([]);
    setDraftPurchases([]);
  };

  // Expense Handlers
  const handleSaveExpenseRow = async (id: string | null, date: string, amountStr: string, tempId?: string) => {
    const amount = Number(amountStr);
    if (!date) return onNotify('error', 'Please select the expense date.');
    if (amountStr.trim() === '' || !Number.isFinite(amount) || amount < 0) {
      return onNotify('error', 'Please enter a valid expense amount.');
    }
    if (!dateBelongsToPeriod(date, activeYear, activeMonth)) {
      return onNotify('error', 'Expense date must be inside the selected month.');
    }
    try {
      await saveExpense({
        id: id || undefined,
        date,
        amount,
        year: activeYear,
        month: activeMonth,
        period: activePeriodKey,
      });
      if (tempId) {
        setDraftExpenses((prev) => prev.filter((r) => r.tempId !== tempId));
      }
      onNotify('success', 'Expense saved successfully.');
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Failed to save expense.');
    }
  };

  // Sales Handlers
  const handleSaveSalesRow = async (
    id: string | null,
    date: string,
    wholesaleStr: string,
    retailStr: string,
    tempId?: string
  ) => {
    if (!date) return onNotify('error', 'Please select the sales date.');
    if (wholesaleStr.trim() === '' && retailStr.trim() === '') {
      return onNotify('error', 'Please enter wholesale or retail sales.');
    }
    const wholesale = numVal(wholesaleStr);
    const retail = numVal(retailStr);
    if (wholesale < 0 || retail < 0) {
      return onNotify('error', 'Sales amount cannot be negative.');
    }
    if (!dateBelongsToPeriod(date, activeYear, activeMonth)) {
      return onNotify('error', 'Sales date must be inside the selected month.');
    }
    try {
      await saveSale({
        id: id || undefined,
        date,
        wholesale,
        retail,
        year: activeYear,
        month: activeMonth,
        period: activePeriodKey,
      });
      if (tempId) {
        setDraftSales((prev) => prev.filter((r) => r.tempId !== tempId));
      }
      onNotify('success', 'Sales saved successfully.');
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Failed to save sales.');
    }
  };

  // Purchase Value Handlers
  const handleSavePurchaseValueRow = async (
    id: string | null,
    date: string,
    company: string,
    amountStr: string,
    tempId?: string
  ) => {
    const amount = Number(amountStr);
    if (!date) return onNotify('error', 'Please select a date.');
    if (!company) return onNotify('error', 'Please choose a company.');
    if (amountStr.trim() === '' || !Number.isFinite(amount) || amount < 0) {
      return onNotify('error', 'Please enter a valid total amount.');
    }
    if (!dateBelongsToPeriod(date, activeYear, activeMonth)) {
      return onNotify('error', 'Date must be inside the selected month.');
    }
    try {
      await savePurchaseValue({
        id: id || undefined,
        date,
        company,
        amount,
        year: activeYear,
        month: activeMonth,
        period: activePeriodKey,
      });
      if (tempId) {
        setDraftPurchases((prev) => prev.filter((r) => r.tempId !== tempId));
      }
      onNotify('success', 'Purchase value saved successfully.');
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Failed to save purchase value.');
    }
  };

  // Net Profit Handlers
  const handleCalculateProfit = (): number | null => {
    if (profitOpeningInput.trim() === '' || profitClosingInput.trim() === '') {
      onNotify('error', 'Please enter Opening Stock and Closing Stock.');
      return null;
    }
    const net =
      numVal(profitSalesInput) -
      numVal(profitOpeningInput) +
      numVal(profitPurchaseInput) -
      numVal(profitClosingInput) -
      numVal(profitExpenseInput);
    setCalculatedProfit(net);
    return net;
  };

  const handleSaveProfit = async () => {
    const net = handleCalculateProfit();
    if (net === null) return;
    try {
      await saveNetProfit({
        period: activePeriodKey,
        year: activeYear,
        month: activeMonth,
        sales: nonNegNum(profitSalesInput),
        opening: nonNegNum(profitOpeningInput),
        purchase: nonNegNum(profitPurchaseInput),
        closing: nonNegNum(profitClosingInput),
        expense: nonNegNum(profitExpenseInput),
        net,
      });
      onNotify('success', 'Net profit saved successfully.');
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Failed to save net profit.');
    }
  };

  const handleExportMoney = () => {
    try {
      const fileName = exportMoneyWorkbook({
        year: activeYear,
        month: activeMonth,
        expenseList,
        salesList,
        purchaseValueList,
        openingValueProducts,
        closingValueRecords,
        profitHistoryList,
      });
      setExportStatus(`Successfully exported ${activeMonth} ${activeYear} report (${fileName}).`);
      onNotify('success', `Downloaded ${fileName}`);
    } catch (err) {
      setExportStatus('Export failed. Please try again.');
      onNotify('error', err instanceof Error ? err.message : 'Excel export failed.');
    }
  };

  const yearProfitRecords = useMemo(
    () =>
      profitHistoryList
        .filter((item) => Number(item.year) === activeYear)
        .sort((a, b) => b.period.localeCompare(a.period)),
    [profitHistoryList, activeYear]
  );

  const activePeriodLabel = `${activeMonth} ${activeYear}`;

  return (
    <div className="space-y-6">
      {/* Period Selector */}
      <div className="rounded-xl bg-[#162033] border border-slate-800 p-4 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="flex flex-wrap items-end gap-3">
          <div className="space-y-1 min-w-[140px]">
            <label className="block text-xs font-semibold text-slate-300">Select Month</label>
            <select
              value={draftMonth}
              onChange={(e) => setDraftMonth(e.target.value)}
              className="w-full h-10 rounded-lg bg-[#0f172a] border border-slate-700 px-3 text-sm text-white"
            >
              {MONTHS.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1 w-28">
            <label className="block text-xs font-semibold text-slate-300">Select Year</label>
            <select
              value={draftYear}
              onChange={(e) => setDraftYear(Number(e.target.value))}
              className="w-full h-10 rounded-lg bg-[#0f172a] border border-slate-700 px-3 text-sm text-white"
            >
              {YEAR_OPTIONS.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </div>
          <button
            type="button"
            onClick={applyPeriod}
            className="h-10 px-5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-xs font-bold text-white transition cursor-pointer"
          >
            Apply Period
          </button>
        </div>

        <div className="text-xs font-medium text-slate-300">
          Active Period: <strong className="text-amber-300 font-bold">{activePeriodLabel}</strong>
        </div>
      </div>

      {/* DASHBOARD (No Chart) */}
      {activeTab === 'dashboard' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div className="rounded-xl bg-[#162033] border border-slate-800 p-5">
              <h3 className="text-xs font-semibold text-slate-400">Total Expense</h3>
              <p className="text-2xl font-extrabold text-rose-400 mt-2 tabular-nums">
                {formatMoney(totalExpense)}
              </p>
            </div>
            <div className="rounded-xl bg-[#162033] border border-slate-800 p-5">
              <h3 className="text-xs font-semibold text-slate-400">Total Sales</h3>
              <p className="text-2xl font-extrabold text-emerald-400 mt-2 tabular-nums">
                {formatMoney(totalSales)}
              </p>
            </div>
            <div className="rounded-xl bg-[#162033] border border-slate-800 p-5">
              <h3 className="text-xs font-semibold text-slate-400">Opening Value</h3>
              <p className="text-2xl font-extrabold text-indigo-300 mt-2 tabular-nums">
                {formatMoney(periodOpeningTotal)}
              </p>
            </div>
            <div className="rounded-xl bg-[#162033] border border-slate-800 p-5">
              <h3 className="text-xs font-semibold text-slate-400">Purchase Value</h3>
              <p className="text-2xl font-extrabold text-amber-300 mt-2 tabular-nums">
                {formatMoney(totalPurchaseVal)}
              </p>
            </div>
            <div className="rounded-xl bg-[#162033] border border-slate-800 p-5">
              <h3 className="text-xs font-semibold text-slate-400">Closing Value</h3>
              <p className="text-2xl font-extrabold text-slate-200 mt-2 tabular-nums">
                {formatMoney(periodClosingTotal)}
              </p>
            </div>
            <div className="rounded-xl bg-[#162033] border border-slate-800 p-5">
              <h3 className="text-xs font-semibold text-slate-400">Net Profit</h3>
              <p className="text-2xl font-extrabold text-emerald-300 mt-2 tabular-nums">
                {formatMoney(currentProfitRecord ? currentProfitRecord.net : 0)}
              </p>
              <p className="text-xs text-slate-400 mt-1">
                {currentProfitRecord ? 'Saved monthly net profit' : 'No net profit calculation saved'}
              </p>
            </div>
          </div>

          {/* Money Excel Export Center */}
          <div className="rounded-2xl bg-gradient-to-br from-[#111c35] to-[#172b46] border border-slate-700/70 p-6 space-y-5 shadow-xl">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-xs font-bold text-teal-300">Business Report Center</p>
                <h2 className="text-xl font-extrabold text-white mt-1">Money Excel Export</h2>
                <p className="text-xs text-slate-300 mt-1">Export your selected monthly business report.</p>
              </div>
              <div className="w-12 h-12 rounded-xl bg-teal-700 text-white font-extrabold text-xs grid place-items-center shrink-0">
                XLS
              </div>
            </div>

            <div className="rounded-xl bg-white/5 border border-white/10 p-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <span className="text-xs text-slate-300">Selected Reporting Period</span>
                <p className="text-lg font-bold text-white mt-0.5">{activePeriodLabel}</p>
              </div>
              <span className="text-xs font-semibold text-teal-300">Monthly Report</span>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-3 border-t border-white/10">
              <div>
                <p className="text-sm font-bold text-white">Download Excel Workbook</p>
                <p className="text-xs text-slate-300">
                  Includes Cover Page, Dashboard, and all detailed monthly sheets.
                </p>
              </div>
              <button
                type="button"
                onClick={handleExportMoney}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-teal-600 hover:bg-teal-500 px-5 py-3 text-xs font-bold text-white transition cursor-pointer whitespace-nowrap"
              >
                <Download className="w-4 h-4" />
                <span>Export Excel</span>
              </button>
            </div>
            <p className="text-xs text-slate-300">{exportStatus}</p>
          </div>
        </div>
      )}

      {/* EXPENSE */}
      {activeTab === 'expense' && (
        <div className="space-y-5">
          <div className="rounded-xl bg-[#162033] border border-slate-800 p-5">
            <h3 className="text-xs font-semibold text-slate-400">Total Expense ({activePeriodLabel})</h3>
            <p className="text-3xl font-extrabold text-rose-400 mt-1 tabular-nums">{formatMoney(totalExpense)}</p>
          </div>

          <div className="rounded-xl bg-[#162033] border border-slate-800 p-5 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <h3 className="text-base font-bold text-white">Daily Expense List</h3>
              <button
                type="button"
                onClick={() =>
                  setDraftExpenses((prev) => [
                    ...prev,
                    { tempId: uid('dexp'), date: getDefaultDateForPeriod(activeYear, activeMonth), amount: '' },
                  ])
                }
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 px-3.5 py-2 text-xs font-bold text-white cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Add List</span>
              </button>
            </div>

            <div className="overflow-x-auto rounded-lg border border-slate-800">
              <table className="w-full text-sm min-w-[540px]">
                <thead className="bg-[#0f172a] text-xs text-slate-400 uppercase">
                  <tr>
                    <th className="px-3 py-3 text-left">SL</th>
                    <th className="px-3 py-3 text-left">Date</th>
                    <th className="px-3 py-3 text-left">Amount (₹)</th>
                    <th className="px-3 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {periodExpenses.map((rec, idx) => {
                    const ed = editedExpenses[rec.id] ?? {
                      date: rec.date,
                      amount: String(rec.amount),
                    };
                    return (
                      <tr key={rec.id} className="border-t border-slate-800">
                        <td className="px-3 py-2.5 text-slate-400 tabular-nums">{idx + 1}</td>
                        <td className="px-3 py-2.5">
                          <input
                            type="date"
                            value={ed.date}
                            onChange={(e) =>
                              setEditedExpenses((prev) => ({
                                ...prev,
                                [rec.id]: { ...ed, date: e.target.value },
                              }))
                            }
                            className="h-9 rounded-lg bg-[#0f172a] border border-slate-700 px-2.5 text-xs text-white"
                          />
                        </td>
                        <td className="px-3 py-2.5">
                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            value={ed.amount}
                            onChange={(e) =>
                              setEditedExpenses((prev) => ({
                                ...prev,
                                [rec.id]: { ...ed, amount: e.target.value },
                              }))
                            }
                            className="w-32 h-9 rounded-lg bg-[#0f172a] border border-slate-700 px-2.5 text-xs text-white"
                          />
                        </td>
                        <td className="px-3 py-2.5 text-right whitespace-nowrap space-x-2">
                          <button
                            type="button"
                            onClick={() => handleSaveExpenseRow(rec.id, ed.date, ed.amount)}
                            className="rounded-lg bg-indigo-600 hover:bg-indigo-500 px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
                          >
                            Update
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteExpense(rec.id)}
                            className="rounded-lg bg-rose-950/80 hover:bg-rose-800 text-rose-200 px-3 py-1.5 text-xs font-semibold cursor-pointer"
                          >
                            Delete
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                  {draftExpenses.map((row, idx) => (
                    <tr key={row.tempId} className="border-t border-slate-800 bg-indigo-950/20">
                      <td className="px-3 py-2.5 text-slate-400 tabular-nums">
                        {periodExpenses.length + idx + 1}
                      </td>
                      <td className="px-3 py-2.5">
                        <input
                          type="date"
                          value={row.date}
                          onChange={(e) =>
                            setDraftExpenses((prev) =>
                              prev.map((r) => (r.tempId === row.tempId ? { ...r, date: e.target.value } : r))
                            )
                          }
                          className="h-9 rounded-lg bg-[#0f172a] border border-slate-700 px-2.5 text-xs text-white"
                        />
                      </td>
                      <td className="px-3 py-2.5">
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          placeholder="Enter amount"
                          value={row.amount}
                          onChange={(e) =>
                            setDraftExpenses((prev) =>
                              prev.map((r) => (r.tempId === row.tempId ? { ...r, amount: e.target.value } : r))
                            )
                          }
                          className="w-32 h-9 rounded-lg bg-[#0f172a] border border-slate-700 px-2.5 text-xs text-white"
                        />
                      </td>
                      <td className="px-3 py-2.5 text-right whitespace-nowrap space-x-2">
                        <button
                          type="button"
                          onClick={() => handleSaveExpenseRow(null, row.date, row.amount, row.tempId)}
                          className="rounded-lg bg-emerald-600 hover:bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
                        >
                          Save
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setDraftExpenses((prev) => prev.filter((r) => r.tempId !== row.tempId))
                          }
                          className="rounded-lg bg-rose-950/80 hover:bg-rose-800 text-rose-200 px-3 py-1.5 text-xs font-semibold cursor-pointer"
                        >
                          Delete
                        </button>
                      </td>
                    </tr>
                  ))}
                  {periodExpenses.length === 0 && draftExpenses.length === 0 && (
                    <tr>
                      <td colSpan={4} className="px-4 py-8 text-center text-slate-400">
                        No expenses recorded for {activePeriodLabel}. Click &ldquo;+ Add List&rdquo; to add one.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* SALES */}
      {activeTab === 'sales' && (
        <div className="space-y-5">
          <div className="rounded-xl bg-[#162033] border border-slate-800 p-5">
            <h3 className="text-xs font-semibold text-slate-400">Total Sales ({activePeriodLabel})</h3>
            <p className="text-3xl font-extrabold text-emerald-400 mt-1 tabular-nums">{formatMoney(totalSales)}</p>
          </div>

          <div className="rounded-xl bg-[#162033] border border-slate-800 p-5 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <h3 className="text-base font-bold text-white">Daily Sales List</h3>
              <button
                type="button"
                onClick={() =>
                  setDraftSales((prev) => [
                    ...prev,
                    {
                      tempId: uid('dsale'),
                      date: getDefaultDateForPeriod(activeYear, activeMonth),
                      wholesale: '',
                      retail: '',
                    },
                  ])
                }
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 px-3.5 py-2 text-xs font-bold text-white cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Add List</span>
              </button>
            </div>

            <div className="overflow-x-auto rounded-lg border border-slate-800">
              <table className="w-full text-sm min-w-[700px]">
                <thead className="bg-[#0f172a] text-xs text-slate-400 uppercase">
                  <tr>
                    <th className="px-3 py-3 text-left">SL</th>
                    <th className="px-3 py-3 text-left">Date</th>
                    <th className="px-3 py-3 text-left">Wholesale Sales (₹)</th>
                    <th className="px-3 py-3 text-left">Retail Sales (₹)</th>
                    <th className="px-3 py-3 text-right">Total (₹)</th>
                    <th className="px-3 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {periodSales.map((rec, idx) => {
                    const ed = editedSales[rec.id] ?? {
                      date: rec.date,
                      wholesale: String(rec.wholesale),
                      retail: String(rec.retail),
                    };
                    const rowTotal = nonNegNum(ed.wholesale) + nonNegNum(ed.retail);
                    return (
                      <tr key={rec.id} className="border-t border-slate-800">
                        <td className="px-3 py-2.5 text-slate-400 tabular-nums">{idx + 1}</td>
                        <td className="px-3 py-2.5">
                          <input
                            type="date"
                            value={ed.date}
                            onChange={(e) =>
                              setEditedSales((prev) => ({
                                ...prev,
                                [rec.id]: { ...ed, date: e.target.value },
                              }))
                            }
                            className="h-9 rounded-lg bg-[#0f172a] border border-slate-700 px-2.5 text-xs text-white"
                          />
                        </td>
                        <td className="px-3 py-2.5">
                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            value={ed.wholesale}
                            onChange={(e) =>
                              setEditedSales((prev) => ({
                                ...prev,
                                [rec.id]: { ...ed, wholesale: e.target.value },
                              }))
                            }
                            className="w-28 h-9 rounded-lg bg-[#0f172a] border border-slate-700 px-2.5 text-xs text-white"
                          />
                        </td>
                        <td className="px-3 py-2.5">
                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            value={ed.retail}
                            onChange={(e) =>
                              setEditedSales((prev) => ({
                                ...prev,
                                [rec.id]: { ...ed, retail: e.target.value },
                              }))
                            }
                            className="w-28 h-9 rounded-lg bg-[#0f172a] border border-slate-700 px-2.5 text-xs text-white"
                          />
                        </td>
                        <td className="px-3 py-2.5 text-right font-bold text-emerald-300 tabular-nums">
                          {formatMoney(rowTotal)}
                        </td>
                        <td className="px-3 py-2.5 text-right whitespace-nowrap space-x-2">
                          <button
                            type="button"
                            onClick={() => handleSaveSalesRow(rec.id, ed.date, ed.wholesale, ed.retail)}
                            className="rounded-lg bg-indigo-600 hover:bg-indigo-500 px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
                          >
                            Update
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteSale(rec.id)}
                            className="rounded-lg bg-rose-950/80 hover:bg-rose-800 text-rose-200 px-3 py-1.5 text-xs font-semibold cursor-pointer"
                          >
                            Delete
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                  {draftSales.map((row, idx) => {
                    const rowTotal = nonNegNum(row.wholesale) + nonNegNum(row.retail);
                    return (
                      <tr key={row.tempId} className="border-t border-slate-800 bg-indigo-950/20">
                        <td className="px-3 py-2.5 text-slate-400 tabular-nums">
                          {periodSales.length + idx + 1}
                        </td>
                        <td className="px-3 py-2.5">
                          <input
                            type="date"
                            value={row.date}
                            onChange={(e) =>
                              setDraftSales((prev) =>
                                prev.map((r) => (r.tempId === row.tempId ? { ...r, date: e.target.value } : r))
                              )
                            }
                            className="h-9 rounded-lg bg-[#0f172a] border border-slate-700 px-2.5 text-xs text-white"
                          />
                        </td>
                        <td className="px-3 py-2.5">
                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            placeholder="Wholesale"
                            value={row.wholesale}
                            onChange={(e) =>
                              setDraftSales((prev) =>
                                prev.map((r) =>
                                  r.tempId === row.tempId ? { ...r, wholesale: e.target.value } : r
                                )
                              )
                            }
                            className="w-28 h-9 rounded-lg bg-[#0f172a] border border-slate-700 px-2.5 text-xs text-white"
                          />
                        </td>
                        <td className="px-3 py-2.5">
                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            placeholder="Retail"
                            value={row.retail}
                            onChange={(e) =>
                              setDraftSales((prev) =>
                                prev.map((r) => (r.tempId === row.tempId ? { ...r, retail: e.target.value } : r))
                              )
                            }
                            className="w-28 h-9 rounded-lg bg-[#0f172a] border border-slate-700 px-2.5 text-xs text-white"
                          />
                        </td>
                        <td className="px-3 py-2.5 text-right font-bold text-emerald-300 tabular-nums">
                          {formatMoney(rowTotal)}
                        </td>
                        <td className="px-3 py-2.5 text-right whitespace-nowrap space-x-2">
                          <button
                            type="button"
                            onClick={() =>
                              handleSaveSalesRow(null, row.date, row.wholesale, row.retail, row.tempId)
                            }
                            className="rounded-lg bg-emerald-600 hover:bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
                          >
                            Save
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setDraftSales((prev) => prev.filter((r) => r.tempId !== row.tempId))
                            }
                            className="rounded-lg bg-rose-950/80 hover:bg-rose-800 text-rose-200 px-3 py-1.5 text-xs font-semibold cursor-pointer"
                          >
                            Delete
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                  {periodSales.length === 0 && draftSales.length === 0 && (
                    <tr>
                      <td colSpan={6} className="px-4 py-8 text-center text-slate-400">
                        No sales recorded for {activePeriodLabel}. Click &ldquo;+ Add List&rdquo; to add one.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* OPENING VALUE */}
      {activeTab === 'opening' && (
        <OpeningValueSection year={activeYear} month={activeMonth} onNotify={onNotify} />
      )}

      {/* PURCHASE VALUE */}
      {activeTab === 'purchase' && (
        <div className="space-y-5">
          <div className="rounded-xl bg-[#162033] border border-slate-800 p-5">
            <h3 className="text-xs font-semibold text-slate-400">Total Purchase Value ({activePeriodLabel})</h3>
            <p className="text-3xl font-extrabold text-amber-300 mt-1 tabular-nums">
              {formatMoney(totalPurchaseVal)}
            </p>
          </div>

          <div className="rounded-xl bg-[#162033] border border-slate-800 p-5 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <h3 className="text-base font-bold text-white">Purchase Value List</h3>
              <button
                type="button"
                onClick={() =>
                  setDraftPurchases((prev) => [
                    ...prev,
                    {
                      tempId: uid('dpur'),
                      date: getDefaultDateForPeriod(activeYear, activeMonth),
                      company: '',
                      amount: '',
                    },
                  ])
                }
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 px-3.5 py-2 text-xs font-bold text-white cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Add List</span>
              </button>
            </div>

            <div className="overflow-x-auto rounded-lg border border-slate-800">
              <table className="w-full text-sm min-w-[640px]">
                <thead className="bg-[#0f172a] text-xs text-slate-400 uppercase">
                  <tr>
                    <th className="px-3 py-3 text-left">SL</th>
                    <th className="px-3 py-3 text-left">Date</th>
                    <th className="px-3 py-3 text-left">Company Name</th>
                    <th className="px-3 py-3 text-left">Total Amount (₹)</th>
                    <th className="px-3 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {periodPurchases.map((rec, idx) => {
                    const ed = editedPurchases[rec.id] ?? {
                      date: rec.date,
                      company: rec.company,
                      amount: String(rec.amount),
                    };
                    const companyOpts = uniqueCompanies.some(
                      (c) => c.toLowerCase() === ed.company.toLowerCase()
                    )
                      ? uniqueCompanies
                      : ed.company
                        ? [...uniqueCompanies, ed.company]
                        : uniqueCompanies;

                    return (
                      <tr key={rec.id} className="border-t border-slate-800">
                        <td className="px-3 py-2.5 text-slate-400 tabular-nums">{idx + 1}</td>
                        <td className="px-3 py-2.5">
                          <input
                            type="date"
                            value={ed.date}
                            onChange={(e) =>
                              setEditedPurchases((prev) => ({
                                ...prev,
                                [rec.id]: { ...ed, date: e.target.value },
                              }))
                            }
                            className="h-9 rounded-lg bg-[#0f172a] border border-slate-700 px-2.5 text-xs text-white"
                          />
                        </td>
                        <td className="px-3 py-2.5">
                          <select
                            value={ed.company}
                            onChange={(e) =>
                              setEditedPurchases((prev) => ({
                                ...prev,
                                [rec.id]: { ...ed, company: e.target.value },
                              }))
                            }
                            className="h-9 min-w-[160px] rounded-lg bg-[#0f172a] border border-slate-700 px-2.5 text-xs text-white"
                          >
                            <option value="">Choose Company</option>
                            {companyOpts.map((c) => (
                              <option key={c} value={c}>
                                {c}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="px-3 py-2.5">
                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            value={ed.amount}
                            onChange={(e) =>
                              setEditedPurchases((prev) => ({
                                ...prev,
                                [rec.id]: { ...ed, amount: e.target.value },
                              }))
                            }
                            className="w-32 h-9 rounded-lg bg-[#0f172a] border border-slate-700 px-2.5 text-xs text-white"
                          />
                        </td>
                        <td className="px-3 py-2.5 text-right whitespace-nowrap space-x-2">
                          <button
                            type="button"
                            onClick={() =>
                              handleSavePurchaseValueRow(rec.id, ed.date, ed.company, ed.amount)
                            }
                            className="rounded-lg bg-indigo-600 hover:bg-indigo-500 px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
                          >
                            Save
                          </button>
                          <button
                            type="button"
                            onClick={() => deletePurchaseValue(rec.id)}
                            className="rounded-lg bg-rose-950/80 hover:bg-rose-800 text-rose-200 px-3 py-1.5 text-xs font-semibold cursor-pointer"
                          >
                            Delete
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                  {draftPurchases.map((row, idx) => (
                    <tr key={row.tempId} className="border-t border-slate-800 bg-indigo-950/20">
                      <td className="px-3 py-2.5 text-slate-400 tabular-nums">
                        {periodPurchases.length + idx + 1}
                      </td>
                      <td className="px-3 py-2.5">
                        <input
                          type="date"
                          value={row.date}
                          onChange={(e) =>
                            setDraftPurchases((prev) =>
                              prev.map((r) => (r.tempId === row.tempId ? { ...r, date: e.target.value } : r))
                            )
                          }
                          className="h-9 rounded-lg bg-[#0f172a] border border-slate-700 px-2.5 text-xs text-white"
                        />
                      </td>
                      <td className="px-3 py-2.5">
                        <select
                          value={row.company}
                          onChange={(e) =>
                            setDraftPurchases((prev) =>
                              prev.map((r) =>
                                r.tempId === row.tempId ? { ...r, company: e.target.value } : r
                              )
                            )
                          }
                          className="h-9 min-w-[160px] rounded-lg bg-[#0f172a] border border-slate-700 px-2.5 text-xs text-white"
                        >
                          <option value="">Choose Company</option>
                          {uniqueCompanies.map((c) => (
                            <option key={c} value={c}>
                              {c}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="px-3 py-2.5">
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          placeholder="Enter total amount"
                          value={row.amount}
                          onChange={(e) =>
                            setDraftPurchases((prev) =>
                              prev.map((r) => (r.tempId === row.tempId ? { ...r, amount: e.target.value } : r))
                            )
                          }
                          className="w-32 h-9 rounded-lg bg-[#0f172a] border border-slate-700 px-2.5 text-xs text-white"
                        />
                      </td>
                      <td className="px-3 py-2.5 text-right whitespace-nowrap space-x-2">
                        <button
                          type="button"
                          onClick={() =>
                            handleSavePurchaseValueRow(
                              null,
                              row.date,
                              row.company,
                              row.amount,
                              row.tempId
                            )
                          }
                          className="rounded-lg bg-emerald-600 hover:bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
                        >
                          Save
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setDraftPurchases((prev) => prev.filter((r) => r.tempId !== row.tempId))
                          }
                          className="rounded-lg bg-rose-950/80 hover:bg-rose-800 text-rose-200 px-3 py-1.5 text-xs font-semibold cursor-pointer"
                        >
                          Delete
                        </button>
                      </td>
                    </tr>
                  ))}
                  {periodPurchases.length === 0 && draftPurchases.length === 0 && (
                    <tr>
                      <td colSpan={5} className="px-4 py-8 text-center text-slate-400">
                        No purchase value records for {activePeriodLabel}. Click &ldquo;+ Add List&rdquo; to add one.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* CLOSING VALUE */}
      {activeTab === 'closing' && (
        <ClosingValueSection year={activeYear} month={activeMonth} onNotify={onNotify} />
      )}

      {/* NET PROFIT */}
      {activeTab === 'profit' && (
        <div className="space-y-6">
          <div className="rounded-xl bg-[#162033] border border-slate-800 p-5">
            <h3 className="text-xs font-semibold text-slate-400">Monthly Net Profit ({activePeriodLabel})</h3>
            <p className="text-3xl font-extrabold text-emerald-400 mt-1 tabular-nums">
              {formatMoney(currentProfitRecord ? currentProfitRecord.net : 0)}
            </p>
          </div>

          <div className="rounded-xl bg-[#162033] border border-slate-800 p-5 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="text-base font-bold text-white">Net Profit Calculation</h3>
              <button
                type="button"
                onClick={() => populateProfitForm(activeYear, activeMonth)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 px-4 py-2 text-xs font-bold text-white cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Add / Edit Net Profit</span>
              </button>
            </div>

            {showProfitForm && (
              <div className="rounded-xl bg-[#0f172a] border border-slate-700/80 p-5 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-slate-300">Total Sales (₹)</label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={profitSalesInput}
                      onChange={(e) => setProfitSalesInput(e.target.value)}
                      className="w-full h-10 rounded-lg bg-[#162033] border border-slate-700 px-3 text-sm text-white"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-slate-300">Opening Stock (₹)</label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={profitOpeningInput}
                      onChange={(e) => setProfitOpeningInput(e.target.value)}
                      className="w-full h-10 rounded-lg bg-[#162033] border border-slate-700 px-3 text-sm text-white"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-slate-300">Purchase (₹)</label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={profitPurchaseInput}
                      onChange={(e) => setProfitPurchaseInput(e.target.value)}
                      className="w-full h-10 rounded-lg bg-[#162033] border border-slate-700 px-3 text-sm text-white"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-slate-300">Closing Stock (₹)</label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={profitClosingInput}
                      onChange={(e) => setProfitClosingInput(e.target.value)}
                      className="w-full h-10 rounded-lg bg-[#162033] border border-slate-700 px-3 text-sm text-white"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-slate-300">Total Expense (₹)</label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={profitExpenseInput}
                      onChange={(e) => setProfitExpenseInput(e.target.value)}
                      className="w-full h-10 rounded-lg bg-[#162033] border border-slate-700 px-3 text-sm text-white"
                    />
                  </div>
                </div>

                <div className="rounded-lg bg-indigo-950/40 border border-indigo-800/50 p-3.5 text-xs text-indigo-200">
                  <strong className="block text-indigo-300 mb-1">Net Profit Formula</strong>
                  Sales - Opening Stock + Purchase - Closing Stock - Expense
                </div>

                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="flex flex-wrap gap-3">
                    <button
                      type="button"
                      onClick={handleCalculateProfit}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 px-4 py-2 text-xs font-bold text-white cursor-pointer"
                    >
                      <Calculator className="w-4 h-4" />
                      <span>Calculate</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleSaveProfit}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 px-4 py-2 text-xs font-bold text-white cursor-pointer"
                    >
                      <Save className="w-4 h-4" />
                      <span>Save Net Profit</span>
                    </button>
                  </div>

                  <div className="rounded-lg bg-emerald-950/50 border border-emerald-700/50 px-4 py-2">
                    <span className="text-xs text-emerald-300 block">Calculated Net Profit</span>
                    <strong className="text-lg font-extrabold text-white tabular-nums">
                      {formatMoney(calculatedProfit ?? 0)}
                    </strong>
                  </div>
                </div>
              </div>
            )}

            <div className="overflow-x-auto rounded-lg border border-slate-800">
              <table className="w-full text-sm min-w-[760px]">
                <thead className="bg-[#0f172a] text-xs text-slate-400 uppercase">
                  <tr>
                    <th className="px-3 py-3 text-left">Period</th>
                    <th className="px-3 py-3 text-right">Sales</th>
                    <th className="px-3 py-3 text-right">Opening Stock</th>
                    <th className="px-3 py-3 text-right">Purchase</th>
                    <th className="px-3 py-3 text-right">Closing Stock</th>
                    <th className="px-3 py-3 text-right">Expense</th>
                    <th className="px-3 py-3 text-right">Net Profit</th>
                    <th className="px-3 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {yearProfitRecords.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="px-4 py-8 text-center text-slate-400">
                        No net profit records yet for {activeYear}.
                      </td>
                    </tr>
                  ) : (
                    yearProfitRecords.map((item) => (
                      <tr key={item.id} className="border-t border-slate-800">
                        <td className="px-3 py-2.5 font-medium text-white">
                          {item.month} {item.year}
                        </td>
                        <td className="px-3 py-2.5 text-right tabular-nums">{formatMoney(item.sales)}</td>
                        <td className="px-3 py-2.5 text-right tabular-nums">{formatMoney(item.opening)}</td>
                        <td className="px-3 py-2.5 text-right tabular-nums">{formatMoney(item.purchase)}</td>
                        <td className="px-3 py-2.5 text-right tabular-nums">{formatMoney(item.closing)}</td>
                        <td className="px-3 py-2.5 text-right tabular-nums">{formatMoney(item.expense)}</td>
                        <td className="px-3 py-2.5 text-right font-bold text-emerald-300 tabular-nums">
                          {formatMoney(item.net)}
                        </td>
                        <td className="px-3 py-2.5 text-right whitespace-nowrap space-x-2">
                          <button
                            type="button"
                            onClick={() => {
                              setDraftMonth(item.month);
                              setDraftYear(item.year);
                              setActiveMonth(item.month);
                              setActiveYear(item.year);
                              setProfitSalesInput(numVal(item.sales).toFixed(2));
                              setProfitOpeningInput(numVal(item.opening).toFixed(2));
                              setProfitPurchaseInput(numVal(item.purchase).toFixed(2));
                              setProfitClosingInput(numVal(item.closing).toFixed(2));
                              setProfitExpenseInput(numVal(item.expense).toFixed(2));
                              setCalculatedProfit(numVal(item.net));
                              setShowProfitForm(true);
                            }}
                            className="inline-flex items-center gap-1 rounded-lg bg-indigo-950/80 hover:bg-indigo-800 text-indigo-200 px-2.5 py-1.5 text-xs font-semibold cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                            <span>Edit</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteNetProfit(item.id)}
                            className="inline-flex items-center gap-1 rounded-lg bg-rose-950/80 hover:bg-rose-800 text-rose-200 px-2.5 py-1.5 text-xs font-semibold cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Delete</span>
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
