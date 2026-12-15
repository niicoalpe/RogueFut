import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Coins, Droplets, Plus, Star, Syringe, X } from 'lucide-react';
import { getLocalizedPerkText, getPerkSellPrice } from '../core';
import { BossModifierId, Perk, PerkRarity } from '../core/types';
import { useI18n } from '../i18n';
import { getScaledPerkDisplayInfo, PerkArchetypeBadge } from './PerkBadges';
import { PerkIllustration } from './PerkIllustration';
import {
  getScaledPerkInspectorInfo,
  RARITY_SLOT_STYLE,
  TALENTS_I18N,
  TalentsLang,
} from './PerksMedalRack';

interface CompactPerksBarProps {
  perks: Perk[];
  maxSlots: number;
  lang?: TalentsLang;
  variant?: 'default' | 'chip';
  activePerkIndex?: number;
  pulseActive?: boolean;
  locked?: boolean;
  isHomeGame?: boolean;
  inyeccionUsed?: boolean;
  sueroUsed?: boolean;
  exhaustedCount?: number;
  revivingKind?: 'inyeccion' | 'suero' | null;
  bossModifier?: BossModifierId;
  totalRunGoals?: number;
  onTriggerInyeccion?: () => void;
  onTriggerSuero?: () => void;
  onReorderPerks?: (fromIndex: number, toIndex: number) => void;
  onSellPerk?: (slotIndex: number) => void;
}

const COMPACT_PERKS_EXTRA_I18N: Record<
  TalentsLang,
  {
    cancelInyeccion: string;
    activateInyeccion: string;
    cancelSuero: string;
    activateSuero: string;
    coinShort: string;
  }
> = {
  es: {
    cancelInyeccion: 'Cancelar Inyección',
    activateInyeccion: 'Activar Inyección (Revivir 2)',
    cancelSuero: 'Cancelar Suero',
    activateSuero: 'Activar Suero (Revivir 1)',
    coinShort: 'MON',
  },
  en: {
    cancelInyeccion: 'Cancel Injection',
    activateInyeccion: 'Activate Injection (Revive 2)',
    cancelSuero: 'Cancel Serum',
    activateSuero: 'Activate Serum (Revive 1)',
    coinShort: 'COINS',
  },
};

const COMPACT_RARITY_BORDER: Record<PerkRarity, string> = {
  COMUN: 'border-slate-400/60 hover:border-slate-300/90 bg-[#0b1b13]',
  RARA: 'border-[#00f0ff]/75 hover:border-[#00f0ff] bg-[#041d26]',
  LEGENDARIA: 'border-[#ffd700]/85 hover:border-[#fde047] bg-[#1c1303]',
};

