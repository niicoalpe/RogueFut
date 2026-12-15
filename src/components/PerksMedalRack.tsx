import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ChevronLeft,
  ChevronRight,
  Coins,
  Droplets,
  GripVertical,
  Info,
  Plus,
  Syringe,
  X,
} from 'lucide-react';
import {
  getLocalizedPerkText,
  getPerkPurchasePrice,
  getPerkSellPrice,
  getScaledPerkValue,
  PERK_BALANCE,
} from '../core';
import { BossModifierId, Perk, PerkRarity } from '../core/types';
import { useI18n } from '../i18n';
import {
  getScaledPerkDisplayInfo,
  PerkArchetypeBadge,
  PerkScalingBadge,
} from './PerkBadges';
import { PerkIllustration } from './PerkIllustration';
import { TalentPowerIcon } from './TalentPowerIcon';

export type TalentsLang = 'es' | 'en';

export const TALENTS_I18N: Record<
  TalentsLang,
  {
    title: string;
    sectionAria: string;
    emptySlot: string;
    emptySlotTooltip: string;
    counterAria: (count: number, max: number) => string;
    slotPrefix: string;
    inspectTooltip: (desc: string) => string;
    inspectAria: (name: string) => string;
    closeInspectorAria: string;
    close: string;
    sell: string;
    shopCost: string;
    sellValue: string;
    reorder: string;
    moveLeftShort: string;
    moveRightShort: string;
    moveLeftAria: (name: string) => string;
    moveRightAria: (name: string) => string;
    dragTitle: string;
    executionHint: string;
    cancel: string;
    revive2: string;
    revive1: string;
    blockedBadge: string;
    coinShort: string;
    rarity: Record<PerkRarity, string>;
  }
> = {
  es: {
    title: 'Talentos',
    sectionAria: 'Talentos activos',
    emptySlot: 'Hueco libre',
    emptySlotTooltip: 'Hueco libre — consigue más talentos en La Tienda del Míster',
    counterAria: (count, max) => `${count} de ${max} talentos equipados`,
    slotPrefix: 'Hueco',
    inspectTooltip: (desc) => `${desc} (Toca para inspeccionar o vender)`,
    inspectAria: (name) => `Detalles de ${name}`,
    closeInspectorAria: 'Cerrar inspector',
    close: 'Cerrar',
    sell: 'Vender',
    shopCost: 'Coste tienda',
    sellValue: 'Valor de venta',
    reorder: 'Reordenar',
    moveLeftShort: '◀ Mover izq.',
    moveRightShort: 'Mover der. ▶',
    moveLeftAria: (name) => `Mover ${name} a la izquierda`,
    moveRightAria: (name) => `Mover ${name} a la derecha`,
    dragTitle: 'Arrastra para reordenar',
    executionHint:
      'Los talentos se ejecutan de izquierda a derecha: coloca +Mult antes de los xMult para maximizar el Peligro.',
    cancel: 'Cancelar',
    revive2: 'Revivir 2',
    revive1: 'Revivir 1',
    blockedBadge: 'BLOQ <x2.0',
    coinShort: 'MON',
    rarity: {
      COMUN: 'Común',
      RARA: 'Rara',
      LEGENDARIA: 'Legendaria',
    },
  },
  en: {
    title: 'Talents',
    sectionAria: 'Active talents',
    emptySlot: 'Free slot',
    emptySlotTooltip: 'Free slot — recruit more talents in the Manager Shop',
    counterAria: (count, max) => `${count} of ${max} talents equipped`,
    slotPrefix: 'Slot',
    inspectTooltip: (desc) => `${desc} (Tap to inspect or sell)`,
    inspectAria: (name) => `Details for ${name}`,
    closeInspectorAria: 'Close inspector',
    close: 'Close',
    sell: 'Sell',
    shopCost: 'Shop price',
    sellValue: 'Sell value',
    reorder: 'Reorder',
    moveLeftShort: '◀ Move left',
    moveRightShort: 'Move right ▶',
    moveLeftAria: (name) => `Move ${name} left`,
    moveRightAria: (name) => `Move ${name} right`,
    dragTitle: 'Drag to reorder',
    executionHint:
      'Talents trigger from left to right: place +Mult before xMult to maximize Danger.',
    cancel: 'Cancel',
    revive2: 'Revive 2',
    revive1: 'Revive 1',
    blockedBadge: 'LOCKED <x2.0',
    coinShort: 'COINS',
    rarity: {
      COMUN: 'Common',
      RARA: 'Rare',
      LEGENDARIA: 'Legendary',
    },
  },
};

export const RARITY_SLOT_STYLE: Record<
  PerkRarity,
  {
    cardClass: string;
    iconWellClass: string;
    nameClass: string;
    dotClass: string;
    rarityTextClass: string;
    badgeClass: string;
  }
