import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Award,
  ChevronLeft,
  ChevronRight,
  Coins,
  Droplets,
  GripVertical,
  Info,
  Syringe,
  X,
} from 'lucide-react';
import { getPerkPurchasePrice, getPerkSellPrice } from '../core';
import { BossModifierId, Perk, PerkRarity } from '../core/types';
import { PerkIllustration } from './PerkIllustration';

interface PerksMedalRackProps {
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

function formatMedalEffect(
  perk: Perk,
  isHomeGame: boolean,
  inyeccionUsed: boolean,
  sueroUsed: boolean
): { label: string; colorClass: string } {
  switch (perk.specialEffect) {
    case 'MALETIN_KICKOFF_15':
      return { label: '-15% Defensa Inicial', colorClass: 'text-[#34d399]' };
    case 'MALETIN_KICKOFF_25':
      return { label: '-25% Defensa Inicial', colorClass: 'text-[#34d399]' };
    case 'RULETA_X3_OR_PALO':
      return { label: '50% x3.0 / 50% Palo', colorClass: 'text-[#ff8585]' };
    case 'INYECCION_REVIVE_2':
      return {
        label: inyeccionUsed ? 'Inyección Usada' : 'Revive hasta 2',
        colorClass: inyeccionUsed ? 'text-slate-400' : 'text-[#34d399]',
      };
    case 'SUERO_REVIVE_1':
      return {
        label: sueroUsed ? 'Suero Usado' : 'Recupera 1 Jugador',
        colorClass: sueroUsed ? 'text-slate-400' : 'text-[#38bdf8]',
      };
    case 'PRIMA_POR_GOL_2':
      return { label: '+2 MON / Gol', colorClass: 'text-[#ffd700]' };
    case 'FALSO_9':
      return { label: 'MED → DEL (+25%)', colorClass: 'text-amber-300' };
    case 'FACTOR_ESTADIO_HOME_20':
      return {
        label: isHomeGame ? '+20 PEGADA (Casa)' : 'Solo en Casa',
        colorClass: isHomeGame ? 'text-[#00f0ff]' : 'text-slate-400',
      };
    case 'GRADA_HOME_MULT_45':
      return {
        label: isHomeGame ? '+0.45 Mult (Casa)' : 'Solo en Casa',
        colorClass: isHomeGame ? 'text-amber-300' : 'text-slate-400',
      };
    case 'HOOLIGANS_HOME_25':
      return {
        label: isHomeGame ? '-25% Casa (Activo)' : 'Solo en Casa',
        colorClass: isHomeGame ? 'text-[#ffd700]' : 'text-slate-400',
      };
    case 'HOOLIGANS_HOME_15':
      return {
        label: isHomeGame ? '-15% Casa (Activo)' : 'Solo en Casa',
        colorClass: isHomeGame ? 'text-[#ffd700]' : 'text-slate-400',
      };
    case 'PASE_HUECO_2_MED_25':
      return { label: '+25 PEGADA (2+ MED)', colorClass: 'text-[#00f0ff]' };
    case 'AUTOBUS_DEF_35':
      return { label: '+35 PEGADA (con DEF)', colorClass: 'text-[#00f0ff]' };
    case 'CORNER_3PLUS_30':
      return { label: '+30 PEGADA (3+ cromos)', colorClass: 'text-[#00f0ff]' };
    case 'CANTERA_CHIPS_18':
      return { label: '+18 PEGADA / Canterano', colorClass: 'text-[#34d399]' };
    case 'POR_MULT_60':
      return { label: '+0.60 Mult (con POR)', colorClass: 'text-amber-300' };
    case 'FISICO70_CHIPS_28':
      return { label: '+28 PEGADA (FIS >= 70)', colorClass: 'text-[#00f0ff]' };
    case 'FIRST_ATTACK_CHIPS_35':
      return { label: '+35 PEGADA (1ª Ocasión)', colorClass: 'text-[#00f0ff]' };
    case 'DEL_CHIPS_15':
      return { label: '+15 PEGADA / DEL', colorClass: 'text-[#00f0ff]' };
    case 'ALL_FIS60_MULT_50':
      return { label: '+0.50 Mult (FIS >= 60)', colorClass: 'text-amber-300' };
    case 'MARCAJE_DEF_10':
      return { label: '-10% Barra (con DEF)', colorClass: 'text-[#ffd700]' };
    case 'CATENACCIO_ROTO_2DEF_X2':
      return { label: 'x2.00 Mult (2+ DEF)', colorClass: 'text-[#ff8585]' };
    case 'ASPERSOR_2CARDS_X2_PEGADA':
      return { label: 'x2 PEGADA (2 Cartas)', colorClass: 'text-[#00f0ff]' };
    case 'NUEVE_TANQUE_50':
      return { label: 'DEL tras MED +50% CAL', colorClass: 'text-[#00f0ff]' };
    case 'PARED_INFINITA_MULT_50':
      return { label: '+0.50 Mult (2 MED seg.)', colorClass: 'text-amber-300' };
    case 'CLIMAX_BARRA_MINUS_18':
      return { label: '-18% Barra (4ª/Prórroga)', colorClass: 'text-[#ffd700]' };
    case 'CRACK_DUO_X2':
      return { label: 'x2.00 Mult (2+ Crack)', colorClass: 'text-[#ff8585]' };
    case 'REMATE_DEL_CHIPS_55':
      return { label: '+55 PEGADA (Remate DEL)', colorClass: 'text-[#00f0ff]' };
    case 'BARRILETE_CHANCE4_X3_PEGADA':
      return { label: '4ª Ocasión: Mejor x3 PG', colorClass: 'text-[#ffd700]' };
    case 'LASER_VERDE_MULT3':
      return { label: '0% Azar si Mult > x3', colorClass: 'text-[#34d399]' };
    case 'MANO_DE_DIOS_PALO_GOL':
      return { label: '1 Palo -> ¡GOL! / part.', colorClass: 'text-[#ffd700]' };
    default:
      break;
  }

  switch (perk.operation) {
    case '+fichas':
      return { label: `+${perk.value} PEGADA`, colorClass: 'text-[#00f0ff]' };
    case '+mult':
      return {
        label: `+${perk.value.toFixed(2)} Mult`,
        colorClass: 'text-amber-300',
      };
    case 'x_mult':
      return {
        label: `x${perk.value.toFixed(2)} Mult`,
        colorClass: 'text-[#ff8585]',
      };
    case 'rival_barra_pct': {
      const pct = Math.round(perk.value * 100);
      return {
        label: `${pct > 0 ? `+${pct}` : pct}% Barra`,
        colorClass: 'text-[#ffd700]',
      };
    }
  }
}

export const PerksMedalRack: React.FC<PerksMedalRackProps> = React.memo(
  ({
    perks,
    maxSlots,
    activePerkIndex = -1,
    pulseActive = false,
    locked = false,
    isHomeGame = true,
    inyeccionUsed = false,
    sueroUsed = false,
    exhaustedCount = 0,
    revivingKind = null,
    bossModifier = 'NONE',
    onTriggerInyeccion,
    onTriggerSuero,
    onReorderPerks,
    onSellPerk,
  }) => {
    const [draggedIdx, setDraggedIdx] = useState<number | null>(null);
    const [dragOverIdx, setDragOverIdx] = useState<number | null>(null);
    const [inspectedIdx, setInspectedIdx] = useState<number | null>(null);

    const activePerks = perks.slice(0, maxSlots);
    const canReorder = Boolean(onReorderPerks) && !locked;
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
        setDraggedIdx(null);
        setDragOverIdx(null);
      }
    }, [locked]);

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
            className="dugout-shelf border-2 border-[#ffd700]/75 rounded-2xl max-w-md w-full max-h-[90dvh] overflow-y-auto overflow-x-hidden p-5 space-y-4 shadow-[0_14px_32px_rgba(0,0,0,0.75)]"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-16 h-16 rounded-2xl bg-slate-950 border-2 border-white/20 flex items-center justify-center p-2 shrink-0">
                  <PerkIllustration perk={inspectedPerk} className="w-full h-full" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span
                      className={`px-2 py-0.5 rounded border text-[10px] font-mono-tabular font-bold uppercase ${
                        RARITY_BADGE_MAP[inspectedPerk.rarity ?? 'COMUN'].className
                      }`}
                    >
                      {RARITY_BADGE_MAP[inspectedPerk.rarity ?? 'COMUN'].label}
                    </span>
                    <span className="text-[11px] font-mono-tabular text-slate-400">
                      Hueco #{inspectedIdx + 1}
                    </span>
                  </div>
                  <h3 className="font-display text-2xl font-bold text-white mt-1 leading-none truncate">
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

            <p className="text-sm text-slate-200 leading-relaxed bg-black/35 border border-white/10 rounded-xl p-3.5">
              {inspectedPerk.description}
            </p>

            <div className="flex items-center justify-between gap-2 text-xs font-mono-tabular text-slate-300 bg-black/25 px-3.5 py-2.5 rounded-xl border border-white/10">
              <span>
                Coste tienda:{' '}
                <strong className="text-white">
                  {getPerkPurchasePrice(inspectedPerk)} MON
                </strong>
              </span>
              <span>
                Valor de venta:{' '}
                <strong className="text-[#ffd700]">
                  +{getPerkSellPrice(inspectedPerk)} MON
                </strong>
              </span>
            </div>

            {!locked && onReorderPerks && activePerks.length > 1 && (
              <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/10 text-xs">
                <span className="text-slate-400 font-mono-tabular">Reordenar:</span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={inspectedIdx === 0}
                    onClick={() => {
                      onReorderPerks(inspectedIdx, inspectedIdx - 1);
                      setInspectedIdx(inspectedIdx - 1);
                    }}
                    className="px-2.5 py-1 rounded-lg bg-white/10 text-slate-200 hover:text-white disabled:opacity-30 cursor-pointer font-bold"
                  >
                    ← Izq
                  </button>
                  <button
                    type="button"
                    disabled={inspectedIdx === activePerks.length - 1}
                    onClick={() => {
                      onReorderPerks(inspectedIdx, inspectedIdx + 1);
                      setInspectedIdx(inspectedIdx + 1);
                    }}
                    className="px-2.5 py-1 rounded-lg bg-white/10 text-slate-200 hover:text-white disabled:opacity-30 cursor-pointer font-bold"
                  >
                    Der →
                  </button>
                </div>
              </div>
            )}

            <div className="text-[11px] text-emerald-200/80">
              Los talentos se ejecutan de izquierda a derecha: coloca +Mult antes de los xMult para maximizar el Peligro.
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setInspectedIdx(null)}
                className="arcade-btn-slate px-4 py-2 text-xs font-bold rounded-xl cursor-pointer"
              >
                Cerrar
              </button>

              {onSellPerk && !locked && (
                <button
                  type="button"
                  onClick={() => {
                    const idxToSell = inspectedIdx;
                    setInspectedIdx(null);
                    onSellPerk(idxToSell);
                  }}
                  className="arcade-btn-gold inline-flex items-center gap-1.5 px-4 py-2 text-xs font-extrabold rounded-xl cursor-pointer"
                >
                  <Coins className="w-4 h-4" aria-hidden="true" />
                  Vender (+{getPerkSellPrice(inspectedPerk)} MON)
                </button>
              )}
            </div>
          </div>
        </div>
      ) : null;

    return (
      <>
        <section
          aria-label="Medallas de Talentos Activos"
          className="flex flex-wrap items-center justify-center gap-1.5 pc:gap-3 px-2 pc:px-4 py-1.5 pc:py-2.5 rounded-xl pc:rounded-2xl bg-slate-950/85 border border-white/15"
        >
          <div className="flex items-center gap-1 pc:gap-1.5 text-[11px] pc:text-xs font-semibold text-amber-200/90 mr-0.5 pc:mr-1 whitespace-nowrap">
            <Award className="w-3.5 h-3.5 pc:w-4 pc:h-4 text-[#ffd700]" aria-hidden="true" />
            <span>
              Talentos ({activePerks.length}/{maxSlots})
            </span>
          </div>

          {Array.from({ length: maxSlots }).map((_, idx) => {
            const perk = activePerks[idx];
            if (!perk) {
              return (
                <div
                  key={`empty-medal-${idx}`}
                  title="Hueco libre — consigue más medallas en La Tienda del Míster"
                  className="flex items-center gap-1.5 pc:gap-2 px-2 py-1 pc:px-3 pc:py-1.5 rounded-lg pc:rounded-xl border border-dashed border-white/20 bg-black/35 text-slate-400/80 text-[10px] pc:text-xs"
                >
                  <span className="w-6 h-6 pc:w-8 pc:h-8 rounded-full border border-dashed border-white/25 flex items-center justify-center text-[9px] pc:text-[10px] font-mono-tabular">
                    {idx + 1}
                  </span>
                  <span className="whitespace-nowrap">Hueco Libre</span>
                </div>
              );
            }

            const effect = formatMedalEffect(
              perk,
              isHomeGame,
              inyeccionUsed,
              sueroUsed
            );
            const isLit = activePerkIndex === idx;
            const isDropTarget = dragOverIdx === idx && draggedIdx !== idx;
            const isInyeccionReady =
              perk.specialEffect === 'INYECCION_REVIVE_2' &&
              !inyeccionUsed &&
              exhaustedCount > 0 &&
              !locked &&
              Boolean(onTriggerInyeccion);
            const isSueroReady =
              perk.specialEffect === 'SUERO_REVIVE_1' &&
              !sueroUsed &&
              exhaustedCount > 0 &&
              !locked &&
              Boolean(onTriggerSuero);
            const isReviveSpent =
              (perk.specialEffect === 'INYECCION_REVIVE_2' && inyeccionUsed) ||
              (perk.specialEffect === 'SUERO_REVIVE_1' && sueroUsed);
            const isHomeMuted =
              (perk.specialEffect === 'HOOLIGANS_HOME_25' ||
                perk.specialEffect === 'HOOLIGANS_HOME_15' ||
                perk.specialEffect === 'FACTOR_ESTADIO_HOME_20' ||
                perk.specialEffect === 'GRADA_HOME_MULT_45') &&
              !isHomeGame;
            const isBlockedByPetrodolares =
              bossModifier === 'PETRODOLARES_MIN_X2' &&
              perk.operation === 'x_mult' &&
              perk.value < 2.0 &&
              (perk.specialEffect ?? 'NONE') === 'NONE';

            return (
              <div
                key={`${perk.id}-${idx}`}
                draggable={canReorder}
                onDragStart={() => canReorder && setDraggedIdx(idx)}
                onDragOver={(e) => {
                  if (!canReorder) return;
                  e.preventDefault();
                  if (dragOverIdx !== idx) setDragOverIdx(idx);
                }}
                onDrop={(e) => {
                  if (!canReorder || !onReorderPerks) return;
                  e.preventDefault();
                  if (draggedIdx !== null && draggedIdx !== idx) {
                    onReorderPerks(draggedIdx, idx);
                  }
                  setDraggedIdx(null);
                  setDragOverIdx(null);
                }}
                onDragEnd={() => {
                  setDraggedIdx(null);
                  setDragOverIdx(null);
                }}
                onClick={() => {
                  if (!locked) setInspectedIdx(idx);
                }}
                title={`${perk.description} (Toca para inspeccionar o vender)`}
                className={`gpu-layer group relative flex items-center gap-1.5 pc:gap-2 px-1.5 py-1 pc:px-2.5 pc:py-1.5 rounded-lg pc:rounded-xl bg-gradient-to-b from-slate-900 to-slate-950 border transition-[transform,opacity,border-color] duration-150 ${
                  !locked ? 'cursor-pointer' : ''
                } ${
                  isLit
                    ? 'border-[#ffd700] ring-2 ring-[#ffd700] scale-110 -translate-y-1 z-20'
                    : (revivingKind === 'inyeccion' &&
                        perk.specialEffect === 'INYECCION_REVIVE_2') ||
                      (revivingKind === 'suero' &&
                        perk.specialEffect === 'SUERO_REVIVE_1')
                    ? 'border-[#34d399] ring-2 ring-[#34d399]'
                    : isDropTarget
                    ? 'border-[#00f0ff] ring-2 ring-[#00f0ff] scale-105'
                    : pulseActive
                    ? 'border-amber-400/70'
                    : isReviveSpent || isHomeMuted || isBlockedByPetrodolares
                    ? 'border-rose-500/35 opacity-60'
                    : 'border-white/20 hover:border-[#ffd700]/75'
                }`}
              >
                {canReorder && (
                  <span
                    onClick={(e) => e.stopPropagation()}
                    className="hidden pc:inline-block cursor-grab text-slate-400 hover:text-white shrink-0"
                    title="Arrastra para reordenar"
                  >
                    <GripVertical className="w-3.5 h-3.5" aria-hidden="true" />
                  </span>
                )}

                {/* Ilustración Vectorial del Perk */}
                <div className="w-7 h-7 pc:w-10 pc:h-10 rounded-lg pc:rounded-xl bg-slate-950 border border-white/15 flex items-center justify-center shrink-0 p-0.5 pc:p-1">
                  <PerkIllustration perk={perk} className="w-full h-full" />
                </div>

                <div className="min-w-0 pr-0.5 pc:pr-1">
                  <div className="font-display text-xs pc:text-base font-bold text-white leading-none truncate max-w-[92px] pc:max-w-[140px]">
                    {perk.name}
                  </div>
                  <div
                    className={`font-mono-tabular text-[9.5px] pc:text-[11px] font-bold mt-0.5 ${
                      isBlockedByPetrodolares
                        ? 'line-through text-rose-400'
                        : effect.colorClass
                    }`}
                  >
                    {isBlockedByPetrodolares ? 'BLOQ <x2.0' : effect.label}
                  </div>
                </div>

                {isInyeccionReady && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onTriggerInyeccion?.();
                    }}
                    className="arcade-btn-emerald px-2.5 py-1 text-[11px] font-extrabold rounded-lg inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Syringe className="w-3.5 h-3.5" aria-hidden="true" />
                    {revivingKind === 'inyeccion' ? 'Cancelar' : 'Revivir 2'}
                  </button>
                )}

                {isSueroReady && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onTriggerSuero?.();
                    }}
                    className="arcade-btn-emerald px-2.5 py-1 text-[11px] font-extrabold rounded-lg inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Droplets className="w-3.5 h-3.5" aria-hidden="true" />
                    {revivingKind === 'suero' ? 'Cancelar' : 'Revivir 1'}
                  </button>
                )}

                {!locked && (
                  <span
                    aria-hidden="true"
                    className="hidden pc:inline-flex items-center justify-center w-5 h-5 rounded-full bg-white/5 text-slate-400 group-hover:text-[#ffd700]"
                  >
                    <Info className="w-3 h-3" />
                  </span>
                )}

                {canReorder && activePerks.length > 1 && (
                  <div
                    onClick={(e) => e.stopPropagation()}
                    className="flex items-center gap-0.5 pl-1 border-l border-white/10"
                  >
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => onReorderPerks?.(idx, idx - 1)}
                      aria-label={`Mover ${perk.name} a la izquierda`}
                      title="Mover a la izquierda"
                      className="p-1 rounded hover:bg-white/15 text-slate-300 hover:text-white disabled:opacity-25 disabled:pointer-events-none cursor-pointer"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === activePerks.length - 1}
                      onClick={() => onReorderPerks?.(idx, idx + 1)}
                      aria-label={`Mover ${perk.name} a la derecha`}
                      title="Mover a la derecha"
                      className="p-1 rounded hover:bg-white/15 text-slate-300 hover:text-white disabled:opacity-25 disabled:pointer-events-none cursor-pointer"
                    >
                      <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </section>

        {/* Modal de Inspección y Venta de Perk (portaled fuera de .gpu-layer y overflow-y-auto) */}
        {modalNode &&
          (typeof document !== 'undefined'
            ? createPortal(modalNode, document.body)
            : modalNode)}
      </>
    );
  }
);
PerksMedalRack.displayName = 'PerksMedalRack';
