import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Check,
  Clock,
  Copy,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Trophy,
  WifiOff,
  X,
} from 'lucide-react';
import {
  DailyUiLang,
  getDailyModifierTexts,
} from '../core/daily';
import { DailyChallengeMeta, VerificationResult } from '../core/types';
import { formatNumber, translate, TranslationKey, useI18n } from '../i18n';
import { DailySubmitErrorCode } from '../services/backend';

export interface DailyServerSyncState {
  state: 'pending' | 'verified' | 'already_played' | 'rejected' | 'offline';
  errorCode?: DailySubmitErrorCode;
  message?: string | null;
}

interface DailyVerificationModalProps {
  isOpen: boolean;
  verification: VerificationResult | null;
  dailyMeta: DailyChallengeMeta | null;
  serverSync?: DailyServerSyncState | null;
  lang?: DailyUiLang;
  onStartNormalMode: () => void;
  onClose: () => void;
}

const DAILY_ERROR_KEY_MAP: Readonly<Record<DailySubmitErrorCode, TranslationKey>> = {
  DAILY_DATE_EXPIRED: 'verify.error.DAILY_DATE_EXPIRED',
  DAILY_DATE_INVALID: 'verify.error.DAILY_DATE_INVALID',
  DAILY_SEED_INVALID: 'verify.error.DAILY_SEED_INVALID',
  RULES_VERSION_MISMATCH: 'verify.error.RULES_VERSION_MISMATCH',
  CONTENT_VERSION_MISMATCH: 'verify.error.CONTENT_VERSION_MISMATCH',
  CATALOG_VERSION_MISMATCH: 'verify.error.CATALOG_VERSION_MISMATCH',
  MUTATOR_MISMATCH: 'verify.error.MUTATOR_MISMATCH',
  DECISIONS_MISSING: 'verify.error.DECISIONS_MISSING',
  DECISIONS_TOO_MANY: 'verify.error.DECISIONS_TOO_MANY',
  REPLAY_MISSING: 'verify.error.REPLAY_MISSING',
  REPLAY_INVALID: 'verify.error.REPLAY_INVALID',
};

