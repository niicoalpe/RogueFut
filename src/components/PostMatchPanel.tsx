import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  ChevronRight,
  Coins,
  HeartCrack,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Trophy,
} from 'lucide-react';
import {
  getDivisionInfo,
  getMatchesInDivision,
  resolveRivalTheme,
} from '../core';
import { RunState } from '../core/types';
import { playVictoryCelebrationFx } from '../utils/audio';
import { RivalCrest } from './RivalCrest';

interface PostMatchPanelProps {
  run: RunState;
  soundEnabled?: boolean;
  onProceedPostMatch: () => void;
  onEnterShopAfterPromotion: () => void;
  onRestartRun: () => void;
  onOpenDailyVerification?: () => void;
  onOpenRankings?: (initialTab?: 'DAILY' | 'MUNDIAL' | 'NACIONAL') => void;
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
  soundEnabled = true,
  onProceedPostMatch,
  onEnterShopAfterPromotion,
  onRestartRun,
  onOpenDailyVerification,
  onOpenRankings,
}) => {
  const { phase, matchState, lastRewards, opponent, lives, coins } = run;
  const divisionInfo = getDivisionInfo(run.division);
  const nextDivisionInfo = getDivisionInfo(run.division + 1);
  const totalMatchesInDiv = getMatchesInDivision(run.division);
  const rivalTheme = resolveRivalTheme(opponent);
  const isVictory = matchState.status === 'VICTORIA';

  useEffect(() => {
    if (phase === 'POST_MATCH' && isVictory) {
      playVictoryCelebrationFx(soundEnabled);
    }
  }, [phase, isVictory, soundEnabled, matchState.config.seed]);

  let panelContent: React.ReactNode;

  if (phase === 'GAME_OVER') {
    panelContent = (
      <section
        aria-label="Fin de la Partida"
        className="dugout-shelf border-2 border-[#ef4444]/70 rounded-2xl w-full max-w-2xl max-h-[90dvh] overflow-y-auto overflow-x-hidden p-3.5 [@media(max-height:700px)]:p-3 pc:p-8 text-center shadow-[0_18px_40px_rgba(0,0,0,0.75)]"
      >
        <div className="w-12 h-12 [@media(max-height:700px)]:w-10 [@media(max-height:700px)]:h-10 pc:w-20 pc:h-20 rounded-2xl bg-[#ef4444] text-white flex items-center justify-center mx-auto animate-heart-crack">
          <HeartCrack className="w-7 h-7 [@media(max-height:700px)]:w-6 [@media(max-height:700px)]:h-6 pc:w-11 pc:h-11" aria-hidden="true" />
        </div>
        {run.isDailyChallenge && run.dailyChallenge && (
          <div className="mt-2 [@media(max-height:700px)]:mt-1.5 pc:mt-3 inline-flex items-center gap-1.5 px-2.5 pc:px-3 py-0.5 pc:py-1 rounded-lg bg-[#ffd700]/20 border border-[#ffd700]/60 text-[10px] pc:text-[11px] font-mono-tabular font-black text-[#ffd700] max-w-full truncate">
            <span>RETO DIARIO OFICIAL · {run.dailyChallenge.dateKey}</span>
          </div>
        )}
        <h2 className="font-display text-2xl [@media(max-height:700px)]:text-xl pc:text-5xl font-bold text-white mt-1.5 [@media(max-height:700px)]:mt-1 pc:mt-3 leading-tight">
          {run.isDailyChallenge ? 'RETO DIARIO FINALIZADO' : 'FIN DE LA PARTIDA · SIN VIDAS'}
        </h2>
        <p className="text-xs [@media(max-height:700px)]:text-[11px] pc:text-sm text-rose-100 mt-1 [@media(max-height:700px)]:mt-0.5 pc:mt-2">
          Caíste ante {opponent.rivalName} en{' '}
          {run.isInfiniteMode
            ? `Élite Infinita (Temporada ${run.infiniteSeason})`
            : `${divisionInfo.tierLabel}: ${divisionInfo.name}`}{' '}
          · PARTIDO {run.matchNumber}/{totalMatchesInDiv}.
        </p>

        <div className="grid grid-cols-2 pc:grid-cols-4 gap-2 [@media(max-height:700px)]:gap-1.5 pc:gap-3 my-3 [@media(max-height:700px)]:my-2 pc:my-6 text-left">
          <div className="p-2 [@media(max-height:700px)]:p-1.5 pc:p-3.5 rounded-xl bg-black/40 border border-white/10">
            <div className="text-[11px] [@media(max-height:700px)]:text-[10px] pc:text-xs text-slate-400">Partidos Ganados</div>
            <div className="font-display text-xl [@media(max-height:700px)]:text-lg pc:text-3xl font-bold text-[#34d399] tabular-nums">
              {run.matchesWon}
            </div>
          </div>
          <div className="p-2 [@media(max-height:700px)]:p-1.5 pc:p-3.5 rounded-xl bg-black/40 border border-white/10">
            <div className="text-[11px] [@media(max-height:700px)]:text-[10px] pc:text-xs text-slate-400">Divisiones</div>
            <div className="font-display text-xl [@media(max-height:700px)]:text-lg pc:text-3xl font-bold text-[#ffd700] tabular-nums">
              {run.divisionsCleared ?? 0}
            </div>
          </div>
          <div className="p-2 [@media(max-height:700px)]:p-1.5 pc:p-3.5 rounded-xl bg-black/40 border border-white/10">
            <div className="text-[11px] [@media(max-height:700px)]:text-[10px] pc:text-xs text-slate-400">Peligro Total</div>
            <div className="font-display text-xl [@media(max-height:700px)]:text-lg pc:text-3xl font-bold text-[#00f0ff] tabular-nums">
              {Math.round(run.totalPeligro ?? 0)}
            </div>
          </div>
          <div className="p-2 [@media(max-height:700px)]:p-1.5 pc:p-3.5 rounded-xl bg-black/40 border border-white/10">
            <div className="text-[11px] [@media(max-height:700px)]:text-[10px] pc:text-xs text-slate-400">Goles Marcados</div>
            <div className="font-display text-xl [@media(max-height:700px)]:text-lg pc:text-3xl font-bold text-white tabular-nums">
              {run.totalGoalsScored}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-2 [@media(max-height:700px)]:gap-1.5 pc:gap-3">
          {run.isDailyChallenge && onOpenDailyVerification && (
            <button
              type="button"
              onClick={onOpenDailyVerification}
              className="arcade-btn-emerald inline-flex items-center justify-center gap-2 min-h-[42px] [@media(max-height:700px)]:min-h-[38px] pc:min-h-[44px] px-3.5 pc:px-5 py-2 [@media(max-height:700px)]:py-1.5 pc:py-3.5 text-xs pc:text-base font-bold rounded-xl cursor-pointer whitespace-nowrap"
            >
              <ShieldCheck className="w-4 h-4 pc:w-5 pc:h-5 shrink-0" aria-hidden="true" />
              Ver Certificado Verificado
            </button>
          )}
          {onOpenRankings && (
            <button
              type="button"
              onClick={() => onOpenRankings(run.isDailyChallenge ? 'DAILY' : 'MUNDIAL')}
              className="arcade-btn-slate border border-[#ffd700]/45 inline-flex items-center justify-center gap-1.5 min-h-[42px] [@media(max-height:700px)]:min-h-[38px] pc:min-h-[44px] px-3.5 pc:px-5 py-2 [@media(max-height:700px)]:py-1.5 pc:py-3.5 text-xs pc:text-base font-bold rounded-xl cursor-pointer whitespace-nowrap text-[#ffd700]"
            >
              <Trophy className="w-4 h-4 pc:w-5 pc:h-5 shrink-0" aria-hidden="true" />
              🏆 Rankings
            </button>
          )}
          <button
            type="button"
            onClick={onRestartRun}
            className="arcade-btn-gold inline-flex items-center justify-center gap-2 min-h-[42px] [@media(max-height:700px)]:min-h-[38px] pc:min-h-[44px] px-4.5 pc:px-7 py-2 [@media(max-height:700px)]:py-1.5 pc:py-3.5 text-sm pc:text-base font-bold rounded-xl cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="w-4 h-4 pc:w-5 pc:h-5 shrink-0" aria-hidden="true" />
            {run.isDailyChallenge ? 'Jugar Modo Normal' : 'Nueva Partida'}
          </button>
        </div>
      </section>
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
            ? 'Trofeo Continental y Modo Infinito Desbloqueado'
            : `Ascenso a ${nextDivisionInfo.tierLabel}: ${nextDivisionInfo.name}`
        }
        className="dugout-shelf border-2 border-[#ffd700] rounded-2xl w-full max-w-2xl max-h-[90dvh] overflow-y-auto overflow-x-hidden p-3.5 [@media(max-height:700px)]:p-3 pc:p-8 shadow-[0_18px_40px_rgba(0,0,0,0.75)] animate-goal-banner"
      >
        <div className="flex items-center gap-2.5 [@media(max-height:700px)]:gap-2 pc:gap-4">
          <div className="w-11 h-11 [@media(max-height:700px)]:w-9 [@media(max-height:700px)]:h-9 pc:w-16 pc:h-16 rounded-2xl bg-gradient-to-b from-[#fde047] to-[#eab308] text-slate-950 flex items-center justify-center shrink-0">
            <Trophy className="w-6 h-6 [@media(max-height:700px)]:w-5 [@media(max-height:700px)]:h-5 pc:w-9 pc:h-9" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <div className="text-[10px] pc:text-xs font-mono-tabular font-bold uppercase tracking-wider text-[#ffd700] truncate">
              {isContinentalTrophy
                ? '¡¡CAMPEÓN DE OLIMPO CONTINENTAL!!'
                : isInfiniteClear
                ? `¡Temporada Infinita ${run.infiniteSeason} Superada!`
                : `¡Campeón de ${divisionInfo.tierLabel}: ${divisionInfo.name}!`}
            </div>
            <h2 className="font-display text-xl [@media(max-height:700px)]:text-lg pc:text-4xl font-bold text-white leading-tight">
              {isContinentalTrophy
                ? 'TROFEO CONTINENTAL CONQUISTADO'
                : isInfiniteClear
                ? `AVANCE A TEMPORADA INFINITA ${run.infiniteSeason + 1}`
                : `ASCENSO A ${nextDivisionInfo.tierLabel.toUpperCase()}: ${nextDivisionInfo.name.toUpperCase()}`}
            </h2>
          </div>
        </div>

        <div className="mt-2.5 [@media(max-height:700px)]:mt-2 pc:mt-6 space-y-1.5 [@media(max-height:700px)]:space-y-1.5 pc:space-y-3">
          {unlockedSlot4 && (
            <div className="p-2.5 [@media(max-height:700px)]:p-2 pc:p-4 rounded-xl bg-emerald-500/15 border border-[#34d399]/50 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Sparkles className="w-4 h-4 pc:w-5 pc:h-5 text-[#34d399] shrink-0" aria-hidden="true" />
                <span className="text-xs pc:text-sm font-bold text-white">
                  ¡Hueco 4 de Perks Desbloqueado!
                </span>
              </div>
              <span className="font-mono-tabular text-xs font-bold text-[#34d399] shrink-0">
                3 → 4 HUECOS
              </span>
            </div>
          )}

          {unlockedSlot5 && (
            <div className="p-2.5 [@media(max-height:700px)]:p-2 pc:p-4 rounded-xl bg-emerald-500/15 border border-[#34d399]/50 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Sparkles className="w-4 h-4 pc:w-5 pc:h-5 text-[#34d399] shrink-0" aria-hidden="true" />
                <span className="text-xs pc:text-sm font-bold text-white">
                  ¡Hueco 5 de Perks Desbloqueado!
                </span>
              </div>
              <span className="font-mono-tabular text-xs font-bold text-[#34d399] shrink-0">
                4 → 5 HUECOS
              </span>
            </div>
          )}

          {isContinentalTrophy && (
            <div className="p-2.5 [@media(max-height:700px)]:p-2 pc:p-4 rounded-xl bg-[#00f0ff]/12 border border-[#00f0ff]/60 flex flex-col pc:flex-row pc:items-center justify-between gap-1.5 pc:gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Sparkles className="w-4 h-4 pc:w-5 pc:h-5 text-[#00f0ff] shrink-0" aria-hidden="true" />
                <div className="min-w-0">
                  <div className="text-xs pc:text-sm font-bold text-white">
                    ¡Modo Infinito Desbloqueado!
                  </div>
                  <div className="text-[11px] [@media(max-height:700px)]:text-[10px] pc:text-xs text-cyan-100/85">
                    Temporadas sin fin con Barra x2.5^(s-1) y Soft-Cap exponencial.
                  </div>
                </div>
              </div>
              <span className="font-mono-tabular text-[11px] pc:text-xs font-bold text-[#00f0ff] shrink-0">
                TROFEO + INFINITO
              </span>
            </div>
          )}

          {isInfiniteClear && (
            <div className="p-2.5 [@media(max-height:700px)]:p-2 pc:p-4 rounded-xl bg-[#00f0ff]/12 border border-[#00f0ff]/60 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Sparkles className="w-4 h-4 pc:w-5 pc:h-5 text-[#00f0ff] shrink-0" aria-hidden="true" />
                <span className="text-xs pc:text-sm font-bold text-white">
                  Temporada Infinita {run.infiniteSeason + 1} · Dificultad x2.5
                </span>
              </div>
              <span className="font-mono-tabular text-xs font-bold text-[#00f0ff] shrink-0">
                TEMP. {run.infiniteSeason} → {run.infiniteSeason + 1}
              </span>
            </div>
          )}

          <div className="p-2.5 [@media(max-height:700px)]:p-2 pc:p-4 rounded-xl bg-[#ffd700]/15 border border-[#ffd700]/50 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Coins className="w-4 h-4 pc:w-5 pc:h-5 text-[#ffd700] shrink-0" aria-hidden="true" />
              <span className="text-xs pc:text-sm font-bold text-white">
                Monedero tras Bono de Jefe (+{lastRewards?.bossBonus ?? 10} MON)
              </span>
            </div>
            <span className="font-mono-tabular text-sm pc:text-base font-bold text-[#ffd700] shrink-0">
              {coins} MON
            </span>
          </div>
        </div>

        <div className="mt-3 [@media(max-height:700px)]:mt-2.5 pc:mt-6 flex flex-wrap items-center justify-between gap-2 pc:gap-3">
          <button
            type="button"
            onClick={onRestartRun}
            className="arcade-btn-slate inline-flex items-center gap-1.5 pc:gap-2 px-3 pc:px-4 py-2 [@media(max-height:700px)]:py-2 text-xs font-semibold rounded-xl cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" aria-hidden="true" />
            Nueva Partida
          </button>

          <button
            type="button"
            onClick={onEnterShopAfterPromotion}
            className="arcade-btn-gold animate-cta-pulse inline-flex items-center justify-center gap-1.5 pc:gap-2 px-3.5 pc:px-6 py-2 [@media(max-height:700px)]:py-2 pc:py-3 text-xs pc:text-sm font-bold rounded-xl cursor-pointer flex-1 pc:flex-initial"
          >
            <span className="truncate">
              {isContinentalTrophy
                ? '¡Entrar al Modo Infinito! (La Tienda)'
                : isInfiniteClear
                ? `Ir a La Tienda · Temporada ${run.infiniteSeason + 1}`
                : `Ir a La Tienda y Subir a ${nextDivisionInfo.tierLabel}`}
            </span>
            <ChevronRight className="w-4 h-4 shrink-0" aria-hidden="true" />
          </button>
        </div>
      </section>
    );
  } else if (isVictory && lastRewards) {
    panelContent = (
      <div className="relative w-full max-w-2xl flex items-center justify-center">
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
          aria-label="Celebración de Victoria Post-Partido"
          className="gpu-layer relative w-full max-h-[90dvh] overflow-y-auto overflow-x-hidden rounded-2xl pc:rounded-3xl border-2 pc:border-4 border-[#fde047] border-b-[6px] pc:border-b-[8px] border-b-[#a16207] bg-gradient-to-b from-[#0b3d22] via-[#092818] to-[#061810] shadow-[0_18px_40px_rgba(0,0,0,0.75)] animate-elastic-drop"
        >
          {/* Banner Dorado de Cabecera con Rayos Solares */}
          <div className="relative px-3 py-2.5 [@media(max-height:700px)]:py-2 pc:px-6 pc:py-6 bg-gradient-to-b from-[#fef08a] via-[#facc15] to-[#ca8a04] text-slate-950 border-b-2 pc:border-b-4 border-[#854d0e] overflow-hidden text-center">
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
              <div className="inline-flex items-center gap-1.5 pc:gap-2 px-2.5 pc:px-3.5 py-0.5 pc:py-1 rounded-xl bg-slate-950 text-[#fde047] font-mono-tabular text-[10px] pc:text-[11px] font-black uppercase tracking-wider pc:tracking-widest mb-1 [@media(max-height:700px)]:mb-0.5 pc:mb-2 max-w-full">
                <Trophy className="w-3 h-3 pc:w-3.5 pc:h-3.5 shrink-0" aria-hidden="true" />
                <span className="truncate">
                  {run.isInfiniteMode
                    ? `Élite Infinita T${run.infiniteSeason}`
                    : `${divisionInfo.tierLabel}: ${divisionInfo.name}`}{' '}
                  · PARTIDO {run.matchNumber}/{totalMatchesInDiv}
                </span>
              </div>

              <h2
                className="font-display text-3xl [@media(max-height:700px)]:text-2xl pc:text-7xl font-black italic tracking-tight leading-none text-slate-950"
                style={{ textShadow: '0 3px 0 rgba(255,255,255,0.55)' }}
              >
                ¡¡VICTORIA!!
              </h2>

              <p className="text-[11px] [@media(max-height:700px)]:text-[10px] leading-tight pc:text-sm font-extrabold text-slate-900 mt-0.5 pc:mt-1.5">
                ¡Ovación en el estadio! La afición celebra los 3 puntos en pie.
              </p>

              {/* Marcador Final vs Escudo Rival */}
              <div className="mt-1.5 [@media(max-height:700px)]:mt-1 pc:mt-3 inline-flex items-center gap-1.5 pc:gap-3 px-2.5 pc:px-4 py-0.5 pc:py-1.5 rounded-2xl bg-slate-950/90 text-white border-2 border-white/80 font-display text-sm [@media(max-height:700px)]:text-xs pc:text-2xl font-extrabold tabular-nums max-w-full">
                <span className="text-[#34d399] shrink-0">TÚ {matchState.golesUsuario}</span>
                <span className="text-slate-400 text-xs pc:text-base shrink-0">-</span>
                <span className="text-[#ff6b6b] shrink-0">{matchState.golesRival}</span>
                <RivalCrest
                  theme={rivalTheme}
                  isBoss={opponent.matchType === 'jefe'}
                  size={18}
                  idPrefix="victory-crest"
                />
                <span className="text-xs [@media(max-height:700px)]:text-[11px] pc:text-base text-slate-200 font-sans font-bold truncate">
                  {opponent.rivalName}
                </span>
              </div>
            </div>
          </div>

          {/* Libro Contable de Ingresos */}
          <div className="p-2.5 [@media(max-height:700px)]:p-2 pc:p-7 space-y-2 [@media(max-height:700px)]:space-y-1.5 pc:space-y-4">
            <div className="text-[10px] pc:text-xs font-mono-tabular uppercase tracking-wider text-[#ffd700] font-bold flex items-center justify-between gap-2">
              <span className="truncate">Liquidación de Taquilla y Primas</span>
              <span className="text-emerald-200/80 shrink-0">Botín del Partido</span>
            </div>

            <div className="rounded-xl pc:rounded-2xl bg-black/45 border border-white/15 divide-y divide-white/10 text-[11px] pc:text-sm font-mono-tabular overflow-hidden">
              <div className="px-2.5 py-1.5 [@media(max-height:700px)]:py-1 pc:px-4 pc:py-3 flex items-center justify-between gap-2 text-slate-200">
                <span className="min-w-0">Premio Base por Victoria</span>
                <span className="text-[#ffd700] font-extrabold shrink-0">
                  +{lastRewards.baseCoins} MON
                </span>
              </div>
              <div className="px-2.5 py-1.5 [@media(max-height:700px)]:py-1 pc:px-4 pc:py-3 flex items-center justify-between gap-2 text-slate-200">
                <span className="min-w-0">
                  Ventaja de Goles ({matchState.golesUsuario} - {matchState.golesRival})
                </span>
                <span className="text-[#ffd700] font-extrabold shrink-0">
                  +{lastRewards.goalAdvantageBonus} MON
                </span>
              </div>
              <div className="px-2.5 py-1.5 [@media(max-height:700px)]:py-1 pc:px-4 pc:py-3 flex items-center justify-between gap-2 text-slate-200">
                <span className="min-w-0">Interés (+1 cada 5 MON, máx +5)</span>
                <span className="text-[#ffd700] font-extrabold shrink-0">
                  +{lastRewards.interestBonus} MON
                </span>
              </div>
              {lastRewards.bossBonus > 0 && (
                <div className="px-2.5 py-1.5 [@media(max-height:700px)]:py-1 pc:px-4 pc:py-3 flex items-center justify-between gap-2 bg-emerald-950/60 text-emerald-300 font-bold">
                  <span className="min-w-0 truncate">Prima Jefe: {opponent.rivalName}</span>
                  <span className="shrink-0">+{lastRewards.bossBonus} MON</span>
                </div>
              )}
              <div className="px-2.5 py-2 [@media(max-height:700px)]:py-1.5 pc:px-4 pc:py-3.5 bg-[#ffd700]/12 flex flex-wrap items-center justify-between gap-1.5 pc:gap-2 text-xs pc:text-base font-black">
                <span className="text-white inline-flex items-center gap-1.5 pc:gap-2">
                  <Coins className="w-4 h-4 pc:w-5 pc:h-5 text-[#ffd700]" aria-hidden="true" />
                  Total Ganado
                </span>
                <span className="text-[#ffd700] text-sm pc:text-xl text-right">
                  +{lastRewards.totalCoinsEarned} MON{' '}
                  <span className="text-[10px] pc:text-xs font-semibold text-emerald-200">
                    (Caja: {coins + lastRewards.totalCoinsEarned} MON)
                  </span>
                </span>
              </div>
            </div>

            {/* Gran Botón Pulsante de Acción */}
            <div className="pt-0.5 pc:pt-2 flex justify-center">
              <button
                type="button"
                onClick={onProceedPostMatch}
                className="arcade-btn-gold animate-cta-pulse w-full pc:w-auto inline-flex items-center justify-center gap-2 px-4 pc:px-7 py-2.5 [@media(max-height:700px)]:py-2 pc:py-4 text-sm [@media(max-height:700px)]:text-sm pc:text-xl font-display font-black tracking-wide rounded-2xl cursor-pointer"
              >
                <span className="truncate">
                  {lastRewards.isContinentalTrophyWin
                    ? '¡RECOGER TROFEO CONTINENTAL!'
                    : lastRewards.isDivisionBossWin
                    ? run.isInfiniteMode
                      ? `¡CELEBRAR TEMPORADA INFINITA ${run.infiniteSeason}!`
                      : `¡CELEBRAR ASCENSO A ${nextDivisionInfo.tierLabel.toUpperCase()}!`
                    : 'ENTRAR A LA TIENDA DEL MÍSTER'}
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
      <section
        aria-label="Resumen Post-Partido"
        className="dugout-shelf border-2 border-[#ef4444]/70 rounded-2xl w-full max-w-2xl max-h-[90dvh] overflow-y-auto overflow-x-hidden p-3.5 [@media(max-height:700px)]:p-3 pc:p-8 shadow-[0_18px_40px_rgba(0,0,0,0.65)] animate-goal-banner"
      >
        <div className="flex items-center gap-3 pc:gap-4 pb-3 [@media(max-height:700px)]:pb-2.5 pc:pb-5 border-b border-white/15">
          <div className="w-11 h-11 [@media(max-height:700px)]:w-10 [@media(max-height:700px)]:h-10 pc:w-16 pc:h-16 rounded-2xl flex items-center justify-center shrink-0 bg-[#ef4444] text-white animate-heart-crack">
            <HeartCrack className="w-6 h-6 pc:w-9 pc:h-9" aria-hidden="true" />
          </div>

          <div className="min-w-0">
            <h2 className="font-display text-xl [@media(max-height:700px)]:text-lg pc:text-4xl font-bold text-white leading-none">
              DERROTA · CORAZÓN ROTO
            </h2>
            <p className="text-xs pc:text-sm text-emerald-100/90 mt-1 font-mono-tabular truncate">
              {opponent.rivalName} · TÚ {matchState.golesUsuario} -{' '}
              {matchState.golesRival} RIVAL
            </p>
          </div>
        </div>

        <div className="py-3 [@media(max-height:700px)]:py-2.5 pc:py-5 space-y-1.5 pc:space-y-2 text-sm">
          <p className="text-rose-200 font-semibold text-sm pc:text-base">
            Has perdido 1 vida. Te quedan <strong className="text-white">{lives}</strong>{' '}
            {lives === 1 ? 'vida' : 'vidas'}.
          </p>
          <p className="text-xs text-slate-300">
            {lives > 0
              ? '¡Aún hay partido! Vuelve al césped y enfréntate de nuevo al rival.'
              : 'Te has quedado sin vidas en esta temporada.'}
          </p>
        </div>

        <div className="pt-2.5 [@media(max-height:700px)]:pt-2 pc:pt-4 border-t border-white/15 flex justify-end">
          <button
            type="button"
            onClick={onProceedPostMatch}
            className="arcade-btn-crimson inline-flex items-center gap-2 px-5 pc:px-6 py-2.5 [@media(max-height:700px)]:py-2 pc:py-3.5 text-sm pc:text-base font-bold rounded-xl cursor-pointer"
          >
            {lives > 0 ? 'Reintentar Partido' : 'Ver Resumen Final'}
            <ChevronRight className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>
      </section>
    );
  }

  const overlayNode = (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Resultado del Partido"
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
