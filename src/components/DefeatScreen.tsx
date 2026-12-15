import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  BookOpen,
  ChevronRight,
  Home,
  RotateCcw,
} from 'lucide-react';
import {
  getMatchesInDivision,
  getPerkDiscoveryStats,
  hashSeed,
  resolveRivalTheme,
} from '../core';
import { RunState } from '../core/types';
import {
  getDivisionNameKey,
  getDivisionTierKey,
  translate,
  TranslationKey,
  useI18n,
} from '../i18n';
import { playHeartCrackFx } from '../utils/audio';
import { RivalCrest } from './RivalCrest';

export type DefeatLang = 'es' | 'en';
export type DefeatHeadlineCause = 'goals' | 'goldenGoal' | 'closeCall';

const DEFEAT_HEADLINE_KEYS: Record<
  DefeatHeadlineCause,
  readonly [TranslationKey, TranslationKey, TranslationKey]
> = {
  goals: [
    'defeat.headline.goals.0',
    'defeat.headline.goals.1',
    'defeat.headline.goals.2',
  ],
  goldenGoal: [
    'defeat.headline.goldenGoal.0',
    'defeat.headline.goldenGoal.1',
    'defeat.headline.goldenGoal.2',
  ],
  closeCall: [
    'defeat.headline.closeCall.0',
    'defeat.headline.closeCall.1',
    'defeat.headline.closeCall.2',
  ],
};

export interface DefeatContextInfo {
  isAbandoned: boolean;
  isExtraTimeDefeat: boolean;
  hasCloseCall: boolean;
  headlineCause: DefeatHeadlineCause;
  headline: string;
  causeText: string;
  causeTitle: string;
  diagnosisText: string;
}

export function resolveDefeatDiagnosis(
  run: RunState,
  lang: DefeatLang = 'es'
): string {
  if (run.abandoned) {
    return '';
  }
  const { matchState, opponent } = run;
  const history = matchState.history ?? [];

  if (opponent.bossModifier === 'PETRODOLARES_MIN_X2') {
    const blockedMult = history.some(
      (rec) =>
        rec.calculation.cardContributions.some((c) => c.blockedMultByBossModifier) ||
        rec.calculation.perkSteps.some((p) => p.blockedByBossModifier) ||
        (rec.calculation.pokerCombos ?? []).some(
          (c) => c.multFactor > 1 && c.multFactor < 2.0
        )
    );
    if (blockedMult) {
      return translate(lang, 'defeat.diagnosis.petrodolares');
    }
  }

  if (opponent.bossModifier === 'BARRO_FISICO_60') {
    const blockedCards = history.some((rec) =>
      rec.calculation.cardContributions.some((c) => c.blockedByBossModifier)
    );
    if (blockedCards) {
      return translate(lang, 'defeat.diagnosis.barro');
    }
  }

  const lastChance = history.length > 0 ? history[history.length - 1] : null;
  if (lastChance?.isExtraTime && lastChance.duel.outcome !== 'GOL') {
    const missing = Math.max(
      1,
      Math.round(lastChance.duel.barraEfectiva - lastChance.duel.peligro)
    );
    return translate(lang, 'defeat.diagnosis.goldenGoal', { missing });
  }

  if (history.length > 0) {
    const maxMult = history.reduce(
      (max, rec) => Math.max(max, rec.calculation.finalMult ?? 1),
      1
    );
    if (maxMult < 2.0) {
      return translate(lang, 'defeat.diagnosis.lowMult', {
        mult: maxMult.toFixed(2).replace(/\.?0+$/, ''),
      });
    }

    if (lastChance && lastChance.duel.outcome !== 'GOL') {
      const missing = Math.max(
        1,
        Math.round(lastChance.duel.barraEfectiva - lastChance.duel.peligro)
      );
      return translate(lang, 'defeat.diagnosis.lastChance', {
        chance: lastChance.chanceNumber,
        missing,
      });
    }
  }

  return translate(lang, 'defeat.diagnosis.generic', {
    bar: Math.round(matchState.barraRivalBase),
  });
}

