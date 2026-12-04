export type FestivalThemeId =
  | 'standard'
  | 'muslim_eid'
  | 'muslim_bakrid'
  | 'muslim_muharram'
  | 'muslim_ramadan'
  | 'christian_christmas'
  | 'christian_easter'
  | 'hindu_holi'
  | 'hindu_durgapuja'
  | 'hindu_diwali'
  | 'hindu_janmashtami'
  | 'festive_boishakh'
  | 'buddhist_vesak';

export type FestivalThemeMode = 'auto' | FestivalThemeId;

export interface FestivalThemeInfo {
  id: FestivalThemeId;
  title: string;
  subtitle: string;
  religion: 'Muslim' | 'Christian' | 'Hindu' | 'Buddhist' | 'Festive' | 'Default';
  hasSnowfall: boolean;
  badgeClass: string;
}

export const FESTIVAL_THEMES: Record<FestivalThemeId, FestivalThemeInfo> = {
  standard: {
    id: 'standard',
    title: 'Standard Dark',
    subtitle: 'Default business workspace theme',
    religion: 'Default',
    hasSnowfall: false,
    badgeClass: 'bg-slate-800/90 border-slate-700 text-slate-200',
  },
  muslim_eid: {
    id: 'muslim_eid',
    title: 'Eid-ul-Fitr Mubarak',
    subtitle: 'Emerald & Crescent Gold Special Theme',
    religion: 'Muslim',
    hasSnowfall: false,
    badgeClass: 'bg-emerald-950/90 border-emerald-500/50 text-emerald-200',
  },
  muslim_bakrid: {
    id: 'muslim_bakrid',
    title: 'Eid-ul-Adha (Bakrid) Mubarak',
    subtitle: 'Royal Forest Emerald & Gold Theme',
    religion: 'Muslim',
    hasSnowfall: false,
    badgeClass: 'bg-emerald-950/90 border-amber-400/50 text-amber-200',
  },
  muslim_muharram: {
    id: 'muslim_muharram',
    title: 'Muharram Special',
    subtitle: 'Deep Slate-Emerald & Silver Theme',
    religion: 'Muslim',
    hasSnowfall: false,
    badgeClass: 'bg-teal-950/90 border-teal-500/50 text-teal-200',
  },
  muslim_ramadan: {
    id: 'muslim_ramadan',
    title: 'Ramadan Mubarak',
    subtitle: 'Crescent Teal & Warm Gold Theme',
    religion: 'Muslim',
    hasSnowfall: false,
    badgeClass: 'bg-teal-950/90 border-amber-400/40 text-amber-100',
  },
  christian_christmas: {
    id: 'christian_christmas',
    title: 'Merry Christmas & Winter Frost',
    subtitle: 'Arctic Snowfall & Winter Ice Theme',
    religion: 'Christian',
    hasSnowfall: true,
    badgeClass: 'bg-sky-950/90 border-sky-400/50 text-sky-100',
  },
  christian_easter: {
    id: 'christian_easter',
    title: 'Good Friday & Easter',
    subtitle: 'Cool Frost Sky & Silver Theme',
    religion: 'Christian',
    hasSnowfall: true,
    badgeClass: 'bg-sky-950/90 border-indigo-400/50 text-sky-100',
  },
  hindu_holi: {
    id: 'hindu_holi',
    title: 'Holi / Dol Purnima',
    subtitle: 'Vibrant Rose & Violet Color Theme',
    religion: 'Hindu',
    hasSnowfall: false,
    badgeClass: 'bg-fuchsia-950/90 border-fuchsia-500/50 text-fuchsia-100',
  },
  hindu_durgapuja: {
    id: 'hindu_durgapuja',
    title: 'Durga Puja / Navratri',
    subtitle: 'Festive Crimson & Puja Gold Theme',
    religion: 'Hindu',
    hasSnowfall: false,
    badgeClass: 'bg-rose-950/90 border-amber-400/50 text-amber-100',
  },
  hindu_diwali: {
    id: 'hindu_diwali',
    title: 'Diwali / Kali Puja',
    subtitle: 'Warm Diya Amber & Indigo Theme',
    religion: 'Hindu',
    hasSnowfall: false,
    badgeClass: 'bg-amber-950/90 border-amber-500/50 text-amber-100',
  },
  hindu_janmashtami: {
    id: 'hindu_janmashtami',
    title: 'Janmashtami / Raksha Bandhan',
    subtitle: 'Peacock Blue & Saffron Gold Theme',
    religion: 'Hindu',
    hasSnowfall: false,
    badgeClass: 'bg-blue-950/90 border-amber-400/50 text-blue-100',
  },
  festive_boishakh: {
    id: 'festive_boishakh',
    title: 'Pohela Boishakh / Baisakhi',
    subtitle: 'Terracotta Red & Harvest Gold Theme',
    religion: 'Festive',
    hasSnowfall: false,
    badgeClass: 'bg-red-950/90 border-amber-400/50 text-amber-100',
  },
  buddhist_vesak: {
    id: 'buddhist_vesak',
    title: 'Buddha Purnima',
    subtitle: 'Serene Saffron & Lotus Gold Theme',
    religion: 'Buddhist',
    hasSnowfall: false,
    badgeClass: 'bg-orange-950/90 border-amber-400/50 text-orange-100',
  },
};