export const CompactPerksBar: React.FC<CompactPerksBarProps> = React.memo(
  ({
    perks,
    maxSlots,
    lang,
    variant = 'default',
    activePerkIndex = -1,
    locked = false,
    inyeccionUsed = false,
    sueroUsed = false,
    exhaustedCount = 0,
    revivingKind = null,
    totalRunGoals = 0,
    onTriggerInyeccion,
    onTriggerSuero,
    onReorderPerks,
    onSellPerk,
  }) => {
    const { lang: ctxLang } = useI18n();
    const activeLang: TalentsLang = lang ?? ctxLang;
    const t = TALENTS_I18N[activeLang];
    const extraT = COMPACT_PERKS_EXTRA_I18N[activeLang];
    const [inspectedIdx, setInspectedIdx] = useState<number | null>(null);
    const [draggedIdx, setDraggedIdx] = useState<number | null>(null);
    const [dragOverIdx, setDragOverIdx] = useState<number | null>(null);
    const [dragOffsetX, setDragOffsetX] = useState(0);
    const slotRefs = useRef<(HTMLButtonElement | null)[]>([]);
    const pointerDragRef = useRef<{
      fromIdx: number;
      pointerId: number;
      startX: number;
      startY: number;
      dragging: boolean;
      hoverIdx: number | null;
      slotRects: (DOMRect | null)[];
    } | null>(null);
    const suppressClickRef = useRef(false);
    const activePerks = perks.slice(0, maxSlots);
    const canReorder = !locked && Boolean(onReorderPerks) && activePerks.length > 1;
    const activeIdsSignature = activePerks.map((p) => p.id).join('|');
    const prevPerkIdsRef = useRef<string[]>(activePerks.map((p) => p.id));
    const [newlyEquippedIds, setNewlyEquippedIds] = useState<Record<string, boolean>>({});

    useEffect(() => {
      const currentIds = activeIdsSignature ? activeIdsSignature.split('|') : [];
      const prevSet = new Set(prevPerkIdsRef.current);
      const addedIds = currentIds.filter((id) => !prevSet.has(id));
      prevPerkIdsRef.current = currentIds;

      if (addedIds.length === 0) return;
      setNewlyEquippedIds((prev) => {
        const next = { ...prev };
        for (const id of addedIds) next[id] = true;
        return next;
      });
      const timer = window.setTimeout(() => {
        setNewlyEquippedIds((prev) => {
          const next = { ...prev };
          for (const id of addedIds) delete next[id];
          return next;
        });
      }, 660);
      return () => window.clearTimeout(timer);
    }, [activeIdsSignature]);
    const inspectedPerk =
      !locked &&
      inspectedIdx !== null &&
      inspectedIdx >= 0 &&
      inspectedIdx < activePerks.length
        ? activePerks[inspectedIdx]
        : null;
    const isInspecting = Boolean(inspectedPerk && inspectedIdx !== null);

    useEffect(() => {
      if (inspectedIdx === null) return;
      if (locked || inspectedIdx < 0 || inspectedIdx >= activePerks.length) {
        setInspectedIdx(null);
      }
    }, [inspectedIdx, locked, activePerks.length]);

    useEffect(() => {
      if (locked) {
        pointerDragRef.current = null;
        setDraggedIdx(null);
        setDragOverIdx(null);
        setDragOffsetX(0);
      }
    }, [locked]);

    const findTargetSlotIndex = (
      clientX: number,
      rects: (DOMRect | null)[]
    ): number | null => {
      let bestIdx: number | null = null;
      let bestDist = Infinity;
      for (let i = 0; i < rects.length; i += 1) {
        const rect = rects[i];
        if (!rect) continue;
        const centerX = (rect.left + rect.right) / 2;
        const dist = Math.abs(clientX - centerX);
        if (dist < bestDist) {
          bestDist = dist;
          bestIdx = i;
        }
      }
      return bestIdx;
    };

    const handleSlotPointerDown = (
      e: React.PointerEvent<HTMLButtonElement>,
      idx: number
    ) => {
      if (!canReorder) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;

      const slotRects: (DOMRect | null)[] = [];
      for (let i = 0; i < activePerks.length; i += 1) {
        slotRects.push(slotRefs.current[i]?.getBoundingClientRect() ?? null);
      }

      pointerDragRef.current = {
        fromIdx: idx,
        pointerId: e.pointerId,
        startX: e.clientX,
        startY: e.clientY,
        dragging: false,
        hoverIdx: idx,
        slotRects,
      };

      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Ignore if pointer capture is unsupported in synthetic environments
      }
    };

    const handleSlotPointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
      const st = pointerDragRef.current;
      if (!st || e.pointerId !== st.pointerId) return;
      const dx = e.clientX - st.startX;
      const dy = e.clientY - st.startY;
      if (!st.dragging && Math.hypot(dx, dy) >= 8) {
        st.dragging = true;
        setDraggedIdx(st.fromIdx);
      }
      if (st.dragging) {
        setDragOffsetX(dx);
        const hit = findTargetSlotIndex(e.clientX, st.slotRects);
        st.hoverIdx = hit;
        setDragOverIdx((prev) => (prev === hit ? prev : hit));
      }
    };

    const finishSlotPointer = (
      e: React.PointerEvent<HTMLButtonElement>,
      commit: boolean
    ) => {
      const st = pointerDragRef.current;
      if (!st || e.pointerId !== st.pointerId) return;
      try {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
          e.currentTarget.releasePointerCapture(e.pointerId);
        }
      } catch {
        // Ignore if capture was already released
      }

      const wasDragging = st.dragging;
      const fromIdx = st.fromIdx;
      const hitIdx = commit
        ? findTargetSlotIndex(e.clientX, st.slotRects) ?? st.hoverIdx
        : null;

      pointerDragRef.current = null;
      setDraggedIdx(null);
      setDragOverIdx(null);
      setDragOffsetX(0);

      if (wasDragging) {
        suppressClickRef.current = true;
        window.setTimeout(() => {
          suppressClickRef.current = false;
        }, 120);
        if (commit && hitIdx !== null && hitIdx !== fromIdx) {
          onReorderPerks?.(fromIdx, hitIdx);
        }
      }
    };

    useEffect(() => {
      if (!isInspecting) return;
      const handleKeyDown = (e: KeyboardEvent) => {
        if (e.key === 'Escape') {
          e.preventDefault();
          setInspectedIdx(null);
        }
      };
      window.addEventListener('keydown', handleKeyDown);
      return () => window.removeEventListener('keydown', handleKeyDown);
    }, [isInspecting]);

    useEffect(() => {
      if (!isInspecting || typeof document === 'undefined' || typeof window === 'undefined') {
        return;
      }
      const prevOverflow = document.body.style.overflow;
      const prevPaddingRight = document.body.style.paddingRight;
      const scrollbarWidth = window.innerWidth - document.documentElement.clientWidth;
      document.body.style.overflow = 'hidden';
      if (scrollbarWidth > 0) {
        document.body.style.paddingRight = `${scrollbarWidth}px`;
      }
      return () => {
        document.body.style.overflow = prevOverflow;
        document.body.style.paddingRight = prevPaddingRight;
      };
    }, [isInspecting]);

    const inspectedRarity: PerkRarity = inspectedPerk?.rarity ?? 'COMUN';
    const inspectedRarityStyle = RARITY_SLOT_STYLE[inspectedRarity];
    const inspectedText = inspectedPerk
      ? getLocalizedPerkText(inspectedPerk, activeLang)
      : null;

    const modalNode =
      inspectedPerk && inspectedText && inspectedIdx !== null ? (
        <div
          onClick={() => setInspectedIdx(null)}
          role="dialog"
          aria-modal="true"
          aria-label={t.inspectAria(inspectedText.name)}
          className="fixed inset-0 z-[60] bg-black/80 backdrop-blur-sm flex items-center justify-center overlay-safe-padding overflow-hidden"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="dugout-shelf border-2 border-[#ffd700]/75 rounded-2xl max-w-sm w-full max-h-[90dvh] overflow-y-auto overflow-x-hidden p-4 space-y-3 shadow-[0_14px_32px_rgba(0,0,0,0.85)] bg-slate-950 text-slate-100"
          >
            <div className="flex items-start justify-between gap-2.5">
              <div className="flex items-center gap-2.5 min-w-0">
                <div
                  className={`w-12 h-12 rounded-xl border flex items-center justify-center p-1.5 shrink-0 ${inspectedRarityStyle.iconWellClass}`}
                >
                  <PerkIllustration perk={inspectedPerk} className="w-full h-full" />
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <PerkArchetypeBadge perk={inspectedPerk} lang={activeLang} size="sm" />
                    <span
                      className={`px-1.5 py-0.2 rounded border text-[9px] mland:text-[11px] font-mono-tabular font-bold uppercase ${inspectedRarityStyle.badgeClass}`}
                    >
                      {t.rarity[inspectedRarity]}
                    </span>
                    <span className="text-[10px] mland:text-[11px] font-mono-tabular text-slate-400">
                      {t.slotPrefix} #{inspectedIdx + 1}
                    </span>
                  </div>
                  <h3
                    className={`font-display text-xl font-bold leading-tight break-words mt-0.5 ${inspectedRarityStyle.nameClass}`}
                  >
                    {inspectedText.name}
                  </h3>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setInspectedIdx(null)}
                aria-label={t.closeInspectorAria}
                className="min-w-[40px] min-h-[40px] p-1.5 flex items-center justify-center rounded-lg text-slate-300 hover:text-white hover:bg-white/10 cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <p className="text-xs text-slate-200 leading-relaxed bg-black/40 border border-white/10 rounded-xl p-3">
              {inspectedText.description}
            </p>

            {(() => {
              const scalingInfo = getScaledPerkInspectorInfo(
                inspectedPerk,
                totalRunGoals,
                activeLang
              );
              if (!scalingInfo) return null;
              return (
                <div className="flex items-center justify-between gap-2 text-xs font-mono-tabular bg-black/45 px-3 py-2 rounded-xl border border-[#ffd700]/35">
                  <span className="text-slate-300">
                    {activeLang === 'en' ? 'Current value' : 'Valor actual'}:{' '}
                    <strong className={scalingInfo.colorClass}>
                      {scalingInfo.currentValueLabel}
                    </strong>
                  </span>
                  <span className="text-slate-400">
                    {scalingInfo.progressLabel}
                  </span>
                </div>
              );
            })()}

            {/* Botones de acción contextual (Inyección / Suero) */}
            {inspectedPerk.specialEffect === 'INYECCION_REVIVE_2' &&
              !inyeccionUsed &&
              exhaustedCount > 0 &&
              !locked &&
              onTriggerInyeccion && (
                <button
                  type="button"
                  onClick={() => {
                    setInspectedIdx(null);
                    onTriggerInyeccion();
                  }}
                  className="w-full arcade-btn-emerald py-2 min-h-[40px] text-xs font-bold rounded-xl flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Syringe className="w-4 h-4" />
                  {revivingKind === 'inyeccion' ? extraT.cancelInyeccion : extraT.activateInyeccion}
                </button>
              )}

            {inspectedPerk.specialEffect === 'SUERO_REVIVE_1' &&
              !sueroUsed &&
              exhaustedCount > 0 &&
              !locked &&
              onTriggerSuero && (
                <button
                  type="button"
                  onClick={() => {
                    setInspectedIdx(null);
                    onTriggerSuero();
                  }}
                  className="w-full arcade-btn-emerald py-2 min-h-[40px] text-xs font-bold rounded-xl flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Droplets className="w-4 h-4" />
                  {revivingKind === 'suero' ? extraT.cancelSuero : extraT.activateSuero}
                </button>
              )}

            {/* Reordenar perks (botones claros en móvil) */}
            {!locked && onReorderPerks && activePerks.length > 1 && (
              <div className="space-y-1.5 pt-2 border-t border-white/10 text-xs">
                <div className="text-slate-400 font-mono-tabular text-[11px]">{t.reorder}:</div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={inspectedIdx === 0}
                    onClick={() => {
                      onReorderPerks(inspectedIdx, inspectedIdx - 1);
                      setInspectedIdx(inspectedIdx - 1);
                    }}
                    aria-label={t.moveLeftAria(inspectedText.name)}
                    className="arcade-btn-slate px-2.5 py-2 min-h-[42px] rounded-xl text-xs font-extrabold disabled:opacity-35 disabled:pointer-events-none cursor-pointer"
                  >
                    {t.moveLeftShort}
                  </button>
                  <button
                    type="button"
                    disabled={inspectedIdx === activePerks.length - 1}
                    onClick={() => {
                      onReorderPerks(inspectedIdx, inspectedIdx + 1);
                      setInspectedIdx(inspectedIdx + 1);
                    }}
                    aria-label={t.moveRightAria(inspectedText.name)}
                    className="arcade-btn-slate px-2.5 py-2 min-h-[42px] rounded-xl text-xs font-extrabold disabled:opacity-35 disabled:pointer-events-none cursor-pointer"
                  >
                    {t.moveRightShort}
                  </button>
                </div>
                <p className="text-[10.5px] text-emerald-200/80 leading-snug">
                  {t.executionHint}
                </p>
              </div>
            )}

            {/* Acciones finales: Vender y Cerrar */}
            <div className="flex items-center justify-between gap-2 pt-1 border-t border-white/10">
              {onSellPerk && !locked ? (
                <div className="flex items-center gap-2 flex-1 min-w-0">
                  <span className="text-[11px] font-mono-tabular text-[#ffd700] truncate">
                    +{getPerkSellPrice(inspectedPerk)} {extraT.coinShort}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      const idxToSell = inspectedIdx;
                      setInspectedIdx(null);
                      onSellPerk(idxToSell);
                    }}
                    className="arcade-btn-gold px-3 py-1.5 min-h-[40px] text-xs font-extrabold rounded-xl inline-flex items-center gap-1 cursor-pointer shrink-0"
                  >
                    <Coins className="w-3.5 h-3.5" aria-hidden="true" />
                    {t.sell}
                  </button>
                </div>
              ) : (
                <span />
              )}

              <button
                type="button"
                onClick={() => setInspectedIdx(null)}
                className="arcade-btn-slate px-3.5 py-1.5 min-h-[40px] text-xs font-bold rounded-xl cursor-pointer shrink-0"
              >
                {t.close}
              </button>
            </div>
          </div>
        </div>
      ) : null;

    const isChip = variant === 'chip';
    const slotVisualSizeClass = isChip
      ? maxSlots >= 5
        ? 'w-[18px] h-[18px]'
        : maxSlots === 4
        ? 'w-[20px] h-[20px]'
        : 'w-[22px] h-[22px]'
      : 'w-8 h-8 mland:w-8 mland:h-8';
    const chipTouchOverlapClass = isChip
      ? maxSlots >= 5
        ? '-mx-[10px]'
        : maxSlots === 4
        ? '-mx-[9px]'
        : '-mx-[7px]'
      : '';
    const emptySlotSizeClass = isChip
      ? slotVisualSizeClass
      : 'w-8 h-8 mland:w-7 mland:h-7';
    const plusSizeClass = isChip ? 'w-3 h-3' : 'w-5 h-5 mland:w-3.5 mland:h-3.5';
    const slotGapClass = isChip ? (maxSlots > 3 ? 'gap-0.5' : 'gap-1') : 'gap-1 mland:gap-0.5';

    return (
      <>
        {/* Fila compacta de iconos redondos de talento */}
        <div
          data-tutorial="talents-rack"
          className={
            isChip
              ? `w-full h-8 px-1.5 rounded-xl bg-[#051d10]/85 border border-white/15 flex items-center justify-center ${slotGapClass} min-w-0 overflow-visible`
              : `flex items-center ${slotGapClass} shrink-0`
          }
          role="group"
          aria-label={t.sectionAria}
          title={isChip ? t.title : undefined}
        >
          {isChip && (
            <Star
              className={`${
                maxSlots >= 5 ? 'w-3.5 h-3.5' : 'w-[18px] h-[18px]'
              } text-[#ffd700] shrink-0`}
              aria-hidden="true"
            />
          )}
          {Array.from({ length: maxSlots }).map((_, idx) => {
            const perk = activePerks[idx];
            if (!perk) {
              return (
                <div
                  key={`empty-${idx}`}
                  title={`${t.slotPrefix} #${idx + 1} · ${t.emptySlot}`}
                  aria-label={`${t.slotPrefix} #${idx + 1} · ${t.emptySlot}`}
                  className={`${emptySlotSizeClass} rounded-full border border-dashed border-white/25 bg-[#072916]/65 hover:border-[#ffd700]/55 active:border-[#ffd700]/65 flex items-center justify-center text-slate-400/65 transition-colors shrink-0`}
                >
                  <Plus className={plusSizeClass} aria-hidden="true" />
                </div>
              );
            }

            const rarity: PerkRarity = perk.rarity ?? 'COMUN';
            const perkText = getLocalizedPerkText(perk, activeLang);
            const scalingInfo = getScaledPerkDisplayInfo(perk, totalRunGoals, activeLang);
            const displayName = scalingInfo
              ? `${perkText.name} (${scalingInfo.shortValueLabel})`
              : perkText.name;
            const isLit = activePerkIndex === idx;
            const isNewlyEquipped = Boolean(newlyEquippedIds[perk.id]);
            const isRevivingActive =
              (revivingKind === 'inyeccion' && perk.specialEffect === 'INYECCION_REVIVE_2') ||
              (revivingKind === 'suero' && perk.specialEffect === 'SUERO_REVIVE_1');
            const isSpent =
              (perk.specialEffect === 'INYECCION_REVIVE_2' && inyeccionUsed) ||
              (perk.specialEffect === 'SUERO_REVIVE_1' && sueroUsed);

            const isDropTarget = dragOverIdx === idx && draggedIdx !== null && draggedIdx !== idx;
            const isDraggingThis = draggedIdx === idx;

            return (
              <button
                key={`${perk.id}-${idx}`}
                ref={(el) => {
                  slotRefs.current[idx] = el;
                }}
                type="button"
                disabled={locked}
                onPointerDown={(e) => handleSlotPointerDown(e, idx)}
                onPointerMove={handleSlotPointerMove}
                onPointerUp={(e) => finishSlotPointer(e, true)}
                onPointerCancel={(e) => finishSlotPointer(e, false)}
                onClick={() => {
                  if (suppressClickRef.current) {
                    suppressClickRef.current = false;
                    return;
                  }
                  if (!locked) setInspectedIdx(idx);
                }}
                style={
                  isDraggingThis
                    ? { transform: `translateX(${dragOffsetX}px) translateY(-3px) scale(1.14)` }
                    : undefined
                }
                title={t.inspectTooltip(displayName)}
                aria-label={t.inspectAria(displayName)}
                className={`gpu-layer relative w-10 h-10 min-w-[40px] min-h-[40px] touch-none select-none ${
                  isChip ? `${chipTouchOverlapClass} -my-1` : ''
                } rounded-full flex items-center justify-center shrink-0 bg-transparent ${
                  locked ? 'cursor-default' : isDraggingThis ? 'cursor-grabbing' : 'cursor-pointer'
                } ${isDraggingThis ? 'z-30' : isLit || isDropTarget ? 'z-10' : ''}`}
              >
                <span
                  className={`relative ${slotVisualSizeClass} rounded-full ${
                    isChip ? 'p-0.5' : 'p-1'
                  } border flex items-center justify-center ${
                    isDraggingThis ? 'transition-none' : 'transition-transform'
                  } ${
                    isNewlyEquipped ? 'animate-talent-equip' : ''
                  } ${
                    isDraggingThis
                      ? 'border-[#00f0ff] ring-2 ring-[#00f0ff] shadow-[0_6px_16px_rgba(0,240,255,0.45)] bg-[#042f38]'
                      : isDropTarget
                      ? 'border-[#00f0ff] ring-2 ring-[#00f0ff] scale-110 bg-[#042f38]'
                      : isLit
                      ? 'border-[#ffd700] ring-2 ring-[#ffd700] scale-110 bg-[#0b2a19]'
                      : isRevivingActive
                      ? 'border-[#34d399] ring-2 ring-[#34d399] scale-105 bg-[#0b2a19]'
                      : isSpent
                      ? 'border-rose-500/40 opacity-45 bg-slate-950'
                      : COMPACT_RARITY_BORDER[rarity]
                  }`}
                >
                  {isNewlyEquipped && (
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 rounded-[inherit] overflow-hidden"
                    >
                      <span className="animate-talent-equip-glow absolute inset-0 rounded-[inherit] ring-1 ring-inset ring-[#ffd700]/80 bg-[#ffd700]/20" />
                    </span>
                  )}
                  <PerkIllustration perk={perk} className="w-full h-full" />
                </span>
              </button>
            );
          })}
        </div>

        {/* Modal de Detalle al tocar un Perk (portaled fuera del stacking context del header) */}
        {modalNode &&
          (typeof document !== 'undefined'
            ? createPortal(modalNode, document.body)
            : modalNode)}
      </>
    );
  }
);
CompactPerksBar.displayName = 'CompactPerksBar';
