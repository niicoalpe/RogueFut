import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Coins, Droplets, Syringe, X } from 'lucide-react';
import { getPerkSellPrice } from '../core';
import { BossModifierId, Perk, PerkRarity } from '../core/types';
import { PerkIllustration } from './PerkIllustration';

interface CompactPerksBarProps {
  perks: Perk[];
  maxSlots: number;
  activePerkIndex?: number;
  pulseActive?: boolean;
  locked?: boolean;
  isHomeGame?: boolean;
  inyeccionUsed?: boolean;
  sueroUsed?: boolean;
  exhaustedCount?: number;
  revivingKind?: 'inyeccion' | 'suero' | null;
  bossModifier?: BossModifierId;
  onTriggerInyeccion?: () => void;
  onTriggerSuero?: () => void;
  onReorderPerks?: (fromIndex: number, toIndex: number) => void;
  onSellPerk?: (slotIndex: number) => void;
}

const RARITY_BADGE_MAP: Record<PerkRarity, { label: string; className: string }> = {
  COMUN: {
    label: 'Común',
    className: 'bg-slate-800 text-slate-200 border-slate-500/60',
  },
  RARA: {
    label: 'Rara',
    className: 'bg-[#042f38] text-[#00f0ff] border-[#00f0ff]/60',
  },
  LEGENDARIA: {
    label: 'Legendaria',
    className: 'bg-amber-950 text-[#ffd700] border-[#ffd700]/75',
  },
};

