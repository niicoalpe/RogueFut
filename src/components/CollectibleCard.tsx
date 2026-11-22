import React, { useLayoutEffect, useRef, useState } from 'react';
import { Crown, Flame, Shield, Sparkles, Sprout } from 'lucide-react';
import { CardEdition, PlayerCard, Position, SynergyTag } from '../core/types';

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

export const EDITION_META: Record<
  CardEdition,
  { label: string; effect: string; sealColor: string }
> = {
  NORMAL: {
    label: 'Normal',
    effect: 'Cromo estándar',
    sealColor: 'text-slate-500',
  },
  FOIL: {
    label: 'Foil / Brillante',
    effect: '+20 PEGADA',
    sealColor: 'text-cyan-600',
  },
  HOLOGRAFICO: {
    label: 'Holográfico',
    effect: 'x1.5 mult',
    sealColor: 'text-fuchsia-600',
  },
  CANTERANO: {
    label: 'Canterano',
    effect: '+5 CAL (victoria)',
    sealColor: 'text-emerald-700',
  },
  MALDITO: {
    label: 'Maldito',
    effect: 'x2 mult · +15% rival',
    sealColor: 'text-purple-300',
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

export function getCardDisplayMeta(card: PlayerCard): {
  editionLabel: string | null;
  filteredTags: SynergyTag[];
} {
  const editionLabel =
    card.edition === 'NORMAL' ? null : EDITION_META[card.edition].label;
  const normalizedEdition = editionLabel?.toLowerCase() ?? null;
  const filteredTags = normalizedEdition
    ? card.tags.filter((tag) => tag.toLowerCase() !== normalizedEdition)
    : [...card.tags];
  return { editionLabel, filteredTags };
}

interface CardMetaLineProps {
  nationalityCode?: string;
  tags: readonly string[];
  trait?: string;
  className?: string;
}

export const CardMetaLine: React.FC<CardMetaLineProps> = ({
  nationalityCode,
  tags,
  trait,
  className = '',
}) => {
  const [useShortTrait, setUseShortTrait] = useState(false);
  const elRef = useRef<HTMLDivElement | null>(null);

  const fullText = [nationalityCode, ...tags, trait].filter(Boolean).join(' · ');
  const shortTrait = trait ? abbreviateTrait(trait) : undefined;
  const shortText = [nationalityCode, ...tags, shortTrait]
    .filter(Boolean)
    .join(' · ');

  const prevWidthRef = useRef<number>(0);

  useLayoutEffect(() => {
    setUseShortTrait(false);
  }, [fullText]);

  useLayoutEffect(() => {
    const el = elRef.current;
    if (!el || !trait || shortText === fullText) return;

    const checkOverflow = () => {
      const width = el.clientWidth;
      if (useShortTrait && width > prevWidthRef.current + 2) {
        prevWidthRef.current = width;
        setUseShortTrait(false);
        return;
      }
      prevWidthRef.current = width;
      if (!useShortTrait && el.scrollHeight > el.clientHeight + 1) {
        setUseShortTrait(true);
      }
    };

    checkOverflow();

    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => {
      checkOverflow();
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [fullText, shortText, trait, useShortTrait]);

  const text = useShortTrait ? shortText : fullText;
  if (!text) return null;

  return (
    <div ref={elRef} title={fullText} className={`line-clamp-2 break-words ${className}`}>
      {text}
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
    compactStatusBadge,
  }) => {
    const pos = POSITION_BANNER[card.position];
    const isMaldito = card.edition === 'MALDITO';
    const isHolo = card.edition === 'HOLOGRAFICO';

    const cardSurfaceClass =
      card.edition === 'FOIL'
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

    const { editionLabel, filteredTags } = getCardDisplayMeta(card);
    const editionColorClass =
      card.edition === 'MALDITO'
        ? 'text-purple-300'
        : card.edition === 'FOIL'
        ? 'text-cyan-700'
        : card.edition === 'HOLOGRAFICO'
        ? 'text-fuchsia-700'
        : card.edition === 'CANTERANO'
        ? 'text-emerald-800'
        : 'text-slate-600';

    const compactBody = (
      <div
        className={`gpu-layer relative rounded-xl overflow-hidden flex flex-col justify-between h-full w-full select-none ${cardSurfaceClass} ${
          blockedByBossModifier ? 'opacity-80' : ''
        }`}
      >
        {/* Cabecera miniatura unificada (huecos y plantilla) */}
        <div
          className={`relative z-10 ${pos.bg} ${pos.text} px-1.5 py-[1.5px] min-[380px]:py-[2px] flex items-center justify-between gap-0.5 border-b ${pos.border} leading-none shrink-0`}
        >
          <span className="font-display text-[11px] font-extrabold tracking-wide truncate leading-none">
            {pos.label}
          </span>

          <span className="shrink-0 leading-none inline-flex items-center gap-0.5">
            {compactStatusBadge ? (
              <span
                className={`inline-block px-1 py-0 rounded font-display text-[10.5px] font-black leading-none ${statusBadgeClass}`}
              >
                {compactStatusBadge.text}
              </span>
            ) : orderNumber > 0 ? (
              <>
                {(isFinisher || isFalso9) && !blockedByBossModifier && (
                  <span
                    className={`inline-block px-1 py-0 rounded font-display text-[10px] font-black leading-none ${
                      isFalso9 && !isFinisher
                        ? 'bg-rose-500 text-white'
                        : 'bg-[#ffd700] text-slate-950'
                    }`}
                  >
                    {isFalso9 && !isFinisher ? 'F9' : 'REM'}
                  </span>
                )}
                <span className="font-mono-tabular text-[11px] font-black leading-none opacity-95">
                  #{orderNumber}
                </span>
              </>
            ) : isFalso9 && !isFinisher && !blockedByBossModifier ? (
              <span className="inline-block px-1 py-0 rounded font-display text-[10.5px] font-black leading-none bg-rose-500 text-white">
                F9
              </span>
            ) : null}
          </span>
        </div>

        {/* Cuerpo completo unificado (< pc: móvil y tablet) */}
        <div className="relative z-10 px-1.5 py-[3px] min-[380px]:py-1 flex-1 flex flex-col justify-between gap-0.5 min-w-0 overflow-hidden">
          <div className="flex flex-col gap-[1.5px] min-w-0">
            {editionLabel && (
              <span
                className={`font-display text-[10px] min-[380px]:text-[10.5px] font-bold leading-none whitespace-nowrap truncate ${editionColorClass}`}
              >
                {editionLabel}
              </span>
            )}

            <div className="flex items-center justify-between gap-1 min-w-0">
              <span
                className={`font-display font-extrabold text-[11.5px] min-[380px]:text-[12px] leading-[1.12] truncate min-w-0 ${
                  isMaldito ? 'text-purple-50' : 'text-slate-950'
                }`}
              >
                {formatShortPlayerName(card.name)}
              </span>
            </div>

            <CardMetaLine
              nationalityCode={card.nationalityCode}
              tags={filteredTags}
              trait={card.trait}
              className={`text-[9.5px] min-[380px]:text-[10px] font-semibold leading-[1.12] ${
                blockedByBossModifier
                  ? 'text-rose-600'
                  : isMaldito
                  ? 'text-purple-200/85'
                  : 'text-slate-600'
              }`}
            />
          </div>

          <div
            className={`flex items-center justify-between gap-1 pt-[2px] border-t leading-none shrink-0 ${
              isMaldito ? 'border-purple-400/25' : 'border-black/15'
            }`}
          >
            <span
              className={`inline-flex items-baseline gap-0.5 font-extrabold ${
                blockedByBossModifier
                  ? 'line-through text-rose-500'
                  : isMaldito
                  ? 'text-[#00f0ff]'
                  : 'text-sky-800'
              }`}
            >
              <span className="font-display text-[10px] min-[380px]:text-[11px] opacity-85 leading-none">
                CAL
              </span>
              <span className="font-mono-tabular text-[10.5px] min-[380px]:text-[11px] leading-none">
                {card.attributes.calidad}
              </span>
            </span>
            <span
              className={`inline-flex items-baseline gap-0.5 font-bold shrink-0 ${
                blockedByBossModifier
                  ? 'text-rose-500'
                  : isMaldito
                  ? 'text-purple-200'
                  : 'text-slate-800'
              }`}
            >
              <span className="font-display text-[10px] min-[380px]:text-[11px] opacity-85 leading-none">
                FIS
              </span>
              <span className="font-mono-tabular text-[10.5px] min-[380px]:text-[11px] leading-none">
                {card.attributes.fisico}
              </span>
            </span>
          </div>
        </div>
      </div>
    );

    const compactCard = isHolo ? (
      <div className="gpu-layer edition-holo-frame p-[2px] rounded-xl h-full w-full">
        {compactBody}
      </div>
    ) : (
      compactBody
    );

    const innerCard = (
      <div
        className={`gpu-layer relative rounded-xl overflow-hidden transition-transform duration-150 hover:-translate-y-1 flex flex-col justify-between h-full ${cardSurfaceClass} ${
          blockedByBossModifier ? 'opacity-80' : ''
        }`}
      >
        {/* Efectos Visuales de Edición (100% GPU transform/opacity) */}
        {card.edition === 'FOIL' && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 overflow-hidden z-0"
          >
            <span className="gpu-layer animate-edition-shimmer absolute -inset-y-6 left-0 w-1/3 bg-gradient-to-r from-transparent via-[#00f0ff]/40 to-transparent" />
          </div>
        )}
        {isHolo && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 overflow-hidden z-0"
          >
            <span className="gpu-layer animate-edition-shimmer absolute -inset-y-6 left-0 w-2/5 bg-gradient-to-r from-transparent via-fuchsia-400/25 via-cyan-300/30 to-transparent" />
          </div>
        )}
        {isMaldito && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 overflow-hidden z-0"
          >
            <div className="gpu-layer animate-maldito-aura absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-purple-700/45 via-fuchsia-800/15 to-transparent" />
          </div>
        )}

        {/* Cabecera de Posición */}
        <div
          title={`${pos.label} (${pos.fullName})`}
          className={`relative z-10 ${pos.bg} ${pos.text} px-3 py-1.5 flex items-center justify-between border-b-2 ${pos.border}`}
        >
          <span className="font-display text-lg font-bold tracking-wider leading-none">
            {pos.label} · {pos.fullName}
          </span>
          <span className="font-mono-tabular text-[11px] font-bold opacity-90">
            #{orderNumber}
          </span>
        </div>

        {/* Cuerpo del Cromo */}
        <div className="relative z-10 p-3 flex-1 flex flex-col justify-between gap-2.5">
          <div>
            <div className="flex items-start justify-between gap-1.5">
              <h4
                className={`font-display text-lg font-bold leading-tight ${
                  isMaldito ? 'text-purple-50' : 'text-slate-900'
                }`}
              >
                {card.name}
              </h4>
              {(isFinisher || isFalso9) && !blockedByBossModifier ? (
                <span
                  title={
                    isFalso9 && !isFinisher
                      ? 'Falso 9: actúa como DEL (+25% PEGADA base)'
                      : finisherBadgeText.includes('50%')
                      ? 'Bonus de Definición: rematador DEL (+50% Calidad)'
                      : 'Rematador (+25% PEGADA base)'
                  }
                  className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded font-mono-tabular text-[10px] font-bold shrink-0 ${
                    isFalso9 && !isFinisher
                      ? 'bg-rose-500 text-white'
                      : 'bg-[#ffd700] text-slate-950'
                  }`}
                >
                  <Crown className="w-3 h-3" aria-hidden="true" />
                  {isFalso9 && !isFinisher ? 'FALSO 9' : finisherBadgeText}
                </span>
              ) : card.edition === 'CANTERANO' ? (
                <span
                  title="Sello de Lacre de la Cantera (+5 CAL al ganar)"
                  className="w-6 h-6 rounded-full bg-emerald-600 border-2 border-emerald-200 text-white flex items-center justify-center shrink-0"
                >
                  <Sprout className="w-3.5 h-3.5" aria-hidden="true" />
                </span>
              ) : null}
            </div>

            {blockedByBossModifier ? (
              <div className="mt-1 px-1.5 py-0.5 rounded bg-rose-600 text-white font-mono-tabular text-[10px] font-bold inline-block">
                SIN PEGADA (FIS &lt; 60)
              </div>
            ) : (
              <div className="mt-1 space-y-0.5">
                {(filteredTags.length > 0 || card.edition === 'NORMAL') && (
                  <div
                    className={`text-[11px] font-bold leading-snug ${
                      isMaldito ? 'text-[#00f0ff]' : 'text-emerald-800'
                    }`}
                  >
                    {filteredTags.length > 0 ? filteredTags.join(' · ') : 'Plantilla Base'}
                  </div>
                )}
                {(card.nationalityCode || card.trait) && (
                  <CardMetaLine
                    nationalityCode={card.nationalityCode}
                    tags={[]}
                    trait={card.trait}
                    className={`text-[10px] font-mono-tabular leading-tight ${
                      isMaldito ? 'text-purple-200/75' : 'text-slate-500'
                    }`}
                  />
                )}
              </div>
            )}
          </div>

          {/* Atributos CAL / FIS / MEN */}
          <div
            className={`grid grid-cols-3 gap-1 rounded-lg p-1.5 border ${
              isMaldito
                ? 'bg-purple-950/60 border-purple-400/30'
                : 'bg-slate-900/5 border-slate-900/10'
            }`}
          >
            <div className="text-center" title="Calidad (PEGADA base)">
              <div
                className={`text-[9px] font-bold uppercase tracking-wider ${
                  isMaldito ? 'text-purple-300' : 'text-slate-500'
                }`}
              >
                CAL
              </div>
              <div
                className={`font-mono-tabular text-sm font-bold ${
                  blockedByBossModifier
                    ? 'line-through text-rose-500'
                    : isMaldito
                    ? 'text-[#00f0ff]'
                    : 'text-sky-700'
                }`}
              >
                {card.attributes.calidad}
              </div>
            </div>
            <div className="text-center border-x border-current/10" title="Físico">
              <div
                className={`text-[9px] font-bold uppercase tracking-wider ${
                  isMaldito ? 'text-purple-300' : 'text-slate-500'
                }`}
              >
                FIS
              </div>
              <div
                className={`font-mono-tabular text-sm font-bold ${
                  blockedByBossModifier
                    ? 'text-rose-600'
                    : isMaldito
                    ? 'text-purple-100'
                    : 'text-slate-800'
                }`}
              >
                {card.attributes.fisico}
              </div>
            </div>
            <div className="text-center" title="Mentalidad">
              <div
                className={`text-[9px] font-bold uppercase tracking-wider ${
                  isMaldito ? 'text-purple-300' : 'text-slate-500'
                }`}
              >
                MEN
              </div>
              <div
                className={`font-mono-tabular text-sm font-bold ${
                  isMaldito ? 'text-purple-100' : 'text-slate-800'
                }`}
              >
                {card.attributes.mentalidad}
              </div>
            </div>
          </div>

          {/* Sello de Edición y Aporte */}
          <div className="flex items-center justify-between gap-1 pt-1 border-t border-current/10 text-[11px] font-mono-tabular">
            {editionLabel ? (
              <span
                className={`inline-flex items-center gap-1 font-bold ${
                  EDITION_META[card.edition].sealColor
                }`}
              >
                {card.edition === 'FOIL' && (
                  <Sparkles className="w-3 h-3" aria-hidden="true" />
                )}
                {card.edition === 'HOLOGRAFICO' && (
                  <Sparkles className="w-3 h-3" aria-hidden="true" />
                )}
                {card.edition === 'CANTERANO' && (
                  <Sprout className="w-3 h-3 text-emerald-600" aria-hidden="true" />
                )}
                {card.edition === 'MALDITO' && (
                  <Flame className="w-3 h-3 text-purple-400" aria-hidden="true" />
                )}
                {editionLabel}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-slate-400">
                <Shield className="w-3 h-3" aria-hidden="true" />
              </span>
            )}

            {blockedByBossModifier ? (
              <span className="font-bold text-rose-600">0 PEGADA</span>
            ) : finisherBonusChips > 0 ? (
              <span
                title="Bonus de Definición / Rematador"
                className="font-bold text-amber-800 bg-amber-300/70 px-1.5 py-0.5 rounded"
              >
                +{finisherBonusChips} PG
              </span>
            ) : (
              <span className={isMaldito ? 'text-purple-300' : 'text-slate-600'}>
                {card.edition === 'NORMAL'
                  ? `+${card.attributes.calidad} PEGADA`
                  : EDITION_META[card.edition].effect}
              </span>
            )}
          </div>
        </div>
      </div>
    );

    const fullCard = isHolo ? (
      <div className="gpu-layer edition-holo-frame p-[3px] rounded-[14px] h-full transition-transform duration-150 hover:-translate-y-1">
        {innerCard}
      </div>
    ) : (
      innerCard
    );

    if (compact) {
      return (
        <>
          <div className="pc:hidden h-full w-full">{compactCard}</div>
          <div className="hidden pc:block h-full w-full">{fullCard}</div>
        </>
      );
    }

    return fullCard;
  }
);
PitchCollectibleCard.displayName = 'PitchCollectibleCard';
