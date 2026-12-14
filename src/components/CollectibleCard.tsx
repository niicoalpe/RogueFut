import React from 'react';
import { Crown, Flame, Shield, Sparkles, Sprout } from 'lucide-react';
import {
  CARD_EDITION_RULES,
  SYNERGY_TAG_RULES,
} from '../core/rulesMetadata';
import { CardEdition, PlayerCard, Position, SynergyTag } from '../core/types';
import { formatNumber, translate, useI18n } from '../i18n';

export type CardLang = 'es' | 'en';

export const POSITION_BANNER: Record<
  Position,
  { bg: string; border: string; label: string; fullName: string; text: string }
> = {
  DEL: {
    bg: 'bg-[#ef4444]',
    border: 'border-[#b91c1c]',
    label: 'DEL',
    fullName: 'Delantero',
    text: 'text-white',
  },
  MED: {
    bg: 'bg-[#f59e0b]',
    border: 'border-[#b45309]',
    label: 'MED',
    fullName: 'Medio',
    text: 'text-slate-950',
  },
  DEF: {
    bg: 'bg-[#3b82f6]',
    border: 'border-[#1d4ed8]',
    label: 'DEF',
    fullName: 'Defensa',
    text: 'text-white',
  },
  POR: {
    bg: 'bg-[#eab308]',
    border: 'border-[#a16207]',
    label: 'POR',
    fullName: 'Portero',
    text: 'text-slate-950',
  },
};

export const POSITION_LABELS_I18N: Record<
  CardLang,
  Record<Position, { label: string; fullName: string }>
> = {
  es: {
    DEL: { label: 'DEL', fullName: 'Delantero' },
    MED: { label: 'MED', fullName: 'Medio' },
    DEF: { label: 'DEF', fullName: 'Defensa' },
    POR: { label: 'POR', fullName: 'Portero' },
  },
  en: {
    DEL: { label: 'FWD', fullName: 'Forward' },
    MED: { label: 'MID', fullName: 'Midfielder' },
    DEF: { label: 'DEF', fullName: 'Defender' },
    POR: { label: 'GK', fullName: 'Goalkeeper' },
  },
};

export const EDITION_META: Record<
  CardEdition,
  { label: string; effect: string; sealColor: string }
> = {
  NORMAL: {
    label: CARD_EDITION_RULES.NORMAL.label.es,
    effect: CARD_EDITION_RULES.NORMAL.shortEffect.es,
    sealColor: 'text-slate-600',
  },
  FOIL: {
    label: CARD_EDITION_RULES.FOIL.label.es,
    effect: CARD_EDITION_RULES.FOIL.shortEffect.es,
    sealColor: 'text-cyan-800',
  },
  HOLOGRAFICO: {
    label: CARD_EDITION_RULES.HOLOGRAFICO.label.es,
    effect: CARD_EDITION_RULES.HOLOGRAFICO.shortEffect.es,
    sealColor: 'text-fuchsia-700',
  },
  CANTERANO: {
    label: CARD_EDITION_RULES.CANTERANO.label.es,
    effect: CARD_EDITION_RULES.CANTERANO.shortEffect.es,
    sealColor: 'text-emerald-800',
  },
  MALDITO: {
    label: CARD_EDITION_RULES.MALDITO.label.es,
    effect: CARD_EDITION_RULES.MALDITO.shortEffect.es,
    sealColor: 'text-purple-200',
  },
};

export const EDITION_META_I18N: Record<
  CardLang,
  Record<CardEdition, { label: string; effect: string }>
> = {
  es: {
    NORMAL: {
      label: CARD_EDITION_RULES.NORMAL.label.es,
      effect: CARD_EDITION_RULES.NORMAL.shortEffect.es,
    },
    FOIL: {
      label: CARD_EDITION_RULES.FOIL.label.es,
      effect: CARD_EDITION_RULES.FOIL.shortEffect.es,
    },
    HOLOGRAFICO: {
      label: CARD_EDITION_RULES.HOLOGRAFICO.label.es,
      effect: CARD_EDITION_RULES.HOLOGRAFICO.shortEffect.es,
    },
    CANTERANO: {
      label: CARD_EDITION_RULES.CANTERANO.label.es,
      effect: CARD_EDITION_RULES.CANTERANO.shortEffect.es,
    },
    MALDITO: {
      label: CARD_EDITION_RULES.MALDITO.label.es,
      effect: CARD_EDITION_RULES.MALDITO.shortEffect.es,
    },
  },
  en: {
    NORMAL: {
      label: CARD_EDITION_RULES.NORMAL.label.en,
      effect: CARD_EDITION_RULES.NORMAL.shortEffect.en,
    },
    FOIL: {
      label: CARD_EDITION_RULES.FOIL.label.en,
      effect: CARD_EDITION_RULES.FOIL.shortEffect.en,
    },
    HOLOGRAFICO: {
      label: CARD_EDITION_RULES.HOLOGRAFICO.label.en,
      effect: CARD_EDITION_RULES.HOLOGRAFICO.shortEffect.en,
    },
    CANTERANO: {
      label: CARD_EDITION_RULES.CANTERANO.label.en,
      effect: CARD_EDITION_RULES.CANTERANO.shortEffect.en,
    },
    MALDITO: {
      label: CARD_EDITION_RULES.MALDITO.label.en,
      effect: CARD_EDITION_RULES.MALDITO.shortEffect.en,
    },
  },
};