export function resolveDefeatContext(
  run: RunState,
  lang: DefeatLang = 'es'
): DefeatContextInfo {
  if (run.abandoned) {
    return {
      isAbandoned: true,
      isExtraTimeDefeat: false,
      hasCloseCall: false,
      headlineCause: 'goals',
      headline: translate(lang, 'defeat.headline.abandoned'),
      causeText: translate(
        lang,
        run.matchesWon === 1
          ? 'defeat.causeAbandonedOne'
          : 'defeat.causeAbandonedMany',
        { count: run.matchesWon }
      ),
      causeTitle: translate(lang, 'defeat.causeTitleAbandoned'),
      diagnosisText: '',
    };
  }

  const { matchState } = run;
  const lastChance =
    matchState.history.length > 0
      ? matchState.history[matchState.history.length - 1]
      : null;
  const isExtraTimeDefeat = Boolean(lastChance?.isExtraTime);
  const hasCloseCall = Boolean(
    lastChance?.duel &&
      typeof lastChance.duel.peligro === 'number' &&
      typeof lastChance.duel.barraEfectiva === 'number' &&
      lastChance.duel.barraEfectiva > 0 &&
      lastChance.duel.peligro >= lastChance.duel.barraEfectiva * 0.9
  );

  const headlineCause: DefeatHeadlineCause = hasCloseCall
    ? 'closeCall'
    : isExtraTimeDefeat
    ? 'goldenGoal'
    : 'goals';

  const pool = DEFEAT_HEADLINE_KEYS[headlineCause];
  const variantIdx =
    hashSeed(`${run.runSeed}::${run.division}-${run.matchNumber}::${headlineCause}`) %
    pool.length;

  const causeText = isExtraTimeDefeat
    ? translate(lang, 'defeat.causeGoldenGoal', {
        user: matchState.golesUsuario,
        rival: matchState.golesRival,
      })
    : translate(lang, 'defeat.causeGoals', {
        user: matchState.golesUsuario,
        rival: matchState.golesRival,
      });

  const causeTitle = translate(
    lang,
    isExtraTimeDefeat ? 'defeat.causeTitleGoldenGoal' : 'defeat.causeTitleGoals'
  );

  return {
    isAbandoned: false,
    isExtraTimeDefeat,
    hasCloseCall,
    headlineCause,
    headline: translate(lang, pool[variantIdx]),
    causeText,
    causeTitle,
    diagnosisText: resolveDefeatDiagnosis(run, lang),
  };
}

const HEART_CRACK_SHARDS = [
  { sx: '-24px', sy: '-18px', srot: '-125deg', delay: '140ms' },
  { sx: '25px', sy: '-20px', srot: '135deg', delay: '160ms' },
  { sx: '-20px', sy: '20px', srot: '-150deg', delay: '180ms' },
  { sx: '22px', sy: '18px', srot: '120deg', delay: '170ms' },
] as const;

export function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState<boolean>(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const handleChange = () => setReduced(mq.matches);
    handleChange();
    if (typeof mq.addEventListener === 'function') {
      mq.addEventListener('change', handleChange);
      return () => mq.removeEventListener('change', handleChange);
    }
    mq.addListener(handleChange);
    return () => mq.removeListener(handleChange);
  }, []);

  return reduced;
}

