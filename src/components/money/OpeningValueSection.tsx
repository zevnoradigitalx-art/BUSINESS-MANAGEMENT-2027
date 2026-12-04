import React, { useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, Plus, Save, Trash2 } from 'lucide-react';
import { useBusinessData } from '../../contexts/BusinessDataContext';
import type { BillItem, OpeningValueRecord } from '../../types/business';
import { formatMoney, getPeriodKey, nonNegNum, recordBelongsToPeriod, uid } from '../../utils/format';

interface DraftOpeningProduct {
  id: string;
  name: string;
  openingQty: string;
  bills: Array<{ id: string; qty: string; rate: string }>;
}

interface OpeningValueSectionProps {
  year: number;
  month: string;
  onNotify: (type: 'success' | 'error', text: string) => void;
}

function createEmptyDraft(): DraftOpeningProduct {
  return {
    id: uid('opdraft'),
    name: '',
    openingQty: '',
    bills: [{ id: uid('bill'), qty: '', rate: '' }],
  };
}

function computeTotals(product: DraftOpeningProduct) {
  const billQty = product.bills.reduce((s, b) => s + nonNegNum(b.qty), 0);
  const billValue = product.bills.reduce((s, b) => s + nonNegNum(b.qty) * nonNegNum(b.rate), 0);
  const averageRate = billQty > 0 ? billValue / billQty : 0;
  const openingQty = nonNegNum(product.openingQty);
  const openingValue = openingQty * averageRate;
  return { billQty, billValue, averageRate, totalQty: openingQty, openingValue };
}