> = {
  COMUN: {
    cardClass:
      'border-slate-400/45 bg-gradient-to-b from-slate-800/90 to-slate-950/95 hover:border-slate-300/80',
    iconWellClass: 'bg-slate-950/90 border-slate-400/35',
    nameClass: 'text-slate-100',
    dotClass: 'bg-slate-300',
    rarityTextClass: 'text-slate-300',
    badgeClass: 'bg-slate-800 text-slate-200 border-slate-500/60',
  },
  RARA: {
    cardClass:
      'border-[#00f0ff]/60 bg-gradient-to-b from-[#072b38]/95 to-slate-950/95 hover:border-[#00f0ff]/90',
    iconWellClass: 'bg-[#041d26] border-[#00f0ff]/50',
    nameClass: 'text-[#67e8f9]',
    dotClass: 'bg-[#00f0ff]',
    rarityTextClass: 'text-[#00f0ff]',
    badgeClass: 'bg-[#042f38] text-[#00f0ff] border-[#00f0ff]/60',
  },
  LEGENDARIA: {
    cardClass:
      'border-[#ffd700]/80 bg-gradient-to-b from-[#3b2806]/95 via-[#201604]/95 to-slate-950/95 hover:border-[#fde047] shadow-[0_0_12px_rgba(255,215,0,0.16)]',
    iconWellClass: 'bg-[#1c1303] border-[#ffd700]/70',
    nameClass: 'text-[#fde047]',
    dotClass: 'bg-[#ffd700]',
    rarityTextClass: 'text-[#ffd700]',
    badgeClass: 'bg-amber-950 text-[#ffd700] border-[#ffd700]/75',
  },
};

export function getCounterPillClass(count: number, maxSlots: number): string {
  if (count <= 0) {
    return 'bg-slate-900/85 border-white/15 text-slate-400';
  }
  if (count >= maxSlots) {
    return 'bg-emerald-950/90 border-[#34d399]/80 text-[#34d399] shadow-[0_0_12px_rgba(52,211,153,0.28)]';
  }
  return 'bg-amber-950/85 border-[#ffd700]/70 text-[#fde047] shadow-[0_0_10px_rgba(255,215,0,0.2)]';
}

