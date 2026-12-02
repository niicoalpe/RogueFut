import React, { useEffect, useRef, useState } from 'react';
import { Sparkles } from 'lucide-react';
import { applyDailyModifierToCard } from '../core/daily';
import { BoosterPackState, DailyModifierId, Mutator, PlayerCard } from '../core/types';
import { useI18n } from '../i18n';
import { playSlotLockFx, playSlotTickFx } from '../utils/audio';
import { useMobileLandscape } from '../utils/device';
import { PitchCollectibleCard, POSITION_LABELS_I18N } from './CollectibleCard';

interface SlotMachinePackModalProps {
  activePack: BoosterPackState;
  squad?: readonly PlayerCard[];
  dailyModifierId?: DailyModifierId | null;
  mutatorOverride?: Mutator | null;
  soundEnabled: boolean;
  alreadyRevealed: boolean;
  onFinishReveal: () => void;
  onSelectCard: (packCardIndex: number) => void;
  onDismiss: () => void;
}

const SILHOUETTE_SLOTS = [
  { pos: 'DEL', bg: 'bg-[#ef4444]', accent: 'border-rose-300/60', tag: 'CRACK' },
  { pos: 'MED', bg: 'bg-[#f59e0b]', accent: 'border-amber-300/60', tag: 'CANTERANO' },
  { pos: 'DEF', bg: 'bg-[#3b82f6]', accent: 'border-sky-300/60', tag: 'MURO' },
  { pos: 'POR', bg: 'bg-[#eab308]', accent: 'border-yellow-200/60', tag: 'VETERANO' },
  { pos: 'DEL', bg: 'bg-purple-600', accent: 'border-purple-300/70', tag: 'MALDITO' },
] as const;

