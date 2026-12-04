import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  BarChart3,
  Boxes,
  Calculator,
  CircleDollarSign,
  DatabaseBackup,
  FileSpreadsheet,
  LayoutDashboard,
  List,
  LogOut,
  Package,
  PackageMinus,
  PackageOpen,
  PackagePlus,
  Receipt,
  ShoppingBag,
  Snowflake,
  Sparkles,
  TrendingUp,
  UserCircle2,
  Wallet,
} from 'lucide-react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { BusinessDataProvider, useBusinessData } from './contexts/BusinessDataContext';
import { AuthGate } from './components/AuthGate';
import { PWAInstallButton } from './components/PWAInstallButton';
import { OfflineIndicator } from './components/OfflineIndicator';
import { ToastBanner, type ToastMessage } from './components/ToastBanner';
import { SnowfallOverlay } from './components/SnowfallOverlay';
import { ProductModule, type ProductTab } from './components/ProductModule';
import { StockModule, type StockTab } from './components/StockModule';
import { MoneyModule, type MoneyTab } from './components/MoneyModule';
import { uid } from './utils/format';
import {
  FESTIVAL_THEME_SELECT_OPTIONS,
  resolveFestivalTheme,
  type FestivalThemeMode,
} from './utils/festivalThemes';

type ActiveModule = 'home' | 'product' | 'stock' | 'money';

const THEME_STORAGE_KEY = 'bm_festival_theme_mode';

interface NavTabItem<T extends string> {
  key: T;
  label: string;
  icon: React.ReactNode;
}

const PRODUCT_TABS: NavTabItem<ProductTab>[] = [
  { key: 'dashboard', label: 'Dashboard', icon: <LayoutDashboard className="w-4 h-4 shrink-0" /> },
  { key: 'list', label: 'Product List', icon: <List className="w-4 h-4 shrink-0" /> },
  { key: 'import', label: 'Excel Import', icon: <FileSpreadsheet className="w-4 h-4 shrink-0" /> },
];

const STOCK_TABS: NavTabItem<StockTab>[] = [
  { key: 'dashboard', label: 'Dashboard', icon: <LayoutDashboard className="w-4 h-4 shrink-0" /> },
  { key: 'opening', label: 'Opening Stock', icon: <PackageOpen className="w-4 h-4 shrink-0" /> },
  { key: 'purchase', label: 'Purchase Stock', icon: <PackagePlus className="w-4 h-4 shrink-0" /> },
  { key: 'closing', label: 'Closing Stock', icon: <Boxes className="w-4 h-4 shrink-0" /> },
  { key: 'out', label: 'Out of Stock', icon: <PackageMinus className="w-4 h-4 shrink-0" /> },
];

const MONEY_TABS: NavTabItem<MoneyTab>[] = [
  { key: 'dashboard', label: 'Dashboard', icon: <BarChart3 className="w-4 h-4 shrink-0" /> },
  { key: 'expense', label: 'Expense', icon: <Receipt className="w-4 h-4 shrink-0" /> },
  { key: 'sales', label: 'Sales', icon: <TrendingUp className="w-4 h-4 shrink-0" /> },
  { key: 'opening', label: 'Opening Value', icon: <Wallet className="w-4 h-4 shrink-0" /> },
  { key: 'purchase', label: 'Purchase Value', icon: <ShoppingBag className="w-4 h-4 shrink-0" /> },
  { key: 'closing', label: 'Closing Value', icon: <Boxes className="w-4 h-4 shrink-0" /> },
  { key: 'profit', label: 'Net Profit', icon: <Calculator className="w-4 h-4 shrink-0" /> },
];

