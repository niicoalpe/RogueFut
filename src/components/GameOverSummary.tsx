import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  BookOpen,
  Calendar,
  Check,
  Flag,
  HeartCrack,
  Home,
  Medal,
  RotateCcw,
  Share2,
  ShieldCheck,
  Trophy,
} from 'lucide-react';
import {
  getDailyModifierTexts,
  getMatchesInDivision,
  getPerkDiscoveryStats,
  resolveRivalTheme,
} from '../core';
import { resolveEffectiveDailyStreak } from '../core/daily';
import { RunState } from '../core/types';
import { getDivisionNameKey, getDivisionTierKey, useI18n } from '../i18n';
import {
  DailyCommunityStats,
  RankingScope,
  SubmitRunErrorCode,
  SubmitRunStatus,
} from '../services/backend';
import { loadDailyStreakState } from '../services/dailyStreak';
import { playGameOverSummaryFx } from '../utils/audio';
import { buildDailySharePayload, shareDailyResult } from '../utils/dailyShare';
import {
  DailyCommunityStatsCard,
  DailyPersonalBestSummary,
} from './DailyCommunityStatsCard';
import {
  DefeatLang,
  resolveDefeatContext,
  usePrefersReducedMotion,
} from './DefeatScreen';
import { RivalCrest } from './RivalCrest';

export interface PreviousBestStats {
  matchesWon: number;
  divisionsCleared: number;
  totalPeligro: number;
  totalGoalsScored: number;
}

export interface AvailableRankInfo {
  scope: RankingScope;
  rank: number | null;
  submitStatus?: SubmitRunStatus;
  /** Código de rechazo del servidor (p. ej. DAILY_DATE_EXPIRED) cuando submitStatus === 'DAILY_REJECTED' o 'CAREER_REJECTED' */
  submitErrorCode?: SubmitRunErrorCode;
  isPersonalBest?: boolean;
  isOfflineFallback?: boolean;
  errorMessage?: string | null;
}

export interface GameOverSummaryProps {
  run: RunState;
  lang?: DefeatLang;
  soundEnabled?: boolean;
  previousBestMatchesWon?: number;
  previousBestStats?: PreviousBestStats;
  newPerksInRun?: number;
  discoveredPerkIds?: readonly string[];
  availableRank?: AvailableRankInfo | null;
  dailyStreakSlot?: React.ReactNode;
  dailyCommunityStats?: DailyCommunityStats | null;
  dailyCommunityStatsLoading?: boolean;
  dailyPersonalStats?: DailyPersonalBestSummary;
  onRestartRun: () => void;
  onBackToMenu?: () => void;
  onOpenRankings?: (initialTab?: RankingScope) => void;
  onOpenDailyVerification?: () => void;
}

type StatKey = 'matchesWon' | 'divisionsCleared' | 'totalPeligro' | 'totalGoalsScored';

