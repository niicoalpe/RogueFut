import React, { useMemo } from 'react';
import { BarChart3, Flame, Medal, ShieldCheck, Trophy } from 'lucide-react';
import type { DailyUiLang } from '../core/daily';
import { getDivisionTierKey, translate, useI18n } from '../i18n';
import type { DailyCommunityStats } from '../services/backend';

export interface DailyPersonalBestSummary {
  bestMatchesWon: number;
  bestDivisionReached: number;
  bestTotalPeligro: number;
  currentStreak: number;
  bestStreak: number;
}

export interface DailyCommunityStatsCardProps {
  stats: DailyCommunityStats | null;
  loading?: boolean;
  /** Partido (1..16) donde cayó la run actual; 16 representa 16+ (Modo Infinito) */
  playerEndMatch: number;
  personalStats: DailyPersonalBestSummary;
  lang?: DailyUiLang;
}

const BOSS_MATCH_NUMBERS = new Set([3, 7, 11, 15]);

export const DailyCommunityStatsCard: React.FC<DailyCommunityStatsCardProps> = React.memo(
  ({ stats, loading = false, playerEndMatch, personalStats, lang }) => {
    const { lang: i18nLang, formatNumber } = useI18n();
    const activeLang = lang ?? i18nLang;
    const tr = (key: Parameters<typeof translate>[1], params?: Parameters<typeof translate>[2]) =>
      translate(activeLang, key, params);

    const clampedEndMatch = Math.max(1, Math.min(16, Math.round(playerEndMatch || 1)));

    const formatMatchLabel = (m: number, isBoss: boolean) => {
      if (m >= 16) return tr('dailyCommunity.matchLabelInfinite');
      return `${tr('dailyCommunity.matchLabel', { match: m })}${
        isBoss ? tr('dailyCommunity.bossSuffix') : ''
      }`;
    };

    const formatDaysCount = (n: number) =>
      `${formatNumber(n)} ${
        n === 1 ? tr('dailyCommunity.daySingular') : tr('dailyCommunity.dayPlural')
      }`;

    const chartBuckets = useMemo(() => {
      if (!stats || stats.source !== 'community' || stats.deathByMatch.length === 0) {
        return [];
      }
      const pctByMatch = new Map<number, number>();
      let maxBucketMatch = 3;
      for (const b of stats.deathByMatch) {
        const m = Math.max(1, Math.min(16, Math.round(b.match)));
        pctByMatch.set(m, b.pct);
        if (m > maxBucketMatch) maxBucketMatch = m;
      }
      const upperMatch = Math.min(16, Math.max(3, clampedEndMatch, maxBucketMatch));
      const rows: Array<{ match: number; pct: number; isBoss: boolean; isYou: boolean }> = [];
      for (let m = 1; m <= upperMatch; m++) {
        rows.push({
          match: m,
          pct: pctByMatch.get(m) ?? 0,
          isBoss: BOSS_MATCH_NUMBERS.has(m),
          isYou: m === clampedEndMatch,
        });
      }
      return rows;
    }, [stats, clampedEndMatch]);

    if (loading && !stats) {
      return (
        <div
          aria-live="polite"
          className="mt-2.5 rounded-xl bg-black/45 border border-white/12 px-3 py-2.5 text-left text-xs font-mono-tabular text-slate-300 flex items-center gap-2"
        >
          <BarChart3 className="w-4 h-4 text-[#00f0ff] animate-pulse shrink-0" aria-hidden="true" />
          <span>{tr('dailyCommunity.loading')}</span>
        </div>
      );
    }

    const showCommunityChart =
      Boolean(stats) &&
      stats!.source === 'community' &&
      stats!.verifiedRuns >= stats!.minSampleSize &&
      chartBuckets.length > 0;

    if (showCommunityChart && stats) {
      const maxPct = Math.max(10, ...chartBuckets.map((b) => b.pct));
      const communityTitle = tr('dailyCommunity.communityTitle');

      return (
        <div
          aria-label={communityTitle}
          className="mt-2.5 rounded-xl bg-black/50 border border-cyan-400/25 px-3 py-2.5 sm:px-4 text-left space-y-2"
        >
          <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
            <div className="flex items-center gap-1.5 text-xs font-mono-tabular font-bold text-cyan-200">
              <BarChart3 className="w-3.5 h-3.5 text-[#00f0ff] shrink-0" aria-hidden="true" />
              <span>{communityTitle}</span>
              <span className="text-slate-400 font-normal">
                · {tr('dailyCommunity.verifiedRuns', { count: formatNumber(stats.verifiedRuns) })}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-mono-tabular">
              {stats.reachedBossPct !== null && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-400/40 text-emerald-200 font-bold">
                  <ShieldCheck className="w-3 h-3 shrink-0" aria-hidden="true" />
                  <span>{tr('dailyCommunity.reachedBoss', { pct: stats.reachedBossPct })}</span>
                </span>
              )}
              {stats.reachedFinalBossPct !== null && stats.reachedFinalBossPct > 0 && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/15 border border-amber-400/40 text-amber-200 font-bold">
                  <Trophy className="w-3 h-3 shrink-0" aria-hidden="true" />
                  <span>
                    {tr('dailyCommunity.reachedFinalBoss', { pct: stats.reachedFinalBossPct })}
                  </span>
                </span>
              )}
            </div>
          </div>

          {/* Gráfico de barras: distribución de eliminación por partido */}
          <div className="overflow-x-auto no-scrollbar pt-1">
            <div
              className="flex items-end gap-1 sm:gap-1.5 min-w-0 h-[84px] pt-4"
              role="list"
              aria-label={communityTitle}
            >
              {chartBuckets.map((bucket) => {
                const heightPct =
                  bucket.pct > 0 ? Math.max(10, Math.round((bucket.pct / maxPct) * 100)) : 4;
                const roundedPct = Math.round(bucket.pct);
                const tooltip = tr('dailyCommunity.matchTooltip', {
                  label: formatMatchLabel(bucket.match, bucket.isBoss),
                  pct: bucket.pct,
                  youSuffix: bucket.isYou ? tr('dailyCommunity.tooltipYouSuffix') : '',
                });
                const shortLabel =
                  bucket.match >= 16
                    ? '16+'
                    : tr('dailyCommunity.matchShort', { match: bucket.match });

                return (
                  <div
                    key={bucket.match}
                    role="listitem"
                    title={tooltip}
                    aria-label={tooltip}
                    className="flex-1 min-w-[20px] h-full flex flex-col items-center justify-end gap-0.5"
                  >
                    <span
                      className={`text-[9px] sm:text-[10px] font-mono-tabular leading-none tabular-nums ${
                        bucket.isYou
                          ? 'text-[#fde047] font-black'
                          : bucket.pct > 0
                          ? 'text-slate-300'
                          : 'text-slate-500'
                      }`}
                    >
                      {bucket.pct > 0 ? `${roundedPct}%` : '0%'}
                    </span>

                    <div className="w-full flex-1 flex items-end justify-center">
                      <div
                        style={{ height: `${heightPct}%` }}
                        className={`w-full max-w-[26px] rounded-t transition-all ${
                          bucket.isYou
                            ? 'bg-gradient-to-t from-[#ca8a04] via-[#facc15] to-[#fef08a] border border-[#fffbeb]/80 shadow-[0_0_10px_rgba(250,204,21,0.45)]'
                            : bucket.isBoss
                            ? 'bg-gradient-to-t from-rose-700/80 to-rose-400/90 border border-rose-300/40'
                            : 'bg-gradient-to-t from-cyan-800/75 to-cyan-400/80 border border-cyan-300/30'
                        }`}
                      />
                    </div>

                    <div className="flex flex-col items-center leading-none pt-0.5">
                      <span
                        className={`text-[9px] sm:text-[10px] font-mono-tabular tabular-nums ${
                          bucket.isYou
                            ? 'text-[#ffd700] font-black'
                            : bucket.isBoss
                            ? 'text-rose-300 font-bold'
                            : 'text-slate-400'
                        }`}
                      >
                        {bucket.isBoss ? '★' : ''}
                        {shortLabel}
                      </span>
                      {bucket.isYou && (
                        <span className="mt-0.5 px-1 rounded bg-[#ffd700] text-slate-950 font-mono-tabular text-[8px] font-black leading-tight uppercase">
                          {tr('dailyCommunity.youBadge')}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5 border-t border-white/10 text-[11px] font-mono-tabular text-slate-300">
            <span className="text-[#fde047] font-semibold">
              {tr('dailyCommunity.yourEndLine', {
                label: formatMatchLabel(clampedEndMatch, false),
              })}
            </span>
            <span className="text-rose-300/90">{tr('dailyCommunity.bossLegend')}</span>
          </div>
        </div>
      );
    }

    // Fallback privado: modo simulado local o < 30 partidas verificadas
    const subtitle =
      stats?.source === 'insufficient_sample'
        ? tr('dailyCommunity.subtitleBelowMin', {
            verified: formatNumber(stats.verifiedRuns),
            min: formatNumber(stats.minSampleSize),
          })
        : stats?.source === 'local_simulated'
        ? tr('dailyCommunity.subtitleLocal')
        : tr('dailyCommunity.subtitleNoData');

    const personalTitle = tr('dailyCommunity.personalTitle');
    const winUnit =
      personalStats.bestMatchesWon === 1
        ? tr('dailyCommunity.winSingular')
        : tr('dailyCommunity.winPlural');
    const tierLabel = tr(getDivisionTierKey(personalStats.bestDivisionReached));

    return (
      <div
        aria-label={personalTitle}
        className="mt-2.5 rounded-xl bg-black/50 border border-amber-400/25 px-3 py-2.5 sm:px-4 text-left space-y-2"
      >
        <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5">
          <div className="flex items-center gap-1.5 text-xs font-mono-tabular font-bold text-[#ffd700]">
            <Medal className="w-3.5 h-3.5 text-[#ffd700] shrink-0" aria-hidden="true" />
            <span>{personalTitle}</span>
          </div>
          <span className="text-[11px] font-mono-tabular text-slate-300/90">{subtitle}</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5 text-xs font-mono-tabular">
          <div className="rounded-lg bg-black/45 border border-white/10 px-2.5 py-1.5">
            <div className="text-[10px] uppercase tracking-wider text-slate-400">
              {tr('dailyCommunity.bestResultLabel')}
            </div>
            <div className="font-bold text-emerald-200 truncate">
              {tr('dailyCommunity.bestResultValue', {
                wins: formatNumber(personalStats.bestMatchesWon),
                winUnit,
                tier: tierLabel,
                danger: formatNumber(Math.round(personalStats.bestTotalPeligro)),
              })}
            </div>
          </div>

          <div className="rounded-lg bg-black/45 border border-white/10 px-2.5 py-1.5">
            <div className="text-[10px] uppercase tracking-wider text-slate-400">
              {tr('dailyCommunity.currentStreakLabel')}
            </div>
            <div className="font-bold text-amber-200 inline-flex items-center gap-1">
              <Flame className="w-3.5 h-3.5 text-amber-400 shrink-0" aria-hidden="true" />
              <span>{formatDaysCount(personalStats.currentStreak)}</span>
            </div>
          </div>

          <div className="rounded-lg bg-black/45 border border-white/10 px-2.5 py-1.5">
            <div className="text-[10px] uppercase tracking-wider text-slate-400">
              {tr('dailyCommunity.bestStreakLabel')}
            </div>
            <div className="font-bold text-cyan-200 inline-flex items-center gap-1">
              <Trophy className="w-3.5 h-3.5 text-[#00f0ff] shrink-0" aria-hidden="true" />
              <span>{formatDaysCount(personalStats.bestStreak)}</span>
            </div>
          </div>
        </div>
      </div>
    );
  }
);

DailyCommunityStatsCard.displayName = 'DailyCommunityStatsCard';
