import React, { useEffect, useRef } from 'react';
import { RefreshCw, X } from 'lucide-react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { useI18n } from '../i18n';

const UPDATE_CHECK_INTERVAL_MS = 60 * 60 * 1000;

export const PwaUpdateBanner: React.FC = () => {
  const { t } = useI18n();
  const registrationRef = useRef<ServiceWorkerRegistration | null>(null);

  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_swUrl, registration) {
      if (!registration) return;
      registrationRef.current = registration;
    },
    onRegisterError() {
      // Silently degrade when service workers are unavailable (e.g. private browsing).
    },
  });

  useEffect(() => {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;

    const checkForUpdates = () => {
      const reg = registrationRef.current;
      if (!reg || !navigator.onLine) return;
      reg.update().catch(() => {
        // Ignore transient offline errors during background update checks.
      });
    };

    const intervalId = window.setInterval(checkForUpdates, UPDATE_CHECK_INTERVAL_MS);
    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        checkForUpdates();
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, []);

  if (!needRefresh) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-[max(0.75rem,env(safe-area-inset-bottom))] left-1/2 -translate-x-1/2 z-[70] w-[min(calc(100vw-1.5rem),24rem)] px-3.5 py-2.5 rounded-2xl border border-[#ffd700]/40 bg-[#062213]/95 backdrop-blur-md shadow-[0_12px_32px_rgba(0,0,0,0.75)] flex items-center justify-between gap-2.5 animate-fade-in"
    >
      <div className="flex items-center gap-2.5 min-w-0">
        <div className="w-8 h-8 rounded-xl bg-[#ffd700]/15 border border-[#ffd700]/35 text-[#ffd700] flex items-center justify-center shrink-0">
          <RefreshCw className="w-4 h-4" aria-hidden="true" />
        </div>
        <div className="min-w-0">
          <div className="text-xs font-display font-bold text-white leading-tight truncate">
            {t('pwa.update.title')}
          </div>
          <div className="text-[11px] text-emerald-200/80 leading-tight truncate">
            {t('pwa.update.subtitle')}
          </div>
        </div>
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={() => void updateServiceWorker(true)}
          className="tablet-touch-target arcade-btn-gold min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-extrabold cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00f0ff]"
        >
          {t('pwa.update.cta')}
        </button>
        <button
          type="button"
          onClick={() => setNeedRefresh(false)}
          aria-label={t('pwa.update.dismissAria')}
          className="tablet-touch-target w-10 h-10 min-w-[40px] min-h-[40px] rounded-xl bg-white/5 hover:bg-white/15 text-slate-300 hover:text-white flex items-center justify-center cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00f0ff]"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
};