export const FESTIVAL_THEME_SELECT_OPTIONS: Array<{ value: FestivalThemeMode; label: string }> = [
  { value: 'auto', label: 'Auto (Calendar Special Day)' },
  { value: 'muslim_eid', label: 'Muslim — Eid-ul-Fitr' },
  { value: 'muslim_bakrid', label: 'Muslim — Bakrid (Eid-ul-Adha)' },
  { value: 'muslim_muharram', label: 'Muslim — Muharram' },
  { value: 'muslim_ramadan', label: 'Muslim — Ramadan' },
  { value: 'christian_christmas', label: 'Christian — Christmas Snow ❄' },
  { value: 'christian_easter', label: 'Christian — Easter Frost ❄' },
  { value: 'hindu_durgapuja', label: 'Hindu — Durga Puja / Navratri' },
  { value: 'hindu_diwali', label: 'Hindu — Diwali / Kali Puja' },
  { value: 'hindu_holi', label: 'Hindu — Holi / Dol Purnima' },
  { value: 'hindu_janmashtami', label: 'Hindu — Janmashtami' },
  { value: 'festive_boishakh', label: 'Pohela Boishakh / Baisakhi' },
  { value: 'buddhist_vesak', label: 'Buddhist — Buddha Purnima' },
  { value: 'standard', label: 'Standard Dark' },
];

// Computus Gregorian Easter Sunday for any year (2026-2050+)
function getEasterDate(year: number): { month: number; day: number } {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return { month, day };
}

function getHijriMonthDay(date: Date): { month: number; day: number } | null {
  try {
    const formatter = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', {
      month: 'numeric',
      day: 'numeric',
    });
    const parts = formatter.formatToParts(date);
    const monthPart = parts.find((p) => p.type === 'month')?.value;
    const dayPart = parts.find((p) => p.type === 'day')?.value;
    const month = Number(monthPart);
    const day = Number(dayPart);
    if (Number.isFinite(month) && Number.isFinite(day)) {
      return { month, day };
    }
  } catch {
    return null;
  }
  return null;
}

// Accurate lunar holiday windows for 2026-2035 (month-day ranges) + recurring approximations
const HOLI_DATES: Record<number, [number, number]> = {
  2026: [3, 4],
  2027: [3, 22],
  2028: [3, 11],
  2029: [3, 1],
  2030: [3, 20],
  2031: [3, 9],
  2032: [3, 27],
  2033: [3, 16],
  2034: [3, 5],
  2035: [3, 24],
};

const DURGA_PUJA_DATES: Record<number, { month: number; startDay: number; endDay: number }> = {
  2026: { month: 10, startDay: 17, endDay: 21 },
  2027: { month: 10, startDay: 6, endDay: 10 },
  2028: { month: 9, startDay: 24, endDay: 28 },
  2029: { month: 10, startDay: 13, endDay: 17 },
  2030: { month: 10, startDay: 2, endDay: 6 },
  2031: { month: 10, startDay: 21, endDay: 25 },
  2032: { month: 10, startDay: 10, endDay: 14 },
  2033: { month: 9, startDay: 29, endDay: 10 },
  2034: { month: 10, startDay: 18, endDay: 22 },
  2035: { month: 10, startDay: 7, endDay: 11 },
};

const DIWALI_DATES: Record<number, [number, number]> = {
  2026: [11, 8],
  2027: [10, 29],
  2028: [10, 17],
  2029: [11, 5],
  2030: [10, 26],
  2031: [11, 14],
  2032: [11, 2],
  2033: [10, 22],
  2034: [11, 10],
  2035: [10, 30],
};