export const GameOverSummary: React.FC<GameOverSummaryProps> = ({
  run,
  lang,
  soundEnabled = true,
  previousBestMatchesWon = 0,
  previousBestStats,
  newPerksInRun = 0,
  discoveredPerkIds = [],
  availableRank = null,
  dailyStreakSlot,
  dailyCommunityStats = null,
  dailyCommunityStatsLoading = false,
  dailyPersonalStats,
  onRestartRun,
  onBackToMenu,
  onOpenRankings,
  onOpenDailyVerification,
}) => {
  const { lang: i18nLang, t, formatNumber } = useI18n();
  const activeLang = lang ?? i18nLang;
  const reducedMotion = usePrefersReducedMotion();

  const { matchState, opponent } = run;
  const divisionTierLabel = t(getDivisionTierKey(run.division));
  const divisionNameLabel = t(getDivisionNameKey(run.division));
  const totalMatchesInDiv = getMatchesInDivision(run.division);
  const rivalTheme = resolveRivalTheme(opponent);

  const { isAbandoned, headline, causeText, causeTitle, diagnosisText } = useMemo(
    () => resolveDefeatContext(run, activeLang),
    [run, activeLang]
  );

  const isNewRecord = run.matchesWon > previousBestMatchesWon;
  const isTiedRecord =
    previousBestMatchesWon > 0 && run.matchesWon === previousBestMatchesWon;
  const matchesNeeded = Math.max(1, previousBestMatchesWon - run.matchesWon + 1);

  const soundEnabledRef = useRef(soundEnabled);
  soundEnabledRef.current = soundEnabled;

  useEffect(() => {
    playGameOverSummaryFx(soundEnabledRef.current, isNewRecord);
    // Reproducir una única vez por resumen de run terminada
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [run.runSeed, run.matchNumber]);

  const rawDivisionsCleared = run.divisionsCleared ?? 0;
  const rawTotalPeligro = Math.round(run.totalPeligro ?? 0);

  // Mostrar cifras finales exactas sin contadores intermedios engañosos
  const animMatchesWon = run.matchesWon;
  const animDivisions = rawDivisionsCleared;
  const animTotalPeligro = rawTotalPeligro;
  const animGoalsScored = run.totalGoalsScored;

  const discoveryStats = useMemo(
    () => getPerkDiscoveryStats(discoveredPerkIds),
    [discoveredPerkIds]
  );

  // Mejor dato relativo frente al récord personal guardado (solo datos reales)
  const bestRelativeInfo = useMemo(() => {
    const metrics: Array<{ key: StatKey; current: number; prevBest: number }> = [
      {
        key: 'matchesWon',
        current: run.matchesWon,
        prevBest: Math.max(previousBestMatchesWon, previousBestStats?.matchesWon ?? 0),
      },
      {
        key: 'divisionsCleared',
        current: rawDivisionsCleared,
        prevBest: previousBestStats?.divisionsCleared ?? 0,
      },
      {
        key: 'totalPeligro',
        current: rawTotalPeligro,
        prevBest: Math.round(previousBestStats?.totalPeligro ?? 0),
      },
      {
        key: 'totalGoalsScored',
        current: run.totalGoalsScored,
        prevBest: previousBestStats?.totalGoalsScored ?? 0,
      },
    ];

    let winnerKey: StatKey | null = null;
    let bestScore = -1;
    let winnerBeatRecord = false;

    for (const m of metrics) {
      if (m.current <= 0) continue;
      let score: number;
      let beatRecord = false;
      if (m.prevBest > 0) {
        score = m.current / m.prevBest;
        beatRecord = m.current > m.prevBest;
      } else {
        // Primer valor positivo sin récord previo en esta métrica
        score = 1.05;
      }
      if (score > bestScore) {
        bestScore = score;
        winnerKey = m.key;
        winnerBeatRecord = beatRecord;
      }
    }

    return { key: winnerKey, beatRecord: winnerBeatRecord };
  }, [
    run.matchesWon,
    rawDivisionsCleared,
    rawTotalPeligro,
    run.totalGoalsScored,
    previousBestMatchesWon,
    previousBestStats,
  ]);

  const staggerStyle = (delayMs: number): React.CSSProperties | undefined =>
    reducedMotion ? undefined : { animationDelay: `${delayMs}ms` };

  const staggerClass = reducedMotion
    ? 'opacity-100'
    : 'gpu-layer animate-defeat-stagger';

  const divisionContextLabel = run.isInfiniteMode
    ? t('gameOver.infiniteStage', { level: run.infiniteSeason })
    : `${divisionTierLabel}: ${divisionNameLabel}`;

  const statCards: Array<{
    key: StatKey;
    label: string;
    value: string | number;
    valueColor: string;
    delayMs: number;
  }> = [
    {
      key: 'matchesWon',
      label: t('gameOver.stats.matchesWon'),
      value: animMatchesWon,
      valueColor: 'text-[#34d399]',
      delayMs: 180,
    },
    {
      key: 'divisionsCleared',
      label: t('gameOver.stats.divisions'),
      value: animDivisions,
      valueColor: 'text-[#ffd700]',
      delayMs: 260,
    },
    {
      key: 'totalPeligro',
      label: t('gameOver.stats.totalPeligro'),
      value: formatNumber(animTotalPeligro),
      valueColor: 'text-[#00f0ff]',
      delayMs: 340,
    },
    {
      key: 'totalGoalsScored',
      label: t('gameOver.stats.goalsScored'),
      value: animGoalsScored,
      valueColor: 'text-white',
      delayMs: 420,
    },
  ];

  const hasValidRank = Boolean(
    availableRank && typeof availableRank.rank === 'number' && availableRank.rank >= 1
  );
  const careerSubmitStatus = !run.isDailyChallenge ? availableRank?.submitStatus : undefined;

  const [shareFeedback, setShareFeedback] = useState<'idle' | 'copied' | 'shared'>('idle');
  const [actionsReady, setActionsReady] = useState<boolean>(() => reducedMotion);
  const shareTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (reducedMotion) {
      setActionsReady(true);
      return;
    }
    setActionsReady(false);
    const timer = window.setTimeout(() => {
      setActionsReady(true);
    }, 860);
    return () => window.clearTimeout(timer);
  }, [reducedMotion, run.runSeed, run.matchNumber]);

  useEffect(() => {
    return () => {
      if (shareTimerRef.current !== null) {
        window.clearTimeout(shareTimerRef.current);
      }
    };
  }, []);

  const handleShareDaily = async () => {
    if (!run.isDailyChallenge || !run.dailyChallenge) return;
    const currentStreak =
      dailyPersonalStats?.currentStreak ??
      resolveEffectiveDailyStreak(loadDailyStreakState(), run.dailyChallenge.dateKey)
        .currentStreak;

    const payload = buildDailySharePayload({
      dateKey: run.dailyChallenge.dateKey,
      modifierId: run.dailyChallenge.modifierId,
      matchesWon: run.matchesWon,
      divisionsCleared: rawDivisionsCleared,
      division: run.division,
      isInfiniteMode: run.isInfiniteMode,
      infiniteSeason: run.infiniteSeason,
      formattedTotalPeligro: formatNumber(rawTotalPeligro),
      currentStreak,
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
    <section
      aria-label={t('gameOver.ariaLabel')}
      className={`dugout-shelf border-2 ${
        isAbandoned ? 'border-amber-400/75' : 'border-[#ef4444]/75'
      } rounded-2xl pc:rounded-3xl w-full max-w-2xl mland:max-w-[780px] max-h-[92dvh] flex flex-col overflow-hidden p-3.5 mland:p-3 sm:p-5 pc:p-5 text-center shadow-[0_20px_48px_rgba(0,0,0,0.82)]`}
    >
      <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden no-scrollbar pr-0.5">
      {/* Cabecera: Icono con rebote + Causa + Titular 3.3d + Rival */}
      <div className="flex flex-col items-center">
        <div
          className={`w-11 h-11 mland:w-9 mland:h-9 sm:w-14 sm:h-14 pc:w-12 pc:h-12 rounded-2xl ${
            isAbandoned
              ? 'bg-gradient-to-b from-amber-400 to-amber-600 text-slate-950 shadow-[0_6px_18px_rgba(245,158,11,0.4)]'
              : 'bg-gradient-to-b from-[#f87171] to-[#dc2626] text-white shadow-[0_6px_18px_rgba(239,68,68,0.4)]'
          } flex items-center justify-center mx-auto ${
            reducedMotion ? '' : 'gpu-layer animate-gameover-icon-bounce'
          }`}
        >
          {isAbandoned ? (
            <Flag className="w-6 h-6 sm:w-7 sm:h-7 pc:w-7 pc:h-7" aria-hidden="true" />
          ) : (
            <HeartCrack className="w-6 h-6 sm:w-7 sm:h-7 pc:w-7 pc:h-7" aria-hidden="true" />
          )}
        </div>

        <div
          style={staggerStyle(60)}
          className={`mt-2 pc:mt-1.5 text-[11px] pc:text-xs font-mono-tabular font-bold tracking-[0.14em] uppercase ${
            run.isDailyChallenge || isAbandoned ? 'text-[#ffd700]' : 'text-rose-300'
          } ${reducedMotion ? 'opacity-100' : 'gpu-layer animate-gameover-title'}`}
        >
          {run.isDailyChallenge && run.dailyChallenge
            ? t('gameOver.eyebrowDaily', { date: run.dailyChallenge.dateKey })
            : t('gameOver.eyebrowNormal')}
        </div>

        <h2
          style={{
            ...staggerStyle(90),
            textWrap: 'balance',
          }}
          className={`mt-0.5 font-display text-2xl sm:text-3xl pc:text-3xl font-black text-white leading-tight tracking-tight ${
            reducedMotion ? 'opacity-100' : 'gpu-layer animate-gameover-title'
          }`}
        >
          {causeTitle}
        </h2>

        {/* Titular de prensa de 3.3d repetido en pequeño para coherencia */}
        <p
          style={staggerStyle(120)}
          className={`mt-1 text-xs sm:text-[13px] pc:text-sm font-semibold italic text-amber-200/90 leading-snug max-w-lg ${
            reducedMotion ? 'opacity-100' : 'gpu-layer animate-gameover-title'
          }`}
        >
          «{headline}»
        </p>

        {/* Rival, marcador, división y causa + Tu carrera termina aquí. */}
        <div
          style={staggerStyle(140)}
          className={`mt-2 w-full flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-xs pc:text-sm font-mono-tabular ${staggerClass}`}
        >
          {!isAbandoned && (
            <>
              <span className="inline-flex items-center gap-1.5 min-w-0 text-slate-100 font-semibold">
                <RivalCrest
                  theme={rivalTheme}
                  isBoss={opponent.matchType === 'jefe'}
                  size={18}
                  idPrefix="gameover-rival"
                  className="shrink-0"
                />
                <span className="break-words">{opponent.rivalName}</span>
              </span>
              <span aria-hidden="true" className="text-slate-500">
                ·
              </span>
              <span className="font-display font-black text-sm tabular-nums whitespace-nowrap">
                <span className="text-[#34d399]">
                  {t('common.you')} {matchState.golesUsuario}
                </span>
                <span className="text-slate-400 mx-1">-</span>
                <span className="text-[#ff6b6b]">{matchState.golesRival}</span>
              </span>
              <span aria-hidden="true" className="text-slate-500">
                ·
              </span>
            </>
          )}
          <span className="text-slate-300 text-[11px] sm:text-xs">
            {divisionContextLabel} · {t('gameOver.matchLabel', { match: run.matchNumber, total: totalMatchesInDiv })}
          </span>
        </div>

        <p
          style={staggerStyle(150)}
          className={`mt-1 text-xs pc:text-sm ${
            isAbandoned ? 'text-amber-100/95' : 'text-rose-100/95'
          } leading-snug ${staggerClass}`}
        >
          <span>{causeText}</span>
          {!isAbandoned && (
            <>
              {' '}
              <strong className="text-white font-bold">{t('defeat.careerEnds')}</strong>
            </>
          )}
        </p>

        {!isAbandoned && diagnosisText && (
          <p
            style={staggerStyle(160)}
            className={`mt-1.5 inline-flex flex-wrap items-center justify-center gap-1 px-2.5 py-1 rounded-lg bg-black/55 border border-amber-400/35 text-[11px] sm:text-xs font-mono-tabular text-amber-200 leading-snug ${staggerClass}`}
          >
            <strong className="text-[#ffd700]">{t('defeat.diagnosisLabel')}</strong>
            <span>{diagnosisText}</span>
          </p>
        )}
      </div>

      {/* 4 tarjetas escalonadas con contador animado y destaque del mejor dato relativo */}
      <div className="grid grid-cols-2 mland:grid-cols-4 md:grid-cols-4 gap-2 sm:gap-2.5 pc:gap-2.5 my-3 mland:my-2 sm:my-4 pc:my-3 text-left">
        {statCards.map((card) => {
          const isBestRelative = bestRelativeInfo.key === card.key;
          return (
            <div
              key={card.key}
              style={staggerStyle(card.delayMs)}
              className={`rounded-xl px-2.5 py-2 mland:py-1.5 sm:p-3 pc:p-2.5 min-w-0 transition-colors ${
                isBestRelative
                  ? 'bg-gradient-to-b from-[#ffd700]/16 to-black/55 border-2 border-[#ffd700]/85 shadow-[0_0_18px_rgba(255,215,0,0.2)]'
                  : 'bg-black/45 border border-white/12'
              } ${staggerClass}`}
            >
              <div className="flex items-center justify-between gap-1 min-w-0">
                <span className="text-[11px] pc:text-xs text-slate-300/90 leading-tight truncate">
                  {card.label}
                </span>
                {isBestRelative && (
                  <span className="text-[9px] mland:text-[11px] font-mono-tabular font-black tracking-wider uppercase text-[#fde047] shrink-0">
                    {bestRelativeInfo.beatRecord
                      ? t('gameOver.surpassedRecordBadge')
                      : t('gameOver.bestRelativeBadge')}
                  </span>
                )}
              </div>
              <div
                className={`mt-0.5 font-display text-2xl sm:text-[1.65rem] pc:text-3xl font-black tabular-nums leading-none ${card.valueColor}`}
              >
                {card.value}
              </div>
            </div>
          );
        })}
      </div>

      {/* Bloque de dopamina real: Récord, Perks descubiertos, Reto Diario, Ranking */}
      <div
        style={staggerStyle(500)}
        className={`rounded-xl bg-black/50 border border-white/12 px-3 py-2 sm:px-4 sm:py-2.5 space-y-1.5 text-left ${staggerClass}`}
      >
        {/* Récord personal */}
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs sm:text-[13px]">
          {isNewRecord || careerSubmitStatus === 'NEW_PERSONAL_BEST' ? (
            <>
              <span
                style={reducedMotion ? undefined : { animationDelay: '580ms' }}
                className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-gradient-to-b from-[#fef08a] via-[#facc15] to-[#ca8a04] text-slate-950 font-display text-xs sm:text-sm font-black tracking-wider uppercase border border-[#fffbeb] shadow-[0_3px_10px_rgba(250,204,21,0.35)] ${
                  reducedMotion ? 'opacity-100' : 'gpu-layer animate-defeat-record-seal'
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
            </>
          ) : (
            <span className="font-mono-tabular text-slate-200">
              <span className="font-bold text-[#ffd700]">
                {t(
                  previousBestMatchesWon === 1
                    ? 'defeat.yourRecordOne'
                    : 'defeat.yourRecordMany',
                  { count: previousBestMatchesWon }
                )}
              </span>
              <span aria-hidden="true" className="text-slate-500 mx-1.5">
                ·
              </span>
              <span className="text-rose-200">
                {previousBestMatchesWon === 0
                  ? t('defeat.recordZeroHint')
                  : isTiedRecord
                  ? t('defeat.recordTiedHint')
                  : t(
                      matchesNeeded === 1
                        ? 'gameOver.shortMissingOne'
                        : 'gameOver.shortMissingMany',
                      { count: matchesNeeded }
                    )}
              </span>
            </span>
          )}
        </div>

        {/* Álbum: solo si se descubrieron perks nuevos en esta run */}
        {newPerksInRun > 0 && (
          <div className="flex items-center gap-2 text-xs sm:text-[13px] font-mono-tabular text-emerald-200">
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
        )}

        {/* Reto Diario: línea con el resultado del día, modificador activo y hueco opcional para racha (3.11) */}
        {run.isDailyChallenge && run.dailyChallenge && (() => {
          const localizedMod = getDailyModifierTexts(
            run.dailyChallenge.modifierId,
            activeLang
          );
          return (
            <div className="space-y-1">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs sm:text-[13px] font-mono-tabular text-amber-100">
                <div className="flex items-center gap-2 min-w-0">
                  <Calendar className="w-3.5 h-3.5 text-[#ffd700] shrink-0" aria-hidden="true" />
                  <span className="truncate">
                    {t(
                      run.matchesWon === 1
                        ? 'gameOver.dailyResultOne'
                        : 'gameOver.dailyResultMany',
                      {
                        date: run.dailyChallenge.dateKey,
                        won: run.matchesWon,
                        danger: formatNumber(rawTotalPeligro),
                      }
                    )}
                  </span>
                </div>
                {dailyStreakSlot ? (
                  <div className="shrink-0">{dailyStreakSlot}</div>
                ) : null}
              </div>
              <p className="text-[12px] leading-snug text-indigo-200/95 pl-5.5">
                <strong className="text-[#ffd700] font-semibold">
                  {localizedMod.title}:
                </strong>{' '}
                <span>{localizedMod.description}</span>
              </p>
            </div>
          );
        })()}

        {/* Estado del récord en Ranking de Carrera (una sola mejor run por jugador) */}
        {careerSubmitStatus === 'NEW_PERSONAL_BEST' && (
          <div className="flex items-center gap-2 text-xs sm:text-[13px] font-mono-tabular text-[#fde047] font-bold">
            <Trophy className="w-3.5 h-3.5 text-[#ffd700] shrink-0" aria-hidden="true" />
            <span>{t('gameOver.careerNewPersonalBest')}</span>
          </div>
        )}
        {careerSubmitStatus === 'NOT_PERSONAL_BEST' && (
          <div className="flex items-center gap-2 text-xs sm:text-[13px] font-mono-tabular text-slate-300">
            <Medal className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
            <span>{t('gameOver.careerNotPersonalBest')}</span>
          </div>
        )}

        {run.isDailyChallenge && availableRank?.submitStatus === 'DAILY_REJECTED' && (
          <div
            role="alert"
            className="flex items-center gap-2 text-xs sm:text-[13px] font-mono-tabular text-rose-300 font-bold"
          >
            <span>
              {availableRank.submitErrorCode === 'DAILY_DATE_EXPIRED'
                ? t('gameOver.dailyDateExpired')
                : availableRank.submitErrorCode === 'RULES_VERSION_MISMATCH' ||
                    availableRank.submitErrorCode === 'CATALOG_VERSION_MISMATCH' ||
                    availableRank.submitErrorCode === 'CONTENT_VERSION_MISMATCH'
                  ? t('gameOver.dailyVersionMismatch')
                  : t('gameOver.dailyRejected')}
            </span>
          </div>
        )}

        {run.isDailyChallenge &&
          availableRank?.submitStatus === 'DAILY_ALREADY_PLAYED' &&
          !availableRank.isOfflineFallback && (
            <div
              role="status"
              className="flex items-center gap-2 text-xs sm:text-[13px] font-mono-tabular text-amber-200 font-bold"
            >
              <span>{t('gameOver.dailyAlreadyPlayed')}</span>
            </div>
          )}

        {availableRank?.isOfflineFallback && (
          <div
            role="alert"
            className="flex items-center gap-2 text-xs sm:text-[13px] font-mono-tabular text-amber-300 font-bold"
          >
            <span>{t('gameOver.offlineFallback')}</span>
          </div>
        )}

        {/* Posición en el ranking: solo si ya está disponible y no es fallback offline */}
        {hasValidRank &&
          availableRank &&
          !availableRank.isOfflineFallback &&
          availableRank.rank !== null && (
            <div className="flex items-center gap-2 text-xs sm:text-[13px] font-mono-tabular text-cyan-200">
              <Medal className="w-3.5 h-3.5 text-[#00f0ff] shrink-0" aria-hidden="true" />
              <span>
                {t('gameOver.rankLine', {
                  scope:
                    availableRank.scope === 'DAILY'
                      ? t('gameOver.scopeDaily')
                      : availableRank.scope === 'NACIONAL'
                      ? t('gameOver.scopeNational')
                      : t('gameOver.scopeGlobal'),
                  rank: availableRank.rank,
                })}
              </span>
            </div>
          )}
      </div>

      {run.isDailyChallenge && run.dailyChallenge && dailyPersonalStats && (
        <DailyCommunityStatsCard
          stats={dailyCommunityStats}
          loading={dailyCommunityStatsLoading}
          playerEndMatch={Math.min(Math.max(1, run.matchesWon + 1), 16)}
          personalStats={dailyPersonalStats}
          lang={activeLang}
        />
      )}

      </div>

      {/* Botones de acción siempre visibles abajo */}
      <div
        style={actionsReady ? undefined : staggerStyle(560)}
        onAnimationEnd={() => setActionsReady(true)}
        className={`shrink-0 mt-3.5 mland:mt-2 mland:pt-2 mland:border-t mland:border-white/10 sm:mt-4 pc:mt-3.5 flex flex-col gap-2 ${
          actionsReady
            ? 'opacity-100 pointer-events-auto'
            : `${staggerClass} pointer-events-none`
        }`}
      >
        <div className="flex flex-col mland:flex-row md:flex-row items-stretch gap-2 sm:gap-2.5 pc:gap-2.5">
          {/* a) Principal: NUEVA PARTIDA */}
          <button
            type="button"
            onClick={onRestartRun}
            className="tablet-touch-target arcade-btn-gold w-full mland:flex-[1.35] md:flex-[1.35] min-h-[48px] mland:min-h-[42px] pc:min-h-[48px] px-5 py-2 rounded-xl font-display text-base mland:text-sm sm:text-lg pc:text-xl font-black uppercase tracking-wider inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-white"
          >
            <RotateCcw className="w-5 h-5 shrink-0" aria-hidden="true" />
            <span>{t('gameOver.btnNewRun')}</span>
          </button>

          {/* b) Secundario: Rankings */}
          {onOpenRankings && (
            <button
              type="button"
              onClick={() => onOpenRankings(run.isDailyChallenge ? 'DAILY' : 'MUNDIAL')}
              className="tablet-touch-target arcade-btn-slate w-full mland:flex-1 md:flex-1 min-h-[48px] mland:min-h-[42px] pc:min-h-[48px] px-4 py-2 rounded-xl border-2 border-[#00f0ff]/85 border-b-4 border-b-[#0891b2] bg-gradient-to-b from-[#0f293a] to-[#081926] text-white font-display text-sm sm:text-base pc:text-lg font-extrabold tracking-wide inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap shadow-[0_4px_14px_rgba(0,240,255,0.18)] focus-visible:outline-2 focus-visible:outline-[#00f0ff]"
            >
              <Trophy className="w-5 h-5 text-[#00f0ff] shrink-0" aria-hidden="true" />
              <span>{t('gameOver.btnRankings')}</span>
            </button>
          )}

          {/* c) Terciario: Volver al menú */}
          {onBackToMenu && (
            <button
              type="button"
              onClick={onBackToMenu}
              className="tablet-touch-target arcade-btn-slate w-full mland:flex-1 md:flex-1 min-h-[48px] mland:min-h-[42px] pc:min-h-[48px] px-4 py-2 rounded-xl border border-white/25 hover:border-white/45 bg-slate-900/90 hover:bg-slate-800 text-slate-100 text-sm sm:text-base mland:text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-white"
            >
              <Home className="w-4 h-4 sm:w-5 sm:h-5 text-slate-200 shrink-0" aria-hidden="true" />
              <span>{t('gameOver.btnBackToMenu')}</span>
            </button>
          )}
        </div>

        {/* Acciones del Reto Diario: Compartir resultado + Certificado verificado */}
        {run.isDailyChallenge && run.dailyChallenge && (
          <div className="flex flex-col sm:flex-row mland:flex-row items-stretch sm:justify-center mland:justify-center gap-2">
            <button
              type="button"
              onClick={() => void handleShareDaily()}
              aria-label={t('dailyShare.btnShareAria')}
              className={`tablet-touch-target w-full sm:w-auto mland:w-auto min-h-[42px] sm:min-h-[44px] mland:min-h-[40px] px-4 py-2 rounded-xl border-2 border-b-4 text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-[#ffd700] ${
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
                  ? t('dailyShare.btnCopied')
                  : shareFeedback === 'shared'
                  ? t('dailyShare.btnShared')
                  : t('dailyShare.btnShare')}
              </span>
            </button>

            {onOpenDailyVerification && (
              <button
                type="button"
                onClick={onOpenDailyVerification}
                className="tablet-touch-target arcade-btn-emerald w-full sm:w-auto mland:w-auto min-h-[42px] sm:min-h-[44px] mland:min-h-[40px] px-4 py-2 rounded-xl text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-white"
              >
                <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{t('gameOver.btnDailyCertificate')}</span>
              </button>
            )}
          </div>
        )}
      </div>
    </section>
  );
};
