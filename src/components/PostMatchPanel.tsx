import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  ChevronRight,
  Coins,
  RotateCcw,
  Sparkles,
  Trophy,
} from 'lucide-react';
import {
  createMutatorRngStream,
  getMatchesInDivision,
  getMutatorById,
  resolveRivalTheme,
} from '../core';
import { RunState } from '../core/types';
import { getDivisionNameKey, getDivisionTierKey, localizeRivalName, useI18n } from '../i18n';
import { DailyCommunityStats, RankingScope } from '../services/backend';
import { playVictoryCelebrationFx } from '../utils/audio';
import type { DailyPersonalBestSummary } from './DailyCommunityStatsCard';
import { DefeatScreen } from './DefeatScreen';
import {
  AvailableRankInfo,
  GameOverSummary,
  PreviousBestStats,
} from './GameOverSummary';
import { RivalCrest } from './RivalCrest';

interface PostMatchPanelProps {
  run: RunState;
  lang?: 'es' | 'en';
  soundEnabled?: boolean;
  bestPlayPeligro?: number;
  previousBestMatchesWon?: number;
  previousBestStats?: PreviousBestStats;
  newPerksInRun?: number;
  discoveredPerkIds?: readonly string[];
  availableRank?: AvailableRankInfo | null;
  dailyStreakSlot?: React.ReactNode;
  dailyCommunityStats?: DailyCommunityStats | null;
  dailyCommunityStatsLoading?: boolean;
  dailyPersonalStats?: DailyPersonalBestSummary;
  onProceedPostMatch: () => void;
  onEnterShopAfterPromotion: () => void;
  onRestartRun: () => void;
  onBackToMenu?: () => void;
  onOpenDailyVerification?: () => void;
  onOpenRankings?: (initialTab?: RankingScope) => void;
}

const VICTORY_CONFETTI = [
  { tx: '-190px', ty: '-130px', rot: '-140deg', color: '#fde047', delay: '0ms' },
  { tx: '-135px', ty: '-185px', rot: '125deg', color: '#34d399', delay: '30ms' },
  { tx: '-75px', ty: '-205px', rot: '-105deg', color: '#00f0ff', delay: '15ms' },
  { tx: '-18px', ty: '-215px', rot: '160deg', color: '#fde047', delay: '45ms' },
  { tx: '25px', ty: '-210px', rot: '-130deg', color: '#fb7185', delay: '25ms' },
  { tx: '80px', ty: '-195px', rot: '145deg', color: '#34d399', delay: '40ms' },
  { tx: '140px', ty: '-175px', rot: '-165deg', color: '#fde047', delay: '20ms' },
  { tx: '190px', ty: '-130px', rot: '180deg', color: '#00f0ff', delay: '35ms' },
  { tx: '-120px', ty: '-95px', rot: '95deg', color: '#34d399', delay: '60ms' },
  { tx: '120px', ty: '-95px', rot: '-95deg', color: '#fde047', delay: '55ms' },
] as const;

