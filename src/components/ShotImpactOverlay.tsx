import React from 'react';
import { createPortal } from 'react-dom';
import { ChevronRight, Coins } from 'lucide-react';
import { ChanceRecord, PlayerCard } from '../core/types';
import { useI18n } from '../i18n';
import { POSITION_BANNER, POSITION_LABELS_I18N } from './CollectibleCard';

interface ShotImpactOverlayProps {
  impactRecord: ChanceRecord;
  scorerCard: PlayerCard | undefined;
  golesUsuario: number;
  onDismiss: () => void;
}

// Capped at 10 lightweight GPU-promoted confetti particles (zero Math.random)
const GOAL_PARTICLES = [
  { tx: '-190px', ty: '-150px', rot: '-145deg', kind: 'confetti-gold', delay: '0ms' },
  { tx: '-140px', ty: '-210px', rot: '125deg', kind: 'confetti-emerald', delay: '25ms' },
  { tx: '-85px', ty: '-230px', rot: '-110deg', kind: 'confetti-cyan', delay: '10ms' },
  { tx: '-25px', ty: '-240px', rot: '165deg', kind: 'confetti-gold', delay: '35ms' },
  { tx: '30px', ty: '-240px', rot: '-135deg', kind: 'confetti-crimson', delay: '20ms' },
  { tx: '90px', ty: '-225px', rot: '140deg', kind: 'confetti-emerald', delay: '40ms' },
  { tx: '150px', ty: '-200px', rot: '-170deg', kind: 'confetti-gold', delay: '15ms' },
  { tx: '195px', ty: '-145px', rot: '185deg', kind: 'confetti-cyan', delay: '30ms' },
  { tx: '-130px', ty: '-100px', rot: '95deg', kind: 'confetti-emerald', delay: '55ms' },
  { tx: '130px', ty: '-100px', rot: '-95deg', kind: 'confetti-gold', delay: '50ms' },
] as const;

// Capped at 4 flying golden coins toward the HUD coin counter
const HUD_FLYING_COINS = [
  { cx0: '-55px', cy0: '20px', cx1: '-35px', cy1: '-70px', cx2: '110px', cy2: '-420px', delay: '60ms' },
  { cx0: '-15px', cy0: '35px', cx1: '15px', cy1: '-85px', cx2: '145px', cy2: '-435px', delay: '140ms' },
  { cx0: '25px', cy0: '25px', cx1: '55px', cy1: '-75px', cx2: '165px', cy2: '-425px', delay: '220ms' },
  { cx0: '60px', cy0: '15px', cx1: '90px', cy1: '-65px', cx2: '180px', cy2: '-410px', delay: '300ms' },
] as const;

const GOAL_COMMENTARY_KEYS = [
  'impact.commentary.0',
  'impact.commentary.1',
  'impact.commentary.2',
  'impact.commentary.3',
] as const;

