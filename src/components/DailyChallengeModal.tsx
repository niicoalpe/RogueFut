import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Calendar,
  Check,
  Clock,
  Lock,
  Play,
  Share2,
  ShieldCheck,
  Sparkles,
  Trophy,
  X,
} from 'lucide-react';
import {
  computeDailyCompositeScore,
  DailyUiLang,
  formatCountdownHms,
  formatNextUtcMidnightInLocalTime,
  getMsUntilNextUtcMidnight,
  resolveEffectiveDailyStreak,
} from '../core/daily';
import { RULES_VERSION } from '../core/verification';
import { DailyAttemptRecord, DailyChallengeMeta } from '../core/types';
import { translate, useI18n } from '../i18n';
import { backend, DailyCommunityStats } from '../services/backend';
import { loadDailyStreakState } from '../services/dailyStreak';
import { buildDailySharePayload, shareDailyResult } from '../utils/dailyShare';
import {
  DailyCommunityStatsCard,
  DailyPersonalBestSummary,
} from './DailyCommunityStatsCard';
import { DailyDispatchCard } from './DailyMutatorBanner';

interface DailyChallengeModalProps {
  isOpen: boolean;
  dailyMeta: DailyChallengeMeta;
  lockoutRecord: DailyAttemptRecord | null;
  isCurrentlyInDaily: boolean;
  personalStats?: DailyPersonalBestSummary;
  serverClockOffsetMs?: number;
  lang?: DailyUiLang;
  onStartDaily: () => void;
  onClose: () => void;
}