export const CompactPerksBar: React.FC<CompactPerksBarProps> = React.memo(
  ({
    perks,
    maxSlots,
    activePerkIndex = -1,
    locked = false,
    inyeccionUsed = false,
    sueroUsed = false,
    exhaustedCount = 0,
    revivingKind = null,
    onTriggerInyeccion,
    onTriggerSuero,
    onReorderPerks,
    onSellPerk,
  }) => {
    const [inspectedIdx, setInspectedIdx] = useState<number | null>(null);
    const activePerks = perks.slice(0, maxSlots);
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

    const modalNode =
      inspectedPerk && inspectedIdx !== null ? (
        <div
          onClick={() => setInspectedIdx(null)}
          role="dialog"
          aria-modal="true"
          aria-label={`Detalles de ${inspectedPerk.name}`}
          className="fixed inset-0 z-[60] bg-black/80 backdrop-blur-sm flex items-center justify-center overlay-safe-padding overflow-hidden"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="dugout-shelf border-2 border-[#ffd700]/75 rounded-2xl max-w-sm w-full max-h-[90dvh] overflow-y-auto overflow-x-hidden p-4 space-y-3 shadow-[0_14px_32px_rgba(0,0,0,0.85)] bg-slate-950 text-slate-100"
          >
            <div className="flex items-start justify-between gap-2.5">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-12 h-12 rounded-xl bg-slate-900 border border-white/20 flex items-center justify-center p-1.5 shrink-0">
                  <PerkIllustration perk={inspectedPerk} className="w-full h-full" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span
                      className={`px-1.5 py-0.2 rounded border text-[9px] font-mono-tabular font-bold uppercase ${
                        RARITY_BADGE_MAP[inspectedPerk.rarity ?? 'COMUN'].className
                      }`}
                    >
                      {RARITY_BADGE_MAP[inspectedPerk.rarity ?? 'COMUN'].label}
                    </span>
                    <span className="text-[10px] font-mono-tabular text-slate-400">
                      Hueco #{inspectedIdx + 1}
                    </span>
                  </div>
                  <h3 className="font-display text-xl font-bold text-white leading-tight truncate">
                    {inspectedPerk.name}
                  </h3>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setInspectedIdx(null)}
                aria-label="Cerrar inspector"
                className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <p className="text-xs text-slate-200 leading-relaxed bg-black/40 border border-white/10 rounded-xl p-3">
              {inspectedPerk.description}
            </p>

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
                  className="w-full arcade-btn-emerald py-2 text-xs font-bold rounded-xl flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Syringe className="w-4 h-4" />
                  {revivingKind === 'inyeccion' ? 'Cancelar Inyección' : 'Activar Inyección (Revivir 2)'}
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
                  className="w-full arcade-btn-emerald py-2 text-xs font-bold rounded-xl flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Droplets className="w-4 h-4" />
                  {revivingKind === 'suero' ? 'Cancelar Suero' : 'Activar Suero (Revivir 1)'}
                </button>
              )}

            {/* Reordenar perks (si se puede) */}
            {!locked && onReorderPerks && activePerks.length > 1 && (
              <div className="flex items-center justify-between gap-2 pt-1 border-t border-white/10 text-xs">
                <span className="text-slate-400 font-mono-tabular text-[11px]">Reordenar:</span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={inspectedIdx === 0}
                    onClick={() => {
                      onReorderPerks(inspectedIdx, inspectedIdx - 1);
                      setInspectedIdx(inspectedIdx - 1);
                    }}
                    className="px-2 py-1 rounded bg-white/10 text-slate-200 hover:text-white disabled:opacity-30 cursor-pointer font-bold"
                  >
                    ← Mover Izq
                  </button>
                  <button
                    type="button"
                    disabled={inspectedIdx === activePerks.length - 1}
                    onClick={() => {
                      onReorderPerks(inspectedIdx, inspectedIdx + 1);
                      setInspectedIdx(inspectedIdx + 1);
                    }}
                    className="px-2 py-1 rounded bg-white/10 text-slate-200 hover:text-white disabled:opacity-30 cursor-pointer font-bold"
                  >
                    Mover Der →
                  </button>
                </div>
              </div>
            )}

            {/* Acciones finales: Vender y Cerrar */}
            <div className="flex items-center justify-between gap-2 pt-1 border-t border-white/10">
              {onSellPerk && !locked ? (
                <div className="flex items-center gap-2 flex-1 min-w-0">
                  <span className="text-[11px] font-mono-tabular text-[#ffd700] truncate">
                    Venta: +{getPerkSellPrice(inspectedPerk)} MON
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      const idxToSell = inspectedIdx;
                      setInspectedIdx(null);
                      onSellPerk(idxToSell);
                    }}
                    className="arcade-btn-gold px-3 py-1.5 text-xs font-extrabold rounded-xl inline-flex items-center gap-1 cursor-pointer shrink-0"
                  >
                    <Coins className="w-3.5 h-3.5" aria-hidden="true" />
                    Vender
                  </button>
                </div>
              ) : (
                <span />
              )}

              <button
                type="button"
                onClick={() => setInspectedIdx(null)}
                className="arcade-btn-slate px-3.5 py-1.5 text-xs font-bold rounded-xl cursor-pointer shrink-0"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      ) : null;

    return (
      <>
        {/* Fila compacta de iconos de perk */}
        <div className="flex items-center gap-0.5 sm:gap-1.5 shrink-0">
          {Array.from({ length: maxSlots }).map((_, idx) => {
            const perk = activePerks[idx];
            if (!perk) {
              return (
                <div
                  key={`empty-${idx}`}
                  title="Hueco de Perk libre"
                  className="w-5 h-5 sm:w-7 sm:h-7 rounded-md sm:rounded-lg border border-dashed border-white/20 bg-black/25 flex items-center justify-center text-[9px] sm:text-[10px] font-mono-tabular text-slate-500 shrink-0"
                >
                  {idx + 1}
                </div>
              );
            }

            const isLit = activePerkIndex === idx;
            const isRevivingActive =
              (revivingKind === 'inyeccion' && perk.specialEffect === 'INYECCION_REVIVE_2') ||
              (revivingKind === 'suero' && perk.specialEffect === 'SUERO_REVIVE_1');
            const isSpent =
              (perk.specialEffect === 'INYECCION_REVIVE_2' && inyeccionUsed) ||
              (perk.specialEffect === 'SUERO_REVIVE_1' && sueroUsed);

            return (
              <button
                key={`${perk.id}-${idx}`}
                type="button"
                disabled={locked}
                onClick={() => {
                  if (!locked) setInspectedIdx(idx);
                }}
                title={`${perk.name}: Toca para ver detalles`}
                className={`gpu-layer relative w-5 h-5 sm:w-7 sm:h-7 rounded-md sm:rounded-lg p-0.5 border flex items-center justify-center transition-transform shrink-0 ${
                  locked ? 'cursor-default' : 'cursor-pointer'
                } ${
                  isLit
                    ? 'border-[#ffd700] ring-2 ring-[#ffd700] scale-110 z-10 bg-slate-900'
                    : isRevivingActive
                    ? 'border-[#34d399] ring-2 ring-[#34d399] scale-105 bg-slate-900'
                    : isSpent
                    ? 'border-rose-500/40 opacity-45 bg-slate-950'
                    : 'border-white/25 hover:border-[#ffd700]/70 bg-slate-950'
                }`}
              >
                <PerkIllustration perk={perk} className="w-full h-full" />
                {perk.rarity === 'LEGENDARIA' && (
                  <span className="absolute -top-0.5 -right-0.5 w-1.5 h-1.5 rounded-full bg-[#ffd700]" />
                )}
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