export const OpeningValueSection: React.FC<OpeningValueSectionProps> = ({ year, month, onNotify }) => {
  const { products, openingValueProducts, saveOpeningValueRecords, deleteOpeningValueRecord } = useBusinessData();

  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [drafts, setDrafts] = useState<DraftOpeningProduct[]>([createEmptyDraft()]);
  const [saving, setSaving] = useState(false);

  const periodRecords = useMemo(
    () => openingValueProducts.filter((r) => recordBelongsToPeriod(r, year, month)),
    [openingValueProducts, year, month]
  );

  const summary = useMemo(() => {
    const totalValue = periodRecords.reduce((s, p) => s + nonNegNum(p.totalOpeningValue), 0);
    const totalQty = periodRecords.reduce((s, p) => s + nonNegNum(p.totalOpeningQty), 0);
    return { totalValue, count: periodRecords.length, totalQty };
  }, [periodRecords]);

  const validateStep1 = (): boolean => {
    const filled = drafts.filter(
      (d) =>
        d.name.trim() ||
        d.openingQty !== '' ||
        d.bills.some((b) => b.qty !== '' || b.rate !== '')
    );
    if (!filled.length) {
      onNotify('error', 'Please add at least one product.');
      return false;
    }
    for (const row of filled) {
      if (!row.name.trim()) {
        onNotify('error', 'Please enter Product Name for every filled row.');
        return false;
      }
    }
    const names = filled.map((r) => r.name.trim().toLowerCase());
    if (new Set(names).size !== names.length) {
      onNotify('error', 'Duplicate product names found. Use a unique name per row.');
      return false;
    }
    setDrafts(filled);
    return true;
  };

  const handleNext = (target: 2 | 3 | 4) => {
    if (step === 1 && !validateStep1()) return;
    setStep(target);
  };

  const handleSaveAll = async () => {
    if (!validateStep1()) return;
    setSaving(true);
    try {
      const periodKey = getPeriodKey(year, month);
      const nowIso = new Date().toISOString();
      const payload: Array<Omit<OpeningValueRecord, 'ownerId' | 'createdAt' | 'updatedAt'>> = drafts.map((d) => {
        const t = computeTotals(d);
        const bills: BillItem[] = d.bills
          .filter((b) => nonNegNum(b.qty) > 0 || nonNegNum(b.rate) > 0)
          .map((b) => ({
            id: b.id,
            qty: nonNegNum(b.qty),
            rate: nonNegNum(b.rate),
          }));
        return {
          id: uid('opval'),
          name: d.name.trim(),
          openingQty: nonNegNum(d.openingQty),
          bills,
          totalBillQty: t.billQty,
          totalBillValue: t.billValue,
          averageRate: t.averageRate,
          totalOpeningQty: t.totalQty,
          totalOpeningValue: t.openingValue,
          year,
          month,
          period: periodKey,
          savedAt: nowIso,
        };
      });
      await saveOpeningValueRecords(payload);
      setDrafts([createEmptyDraft()]);
      setStep(1);
      onNotify('success', `Opening Value saved successfully for ${month} ${year}.`);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Failed to save opening value.');
    } finally {
      setSaving(false);
    }
  };

  const allPurchaseQty = drafts.reduce((s, d) => s + computeTotals(d).billQty, 0);
  const allPurchaseValue = drafts.reduce((s, d) => s + computeTotals(d).billValue, 0);
  const grandQty = drafts.reduce((s, d) => s + computeTotals(d).totalQty, 0);
  const grandValue = drafts.reduce((s, d) => s + computeTotals(d).openingValue, 0);

  return (
    <div className="space-y-6">
      <datalist id="openingProductSuggestions">
        {products.map((p) => (
          <option key={p.id} value={p.name} label={`${p.company} | Unit: ${p.unit}`} />
        ))}
      </datalist>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-xl bg-[#162033] border border-slate-800 p-4">
          <span className="text-xs text-slate-400">Total Opening Value</span>
          <p className="text-2xl font-extrabold text-indigo-300 mt-1 tabular-nums">
            {formatMoney(summary.totalValue)}
          </p>
        </div>
        <div className="rounded-xl bg-[#162033] border border-slate-800 p-4">
          <span className="text-xs text-slate-400">Total Opening Products</span>
          <p className="text-2xl font-extrabold text-emerald-300 mt-1 tabular-nums">{summary.count}</p>
        </div>
        <div className="rounded-xl bg-[#162033] border border-slate-800 p-4">
          <span className="text-xs text-slate-400">Total Opening Stock</span>
          <p className="text-2xl font-extrabold text-amber-300 mt-1 tabular-nums">{summary.totalQty}</p>
        </div>
      </div>

      {/* Step Indicator */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        {[
          { num: 1, label: 'Opening Stock' },
          { num: 2, label: 'Purchase Stock' },
          { num: 3, label: 'Opening Summary' },
          { num: 4, label: 'Final Opening' },
        ].map((item) => (
          <div
            key={item.num}
            className={`rounded-xl border p-3 text-center transition ${
              step === item.num
                ? 'bg-indigo-950/70 border-indigo-400 text-white'
                : step > item.num
                  ? 'bg-emerald-950/40 border-emerald-700/60 text-emerald-200'
                  : 'bg-[#162033] border-slate-800 text-slate-400'
            }`}
          >
            <div className="text-xs font-extrabold">{item.num}</div>
            <div className="text-xs font-semibold mt-0.5">{item.label}</div>
          </div>
        ))}
      </div>

      {/* Wizard Card */}
      <div className="rounded-xl bg-[#162033] border border-slate-800 p-5 space-y-5">
        {/* Top Bar with Back / Next */}
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-800">
          <div>
            <h3 className="text-base font-bold text-white">
              {step === 1 && 'Step 1 - Opening Stock'}
              {step === 2 && 'Step 2 - Purchase Stock'}
              {step === 3 && 'Step 3 - Opening Summary'}
              {step === 4 && 'Step 4 - Final Opening'}
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              {step === 1 && 'Enter product name, opening stock quantity, and first bill details.'}
              {step === 2 && 'Add multiple purchase bills for each product separately.'}
              {step === 3 && 'Check total quantity, average rate, and opening value.'}
              {step === 4 && 'Review final opening stock value and save.'}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {step > 1 && (
              <button
                type="button"
                onClick={() => setStep((s) => (s - 1) as 1 | 2 | 3 | 4)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 px-3.5 py-2 text-xs font-semibold text-white cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back</span>
              </button>
            )}
            {step === 1 && (
              <button
                type="button"
                onClick={() => setDrafts((prev) => [...prev, createEmptyDraft()])}
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 px-3.5 py-2 text-xs font-bold text-white cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Product</span>
              </button>
            )}
            {step < 4 && (
              <button
                type="button"
                onClick={() => handleNext((step + 1) as 2 | 3 | 4)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 px-3.5 py-2 text-xs font-bold text-white cursor-pointer"
              >
                <span>Next</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
            {step === 4 && (
              <button
                type="button"
                disabled={saving}
                onClick={handleSaveAll}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 px-4 py-2 text-xs font-bold text-white cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{saving ? 'Saving...' : 'Save Opening Value'}</span>
              </button>
            )}
          </div>
        </div>

        {/* Step 1 */}
        {step === 1 && (
          <div className="overflow-x-auto rounded-lg border border-slate-800">
            <table className="w-full text-sm min-w-[650px]">
              <thead className="bg-[#0f172a] text-xs text-slate-400 uppercase">
                <tr>
                  <th className="px-3 py-3 text-left">Product Name</th>
                  <th className="px-3 py-3 text-left">Opening Qty</th>
                  <th className="px-3 py-3 text-left">Bill Qty</th>
                  <th className="px-3 py-3 text-left">Bill Rate (₹)</th>
                  <th className="px-3 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {drafts.map((row, idx) => (
                  <tr key={row.id} className="border-t border-slate-800">
                    <td className="px-3 py-2.5">
                      <input
                        type="text"
                        list="openingProductSuggestions"
                        value={row.name}
                        onChange={(e) =>
                          setDrafts((prev) =>
                            prev.map((d, i) => (i === idx ? { ...d, name: e.target.value } : d))
                          )
                        }
                        placeholder="Search Product Name"
                        className="w-full h-10 rounded-lg bg-[#0f172a] border border-slate-700 px-3 text-sm text-white"
                      />
                    </td>
                    <td className="px-3 py-2.5">
                      <input
                        type="number"
                        min="0"
                        step="any"
                        value={row.openingQty}
                        onChange={(e) =>
                          setDrafts((prev) =>
                            prev.map((d, i) => (i === idx ? { ...d, openingQty: e.target.value } : d))
                          )
                        }
                        placeholder="Opening Qty"
                        className="w-full h-10 rounded-lg bg-[#0f172a] border border-slate-700 px-3 text-sm text-white"
                      />
                    </td>
                    <td className="px-3 py-2.5">
                      <input
                        type="number"
                        min="0"
                        step="any"
                        value={row.bills[0]?.qty ?? ''}
                        onChange={(e) =>
                          setDrafts((prev) =>
                            prev.map((d, i) =>
                              i === idx
                                ? {
                                    ...d,
                                    bills: d.bills.map((b, bi) =>
                                      bi === 0 ? { ...b, qty: e.target.value } : b
                                    ),
                                  }
                                : d
                            )
                          )
                        }
                        placeholder="Bill Qty"
                        className="w-full h-10 rounded-lg bg-[#0f172a] border border-slate-700 px-3 text-sm text-white"
                      />
                    </td>
                    <td className="px-3 py-2.5">
                      <input
                        type="number"
                        min="0"
                        step="any"
                        value={row.bills[0]?.rate ?? ''}
                        onChange={(e) =>
                          setDrafts((prev) =>
                            prev.map((d, i) =>
                              i === idx
                                ? {
                                    ...d,
                                    bills: d.bills.map((b, bi) =>
                                      bi === 0 ? { ...b, rate: e.target.value } : b
                                    ),
                                  }
                                : d
                            )
                          )
                        }
                        placeholder="Bill Rate"
                        className="w-full h-10 rounded-lg bg-[#0f172a] border border-slate-700 px-3 text-sm text-white"
                      />
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      <button
                        type="button"
                        onClick={() =>
                          setDrafts((prev) =>
                            prev.length > 1 ? prev.filter((_, i) => i !== idx) : [createEmptyDraft()]
                          )
                        }
                        className="rounded-lg bg-rose-950/80 hover:bg-rose-800 text-rose-200 px-3 py-1.5 text-xs font-semibold cursor-pointer"
                      >
                        Remove
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Step 2 */}
        {step === 2 && (
          <div className="space-y-4">
            <div className="overflow-x-auto rounded-lg border border-slate-800">
              <table className="w-full text-sm min-w-[650px]">
                <thead className="bg-[#0f172a] text-xs text-slate-400 uppercase">
                  <tr>
                    <th className="px-3 py-3 text-left">Product / Bill</th>
                    <th className="px-3 py-3 text-left">Purchase Qty</th>
                    <th className="px-3 py-3 text-left">Purchase Rate (₹)</th>
                    <th className="px-3 py-3 text-right">Purchase Value (₹)</th>
                    <th className="px-3 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {drafts.map((prod, pIdx) => {
                    const t = computeTotals(prod);
                    return (
                      <React.Fragment key={prod.id}>
                        <tr className="bg-indigo-950/50 border-t border-slate-700">
                          <td colSpan={4} className="px-3 py-2.5 font-bold text-white">
                            {prod.name}
                          </td>
                          <td className="px-3 py-2.5 text-right">
                            <button
                              type="button"
                              onClick={() =>
                                setDrafts((prev) =>
                                  prev.map((d, i) =>
                                    i === pIdx
                                      ? { ...d, bills: [...d.bills, { id: uid('bill'), qty: '', rate: '' }] }
                                      : d
                                  )
                                )
                              }
                              className="rounded-lg bg-slate-800 hover:bg-slate-700 px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
                            >
                              + Add Bill
                            </button>
                          </td>
                        </tr>
                        {prod.bills.map((bill, bIdx) => (
                          <tr key={bill.id} className="border-t border-slate-800">
                            <td className="px-3 py-2.5 text-slate-300 font-medium">Bill {bIdx + 1}</td>
                            <td className="px-3 py-2.5">
                              <input
                                type="number"
                                min="0"
                                step="any"
                                value={bill.qty}
                                onChange={(e) =>
                                  setDrafts((prev) =>
                                    prev.map((d, i) =>
                                      i === pIdx
                                        ? {
                                            ...d,
                                            bills: d.bills.map((b, bi) =>
                                              bi === bIdx ? { ...b, qty: e.target.value } : b
                                            ),
                                          }
                                        : d
                                    )
                                  )
                                }
                                placeholder="Bill Qty"
                                className="w-full h-9 rounded-lg bg-[#0f172a] border border-slate-700 px-2.5 text-sm text-white"
                              />
                            </td>
                            <td className="px-3 py-2.5">
                              <input
                                type="number"
                                min="0"
                                step="any"
                                value={bill.rate}
                                onChange={(e) =>
                                  setDrafts((prev) =>
                                    prev.map((d, i) =>
                                      i === pIdx
                                        ? {
                                            ...d,
                                            bills: d.bills.map((b, bi) =>
                                              bi === bIdx ? { ...b, rate: e.target.value } : b
                                            ),
                                          }
                                        : d
                                    )
                                  )
                                }
                                placeholder="Bill Rate"
                                className="w-full h-9 rounded-lg bg-[#0f172a] border border-slate-700 px-2.5 text-sm text-white"
                              />
                            </td>
                            <td className="px-3 py-2.5 text-right font-semibold text-indigo-300 tabular-nums">
                              {formatMoney(nonNegNum(bill.qty) * nonNegNum(bill.rate))}
                            </td>
                            <td className="px-3 py-2.5 text-right">
                              {bIdx > 0 && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setDrafts((prev) =>
                                      prev.map((d, i) =>
                                        i === pIdx
                                          ? { ...d, bills: d.bills.filter((_, bi) => bi !== bIdx) }
                                          : d
                                      )
                                    )
                                  }
                                  className="rounded-lg bg-rose-950/80 hover:bg-rose-800 text-rose-200 px-2.5 py-1 text-xs font-semibold cursor-pointer"
                                >
                                  ×
                                </button>
                              )}
                            </td>
                          </tr>
                        ))}
                        <tr className="bg-slate-900/70 border-t border-slate-800 text-xs font-bold text-indigo-200">
                          <td colSpan={5} className="px-3 py-2.5 text-right tabular-nums">
                            Total Purchase Qty: {t.billQty} &nbsp;|&nbsp; Total Purchase Value: {formatMoney(t.billValue)}
                          </td>
                        </tr>
                      </React.Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div className="flex flex-wrap gap-4 text-sm font-bold text-slate-200 tabular-nums">
              <span>Total Purchase Qty: {allPurchaseQty}</span>
              <span>Total Purchase Value: {formatMoney(allPurchaseValue)}</span>
            </div>
          </div>
        )}

        {/* Step 3 */}
        {step === 3 && (
          <div className="space-y-4">
            <div className="overflow-x-auto rounded-lg border border-slate-800">
              <table className="w-full text-sm min-w-[700px]">
                <thead className="bg-[#0f172a] text-xs text-slate-400 uppercase">
                  <tr>
                    <th className="px-3 py-3 text-left">Product Name</th>
                    <th className="px-3 py-3 text-right">Opening Stock</th>
                    <th className="px-3 py-3 text-right">Bill Qty</th>
                    <th className="px-3 py-3 text-right">Opening Total Qty</th>
                    <th className="px-3 py-3 text-right">Total Bill Value</th>
                    <th className="px-3 py-3 text-right">Average Rate</th>
                    <th className="px-3 py-3 text-right">Total Opening Value</th>
                  </tr>
                </thead>
                <tbody>
                  {drafts.map((prod) => {
                    const t = computeTotals(prod);
                    return (
                      <tr key={prod.id} className="border-t border-slate-800">
                        <td className="px-3 py-2.5 font-semibold text-white">{prod.name}</td>
                        <td className="px-3 py-2.5 text-right tabular-nums">{nonNegNum(prod.openingQty)}</td>
                        <td className="px-3 py-2.5 text-right tabular-nums">{t.billQty}</td>
                        <td className="px-3 py-2.5 text-right font-bold tabular-nums">{t.totalQty}</td>
                        <td className="px-3 py-2.5 text-right tabular-nums">{formatMoney(t.billValue)}</td>
                        <td className="px-3 py-2.5 text-right tabular-nums">{formatMoney(t.averageRate)}</td>
                        <td className="px-3 py-2.5 text-right font-bold text-indigo-300 tabular-nums">
                          {formatMoney(t.openingValue)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div className="flex flex-wrap gap-4 text-sm font-bold text-white tabular-nums">
              <span>Grand Total Qty: {grandQty}</span>
              <span>Grand Total Opening Value: {formatMoney(grandValue)}</span>
            </div>
          </div>
        )}

        {/* Step 4 */}
        {step === 4 && (
          <div className="space-y-4">
            <div className="overflow-x-auto rounded-lg border border-slate-800">
              <table className="w-full text-sm min-w-[540px]">
                <thead className="bg-[#0f172a] text-xs text-slate-400 uppercase">
                  <tr>
                    <th className="px-3 py-3 text-left">Product Name</th>
                    <th className="px-3 py-3 text-right">Final Qty</th>
                    <th className="px-3 py-3 text-right">Average Rate</th>
                    <th className="px-3 py-3 text-right">Opening Value</th>
                  </tr>
                </thead>
                <tbody>
                  {drafts.map((prod) => {
                    const t = computeTotals(prod);
                    return (
                      <tr key={prod.id} className="border-t border-slate-800">
                        <td className="px-3 py-2.5 font-semibold text-white">{prod.name}</td>
                        <td className="px-3 py-2.5 text-right tabular-nums">{t.totalQty}</td>
                        <td className="px-3 py-2.5 text-right tabular-nums">{formatMoney(t.averageRate)}</td>
                        <td className="px-3 py-2.5 text-right font-bold text-emerald-300 tabular-nums">
                          {formatMoney(t.openingValue)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div className="flex flex-wrap gap-4 text-sm font-bold text-emerald-300 tabular-nums">
              <span>Final Stock Qty: {grandQty}</span>
              <span>Final Opening Value: {formatMoney(grandValue)}</span>
            </div>
          </div>
        )}
      </div>

      {/* Saved Records */}
      <div className="rounded-xl bg-[#162033] border border-slate-800 p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-bold text-white">Opening Value Records</h3>
            <p className="text-xs text-slate-400">Saved records for {month} {year}</p>
          </div>
          <span className="text-xs font-bold text-indigo-300">{periodRecords.length} Entries</span>
        </div>

        <div className="overflow-x-auto rounded-lg border border-slate-800">
          <table className="w-full text-sm min-w-[680px]">
            <thead className="bg-[#0f172a] text-xs text-slate-400 uppercase">
              <tr>
                <th className="px-3 py-3 text-left">SL</th>
                <th className="px-3 py-3 text-left">Product Name</th>
                <th className="px-3 py-3 text-right">Opening Stock</th>
                <th className="px-3 py-3 text-right">Total Bill Qty</th>
                <th className="px-3 py-3 text-right">Average Rate</th>
                <th className="px-3 py-3 text-right">Total Opening Value</th>
                <th className="px-3 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {periodRecords.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-400">
                    No opening products saved for {month} {year}.
                  </td>
                </tr>
              ) : (
                periodRecords.map((rec, i) => (
                  <tr key={rec.id} className="border-t border-slate-800">
                    <td className="px-3 py-2.5 text-slate-400 tabular-nums">{i + 1}</td>
                    <td className="px-3 py-2.5 font-semibold text-white">{rec.name}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums">{rec.openingQty}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums">{rec.totalBillQty}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums">{formatMoney(rec.averageRate)}</td>
                    <td className="px-3 py-2.5 text-right font-bold text-indigo-300 tabular-nums">
                      {formatMoney(rec.totalOpeningValue)}
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      <button
                        type="button"
                        onClick={() => deleteOpeningValueRecord(rec.id)}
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
  );
};