export const DailyChallengeModal: React.FC<DailyChallengeModalProps> = React.memo(
  ({
    isOpen,
    dailyMeta,
    lockoutRecord,
    isCurrentlyInDaily,
    personalStats,
    serverClockOffsetMs = 0,
    lang,
    onStartDaily,
    onClose,
  }) => {
    const { lang: i18nLang, formatNumber } = useI18n();
    const activeLang = lang ?? i18nLang;
    const tr = (key: Parameters<typeof translate>[1], params?: Parameters<typeof translate>[2]) =>
      translate(activeLang, key, params);

    const [nowMs, setNowMs] = useState<number>(() => Date.now());
    const [communityStats, setCommunityStats] =
      useState<DailyCommunityStats | null>(null);
    const [communityStatsLoading, setCommunityStatsLoading] =
      useState<boolean>(false);
    const [shareFeedback, setShareFeedback] = useState<'idle' | 'copied' | 'shared'>('idle');
    const shareTimerRef = useRef<number | null>(null);

    useEffect(() => {
      if (!isOpen) {
        setShareFeedback('idle');
        if (shareTimerRef.current !== null) {
          window.clearTimeout(shareTimerRef.current);
          shareTimerRef.current = null;
        }
      }
      return () => {
        if (shareTimerRef.current !== null) {
          window.clearTimeout(shareTimerRef.current);
          shareTimerRef.current = null;
        }
      };
    }, [isOpen]);

    useEffect(() => {
      if (!isOpen || !lockoutRecord) return;
      setNowMs(Date.now());
      const id = window.setInterval(() => {
        setNowMs(Date.now());
      }, 1000);
      return () => window.clearInterval(id);
    }, [isOpen, lockoutRecord]);

    useEffect(() => {
      if (!isOpen || !lockoutRecord) {
        setCommunityStats(null);
        setCommunityStatsLoading(false);
        return;
      }

      let cancelled = false;
      setCommunityStatsLoading(true);
      void backend
        .getDailyCommunityStats(dailyMeta.dateKey)
        .then((stats) => {
          if (!cancelled) {
            setCommunityStats(stats);
          }
        })
        .catch(() => {
          if (!cancelled) {
            setCommunityStats(null);
          }
        })
        .finally(() => {
          if (!cancelled) {
            setCommunityStatsLoading(false);
          }
        });

      return () => {
        cancelled = true;
      };
    }, [isOpen, lockoutRecord, dailyMeta.dateKey]);

    const effectivePersonalStats = useMemo<DailyPersonalBestSummary>(() => {
      const recordWins = lockoutRecord?.partidosGanados ?? 0;
      const recordDiv = lockoutRecord
        ? Math.max(1, Math.round((lockoutRecord.divisionesSuperadas ?? 0) + 1))
        : 1;
      const recordPeligro = Math.round(lockoutRecord?.peligroAcumulado ?? 0);

      if (personalStats) {
        return {
          bestMatchesWon: Math.max(personalStats.bestMatchesWon, recordWins),
          bestDivisionReached: Math.max(
            personalStats.bestDivisionReached,
            recordDiv
          ),
          bestTotalPeligro: Math.max(
            personalStats.bestTotalPeligro,
            recordPeligro
          ),
          currentStreak: personalStats.currentStreak,
          bestStreak: personalStats.bestStreak,
        };
      }

      const streak = resolveEffectiveDailyStreak(
        loadDailyStreakState(),
        dailyMeta.dateKey
      );
      return {
        bestMatchesWon: recordWins,
        bestDivisionReached: recordDiv,
        bestTotalPeligro: recordPeligro,
        currentStreak: streak.currentStreak,
        bestStreak: streak.bestStreak,
      };
    }, [personalStats, lockoutRecord, dailyMeta.dateKey]);

    if (!isOpen) return null;

    const locked = Boolean(lockoutRecord);
    const lockedScore = lockoutRecord
      ? computeDailyCompositeScore({
          matchesWon: lockoutRecord.partidosGanados,
          divisionsCleared: lockoutRecord.divisionesSuperadas,
          totalPeligro: lockoutRecord.peligroAcumulado,
        })
      : 0;

    const adjustedNowMs = nowMs + serverClockOffsetMs;
    const msLeft = getMsUntilNextUtcMidnight(adjustedNowMs);
    const countdownStr = formatCountdownHms(msLeft);
    const localResetStr = formatNextUtcMidnightInLocalTime(adjustedNowMs, activeLang);

    const handleShareDaily = async () => {
      if (!lockoutRecord) return;
      const payload = buildDailySharePayload({
        dateKey: lockoutRecord.dateKey || dailyMeta.dateKey,
        modifierId: dailyMeta.modifierId,
        matchesWon: lockoutRecord.partidosGanados,
        divisionsCleared: lockoutRecord.divisionesSuperadas,
        formattedTotalPeligro: formatNumber(Math.round(lockoutRecord.peligroAcumulado)),
        currentStreak: effectivePersonalStats.currentStreak,
        lang: activeLang,
      });

      const outcome = await shareDailyResult(payload);
      if (outcome === 'copied' || outcome === 'shared') {
        setShareFeedback(outcome);
        if (shareTimerRef.current !== null) {
          window.clearTimeout(shareTimerRef.current);
        }
        shareTimerRef.current = window.setTimeout(() => {
          setShareFeedback('idle');
          shareTimerRef.current = null;
        }, 2200);
      }
    };

    return (
      <div
        onClick={onClose}
        role="dialog"
        aria-modal="true"
        aria-labelledby="daily-challenge-title"
        className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-2.5 sm:p-5 overlay-safe-padding"
      >
        <div
          onClick={(e) => e.stopPropagation()}
          className="gpu-layer w-full max-w-xl mland:max-w-2xl max-h-[92dvh] flex flex-col rounded-3xl border-4 border-[#ffd700] bg-[#081d13] text-slate-100 overflow-hidden shadow-[0_18px_40px_rgba(0,0,0,0.85)] animate-goal-banner"
        >
          {/* Cabecera */}
          <header className="px-3.5 py-3 sm:px-5 sm:py-4 mland:px-4 mland:py-2 bg-gradient-to-r from-[#1e1b4b] via-[#312e81] to-[#1e1b4b] border-b-2 border-[#ffd700]/60 flex items-center justify-between gap-2.5 sm:gap-3 shrink-0">
            <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
              <div className="w-9 h-9 sm:w-11 sm:h-11 mland:w-9 mland:h-9 rounded-xl bg-gradient-to-b from-[#fde047] to-[#eab308] text-slate-950 flex items-center justify-center border-2 border-white shrink-0">
                <Calendar className="w-5 h-5 sm:w-6 sm:h-6 mland:w-5 mland:h-5" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <div className="text-[11px] font-mono-tabular font-black uppercase tracking-wider text-[#00f0ff] truncate">
                  {tr('dailyModal.seedPrefix')} · {dailyMeta.dailySeed} ·{' '}
                  {tr('dailyModal.rulesPrefix')} v{RULES_VERSION}
                </div>
                <h2
                  id="daily-challenge-title"
                  className="font-display text-xl sm:text-3xl mland:text-xl font-black text-white leading-none mt-0.5"
                >
                  {tr('dailyModal.headerTitle')}
                </h2>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label={tr('dailyModal.closeAria')}
              className="tablet-touch-target min-w-[40px] min-h-[40px] p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/15 cursor-pointer shrink-0 flex items-center justify-center"
            >
              <X className="w-5 h-5" aria-hidden="true" />
            </button>
          </header>

          <div className="flex-1 min-h-0 p-3.5 sm:p-6 mland:p-3 space-y-3 sm:space-y-4 mland:space-y-2.5 overflow-y-auto">
            {/* El Despacho del Día + Insignia Ominosa */}
            <div data-tutorial="daily-mutator">
              <DailyDispatchCard dailyMeta={dailyMeta} lang={activeLang} variant="full" />
            </div>

            {/* Reglas Oficiales del Reto */}
            <div
              data-tutorial="daily-rules"
              className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3 mland:gap-2"
            >
              <div className="rounded-xl bg-black/45 border border-indigo-400/45 p-3 sm:p-3.5 mland:p-2.5 flex items-start gap-2.5">
                <Lock
                  className="w-4 h-4 sm:w-5 sm:h-5 text-[#a5b4fc] shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <div>
                  <div className="text-xs font-extrabold uppercase tracking-wide text-indigo-200">
                    {tr('dailyModal.ruleDistinctionTitle')}
                  </div>
                  <p className="text-xs text-slate-300 mt-0.5 leading-snug">
                    {tr('dailyModal.ruleDistinctionDesc')}
                  </p>
                </div>
              </div>

              <div className="rounded-xl bg-black/45 border border-[#00f0ff]/45 p-3 sm:p-3.5 mland:p-2.5 flex items-start gap-2.5">
                <Trophy
                  className="w-4 h-4 sm:w-5 sm:h-5 text-[#ffd700] shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <div>
                  <div className="text-xs font-extrabold uppercase tracking-wide text-[#00f0ff]">
                    {tr('dailyModal.rankingMetricTitle')}
                  </div>
                  <p className="text-xs text-slate-300 mt-0.5 leading-snug">
                    {tr('dailyModal.rankingMetricDesc')}
                  </p>
                </div>
              </div>
            </div>

            <div className="rounded-xl bg-emerald-950/55 border border-emerald-400/35 px-3 sm:px-3.5 py-2 sm:py-2.5 mland:py-1.5 flex items-center gap-2 text-xs text-emerald-100">
              <Sparkles className="w-4 h-4 text-[#34d399] shrink-0" aria-hidden="true" />
              <span>{tr('dailyModal.sharedSquadLine', { date: dailyMeta.dateKey })}</span>
            </div>

            {/* Estado Bloqueado (Ya completado hoy) */}
            {locked && lockoutRecord && (
              <div className="rounded-2xl border-2 border-slate-500/70 bg-slate-950/90 p-3 sm:p-4 mland:p-2.5 space-y-2.5 sm:space-y-3 mland:space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="inline-flex items-center gap-1.5 sm:gap-2 text-[11px] sm:text-xs font-mono-tabular font-black uppercase tracking-wider text-[#ffd700]">
                    <Lock className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" aria-hidden="true" />
                    <span>
                      {tr('dailyModal.completedTitle', { date: lockoutRecord.dateKey })}
                    </span>
                  </div>
                  {lockoutRecord.verified ? (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-500/20 border border-[#34d399] text-[#34d399] text-[11px] font-mono-tabular font-black">
                      <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                      {tr('dailyModal.verifiedTag')}
                    </span>
                  ) : (
                    <span className="px-2 py-0.5 rounded bg-rose-500/20 border border-rose-400 text-rose-200 text-[11px] font-mono-tabular font-black">
                      {tr('dailyModal.invalidTag')}
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-3 gap-1.5 sm:gap-2 text-center">
                  <div className="p-2 rounded-lg bg-black/50 border border-white/10">
                    <div className="text-[11px] text-slate-400">
                      {tr('dailyModal.winsDivLabel')}
                    </div>
                    <div className="font-display text-lg sm:text-xl font-bold text-[#34d399] tabular-nums">
                      {tr('dailyModal.winsDivValue', {
                        wins: lockoutRecord.partidosGanados,
                        divs: lockoutRecord.divisionesSuperadas,
                      })}
                    </div>
                  </div>
                  <div className="p-2 rounded-lg bg-black/50 border border-white/10">
                    <div className="text-[11px] text-slate-400">
                      {tr('dailyModal.totalDangerLabel')}
                    </div>
                    <div className="font-display text-lg sm:text-xl font-bold text-[#00f0ff] tabular-nums">
                      {formatNumber(Math.round(lockoutRecord.peligroAcumulado))}
                    </div>
                  </div>
                  <div className="p-2 rounded-lg bg-black/50 border border-white/10">
                    <div className="text-[11px] text-slate-400">
                      {tr('dailyModal.pointsLabel')}
                    </div>
                    <div className="font-display text-lg sm:text-xl font-bold text-[#ffd700] tabular-nums">
                      {formatNumber(lockedScore)}
                    </div>
                  </div>
                </div>

                <div className="text-[11px] font-mono-tabular text-slate-300 bg-black/50 rounded-lg px-2.5 py-2 border border-white/10 truncate">
                  Hash SHA-256: <strong className="text-[#00f0ff]">{lockoutRecord.hashCriptografico}</strong>
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5 text-xs text-slate-300">
                  <p>{tr('dailyModal.lockedHint')}</p>
                  <span className="inline-flex items-center gap-1.5 font-mono-tabular tabular-nums text-[11px] font-bold text-[#00f0ff] shrink-0">
                    <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>
                      {tr('dailyModal.nextChallengeLabel')}{' '}
                      <strong className="text-white">{countdownStr}</strong> ({localResetStr}{' '}
                      {tr('dailyModal.localSuffix')})
                    </span>
                  </span>
                </div>

                <DailyCommunityStatsCard
                  stats={communityStats}
                  loading={communityStatsLoading}
                  playerEndMatch={Math.min(
                    16,
                    Math.max(1, Math.round((lockoutRecord.partidosGanados ?? 0) + 1))
                  )}
                  personalStats={effectivePersonalStats}
                  lang={activeLang}
                />
              </div>
            )}
          </div>

          {/* Pie fijo con acción principal siempre visible */}
          <footer
            data-tutorial="daily-start"
            className="px-3.5 py-2.5 sm:px-6 sm:py-3.5 mland:px-4 mland:py-2 bg-black/45 border-t border-white/15 shrink-0"
          >
            {locked && lockoutRecord ? (
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <button
                  type="button"
                  onClick={() => void handleShareDaily()}
                  aria-label={tr('dailyShare.btnShareAria')}
                  className={`tablet-touch-target min-h-[42px] flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 px-4 py-2 text-xs sm:text-sm font-extrabold rounded-xl border-2 border-b-4 cursor-pointer whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-[#ffd700] ${
                    shareFeedback !== 'idle'
                      ? 'border-[#34d399] border-b-[#059669] bg-gradient-to-b from-[#065f46] to-[#064e3b] text-emerald-100'
                      : 'border-[#ffd700]/80 border-b-[#ca8a04] bg-gradient-to-b from-[#312e81] to-[#1e1b4b] hover:from-[#3730a3] hover:to-[#1e1b4b] text-white shadow-[0_4px_14px_rgba(255,215,0,0.18)]'
                  }`}
                >
                  {shareFeedback !== 'idle' ? (
                    <Check className="w-4 h-4 text-[#34d399] shrink-0" aria-hidden="true" />
                  ) : (
                    <Share2 className="w-4 h-4 text-[#ffd700] shrink-0" aria-hidden="true" />
                  )}
                  <span>
                    {shareFeedback === 'copied'
                      ? tr('dailyShare.btnCopied')
                      : shareFeedback === 'shared'
                      ? tr('dailyShare.btnShared')
                      : tr('dailyShare.btnShare')}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="tablet-touch-target min-h-[42px] arcade-btn-slate px-4 py-2 text-xs font-bold rounded-xl cursor-pointer shrink-0"
                >
                  {tr('dailyModal.closeBtn')}
                </button>
              </div>
            ) : isCurrentlyInDaily ? (
              <div className="flex flex-wrap items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={onClose}
                  className="tablet-touch-target min-h-[42px] arcade-btn-emerald inline-flex items-center gap-2 px-4 sm:px-5 py-2 text-xs sm:text-sm font-black rounded-xl cursor-pointer"
                >
                  <Play className="w-4 h-4 fill-current" aria-hidden="true" />
                  {tr('dailyModal.continueBtn')}
                </button>
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-2.5 sm:gap-3">
                <button
                  type="button"
                  onClick={onClose}
                  className="tablet-touch-target min-h-[42px] arcade-btn-slate px-3.5 sm:px-4 py-2 text-xs font-bold rounded-xl cursor-pointer"
                >
                  {tr('dailyModal.backBtn')}
                </button>
                <button
                  type="button"
                  onClick={onStartDaily}
                  className="tablet-touch-target min-h-[42px] arcade-btn-gold animate-cta-pulse inline-flex items-center justify-center gap-1.5 sm:gap-2 px-4 sm:px-6 py-2 text-xs sm:text-base mland:text-sm font-black rounded-xl cursor-pointer flex-1 sm:flex-initial"
                >
                  <Calendar className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{tr('dailyModal.startBtn')}</span>
                </button>
              </div>
            )}
          </footer>
        </div>
      </div>
    );
  }
);
DailyChallengeModal.displayName = 'DailyChallengeModal';
