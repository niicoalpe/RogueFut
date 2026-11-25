import React from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  Flame,
  Plus,
  ShieldAlert,
  Sparkles,
  X,
} from 'lucide-react';
import { computePeligro, evaluatePerksLeftToRight } from '../core';
import { PERK_CATALOG } from '../core/data';
import { Perk, PerkOperation } from '../core/types';
import { PegadaIcon } from './PegadaIcon';

interface ActivePerksBarProps {
  perks: Perk[];
  maxSlots: number;
  previewBaseFichas: number;
  previewBaseMult: number;
  previewBaseRivalPct: number;
  previewSourceLabel: string;
  campaignMode?: boolean;
  locked?: boolean;
  onChangeMaxSlots: (slots: number) => void;
  onMovePerk: (fromIndex: number, toIndex: number) => void;
  onRemovePerk: (index: number) => void;
  onAddPerk: (perk: Perk) => void;
}

function formatOperationLabel(op: PerkOperation, val: number): string {
  switch (op) {
    case '+fichas':
      return `+${val} PEGADA`;
    case '+mult':
      return `+${val.toFixed(2)} MULT`;
    case 'x_mult':
      return `x${val.toFixed(2)} MULT`;
    case 'rival_barra_pct': {
      const pct = Math.round(val * 100);
      return `${pct > 0 ? `+${pct}` : pct}% RIVAL`;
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
  onChangeMaxSlots,
  onMovePerk,
  onRemovePerk,
  onAddPerk,
}) => {
  const activePerks = perks.slice(0, maxSlots);
  const evaluation = evaluatePerksLeftToRight(
    activePerks,
    previewBaseFichas,
    previewBaseMult,
    previewBaseRivalPct
  );
  const previewPeligro = computePeligro(evaluation.fichas, evaluation.mult);
  const availableToAdd = PERK_CATALOG.filter(
    (catalogItem) => !activePerks.some((p) => p.id === catalogItem.id)
  );

  return (
    <section
      aria-label="Banquillo de Talentos y Trofeos"
      className="dugout-shelf border-2 border-white/15 rounded-2xl overflow-hidden"
    >
      {/* Cabecera del Banquillo */}
      <div className="flex flex-wrap items-center justify-between gap-4 px-5 py-3.5 border-b border-white/12 bg-black/25">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-b from-[#ffd700] to-[#ca8a04] flex items-center justify-center text-slate-950 shadow-[0_4px_12px_rgba(250,204,21,0.35)] shrink-0">
            <Award className="w-5 h-5" aria-hidden="true" />
          </div>
          <div>
            <h2 className="font-display text-2xl font-bold tracking-wide text-white leading-none">
              Banquillo de Talentos y Trofeos
            </h2>
            <p className="text-xs text-emerald-200/80 mt-1 font-mono-tabular">
              Los talentos se activan de izquierda a derecha · {activePerks.length}/{maxSlots} huecos ocupados
            </p>
          </div>
        </div>

        {/* Selector de Huecos (3-5 en Banco de Pruebas; indicador fijo en Temporada) */}
        {campaignMode ? (
          <div className="px-3 py-1.5 rounded-xl bg-black/40 border border-[#ffd700]/35 font-mono-tabular text-xs font-bold text-[#ffd700]">
            {maxSlots} Huecos Desbloqueados
          </div>
        ) : (
          <div className="flex items-center gap-2.5">
            <span className="text-xs font-semibold text-slate-300 whitespace-nowrap">
              Huecos de Talentos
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
        <div className="grid grid-cols-1 sm:grid-cols-3 xl:grid-cols-5 gap-3.5">
          {Array.from({ length: maxSlots }).map((_, slotIdx) => {
            const perk = activePerks[slotIdx];
            if (!perk) {
              return (
                <div
                  key={`empty-slot-${slotIdx}`}
                  className="border-2 border-dashed border-white/15 rounded-xl p-3.5 flex flex-col justify-between min-h-[126px] bg-black/25 shadow-inner"
                >
                  <div className="text-[11px] font-mono-tabular font-semibold text-slate-400">
                    HUECO #{slotIdx + 1}
                  </div>
                  <div className="text-xs text-slate-400/80">
                    {campaignMode
                      ? 'Hueco vacío — ficha talentos en La Tienda del Míster.'
                      : 'Hueco vacío — equipa un talento abajo.'}
                  </div>
                </div>
              );
            }

            const style = getPinStyle(perk.operation);
            const PinIcon = style.Icon;

            return (
              <div
                key={perk.id}
                title={perk.description}
                className={`border-2 ${style.ring} rounded-xl p-3.5 flex flex-col justify-between min-h-[126px] shadow-[0_8px_18px_rgba(0,0,0,0.45)] transition-transform duration-150 hover:-translate-y-0.5`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-mono-tabular font-bold text-slate-200">
                      <PinIcon className={`w-3.5 h-3.5 ${style.iconColor}`} aria-hidden="true" />
                      HUECO #{slotIdx + 1}
                    </span>
                    {!campaignMode && (
                      <button
                        type="button"
                        aria-label={`Quitar ${perk.name}`}
                        title={`Quitar ${perk.name}`}
                        onClick={() => onRemovePerk(slotIdx)}
                        className="p-1 rounded-md text-slate-300 hover:text-white hover:bg-white/15 transition-colors cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    )}
                  </div>

                  <div className="font-display text-lg font-bold text-white mt-1.5 leading-tight">
                    {perk.name}
                  </div>

                  <div
                    className={`inline-block mt-1.5 px-2 py-0.5 rounded border font-mono-tabular text-[11px] font-bold ${style.badge}`}
                  >
                    {formatOperationLabel(perk.operation, perk.value)}
                  </div>
                </div>

                {/* Botones de Reordenamiento */}
                <div className="flex items-center justify-between gap-1.5 mt-3 pt-2 border-t border-white/10">
                  <button
                    type="button"
                    aria-label={`Mover ${perk.name} a la izquierda`}
                    disabled={locked || slotIdx === 0}
                    onClick={() => onMovePerk(slotIdx, slotIdx - 1)}
                    className="arcade-btn-slate inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold rounded-md disabled:opacity-30 disabled:pointer-events-none transition-transform cursor-pointer"
                  >
                    <ArrowLeft className="w-3 h-3" aria-hidden="true" />
                    Izq.
                  </button>
                  <button
                    type="button"
                    aria-label={`Mover ${perk.name} a la derecha`}
                    disabled={locked || slotIdx === activePerks.length - 1}
                    onClick={() => onMovePerk(slotIdx, slotIdx + 1)}
                    className="arcade-btn-slate inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold rounded-md disabled:opacity-30 disabled:pointer-events-none transition-transform cursor-pointer"
                  >
                    Der.
                    <ArrowRight className="w-3 h-3" aria-hidden="true" />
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
              Equipar Talento:
            </span>
            {availableToAdd.length === 0 ? (
              <span className="text-xs text-slate-400">
                Todos los talentos del catálogo están equipados.
              </span>
            ) : (
              availableToAdd.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  title={item.description}
                  disabled={activePerks.length >= maxSlots}
                  onClick={() => onAddPerk(item)}
                  className="arcade-btn-slate inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg disabled:opacity-35 disabled:pointer-events-none transition-transform whitespace-nowrap cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
                  <span>{item.name}</span>
                  <span className="font-mono-tabular text-slate-300">
                    ({formatOperationLabel(item.operation, item.value)})
                  </span>
                </button>
              ))
            )}
          </div>
        )}
      </div>

      {/* Cinta de Evaluación de Izquierda a Derecha */}
      <div className="px-5 py-3.5 bg-black/35 flex flex-col gap-2.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs font-semibold text-slate-200">
            Secuencia de izquierda a derecha ({previewSourceLabel})
          </span>
          <div className="flex items-center gap-2 font-mono-tabular text-sm">
            <span className="px-2.5 py-0.5 rounded bg-[#00f0ff]/15 border border-[#00f0ff]/40 text-[#00f0ff] font-bold">
              {evaluation.fichas} PEGADA
            </span>
            <span className="text-slate-400 font-bold">×</span>
            <span className="px-2.5 py-0.5 rounded bg-[#ff3838]/20 border border-[#ff3838]/50 text-[#ff6b6b] font-bold">
              {evaluation.mult.toFixed(2)} MULT
            </span>
            <span className="text-slate-400 font-bold">=</span>
            <span className="px-3 py-0.5 rounded bg-[#ffd700]/15 border border-[#ffd700]/50 text-[#ffd700] font-bold shadow-[0_0_12px_rgba(255,215,0,0.25)]">
              {previewPeligro} PELIGRO
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs font-mono-tabular">
          <div className="px-2.5 py-1.5 bg-white/5 border border-white/12 rounded-lg text-slate-200">
            Base: <span className="text-[#00f0ff] font-bold">{previewBaseFichas}</span> ×{' '}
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
                  {formatOperationLabel(step.operation, step.value)}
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
