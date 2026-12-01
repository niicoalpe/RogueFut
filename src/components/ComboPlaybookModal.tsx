import React, { useEffect } from 'react';
import {
  ArrowRight,
  ClipboardList,
  Compass,
  Flame,
  Handshake,
  RefreshCw,
  Shield,
  Sparkles,
  Sprout,
  Star,
  Swords,
  X,
  Zap,
} from 'lucide-react';
import {
  ATTRIBUTE_RULES,
  PLAYBOOK_COMBO_RULES,
  RulesLang,
  SYNERGY_TAG_ORDER,
  SYNERGY_TAG_RULES,
} from '../core/rulesMetadata';
import { PegadaIcon } from './PegadaIcon';

interface ComboPlaybookModalProps {
  open: boolean;
  lang?: RulesLang;
  onClose: () => void;
}

type MiniCardTone =
  | 'DEF'
  | 'MED'
  | 'DEL'
  | 'ANY'
  | 'CAL60'
  | 'CANTERANO'
  | 'CRACK'
  | 'MURO'
  | 'TANQUE';

interface MiniCardSpec {
  label: string;
  tone: MiniCardTone;
}

interface PlaybookEntry {
  id: string;
  icon: React.ReactNode;
  accentBorder: string;
  cards: MiniCardSpec[];
  ordered?: boolean;
  linkedPairs?: boolean;
}

const MINI_CARD_STYLES: Record<MiniCardTone, string> = {
  DEF: 'bg-[#3b82f6] text-white border-blue-200/70',
  MED: 'bg-[#f59e0b] text-slate-950 border-amber-200/80',
  DEL: 'bg-[#ef4444] text-white border-rose-200/70',
  ANY: 'bg-slate-700 text-slate-100 border-slate-400/60',
  CAL60: 'bg-cyan-900 text-[#00f0ff] border-[#00f0ff]/80',
  CANTERANO: 'bg-emerald-700 text-emerald-50 border-emerald-300/70',
  CRACK: 'bg-gradient-to-b from-[#fde047] to-[#eab308] text-slate-950 border-white/80',
  MURO: 'bg-sky-800 text-sky-50 border-sky-300/70',
  TANQUE: 'bg-orange-700 text-orange-50 border-orange-300/75',
};

