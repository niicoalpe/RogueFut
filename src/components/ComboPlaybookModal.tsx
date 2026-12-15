import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  ChevronDown,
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
  ATTRIBUTE_RULES,
  PLAYBOOK_COMBO_RULES,
  RulesLang,
  SYNERGY_TAG_ORDER,
  SYNERGY_TAG_RULES,
} from '../core/rulesMetadata';
import { PokerComboId } from '../core/types';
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

const TOUCH_ORDER_KEYS: readonly TranslationKey[] = [
  'playbook.touchOrder.0',
  'playbook.touchOrder.1',
  'playbook.touchOrder.2',
];

export const ComboPlaybookModal: React.FC<ComboPlaybookModalProps> =
  React.memo(({ open, lang, discoveredCombos, onClose }) => {
    const { t, lang: ctxLang } = useI18n();
    const activeLang = lang ?? ctxLang;
    const [advancedOpen, setAdvancedOpen] = useState(false);
    const effectiveDiscovered = useMemo(() => {
      const list = discoveredCombos ?? loadDiscoveredCombos();
      return new Set<PokerComboId>(list);
    }, [discoveredCombos, open]);
    const discoveredCount = effectiveDiscovered.size;

    useEffect(() => {
      if (!open) {
        setAdvancedOpen(false);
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
        <div className="relative shrink-0 flex items-start justify-between gap-3 sm:gap-4 px-3.5 pt-3.5 pb-2.5 sm:px-7 sm:pt-6 sm:pb-4 mland:px-4 mland:pt-2.5 mland:pb-2 border-b border-white/15">
          <div className="space-y-1 mland:space-y-0.5 min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-[#ffd700]">
              <ClipboardList className="w-5 h-5 sm:w-6 sm:h-6 shrink-0" aria-hidden="true" />
              <h2
                id="combo-playbook-title"
                className="font-display text-xl sm:text-3xl mland:text-xl font-extrabold tracking-wide text-white leading-tight"
              >
                {t('playbook.title')}
              </h2>
              <span className="px-2.5 py-0.5 rounded-lg bg-[#ffd700]/20 border border-[#ffd700]/70 font-mono-tabular text-xs font-extrabold text-[#ffd700] whitespace-nowrap">
                {t('playbook.discoveredCounter', {
                  discovered: discoveredCount,
                  total: TOTAL_DISCOVERABLE_COMBOS,
                })}
              </span>
            </div>
            <p className="text-xs sm:text-sm mland:text-xs text-emerald-100/80">
              {t('playbook.subtitle')}
            </p>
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

        <div className="relative flex-1 min-h-0 overflow-y-auto px-3.5 py-3 sm:px-7 sm:py-5 mland:px-4 mland:py-2.5">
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

        {/* Referencia rápida adicional: otros combos, sinergias de etiqueta y bonos de orden */}
        <div className="mt-4 pt-3.5 border-t border-white/15 space-y-2.5 text-xs text-emerald-100/85">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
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

          {/* Acordeón cerrado por defecto: sinergias de etiqueta, bonos por orden de toque y bonos de atributos */}
          <div className="rounded-xl border border-white/15 bg-black/30 overflow-hidden">
            <button
              type="button"
              aria-expanded={advancedOpen}
              onClick={() => setAdvancedOpen((prev) => !prev)}
              className="w-full min-h-[42px] px-3 py-2.5 flex items-center justify-between gap-2 text-left text-xs font-bold text-[#34d399] hover:bg-white/5 transition-colors cursor-pointer"
            >
              <span>
                {activeLang === 'en'
                  ? advancedOpen
                    ? 'Hide synergies & advanced bonuses'
                    : 'Show synergies & advanced bonuses'
                  : advancedOpen
                  ? 'Ocultar sinergias y bonos avanzados'
                  : 'Ver sinergias y bonos avanzados'}
              </span>
              <ChevronDown
                className={`w-4 h-4 shrink-0 transition-transform duration-200 ${
                  advancedOpen ? 'rotate-180' : ''
                }`}
                aria-hidden="true"
              />
            </button>

            {advancedOpen && (
              <div className="px-3 pb-3 pt-1 space-y-2.5 border-t border-white/10">
                <div className="rounded-xl bg-black/35 border border-white/10 p-2.5 space-y-1.5">
                  <div className="font-bold text-[#34d399]">{t('playbook.synergiesTitle')}</div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[11px]">
                    {SYNERGY_TAG_ORDER.map((tagKey) => {
                      const rule = SYNERGY_TAG_RULES[tagKey];
                      const assocComboId = rule.associatedCombo
                        ? PLAYBOOK_ID_TO_COMBO_ID[rule.associatedCombo.id]
                        : undefined;
                      const assocUnlocked =
                        !assocComboId || effectiveDiscovered.has(assocComboId);
                      return (
                        <div key={tagKey} className="leading-snug text-emerald-100/85">
                          <strong className="text-white">{rule.label[activeLang]}:</strong>{' '}
                          {rule.synergyEffect[activeLang]}
                          {rule.associatedCombo && (
                            <span className="text-[#ffd700] font-semibold">
                              {' '}
                              ({t('playbook.stackNote')}{' '}
                              {assocUnlocked
                                ? `${rule.associatedCombo.name[activeLang]} ${rule.associatedCombo.effect[activeLang]}`
                                : '???'}
                              )
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-emerald-200/75">
                  <span className="font-bold text-[#00f0ff]">{t('playbook.touchOrderLabel')}</span>
                  {TOUCH_ORDER_KEYS.map((key, idx) => (
                    <React.Fragment key={key}>
                      {idx > 0 && <span aria-hidden="true">·</span>}
                      <span>{t(key)}</span>
                    </React.Fragment>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-emerald-200/75">
                  <span className="font-bold text-amber-300">{t('playbook.attrBonusLabel')}</span>
                  <span>
                    {ATTRIBUTE_RULES.fisico.label[activeLang]}: {ATTRIBUTE_RULES.fisico.hint[activeLang]}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {ATTRIBUTE_RULES.mentalidad.label[activeLang]}: {ATTRIBUTE_RULES.mentalidad.hint[activeLang]}
                  </span>
                </div>
              </div>
            )}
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
            {t('playbook.closeBtn')}
          </button>
        </div>
      </div>
    </div>
  );
});
ComboPlaybookModal.displayName = 'ComboPlaybookModal';
