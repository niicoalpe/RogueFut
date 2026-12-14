import React from 'react';
import { AlertTriangle, CheckCircle2, Flame, Scale, XCircle, Zap } from 'lucide-react';
import { resolveDuel } from '../core';
import { resolveRivalTheme } from '../core/rivalThemes';
import { DailyModifierId, DuelOutcome, MatchOpponentMeta } from '../core/types';
import { RivalCrest, RivalCrestVector } from './RivalCrest';
import { localizeElementLabel, localizeRivalName, useI18n } from '../i18n';
import { useMobileLandscape } from '../utils/device';

interface OpponentGoalProps {
  opponent: MatchOpponentMeta;
  barraRivalBase: number;
  kickoffBarraOriginal?: number;
  maletinApplied?: boolean;
  paloWearActive?: boolean;
  adjustedDefensePreview?: number | null;
  effectiveBarPreview: number | null;
  shotPeligro: number;
  shotStage: 'idle' | 'buildup' | 'impact';
  outcome: DuelOutcome | null;
  currentChanceNumber?: number;
  chancesRegularTotal?: number;
  dailyModifierId?: DailyModifierId | null;
  activeMult?: number | null;
  isExtraTime?: boolean;
  compact?: boolean;
  hideGoalScene?: boolean;
  rivalGoals?: number;
  idPrefix?: string;
  sectionRef?: React.Ref<HTMLElement>;
}

const RAIN_STREAKS = [
  { left: '8%', delay: '0ms', duration: '0.88s' },
  { left: '24%', delay: '220ms', duration: '0.94s' },
  { left: '41%', delay: '120ms', duration: '0.86s' },
  { left: '59%', delay: '360ms', duration: '0.92s' },
  { left: '76%', delay: '180ms', duration: '0.89s' },
  { left: '91%', delay: '410ms', duration: '0.91s' },
] as const;

const FIRE_EMBERS = [
  { left: '20%', bottom: '24%', ex: '-10px', delay: '0ms', duration: '1.45s', size: 'w-2 h-2' },
  { left: '23%', bottom: '62%', ex: '10px', delay: '320ms', duration: '1.6s', size: 'w-1.5 h-1.5' },
  { left: '50%', bottom: '76%', ex: '8px', delay: '180ms', duration: '1.45s', size: 'w-1.5 h-1.5' },
  { left: '77%', bottom: '60%', ex: '-9px', delay: '510ms', duration: '1.55s', size: 'w-2 h-2' },
  { left: '80%', bottom: '22%', ex: '9px', delay: '410ms', duration: '1.65s', size: 'w-2 h-2' },
] as const;

const MUD_DRIPS = [
  { left: '21%', top: '14%', delay: '0ms', duration: '1.5s' },
  { left: '40%', top: '12%', delay: '320ms', duration: '1.6s' },
  { left: '62%', top: '12%', delay: '180ms', duration: '1.45s' },
  { left: '79%', top: '14%', delay: '460ms', duration: '1.55s' },
] as const;

const GOLD_GLINTS = [
  { left: '20%', top: '12%', delay: '0ms' },
  { left: '42%', top: '10%', delay: '450ms' },
  { left: '64%', top: '10%', delay: '900ms' },
  { left: '80%', top: '12%', delay: '300ms' },
] as const;

const OCEAN_BUBBLES = [
  { left: '28%', bottom: '28%', ex: '-6px', delay: '0ms' },
  { left: '43%', bottom: '36%', ex: '8px', delay: '360ms' },
  { left: '58%', bottom: '26%', ex: '-5px', delay: '620ms' },
  { left: '73%', bottom: '28%', ex: '-7px', delay: '210ms' },
] as const;

const CRYSTAL_SHARDS = [
  { left: '20%', sx: '-48px', sy: '-36px', srot: '-145deg', color: '#ff3838', delay: '0ms' },
  { left: '34%', sx: '-24px', sy: '-48px', srot: '120deg', color: '#fbbf24', delay: '20ms' },
  { left: '48%', sx: '6px', sy: '-54px', srot: '165deg', color: '#fde047', delay: '30ms' },
  { left: '62%', sx: '28px', sy: '-44px', srot: '-125deg', color: '#00f0ff', delay: '15ms' },
  { left: '76%', sx: '48px', sy: '-46px', srot: '140deg', color: '#34d399', delay: '25ms' },
  { left: '84%', sx: '58px', sy: '-30px', srot: '-175deg', color: '#f59e0b', delay: '5ms' },
] as const;

const IMPACT_SPARKS = [
  { sx: '-42px', sy: '-26px', srot: '-75deg', color: '#fde047' },
  { sx: '-18px', sy: '-36px', srot: '45deg', color: '#00f0ff' },
  { sx: '4px', sy: '-40px', srot: '120deg', color: '#ffffff' },
  { sx: '26px', sy: '-34px', srot: '-55deg', color: '#f59e0b' },
  { sx: '44px', sy: '-24px', srot: '85deg', color: '#ff3838' },
] as const;

