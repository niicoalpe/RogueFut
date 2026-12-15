import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  ClipboardList,
  Compass,
  Flame,
  Handshake,
  Lock,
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
  PLAYBOOK_COMBO_RULES,
  RulesLang,
  SYNERGY_TAG_ORDER,
  SYNERGY_TAG_RULES,
} from '../core/rulesMetadata';
import { PokerComboId, SynergyTag } from '../core/types';
import { useI18n } from '../i18n';
import type { TranslationKey } from '../i18n/es';
import {
  isBasicCombo,
  loadDiscoveredCombos,
  PLAYBOOK_ID_TO_COMBO_ID,
  TOTAL_DISCOVERABLE_COMBOS,
} from '../utils/comboDiscovery';
import { PegadaIcon } from './PegadaIcon';

interface ComboPlaybookModalProps {
  open: boolean;
  lang?: RulesLang;
  discoveredCombos?: readonly PokerComboId[];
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
  label?: string;
  labelKey?: TranslationKey;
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
  // 4 combos básicos visibles desde el inicio
  {
    id: 'jugada-pizarra',
    icon: <Compass className="w-4 h-4 text-[#ffd700]" aria-hidden="true" />,
    accentBorder: 'border-[#ffd700]/45 bg-amber-950/20',
    cards: [
      { labelKey: 'playbook.card.gkDef', tone: 'DEF' },
      { labelKey: 'playbook.card.mid', tone: 'MED' },
      { labelKey: 'playbook.card.fwd', tone: 'DEL' },
    ],
    ordered: true,
  },
  {
    id: 'contragolpe-directo',
    icon: <Zap className="w-4 h-4 text-[#00f0ff]" aria-hidden="true" />,
    accentBorder: 'border-sky-400/35 bg-sky-950/20',
    cards: [
      { labelKey: 'playbook.card.def', tone: 'DEF' },
      { labelKey: 'playbook.card.fwd', tone: 'DEL' },
    ],
  },
  {
    id: 'pared-corta',
    icon: <Handshake className="w-4 h-4 text-[#00f0ff]" aria-hidden="true" />,
    accentBorder: 'border-[#00f0ff]/40 bg-cyan-950/20',
    cards: [
      { labelKey: 'playbook.card.mid', tone: 'MED' },
      { labelKey: 'playbook.card.mid', tone: 'MED' },
    ],
  },
  {
    id: 'doble-delantero',
    icon: <Swords className="w-4 h-4 text-rose-400" aria-hidden="true" />,
    accentBorder: 'border-rose-400/35 bg-rose-950/20',
    cards: [
      { labelKey: 'playbook.card.fwd', tone: 'DEL' },
      { labelKey: 'playbook.card.fwd', tone: 'DEL' },
    ],
  },
  // 10 combos descubribles (ocultos como ??? hasta activarlos en partida)
  {
    id: 'tridente-ofensivo',
    icon: <Swords className="w-4 h-4 text-rose-400" aria-hidden="true" />,
    accentBorder: 'border-rose-400/35 bg-rose-950/20',
    cards: [
      { labelKey: 'playbook.card.fwd', tone: 'DEL' },
      { labelKey: 'playbook.card.fwd', tone: 'DEL' },
      { labelKey: 'playbook.card.fwd', tone: 'DEL' },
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
      { labelKey: 'playbook.card.cant', tone: 'CANTERANO' },
      { labelKey: 'playbook.card.cant', tone: 'CANTERANO' },
    ],
  },
  {
    id: 'sociedad-galactica',
    icon: <Star className="w-4 h-4 text-[#ffd700]" aria-hidden="true" />,
    accentBorder: 'border-[#ffd700]/40 bg-yellow-950/20',
    cards: [
      { labelKey: 'playbook.card.crack', tone: 'CRACK' },
      { labelKey: 'playbook.card.crack', tone: 'CRACK' },
    ],
  },
  {
    id: 'muro-infranqueable',
    icon: <Shield className="w-4 h-4 text-sky-300" aria-hidden="true" />,
    accentBorder: 'border-sky-400/40 bg-sky-950/25',
    cards: [
      { labelKey: 'playbook.card.wall', tone: 'MURO' },
      { labelKey: 'playbook.card.wall', tone: 'MURO' },
    ],
  },
  {
    id: 'tanque-rompedor',
    icon: <Flame className="w-4 h-4 text-orange-400" aria-hidden="true" />,
    accentBorder: 'border-orange-400/45 bg-orange-950/25',
    cards: [
      { labelKey: 'playbook.card.pass', tone: 'ANY' },
      { labelKey: 'playbook.card.tank', tone: 'TANQUE' },
    ],
    ordered: true,
  },
];

