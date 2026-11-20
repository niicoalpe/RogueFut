import React, { useEffect } from 'react';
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

  if (phase === 'GAME_OVER') {
    return (
      <section
        aria-label="Fin de la Partida"
        className="dugout-shelf border-2 border-[#ef4444]/70 rounded-2xl p-6 sm:p-8 text-center max-w-2xl mx-auto shadow-[0_18px_40px_rgba(0,0,0,0.75)]"
      >
        <div className="w-20 h-20 rounded-2xl bg-[#ef4444] text-white flex items-center justify-center mx-auto animate-heart-crack">
          <HeartCrack className="w-11 h-11" aria-hidden="true" />
        </div>
        {run.isDailyChallenge && run.dailyChallenge && (
          <div className="mt-3 inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#ffd700]/20 border border-[#ffd700]/60 text-[11px] font-mono-tabular font-black text-[#ffd700]">
            <span>RETO DIARIO OFICIAL · {run.dailyChallenge.dateKey}</span>
          </div>
        )}
        <h2 className="font-display text-4xl sm:text-5xl font-bold text-white mt-3">
          {run.isDailyChallenge ? 'RETO DIARIO FINALIZADO' : 'FIN DE LA PARTIDA · SIN VIDAS'}
        </h2>
        <p className="text-sm text-rose-100 mt-2">
          Caíste ante {opponent.rivalName} en{' '}
          {run.isInfiniteMode
            ? `Élite Infinita (Temporada ${run.infiniteSeason})`
            : `${divisionInfo.tierLabel}: ${divisionInfo.name}`}{' '}
          · PARTIDO {run.matchNumber}/{totalMatchesInDiv}.
        </p>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 my-6 text-left">
          <div className="p-3.5 rounded-xl bg-black/40 border border-white/10">
            <div className="text-xs text-slate-400">Partidos Ganados</div>
            <div className="font-display text-3xl font-bold text-[#34d399] tabular-nums">
              {run.matchesWon}
            </div>
          </div>
          <div className="p-3.5 rounded-xl bg-black/40 border border-white/10">
            <div className="text-xs text-slate-400">Divisiones</div>
            <div className="font-display text-3xl font-bold text-[#ffd700] tabular-nums">
              {run.divisionsCleared ?? 0}
            </div>
          </div>
          <div className="p-3.5 rounded-xl bg-black/40 border border-white/10">
            <div className="text-xs text-slate-400">Peligro Total</div>
            <div className="font-display text-3xl font-bold text-[#00f0ff] tabular-nums">
              {Math.round(run.totalPeligro ?? 0)}
            </div>
          </div>
          <div className="p-3.5 rounded-xl bg-black/40 border border-white/10">
            <div className="text-xs text-slate-400">Goles Marcados</div>
            <div className="font-display text-3xl font-bold text-white tabular-nums">
              {run.totalGoalsScored}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3">
          {run.isDailyChallenge && onOpenDailyVerification && (
            <button
              type="button"
              onClick={onOpenDailyVerification}
              className="arcade-btn-emerald inline-flex items-center gap-2 px-5 py-3.5 text-sm sm:text-base font-bold rounded-xl cursor-pointer"
            >
              <ShieldCheck className="w-5 h-5" aria-hidden="true" />
              Ver Certificado Verificado
            </button>
          )}
          <button
            type="button"
            onClick={onRestartRun}
            className="arcade-btn-gold inline-flex items-center gap-2 px-7 py-3.5 text-base font-bold rounded-xl cursor-pointer"
          >
            <RotateCcw className="w-5 h-5" aria-hidden="true" />
            {run.isDailyChallenge ? 'Jugar Modo Normal' : 'Nueva Partida'}
          </button>
        </div>
      </section>
    );
  }

  if (phase === 'PROMOTED') {
    const isContinentalTrophy = run.division === 4;
    const isInfiniteClear = run.division >= 5;
    const unlockedSlot4 = run.division === 1;
    const unlockedSlot5 = run.division === 2;

    return (
      <section
        aria-label={
          isContinentalTrophy
            ? 'Trofeo Continental y Modo Infinito Desbloqueado'
            : `Ascenso a ${nextDivisionInfo.tierLabel}: ${nextDivisionInfo.name}`
        }
        className="dugout-shelf border-2 border-[#ffd700] rounded-2xl p-6 sm:p-8 max-w-2xl mx-auto shadow-[0_18px_40px_rgba(0,0,0,0.75)] animate-goal-banner"
      >
        <div className="flex items-center gap-4">
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-b from-[#fde047] to-[#eab308] text-slate-950 flex items-center justify-center shrink-0">
            <Trophy className="w-9 h-9" aria-hidden="true" />
          </div>
          <div>
            <div className="text-xs font-mono-tabular font-bold uppercase tracking-wider text-[#ffd700]">
              {isContinentalTrophy
                ? '¡¡CAMPEÓN DE OLIMPO CONTINENTAL!!'
                : isInfiniteClear
                ? `¡Temporada Infinita ${run.infiniteSeason} Superada!`
                : `¡Campeón de ${divisionInfo.tierLabel}: ${divisionInfo.name}!`}
            </div>
            <h2 className="font-display text-3xl sm:text-4xl font-bold text-white leading-tight">
              {isContinentalTrophy
                ? 'TROFEO CONTINENTAL CONQUISTADO'
                : isInfiniteClear
                ? `AVANCE A TEMPORADA INFINITA ${run.infiniteSeason + 1}`
                : `ASCENSO A ${nextDivisionInfo.tierLabel.toUpperCase()}: ${nextDivisionInfo.name.toUpperCase()}`}
            </h2>
          </div>
        </div>

        <div className="mt-6 space-y-3">
          {unlockedSlot4 && (
            <div className="p-4 rounded-xl bg-emerald-500/15 border border-[#34d399]/50 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <Sparkles className="w-5 h-5 text-[#34d399]" aria-hidden="true" />
                <span className="text-sm font-bold text-white">
                  ¡Hueco 4 de Perks Desbloqueado!
                </span>
              </div>
              <span className="font-mono-tabular text-xs font-bold text-[#34d399]">
                3 → 4 HUECOS
              </span>
            </div>
          )}

          {unlockedSlot5 && (
            <div className="p-4 rounded-xl bg-emerald-500/15 border border-[#34d399]/50 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <Sparkles className="w-5 h-5 text-[#34d399]" aria-hidden="true" />
                <span className="text-sm font-bold text-white">
                  ¡Hueco 5 de Perks Desbloqueado!
                </span>
              </div>
              <span className="font-mono-tabular text-xs font-bold text-[#34d399]">
                4 → 5 HUECOS
              </span>
            </div>
          )}

          {isContinentalTrophy && (
            <div className="p-4 rounded-xl bg-[#00f0ff]/12 border border-[#00f0ff]/60 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <Sparkles className="w-5 h-5 text-[#00f0ff] shrink-0" aria-hidden="true" />
                <div>
                  <div className="text-sm font-bold text-white">
                    ¡Modo Infinito Desbloqueado!
                  </div>
                  <div className="text-xs text-cyan-100/85">
                    Temporadas sin fin con Barra x2.5^(s-1) y Soft-Cap exponencial.
                  </div>
                </div>
              </div>
              <span className="font-mono-tabular text-xs font-bold text-[#00f0ff] shrink-0">
                TROFEO + INFINITO
              </span>
            </div>
          )}

          {isInfiniteClear && (
            <div className="p-4 rounded-xl bg-[#00f0ff]/12 border border-[#00f0ff]/60 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <Sparkles className="w-5 h-5 text-[#00f0ff]" aria-hidden="true" />
                <span className="text-sm font-bold text-white">
                  Temporada Infinita {run.infiniteSeason + 1} · Dificultad x2.5
                </span>
              </div>
              <span className="font-mono-tabular text-xs font-bold text-[#00f0ff]">
                TEMP. {run.infiniteSeason} → {run.infiniteSeason + 1}
              </span>
            </div>
          )}

          <div className="p-4 rounded-xl bg-[#ffd700]/15 border border-[#ffd700]/50 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Coins className="w-5 h-5 text-[#ffd700]" aria-hidden="true" />
              <span className="text-sm font-bold text-white">
                Monedero tras Bono de Jefe (+{lastRewards?.bossBonus ?? 10} MON)
              </span>
            </div>
            <span className="font-mono-tabular text-base font-bold text-[#ffd700]">
              {coins} MON
            </span>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={onRestartRun}
            className="arcade-btn-slate inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-xl cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" aria-hidden="true" />
            Nueva Partida
          </button>

          <button
            type="button"
            onClick={onEnterShopAfterPromotion}
            className="arcade-btn-gold animate-cta-pulse inline-flex items-center gap-2 px-6 py-3 text-sm font-bold rounded-xl cursor-pointer"
          >
            {isContinentalTrophy
              ? '¡Entrar al Modo Infinito! (La Tienda)'
              : isInfiniteClear
              ? `Ir a La Tienda · Temporada ${run.infiniteSeason + 1}`
              : `Ir a La Tienda y Subir a ${nextDivisionInfo.tierLabel}`}
            <ChevronRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </section>
    );
  }

  // POST_MATCH: Celebración Completa de Victoria vs Resumen de Derrota
  if (isVictory && lastRewards) {
    return (
      <section
        aria-label="Celebración de Victoria Post-Partido"
        className="relative max-w-2xl mx-auto"
      >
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

        <div className="gpu-layer relative rounded-3xl border-4 border-[#fde047] border-b-[8px] border-b-[#a16207] bg-gradient-to-b from-[#0b3d22] via-[#092818] to-[#061810] overflow-hidden shadow-[0_18px_40px_rgba(0,0,0,0.75)] animate-elastic-drop">
          {/* Banner Dorado de Cabecera con Rayos Solares */}
          <div className="relative px-6 py-6 bg-gradient-to-b from-[#fef08a] via-[#facc15] to-[#ca8a04] text-slate-950 border-b-4 border-[#854d0e] overflow-hidden text-center">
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
              <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-xl bg-slate-950 text-[#fde047] font-mono-tabular text-[11px] font-black uppercase tracking-widest mb-2">
                <Trophy className="w-3.5 h-3.5" aria-hidden="true" />
                <span>
                  {run.isInfiniteMode
                    ? `Élite Infinita T${run.infiniteSeason}`
                    : `${divisionInfo.tierLabel}: ${divisionInfo.name}`}{' '}
                  · PARTIDO {run.matchNumber}/{totalMatchesInDiv}
                </span>
              </div>

              <h2
                className="font-display text-5xl sm:text-7xl font-black italic tracking-tight leading-none text-slate-950"
                style={{ textShadow: '0 3px 0 rgba(255,255,255,0.55)' }}
              >
                ¡¡VICTORIA!!
              </h2>

              <p className="text-xs sm:text-sm font-extrabold text-slate-900 mt-1.5">
                ¡Ovación en el estadio! La afición celebra los 3 puntos en pie.
              </p>

              {/* Marcador Final vs Escudo Rival */}
              <div className="mt-3 inline-flex items-center gap-3 px-4 py-1.5 rounded-2xl bg-slate-950/90 text-white border-2 border-white/80 font-display text-xl sm:text-2xl font-extrabold tabular-nums">
                <span className="text-[#34d399]">TÚ {matchState.golesUsuario}</span>
                <span className="text-slate-400 text-base">-</span>
                <span className="text-[#ff6b6b]">{matchState.golesRival}</span>
                <RivalCrest
                  theme={rivalTheme}
                  isBoss={opponent.matchType === 'jefe'}
                  size={24}
                  idPrefix="victory-crest"
                />
                <span className="text-sm sm:text-base text-slate-200 font-sans font-bold">
                  {opponent.rivalName}
                </span>
              </div>
            </div>
          </div>

          {/* Libro Contable de Ingresos */}
          <div className="p-5 sm:p-7 space-y-4">
            <div className="text-xs font-mono-tabular uppercase tracking-wider text-[#ffd700] font-bold flex items-center justify-between">
              <span>Liquidación de Taquilla y Primas</span>
              <span className="text-emerald-200/80">Botín del Partido</span>
            </div>

            <div className="rounded-2xl bg-black/45 border border-white/15 divide-y divide-white/10 text-sm font-mono-tabular overflow-hidden">
              <div className="px-4 py-3 flex items-center justify-between text-slate-200">
                <span>Premio Base por Victoria</span>
                <span className="text-[#ffd700] font-extrabold">
                  +{lastRewards.baseCoins} MON
                </span>
              </div>
              <div className="px-4 py-3 flex items-center justify-between text-slate-200">
                <span>
                  Ventaja de Goles ({matchState.golesUsuario} - {matchState.golesRival})
                </span>
                <span className="text-[#ffd700] font-extrabold">
                  +{lastRewards.goalAdvantageBonus} MON
                </span>
              </div>
              <div className="px-4 py-3 flex items-center justify-between text-slate-200">
                <span>Interés Bancario (+1 cada 5 MON en caja, máx +5)</span>
                <span className="text-[#ffd700] font-extrabold">
                  +{lastRewards.interestBonus} MON
                </span>
              </div>
              {lastRewards.bossBonus > 0 && (
                <div className="px-4 py-3 flex items-center justify-between bg-emerald-950/60 text-emerald-300 font-bold">
                  <span>Prima Especial: Derrotar a {opponent.rivalName}</span>
                  <span>+{lastRewards.bossBonus} MON</span>
                </div>
              )}
              <div className="px-4 py-3.5 bg-[#ffd700]/12 flex flex-wrap items-center justify-between gap-2 text-base font-black">
                <span className="text-white inline-flex items-center gap-2">
                  <Coins className="w-5 h-5 text-[#ffd700]" aria-hidden="true" />
                  Total Ganado
                </span>
                <span className="text-[#ffd700] text-lg sm:text-xl text-right">
                  +{lastRewards.totalCoinsEarned} MON{' '}
                  <span className="text-xs font-semibold text-emerald-200">
                    (Caja: {coins + lastRewards.totalCoinsEarned} MON)
                  </span>
                </span>
              </div>
            </div>

            {/* Gran Botón Pulsante de Acción */}
            <div className="pt-2 flex justify-center">
              <button
                type="button"
                onClick={onProceedPostMatch}
                className="arcade-btn-gold animate-cta-pulse w-full sm:w-auto inline-flex items-center justify-center gap-2.5 px-7 py-4 text-lg sm:text-xl font-display font-black tracking-wide rounded-2xl cursor-pointer"
              >
                <span>
                  {lastRewards.isContinentalTrophyWin
                    ? '¡RECOGER TROFEO CONTINENTAL!'
                    : lastRewards.isDivisionBossWin
                    ? run.isInfiniteMode
                      ? `¡CELEBRAR TEMPORADA INFINITA ${run.infiniteSeason}!`
                      : `¡CELEBRAR ASCENSO A ${nextDivisionInfo.tierLabel.toUpperCase()}!`
                    : 'ENTRAR A LA TIENDA DEL MÍSTER'}
                </span>
                <ChevronRight className="w-6 h-6" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      </section>
    );
  }

  // POST_MATCH Derrota
  return (
    <section
      aria-label="Resumen Post-Partido"
      className="dugout-shelf border-2 border-[#ef4444]/70 rounded-2xl p-6 sm:p-8 max-w-2xl mx-auto shadow-[0_18px_40px_rgba(0,0,0,0.65)] animate-goal-banner"
    >
      <div className="flex items-center gap-4 pb-5 border-b border-white/15">
        <div className="w-16 h-16 rounded-2xl flex items-center justify-center shrink-0 bg-[#ef4444] text-white animate-heart-crack">
          <HeartCrack className="w-9 h-9" aria-hidden="true" />
        </div>

        <div>
          <h2 className="font-display text-3xl sm:text-4xl font-bold text-white leading-none">
            DERROTA · CORAZÓN ROTO
          </h2>
          <p className="text-sm text-emerald-100/90 mt-1 font-mono-tabular">
            {opponent.rivalName} · Marcador final: TÚ {matchState.golesUsuario} -{' '}
            {matchState.golesRival} RIVAL
          </p>
        </div>
      </div>

      <div className="py-5 space-y-2 text-sm">
        <p className="text-rose-200 font-semibold text-base">
          Has perdido 1 vida. Te quedan <strong className="text-white">{lives}</strong>{' '}
          {lives === 1 ? 'vida' : 'vidas'}.
        </p>
        <p className="text-xs text-slate-300">
          {lives > 0
            ? '¡Aún hay partido! Vuelve al césped y enfréntate de nuevo al rival.'
            : 'Te has quedado sin vidas en esta temporada.'}
        </p>
      </div>

      <div className="pt-4 border-t border-white/15 flex justify-end">
        <button
          type="button"
          onClick={onProceedPostMatch}
          className="arcade-btn-crimson inline-flex items-center gap-2 px-6 py-3.5 text-base font-bold rounded-xl cursor-pointer"
        >
          {lives > 0 ? 'Reintentar Partido' : 'Ver Resumen Final'}
          <ChevronRight className="w-5 h-5" aria-hidden="true" />
        </button>
      </div>
    </section>
  );
};
