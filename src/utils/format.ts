export const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;

export const YEAR_OPTIONS: number[] = Array.from({ length: 25 }, (_, idx) => 2026 + idx);

export function getDefaultActiveYear(): number {
  const current = new Date().getFullYear();
  if (current < 2026) return 2026;
  if (current > 2050) return 2050;
  return current;
}

export const PRODUCT_UNITS = [
  'Box',
  'Packet',
  'Pcs',
  'Kg',
  'Litre',
  'Bag',
  'Dozon',
  'Set',
  'Tin',
  'Chain',
] as const;

export function uid(prefix = 'id'): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export function numVal(value: unknown): number {
  const result = Number(value);
  return Number.isFinite(result) ? result : 0;
}

export function nonNegNum(value: unknown): number {
  const result = Number(value);
  return Number.isFinite(result) && result >= 0 ? result : 0;
}

export function formatMoney(value: unknown): string {
  return (
    '₹' +
    numVal(value).toLocaleString('en-IN', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })
  );
}

export function monthNumber(monthName: string | number): number {
  if (typeof monthName === 'number') {
    return monthName + 1;
  }
  const numeric = Number(monthName);
  if (monthName !== '' && Number.isFinite(numeric) && numeric >= 0 && numeric <= 11) {
    return numeric + 1;
  }
  return MONTHS.indexOf(monthName as (typeof MONTHS)[number]) + 1;
}

export function getMonthName(value: string | number): string {
  if (typeof value === 'number') {
    return MONTHS[value] || MONTHS[new Date().getMonth()];
  }
  const numeric = Number(value);
  if (value !== '' && Number.isFinite(numeric) && numeric >= 0 && numeric <= 11) {
    return MONTHS[numeric];
  }
  return (MONTHS as readonly string[]).includes(value) ? value : MONTHS[new Date().getMonth()];
}

export function getPeriodKey(year: number, month: string | number): string {
  return `${Number(year)}-${String(monthNumber(month)).padStart(2, '0')}`;
}

export function dateBelongsToPeriod(date: string, year: number, month: string | number): boolean {
  if (!date) return false;
  const d = new Date(date + 'T00:00:00');
  return d.getFullYear() === Number(year) && d.getMonth() + 1 === monthNumber(month);
}

export function todayString(): string {
  const today = new Date();
  return [
    today.getFullYear(),
    String(today.getMonth() + 1).padStart(2, '0'),
    String(today.getDate()).padStart(2, '0'),
  ].join('-');
}

export function getDefaultDateForPeriod(year: number, month: string): string {
  const m = String(monthNumber(month)).padStart(2, '0');
  const start = `${year}-${m}-01`;
  const lastDay = new Date(year, monthNumber(month), 0).getDate();
  const end = `${year}-${m}-${String(lastDay).padStart(2, '0')}`;
  const today = todayString();
  return today >= start && today <= end ? today : start;
}

export function recordBelongsToPeriod(
  item: { period?: string; year?: number; month?: string; date?: string; savedAt?: string },
  year: number,
  month: string
): boolean {
  const key = getPeriodKey(year, month);
  if (item.period) {
    return item.period === key;
  }
  if (item.year != null && item.month != null) {
    return Number(item.year) === Number(year) && getMonthName(item.month) === getMonthName(month);
  }
  if (item.date) {
    return dateBelongsToPeriod(item.date, year, month);
  }
  if (item.savedAt) {
    const d = new Date(item.savedAt);
    if (!isNaN(d.getTime())) {
      return d.getFullYear() === Number(year) && d.getMonth() === monthNumber(month) - 1;
    }
  }
  return false;
}
