import React, { useEffect, useState } from 'react';
import { Check, Copy, Download, ExternalLink, Laptop, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'header' | 'prominent';
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ variant = 'header' }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);
  const [copied, setCopied] = useState(false);
  const [isInIframe, setIsInIframe] = useState(false);

  useEffect(() => {
    try {
      setIsInIframe(window.self !== window.top);
    } catch {
      setIsInIframe(true);
    }
  }, []);

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      const accepted = await install();
      if (!accepted) return;
    } else {
      setShowGuide(true);
    }
  };

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const currentUrl = typeof window !== 'undefined' ? window.location.href : '/';

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className={
          variant === 'prominent'
            ? 'inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 px-5 py-3 text-sm font-semibold text-white transition whitespace-nowrap shrink-0 cursor-pointer'
            : 'inline-flex items-center gap-2 rounded-lg bg-emerald-600/90 hover:bg-emerald-500 px-3.5 py-2 text-xs font-semibold text-white transition whitespace-nowrap shrink-0 cursor-pointer'
        }
      >
        <Download className="w-4 h-4 shrink-0" />
        <span>{isInstallable ? 'Install App' : isInIframe ? 'Download / Install' : 'Install App'}</span>
      </button>

      {showGuide && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-2xl bg-[#141e33] border border-slate-700 p-6 shadow-2xl space-y-5">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-3">
                <img
                  src="/pwa-192x192.png"
                  alt="Business Management"
                  className="w-12 h-12 rounded-xl border border-amber-400/40 object-cover"
                />
                <div>
                  <h3 className="text-lg font-bold text-white">Install Business Management</h3>
                  <p className="text-xs text-slate-400">Available for Mobile & Desktop</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition cursor-pointer"
                aria-label="Close install guide"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {isInIframe && (
              <div className="rounded-xl bg-amber-950/50 border border-amber-500/40 p-4 space-y-3 text-xs text-amber-100">
                <p className="font-semibold text-amber-300">
                  Preview Frame Detected
                </p>
                <p className="leading-relaxed text-amber-100/90">
                  Browsers block direct app installation inside embedded preview frames. Open the website directly in a
                  new browser tab (Chrome, Edge, or Safari), then tap <strong>Install App</strong> for one-click download.
                </p>
                <a
                  href={currentUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 px-4 py-2.5 text-xs font-bold text-white transition"
                >
                  <ExternalLink className="w-4 h-4" />
                  <span>Open Website in New Tab to Install</span>
                </a>
              </div>
            )}

            {isIOS ? (
              <div className="rounded-xl bg-[#0f172a] border border-slate-700/80 p-4 space-y-2 text-sm text-slate-300">
                <div className="flex items-center gap-2 font-semibold text-white">
                  <Smartphone className="w-4 h-4 text-emerald-400" />
                  <span>Install on iPhone / iPad (Safari)</span>
                </div>
                <ol className="list-decimal list-inside space-y-1.5 text-xs text-slate-300">
                  <li>Open the website link in <strong>Safari</strong> (not inside preview).</li>
                  <li>Tap the <strong>Share</strong> icon in the Safari toolbar.</li>
                  <li>Scroll down and tap <strong>Add to Home Screen</strong>.</li>
                  <li>Tap <strong>Add</strong> to install Business Management on your home screen.</li>
                </ol>
              </div>
            ) : (
              <div className="space-y-3 text-xs text-slate-300">
                <div className="rounded-xl bg-[#0f172a] border border-slate-700/80 p-4 space-y-1.5">
                  <div className="flex items-center gap-2 font-semibold text-white text-sm">
                    <Smartphone className="w-4 h-4 text-emerald-400" />
                    <span>Android (Chrome / Edge)</span>
                  </div>
                  <p>
                    Open the website in Chrome, tap <strong>Install App</strong> or open the browser menu (<strong>⋮</strong>) and tap <strong>Install app</strong> / <strong>Add to Home screen</strong>.
                  </p>
                </div>
                <div className="rounded-xl bg-[#0f172a] border border-slate-700/80 p-4 space-y-1.5">
                  <div className="flex items-center gap-2 font-semibold text-white text-sm">
                    <Laptop className="w-4 h-4 text-indigo-400" />
                    <span>Desktop (Windows / Mac / Linux)</span>
                  </div>
                  <p>
                    In a standalone Chrome or Edge tab, click <strong>Install App</strong> or the <strong>Install icon</strong> in the right side of the address bar.
                  </p>
                </div>
              </div>
            )}

            <div className="flex items-center gap-3 pt-1">
              <button
                type="button"
                onClick={handleCopyUrl}
                className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl border border-slate-600 bg-slate-800 hover:bg-slate-700 px-4 py-2.5 text-xs font-semibold text-white transition cursor-pointer"
              >
                {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                <span>{copied ? 'Link Copied' : 'Copy Website Link'}</span>
              </button>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-xs font-semibold text-white transition cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
