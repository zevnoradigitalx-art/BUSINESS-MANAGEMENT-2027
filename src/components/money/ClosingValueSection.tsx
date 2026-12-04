import React, { useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, Pencil, Plus, Save, Trash2 } from 'lucide-react';
import { useBusinessData } from '../../contexts/BusinessDataContext';
import type { ClosingValueRecord } from '../../types/business';
import {
  formatMoney,
  getDefaultDateForPeriod,
  getPeriodKey,
  nonNegNum,
  recordBelongsToPeriod,
  uid,
} from '../../utils/format';

interface DraftClosingProduct {
  id: string;
  name: string;
  openingQty: string;
  openingRate: string;
  purchaseBills: Array<{ id: string; qty: string; rate: string }>;
  closingQty: string;
}

interface ClosingValueSectionProps {
  year: number;
  month: string;
  onNotify: (type: 'success' | 'error', text: string) => void;
}

function createDraftClosing(): DraftClosingProduct {
  return {
    id: uid('clsdraft'),
    name: '',
    openingQty: '',
    openingRate: '',
    purchaseBills: [],
    closingQty: '',
  };
}

function calcProduct(p: DraftClosingProduct) {
  const openingQty = nonNegNum(p.openingQty);
  const openingRate = nonNegNum(p.openingRate);
  const openingValue = openingQty * openingRate;
  const purchaseQty = p.purchaseBills.reduce((s, b) => s + nonNegNum(b.qty), 0);
  const purchaseValue = p.purchaseBills.reduce((s, b) => s + nonNegNum(b.qty) * nonNegNum(b.rate), 0);
  const availableQty = openingQty + purchaseQty;
  const totalStockValue = openingValue + purchaseValue;
  const averageRate = availableQty > 0 ? totalStockValue / availableQty : 0;
  const closingQty = nonNegNum(p.closingQty);
  const closingValue = closingQty * averageRate;
  return {
    openingQty,
    openingRate,
    openingValue,
    purchaseQty,
    purchaseValue,
    availableQty,
    totalStockValue,
    averageRate,
    closingQty,
    closingValue,
  };
}

