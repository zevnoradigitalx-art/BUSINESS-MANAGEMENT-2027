import React, { useMemo, useRef, useState } from 'react';
import { FileSpreadsheet, Pencil, Plus, Search, Trash2, Upload } from 'lucide-react';
import { useBusinessData } from '../contexts/BusinessDataContext';
import { PRODUCT_UNITS } from '../utils/format';
import {
  getProductDuplicateKey,
  parseProductExcelFile,
  type ParsedExcelProductRow,
} from '../utils/excelExport';

export type ProductTab = 'dashboard' | 'list' | 'import';

interface ProductModuleProps {
  activeTab: ProductTab;
  onNotify: (type: 'success' | 'error', text: string) => void;
}

export const ProductModule: React.FC<ProductModuleProps> = ({ activeTab, onNotify }) => {
  const { products, saveProduct, importProductsBatch, deleteProduct } = useBusinessData();

  const [editId, setEditId] = useState<string>('');
  const [category, setCategory] = useState('');
  const [company, setCompany] = useState('');
  const [name, setName] = useState('');
  const [unit, setUnit] = useState<string>('Pcs');
  const [search, setSearch] = useState('');
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; name: string } | null>(null);

  // Excel import state
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [excelFileName, setExcelFileName] = useState('');
  const [excelRows, setExcelRows] = useState<ParsedExcelProductRow[]>([]);
  const [importing, setImporting] = useState(false);
  const [importReport, setImportReport] = useState<{
    added: number;
    updated: number;
    skipped: number;
    errors: number;
  } | null>(null);

  const categoryBreakdown = useMemo(() => {
    const map = new Map<string, number>();
    products.forEach((p) => {
      map.set(p.category, (map.get(p.category) || 0) + 1);
    });
    return Array.from(map.entries()).sort((a, b) => b[1] - a[1]);
  }, [products]);

  const companyBreakdown = useMemo(() => {
    const map = new Map<string, number>();
    products.forEach((p) => {
      map.set(p.company, (map.get(p.company) || 0) + 1);
    });
    return Array.from(map.entries()).sort((a, b) => b[1] - a[1]);
  }, [products]);

  const availableUnits = useMemo(() => {
    const seen = new Map<string, string>();
    const addUnit = (val?: string) => {
      const clean = (val || '').trim();
      if (!clean) return;
      const key = clean.toLowerCase();
      if (!seen.has(key)) {
        seen.set(key, clean);
      }
    };
    PRODUCT_UNITS.forEach((u) => addUnit(u));
    products.forEach((p) => addUnit(p.unit));
    excelRows.forEach((r) => addUnit(r.unit));
    addUnit(unit);
    return Array.from(seen.values());
  }, [products, excelRows, unit]);

  const [customUnitMode, setCustomUnitMode] = useState(false);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return products;
    return products.filter((p) =>
      [p.category, p.company, p.name, p.unit].join(' ').toLowerCase().includes(q)
    );
  }, [products, search]);

  const resetForm = () => {
    setEditId('');
    setCategory('');
    setCompany('');
    setName('');
    setUnit('Pcs');
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!category.trim() || !company.trim() || !name.trim()) {
      onNotify('error', 'Please enter Category, Company Name, and Product Name.');
      return;
    }
    setSaving(true);
    try {
      await saveProduct({ id: editId || undefined, category, company, name, unit });
      onNotify('success', editId ? 'Product updated successfully.' : 'Product saved successfully.');
      resetForm();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Failed to save product.');
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = (p: (typeof products)[number]) => {
    setEditId(p.id);
    setCategory(p.category);
    setCompany(p.company);
    setName(p.name);
    setUnit(p.unit || 'Pcs');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteProduct(deleteTarget.id);
      onNotify('success', `Deleted ${deleteTarget.name}.`);
      if (editId === deleteTarget.id) resetForm();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Failed to delete product.');
    } finally {
      setDeleteTarget(null);
    }
  };

  const handleExcelSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setExcelFileName(`Loading: ${file.name}`);
    setImportReport(null);
    try {
      const parsed = await parseProductExcelFile(file, products);
      setExcelRows(parsed);
      setExcelFileName(`Selected File: ${file.name}`);
    } catch (err) {
      setExcelRows([]);
      setExcelFileName('');
      onNotify('error', err instanceof Error ? err.message : 'Excel import error.');
    }
  };

  const handleImportCommit = async () => {
    const valid = excelRows.filter((r) => !r.error);
    if (!valid.length) {
      onNotify('error', 'No valid products available to import.');
      return;
    }
    setImporting(true);
    try {
      const additions: Array<{ category: string; company: string; name: string; unit: string }> = [];
      const updates: Array<{ id: string; category: string; company: string; name: string; unit: string }> = [];
      let skipped = 0;
      const errors = excelRows.filter((r) => Boolean(r.error)).length;

      excelRows.forEach((row) => {
        if (row.error) return;
        const key = getProductDuplicateKey(row.name, row.company);
        const existing = products.find(
          (item) => getProductDuplicateKey(item.name, item.company) === key
        );
        if (row.duplicate && row.action === 'skip') {
          skipped += 1;
          return;
        }
        if (existing) {
          if (row.action === 'update') {
            updates.push({
              id: existing.id,
              category: row.category,
              company: row.company,
              name: row.name,
              unit: row.unit,
            });
          } else {
            skipped += 1;
          }
        } else {
          additions.push({
            category: row.category,
            company: row.company,
            name: row.name,
            unit: row.unit,
          });
        }
      });

      await importProductsBatch(additions, updates);
      setImportReport({
        added: additions.length,
        updated: updates.length,
        skipped,
        errors,
      });
      setExcelRows([]);
      setExcelFileName('Import completed.');
      if (fileInputRef.current) fileInputRef.current.value = '';
      onNotify('success', `Imported ${additions.length} new and updated ${updates.length} products.`);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Import failed.');
    } finally {
      setImporting(false);
    }
  };

  const excelSummary = useMemo(() => {
    const total = excelRows.length;
    const newCount = excelRows.filter((r) => !r.error && !r.duplicate).length;
    const duplicateCount = excelRows.filter((r) => !r.error && r.duplicate).length;
    const errorCount = excelRows.filter((r) => Boolean(r.error)).length;
    const knownUnitKeys = new Set([
      ...PRODUCT_UNITS.map((u) => u.toLowerCase()),
      ...products.map((p) => (p.unit || '').trim().toLowerCase()).filter(Boolean),
    ]);
    const newUnitsMap = new Map<string, string>();
    excelRows.forEach((r) => {
      const clean = (r.unit || '').trim();
      if (clean && !knownUnitKeys.has(clean.toLowerCase()) && !newUnitsMap.has(clean.toLowerCase())) {
        newUnitsMap.set(clean.toLowerCase(), clean);
      }
    });
    return { total, newCount, duplicateCount, errorCount, newUnits: Array.from(newUnitsMap.values()) };
  }, [excelRows, products]);

  return (
    <div className="space-y-6">
      {activeTab === 'dashboard' && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="rounded-xl bg-[#162033] border border-slate-800 p-5">
              <p className="text-xs font-semibold text-slate-400">Total Products</p>
              <p className="text-3xl font-extrabold text-white mt-2 tabular-nums">{products.length}</p>
            </div>
            <div className="rounded-xl bg-[#162033] border border-slate-800 p-5">
              <p className="text-xs font-semibold text-slate-400">Total Categories</p>
              <p className="text-3xl font-extrabold text-emerald-400 mt-2 tabular-nums">
                {categoryBreakdown.length}
              </p>
            </div>
            <div className="rounded-xl bg-[#162033] border border-slate-800 p-5">
              <p className="text-xs font-semibold text-slate-400">Total Companies</p>
              <p className="text-3xl font-extrabold text-amber-400 mt-2 tabular-nums">
                {companyBreakdown.length}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="rounded-xl bg-[#162033] border border-slate-800 p-5">
              <h3 className="text-base font-bold text-white mb-4">Category Breakdown</h3>
              {categoryBreakdown.length === 0 ? (
                <p className="text-sm text-slate-400 py-6 text-center">No categories recorded yet.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-slate-800 text-left text-xs text-slate-400 uppercase">
                        <th className="py-2.5 pr-4">Category</th>
                        <th className="py-2.5 text-right">Products</th>
                      </tr>
                    </thead>
                    <tbody>
                      {categoryBreakdown.map(([cat, count]) => (
                        <tr key={cat} className="border-b border-slate-800/60 last:border-0">
                          <td className="py-2.5 pr-4 font-medium text-slate-200">{cat}</td>
                          <td className="py-2.5 text-right font-semibold text-indigo-300 tabular-nums">{count}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="rounded-xl bg-[#162033] border border-slate-800 p-5">
              <h3 className="text-base font-bold text-white mb-4">Company Breakdown</h3>
              {companyBreakdown.length === 0 ? (
                <p className="text-sm text-slate-400 py-6 text-center">No companies recorded yet.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-slate-800 text-left text-xs text-slate-400 uppercase">
                        <th className="py-2.5 pr-4">Company</th>
                        <th className="py-2.5 text-right">Products</th>
                      </tr>
                    </thead>
                    <tbody>
                      {companyBreakdown.map(([comp, count]) => (
                        <tr key={comp} className="border-b border-slate-800/60 last:border-0">
                          <td className="py-2.5 pr-4 font-medium text-slate-200">{comp}</td>
                          <td className="py-2.5 text-right font-semibold text-emerald-300 tabular-nums">{count}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </>
      )}

      {activeTab === 'import' && (
        <div className="rounded-xl bg-[#162033] border border-slate-800 p-6 space-y-5">
          <div>
            <h3 className="text-lg font-bold text-white">Excel Product Import</h3>
            <p className="text-xs text-slate-400 mt-1">
              Upload your Excel or CSV file (.xlsx, .xls, .csv) to automatically add or update products.
            </p>
          </div>

          <div className="border-2 border-dashed border-indigo-500/60 rounded-2xl p-8 text-center bg-indigo-950/20 space-y-3">
            <FileSpreadsheet className="w-10 h-10 text-indigo-400 mx-auto" />
            <div>
              <h4 className="text-sm font-bold text-white">Upload Product Excel File</h4>
              <p className="text-xs text-slate-400 mt-1">
                Columns: Category, Company Name, Product Name, Unit
              </p>
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept=".xlsx,.xls,.csv"
              onChange={handleExcelSelect}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 px-5 py-2.5 text-xs font-semibold text-white transition cursor-pointer"
            >
              <Upload className="w-4 h-4" />
              <span>Choose Excel File</span>
            </button>
          </div>

          {excelFileName && <p className="text-xs font-semibold text-indigo-300">{excelFileName}</p>}

          {excelRows.length > 0 && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="rounded-xl bg-[#0f172a] border border-slate-800 p-3">
                  <span className="text-xs text-slate-400">Total Rows</span>
                  <p className="text-xl font-bold text-white mt-1 tabular-nums">{excelSummary.total}</p>
                </div>
                <div className="rounded-xl bg-[#0f172a] border border-slate-800 p-3">
                  <span className="text-xs text-slate-400">New Products</span>
                  <p className="text-xl font-bold text-emerald-400 mt-1 tabular-nums">{excelSummary.newCount}</p>
                </div>
                <div className="rounded-xl bg-[#0f172a] border border-slate-800 p-3">
                  <span className="text-xs text-slate-400">Duplicates</span>
                  <p className="text-xl font-bold text-amber-400 mt-1 tabular-nums">{excelSummary.duplicateCount}</p>
                </div>
                <div className="rounded-xl bg-[#0f172a] border border-slate-800 p-3">
                  <span className="text-xs text-slate-400">Errors</span>
                  <p className="text-xl font-bold text-rose-400 mt-1 tabular-nums">{excelSummary.errorCount}</p>
                </div>
              </div>

              {excelSummary.newUnits.length > 0 && (
                <p className="text-xs text-emerald-300 bg-emerald-950/40 border border-emerald-700/60 rounded-lg px-3 py-2">
                  New units found and added automatically: <strong>{excelSummary.newUnits.join(', ')}</strong>
                </p>
              )}

              <p className="text-xs text-amber-300 bg-amber-950/40 border border-amber-800/60 rounded-lg px-3 py-2">
                Duplicate products will not be changed automatically. Select Update or Skip for each duplicate.
              </p>

              <div className="overflow-x-auto rounded-xl border border-slate-800">
                <table className="w-full text-xs sm:text-sm min-w-[640px]">
                  <thead className="bg-[#0f172a] text-slate-300 text-xs uppercase">
                    <tr>
                      <th className="px-3 py-3 text-left">Category</th>
                      <th className="px-3 py-3 text-left">Company</th>
                      <th className="px-3 py-3 text-left">Product Name</th>
                      <th className="px-3 py-3 text-left">Unit</th>
                      <th className="px-3 py-3 text-left">Status</th>
                      <th className="px-3 py-3 text-left">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {excelRows.map((row, idx) => (
                      <tr key={idx} className="border-t border-slate-800">
                        <td className="px-3 py-2.5">{row.category || '-'}</td>
                        <td className="px-3 py-2.5">{row.company || '-'}</td>
                        <td className="px-3 py-2.5 font-semibold text-white">{row.name || '-'}</td>
                        <td className="px-3 py-2.5">{row.unit}</td>
                        <td className="px-3 py-2.5">
                          {row.error ? (
                            <span className="text-rose-400 font-semibold">Error</span>
                          ) : row.duplicate ? (
                            <span className="text-amber-400 font-semibold">Duplicate</span>
                          ) : (
                            <span className="text-emerald-400 font-semibold">New</span>
                          )}
                        </td>
                        <td className="px-3 py-2.5">
                          {row.error ? (
                            <span className="text-rose-400 text-xs">{row.error}</span>
                          ) : row.duplicate ? (
                            <select
                              value={row.action}
                              onChange={(e) => {
                                const val = e.target.value as 'skip' | 'update';
                                setExcelRows((prev) =>
                                  prev.map((item, i) => (i === idx ? { ...item, action: val } : item))
                                );
                              }}
                              className="rounded-lg bg-[#0f172a] border border-slate-700 px-2.5 py-1.5 text-xs text-white"
                            >
                              <option value="skip">Skip</option>
                              <option value="update">Update</option>
                            </select>
                          ) : (
                            <span className="text-emerald-400 font-semibold">Add</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  disabled={importing}
                  onClick={handleImportCommit}
                  className="rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 px-5 py-2.5 text-xs font-bold text-white transition cursor-pointer"
                >
                  {importing ? 'Importing...' : 'Import Products'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setExcelRows([]);
                    setExcelFileName('');
                    if (fileInputRef.current) fileInputRef.current.value = '';
                  }}
                  className="rounded-xl bg-slate-800 hover:bg-slate-700 px-5 py-2.5 text-xs font-semibold text-slate-200 transition cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}

          {importReport && (
            <div className="rounded-xl bg-emerald-950/40 border border-emerald-700/60 p-4 text-sm text-emerald-100 space-y-1">
              <h4 className="font-bold text-emerald-300">Excel Import Completed</h4>
              <p>New Products Added: <strong>{importReport.added}</strong></p>
              <p>Products Updated: <strong>{importReport.updated}</strong></p>
              <p>Products Skipped: <strong>{importReport.skipped}</strong></p>
              <p>Errors: <strong>{importReport.errors}</strong></p>
            </div>
          )}
        </div>
      )}

      {activeTab === 'list' && (
        <div className="space-y-6">
          <form
            onSubmit={handleSave}
            className="rounded-xl bg-[#162033] border border-slate-800 p-5 space-y-4"
          >
            <h3 className="text-base font-bold text-white">
              {editId ? 'Update Product' : 'Add Product'}
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-300">Category</label>
                <input
                  type="text"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  placeholder="Category name"
                  className="w-full h-11 rounded-lg bg-[#0f172a] border border-slate-700 px-3 text-sm text-white focus:border-indigo-500 outline-none"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-300">Company Name</label>
                <input
                  type="text"
                  value={company}
                  onChange={(e) => setCompany(e.target.value)}
                  placeholder="Company name"
                  className="w-full h-11 rounded-lg bg-[#0f172a] border border-slate-700 px-3 text-sm text-white focus:border-indigo-500 outline-none"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-300">Product Name</label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Product name"
                  className="w-full h-11 rounded-lg bg-[#0f172a] border border-slate-700 px-3 text-sm text-white focus:border-indigo-500 outline-none"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label className="block text-xs font-semibold text-slate-300">Unit</label>
                  <button
                    type="button"
                    onClick={() => setCustomUnitMode((prev) => !prev)}
                    className="text-[11px] font-semibold text-indigo-300 hover:text-indigo-200 cursor-pointer"
                  >
                    {customUnitMode ? 'Choose from list' : '+ New Unit'}
                  </button>
                </div>
                {customUnitMode ? (
                  <input
                    type="text"
                    value={unit}
                    onChange={(e) => setUnit(e.target.value)}
                    placeholder="Enter new unit (e.g. Carton)"
                    className="w-full h-11 rounded-lg bg-[#0f172a] border border-indigo-500 px-3 text-sm text-white focus:border-indigo-400 outline-none"
                  />
                ) : (
                  <select
                    value={unit}
                    onChange={(e) => setUnit(e.target.value)}
                    className="w-full h-11 rounded-lg bg-[#0f172a] border border-slate-700 px-3 text-sm text-white focus:border-indigo-500 outline-none"
                  >
                    {availableUnits.map((u) => (
                      <option key={u} value={u}>
                        {u}
                      </option>
                    ))}
                  </select>
                )}
              </div>
            </div>

            <div className="flex flex-wrap gap-3">
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 px-5 py-2.5 text-xs font-bold text-white transition cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>{saving ? 'Saving...' : editId ? 'Update Product' : 'Save Product'}</span>
              </button>
              <button
                type="button"
                onClick={resetForm}
                className="rounded-lg bg-slate-800 hover:bg-slate-700 px-5 py-2.5 text-xs font-semibold text-slate-200 transition cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </form>

          <div className="rounded-xl bg-[#162033] border border-slate-800 p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <h3 className="text-base font-bold text-white">Product Registry</h3>
              <div className="relative w-full sm:w-72">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search products..."
                  className="w-full h-10 rounded-lg bg-[#0f172a] border border-slate-700 pl-9 pr-3 text-sm text-white focus:border-indigo-500 outline-none"
                />
              </div>
            </div>

            <div className="overflow-x-auto rounded-lg border border-slate-800">
              <table className="w-full text-sm min-w-[600px]">
                <thead className="bg-[#0f172a] text-xs text-slate-400 uppercase">
                  <tr>
                    <th className="px-4 py-3 text-left">Category</th>
                    <th className="px-4 py-3 text-left">Company</th>
                    <th className="px-4 py-3 text-left">Product Name</th>
                    <th className="px-4 py-3 text-left">Unit</th>
                    <th className="px-4 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredProducts.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-4 py-8 text-center text-slate-400">
                        No products found.
                      </td>
                    </tr>
                  ) : (
                    filteredProducts.map((p) => (
                      <tr key={p.id} className="border-t border-slate-800 hover:bg-slate-800/40">
                        <td className="px-4 py-3 text-slate-300">{p.category}</td>
                        <td className="px-4 py-3 text-slate-300">{p.company}</td>
                        <td className="px-4 py-3 font-semibold text-white">{p.name}</td>
                        <td className="px-4 py-3 text-slate-300">{p.unit}</td>
                        <td className="px-4 py-3 text-right whitespace-nowrap space-x-2">
                          <button
                            type="button"
                            onClick={() => handleEdit(p)}
                            className="inline-flex items-center gap-1 rounded-lg bg-indigo-950/80 hover:bg-indigo-800 text-indigo-200 px-3 py-1.5 text-xs font-semibold transition cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                            <span>Edit</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget({ id: p.id, name: p.name })}
                            className="inline-flex items-center gap-1 rounded-lg bg-rose-950/80 hover:bg-rose-800 text-rose-200 px-3 py-1.5 text-xs font-semibold transition cursor-pointer"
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

      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="max-w-sm w-full rounded-2xl bg-[#162033] border border-slate-700 p-6 space-y-4 shadow-2xl">
            <h3 className="text-lg font-bold text-white">Delete Product?</h3>
            <p className="text-sm text-slate-300">
              Are you sure you want to delete <strong>{deleteTarget.name}</strong>?
            </p>
            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-xs font-semibold text-white cursor-pointer"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
