import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { useAuth } from './AuthContext';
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
import { nonNegNum, numVal, uid } from '../utils/format';

interface BusinessDataContextValue {
  loadingData: boolean;
  products: Product[];
  openingStockList: StockCountRecord[];
  purchaseStockList: StockPurchaseRecord[];
  closingStockList: StockCountRecord[];
  expenseList: ExpenseRecord[];
  salesList: SalesRecord[];
  purchaseValueList: PurchaseValueRecord[];
  openingValueProducts: OpeningValueRecord[];
  closingValueRecords: ClosingValueRecord[];
  profitHistoryList: NetProfitRecord[];

  saveProduct: (input: { id?: string; category: string; company: string; name: string; unit: string }) => Promise<void>;
  importProductsBatch: (
    additions: Array<{ category: string; company: string; name: string; unit: string }>,
    updates: Array<{ id: string; category: string; company: string; name: string; unit: string }>
  ) => Promise<void>;
  deleteProduct: (id: string) => Promise<void>;

  saveOpeningStock: (input: { productId: string; qty: number; year: number; month: string; date: string }) => Promise<void>;
  deleteOpeningStock: (id: string) => Promise<void>;

  savePurchaseStock: (input: { date: string; productId: string; rate: number; qty: number; year: number; month: string }) => Promise<void>;
  deletePurchaseStock: (id: string) => Promise<void>;

  saveClosingStock: (input: { productId: string; qty: number; year: number; month: string; date: string }) => Promise<void>;
  deleteClosingStock: (id: string) => Promise<void>;

  saveExpense: (input: { id?: string; date: string; amount: number; year: number; month: string; period: string }) => Promise<string>;
  deleteExpense: (id: string) => Promise<void>;

  saveSale: (input: { id?: string; date: string; wholesale: number; retail: number; year: number; month: string; period: string }) => Promise<string>;
  deleteSale: (id: string) => Promise<void>;

  savePurchaseValue: (input: { id?: string; date: string; company: string; amount: number; year: number; month: string; period: string }) => Promise<string>;
  deletePurchaseValue: (id: string) => Promise<void>;

  saveOpeningValueRecords: (
    records: Array<Omit<OpeningValueRecord, 'ownerId' | 'createdAt' | 'updatedAt'>>
  ) => Promise<void>;
  deleteOpeningValueRecord: (id: string) => Promise<void>;

  saveClosingValueBatch: (
    records: Array<Omit<ClosingValueRecord, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>>
  ) => Promise<void>;
  updateClosingValueRecordQty: (id: string, closingQty: number, closingValue: number) => Promise<void>;
  deleteClosingValueRecord: (id: string) => Promise<void>;

  saveNetProfit: (
    input: Omit<NetProfitRecord, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'> & { id?: string }
  ) => Promise<void>;
  deleteNetProfit: (id: string) => Promise<void>;

  hasLegacyLocalData: boolean;
  importLegacyLocalData: () => Promise<number>;
}

const BusinessDataContext = createContext<BusinessDataContextValue | null>(null);

const LEGACY_KEYS = [
  'sbm_products_v1',
  'sbm_opening_stock_v1',
  'sbm_purchase_stock_v1',
  'sbm_closing_stock_v1',
  'sbm_expenses_v1',
  'sbm_sales_v1',
  'sbm_purchase_values_v1',
  'sbm_profit_history_v1',
  'openingValueProducts',
  'shopClosingValueRecords',
];