const WorkspaceShell: React.FC<{
  themeMode: FestivalThemeMode;
  onChangeThemeMode: (mode: FestivalThemeMode) => void;
}> = ({ themeMode, onChangeThemeMode }) => {
  const { user, workspaceReady, signOut } = useAuth();
  const {
    loadingData,
    products,
    openingStockList,
    purchaseStockList,
    closingStockList,
    expenseList,
    salesList,
    hasLegacyLocalData,
    importLegacyLocalData,
  } = useBusinessData();

  const [activeModule, setActiveModule] = useState<ActiveModule>('home');
  const [productTab, setProductTab] = useState<ProductTab>('dashboard');
  const [stockTab, setStockTab] = useState<StockTab>('dashboard');
  const [moneyTab, setMoneyTab] = useState<MoneyTab>('dashboard');
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [importingLegacy, setImportingLegacy] = useState(false);

  const activeFestival = useMemo(() => resolveFestivalTheme(themeMode), [themeMode]);

  const notify = useCallback((type: 'success' | 'error', text: string) => {
    setToast({ id: uid('toast'), type, text });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 4000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const handleBackToHome = () => {
    setActiveModule('home');
  };

  const handleOpenModule = (mod: Exclude<ActiveModule, 'home'>) => {
    setActiveModule(mod);
    if (mod === 'product') setProductTab('dashboard');
    if (mod === 'stock') setStockTab('dashboard');
    if (mod === 'money') setMoneyTab('dashboard');
  };

  const handleLegacyImport = async () => {
    setImportingLegacy(true);
    try {
      const count = await importLegacyLocalData();
      if (count > 0) {
        notify('success', `Imported ${count} local records into your Google account.`);
      } else {
        notify('error', 'No importable local records found.');
      }
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Failed to import local records.');
    } finally {
      setImportingLegacy(false);
    }
  };

  if (!workspaceReady) {
    return (
      <div className="min-h-screen bg-[#0b1120] text-slate-100 flex items-center justify-center p-6">
        <div className="text-center space-y-4">
          <img
            src="/pwa-192x192.png"
            alt="Business Management"
            className="w-16 h-16 rounded-2xl mx-auto border border-amber-400/40 object-cover"
          />
          <p className="text-sm font-medium text-slate-300">Loading your private Google workspace...</p>
        </div>
      </div>
    );
  }

  return (
    <div
      data-festival-theme={activeFestival.id}
      className="bm-theme-shell min-h-screen bg-[#0b1120] text-slate-100 flex flex-col relative"
    >
      <SnowfallOverlay active={activeFestival.hasSnowfall} />

      {/* Top Bar */}
      <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-[#0f172a]/95 backdrop-blur-sm">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 h-16 flex items-center justify-between gap-2 sm:gap-3">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            {activeModule !== 'home' && (
              <button
                type="button"
                onClick={handleBackToHome}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/90 hover:bg-slate-700 px-3 py-1.5 text-xs font-semibold text-white transition shrink-0 cursor-pointer"
                title="Back to Home"
              >
                <ArrowLeft className="w-4 h-4" />
                <span className="hidden sm:inline">Back</span>
              </button>
            )}
            <img
              src="/pwa-192x192.png"
              alt="Business Management"
              className="w-9 h-9 rounded-lg border border-amber-400/40 object-cover shrink-0"
            />
            <div className="min-w-0">
              <span className="block text-sm sm:text-base font-bold tracking-tight text-white truncate">
                Business Management
              </span>
              {activeModule !== 'home' && (
                <span className="block text-[11px] font-medium text-slate-400 capitalize">
                  {activeModule} Workspace
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            {/* Special Day / Religious Theme Selector */}
            <label className="sr-only" htmlFor="festival-theme-select">
              Festival Theme
            </label>
            <select
              id="festival-theme-select"
              value={themeMode}
              onChange={(e) => onChangeThemeMode(e.target.value as FestivalThemeMode)}
              title="Monthly Special Day Theme"
              className="h-8 sm:h-9 max-w-[130px] sm:max-w-[195px] rounded-lg border border-slate-700 bg-slate-800/90 px-2 sm:px-2.5 text-[11px] sm:text-xs font-semibold text-slate-100 outline-none cursor-pointer"
            >
              {FESTIVAL_THEME_SELECT_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>

            <PWAInstallButton />

            {hasLegacyLocalData && (
              <button
                type="button"
                onClick={handleLegacyImport}
                disabled={importingLegacy}
                className="hidden md:inline-flex items-center gap-1.5 rounded-lg border border-indigo-500/40 bg-indigo-500/15 hover:bg-indigo-500/25 px-3 py-1.5 text-xs font-semibold text-indigo-200 transition cursor-pointer disabled:opacity-50"
              >
                <DatabaseBackup className="w-3.5 h-3.5" />
                <span>{importingLegacy ? 'Importing...' : 'Import Local Data'}</span>
              </button>
            )}

            <div className="hidden lg:flex items-center gap-2 rounded-lg bg-slate-800/80 border border-slate-700/80 px-2.5 py-1.5 max-w-[210px]">
              {user?.photoURL ? (
                <img
                  src={user.photoURL}
                  alt={user.displayName || 'Account'}
                  className="w-6 h-6 rounded-full object-cover shrink-0"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <UserCircle2 className="w-5 h-5 text-slate-300 shrink-0" />
              )}
              <div className="min-w-0">
                <div className="text-xs font-semibold text-white truncate">
                  {user?.displayName || 'Google Account'}
                </div>
                <div className="text-[10px] text-slate-400 truncate">{user?.email}</div>
              </div>
            </div>

            <button
              type="button"
              onClick={signOut}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 hover:bg-slate-700 px-2.5 sm:px-3 py-2 text-xs font-semibold text-slate-200 transition cursor-pointer"
              title="Sign Out"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Sign Out</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      {activeModule === 'home' ? (
        <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-8 sm:py-12 flex flex-col justify-center relative z-10">
          <div className="space-y-8">
            {activeFestival.id !== 'standard' && (
              <div
                className={`rounded-2xl border px-4 py-3 flex flex-wrap items-center justify-between gap-3 ${activeFestival.badgeClass}`}
              >
                <div className="flex items-center gap-2.5">
                  {activeFestival.hasSnowfall ? (
                    <Snowflake className="w-4 h-4 shrink-0" />
                  ) : (
                    <Sparkles className="w-4 h-4 shrink-0" />
                  )}
                  <div>
                    <span className="text-xs sm:text-sm font-bold">{activeFestival.title}</span>
                    <span className="text-xs opacity-85 ml-2 hidden sm:inline">
                      — {activeFestival.subtitle}
                    </span>
                  </div>
                </div>
                <span className="text-[11px] font-semibold opacity-90">
                  {activeFestival.religion} Special Theme Active
                </span>
              </div>
            )}

            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div>
                <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
                  Welcome, {user?.displayName || user?.email || 'Business Owner'}
                </h1>
                <p className="text-sm text-slate-400 mt-1">
                  Select a workspace below. All data shown belongs exclusively to your signed-in Google account.
                </p>
              </div>
              {hasLegacyLocalData && (
                <button
                  type="button"
                  onClick={handleLegacyImport}
                  disabled={importingLegacy}
                  className="md:hidden inline-flex items-center justify-center gap-2 rounded-xl border border-indigo-500/40 bg-indigo-500/15 hover:bg-indigo-500/25 px-4 py-2.5 text-xs font-semibold text-indigo-200 transition cursor-pointer disabled:opacity-50"
                >
                  <DatabaseBackup className="w-4 h-4" />
                  <span>{importingLegacy ? 'Importing...' : 'Import Local Browser Data'}</span>
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {/* Product Card */}
              <button
                type="button"
                onClick={() => handleOpenModule('product')}
                className="group text-left rounded-2xl bg-[#141e33]/95 border border-slate-800 hover:border-indigo-500/60 p-6 transition shadow-lg hover:shadow-indigo-500/10 cursor-pointer flex flex-col justify-between gap-6"
              >
                <div className="space-y-4">
                  <div className="w-12 h-12 rounded-xl bg-indigo-500/15 border border-indigo-500/30 flex items-center justify-center text-indigo-400 group-hover:scale-105 transition">
                    <Package className="w-6 h-6" />
                  </div>
                  <div>
                    <h2 className="text-xl font-bold text-white">Product</h2>
                    <p className="text-sm text-slate-400 mt-1">
                      Manage product catalog, categories, companies, units, and Excel bulk imports.
                    </p>
                  </div>
                </div>
                <div className="pt-4 border-t border-slate-800/80 flex items-center justify-between text-xs">
                  <span className="text-slate-400">{products.length} saved products</span>
                  <span className="font-semibold text-indigo-400 group-hover:translate-x-0.5 transition">
                    Open Product →
                  </span>
                </div>
              </button>

              {/* Stock Card */}
              <button
                type="button"
                onClick={() => handleOpenModule('stock')}
                className="group text-left rounded-2xl bg-[#141e33]/95 border border-slate-800 hover:border-emerald-500/60 p-6 transition shadow-lg hover:shadow-emerald-500/10 cursor-pointer flex flex-col justify-between gap-6"
              >
                <div className="space-y-4">
                  <div className="w-12 h-12 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400 group-hover:scale-105 transition">
                    <Boxes className="w-6 h-6" />
                  </div>
                  <div>
                    <h2 className="text-xl font-bold text-white">Stock</h2>
                    <p className="text-sm text-slate-400 mt-1">
                      Track monthly opening, purchases, closing stock, out-of-stock alerts, and Excel reports.
                    </p>
                  </div>
                </div>
                <div className="pt-4 border-t border-slate-800/80 flex items-center justify-between text-xs">
                  <span className="text-slate-400">
                    {openingStockList.length + purchaseStockList.length + closingStockList.length} stock entries
                  </span>
                  <span className="font-semibold text-emerald-400 group-hover:translate-x-0.5 transition">
                    Open Stock →
                  </span>
                </div>
              </button>

              {/* Money Card */}
              <button
                type="button"
                onClick={() => handleOpenModule('money')}
                className="group text-left rounded-2xl bg-[#141e33]/95 border border-slate-800 hover:border-amber-500/60 p-6 transition shadow-lg hover:shadow-amber-500/10 cursor-pointer flex flex-col justify-between gap-6"
              >
                <div className="space-y-4">
                  <div className="w-12 h-12 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-400 group-hover:scale-105 transition">
                    <CircleDollarSign className="w-6 h-6" />
                  </div>
                  <div>
                    <h2 className="text-xl font-bold text-white">Money</h2>
                    <p className="text-sm text-slate-400 mt-1">
                      Record expenses, wholesale & retail sales, stock valuations, net profit, and 9-sheet reports.
                    </p>
                  </div>
                </div>
                <div className="pt-4 border-t border-slate-800/80 flex items-center justify-between text-xs">
                  <span className="text-slate-400">
                    {expenseList.length + salesList.length} ledger entries
                  </span>
                  <span className="font-semibold text-amber-400 group-hover:translate-x-0.5 transition">
                    Open Money →
                  </span>
                </div>
              </button>
            </div>
          </div>
        </main>
      ) : (
        <div className="flex-1 flex flex-col md:flex-row max-w-7xl w-full mx-auto relative z-10">
          {/* Navigation Bar (Back option explicitly placed at the VERY TOP on both mobile and desktop) */}
          <aside className="w-full md:w-64 shrink-0 border-b md:border-b-0 md:border-r border-slate-800/80 bg-[#0f172a]/70">
            <div className="p-3 sm:p-4 flex md:flex-col gap-2 overflow-x-auto no-scrollbar">
              {/* Top Back to Home button inside the bar */}
              <button
                type="button"
                onClick={handleBackToHome}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-800/90 hover:bg-slate-700 px-3.5 py-2.5 text-xs font-bold text-white transition shrink-0 cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4 shrink-0" />
                <span className="whitespace-nowrap">Back to Home</span>
              </button>

              <div className="hidden md:block h-px bg-slate-800 my-1" />

              {activeModule === 'product' &&
                PRODUCT_TABS.map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setProductTab(tab.key)}
                    className={`inline-flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm font-semibold transition shrink-0 cursor-pointer ${
                      productTab === tab.key
                        ? 'bg-indigo-600 text-white shadow-sm'
                        : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
                    }`}
                  >
                    {tab.icon}
                    <span className="whitespace-nowrap">{tab.label}</span>
                  </button>
                ))}

              {activeModule === 'stock' &&
                STOCK_TABS.map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setStockTab(tab.key)}
                    className={`inline-flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm font-semibold transition shrink-0 cursor-pointer ${
                      stockTab === tab.key
                        ? 'bg-emerald-600 text-white shadow-sm'
                        : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
                    }`}
                  >
                    {tab.icon}
                    <span className="whitespace-nowrap">{tab.label}</span>
                  </button>
                ))}

              {activeModule === 'money' &&
                MONEY_TABS.map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setMoneyTab(tab.key)}
                    className={`inline-flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm font-semibold transition shrink-0 cursor-pointer ${
                      moneyTab === tab.key
                        ? 'bg-amber-600 text-white shadow-sm'
                        : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
                    }`}
                  >
                    {tab.icon}
                    <span className="whitespace-nowrap">{tab.label}</span>
                  </button>
                ))}
            </div>
          </aside>

          {/* Module Body */}
          <main className="flex-1 min-w-0 p-4 sm:p-6">
            {loadingData ? (
              <div className="rounded-2xl bg-[#141e33] border border-slate-800 p-8 text-center text-sm text-slate-400">
                Syncing your account data...
              </div>
            ) : (
              <>
                {activeModule === 'product' && <ProductModule activeTab={productTab} onNotify={notify} />}
                {activeModule === 'stock' && <StockModule activeTab={stockTab} onNotify={notify} />}
                {activeModule === 'money' && <MoneyModule activeTab={moneyTab} onNotify={notify} />}
              </>
            )}
          </main>
        </div>
      )}

      <ToastBanner toast={toast} onDismiss={() => setToast(null)} />
      <OfflineIndicator />
    </div>
  );
};