const TRAIT_ABBREVIATIONS: Record<string, string> = {
  'Guante de Hierro': 'G. Hierro',
  'Saque en Largo': 'Saque Largo',
  'Reflejos Felinos': 'Refl. Felinos',
  'Muro Bajo Palos': 'Muro Palos',
  'Voz de Mando': 'Voz Mando',
  'Cerrojo Imbatible': 'Cerrojo Imb.',
  'Salida Lavolpiana': 'Sal. Lavolp.',
  'Barrida Limpia': 'Barr. Limpia',
  'Cobertura Total': 'Cob. Total',
  'Central Mariscal': 'Cent. Marisc.',
  'Anticipación Pura': 'Antic. Pura',
  'Cierre a Destiempo': 'Cierre Dest.',
  'Pared Blindada': 'Pared Blind.',
  'Visión de Túnel': 'Vis. Túnel',
  'Pared Eléctrica': 'Pared Eléc.',
  'Motor Inagotable': 'Motor Inag.',
  'Pase Filtrado': 'Pase Filtr.',
  'Brújula Táctica': 'Brúj. Táct.',
  'Control Orientado': 'Ctrl. Orient.',
  'Llegada de Segunda Línea': '2ª Línea',
  'Pivote Organizador': 'Pivote Org.',
  'Disparo a la Escuadra': 'Disp. Escuadra',
  'Vaselina Letal': 'Vaselina Let.',
  'Instinto de Área': 'Inst. Área',
  'Desmarque Fantasma': 'Desm. Fant.',
  'Remate de Tijera': 'Rem. Tijera',
  'Olfato de Gol': 'Olfato Gol',
};

const STOP_WORDS = new Set(['de', 'del', 'la', 'las', 'el', 'los', 'en', 'a', 'y']);

export function abbreviateTrait(trait: string): string {
  const trimmed = trait.trim();
  if (!trimmed) return '';
  if (TRAIT_ABBREVIATIONS[trimmed]) return TRAIT_ABBREVIATIONS[trimmed];
  const words = trimmed.split(/\s+/).filter((w) => !STOP_WORDS.has(w.toLowerCase()));
  if (words.length === 0) return trimmed;
  if (words.length === 1) {
    return words[0].length > 9 ? `${words[0].slice(0, 7)}.` : words[0];
  }
  return words
    .map((w, idx) =>
      idx === 0 && w.length > 4
        ? `${w.slice(0, 4)}.`
        : w.length > 6
        ? `${w.slice(0, 5)}.`
        : w
    )
    .join(' ');
}

export function getCardDisplayMeta(
  card: PlayerCard,
  lang: CardLang = 'es'
): {
  editionLabel: string | null;
  filteredTags: SynergyTag[];
} {
  const editionLabel =
    card.edition === 'NORMAL' ? null : EDITION_META_I18N[lang][card.edition].label;
  const canonicalEditionLabel =
    card.edition === 'NORMAL' ? null : EDITION_META[card.edition].label;
  const normalizedEdition = canonicalEditionLabel?.toLowerCase() ?? null;
  const filteredTags = normalizedEdition
    ? card.tags.filter((tag) => tag.toLowerCase() !== normalizedEdition)
    : [...card.tags];
  return { editionLabel, filteredTags };
}

interface CardMetaLineProps {
  nationalityCode?: string;
  tags: readonly string[];
  trait?: string;
  lang?: CardLang;
  className?: string;
  isMaldito?: boolean;
  isDarkSurface?: boolean;
  blockedByBossModifier?: boolean;
}

export const CardMetaLine: React.FC<CardMetaLineProps> = ({
  tags,
  trait,
  lang,
  className = '',
  isMaldito = false,
  isDarkSurface = false,
  blockedByBossModifier = false,
}) => {
  const { lang: ctxLang } = useI18n();
  const activeLang: CardLang = lang ?? ctxLang;
  const hasTags = tags && tags.length > 0;
  const hasTrait = Boolean(trait && trait.trim());

  if (!hasTags && !hasTrait) return null;

  const darkSurface = isMaldito || isDarkSurface;

  const tagChipClass = blockedByBossModifier
    ? darkSurface
      ? 'bg-rose-950/85 text-rose-200 border border-rose-400/50'
      : 'bg-rose-100/90 text-rose-800 border border-rose-500/40'
    : isMaldito
    ? 'bg-purple-900/75 text-[#00f0ff] border border-purple-400/45'
    : isDarkSurface
    ? 'bg-emerald-900/80 text-emerald-100 border border-emerald-400/40'
    : 'bg-emerald-950/10 text-emerald-900 border border-emerald-800/20';

  const traitChipClass = blockedByBossModifier
    ? darkSurface
      ? 'bg-rose-950/85 text-rose-200 border border-rose-400/50'
      : 'bg-rose-100/90 text-rose-800 border border-rose-500/40'
    : isMaldito
    ? 'bg-purple-900/75 text-purple-100 border border-purple-300/45'
    : isDarkSurface
    ? 'bg-amber-900/75 text-amber-100 border border-amber-400/45'
    : 'bg-amber-500/15 text-amber-950 border border-amber-600/25';

  return (
    <div className={`flex flex-wrap items-center gap-1 min-w-0 max-w-full ${className}`}>
      {tags.map((tag) => {
        const localizedTag =
          tag in SYNERGY_TAG_RULES
            ? SYNERGY_TAG_RULES[tag as SynergyTag].label[activeLang]
            : tag;
        return (
          <span
            key={tag}
            className={`inline-flex items-center px-1.5 py-0.5 rounded text-[10px] mland:text-[11px] font-semibold leading-tight whitespace-normal break-words max-w-full min-w-0 ${tagChipClass}`}
          >
            {localizedTag}
          </span>
        );
      })}
      {hasTrait && (
        <span
          title={trait}
          className={`inline-flex items-center px-1.5 py-0.5 rounded text-[10px] mland:text-[11px] font-semibold leading-tight whitespace-normal break-words max-w-full min-w-0 ${traitChipClass}`}
        >
          {trait}
        </span>
      )}
    </div>
  );
};

