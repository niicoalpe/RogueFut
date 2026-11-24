import React from 'react';
import {
  AlertTriangle,
  Award,
  ChevronRight,
  Coins,
  Flame,
  Heart,
  Play,
  RotateCcw,
  ShieldAlert,
  Swords,
  Trophy,
  Zap,
} from 'lucide-react';
import { DIVISIONS, getMatchesInDivision } from '../core';
import {
  ChanceRecord,
  DuelOutcome,
  MatchConfig,
  MatchOpponentMeta,
  MatchState,
  MatchType,
} from '../core/types';
import { PitchCollectibleCard } from './CollectibleCard';
import { PegadaIcon } from './PegadaIcon';

interface MatchSimulatorProps {
  matchState: MatchState;
  coins: number;
  lastResolvedRecord: ChanceRecord | null;
  runMode?: boolean;
  opponent?: MatchOpponentMeta;
  onUpdateConfig?: (partial: Partial<MatchConfig>) => void;
  onGenerateChance: () => void;
  onSelectRevulsivo: (slotIndex: number | null) => void;
  onResolveDuel: () => void;
  onProceedPostMatch?: () => void;
  onAdvanceNextMatch?: () => void;
  onResetMatch?: () => void;
}

const OUTCOME_DISPLAY: Record<
  DuelOutcome,
  { label: string; badgeClass: string; textClass: string }
> = {
  GOL: {
    label: '¡GOLAZO!',
    badgeClass:
      'text-emerald-950 bg-[#34d399] border-emerald-200 shadow-[0_0_20px_rgba(52,211,153,0.45)]',
    textClass: 'text-[#34d399]',
  },
  PALO: {
    label: 'AL PALO',
    badgeClass:
      'text-amber-950 bg-[#ffd700] border-amber-200 shadow-[0_0_20px_rgba(255,215,0,0.4)]',
    textClass: 'text-[#ffd700]',
  },
  PARADA: {
    label: 'PARADA',
    badgeClass:
      'text-white bg-[#ef4444] border-rose-300 shadow-[0_0_20px_rgba(239,68,68,0.4)]',
    textClass: 'text-[#ff6b6b]',
  },
};

const MATCH_TYPE_LABELS: Record<MatchType, string> = {
  normal: 'Normal (1.0x)',
  'mini-jefe': 'Mini-Jefe (1.25x)',
  jefe: 'Jefe (1.50x)',
};