export const PostMatchPanel: React.FC<PostMatchPanelProps> = ({
  run,
  lang,
  soundEnabled = true,
  bestPlayPeligro = 0,
  previousBestMatchesWon = 0,
  previousBestStats,
  newPerksInRun = 0,
  discoveredPerkIds = [],
  availableRank = null,
  dailyStreakSlot,
  dailyCommunityStats = null,
  dailyCommunityStatsLoading = false,
  dailyPersonalStats,
  onProceedPostMatch,
  onEnterShopAfterPromotion,
  onRestartRun,
  onBackToMenu,
  onOpenDailyVerification,
  onOpenRankings,
}) => {
  const { lang: i18nLang, t } = useI18n();
  const activeLang = lang ?? i18nLang;
  const { phase, matchState, lastRewards, opponent, coins } = run;
  const divisionTier = t(getDivisionTierKey(run.division));
  const divisionName = t(getDivisionNameKey(run.division));
  const nextDivisionTier = t(getDivisionTierKey(run.division + 1));
  const nextDivisionName = t(getDivisionNameKey(run.division + 1));
  const totalMatchesInDiv = getMatchesInDivision(run.division);
  const rivalTheme = resolveRivalTheme(opponent);
  const isVictory = matchState.status === 'VICTORIA';
  const activeMutator = getMutatorById(
    run.dailyChallenge?.modifierId ?? null,
    run.mutatorOverride ?? null
  );
  const isShopClosedByMutator = Boolean(
    activeMutator?.reglasTienda?.({
      division: run.division,
      matchNumber: run.matchNumber,
      coins: run.coins,
      rerollCount: 0,
      rng: createMutatorRngStream(
        run.runSeed,
        run.division,
        run.matchNumber,
        0,
        'shop-rules'
      ),
    })?.closed
  );

  useEffect(() => {
    if (phase === 'POST_MATCH' && isVictory) {
      playVictoryCelebrationFx(soundEnabled);
    }
  }, [phase, isVictory, soundEnabled, matchState.config.seed]);

  let panelContent: React.ReactNode;

  if (phase === 'GAME_OVER') {
    panelContent = (
      <GameOverSummary
        run={run}
        lang={activeLang}
        soundEnabled={soundEnabled}
        previousBestMatchesWon={previousBestMatchesWon}
        previousBestStats={previousBestStats}
        newPerksInRun={newPerksInRun}
        discoveredPerkIds={discoveredPerkIds}
        availableRank={availableRank}
        dailyStreakSlot={dailyStreakSlot}
        dailyCommunityStats={dailyCommunityStats}
        dailyCommunityStatsLoading={dailyCommunityStatsLoading}
        dailyPersonalStats={dailyPersonalStats}
        onRestartRun={onRestartRun}
        onBackToMenu={onBackToMenu}
        onOpenRankings={onOpenRankings}
        onOpenDailyVerification={onOpenDailyVerification}
      />
    );
  } else if (phase === 'PROMOTED') {
    const isContinentalTrophy = run.division === 4;
    const isInfiniteClear = run.division >= 5;
    const unlockedSlot4 = run.division === 1;
    const unlockedSlot5 = run.division === 2;

    panelContent = (
      <section
        aria-label={
          isContinentalTrophy
            ? t('postMatch.promotedContinentalAria')
            : t('postMatch.promotedDivisionAria', {
                tier: nextDivisionTier,
                name: nextDivisionName,
              })
        }
        className="dugout-shelf border-2 border-[#ffd700] rounded-2xl w-full max-w-2xl mland:max-w-[720px] max-h-[90dvh] flex flex-col overflow-hidden p-3.5 [@media(max-height:700px)]:p-3 pc:p-5 shadow-[0_18px_40px_rgba(0,0,0,0.75)] animate-goal-banner"
      >
        <div className="flex items-center gap-2.5 [@media(max-height:700px)]:gap-2 pc:gap-3.5 shrink-0">
          <div className="w-11 h-11 [@media(max-height:700px)]:w-9 [@media(max-height:700px)]:h-9 pc:w-14 pc:h-14 rounded-2xl bg-gradient-to-b from-[#fde047] to-[#eab308] text-slate-950 flex items-center justify-center shrink-0">
            <Trophy className="w-6 h-6 [@media(max-height:700px)]:w-5 [@media(max-height:700px)]:h-5 pc:w-8 pc:h-8" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <div className="text-[10px] mland:text-[11px] pc:text-xs font-mono-tabular font-bold uppercase tracking-wider text-[#ffd700] truncate">
              {isContinentalTrophy
                ? t('postMatch.continentalEyebrow')
                : isInfiniteClear
                ? t('postMatch.infiniteClearedEyebrow', { season: run.infiniteSeason })
                : t('postMatch.divisionChampEyebrow', {
                    tier: divisionTier,
                    name: divisionName,
                  })}
            </div>
            <h2 className="font-display text-xl [@media(max-height:700px)]:text-lg pc:text-3xl font-bold text-white leading-tight">
              {isContinentalTrophy
                ? t('postMatch.continentalTitle')
                : isInfiniteClear
                ? t('postMatch.infiniteNextTitle', { season: run.infiniteSeason + 1 })
                : t('postMatch.promotedTitle', {
                    tier: nextDivisionTier.toUpperCase(),
                    name: nextDivisionName.toUpperCase(),
                  })}
            </h2>
          </div>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden mt-2.5 [@media(max-height:700px)]:mt-2 pc:mt-3.5 space-y-1.5 [@media(max-height:700px)]:space-y-1.5 pc:space-y-2.5">
          {unlockedSlot4 && (
            <div className="p-2.5 [@media(max-height:700px)]:p-2 pc:p-4 rounded-xl bg-emerald-500/15 border border-[#34d399]/50 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Sparkles className="w-4 h-4 pc:w-5 pc:h-5 text-[#34d399] shrink-0" aria-hidden="true" />
                <span className="text-xs pc:text-sm font-bold text-white">
                  {t('postMatch.slot4Unlocked')}
                </span>
              </div>
              <span className="font-mono-tabular text-xs font-bold text-[#34d399] shrink-0">
                {t('postMatch.slot4Badge')}
              </span>
            </div>
          )}

          {unlockedSlot5 && (
            <div className="p-2.5 [@media(max-height:700px)]:p-2 pc:p-4 rounded-xl bg-emerald-500/15 border border-[#34d399]/50 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Sparkles className="w-4 h-4 pc:w-5 pc:h-5 text-[#34d399] shrink-0" aria-hidden="true" />
                <span className="text-xs pc:text-sm font-bold text-white">
                  {t('postMatch.slot5Unlocked')}
                </span>
              </div>
              <span className="font-mono-tabular text-xs font-bold text-[#34d399] shrink-0">
                {t('postMatch.slot5Badge')}
              </span>
            </div>
          )}

          {isContinentalTrophy && (
            <div className="p-2.5 [@media(max-height:700px)]:p-2 pc:p-4 rounded-xl bg-[#00f0ff]/12 border border-[#00f0ff]/60 flex flex-col pc:flex-row pc:items-center justify-between gap-1.5 pc:gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Sparkles className="w-4 h-4 pc:w-5 pc:h-5 text-[#00f0ff] shrink-0" aria-hidden="true" />
                <div className="min-w-0">
                  <div className="text-xs pc:text-sm font-bold text-white">
                    {t('postMatch.infiniteUnlocked')}
                  </div>
                  <div className="text-[11px] [@media(max-height:700px)]:text-[11px] pc:text-xs text-cyan-100/85">
                    {t('postMatch.infiniteUnlockedDesc')}
                  </div>
                </div>
              </div>
              <span className="font-mono-tabular text-[11px] pc:text-xs font-bold text-[#00f0ff] shrink-0">
                {t('postMatch.infiniteUnlockedBadge')}
              </span>
            </div>
          )}

          {isInfiniteClear && (
            <div className="p-2.5 [@media(max-height:700px)]:p-2 pc:p-4 rounded-xl bg-[#00f0ff]/12 border border-[#00f0ff]/60 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Sparkles className="w-4 h-4 pc:w-5 pc:h-5 text-[#00f0ff] shrink-0" aria-hidden="true" />
                <span className="text-xs pc:text-sm font-bold text-white">
                  {t('postMatch.infiniteSeasonScaling', { season: run.infiniteSeason + 1 })}
                </span>
              </div>
              <span className="font-mono-tabular text-xs font-bold text-[#00f0ff] shrink-0">
                {t('postMatch.infiniteSeasonBadge', {
                  from: run.infiniteSeason,
                  to: run.infiniteSeason + 1,
                })}
              </span>
            </div>
          )}

          <div className="p-2.5 [@media(max-height:700px)]:p-2 pc:p-4 rounded-xl bg-[#ffd700]/15 border border-[#ffd700]/50 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Coins className="w-4 h-4 pc:w-5 pc:h-5 text-[#ffd700] shrink-0" aria-hidden="true" />
              <span className="text-xs pc:text-sm font-bold text-white">
                {t('postMatch.walletAfterBoss', { bonus: lastRewards?.bossBonus ?? 10 })}
              </span>
            </div>
            <span className="font-mono-tabular text-sm pc:text-base font-bold text-[#ffd700] shrink-0">
              {coins} {t('common.coinsShort')}
            </span>
          </div>
        </div>

        <div className="shrink-0 mt-3 [@media(max-height:700px)]:mt-2.5 pc:mt-4 flex flex-wrap items-center justify-between gap-2 pc:gap-3">
          <button
            type="button"
            onClick={onRestartRun}
            className="tablet-touch-target arcade-btn-slate min-h-[40px] inline-flex items-center gap-1.5 pc:gap-2 px-3 pc:px-4 py-2 [@media(max-height:700px)]:py-2 text-xs font-semibold rounded-xl cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" aria-hidden="true" />
            {t('postMatch.newRun')}
          </button>

          <button
            type="button"
            onClick={onEnterShopAfterPromotion}
            className="tablet-touch-target arcade-btn-gold animate-cta-pulse min-h-[42px] inline-flex items-center justify-center gap-1.5 pc:gap-2 px-3.5 pc:px-6 py-2 [@media(max-height:700px)]:py-2 pc:py-2.5 text-xs pc:text-sm font-bold rounded-xl cursor-pointer flex-1 pc:flex-initial"
          >
            <span className="truncate">
              {isShopClosedByMutator
                ? isContinentalTrophy
                  ? t('postMatch.ctaInfiniteClosed')
                  : isInfiniteClear
                  ? t('postMatch.ctaInfiniteNextClosed', { season: run.infiniteSeason + 1 })
                  : t('postMatch.ctaPromoteClosed', { tier: nextDivisionTier })
                : isContinentalTrophy
                ? t('postMatch.ctaInfiniteShop')
                : isInfiniteClear
                ? t('postMatch.ctaInfiniteNextShop', { season: run.infiniteSeason + 1 })
                : t('postMatch.ctaPromoteShop', { tier: nextDivisionTier })}
            </span>
            <ChevronRight className="w-4 h-4 shrink-0" aria-hidden="true" />
          </button>
        </div>
      </section>
    );
  } else if (isVictory && lastRewards) {
    panelContent = (
      <div className="relative w-full max-w-2xl mland:max-w-[740px] flex items-center justify-center">
        {/* Ráfaga de Confeti Festivo GPU (10 partículas máx) */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 flex items-center justify-center z-20"
        >
          {VICTORY_CONFETTI.map((p, idx) => (
            <span
              key={idx}
              style={
                {
                  '--tx': p.tx,
                  '--ty': p.ty,
                  '--rot': p.rot,
                  backgroundColor: p.color,
                  animationDelay: p.delay,
                } as React.CSSProperties
              }
              className="gpu-layer absolute w-3 h-5 rounded-sm animate-particle-burst"
            />
          ))}
        </div>

        <section
          aria-label={t('postMatch.victoryAria')}
          className="gpu-layer relative w-full max-h-[90dvh] overflow-y-auto mland:overflow-hidden mland:grid mland:grid-cols-[minmax(0,43fr)_minmax(0,57fr)] overflow-x-hidden rounded-2xl pc:rounded-3xl border-2 pc:border-4 border-[#fde047] border-b-[6px] pc:border-b-[8px] border-b-[#a16207] bg-gradient-to-b from-[#0b3d22] via-[#092818] to-[#061810] shadow-[0_18px_40px_rgba(0,0,0,0.75)] animate-elastic-drop"
        >
          {/* Banner Dorado de Cabecera con Rayos Solares */}
          <div className="relative px-3 py-2.5 [@media(max-height:700px)]:py-2 mland:flex mland:flex-col mland:justify-center mland:border-b-0 mland:border-r-2 mland:border-r-[#854d0e] pc:px-5 pc:py-3.5 bg-gradient-to-b from-[#fef08a] via-[#facc15] to-[#ca8a04] text-slate-950 border-b-2 pc:border-b-4 border-[#854d0e] overflow-hidden text-center">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -inset-24 flex items-center justify-center opacity-25"
            >
              <svg
                viewBox="0 0 240 240"
                className="gpu-layer w-[440px] h-[440px] animate-sunburst-spin"
              >
                {Array.from({ length: 12 }).map((_, rIdx) => (
                  <polygon
                    key={rIdx}
                    points="120,120 107,0 133,0"
                    fill="#ffffff"
                    transform={`rotate(${rIdx * 30} 120 120)`}
                  />
                ))}
              </svg>
            </div>

            <div className="relative z-10 flex flex-col items-center">
              <div className="inline-flex items-center gap-1.5 pc:gap-2 px-2.5 pc:px-3.5 py-0.5 pc:py-1 rounded-xl bg-slate-950 text-[#fde047] font-mono-tabular text-[10px] mland:text-[11px] pc:text-[11px] font-black uppercase tracking-wider pc:tracking-widest mb-1 [@media(max-height:700px)]:mb-0.5 pc:mb-1.5 max-w-full">
                <Trophy className="w-3 h-3 pc:w-3.5 pc:h-3.5 shrink-0" aria-hidden="true" />
                <span className="truncate">
                  {run.isInfiniteMode
                    ? t('divisions.infiniteTier', { season: run.infiniteSeason })
                    : `${divisionTier}: ${divisionName}`}{' '}
                  · {t('postMatch.matchBadge', { match: run.matchNumber, total: totalMatchesInDiv })}
                </span>
              </div>

              <h2
                className="font-display text-3xl [@media(max-height:700px)]:text-2xl mland:text-3xl pc:text-5xl font-black italic tracking-tight leading-none text-slate-950"
                style={{ textShadow: '0 3px 0 rgba(255,255,255,0.55)' }}
              >
                {t('postMatch.victoryTitle')}
              </h2>

              <p className="text-[11px] [@media(max-height:700px)]:text-[11px] leading-tight pc:text-xs font-extrabold text-slate-900 mt-0.5 pc:mt-1">
                {t('postMatch.victorySubtitle')}
              </p>

              {/* Marcador Final vs Escudo Rival */}
              <div className="mt-1.5 [@media(max-height:700px)]:mt-1 pc:mt-2 inline-flex items-center gap-1.5 pc:gap-2.5 px-2.5 pc:px-4 py-0.5 pc:py-1 rounded-2xl bg-slate-950/90 text-white border-2 border-white/80 font-display text-sm [@media(max-height:700px)]:text-xs pc:text-xl font-extrabold tabular-nums max-w-full">
                <span className="text-[#34d399] shrink-0">
                  {t('common.you')} {matchState.golesUsuario}
                </span>
                <span className="text-slate-400 text-xs pc:text-base shrink-0">-</span>
                <span className="text-[#ff6b6b] shrink-0">{matchState.golesRival}</span>
                <RivalCrest
                  theme={rivalTheme}
                  isBoss={opponent.matchType === 'jefe'}
                  size={18}
                  idPrefix="victory-crest"
                />
                <span className="text-xs [@media(max-height:700px)]:text-[11px] pc:text-sm text-slate-200 font-sans font-bold truncate">
                  {localizeRivalName(opponent.rivalName, activeLang)}
                </span>
              </div>
            </div>
          </div>

          {/* Libro Contable de Ingresos */}
          <div className="p-2.5 [@media(max-height:700px)]:p-2 mland:p-3 mland:flex mland:flex-col mland:justify-between mland:min-h-0 mland:overflow-hidden pc:p-5 space-y-2 [@media(max-height:700px)]:space-y-1.5 pc:space-y-3">
            <div className="mland:flex-1 mland:min-h-0 mland:overflow-y-auto mland:no-scrollbar space-y-1.5">
              <div className="text-[10px] mland:text-[11px] pc:text-xs font-mono-tabular uppercase tracking-wider text-[#ffd700] font-bold flex items-center justify-between gap-2">
                <span className="truncate">{t('postMatch.ledgerTitle')}</span>
                <span className="text-emerald-200/80 shrink-0">{t('postMatch.ledgerLoot')}</span>
              </div>

              <div className="rounded-xl pc:rounded-2xl bg-black/45 border border-white/15 divide-y divide-white/10 text-[11px] pc:text-sm font-mono-tabular overflow-hidden">
                <div className="px-2.5 py-1.5 [@media(max-height:700px)]:py-1 pc:px-4 pc:py-2 flex items-center justify-between gap-2 text-slate-200">
                  <span className="min-w-0">{t('postMatch.baseReward')}</span>
                  <span className="text-[#ffd700] font-extrabold shrink-0">
                    +{lastRewards.baseCoins} {t('common.coinsShort')}
                  </span>
                </div>
                <div className="px-2.5 py-1.5 [@media(max-height:700px)]:py-1 pc:px-4 pc:py-2 flex items-center justify-between gap-2 text-slate-200">
                  <span className="min-w-0">
                    {t('postMatch.goalAdvantage', {
                      user: matchState.golesUsuario,
                      rival: matchState.golesRival,
                    })}
                  </span>
                  <span className="text-[#ffd700] font-extrabold shrink-0">
                    +{lastRewards.goalAdvantageBonus} {t('common.coinsShort')}
                  </span>
                </div>
                <div className="px-2.5 py-1.5 [@media(max-height:700px)]:py-1 pc:px-4 pc:py-2 flex items-center justify-between gap-2 text-slate-200">
                  <span className="min-w-0">{t('postMatch.interest')}</span>
                  <span className="text-[#ffd700] font-extrabold shrink-0">
                    +{lastRewards.interestBonus} {t('common.coinsShort')}
                  </span>
                </div>
                {lastRewards.bossBonus > 0 && (
                  <div className="px-2.5 py-1.5 [@media(max-height:700px)]:py-1 pc:px-4 pc:py-2 flex items-center justify-between gap-2 bg-emerald-950/60 text-emerald-300 font-bold">
                    <span className="min-w-0 truncate">
                      {t('postMatch.bossBonus', {
                        rival: localizeRivalName(opponent.rivalName, activeLang),
                      })}
                    </span>
                    <span className="shrink-0">
                      +{lastRewards.bossBonus} {t('common.coinsShort')}
                    </span>
                  </div>
                )}
                {(lastRewards.perkBonusCoins ?? 0) > 0 && (
                  <div className="px-2.5 py-1.5 [@media(max-height:700px)]:py-1 pc:px-4 pc:py-2 flex items-center justify-between gap-2 bg-amber-950/50 text-amber-200 font-bold">
                    <span className="min-w-0 truncate">{t('postMatch.perkBonus')}</span>
                    <span className="shrink-0">
                      +{lastRewards.perkBonusCoins} {t('common.coinsShort')}
                    </span>
                  </div>
                )}
                <div className="px-2.5 py-2 [@media(max-height:700px)]:py-1.5 pc:px-4 pc:py-2.5 bg-[#ffd700]/12 flex flex-wrap items-center justify-between gap-1.5 pc:gap-2 text-xs pc:text-base font-black">
                  <span className="text-white inline-flex items-center gap-1.5 pc:gap-2">
                    <Coins className="w-4 h-4 pc:w-5 pc:h-5 text-[#ffd700]" aria-hidden="true" />
                    {t('postMatch.totalEarned')}
                  </span>
                  <span className="text-[#ffd700] text-sm pc:text-lg text-right">
                    +{lastRewards.totalCoinsEarned} {t('common.coinsShort')}{' '}
                    <span className="text-[10px] mland:text-[11px] pc:text-xs font-semibold text-emerald-200">
                      {t('postMatch.walletTotal', {
                        total: coins + lastRewards.totalCoinsEarned,
                      })}
                    </span>
                  </span>
                </div>
              </div>
            </div>

            {/* Gran Botón Pulsante de Acción */}
            <div className="shrink-0 pt-0.5 pc:pt-1 flex justify-center">
              <button
                type="button"
                onClick={onProceedPostMatch}
                className="tablet-touch-target arcade-btn-gold animate-cta-pulse w-full pc:w-auto mland:min-h-[42px] inline-flex items-center justify-center gap-2 px-4 pc:px-7 py-2.5 [@media(max-height:700px)]:py-2 pc:py-3 text-sm [@media(max-height:700px)]:text-sm pc:text-lg font-display font-black tracking-wide rounded-2xl cursor-pointer"
              >
                <span className="truncate">
                  {lastRewards.isContinentalTrophyWin
                    ? t('postMatch.ctaTrophy')
                    : lastRewards.isDivisionBossWin
                    ? run.isInfiniteMode
                      ? t('postMatch.ctaCelebrateInfinite', { season: run.infiniteSeason })
                      : t('postMatch.ctaCelebratePromotion', {
                          tier: nextDivisionTier.toUpperCase(),
                        })
                    : isShopClosedByMutator
                    ? t('postMatch.ctaNextClosed')
                    : t('postMatch.ctaEnterShop')}
                </span>
                <ChevronRight className="w-4 h-4 pc:w-6 pc:h-6 shrink-0" aria-hidden="true" />
              </button>
            </div>
          </div>
        </section>
      </div>
    );
  } else {
    // POST_MATCH Derrota
    panelContent = (
      <DefeatScreen
        run={run}
        lang={activeLang}
        soundEnabled={soundEnabled}
        bestPlayPeligro={bestPlayPeligro}
        previousBestMatchesWon={previousBestMatchesWon}
        newPerksInRun={newPerksInRun}
        discoveredPerkIds={discoveredPerkIds}
        onRestartRun={onRestartRun}
        onProceedPostMatch={onProceedPostMatch}
        onBackToMenu={onBackToMenu}
      />
    );
  }

  const overlayNode = (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t('postMatch.dialogAria')}
      className="fixed inset-0 z-[45] bg-black/75 flex items-center justify-center overlay-safe-padding overflow-hidden"
    >
      {panelContent}
    </div>
  );

  if (typeof document === 'undefined') {
    return overlayNode;
  }

  return createPortal(overlayNode, document.body);
};
