export type ModuleKey = 'home' | 'product' | 'stock' | 'money';

export type ProductUnit =
  | 'Box'
  | 'Packet'
  | 'Pcs'
  | 'Kg'
  | 'Litre'
  | 'Bag'
  | 'Dozon'
  | 'Set'
  | 'Tin'
  | 'Chain';

export interface Product {
  id: string;
  ownerId: string;
  category: string;
  company: string;
  name: string;
  unit: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface StockCountRecord {
  id: string;
  ownerId: string;
  productId: string;
  qty: number;
  year: number;
  month: string;
  date: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface StockPurchaseRecord {
  id: string;
  ownerId: string;
  date: string;
  productId: string;
  rate: number;
  qty: number;
  total: number;
  year: number;
  month: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ExpenseRecord {
  id: string;
  ownerId: string;
  date: string;
  amount: number;
  year: number;
  month: string;
  period: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SalesRecord {
  id: string;
  ownerId: string;
  date: string;
  wholesale: number;
  retail: number;
  total: number;
  year: number;
  month: string;
  period: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PurchaseValueRecord {
  id: string;
  ownerId: string;
  date: string;
  company: string;
  amount: number;
  year: number;
  month: string;
  period: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface BillItem {
  id: string;
  qty: number;
  rate: number;
}

export interface OpeningValueRecord {
  id: string;
  ownerId: string;
  name: string;
  openingQty: number;
  bills: BillItem[];
  totalBillQty: number;
  totalBillValue: number;
  averageRate: number;
  totalOpeningQty: number;
  totalOpeningValue: number;
  year: number;
  month: string;
  period: string;
  savedAt: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ClosingPurchaseBill {
  qty: number;
  rate: number;
  value: number;
}

export interface ClosingValueRecord {
  id: string;
  ownerId: string;
  batchId: number;
  date: string;
  year: number;
  month: string;
  period: string;
  productName: string;
  openingQty: number;
  openingRate: number;
  openingValue: number;
  purchaseBills: ClosingPurchaseBill[];
  purchaseQty: number;
  purchaseValue: number;
  availableQty: number;
  totalStockValue: number;
  averageRate: number;
  closingQty: number;
  closingValue: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface NetProfitRecord {
  id: string;
  ownerId: string;
  period: string;
  year: number;
  month: string;
  sales: number;
  opening: number;
  purchase: number;
  closing: number;
  expense: number;
  net: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}