export const ClosingValueSection: React.FC<ClosingValueSectionProps> = ({ year, month, onNotify }) => {
  const {
    products,
    closingValueRecords,
    saveClosingValueBatch,
    updateClosingValueRecordQty,
    deleteClosingValueRecord,
  } = useBusinessData();

  const [step, setStep] = useState<1 | 2 | 3 | 4 | 5 | 6>(1);
  const [drafts, setDrafts] = useState<DraftClosingProduct[]>([createDraftClosing()]);
  const [saving, setSaving] = useState(false);

  // Edit record modal state
  const [editingRecord, setEditingRecord] = useState<ClosingValueRecord | null>(null);
  const [editQtyInput, setEditQtyInput] = useState('');

  const periodRecords = useMemo(
    () => closingValueRecords.filter((r) => recordBelongsToPeriod(r, year, month)),
    [closingValueRecords, year, month]
  );

  const summary = useMemo(() => {
    if (!periodRecords.length) return { totalValue: 0, totalQty: 0, totalProducts: 0 };
    const latestBatchId = periodRecords[periodRecords.length - 1].batchId;
    const latest = periodRecords.filter((r) => r.batchId === latestBatchId);
    return {
      totalValue: latest.reduce((s, r) => s + nonNegNum(r.closingValue), 0),
      totalQty: latest.reduce((s, r) => s + nonNegNum(r.closingQty), 0),
      totalProducts: latest.length,
    };
  }, [periodRecords]);

  const validateStep1 = (): boolean => {
    if (!drafts.length) {
      onNotify('error', 'Please add at least one product.');
      return false;
    }
    const names: string[] = [];
    for (const p of drafts) {
      const cleanName = p.name.trim();
      if (!cleanName) {
        onNotify('error', 'Please enter all Product Names.');
        return false;
      }
      if (p.openingQty === '' || Number(p.openingQty) < 0) {
        onNotify('error', `Please enter Opening Quantity for ${cleanName}.`);
        return false;
      }
      if (p.openingRate === '' || Number(p.openingRate) < 0) {
        onNotify('error', `Please enter Opening Rate for ${cleanName}.`);
        return false;
      }
      const lower = cleanName.toLowerCase();
      if (names.includes(lower)) {
        onNotify('error', `Duplicate Product Name: ${cleanName}`);
        return false;
      }
      names.push(lower);
    }
    return true;
  };

  const validateStep2 = (): boolean => {
    for (const p of drafts) {
      for (const bill of p.purchaseBills) {
        if (bill.qty === '' || bill.rate === '' || Number(bill.qty) < 0 || Number(bill.rate) < 0) {
          onNotify('error', `Please complete all Purchase Bills for ${p.name}.`);
          return false;
        }
      }
    }
    return true;
  };

  const validateStep5 = (): boolean => {
    for (const p of drafts) {
      const c = calcProduct(p);
      if (p.closingQty === '' || Number(p.closingQty) < 0) {
        onNotify('error', `Please enter Closing Qty for ${p.name}.`);
        return false;
      }
      if (Number(p.closingQty) > c.availableQty) {
        onNotify('error', `Closing Qty cannot exceed Available Qty for ${p.name}.`);
        return false;
      }
    }
    return true;
  };

  const handleNext = () => {
    if (step === 1 && !validateStep1()) return;
    if (step === 2 && !validateStep2()) return;
    if (step === 5 && !validateStep5()) return;
    if (step < 6) setStep((s) => (s + 1) as 1 | 2 | 3 | 4 | 5 | 6);
  };

  const handleSaveFinal = async () => {
    if (!validateStep5()) return;
    setSaving(true);
    try {
      const batchId = Date.now();
      const date = getDefaultDateForPeriod(year, month);
      const periodKey = getPeriodKey(year, month);
      const payload = drafts.map((p) => {
        const c = calcProduct(p);
        return {
          batchId,
          date,
          year,
          month,
          period: periodKey,
          productName: p.name.trim(),
          openingQty: c.openingQty,
          openingRate: c.openingRate,
          openingValue: c.openingValue,
          purchaseBills: p.purchaseBills.map((b) => ({
            qty: nonNegNum(b.qty),
            rate: nonNegNum(b.rate),
            value: nonNegNum(b.qty) * nonNegNum(b.rate),
          })),
          purchaseQty: c.purchaseQty,
          purchaseValue: c.purchaseValue,
          availableQty: c.availableQty,
          totalStockValue: c.totalStockValue,
          averageRate: c.averageRate,
          closingQty: c.closingQty,
          closingValue: c.closingValue,
        };
      });
      await saveClosingValueBatch(payload);
      setDrafts([createDraftClosing()]);
      setStep(1);
      onNotify('success', 'Closing Value saved successfully.');
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Failed to save closing value.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveEditQty = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingRecord) return;
    const qty = Number(editQtyInput);
    if (editQtyInput.trim() === '' || !Number.isFinite(qty) || qty < 0) {
      onNotify('error', 'Please enter a valid quantity.');
      return;
    }
    if (qty > nonNegNum(editingRecord.availableQty)) {
      onNotify('error', 'Closing Qty cannot exceed Available Qty.');
      return;
    }
    try {
      await updateClosingValueRecordQty(
        editingRecord.id,
        qty,
        qty * nonNegNum(editingRecord.averageRate)
      );
      setEditingRecord(null);
      onNotify('success', 'Closing record updated successfully.');
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Update failed.');
    }
  };

  const totals = drafts.reduce(
    (acc, p) => {
      const c = calcProduct(p);
      return {
        openingQty: acc.openingQty + c.openingQty,
        purchaseQty: acc.purchaseQty + c.purchaseQty,
        availableQty: acc.availableQty + c.availableQty,
        openingValue: acc.openingValue + c.openingValue,
        purchaseValue: acc.purchaseValue + c.purchaseValue,
        totalStockValue: acc.totalStockValue + c.totalStockValue,
        closingQty: acc.closingQty + c.closingQty,
        closingValue: acc.closingValue + c.closingValue,
      };
    },
    {
      openingQty: 0,
      purchaseQty: 0,
      availableQty: 0,
      openingValue: 0,
      purchaseValue: 0,
      totalStockValue: 0,
      closingQty: 0,
      closingValue: 0,
    }
  );

  return (
    <div className="space-y-6">
      <datalist id="closingProductNameSuggestions">
        {Array.from(new Set(products.map((p) => p.name.trim()).filter(Boolean))).map((name) => (
          <option key={name} value={name} />
        ))}
      </datalist>

      {/* Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-xl bg-[#162033] border border-slate-800 p-4">
          <span className="text-xs text-slate-400">Total Closing Value</span>
          <p className="text-2xl font-extrabold text-indigo-300 mt-1 tabular-nums">
            {formatMoney(summary.totalValue)}
          </p>
        </div>
        <div className="rounded-xl bg-[#162033] border border-slate-800 p-4">
          <span className="text-xs text-slate-400">Total Closing Quantity</span>
          <p className="text-2xl font-extrabold text-emerald-300 mt-1 tabular-nums">{summary.totalQty}</p>
        </div>
        <div className="rounded-xl bg-[#162033] border border-slate-800 p-4">
          <span className="text-xs text-slate-400">Total Products</span>
          <p className="text-2xl font-extrabold text-amber-300 mt-1 tabular-nums">{summary.totalProducts}</p>
        </div>
      </div>

      {/* 6-Step Indicator */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
        {[
          { num: 1, label: 'Opening Stock' },
          { num: 2, label: 'Purchase Stock' },
          { num: 3, label: 'Available Stock' },
          { num: 4, label: 'Average Rate' },
          { num: 5, label: 'Closing Entry' },
          { num: 6, label: 'Final Closing' },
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

      {/* Step Card */}
      <div className="rounded-xl bg-[#162033] border border-slate-800 p-5 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-800">
          <div>
            <h3 className="text-base font-bold text-white">
              {step === 1 && 'Step 1 - Opening Stock'}
              {step === 2 && 'Step 2 - Purchase Stock'}
              {step === 3 && 'Step 3 - Available Stock'}
              {step === 4 && 'Step 4 - Average Rate'}
              {step === 5 && 'Step 5 - Closing Stock Entry'}
              {step === 6 && 'Step 6 - Final Closing Value'}
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              {drafts.length} Products
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {step > 1 && (
              <button
                type="button"
                onClick={() => setStep((s) => (s - 1) as 1 | 2 | 3 | 4 | 5 | 6)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 px-3.5 py-2 text-xs font-semibold text-white cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back</span>
              </button>
            )}
            {step === 1 && (
              <button
                type="button"
                onClick={() => setDrafts((prev) => [...prev, createDraftClosing()])}
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 px-3.5 py-2 text-xs font-bold text-white cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Product</span>
              </button>
            )}
            {step < 6 ? (
              <button
                type="button"
                onClick={handleNext}
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 px-3.5 py-2 text-xs font-bold text-white cursor-pointer"
              >
                <span>Next</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            ) : (
              <button
                type="button"
                disabled={saving}
                onClick={handleSaveFinal}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 px-4 py-2 text-xs font-bold text-white cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{saving ? 'Saving...' : 'Save Final Closing'}</span>
              </button>
            )}
          </div>
        </div>

        {/* Step 1 */}
        {step === 1 && (
          <div className="overflow-x-auto rounded-lg border border-slate-800">
            <table className="w-full text-sm min-w-[640px]">
              <thead className="bg-[#0f172a] text-xs text-slate-400 uppercase">
                <tr>
                  <th className="px-3 py-3 text-left">Product Name</th>
                  <th className="px-3 py-3 text-left">Opening Qty</th>
                  <th className="px-3 py-3 text-left">Opening Rate (₹)</th>
                  <th className="px-3 py-3 text-right">Opening Value</th>
                  <th className="px-3 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {drafts.map((p, idx) => {
                  const c = calcProduct(p);
                  return (
                    <tr key={p.id} className="border-t border-slate-800">
                      <td className="px-3 py-2.5">
                        <input
                          type="text"
                          list="closingProductNameSuggestions"
                          value={p.name}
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
                          value={p.openingQty}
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
                          value={p.openingRate}
                          onChange={(e) =>
                            setDrafts((prev) =>
                              prev.map((d, i) => (i === idx ? { ...d, openingRate: e.target.value } : d))
                            )
                          }
                          placeholder="Opening Rate"
                          className="w-full h-10 rounded-lg bg-[#0f172a] border border-slate-700 px-3 text-sm text-white"
                        />
                      </td>
                      <td className="px-3 py-2.5 text-right font-bold text-indigo-300 tabular-nums">
                        {formatMoney(c.openingValue)}
                      </td>
                      <td className="px-3 py-2.5 text-right">
                        <button
                          type="button"
                          onClick={() =>
                            setDrafts((prev) =>
                              prev.length > 1 ? prev.filter((_, i) => i !== idx) : [createDraftClosing()]
                            )
                          }
                          className="rounded-lg bg-rose-950/80 hover:bg-rose-800 text-rose-200 px-3 py-1.5 text-xs font-semibold cursor-pointer"
                        >
                          Remove
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Step 2 */}
        {step === 2 && (
          <div className="overflow-x-auto rounded-lg border border-slate-800">
            <table className="w-full text-sm min-w-[640px]">
              <thead className="bg-[#0f172a] text-xs text-slate-400 uppercase">
                <tr>
                  <th className="px-3 py-3 text-left">Product / Bill</th>
                  <th className="px-3 py-3 text-left">Purchase Qty</th>
                  <th className="px-3 py-3 text-left">Purchase Rate (₹)</th>
                  <th className="px-3 py-3 text-right">Purchase Value</th>
                </tr>
              </thead>
              <tbody>
                {drafts.map((p, pIdx) => {
                  const c = calcProduct(p);
                  return (
                    <React.Fragment key={p.id}>
                      <tr className="bg-indigo-950/50 border-t border-slate-700">
                        <td colSpan={4} className="px-3 py-2.5">
                          <div className="flex items-center justify-between gap-2">
                            <strong className="text-white">{p.name}</strong>
                            <button
                              type="button"
                              onClick={() =>
                                setDrafts((prev) =>
                                  prev.map((d, i) =>
                                    i === pIdx
                                      ? {
                                          ...d,
                                          purchaseBills: [
                                            ...d.purchaseBills,
                                            { id: uid('cbill'), qty: '', rate: '' },
                                          ],
                                        }
                                      : d
                                  )
                                )
                              }
                              className="rounded-lg bg-slate-800 hover:bg-slate-700 px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
                            >
                              + Add Bill
                            </button>
                          </div>
                        </td>
                      </tr>
                      {p.purchaseBills.map((bill, bIdx) => (
                        <tr key={bill.id} className="border-t border-slate-800">
                          <td className="px-3 py-2.5">
                            <span className="font-semibold text-slate-300">Bill {bIdx + 1}</span>
                            <button
                              type="button"
                              onClick={() =>
                                setDrafts((prev) =>
                                  prev.map((d, i) =>
                                    i === pIdx
                                      ? {
                                          ...d,
                                          purchaseBills: d.purchaseBills.filter((_, bi) => bi !== bIdx),
                                        }
                                      : d
                                  )
                                )
                              }
                              className="ml-2 rounded bg-rose-950/80 hover:bg-rose-800 text-rose-200 px-2 py-0.5 text-xs cursor-pointer"
                            >
                              ×
                            </button>
                          </td>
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
                                          purchaseBills: d.purchaseBills.map((b, bi) =>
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
                                          purchaseBills: d.purchaseBills.map((b, bi) =>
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
                        </tr>
                      ))}
                      <tr className="bg-slate-900/70 border-t border-slate-800 text-xs font-bold text-indigo-200">
                        <td colSpan={4} className="px-3 py-2.5 text-right tabular-nums">
                          Total Purchase Qty: {c.purchaseQty} &nbsp;|&nbsp; Total Purchase Value:{' '}
                          {formatMoney(c.purchaseValue)}
                        </td>
                      </tr>
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Step 3 */}
        {step === 3 && (
          <div className="overflow-x-auto rounded-lg border border-slate-800">
            <table className="w-full text-sm min-w-[720px]">
              <thead className="bg-[#0f172a] text-xs text-slate-400 uppercase">
                <tr>
                  <th className="px-3 py-3 text-left">Product Name</th>
                  <th className="px-3 py-3 text-right">Opening Qty</th>
                  <th className="px-3 py-3 text-right">Purchase Qty</th>
                  <th className="px-3 py-3 text-right">Available Qty</th>
                  <th className="px-3 py-3 text-right">Opening Value</th>
                  <th className="px-3 py-3 text-right">Purchase Value</th>
                  <th className="px-3 py-3 text-right">Total Value</th>
                </tr>
              </thead>
              <tbody>
                {drafts.map((p) => {
                  const c = calcProduct(p);
                  return (
                    <tr key={p.id} className="border-t border-slate-800">
                      <td className="px-3 py-2.5 font-semibold text-white">{p.name}</td>
                      <td className="px-3 py-2.5 text-right tabular-nums">{c.openingQty}</td>
                      <td className="px-3 py-2.5 text-right tabular-nums">{c.purchaseQty}</td>
                      <td className="px-3 py-2.5 text-right font-bold tabular-nums">{c.availableQty}</td>
                      <td className="px-3 py-2.5 text-right tabular-nums">{formatMoney(c.openingValue)}</td>
                      <td className="px-3 py-2.5 text-right tabular-nums">{formatMoney(c.purchaseValue)}</td>
                      <td className="px-3 py-2.5 text-right font-bold text-indigo-300 tabular-nums">
                        {formatMoney(c.totalStockValue)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot className="bg-slate-900/90 text-xs font-bold text-white">
                <tr>
                  <td className="px-3 py-3">Total</td>
                  <td className="px-3 py-3 text-right tabular-nums">{totals.openingQty}</td>
                  <td className="px-3 py-3 text-right tabular-nums">{totals.purchaseQty}</td>
                  <td className="px-3 py-3 text-right tabular-nums">{totals.availableQty}</td>
                  <td className="px-3 py-3 text-right tabular-nums">{formatMoney(totals.openingValue)}</td>
                  <td className="px-3 py-3 text-right tabular-nums">{formatMoney(totals.purchaseValue)}</td>
                  <td className="px-3 py-3 text-right tabular-nums">{formatMoney(totals.totalStockValue)}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}

        {/* Step 4 */}
        {step === 4 && (
          <div className="overflow-x-auto rounded-lg border border-slate-800">
            <table className="w-full text-sm min-w-[540px]">
              <thead className="bg-[#0f172a] text-xs text-slate-400 uppercase">
                <tr>
                  <th className="px-3 py-3 text-left">Product Name</th>
                  <th className="px-3 py-3 text-right">Available Qty</th>
                  <th className="px-3 py-3 text-right">Total Stock Value</th>
                  <th className="px-3 py-3 text-right">Average Rate</th>
                </tr>
              </thead>
              <tbody>
                {drafts.map((p) => {
                  const c = calcProduct(p);
                  return (
                    <tr key={p.id} className="border-t border-slate-800">
                      <td className="px-3 py-2.5 font-semibold text-white">{p.name}</td>
                      <td className="px-3 py-2.5 text-right tabular-nums">{c.availableQty}</td>
                      <td className="px-3 py-2.5 text-right tabular-nums">{formatMoney(c.totalStockValue)}</td>
                      <td className="px-3 py-2.5 text-right font-bold text-indigo-300 tabular-nums">
                        {formatMoney(c.averageRate)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot className="bg-slate-900/90 text-xs font-bold text-white">
                <tr>
                  <td colSpan={2} className="px-3 py-3">Total Stock Value</td>
                  <td className="px-3 py-3 text-right tabular-nums">{formatMoney(totals.totalStockValue)}</td>
                  <td className="px-3 py-3 text-right">—</td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}

        {/* Step 5 */}
        {step === 5 && (
          <div className="overflow-x-auto rounded-lg border border-slate-800">
            <table className="w-full text-sm min-w-[540px]">
              <thead className="bg-[#0f172a] text-xs text-slate-400 uppercase">
                <tr>
                  <th className="px-3 py-3 text-left">Product Name</th>
                  <th className="px-3 py-3 text-right">Available Qty</th>
                  <th className="px-3 py-3 text-right">Average Rate</th>
                  <th className="px-3 py-3 text-left">Closing Qty</th>
                </tr>
              </thead>
              <tbody>
                {drafts.map((p, idx) => {
                  const c = calcProduct(p);
                  return (
                    <tr key={p.id} className="border-t border-slate-800">
                      <td className="px-3 py-2.5 font-semibold text-white">{p.name}</td>
                      <td className="px-3 py-2.5 text-right tabular-nums">{c.availableQty}</td>
                      <td className="px-3 py-2.5 text-right tabular-nums">{formatMoney(c.averageRate)}</td>
                      <td className="px-3 py-2.5">
                        <input
                          type="number"
                          min="0"
                          max={c.availableQty}
                          step="any"
                          value={p.closingQty}
                          onChange={(e) =>
                            setDrafts((prev) =>
                              prev.map((d, i) => (i === idx ? { ...d, closingQty: e.target.value } : d))
                            )
                          }
                          placeholder="Closing Qty"
                          className="w-36 h-10 rounded-lg bg-[#0f172a] border border-slate-700 px-3 text-sm text-white"
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Step 6 */}
        {step === 6 && (
          <div className="space-y-4">
            <div className="overflow-x-auto rounded-lg border border-slate-800">
              <table className="w-full text-sm min-w-[600px]">
                <thead className="bg-[#0f172a] text-xs text-slate-400 uppercase">
                  <tr>
                    <th className="px-3 py-3 text-left">Product Name</th>
                    <th className="px-3 py-3 text-right">Available Qty</th>
                    <th className="px-3 py-3 text-right">Average Rate</th>
                    <th className="px-3 py-3 text-right">Closing Qty</th>
                    <th className="px-3 py-3 text-right">Closing Value</th>
                  </tr>
                </thead>
                <tbody>
                  {drafts.map((p) => {
                    const c = calcProduct(p);
                    return (
                      <tr key={p.id} className="border-t border-slate-800">
                        <td className="px-3 py-2.5 font-semibold text-white">{p.name}</td>
                        <td className="px-3 py-2.5 text-right tabular-nums">{c.availableQty}</td>
                        <td className="px-3 py-2.5 text-right tabular-nums">{formatMoney(c.averageRate)}</td>
                        <td className="px-3 py-2.5 text-right tabular-nums">{c.closingQty}</td>
                        <td className="px-3 py-2.5 text-right font-bold text-emerald-300 tabular-nums">
                          {formatMoney(c.closingValue)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot className="bg-slate-900/90 text-xs font-bold text-white">
                  <tr>
                    <td colSpan={3} className="px-3 py-3">Grand Total</td>
                    <td className="px-3 py-3 text-right tabular-nums">{totals.closingQty}</td>
                    <td className="px-3 py-3 text-right tabular-nums">{formatMoney(totals.closingValue)}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* Saved Closing Records */}
      <div className="rounded-xl bg-[#162033] border border-slate-800 p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-bold text-white">Closing Value Records</h3>
            <p className="text-xs text-slate-400">All saved closing stock records for {month} {year}</p>
          </div>
          <span className="text-xs font-bold text-indigo-300">{periodRecords.length} Records</span>
        </div>

        <div className="overflow-x-auto rounded-lg border border-slate-800">
          <table className="w-full text-sm min-w-[780px]">
            <thead className="bg-[#0f172a] text-xs text-slate-400 uppercase">
              <tr>
                <th className="px-3 py-3 text-left">Date</th>
                <th className="px-3 py-3 text-left">Product Name</th>
                <th className="px-3 py-3 text-right">Opening Qty</th>
                <th className="px-3 py-3 text-right">Purchase Qty</th>
                <th className="px-3 py-3 text-right">Available Qty</th>
                <th className="px-3 py-3 text-right">Closing Qty</th>
                <th className="px-3 py-3 text-right">Average Rate</th>
                <th className="px-3 py-3 text-right">Closing Value</th>
                <th className="px-3 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {periodRecords.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-4 py-8 text-center text-slate-400">
                    No Closing Value records found.
                  </td>
                </tr>
              ) : (
                [...periodRecords].reverse().map((rec) => (
                  <tr key={rec.id} className="border-t border-slate-800">
                    <td className="px-3 py-2.5 text-slate-300 tabular-nums">{rec.date}</td>
                    <td className="px-3 py-2.5 font-semibold text-white">{rec.productName}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums">{rec.openingQty}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums">{rec.purchaseQty}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums">{rec.availableQty}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums">{rec.closingQty}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums">{formatMoney(rec.averageRate)}</td>
                    <td className="px-3 py-2.5 text-right font-bold text-indigo-300 tabular-nums">
                      {formatMoney(rec.closingValue)}
                    </td>
                    <td className="px-3 py-2.5 text-right whitespace-nowrap space-x-2">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingRecord(rec);
                          setEditQtyInput(String(rec.closingQty));
                        }}
                        className="inline-flex items-center gap-1 rounded-lg bg-indigo-950/80 hover:bg-indigo-800 text-indigo-200 px-2.5 py-1.5 text-xs font-semibold cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        <span>Edit</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteClosingValueRecord(rec.id)}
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

      {/* Edit Closing Qty Modal */}
      {editingRecord && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <form
            onSubmit={handleSaveEditQty}
            className="max-w-sm w-full rounded-2xl bg-[#162033] border border-slate-700 p-6 space-y-4 shadow-2xl"
          >
            <h3 className="text-lg font-bold text-white">Edit Closing Quantity</h3>
            <p className="text-xs text-slate-400">
              {editingRecord.productName} (Available: {editingRecord.availableQty})
            </p>
            <input
              type="number"
              min="0"
              max={editingRecord.availableQty}
              step="any"
              value={editQtyInput}
              onChange={(e) => setEditQtyInput(e.target.value)}
              className="w-full h-11 rounded-lg bg-[#0f172a] border border-slate-700 px-3 text-sm text-white"
            />
            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setEditingRecord(null)}
                className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-xs font-semibold text-white cursor-pointer"
              >
                Update
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
