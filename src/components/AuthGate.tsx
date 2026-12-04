import React from 'react';
import { ArrowRight, Boxes, CircleDollarSign, Lock, Package } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { PWAInstallButton } from './PWAInstallButton';

export const AuthGate: React.FC = () => {
  const { signInWithGoogle, authError } = useAuth();

  return (
    <div className="min-h-screen bg-transparent text-slate-100 flex flex-col">
      <header className="w-full border-b border-slate-800/80 bg-[#0f172a]/90 backdrop-blur-sm">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src="/pwa-192x192.png"
              alt="Business Management"
              className="w-9 h-9 rounded-lg border border-amber-400/40 object-cover shrink-0"
            />
            <span className="text-base sm:text-lg font-bold tracking-tight text-white whitespace-nowrap truncate">
              Business Management
            </span>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <PWAInstallButton />
          </div>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-4 py-10">
        <div className="max-w-4xl w-full grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7 space-y-6">
            <div className="flex items-center gap-4">
              <img
                src="/pwa-512x512.png"
                alt="Business Management Logo"
                className="w-20 h-20 rounded-2xl border border-amber-400/40 shadow-lg object-cover shrink-0"
              />
              <div>
                <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-white">
                  Business Management
                </h1>
                <p className="text-sm text-slate-400 mt-1">
                  Product, Stock & Financial Ledger Workspace
                </p>
              </div>
            </div>

            <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-xl">
              Sign in with your Google account to access your private business workspace. Each Google account maintains
              its own isolated products, monthly stock records, sales, expenses, and net profit reports across mobile
              and desktop devices.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="rounded-xl bg-[#141e33] border border-slate-800 p-4 space-y-1.5">
                <Package className="w-5 h-5 text-indigo-400" />
                <h2 className="text-sm font-bold text-white">Product</h2>
                <p className="text-xs text-slate-400">Catalog registry and Excel bulk import</p>
              </div>
              <div className="rounded-xl bg-[#141e33] border border-slate-800 p-4 space-y-1.5">
                <Boxes className="w-5 h-5 text-emerald-400" />
                <h2 className="text-sm font-bold text-white">Stock</h2>
                <p className="text-xs text-slate-400">Monthly opening, purchase, closing & reports</p>
              </div>
              <div className="rounded-xl bg-[#141e33] border border-slate-800 p-4 space-y-1.5">
                <CircleDollarSign className="w-5 h-5 text-amber-400" />
                <h2 className="text-sm font-bold text-white">Money</h2>
                <p className="text-xs text-slate-400">Expenses, sales, valuation & net profit</p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="rounded-2xl bg-[#141e33] border border-slate-700/80 p-6 sm:p-8 shadow-xl space-y-6">
              <div className="space-y-2">
                <div className="inline-flex items-center gap-2 text-xs font-semibold text-indigo-300">
                  <Lock className="w-3.5 h-3.5" />
                  <span>Private Google Account Workspace</span>
                </div>
                <h2 className="text-xl font-bold text-white">Sign in to continue</h2>
                <p className="text-xs text-slate-400">
                  Your data stays strictly separated per Google account and syncs automatically when online.
                </p>
              </div>

              {authError && (
                <div className="rounded-xl bg-rose-950/70 border border-rose-700/70 p-3 text-xs text-rose-200">
                  {authError}
                </div>
              )}

              <button
                type="button"
                onClick={signInWithGoogle}
                className="w-full flex items-center justify-center gap-3 rounded-xl bg-white hover:bg-slate-100 text-slate-900 font-bold text-sm px-5 py-3.5 transition shadow-sm cursor-pointer"
              >
                <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#4285F4"
                    d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                  />
                </svg>
                <span>Continue with Google</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <div className="pt-4 border-t border-slate-800 flex flex-col gap-2">
                <span className="text-xs text-slate-400">Want to install this app on your phone or PC?</span>
                <PWAInstallButton variant="prominent" />
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};