export const BusinessDataProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, authReady, workspaceReady } = useAuth();

  const [loadingData, setLoadingData] = useState(true);
  const [products, setProducts] = useState<Product[]>([]);
  const [openingStockList, setOpeningStockList] = useState<StockCountRecord[]>([]);
  const [purchaseStockList, setPurchaseStockList] = useState<StockPurchaseRecord[]>([]);
  const [closingStockList, setClosingStockList] = useState<StockCountRecord[]>([]);
  const [expenseList, setExpenseList] = useState<ExpenseRecord[]>([]);
  const [salesList, setSalesList] = useState<SalesRecord[]>([]);
  const [purchaseValueList, setPurchaseValueList] = useState<PurchaseValueRecord[]>([]);
  const [openingValueProducts, setOpeningValueProducts] = useState<OpeningValueRecord[]>([]);
  const [closingValueRecords, setClosingValueRecords] = useState<ClosingValueRecord[]>([]);
  const [profitHistoryList, setProfitHistoryList] = useState<NetProfitRecord[]>([]);
  const [hasLegacyLocalData, setHasLegacyLocalData] = useState(false);

  useEffect(() => {
    try {
      const found = LEGACY_KEYS.some((k) => {
        const raw = localStorage.getItem(k);
        if (!raw) return false;
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) && parsed.length > 0;
      });
      setHasLegacyLocalData(found);
    } catch {
      setHasLegacyLocalData(false);
    }
  }, []);

  useEffect(() => {
    if (!authReady || !user || !workspaceReady) {
      setProducts([]);
      setOpeningStockList([]);
      setPurchaseStockList([]);
      setClosingStockList([]);
      setExpenseList([]);
      setSalesList([]);
      setPurchaseValueList([]);
      setOpeningValueProducts([]);
      setClosingValueRecords([]);
      setProfitHistoryList([]);
      setLoadingData(false);
      return;
    }

    setLoadingData(true);
    const ownerUid = user.uid;

    const subscribe = <T,>(
      colName: string,
      setter: React.Dispatch<React.SetStateAction<T[]>>,
      onReady?: () => void
    ) => {
      const path = `users/${ownerUid}/${colName}`;
      const q = query(collection(db, 'users', ownerUid, colName), where('ownerId', '==', ownerUid));
      return onSnapshot(
        q,
        (snap) => {
          const items = snap.docs.map((d) => ({ ...(d.data() as T), id: d.id }));
          setter(items);
          onReady?.();
        },
        (error) => {
          handleFirestoreError(error, OperationType.LIST, path);
        }
      );
    };

    let initialResolved = 0;
    const markResolved = () => {
      initialResolved += 1;
      if (initialResolved >= 10) {
        setLoadingData(false);
      }
    };

    const unsubs = [
      subscribe<Product>('products', setProducts, markResolved),
      subscribe<StockCountRecord>('openingStock', setOpeningStockList, markResolved),
      subscribe<StockPurchaseRecord>('purchaseStock', setPurchaseStockList, markResolved),
      subscribe<StockCountRecord>('closingStock', setClosingStockList, markResolved),
      subscribe<ExpenseRecord>('expenses', setExpenseList, markResolved),
      subscribe<SalesRecord>('sales', setSalesList, markResolved),
      subscribe<PurchaseValueRecord>('purchaseValues', setPurchaseValueList, markResolved),
      subscribe<OpeningValueRecord>('openingValueProducts', setOpeningValueProducts, markResolved),
      subscribe<ClosingValueRecord>('closingValueRecords', setClosingValueRecords, markResolved),
      subscribe<NetProfitRecord>('profitHistory', setProfitHistoryList, markResolved),
    ];

    return () => {
      unsubs.forEach((unsub) => unsub());
    };
  }, [authReady, user, workspaceReady]);

  const requireUid = () => {
    if (!user || !workspaceReady) {
      throw new Error('Please sign in with your Google account first.');
    }
    return user.uid;
  };

  const saveProduct: BusinessDataContextValue['saveProduct'] = async ({ id, category, company, name, unit }) => {
    const ownerUid = requireUid();
    const docId = id && /^[a-zA-Z0-9_-]+$/.test(id) ? id : uid('prod');
    const path = `users/${ownerUid}/products/${docId}`;
    const ref = doc(db, 'users', ownerUid, 'products', docId);
    const clean = {
      category: category.trim().slice(0, 100),
      company: company.trim().slice(0, 100),
      name: name.trim().slice(0, 150),
      unit: (unit || 'Pcs').trim().slice(0, 30),
    };
    try {
      if (id && products.some((p) => p.id === id)) {
        await updateDoc(ref, { ...clean, updatedAt: serverTimestamp() });
      } else {
        await setDoc(ref, {
          id: docId,
          ownerId: ownerUid,
          ...clean,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    } catch (error) {
      handleFirestoreError(error, id ? OperationType.UPDATE : OperationType.CREATE, path);
    }
  };

  const importProductsBatch: BusinessDataContextValue['importProductsBatch'] = async (additions, updates) => {
    const ownerUid = requireUid();
    const ops: Array<() => Promise<void>> = [];

    const allOps = [
      ...additions.map((item) => ({ type: 'add' as const, item })),
      ...updates.map((item) => ({ type: 'update' as const, item })),
    ];

    for (let i = 0; i < allOps.length; i += 400) {
      const slice = allOps.slice(i, i + 400);
      ops.push(async () => {
        const batch = writeBatch(db);
        slice.forEach((entry) => {
          if (entry.type === 'add') {
            const docId = uid('prod');
            const ref = doc(db, 'users', ownerUid, 'products', docId);
            batch.set(ref, {
              id: docId,
              ownerId: ownerUid,
              category: entry.item.category.trim().slice(0, 100),
              company: entry.item.company.trim().slice(0, 100),
              name: entry.item.name.trim().slice(0, 150),
              unit: (entry.item.unit || 'Pcs').trim().slice(0, 30),
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          } else {
            const ref = doc(db, 'users', ownerUid, 'products', entry.item.id);
            batch.update(ref, {
              category: entry.item.category.trim().slice(0, 100),
              company: entry.item.company.trim().slice(0, 100),
              name: entry.item.name.trim().slice(0, 150),
              unit: (entry.item.unit || 'Pcs').trim().slice(0, 30),
              updatedAt: serverTimestamp(),
            });
          }
        });
        await batch.commit();
      });
    }

    try {
      for (const run of ops) {
        await run();
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `users/${ownerUid}/products`);
    }
  };

  const deleteProduct = async (id: string) => {
    const ownerUid = requireUid();
    const path = `users/${ownerUid}/products/${id}`;
    try {
      await deleteDoc(doc(db, 'users', ownerUid, 'products', id));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  };

  const saveOpeningStock: BusinessDataContextValue['saveOpeningStock'] = async ({
    productId,
    qty,
    year,
    month,
    date,
  }) => {
    const ownerUid = requireUid();
    const existing = openingStockList.find(
      (item) => item.productId === productId && Number(item.year) === year && item.month === month
    );
    const docId = existing ? existing.id : uid('opstk');
    const path = `users/${ownerUid}/openingStock/${docId}`;
    const ref = doc(db, 'users', ownerUid, 'openingStock', docId);
    try {
      if (existing) {
        await updateDoc(ref, {
          qty: nonNegNum(qty),
          date: date.slice(0, 20),
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(ref, {
          id: docId,
          ownerId: ownerUid,
          productId,
          qty: nonNegNum(qty),
          year: Number(year),
          month: month.slice(0, 20),
          date: date.slice(0, 20),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    } catch (error) {
      handleFirestoreError(error, existing ? OperationType.UPDATE : OperationType.CREATE, path);
    }
  };

  const deleteOpeningStock = async (id: string) => {
    const ownerUid = requireUid();
    try {
      await deleteDoc(doc(db, 'users', ownerUid, 'openingStock', id));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `users/${ownerUid}/openingStock/${id}`);
    }
  };

  const savePurchaseStock: BusinessDataContextValue['savePurchaseStock'] = async ({
    date,
    productId,
    rate,
    qty,
    year,
    month,
  }) => {
    const ownerUid = requireUid();
    const docId = uid('purstk');
    const path = `users/${ownerUid}/purchaseStock/${docId}`;
    const cleanRate = nonNegNum(rate);
    const cleanQty = nonNegNum(qty);
    try {
      await setDoc(doc(db, 'users', ownerUid, 'purchaseStock', docId), {
        id: docId,
        ownerId: ownerUid,
        date: date.slice(0, 20),
        productId,
        rate: cleanRate,
        qty: cleanQty,
        total: cleanRate * cleanQty,
        year: Number(year),
        month: month.slice(0, 20),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  };

  const deletePurchaseStock = async (id: string) => {
    const ownerUid = requireUid();
    try {
      await deleteDoc(doc(db, 'users', ownerUid, 'purchaseStock', id));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `users/${ownerUid}/purchaseStock/${id}`);
    }
  };

  const saveClosingStock: BusinessDataContextValue['saveClosingStock'] = async ({
    productId,
    qty,
    year,
    month,
    date,
  }) => {
    const ownerUid = requireUid();
    const existing = closingStockList.find(
      (item) => item.productId === productId && Number(item.year) === year && item.month === month
    );
    const docId = existing ? existing.id : uid('clsstk');
    const path = `users/${ownerUid}/closingStock/${docId}`;
    const ref = doc(db, 'users', ownerUid, 'closingStock', docId);
    try {
      if (existing) {
        await updateDoc(ref, {
          qty: nonNegNum(qty),
          date: date.slice(0, 20),
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(ref, {
          id: docId,
          ownerId: ownerUid,
          productId,
          qty: nonNegNum(qty),
          year: Number(year),
          month: month.slice(0, 20),
          date: date.slice(0, 20),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    } catch (error) {
      handleFirestoreError(error, existing ? OperationType.UPDATE : OperationType.CREATE, path);
    }
  };

  const deleteClosingStock = async (id: string) => {
    const ownerUid = requireUid();
    try {
      await deleteDoc(doc(db, 'users', ownerUid, 'closingStock', id));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `users/${ownerUid}/closingStock/${id}`);
    }
  };

  const saveExpense: BusinessDataContextValue['saveExpense'] = async ({
    id,
    date,
    amount,
    year,
    month,
    period,
  }) => {
    const ownerUid = requireUid();
    const existing = id ? expenseList.find((e) => e.id === id) : undefined;
    const docId = existing ? existing.id : uid('exp');
    const path = `users/${ownerUid}/expenses/${docId}`;
    const ref = doc(db, 'users', ownerUid, 'expenses', docId);
    const clean = {
      date: date.slice(0, 20),
      amount: nonNegNum(amount),
      year: Number(year),
      month: month.slice(0, 20),
      period: period.slice(0, 10),
    };
    try {
      if (existing) {
        await updateDoc(ref, { ...clean, updatedAt: serverTimestamp() });
      } else {
        await setDoc(ref, {
          id: docId,
          ownerId: ownerUid,
          ...clean,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      return docId;
    } catch (error) {
      handleFirestoreError(error, existing ? OperationType.UPDATE : OperationType.CREATE, path);
    }
  };

  const deleteExpense = async (id: string) => {
    const ownerUid = requireUid();
    try {
      await deleteDoc(doc(db, 'users', ownerUid, 'expenses', id));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `users/${ownerUid}/expenses/${id}`);
    }
  };

  const saveSale: BusinessDataContextValue['saveSale'] = async ({
    id,
    date,
    wholesale,
    retail,
    year,
    month,
    period,
  }) => {
    const ownerUid = requireUid();
    const existing = id ? salesList.find((s) => s.id === id) : undefined;
    const docId = existing ? existing.id : uid('sale');
    const path = `users/${ownerUid}/sales/${docId}`;
    const ref = doc(db, 'users', ownerUid, 'sales', docId);
    const w = nonNegNum(wholesale);
    const r = nonNegNum(retail);
    const clean = {
      date: date.slice(0, 20),
      wholesale: w,
      retail: r,
      total: w + r,
      year: Number(year),
      month: month.slice(0, 20),
      period: period.slice(0, 10),
    };
    try {
      if (existing) {
        await updateDoc(ref, { ...clean, updatedAt: serverTimestamp() });
      } else {
        await setDoc(ref, {
          id: docId,
          ownerId: ownerUid,
          ...clean,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      return docId;
    } catch (error) {
      handleFirestoreError(error, existing ? OperationType.UPDATE : OperationType.CREATE, path);
    }
  };

  const deleteSale = async (id: string) => {
    const ownerUid = requireUid();
    try {
      await deleteDoc(doc(db, 'users', ownerUid, 'sales', id));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `users/${ownerUid}/sales/${id}`);
    }
  };

  const savePurchaseValue: BusinessDataContextValue['savePurchaseValue'] = async ({
    id,
    date,
    company,
    amount,
    year,
    month,
    period,
  }) => {
    const ownerUid = requireUid();
    const existing = id ? purchaseValueList.find((p) => p.id === id) : undefined;
    const docId = existing ? existing.id : uid('pval');
    const path = `users/${ownerUid}/purchaseValues/${docId}`;
    const ref = doc(db, 'users', ownerUid, 'purchaseValues', docId);
    const clean = {
      date: date.slice(0, 20),
      company: company.trim().slice(0, 120),
      amount: nonNegNum(amount),
      year: Number(year),
      month: month.slice(0, 20),
      period: period.slice(0, 10),
    };
    try {
      if (existing) {
        await updateDoc(ref, { ...clean, updatedAt: serverTimestamp() });
      } else {
        await setDoc(ref, {
          id: docId,
          ownerId: ownerUid,
          ...clean,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      return docId;
    } catch (error) {
      handleFirestoreError(error, existing ? OperationType.UPDATE : OperationType.CREATE, path);
    }
  };

  const deletePurchaseValue = async (id: string) => {
    const ownerUid = requireUid();
    try {
      await deleteDoc(doc(db, 'users', ownerUid, 'purchaseValues', id));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `users/${ownerUid}/purchaseValues/${id}`);
    }
  };

  const saveOpeningValueRecords: BusinessDataContextValue['saveOpeningValueRecords'] = async (records) => {
    const ownerUid = requireUid();
    try {
      const batch = writeBatch(db);
      for (const rec of records) {
        const existing = openingValueProducts.find(
          (item) =>
            item.name.trim().toLowerCase() === rec.name.trim().toLowerCase() &&
            item.period === rec.period
        );
        const docId = existing ? existing.id : rec.id || uid('opval');
        const ref = doc(db, 'users', ownerUid, 'openingValueProducts', docId);
        const payload = {
          name: rec.name.trim().slice(0, 150),
          openingQty: nonNegNum(rec.openingQty),
          bills: (rec.bills || []).slice(0, 50).map((b) => ({
            id: b.id || uid('bill'),
            qty: nonNegNum(b.qty),
            rate: nonNegNum(b.rate),
          })),
          totalBillQty: nonNegNum(rec.totalBillQty),
          totalBillValue: nonNegNum(rec.totalBillValue),
          averageRate: nonNegNum(rec.averageRate),
          totalOpeningQty: nonNegNum(rec.totalOpeningQty),
          totalOpeningValue: nonNegNum(rec.totalOpeningValue),
          year: Number(rec.year),
          month: rec.month.slice(0, 20),
          period: rec.period.slice(0, 10),
          savedAt: rec.savedAt.slice(0, 40),
        };
        if (existing) {
          batch.update(ref, { ...payload, updatedAt: serverTimestamp() });
        } else {
          batch.set(ref, {
            id: docId,
            ownerId: ownerUid,
            ...payload,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      }
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `users/${ownerUid}/openingValueProducts`);
    }
  };

  const deleteOpeningValueRecord = async (id: string) => {
    const ownerUid = requireUid();
    try {
      await deleteDoc(doc(db, 'users', ownerUid, 'openingValueProducts', id));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `users/${ownerUid}/openingValueProducts/${id}`);
    }
  };

  const saveClosingValueBatch: BusinessDataContextValue['saveClosingValueBatch'] = async (records) => {
    const ownerUid = requireUid();
    try {
      const batch = writeBatch(db);
      for (const rec of records) {
        const docId = uid('clsval');
        const ref = doc(db, 'users', ownerUid, 'closingValueRecords', docId);
        batch.set(ref, {
          id: docId,
          ownerId: ownerUid,
          batchId: Number(rec.batchId),
          date: rec.date.slice(0, 20),
          year: Number(rec.year),
          month: rec.month.slice(0, 20),
          period: rec.period.slice(0, 10),
          productName: rec.productName.trim().slice(0, 150),
          openingQty: nonNegNum(rec.openingQty),
          openingRate: nonNegNum(rec.openingRate),
          openingValue: nonNegNum(rec.openingValue),
          purchaseBills: (rec.purchaseBills || []).slice(0, 50).map((b) => ({
            qty: nonNegNum(b.qty),
            rate: nonNegNum(b.rate),
            value: nonNegNum(b.value),
          })),
          purchaseQty: nonNegNum(rec.purchaseQty),
          purchaseValue: nonNegNum(rec.purchaseValue),
          availableQty: nonNegNum(rec.availableQty),
          totalStockValue: nonNegNum(rec.totalStockValue),
          averageRate: nonNegNum(rec.averageRate),
          closingQty: nonNegNum(rec.closingQty),
          closingValue: nonNegNum(rec.closingValue),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `users/${ownerUid}/closingValueRecords`);
    }
  };

  const updateClosingValueRecordQty = async (id: string, closingQty: number, closingValue: number) => {
    const ownerUid = requireUid();
    const path = `users/${ownerUid}/closingValueRecords/${id}`;
    try {
      await updateDoc(doc(db, 'users', ownerUid, 'closingValueRecords', id), {
        closingQty: nonNegNum(closingQty),
        closingValue: nonNegNum(closingValue),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  };

  const deleteClosingValueRecord = async (id: string) => {
    const ownerUid = requireUid();
    try {
      await deleteDoc(doc(db, 'users', ownerUid, 'closingValueRecords', id));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `users/${ownerUid}/closingValueRecords/${id}`);
    }
  };

  const saveNetProfit: BusinessDataContextValue['saveNetProfit'] = async ({
    id,
    period,
    year,
    month,
    sales,
    opening,
    purchase,
    closing,
    expense,
    net,
  }) => {
    const ownerUid = requireUid();
    const existing = profitHistoryList.find(
      (item) => (id && item.id === id) || item.period === period
    );
    const docId = existing ? existing.id : uid('prof');
    const path = `users/${ownerUid}/profitHistory/${docId}`;
    const ref = doc(db, 'users', ownerUid, 'profitHistory', docId);
    const cleanNumbers = {
      sales: nonNegNum(sales),
      opening: nonNegNum(opening),
      purchase: nonNegNum(purchase),
      closing: nonNegNum(closing),
      expense: nonNegNum(expense),
      net: numVal(net),
    };
    try {
      if (existing) {
        await updateDoc(ref, { ...cleanNumbers, updatedAt: serverTimestamp() });
      } else {
        await setDoc(ref, {
          id: docId,
          ownerId: ownerUid,
          period: period.slice(0, 10),
          year: Number(year),
          month: month.slice(0, 20),
          ...cleanNumbers,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    } catch (error) {
      handleFirestoreError(error, existing ? OperationType.UPDATE : OperationType.CREATE, path);
    }
  };

  const deleteNetProfit = async (id: string) => {
    const ownerUid = requireUid();
    try {
      await deleteDoc(doc(db, 'users', ownerUid, 'profitHistory', id));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `users/${ownerUid}/profitHistory/${id}`);
    }
  };

  const importLegacyLocalData = async (): Promise<number> => {
    const ownerUid = requireUid();
    let count = 0;
    const parseArr = (k: string): Record<string, unknown>[] => {
      try {
        const raw = localStorage.getItem(k);
        const parsed = raw ? JSON.parse(raw) : [];
        return Array.isArray(parsed) ? parsed : [];
      } catch {
        return [];
      }
    };

    const batchItems: Array<{ col: string; id: string; data: Record<string, unknown> }> = [];

    parseArr('sbm_products_v1').forEach((p) => {
      const id = String(p.id || uid('prod')).replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
      if (p.category && p.company && p.name) {
        batchItems.push({
          col: 'products',
          id,
          data: {
            id,
            ownerId: ownerUid,
            category: String(p.category).slice(0, 100),
            company: String(p.company).slice(0, 100),
            name: String(p.name).slice(0, 150),
            unit: String(p.unit || 'Pcs').slice(0, 30),
          },
        });
      }
    });

    parseArr('sbm_expenses_v1').forEach((e) => {
      const id = String(e.id || uid('exp')).replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
      if (e.date) {
        batchItems.push({
          col: 'expenses',
          id,
          data: {
            id,
            ownerId: ownerUid,
            date: String(e.date).slice(0, 20),
            amount: nonNegNum(e.amount),
            year: Number(e.year || 2026),
            month: String(e.month || 'November').slice(0, 20),
            period: String(e.period || '2026-11').slice(0, 10),
          },
        });
      }
    });

    parseArr('sbm_sales_v1').forEach((s) => {
      const id = String(s.id || uid('sale')).replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
      if (s.date) {
        const w = nonNegNum(s.wholesale);
        const r = nonNegNum(s.retail);
        batchItems.push({
          col: 'sales',
          id,
          data: {
            id,
            ownerId: ownerUid,
            date: String(s.date).slice(0, 20),
            wholesale: w,
            retail: r,
            total: nonNegNum(s.total ?? w + r),
            year: Number(s.year || 2026),
            month: String(s.month || 'November').slice(0, 20),
            period: String(s.period || '2026-11').slice(0, 10),
          },
        });
      }
    });

    for (let i = 0; i < batchItems.length; i += 400) {
      const chunk = batchItems.slice(i, i + 400);
      const batch = writeBatch(db);
      chunk.forEach((entry) => {
        const ref = doc(db, 'users', ownerUid, entry.col, entry.id);
        batch.set(ref, {
          ...entry.data,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        count += 1;
      });
      await batch.commit();
    }

    return count;
  };

  return (
    <BusinessDataContext.Provider
      value={{
        loadingData,
        products,
        openingStockList,
        purchaseStockList,
        closingStockList,
        expenseList,
        salesList,
        purchaseValueList,
        openingValueProducts,
        closingValueRecords,
        profitHistoryList,
        saveProduct,
        importProductsBatch,
        deleteProduct,
        saveOpeningStock,
        deleteOpeningStock,
        savePurchaseStock,
        deletePurchaseStock,
        saveClosingStock,
        deleteClosingStock,
        saveExpense,
        deleteExpense,
        saveSale,
        deleteSale,
        savePurchaseValue,
        deletePurchaseValue,
        saveOpeningValueRecords,
        deleteOpeningValueRecord,
        saveClosingValueBatch,
        updateClosingValueRecordQty,
        deleteClosingValueRecord,
        saveNetProfit,
        deleteNetProfit,
        hasLegacyLocalData,
        importLegacyLocalData,
      }}
    >
      {children}
    </BusinessDataContext.Provider>
  );
};

export function useBusinessData(): BusinessDataContextValue {
  const ctx = useContext(BusinessDataContext);
  if (!ctx) throw new Error('useBusinessData must be used inside BusinessDataProvider');
  return ctx;
}
