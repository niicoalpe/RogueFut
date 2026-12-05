import React, { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { ChevronRight, Trophy } from 'lucide-react';
import { RunState } from '../core/types';
import { localizeRivalName, translate, useI18n } from '../i18n';
import { playGoldenGoalIntroFx } from '../utils/audio';
import { OpponentGoal } from './OpponentGoal';

export const GOLDEN_GOAL_TEXTS = {
  es: {
    title: 'EMPATE',
    seal: 'GOL DE ORO',
    subtitle: 'Un disparo decisivo: marca o cae.',
    careerRisk: 'Si fallas, tu carrera termina.',
    continueBtn: 'CONTINUAR',
    celebrationTitle: '¡GOL DE ORO!',
    celebrationSubtitle: '¡Victoria en la prórroga!',
  },
  en: {
    title: 'DRAW',
    seal: 'GOLDEN GOAL',
    subtitle: 'One decisive shot: score or fall.',
    careerRisk: 'If you miss, your run ends.',
    continueBtn: 'CONTINUE',
    celebrationTitle: 'GOLDEN GOAL!',
    celebrationSubtitle: 'Extra-time victory!',
  },
} as const;

interface GoldenGoalOverlayProps {
  run: RunState;
  soundEnabled: boolean;
  lang?: 'es' | 'en';
  onContinue: () => void;
}

export const GoldenGoalOverlay: React.FC<GoldenGoalOverlayProps> = React.memo(
  ({ run, soundEnabled, lang, onContinue }) => {
    const { lang: i18nLang } = useI18n();
    const activeLang = lang ?? i18nLang;
    const tr = (key: Parameters<typeof translate>[1]) => translate(activeLang, key);
    const { matchState, opponent } = run;
    const displayRivalName = localizeRivalName(opponent.rivalName, activeLang);
    const showCareerRisk = Boolean(run.isDailyChallenge) || run.lives <= 1;

    const soundEnabledRef = useRef(soundEnabled);
    soundEnabledRef.current = soundEnabled;

    useEffect(() => {
      playGoldenGoalIntroFx(soundEnabledRef.current);
    }, []);

    const overlayNode = (
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="golden-goal-title"
        className="fixed inset-0 z-[65] flex items-center justify-center overlay-safe-padding overflow-hidden"
      >
        {/* Viñeta de bordes oscurecidos (solo opacity) */}
        <div
          aria-hidden="true"
          className="gpu-layer pointer-events-none fixed inset-0 bg-[radial-gradient(circle_at_50%_45%,rgba(4,16,10,0.52)_26%,rgba(0,0,0,0.86)_72%,rgba(0,0,0,0.97)_100%)] animate-golden-vignette"
        />

        {/* Tarjeta central con entrada por escalado suave (transform + opacity) */}
        <section
          onClick={(e) => e.stopPropagation()}
          className="gpu-layer relative z-10 w-full max-w-md mland:max-w-[560px] pc:max-w-lg max-h-[90dvh] flex flex-col overflow-hidden rounded-2xl pc:rounded-3xl border-2 border-[#fbbf24]/85 border-b-[6px] border-b-[#92400e] bg-gradient-to-b from-[#0b2919] via-[#071810] to-[#040c08] p-3.5 mland:p-3 [@media(max-height:700px)]:p-3 pc:p-5 text-center shadow-[0_22px_50px_rgba(0,0,0,0.88)] animate-golden-enter"
        >
          <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden no-scrollbar pr-0.5">
          {/* Sello dorado "GOL DE ORO" con latido lento (transform: scale) */}
          <div className="flex justify-center mb-2 mland:mb-1 [@media(max-height:700px)]:mb-1.5 pc:mb-2">
            <div className="gpu-layer animate-golden-seal inline-flex items-center gap-2 px-4 py-1.5 mland:py-1 [@media(max-height:700px)]:px-3.5 [@media(max-height:700px)]:py-1 rounded-xl bg-gradient-to-b from-[#fef08a] via-[#facc15] to-[#ca8a04] text-slate-950 border-2 border-[#fffbeb] shadow-[0_6px_18px_rgba(250,204,21,0.35)]">
              <Trophy
                className="w-4 h-4 pc:w-5 pc:h-5 text-[#713f12] shrink-0"
                aria-hidden="true"
              />
              <span className="font-display text-sm [@media(max-height:700px)]:text-xs pc:text-base font-black tracking-[0.14em] uppercase leading-none">
                {tr('goldenGoal.seal')}
              </span>
            </div>
          </div>

          {/* Título grande "EMPATE" */}
          <h2
            id="golden-goal-title"
            className="font-display text-4xl mland:text-2xl [@media(max-height:700px)]:text-3xl pc:text-5xl font-black italic tracking-wide leading-none text-white"
            style={{ textShadow: '0 3px 0 rgba(0,0,0,0.75)' }}
          >
            {tr('goldenGoal.title')}
          </h2>

          {/* Marcador grande "X – Y" */}
          <div className="mt-2 mland:mt-1.5 [@media(max-height:700px)]:mt-1.5 pc:mt-2.5 flex items-center justify-center gap-3 mland:gap-2 [@media(max-height:700px)]:gap-2 px-3.5 py-2 mland:py-1 [@media(max-height:700px)]:py-1.5 rounded-2xl bg-black/55 border border-white/15">
            <span className="text-[11px] pc:text-xs font-mono-tabular font-bold uppercase tracking-wider text-[#34d399] shrink-0">
              {tr('common.you')}
            </span>
            <div className="font-display text-4xl mland:text-2xl [@media(max-height:700px)]:text-3xl pc:text-4xl font-black tabular-nums leading-none flex items-center gap-2 shrink-0">
              <span className="text-[#34d399]">{matchState.golesUsuario}</span>
              <span className="text-slate-400 text-2xl mland:text-xl pc:text-3xl">–</span>
              <span className="text-[#ff6b6b]">{matchState.golesRival}</span>
            </div>
            <span className="text-[11px] pc:text-xs font-mono-tabular font-bold uppercase tracking-wider text-[#ff6b6b] truncate max-w-[140px]">
              {displayRivalName}
            </span>
          </div>

          {/* Texto explicativo y línea de riesgo en Carrera / Reto Diario */}
          <div className="mt-2.5 mland:mt-1.5 [@media(max-height:700px)]:mt-2 pc:mt-4 space-y-1">
            <p className="font-display text-base mland:text-sm [@media(max-height:700px)]:text-sm pc:text-xl font-bold text-[#fef08a] leading-snug">
              {tr('goldenGoal.subtitle')}
            </p>
            {showCareerRisk && (
              <p className="text-xs [@media(max-height:700px)]:text-[11px] pc:text-sm font-semibold text-rose-300 leading-snug">
                {tr('goldenGoal.careerRisk')}
              </p>
            )}
          </div>

          {/* Reutilización directa de la barra rival / peligrómetro de OpponentGoal sin duplicar cálculos */}
          <div className="mt-2.5 mland:mt-1.5 [@media(max-height:700px)]:mt-2 pc:mt-4 text-left">
            <OpponentGoal
              opponent={opponent}
              barraRivalBase={matchState.barraRivalBase}
              kickoffBarraOriginal={matchState.kickoffBarraOriginal}
              maletinApplied={Boolean(matchState.maletinApplied)}
              adjustedDefensePreview={null}
              effectiveBarPreview={null}
              shotPeligro={0}
              shotStage="idle"
              outcome={null}
              currentChanceNumber={matchState.chancesRegularTotal + 1}
              chancesRegularTotal={matchState.chancesRegularTotal}
              dailyModifierId={matchState.config.dailyModifierId ?? null}
              isExtraTime
              compact
              hideGoalScene
              idPrefix="golden-goal"
            />
          </div>
          </div>

          {/* Botón grande CONTINUAR (siempre visible abajo) */}
          <div className="shrink-0 mt-3 mland:mt-2 [@media(max-height:700px)]:mt-2.5 pc:mt-4">
            <button
              type="button"
              autoFocus
              onClick={onContinue}
              className="tablet-touch-target arcade-btn-gold w-full min-h-[48px] mland:min-h-[42px] [@media(max-height:700px)]:min-h-[44px] pc:min-h-[48px] px-6 py-2.5 mland:py-2 rounded-2xl font-display text-xl mland:text-lg [@media(max-height:700px)]:text-lg pc:text-xl font-black tracking-wider inline-flex items-center justify-center gap-2 cursor-pointer focus-visible:outline-2 focus-visible:outline-white"
            >
              <span>{tr('goldenGoal.continueBtn')}</span>
              <ChevronRight className="w-5 h-5 pc:w-6 pc:h-6 shrink-0" aria-hidden="true" />
            </button>
          </div>
        </section>
      </div>
    );

    if (typeof document === 'undefined') {
      return overlayNode;
    }

    return createPortal(overlayNode, document.body);
  }
);
GoldenGoalOverlay.displayName = 'GoldenGoalOverlay';

interface GoldenGoalCelebrationProps {
  golesUsuario: number;
  golesRival: number;
  rivalName: string;
  lang?: 'es' | 'en';
}

export const GoldenGoalCelebration: React.FC<GoldenGoalCelebrationProps> = React.memo(
  ({ golesUsuario, golesRival, rivalName, lang }) => {
    const { lang: i18nLang } = useI18n();
    const activeLang = lang ?? i18nLang;
    const tr = (key: Parameters<typeof translate>[1]) => translate(activeLang, key);
    const displayRivalName = localizeRivalName(rivalName, activeLang);

    const celebrationNode = (
      <div
        role="status"
        aria-live="assertive"
        className="pointer-events-none fixed inset-0 z-[70] flex items-center justify-center overlay-safe-padding overflow-hidden"
      >
        {/* Destello dorado a pantalla completa (solo opacity) */}
        <div
          aria-hidden="true"
          className="gpu-layer pointer-events-none fixed inset-0 bg-gradient-to-b from-[#fef9c3]/90 via-[#fde047]/65 to-[#ca8a04]/40 animate-golden-flash"
        />

        {/* Cartel breve "¡GOL DE ORO!" */}
        <div className="gpu-layer relative z-10 w-full max-w-md px-5 py-5 mland:py-3.5 [@media(max-height:700px)]:py-4 pc:px-8 pc:py-7 rounded-3xl bg-gradient-to-b from-[#fef08a] via-[#facc15] to-[#ca8a04] text-slate-950 border-4 border-white border-b-[7px] border-b-[#854d0e] shadow-[0_18px_42px_rgba(0,0,0,0.75)] text-center animate-golden-enter">
          <div className="w-12 h-12 mland:w-10 mland:h-10 pc:w-14 pc:h-14 rounded-2xl bg-slate-950 text-[#fde047] flex items-center justify-center mx-auto mb-2 border-2 border-[#fffbeb]">
            <Trophy className="w-7 h-7 mland:w-6 mland:h-6 pc:w-8 pc:h-8" aria-hidden="true" />
          </div>

          <h2
            className="font-display text-4xl mland:text-3xl [@media(max-height:700px)]:text-3xl pc:text-6xl font-black italic tracking-tight leading-none text-slate-950"
            style={{ textShadow: '0 3px 0 rgba(255,255,255,0.6)' }}
          >
            {tr('goldenGoal.celebrationTitle')}
          </h2>

          <p className="font-display text-base pc:text-xl font-extrabold text-slate-900 mt-1">
            {tr('goldenGoal.celebrationSubtitle')}
          </p>

          <div className="mt-2.5 inline-flex items-center gap-2 px-3.5 py-1 rounded-xl bg-slate-950 text-white border border-white/75 font-display text-lg pc:text-2xl font-extrabold tabular-nums max-w-full">
            <span className="text-[#34d399] shrink-0">
              {tr('common.you')} {golesUsuario}
            </span>
            <span className="text-slate-400 text-sm pc:text-base">–</span>
            <span className="text-[#ff6b6b] shrink-0">{golesRival}</span>
            <span className="text-xs pc:text-sm font-sans font-bold text-slate-200 truncate">
              {displayRivalName}
            </span>
          </div>
        </div>
      </div>
    );

    if (typeof document === 'undefined') {
      return celebrationNode;
    }

    return createPortal(celebrationNode, document.body);
  }
);
GoldenGoalCelebration.displayName = 'GoldenGoalCelebration';