export function useAnimatedCounter(
  target: number,
  startDelayMs: number,
  durationMs: number,
  skipImmediately: boolean
): number {
  const safeTarget = Number.isFinite(target) ? Math.max(0, Math.round(target)) : 0;
  const [value, setValue] = useState<number>(() =>
    skipImmediately ? safeTarget : 0
  );

  useEffect(() => {
    if (skipImmediately) {
      setValue(safeTarget);
      return;
    }

    setValue(0);
    let rafId = 0;
    const startAt = performance.now() + startDelayMs;

    const tick = (now: number) => {
      if (now < startAt) {
        rafId = window.requestAnimationFrame(tick);
        return;
      }
      const elapsed = now - startAt;
      const progress = Math.min(1, elapsed / Math.max(1, durationMs));
      const eased = 1 - Math.pow(1 - progress, 3);
      setValue(Math.round(safeTarget * eased));
      if (progress < 1) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        setValue(safeTarget);
      }
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [safeTarget, startDelayMs, durationMs, skipImmediately]);

  return skipImmediately ? safeTarget : value;
}

interface DefeatHeartSvgProps {
  instant: boolean;
}

const DefeatHeartSvg: React.FC<DefeatHeartSvgProps> = React.memo(({ instant }) => {
  return (
    <div className="relative flex items-center justify-center w-12 h-11 [@media(min-height:740px)]:w-14 [@media(min-height:740px)]:h-13 pc:w-14 pc:h-12 shrink-0 select-none">
      {!instant &&
        HEART_CRACK_SHARDS.map((shard, idx) => (
          <span
            key={idx}
            aria-hidden="true"
            style={
              {
                '--sx': shard.sx,
                '--sy': shard.sy,
                '--srot': shard.srot,
                animationDelay: shard.delay,
              } as React.CSSProperties
            }
            className="gpu-layer pointer-events-none absolute w-2 h-2 bg-rose-400 [clip-path:polygon(50%_0%,100%_65%,20%_100%)] animate-crystal-shard"
          />
        ))}

      <svg
        viewBox="0 0 80 74"
        className="w-full h-full overflow-visible"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="defeat-heart-left" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#fb7185" />
            <stop offset="55%" stopColor="#ef4444" />
            <stop offset="100%" stopColor="#991b1b" />
          </linearGradient>
          <linearGradient id="defeat-heart-right" x1="100%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#fda4af" />
            <stop offset="50%" stopColor="#dc2626" />
            <stop offset="100%" stopColor="#7f1d1d" />
          </linearGradient>
        </defs>

        <g
          className={instant ? undefined : 'gpu-layer animate-heart-left-split'}
          style={
            instant
              ? {
                  transform: 'translate3d(-7px, 2px, 0) rotate(-13deg)',
                  transformOrigin: '36px 56px',
                }
              : undefined
          }
        >
          <path
            d="M 40 20 C 33 8, 12 10, 12 28 C 12 43, 27 55, 40 66 L 37 52 L 44 40 L 36 30 Z"
            fill="url(#defeat-heart-left)"
            stroke="#fecdd3"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <path
            d="M 20 23 C 22 17, 29 16, 33 20"
            fill="none"
            stroke="rgba(255,255,255,0.45)"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
        </g>

        <g
          className={instant ? undefined : 'gpu-layer animate-heart-right-split'}
          style={
            instant
              ? {
                  transform: 'translate3d(7px, 4px, 0) rotate(13deg)',
                  transformOrigin: '44px 56px',
                }
              : undefined
          }
        >
          <path
            d="M 40 20 L 36 30 L 44 40 L 37 52 L 40 66 C 53 55, 68 43, 68 28 C 68 10, 47 8, 40 20 Z"
            fill="url(#defeat-heart-right)"
            stroke="#fecdd3"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
        </g>

        {!instant && (
          <path
            d="M 40 16 L 35 30 L 45 40 L 36 53 L 40 68"
            fill="none"
            stroke="#fff1f2"
            strokeWidth="2.6"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="gpu-layer animate-heart-crack-flash"
          />
        )}
      </svg>
    </div>
  );
});
DefeatHeartSvg.displayName = 'DefeatHeartSvg';

export interface DefeatScreenProps {
  run: RunState;
  soundEnabled?: boolean;
  lang?: DefeatLang;
  bestPlayPeligro: number;
  previousBestMatchesWon: number;
  newPerksInRun: number;
  discoveredPerkIds: readonly string[];
  onRestartRun: () => void;
  onProceedPostMatch: () => void;
  onBackToMenu?: () => void;
}

export const DefeatScreen: React.FC<DefeatScreenProps> = ({
  run,
  soundEnabled = true,
  lang,
  bestPlayPeligro,
  previousBestMatchesWon,
  newPerksInRun,
  discoveredPerkIds,
  onRestartRun,
  onProceedPostMatch,
  onBackToMenu,
}) => {
  const { lang: i18nLang, t, formatNumber } = useI18n();
  const activeLang = lang ?? i18nLang;
  const reducedMotion = usePrefersReducedMotion();
  const [skipped, setSkipped] = useState(false);
  const [sequenceFinished, setSequenceFinished] = useState(false);
  const [actionsAnimatedIn, setActionsAnimatedIn] = useState(false);

  const skipReveal = reducedMotion || skipped;
  const isRevealComplete = skipReveal || sequenceFinished;
  const actionsInteractive = isRevealComplete || actionsAnimatedIn;

  const soundEnabledRef = useRef(soundEnabled);
  soundEnabledRef.current = soundEnabled;

  useEffect(() => {
    playHeartCrackFx(soundEnabledRef.current);
  }, [run.runSeed, run.matchNumber]);

  useEffect(() => {
    if (skipReveal) {
      setSequenceFinished(true);
      return;
    }
    const timer = window.setTimeout(() => {
      setSequenceFinished(true);
    }, 2500);
    return () => window.clearTimeout(timer);
  }, [skipReveal]);

  const handleSkipReveal = () => {
    if (!isRevealComplete) {
      setSkipped(true);
    }
  };

  const { matchState, opponent } = run;
  const divisionTierLabel = t(getDivisionTierKey(run.division));
  const divisionNameLabel = t(getDivisionNameKey(run.division));
  const totalMatchesInDiv = getMatchesInDivision(run.division);
  const rivalTheme = resolveRivalTheme(opponent);

  const defeatContext = useMemo(
    () => resolveDefeatContext(run, activeLang),
    [run, activeLang]
  );
  const { isAbandoned, headline, causeText, diagnosisText } = defeatContext;

  // Real peak peligro across the run (falls back to current match history max, never invented)
  const matchHistoryMaxPeligro = useMemo(
    () =>
      matchState.history.reduce(
        (max, rec) => Math.max(max, rec.duel?.peligro ?? 0),
        0
      ),
    [matchState.history]
  );
  const realBestPlayPeligro = Math.max(bestPlayPeligro, matchHistoryMaxPeligro);

  // Mostrar cifras finales exactas sin contadores intermedios engañosos
  const animMatchesWon = run.matchesWon;
  const divisionTarget = run.isInfiniteMode ? run.infiniteSeason : run.division;
  const animDivisionNum = divisionTarget;
  const animBestPlay = Math.round(realBestPlayPeligro);
  const animGoalsTotal = run.totalGoalsScored;

  // Record & Album retention data
  const isNewRecord = run.matchesWon > previousBestMatchesWon;
  const matchesNeededToBeat = Math.max(1, previousBestMatchesWon - run.matchesWon + 1);
  const isTiedRecord =
    previousBestMatchesWon > 0 && run.matchesWon === previousBestMatchesWon;

  const discoveryStats = useMemo(
    () => getPerkDiscoveryStats(discoveredPerkIds),
    [discoveredPerkIds]
  );

  const staggerStyle = (delayMs: number): React.CSSProperties | undefined =>
    skipReveal ? undefined : { animationDelay: `${delayMs}ms` };

  const staggerClass = skipReveal
    ? 'opacity-100'
    : 'gpu-layer animate-defeat-stagger';

  return (
    <div
      onClick={handleSkipReveal}
      className="relative w-full h-full flex items-center justify-center"
    >
      {/* Destello rojo breve (solo opacity) */}
      {!skipReveal && (
        <div
          aria-hidden="true"
          className="gpu-layer pointer-events-none fixed inset-0 bg-[radial-gradient(circle_at_50%_40%,rgba(239,68,68,0.65)_0%,rgba(127,29,29,0.52)_55%,rgba(0,0,0,0.2)_100%)] animate-defeat-flash"
        />
      )}

      <section
        aria-label={t('defeat.ariaLabel')}
        className={`relative w-full max-w-xl mland:max-w-[760px] pc:max-w-2xl max-h-[92dvh] flex flex-col overflow-hidden rounded-2xl pc:rounded-3xl border-2 border-[#ef4444]/75 bg-gradient-to-b from-[#1b0d12] via-[#100b10] to-[#080a0f] p-3 mland:p-2.5 [@media(min-height:740px)]:p-4 pc:p-5 shadow-[0_22px_50px_rgba(0,0,0,0.85)] ${
          skipReveal ? '' : 'gpu-layer animate-defeat-shake'
        }`}
      >
        {/* Indicación discreta de toque para saltar durante el revelado */}
        {!isRevealComplete && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-2 right-3 text-[10px] mland:text-[11px] font-mono-tabular text-rose-200/65 z-10"
          >
            {t('defeat.tapToSkip')}
          </div>
        )}

        <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden no-scrollbar pr-0.5">
        {/* 1. Corazón roto SVG en dos mitades + Rival y Marcador */}
        <div className="flex flex-col mland:flex-row mland:justify-center items-center text-center gap-1.5 mland:gap-3 [@media(min-height:740px)]:gap-2">
          <DefeatHeartSvg instant={skipReveal} />

          <div
            style={staggerStyle(280)}
            className={`w-full flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-xs [@media(min-height:740px)]:text-sm font-mono-tabular ${staggerClass}`}
          >
            <span className="inline-flex items-center gap-1.5 min-w-0 text-slate-200 font-semibold">
              <RivalCrest
                theme={rivalTheme}
                isBoss={opponent.matchType === 'jefe'}
                size={18}
                idPrefix="defeat-rival"
                className="shrink-0"
              />
              <span className="break-words">
                {opponent.rivalName}
              </span>
            </span>
            <span aria-hidden="true" className="text-slate-500">
              ·
            </span>
            <span className="font-display font-black text-sm [@media(min-height:740px)]:text-base tabular-nums whitespace-nowrap">
              <span className="text-[#34d399]">
                {t('common.you')} {matchState.golesUsuario}
              </span>
              <span className="text-slate-400 mx-1">-</span>
              <span className="text-[#ff6b6b]">{matchState.golesRival}</span>
            </span>
            <span aria-hidden="true" className="text-slate-500">
              ·
            </span>
            <span className="text-[11px] text-slate-400 whitespace-nowrap">
              {run.isInfiniteMode
                ? t('app.header.infiniteShort', {
                    season: run.infiniteSeason,
                    match: run.matchNumber,
                    total: totalMatchesInDiv,
                  })
                : t('app.header.divisionShort', {
                    tier: divisionTierLabel,
                    match: run.matchNumber,
                    total: totalMatchesInDiv,
                  })}
            </span>
          </div>
        </div>

        {/* 2. Titular de prensa canalla + Mensaje según la causa */}
        <div
          style={staggerStyle(560)}
          className={`mt-2 [@media(min-height:740px)]:mt-3 pc:mt-2.5 rounded-xl border border-[#ef4444]/40 bg-gradient-to-b from-[#ef4444]/16 to-black/45 px-3 py-2 [@media(min-height:740px)]:px-4 [@media(min-height:740px)]:py-3 pc:py-2.5 text-center ${
            skipReveal ? 'opacity-100' : 'gpu-layer animate-defeat-headline'
          }`}
        >
          <div className="flex items-center justify-center gap-2 text-[10px] mland:text-[11px] [@media(min-height:740px)]:text-[11px] font-mono-tabular font-bold tracking-[0.12em] uppercase text-rose-300/90">
            <span>{t('defeat.masthead')}</span>
            {run.isDailyChallenge && run.dailyChallenge && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-[#ffd700]">
                  {t('defeat.dailyTag')} {run.dailyChallenge.dateKey}
                </span>
              </>
            )}
          </div>

          <h2
            className="mt-1 font-display text-[1.25rem] mland:text-lg [@media(min-height:740px)]:text-2xl pc:text-[1.65rem] font-black uppercase tracking-tight leading-[1.05] text-white"
            style={{ textWrap: 'balance' }}
          >
            {headline}
          </h2>

          <p className="mt-1.5 pc:mt-1 text-xs [@media(min-height:740px)]:text-[13px] pc:text-sm text-rose-100/95 leading-snug">
            <span>{causeText}</span>
            {!isAbandoned && (
              <>
                {' '}
                <strong className="text-white font-bold">{t('defeat.careerEnds')}</strong>
              </>
            )}
          </p>

          {!isAbandoned && diagnosisText && (
            <p className="mt-1.5 inline-flex flex-wrap items-center justify-center gap-1 px-2.5 py-1 rounded-lg bg-black/55 border border-amber-400/35 text-[11px] [@media(min-height:740px)]:text-xs font-mono-tabular text-amber-200 leading-snug">
              <strong className="text-[#ffd700]">{t('defeat.diagnosisLabel')}</strong>
              <span>{diagnosisText}</span>
            </p>
          )}
        </div>

        {/* 3. Estadísticas de la run escalonadas con contador animado */}
        <div className="mt-2 [@media(min-height:740px)]:mt-3 pc:mt-2.5 grid grid-cols-2 mland:grid-cols-4 pc:grid-cols-4 gap-1.5 [@media(min-height:740px)]:gap-2 pc:gap-2.5 text-left">
          <div
            style={staggerStyle(920)}
            className={`rounded-xl bg-black/45 border border-white/10 px-2.5 py-1.5 [@media(min-height:740px)]:p-2.5 ${staggerClass}`}
          >
            <div className="text-[10px] mland:text-[11px] [@media(min-height:740px)]:text-[11px] text-slate-400 leading-tight">
              {t('defeat.stats.matchesWon')}
            </div>
            <div className="mt-0.5 font-display text-xl [@media(min-height:740px)]:text-2xl pc:text-3xl font-black text-[#34d399] tabular-nums leading-none">
              {animMatchesWon}
            </div>
          </div>

          <div
            style={staggerStyle(1120)}
            className={`rounded-xl bg-black/45 border border-white/10 px-2.5 py-1.5 [@media(min-height:740px)]:p-2.5 min-w-0 ${staggerClass}`}
          >
            <div className="text-[10px] mland:text-[11px] [@media(min-height:740px)]:text-[11px] text-slate-400 leading-tight">
              {t('defeat.stats.divisionReached')}
            </div>
            <div className="mt-0.5 flex items-baseline gap-1.5 min-w-0">
              <span className="font-display text-lg [@media(min-height:740px)]:text-xl pc:text-2xl font-black text-[#ffd700] tabular-nums leading-none shrink-0">
                {run.isInfiniteMode
                  ? `${t('defeat.stats.elitePrefix')}${animDivisionNum}`
                  : divisionTierLabel}
              </span>
              <span className="text-[10px] mland:text-[11px] text-amber-200/80 truncate">
                {divisionNameLabel}
              </span>
            </div>
          </div>

          <div
            style={staggerStyle(1320)}
            className={`rounded-xl bg-black/45 border border-white/10 px-2.5 py-1.5 [@media(min-height:740px)]:p-2.5 ${staggerClass}`}
          >
            <div className="text-[10px] mland:text-[11px] [@media(min-height:740px)]:text-[11px] text-slate-400 leading-tight">
              {t('defeat.stats.bestPlay')}
            </div>
            <div className="mt-0.5 flex items-baseline gap-1.5">
              <span className="font-display text-xl [@media(min-height:740px)]:text-2xl pc:text-3xl font-black text-[#00f0ff] tabular-nums leading-none">
                {formatNumber(animBestPlay)}
              </span>
              <span className="text-[10px] mland:text-[11px] text-cyan-200/75 whitespace-nowrap">
                {t('defeat.stats.bestPlaySub')}
              </span>
            </div>
          </div>

          <div
            style={staggerStyle(1520)}
            className={`rounded-xl bg-black/45 border border-white/10 px-2.5 py-1.5 [@media(min-height:740px)]:p-2.5 ${staggerClass}`}
          >
            <div className="text-[10px] mland:text-[11px] [@media(min-height:740px)]:text-[11px] text-slate-400 leading-tight">
              {t('defeat.stats.totalGoals')}
            </div>
            <div className="mt-0.5 font-display text-xl [@media(min-height:740px)]:text-2xl pc:text-3xl font-black text-white tabular-nums leading-none">
              {animGoalsTotal}
            </div>
          </div>
        </div>

        {/* 4. Gancho de "una más": Récord personal + Álbum de perks */}
        <div
          style={staggerStyle(1860)}
          className={`mt-2 [@media(min-height:740px)]:mt-3 pc:mt-2.5 rounded-xl bg-black/50 border border-white/12 px-3 py-2 [@media(min-height:740px)]:py-2.5 pc:py-2 space-y-1.5 text-left ${staggerClass}`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs [@media(min-height:740px)]:text-[13px]">
            {isNewRecord ? (
              <div className="flex items-center gap-2 flex-wrap">
                <span
                  style={skipReveal ? undefined : { animationDelay: '1980ms' }}
                  className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-gradient-to-b from-[#fef08a] via-[#facc15] to-[#ca8a04] text-slate-950 font-display text-xs [@media(min-height:740px)]:text-sm font-black tracking-wider uppercase border border-[#fffbeb] shadow-[0_3px_10px_rgba(250,204,21,0.35)] ${
                    skipReveal ? 'opacity-100' : 'gpu-layer animate-defeat-record-seal'
                  }`}
                >
                  <Award className="w-3.5 h-3.5 text-[#713f12] shrink-0" aria-hidden="true" />
                  {t('defeat.newRecordSeal')}
                </span>
                <span className="font-mono-tabular text-amber-200 font-semibold">
                  {t(
                    run.matchesWon === 1
                      ? 'defeat.newRecordDetailOne'
                      : 'defeat.newRecordDetailMany',
                    { count: run.matchesWon }
                  )}
                </span>
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 font-mono-tabular text-slate-200">
                <span className="font-bold text-[#ffd700]">
                  {t(
                    previousBestMatchesWon === 1
                      ? 'defeat.yourRecordOne'
                      : 'defeat.yourRecordMany',
                    { count: previousBestMatchesWon }
                  )}
                </span>
                <span aria-hidden="true" className="text-slate-500">
                  ·
                </span>
                <span className="text-rose-200">
                  {previousBestMatchesWon === 0
                    ? t('defeat.recordZeroHint')
                    : isTiedRecord
                    ? t('defeat.recordTiedHint')
                    : t(
                        matchesNeededToBeat === 1
                          ? 'defeat.recordMissingOne'
                          : 'defeat.recordMissingMany',
                        { count: matchesNeededToBeat }
                      )}
                </span>
              </div>
            )}
          </div>

          <div className="flex items-center gap-2 text-xs [@media(min-height:740px)]:text-[13px] font-mono-tabular text-emerald-200/95">
            <BookOpen className="w-3.5 h-3.5 text-[#34d399] shrink-0" aria-hidden="true" />
            <span>
              {t(
                newPerksInRun === 1
                  ? 'defeat.albumProgressOne'
                  : 'defeat.albumProgressMany',
                {
                  count: newPerksInRun,
                  discovered: discoveryStats.discoveredCount,
                  total: discoveryStats.totalCount,
                }
              )}
            </span>
          </div>
        </div>

        </div>

        {/* 5. Botones de acción siempre visibles abajo en horizontal */}
        <div
          style={actionsInteractive ? undefined : staggerStyle(2140)}
          onAnimationEnd={() => setActionsAnimatedIn(true)}
          className={`shrink-0 mt-2.5 mland:mt-2 mland:pt-2 mland:border-t mland:border-white/10 [@media(min-height:740px)]:mt-3.5 pc:mt-3.5 flex flex-col mland:flex-row gap-1.5 [@media(min-height:740px)]:gap-2 ${
            actionsInteractive
              ? 'opacity-100 pointer-events-auto'
              : `${staggerClass} pointer-events-none`
          }`}
        >
          {run.isDailyChallenge ? (
            <>
              <button
                type="button"
                disabled={!actionsInteractive}
                onClick={(e) => {
                  e.stopPropagation();
                  if (!actionsInteractive) return;
                  onProceedPostMatch();
                }}
                className="tablet-touch-target arcade-btn-gold w-full mland:w-auto mland:flex-[1.2] min-h-[44px] mland:min-h-[42px] [@media(min-height:740px)]:min-h-[48px] pc:min-h-[48px] px-5 py-2 rounded-xl font-display text-lg mland:text-base [@media(min-height:740px)]:text-xl pc:text-xl font-black tracking-wider inline-flex items-center justify-center gap-2 cursor-pointer focus-visible:outline-2 focus-visible:outline-white"
              >
                <span>{t('defeat.finalSummaryBtn')}</span>
                <ChevronRight className="w-5 h-5 shrink-0" aria-hidden="true" />
              </button>

              <div className="flex items-center gap-2 mland:flex-1">
                <button
                  type="button"
                  disabled={!actionsInteractive}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (!actionsInteractive) return;
                    onRestartRun();
                  }}
                  className="tablet-touch-target arcade-btn-slate border border-white/15 flex-1 min-h-[40px] mland:min-h-[42px] [@media(min-height:740px)]:min-h-[44px] px-3.5 py-2 rounded-xl text-xs [@media(min-height:740px)]:text-sm font-bold text-slate-100 inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-white"
                >
                  <RotateCcw className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{t('defeat.anotherRunBtn')}</span>
                </button>

                {onBackToMenu && (
                  <button
                    type="button"
                    disabled={!actionsInteractive}
                    onClick={(e) => {
                      e.stopPropagation();
                      if (!actionsInteractive) return;
                      onBackToMenu();
                    }}
                    className="tablet-touch-target arcade-btn-slate border border-white/15 min-h-[40px] mland:min-h-[42px] [@media(min-height:740px)]:min-h-[44px] px-3.5 py-2 rounded-xl text-xs [@media(min-height:740px)]:text-sm font-bold text-[#ffd700] inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-white"
                  >
                    <Home className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>{t('common.menu')}</span>
                  </button>
                )}
              </div>
            </>
          ) : (
            <>
              <button
                type="button"
                disabled={!actionsInteractive}
                onClick={(e) => {
                  e.stopPropagation();
                  if (!actionsInteractive) return;
                  onRestartRun();
                }}
                className="tablet-touch-target arcade-btn-gold w-full mland:w-auto mland:flex-[1.2] min-h-[44px] mland:min-h-[42px] [@media(min-height:740px)]:min-h-[48px] pc:min-h-[48px] px-5 py-2 rounded-xl font-display text-lg mland:text-base [@media(min-height:740px)]:text-xl pc:text-xl font-black tracking-wider inline-flex items-center justify-center gap-2 cursor-pointer focus-visible:outline-2 focus-visible:outline-white"
              >
                <RotateCcw className="w-5 h-5 shrink-0" aria-hidden="true" />
                <span>{t('defeat.anotherRunBtn')}</span>
              </button>

              <div className="flex items-center gap-2 mland:flex-1">
                <button
                  type="button"
                  disabled={!actionsInteractive}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (!actionsInteractive) return;
                    onProceedPostMatch();
                  }}
                  className="tablet-touch-target arcade-btn-slate border border-white/15 flex-1 min-h-[40px] mland:min-h-[42px] [@media(min-height:740px)]:min-h-[44px] px-3.5 py-2 rounded-xl text-xs [@media(min-height:740px)]:text-sm font-bold text-slate-100 inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-white"
                >
                  <span>{t('defeat.finalSummaryBtn')}</span>
                  <ChevronRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                </button>

                {onBackToMenu && (
                  <button
                    type="button"
                    disabled={!actionsInteractive}
                    onClick={(e) => {
                      e.stopPropagation();
                      if (!actionsInteractive) return;
                      onBackToMenu();
                    }}
                    className="tablet-touch-target arcade-btn-slate border border-white/15 min-h-[40px] mland:min-h-[42px] [@media(min-height:740px)]:min-h-[44px] px-3.5 py-2 rounded-xl text-xs [@media(min-height:740px)]:text-sm font-bold text-[#ffd700] inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-white"
                  >
                    <Home className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>{t('common.menu')}</span>
                  </button>
                )}
              </div>
            </>
          )}
        </div>
      </section>
    </div>
  );
};
