'use client';

import { useEffect, useState } from 'react';
import { Download, Share, X, Smartphone } from 'lucide-react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const DISMISSED_KEY = 'typerace-install-dismissed';
const FINISHED_ONCE_KEY = 'typerace-race-finished-once';

export default function InstallPrompt() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isIosSafari, setIsIosSafari] = useState(false);
  const [eligible, setEligible] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    const syncState = () => {
      try {
        const wasDismissed = localStorage.getItem(DISMISSED_KEY) === '1';
        const finishedOnce = localStorage.getItem(FINISHED_ONCE_KEY) === '1';
        const isStandalone =
          window.matchMedia('(display-mode: standalone)').matches ||
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          Boolean((window.navigator as any).standalone);

        const ua = window.navigator.userAgent.toLowerCase();
        const isIos = /iphone|ipad|ipod/.test(ua);
        const isSafari = /safari/.test(ua) && !/crios|fxios|edgios/.test(ua);

        setIsIosSafari(isIos && isSafari);
        setDismissed(wasDismissed);
        setEligible(!wasDismissed && finishedOnce && !isStandalone);
      } catch {
        // Ignore storage errors
      }
    };

    const initTimer = setTimeout(syncState, 0);

    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    window.addEventListener('typerace:race-finished', syncState);

    return () => {
      clearTimeout(initTimer);
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('typerace:race-finished', syncState);
    };
  }, []);

  const visible = eligible && !dismissed && (deferredPrompt !== null || isIosSafari);
  if (!visible) return null;

  const handleDismiss = () => {
    setDismissed(true);
    try {
      localStorage.setItem(DISMISSED_KEY, '1');
    } catch {
      // Ignore storage errors
    }
  };

  const handleInstall = async () => {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    const choice = await deferredPrompt.userChoice;
    setDeferredPrompt(null);
    setDismissed(true);
    if (choice.outcome === 'dismissed') {
      handleDismiss();
    }
  };

  return (
    <div
      role="dialog"
      aria-label="Install TypeRace app"
      className="fixed bottom-4 left-4 right-4 sm:left-auto sm:right-6 sm:max-w-sm z-50 rounded-2xl border border-blue-500/40 bg-[#1A1A1A] p-4 shadow-2xl pb-[max(1rem,env(safe-area-inset-bottom))]"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-blue-500/15 text-blue-400 shrink-0">
            <Smartphone className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-white">Install TypeRace</h3>
            {isIosSafari ? (
              <p className="text-xs text-slate-400 mt-0.5 leading-relaxed">
                Tap <Share className="inline w-3.5 h-3.5 text-blue-400 mx-0.5" /> Share, then{' '}
                <strong className="text-slate-200">&ldquo;Add to Home Screen&rdquo;</strong> for
                full-screen play.
              </p>
            ) : (
              <p className="text-xs text-slate-400 mt-0.5">
                Add to your home screen for instant launch and offline solo practice.
              </p>
            )}
          </div>
        </div>
        <button
          type="button"
          onClick={handleDismiss}
          aria-label="Dismiss install prompt"
          className="min-w-[48px] min-h-[48px] -mr-2 -mt-2 flex items-center justify-center text-slate-400 hover:text-white cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {!isIosSafari && deferredPrompt && (
        <div className="mt-3 flex gap-2">
          <button
            type="button"
            onClick={handleInstall}
            className="flex-1 min-h-[48px] px-4 rounded-xl bg-[#3B82F6] hover:bg-blue-600 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <Download className="w-4 h-4" />
            Install TypeRace
          </button>
          <button
            type="button"
            onClick={handleDismiss}
            className="min-h-[48px] px-4 rounded-xl border border-[#2A2A2A] text-slate-300 hover:bg-neutral-800 text-sm font-medium transition-colors cursor-pointer"
          >
            Not now
          </button>
        </div>
      )}
    </div>
  );
}