const SECONDARY_COMBO_IDS = [
  'transicion-perfecta',
  'contragolpe-letal',
  'control-total',
] as const;

type PlaybookTab = 'combos' | 'synergies';

interface TouchOrderStepSpec {
  labelKey: TranslationKey;
  bonusKey: TranslationKey;
  blockClass: string;
  bonusClass: string;
}

const TOUCH_ORDER_STEPS: readonly TouchOrderStepSpec[] = [
  {
    labelKey: 'playbook.touchOrder.0',
    bonusKey: 'playbook.touchOrder.0.bonus',
    blockClass: 'border-blue-400/50 bg-blue-950/45 text-blue-100',
    bonusClass: 'text-[#00f0ff]',
  },
  {
    labelKey: 'playbook.touchOrder.1',
    bonusKey: 'playbook.touchOrder.1.bonus',
    blockClass: 'border-amber-400/50 bg-amber-950/40 text-amber-100',
    bonusClass: 'text-amber-300',
  },
  {
    labelKey: 'playbook.touchOrder.2',
    bonusKey: 'playbook.touchOrder.2.bonus',
    blockClass: 'border-rose-400/50 bg-rose-950/40 text-rose-100',
    bonusClass: 'text-[#ff6b6b]',
  },
];

interface SynergyCardMeta {
  bonusKey: TranslationKey;
  condKey: TranslationKey;
  cardClass: string;
  titleClass: string;
  bonusClass: string;
}

const SYNERGY_CARD_META: Record<SynergyTag, SynergyCardMeta> = {
  Canterano: {
    bonusKey: 'playbook.synergy.Canterano.bonus',
    condKey: 'playbook.synergy.Canterano.cond',
    cardClass: 'border-emerald-400/40 bg-emerald-950/30',
    titleClass: 'text-[#34d399]',
    bonusClass: 'text-[#00f0ff]',
  },
  Muro: {
    bonusKey: 'playbook.synergy.Muro.bonus',
    condKey: 'playbook.synergy.Muro.cond',
    cardClass: 'border-sky-400/40 bg-sky-950/30',
    titleClass: 'text-sky-300',
    bonusClass: 'text-[#ffd700]',
  },
  Tanque: {
    bonusKey: 'playbook.synergy.Tanque.bonus',
    condKey: 'playbook.synergy.Tanque.cond',
    cardClass: 'border-orange-400/40 bg-orange-950/30',
    titleClass: 'text-orange-300',
    bonusClass: 'text-[#00f0ff]',
  },
  Crack: {
    bonusKey: 'playbook.synergy.Crack.bonus',
    condKey: 'playbook.synergy.Crack.cond',
    cardClass: 'border-[#ffd700]/45 bg-amber-950/30',
    titleClass: 'text-[#fde047]',
    bonusClass: 'text-[#ff6b6b]',
  },
  Veterano: {
    bonusKey: 'playbook.synergy.Veterano.bonus',
    condKey: 'playbook.synergy.Veterano.cond',
    cardClass: 'border-violet-400/40 bg-violet-950/30',
    titleClass: 'text-violet-300',
    bonusClass: 'text-amber-300',
  },
  Bocazas: {
    bonusKey: 'playbook.synergy.Bocazas.bonus',
    condKey: 'playbook.synergy.Bocazas.cond',
    cardClass: 'border-rose-400/40 bg-rose-950/30',
    titleClass: 'text-rose-300',
    bonusClass: 'text-[#ff6b6b]',
  },
};

