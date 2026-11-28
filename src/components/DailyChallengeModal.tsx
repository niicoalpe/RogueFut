import React from 'react';
import {
  Calendar,
  Flame,
  Lock,
  Play,
  ShieldCheck,
  Sparkles,
  Trophy,
  X,
} from 'lucide-react';
import {
  computeDailyCompositeScore,
  DailyUiLang,
  getDailyModifierTexts,
} from '../core/daily';
import { RULES_VERSION } from '../core/verification';
import { DailyAttemptRecord, DailyChallengeMeta } from '../core/types';

export const DAILY_RULE_DISTINCTION_TEXTS = {
  es: {
    title: '1 Intento Diario · Semilla Única',
    description:
      'Un único intento oficial por fecha UTC y la misma semilla compartida para todos los jugadores.',
  },
  en: {
    title: '1 Daily Attempt · Shared Seed',
    description:
      'One official attempt per UTC date with the exact same seed for all players.',
  },
} as const;

interface DailyChallengeModalProps {
  isOpen: boolean;
  dailyMeta: DailyChallengeMeta;
  lockoutRecord: DailyAttemptRecord | null;
  isCurrentlyInDaily: boolean;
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
    lang = 'es',
    onStartDaily,
    onClose,
  }) => {
    if (!isOpen) return null;

    const localizedMod = getDailyModifierTexts(dailyMeta.modifierId, lang);
    const ruleDistinction = DAILY_RULE_DISTINCTION_TEXTS[lang];
    const locked = Boolean(lockoutRecord);
    const lockedScore = lockoutRecord
      ? computeDailyCompositeScore({
          matchesWon: lockoutRecord.partidosGanados,
          divisionsCleared: lockoutRecord.divisionesSuperadas,
          totalPeligro: lockoutRecord.peligroAcumulado,
        })
      : 0;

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
                  Semilla Global UTC · {dailyMeta.dailySeed} · Reglas v{RULES_VERSION}
                </div>
                <h2
                  id="daily-challenge-title"
                  className="font-display text-xl sm:text-3xl mland:text-xl font-black text-white leading-none mt-0.5"
                >
                  RETO DIARIO OFICIAL
                </h2>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar Reto Diario"
              className="tablet-touch-target min-w-[40px] min-h-[40px] p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/15 cursor-pointer shrink-0 flex items-center justify-center"
            >
              <X className="w-5 h-5" aria-hidden="true" />
            </button>
          </header>

          <div className="flex-1 min-h-0 p-3.5 sm:p-6 mland:p-3 space-y-3 sm:space-y-4 mland:space-y-2.5 overflow-y-auto">
            {/* Modificador Global del Día */}
            <div className="rounded-2xl border-2 border-[#ffd700]/75 bg-gradient-to-r from-[#422006]/85 via-[#291704]/90 to-[#422006]/85 p-3 sm:p-4 mland:p-2.5 space-y-1 sm:space-y-1.5">
              <div className="inline-flex items-center gap-1.5 text-[11px] font-mono-tabular font-black uppercase tracking-wider text-[#ffd700]">
                <Flame className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#fb923c]" aria-hidden="true" />
                <span>Modificador Global de Hoy</span>
              </div>
              <div className="font-display text-xl sm:text-2xl mland:text-lg font-extrabold text-white leading-tight">
                {localizedMod.title}
              </div>
              <p className="text-xs sm:text-sm mland:text-xs text-amber-100/95 leading-snug">
                {localizedMod.description}
              </p>
            </div>

            {/* Reglas Oficiales del Reto */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3 mland:gap-2">
              <div className="rounded-xl bg-black/45 border border-indigo-400/45 p-3 sm:p-3.5 mland:p-2.5 flex items-start gap-2.5">
                <Lock
                  className="w-4 h-4 sm:w-5 sm:h-5 text-[#a5b4fc] shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <div>
                  <div className="text-xs font-extrabold uppercase tracking-wide text-indigo-200">
                    {ruleDistinction.title}
                  </div>
                  <p className="text-xs text-slate-300 mt-0.5 leading-snug">
                    {ruleDistinction.description}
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
                    Métrica de Ranking
                  </div>
                  <p className="text-xs text-slate-300 mt-0.5 leading-snug">
                    Partidos ganados y divisiones superadas. Desempate por Peligro acumulado.
                  </p>
                </div>
              </div>
            </div>

            <div className="rounded-xl bg-emerald-950/55 border border-emerald-400/35 px-3 sm:px-3.5 py-2 sm:py-2.5 mland:py-1.5 flex items-center gap-2 text-xs text-emerald-100">
              <Sparkles className="w-4 h-4 text-[#34d399] shrink-0" aria-hidden="true" />
              <span>
                Mismo once inicial, monedas y rivales para todos los jugadores del mundo hoy ({dailyMeta.dateKey} UTC).
              </span>
            </div>

            {/* Estado Bloqueado (Ya completado hoy) */}
            {locked && lockoutRecord && (
              <div className="rounded-2xl border-2 border-slate-500/70 bg-slate-950/90 p-3 sm:p-4 mland:p-2.5 space-y-2.5 sm:space-y-3 mland:space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="inline-flex items-center gap-1.5 sm:gap-2 text-[11px] sm:text-xs font-mono-tabular font-black uppercase tracking-wider text-[#ffd700]">
                    <Lock className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" aria-hidden="true" />
                    <span>Intento Diario Completado ({lockoutRecord.dateKey})</span>
                  </div>
                  {lockoutRecord.verified ? (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-500/20 border border-[#34d399] text-[#34d399] text-[11px] font-mono-tabular font-black">
                      <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                      VERIFICADA
                    </span>
                  ) : (
                    <span className="px-2 py-0.5 rounded bg-rose-500/20 border border-rose-400 text-rose-200 text-[11px] font-mono-tabular font-black">
                      INVÁLIDA
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-3 gap-1.5 sm:gap-2 text-center">
                  <div className="p-2 rounded-lg bg-black/50 border border-white/10">
                    <div className="text-[11px] text-slate-400">Victorias / Div.</div>
                    <div className="font-display text-lg sm:text-xl font-bold text-[#34d399] tabular-nums">
                      {lockoutRecord.partidosGanados}V · {lockoutRecord.divisionesSuperadas}D
                    </div>
                  </div>
                  <div className="p-2 rounded-lg bg-black/50 border border-white/10">
                    <div className="text-[11px] text-slate-400">Peligro Total</div>
                    <div className="font-display text-lg sm:text-xl font-bold text-[#00f0ff] tabular-nums">
                      {Math.round(lockoutRecord.peligroAcumulado)}
                    </div>
                  </div>
                  <div className="p-2 rounded-lg bg-black/50 border border-white/10">
                    <div className="text-[11px] text-slate-400">Puntos</div>
                    <div className="font-display text-lg sm:text-xl font-bold text-[#ffd700] tabular-nums">
                      {lockedScore}
                    </div>
                  </div>
                </div>

                <div className="text-[11px] font-mono-tabular text-slate-300 bg-black/50 rounded-lg px-2.5 py-2 border border-white/10 truncate">
                  Hash SHA-256: <strong className="text-[#00f0ff]">{lockoutRecord.hashCriptografico}</strong>
                </div>

                <p className="text-xs text-slate-300">
                  Solo se permite 1 intento oficial al día. Vuelve mañana (00:00 UTC) para un nuevo Reto Diario.
                </p>
              </div>
            )}
          </div>

          {/* Pie fijo con acción principal siempre visible */}
          <footer className="px-3.5 py-2.5 sm:px-6 sm:py-3.5 mland:px-4 mland:py-2 bg-black/45 border-t border-white/15 shrink-0">
            {locked && lockoutRecord ? (
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={onClose}
                  className="tablet-touch-target min-h-[40px] arcade-btn-slate px-4 py-2 text-xs font-bold rounded-xl cursor-pointer"
                >
                  Cerrar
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
                  Continuar Reto Diario en Curso
                </button>
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-2.5 sm:gap-3">
                <button
                  type="button"
                  onClick={onClose}
                  className="tablet-touch-target min-h-[42px] arcade-btn-slate px-3.5 sm:px-4 py-2 text-xs font-bold rounded-xl cursor-pointer"
                >
                  Volver
                </button>
                <button
                  type="button"
                  onClick={onStartDaily}
                  className="tablet-touch-target min-h-[42px] arcade-btn-gold animate-cta-pulse inline-flex items-center justify-center gap-1.5 sm:gap-2 px-4 sm:px-6 py-2 text-xs sm:text-base mland:text-sm font-black rounded-xl cursor-pointer flex-1 sm:flex-initial"
                >
                  <Calendar className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>INICIAR RETO DIARIO (1 INTENTO)</span>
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