export const MatchSimulator: React.FC<MatchSimulatorProps> = ({
  matchState,
  coins,
  lastResolvedRecord,
  runMode = false,
  opponent,
  onUpdateConfig,
  onGenerateChance,
  onSelectRevulsivo,
  onResolveDuel,
  onProceedPostMatch,
  onAdvanceNextMatch,
  onResetMatch,
}) => {
  const {
    config,
    divisionInfo,
    golesRival,
    golesUsuario,
    barraRivalBase,
    chancesRegularTotal,
    status,
    lives,
    pendingChance,
    history,
  } = matchState;

  const isMatchFinished = status === 'VICTORIA' || status === 'DERROTA';

  const activeFichas = pendingChance
    ? pendingChance.calculation.finalFichas
    : lastResolvedRecord
    ? lastResolvedRecord.calculation.finalFichas
    : 0;
  const activeMult = pendingChance
    ? pendingChance.calculation.finalMult
    : lastResolvedRecord
    ? lastResolvedRecord.calculation.finalMult
    : 1;
  const activePeligro = pendingChance
    ? pendingChance.calculation.peligro
    : lastResolvedRecord
    ? lastResolvedRecord.calculation.peligro
    : 0;

  return (
    <section
      aria-label="Estadio del Partido"
      className="relative rounded-2xl border-2 border-white/30 bg-[#0b3d22]/85 shadow-[0_18px_40px_rgba(0,0,0,0.5)] overflow-hidden"
    >
      {/* Línea de medio campo de cal blanca */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-1/2 border-t border-white/15"
      />

      {/* Barra Superior: Modo Sandbox vs Modo Temporada */}
      {!runMode && onUpdateConfig ? (
        <div className="relative z-10 px-5 py-3.5 border-b border-white/20 bg-black/35 flex flex-wrap items-end gap-3">
          <label className="flex flex-col gap-1 text-xs font-medium text-emerald-100">
            <span>Semilla</span>
            <input
              type="text"
              value={config.seed}
              onChange={(e) => onUpdateConfig({ seed: e.target.value })}
              className="w-40 px-2.5 py-1.5 text-xs font-mono-tabular bg-[#071e12] border border-white/20 rounded-lg text-white focus:outline-none focus:border-[#00f0ff]"
            />
          </label>

          <label className="flex flex-col gap-1 text-xs font-medium text-emerald-100">
            <span>División (d)</span>
            <select
              value={config.division}
              onChange={(e) => onUpdateConfig({ division: Number(e.target.value) })}
              className="px-2.5 py-1.5 text-xs font-mono-tabular bg-[#071e12] border border-white/20 rounded-lg text-white focus:outline-none focus:border-[#00f0ff] cursor-pointer"
            >
              {DIVISIONS.map((div) => (
                <option key={div.id} value={div.id}>
                  {div.id}. {div.name} (B0={div.b0})
                </option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-1 text-xs font-medium text-emerald-100">
            <span>Partido (k)</span>
            <input
              type="number"
              min={1}
              max={10}
              value={config.matchNumber}
              onChange={(e) =>
                onUpdateConfig({ matchNumber: Math.max(1, Number(e.target.value) || 1) })
              }
              className="w-16 px-2.5 py-1.5 text-xs font-mono-tabular bg-[#071e12] border border-white/20 rounded-lg text-white focus:outline-none focus:border-[#00f0ff]"
            />
          </label>

          <label className="flex flex-col gap-1 text-xs font-medium text-emerald-100">
            <span>Tipo de Partido</span>
            <select
              value={config.matchType}
              onChange={(e) => onUpdateConfig({ matchType: e.target.value as MatchType })}
              className="px-2.5 py-1.5 text-xs font-mono-tabular bg-[#071e12] border border-white/20 rounded-lg text-white focus:outline-none focus:border-[#00f0ff] cursor-pointer"
            >
              {(Object.keys(MATCH_TYPE_LABELS) as MatchType[]).map((mt) => (
                <option key={mt} value={mt}>
                  {MATCH_TYPE_LABELS[mt]}
                </option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-1 text-xs font-medium text-emerald-100">
            <span>Goles Rival Objetivo</span>
            <select
              value={
                config.golesRivalOverride === null || config.golesRivalOverride === undefined
                  ? 'auto'
                  : String(config.golesRivalOverride)
              }
              onChange={(e) =>
                onUpdateConfig({
                  golesRivalOverride:
                    e.target.value === 'auto' ? null : Number(e.target.value),
                })
              }
              className="px-2.5 py-1.5 text-xs font-mono-tabular bg-[#071e12] border border-white/20 rounded-lg text-white focus:outline-none focus:border-[#00f0ff] cursor-pointer"
            >
              <option value="auto">RNG ('partido')</option>
              <option value="0">0 Goles</option>
              <option value="1">1 Gol</option>
              <option value="2">2 Goles</option>
              <option value="3">3 Goles</option>
            </select>
          </label>
        </div>
      ) : (
        opponent &&
        opponent.bossModifier !== 'NONE' && (
          <div className="relative z-10 px-5 py-3 bg-gradient-to-r from-[#4c1d95]/75 via-[#7c2d12]/70 to-[#4c1d95]/75 border-b-2 border-[#ffd700]/60 flex items-center gap-3">
            <AlertTriangle className="w-5 h-5 text-[#ffd700] shrink-0" aria-hidden="true" />
            <div className="text-xs text-white">
              <strong className="text-[#ffd700]">{opponent.bossModifierTitle}:</strong>{' '}
              {opponent.bossModifierDescription}
            </div>
          </div>
        )
      )}

      {/* Marcador del Estadio */}
      <div className="relative z-10 px-5 py-5 border-b border-white/20 bg-gradient-to-b from-black/45 to-black/25 grid grid-cols-2 sm:grid-cols-4 gap-4 items-center">
        <div>
          <div className="text-xs font-semibold text-emerald-200">
            {opponent ? 'Rival en el Campo' : 'División Rival'}
          </div>
          <div className="font-display text-2xl font-bold text-white mt-0.5 leading-tight">
            {opponent ? opponent.rivalName : `${divisionInfo.name} · PARTIDO ${config.matchNumber}`}
          </div>
          <div className="text-xs font-mono-tabular text-emerald-200/80 mt-0.5">
            {divisionInfo.tierLabel}: {divisionInfo.name} · PARTIDO {config.matchNumber}/{getMatchesInDivision(config.division)} · {MATCH_TYPE_LABELS[config.matchType]}
          </div>
        </div>

        <div>
          <div className="text-xs font-semibold text-emerald-200">Marcador</div>
          <div className="font-display text-4xl font-bold tabular-nums text-white mt-0.5 leading-none">
            <span className="text-[#00f0ff]">
              {golesUsuario}
            </span>
            <span className="text-white/40 mx-2">-</span>
            <span className="text-[#ff3838]">
              {golesRival}
            </span>
          </div>
          <div className="text-xs font-mono-tabular text-emerald-200/80 mt-1">
            Necesitas &gt; {golesRival} goles
          </div>
        </div>

        <div>
          <div className="text-xs font-semibold text-emerald-200">Barra Rival Base</div>
          <div className="font-display text-3xl font-bold tabular-nums text-[#ffd700] mt-0.5 leading-none">
            {barraRivalBase.toFixed(2)}
          </div>
          <div className="text-xs font-mono-tabular text-emerald-200/80 mt-1">
            e ∈ [-10%, +10%]
          </div>
        </div>

        <div>
          <div className="text-xs font-semibold text-emerald-200">Ocasiones</div>
          <div className="flex items-center gap-3 mt-1">
            <span className="font-mono-tabular text-lg font-bold text-white">
              {Math.min(history.length, chancesRegularTotal)}/{chancesRegularTotal}
              {status === 'EXTRA_TIME' || history.length > chancesRegularTotal ? ' + PR' : ''}
            </span>
            <span
              title={lives > 0 ? 'Muerte súbita (1 corazón)' : 'Sin vida'}
              className="inline-flex items-center gap-1 font-mono-tabular text-sm font-bold text-rose-300"
            >
              <Heart
                className={`w-4 h-4 ${lives > 0 ? 'fill-rose-500 text-rose-400' : 'text-slate-500'}`}
                aria-hidden="true"
              />
            </span>
          </div>
          <div className="mt-1 inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg bg-[#facc15]/20 border border-[#facc15]/60 text-[#facc15] font-mono-tabular text-xs font-bold">
            <Coins className="w-3.5 h-3.5" aria-hidden="true" />
            {coins} MON
          </div>
        </div>
      </div>

      {/* Banners de Resultado / Prórroga */}
      {status === 'VICTORIA' && (
        <div className="relative z-10 px-5 py-4 bg-emerald-400/20 border-b-2 border-[#34d399]/60 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#ffd700] text-slate-950 flex items-center justify-center shadow-[0_4px_14px_rgba(255,215,0,0.45)] shrink-0">
              <Award className="w-6 h-6" aria-hidden="true" />
            </div>
            <div>
              <div className="font-display text-2xl font-bold text-white">
                VICTORIA ({golesUsuario} - {golesRival})
                {history.length === 5 ? ' · PRÓRROGA (GOL DE ORO)' : ''}
              </div>
              <p className="text-xs text-emerald-100 mt-0.5">
                Todos los cromos Canterano subieron +5 de Calidad para el siguiente partido.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {runMode && onProceedPostMatch ? (
              <button
                type="button"
                onClick={onProceedPostMatch}
                className="arcade-btn-gold inline-flex items-center gap-1.5 px-5 py-2.5 text-sm font-bold rounded-xl transition-transform cursor-pointer"
              >
                Ver Recompensas
                <ChevronRight className="w-4 h-4" aria-hidden="true" />
              </button>
            ) : (
              <>
                {onAdvanceNextMatch && (
                  <button
                    type="button"
                    onClick={onAdvanceNextMatch}
                    className="arcade-btn-gold inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold rounded-xl transition-transform cursor-pointer"
                  >
                    Siguiente Partido
                    <ChevronRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                )}
                {onResetMatch && (
                  <button
                    type="button"
                    onClick={onResetMatch}
                    className="arcade-btn-slate inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl transition-transform cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                    Repetir
                  </button>
                )}
              </>
            )}
          </div>
        </div>
      )}

      {status === 'EXTRA_TIME' && (
        <div className="relative z-10 px-5 py-3.5 bg-[#ffd700]/15 border-b-2 border-[#ffd700]/60 flex items-center gap-3">
          <AlertTriangle className="w-6 h-6 text-[#ffd700] shrink-0" aria-hidden="true" />
          <div>
            <div className="font-display text-xl font-bold text-[#ffd700]">
              PRÓRROGA (GOL DE ORO) ({golesUsuario} - {golesRival})
            </div>
            <p className="text-xs text-amber-100">
              Empate tras las 4 ocasiones reglamentarias. Marca un ¡GOLAZO! en esta 5ª ocasión decisiva para lograr la VICTORIA; AL PALO o PARADA supone DERROTA.
            </p>
          </div>
        </div>
      )}

      {status === 'DERROTA' && (
        <div className="relative z-10 px-5 py-4 bg-[#ef4444]/20 border-b-2 border-[#ef4444]/60 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <ShieldAlert className="w-7 h-7 text-[#ff6b6b] shrink-0" aria-hidden="true" />
            <div>
              <div className="font-display text-2xl font-bold text-white">
                DERROTA ({golesUsuario} - {golesRival})
              </div>
              <p className="text-xs text-rose-100 mt-0.5">
                Muerte súbita: la derrota cierra la temporada actual.
              </p>
            </div>
          </div>

          {runMode && onProceedPostMatch ? (
            <button
              type="button"
              onClick={onProceedPostMatch}
              className="arcade-btn-crimson inline-flex items-center gap-1.5 px-5 py-2.5 text-sm font-bold rounded-xl transition-transform cursor-pointer"
            >
              Continuar
              <ChevronRight className="w-4 h-4" aria-hidden="true" />
            </button>
          ) : (
            onResetMatch && (
              <button
                type="button"
                onClick={onResetMatch}
                className="arcade-btn-crimson inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-bold rounded-xl transition-transform cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                Reintentar Partido
              </button>
            )
          )}
        </div>
      )}

      {/* Ecuación de Peligro Estilo Arcade */}
      <div className="relative z-10 px-5 py-4 border-b border-white/15 bg-black/35">
        <div className="flex flex-wrap items-center justify-center sm:justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#042f38] border-2 border-[#00f0ff] shadow-[0_0_16px_rgba(0,240,255,0.3)]">
              <PegadaIcon className="w-5 h-5 text-[#00f0ff] shrink-0" />
              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#00f0ff]/80 leading-none">
                  PEGADA
                </div>
                <div className="font-display text-2xl font-bold tabular-nums text-[#00f0ff] leading-tight">
                  {activeFichas.toFixed(activeFichas % 1 === 0 ? 0 : 2)}
                </div>
              </div>
            </div>

            <span className="font-display text-2xl font-bold text-white">×</span>

            <div className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#3b0a0a] border-2 border-[#ff3838] shadow-[0_0_16px_rgba(255,56,56,0.35)]">
              <Flame className="w-5 h-5 text-[#ff3838] shrink-0" aria-hidden="true" />
              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-rose-200/80 leading-none">
                  MULT
                </div>
                <div className="font-display text-2xl font-bold tabular-nums text-[#ff6b6b] leading-tight">
                  {activeMult.toFixed(2)}x
                </div>
              </div>
            </div>

            <span className="font-display text-2xl font-bold text-white">=</span>
          </div>

          <div className="flex items-center gap-3 px-5 py-2 rounded-2xl bg-gradient-to-b from-[#3c2d06] to-[#1e1603] border-2 border-[#ffd700]">
            <Trophy className="w-6 h-6 text-[#ffd700] shrink-0" aria-hidden="true" />
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-amber-200 leading-none">
                PELIGRO TOTAL
              </div>
              <div className="font-display text-4xl font-bold tabular-nums text-[#ffd700] leading-none">
                {activePeligro.toFixed(2)}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Zona de Resolución de Ocasión */}
      <div className="relative z-10 p-5 border-b border-white/20">
        {!isMatchFinished && !pendingChance && (
          <div className="flex flex-wrap items-center justify-between gap-4 py-4 px-4 rounded-xl border-2 border-dashed border-white/25 bg-black/20">
            <div>
              <h3 className="font-display text-2xl font-bold text-white">
                {status === 'EXTRA_TIME'
                  ? 'Ocasión 5 · Prórroga (Gol de Oro) Lista'
                  : `Ocasión ${history.length + 1} de ${chancesRegularTotal} Lista`}
              </h3>
              <p className="text-xs text-emerald-100/85 mt-1 font-mono-tabular">
                Extraerá L cromos de la cola circular (L=2: 30%, L=3: 45%, L=4: 25%) desde el cursor #{matchState.queueCursor + 1}.
              </p>
            </div>

            <button
              type="button"
              onClick={onGenerateChance}
              className="arcade-btn-emerald inline-flex items-center gap-2 px-6 py-3 text-sm font-bold rounded-xl transition-transform cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current" aria-hidden="true" />
              {status === 'EXTRA_TIME' ? 'Lanzar Gol de Oro' : 'Lanzar Ataque'}
            </button>
          </div>
        )}

        {pendingChance && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-display text-2xl font-bold text-white">
                  {pendingChance.isExtraTime
                    ? 'Ocasión de Gol de Oro (Prórroga)'
                    : `Ocasión ${pendingChance.chanceNumber} de ${chancesRegularTotal}`}
                </h3>
                <p className="text-xs text-emerald-100 font-mono-tabular mt-0.5">
                  L={pendingChance.finalChainLength} cromos (base {pendingChance.baseChainLength}
                  {pendingChance.calculation.formationChainBonusApplied ? ' + 1 por 5-3-2' : ''}) · Cursor #{pendingChance.queueStartCursor + 1} → #{pendingChance.queueEndCursor + 1}
                </p>
              </div>
              <div className="px-3 py-1 rounded-lg bg-black/40 border border-[#ffd700]/40 text-xs font-mono-tabular text-emerald-100">
                Barra Rival Ajustada:{' '}
                <strong className="text-[#ffd700]">
                  {pendingChance.calculation.adjustedBarraRival.toFixed(2)}
                </strong>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
              {pendingChance.chain.map((card, idx) => {
                const contrib = pendingChance.calculation.cardContributions[idx];
                return (
                  <PitchCollectibleCard
                    key={`${card.id}-${idx}`}
                    card={card}
                    orderNumber={idx + 1}
                    isFinisher={contrib.isFinisher}
                    finisherBonusChips={contrib.finisherBonusChips}
                    blockedByBossModifier={Boolean(contrib.blockedByBossModifier)}
                  />
                );
              })}
            </div>

            {(pendingChance.calculation.formationChipsBonus > 0 ||
              pendingChance.calculation.formationMultBonus > 0 ||
              pendingChance.calculation.synergies.length > 0 ||
              pendingChance.calculation.physicalChipsBonus > 0 ||
              pendingChance.calculation.pressureMultBonus > 0) && (
              <div className="px-4 py-2.5 bg-black/40 border border-white/15 rounded-xl flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-mono-tabular">
                {pendingChance.calculation.formationChipsBonus > 0 && (
                  <span className="text-[#00f0ff] font-semibold">
                    4-3-3: +{pendingChance.calculation.formationChipsBonus} PEGADA
                  </span>
                )}
                {pendingChance.calculation.formationMultBonus > 0 && (
                  <span className="text-[#ff6b6b] font-semibold">
                    3-5-2: +{pendingChance.calculation.formationMultBonus} mult
                  </span>
                )}
                {pendingChance.calculation.physicalChipsBonus > 0 && (
                  <span className="text-[#00f0ff]">
                    Físico &ge;70: +{pendingChance.calculation.physicalChipsBonus} PEGADA
                  </span>
                )}
                {pendingChance.calculation.pressureMultBonus > 0 && (
                  <span className="text-[#ff6b6b]">
                    Mentalidad: +{pendingChance.calculation.pressureMultBonus} mult
                  </span>
                )}
                {pendingChance.calculation.synergies.map((syn) => (
                  <span key={syn.tag} className="text-[#ffd700] font-semibold">
                    {syn.tag} ({syn.count}): {syn.description}
                  </span>
                ))}
              </div>
            )}

            <div className="p-4 rounded-xl bg-black/35 border border-white/15">
              <div className="flex items-center justify-between gap-2 mb-2.5">
                <span className="text-xs font-bold text-[#ffd700] inline-flex items-center gap-1.5">
                  <Zap className="w-4 h-4" aria-hidden="true" />
                  Banquillo de Revulsivos (Un solo uso opcional antes del duelo)
                </span>
                <span className="text-xs font-mono-tabular text-emerald-100">
                  {pendingChance.revulsivoSlotIndex !== null
                    ? `Activo: ${matchState.revulsivos[pendingChance.revulsivoSlotIndex].name}`
                    : 'Ninguno seleccionado'}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {matchState.revulsivos.map((rev, slotIdx) => {
                  const isSelected = pendingChance.revulsivoSlotIndex === slotIdx;
                  return (
                    <button
                      key={rev.id}
                      type="button"
                      disabled={rev.used}
                      onClick={() => onSelectRevulsivo(isSelected ? null : slotIdx)}
                      className={`p-3 rounded-xl border-2 text-left transition-transform cursor-pointer ${
                        rev.used
                          ? 'bg-black/30 border-white/5 opacity-40 cursor-not-allowed'
                          : isSelected
                          ? 'bg-[#ffd700]/20 border-[#ffd700] text-white shadow-[0_0_16px_rgba(255,215,0,0.3)] -translate-y-0.5'
                          : 'bg-[#10261b] border-white/15 hover:border-white/35 text-slate-100'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-display text-base font-bold">{rev.name}</span>
                        <span
                          className={`text-[10px] font-mono-tabular font-bold px-1.5 py-0.5 rounded ${
                            rev.used
                              ? 'bg-white/10 text-slate-400'
                              : isSelected
                              ? 'bg-[#ffd700] text-slate-950'
                              : 'bg-emerald-500/20 text-emerald-300'
                          }`}
                        >
                          {rev.used ? 'USADO' : isSelected ? 'ACTIVO' : 'LISTO'}
                        </span>
                      </div>
                      <div className="text-xs text-emerald-100/80 mt-1">{rev.description}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
              <div className="text-xs font-mono-tabular text-emerald-100">
                Rango Efectivo Rival:{' '}
                <strong className="text-[#ffd700]">
                  {(pendingChance.calculation.adjustedBarraRival * 0.9).toFixed(1)} –{' '}
                  {(pendingChance.calculation.adjustedBarraRival * 1.1).toFixed(1)}
                </strong>
              </div>

              <button
                type="button"
                onClick={onResolveDuel}
                className="arcade-btn-gold inline-flex items-center gap-2 px-6 py-3 text-sm font-bold rounded-xl transition-transform cursor-pointer"
              >
                <Swords className="w-4 h-4" aria-hidden="true" />
                Resolver Duelo
              </button>
            </div>
          </div>
        )}

        {lastResolvedRecord && !pendingChance && (
          <div className="mt-4 p-4 bg-black/40 border border-white/20 rounded-xl">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span
                  className={`px-3 py-1 text-xs font-mono-tabular font-extrabold border rounded-lg ${
                    OUTCOME_DISPLAY[lastResolvedRecord.duel.outcome].badgeClass
                  }`}
                >
                  {OUTCOME_DISPLAY[lastResolvedRecord.duel.outcome].label}
                </span>
                <span className="font-display text-xl font-bold text-white">
                  Ocasión {lastResolvedRecord.chanceNumber}
                  {lastResolvedRecord.isExtraTime ? ' (Prórroga)' : ''}
                </span>
              </div>

              <div className="text-xs font-mono-tabular text-emerald-100">
                Peligro <strong className="text-[#ffd700]">{lastResolvedRecord.duel.peligro.toFixed(2)}</strong> frente a BarraEfectiva{' '}
                <strong className="text-white">{lastResolvedRecord.duel.barraEfectiva.toFixed(2)}</strong>{' '}
                (e = {lastResolvedRecord.duel.varianceE >= 0 ? '+' : ''}
                {(lastResolvedRecord.duel.varianceE * 100).toFixed(1)}%)
              </div>
            </div>

            <div className="mt-3">
              <div className="h-3 w-full bg-black/60 rounded-full overflow-hidden border border-white/15">
                <div
                  className={`gpu-layer h-full w-full origin-left transition-transform duration-200 ${
                    lastResolvedRecord.duel.outcome === 'GOL'
                      ? 'bg-[#34d399]'
                      : lastResolvedRecord.duel.outcome === 'PALO'
                      ? 'bg-[#ffd700]'
                      : 'bg-[#ef4444]'
                  }`}
                  style={{
                    transform: `scaleX(${Math.min(
                      1,
                      Math.max(
                        0.04,
                        lastResolvedRecord.duel.peligro /
                          Math.max(1, lastResolvedRecord.duel.barraEfectiva * 1.15)
                      )
                    )})`,
                  }}
                />
              </div>
              <div className="flex justify-between text-[11px] font-mono-tabular text-emerald-100/80 mt-1">
                <span>0</span>
                <span>
                  AL PALO (&ge; {lastResolvedRecord.duel.paloThreshold.toFixed(1)})
                </span>
                <span>
                  ¡GOLAZO! (&ge; {lastResolvedRecord.duel.barraEfectiva.toFixed(1)})
                </span>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Registro de Ocasiones */}
      <div className="relative z-10 px-5 py-4 bg-black/30">
        <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-200 mb-3">
          Registro de Ocasiones ({history.length})
        </h3>
        {history.length === 0 ? (
          <p className="text-xs text-emerald-100/70">
            Sin ocasiones resueltas todavía. Pulsa Lanzar Ataque para empezar.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs font-mono-tabular border-collapse">
              <thead>
                <tr className="border-b border-white/15 text-emerald-200/80">
                  <th className="py-2 pr-3 font-semibold">#</th>
                  <th className="py-2 pr-3 font-semibold">Cadena</th>
                  <th className="py-2 pr-3 font-semibold text-right">PEGADA × Mult</th>
                  <th className="py-2 pr-3 font-semibold text-right">Peligro</th>
                  <th className="py-2 pr-3 font-semibold text-right">BarraEfectiva</th>
                  <th className="py-2 font-semibold text-right">Resultado</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {history.map((rec) => (
                  <tr key={rec.chanceNumber} className="hover:bg-white/5">
                    <td className="py-2.5 pr-3 text-white font-bold">
                      {rec.isExtraTime ? 'PR' : rec.chanceNumber}
                    </td>
                    <td className="py-2.5 pr-3 font-sans text-white">
                      {rec.chain.map((c) => c.name.split(' ')[0]).join(' → ')}
                      {rec.calculation.revulsivoApplied && (
                        <span className="text-[#ffd700] ml-1.5 font-mono-tabular font-semibold">
                          (+{rec.calculation.revulsivoApplied.name})
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 pr-3 text-right">
                      <span className="text-[#00f0ff] font-bold">{rec.calculation.finalFichas}</span>
                      <span className="text-white/50"> × </span>
                      <span className="text-[#ff6b6b] font-bold">{rec.calculation.finalMult.toFixed(2)}</span>
                    </td>
                    <td className="py-2.5 pr-3 text-right font-bold text-[#ffd700]">
                      {rec.duel.peligro.toFixed(2)}
                    </td>
                    <td className="py-2.5 pr-3 text-right text-emerald-100">
                      {rec.duel.barraEfectiva.toFixed(2)}
                    </td>
                    <td className="py-2.5 text-right font-bold">
                      <span className={OUTCOME_DISPLAY[rec.duel.outcome].textClass}>
                        {OUTCOME_DISPLAY[rec.duel.outcome].label}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
};