export const ComboPlaybookModal: React.FC<ComboPlaybookModalProps> =
  React.memo(({ open, lang, discoveredCombos, onClose }) => {
    const { t, lang: ctxLang } = useI18n();
    const activeLang = lang ?? ctxLang;
    const [activeTab, setActiveTab] = useState<PlaybookTab>('combos');
    const effectiveDiscovered = useMemo(() => {
      const list = discoveredCombos ?? loadDiscoveredCombos();
      return new Set<PokerComboId>(list);
    }, [discoveredCombos, open]);
    const discoveredCount = effectiveDiscovered.size;

    useEffect(() => {
      if (!open) {
        setActiveTab('combos');
      }
    }, [open]);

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
        <div className="relative shrink-0 px-3.5 pt-3.5 pb-2.5 sm:px-7 sm:pt-5 sm:pb-3 mland:px-4 mland:pt-2.5 mland:pb-2 border-b border-white/15 space-y-2.5 mland:space-y-1.5">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-[#ffd700] min-w-0">
              <ClipboardList className="w-5 h-5 sm:w-6 sm:h-6 shrink-0" aria-hidden="true" />
              <h2
                id="combo-playbook-title"
                className="font-display text-lg sm:text-2xl mland:text-lg font-extrabold tracking-wide text-white leading-tight truncate"
              >
                {t('playbook.title')}
              </h2>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label={t('playbook.closeAria')}
              className="tablet-touch-target w-10 h-10 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 flex items-center justify-center text-slate-200 hover:text-white transition-colors cursor-pointer shrink-0 focus-visible:outline-2 focus-visible:outline-[#ffd700]"
            >
              <X className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>

          {/* 2 Pestañas limpias */}
          <div
            role="tablist"
            aria-label={t('playbook.title')}
            className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-black/45 border border-white/15"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'combos'}
              onClick={() => setActiveTab('combos')}
              className={`min-h-[38px] px-3 py-1.5 rounded-xl font-display text-xs sm:text-sm font-extrabold tracking-wide transition-colors cursor-pointer ${
                activeTab === 'combos'
                  ? 'bg-[#ffd700]/20 border border-[#ffd700]/75 text-[#ffd700] shadow-sm'
                  : 'border border-transparent text-slate-300 hover:text-white hover:bg-white/5'
              }`}
            >
              {t('playbook.tabCombos', {
                discovered: discoveredCount,
                total: TOTAL_DISCOVERABLE_COMBOS,
              })}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'synergies'}
              onClick={() => setActiveTab('synergies')}
              className={`min-h-[38px] px-3 py-1.5 rounded-xl font-display text-xs sm:text-sm font-extrabold tracking-wide transition-colors cursor-pointer ${
                activeTab === 'synergies'
                  ? 'bg-[#34d399]/20 border border-[#34d399]/75 text-[#34d399] shadow-sm'
                  : 'border border-transparent text-slate-300 hover:text-white hover:bg-white/5'
              }`}
            >
              {t('playbook.tabSynergies')}
            </button>
          </div>
        </div>

        <div className="relative flex-1 min-h-0 overflow-y-auto px-3.5 py-3 sm:px-7 sm:py-5 mland:px-4 mland:py-2.5">
          {activeTab === 'combos' ? (
            <div role="tabpanel" className="space-y-3.5 mland:space-y-2.5">
              {/* Una sola línea corta de intro */}
              <p className="text-xs sm:text-sm mland:text-xs text-emerald-100/80">
                {t('playbook.subtitle')}
              </p>

              {/* Rejilla de Jugadas Ilustradas */}
              <div className="grid grid-cols-1 mland:grid-cols-2 md:grid-cols-2 gap-3.5 mland:gap-2.5">
                {PLAYBOOK_ENTRIES.map((entry) => {
                  const comboId = PLAYBOOK_ID_TO_COMBO_ID[entry.id];
                  const isDiscovered = !comboId || effectiveDiscovered.has(comboId);
                  const isBasic = Boolean(comboId && isBasicCombo(comboId));
                  const rule = PLAYBOOK_COMBO_RULES[entry.id];
                  const title = rule ? rule.title[activeLang] : entry.id;
                  const requirement = rule ? rule.requirement[activeLang] : '';
                  const pegadaText = rule?.pegadaText?.[activeLang];
                  const multText = rule?.multText?.[activeLang];

                  if (!isDiscovered) {
                    return (
                      <div
                        key={entry.id}
                        className="rounded-2xl border border-white/15 bg-slate-950/65 p-3.5 sm:p-4 mland:p-2.5 flex flex-col justify-between gap-2.5"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <Lock className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
                              <h3 className="font-display text-lg sm:text-xl mland:text-base font-bold text-slate-300 leading-tight">
                                ???
                              </h3>
                            </div>
                            <p className="text-xs text-slate-400 mt-1">
                              {t('playbook.lockedComboHint')}
                            </p>
                          </div>
                          <span className="px-2 py-0.5 rounded-lg bg-slate-900 border border-white/15 font-mono-tabular text-xs font-extrabold text-slate-400 shrink-0">
                            ???
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5 pt-2 border-t border-white/10">
                          {entry.cards.map((_, idx) => (
                            <div
                              key={`${entry.id}-locked-${idx}`}
                              className="h-9 sm:h-10 min-w-[34px] px-2 rounded-lg border-2 border-slate-700/80 bg-slate-900/90 flex items-center justify-center font-display text-xs font-extrabold text-slate-500"
                            >
                              ?
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  }

                  return (
                    <div
                      key={entry.id}
                      className={`rounded-2xl border p-3.5 sm:p-4 mland:p-2.5 flex flex-col justify-between gap-3 mland:gap-2 ${entry.accentBorder}`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            {entry.icon}
                            <h3 className="font-display text-lg sm:text-xl mland:text-base font-bold text-white leading-tight break-words">
                              {title}
                            </h3>
                            {isBasic && (
                              <span className="px-1.5 py-0.5 rounded bg-emerald-950/90 border border-[#34d399]/50 font-mono-tabular text-[10px] font-bold text-[#34d399]">
                                {t('playbook.basicBadge')}
                              </span>
                            )}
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
                              <span>{c.labelKey ? t(c.labelKey) : c.label}</span>
                            </div>
                          </React.Fragment>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Otros combos descubribles (3 restantes hasta 14) */}
              <div className="pt-3 border-t border-white/15 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-emerald-100/85">
                <span className="inline-flex items-center gap-1 font-bold text-[#ffd700]">
                  <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                  {t('playbook.otherCombosLabel')}
                </span>
                {SECONDARY_COMBO_IDS.map((playbookId, idx) => {
                  const mappedId = PLAYBOOK_ID_TO_COMBO_ID[playbookId];
                  const unlocked = !mappedId || effectiveDiscovered.has(mappedId);
                  const c = PLAYBOOK_COMBO_RULES[playbookId];
                  const reward = c.pegadaText?.[activeLang] ?? c.multText?.[activeLang] ?? '';
                  return (
                    <React.Fragment key={playbookId}>
                      {idx > 0 && <span aria-hidden="true">·</span>}
                      <span className={unlocked ? '' : 'text-slate-400 font-mono-tabular'}>
                        {unlocked
                          ? `${c.title[activeLang]} (${c.requirement[activeLang]}: ${reward})`
                          : '???'}
                      </span>
                    </React.Fragment>
                  );
                })}
              </div>
            </div>
          ) : (
            <div role="tabpanel" className="space-y-4 mland:space-y-3">
              {/* 1. Orden de toque: mini-diagrama horizontal de 3 bloques conectados con flechas */}
              <section className="space-y-2">
                <h3 className="font-display text-xs sm:text-sm font-extrabold uppercase tracking-wider text-[#00f0ff]">
                  {t('playbook.touchOrderLabel')}
                </h3>
                <div className="flex items-stretch justify-between gap-1.5 sm:gap-2.5">
                  {TOUCH_ORDER_STEPS.map((step, idx) => (
                    <React.Fragment key={step.labelKey}>
                      {idx > 0 && (
                        <div className="flex items-center justify-center shrink-0 text-[#ffd700] font-extrabold text-sm sm:text-base">
                          <span aria-hidden="true">→</span>
                        </div>
                      )}
                      <div
                        className={`flex-1 min-w-0 rounded-2xl border px-2 py-2.5 sm:px-3.5 sm:py-3 flex flex-col items-center justify-center text-center gap-1 ${step.blockClass}`}
                      >
                        <span className="text-[11px] sm:text-xs font-bold leading-tight">
                          {t(step.labelKey)}
                        </span>
                        <span
                          className={`font-mono-tabular text-sm sm:text-lg font-extrabold leading-none ${step.bonusClass}`}
                        >
                          {t(step.bonusKey)}
                        </span>
                      </div>
                    </React.Fragment>
                  ))}
                </div>
              </section>

              {/* 2. Sinergias de Etiqueta (2+ en jugada): cuadrícula grid-cols-2 gap-2 */}
              <section className="space-y-2">
                <h3 className="font-display text-xs sm:text-sm font-extrabold uppercase tracking-wider text-[#34d399]">
                  {t('playbook.synergiesTitle')}
                </h3>
                <div className="grid grid-cols-2 gap-2">
                  {SYNERGY_TAG_ORDER.map((tagKey) => {
                    const rule = SYNERGY_TAG_RULES[tagKey];
                    const meta = SYNERGY_CARD_META[tagKey];
                    return (
                      <div
                        key={tagKey}
                        className={`rounded-2xl border px-3 py-2.5 sm:px-3.5 sm:py-3 flex flex-col justify-between gap-1 ${meta.cardClass}`}
                      >
                        <div className={`font-display text-xs sm:text-sm font-extrabold uppercase tracking-wide ${meta.titleClass}`}>
                          {rule.label[activeLang]}
                        </div>
                        <div className={`font-mono-tabular text-lg sm:text-xl font-black leading-tight ${meta.bonusClass}`}>
                          {t(meta.bonusKey)}
                        </div>
                        <div className="text-[11px] sm:text-xs text-slate-200/80 leading-tight">
                          {t(meta.condKey)}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>

              {/* 3. Bonos de atributos: 2 píldoras/tarjetas compactas en fila */}
              <section className="space-y-2">
                <h3 className="font-display text-xs sm:text-sm font-extrabold uppercase tracking-wider text-amber-300">
                  {t('playbook.attrBonusLabel')}
                </h3>
                <div className="grid grid-cols-2 gap-2">
                  <div className="rounded-2xl border border-[#00f0ff]/40 bg-[#042f38]/55 px-3 py-2.5 sm:px-4 sm:py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
                    <span className="inline-flex items-center self-start px-2 py-0.5 rounded-lg bg-black/45 border border-[#00f0ff]/45 font-mono-tabular text-xs font-extrabold text-[#00f0ff]">
                      {t('playbook.attr.fisLabel')}
                    </span>
                    <span className="font-mono-tabular text-sm sm:text-base font-black text-white">
                      {t('playbook.attr.fisBonus')}
                    </span>
                  </div>
                  <div className="rounded-2xl border border-amber-400/40 bg-amber-950/35 px-3 py-2.5 sm:px-4 sm:py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
                    <span className="inline-flex items-center self-start px-2 py-0.5 rounded-lg bg-black/45 border border-amber-400/45 font-mono-tabular text-xs font-extrabold text-amber-300">
                      {t('playbook.attr.menLabel')}
                    </span>
                    <span className="font-mono-tabular text-xs sm:text-sm font-black text-white leading-tight">
                      {t('playbook.attr.menBonus')}
                    </span>
                  </div>
                </div>
              </section>
            </div>
          )}
        </div>

        {/* Botón inferior fijo */}
        <div className="relative shrink-0 px-3.5 py-2.5 sm:px-7 sm:py-4 mland:py-2 bg-black/45 border-t border-white/15 flex justify-center">
          <button
            type="button"
            onClick={onClose}
            className="tablet-touch-target min-h-[42px] arcade-btn-emerald px-8 py-2.5 rounded-2xl font-display text-lg sm:text-xl font-bold tracking-wide cursor-pointer focus-visible:outline-2 focus-visible:outline-[#ffd700]"
          >
            {t('playbook.closeBtn')}
          </button>
        </div>
      </div>
    </div>
  );
});
ComboPlaybookModal.displayName = 'ComboPlaybookModal';