export const SlotMachinePackModal: React.FC<SlotMachinePackModalProps> =
  React.memo(
    ({
      activePack,
      squad,
      dailyModifierId,
      mutatorOverride,
      soundEnabled,
      alreadyRevealed,
      onFinishReveal,
      onSelectCard,
      onDismiss,
    }) => {
      const { lang, t } = useI18n();
      const isMobileLandscape = useMobileLandscape();
      const [lockedReels, setLockedReels] = useState<[boolean, boolean, boolean]>(
        alreadyRevealed ? [true, true, true] : [false, false, false]
      );
      const [flashReels, setFlashReels] = useState<[boolean, boolean, boolean]>([
        false,
        false,
        false,
      ]);

      const soundRef = useRef(soundEnabled);
      soundRef.current = soundEnabled;
      const finishRef = useRef(onFinishReveal);
      finishRef.current = onFinishReveal;

      useEffect(() => {
        if (alreadyRevealed) {
          setLockedReels([true, true, true]);
          setFlashReels([false, false, false]);
          return;
        }

        setLockedReels([false, false, false]);
        setFlashReels([false, false, false]);

        let tickStep = 0;
        const tickInterval = window.setInterval(() => {
          playSlotTickFx(tickStep, soundRef.current);
          tickStep += 1;
        }, 92);

        const timers: number[] = [];

        const lockTimes = [950, 1250, 1550] as const;
        lockTimes.forEach((ms, reelIdx) => {
          const lockTimer = window.setTimeout(() => {
            if (reelIdx === 2) {
              window.clearInterval(tickInterval);
            }
            playSlotLockFx(reelIdx, soundRef.current);
            setLockedReels((prev) => {
              const next: [boolean, boolean, boolean] = [...prev] as [
                boolean,
                boolean,
                boolean,
              ];
              next[reelIdx] = true;
              return next;
            });
            setFlashReels((prev) => {
              const next: [boolean, boolean, boolean] = [...prev] as [
                boolean,
                boolean,
                boolean,
              ];
              next[reelIdx] = true;
              return next;
            });

            const clearFlashTimer = window.setTimeout(() => {
              setFlashReels((prev) => {
                const next: [boolean, boolean, boolean] = [...prev] as [
                  boolean,
                  boolean,
                  boolean,
                ];
                next[reelIdx] = false;
                return next;
              });
            }, 460);
            timers.push(clearFlashTimer);

            if (reelIdx === 2) {
              finishRef.current();
            }
          }, ms);
          timers.push(lockTimer);
        });

        return () => {
          window.clearInterval(tickInterval);
          for (const t of timers) window.clearTimeout(t);
        };
      }, [alreadyRevealed]);

      const allLocked = lockedReels[0] && lockedReels[1] && lockedReels[2];

      const handleSkipSpin = () => {
        setLockedReels([true, true, true]);
        setFlashReels([true, true, true]);
        playSlotLockFx(2, soundRef.current);
        finishRef.current();
        window.setTimeout(() => {
          setFlashReels([false, false, false]);
        }, 380);
      };

      return (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="pack-slot-title"
          className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-2.5 sm:p-4 overlay-safe-padding"
        >
          <div
            className={`stadium-felt-bg border-2 border-[#ffd700] rounded-2xl max-w-4xl w-full max-h-[92dvh] flex flex-col overflow-hidden shadow-[0_12px_28px_rgba(0,0,0,0.75)] ${
              isMobileLandscape ? 'p-3 space-y-2.5' : 'p-3.5 sm:p-6 space-y-3.5 sm:space-y-5'
            }`}
          >
            <div className="shrink-0 flex flex-wrap items-center justify-between gap-2.5 sm:gap-3">
              <div className="min-w-0">
                <div className="inline-flex items-center gap-1.5 text-[11px] sm:text-xs font-mono-tabular font-bold uppercase tracking-wider text-[#00f0ff]">
                  <Sparkles className="w-3.5 h-3.5 text-[#ffd700] shrink-0" aria-hidden="true" />
                  <span className="truncate">
                    {activePack.source === 'SKIP_REWARD'
                      ? t('pack.eyebrowFree')
                      : t('pack.eyebrowClassic')}
                  </span>
                </div>
                <h3
                  id="pack-slot-title"
                  className={`font-display font-bold text-white leading-tight ${
                    isMobileLandscape ? 'text-xl' : 'text-xl sm:text-3xl'
                  }`}
                >
                  {allLocked
                    ? t('pack.titleReady')
                    : t('pack.titleSpinning')}
                </h3>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {!allLocked && (
                  <button
                    type="button"
                    onClick={handleSkipSpin}
                    className="tablet-touch-target min-h-[40px] arcade-btn-gold px-3 sm:px-3.5 py-2 text-xs font-bold rounded-xl cursor-pointer"
                  >
                    {t('pack.revealNow')}
                  </button>
                )}
                <button
                  type="button"
                  disabled={!allLocked}
                  onClick={onDismiss}
                  className="tablet-touch-target min-h-[40px] arcade-btn-slate px-3.5 sm:px-4 py-2 text-xs font-bold rounded-xl disabled:opacity-40 disabled:pointer-events-none cursor-pointer"
                >
                  {t('pack.dismissPack')}
                </button>
              </div>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto pr-0.5">
            <div className={`grid grid-cols-1 sm:grid-cols-3 ${isMobileLandscape ? 'gap-2.5' : 'gap-3 sm:gap-4'}`}>
              {activePack.cards.map((card, idx) => {
                const isLocked = lockedReels[idx];
                const isFlashing = flashReels[idx];
                const stripCards = [...SILHOUETTE_SLOTS, ...SILHOUETTE_SLOTS];
                const effectiveCard = applyDailyModifierToCard(
                  card,
                  dailyModifierId ?? null,
                  mutatorOverride ?? null
                );
                const draftedPosition = effectiveCard.position;
                const hasMatchingPosition =
                  !squad || squad.some((c) => c.position === draftedPosition);

                return (
                  <div key={card.id} className={`flex flex-col ${isMobileLandscape ? 'gap-2' : 'gap-2.5 sm:gap-3'}`}>
                    {!isLocked ? (
                      <div
                        className={`relative rounded-2xl border-2 border-[#ffd700]/75 bg-gradient-to-b from-slate-950 via-[#091522] to-slate-950 overflow-hidden shadow-[inset_0_0_24px_rgba(0,0,0,0.85)] ${
                          isMobileLandscape ? 'h-[172px]' : 'h-[204px] sm:h-[268px]'
                        }`}
                      >
                        {/* Indicador superior de rodillo */}
                        <div className="relative z-10 px-3 py-1.5 bg-black/80 border-b border-[#ffd700]/40 flex items-center justify-between text-[11px] font-mono-tabular font-black text-[#ffd700]">
                          <span>{t('pack.reelNum', { num: idx + 1 })}</span>
                          <span className="text-[#00f0ff]">{t('pack.searching')}</span>
                        </div>

                        {/* Tira de siluetas girando a 60 FPS (compositor translate3d) */}
                        <div
                          className={`relative overflow-hidden ${
                            isMobileLandscape ? 'h-[140px]' : 'h-[168px] sm:h-[232px]'
                          }`}
                        >
                          <div
                            style={{ animationDelay: `${idx * -110}ms` }}
                            className="gpu-layer animate-slot-reel flex flex-col gap-2.5 p-3"
                          >
                            {stripCards.map((sil, sIdx) => (
                              <div
                                key={`${idx}-sil-${sIdx}`}
                                className={`h-24 rounded-xl border-2 ${sil.accent} bg-slate-900/95 overflow-hidden flex flex-col justify-between shrink-0`}
                              >
                                <div
                                  className={`${sil.bg} px-2.5 py-1 flex items-center justify-between text-[11px] font-display font-bold text-white`}
                                >
                                  <span>{sil.pos}</span>
                                  <span>???</span>
                                </div>
                                <div className="p-2 flex-1 flex flex-col justify-between">
                                  <div className="h-3 w-3/4 rounded bg-white/15" />
                                  <div className="flex items-center justify-between text-[11px] font-mono-tabular text-slate-400">
                                    <span>{sil.tag}</span>
                                    <span className="text-[#00f0ff]">{t('common.quaShort')} ??</span>
                                  </div>
                                </div>
                              </div>
                            ))}
                          </div>

                          {/* Máscaras superior e inferior del tambor */}
                          <div
                            aria-hidden="true"
                            className="pointer-events-none absolute inset-x-0 top-0 h-8 bg-gradient-to-b from-slate-950 to-transparent"
                          />
                          <div
                            aria-hidden="true"
                            className="pointer-events-none absolute inset-x-0 bottom-0 h-8 bg-gradient-to-t from-slate-950 to-transparent"
                          />
                        </div>
                      </div>
                    ) : (
                      <div className="relative">
                        <div className="gpu-layer animate-goal-banner">
                          <PitchCollectibleCard
                            card={effectiveCard}
                            orderNumber={idx + 1}
                            isFinisher={false}
                            lang={lang}
                          />
                        </div>
                        {isFlashing && (
                          <div
                            aria-hidden="true"
                            className="gpu-layer pointer-events-none absolute inset-0 rounded-2xl bg-gradient-to-b from-white via-[#fde047]/80 to-[#f59e0b]/45 border-2 border-white animate-slot-flash z-20"
                          />
                        )}
                      </div>
                    )}

                    {isLocked && !hasMatchingPosition && (
                      <p
                        role="status"
                        className="text-[11px] text-amber-200 bg-amber-500/15 border border-amber-400/40 rounded-lg px-2.5 py-1.5 leading-snug"
                      >
                        {t('pack.noPosInSquad', {
                          pos: POSITION_LABELS_I18N[lang][draftedPosition].label,
                        })}
                      </p>
                    )}

                    <button
                      type="button"
                      disabled={!isLocked || !allLocked || !hasMatchingPosition}
                      onClick={() => onSelectCard(idx)}
                      className="tablet-touch-target min-h-[40px] arcade-btn-gold py-2 px-4 text-xs font-bold rounded-xl disabled:opacity-40 disabled:pointer-events-none cursor-pointer"
                    >
                      {!isLocked
                        ? t('pack.reelSpinning', { num: idx + 1 })
                        : !hasMatchingPosition
                        ? t('pack.noPosBtn', {
                            pos: POSITION_LABELS_I18N[lang][draftedPosition].label,
                          })
                        : t('pack.signCardBtn')}
                    </button>
                  </div>
                );
              })}
            </div>
            </div>
          </div>
        </div>
      );
    }
  );
SlotMachinePackModal.displayName = 'SlotMachinePackModal';