export const ShotImpactOverlay: React.FC<ShotImpactOverlayProps> = React.memo(
  ({ impactRecord, scorerCard, golesUsuario, onDismiss }) => {
    const { lang, t } = useI18n();
    const outcome = impactRecord.duel.outcome;

    const commentaryIdx =
      Math.abs(
        impactRecord.chanceNumber +
          Math.round(impactRecord.duel.peligro) +
          golesUsuario
      ) % GOAL_COMMENTARY_KEYS.length;
    const goalCommentary = t(GOAL_COMMENTARY_KEYS[commentaryIdx]);
    const scorerPosBanner = scorerCard
      ? POSITION_BANNER[scorerCard.position]
      : null;
    const scorerPosLabel = scorerCard
      ? POSITION_LABELS_I18N[lang][scorerCard.position].label
      : null;

    const overlayNode = (
      <div
        onClick={onDismiss}
        role="dialog"
        aria-modal="true"
        aria-live="polite"
        className="fixed inset-0 z-[70] bg-black/80 flex items-center justify-center overlay-safe-padding overflow-hidden cursor-pointer"
      >
        <div className="relative flex flex-col items-center text-center max-w-lg w-full">
          {outcome === 'GOL' && (
            <>
              {/* Cañón de Confeti Ligero (máx 10 partículas GPU) */}
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                {GOAL_PARTICLES.map((p, pIdx) => (
                  <span
                    key={pIdx}
                    style={
                      {
                        '--tx': p.tx,
                        '--ty': p.ty,
                        '--rot': p.rot,
                        animationDelay: p.delay,
                      } as React.CSSProperties
                    }
                    className={`gpu-layer absolute animate-particle-burst ${
                      p.kind === 'confetti-gold'
                        ? 'w-3 h-5 rounded-sm bg-[#fde047]'
                        : p.kind === 'confetti-emerald'
                        ? 'w-3 h-5 rounded-sm bg-[#34d399]'
                        : p.kind === 'confetti-cyan'
                        ? 'w-2.5 h-5 rounded-sm bg-[#00f0ff]'
                        : 'w-3 h-4 rounded-sm bg-[#ff3838]'
                    }`}
                  />
                ))}
              </div>

              {/* Monedas Doradas volando hacia el Monedero (máx 4) */}
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center z-40">
                {HUD_FLYING_COINS.map((c, cIdx) => (
                  <span
                    key={`hud-coin-${cIdx}`}
                    style={
                      {
                        '--cx0': c.cx0,
                        '--cy0': c.cy0,
                        '--cx1': c.cx1,
                        '--cy1': c.cy1,
                        '--cx2': c.cx2,
                        '--cy2': c.cy2,
                        animationDelay: c.delay,
                      } as React.CSSProperties
                    }
                    className="gpu-layer absolute w-7 h-7 rounded-full bg-gradient-to-b from-[#fef08a] to-[#eab308] border-2 border-amber-800 flex items-center justify-center text-amber-950 animate-coin-hud"
                  >
                    <Coins className="w-4 h-4" aria-hidden="true" />
                  </span>
                ))}
              </div>

              <div
                onClick={(e) => e.stopPropagation()}
                className="gpu-layer relative w-full max-h-[90dvh] overflow-y-auto overflow-x-hidden px-3.5 sm:px-7 py-3 sm:py-5 [@media(max-height:700px)]:py-2.5 mland:py-2 rounded-3xl bg-gradient-to-b from-[#fef08a] via-[#facc15] to-[#ca8a04] text-slate-950 border-4 border-white border-b-[6px] sm:border-b-[8px] border-b-[#854d0e] shadow-[0_12px_28px_rgba(0,0,0,0.65)] animate-elastic-drop cursor-default"
              >
                {/* Rayos de Sol Radiantes Girando Detrás del Banner (recortados al borde del cartel) */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 rounded-[inherit] overflow-hidden opacity-25 flex items-center justify-center"
                >
                  <svg
                    viewBox="0 0 240 240"
                    className="gpu-layer w-[440px] h-[440px] shrink-0 animate-sunburst-spin"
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
                  {impactRecord.duel.manoDeDiosTriggered && (
                    <div className="mb-1 text-[10px] sm:text-xs mland:text-[11px] font-mono-tabular font-black uppercase tracking-wider bg-slate-950 text-[#ffd700] border border-[#ffd700] px-2.5 sm:px-3 py-0.5 rounded-full inline-block max-w-full">
                      {t('impact.handOfGod')}
                    </div>
                  )}
                  {impactRecord.duel.laserVerdeApplied && (
                    <div className="mb-1 text-[10px] sm:text-xs mland:text-[11px] font-mono-tabular font-black uppercase tracking-wider bg-emerald-950 text-[#34d399] border border-[#34d399]/70 px-2.5 sm:px-3 py-0.5 rounded-full inline-block max-w-full">
                      {t('impact.greenLaser')}
                    </div>
                  )}
                  {impactRecord.duel.ruletaResult === 'JACKPOT_X3' && (
                    <div className="mb-1 text-[10px] sm:text-xs mland:text-[11px] font-mono-tabular font-black uppercase tracking-wider bg-slate-950 text-[#ffd700] px-2.5 sm:px-3 py-0.5 rounded-full inline-block max-w-full">
                      {t('impact.rouletteJackpot')}
                    </div>
                  )}

                  {/* Ilustración SVG: Balón en llamas atravesando la red */}
                  <div className="mb-0.5 sm:mb-1 flex items-center justify-center">
                    <svg
                      viewBox="0 0 180 78"
                      aria-hidden="true"
                      className="w-28 sm:w-44 h-11 sm:h-18 [@media(max-height:700px)]:h-10 [@media(max-height:700px)]:w-24 mland:h-9 mland:w-22"
                    >
                      <g stroke="#065f46" strokeWidth="1.6" fill="none" opacity="0.72">
                        <path d="M18 12 L162 12 M22 28 L72 28 M112 28 L158 28 M26 46 L68 46 M116 46 L154 46 M28 64 L152 64" />
                        <path d="M36 10 L28 66 M60 10 L54 66 M122 10 L128 66 M146 10 L152 66" />
                        <path
                          d="M68 24 L56 16 M66 48 L50 56 M114 24 L126 16 M114 48 L130 56"
                          stroke="#ffffff"
                          strokeWidth="2"
                        />
                      </g>

                      <g className="gpu-layer animate-flame-flicker">
                        <path
                          d="M22 40 C42 22, 68 18, 92 22 C78 29, 76 34, 96 39 C78 45, 80 51, 92 56 C66 60, 40 56, 22 40 Z"
                          fill="#ef4444"
                        />
                        <path
                          d="M40 40 C56 26, 76 24, 96 28 C86 34, 86 38, 100 40 C86 43, 86 48, 96 52 C74 55, 55 52, 40 40 Z"
                          fill="#f97316"
                        />
                        <path
                          d="M58 40 C70 30, 84 30, 98 33 C92 38, 92 42, 98 47 C84 50, 70 49, 58 40 Z"
                          fill="#fef08a"
                        />
                      </g>

                      <circle
                        cx="104"
                        cy="39"
                        r="21"
                        fill="#ffffff"
                        stroke="#0f172a"
                        strokeWidth="3"
                      />
                      <polygon
                        points="104,31 112,37 109,46 99,46 96,37"
                        fill="#0f172a"
                      />
                      <path
                        d="M104 31 L104 19 M112 37 L122 33 M109 46 L116 55 M99 46 L92 55 M96 37 L86 33"
                        stroke="#0f172a"
                        strokeWidth="2.2"
                      />
                      <circle cx="97" cy="31" r="4" fill="#fef08a" opacity="0.7" />
                    </svg>
                  </div>

                  <div
                    className="font-display text-3xl sm:text-6xl [@media(max-height:700px)]:text-[28px] font-black italic tracking-tight leading-none"
                    style={{ textShadow: '0 4px 0 rgba(133,77,14,0.65)' }}
                  >
                    {t('impact.goalTitle')}
                  </div>
                  <div className="font-display text-base sm:text-2xl [@media(max-height:700px)]:text-sm font-extrabold text-slate-950 mt-0.5 sm:mt-1">
                    {goalCommentary}
                  </div>

                  {scorerCard && scorerPosBanner && (
                    <div className="mt-1.5 sm:mt-2.5 [@media(max-height:700px)]:mt-1 flex items-center justify-center gap-1.5 sm:gap-2 max-w-full">
                      <svg
                        viewBox="0 0 36 52"
                        aria-hidden="true"
                        className="w-4 h-6 sm:w-6 sm:h-9 text-emerald-900 shrink-0"
                      >
                        <path
                          d="M26 48 C14 40, 10 24, 16 6"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2.4"
                          strokeLinecap="round"
                        />
                        <ellipse
                          cx="11"
                          cy="14"
                          rx="5"
                          ry="2.6"
                          transform="rotate(-35 11 14)"
                          fill="#047857"
                        />
                        <ellipse
                          cx="9"
                          cy="24"
                          rx="5.5"
                          ry="2.7"
                          transform="rotate(-20 9 24)"
                          fill="#059669"
                        />
                        <ellipse
                          cx="11"
                          cy="34"
                          rx="5.5"
                          ry="2.7"
                          transform="rotate(-5 11 34)"
                          fill="#047857"
                        />
                        <ellipse
                          cx="17"
                          cy="42"
                          rx="5"
                          ry="2.5"
                          transform="rotate(15 17 42)"
                          fill="#059669"
                        />
                      </svg>

                      <div className="px-2 sm:px-3 py-1 sm:py-1.5 rounded-2xl bg-slate-950 text-white border-2 border-[#fde047] flex items-center gap-1.5 sm:gap-2.5 min-w-0">
                        <span
                          className={`px-1.5 sm:px-2 py-0.5 rounded text-[10px] sm:text-[11px] mland:text-[11px] font-mono-tabular font-black shrink-0 ${scorerPosBanner.bg} ${scorerPosBanner.text}`}
                        >
                          {scorerPosLabel ?? scorerPosBanner.label}
                        </span>
                        <div className="text-left min-w-0">
                          <div className="text-[9px] sm:text-[10px] mland:text-[11px] font-mono-tabular uppercase tracking-wider text-[#fde047] font-bold">
                            {t('impact.goalScorer')}
                          </div>
                          <div className="font-display text-sm sm:text-lg font-extrabold leading-tight text-white truncate">
                            {scorerCard.name}
                          </div>
                        </div>
                        <span className="ml-0.5 sm:ml-1 px-1.5 sm:px-2 py-0.5 rounded-lg bg-[#00f0ff]/15 border border-[#00f0ff]/50 font-mono-tabular text-[10px] sm:text-xs mland:text-[11px] font-extrabold text-[#00f0ff] shrink-0">
                          {t('common.quaShort')} {scorerCard.attributes.calidad}
                        </span>
                      </div>

                      <svg
                        viewBox="0 0 36 52"
                        aria-hidden="true"
                        className="w-4 h-6 sm:w-6 sm:h-9 text-emerald-900 shrink-0 scale-x-[-1]"
                      >
                        <path
                          d="M26 48 C14 40, 10 24, 16 6"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2.4"
                          strokeLinecap="round"
                        />
                        <ellipse
                          cx="11"
                          cy="14"
                          rx="5"
                          ry="2.6"
                          transform="rotate(-35 11 14)"
                          fill="#047857"
                        />
                        <ellipse
                          cx="9"
                          cy="24"
                          rx="5.5"
                          ry="2.7"
                          transform="rotate(-20 9 24)"
                          fill="#059669"
                        />
                        <ellipse
                          cx="11"
                          cy="34"
                          rx="5.5"
                          ry="2.7"
                          transform="rotate(-5 11 34)"
                          fill="#047857"
                        />
                        <ellipse
                          cx="17"
                          cy="42"
                          rx="5"
                          ry="2.5"
                          transform="rotate(15 17 42)"
                          fill="#059669"
                        />
                      </svg>
                    </div>
                  )}

                  <div className="mt-2 sm:mt-2.5 [@media(max-height:700px)]:mt-1.5 flex flex-wrap items-center justify-center gap-1.5 sm:gap-2 font-mono-tabular text-[11px] sm:text-sm font-extrabold">
                    <span className="px-2.5 sm:px-3 py-0.5 sm:py-1 rounded-xl bg-slate-950/15 text-slate-950">
                      {t('impact.dangerVsBar', {
                        danger: Math.round(impactRecord.duel.peligro),
                        bar: Math.round(impactRecord.duel.barraEfectiva),
                      })}
                    </span>
                    <span className="px-2.5 sm:px-3 py-0.5 sm:py-1 rounded-xl bg-emerald-900 text-white">
                      {t('impact.plusOneGoal')}
                    </span>
                  </div>
                  {(impactRecord.instantCoinsEarned ?? 0) > 0 && (
                    <div className="mt-1.5 [@media(max-height:700px)]:mt-1 inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-0.5 sm:py-1 rounded-xl bg-emerald-950 text-[#fde047] text-[11px] sm:text-xs font-mono-tabular font-extrabold">
                      <Coins className="w-3.5 h-3.5" aria-hidden="true" />
                      {t('impact.goalCoinBonus', {
                        coins: impactRecord.instantCoinsEarned ?? 0,
                      })}
                    </div>
                  )}
                  <div className="mt-2.5 sm:mt-3.5 [@media(max-height:700px)]:mt-2 mland:mt-1.5 flex justify-center">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDismiss();
                      }}
                      className="arcade-btn-emerald animate-cta-pulse inline-flex items-center gap-1.5 sm:gap-2 px-4 sm:px-6 py-2 sm:py-2.5 [@media(max-height:700px)]:py-1.5 mland:min-h-[42px] mland:py-2 rounded-2xl font-display text-sm sm:text-xl [@media(max-height:700px)]:text-sm font-black tracking-wide cursor-pointer focus-visible:outline-2 focus-visible:outline-slate-950"
                    >
                      <span>{t('impact.tapToContinue')}</span>
                      <ChevronRight className="w-4 h-4 sm:w-5 sm:h-5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </div>
            </>
          )}

          {outcome === 'PALO' && (() => {
            const peligroNum = Math.round(impactRecord.duel.peligro);
            const defensaNum = Math.round(impactRecord.duel.barraEfectiva);
            const diff = Math.max(0, defensaNum - peligroNum);
            const blockedByBalonDePlomo =
              impactRecord.calculation.dailyModifierId === 'BALON_DE_PLOMO' &&
              impactRecord.calculation.finalMult < 2.0 &&
              impactRecord.duel.peligro >= impactRecord.duel.barraEfectiva;
            return (
              <div
                onClick={(e) => e.stopPropagation()}
                className="gpu-layer relative w-full max-h-[90dvh] overflow-y-auto overflow-x-hidden px-3.5 sm:px-7 py-3 sm:py-5 [@media(max-height:700px)]:py-2.5 mland:py-2 rounded-3xl bg-gradient-to-b from-[#451a03] via-[#7c2d12] to-[#270e05] text-white border-4 border-[#fdba74] border-b-[6px] sm:border-b-[8px] border-b-[#431407] shadow-[0_14px_32px_rgba(0,0,0,0.75)] animate-elastic-drop cursor-default"
              >
                {/* Anillos de velocidad y ondas de choque blanco-amarillas */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 rounded-[inherit] flex items-center justify-center overflow-hidden"
                >
                  <span className="gpu-layer w-40 h-40 rounded-full border-4 border-[#fef08a]/80 animate-shockwave-ring" />
                  <span
                    style={{ animationDelay: '130ms' }}
                    className="gpu-layer absolute w-56 h-56 rounded-full border-2 border-white/65 animate-shockwave-ring"
                  />
                </div>

                <div className="relative z-10 flex flex-col items-center">
                  {impactRecord.duel.ruletaResult === 'PALO_FORZADO' ? (
                    <div className="mb-1 text-[10px] sm:text-[11px] mland:text-[11px] font-mono-tabular font-black uppercase tracking-wider bg-slate-950/90 text-[#fde047] border border-[#fde047]/60 px-2.5 sm:px-3 py-0.5 rounded-full inline-block">
                      {t('impact.roulettePost')}
                    </div>
                  ) : blockedByBalonDePlomo ? (
                    <div className="mb-1 text-[10px] sm:text-[11px] mland:text-[11px] font-mono-tabular font-black uppercase tracking-wider bg-slate-950/90 text-[#fde047] border border-[#fde047]/60 px-2.5 sm:px-3 py-0.5 rounded-full inline-block">
                      {t('impact.leadBallPost')}
                    </div>
                  ) : (
                    <div className="mb-1 text-[10px] sm:text-[11px] mland:text-[11px] font-mono-tabular font-black uppercase tracking-[0.12em] sm:tracking-[0.2em] text-[#fed7aa]">
                      {t('impact.postEyebrow')}
                    </div>
                  )}

                  {/* Ilustración SVG: Poste y larguero de acero vibrando con chispas blanco-amarillas y balón rebotando */}
                  <div className="my-0.5 sm:my-1 flex items-center justify-center">
                    <svg
                      viewBox="0 0 240 110"
                      aria-hidden="true"
                      className="w-36 sm:w-56 h-16 sm:h-24 [@media(max-height:700px)]:h-14 [@media(max-height:700px)]:w-32 mland:h-11 mland:w-28 overflow-visible"
                    >
                      {/* Anillos de velocidad tras el choque */}
                      <circle
                        cx="126"
                        cy="26"
                        r="24"
                        fill="none"
                        stroke="#fef08a"
                        strokeWidth="2"
                        strokeDasharray="8 6"
                        opacity="0.7"
                      />
                      <circle
                        cx="126"
                        cy="26"
                        r="36"
                        fill="none"
                        stroke="#ffffff"
                        strokeWidth="1.5"
                        strokeDasharray="5 7"
                        opacity="0.45"
                      />

                      {/* Portería de acero vibrante */}
                      <g className="gpu-layer animate-post-vibrate" style={{ transformOrigin: '120px 62px' }}>
                        {/* Red ligera detrás */}
                        <g stroke="#fed7aa" strokeWidth="1.1" opacity="0.28">
                          <line x1="56" y1="30" x2="184" y2="30" />
                          <line x1="56" y1="48" x2="184" y2="48" />
                          <line x1="56" y1="66" x2="184" y2="66" />
                          <line x1="74" y1="24" x2="70" y2="88" />
                          <line x1="104" y1="24" x2="104" y2="88" />
                          <line x1="136" y1="24" x2="136" y2="88" />
                          <line x1="166" y1="24" x2="170" y2="88" />
                        </g>

                        {/* Sombra del acero */}
                        <path
                          d="M44 92 L44 24 L196 24 L196 92"
                          fill="none"
                          stroke="#7c2d12"
                          strokeWidth="13"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                        {/* Estructura principal de acero cromado */}
                        <path
                          d="M44 92 L44 24 L196 24 L196 92"
                          fill="none"
                          stroke="#f8fafc"
                          strokeWidth="9"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                        {/* Reflejo naranja incandescente del larguero */}
                        <line
                          x1="48"
                          y1="22"
                          x2="192"
                          y2="22"
                          stroke="#fb923c"
                          strokeWidth="3"
                          strokeLinecap="round"
                        />
                      </g>

                      {/* Estallido de chispas blanco-amarillas en la cruceta */}
                      <g strokeLinecap="round" className="animate-electric-arc">
                        <path d="M126 24 L114 6 L122 14 L126 2" stroke="#fef08a" strokeWidth="2.8" fill="none" />
                        <path d="M126 24 L144 8 L136 16 L152 12" stroke="#ffffff" strokeWidth="2.6" fill="none" />
                        <path d="M126 24 L100 12 L108 20 L94 22" stroke="#ffffff" strokeWidth="2.4" fill="none" />
                        <path d="M126 24 L154 32 L144 36 L158 44" stroke="#fef08a" strokeWidth="2.4" fill="none" />
                        <polygon
                          points="126,10 130,20 141,18 133,26 140,36 128,31 120,40 121,29 111,26 121,21"
                          fill="#fef08a"
                          stroke="#ffffff"
                          strokeWidth="1.5"
                        />
                      </g>

                      {/* Estela y balón rebotando hacia afuera */}
                      <path
                        d="M126 30 Q146 46 160 66"
                        fill="none"
                        stroke="#fde047"
                        strokeWidth="3"
                        strokeDasharray="5 4"
                      />
                      <circle
                        cx="166"
                        cy="72"
                        r="16"
                        fill="#ffffff"
                        stroke="#431407"
                        strokeWidth="3"
                      />
                      <polygon points="166,65 173,70 170,78 162,78 159,70" fill="#0f172a" />
                      <path
                        d="M166 65 L166 57 M173 70 L180 67 M170 78 L175 84 M162 78 L157 84 M159 70 L152 67"
                        stroke="#0f172a"
                        strokeWidth="1.8"
                      />
                    </svg>
                  </div>

                  {/* Tipografía 3D Chrome Naranja Fuego */}
                  <div
                    className="font-display text-3xl sm:text-5xl [@media(max-height:700px)]:text-[28px] font-black italic tracking-tight leading-none text-[#ffedd5]"
                    style={{
                      textShadow: '0 2px 0 #fb923c, 0 5px 0 #c2410c, 0 8px 14px rgba(0,0,0,0.72)',
                    }}
                  >
                    {t('impact.postTitle')}
                  </div>

                  <div className="font-display text-sm sm:text-xl [@media(max-height:700px)]:text-sm font-bold text-[#fef08a] mt-1 sm:mt-1.5">
                    {t('impact.postSubtitle')}
                  </div>

                  {/* Desglose [Peligro X] vs [Defensa Y] (¡A solo Z de diferencia!) */}
                  <div className="mt-2 sm:mt-2.5 [@media(max-height:700px)]:mt-1.5 px-2.5 sm:px-4 py-1 sm:py-1.5 rounded-xl bg-black/55 border border-[#fb923c]/60 font-mono-tabular text-[11px] sm:text-sm font-extrabold flex flex-wrap items-center justify-center gap-1.5 sm:gap-2">
                    <span className="text-[#00f0ff]">{t('impact.dangerLabel', { value: peligroNum })}</span>
                    <span className="text-orange-300">vs</span>
                    <span className="text-white">{t('impact.defenseLabel', { value: defensaNum })}</span>
                    <span className="text-[#fde047]">
                      {blockedByBalonDePlomo
                        ? `(Mult ×${impactRecord.calculation.finalMult.toFixed(2)} < ×2.0)`
                        : `(${diff > 0 ? t('impact.postDiff', { diff }) : t('impact.postInches')})`}
                    </span>
                  </div>

                  {/* Desgaste al palo: -10% Barra Rival en la siguiente ocasión */}
                  <div className="mt-2 px-3 py-1 rounded-full bg-emerald-950/90 border border-emerald-400/65 text-[#6ee7b7] font-mono-tabular text-[11px] sm:text-xs font-black tracking-wide">
                    {t('impact.postWearBonus')}
                  </div>

                  <div className="mt-2.5 sm:mt-4 [@media(max-height:700px)]:mt-2 mland:mt-1.5 flex justify-center">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDismiss();
                      }}
                      className="arcade-btn-gold animate-cta-pulse inline-flex items-center gap-1.5 sm:gap-2 px-4 sm:px-6 py-2 sm:py-2.5 [@media(max-height:700px)]:py-1.5 mland:min-h-[42px] mland:py-2 rounded-2xl font-display text-sm sm:text-xl [@media(max-height:700px)]:text-sm font-black tracking-wide cursor-pointer focus-visible:outline-2 focus-visible:outline-white"
                    >
                      <span>{t('impact.tapToContinue')}</span>
                      <ChevronRight className="w-4 h-4 sm:w-5 sm:h-5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })()}

          {outcome === 'PARADA' && (
            <div
              onClick={(e) => e.stopPropagation()}
              className="gpu-layer relative w-full max-h-[90dvh] overflow-y-auto overflow-x-hidden px-3.5 sm:px-7 py-3 sm:py-5 [@media(max-height:700px)]:py-2.5 mland:py-2 rounded-3xl bg-gradient-to-b from-[#0f2942] via-[#0a1d30] to-[#06121f] text-white border-4 border-[#7dd3fc] border-b-[6px] sm:border-b-[8px] border-b-[#0c4a6e] shadow-[0_14px_32px_rgba(0,0,0,0.75)] animate-goal-banner cursor-default"
            >
              {/* Ondas de choque del campo de fuerza azul eléctrico (compositor transform/opacity) */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 rounded-[inherit] flex items-center justify-center overflow-hidden"
              >
                <span className="gpu-layer w-44 h-44 rounded-full border-4 border-[#38bdf8]/75 animate-shockwave-ring" />
                <span
                  style={{ animationDelay: '140ms' }}
                  className="gpu-layer absolute w-56 h-56 rounded-full border-2 border-[#00f0ff]/60 animate-shockwave-ring"
                />
              </div>

              {/* Marco metálico superior */}
              <div className="relative z-10 flex flex-col items-center">
                <div className="mb-1 text-[10px] sm:text-[11px] mland:text-[11px] font-mono-tabular font-black uppercase tracking-[0.12em] sm:tracking-[0.2em] text-[#7dd3fc]">
                  {t('impact.saveEyebrow')}
                </div>

                {/* Ilustración SVG: Guantes blindados repeliendo balón humeante + campo de fuerza */}
                <div className="my-0.5 sm:my-1 flex items-center justify-center">
                  <svg
                    viewBox="0 0 220 104"
                    aria-hidden="true"
                    className="w-36 sm:w-52 h-16 sm:h-24 [@media(max-height:700px)]:h-14 [@media(max-height:700px)]:w-32 mland:h-11 mland:w-28"
                  >
                    {/* Campo de fuerza hexagonal eléctrico */}
                    <path
                      d="M38 78 Q110 18 182 78"
                      fill="none"
                      stroke="#00f0ff"
                      strokeWidth="3.2"
                      strokeLinecap="round"
                      className="animate-electric-arc"
                    />
                    <path
                      d="M54 84 Q110 34 166 84"
                      fill="none"
                      stroke="#7dd3fc"
                      strokeWidth="2"
                      strokeDasharray="6 5"
                    />

                    {/* Chispas eléctricas azules de colisión */}
                    <g stroke="#00f0ff" strokeWidth="2.4" strokeLinecap="round" className="animate-electric-arc">
                      <path d="M110 18 L104 6 L114 10 L118 2" />
                      <path d="M72 28 L58 18 L66 14 L54 6" />
                      <path d="M148 28 L162 18 L154 14 L166 6" />
                      <path d="M52 52 L36 48" />
                      <path d="M168 52 L184 48" />
                    </g>

                    {/* Humo del balón repelido */}
                    <g fill="#94a3b8" opacity="0.55">
                      <circle cx="136" cy="24" r="7" />
                      <circle cx="149" cy="18" r="9" />
                      <circle cx="163" cy="14" r="6" />
                      <circle cx="144" cy="34" r="5" />
                    </g>

                    {/* Guante Blindado Izquierdo */}
                    <g transform="translate(54, 42) rotate(-14)">
                      <rect
                        x="0"
                        y="10"
                        width="32"
                        height="38"
                        rx="9"
                        fill="#0284c7"
                        stroke="#e0f2fe"
                        strokeWidth="2.5"
                      />
                      <rect x="4" y="16" width="24" height="12" rx="4" fill="#38bdf8" />
                      <rect x="6" y="4" width="6" height="14" rx="3" fill="#e0f2fe" stroke="#0c4a6e" strokeWidth="1.5" />
                      <rect x="13" y="2" width="6" height="16" rx="3" fill="#e0f2fe" stroke="#0c4a6e" strokeWidth="1.5" />
                      <rect x="20" y="5" width="6" height="14" rx="3" fill="#e0f2fe" stroke="#0c4a6e" strokeWidth="1.5" />
                      <rect x="27" y="18" width="9" height="12" rx="4" fill="#bae6fd" stroke="#0c4a6e" strokeWidth="1.5" />
                      <line x1="6" y1="36" x2="26" y2="36" stroke="#082f49" strokeWidth="3" />
                    </g>

                    {/* Guante Blindado Derecho */}
                    <g transform="translate(132, 34) rotate(14)">
                      <rect
                        x="0"
                        y="10"
                        width="32"
                        height="38"
                        rx="9"
                        fill="#0284c7"
                        stroke="#e0f2fe"
                        strokeWidth="2.5"
                      />
                      <rect x="4" y="16" width="24" height="12" rx="4" fill="#38bdf8" />
                      <rect x="6" y="5" width="6" height="14" rx="3" fill="#e0f2fe" stroke="#0c4a6e" strokeWidth="1.5" />
                      <rect x="13" y="2" width="6" height="16" rx="3" fill="#e0f2fe" stroke="#0c4a6e" strokeWidth="1.5" />
                      <rect x="20" y="4" width="6" height="14" rx="3" fill="#e0f2fe" stroke="#0c4a6e" strokeWidth="1.5" />
                      <rect x="-4" y="18" width="9" height="12" rx="4" fill="#bae6fd" stroke="#0c4a6e" strokeWidth="1.5" />
                      <line x1="6" y1="36" x2="26" y2="36" stroke="#082f49" strokeWidth="3" />
                    </g>

                    {/* Balón repelido con estela de impacto */}
                    <circle
                      cx="110"
                      cy="45"
                      r="18"
                      fill="#f8fafc"
                      stroke="#0c4a6e"
                      strokeWidth="3"
                    />
                    <polygon
                      points="110,36 118,42 115,51 105,51 102,42"
                      fill="#0f172a"
                    />
                    <path
                      d="M110 36 L110 27 M118 42 L126 39 M115 51 L120 59 M105 51 L100 59 M102 42 L94 39"
                      stroke="#0f172a"
                      strokeWidth="2"
                    />
                    {/* Destello de choque en el punto de contacto */}
                    <polygon
                      points="110,56 115,64 123,62 117,69 121,77 110,72 99,77 103,69 97,62 105,64"
                      fill="#00f0ff"
                      stroke="#ffffff"
                      strokeWidth="1.2"
                    />
                  </svg>
                </div>

                {/* Tipografía 3D Chrome Azul Acero */}
                <div
                  className="font-display text-2xl sm:text-5xl [@media(max-height:700px)]:text-2xl font-black italic tracking-tight leading-none text-[#e0f2fe]"
                  style={{
                    textShadow: '0 2px 0 #38bdf8, 0 5px 0 #0c4a6e, 0 8px 14px rgba(0,0,0,0.65)',
                  }}
                >
                  {t('impact.saveTitle')}
                </div>

                <div className="font-display text-sm sm:text-xl [@media(max-height:700px)]:text-sm font-bold text-[#bae6fd] mt-1 sm:mt-1.5">
                  {t('impact.saveSubtitle')}
                </div>

                {/* Comparativa directa [Peligro Generado] < [Defensa Rival] */}
                <div className="mt-2 sm:mt-2.5 [@media(max-height:700px)]:mt-1.5 inline-flex flex-wrap items-center justify-center gap-1.5 sm:gap-2 px-2.5 sm:px-4 py-1 rounded-xl bg-slate-950/90 border border-[#38bdf8]/60 font-mono-tabular text-[11px] sm:text-sm font-extrabold">
                  <span className="text-[#00f0ff]">
                    {t('impact.dangerLabel', { value: Math.round(impactRecord.duel.peligro) })}
                  </span>
                  <span className="text-rose-400 font-black">&lt;</span>
                  <span className="text-[#e0f2fe]">
                    {t('impact.rivalDefenseLabel', { value: Math.round(impactRecord.duel.barraEfectiva) })}
                  </span>
                </div>

                <div className="mt-2.5 sm:mt-4 [@media(max-height:700px)]:mt-2 mland:mt-1.5 flex justify-center">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onDismiss();
                    }}
                    className="arcade-btn-gold animate-cta-pulse inline-flex items-center gap-1.5 sm:gap-2 px-4 sm:px-6 py-2 sm:py-2.5 [@media(max-height:700px)]:py-1.5 mland:min-h-[42px] mland:py-2 rounded-2xl font-display text-sm sm:text-xl [@media(max-height:700px)]:text-sm font-black tracking-wide cursor-pointer focus-visible:outline-2 focus-visible:outline-white"
                  >
                    <span>{t('impact.tapToContinue')}</span>
                    <ChevronRight className="w-4 h-4 sm:w-5 sm:h-5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    );

    if (typeof document === 'undefined') {
      return overlayNode;
    }

    return createPortal(overlayNode, document.body);
  }
);
ShotImpactOverlay.displayName = 'ShotImpactOverlay';