interface PitchCollectibleCardProps {
  card: PlayerCard;
  orderNumber: number;
  isFinisher: boolean;
  isFalso9?: boolean;
  finisherBadgeText?: string;
  finisherBonusChips?: number;
  blockedByBossModifier?: boolean;
  compact?: boolean;
  compactLayout?: 'slot' | 'squad';
  compactStatusBadge?: {
    text: string;
    tone: 'gold' | 'sky' | 'emerald';
  };
  showSlotChips?: boolean;
  reserveInfoCorner?: boolean;
  disabled?: boolean;
  inHand?: boolean;
  showFis?: boolean;
  lang?: CardLang;
}

function formatShortPlayerName(fullName: string): string {
  const parts = fullName.trim().split(/\s+/);
  if (parts.length <= 1) return fullName.trim();
  const initial = parts[0].charAt(0).toUpperCase();
  const rest = parts.slice(1).join(' ');
  return `${initial}. ${rest}`;
}

export const PitchCollectibleCard: React.FC<PitchCollectibleCardProps> = React.memo(
  ({
    card,
    orderNumber,
    isFinisher,
    isFalso9 = false,
    finisherBadgeText = 'REM',
    finisherBonusChips = 0,
    blockedByBossModifier = false,
    compact = false,
    compactLayout = 'squad',
    compactStatusBadge,
    showSlotChips = false,
    reserveInfoCorner = false,
    disabled = false,
    inHand = false,
    showFis = false,
    lang,
  }) => {
    const { lang: ctxLang } = useI18n();
    const activeLang: CardLang = lang ?? ctxLang;
    const tr = (key: Parameters<typeof translate>[1]) => translate(activeLang, key);
    const pos = POSITION_BANNER[card.position];
    const posLabels = POSITION_LABELS_I18N[activeLang][card.position];
    const ui = {
      finisherShort: tr('card.finisherShort'),
      false9Short: tr('card.false9Short'),
      false9Full: tr('card.false9Full'),
      false9Title: tr('card.false9Title'),
      finisher50Title: tr('card.finisher50Title'),
      finisher25Title: tr('card.finisher25Title'),
      canteranoTitle: tr('card.canteranoTitle'),
      blockedBadge: tr('card.blockedBadge'),
      blockedZero: tr('card.blockedZero'),
      finisherBonusTitle: tr('card.finisherBonusTitle'),
      calLabel: tr('common.quaShort'),
      calTitle: tr('card.calTitle'),
      fisLabel: tr('common.phyShort'),
      fisTitle: tr('card.fisTitle'),
      menLabel: tr('common.menShort'),
      menTitle: tr('card.menTitle'),
      pegadaUnit: tr('common.powerShort'),
      powerAbbr: tr('common.powerAbbr'),
      statC: tr('arena.statC'),
      statF: tr('arena.statF'),
    };
    const editionInfo = EDITION_META_I18N[activeLang][card.edition];
    const isMaldito = card.edition === 'MALDITO' && !disabled;
    const isHolo = card.edition === 'HOLOGRAFICO' && !disabled;

    const cardSurfaceClass = disabled
      ? 'card-stock border border-slate-500/30 grayscale'
      : card.edition === 'FOIL'
      ? 'edition-foil'
      : card.edition === 'CANTERANO'
      ? 'card-stock edition-canterano'
      : card.edition === 'MALDITO'
      ? 'edition-maldito'
      : 'card-stock border border-black/15 shadow-[0_4px_10px_rgba(0,0,0,0.32)]';

    const statusBadgeClass =
      compactStatusBadge?.tone === 'gold'
        ? 'bg-slate-950 text-[#ffd700] border border-[#ffd700]/70'
        : compactStatusBadge?.tone === 'emerald'
        ? 'bg-emerald-950 text-[#34d399] border border-[#34d399]/70'
        : 'bg-slate-950 text-sky-200 border border-sky-400/50';

    const { editionLabel, filteredTags } = getCardDisplayMeta(card, activeLang);
    const editionColorClass =
      card.edition === 'MALDITO'
        ? 'text-purple-200'
        : card.edition === 'FOIL'
        ? 'text-cyan-800'
        : card.edition === 'HOLOGRAFICO'
        ? 'text-fuchsia-700'
        : card.edition === 'CANTERANO'
        ? 'text-emerald-800'
        : 'text-slate-600';

    const compactBody = (
      <div
        className={`gpu-layer relative rounded-xl overflow-hidden flex flex-col justify-between h-full w-full flex-1 select-none ${cardSurfaceClass} ${
          blockedByBossModifier ? 'opacity-80' : ''
        }`}
      >
        {/* Cabecera miniatura unificada (huecos y plantilla) */}
        <div
          title={`${posLabels.label} (${posLabels.fullName})${card.nationalityCode ? ` · ${card.nationalityCode}` : ''}`}
          className={`relative z-10 ${pos.bg} ${pos.text} px-1.5 py-[2px] ${
            reserveInfoCorner ? 'pr-[24px] md:pr-1.5' : ''
          } flex items-center justify-between gap-1 border-b ${pos.border} leading-none shrink-0 min-w-0`}
        >
          <div className="font-display text-[11px] font-extrabold tracking-wide leading-none inline-flex items-center gap-1 min-[380px]:gap-1.5 min-w-0">
            <span className="shrink-0">{posLabels.label}</span>
            {!inHand && card.nationalityCode && (
              <span className="opacity-90 truncate">{card.nationalityCode}</span>
            )}
          </div>

          <span className="shrink-0 leading-none inline-flex items-center gap-0.5">
            {compactStatusBadge ? (
              <span
                className={`inline-block px-1 py-0 rounded font-display text-[10.5px] mland:text-[11px] font-black leading-none ${statusBadgeClass}`}
              >
                {compactStatusBadge.text}
              </span>
            ) : orderNumber > 0 ? (
              <>
                {(isFinisher || isFalso9) && !blockedByBossModifier && (
                  <span
                    className={`inline-block px-1 py-0 rounded font-display text-[10px] mland:text-[11px] font-black leading-none ${
                      isFalso9 && !isFinisher
                        ? 'bg-rose-500 text-white'
                        : 'bg-[#ffd700] text-slate-950'
                    }`}
                  >
                    {isFalso9 && !isFinisher ? ui.false9Short : ui.finisherShort}
                  </span>
                )}
                <span className="font-mono-tabular text-[11px] font-black leading-none opacity-95">
                  #{orderNumber}
                </span>
              </>
            ) : isFalso9 && !isFinisher && !blockedByBossModifier ? (
              <span className="inline-block px-1 py-0 rounded font-display text-[10.5px] mland:text-[11px] font-black leading-none bg-rose-500 text-white">
                {ui.false9Short}
              </span>
            ) : null}
          </span>
        </div>

        {/* Cuerpo completo unificado (< pc: móvil y tablet) */}
        <div className="relative z-10 px-1.5 py-[3px] min-[380px]:py-1 flex-1 flex flex-col justify-between gap-1 min-w-0">
          <div className="flex flex-col gap-1 min-w-0">
            {editionLabel && (
              <span
                className={`inline-flex items-center gap-0.5 font-display text-[10px] min-[380px]:text-[10.5px] mland:text-[11px] font-bold leading-tight whitespace-nowrap ${editionColorClass}`}
              >
                {(card.edition === 'FOIL' || card.edition === 'HOLOGRAFICO') && (
                  <Sparkles className="w-2.5 h-2.5 shrink-0" aria-hidden="true" />
                )}
                {card.edition === 'CANTERANO' && (
                  <Sprout className="w-2.5 h-2.5 shrink-0" aria-hidden="true" />
                )}
                {card.edition === 'MALDITO' && (
                  <Flame className="w-2.5 h-2.5 shrink-0" aria-hidden="true" />
                )}
                <span>{editionLabel}</span>
              </span>
            )}

            <div className="flex items-center justify-between gap-1 min-w-0">
              <span
                className={`font-display font-extrabold text-[12px] min-[380px]:text-[12.5px] leading-[1.15] break-words min-w-0 ${
                  isMaldito ? 'text-purple-50' : 'text-slate-950'
                }`}
              >
                {formatShortPlayerName(card.name)}
              </span>
            </div>

            <CardMetaLine
              tags={filteredTags}
              trait={inHand ? undefined : card.trait}
              lang={activeLang}
              isMaldito={isMaldito}
              blockedByBossModifier={blockedByBossModifier}
            />
          </div>

          <div
            className={`flex items-center justify-between gap-1 pt-[3px] border-t leading-none shrink-0 ${
              isMaldito ? 'border-purple-400/25' : 'border-black/15'
            }`}
          >
            <span
              className={`inline-flex items-baseline gap-1 font-extrabold ${
                blockedByBossModifier
                  ? isMaldito
                    ? 'line-through text-rose-400'
                    : 'line-through text-rose-600'
                  : isMaldito
                  ? 'text-[#00f0ff]'
                  : 'text-sky-800'
              }`}
            >
              <span className="font-display text-[10px] min-[380px]:text-[11px] opacity-85 leading-none">
                {ui.calLabel}
              </span>
              <span
                className={`font-mono-tabular leading-none ${
                  inHand ? 'text-sm min-[380px]:text-[15px] font-black' : 'text-[10.5px] min-[380px]:text-[11px]'
                }`}
              >
                {card.attributes.calidad}
              </span>
            </span>
            {(!inHand || showFis) && (
              <span
                className={`inline-flex items-baseline gap-0.5 font-bold shrink-0 ${
                  blockedByBossModifier
                    ? isMaldito
                      ? 'text-rose-400'
                      : 'text-rose-600'
                    : isMaldito
                    ? 'text-purple-100'
                    : 'text-slate-800'
                }`}
              >
                <span className="font-display text-[10px] min-[380px]:text-[11px] mland:text-[11px] opacity-85 leading-none">
                  {ui.fisLabel}
                </span>
                <span className="font-mono-tabular text-[10.5px] min-[380px]:text-[11px] mland:text-[11px] leading-none">
                  {card.attributes.fisico}
                </span>
              </span>
            )}
          </div>
        </div>
      </div>
    );

    const compactCard = isHolo ? (
      <div className="gpu-layer edition-holo-frame p-[2px] rounded-xl h-full w-full flex-1 flex flex-col">
        {compactBody}
      </div>
    ) : (
      compactBody
    );

    const slotChips: Array<{ label: string; kind: 'trait' | 'tag' }> = [];
    if (showSlotChips) {
      if (!inHand && card.trait && card.trait.trim()) {
        slotChips.push({ label: abbreviateTrait(card.trait), kind: 'trait' });
      }
      for (const tag of filteredTags) {
        if (slotChips.length >= 2) break;
        const localizedTag =
          tag in SYNERGY_TAG_RULES
            ? SYNERGY_TAG_RULES[tag as SynergyTag].label[activeLang]
            : tag;
        slotChips.push({ label: localizedTag, kind: 'tag' });
      }
    }

    const slotMiniBody = (
      <div
        className={`gpu-layer relative rounded-lg overflow-hidden flex flex-col justify-between h-full w-full flex-1 select-none ${cardSurfaceClass} ${
          blockedByBossModifier ? 'opacity-80' : ''
        }`}
      >
        <div
          title={`${posLabels.label} (${posLabels.fullName})${card.nationalityCode ? ` · ${card.nationalityCode}` : ''}`}
          className={`relative z-10 ${pos.bg} ${pos.text} px-1.5 mland:px-1 py-[2px] mland:py-[1px] ${
            reserveInfoCorner ? 'pr-[22px] md:pr-1.5 mland:pr-1' : ''
          } flex items-center justify-between gap-1 border-b ${pos.border} leading-none shrink-0 min-w-0`}
        >
          <span className="font-display text-[10.5px] mland:text-[11px] font-extrabold tracking-wide leading-none shrink-0">
            {posLabels.label}
          </span>
          <span className="shrink-0 leading-none inline-flex items-center gap-0.5">
            {(isFinisher || isFalso9) && !blockedByBossModifier && (
              <span
                className={`inline-block px-1 mland:px-0.5 py-0 rounded font-display text-[9.5px] mland:text-[11px] font-black leading-none ${
                  isFalso9 && !isFinisher
                    ? 'bg-rose-500 text-white'
                    : 'bg-[#ffd700] text-slate-950'
                }`}
              >
                {isFalso9 && !isFinisher ? ui.false9Short : ui.finisherShort}
              </span>
            )}
            <span className="font-mono-tabular text-[10.5px] mland:text-[11px] font-black leading-none opacity-95">
              #{orderNumber}
            </span>
          </span>
        </div>

        <div className="relative z-10 px-1.5 mland:px-1 py-[2px] mland:py-[1px] flex-1 flex flex-col justify-between gap-0.5 mland:gap-0 min-w-0">
          <div className="flex flex-col gap-[2px] min-w-0">
            <span
              className={`font-display font-extrabold text-[11px] min-[380px]:text-[11.5px] mland:text-[11px] leading-[1.1] break-words min-w-0 ${
                isMaldito ? 'text-purple-50' : 'text-slate-950'
              }`}
            >
              {formatShortPlayerName(card.name)}
            </span>

            {showSlotChips && slotChips.length > 0 && (
              <div className="mobile-slot-mini-chips flex flex-wrap items-center gap-[2px] min-w-0 max-w-full">
                {slotChips.map((chip, chipIdx) => {
                  const chipClass = blockedByBossModifier
                    ? isMaldito
                      ? 'bg-rose-950/85 text-rose-200 border border-rose-400/50'
                      : 'bg-rose-100/90 text-rose-800 border border-rose-500/40'
                    : chip.kind === 'trait'
                    ? isMaldito
                      ? 'bg-purple-900/75 text-purple-100 border border-purple-300/45'
                      : 'bg-amber-500/15 text-amber-950 border border-amber-600/25'
                    : isMaldito
                    ? 'bg-purple-900/75 text-[#00f0ff] border border-purple-400/45'
                    : 'bg-emerald-950/10 text-emerald-900 border border-emerald-800/20';

                  return (
                    <span
                      key={`${chip.kind}-${chipIdx}-${chip.label}`}
                      className={`inline-flex items-center px-1 py-[0.5px] rounded text-[9.5px] min-[380px]:text-[10px] font-semibold leading-[1.1] whitespace-normal break-words max-w-full min-w-0 ${chipClass}`}
                    >
                      {chip.label}
                    </span>
                  );
                })}
              </div>
            )}
          </div>

          <div
            className={`flex items-center justify-between gap-1 mland:gap-0.5 pt-[2px] mland:pt-[1px] border-t leading-none shrink-0 ${
              isMaldito ? 'border-purple-400/25' : 'border-black/15'
            }`}
          >
            <span
              className={`inline-flex items-baseline gap-0.5 mland:gap-0 font-extrabold ${
                blockedByBossModifier
                  ? isMaldito
                    ? 'line-through text-rose-400'
                    : 'line-through text-rose-600'
                  : isMaldito
                  ? 'text-[#00f0ff]'
                  : 'text-sky-800'
              }`}
            >
              <span
                className={`font-display ${
                  showSlotChips ? 'text-[10px]' : 'text-[9px]'
                } mland:text-[11px] opacity-85 leading-none`}
              >
                <span className="mland:hidden">{ui.calLabel}</span>
                <span className="hidden mland:inline">{ui.statC}</span>
              </span>
              <span
                className={`font-mono-tabular ${
                  showSlotChips ? 'text-[10.5px]' : 'text-[9.5px]'
                } mland:text-[11px] leading-none`}
              >
                {card.attributes.calidad}
              </span>
            </span>
            {(!inHand || showFis) && (
              <span
                className={`inline-flex items-baseline gap-0.5 mland:gap-0 font-bold shrink-0 ${
                  blockedByBossModifier
                    ? isMaldito
                      ? 'text-rose-400'
                      : 'text-rose-600'
                    : isMaldito
                    ? 'text-purple-100'
                    : 'text-slate-800'
                }`}
              >
                <span
                  className={`font-display ${
                    showSlotChips ? 'text-[10px]' : 'text-[9px]'
                  } mland:text-[11px] opacity-85 leading-none`}
                >
                  <span className="mland:hidden">{ui.fisLabel}</span>
                  <span className="hidden mland:inline">{ui.statF}</span>
                </span>
                <span
                  className={`font-mono-tabular ${
                    showSlotChips ? 'text-[10.5px]' : 'text-[9.5px]'
                  } mland:text-[11px] leading-none`}
                >
                  {card.attributes.fisico}
                </span>
              </span>
            )}
          </div>
        </div>
      </div>
    );

    const slotMiniCard = isHolo ? (
      <div className="gpu-layer edition-holo-frame p-[1.5px] rounded-lg h-full w-full flex-1 flex flex-col">
        {slotMiniBody}
      </div>
    ) : (
      slotMiniBody
    );

    const innerCard = (
      <div
        className={`@container gpu-layer relative rounded-xl overflow-hidden ${
          disabled
            ? 'pointer-events-none select-none'
            : 'transition-transform duration-150 hover:-translate-y-1'
        } flex flex-col justify-between h-full ${cardSurfaceClass} ${
          blockedByBossModifier ? 'opacity-80' : ''
        }`}
      >
        {/* Efectos Visuales de Edición (100% GPU transform/opacity) */}
        {!disabled && card.edition === 'FOIL' && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 overflow-hidden z-0"
          >
            <span className="gpu-layer animate-edition-shimmer absolute -inset-y-6 left-0 w-1/3 bg-gradient-to-r from-transparent via-[#00f0ff]/40 to-transparent" />
          </div>
        )}
        {!disabled && isHolo && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 overflow-hidden z-0"
          >
            <span className="gpu-layer animate-edition-shimmer absolute -inset-y-6 left-0 w-2/5 bg-gradient-to-r from-transparent via-fuchsia-400/25 via-cyan-300/30 to-transparent" />
          </div>
        )}
        {!disabled && isMaldito && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 overflow-hidden z-0"
          >
            <div className="gpu-layer animate-maldito-aura absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-purple-700/45 via-fuchsia-800/15 to-transparent" />
          </div>
        )}

        {/* Cabecera de Posición */}
        <div
          title={`${posLabels.label} (${posLabels.fullName})${card.nationalityCode ? ` · ${card.nationalityCode}` : ''}`}
          className={`relative z-10 ${pos.bg} ${pos.text} px-1.5 @[155px]:px-2.5 @[220px]:px-3 py-1 @[175px]:py-1.5 ${
            reserveInfoCorner ? 'mland:pr-7 pc:pr-2.5' : ''
          } flex items-center justify-between gap-1 border-b-2 ${pos.border} min-w-0`}
        >
          <div className="font-display text-xs @[145px]:text-sm @[185px]:text-base @[220px]:text-lg font-bold tracking-wide @[220px]:tracking-wider leading-none inline-flex items-center gap-1 @[220px]:gap-2 min-w-0">
            <span className="shrink-0">{posLabels.label}</span>
            <span className="hidden @[220px]:inline truncate">
              · {posLabels.fullName}
            </span>
            {!inHand && card.nationalityCode && (
              <span className="opacity-90 shrink-0 text-[10px] mland:text-[11px] @[175px]:text-xs">{card.nationalityCode}</span>
            )}
          </div>
          {compactStatusBadge ? (
            <span
              className={`font-mono-tabular text-[10px] mland:text-[11px] font-extrabold px-1.5 py-0.5 rounded shrink-0 whitespace-nowrap leading-none ${
                compactStatusBadge.tone === 'gold'
                  ? 'bg-slate-950 text-[#ffd700]'
                  : compactStatusBadge.tone === 'emerald'
                  ? 'bg-emerald-950 text-[#34d399]'
                  : 'bg-slate-950/90 text-sky-200'
              }`}
            >
              {compactStatusBadge.text}
            </span>
          ) : orderNumber > 0 ? (
            <span className="font-mono-tabular text-[9.5px] mland:text-[11px] @[165px]:text-[11px] font-bold opacity-90 shrink-0">
              #{orderNumber}
            </span>
          ) : null}
        </div>

        {/* Cuerpo del Cromo */}
        <div className="relative z-10 p-1.5 @[155px]:p-2 @[190px]:p-2.5 @[225px]:p-3 flex-1 flex flex-col justify-between gap-1 @[165px]:gap-1.5 @[210px]:gap-2.5 min-w-0">
          <div className="min-w-0">
            <div className="flex mland:flex-wrap items-start justify-between gap-1 min-w-0">
              <h4
                className={`font-display text-[13px] @[150px]:text-[15px] @[195px]:text-lg font-bold leading-tight min-w-0 break-words ${
                  isMaldito ? 'text-purple-50' : 'text-slate-900'
                }`}
              >
                {card.name}
              </h4>
              {(isFinisher || isFalso9) && !blockedByBossModifier ? (
                <span
                  title={
                    isFalso9 && !isFinisher
                      ? ui.false9Title
                      : finisherBadgeText.includes('50%')
                      ? ui.finisher50Title
                      : ui.finisher25Title
                  }
                  className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded font-mono-tabular text-[10px] mland:text-[11px] font-bold shrink-0 ${
                    isFalso9 && !isFinisher
                      ? 'bg-rose-500 text-white'
                      : 'bg-[#ffd700] text-slate-950'
                  }`}
                >
                  <Crown className="w-3 h-3" aria-hidden="true" />
                  {isFalso9 && !isFinisher ? ui.false9Full : finisherBadgeText}
                </span>
              ) : card.edition === 'CANTERANO' ? (
                <span
                  title={ui.canteranoTitle}
                  className="w-6 h-6 rounded-full bg-emerald-600 border-2 border-emerald-200 text-white flex items-center justify-center shrink-0"
                >
                  <Sprout className="w-3.5 h-3.5" aria-hidden="true" />
                </span>
              ) : null}
            </div>

            {blockedByBossModifier ? (
              <div className="mt-1 px-1.5 py-0.5 rounded bg-rose-600 text-white font-mono-tabular text-[10px] mland:text-[11px] font-bold inline-block">
                {ui.blockedBadge}
              </div>
            ) : (
              <div className="mt-1 space-y-1 min-w-0">
                <CardMetaLine
                  tags={filteredTags}
                  trait={inHand ? undefined : card.trait}
                  lang={activeLang}
                  isMaldito={isMaldito}
                  blockedByBossModifier={blockedByBossModifier}
                />
              </div>
            )}
          </div>

          {/* Atributos: en mano solo CAL (+ FIS si jefe Barro), en vista completa CAL / FIS / MEN */}
          {inHand ? (
            <div
              className={`flex items-center ${
                showFis ? 'justify-between' : 'justify-center'
              } gap-2 rounded-lg px-2 py-1 border ${
                isMaldito
                  ? 'bg-purple-950/60 border-purple-400/30'
                  : 'bg-slate-900/5 border-slate-900/10'
              }`}
            >
              <div className="inline-flex items-baseline gap-1" title={ui.calTitle}>
                <span
                  className={`text-[9px] @[165px]:text-[10px] font-bold uppercase tracking-wider ${
                    isMaldito ? 'text-purple-200' : 'text-slate-500'
                  }`}
                >
                  {ui.calLabel}
                </span>
                <span
                  className={`font-mono-tabular text-base @[165px]:text-lg font-black leading-none ${
                    blockedByBossModifier
                      ? isMaldito
                        ? 'line-through text-rose-400'
                        : 'line-through text-rose-600'
                      : isMaldito
                      ? 'text-[#00f0ff]'
                      : 'text-sky-700'
                  }`}
                >
                  {card.attributes.calidad}
                </span>
              </div>
              {showFis && (
                <div className="inline-flex items-baseline gap-1" title={ui.fisTitle}>
                  <span
                    className={`text-[9px] @[165px]:text-[10px] font-bold uppercase tracking-wider ${
                      isMaldito ? 'text-purple-200' : 'text-slate-500'
                    }`}
                  >
                    {ui.fisLabel}
                  </span>
                  <span
                    className={`font-mono-tabular text-sm font-bold leading-none ${
                      blockedByBossModifier
                        ? isMaldito
                          ? 'text-rose-400'
                          : 'text-rose-600'
                        : isMaldito
                        ? 'text-purple-100'
                        : 'text-slate-800'
                    }`}
                  >
                    {card.attributes.fisico}
                  </span>
                </div>
              )}
            </div>
          ) : (
          <div
            className={`grid grid-cols-3 gap-0.5 @[165px]:gap-1 rounded-lg p-1 @[175px]:p-1.5 border ${
              isMaldito
                ? 'bg-purple-950/60 border-purple-400/30'
                : 'bg-slate-900/5 border-slate-900/10'
            }`}
          >
            <div className="text-center" title={ui.calTitle}>
              <div
                className={`text-[8px] @[165px]:text-[9px] mland:text-[11px] mland:@[165px]:text-[11px] font-bold uppercase tracking-wider ${
                  isMaldito ? 'text-purple-200' : 'text-slate-500'
                }`}
              >
                {ui.calLabel}
              </div>
              <div
                className={`font-mono-tabular text-xs @[165px]:text-sm font-bold ${
                  blockedByBossModifier
                    ? isMaldito
                      ? 'line-through text-rose-400'
                      : 'line-through text-rose-600'
                    : isMaldito
                    ? 'text-[#00f0ff]'
                    : 'text-sky-700'
                }`}
              >
                {card.attributes.calidad}
              </div>
            </div>
            <div className="text-center border-x border-current/10" title={ui.fisTitle}>
              <div
                className={`text-[8px] @[165px]:text-[9px] mland:text-[11px] mland:@[165px]:text-[11px] font-bold uppercase tracking-wider ${
                  isMaldito ? 'text-purple-200' : 'text-slate-500'
                }`}
              >
                {ui.fisLabel}
              </div>
              <div
                className={`font-mono-tabular text-xs @[165px]:text-sm font-bold ${
                  blockedByBossModifier
                    ? isMaldito
                      ? 'text-rose-400'
                      : 'text-rose-600'
                    : isMaldito
                    ? 'text-purple-100'
                    : 'text-slate-800'
                }`}
              >
                {card.attributes.fisico}
              </div>
            </div>
            <div className="text-center" title={ui.menTitle}>
              <div
                className={`text-[8px] @[165px]:text-[9px] mland:text-[11px] mland:@[165px]:text-[11px] font-bold uppercase tracking-wider ${
                  isMaldito ? 'text-purple-200' : 'text-slate-500'
                }`}
              >
                {ui.menLabel}
              </div>
              <div
                className={`font-mono-tabular text-xs @[165px]:text-sm font-bold ${
                  isMaldito ? 'text-purple-100' : 'text-slate-800'
                }`}
              >
                {card.attributes.mentalidad}
              </div>
            </div>
          </div>
          )}

          {/* Sello de Edición y Aporte */}
          <div className="flex flex-wrap items-center justify-between gap-x-1 gap-y-0.5 pt-0.5 @[175px]:pt-1 border-t border-current/10 text-[9.5px] @[165px]:text-[10.5px] @[220px]:text-[11px] mland:text-[11px] mland:@[165px]:text-[11px] font-mono-tabular min-w-0">
            {editionLabel ? (
              <span
                className={`inline-flex items-center gap-1 font-bold shrink-0 whitespace-nowrap ${
                  EDITION_META[card.edition].sealColor
                }`}
              >
                {card.edition === 'FOIL' && (
                  <Sparkles className="w-3 h-3 shrink-0" aria-hidden="true" />
                )}
                {card.edition === 'HOLOGRAFICO' && (
                  <Sparkles className="w-3 h-3 shrink-0" aria-hidden="true" />
                )}
                {card.edition === 'CANTERANO' && (
                  <Sprout className="w-3 h-3 text-emerald-700 shrink-0" aria-hidden="true" />
                )}
                {card.edition === 'MALDITO' && (
                  <Flame className="w-3 h-3 text-purple-300 shrink-0" aria-hidden="true" />
                )}
                {editionLabel}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-slate-500 shrink-0">
                <Shield className="w-3 h-3" aria-hidden="true" />
              </span>
            )}

            {blockedByBossModifier ? (
              <span
                className={`font-bold shrink-0 ${
                  isMaldito ? 'text-rose-300' : 'text-rose-700'
                }`}
              >
                {ui.blockedZero}
              </span>
            ) : finisherBonusChips > 0 ? (
              <span
                title={ui.finisherBonusTitle}
                className="font-bold text-slate-950 bg-amber-300/85 px-1.5 py-0.5 rounded shrink-0 whitespace-nowrap"
              >
                +{formatNumber(finisherBonusChips, activeLang)} {ui.powerAbbr}
              </span>
            ) : (
              <span
                className={`text-right leading-tight min-w-0 ${
                  isMaldito ? 'text-purple-200 font-semibold' : 'text-slate-600'
                }`}
              >
                {card.edition === 'NORMAL'
                  ? `+${card.attributes.calidad} ${ui.pegadaUnit}`
                  : editionInfo.effect}
              </span>
            )}
          </div>
        </div>
      </div>
    );

    const fullCard = isHolo ? (
      <div
        className={`gpu-layer edition-holo-frame p-[3px] rounded-[14px] h-full ${
          disabled ? '' : 'transition-transform duration-150 hover:-translate-y-1'
        }`}
      >
        {innerCard}
      </div>
    ) : (
      innerCard
    );

    if (compact) {
      if (compactLayout === 'slot') {
        return (
          <>
            <div className="mobile-slot-mini-view pc:hidden h-full w-full flex flex-col">{slotMiniCard}</div>
            <div className="mobile-slot-tablet-view pc:hidden h-full w-full flex flex-col">{compactCard}</div>
            <div className="hidden pc:block h-full w-full">{fullCard}</div>
          </>
        );
      }
      return (
        <>
          <div className="pc:hidden h-full w-full flex flex-col">{compactCard}</div>
          <div className="hidden pc:block h-full w-full">{fullCard}</div>
        </>
      );
    }

    return fullCard;
  }
);
PitchCollectibleCard.displayName = 'PitchCollectibleCard';

