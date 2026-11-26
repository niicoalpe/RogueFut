import React from 'react';
import { RotateCw } from 'lucide-react';

export type TabletOverlayLang = 'es' | 'en';

interface TabletPortraitOverlayProps {
  visible: boolean;
  lang: TabletOverlayLang;
}

const TEXTS = {
  es: {
    title: 'Gira la tablet para jugar',
    subtitle: 'RogueFut se juega siempre en horizontal.',
  },
  en: {
    title: 'Rotate your tablet to play',
    subtitle: 'RogueFut is always played in landscape.',
  },
} as const;

/**
 * Aviso a pantalla completa que bloquea la interacción en tablet vertical
 * sin desmontar ni perder el estado de la partida.
 */
export const TabletPortraitOverlay: React.FC<TabletPortraitOverlayProps> = ({
  visible,
  lang,
}) => {
  if (!visible) return null;
  const t = TEXTS[lang];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="tablet-rotate-title"
      className="fixed inset-0 z-[9999] h-[100dvh] w-full bg-[#041b0f]/96 backdrop-blur-md overlay-safe-padding flex flex-col items-center justify-center text-center select-none touch-none"
    >
      <div className="max-w-sm w-full px-6 py-8 rounded-3xl border-2 border-[#ffd700]/55 bg-[#072916]/95 shadow-[0_24px_60px_rgba(0,0,0,0.85)] flex flex-col items-center gap-5">
        <div className="relative flex items-center justify-center w-24 h-24 rounded-2xl bg-black/45 border border-white/15">
          <svg
            viewBox="0 0 64 64"
            className="w-16 h-16 text-[#ffd700] animate-tablet-rotate"
            fill="none"
            aria-hidden="true"
          >
            <rect
              x="18"
              y="8"
              width="28"
              height="48"
              rx="4"
              stroke="currentColor"
              strokeWidth="3"
              fill="rgba(255, 215, 0, 0.08)"
            />
            <circle cx="32" cy="50" r="2" fill="currentColor" />
            <line
              x1="27"
              y1="13"
              x2="37"
              y2="13"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
            />
          </svg>
          <span className="absolute -bottom-2 -right-2 w-8 h-8 rounded-full bg-[#ffd700] text-slate-950 flex items-center justify-center shadow-lg">
            <RotateCw className="w-4 h-4" aria-hidden="true" />
          </span>
        </div>

        <div className="space-y-2">
          <h2
            id="tablet-rotate-title"
            className="font-display text-3xl font-black tracking-wide text-white leading-tight"
          >
            {t.title}
          </h2>
          <p className="text-sm text-emerald-100/85 font-medium leading-snug">
            {t.subtitle}
          </p>
        </div>
      </div>
    </div>
  );
};