interface PerksMedalRackProps {
  perks: Perk[];
  maxSlots: number;
  lang?: TalentsLang;
  compactEmbedded?: boolean;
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

export function getScaledPerkInspectorInfo(
  perk: Perk,
  totalRunGoals = 0,
  lang: TalentsLang = 'es'
): { currentValueLabel: string; progressLabel: string; colorClass: string } | null {
  return getScaledPerkDisplayInfo(perk, totalRunGoals, lang);
}

function formatMedalEffect(
  perk: Perk,
  isHomeGame: boolean,
  inyeccionUsed: boolean,
  sueroUsed: boolean,
  totalRunGoals = 0,
  lang: TalentsLang = 'es'
): { label: string; colorClass: string } {
  const powerLabel = lang === 'en' ? 'POWER' : 'PEGADA';
  switch (perk.specialEffect) {
    case 'MALETIN_KICKOFF_15':
      return {
        label: lang === 'en' ? '-15% Initial Bar' : '-15% Defensa Inicial',
        colorClass: 'text-[#34d399]',
      };
    case 'MALETIN_KICKOFF_25':
      return {
        label: lang === 'en' ? '-25% Initial Bar' : '-25% Defensa Inicial',
        colorClass: 'text-[#34d399]',
      };
    case 'RULETA_X3_OR_PALO':
      return {
        label: lang === 'en' ? '50% x3.0 / 50% Post' : '50% x3.0 / 50% Palo',
        colorClass: 'text-[#ff8585]',
      };
    case 'INYECCION_REVIVE_2':
      return {
        label:
          lang === 'en'
            ? inyeccionUsed
              ? 'Injection Used'
              : 'Revive up to 2'
            : inyeccionUsed
            ? 'Inyección Usada'
            : 'Revive hasta 2',
        colorClass: inyeccionUsed ? 'text-slate-400' : 'text-[#34d399]',
      };
    case 'SUERO_REVIVE_1':
      return {
        label:
          lang === 'en'
            ? sueroUsed
              ? 'Saline Used'
              : 'Recover 1 Player'
            : sueroUsed
            ? 'Suero Usado'
            : 'Recupera 1 Jugador',
        colorClass: sueroUsed ? 'text-slate-400' : 'text-[#38bdf8]',
      };
    case 'PRIMA_POR_GOL_2':
      return {
        label: lang === 'en' ? '+2 COINS / Goal' : '+2 MON / Gol',
        colorClass: 'text-[#ffd700]',
      };
    case 'FALSO_9':
      return {
        label:
          lang === 'en' ? 'MID → FWD (+50%/+25%)' : 'MED → DEL (+50%/+25%)',
        colorClass: 'text-amber-300',
      };
    case 'FACTOR_ESTADIO_HOME_20':
      return {
        label:
          lang === 'en'
            ? isHomeGame
              ? '+20 POWER (Home)'
              : 'Home Only'
            : isHomeGame
            ? '+20 PEGADA (Casa)'
            : 'Solo en Casa',
        colorClass: isHomeGame ? 'text-[#00f0ff]' : 'text-slate-400',
      };
    case 'GRADA_HOME_MULT_45':
      return {
        label:
          lang === 'en'
            ? isHomeGame
              ? '+0.45 Mult (Home)'
              : 'Home Only'
            : isHomeGame
            ? '+0.45 Mult (Casa)'
            : 'Solo en Casa',
        colorClass: isHomeGame ? 'text-amber-300' : 'text-slate-400',
      };
    case 'HOOLIGANS_HOME_25':
      return {
        label:
          lang === 'en'
            ? isHomeGame
              ? '-25% Home (Active)'
              : 'Home Only'
            : isHomeGame
            ? '-25% Casa (Activo)'
            : 'Solo en Casa',
        colorClass: isHomeGame ? 'text-[#ffd700]' : 'text-slate-400',
      };
    case 'HOOLIGANS_HOME_15':
      return {
        label:
          lang === 'en'
            ? isHomeGame
              ? '-15% Home (Active)'
              : 'Home Only'
            : isHomeGame
            ? '-15% Casa (Activo)'
            : 'Solo en Casa',
        colorClass: isHomeGame ? 'text-[#ffd700]' : 'text-slate-400',
      };
    case 'PASE_HUECO_2_MED_25':
      return {
        label: lang === 'en' ? '+25 POWER (2+ MID)' : '+25 PEGADA (2+ MED)',
        colorClass: 'text-[#00f0ff]',
      };
    case 'AUTOBUS_DEF_35':
      return {
        label: lang === 'en' ? '+35 POWER (w/ DEF)' : '+35 PEGADA (con DEF)',
        colorClass: 'text-[#00f0ff]',
      };
    case 'CORNER_3PLUS_30':
      return {
        label: lang === 'en' ? '+30 POWER (3+ cards)' : '+30 PEGADA (3+ cromos)',
        colorClass: 'text-[#00f0ff]',
      };
    case 'CANTERA_CHIPS_18':
      return {
        label: lang === 'en' ? '+18 POWER / Academy' : '+18 PEGADA / Canterano',
        colorClass: 'text-[#34d399]',
      };
    case 'POR_MULT_60':
      return {
        label: lang === 'en' ? '+0.60 Mult (w/ GK)' : '+0.60 Mult (con POR)',
        colorClass: 'text-amber-300',
      };
    case 'FISICO70_CHIPS_28':
      return {
        label: lang === 'en' ? '+28 POWER (PHY >= 70)' : '+28 PEGADA (FIS >= 70)',
        colorClass: 'text-[#00f0ff]',
      };
    case 'FIRST_ATTACK_CHIPS_35':
      return {
        label: lang === 'en' ? '+35 POWER (1st Chance)' : '+35 PEGADA (1ª Ocasión)',
        colorClass: 'text-[#00f0ff]',
      };
    case 'DEL_CHIPS_15':
      return {
        label: lang === 'en' ? '+15 POWER / FWD' : '+15 PEGADA / DEL',
        colorClass: 'text-[#00f0ff]',
      };
    case 'ALL_FIS60_MULT_50':
      return {
        label: lang === 'en' ? '+0.50 Mult (All PHY >= 60)' : '+0.50 Mult (Todos FIS >= 60)',
        colorClass: 'text-amber-300',
      };
    case 'MARCAJE_DEF_10':
      return {
        label: lang === 'en' ? '-10% Bar (w/ DEF)' : '-10% Barra (con DEF)',
        colorClass: 'text-[#ffd700]',
      };
    case 'CATENACCIO_ROTO_2DEF_X2':
      return {
        label: 'x2.00 Mult (2+ DEF)',
        colorClass: 'text-[#ff8585]',
      };
    case 'ASPERSOR_2CARDS_X2_PEGADA':
      return {
        label: lang === 'en' ? 'x2 POWER (2 Cards)' : 'x2 PEGADA (2 Cartas)',
        colorClass: 'text-[#00f0ff]',
      };
    case 'NUEVE_TANQUE_50':
      return {
        label:
          lang === 'en'
            ? 'FWD after MID/FWD +50% QUA'
            : 'DEL tras MED/DEL +50% CAL',
        colorClass: 'text-[#00f0ff]',
      };
    case 'PARED_INFINITA_MULT_50':
      return {
        label:
          lang === 'en' ? '+0.50 Mult (2 consec. MID)' : '+0.50 Mult (2 MED seg.)',
        colorClass: 'text-amber-300',
      };
    case 'CLIMAX_BARRA_MINUS_18':
      return {
        label:
          lang === 'en' ? '-18% Bar (Last/ET)' : '-18% Barra (Últ./Prórroga)',
        colorClass: 'text-[#ffd700]',
      };
    case 'CRACK_DUO_X2':
      return {
        label: lang === 'en' ? 'x2.00 Mult (2+ Star)' : 'x2.00 Mult (2+ Crack)',
        colorClass: 'text-[#ff8585]',
      };
    case 'REMATE_DEL_CHIPS_55':
      return {
        label: lang === 'en' ? '+55 POWER (FWD Finish)' : '+55 PEGADA (Remate DEL)',
        colorClass: 'text-[#00f0ff]',
      };
    case 'BARRILETE_CHANCE4_X3_PEGADA':
      return {
        label:
          lang === 'en' ? 'Last Chance: Best x3 PWR' : 'Últ. Ocasión: Mejor x3 PG',
        colorClass: 'text-[#ffd700]',
      };
    case 'LASER_VERDE_MULT3':
      return {
        label: lang === 'en' ? '0% RNG if Mult > x3' : '0% Azar si Mult > x3',
        colorClass: 'text-[#34d399]',
      };
    case 'MANO_DE_DIOS_PALO_GOL':
      return {
        label: lang === 'en' ? '1 Post -> GOAL / match' : '1 Palo -> ¡GOL! / part.',
        colorClass: 'text-[#ffd700]',
      };
    case 'RONDO_ETERNO_PARED_CONTROL': {
      const val = getScaledPerkValue(perk, totalRunGoals);
      return { label: `+${val} ${powerLabel}`, colorClass: 'text-[#00f0ff]' };
    }
    case 'CAZAGOLES_CONTRA_GOALS_MULT': {
      const val = getScaledPerkValue(perk, totalRunGoals);
      return { label: `+${val.toFixed(2)} Mult`, colorClass: 'text-amber-300' };
    }
    case 'FORTIN_INEXPUGNABLE_2DEF_WIN': {
      const val = getScaledPerkValue(perk, totalRunGoals);
      return { label: `+${val} ${powerLabel}`, colorClass: 'text-[#00f0ff]' };
    }
    case 'CLAUSULA_RESCISION_SHOP_MULT': {
      const val = getScaledPerkValue(perk, totalRunGoals);
      return { label: `+${val.toFixed(2)} Mult`, colorClass: 'text-amber-300' };
    }
    case 'METRONOMO_CENTRO_4CARDS_2MED_MULT': {
      const m = PERK_BALANCE.METRONOMO_CENTRO.multBonus.toFixed(2);
      return {
        label: lang === 'en' ? `+${m} Mult (4+ / 2 MID)` : `+${m} Mult (4+ / 2 MED)`,
        colorClass: 'text-amber-300',
      };
    }
    case 'CAJA_B_MASIA_WIN_COINS':
      return {
        label: lang === 'en' ? '+4 COINS / Win' : '+4 MON / Vic.',
        colorClass: 'text-[#ffd700]',
      };
    case 'CEREBRO_TOTAL_5CARDS_3MED_XMULT': {
      const m = PERK_BALANCE.CEREBRO_TOTAL.multFactor.toFixed(2);
      return {
        label: lang === 'en' ? `x${m} Mult (5 / 3+ MID)` : `x${m} Mult (5 / 3+ MED)`,
        colorClass: 'text-[#ff8585]',
      };
    }
    case 'BALON_LARGO_FAST_CHIPS':
      return {
        label: lang === 'en' ? '+35 POWER (Direct)' : '+35 PEGADA (Directo)',
        colorClass: 'text-[#00f0ff]',
      };
    case 'ZANCADA_SUPERSONICA_DEL_FIS75_MULT':
      return {
        label: lang === 'en' ? '+0.80 Mult (FWD PHY>=75)' : '+0.80 Mult (DEL FIS>=75)',
        colorClass: 'text-amber-300',
      };
    case 'CONTRAGOLPE_QUIRURGICO_FAST_XMULT':
      return {
        label: lang === 'en' ? 'x1.70 Mult (2-3 Cards)' : 'x1.70 Mult (2-3 Cartas)',
        colorClass: 'text-[#ff8585]',
      };
    case 'DOBLE_CERROJO_DEFPOR_CHIPS':
      return {
        label: lang === 'en' ? '+16 POWER / DEF·GK' : '+16 PEGADA / DEF·POR',
        colorClass: 'text-[#00f0ff]',
      };
    case 'HORMIGON_ARMADO_RIVAL_PCT': {
      const pct = Math.round(Math.abs(PERK_BALANCE.HORMIGON_ARMADO.rivalBarraPct) * 100);
      return {
        label: lang === 'en' ? `-${pct}% Rival Bar` : `-${pct}% Barra Rival`,
        colorClass: 'text-[#ffd700]',
      };
    }
    case 'BUS_DOS_PISOS_3DEFPOR_XMULT':
      return {
        label: lang === 'en' ? 'x1.75 Mult (3+ DEF·GK)' : 'x1.75 Mult (3+ DEF·POR)',
        colorClass: 'text-[#ff8585]',
      };
    case 'OJEADOR_ELITE_RARE_DISCOUNT':
      return {
        label: lang === 'en' ? '-2 COINS Rare' : '-2 MON Raros',
        colorClass: 'text-[#ffd700]',
      };
    case 'EGO_GALACTICO_SHORT_STAR_MULT': {
      const m = PERK_BALANCE.EGO_GALACTICO.multBonus.toFixed(2);
      return {
        label: lang === 'en' ? `+${m} Mult (<=2 Star)` : `+${m} Mult (<=2 Top)`,
        colorClass: 'text-amber-300',
      };
    }
    case 'TRIDENTE_GALACTICO_3STARS_XMULT':
      return {
        label: lang === 'en' ? 'x1.80 Mult (3 Rare/Foil)' : 'x1.80 Mult (3 Raros/Foil)',
        colorClass: 'text-[#ff8585]',
      };
    default:
      break;
  }

  switch (perk.operation) {
    case '+fichas':
      return { label: `+${perk.value} ${powerLabel}`, colorClass: 'text-[#00f0ff]' };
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
        label: `${pct > 0 ? `+${pct}` : pct}% ${lang === 'en' ? 'Bar' : 'Barra'}`,
        colorClass: 'text-[#ffd700]',
      };
    }
  }
}

