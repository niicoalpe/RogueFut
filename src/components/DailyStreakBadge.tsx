import React from 'react';
import {
  DailyUiLang,
  getNextDailyStreakMilestone,
} from '../core/daily';
import { translate, useI18n } from '../i18n';

export interface DailyStreakBadgeProps {
  variant: 'menu' | 'summary';
  currentStreak: number;
  bestStreak: number;
  didGrow?: boolean;
  newlyReachedMilestone?: number | null;
  lang?: DailyUiLang;
}

export const DailyStreakBadge: React.FC<DailyStreakBadgeProps> = React.memo(
  ({
    variant,
    currentStreak,
    bestStreak,
    didGrow = false,
    newlyReachedMilestone = null,
    lang,
  }) => {
    const { lang: i18nLang, formatNumber } = useI18n();
    const activeLang = lang ?? i18nLang;
    const tr = (key: Parameters<typeof translate>[1], params?: Parameters<typeof translate>[2]) =>
      translate(activeLang, key, params);

    const nextMilestone = getNextDailyStreakMilestone(currentStreak);
    const unit =
      currentStreak === 1
        ? tr('dailyStreak.daySingular')
        : tr('dailyStreak.dayPlural');
    const tooltipBase = tr('dailyStreak.tooltipBase', {
      streak: formatNumber(currentStreak),
      unit,
      best: formatNumber(bestStreak),
    });
    const tooltip =
      nextMilestone !== null
        ? `${tooltipBase}${tr('dailyStreak.tooltipNextMilestone', {
            days: formatNumber(nextMilestone),
          })}`
        : tooltipBase;

    if (variant === 'menu') {
      const isActive = currentStreak > 0;
      return (
        <span
          title={tooltip}
          aria-label={tooltip}
          className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full border text-[10px] leading-none font-mono-tabular font-bold shrink-0 whitespace-nowrap select-none transition-colors ${
            isActive
              ? 'border-amber-400/60 bg-amber-500/15 text-amber-200 shadow-[0_0_12px_rgba(245,158,11,0.22)]'
              : 'border-white/15 bg-black/40 text-slate-300/80'
          }`}
        >
          <span aria-hidden="true" className="leading-none">
            🔥
          </span>
          <span className="leading-none">{formatNumber(currentStreak)}</span>
        </span>
      );
    }

    const statusMessage = didGrow
      ? currentStreak <= 1
        ? tr('dailyStreak.summaryGrewFirst')
        : tr('dailyStreak.summaryGrewNext')
      : tr('dailyStreak.summaryKept');

    return (
      <div
        title={tooltip}
        aria-label={tooltip}
        className="inline-flex flex-wrap items-center gap-1.5 text-[11px] sm:text-xs font-mono-tabular"
      >
        <span
          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border font-bold ${
            didGrow
              ? 'border-amber-400/60 bg-amber-500/20 text-amber-200'
              : 'border-white/20 bg-black/35 text-amber-100/90'
          }`}
        >
          <span aria-hidden="true">🔥</span>
          <span>
            {formatNumber(currentStreak)} {unit}
          </span>
        </span>
        <span
          className={
            didGrow ? 'text-amber-300 font-semibold' : 'text-indigo-200/80'
          }
        >
          {statusMessage}
        </span>
        {newlyReachedMilestone !== null && (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full border border-[#ffd700]/65 bg-[#ffd700]/15 text-[#ffd700] font-bold">
            <span aria-hidden="true">🏅</span>
            <span>
              {tr('dailyStreak.milestoneBadge', {
                days: formatNumber(newlyReachedMilestone),
              })}
            </span>
          </span>
        )}
      </div>
    );
  }
);

DailyStreakBadge.displayName = 'DailyStreakBadge';
