import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Check,
  Copy,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Trophy,
  X,
} from 'lucide-react';
import {
  computeDailyCompositeScore,
  DailyUiLang,
  getDailyModifierTexts,
} from '../core/daily';
import { DailyChallengeMeta, VerificationResult } from '../core/types';

interface DailyVerificationModalProps {
  isOpen: boolean;
  verification: VerificationResult | null;
  dailyMeta: DailyChallengeMeta | null;
  lang?: DailyUiLang;
  onStartNormalMode: () => void;
  onClose: () => void;
}

export const DailyVerificationModal: React.FC<DailyVerificationModalProps> =
  React.memo(({ isOpen, verification, dailyMeta, lang = 'es', onStartNormalMode, onClose }) => {
    const [copied, setCopied] = useState(false);

    if (!isOpen || !verification) return null;

    const localizedMod = dailyMeta
      ? getDailyModifierTexts(dailyMeta.modifierId, lang)
      : null;
    const { resumenVerificado } = verification;
    const compositeScore = computeDailyCompositeScore({
      matchesWon: resumenVerificado.partidosGanados,
      divisionsCleared: resumenVerificado.divisionesSuperadas,
      totalPeligro: resumenVerificado.peligroAcumulado,
    });

    const handleCopyHash = () => {
      try {
        if (navigator?.clipboard?.writeText) {
          void navigator.clipboard.writeText(verification.hashCriptografico);
          setCopied(true);
          window.setTimeout(() => setCopied(false), 1800);
        }
      } catch {
        // Clipboard unavailable in restricted iframe
      }
    };

    const modalNode = (
      <div
        onClick={onClose}
        role="dialog"
        aria-modal="true"
        aria-labelledby="daily-verify-title"
        className="fixed inset-0 z-[70] bg-black/85 flex items-center justify-center overlay-safe-padding overflow-hidden"
      >
        <div
          onClick={(e) => e.stopPropagation()}
          className={`gpu-layer w-full max-w-xl mland:max-w-2xl max-h-[90dvh] flex flex-col rounded-3xl border-4 bg-[#071912] text-slate-100 overflow-hidden shadow-[0_18px_40px_rgba(0,0,0,0.85)] animate-elastic-drop ${
            verification.valida ? 'border-[#34d399]' : 'border-[#ef4444]'
          }`}
        >
          {/* Cabecera Verificación */}
          <header
            className={`px-3 py-2.5 sm:px-5 sm:py-3.5 [@media(max-height:700px)]:py-2 border-b-2 flex items-center justify-between gap-2 sm:gap-3 shrink-0 ${
              verification.valida
                ? 'bg-gradient-to-r from-[#064e3b] via-[#065f46] to-[#064e3b] border-[#34d399]/60'
                : 'bg-gradient-to-r from-[#7f1d1d] via-[#991b1b] to-[#7f1d1d] border-[#ef4444]/60'
            }`}
          >
            <div className="flex items-center gap-2 sm:gap-3 min-w-0">
              <div
                className={`w-8 h-8 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center border-2 border-white shrink-0 ${
                  verification.valida
                    ? 'bg-[#34d399] text-slate-950'
                    : 'bg-[#ef4444] text-white'
                }`}
              >
                {verification.valida ? (
                  <ShieldCheck className="w-4 h-4 sm:w-5 sm:h-5" aria-hidden="true" />
                ) : (
                  <ShieldAlert className="w-4 h-4 sm:w-5 sm:h-5" aria-hidden="true" />
                )}
              </div>
              <div className="min-w-0">
                <div className="text-[11px] font-mono-tabular font-black uppercase tracking-wider text-[#ffd700] truncate">
                  Auditoría Determinista Mulberry32 · {verification.semilla}
                </div>
                <h2
                  id="daily-verify-title"
                  className="font-display text-lg sm:text-2xl mland:text-xl font-black text-white leading-tight"
                >
                  {verification.valida
                    ? 'Partida Verificada con Éxito ✅'
                    : 'Partida Marcada como Inválida ⚠️'}
                </h2>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar verificación"
              className="tablet-touch-target min-w-[40px] min-h-[40px] p-1.5 rounded-lg text-slate-200 hover:text-white hover:bg-white/15 cursor-pointer shrink-0 flex items-center justify-center"
            >
              <X className="w-5 h-5" aria-hidden="true" />
            </button>
          </header>

          <div className="flex-1 min-h-0 p-3 sm:p-5 [@media(max-height:700px)]:p-2.5 space-y-2.5 sm:space-y-3.5 [@media(max-height:700px)]:space-y-2 overflow-y-auto overflow-x-hidden">
            {verification.valida ? (
              <div className="rounded-xl bg-emerald-500/15 border border-[#34d399]/50 px-3 py-2 sm:px-4 sm:py-2.5 [@media(max-height:700px)]:py-1.5 text-xs sm:text-sm [@media(max-height:700px)]:text-[11px] font-semibold text-emerald-100">
                Partida Verificada con Éxito ✅ (Hash criptográfico generado). Se han re-simulado{' '}
                <strong className="text-white">{verification.decisionesValidadas}</strong>{' '}
                decisiones del jugador sin discrepancias (v{verification.versionContenido} · reglas v{verification.versionReglas}).
              </div>
            ) : (
              <div className="rounded-xl bg-rose-500/20 border border-[#ef4444]/60 px-3.5 py-2.5 sm:px-4 sm:py-3 [@media(max-height:700px)]:py-1.5 text-xs sm:text-sm [@media(max-height:700px)]:text-[11px] font-semibold text-rose-100">
                Motivo: {verification.motivoInvalidez ?? 'Discrepancia en el replay.'}
              </div>
            )}

            {localizedMod && (
              <div className="rounded-xl bg-black/40 border border-white/15 px-3 sm:px-3.5 py-2 sm:py-2.5 [@media(max-height:700px)]:py-1.5 flex flex-wrap items-center justify-between gap-1.5 sm:gap-2 text-xs [@media(max-height:700px)]:text-[11px]">
                <span className="font-bold text-[#ffd700]">
                  {lang === 'en' ? 'Modifier' : 'Modificador'}: {localizedMod.title}
                </span>
                <span className="text-slate-300">{localizedMod.description}</span>
              </div>
            )}

            {/* Puntuación Oficial para Clasificación */}
            <div className="rounded-2xl border-2 border-[#ffd700]/65 bg-black/45 p-3 sm:p-4 [@media(max-height:700px)]:p-2.5 space-y-2.5 sm:space-y-3 [@media(max-height:700px)]:space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-[11px] sm:text-xs font-mono-tabular font-black uppercase tracking-wider text-[#ffd700]">
                  <Trophy className="w-4 h-4 shrink-0" aria-hidden="true" />
                  Puntuación Oficial de Clasificación
                </span>
                <span className="font-display text-2xl sm:text-3xl [@media(max-height:700px)]:text-xl font-black text-[#ffd700] tabular-nums">
                  {compositeScore} PTS
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-2.5 [@media(max-height:700px)]:gap-1.5">
                <div className="p-2 sm:p-2.5 [@media(max-height:700px)]:p-1.5 rounded-xl bg-slate-950/90 border border-white/10">
                  <div className="text-[11px] text-slate-400">Partidos Ganados</div>
                  <div className="font-display text-xl sm:text-2xl [@media(max-height:700px)]:text-lg font-bold text-[#34d399] tabular-nums">
                    {resumenVerificado.partidosGanados}
                  </div>
                </div>
                <div className="p-2 sm:p-2.5 [@media(max-height:700px)]:p-1.5 rounded-xl bg-slate-950/90 border border-white/10">
                  <div className="text-[11px] text-slate-400">Divisiones</div>
                  <div className="font-display text-xl sm:text-2xl [@media(max-height:700px)]:text-lg font-bold text-[#ffd700] tabular-nums">
                    {resumenVerificado.divisionesSuperadas}
                  </div>
                </div>
                <div className="p-2 sm:p-2.5 [@media(max-height:700px)]:p-1.5 rounded-xl bg-slate-950/90 border border-white/10">
                  <div className="text-[11px] text-slate-400">Peligro (Desempate)</div>
                  <div className="font-display text-xl sm:text-2xl [@media(max-height:700px)]:text-lg font-bold text-[#00f0ff] tabular-nums">
                    {Math.round(resumenVerificado.peligroAcumulado)}
                  </div>
                </div>
                <div className="p-2 sm:p-2.5 [@media(max-height:700px)]:p-1.5 rounded-xl bg-slate-950/90 border border-white/10">
                  <div className="text-[11px] text-slate-400">Goles Marcados</div>
                  <div className="font-display text-xl sm:text-2xl [@media(max-height:700px)]:text-lg font-bold text-white tabular-nums">
                    {resumenVerificado.golesTotales}
                  </div>
                </div>
              </div>
            </div>

            {/* Hash Criptográfico SHA-256 */}
            <div className="rounded-xl bg-slate-950 border border-white/20 p-2.5 sm:p-3 [@media(max-height:700px)]:p-2 space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-mono-tabular font-bold uppercase tracking-wider text-slate-400">
                  Certificado SHA-256 Anti-Trampas
                </span>
                <button
                  type="button"
                  onClick={handleCopyHash}
                  className="tablet-touch-target min-h-[40px] inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] font-mono-tabular font-bold text-[#00f0ff] cursor-pointer shrink-0"
                >
                  {copied ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-[#34d399]" aria-hidden="true" />
                      <span>¡Copiado!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Copiar Hash</span>
                    </>
                  )}
                </button>
              </div>
              <div className="font-mono-tabular text-[11px] text-[#00f0ff] break-all select-all">
                {verification.hashCriptografico}
              </div>
            </div>
          </div>

          <footer className="px-3 sm:px-5 py-2.5 mland:py-2 bg-black/45 border-t border-white/15 flex flex-wrap items-center justify-between gap-2.5 sm:gap-3 shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="tablet-touch-target min-h-[40px] arcade-btn-slate px-4 py-2 text-xs font-bold rounded-xl cursor-pointer"
            >
              Cerrar
            </button>
            <button
              type="button"
              onClick={onStartNormalMode}
              className="tablet-touch-target min-h-[42px] arcade-btn-gold inline-flex items-center gap-2 px-4 sm:px-5 py-2 text-xs sm:text-sm font-black rounded-xl cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
              Jugar Modo Normal
            </button>
          </footer>
        </div>
      </div>
    );

    if (typeof document === 'undefined') {
      return modalNode;
    }

    return createPortal(modalNode, document.body);
  });
DailyVerificationModal.displayName = 'DailyVerificationModal';