const BUDDHA_PURNIMA_DATES: Record<number, [number, number]> = {
  2026: [5, 1],
  2027: [5, 20],
  2028: [5, 8],
  2029: [5, 27],
  2030: [5, 17],
  2031: [5, 6],
  2032: [5, 24],
  2033: [5, 14],
  2034: [5, 3],
  2035: [5, 22],
};

export function detectAutoFestivalTheme(date: Date = new Date()): FestivalThemeInfo {
  const year = date.getFullYear();
  const month = date.getMonth() + 1;
  const day = date.getDate();

  // 1. Christian Christmas Winter Season (Dec 20-26, Dec 31 - Jan 1)
  if ((month === 12 && day >= 20 && day <= 26) || (month === 12 && day === 31) || (month === 1 && day === 1)) {
    return FESTIVAL_THEMES.christian_christmas;
  }

  // 2. Christian Easter / Good Friday window (Good Friday through Easter Sunday)
  const easter = getEasterDate(year);
  const easterDate = new Date(year, easter.month - 1, easter.day);
  const diffDays = Math.round((new Date(year, month - 1, day).getTime() - easterDate.getTime()) / 86400000);
  if (diffDays >= -2 && diffDays <= 1) {
    return FESTIVAL_THEMES.christian_easter;
  }

  // 3. Muslim Special Days via Islamic Umm al-Qura calendar (accurate 2026-2050)
  const hijri = getHijriMonthDay(date);
  if (hijri) {
    // Eid-ul-Adha / Bakrid (9-12 Dhul Hijjah)
    if (hijri.month === 12 && hijri.day >= 9 && hijri.day <= 12) {
      return FESTIVAL_THEMES.muslim_bakrid;
    }
    // Eid-ul-Fitr (1-3 Shawwal)
    if (hijri.month === 10 && hijri.day >= 1 && hijri.day <= 3) {
      return FESTIVAL_THEMES.muslim_eid;
    }
    // Muharram (1-10 Muharram)
    if (hijri.month === 1 && hijri.day >= 1 && hijri.day <= 10) {
      return FESTIVAL_THEMES.muslim_muharram;
    }
    // Eid-e-Milad (12 Rabi al-Awwal)
    if (hijri.month === 3 && hijri.day === 12) {
      return FESTIVAL_THEMES.muslim_eid;
    }
    // Ramadan (Month 9)
    if (hijri.month === 9) {
      return FESTIVAL_THEMES.muslim_ramadan;
    }
  }

  // 4. Other Religious & Cultural Special Days
  // Holi
  const holi = HOLI_DATES[year];
  if (holi && month === holi[0] && Math.abs(day - holi[1]) <= 1) {
    return FESTIVAL_THEMES.hindu_holi;
  }

  // Pohela Boishakh / Baisakhi / Vishu (Apr 13-15)
  if (month === 4 && day >= 13 && day <= 15) {
    return FESTIVAL_THEMES.festive_boishakh;
  }

  // Buddha Purnima
  const vesak = BUDDHA_PURNIMA_DATES[year];
  if (vesak && month === vesak[0] && Math.abs(day - vesak[1]) <= 1) {
    return FESTIVAL_THEMES.buddhist_vesak;
  }

  // Durga Puja / Navratri
  const durga = DURGA_PUJA_DATES[year];
  if (durga && month === durga.month && day >= durga.startDay && day <= durga.endDay) {
    return FESTIVAL_THEMES.hindu_durgapuja;
  }

  // Diwali / Kali Puja
  const diwali = DIWALI_DATES[year];
  if (diwali && month === diwali[0] && Math.abs(day - diwali[1]) <= 1) {
    return FESTIVAL_THEMES.hindu_diwali;
  }

  // Makar Sankranti (Jan 14-15) & Saraswati Puja / Ganesh / Janmashtami seasonal highlights
  if (month === 1 && day >= 14 && day <= 15) {
    return FESTIVAL_THEMES.festive_boishakh;
  }
  if (month === 8 && day >= 18 && day <= 27) {
    return FESTIVAL_THEMES.hindu_janmashtami;
  }

  return FESTIVAL_THEMES.standard;
}

export function resolveFestivalTheme(mode: FestivalThemeMode, date: Date = new Date()): FestivalThemeInfo {
  if (mode === 'auto') {
    return detectAutoFestivalTheme(date);
  }
  return FESTIVAL_THEMES[mode] || FESTIVAL_THEMES.standard;
}