const PLAYBOOK_ENTRIES: PlaybookEntry[] = [
  {
    id: 'jugada-pizarra',
    icon: <Compass className="w-4 h-4 text-[#ffd700]" aria-hidden="true" />,
    accentBorder: 'border-[#ffd700]/45 bg-amber-950/20',
    cards: [
      { label: 'POR/DEF', tone: 'DEF' },
      { label: 'MED', tone: 'MED' },
      { label: 'DEL', tone: 'DEL' },
    ],
    ordered: true,
  },
  {
    id: 'contragolpe-directo',
    icon: <Zap className="w-4 h-4 text-[#00f0ff]" aria-hidden="true" />,
    accentBorder: 'border-sky-400/35 bg-sky-950/20',
    cards: [
      { label: 'DEF', tone: 'DEF' },
      { label: 'DEL', tone: 'DEL' },
    ],
  },
  {
    id: 'pared-rapida',
    icon: <Handshake className="w-4 h-4 text-[#00f0ff]" aria-hidden="true" />,
    accentBorder: 'border-[#00f0ff]/40 bg-cyan-950/20',
    cards: [
      { label: 'MED', tone: 'MED' },
      { label: 'MED', tone: 'MED' },
    ],
    ordered: true,
    linkedPairs: true,
  },
  {
    id: 'tridente-ofensivo',
    icon: <Swords className="w-4 h-4 text-rose-400" aria-hidden="true" />,
    accentBorder: 'border-rose-400/35 bg-rose-950/20',
    cards: [
      { label: 'DEL', tone: 'DEL' },
      { label: 'DEL', tone: 'DEL' },
      { label: 'DEL', tone: 'DEL' },
    ],
  },
  {
    id: 'tiki-taka-total',
    icon: <RefreshCw className="w-4 h-4 text-[#34d399]" aria-hidden="true" />,
    accentBorder: 'border-[#34d399]/40 bg-emerald-950/25',
    cards: [
      { label: '60+', tone: 'CAL60' },
      { label: '60+', tone: 'CAL60' },
      { label: '60+', tone: 'CAL60' },
      { label: '60+', tone: 'CAL60' },
    ],
  },
  {
    id: 'asedio-masivo',
    icon: <Shield className="w-4 h-4 text-amber-300" aria-hidden="true" />,
    accentBorder: 'border-amber-400/40 bg-amber-950/20',
    cards: [
      { label: '1', tone: 'ANY' },
      { label: '2', tone: 'ANY' },
      { label: '3', tone: 'ANY' },
      { label: '4', tone: 'ANY' },
      { label: '5+', tone: 'ANY' },
    ],
  },
  {
    id: 'quimica-cantera',
    icon: <Sprout className="w-4 h-4 text-[#34d399]" aria-hidden="true" />,
    accentBorder: 'border-emerald-400/35 bg-emerald-950/20',
    cards: [
      { label: 'CANT', tone: 'CANTERANO' },
      { label: 'CANT', tone: 'CANTERANO' },
    ],
  },
  {
    id: 'sociedad-galactica',
    icon: <Star className="w-4 h-4 text-[#ffd700]" aria-hidden="true" />,
    accentBorder: 'border-[#ffd700]/40 bg-yellow-950/20',
    cards: [
      { label: 'CRACK', tone: 'CRACK' },
      { label: 'CRACK', tone: 'CRACK' },
    ],
  },
  {
    id: 'muro-infranqueable',
    icon: <Shield className="w-4 h-4 text-sky-300" aria-hidden="true" />,
    accentBorder: 'border-sky-400/40 bg-sky-950/25',
    cards: [
      { label: 'MURO', tone: 'MURO' },
      { label: 'MURO', tone: 'MURO' },
    ],
  },
  {
    id: 'tanque-rompedor',
    icon: <Flame className="w-4 h-4 text-orange-400" aria-hidden="true" />,
    accentBorder: 'border-orange-400/45 bg-orange-950/25',
    cards: [
      { label: 'PASE', tone: 'ANY' },
      { label: 'TANQUE', tone: 'TANQUE' },
    ],
    ordered: true,
  },
];

const SECONDARY_COMBO_IDS = [
  'pared-corta',
  'doble-delantero',
  'transicion-perfecta',
  'contragolpe-letal',
  'control-total',
] as const;

const PLAYBOOK_TEXTS = {
  es: {
    title: 'PIZARRA TÁCTICA DEL MÍSTER — GUÍA DE COMBOS',
    subtitle:
      'Combina entre 2 y 5 cromos en cualquier ataque (hasta 6 en 5-3-2 con DEF). Los combos compatibles se acumulan con las sinergias de etiqueta y aplican compresión suave (soft-cap) al apilar multiplicadores.',
    closeAria: 'Cerrar pizarra',
    closeBtn: 'Cerrar Pizarra',
    otherCombosLabel: 'Otros combos activos:',
    synergiesTitle: 'Sinergias de Etiqueta (2+ en jugada · acumulables con su Combo de Pizarra):',
    stackNote: '+ combo:',
    touchOrderLabel: 'Bonos por orden de toque:',
    touchOrderItems: [
      '1º DEF o POR (+25 Pegada)',
      'Cada MED intermedio (+0.35 Mult)',
      'Último cromo DEL (+50% Calidad)',
    ],
    attrBonusLabel: 'Bonos de atributos:',
  },
  en: {
    title: "GAFFER'S PLAYBOOK — COMBO GUIDE",
    subtitle:
      'Combine 2 to 5 cards in any attack (up to 6 in 5-3-2 with a DEF). Compatible combos stack with tag synergies and apply a gentle soft-cap when stacking multipliers.',
    closeAria: 'Close playbook',
    closeBtn: 'Close Playbook',
    otherCombosLabel: 'Other active combos:',
    synergiesTitle: 'Tag Synergies (2+ in play · stackable with their Playbook Combo):',
    stackNote: '+ combo:',
    touchOrderLabel: 'Touch-order bonuses:',
    touchOrderItems: [
      '1st DEF or GK (+25 Power)',
      'Each middle MID (+0.35 Mult)',
      'Last card FWD (+50% Quality)',
    ],
    attrBonusLabel: 'Attribute bonuses:',
  },
} as const;