const RootRouter: React.FC = () => {
  const { user, authReady } = useAuth();
  const [themeMode, setThemeMode] = useState<FestivalThemeMode>(() => {
    try {
      const saved = localStorage.getItem(THEME_STORAGE_KEY);
      return (saved as FestivalThemeMode) || 'auto';
    } catch {
      return 'auto';
    }
  });

  const handleChangeThemeMode = (mode: FestivalThemeMode) => {
    setThemeMode(mode);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, mode);
    } catch {
      // ignore storage quota errors
    }
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#0b1120] text-slate-100 flex items-center justify-center p-6">
        <div className="text-center space-y-4">
          <img
            src="/pwa-192x192.png"
            alt="Business Management"
            className="w-16 h-16 rounded-2xl mx-auto border border-amber-400/40 object-cover"
          />
          <p className="text-sm font-medium text-slate-300">Starting Business Management...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    const activeFestival = resolveFestivalTheme(themeMode);
    return (
      <div data-festival-theme={activeFestival.id} className="bm-theme-shell min-h-screen bg-[#0b1120] relative">
        <SnowfallOverlay active={activeFestival.hasSnowfall} />
        <AuthGate />
        <OfflineIndicator />
      </div>
    );
  }

  return <WorkspaceShell themeMode={themeMode} onChangeThemeMode={handleChangeThemeMode} />;
};

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <BusinessDataProvider>
          <RootRouter />
        </BusinessDataProvider>
      </AuthProvider>
    </ErrorBoundary>
  );
}