export const DailyVerificationModal: React.FC<DailyVerificationModalProps> =
  React.memo(({ isOpen, verification, dailyMeta, serverSync = null, lang, onStartNormalMode, onClose }) => {
    const { lang: i18nLang } = useI18n();
    const activeLang = lang ?? i18nLang;
    const [copied, setCopied] = useState(false);

    if (!isOpen || !verification) return null;

    const tr = (
      key: TranslationKey,
      vars?: Record<string, string | number>
    ) => translate(activeLang, key, vars);

    const effectiveValid =
      verification.valida &&
      serverSync?.state !== 'rejected';
    const isPendingServer =
      verification.valida && serverSync?.state === 'pending';
    const isOfflineServer =
      verification.valida && serverSync?.state === 'offline';
    const isAlreadyPlayed =
      verification.valida && serverSync?.state === 'already_played';
    const isServerRejected =
      verification.valida && serverSync?.state === 'rejected';

    const localizedMod = dailyMeta
      ? getDailyModifierTexts(dailyMeta.modifierId, activeLang)
      : null;
    const { resumenVerificado } = verification;
    const officialDanger = Math.round(Math.max(0, resumenVerificado.peligroAcumulado));
    const formattedOfficialDanger = formatNumber(officialDanger, activeLang);
    const formattedDecisions = formatNumber(verification.decisionesValidadas, activeLang);
    const formattedWins = formatNumber(resumenVerificado.partidosGanados, activeLang);
    const formattedDivisions = formatNumber(resumenVerificado.divisionesSuperadas, activeLang);
    const formattedGoals = formatNumber(resumenVerificado.golesTotales, activeLang);

    const serverRejectionReason =
      serverSync?.errorCode && DAILY_ERROR_KEY_MAP[serverSync.errorCode]
        ? tr(DAILY_ERROR_KEY_MAP[serverSync.errorCode])
        : activeLang === 'es' && serverSync?.message
          ? serverSync.message
          : tr('verify.defaultServerError');

    const localInvalidReason =
      activeLang === 'es' && verification.motivoInvalidez
        ? verification.motivoInvalidez
        : tr('verify.defaultInvalidReason');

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
            !effectiveValid
              ? 'border-[#ef4444]'
              : isPendingServer || isOfflineServer || isAlreadyPlayed
                ? 'border-[#f59e0b]'
                : 'border-[#34d399]'
          }`}
        >
          {/* Cabecera Verificación */}
          <header
            className={`px-3 py-2.5 sm:px-5 sm:py-3.5 [@media(max-height:700px)]:py-2 border-b-2 flex items-center justify-between gap-2 sm:gap-3 shrink-0 ${
              !effectiveValid
                ? 'bg-gradient-to-r from-[#7f1d1d] via-[#991b1b] to-[#7f1d1d] border-[#ef4444]/60'
                : isPendingServer || isOfflineServer || isAlreadyPlayed
                  ? 'bg-gradient-to-r from-[#78350f] via-[#92400e] to-[#78350f] border-[#f59e0b]/60'
                  : 'bg-gradient-to-r from-[#064e3b] via-[#065f46] to-[#064e3b] border-[#34d399]/60'
            }`}
          >
            <div className="flex items-center gap-2 sm:gap-3 min-w-0">
              <div
                className={`w-8 h-8 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center border-2 border-white shrink-0 ${
                  !effectiveValid
                    ? 'bg-[#ef4444] text-white'
                    : isPendingServer || isOfflineServer || isAlreadyPlayed
                      ? 'bg-[#f59e0b] text-slate-950'
                      : 'bg-[#34d399] text-slate-950'
                }`}
              >
                {!effectiveValid ? (
                  <ShieldAlert className="w-4 h-4 sm:w-5 sm:h-5" aria-hidden="true" />
                ) : isPendingServer ? (
                  <Clock className="w-4 h-4 sm:w-5 sm:h-5" aria-hidden="true" />
                ) : isOfflineServer ? (
                  <WifiOff className="w-4 h-4 sm:w-5 sm:h-5" aria-hidden="true" />
                ) : (
                  <ShieldCheck className="w-4 h-4 sm:w-5 sm:h-5" aria-hidden="true" />
                )}
              </div>
              <div className="min-w-0">
                <div className="text-[11px] font-mono-tabular font-black uppercase tracking-wider text-[#ffd700] truncate">
                  {tr('verify.eyebrowPrefix')} · {verification.semilla}
                </div>
                <h2
                  id="daily-verify-title"
                  className="font-display text-lg sm:text-2xl mland:text-xl font-black text-white leading-tight"
                >
                  {!verification.valida
                    ? tr('verify.titleInvalidLocal')
                    : isServerRejected
                      ? tr('verify.titleRejectedServer')
                      : isPendingServer
                        ? tr('verify.titlePendingServer')
                        : isOfflineServer
                          ? tr('verify.titleOfflineServer')
                          : isAlreadyPlayed
                            ? tr('verify.titleAlreadyPlayed')
                            : tr('verify.titleVerified')}
                </h2>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label={tr('verify.closeAria')}
              className="tablet-touch-target min-w-[40px] min-h-[40px] p-1.5 rounded-lg text-slate-200 hover:text-white hover:bg-white/15 cursor-pointer shrink-0 flex items-center justify-center"
            >
              <X className="w-5 h-5" aria-hidden="true" />
            </button>
          </header>

          <div className="flex-1 min-h-0 p-3 sm:p-5 [@media(max-height:700px)]:p-2.5 space-y-2.5 sm:space-y-3.5 [@media(max-height:700px)]:space-y-2 overflow-y-auto overflow-x-hidden">
            {!verification.valida ? (
              <div className="rounded-xl bg-rose-500/20 border border-[#ef4444]/60 px-3.5 py-2.5 sm:px-4 sm:py-3 [@media(max-height:700px)]:py-1.5 text-xs sm:text-sm [@media(max-height:700px)]:text-[11px] font-semibold text-rose-100">
                {tr('verify.reasonPrefix')}: {localInvalidReason}
              </div>
            ) : isServerRejected ? (
              <div className="rounded-xl bg-rose-500/20 border border-[#ef4444]/60 px-3.5 py-2.5 sm:px-4 sm:py-3 [@media(max-height:700px)]:py-1.5 text-xs sm:text-sm [@media(max-height:700px)]:text-[11px] font-semibold text-rose-100">
                {tr('verify.serverRejectedPrefix')}{' '}
                <strong className="text-white">{serverRejectionReason}</strong>
              </div>
            ) : isPendingServer ? (
              <div className="rounded-xl bg-amber-500/15 border border-[#f59e0b]/50 px-3 py-2 sm:px-4 sm:py-2.5 [@media(max-height:700px)]:py-1.5 text-xs sm:text-sm [@media(max-height:700px)]:text-[11px] font-semibold text-amber-100">
                {tr('verify.pendingBanner', { count: formattedDecisions })}
              </div>
            ) : isOfflineServer ? (
              <div className="rounded-xl bg-amber-500/15 border border-[#f59e0b]/50 px-3 py-2 sm:px-4 sm:py-2.5 [@media(max-height:700px)]:py-1.5 text-xs sm:text-sm [@media(max-height:700px)]:text-[11px] font-semibold text-amber-100">
                {tr('verify.offlineBanner', { count: formattedDecisions })}
              </div>
            ) : isAlreadyPlayed ? (
              <div className="rounded-xl bg-amber-500/15 border border-[#f59e0b]/50 px-3 py-2 sm:px-4 sm:py-2.5 [@media(max-height:700px)]:py-1.5 text-xs sm:text-sm [@media(max-height:700px)]:text-[11px] font-semibold text-amber-100">
                {tr('verify.alreadyPlayedBanner')}
              </div>
            ) : (
              <div className="rounded-xl bg-emerald-500/15 border border-[#34d399]/50 px-3 py-2 sm:px-4 sm:py-2.5 [@media(max-height:700px)]:py-1.5 text-xs sm:text-sm [@media(max-height:700px)]:text-[11px] font-semibold text-emerald-100">
                {tr('verify.verifiedPrefix')}{' '}
                <strong className="text-white">{formattedDecisions}</strong>{' '}
                {tr('verify.verifiedMiddle')} (v{verification.versionContenido} · {tr('verify.rulesLabel')} v{verification.versionReglas}).
              </div>
            )}

            {localizedMod && (
              <div className="rounded-xl bg-black/40 border border-white/15 px-3 sm:px-3.5 py-2 sm:py-2.5 [@media(max-height:700px)]:py-1.5 flex flex-wrap items-center justify-between gap-1.5 sm:gap-2 text-xs [@media(max-height:700px)]:text-[11px]">
                <span className="font-bold text-[#ffd700]">
                  {tr('verify.modifierLabel')}: {localizedMod.title}
                </span>
                <span className="text-slate-300">{localizedMod.description}</span>
              </div>
            )}

            {/* Puntuación Oficial para Clasificación */}
            <div className="rounded-2xl border-2 border-[#ffd700]/65 bg-black/45 p-3 sm:p-4 [@media(max-height:700px)]:p-2.5 space-y-2.5 sm:space-y-3 [@media(max-height:700px)]:space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-[11px] sm:text-xs font-mono-tabular font-black uppercase tracking-wider text-[#ffd700]">
                  <Trophy className="w-4 h-4 shrink-0" aria-hidden="true" />
                  {tr('verify.officialScoreTitle')}
                </span>
                <span className="font-display text-2xl sm:text-3xl [@media(max-height:700px)]:text-xl font-black text-[#ffd700] tabular-nums">
                  {formattedOfficialDanger} {tr('verify.dangerUnit')}
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-2.5 [@media(max-height:700px)]:gap-1.5">
                <div className="p-2 sm:p-2.5 [@media(max-height:700px)]:p-1.5 rounded-xl bg-slate-950/90 border border-white/10">
                  <div className="text-[11px] text-slate-400">{tr('verify.matchesWon')}</div>
                  <div className="font-display text-xl sm:text-2xl [@media(max-height:700px)]:text-lg font-bold text-[#34d399] tabular-nums">
                    {formattedWins}
                  </div>
                </div>
                <div className="p-2 sm:p-2.5 [@media(max-height:700px)]:p-1.5 rounded-xl bg-slate-950/90 border border-white/10">
                  <div className="text-[11px] text-slate-400">{tr('verify.divisions')}</div>
                  <div className="font-display text-xl sm:text-2xl [@media(max-height:700px)]:text-lg font-bold text-[#ffd700] tabular-nums">
                    {formattedDivisions}
                  </div>
                </div>
                <div className="p-2 sm:p-2.5 [@media(max-height:700px)]:p-1.5 rounded-xl bg-slate-950/90 border border-white/10">
                  <div className="text-[11px] text-slate-400">{tr('verify.dangerTiebreak')}</div>
                  <div className="font-display text-xl sm:text-2xl [@media(max-height:700px)]:text-lg font-bold text-[#00f0ff] tabular-nums">
                    {formattedOfficialDanger}
                  </div>
                </div>
                <div className="p-2 sm:p-2.5 [@media(max-height:700px)]:p-1.5 rounded-xl bg-slate-950/90 border border-white/10">
                  <div className="text-[11px] text-slate-400">{tr('verify.goalsScored')}</div>
                  <div className="font-display text-xl sm:text-2xl [@media(max-height:700px)]:text-lg font-bold text-white tabular-nums">
                    {formattedGoals}
                  </div>
                </div>
              </div>
            </div>

            {/* Hash Criptográfico SHA-256 */}
            <div className="rounded-xl bg-slate-950 border border-white/20 p-2.5 sm:p-3 [@media(max-height:700px)]:p-2 space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-mono-tabular font-bold uppercase tracking-wider text-slate-400">
                  {tr('verify.shaTitle')}
                </span>
                <button
                  type="button"
                  onClick={handleCopyHash}
                  className="tablet-touch-target min-h-[40px] inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] font-mono-tabular font-bold text-[#00f0ff] cursor-pointer shrink-0"
                >
                  {copied ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-[#34d399]" aria-hidden="true" />
                      <span>{tr('verify.copied')}</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{tr('verify.copyHash')}</span>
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
              {tr('verify.closeBtn')}
            </button>
            <button
              type="button"
              onClick={onStartNormalMode}
              className="tablet-touch-target min-h-[42px] arcade-btn-gold inline-flex items-center gap-2 px-4 sm:px-5 py-2 text-xs sm:text-sm font-black rounded-xl cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
              {tr('verify.playNormalBtn')}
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
