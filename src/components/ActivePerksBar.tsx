import React, { useEffect, useRef, useState } from 'react';
import {
  Flame,
  Plus,
  ShieldAlert,
  Sparkles,
  X,
} from 'lucide-react';
import {
  computePeligro,
  evaluatePerksLeftToRight,
  getLocalizedPerkText,
  getScaledPerkValue,
} from '../core';
import { PERK_CATALOG } from '../core/data';
import { Perk, PerkOperation, PerkRarity } from '../core/types';
import { useI18n } from '../i18n';
import { PegadaIcon } from './PegadaIcon';
import { PerkIllustration } from './PerkIllustration';
import {
  getCounterPillClass,
  RARITY_SLOT_STYLE,
  TALENTS_I18N,
  TalentsLang,
} from './PerksMedalRack';
import { TalentPowerIcon } from './TalentPowerIcon';

interface ActivePerksBarProps {
  perks: Perk[];
  maxSlots: number;
  previewBaseFichas: number;
  previewBaseMult: number;
  previewBaseRivalPct: number;
  previewSourceLabel: string;
  campaignMode?: boolean;
  locked?: boolean;
  lang?: TalentsLang;
  totalRunGoals?: number;
  onChangeMaxSlots: (slots: number) => void;
  onMovePerk: (fromIndex: number, toIndex: number) => void;
  onRemovePerk: (index: number) => void;
  onAddPerk: (perk: Perk) => void;
}

function formatOperationLabel(
  op: PerkOperation,
  val: number,
  t: ReturnType<typeof useI18n>['t']
): string {
  switch (op) {
    case '+fichas':
      return t('activePerks.op.power', { val });
    case '+mult':
      return t('activePerks.op.addMult', { val: val.toFixed(2) });
    case 'x_mult':
      return t('activePerks.op.xMult', { val: val.toFixed(2) });
    case 'rival_barra_pct': {
      const pct = Math.round(val * 100);
      return t('activePerks.op.rival', { pct: pct > 0 ? `+${pct}` : String(pct) });
    }
  }
}

function getPinStyle(op: PerkOperation): {
  ring: string;
  badge: string;
  iconColor: string;
  Icon: React.ComponentType<{ className?: string }>;
} {
  switch (op) {
    case '+fichas':
      return {
        ring: 'border-[#00f0ff]/60 bg-gradient-to-b from-[#0c2d3a] to-[#081d26]',
        badge: 'text-[#00f0ff] bg-[#00f0ff]/12 border-[#00f0ff]/40',
        iconColor: 'text-[#00f0ff]',
        Icon: PegadaIcon,
      };
    case '+mult':
      return {
        ring: 'border-amber-400/60 bg-gradient-to-b from-[#342309] to-[#1e1406]',
        badge: 'text-amber-300 bg-amber-500/15 border-amber-400/40',
        iconColor: 'text-amber-400',
        Icon: Sparkles,
      };
    case 'x_mult':
      return {
        ring: 'border-[#ff3838]/70 bg-gradient-to-b from-[#3c1118] to-[#23090e]',
        badge: 'text-[#ff6b6b] bg-[#ff3838]/15 border-[#ff3838]/50',
        iconColor: 'text-[#ff3838]',
        Icon: Flame,
      };
    case 'rival_barra_pct':
      return {
        ring: 'border-[#ffd700]/60 bg-gradient-to-b from-[#2f280a] to-[#1b1706]',
        badge: 'text-[#ffd700] bg-[#ffd700]/12 border-[#ffd700]/40',
        iconColor: 'text-[#ffd700]',
        Icon: ShieldAlert,
      };
  }
}