export const PerksMedalRack: React.FC<PerksMedalRackProps> = React.memo(
  ({
    perks,
    maxSlots,
    lang,
    compactEmbedded = false,
    activePerkIndex = -1,
    pulseActive = false,
    locked = false,
    isHomeGame = true,
    inyeccionUsed = false,
    sueroUsed = false,
    exhaustedCount = 0,
    revivingKind = null,
    bossModifier = 'NONE',
    totalRunGoals = 0,
    onTriggerInyeccion,
    onTriggerSuero,
    onReorderPerks,
    onSellPerk,
  }) => {
    const { lang: ctxLang } = useI18n();
    const activeLang: TalentsLang = lang ?? ctxLang;
    const t = TALENTS_I18N[activeLang];
    const [draggedIdx, setDraggedIdx] = useState<number | null>(null);
    const [dragOverIdx, setDragOverIdx] = useState<number | null>(null);
    const [dragOffsetX, setDragOffsetX] = useState(0);
    const [inspectedIdx, setInspectedIdx] = useState<number | null>(null);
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
    const suppressClickRef = useRef(false);

    const activePerks = perks.slice(0, maxSlots);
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

      // Check if grid wraps into multiple rows; if so, pick the closest row first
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
      if (!canReorder || activePerks.length <= 1) return;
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

    const counterPillClass = getCounterPillClass(activePerks.length, maxSlots);

    const gridColsClass =
      maxSlots <= 3
        ? 'grid-cols-3'
        : maxSlots === 4
        ? 'grid-cols-2 min-[340px]:grid-cols-3 pc:grid-cols-4'
        : 'grid-cols-2 min-[340px]:grid-cols-3 pc:grid-cols-5';

    const inspectedRarity = inspectedPerk?.rarity ?? 'COMUN';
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
            className="dugout-shelf border-2 border-[#ffd700]/75 rounded-2xl max-w-md w-full max-h-[90dvh] overflow-y-auto overflow-x-hidden p-5 space-y-4 shadow-[0_14px_32px_rgba(0,0,0,0.75)]"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className={`w-16 h-16 rounded-2xl border-2 flex items-center justify-center p-2 shrink-0 ${inspectedRarityStyle.iconWellClass}`}
                >
                  <PerkIllustration perk={inspectedPerk} className="w-full h-full" />
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <PerkArchetypeBadge perk={inspectedPerk} lang={activeLang} size="sm" />
                    <span
                      className={`px-2 py-0.5 rounded border text-[10px] mland:text-[11px] font-mono-tabular font-bold uppercase ${inspectedRarityStyle.badgeClass}`}
                    >
                      {t.rarity[inspectedRarity]}
                    </span>
                    <span className="text-[11px] font-mono-tabular text-slate-400">
                      {t.slotPrefix} #{inspectedIdx + 1}
                    </span>
                  </div>
                  <h3
                    className={`font-display text-2xl font-bold mt-1 leading-tight break-words ${inspectedRarityStyle.nameClass}`}
                  >
                    {inspectedText.name}
                  </h3>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setInspectedIdx(null)}
                aria-label={t.closeInspectorAria}
                className="tablet-touch-target min-w-[40px] min-h-[40px] p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 cursor-pointer shrink-0 flex items-center justify-center"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <p className="text-sm text-slate-200 leading-relaxed bg-black/35 border border-white/10 rounded-xl p-3.5">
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
                <div className="flex items-center justify-between gap-2 text-xs font-mono-tabular bg-black/45 px-3.5 py-2.5 rounded-xl border border-[#ffd700]/35">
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

            <div className="flex items-center justify-between gap-2 text-xs font-mono-tabular text-slate-300 bg-black/25 px-3.5 py-2.5 rounded-xl border border-white/10">
              <span>
                {t.shopCost}:{' '}
                <strong className="text-white">
                  {getPerkPurchasePrice(inspectedPerk)} {t.coinShort}
                </strong>
              </span>
              <span>
                {t.sellValue}:{' '}
                <strong className="text-[#ffd700]">
                  +{getPerkSellPrice(inspectedPerk)} {t.coinShort}
                </strong>
              </span>
            </div>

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
                    className="arcade-btn-slate tablet-touch-target min-h-[42px] px-3 py-2 rounded-xl text-xs font-extrabold disabled:opacity-35 disabled:pointer-events-none cursor-pointer"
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
                    className="arcade-btn-slate tablet-touch-target min-h-[42px] px-3 py-2 rounded-xl text-xs font-extrabold disabled:opacity-35 disabled:pointer-events-none cursor-pointer"
                  >
                    {t.moveRightShort}
                  </button>
                </div>
              </div>
            )}

            <div className="text-[11px] text-emerald-200/80">
              {t.executionHint}
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setInspectedIdx(null)}
                className="tablet-touch-target min-h-[40px] arcade-btn-slate px-4 py-2 text-xs font-bold rounded-xl cursor-pointer"
              >
                {t.close}
              </button>

              {onSellPerk && !locked && (
                <button
                  type="button"
                  onClick={() => {
                    const idxToSell = inspectedIdx;
                    setInspectedIdx(null);
                    onSellPerk(idxToSell);
                  }}
                  className="tablet-touch-target min-h-[40px] arcade-btn-gold inline-flex items-center gap-1.5 px-4 py-2 text-xs font-extrabold rounded-xl cursor-pointer"
                >
                  <Coins className="w-4 h-4" aria-hidden="true" />
                  {t.sell} (+{getPerkSellPrice(inspectedPerk)} {t.coinShort})
                </button>
              )}
            </div>
          </div>
        </div>
      ) : null;

    return (
      <>
        <section
          data-tutorial="talents-rack"
          aria-label={t.sectionAria}
          className={`w-full min-w-0 ${
            compactEmbedded
              ? 'rounded-xl bg-black/30 border border-white/15 p-2'
              : 'rounded-xl pc:rounded-2xl bg-slate-950/85 border border-white/15 px-2.5 py-2 pc:px-3.5 pc:py-2'
          }`}
        >
          {/* Título + Icono SVG dorado + Píldora contador a la derecha */}
          <div
            className={`flex items-center justify-between gap-2 w-full min-w-0 ${
              compactEmbedded ? 'mb-1.5' : 'mb-1.5 pc:mb-1.5'
            }`}
          >
            <div className="flex items-center gap-1.5 pc:gap-2 min-w-0">
              <TalentPowerIcon
                className={
                  compactEmbedded
                    ? 'w-4 h-4 shrink-0'
                    : 'w-4 h-4 pc:w-4.5 pc:h-4.5 shrink-0'
                }
              />
              <h2
                className={`font-display font-bold uppercase tracking-wider text-white leading-none truncate min-w-0 ${
                  compactEmbedded
                    ? 'text-sm sm:text-base'
                    : 'text-base pc:text-lg'
                }`}
              >
                {t.title}
              </h2>
            </div>

            <span
              aria-label={t.counterAria(activePerks.length, maxSlots)}
              className={`inline-flex items-center justify-center rounded-full border font-mono-tabular tabular-nums font-extrabold leading-none shrink-0 transition-colors duration-200 ${
                compactEmbedded
                  ? 'px-2 py-0.5 text-[11px]'
                  : 'px-2.5 py-0.5 pc:px-2.5 pc:py-0.5 text-[11px] pc:text-xs'
              } ${counterPillClass}`}
            >
              {activePerks.length}/{maxSlots}
            </span>
          </div>

          {/* Rejilla de huecos equipables */}
          <div
            className={`grid ${gridColsClass} gap-1.5 pc:gap-2 xl:gap-2.5 items-stretch w-full min-w-0`}
          >
            {Array.from({ length: maxSlots }).map((_, idx) => {
              const perk = activePerks[idx];
              if (!perk) {
                return (
                  <div
                    key={`empty-medal-${idx}`}
                    title={t.emptySlotTooltip}
                    className={`group relative rounded-xl border-[1.5px] border-dashed border-white/25 bg-black/40 shadow-[inset_0_2px_8px_rgba(0,0,0,0.55)] flex flex-col items-center justify-center text-center transition-[border-color,background-color,box-shadow] duration-150 hover:border-[#ffd700]/60 hover:bg-amber-950/15 hover:shadow-[inset_0_2px_8px_rgba(0,0,0,0.55),0_0_12px_rgba(255,215,0,0.16)] active:border-[#ffd700]/70 active:bg-amber-950/20 active:shadow-[inset_0_2px_8px_rgba(0,0,0,0.55),0_0_14px_rgba(255,215,0,0.22)] select-none min-w-0 ${
                      compactEmbedded
                        ? 'min-h-[56px] px-1.5 py-2 gap-1'
                        : 'min-h-[56px] pc:min-h-[52px] px-2 py-2 pc:px-2 xl:px-3 pc:py-1.5 gap-1 pc:flex-row pc:justify-center pc:gap-1.5 xl:gap-2'
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className="absolute top-1 left-1.5 pc:top-1.5 pc:left-2 px-1 py-0.5 rounded bg-white/[0.06] border border-white/12 text-[9px] mland:text-[11px] pc:text-[10px] font-mono-tabular font-bold text-slate-400/90 leading-none"
                    >
                      #{idx + 1}
                    </span>
                    <span
                      aria-hidden="true"
                      className="w-5 h-5 pc:w-7 pc:h-7 rounded-lg border border-dashed border-white/18 bg-white/[0.03] flex items-center justify-center text-slate-400/55 group-hover:text-[#ffd700]/80 group-hover:border-[#ffd700]/40 transition-colors shrink-0 mt-2 pc:mt-0"
                    >
                      <Plus className="w-3 h-3 pc:w-4 pc:h-4" />
                    </span>
                    <span className="text-[10px] mland:text-[11px] pc:text-xs font-medium text-slate-400/80 group-hover:text-slate-200 leading-tight break-words min-w-0">
                      {t.emptySlot}
                    </span>
                  </div>
                );
              }

              const rarity: PerkRarity = perk.rarity ?? 'COMUN';
              const rarityStyle = RARITY_SLOT_STYLE[rarity];
              const perkText = getLocalizedPerkText(perk, activeLang);
              const effect = formatMedalEffect(
                perk,
                isHomeGame,
                inyeccionUsed,
                sueroUsed,
                totalRunGoals,
                activeLang
              );
              const isLit = activePerkIndex === idx;
              const isDropTarget = dragOverIdx === idx && draggedIdx !== idx;
              const isNewlyEquipped = Boolean(newlyEquippedIds[perk.id]);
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
                perk.value < 2.0;

              const isDraggingThis = draggedIdx === idx;

              return (
                <div
                  key={`${perk.id}-${idx}`}
                  ref={(el) => {
                    slotRefs.current[idx] = el;
                  }}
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
                      ? { transform: `translateX(${dragOffsetX}px) translateY(-4px) scale(1.04)` }
                      : undefined
                  }
                  title={t.inspectTooltip(perkText.description)}
                  className={`gpu-layer group relative flex flex-col justify-between rounded-xl border ${
                    isDraggingThis
                      ? 'transition-none z-30 border-[#00f0ff] ring-2 ring-[#00f0ff] shadow-[0_10px_24px_rgba(0,240,255,0.35)] bg-slate-900'
                      : 'transition-[transform,opacity,border-color] duration-150'
                  } min-w-0 touch-none select-none ${
                    compactEmbedded
                      ? 'p-1.5 gap-1'
                      : 'p-1.5 pc:px-2 xl:px-2.5 pc:py-1.5 pc:min-h-[52px] gap-1 pc:flex-row pc:items-center pc:gap-1.5 xl:gap-2'
                  } ${!locked ? (isDraggingThis ? 'cursor-grabbing' : 'cursor-pointer') : ''} ${
                    isNewlyEquipped ? 'animate-talent-equip' : ''
                  } ${
                    isDraggingThis
                      ? ''
                      : isLit
                      ? 'border-[#ffd700] ring-2 ring-[#ffd700] scale-105 -translate-y-0.5 z-20 bg-slate-900'
                      : (revivingKind === 'inyeccion' &&
                          perk.specialEffect === 'INYECCION_REVIVE_2') ||
                        (revivingKind === 'suero' &&
                          perk.specialEffect === 'SUERO_REVIVE_1')
                      ? 'border-[#34d399] ring-2 ring-[#34d399] bg-slate-900'
                      : isDropTarget
                      ? 'border-[#00f0ff] ring-2 ring-[#00f0ff] scale-[1.03] bg-[#042f38]/90'
                      : pulseActive
                      ? 'border-amber-400/80 bg-slate-900'
                      : isReviveSpent || isHomeMuted || isBlockedByPetrodolares
                      ? 'border-rose-500/40 bg-slate-950/90 opacity-60'
                      : rarityStyle.cardClass
                  }`}
                >
                  {/* Destello dorado al equipar (compositor-only, respeta prefers-reduced-motion) */}
                  {isNewlyEquipped && (
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 rounded-[inherit] overflow-hidden z-10"
                    >
                      <span className="animate-talent-equip-glow absolute inset-0 rounded-[inherit] ring-2 ring-inset ring-[#ffd700]/80 bg-[#ffd700]/15" />
                      <span className="animate-talent-gold-flash absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-[#fde047]/70 to-transparent" />
                    </span>
                  )}

                  {/* Cabecera móvil/tablet: insignia #hueco + indicador de rareza */}
                  <div
                    className={`flex items-center justify-between gap-1 w-full ${
                      compactEmbedded ? '' : 'pc:hidden'
                    }`}
                  >
                    <span className="px-1 py-0.5 rounded bg-black/45 border border-white/15 text-[9px] mland:text-[11px] font-mono-tabular font-bold text-slate-300 leading-none">
                      #{idx + 1}
                    </span>
                    <span
                      aria-label={t.rarity[rarity]}
                      title={t.rarity[rarity]}
                      className={`w-1.5 h-1.5 rounded-full shrink-0 ${rarityStyle.dotClass}`}
                    />
                  </div>

                  {/* Arrastre (solo PC) */}
                  {canReorder && !compactEmbedded && (
                    <span
                      onClick={(e) => e.stopPropagation()}
                      className="hidden pc:inline-block cursor-grab text-slate-400 hover:text-white shrink-0"
                      title={t.dragTitle}
                    >
                      <GripVertical className="w-3.5 h-3.5" aria-hidden="true" />
                    </span>
                  )}

                  {/* Contenido principal: Icono + Nombre completo (sin cortar) + Efecto */}
                  <div
                    className={`flex flex-col items-center text-center min-w-0 flex-1 ${
                      compactEmbedded
                        ? ''
                        : 'pc:flex-row pc:items-center pc:text-left pc:gap-2.5'
                    }`}
                  >
                    <div
                      className={`rounded-lg border flex items-center justify-center shrink-0 p-0.5 ${
                        compactEmbedded
                          ? 'w-7 h-7'
                          : 'w-8 h-8 pc:w-9 pc:h-9 pc:rounded-xl pc:p-1'
                      } ${rarityStyle.iconWellClass}`}
                    >
                      <PerkIllustration perk={perk} className="w-full h-full" />
                    </div>

                    <div className="min-w-0 w-full mt-1 pc:mt-0">
                      {!compactEmbedded && (
                        <div className="hidden pc:flex items-center gap-1.5 mb-0.5">
                          <span className="px-1.5 py-0.5 rounded bg-black/45 border border-white/15 text-[9px] font-mono-tabular font-bold text-slate-300 leading-none">
                            #{idx + 1}
                          </span>
                          <span
                            className={`text-[10px] font-mono-tabular font-bold uppercase tracking-wide leading-none ${rarityStyle.rarityTextClass}`}
                          >
                            {t.rarity[rarity]}
                          </span>
                        </div>
                      )}

                      <div
                        className={`font-display font-bold leading-[1.1] break-normal w-full ${
                          compactEmbedded
                            ? 'text-[11px]'
                            : 'text-[11.5px] pc:text-[12.5px] xl:text-[13.5px]'
                        } ${rarityStyle.nameClass}`}
                      >
                        {perkText.name}
                      </div>

                      {isBlockedByPetrodolares ? (
                        <div
                          className={`font-mono-tabular font-bold leading-tight mt-0.5 break-words line-through text-rose-400 ${
                            compactEmbedded
                              ? 'text-[9.5px] mland:text-[11px]'
                              : 'text-[9.5px] mland:text-[11px] pc:text-[11px]'
                          }`}
                        >
                          {t.blockedBadge}
                        </div>
                      ) : getScaledPerkDisplayInfo(perk, totalRunGoals, activeLang) ? (
                        <div className="mt-0.5 flex justify-center pc:justify-start">
                          <PerkScalingBadge
                            perk={perk}
                            totalRunGoals={totalRunGoals}
                            lang={activeLang}
                            compact
                          />
                        </div>
                      ) : (
                        <div
                          className={`font-mono-tabular font-bold leading-tight mt-0.5 break-words ${
                            compactEmbedded
                              ? 'text-[9.5px] mland:text-[11px]'
                              : 'text-[9.5px] mland:text-[11px] pc:text-[11px]'
                          } ${effect.colorClass}`}
                        >
                          {effect.label}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Botones de acción (Inyección / Suero) */}
                  {(isInyeccionReady || isSueroReady) && (
                    <div className="flex items-center justify-center gap-1 pt-0.5 pc:pt-0 shrink-0">
                      {isInyeccionReady && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onTriggerInyeccion?.();
                          }}
                          className="tablet-touch-target arcade-btn-emerald min-h-[40px] pc:min-h-0 px-2 py-0.5 pc:px-2.5 pc:py-1 text-[10px] mland:text-[11px] pc:text-[11px] font-extrabold rounded-lg inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          <Syringe className="w-3 h-3 pc:w-3.5 pc:h-3.5" aria-hidden="true" />
                          {revivingKind === 'inyeccion' ? t.cancel : t.revive2}
                        </button>
                      )}

                      {isSueroReady && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onTriggerSuero?.();
                          }}
                          className="tablet-touch-target arcade-btn-emerald min-h-[40px] pc:min-h-0 px-2 py-0.5 pc:px-2.5 pc:py-1 text-[10px] mland:text-[11px] pc:text-[11px] font-extrabold rounded-lg inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          <Droplets className="w-3 h-3 pc:w-3.5 pc:h-3.5" aria-hidden="true" />
                          {revivingKind === 'suero' ? t.cancel : t.revive1}
                        </button>
                      )}
                    </div>
                  )}

                  {/* Controles de inspección y reordenamiento */}
                  {((!locked && !compactEmbedded) || (canReorder && activePerks.length > 1)) && (
                    <div
                      className={`items-center justify-center gap-0.5 shrink-0 ${
                        canReorder && activePerks.length > 1
                          ? 'flex pt-0.5 border-t border-white/10 pc:pt-0 pc:border-t-0'
                          : 'hidden pc:flex'
                      }`}
                    >
                      {!locked && !compactEmbedded && (
                        <span
                          aria-hidden="true"
                          className="hidden pc:inline-flex items-center justify-center w-5 h-5 rounded-full bg-white/5 text-slate-400 group-hover:text-[#ffd700] mr-0.5"
                        >
                          <Info className="w-3 h-3" />
                        </span>
                      )}

                      {canReorder && activePerks.length > 1 && (
                        <div
                          onClick={(e) => e.stopPropagation()}
                          className="flex items-center gap-0.5 pc:pl-1 pc:border-l pc:border-white/10"
                        >
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => onReorderPerks?.(idx, idx - 1)}
                            aria-label={t.moveLeftAria(perkText.name)}
                            title={t.moveLeftAria(perkText.name)}
                            className="tablet-touch-target min-w-[40px] min-h-[40px] pc:min-w-[28px] pc:min-h-[28px] inline-flex items-center justify-center p-1 rounded hover:bg-white/15 text-slate-300 hover:text-white disabled:opacity-25 disabled:pointer-events-none cursor-pointer"
                          >
                            <ChevronLeft className="w-4 h-4 pc:w-3.5 pc:h-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === activePerks.length - 1}
                            onClick={() => onReorderPerks?.(idx, idx + 1)}
                            aria-label={t.moveRightAria(perkText.name)}
                            title={t.moveRightAria(perkText.name)}
                            className="tablet-touch-target min-w-[40px] min-h-[40px] pc:min-w-[28px] pc:min-h-[28px] inline-flex items-center justify-center p-1 rounded hover:bg-white/15 text-slate-300 hover:text-white disabled:opacity-25 disabled:pointer-events-none cursor-pointer"
                          >
                            <ChevronRight className="w-4 h-4 pc:w-3.5 pc:h-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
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
