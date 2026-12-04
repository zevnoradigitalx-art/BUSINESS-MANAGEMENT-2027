import React, { useMemo, useState } from 'react';
import { Download, FileSpreadsheet, Trash2, X } from 'lucide-react';
import { useBusinessData } from '../contexts/BusinessDataContext';
import { exportStockWorkbook } from '../utils/excelExport';
import {
  dateBelongsToPeriod,
  formatMoney,
  getDefaultActiveYear,
  getMonthName,
  MONTHS,
  monthNumber,
  numVal,
  YEAR_OPTIONS,
} from '../utils/format';

export type StockTab = 'dashboard' | 'opening' | 'purchase' | 'closing' | 'out';

interface StockModuleProps {
  activeTab: StockTab;
  onNotify: (type: 'success' | 'error', text: string) => void;
}

export const StockModule: React.FC<StockModuleProps> = ({ activeTab, onNotify }) => {
  const {
    products,
    openingStockList,
    purchaseStockList,
    closingStockList,
    saveOpeningStock,
    deleteOpeningStock,
    savePurchaseStock,
    deletePurchaseStock,
    saveClosingStock,
    deleteClosingStock,
  } = useBusinessData();

  const now = new Date();
  const initialYear = getDefaultActiveYear();
  const [draftYear, setDraftYear] = useState<number>(initialYear);
  const [draftMonth, setDraftMonth] = useState<string>(MONTHS[now.getMonth()]);
  const [activeYear, setActiveYear] = useState<number>(initialYear);
  const [activeMonth, setActiveMonth] = useState<string>(MONTHS[now.getMonth()]);

  // Opening form
  const [opProductId, setOpProductId] = useState('');
  const [opQty, setOpQty] = useState('');

  // Purchase form
  const defaultPurDate = `${activeYear}-${String(monthNumber(activeMonth)).padStart(2, '0')}-01`;
  const [purDate, setPurDate] = useState(defaultPurDate);
  const [purProductId, setPurProductId] = useState('');
  const [purRate, setPurRate] = useState('');
  const [purQty, setPurQty] = useState('');

  // Closing form
  const [clsProductId, setClsProductId] = useState('');
  const [clsQty, setClsQty] = useState('');

  // Export modal
  const [showExportModal, setShowExportModal] = useState(false);
  const [exportMode, setExportMode] = useState<'month' | 'year' | 'all'>('month');
  const [exportYear, setExportYear] = useState<number>(activeYear);
  const [exportMonth, setExportMonth] = useState<string>(activeMonth);

  const applyPeriod = () => {
    setActiveYear(draftYear);
    setActiveMonth(draftMonth);
    const m = String(monthNumber(draftMonth)).padStart(2, '0');
    setPurDate(`${draftYear}-${m}-01`);
  };

  const getProductName = (id: string) => products.find((p) => p.id === id)?.name || 'Unknown Product';
  const getProductUnit = (id: string) => products.find((p) => p.id === id)?.unit || 'Pcs';

  const getPeriodStock = <T extends { year: number; month: string; date?: string }>(list: T[]) =>
    list.filter((item) => {
      if (item.date) return dateBelongsToPeriod(item.date, activeYear, activeMonth);
      return Number(item.year) === activeYear && getMonthName(item.month) === activeMonth;
    });

  const periodOpenings = useMemo(
    () =>
      openingStockList.filter(
        (item) => Number(item.year) === activeYear && getMonthName(item.month) === activeMonth
      ),
    [openingStockList, activeYear, activeMonth]
  );

  const periodPurchases = useMemo(
    () =>
      getPeriodStock(purchaseStockList).sort((a, b) => String(a.date).localeCompare(String(b.date))),
    [purchaseStockList, activeYear, activeMonth]
  );

  const periodClosings = useMemo(
    () =>
      closingStockList.filter(
        (item) => Number(item.year) === activeYear && getMonthName(item.month) === activeMonth
      ),
    [closingStockList, activeYear, activeMonth]
  );

  const dashboardRows = useMemo(() => {
    return products.map((product) => {
      const opening = periodOpenings.find((x) => x.productId === product.id);
      const closing = periodClosings.find((x) => x.productId === product.id);
      const purchaseQty = periodPurchases
        .filter((x) => x.productId === product.id)
        .reduce((sum, x) => sum + numVal(x.qty), 0);
      const opVal = numVal(opening?.qty);
      const clVal = numVal(closing?.qty);
      const outOfStock = Math.max(0, opVal + purchaseQty - clVal);
      return {
        product,
        opening: opVal,
        purchase: purchaseQty,
        closing: clVal,
        outOfStock,
      };
    });
  }, [products, periodOpenings, periodPurchases, periodClosings]);

  const outOfStockRows = useMemo(
    () => dashboardRows.filter((r) => r.outOfStock > 0),
    [dashboardRows]
  );

  const availableYears = useMemo(() => {
    const years = new Set<number>([...YEAR_OPTIONS, activeYear]);
    [...openingStockList, ...purchaseStockList, ...closingStockList].forEach((i) => {
      if (Number(i.year) >= 2026 && Number(i.year) <= 2050) years.add(Number(i.year));
    });
    return Array.from(years).sort((a, b) => a - b);
  }, [activeYear, openingStockList, purchaseStockList, closingStockList]);

  const handleSaveOpening = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!opProductId) {
      onNotify('error', 'Please select a product.');
      return;
    }
    const qty = Number(opQty);
    if (opQty === '' || !Number.isFinite(qty) || qty < 0) {
      onNotify('error', 'Please enter a valid quantity.');
      return;
    }
    try {
      const m = String(monthNumber(activeMonth)).padStart(2, '0');
      await saveOpeningStock({
        productId: opProductId,
        qty,
        year: activeYear,
        month: activeMonth,
        date: `${activeYear}-${m}-01`,
      });
      setOpQty('');
      onNotify('success', 'Opening stock saved successfully.');
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Failed to save opening stock.');
    }
  };

  const handleSavePurchase = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!purDate) {
      onNotify('error', 'Please select purchase date.');
      return;
    }
    if (!purProductId) {
      onNotify('error', 'Please select a product.');
      return;
    }
    const rate = Number(purRate);
    const qty = Number(purQty);
    if (purRate === '' || purQty === '' || rate < 0 || qty <= 0) {
      onNotify('error', 'Enter a valid purchase rate and quantity.');
      return;
    }
    if (!dateBelongsToPeriod(purDate, activeYear, activeMonth)) {
      onNotify('error', 'Purchase date must be inside the selected month.');
      return;
    }
    try {
      await savePurchaseStock({
        date: purDate,
        productId: purProductId,
        rate,
        qty,
        year: activeYear,
        month: activeMonth,
      });
      setPurRate('');
      setPurQty('');
      onNotify('success', 'Purchase stock saved successfully.');
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Failed to save purchase.');
    }
  };

  const handleSaveClosing = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!clsProductId) {
      onNotify('error', 'Please select a product.');
      return;
    }
    const qty = Number(clsQty);
    if (clsQty === '' || !Number.isFinite(qty) || qty < 0) {
      onNotify('error', 'Please enter a valid quantity.');
      return;
    }
    try {
      const m = String(monthNumber(activeMonth)).padStart(2, '0');
      await saveClosingStock({
        productId: clsProductId,
        qty,
        year: activeYear,
        month: activeMonth,
        date: `${activeYear}-${m}-01`,
      });
      setClsQty('');
      onNotify('success', 'Closing stock saved successfully.');
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Failed to save closing stock.');
    }
  };

  const handleExportStock = () => {
    try {
      const result = exportStockWorkbook({
        mode: exportMode,
        year: exportYear,
        month: exportMonth,
        products,
        openingStockList,
        purchaseStockList,
        closingStockList,
      });
      setShowExportModal(false);
      onNotify(
        'success',
        `Downloaded ${result.fileName} (${result.productCount} products, ${result.purchaseCount} purchases).`
      );
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Failed to export Excel.');
    }
  };

  const activePeriodLabel = `${activeMonth} ${activeYear}`;

  return (
    <div className="space-y-6">
      {/* Master Period Bar */}
      <div className="rounded-xl bg-[#162033] border border-slate-800 p-4 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="flex flex-wrap items-end gap-3">
          <div className="space-y-1 min-w-[110px]">
            <label className="block text-xs font-semibold text-slate-300">Year</label>
            <select
              value={draftYear}
              onChange={(e) => setDraftYear(Number(e.target.value))}
              className="w-full h-10 rounded-lg bg-[#0f172a] border border-slate-700 px-3 text-sm text-white"
            >
              {availableYears.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1 min-w-[140px]">
            <label className="block text-xs font-semibold text-slate-300">Month</label>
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
          <button
            type="button"
            onClick={applyPeriod}
            className="h-10 px-5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-xs font-bold text-white transition cursor-pointer"
          >
            Enter
          </button>
        </div>

        <div className="text-xs font-medium text-slate-300">
          Active Period: <strong className="text-emerald-300 font-bold">{activePeriodLabel}</strong>
        </div>
      </div>

      {activeTab === 'dashboard' && (
        <div className="space-y-5">
          <div className="rounded-xl bg-[#162033] border border-slate-800 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h3 className="text-base font-bold text-white">Stock Management Dashboard</h3>
              <p className="text-xs text-slate-400 mt-0.5">Monthly inventory overview and stock reports</p>
            </div>
            <button
              type="button"
              onClick={() => {
                setExportYear(activeYear);
                setExportMonth(activeMonth);
                setShowExportModal(true);
              }}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 px-4 py-2.5 text-xs font-bold text-white transition cursor-pointer whitespace-nowrap"
            >
              <FileSpreadsheet className="w-4 h-4" />
              <span>Export Stock Report</span>
            </button>
          </div>

          <div className="rounded-xl bg-[#162033] border border-slate-800 p-5 space-y-4">
            <h3 className="text-base font-bold text-white">
              Monthly Stock Dashboard ({activePeriodLabel})
            </h3>
            <div className="overflow-x-auto rounded-lg border border-slate-800">
              <table className="w-full text-sm min-w-[600px]">
                <thead className="bg-[#0f172a] text-xs text-slate-400 uppercase">
                  <tr>
                    <th className="px-4 py-3 text-left">Product Name</th>
                    <th className="px-4 py-3 text-right">Opening</th>
                    <th className="px-4 py-3 text-right">Purchase</th>
                    <th className="px-4 py-3 text-right">Closing</th>
                    <th className="px-4 py-3 text-right">Out of Stock</th>
                  </tr>
                </thead>
                <tbody>
                  {dashboardRows.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-4 py-8 text-center text-slate-400">
                        Add products to view stock.
                      </td>
                    </tr>
                  ) : (
                    dashboardRows.map((row) => (
                      <tr key={row.product.id} className="border-t border-slate-800 hover:bg-slate-800/40">
                        <td className="px-4 py-3 font-medium text-white">{row.product.name}</td>
                        <td className="px-4 py-3 text-right tabular-nums text-slate-300">{row.opening}</td>
                        <td className="px-4 py-3 text-right tabular-nums text-slate-300">{row.purchase}</td>
                        <td className="px-4 py-3 text-right tabular-nums text-slate-300">{row.closing}</td>
                        <td className="px-4 py-3 text-right tabular-nums font-bold text-amber-300">
                          {row.outOfStock}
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

      {activeTab === 'opening' && (
        <div className="space-y-6">
          <form
            onSubmit={handleSaveOpening}
            className="rounded-xl bg-[#162033] border border-slate-800 p-5 space-y-4"
          >
            <h3 className="text-base font-bold text-white">Add Opening Stock ({activePeriodLabel})</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-300">Choose Product</label>
                <select
                  value={opProductId}
                  onChange={(e) => setOpProductId(e.target.value)}
                  className="w-full h-11 rounded-lg bg-[#0f172a] border border-slate-700 px-3 text-sm text-white"
                >
                  <option value="">Select Product</option>
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.company})
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-300">
                  Quantity ({opProductId ? getProductUnit(opProductId) : 'Pcs'})
                </label>
                <input
                  type="number"
                  min="0"
                  step="any"
                  value={opQty}
                  onChange={(e) => setOpQty(e.target.value)}
                  placeholder="Enter quantity"
                  className="w-full h-11 rounded-lg bg-[#0f172a] border border-slate-700 px-3 text-sm text-white"
                />
              </div>
            </div>
            <button
              type="submit"
              className="rounded-lg bg-indigo-600 hover:bg-indigo-500 px-5 py-2.5 text-xs font-bold text-white transition cursor-pointer"
            >
              Save Opening Stock
            </button>
          </form>

          <div className="rounded-xl bg-[#162033] border border-slate-800 p-5 space-y-4">
            <h3 className="text-base font-bold text-white">Opening Stock List ({activePeriodLabel})</h3>
            <div className="overflow-x-auto rounded-lg border border-slate-800">
              <table className="w-full text-sm min-w-[480px]">
                <thead className="bg-[#0f172a] text-xs text-slate-400 uppercase">
                  <tr>
                    <th className="px-4 py-3 text-left">Product</th>
                    <th className="px-4 py-3 text-right">Qty</th>
                    <th className="px-4 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {periodOpenings.length === 0 ? (
                    <tr>
                      <td colSpan={3} className="px-4 py-8 text-center text-slate-400">
                        No opening stock records.
                      </td>
                    </tr>
                  ) : (
                    periodOpenings.map((item) => (
                      <tr key={item.id} className="border-t border-slate-800">
                        <td className="px-4 py-3 font-medium text-white">{getProductName(item.productId)}</td>
                        <td className="px-4 py-3 text-right tabular-nums text-slate-200">
                          {numVal(item.qty).toLocaleString('en-IN')} {getProductUnit(item.productId)}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => deleteOpeningStock(item.id)}
                            className="inline-flex items-center gap-1 rounded-lg bg-rose-950/80 hover:bg-rose-800 text-rose-200 px-3 py-1.5 text-xs font-semibold cursor-pointer"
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

      {activeTab === 'purchase' && (
        <div className="space-y-6">
          <form
            onSubmit={handleSavePurchase}
            className="rounded-xl bg-[#162033] border border-slate-800 p-5 space-y-4"
          >
            <h3 className="text-base font-bold text-white">Add Purchase Stock ({activePeriodLabel})</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-300">Purchase Date</label>
                <input
                  type="date"
                  value={purDate}
                  onChange={(e) => setPurDate(e.target.value)}
                  className="w-full h-11 rounded-lg bg-[#0f172a] border border-slate-700 px-3 text-sm text-white"
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-300">Choose Product</label>
                <select
                  value={purProductId}
                  onChange={(e) => setPurProductId(e.target.value)}
                  className="w-full h-11 rounded-lg bg-[#0f172a] border border-slate-700 px-3 text-sm text-white"
                >
                  <option value="">Select Product</option>
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.company})
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-300">Purchase Rate (₹)</label>
                <input
                  type="number"
                  min="0"
                  step="any"
                  value={purRate}
                  onChange={(e) => setPurRate(e.target.value)}
                  placeholder="Rate per unit"
                  className="w-full h-11 rounded-lg bg-[#0f172a] border border-slate-700 px-3 text-sm text-white"
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-300">
                  Quantity ({purProductId ? getProductUnit(purProductId) : 'Pcs'})
                </label>
                <input
                  type="number"
                  min="0"
                  step="any"
                  value={purQty}
                  onChange={(e) => setPurQty(e.target.value)}
                  placeholder="Enter quantity"
                  className="w-full h-11 rounded-lg bg-[#0f172a] border border-slate-700 px-3 text-sm text-white"
                />
              </div>
            </div>
            <button
              type="submit"
              className="rounded-lg bg-indigo-600 hover:bg-indigo-500 px-5 py-2.5 text-xs font-bold text-white transition cursor-pointer"
            >
              Save Purchase
            </button>
          </form>

          <div className="rounded-xl bg-[#162033] border border-slate-800 p-5 space-y-4">
            <h3 className="text-base font-bold text-white">Purchase List ({activePeriodLabel})</h3>
            <div className="overflow-x-auto rounded-lg border border-slate-800">
              <table className="w-full text-sm min-w-[640px]">
                <thead className="bg-[#0f172a] text-xs text-slate-400 uppercase">
                  <tr>
                    <th className="px-4 py-3 text-left">Date</th>
                    <th className="px-4 py-3 text-left">Product</th>
                    <th className="px-4 py-3 text-right">Rate</th>
                    <th className="px-4 py-3 text-right">Qty</th>
                    <th className="px-4 py-3 text-right">Total</th>
                    <th className="px-4 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {periodPurchases.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-8 text-center text-slate-400">
                        No purchase records.
                      </td>
                    </tr>
                  ) : (
                    periodPurchases.map((item) => (
                      <tr key={item.id} className="border-t border-slate-800">
                        <td className="px-4 py-3 text-slate-300 tabular-nums">{item.date}</td>
                        <td className="px-4 py-3 font-medium text-white">{getProductName(item.productId)}</td>
                        <td className="px-4 py-3 text-right tabular-nums text-slate-300">{formatMoney(item.rate)}</td>
                        <td className="px-4 py-3 text-right tabular-nums text-slate-300">
                          {numVal(item.qty).toLocaleString('en-IN')}
                        </td>
                        <td className="px-4 py-3 text-right tabular-nums font-semibold text-emerald-300">
                          {formatMoney(item.rate * item.qty)}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => deletePurchaseStock(item.id)}
                            className="inline-flex items-center gap-1 rounded-lg bg-rose-950/80 hover:bg-rose-800 text-rose-200 px-3 py-1.5 text-xs font-semibold cursor-pointer"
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

      {activeTab === 'closing' && (
        <div className="space-y-6">
          <form
            onSubmit={handleSaveClosing}
            className="rounded-xl bg-[#162033] border border-slate-800 p-5 space-y-4"
          >
            <h3 className="text-base font-bold text-white">Add Closing Stock ({activePeriodLabel})</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-300">Choose Product</label>
                <select
                  value={clsProductId}
                  onChange={(e) => setClsProductId(e.target.value)}
                  className="w-full h-11 rounded-lg bg-[#0f172a] border border-slate-700 px-3 text-sm text-white"
                >
                  <option value="">Select Product</option>
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.company})
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-300">
                  Quantity ({clsProductId ? getProductUnit(clsProductId) : 'Pcs'})
                </label>
                <input
                  type="number"
                  min="0"
                  step="any"
                  value={clsQty}
                  onChange={(e) => setClsQty(e.target.value)}
                  placeholder="Enter quantity"
                  className="w-full h-11 rounded-lg bg-[#0f172a] border border-slate-700 px-3 text-sm text-white"
                />
              </div>
            </div>
            <button
              type="submit"
              className="rounded-lg bg-indigo-600 hover:bg-indigo-500 px-5 py-2.5 text-xs font-bold text-white transition cursor-pointer"
            >
              Save Closing Stock
            </button>
          </form>

          <div className="rounded-xl bg-[#162033] border border-slate-800 p-5 space-y-4">
            <h3 className="text-base font-bold text-white">Closing Stock List ({activePeriodLabel})</h3>
            <div className="overflow-x-auto rounded-lg border border-slate-800">
              <table className="w-full text-sm min-w-[480px]">
                <thead className="bg-[#0f172a] text-xs text-slate-400 uppercase">
                  <tr>
                    <th className="px-4 py-3 text-left">Product</th>
                    <th className="px-4 py-3 text-right">Qty</th>
                    <th className="px-4 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {periodClosings.length === 0 ? (
                    <tr>
                      <td colSpan={3} className="px-4 py-8 text-center text-slate-400">
                        No closing stock records.
                      </td>
                    </tr>
                  ) : (
                    periodClosings.map((item) => (
                      <tr key={item.id} className="border-t border-slate-800">
                        <td className="px-4 py-3 font-medium text-white">{getProductName(item.productId)}</td>
                        <td className="px-4 py-3 text-right tabular-nums text-slate-200">
                          {numVal(item.qty).toLocaleString('en-IN')} {getProductUnit(item.productId)}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => deleteClosingStock(item.id)}
                            className="inline-flex items-center gap-1 rounded-lg bg-rose-950/80 hover:bg-rose-800 text-rose-200 px-3 py-1.5 text-xs font-semibold cursor-pointer"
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

      {activeTab === 'out' && (
        <div className="rounded-xl bg-[#162033] border border-slate-800 p-5 space-y-4">
          <h3 className="text-base font-bold text-white">Out of Stock Report ({activePeriodLabel})</h3>
          <div className="overflow-x-auto rounded-lg border border-slate-800">
            <table className="w-full text-sm min-w-[600px]">
              <thead className="bg-[#0f172a] text-xs text-slate-400 uppercase">
                <tr>
                  <th className="px-4 py-3 text-left">Product Name</th>
                  <th className="px-4 py-3 text-right">Opening</th>
                  <th className="px-4 py-3 text-right">Purchase</th>
                  <th className="px-4 py-3 text-right">Closing</th>
                  <th className="px-4 py-3 text-right">Out of Stock</th>
                </tr>
              </thead>
              <tbody>
                {outOfStockRows.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-slate-400">
                      No out of stock products.
                    </td>
                  </tr>
                ) : (
                  outOfStockRows.map((row) => (
                    <tr key={row.product.id} className="border-t border-slate-800">
                      <td className="px-4 py-3 font-medium text-white">{row.product.name}</td>
                      <td className="px-4 py-3 text-right tabular-nums text-slate-300">{row.opening}</td>
                      <td className="px-4 py-3 text-right tabular-nums text-slate-300">{row.purchase}</td>
                      <td className="px-4 py-3 text-right tabular-nums text-slate-300">{row.closing}</td>
                      <td className="px-4 py-3 text-right tabular-nums font-bold text-rose-300">
                        {row.outOfStock}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {showExportModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
          <div className="w-full max-w-lg rounded-2xl bg-[#162033] border border-slate-700 overflow-hidden shadow-2xl">
            <div className="px-6 py-4 bg-gradient-to-r from-[#142d43] to-[#174f64] flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold text-white">Stock Export Center</h2>
                <p className="text-xs text-slate-200/80">Professional Excel Inventory Report</p>
              </div>
              <button
                type="button"
                onClick={() => setShowExportModal(false)}
                className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-slate-300">Report Type</label>
                  <select
                    value={exportMode}
                    onChange={(e) => setExportMode(e.target.value as 'month' | 'year' | 'all')}
                    className="w-full h-11 rounded-lg bg-[#0f172a] border border-slate-700 px-3 text-sm text-white"
                  >
                    <option value="month">Monthly Report</option>
                    <option value="year">Yearly Report</option>
                    <option value="all">All Records</option>
                  </select>
                </div>

                {exportMode !== 'all' && (
                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-slate-300">Year</label>
                    <select
                      value={exportYear}
                      onChange={(e) => setExportYear(Number(e.target.value))}
                      className="w-full h-11 rounded-lg bg-[#0f172a] border border-slate-700 px-3 text-sm text-white"
                    >
                      {availableYears.map((y) => (
                        <option key={y} value={y}>
                          {y}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {exportMode === 'month' && (
                  <div className="space-y-1.5 sm:col-span-2">
                    <label className="block text-xs font-semibold text-slate-300">Month</label>
                    <select
                      value={exportMonth}
                      onChange={(e) => setExportMonth(e.target.value)}
                      className="w-full h-11 rounded-lg bg-[#0f172a] border border-slate-700 px-3 text-sm text-white"
                    >
                      {MONTHS.map((m) => (
                        <option key={m} value={m}>
                          {m}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              <div className="rounded-xl bg-emerald-950/30 border border-emerald-700/40 p-4">
                <span className="text-xs text-slate-400">Selected Report</span>
                <p className="text-base font-bold text-emerald-300 mt-1">
                  {exportMode === 'month'
                    ? `${exportMonth} ${exportYear}`
                    : exportMode === 'year'
                      ? `Full Year ${exportYear}`
                      : 'All Available Records'}
                </p>
              </div>

              <button
                type="button"
                onClick={handleExportStock}
                className="w-full flex items-center justify-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 py-3 text-sm font-bold text-white transition cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>Download Stock Excel Report</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