export const ComboPlaybookModal: React.FC<ComboPlaybookModalProps> =
  React.memo(({ open, lang = 'es', onClose }) => {
    const t = PLAYBOOK_TEXTS[lang];
    useEffect(() => {
      if (!open) return;
      const handleKeyDown = (e: KeyboardEvent) => {
        if (e.key === 'Escape') {
          onClose();
        }
      };
      window.addEventListener('keydown', handleKeyDown);
      return () => window.removeEventListener('keydown', handleKeyDown);
    }, [open, onClose]);

    if (!open) return null;

    return (
      <div
        className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-5 overlay-safe-padding bg-black/85"
        onClick={onClose}
        role="presentation"
      >
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="combo-playbook-title"
          onClick={(e) => e.stopPropagation()}
          className="gpu-layer relative w-full max-w-4xl max-h-[92dvh] flex flex-col overflow-hidden rounded-3xl border-2 border-[#ffd700]/70 bg-gradient-to-b from-[#07261a] via-[#061b13] to-[#04120d] shadow-[0_14px_32px_rgba(0,0,0,0.75)] text-slate-100"
        >
        {/* Textura sutil de pizarra táctica */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-20 rounded-3xl bg-[radial-gradient(circle_at_50%_0%,rgba(52,211,153,0.35),transparent_65%)]"
        />

        {/* Cabecera */}
        <div className="relative shrink-0 flex items-start justify-between gap-3 sm:gap-4 px-3.5 pt-3.5 pb-2.5 sm:px-7 sm:pt-6 sm:pb-4 mland:px-4 mland:pt-2.5 mland:pb-2 border-b border-white/15">
          <div className="space-y-1 mland:space-y-0.5 min-w-0">
            <div className="inline-flex items-center gap-2 text-[#ffd700]">
              <ClipboardList className="w-5 h-5 sm:w-6 sm:h-6 shrink-0" aria-hidden="true" />
              <h2
                id="combo-playbook-title"
                className="font-display text-xl sm:text-3xl mland:text-xl font-extrabold tracking-wide text-white leading-tight"
              >
                {t.title}
              </h2>
            </div>
            <p className="text-xs sm:text-sm mland:text-xs text-emerald-100/80">
              {t.subtitle}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={t.closeAria}
            className="tablet-touch-target w-10 h-10 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 flex items-center justify-center text-slate-200 hover:text-white transition-colors cursor-pointer shrink-0 focus-visible:outline-2 focus-visible:outline-[#ffd700]"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <div className="relative flex-1 min-h-0 overflow-y-auto px-3.5 py-3 sm:px-7 sm:py-5 mland:px-4 mland:py-2.5">
        {/* Rejilla de Jugadas Ilustradas */}
        <div className="grid grid-cols-1 mland:grid-cols-2 md:grid-cols-2 gap-3.5 mland:gap-2.5">
          {PLAYBOOK_ENTRIES.map((entry) => {
            const rule = PLAYBOOK_COMBO_RULES[entry.id];
            const title = rule ? rule.title[lang] : entry.id;
            const requirement = rule ? rule.requirement[lang] : '';
            const pegadaText = rule?.pegadaText?.[lang];
            const multText = rule?.multText?.[lang];
            return (
              <div
                key={entry.id}
                className={`rounded-2xl border p-3.5 sm:p-4 mland:p-2.5 flex flex-col justify-between gap-3 mland:gap-2 ${entry.accentBorder}`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      {entry.icon}
                      <h3 className="font-display text-lg sm:text-xl mland:text-base font-bold text-white leading-tight truncate">
                        {title}
                      </h3>
                    </div>
                    <p className="text-xs text-emerald-100/80 mt-0.5">
                      {requirement}
                    </p>
                  </div>

                  {/* Etiquetas de Recompensa */}
                  <div className="flex flex-col items-end gap-1 shrink-0 font-mono-tabular">
                    {pegadaText && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#042f38] border border-[#00f0ff]/65 text-xs font-extrabold text-[#00f0ff]">
                        <PegadaIcon className="w-3.5 h-3.5 shrink-0" />
                        {pegadaText}
                      </span>
                    )}
                    {multText && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#3b0a0a] border border-[#ff3838]/70 text-xs font-extrabold text-[#ff6b6b]">
                        <Flame className="w-3 h-3 shrink-0" aria-hidden="true" />
                        {multText}
                      </span>
                    )}
                  </div>
                </div>

                {/* Diagrama de Mini Cromos */}
                <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-white/10">
                  {entry.cards.map((c, idx) => (
                    <React.Fragment key={`${entry.id}-card-${idx}`}>
                      {idx > 0 && entry.ordered && (
                        <ArrowRight
                          className={`w-3.5 h-3.5 shrink-0 ${
                            entry.linkedPairs ? 'text-[#00f0ff]' : 'text-[#ffd700]'
                          }`}
                          aria-hidden="true"
                        />
                      )}
                      <div
                        className={`h-10 sm:h-11 mland:h-9 min-w-[36px] px-2 rounded-lg border-2 flex flex-col items-center justify-center shadow-md font-display text-xs font-extrabold tracking-wide ${MINI_CARD_STYLES[c.tone]}`}
                      >
                        <span>{c.label}</span>
                      </div>
                    </React.Fragment>
                  ))}
                </div>
              </div>
            );
          })}
        </div>

        {/* Referencia rápida adicional: otros combos, sinergias de etiqueta y bonos de orden */}
        <div className="mt-4 pt-3.5 border-t border-white/15 space-y-2.5 text-xs text-emerald-100/85">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="inline-flex items-center gap-1 font-bold text-[#ffd700]">
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              {t.otherCombosLabel}
            </span>
            {SECONDARY_COMBO_IDS.map((comboId, idx) => {
              const c = PLAYBOOK_COMBO_RULES[comboId];
              const reward = c.pegadaText?.[lang] ?? c.multText?.[lang] ?? '';
              return (
                <React.Fragment key={comboId}>
                  {idx > 0 && <span aria-hidden="true">·</span>}
                  <span>
                    {c.title[lang]} ({c.requirement[lang]}: {reward})
                  </span>
                </React.Fragment>
              );
            })}
          </div>

          <div className="rounded-xl bg-black/35 border border-white/10 p-2.5 space-y-1.5">
            <div className="font-bold text-[#34d399]">{t.synergiesTitle}</div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[11px]">
              {SYNERGY_TAG_ORDER.map((tagKey) => {
                const rule = SYNERGY_TAG_RULES[tagKey];
                return (
                  <div key={tagKey} className="leading-snug text-emerald-100/85">
                    <strong className="text-white">{rule.label[lang]}:</strong>{' '}
                    {rule.synergyEffect[lang]}
                    {rule.associatedCombo && (
                      <span className="text-[#ffd700] font-semibold">
                        {' '}
                        ({t.stackNote} {rule.associatedCombo.name[lang]}{' '}
                        {rule.associatedCombo.effect[lang]})
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-emerald-200/75">
            <span className="font-bold text-[#00f0ff]">{t.touchOrderLabel}</span>
            {t.touchOrderItems.map((item, idx) => (
              <React.Fragment key={item}>
                {idx > 0 && <span aria-hidden="true">·</span>}
                <span>{item}</span>
              </React.Fragment>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-emerald-200/75">
            <span className="font-bold text-amber-300">{t.attrBonusLabel}</span>
            <span>
              {ATTRIBUTE_RULES.fisico.label[lang]}: {ATTRIBUTE_RULES.fisico.hint[lang]}
            </span>
            <span aria-hidden="true">·</span>
            <span>
              {ATTRIBUTE_RULES.mentalidad.label[lang]}: {ATTRIBUTE_RULES.mentalidad.hint[lang]}
            </span>
          </div>
        </div>
        </div>

        {/* Botón inferior fijo */}
        <div className="relative shrink-0 px-3.5 py-2.5 sm:px-7 sm:py-4 mland:py-2 bg-black/45 border-t border-white/15 flex justify-center">
          <button
            type="button"
            onClick={onClose}
            className="tablet-touch-target min-h-[42px] arcade-btn-emerald px-8 py-2.5 rounded-2xl font-display text-lg sm:text-xl font-bold tracking-wide cursor-pointer focus-visible:outline-2 focus-visible:outline-[#ffd700]"
          >
            {t.closeBtn}
          </button>
        </div>
      </div>
    </div>
  );
});
ComboPlaybookModal.displayName = 'ComboPlaybookModal';