export const OpponentGoal: React.FC<OpponentGoalProps> = React.memo(({
  opponent,
  barraRivalBase,
  kickoffBarraOriginal,
  maletinApplied = false,
  paloWearActive = false,
  adjustedDefensePreview = null,
  effectiveBarPreview,
  shotPeligro,
  shotStage,
  outcome,
  currentChanceNumber = 1,
  chancesRegularTotal = 4,
  dailyModifierId = null,
  activeMult = null,
  isExtraTime = false,
  compact = false,
  hideGoalScene = false,
  rivalGoals,
  idPrefix = '',
  sectionRef,
}) => {
  const { t, lang } = useI18n();
  const isMobileLandscape = useMobileLandscape();
  const headerCrestPrefix = idPrefix ? `${idPrefix}-header-crest` : 'header-crest';
  const gaugeCrestPrefix = idPrefix ? `${idPrefix}-gauge-crest` : 'gauge-crest';
  const isBoss = opponent.matchType === 'jefe';
  const isMiniBoss = opponent.matchType === 'mini-jefe';
  const isBossMud = opponent.bossModifier === 'BARRO_FISICO_60';
  const theme = resolveRivalTheme(opponent);
  const { archetype } = theme;
  const localizedElementLabel = localizeElementLabel(archetype, lang);
  const displayRivalName = localizeRivalName(opponent.rivalName, lang);

  const isGol = shotStage === 'impact' && outcome === 'GOL';
  const isPalo = shotStage === 'impact' && outcome === 'PALO';
  const isParada = shotStage === 'impact' && outcome === 'PARADA';
  const isImpactResolved = shotStage === 'impact' && effectiveBarPreview !== null;

  // Barra rival sin ruido (e = 0) y umbrales reales calculados vía resolveDuel sin duplicar constantes
  const baseDefense = adjustedDefensePreview ?? barraRivalBase;
  const minDuelBound = resolveDuel(shotPeligro, barraRivalBase, baseDefense, -Infinity);
  const neutralDuelBound = resolveDuel(shotPeligro, barraRivalBase, baseDefense, 0);
  const maxDuelBound = resolveDuel(shotPeligro, barraRivalBase, baseDefense, Infinity);

  const minEffectiveBar = minDuelBound.barraEfectiva;
  const neutralEffectiveBar = neutralDuelBound.barraEfectiva;
  const maxEffectiveBar = maxDuelBound.barraEfectiva;

  const isBalonDePlomoBlocked =
    dailyModifierId === 'BALON_DE_PLOMO' &&
    typeof activeMult === 'number' &&
    activeMult < 2.0;

  const preDuelZone: 'GOL_SEGURO' | 'EN_EL_ALAMBRE' | 'PALO_PLOMO' | 'FALLO' | null =
    shotPeligro <= 0
      ? null
      : maxDuelBound.outcome === 'GOL'
      ? isBalonDePlomoBlocked
        ? 'PALO_PLOMO'
        : 'GOL_SEGURO'
      : minDuelBound.outcome === 'GOL'
      ? isBalonDePlomoBlocked
        ? 'PALO_PLOMO'
        : 'EN_EL_ALAMBRE'
      : 'FALLO';

  const defenseValue = isImpactResolved ? effectiveBarPreview : baseDefense;
  const gaugeMax = isImpactResolved
    ? Math.max(1, effectiveBarPreview)
    : Math.max(1, maxEffectiveBar);
  const ghostWidthPct = Math.min(100, Math.max(0, (shotPeligro / gaugeMax) * 100));
  const minZonePct = Math.min(100, Math.max(0, (minEffectiveBar / gaugeMax) * 100));
  const neutralZonePct = Math.min(100, Math.max(0, (neutralEffectiveBar / gaugeMax) * 100));
  const remainingDefensePct = isGol
    ? 0
    : Math.max(0, 100 - ghostWidthPct);

  const roundedPeligro = Math.round(shotPeligro);
  const roundedDefense = Math.round(defenseValue);
  const roundedMaxBar = Math.round(maxEffectiveBar);
  const roundedMinBar = Math.round(minEffectiveBar);
  const surplusSafe = Math.max(0, roundedPeligro - roundedMaxBar);
  const missingToSafe = Math.max(1, roundedMaxBar - roundedPeligro);
  const missingToMin = Math.max(1, roundedMinBar - roundedPeligro);
  const impactSurplus = Math.max(0, roundedPeligro - roundedDefense);
  const impactMissing = Math.max(1, roundedDefense - roundedPeligro);

  const formatBarThreshold = (value: number): string => {
    const rounded = Math.round(value);
    if (rounded >= 10000) {
      const k = rounded / 1000;
      return `${k >= 100 ? Math.round(k) : Number(k.toFixed(1))}k`;
    }
    return String(rounded);
  };

  // Transformaciones del portero según fase del disparo (proporcionales al tamaño del portero)
  const keeperWrapperClass = isGol
    ? 'translate-x-[54%] translate-y-[10%] rotate-[26deg] opacity-85'
    : isParada
    ? '-translate-x-[26%] -translate-y-[7%] -rotate-12 scale-110'
    : isPalo
    ? 'translate-x-[31%] -translate-y-[3%] rotate-[12deg]'
    : shotStage === 'buildup'
    ? 'translate-y-[2.5%] scale-[1.04]'
    : 'translate-x-0 translate-y-0';

  // Trayectoria del balón arcade (proporcional al balón 5% del escenario)
  const ballClass =
    shotStage === 'idle'
      ? 'translate-y-[100%] scale-75 opacity-0'
      : shotStage === 'buildup'
      ? 'translate-y-[50%] scale-95 opacity-95'
      : isGol
      ? '-translate-x-[244%] -translate-y-[112%] scale-110 opacity-100'
      : isPalo
      ? 'translate-x-[560%] -translate-y-[185%] scale-95 opacity-100'
      : '-translate-x-[106%] -translate-y-[44%] scale-95 opacity-100';

  const neonNetStroke = isGol ? '#34d399' : theme.netColor;
  const frameStroke = isGol ? '#34d399' : theme.postStroke;

  const bossRoleHeading = isBoss
    ? t('goal.bossHeading', { name: displayRivalName.toUpperCase() })
    : isMiniBoss
    ? t('goal.miniBossHeading', { name: displayRivalName.toUpperCase() })
    : displayRivalName.toUpperCase();

  return (
    <section
      ref={sectionRef}
      data-tutorial="match-rivalbar"
      aria-label={t('goal.arenaAria')}
      style={{
        background: theme.arenaBgGradient,
        borderColor: isBoss ? '#fbbf24' : `${theme.primaryColor}88`,
      }}
      className={`relative w-full min-w-0 rounded-2xl border-2 overflow-hidden shadow-[0_8px_20px_rgba(0,0,0,0.45)] ${
        compact
          ? isMobileLandscape
            ? `mobile-goal-arena px-2 py-1 ${
                hideGoalScene
                  ? 'shrink-0'
                  : 'flex-1 min-h-0 flex flex-col gap-1 justify-between'
              }`
            : `mobile-goal-arena shrink-0 px-2 py-1 md:px-2 md:py-1 pc:px-3.5 pc:py-[clamp(8px,1.25dvh,14px)] ${
                hideGoalScene
                  ? ''
                  : 'pc:flex-1 pc:min-h-0 pc:flex pc:flex-col pc:gap-[clamp(6px,1dvh,12px)]'
              }`
          : 'px-3 sm:px-5 pt-3 sm:pt-4 pb-3.5 sm:pb-5'
      }`}
    >
      {/* Atmósfera elemental de fondo en la arena */}
      {(isBossMud || archetype === 'MUD') && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-hidden z-0"
        >
          {RAIN_STREAKS.map((drop, i) => (
            <span
              key={i}
              style={{
                left: drop.left,
                animationDelay: drop.delay,
                animationDuration: drop.duration,
              }}
              className="gpu-layer absolute top-0 w-[2px] h-7 rounded-full bg-gradient-to-b from-transparent via-sky-200/40 to-amber-200/20 rotate-[12deg] animate-boss-rain"
            />
          ))}
          <div className="absolute inset-x-0 bottom-0 h-16 bg-[radial-gradient(ellipse_at_20%_100%,rgba(92,58,28,0.45),transparent_55%),radial-gradient(ellipse_at_80%_100%,rgba(78,48,20,0.42),transparent_55%)]" />
        </div>
      )}

      {/* 1. CABECERA DE JEFE / RIVAL + ESCUDO PROCEDURAL */}
      <div
        className={`relative z-10 w-full min-w-0 shrink-0 flex items-center justify-between ${
          compact ? 'mobile-goal-header gap-1.5 pc:gap-2 mb-0.5 md:mb-1 pc:mb-0' : 'flex-wrap gap-2 sm:gap-3 mb-2 sm:mb-3'
        }`}
      >
        <div className={`flex items-center min-w-0 ${compact ? 'gap-1.5 pc:gap-2.5' : 'gap-2.5 sm:gap-3'}`}>
          <div
            className={`${
              compact
                ? 'w-5 h-5 md:w-7 md:h-7 pc:w-10 pc:h-10 rounded-md md:rounded-lg pc:rounded-xl'
                : 'w-10 h-10 sm:w-12 sm:h-12 rounded-xl'
            } flex items-center justify-center shrink-0 border-2 bg-slate-950/90`}
            style={{
              borderColor: isBoss ? '#fbbf24' : theme.primaryColor,
            }}
          >
            <RivalCrest
              theme={theme}
              isBoss={isBoss}
              size={compact ? 16 : 30}
              idPrefix={headerCrestPrefix}
            />
          </div>

          <div className="min-w-0">
            {compact ? (
              <>
                {/* Móvil (< md) y móvil apaisado: nombre y aura en una única línea */}
                <div
                  className={`mobile-goal-title-single ${
                    isMobileLandscape ? 'flex' : 'md:hidden flex'
                  } items-center gap-1 min-w-0`}
                >
                  <h2
                    className={`font-display font-extrabold text-[13px] min-[380px]:text-sm leading-none tracking-wide truncate min-w-0 ${
                      isBoss ? 'text-[#fde047]' : 'text-white'
                    }`}
                  >
                    {bossRoleHeading}
                  </h2>
                  <span className="text-white/45 text-[11px] leading-none shrink-0" aria-hidden="true">
                    ·
                  </span>
                  <span
                    style={{ color: theme.primaryColor }}
                    className="text-[11px] font-bold leading-none shrink-0 whitespace-nowrap"
                  >
                    {localizedElementLabel}
                  </span>
                  {isMobileLandscape && maletinApplied && kickoffBarraOriginal !== undefined && (
                    <span className="text-[11px] text-[#34d399] font-semibold shrink-0 whitespace-nowrap">
                      {t('goal.maletinShort')}
                    </span>
                  )}
                  {isMobileLandscape && paloWearActive && (
                    <span className="text-[11px] text-[#fb923c] font-bold shrink-0 whitespace-nowrap">
                      {t('goal.paloWearShort')}
                    </span>
                  )}
                </div>

                {/* Tablet (md:) y PC (pc:): diseño de 2 líneas optimizado */}
                <div
                  className={`mobile-goal-title-multi ${
                    isMobileLandscape ? 'hidden' : 'hidden md:block'
                  } min-w-0`}
                >
                  <h2
                    className={`font-display font-extrabold leading-none tracking-wide truncate text-sm pc:text-[clamp(1rem,2dvh,1.45rem)] ${
                      isBoss ? 'text-[#fde047]' : 'text-white'
                    }`}
                  >
                    {bossRoleHeading}
                  </h2>
                  <p className="text-emerald-100/85 flex flex-wrap items-center gap-1 text-[9px] pc:text-[11px] mt-0.5">
                    <span>
                      {opponent.isHomeGame !== false
                        ? t('common.home')
                        : t('common.away')}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span style={{ color: theme.primaryColor }} className="font-bold">
                      {localizedElementLabel}
                    </span>
                    {maletinApplied && kickoffBarraOriginal !== undefined && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-[#34d399] font-semibold">
                          {t('goal.maletinRange', {
                            from: Math.round(kickoffBarraOriginal),
                            to: Math.round(barraRivalBase),
                          })}
                        </span>
                      </>
                    )}
                    {paloWearActive && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-[#fb923c] font-bold">
                          {t('goal.paloWearShort')}
                        </span>
                      </>
                    )}
                    {rivalGoals !== undefined && (
                      <>
                        <span className="hidden pc:inline" aria-hidden="true">·</span>
                        <span className="hidden pc:inline-flex items-center font-mono-tabular font-bold text-[#ff6b6b]">
                          {t('goal.rivalGoals', { count: rivalGoals })}
                        </span>
                      </>
                    )}
                  </p>
                </div>
              </>
            ) : (
              <>
                <h2
                  className={`font-display font-extrabold leading-none tracking-wide truncate text-xl sm:text-3xl ${
                    isBoss ? 'text-[#fde047]' : 'text-white'
                  }`}
                >
                  {bossRoleHeading}
                </h2>
                <p className="text-emerald-100/85 flex flex-wrap items-center gap-1.5 text-xs mt-1">
                  <span>
                    {opponent.isHomeGame !== false
                      ? t('common.home')
                      : t('common.away')}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span style={{ color: theme.primaryColor }} className="font-bold">
                    {localizedElementLabel}
                  </span>
                  {maletinApplied && kickoffBarraOriginal !== undefined && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="text-[#34d399] font-semibold">
                        {t('goal.maletinRange', {
                          from: Math.round(kickoffBarraOriginal),
                          to: Math.round(barraRivalBase),
                        })}
                      </span>
                    </>
                  )}
                  {paloWearActive && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="text-[#fb923c] font-bold">
                        {t('goal.paloWearShort')}
                      </span>
                    </>
                  )}
                </p>
              </>
            )}
          </div>
        </div>

        {/* Estado de Amenaza del Disparo (3 zonas pre-duelo o resultado en impacto) */}
        <div className="flex items-center gap-2 text-xs font-mono-tabular font-bold shrink-0">
          {isImpactResolved && outcome ? (
            <span
              className={`inline-flex items-center gap-1 rounded-lg border whitespace-nowrap ${
                compact
                  ? isMobileLandscape
                    ? 'px-1.5 py-0.5 text-[11px]'
                    : 'px-1.5 py-0.5 text-[11px] md:text-[9px] pc:text-xs pc:px-2.5 pc:py-1'
                  : 'gap-1.5 px-2.5 py-1'
              } ${
                outcome === 'GOL'
                  ? 'bg-emerald-950/90 border-[#34d399] text-[#34d399]'
                  : outcome === 'PALO'
                  ? 'bg-amber-950/90 border-[#ffd700] text-[#ffd700]'
                  : 'bg-rose-950/90 border-rose-400 text-rose-300'
              }`}
            >
              {outcome === 'GOL' ? (
                <CheckCircle2 className={compact ? 'w-3 h-3 pc:w-3.5 pc:h-3.5' : 'w-3.5 h-3.5'} aria-hidden="true" />
              ) : outcome === 'PALO' ? (
                <Scale className={compact ? 'w-3 h-3 pc:w-3.5 pc:h-3.5' : 'w-3.5 h-3.5'} aria-hidden="true" />
              ) : (
                <XCircle className={compact ? 'w-3 h-3 pc:w-3.5 pc:h-3.5' : 'w-3.5 h-3.5'} aria-hidden="true" />
              )}
              {outcome === 'GOL'
                ? t('goal.outcomeGoal', { surplus: impactSurplus })
                : outcome === 'PALO'
                ? isBalonDePlomoBlocked && shotPeligro >= defenseValue
                  ? t('goal.outcomePostLead')
                  : t('goal.outcomePost', { missing: impactMissing })
                : t('goal.outcomeSave', { missing: impactMissing })}
            </span>
          ) : preDuelZone !== null && (
            <span
              className={`inline-flex items-center gap-1 rounded-lg border whitespace-nowrap ${
                compact
                  ? isMobileLandscape
                    ? 'px-1.5 py-0.5 text-[11px]'
                    : 'px-1.5 py-0.5 text-[11px] md:text-[9px] pc:text-xs pc:px-2.5 pc:py-1'
                  : 'gap-1.5 px-2.5 py-1'
              } ${
                preDuelZone === 'GOL_SEGURO'
                  ? 'bg-emerald-950/90 border-[#34d399] text-[#34d399]'
                  : preDuelZone === 'EN_EL_ALAMBRE' || preDuelZone === 'PALO_PLOMO'
                  ? 'bg-amber-950/90 border-[#ffd700] text-[#ffd700]'
                  : 'bg-rose-950/90 border-rose-400/80 text-rose-300'
              }`}
            >
              {preDuelZone === 'GOL_SEGURO' ? (
                <CheckCircle2 className={compact ? 'w-3 h-3 pc:w-3.5 pc:h-3.5 shrink-0' : 'w-3.5 h-3.5 shrink-0'} aria-hidden="true" />
              ) : preDuelZone === 'EN_EL_ALAMBRE' || preDuelZone === 'PALO_PLOMO' ? (
                <Scale className={compact ? 'w-3 h-3 pc:w-3.5 pc:h-3.5 shrink-0' : 'w-3.5 h-3.5 shrink-0'} aria-hidden="true" />
              ) : (
                <XCircle className={compact ? 'w-3 h-3 pc:w-3.5 pc:h-3.5 shrink-0' : 'w-3.5 h-3.5 shrink-0'} aria-hidden="true" />
              )}
              {preDuelZone === 'GOL_SEGURO'
                ? surplusSafe > 0
                  ? t('goal.zoneSureGoalPlus', { surplus: formatBarThreshold(surplusSafe) })
                  : t('goal.zoneSureGoal')
                : preDuelZone === 'PALO_PLOMO'
                ? t('goal.zonePostLead')
                : preDuelZone === 'EN_EL_ALAMBRE'
                ? t('goal.zoneWire')
                : t('goal.zoneMiss', { missing: formatBarThreshold(missingToMin) })}
            </span>
          )}
        </div>
      </div>

      {/* BANNER AMENAZANTE DE PELIGRO DEL JEFE CON FRANJAS DE PELIGRO */}
      {opponent.bossModifier !== 'NONE' && (
        <div
          className={`relative z-10 w-full min-w-0 shrink-0 hazard-stripes-bg p-[1.5px] md:p-[2px] rounded-xl ${
            compact
              ? isMobileLandscape
                ? 'mobile-goal-boss-banner mb-0'
                : 'mobile-goal-boss-banner mb-0.5 md:mb-1 pc:mb-0'
              : 'mb-3.5'
          }`}
        >
          <div
            className={`flex items-center justify-center pc:justify-between gap-2 rounded-[9px] bg-[#140d07] text-amber-200 ${
              compact ? 'px-2 py-0.5 pc:px-2.5 pc:py-1' : 'px-2.5 sm:px-3.5 py-1.5 sm:py-2 gap-2.5'
            }`}
          >
            <div className="flex items-center gap-1.5 pc:gap-2 min-w-0">
              <AlertTriangle
                className={`${compact ? 'w-3 h-3 md:w-3.5 md:h-3.5 pc:w-4 pc:h-4' : 'w-5 h-5'} text-[#fbbf24] shrink-0`}
                aria-hidden="true"
              />
              <span
                className={`font-display font-bold tracking-wide text-[#fde047] leading-tight ${
                  compact ? 'text-[11px] pc:text-[13px] truncate pc:whitespace-normal' : 'text-base sm:text-lg'
                }`}
              >
                {opponent.bossModifier === 'BARRO_FISICO_60'
                  ? t('bossMod.BARRO_FISICO_60.banner')
                  : opponent.bossModifier === 'PETRODOLARES_MIN_X2'
                  ? t('bossMod.PETRODOLARES_MIN_X2.banner')
                  : opponent.bossModifier === 'REGIMEN_PENALTIES_2'
                  ? t('bossMod.REGIMEN_PENALTIES_2.banner')
                  : t('bossMod.GALACTICOS_LAST_CHANCE_25.banner')}
              </span>
            </div>
            <span className="hidden xl:inline font-mono-tabular text-[11px] font-bold text-amber-300/90 whitespace-nowrap shrink-0">
              {opponent.bossModifier === 'GALACTICOS_LAST_CHANCE_25'
                ? currentChanceNumber >= Math.max(1, chancesRegularTotal) || isExtraTime
                  ? t('bossMod.GALACTICOS_LAST_CHANCE_25.badgeActive')
                  : t('bossMod.GALACTICOS_LAST_CHANCE_25.badgeStandby')
                : opponent.bossModifier === 'PETRODOLARES_MIN_X2'
                ? t('bossMod.PETRODOLARES_MIN_X2.badge')
                : opponent.bossModifier === 'REGIMEN_PENALTIES_2'
                ? t('bossMod.REGIMEN_PENALTIES_2.badge')
                : t('bossMod.BARRO_FISICO_60.badge')}
            </span>
          </div>
        </div>
      )}

      {/* 2. PORTERÍA TEMÁTICA EN PERSPECTIVA + AURA ELEMENTAL + PORTERO PERSONALIZADO */}
      {!hideGoalScene && (
      <div
        className={`relative z-10 w-full max-w-2xl mx-auto ${
          compact
            ? isMobileLandscape
              ? 'flex flex-1 min-h-[36px] relative'
              : 'hidden pc:flex pc:flex-1 pc:min-h-[128px] pc:relative'
            : ''
        }`}
      >
        <div
          className={`gpu-layer relative mx-auto w-full rounded-2xl overflow-hidden border bg-gradient-to-b from-[#04110b] via-[#082c1a] to-[#0b3f24] goal-stage-container flex items-center justify-center ${
            compact
              ? isMobileLandscape
                ? 'absolute inset-0 h-full'
                : 'pc:absolute pc:inset-0 h-full'
              : 'h-[146px] sm:h-[202px]'
          } ${
            isPalo ? 'animate-camera-shudder' : ''
          }`}
          style={{
            borderColor: `${theme.primaryColor}70`,
          }}
        >
          {/* Reflector de estadio tintado al club rival */}
          <div
            aria-hidden="true"
            style={{
              background: `radial-gradient(ellipse 65% 58% at 50% 10%, ${theme.spotlightColor}, transparent 72%)`,
            }}
            className="pointer-events-none absolute inset-0"
          />

          {/* Distorsión de calor alrededor de los postes (FIRE) */}
          {archetype === 'FIRE' && (
            <div
              aria-hidden="true"
              className="gpu-layer pointer-events-none absolute inset-0 animate-heat-glow"
              style={{
                background:
                  'radial-gradient(circle at 20% 48%, rgba(239,68,68,0.34), transparent 24%), radial-gradient(circle at 80% 48%, rgba(249,115,22,0.34), transparent 24%), radial-gradient(ellipse 58% 18% at 50% 12%, rgba(249,115,22,0.32), transparent 65%)',
              }}
            />
          )}

          {/* Escenario proporcional centrado para portería completa, portero, balón e impactos */}
          <div className="goal-stage-box z-10">
          {/* SVG Portería 3D Temática + Red Hexagonal + Auras SVG */}
          <svg
            viewBox="0 -12 640 212"
            className="w-full h-full block"
            preserveAspectRatio="xMidYMid meet"
            aria-hidden="true"
          >
            <defs>
              <pattern
                id="hexNeonNet"
                width="20"
                height="18"
                patternUnits="userSpaceOnUse"
              >
                <path
                  d="M5 0 L15 0 L20 9 L15 18 L5 18 L0 9 Z"
                  fill="none"
                  stroke={neonNetStroke}
                  strokeOpacity="0.48"
                  strokeWidth="1.2"
                />
              </pattern>

              <linearGradient id="goalFrameGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={theme.postStopTop} />
                <stop offset="52%" stopColor={theme.postStopMid} />
                <stop offset="100%" stopColor={theme.postStopBottom} />
              </linearGradient>

              <linearGradient id="goalFloorGlow" x1="0" y1="0" x2="0" y2="1">
                <stop
                  offset="0%"
                  stopColor={isGol ? '#34d399' : theme.primaryColor}
                  stopOpacity="0.26"
                />
                <stop offset="100%" stopColor="#052e16" stopOpacity="0.05" />
              </linearGradient>

              <clipPath id="netInteriorClip">
                <polygon points="124,22 516,22 516,152 124,152" />
              </clipPath>
            </defs>

            {/* Líneas de cal en perspectiva del área pequeña */}
            <polygon
              points="70,152 570,152 628,198 12,198"
              fill="rgba(16, 185, 129, 0.08)"
              stroke="rgba(255,255,255,0.42)"
              strokeWidth="2.2"
            />
            <line
              x1="120"
              y1="152"
              x2="520"
              y2="152"
              stroke="rgba(255,255,255,0.75)"
              strokeWidth="3"
            />
            <ellipse
              cx="320"
              cy="182"
              rx="6"
              ry="2.5"
              fill="rgba(255,255,255,0.85)"
            />

            {/* Manchas de barro en el área para Barro F.C. / MUD */}
            {(isBossMud || archetype === 'MUD') && (
              <g opacity="0.68">
                <ellipse cx="215" cy="176" rx="34" ry="7" fill="#452712" />
                <ellipse cx="428" cy="172" rx="38" ry="8" fill="#3f2310" />
                <ellipse cx="322" cy="166" rx="46" ry="6" fill="#4a2b15" />
              </g>
            )}

            {/* Fondo interior profundo de la portería */}
            <polygon
              points="160,46 480,46 516,152 124,152"
              fill="rgba(2, 12, 8, 0.72)"
            />

            {/* Red hexagonal trasera + laterales + techo */}
            <polygon
              points="160,46 480,46 480,136 160,136"
              fill="url(#hexNeonNet)"
            />
            <polygon
              points="124,22 160,46 160,136 124,152"
              fill="url(#hexNeonNet)"
              opacity="0.88"
            />
            <polygon
              points="516,22 480,46 480,136 516,152"
              fill="url(#hexNeonNet)"
              opacity="0.88"
            />
            <polygon
              points="124,22 516,22 480,46 160,46"
              fill="url(#hexNeonNet)"
              opacity="0.72"
            />
            <polygon
              points="124,152 160,136 480,136 516,152"
              fill="url(#goalFloorGlow)"
            />

            {/* Ondas fluidas de agua cian cruzando la red (OCEAN) */}
            {archetype === 'OCEAN' && (
              <g clipPath="url(#netInteriorClip)" className="gpu-layer animate-ocean-wave">
                <path
                  d="M110 62 Q175 48 240 62 T370 62 T530 62"
                  fill="none"
                  stroke="#00f0ff"
                  strokeWidth="2.4"
                  strokeOpacity="0.55"
                />
                <path
                  d="M110 92 Q175 78 240 92 T370 92 T530 92"
                  fill="none"
                  stroke="#38bdf8"
                  strokeWidth="2.2"
                  strokeOpacity="0.48"
                />
                <path
                  d="M110 120 Q175 108 240 120 T370 120 T530 120"
                  fill="none"
                  stroke="#00f0ff"
                  strokeWidth="1.8"
                  strokeOpacity="0.4"
                />
              </g>
            )}

            {/* Soportes traseros de estructura en color secundario del rival */}
            <line
              x1="160"
              y1="46"
              x2="160"
              y2="136"
              stroke={theme.netSecondaryColor}
              strokeOpacity="0.5"
              strokeWidth="2"
            />
            <line
              x1="480"
              y1="46"
              x2="480"
              y2="136"
              stroke={theme.netSecondaryColor}
              strokeOpacity="0.5"
              strokeWidth="2"
            />
            <line
              x1="160"
              y1="46"
              x2="480"
              y2="46"
              stroke={theme.netSecondaryColor}
              strokeOpacity="0.55"
              strokeWidth="2"
            />
            <line
              x1="124"
              y1="152"
              x2="160"
              y2="136"
              stroke={theme.netSecondaryColor}
              strokeOpacity="0.55"
              strokeWidth="2"
            />
            <line
              x1="516"
              y1="152"
              x2="480"
              y2="136"
              stroke={theme.netSecondaryColor}
              strokeOpacity="0.55"
              strokeWidth="2"
            />

            {/* Resplandor neón de gol dentro de la red */}
            {isGol && (
              <polygon
                points="124,22 516,22 516,152 124,152"
                fill="rgba(52, 211, 153, 0.24)"
              />
            )}

            {/* Postes frontales y larguero temático del club rival */}
            <rect
              x="118"
              y="18"
              width="10"
              height="136"
              rx="3"
              fill="url(#goalFrameGrad)"
              stroke={frameStroke}
              strokeWidth="1.3"
            />
            <rect
              x="512"
              y="18"
              width="10"
              height="136"
              rx="3"
              fill="url(#goalFrameGrad)"
              stroke={frameStroke}
              strokeWidth="1.3"
            />
            <rect
              x="118"
              y="15"
              width="404"
              height="10"
              rx="4"
              fill="url(#goalFrameGrad)"
              stroke={frameStroke}
              strokeWidth="1.4"
            />

            {/* Vetas de madera y manchas de barro en postes (MUD) */}
            {archetype === 'MUD' && (
              <g>
                <line x1="122" y1="30" x2="122" y2="144" stroke="#451a03" strokeWidth="1.4" strokeDasharray="14 8" />
                <line x1="517" y1="26" x2="517" y2="146" stroke="#451a03" strokeWidth="1.4" strokeDasharray="18 7" />
                <ellipse cx="123" cy="64" rx="7" ry="4" fill="#5c3a1c" />
                <ellipse cx="124" cy="134" rx="8" ry="5" fill="#451a03" />
                <ellipse cx="516" cy="86" rx="7" ry="4" fill="#5c3a1c" />
                <ellipse cx="517" cy="140" rx="8" ry="5" fill="#451a03" />
                <ellipse cx="265" cy="21" rx="18" ry="4.5" fill="#5c3a1c" />
                <ellipse cx="408" cy="20" rx="15" ry="4" fill="#451a03" />
              </g>
            )}

            {/* Placas de acero remachadas en las esquinas y centro (WALL) */}
            {archetype === 'WALL' && (
              <g>
                {/* Esquina superior izquierda */}
                <rect x="114" y="13" width="28" height="22" rx="3" fill="#475569" stroke="#cbd5e1" strokeWidth="1.5" />
                <circle cx="119" cy="18" r="1.6" fill="#e2e8f0" />
                <circle cx="137" cy="18" r="1.6" fill="#e2e8f0" />
                <circle cx="119" cy="30" r="1.6" fill="#e2e8f0" />
                {/* Esquina superior derecha */}
                <rect x="498" y="13" width="28" height="22" rx="3" fill="#475569" stroke="#cbd5e1" strokeWidth="1.5" />
                <circle cx="503" cy="18" r="1.6" fill="#e2e8f0" />
                <circle cx="521" cy="18" r="1.6" fill="#e2e8f0" />
                <circle cx="521" cy="30" r="1.6" fill="#e2e8f0" />
                {/* Refuerzo central del larguero */}
                <rect x="292" y="13" width="56" height="14" rx="2" fill="#334155" stroke="#34d399" strokeWidth="1.4" />
                <circle cx="298" cy="20" r="1.5" fill="#cbd5e1" />
                <circle cx="342" cy="20" r="1.5" fill="#cbd5e1" />
                {/* Placas base */}
                <rect x="115" y="138" width="16" height="16" rx="2" fill="#334155" stroke="#cbd5e1" strokeWidth="1.3" />
                <rect x="509" y="138" width="16" height="16" rx="2" fill="#334155" stroke="#cbd5e1" strokeWidth="1.3" />
              </g>
            )}

            {/* Arcos eléctricos chispeando por el larguero (LIGHTNING) */}
            {archetype === 'LIGHTNING' && (
              <g className="gpu-layer animate-electric-arc">
                <polyline
                  points="126,20 164,11 196,26 238,10 272,24 316,9 354,25 398,11 442,24 478,12 514,21"
                  fill="none"
                  stroke="#00f0ff"
                  strokeWidth="2.4"
                  strokeLinejoin="round"
                />
                <polyline
                  points="140,18 182,25 224,13 266,22 322,14 374,23 426,12 492,22"
                  fill="none"
                  stroke="#fde047"
                  strokeWidth="1.8"
                  strokeLinejoin="round"
                />
                <path d="M124 44 L112 58 L120 62 L114 78" stroke="#00f0ff" strokeWidth="2" fill="none" />
                <path d="M518 46 L530 60 L522 64 L528 80" stroke="#fde047" strokeWidth="2" fill="none" />
              </g>
            )}
          </svg>

          {/* Partículas CSS por Arquetipo Elemental */}
          {archetype === 'FIRE' && (
            <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-10">
              {FIRE_EMBERS.map((emb, i) => (
                <span
                  key={`ember-${i}`}
                  style={
                    {
                      left: emb.left,
                      bottom: emb.bottom,
                      '--ex': emb.ex,
                      animationDelay: emb.delay,
                      animationDuration: emb.duration,
                    } as React.CSSProperties
                  }
                  className={`gpu-layer absolute ${emb.size} rounded-full bg-gradient-to-t from-orange-500 to-yellow-200 animate-ember-rise`}
                />
              ))}
            </div>
          )}

          {archetype === 'MUD' && (
            <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-10">
              {MUD_DRIPS.map((drip, i) => (
                <span
                  key={`mud-drip-${i}`}
                  style={{
                    left: drip.left,
                    top: drip.top,
                    animationDelay: drip.delay,
                    animationDuration: drip.duration,
                  }}
                  className="gpu-layer absolute w-1.5 h-3 rounded-b-full bg-gradient-to-b from-amber-700 to-[#451a03] animate-mud-drip"
                />
              ))}
            </div>
          )}

          {archetype === 'GOLD' && (
            <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-10">
              {GOLD_GLINTS.map((glint, i) => (
                <span
                  key={`gold-glint-${i}`}
                  style={{
                    left: glint.left,
                    top: glint.top,
                    animationDelay: glint.delay,
                  }}
                  className="gpu-layer absolute text-white text-sm font-bold animate-diamond-glint select-none"
                >
                  ✦
                </span>
              ))}
            </div>
          )}

          {archetype === 'OCEAN' && (
            <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-10">
              {OCEAN_BUBBLES.map((bub, i) => (
                <span
                  key={`bub-${i}`}
                  style={
                    {
                      left: bub.left,
                      bottom: bub.bottom,
                      '--ex': bub.ex,
                      animationDelay: bub.delay,
                    } as React.CSSProperties
                  }
                  className="gpu-layer absolute w-2 h-2 rounded-full border border-[#00f0ff] bg-cyan-200/45 animate-ember-rise"
                />
              ))}
            </div>
          )}

          {/* PORTERO JEFE PERSONALIZADO CON EQUIPACIÓN Y ESCUDO DEL CLUB RIVAL */}
          <div
            className={`gpu-layer absolute bottom-[16%] left-1/2 -translate-x-1/2 h-[57.5%] aspect-[136/122] transition-[transform,opacity] duration-300 ease-out pointer-events-none ${keeperWrapperClass}`}
          >
            <div className={`w-full h-full ${shotStage === 'idle' ? 'gpu-layer animate-keeper-idle' : ''}`}>
              <svg
                viewBox="0 0 136 122"
                className="w-full h-full block overflow-visible"
                fill="none"
                aria-hidden="true"
              >
                <defs>
                  <linearGradient id="keeperArmor" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={theme.primaryColor} />
                    <stop offset="100%" stopColor={theme.secondaryColor} />
                  </linearGradient>
                  <linearGradient id="gloveNeon" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor={theme.accentColor} />
                    <stop offset="100%" stopColor={theme.primaryColor} />
                  </linearGradient>
                  <clipPath id="keeperTorsoClip">
                    <path d="M41 38 L95 38 L89 75 L47 75 Z" />
                  </clipPath>
                </defs>

                {/* Sombra atlética en el césped */}
                <ellipse cx="68" cy="116" rx="34" ry="5.5" fill="rgba(0,0,0,0.55)" />

                {/* Medias con franjas en los colores del equipo rival */}
                <path
                  d="M50 82 L43 108 L54 108 L60 84 Z"
                  fill={theme.socksPrimary}
                  stroke="#0f172a"
                  strokeWidth="1.5"
                />
                <path
                  d="M86 82 L93 108 L82 108 L76 84 Z"
                  fill={theme.socksPrimary}
                  stroke="#0f172a"
                  strokeWidth="1.5"
                />
                {/* Franjas superiores de las medias */}
                <line x1="47.5" y1="92" x2="57.5" y2="92" stroke={theme.socksStripe} strokeWidth="2.8" />
                <line x1="78.5" y1="92" x2="88.5" y2="92" stroke={theme.socksStripe} strokeWidth="2.8" />

                {/* Botas con tacos */}
                <rect x="38" y="106" width="17" height="7" rx="3" fill="#f8fafc" stroke="#0f172a" strokeWidth="1.5" />
                <rect x="81" y="106" width="17" height="7" rx="3" fill="#f8fafc" stroke="#0f172a" strokeWidth="1.5" />

                {/* Pantalón acolchado */}
                <path
                  d="M47 72 H89 L91 88 H74 L68 81 L62 88 H45 Z"
                  fill={theme.shortsColor}
                  stroke={theme.primaryColor}
                  strokeOpacity="0.6"
                  strokeWidth="1.5"
                />

                {/* Camiseta del Portero con patrón temático del club */}
                <path
                  d="M41 38 L95 38 L89 75 L47 75 Z"
                  fill="url(#keeperArmor)"
                />
                <g clipPath="url(#keeperTorsoClip)">
                  {theme.jerseyPattern === 'stripes' && (
                    <>
                      <rect x="48" y="38" width="7" height="38" fill={theme.secondaryColor} opacity="0.7" />
                      <rect x="64.5" y="38" width="7" height="38" fill={theme.secondaryColor} opacity="0.7" />
                      <rect x="81" y="38" width="7" height="38" fill={theme.secondaryColor} opacity="0.7" />
                    </>
                  )}
                  {theme.jerseyPattern === 'sash' && (
                    <polygon
                      points="38,68 88,34 98,44 48,78"
                      fill={theme.secondaryColor}
                      opacity="0.78"
                    />
                  )}
                  {theme.jerseyPattern === 'halves' && (
                    <rect x="68" y="38" width="28" height="38" fill={theme.secondaryColor} opacity="0.65" />
                  )}
                  {theme.jerseyPattern === 'hoops' && (
                    <>
                      <rect x="41" y="48" width="54" height="7" fill={theme.secondaryColor} opacity="0.75" />
                      <rect x="41" y="62" width="54" height="7" fill={theme.secondaryColor} opacity="0.75" />
                    </>
                  )}
                  {theme.jerseyPattern === 'armored' && (
                    <>
                      <polygon points="44,44 68,54 92,44 88,75 48,75" fill="#1e293b" opacity="0.55" />
                      <line x1="68" y1="38" x2="68" y2="75" stroke={theme.secondaryColor} strokeWidth="1.8" />
                    </>
                  )}
                </g>
                <path
                  d="M41 38 L95 38 L89 75 L47 75 Z"
                  fill="none"
                  stroke={isBoss ? '#fde047' : theme.accentColor}
                  strokeWidth="2.2"
                />

                {/* Hombreras imponentes */}
                <path
                  d="M35 39 L48 34 L50 47 L37 49 Z"
                  fill={theme.secondaryColor}
                  stroke={theme.accentColor}
                  strokeWidth="1.4"
                />
                <path
                  d="M101 39 L88 34 L86 47 L99 49 Z"
                  fill={theme.secondaryColor}
                  stroke={theme.accentColor}
                  strokeWidth="1.4"
                />

                {/* Escudo Procedural del Club Rival estampado en el pecho */}
                <g transform="translate(58.5, 46) scale(0.59)">
                  <RivalCrestVector
                    theme={theme}
                    isBoss={isBoss}
                    clipId="keeper-chest-crest"
                  />
                </g>

                {/* Brazos y Guantes de Reflejos en colores del equipo rival */}
                <g className={shotStage === 'idle' ? 'gpu-layer animate-keeper-gloves' : ''}>
                  <path
                    d="M41 44 L21 37 L15 26"
                    stroke={theme.primaryColor}
                    strokeWidth="9.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <path
                    d="M95 44 L115 37 L121 26"
                    stroke={theme.primaryColor}
                    strokeWidth="9.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />

                  {/* Aura de guantes reflectantes */}
                  <circle
                    cx="14"
                    cy="24"
                    r="12"
                    fill={theme.glowColor}
                    opacity={shotStage === 'buildup' || isParada ? 0.78 : 0.45}
                  />
                  <circle
                    cx="122"
                    cy="24"
                    r="12"
                    fill={theme.glowColor}
                    opacity={shotStage === 'buildup' || isParada ? 0.78 : 0.45}
                  />

                  {/* Guante Izquierdo */}
                  <rect
                    x="5"
                    y="14"
                    width="18"
                    height="20"
                    rx="6"
                    fill="url(#gloveNeon)"
                    stroke="#0f172a"
                    strokeWidth="2"
                  />
                  <line x1="9" y1="20" x2="19" y2="20" stroke="#0f172a" strokeWidth="1.8" />

                  {/* Guante Derecho */}
                  <rect
                    x="113"
                    y="14"
                    width="18"
                    height="20"
                    rx="6"
                    fill="url(#gloveNeon)"
                    stroke="#0f172a"
                    strokeWidth="2"
                  />
                  <line x1="117" y1="20" x2="127" y2="20" stroke="#0f172a" strokeWidth="1.8" />
                </g>

                {/* Cabeza + Cinta o Corona de Jefe */}
                <circle
                  cx="68"
                  cy="22"
                  r="12"
                  fill="#fed7aa"
                  stroke="#0f172a"
                  strokeWidth="2"
                />
                {isBoss ? (
                  <path
                    d="M55 17 L58 7 L64 13 L68 5 L72 13 L78 7 L81 17 Z"
                    fill="#fbbf24"
                    stroke="#0f172a"
                    strokeWidth="1.6"
                  />
                ) : (
                  <path
                    d="M56 17 C60 9, 76 9, 80 17 Z"
                    fill={theme.secondaryColor}
                    stroke="#0f172a"
                    strokeWidth="1.5"
                  />
                )}
                {/* Visor de reflejos */}
                <path d="M58 21 H78 L75 26 H61 Z" fill="#0f172a" />
                <rect
                  x="61"
                  y="22.5"
                  width="5"
                  height="2"
                  rx="1"
                  fill={isGol ? '#ef4444' : theme.primaryColor}
                />
                <rect
                  x="70"
                  y="22.5"
                  width="5"
                  height="2"
                  rx="1"
                  fill={isGol ? '#ef4444' : theme.primaryColor}
                />
              </svg>
            </div>
          </div>

          {/* Barrera de Energía Blindada y Chispas Rojas en ¡PARADÓN! */}
          {isParada && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 flex items-center justify-center z-20"
            >
              <svg
                viewBox="0 0 180 120"
                className="gpu-layer h-[53%] w-auto aspect-[180/120] -translate-x-[9%] translate-y-[6%] animate-goal-banner"
              >
                <defs>
                  <linearGradient id="armorShieldGrad" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="#ff3838" stopOpacity="0.65" />
                    <stop offset="50%" stopColor="#fca5a5" stopOpacity="0.28" />
                    <stop offset="100%" stopColor="#b91c1c" stopOpacity="0.72" />
                  </linearGradient>
                </defs>
                <path
                  d="M28 84 C44 26, 136 26, 152 84"
                  fill="url(#armorShieldGrad)"
                  stroke="#ff3838"
                  strokeWidth="4"
                  strokeLinecap="round"
                />
                <path
                  d="M44 80 C56 38, 124 38, 136 80"
                  fill="none"
                  stroke="#fecaca"
                  strokeWidth="2"
                  strokeDasharray="6 5"
                />
                <line x1="78" y1="48" x2="36" y2="20" stroke="#ff6b6b" strokeWidth="3" strokeLinecap="round" />
                <line x1="88" y1="46" x2="54" y2="14" stroke="#fde047" strokeWidth="2.2" strokeLinecap="round" />
                <line x1="72" y1="58" x2="26" y2="42" stroke="#ef4444" strokeWidth="2.5" strokeLinecap="round" />
              </svg>

              <div className="gpu-layer absolute bottom-[35%] left-[42%] w-[10%] aspect-square rounded-full border-4 border-[#ef4444] animate-shockwave-ring" />

              {IMPACT_SPARKS.map((sp, idx) => (
                <span
                  key={`parada-sp-${idx}`}
                  style={
                    {
                      left: '44%',
                      top: '56%',
                      '--sx': sp.sx,
                      '--sy': sp.sy,
                      '--srot': sp.srot,
                      backgroundColor: idx % 2 === 0 ? '#ef4444' : '#fca5a5',
                    } as React.CSSProperties
                  }
                  className="gpu-layer absolute w-3 h-1 rounded-full animate-crystal-shard"
                />
              ))}
            </div>
          )}

          {/* Onda de Choque Metálica y Chispas desde el Poste en ¡AL PALO! */}
          {isPalo && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute top-[6%] right-[19%] w-[9%] aspect-square z-20 flex items-center justify-center"
            >
              <div className="gpu-layer absolute inset-0 rounded-full border-4 border-[#fde047] animate-shockwave-ring" />
              <div
                style={{ animationDelay: '90ms' }}
                className="gpu-layer absolute inset-1 rounded-full border-2 border-white animate-shockwave-ring"
              />
              {IMPACT_SPARKS.map((sp, idx) => (
                <span
                  key={`palo-sp-${idx}`}
                  style={
                    {
                      '--sx': sp.sx,
                      '--sy': sp.sy,
                      '--srot': sp.srot,
                      backgroundColor: idx % 2 === 0 ? '#fde047' : '#ffffff',
                    } as React.CSSProperties
                  }
                  className="gpu-layer absolute w-3.5 h-1 rounded-full animate-crystal-shard"
                />
              ))}
            </div>
          )}

          {/* Balón Arcade con estela luminosa */}
          <div
            className={`gpu-layer absolute bottom-[17%] left-1/2 -translate-x-1/2 w-[5%] aspect-square transition-[transform,opacity] duration-300 ease-out pointer-events-none ${ballClass}`}
          >
            <div
              className={`w-full h-full rounded-full bg-white border-2 flex items-center justify-center ${
                isGol
                  ? 'border-[#34d399] ring-2 ring-[#ffd700]'
                  : 'border-[#00f0ff] ring-2 ring-slate-950'
              }`}
            >
              <div className="w-[38%] h-[38%] rounded-full bg-slate-900" />
            </div>
          </div>
          </div>
        </div>
      </div>
      )}

      {/* 3. MEDIDOR DE DEFENSA TEMÁTICO CON ESCUDO ILUMINADO JUNTO A LA BARRA */}
      <div
        className={`gpu-layer relative z-10 w-full min-w-0 shrink-0 max-w-2xl mx-auto rounded-xl bg-gradient-to-b from-slate-900 via-[#151822] to-slate-950 border-2 shadow-[0_6px_14px_rgba(0,0,0,0.45)] ${
          compact ? 'mobile-goal-gauge-box mt-0 pc:mt-0 px-1.5 py-0.5 md:p-1 pc:px-2.5 pc:py-[clamp(6px,1dvh,11px)]' : 'mt-3 p-2.5 sm:p-3'
        } ${
          shotStage === 'impact' ? 'animate-gauge-shake' : ''
        }`}
          style={{
            borderColor: isGol
              ? '#34d399'
              : isPalo
              ? '#ffd700'
              : isParada
              ? '#ef4444'
              : theme.primaryColor,
          }}
        >
          {/* Soportes metálicos laterales blindados */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -left-1.5 top-2 bottom-2 w-2.5 rounded-l-md bg-gradient-to-b from-slate-300 via-slate-500 to-slate-700 border border-slate-950"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -right-1.5 top-2 bottom-2 w-2.5 rounded-r-md bg-gradient-to-b from-slate-300 via-slate-500 to-slate-700 border border-slate-950"
          />

          {/* Pop-up de Daño Crítico / Rotura al disparar */}
          {shotStage === 'impact' && (
            <div className={`gpu-layer pointer-events-none absolute left-1/2 -translate-x-1/2 z-30 animate-damage-blast ${isMobileLandscape ? '-top-2' : '-top-7'}`}>
              <div
                className={`inline-flex items-center gap-1.5 px-3 py-0.5 rounded-xl border-2 font-display ${isMobileLandscape ? 'text-sm' : 'text-xl sm:text-2xl px-3.5 py-1'} font-extrabold tracking-wide whitespace-nowrap ${
                  isGol
                    ? 'bg-gradient-to-r from-[#fde047] to-[#34d399] text-slate-950 border-white'
                    : isPalo
                    ? 'bg-gradient-to-r from-amber-500 to-orange-600 text-white border-amber-200'
                    : 'bg-gradient-to-r from-rose-600 to-red-800 text-white border-rose-200'
                }`}
              >
                <Zap className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>
                  -{Math.round(shotPeligro)}{' '}
                  {isGol
                    ? t('goal.blastCritical')
                    : isPalo
                    ? t('goal.blastPost')
                    : t('goal.blastBlocked')}
                </span>
              </div>
            </div>
          )}

          {/* Chispas de impacto sobre la barra */}
          {shotStage === 'impact' && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 flex items-center justify-center z-20"
            >
              {IMPACT_SPARKS.map((sp, sIdx) => (
                <span
                  key={sIdx}
                  style={
                    {
                      '--sx': sp.sx,
                      '--sy': sp.sy,
                      '--srot': sp.srot,
                      backgroundColor: sp.color,
                    } as React.CSSProperties
                  }
                  className="gpu-layer absolute w-2.5 h-1 rounded-full animate-crystal-shard"
                />
              ))}
            </div>
          )}

          {/* Fragmentos de cristal volando cuando se rompe la defensa (GOL) */}
          {isGol && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 z-30"
            >
              {CRYSTAL_SHARDS.map((shard, idx) => (
                <span
                  key={idx}
                  style={
                    {
                      left: shard.left,
                      top: '55%',
                      '--sx': shard.sx,
                      '--sy': shard.sy,
                      '--srot': shard.srot,
                      animationDelay: shard.delay,
                      backgroundColor: shard.color,
                      clipPath: 'polygon(50% 0%, 100% 38%, 72% 100%, 8% 72%)',
                    } as React.CSSProperties
                  }
                  className="gpu-layer absolute w-4 h-4 animate-crystal-shard"
                />
              ))}
            </div>
          )}

          <div className={`flex items-center ${compact ? 'gap-1.5 pc:gap-3' : 'gap-2.5 sm:gap-3'}`}>
            {/* Escudo iluminado del Club Rival junto a la Barra de Defensa (oculto en móvil < md porque ya está en cabecera) */}
            <div
              className={`${
                compact
                  ? isMobileLandscape
                    ? 'mobile-goal-gauge-crest hidden'
                    : 'mobile-goal-gauge-crest hidden md:flex w-7 h-8 pc:w-9 pc:h-10 rounded-lg pc:rounded-xl'
                  : 'flex w-10 h-11 sm:w-11 sm:h-12 rounded-xl'
              } bg-slate-950 border items-center justify-center shrink-0`}
              style={{
                borderColor: `${theme.primaryColor}bb`,
              }}
            >
              <RivalCrest
                theme={theme}
                isBoss={isBoss}
                size={compact ? 18 : 28}
                idPrefix={gaugeCrestPrefix}
              />
            </div>

            <div className="flex-1 min-w-0">
              {/* Lectura numérica superior de la Barra Rival y Peligro estimado */}
              <div
                className={`flex items-center justify-between gap-1 pc:gap-2 font-mono-tabular px-0.5 ${
                  compact
                    ? isMobileLandscape
                      ? 'flex-nowrap text-[11px] mb-0.5'
                      : 'flex-nowrap text-[11px] md:text-[9px] pc:text-xs mb-0.5 pc:mb-1'
                    : 'flex-wrap text-[11px] sm:text-xs mb-1.5'
                }`}
              >
                <div className="flex items-center gap-1 min-w-0">
                  <Flame
                    className="w-3 h-3 pc:w-4 pc:h-4 shrink-0"
                    style={{ color: isGol ? '#34d399' : theme.primaryColor }}
                    aria-hidden="true"
                  />
                  <span className="font-extrabold uppercase tracking-wider text-slate-100 truncate">
                    {isImpactResolved
                      ? t('goal.barDuel', { rival: displayRivalName })
                      : compact
                      ? t('goal.barShort')
                      : t('goal.barWithRival', { rival: displayRivalName })}
                  </span>
                  {compact && maletinApplied && kickoffBarraOriginal !== undefined && (
                    <span className={`${isMobileLandscape ? '' : 'md:hidden '}text-[#34d399] font-bold shrink-0`}>
                      {t('goal.maletinShort')}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-1 pc:gap-1.5 shrink-0 whitespace-nowrap">
                  <span className="text-[#00f0ff] font-bold">
                    <span className={compact ? 'hidden pc:inline' : ''}>{t('goal.estDangerPrefix')}</span>
                    {Math.round(shotPeligro)}
                  </span>
                  <span className="text-slate-500">/</span>
                  <span
                    className={`text-[#ffd700] font-extrabold ${
                      compact
                        ? isMobileLandscape
                          ? 'text-[11px]'
                          : 'text-[11px] md:text-[10px] pc:text-sm'
                        : 'text-xs sm:text-sm'
                    }`}
                  >
                    {Math.round(defenseValue)}
                  </span>
                  {!isImpactResolved && (
                    <span className="hidden min-[380px]:inline text-amber-200/80 font-semibold">
                      (±10%)
                    </span>
                  )}
                </div>
              </div>

              {/* Trinchera del peligrómetro con banda visual ±10% ("En el alambre") y escala GPU-only */}
              <div className={`relative rounded-lg bg-[#090b10] border-2 border-slate-600/80 overflow-hidden ${compact ? 'mobile-goal-gauge-track h-[16px] min-[390px]:h-[18px] md:h-4 pc:h-[clamp(18px,2.3dvh,24px)]' : 'h-6 sm:h-7'}`}>
                {/* Núcleo de energía temático continuo en color primario del club rival */}
                <div
                  className="gpu-layer absolute inset-0 origin-right transition-[transform,opacity] duration-200 ease-out opacity-70"
                  style={{
                    transform: isGol
                      ? 'scaleX(0)'
                      : `scaleX(${remainingDefensePct / 100})`,
                    opacity: isGol ? 0 : 0.7,
                    background: isGol ? undefined : theme.gaugeTrackGradient,
                  }}
                />

                {/* Franja ±10% ("En el alambre") previa al disparo */}
                {!isImpactResolved && minZonePct < 100 && (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-y-0 right-0 border-l-2 border-[#ffd700]/90 bg-amber-400/20"
                    style={{
                      left: `${minZonePct}%`,
                      backgroundImage:
                        'repeating-linear-gradient(-45deg, rgba(251,191,36,0.18) 0px, rgba(251,191,36,0.18) 4px, transparent 4px, transparent 8px)',
                    }}
                  />
                )}

                {/* Marca central de la Barra Rival nominal (sin ruido) */}
                {!isImpactResolved && (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-y-0 w-[2px] -translate-x-1/2 bg-white/75"
                    style={{ left: `${neutralZonePct}%` }}
                  />
                )}

                {/* Barra de Peligro estimado de la cadena actual (scaleX GPU-only) */}
                {ghostWidthPct > 0 && (
                  <div
                    className={`gpu-layer absolute inset-0 origin-left transition-transform duration-200 ease-out ${
                      isImpactResolved
                        ? isGol
                          ? 'bg-gradient-to-r from-[#00f0ff] via-[#34d399] to-[#fde047]'
                          : isPalo
                          ? 'bg-gradient-to-r from-sky-500 via-[#00f0ff] to-[#fbbf24]'
                          : 'bg-gradient-to-r from-rose-600 via-sky-500 to-[#00f0ff]'
                        : preDuelZone === 'GOL_SEGURO'
                        ? 'bg-gradient-to-r from-[#00f0ff] via-[#34d399] to-[#fde047]'
                        : preDuelZone === 'EN_EL_ALAMBRE' || preDuelZone === 'PALO_PLOMO'
                        ? 'bg-gradient-to-r from-sky-500 via-[#00f0ff] to-[#fbbf24] animate-ghost-pulse'
                        : 'bg-gradient-to-r from-rose-600/85 via-sky-500 to-[#00f0ff] animate-ghost-pulse'
                    }`}
                    style={{ transform: `scaleX(${ghostWidthPct / 100})` }}
                  />
                )}

                {/* Brillo cristalino superior estilo arcade */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 top-0 h-2 bg-gradient-to-b from-white/25 to-transparent"
                />

                {/* Estado legible de la zona sobre la barra */}
                <div
                  className={`relative z-10 h-full px-2 pc:px-3 flex items-center justify-between gap-1.5 font-mono-tabular font-black uppercase tracking-wider ${
                    compact
                      ? isMobileLandscape
                        ? 'text-[11px]'
                        : 'text-[10.5px] min-[380px]:text-[11px] md:text-[9px] pc:text-[11px]'
                      : 'text-[10px] pc:text-[11px]'
                  }`}
                  style={{ textShadow: '0 1px 2px rgba(0,0,0,0.95)' }}
                >
                  <span className="text-white truncate">
                    {isImpactResolved
                      ? isGol
                        ? t('goal.trackGoal')
                        : isPalo
                        ? t('goal.trackPost')
                        : t('goal.trackSave')
                      : shotPeligro <= 0
                      ? t('goal.trackEmpty')
                      : preDuelZone === 'GOL_SEGURO'
                      ? t('goal.trackSureGoal')
                      : preDuelZone === 'PALO_PLOMO'
                      ? t('goal.trackPostLead')
                      : preDuelZone === 'EN_EL_ALAMBRE'
                      ? t('goal.trackWire')
                      : t('goal.trackMiss')}
                  </span>
                  <span className="text-white shrink-0 whitespace-nowrap">
                    {isImpactResolved
                      ? isGol
                        ? t('goal.trackOver', { surplus: impactSurplus })
                        : t('goal.trackLeft', { missing: impactMissing })
                      : shotPeligro <= 0
                      ? `${formatBarThreshold(minEffectiveBar)}–${formatBarThreshold(maxEffectiveBar)}`
                      : preDuelZone === 'GOL_SEGURO'
                      ? t('goal.trackMax', { surplus: formatBarThreshold(surplusSafe) })
                      : preDuelZone === 'PALO_PLOMO'
                      ? t('goal.trackNeedMult')
                      : preDuelZone === 'EN_EL_ALAMBRE'
                      ? t('goal.trackToSure', { missing: formatBarThreshold(missingToSafe) })
                      : t('goal.trackToWire', { missing: formatBarThreshold(missingToMin) })}
                  </span>
                </div>
              </div>

              {/* Leyenda compacta de los 3 umbrales calculados con resolveDuel */}
              <div
                className={`mt-0.5 md:mt-1 pc:mt-1.5 flex items-center justify-between gap-1 font-mono-tabular leading-none ${
                  compact
                    ? isMobileLandscape
                      ? 'mobile-goal-thresholds text-[11px]'
                      : 'mobile-goal-thresholds pc:flex-wrap pc:gap-x-2 pc:gap-y-0.5 text-[9px] min-[390px]:text-[9.5px] md:text-[9px] pc:text-[10px] xl:text-[11px]'
                    : 'text-[10px] sm:text-[11px]'
                }`}
              >
                {isImpactResolved ? (
                  <span className="text-slate-300/90 font-semibold">
                    {t('goal.effectiveBar', { value: Math.round(defenseValue) })}
                  </span>
                ) : (
                  <>
                    <span
                      className={`whitespace-nowrap ${
                        preDuelZone === 'FALLO'
                          ? 'text-rose-300 font-extrabold underline decoration-rose-400/80 underline-offset-2'
                          : 'text-rose-300/80 font-semibold'
                      }`}
                    >
                      {t('goal.legendMiss', { value: formatBarThreshold(minEffectiveBar) })}
                    </span>
                    <span
                      className={`whitespace-nowrap ${
                        preDuelZone === 'EN_EL_ALAMBRE'
                          ? 'text-[#ffd700] font-extrabold underline decoration-[#ffd700]/80 underline-offset-2'
                          : 'text-amber-200/85 font-semibold'
                      }`}
                    >
                      {isMobileLandscape ? t('goal.legendWireShort') : t('goal.legendWire')} {formatBarThreshold(minEffectiveBar)}–{formatBarThreshold(maxEffectiveBar)}
                    </span>
                    <span
                      className={`whitespace-nowrap ${
                        preDuelZone === 'GOL_SEGURO'
                          ? 'text-[#34d399] font-extrabold underline decoration-[#34d399]/80 underline-offset-2'
                          : 'text-emerald-300/85 font-semibold'
                      }`}
                    >
                      {isMobileLandscape ? t('goal.legendGoalShort') : t('goal.legendGoal')} ≥{formatBarThreshold(maxEffectiveBar)}
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
    </section>
  );
});
OpponentGoal.displayName = 'OpponentGoal';