export const ActivePerksBar: React.FC<ActivePerksBarProps> = ({
  perks,
  maxSlots,
  previewBaseFichas,
  previewBaseMult,
  previewBaseRivalPct,
  previewSourceLabel,
  campaignMode = false,
  locked = false,
  lang,
  totalRunGoals = 0,
  onChangeMaxSlots,
  onMovePerk,
  onRemovePerk,
  onAddPerk,
}) => {
  const { t: uiT, lang: ctxLang } = useI18n();
  const activeLang = lang ?? ctxLang;
  const t = TALENTS_I18N[activeLang];
  const activePerks = perks.slice(0, maxSlots);
  const activeIdsSignature = activePerks.map((p) => p.id).join('|');
  const prevPerkIdsRef = useRef<string[]>(activePerks.map((p) => p.id));
  const [newlyEquippedIds, setNewlyEquippedIds] = useState<Record<string, boolean>>({});
  const [draggedIdx, setDraggedIdx] = useState<number | null>(null);
  const [dragOverIdx, setDragOverIdx] = useState<number | null>(null);
  const [dragOffsetX, setDragOffsetX] = useState(0);
  const slotRefs = useRef<(HTMLDivElement | null)[]>([]);
  const pointerDragRef = useRef<{
    fromIdx: number;
    pointerId: number;
    startX: number;
    startY: number;
    dragging: boolean;
    hoverIdx: number | null;
    slotRects: (DOMRect | null)[];
  } | null>(null);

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
    clientY: number,
    rects: (DOMRect | null)[]
  ): number | null => {
    const valid: { idx: number; rect: DOMRect }[] = [];
    for (let i = 0; i < rects.length; i += 1) {
      const rect = rects[i];
      if (rect) valid.push({ idx: i, rect });
    }
    if (valid.length === 0) return null;

    const firstTop = valid[0].rect.top;
    const isMultiRow = valid.some((v) => Math.abs(v.rect.top - firstTop) > 12);
    let candidates = valid;
    if (isMultiRow) {
      let closestRowYDist = Infinity;
      for (const v of valid) {
        const centerY = (v.rect.top + v.rect.bottom) / 2;
        const distY = Math.abs(clientY - centerY);
        if (distY < closestRowYDist) closestRowYDist = distY;
      }
      candidates = valid.filter((v) => {
        const centerY = (v.rect.top + v.rect.bottom) / 2;
        return Math.abs(Math.abs(clientY - centerY) - closestRowYDist) <= 16;
      });
    }

    let bestIdx: number | null = null;
    let bestDistX = Infinity;
    for (const v of candidates) {
      const centerX = (v.rect.left + v.rect.right) / 2;
      const distX = Math.abs(clientX - centerX);
      if (distX < bestDistX) {
        bestDistX = distX;
        bestIdx = v.idx;
      }
    }
    return bestIdx;
  };

  const handleSlotPointerDown = (
    e: React.PointerEvent<HTMLDivElement>,
    idx: number
  ) => {
    if (locked || activePerks.length <= 1) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const targetEl = e.target as HTMLElement | null;
    if (targetEl?.closest('button')) return;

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

  const handleSlotPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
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
      const hit = findTargetSlotIndex(e.clientX, e.clientY, st.slotRects);
      st.hoverIdx = hit;
      setDragOverIdx((prev) => (prev === hit ? prev : hit));
    }
  };

  const finishSlotPointer = (
    e: React.PointerEvent<HTMLDivElement>,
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
      ? findTargetSlotIndex(e.clientX, e.clientY, st.slotRects) ?? st.hoverIdx
      : null;

    pointerDragRef.current = null;
    setDraggedIdx(null);
    setDragOverIdx(null);
    setDragOffsetX(0);

    if (wasDragging && commit && hitIdx !== null && hitIdx !== fromIdx) {
      onMovePerk(fromIdx, hitIdx);
    }
  };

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

  const evaluation = evaluatePerksLeftToRight(
    activePerks,
    previewBaseFichas,
    previewBaseMult,
    previewBaseRivalPct,
    { totalRunGoals }
  );
  const previewPeligro = computePeligro(evaluation.fichas, evaluation.mult);
  const availableToAdd = PERK_CATALOG.filter(
    (catalogItem) => !activePerks.some((p) => p.id === catalogItem.id)
  );
  const counterPillClass = getCounterPillClass(activePerks.length, maxSlots);

  return (
    <section
      aria-label={t.sectionAria}
      className="dugout-shelf border-2 border-white/15 rounded-2xl overflow-hidden"
    >
      {/* Cabecera del Banquillo */}
      <div className="flex flex-wrap items-center justify-between gap-4 px-5 py-3.5 border-b border-white/12 bg-black/25">
        <div className="flex items-center justify-between gap-3 flex-1 min-w-[220px]">
          <div className="flex items-center gap-2.5 min-w-0">
            <TalentPowerIcon className="w-6 h-6 shrink-0" />
            <div>
              <h2 className="font-display text-2xl font-bold uppercase tracking-wider text-white leading-none">
                {t.title}
              </h2>
              <p className="text-xs text-emerald-200/80 mt-1 font-mono-tabular">
                {t.executionHint}
              </p>
            </div>
          </div>

          <span
            aria-label={t.counterAria(activePerks.length, maxSlots)}
            className={`inline-flex items-center justify-center px-3 py-1 rounded-full border font-mono-tabular tabular-nums text-xs font-extrabold leading-none shrink-0 transition-colors duration-200 ${counterPillClass}`}
          >
            {activePerks.length}/{maxSlots}
          </span>
        </div>

        {/* Selector de Huecos (3-5 en Banco de Pruebas; indicador fijo en Temporada) */}
        {campaignMode ? (
          <div className="px-3 py-1.5 rounded-xl bg-black/40 border border-[#ffd700]/35 font-mono-tabular text-xs font-bold text-[#ffd700]">
            {uiT('activePerks.unlockedSlots', { count: maxSlots })}
          </div>
        ) : (
          <div className="flex items-center gap-2.5">
            <span className="text-xs font-semibold text-slate-300 whitespace-nowrap">
              {uiT('activePerks.talentSlots')}
            </span>
            <div className="flex items-center gap-1.5 bg-black/40 p-1 rounded-xl border border-white/10">
              {[3, 4, 5].map((cap) => (
                <button
                  key={cap}
                  type="button"
                  onClick={() => onChangeMaxSlots(cap)}
                  className={`px-3 py-1.5 text-xs font-mono-tabular font-bold rounded-lg transition-transform cursor-pointer ${
                    maxSlots === cap
                      ? 'arcade-btn-gold'
                      : 'text-slate-300 hover:text-white hover:bg-white/10'
                  }`}
                >
                  {cap}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Estantería de Perks (1..5 Huecos) */}
      <div className="p-5 border-b border-white/12">
        <div className="grid grid-cols-1 sm:grid-cols-3 xl:grid-cols-5 gap-3.5 items-stretch">
          {Array.from({ length: maxSlots }).map((_, slotIdx) => {
            const perk = activePerks[slotIdx];
            if (!perk) {
              return (
                <div
                  key={`empty-slot-${slotIdx}`}
                  className="group relative border-[1.5px] border-dashed border-white/25 rounded-xl p-3.5 flex flex-col items-center justify-center text-center gap-1.5 min-h-[126px] bg-black/35 shadow-[inset_0_2px_10px_rgba(0,0,0,0.55)] transition-[border-color,background-color,box-shadow] duration-150 hover:border-[#ffd700]/60 hover:bg-amber-950/15 hover:shadow-[inset_0_2px_10px_rgba(0,0,0,0.55),0_0_14px_rgba(255,215,0,0.16)] active:border-[#ffd700]/70"
                >
                  <span className="absolute top-2 left-2 px-1.5 py-0.5 rounded bg-white/[0.06] border border-white/12 text-[10px] font-mono-tabular font-bold text-slate-400 leading-none">
                    #{slotIdx + 1}
                  </span>
                  <span className="w-8 h-8 rounded-lg border border-dashed border-white/20 bg-white/[0.03] flex items-center justify-center text-slate-400/55 group-hover:text-[#ffd700]/80 group-hover:border-[#ffd700]/40 transition-colors">
                    <Plus className="w-4 h-4" aria-hidden="true" />
                  </span>
                  <div className="text-xs font-medium text-slate-400/80 group-hover:text-slate-200 leading-tight">
                    {t.emptySlot}
                  </div>
                </div>
              );
            }

            const style = getPinStyle(perk.operation);
            const rarity: PerkRarity = perk.rarity ?? 'COMUN';
            const rarityStyle = RARITY_SLOT_STYLE[rarity];
            const isNewlyEquipped = Boolean(newlyEquippedIds[perk.id]);
            const perkText = getLocalizedPerkText(perk, activeLang);

            const isDropTarget = dragOverIdx === slotIdx && draggedIdx !== null && draggedIdx !== slotIdx;
            const isDraggingThis = draggedIdx === slotIdx;

            return (
              <div
                key={perk.id}
                ref={(el) => {
                  slotRefs.current[slotIdx] = el;
                }}
                onPointerDown={(e) => handleSlotPointerDown(e, slotIdx)}
                onPointerMove={handleSlotPointerMove}
                onPointerUp={(e) => finishSlotPointer(e, true)}
                onPointerCancel={(e) => finishSlotPointer(e, false)}
                style={
                  isDraggingThis
                    ? { transform: `translateX(${dragOffsetX}px) translateY(-4px) scale(1.04)` }
                    : undefined
                }
                title={perkText.description}
                className={`relative border-2 ${
                  isDraggingThis
                    ? 'z-30 border-[#00f0ff] ring-2 ring-[#00f0ff] shadow-[0_10px_24px_rgba(0,240,255,0.35)] bg-slate-900 transition-none cursor-grabbing'
                    : isDropTarget
                    ? 'border-[#00f0ff] ring-2 ring-[#00f0ff] scale-[1.02] bg-[#042f38]/90 transition-transform duration-150'
                    : `${rarityStyle.cardClass} transition-transform duration-150 hover:-translate-y-0.5`
                } rounded-xl p-3.5 flex flex-col justify-between min-h-[126px] shadow-[0_8px_18px_rgba(0,0,0,0.45)] touch-none select-none ${
                  isNewlyEquipped ? 'animate-talent-equip' : ''
                }`}
              >
                {isNewlyEquipped && (
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 rounded-[inherit] overflow-hidden z-10"
                  >
                    <span className="animate-talent-equip-glow absolute inset-0 rounded-[inherit] ring-2 ring-inset ring-[#ffd700]/80 bg-[#ffd700]/15" />
                    <span className="animate-talent-gold-flash absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-[#fde047]/70 to-transparent" />
                  </span>
                )}
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-[10px] font-mono-tabular font-bold text-slate-200">
                      <span className="px-1.5 py-0.5 rounded bg-black/45 border border-white/15 text-slate-300 leading-none">
                        #{slotIdx + 1}
                      </span>
                      <span className={rarityStyle.rarityTextClass}>
                        {t.rarity[rarity]}
                      </span>
                    </span>
                    {!campaignMode && (
                      <button
                        type="button"
                        aria-label={uiT('activePerks.removeAria', { name: perkText.name })}
                        title={uiT('activePerks.removeAria', { name: perkText.name })}
                        onClick={() => onRemovePerk(slotIdx)}
                        className="p-1 rounded-md text-slate-300 hover:text-white hover:bg-white/15 transition-colors cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    )}
                  </div>

                  <div className="flex items-center gap-2 mt-2">
                    <div
                      className={`w-9 h-9 rounded-lg border flex items-center justify-center p-1 shrink-0 ${rarityStyle.iconWellClass}`}
                    >
                      <PerkIllustration perk={perk} className="w-full h-full" />
                    </div>
                    <div className={`font-display text-lg font-bold leading-tight break-normal min-w-0 ${rarityStyle.nameClass}`}>
                      {perkText.name}
                    </div>
                  </div>

                  <div
                    className={`inline-block mt-2 px-2 py-0.5 rounded border font-mono-tabular text-[11px] font-bold ${style.badge}`}
                  >
                    {formatOperationLabel(
                      perk.operation,
                      getScaledPerkValue(perk, totalRunGoals),
                      uiT
                    )}
                  </div>
                </div>

                {/* Botones de Reordenamiento */}
                <div className="grid grid-cols-2 gap-1.5 mt-3 pt-2 border-t border-white/10">
                  <button
                    type="button"
                    aria-label={uiT('shop.moveLeftAria', { name: perkText.name })}
                    disabled={locked || slotIdx === 0}
                    onClick={() => onMovePerk(slotIdx, slotIdx - 1)}
                    className="arcade-btn-slate min-h-[36px] inline-flex items-center justify-center px-2 py-1 text-[11px] font-bold rounded-lg disabled:opacity-30 disabled:pointer-events-none transition-transform cursor-pointer"
                  >
                    {t.moveLeftShort}
                  </button>
                  <button
                    type="button"
                    aria-label={uiT('shop.moveRightAria', { name: perkText.name })}
                    disabled={locked || slotIdx === activePerks.length - 1}
                    onClick={() => onMovePerk(slotIdx, slotIdx + 1)}
                    className="arcade-btn-slate min-h-[36px] inline-flex items-center justify-center px-2 py-1 text-[11px] font-bold rounded-lg disabled:opacity-30 disabled:pointer-events-none transition-transform cursor-pointer"
                  >
                    {t.moveRightShort}
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Catálogo de Perks Disponibles (solo en Banco de Pruebas) */}
        {!campaignMode && (
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-emerald-200 mr-1">
              {uiT('activePerks.equipLabel')}
            </span>
            {availableToAdd.length === 0 ? (
              <span className="text-xs text-slate-400">
                {uiT('activePerks.allEquipped')}
              </span>
            ) : (
              availableToAdd.map((item) => {
                const itemText = getLocalizedPerkText(item, activeLang);
                return (
                <button
                  key={item.id}
                  type="button"
                  title={itemText.description}
                  disabled={activePerks.length >= maxSlots}
                  onClick={() => onAddPerk(item)}
                  className="arcade-btn-slate inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg disabled:opacity-35 disabled:pointer-events-none transition-transform whitespace-nowrap cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
                  <span>{itemText.name}</span>
                  <span className="font-mono-tabular text-slate-300">
                    ({formatOperationLabel(item.operation, item.value, uiT)})
                  </span>
                </button>
                );
              })
            )}
          </div>
        )}
      </div>

      {/* Cinta de Evaluación de Izquierda a Derecha */}
      <div className="px-5 py-3.5 bg-black/35 flex flex-col gap-2.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs font-semibold text-slate-200">
            {uiT('activePerks.sequenceTitle', { source: previewSourceLabel })}
          </span>
          <div className="flex items-center gap-2 font-mono-tabular text-sm">
            <span className="px-2.5 py-0.5 rounded bg-[#00f0ff]/15 border border-[#00f0ff]/40 text-[#00f0ff] font-bold">
              {evaluation.fichas} {uiT('common.powerShort')}
            </span>
            <span className="text-slate-400 font-bold">×</span>
            <span className="px-2.5 py-0.5 rounded bg-[#ff3838]/20 border border-[#ff3838]/50 text-[#ff6b6b] font-bold">
              {evaluation.mult.toFixed(2)} {uiT('common.mult')}
            </span>
            <span className="text-slate-400 font-bold">=</span>
            <span className="px-3 py-0.5 rounded bg-[#ffd700]/15 border border-[#ffd700]/50 text-[#ffd700] font-bold shadow-[0_0_12px_rgba(255,215,0,0.25)]">
              {previewPeligro} {uiT('common.dangerUpper')}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs font-mono-tabular">
          <div className="px-2.5 py-1.5 bg-white/5 border border-white/12 rounded-lg text-slate-200">
            {uiT('activePerks.baseLabel')}{' '}
            <span className="text-[#00f0ff] font-bold">{previewBaseFichas}</span> ×{' '}
            <span className="text-[#ff6b6b] font-bold">{previewBaseMult.toFixed(2)}</span>
          </div>

          {evaluation.steps.map((step) => (
            <React.Fragment key={`${step.perkId}-${step.slotIndex}`}>
              <span className="text-[#ffd700] font-bold" aria-hidden="true">
                →
              </span>
              <div className="px-2.5 py-1.5 bg-white/8 border border-white/15 rounded-lg">
                <span className="text-slate-400">#{step.slotIndex + 1} </span>
                <span className="text-[#ffd700] font-semibold">
                  {formatOperationLabel(step.operation, step.value, uiT)}
                </span>
                <span className="text-slate-400"> = </span>
                <span className="text-[#00f0ff] font-bold">{step.fichasAfter}</span>
                <span className="text-slate-400"> × </span>
                <span className="text-[#ff6b6b] font-bold">{step.multAfter.toFixed(2)}</span>
              </div>
            </React.Fragment>
          ))}
        </div>
      </div>
    </section>
  );
};
