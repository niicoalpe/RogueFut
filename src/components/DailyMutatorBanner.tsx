import React from 'react';
import { Newspaper, Skull } from 'lucide-react';
import {
  DailyUiLang,
  getDailyModifierTexts,
  pickLocalizedText,
} from '../core/daily';
import {
  DailyChallengeMeta,
  DailyModifierId,
  LocalizedText,
} from '../core/types';

export const DAILY_DISPATCH_TEXTS: {
  masthead: LocalizedText;
  editionLabel: LocalizedText;
  activeMutatorAria: LocalizedText;
  rulePrefix: LocalizedText;
  utcSuffix: LocalizedText;
} = {
  masthead: {
    es: 'EL DESPACHO DEL DÍA',
    en: 'THE DAILY DISPATCH',
  },
  editionLabel: {
    es: 'PRENSA CANALLA · REGLA ACTIVA',
    en: 'BACK-PAGE PRESS · ACTIVE RULE',
  },
  activeMutatorAria: {
    es: 'Mutador activo',
    en: 'Active mutator',
  },
  rulePrefix: {
    es: 'Regla',
    en: 'Rule',
  },
  utcSuffix: {
    es: 'UTC',
    en: 'UTC',
  },
};

interface DailyMutatorBadgeProps {
  modifierId: DailyModifierId;
  lang?: DailyUiLang;
  size?: 'sm' | 'md';
  className?: string;
}

/**
 * Insignia ominosa para destacar el mutador diario activo.
 */
export const DailyMutatorBadge: React.FC<DailyMutatorBadgeProps> = React.memo(
  ({ modifierId, lang = 'es', size = 'sm', className = '' }) => {
    const localized = getDailyModifierTexts(modifierId, lang);
    const ariaPrefix = pickLocalizedText(
      DAILY_DISPATCH_TEXTS.activeMutatorAria,
      lang
    );

    const sizeClasses =
      size === 'md'
        ? 'px-2.5 py-1 text-xs gap-1.5 rounded-lg'
        : 'px-2 py-0.5 text-[11px] gap-1 rounded-md';

    return (
      <span
        title={`${localized.title}: ${localized.description}`}
        aria-label={`${ariaPrefix}: ${localized.title}`}
        className={`inline-flex items-center font-mono-tabular font-black uppercase tracking-wide text-amber-200 bg-gradient-to-r from-[#1c060b] via-[#450a18] to-[#190509] border border-rose-500/80 shadow-[0_0_14px_rgba(225,29,72,0.38),inset_0_1px_0_rgba(255,255,255,0.08)] leading-tight shrink-0 ${sizeClasses} ${className}`}
      >
        <Skull
          className={
            size === 'md'
              ? 'w-3.5 h-3.5 text-rose-400 drop-shadow-[0_0_6px_rgba(244,63,94,0.8)] shrink-0'
              : 'w-3 h-3 text-rose-400 drop-shadow-[0_0_5px_rgba(244,63,94,0.8)] shrink-0'
          }
          aria-hidden="true"
        />
        <span className="truncate">{localized.title}</span>
      </span>
    );
  }
);
DailyMutatorBadge.displayName = 'DailyMutatorBadge';

interface DailyDispatchCardProps {
  dailyMeta: DailyChallengeMeta;
  lang?: DailyUiLang;
  variant?: 'full' | 'compact';
  className?: string;
}

/**
 * "El Despacho del Día": recorte de prensa canalla con el titular y la regla activa
 * del Reto Diario, reutilizable en el modal del reto y en el prepartido.
 */
export const DailyDispatchCard: React.FC<DailyDispatchCardProps> = React.memo(
  ({ dailyMeta, lang = 'es', variant = 'full', className = '' }) => {
    const localized = getDailyModifierTexts(dailyMeta.modifierId, lang);
    const headline = localized.headline ?? localized.title;
    const masthead = pickLocalizedText(DAILY_DISPATCH_TEXTS.masthead, lang);
    const editionLabel = pickLocalizedText(
      DAILY_DISPATCH_TEXTS.editionLabel,
      lang
    );
    const quotedHeadline = lang === 'en' ? `"${headline}"` : `«${headline}»`;

    if (variant === 'compact') {
      return (
        <section
          aria-label={masthead}
          title={`${masthead} · ${localized.title}: ${localized.description}`}
          className={`rounded-xl border border-rose-500/55 bg-gradient-to-r from-[#1b080d]/95 via-[#2a120a]/95 to-[#16070b]/95 px-2.5 py-1.5 shadow-[0_4px_14px_rgba(0,0,0,0.45)] flex flex-col gap-1 min-w-0 ${className}`}
        >
          <div className="flex items-center justify-between gap-2 min-w-0">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-mono-tabular font-black uppercase tracking-wider text-amber-300 min-w-0">
              <Newspaper className="w-3.5 h-3.5 text-rose-400 shrink-0" aria-hidden="true" />
              <span className="truncate">{masthead}</span>
            </div>
            <DailyMutatorBadge
              modifierId={dailyMeta.modifierId}
              lang={lang}
              size="sm"
            />
          </div>
          <div className="flex items-baseline justify-between gap-2 min-w-0">
            <p className="font-display text-xs sm:text-sm font-black uppercase tracking-wide text-amber-50 leading-tight truncate">
              {quotedHeadline}
            </p>
            <span className="hidden sm:inline font-mono-tabular text-[11px] text-amber-200/80 truncate max-w-[46%] shrink-0">
              {localized.description}
            </span>
          </div>
        </section>
      );
    }

    return (
      <section
        aria-label={masthead}
        className={`rounded-2xl border-2 border-rose-500/70 bg-gradient-to-br from-[#1f070e] via-[#2b1307] to-[#13060a] p-3 sm:p-4 mland:p-2.5 space-y-2 shadow-[0_8px_24px_rgba(127,29,29,0.35),inset_0_1px_0_rgba(255,215,0,0.12)] ${className}`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2 pb-1.5 border-b border-amber-400/25">
          <div className="flex items-center gap-1.5 min-w-0">
            <Newspaper className="w-4 h-4 text-rose-400 shrink-0" aria-hidden="true" />
            <div className="min-w-0">
              <div className="text-[11px] font-mono-tabular font-black uppercase tracking-widest text-amber-300 leading-none truncate">
                {masthead}
              </div>
              <div className="text-[11px] font-mono-tabular font-bold uppercase tracking-wider text-rose-200/80 leading-tight truncate mt-0.5">
                {editionLabel} · {dailyMeta.dateKey} {pickLocalizedText(DAILY_DISPATCH_TEXTS.utcSuffix, lang)}
              </div>
            </div>
          </div>

          <DailyMutatorBadge
            modifierId={dailyMeta.modifierId}
            lang={lang}
            size="md"
          />
        </div>

        <div className="space-y-1">
          <div className="font-display text-lg sm:text-2xl mland:text-base font-black uppercase tracking-wide text-amber-50 leading-tight drop-shadow-[0_2px_6px_rgba(0,0,0,0.65)]">
            {quotedHeadline}
          </div>
          <p className="text-xs sm:text-sm mland:text-xs text-amber-100/95 leading-snug">
            {localized.description}
          </p>
        </div>
      </section>
    );
  }
);
DailyDispatchCard.displayName = 'DailyDispatchCard';
