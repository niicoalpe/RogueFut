import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { GraduationCap, Play, X } from 'lucide-react';
import { useI18n } from '../i18n';

export interface TutorialWelcomeModalProps {
  isOpen: boolean;
  onAccept: () => void;
  onSkip: () => void;
}

export const TutorialWelcomeModal: React.FC<TutorialWelcomeModalProps> = ({
  isOpen,
  onAccept,
  onSkip,
}) => {
  const { t } = useI18n();

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        event.stopImmediatePropagation();
        onSkip();
      }
    };
    window.addEventListener('keydown', handleKeyDown, { capture: true });
    return () => window.removeEventListener('keydown', handleKeyDown, { capture: true });
  }, [isOpen, onSkip]);

  if (!isOpen || typeof document === 'undefined') {
    return null;
  }

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="tutorial-welcome-title"
      aria-describedby="tutorial-welcome-body"
      className="fixed inset-0 z-[85] flex items-center justify-center p-3 sm:p-5 overlay-safe-padding bg-black/80 backdrop-blur-sm animate-fade-in"
    >
      <div className="relative w-full max-w-sm mland:max-w-md max-h-[92dvh] flex flex-col rounded-3xl border-2 border-[#ffd700]/75 bg-gradient-to-b from-[#0c3b21] via-[#072414] to-[#04160c] text-slate-100 shadow-[0_22px_56px_rgba(0,0,0,0.85)] overflow-hidden overflow-x-hidden">
        {/* Cabecera */}
        <div className="px-4 pt-4 pb-3 mland:py-2.5 flex items-start justify-between gap-2.5 border-b border-white/12 bg-black/35 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-10 h-10 mland:w-9 mland:h-9 rounded-2xl bg-[#ffd700]/15 border border-[#ffd700]/60 text-[#ffd700] flex items-center justify-center shrink-0">
              <GraduationCap className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-mono-tabular font-extrabold uppercase tracking-wider text-[#ffd700] truncate">
                {t('tutorial.welcome.badge')}
              </div>
              <h2
                id="tutorial-welcome-title"
                className="font-display text-lg mland:text-base sm:text-xl font-extrabold text-white leading-tight"
              >
                {t('tutorial.welcome.title')}
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={onSkip}
            aria-label={t('tutorial.skipAria')}
            className="tablet-touch-target w-10 h-10 min-w-[40px] min-h-[40px] rounded-xl bg-slate-900/75 border border-white/15 text-slate-300 hover:text-white flex items-center justify-center shrink-0 cursor-pointer transition-colors"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Cuerpo */}
        <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden px-4 py-3.5 mland:py-2.5">
          <p
            id="tutorial-welcome-body"
            className="text-sm mland:text-xs text-emerald-50/95 leading-relaxed break-words"
          >
            {t('tutorial.welcome.body')}
          </p>
          <p className="mt-2 text-[11px] text-emerald-200/75 leading-snug break-words">
            {t('tutorial.skipNote')}
          </p>
        </div>

        {/* Acciones */}
        <div className="px-4 pb-4 pt-2 mland:py-2.5 flex flex-col sm:flex-row mland:flex-row gap-2 shrink-0 bg-black/25 border-t border-white/10">
          <button
            type="button"
            onClick={onAccept}
            className="tablet-touch-target arcade-btn-emerald flex-1 min-h-[44px] mland:min-h-[40px] px-4 py-2.5 rounded-xl text-sm font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
          >
            <Play className="w-4 h-4 fill-current shrink-0" aria-hidden="true" />
            <span>{t('tutorial.welcome.accept')}</span>
          </button>

          <button
            type="button"
            onClick={onSkip}
            className="tablet-touch-target arcade-btn-slate sm:flex-none min-h-[44px] mland:min-h-[40px] px-4 py-2.5 rounded-xl text-xs font-bold border border-white/15 cursor-pointer whitespace-nowrap"
          >
            {t('tutorial.welcome.skip')}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};
