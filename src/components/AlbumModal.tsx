import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  Flame,
  Layers,
  Lock,
  Shield,
  Sparkles,
  Sprout,
  Swords,
  X,
  Zap,
} from 'lucide-react';
import {
  CARD_EDITION_RULES,
  getLocalizedFormationText,
  getLocalizedPerkText,
  getPerkDiscoveryStats,
  getPerkPurchasePrice,
  getPerkSellPrice,
  PERK_BALANCE,
  PERK_CATALOG,
} from '../core';
import {
  CardEdition,
  FormationId,
  Perk,
  PerkRarity,
  PlayerCard,
} from '../core/types';
import { PitchCollectibleCard } from './CollectibleCard';
import { PerkArchetypeBadge, PerkUiLang } from './PerkBadges';
import { PerkIllustration } from './PerkIllustration';

interface AlbumModalProps {
  isOpen: boolean;
  equippedPerks?: readonly Perk[];
  discoveredPerkIds?: readonly string[];
  activeFormation?: FormationId;
  lang?: PerkUiLang;
  onClose: () => void;
}

type AlbumSectionTab = 'PERKS' | 'EDITIONS' | 'FORMATIONS';
type RarityFilter = 'ALL' | PerkRarity;

const ALBUM_FILTERS_STORAGE_KEY = 'roguefut_album_filters_v1';

interface AlbumFilterState {
  rarityFilter: RarityFilter;
  onlyUnlocked: boolean;
}

const RARITY_ORDER: readonly PerkRarity[] = ['LEGENDARIA', 'RARA', 'COMUN'];

function isValidRarityFilter(value: unknown): value is RarityFilter {
  return (
    value === 'ALL' ||
    (typeof value === 'string' &&
      (RARITY_ORDER as readonly string[]).includes(value))
  );
}

function loadAlbumFilterState(): AlbumFilterState {
  try {
    if (typeof localStorage === 'undefined') {
      return { rarityFilter: 'ALL', onlyUnlocked: false };
    }
    const raw = localStorage.getItem(ALBUM_FILTERS_STORAGE_KEY);
    if (!raw) return { rarityFilter: 'ALL', onlyUnlocked: false };
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') {
      return { rarityFilter: 'ALL', onlyUnlocked: false };
    }
    const obj = parsed as Record<string, unknown>;
    return {
      rarityFilter: isValidRarityFilter(obj.rarityFilter)
        ? obj.rarityFilter
        : 'ALL',
      onlyUnlocked:
        typeof obj.onlyUnlocked === 'boolean' ? obj.onlyUnlocked : false,
    };
  } catch {
    return { rarityFilter: 'ALL', onlyUnlocked: false };
  }
}

function saveAlbumFilterState(state: AlbumFilterState): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(ALBUM_FILTERS_STORAGE_KEY, JSON.stringify(state));
    }
  } catch {
    // Ignorar fallos de cuota o almacenamiento restringido
  }
}

const RARITY_HEADER_META: Record<
  PerkRarity,
  {
    title: string;
    priceInfo: string;
    badgeClass: string;
    borderClass: string;
    lockedBorderClass: string;
    lockedIconClass: string;
  }
> = {
  LEGENDARIA: {
    title: 'Talentos Legendarios',
    priceInfo: 'Compra 14 MON · Venta 7 MON',
    badgeClass: 'bg-[#ffd700] text-slate-950',
    borderClass: 'border-[#ffd700]/65',
    lockedBorderClass: 'border-[#ffd700]/25',
    lockedIconClass: 'text-[#ffd700]/75',
  },
  RARA: {
    title: 'Talentos Raros',
    priceInfo: 'Compra 9 MON · Venta 4 MON',
    badgeClass: 'bg-[#00f0ff] text-slate-950',
    borderClass: 'border-[#00f0ff]/60',
    lockedBorderClass: 'border-[#00f0ff]/25',
    lockedIconClass: 'text-[#00f0ff]/75',
  },
  COMUN: {
    title: 'Talentos Comunes',
    priceInfo: 'Compra 6 MON · Venta 3 MON',
    badgeClass: 'bg-slate-200 text-slate-950',
    borderClass: 'border-slate-300/45',
    lockedBorderClass: 'border-slate-500/35',
    lockedIconClass: 'text-slate-400',
  },
};

function getPerkSynergyTip(perk: Perk): string {
  switch (perk.specialEffect) {
    case 'MALETIN_KICKOFF_15':
    case 'MALETIN_KICKOFF_25':
      return 'Sinergia: Ideal contra Jefes defensivos o junto a Hooligans para desplomar la barra rival.';
    case 'FACTOR_ESTADIO_HOME_20':
    case 'GRADA_HOME_MULT_45':
    case 'HOOLIGANS_HOME_15':
    case 'HOOLIGANS_HOME_25':
      return 'Sinergia: Brilla en partidos impares (1º y 3º de cada división, en casa).';
    case 'PASE_HUECO_2_MED_25':
    case 'PARED_INFINITA_MULT_50':
      return 'Sinergia: Combina con Pared Corta, Jugada de Pizarra y formación 3-5-2.';
    case 'AUTOBUS_DEF_35':
    case 'MARCAJE_DEF_10':
    case 'CATENACCIO_ROTO_2DEF_X2':
      return 'Sinergia: Explota el sistema 5-3-2 Muro Defensivo y los combos Contragolpe Letal.';
    case 'SUERO_REVIVE_1':
    case 'INYECCION_REVIVE_2':
      return 'Sinergia: Permite lanzar asedios de 4-5 cromos pronto y recuperar titulares para el final.';
    case 'CORNER_3PLUS_30':
      return 'Sinergia: Suma +30 PEGADA fácil en Jugada de Pizarra o cadenas largas de 3+ cromos.';
    case 'CANTERA_CHIPS_18':
      return 'Sinergia: Multiplica su valor con cromos edición Canterano y Química de Cantera.';
    case 'POR_MULT_60':
      return 'Sinergia: Inicia jugadas con POR → MED → DEL para sumar Salida Limpia + Jugada de Pizarra.';
    case 'FISICO70_CHIPS_28':
    case 'ALL_FIS60_MULT_50':
      return 'Sinergia: Combina de maravilla con jugadores Tanque y plantillas con Físico ≥ 60 frente a Barro F.C.';
    case 'FIRST_ATTACK_CHIPS_35':
      return 'Sinergia: Golpea fuerte en la Ocasión 1 para jugar el resto del partido con ventaja.';
    case 'DEL_CHIPS_15':
    case 'REMATE_DEL_CHIPS_55':
    case 'NUEVE_TANQUE_50':
      return 'Sinergia: Coloca siempre un DEL al final (o juega 4-3-3 Tridente Ofensivo).';
    case 'ASPERSOR_2CARDS_X2_PEGADA':
      return 'Sinergia: Duplica el impacto de jugadas rápidas de 2 cartas (Contragolpe Directo o Doble DEL).';
    case 'PRIMA_POR_GOL_2':
      return 'Sinergia: Genera economía explosiva para cobrar hasta +5 MON de interés en las recompensas al ganar el partido.';
    case 'FALSO_9':
      return 'Sinergia: Convierte a tu mejor MED en rematador estrella aunque no tengas DEL disponible.';
    case 'CLIMAX_BARRA_MINUS_18':
      return 'Sinergia: Contrarresta directamente la defensa +25% de Galácticos Continentales en Ocasión 4.';
    case 'CRACK_DUO_X2':
      return 'Sinergia: Combina con Sociedad Galáctica (2+ Cracks) para alcanzar multiplicadores > x4.';
    case 'BARRILETE_CHANCE4_X3_PEGADA':
      return 'Sinergia: Reserva tu cromo con mayor Calidad (o Canterano entrenado) para la Ocasión 4.';
    case 'LASER_VERDE_MULT3':
      return 'Sinergia: Elimina la mala suerte del portero rival cuando superas x3.00 Mult.';
    case 'MANO_DE_DIOS_PALO_GOL':
      return 'Sinergia: Seguro de vida ante el 10% del larguero; combina bien con Ruleta Rusa del Míster.';
    case 'RULETA_X3_OR_PALO':
      return 'Sinergia: Alto riesgo. Acompáñalo con Mano de Dios para transformar el palo en gol.';
    case 'RONDO_ETERNO_PARED_CONTROL':
      return 'Sinergia: Escala rápido en formaciones 3-5-2 encadenando 2+ MED consecutivos o Control Total (3 MED).';
    case 'CAZAGOLES_CONTRA_GOALS_MULT':
      return 'Sinergia: Colócalo a la izquierda de tus talentos xMult; crece con cada gol que marcas en la run.';
    case 'FORTIN_INEXPUGNABLE_2DEF_WIN':
      return 'Sinergia: Juega al menos 2 DEF en alguna jugada (p. ej. Contragolpe Letal o 5-3-2) en cada victoria.';
    case 'CLAUSULA_RESCISION_SHOP_MULT':
      return 'Sinergia: Invierte en fichajes, entrenamientos y mejoras Foil en la tienda para escalar su +Mult.';
    case 'METRONOMO_CENTRO_4CARDS_2MED_MULT':
      return 'Sinergia: Juega cadenas de 4+ cartas con al menos 2 MED (ideal en 3-5-2 junto a Pared Infinita y Rondo Eterno).';
    case 'CAJA_B_MASIA_WIN_COINS':
      return 'Sinergia: Activa Pared Rápida (2 MED seguidos) o Control Total (3 MED) en el partido para cobrar +4 MON al ganar.';
    case 'CEREBRO_TOTAL_5CARDS_3MED_XMULT':
      return 'Sinergia: Colócalo a la derecha de Metrónomo del Centro y juega cadenas de 5 cartas con 3+ MED (Asedio Masivo + Control Total).';
    case 'BALON_LARGO_FAST_CHIPS':
      return 'Sinergia: Juega 2-3 cartas sin MED o saltando directo de DEF a DEL (Contragolpe Directo / Contragolpe Letal).';
    case 'ZANCADA_SUPERSONICA_DEL_FIS75_MULT':
      return 'Sinergia: Remata cadenas cortas (<=3 cartas) con un DEL de Físico >= 75, combinando con El 9 Tanque y Bota de Fuego.';
    case 'CONTRAGOLPE_QUIRURGICO_FAST_XMULT':
      return 'Sinergia: Potencia al máximo las jugadas rápidas de 2-3 cartas junto a Aspersor Traicionero y Zancada Supersónica.';
    case 'DOBLE_CERROJO_DEFPOR_CHIPS':
      return 'Sinergia: Acumula DEF y POR en la cadena (5-3-2 Muro Defensivo) para sumar +16 PEGADA por cada defensa o portero.';
    case 'HORMIGON_ARMADO_RIVAL_PCT':
      return `Sinergia: Reduce un ${Math.round(Math.abs(PERK_BALANCE.HORMIGON_ARMADO.rivalBarraPct) * 100)}% la Barra Rival desde el primer ataque en cualquier ocasión; apílalo con El Maletín y Marcaje.`;
    case 'BUS_DOS_PISOS_3DEFPOR_XMULT':
      return 'Sinergia: Juega 3 o más DEF/POR en la cadena (Muro Infranqueable / 5-3-2) y coloca este Talento a la derecha de tus +Mult.';
    case 'OJEADOR_ELITE_RARE_DISCOUNT':
      return 'Sinergia: Ahorra 2 MON al fichar cromos Raros en la tienda para escalar Cláusula de Rescisión y Tridente Galáctico.';
    case 'EGO_GALACTICO_SHORT_STAR_MULT':
      return 'Sinergia: Brilla en jugadas de 1-2 cartas cuando incluyes cromos Raros o Foil (Foil también suma +20 PEGADA).';
    case 'TRIDENTE_GALACTICO_3STARS_XMULT':
      return 'Sinergia: Juega exactamente 3 cromos Raros o Foil; mejora cromos a Foil al saltar tienda o ficha Raros en mercado.';
    default:
      if (perk.operation === '+mult') {
        return 'Sinergia: Colócalo a la IZQUIERDA de tus talentos xMult para multiplicar esta suma.';
      }
      if (perk.operation === 'x_mult') {
        return 'Sinergia: Colócalo a la DERECHA de tus talentos +Mult (y supera x2.0 ante Petrodólares).';
      }
      if (perk.operation === 'rival_barra_pct') {
        return 'Sinergia: Reduce el umbral del gol y facilita superar la zona de palo.';
      }
      return 'Sinergia: Suma PEGADA pura que se multiplica por tu Mult total de la jugada.';
  }
}

interface EditionShowcaseItem {
  edition: Exclude<CardEdition, 'NORMAL'>;
  accentClass: string;
  sampleCard: PlayerCard;
}

const EDITION_SHOWCASE: EditionShowcaseItem[] = [
  {
    edition: 'FOIL',
    accentClass: 'border-[#00f0ff]/75 bg-gradient-to-b from-cyan-950/60 to-slate-950/90',
    sampleCard: {
      id: 'showcase-foil',
      name: 'Álvaro Merino',
      position: 'MED',
      nationality: 'España',
      nationalityCode: 'ESP',
      trait: 'Metrónomo',
      attributes: { calidad: 34, fisico: 72, mentalidad: 78 },
      edition: 'FOIL',
      tags: ['Veterano', 'Canterano'],
    },
  },
  {
    edition: 'HOLOGRAFICO',
    accentClass: 'border-fuchsia-400/75 bg-gradient-to-b from-fuchsia-950/55 to-slate-950/90',
    sampleCard: {
      id: 'showcase-holo',
      name: 'Enzo Navarro',
      position: 'DEL',
      nationality: 'Argentina',
      nationalityCode: 'ARG',
      trait: 'Frío en el Área',
      attributes: { calidad: 38, fisico: 70, mentalidad: 84 },
      edition: 'HOLOGRAFICO',
      tags: ['Crack'],
    },
  },
  {
    edition: 'CANTERANO',
    accentClass: 'border-emerald-400/75 bg-gradient-to-b from-emerald-950/60 to-slate-950/90',
    sampleCard: {
      id: 'showcase-canterano',
      name: 'Hugo Serrano',
      position: 'DEF',
      nationality: 'España',
      nationalityCode: 'ESP',
      trait: 'Central Pulcro',
      attributes: { calidad: 29, fisico: 76, mentalidad: 74 },
      edition: 'CANTERANO',
      tags: ['Canterano', 'Muro'],
    },
  },
  {
    edition: 'MALDITO',
    accentClass: 'border-purple-400/80 bg-gradient-to-b from-purple-950/75 to-slate-950/95',
    sampleCard: {
      id: 'showcase-maldito',
      name: 'Víctor Sangre',
      position: 'DEL',
      nationality: 'Brasil',
      nationalityCode: 'BRA',
      trait: 'Ariete Tanque',
      attributes: { calidad: 41, fisico: 85, mentalidad: 79 },
      edition: 'MALDITO',
      tags: ['Tanque', 'Crack'],
    },
  },
];

const FORMATION_DIAGRAM_LINES: Record<
  FormationId,
  { rows: number[]; tip: { es: string; en: string } }
> = {
  '4-4-2': {
    rows: [1, 4, 4, 2],
    tip: {
      es: 'Mazo inicial 1 POR · 4 DEF · 4 MED · 2 DEL. Sistema sólido que premia con +0.20 Mult cuando combinas 3 o más líneas distintas (ej. DEF + MED + DEL o POR + DEF + MED).',
      en: 'Starting deck 1 GK · 4 DEF · 4 MID · 2 FWD. Solid setup rewarding +0.20 Mult when combining 3+ distinct lines (e.g. DEF + MID + FWD or GK + DEF + MID).',
    },
  },
  '5-3-2': {
    rows: [1, 5, 3, 2],
    tip: {
      es: 'Mazo inicial 1 POR · 5 DEF · 3 MED · 2 DEL. Permite alinear hasta 6 cromos (si hay 1 DEF) y suma +12 PEGADA por cada DEF en la jugada. Activa Asedio Masivo (5+ cromos) tanto con 5 como con 6 cartas.',
      en: 'Starting deck 1 GK · 5 DEF · 3 MID · 2 FWD. Lets you field up to 6 cards (if 1 DEF is included) and adds +12 POWER for each DEF in the play. Triggers Massive Siege (5+ cards) with both 5 and 6 cards.',
    },
  },
  '4-3-3': {
    rows: [1, 4, 3, 3],
    tip: {
      es: 'Mazo inicial 1 POR · 4 DEF · 3 MED · 3 DEL. El Tridente Ofensivo (3 DEL en la jugada) es accesible de serie, sin Falso 9: cada DEL aporta además +12 PEGADA.',
      en: 'Starting deck 1 GK · 4 DEF · 3 MID · 3 FWD. Attacking Trident (3 FWDs in the play) is available from the start without False 9: each FWD also adds +12 POWER.',
    },
  },
  '3-5-2': {
    rows: [1, 3, 5, 2],
    tip: {
      es: 'Mazo inicial 1 POR · 3 DEF · 5 MED · 2 DEL. Escala el Multiplicador (+0.14 por cada MED) junto a Pared Corta y Control Total.',
      en: 'Starting deck 1 GK · 3 DEF · 5 MID · 2 FWD. Scales Multiplier (+0.14 per MID) alongside Short Wall and Total Control.',
    },
  },
};

export const AlbumModal: React.FC<AlbumModalProps> = ({
  isOpen,
  equippedPerks = [],
  discoveredPerkIds = [],
  activeFormation,
  lang = 'es',
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<AlbumSectionTab>('PERKS');
  const [rarityFilter, setRarityFilter] = useState<RarityFilter>(
    () => loadAlbumFilterState().rarityFilter
  );
  const [onlyUnlocked, setOnlyUnlocked] = useState<boolean>(
    () => loadAlbumFilterState().onlyUnlocked
  );

  useEffect(() => {
    saveAlbumFilterState({ rarityFilter, onlyUnlocked });
  }, [rarityFilter, onlyUnlocked]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  const equippedIdSet = useMemo(
    () => new Set(equippedPerks.map((p) => p.id)),
    [equippedPerks]
  );

  const discoveryStats = useMemo(() => {
    const merged = new Set<string>(discoveredPerkIds);
    equippedIdSet.forEach((id) => merged.add(id));
    return getPerkDiscoveryStats(merged);
  }, [discoveredPerkIds, equippedIdSet]);

  const groupedPerks = useMemo(() => {
    const groups: Record<PerkRarity, { perk: Perk; number: number }[]> = {
      LEGENDARIA: [],
      RARA: [],
      COMUN: [],
    };
    PERK_CATALOG.forEach((perk, idx) => {
      const r: PerkRarity = perk.rarity ?? 'COMUN';
      groups[r].push({ perk, number: idx + 1 });
    });
    return groups;
  }, []);

  const rarityCounts = useMemo(() => {
    const counts: Record<PerkRarity, { unlocked: number; total: number }> = {
      LEGENDARIA: { unlocked: 0, total: 0 },
      RARA: { unlocked: 0, total: 0 },
      COMUN: { unlocked: 0, total: 0 },
    };
    for (const rarity of RARITY_ORDER) {
      const entries = groupedPerks[rarity];
      const unlocked = entries.filter(({ perk }) =>
        discoveryStats.discoveredSet.has(perk.id)
      ).length;
      counts[rarity] = { unlocked, total: entries.length };
    }
    return counts;
  }, [groupedPerks, discoveryStats.discoveredSet]);

  if (!isOpen) return null;

  const visibleRarities =
    rarityFilter === 'ALL' ? RARITY_ORDER : [rarityFilter];
  const totalPerksCount = discoveryStats.totalCount;
  const scopedCounts =
    rarityFilter === 'ALL'
      ? {
          unlocked: discoveryStats.discoveredCount,
          total: totalPerksCount,
        }
      : rarityCounts[rarityFilter];
  const hasVisiblePerks = visibleRarities.some((rarity) => {
    const entries = groupedPerks[rarity];
    return onlyUnlocked
      ? entries.some(({ perk }) => discoveryStats.discoveredSet.has(perk.id))
      : entries.length > 0;
  });

  return (
    <div
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="El Álbum del Míster"
      className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-2 sm:p-5 overlay-safe-padding"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-5xl max-h-[92dvh] rounded-2xl sm:rounded-3xl border-2 sm:border-4 border-[#ffd700] bg-[#0b1f16] text-slate-100 flex flex-col overflow-hidden shadow-[0_18px_42px_rgba(0,0,0,0.85)]"
      >
        {/* Cabecera estilo Álbum Panini Táctico + Barra de Progreso */}
        <header className="px-3 sm:px-6 py-2.5 mland:py-2 sm:py-4 bg-gradient-to-r from-[#071911] via-[#0e3222] to-[#071911] border-b-2 border-[#ffd700]/45 space-y-2.5 mland:space-y-1.5 shrink-0">
          <div className="flex items-start sm:items-center justify-between gap-2 sm:gap-3 min-w-0">
            <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1">
              <div className="w-8 h-8 mland:w-8 mland:h-8 sm:w-11 sm:h-11 rounded-xl bg-gradient-to-b from-[#fde047] to-[#ca8a04] text-slate-950 flex items-center justify-center border-2 border-white shrink-0">
                <BookOpen className="w-4 h-4 sm:w-6 sm:h-6" aria-hidden="true" />
              </div>
              <div className="min-w-0 flex-1">
                <h2 className="font-display text-lg mland:text-lg sm:text-3xl font-black tracking-wide text-[#ffd700] leading-none truncate">
                  EL ÁLBUM DEL MÍSTER
                </h2>
                <p className="text-[10px] mland:text-[11px] sm:text-xs text-emerald-100/85 mt-1 mland:mt-0.5 font-mono-tabular leading-tight truncate">
                  Colección Oficial · {totalPerksCount} Talentos · 5 Ediciones · 4 Sistemas
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar Álbum"
              className="tablet-touch-target arcade-btn-slate mland:min-h-[40px] mland:min-w-[40px] inline-flex items-center gap-1 sm:gap-1.5 px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-xl text-[11px] sm:text-xs font-bold cursor-pointer whitespace-nowrap shrink-0"
            >
              <X className="w-3.5 h-3.5 sm:w-4 sm:h-4" aria-hidden="true" />
              <span className="hidden xs:inline sm:inline">Cerrar</span>
              <span className="hidden sm:inline mland:hidden">Álbum</span>
            </button>
          </div>

          {/* Barra de Progreso de Colección */}
          <div
            data-tutorial="album-progress"
            className="rounded-xl bg-black/45 border border-[#ffd700]/30 px-2.5 sm:px-3.5 py-2 mland:py-1.5 space-y-1.5 mland:space-y-1 min-w-0"
          >
            <div className="flex flex-wrap items-center justify-between gap-1.5 min-w-0">
              <span className="text-[11px] sm:text-xs font-mono-tabular font-bold text-[#ffd700] leading-snug">
                🏆 Colección del Míster: {discoveryStats.discoveredCount}/{totalPerksCount} Desbloqueados ({discoveryStats.percentage}%)
              </span>
              <span className="text-[10px] mland:text-[11px] font-mono-tabular text-emerald-200/75 hidden sm:inline">
                Progreso permanente entre runs
              </span>
            </div>
            <div
              role="progressbar"
              aria-label="Progreso de descubrimiento de talentos"
              aria-valuemin={0}
              aria-valuemax={totalPerksCount}
              aria-valuenow={discoveryStats.discoveredCount}
              className="w-full h-2.5 sm:h-3 rounded-full bg-slate-950 border border-white/15 overflow-hidden"
            >
              <svg
                viewBox="0 0 100 10"
                preserveAspectRatio="none"
                className="w-full h-full block"
                aria-hidden="true"
              >
                <defs>
                  <linearGradient id="albumProgressGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="#ca8a04" />
                    <stop offset="55%" stopColor="#ffd700" />
                    <stop offset="100%" stopColor="#34d399" />
                  </linearGradient>
                </defs>
                <rect
                  x="0"
                  y="0"
                  width={Math.max(0, Math.min(100, discoveryStats.percentage))}
                  height="10"
                  rx="4"
                  fill="url(#albumProgressGrad)"
                />
              </svg>
            </div>
          </div>
        </header>

        {/* Pestañas de Navegación */}
        <div
          data-tutorial="album-tabs"
          className="px-3 sm:px-6 py-2 mland:py-1.5 bg-black/45 border-b border-white/15 flex flex-col sm:flex-row sm:flex-wrap sm:items-center sm:justify-between gap-2 mland:gap-1.5 shrink-0 overflow-x-hidden"
        >
          <div className="flex items-center gap-1 bg-slate-950/90 p-1 rounded-xl border border-white/15 w-full sm:w-auto overflow-x-auto no-scrollbar">
            <button
              type="button"
              onClick={() => setActiveTab('PERKS')}
              className={`tablet-touch-target mland:min-h-[40px] flex-1 sm:flex-none px-2 sm:px-3 py-1.5 rounded-lg text-[10.5px] mland:text-[11px] sm:text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                activeTab === 'PERKS'
                  ? 'bg-[#ffd700] text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              Talentos
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('EDITIONS')}
              className={`tablet-touch-target mland:min-h-[40px] flex-1 sm:flex-none px-2 sm:px-3 py-1.5 rounded-lg text-[10.5px] mland:text-[11px] sm:text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                activeTab === 'EDITIONS'
                  ? 'bg-[#00f0ff] text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              Ediciones
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('FORMATIONS')}
              className={`tablet-touch-target mland:min-h-[40px] flex-1 sm:flex-none px-2 sm:px-3 py-1.5 rounded-lg text-[10.5px] mland:text-[11px] sm:text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                activeTab === 'FORMATIONS'
                  ? 'bg-[#34d399] text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              Formaciones
            </button>
          </div>

          {activeTab === 'PERKS' && (
            <div
              role="group"
              aria-label="Filtros del álbum"
              className="flex flex-nowrap sm:flex-wrap items-center gap-1.5 w-full sm:w-auto max-w-full overflow-x-auto no-scrollbar"
            >
              {(
                [
                  {
                    id: 'ALL' as const,
                    label: 'Todos',
                    unlocked: discoveryStats.discoveredCount,
                    total: totalPerksCount,
                  },
                  {
                    id: 'LEGENDARIA' as const,
                    label: 'Legendario',
                    unlocked: rarityCounts.LEGENDARIA.unlocked,
                    total: rarityCounts.LEGENDARIA.total,
                  },
                  {
                    id: 'RARA' as const,
                    label: 'Raro',
                    unlocked: rarityCounts.RARA.unlocked,
                    total: rarityCounts.RARA.total,
                  },
                  {
                    id: 'COMUN' as const,
                    label: 'Común',
                    unlocked: rarityCounts.COMUN.unlocked,
                    total: rarityCounts.COMUN.total,
                  },
                ]
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  aria-pressed={rarityFilter === f.id}
                  onClick={() => setRarityFilter(f.id)}
                  className={`tablet-touch-target mland:min-h-[40px] px-2 sm:px-2.5 py-1 rounded-lg text-[10.5px] mland:text-[11px] sm:text-[11px] font-mono-tabular font-bold border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    rarityFilter === f.id
                      ? 'bg-emerald-800 border-[#34d399] text-white'
                      : 'bg-slate-950/70 border-white/15 text-slate-300 hover:border-white/40'
                  }`}
                >
                  {f.label} {f.unlocked}/{f.total}
                </button>
              ))}

              <button
                type="button"
                role="switch"
                aria-checked={onlyUnlocked}
                onClick={() => setOnlyUnlocked((prev) => !prev)}
                className={`tablet-touch-target mland:min-h-[40px] inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[10.5px] mland:text-[11px] sm:text-[11px] font-mono-tabular font-bold border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  onlyUnlocked
                    ? 'bg-[#ffd700]/20 border-[#ffd700] text-[#ffd700]'
                    : 'bg-slate-950/70 border-white/15 text-slate-300 hover:border-white/40'
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`inline-flex items-center w-6 h-3.5 rounded-full p-0.5 transition-colors shrink-0 ${
                    onlyUnlocked ? 'bg-[#ffd700]' : 'bg-slate-700'
                  }`}
                >
                  <span
                    className={`w-2.5 h-2.5 rounded-full bg-slate-950 transition-transform ${
                      onlyUnlocked ? 'translate-x-2.5' : 'translate-x-0'
                    }`}
                  />
                </span>
                <span>
                  Solo desbloqueados {scopedCounts.unlocked}/{scopedCounts.total}
                </span>
              </button>
            </div>
          )}
        </div>

        {/* Contenido Desplazable del Álbum */}
        <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden p-3 mland:p-2.5 sm:p-6 space-y-5 mland:space-y-3 sm:space-y-6">
          {activeTab === 'PERKS' &&
            visibleRarities.map((rarity) => {
              const meta = RARITY_HEADER_META[rarity];
              const allEntries = groupedPerks[rarity];
              const unlockedInSection = rarityCounts[rarity].unlocked;
              const entries = onlyUnlocked
                ? allEntries.filter(({ perk }) =>
                    discoveryStats.discoveredSet.has(perk.id)
                  )
                : allEntries;

              if (onlyUnlocked && entries.length === 0) {
                return null;
              }

              return (
                <section key={rarity} className="space-y-3 min-w-0">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-white/15 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 min-w-0">
                      <span
                        className={`px-2 py-0.5 rounded font-mono-tabular text-[10px] mland:text-[11px] sm:text-[11px] font-black uppercase shrink-0 ${meta.badgeClass}`}
                      >
                        {rarity === 'LEGENDARIA'
                          ? 'Legendario'
                          : rarity === 'RARA'
                          ? 'Raro'
                          : 'Común'}
                      </span>
                      <h3 className="font-display text-lg sm:text-2xl font-bold text-white leading-tight">
                        {meta.title} ({unlockedInSection}/{allEntries.length})
                      </h3>
                    </div>
                    <span className="text-[11px] sm:text-xs font-mono-tabular text-[#ffd700] font-bold">
                      {meta.priceInfo}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 mland:grid-cols-2 md:grid-cols-2 gap-2.5 sm:gap-3 min-w-0">
                    {entries.map(({ perk, number }) => {
                      const isDiscovered = discoveryStats.discoveredSet.has(perk.id);
                      const isEquipped = equippedIdSet.has(perk.id);

                      if (!isDiscovered) {
                        return (
                          <article
                            key={perk.id}
                            aria-label="Talento sin descubrir"
                            className={`rounded-2xl border-2 bg-[#050c09] p-3 sm:p-3.5 flex items-start gap-2.5 sm:gap-3.5 min-w-0 overflow-hidden ${meta.lockedBorderClass}`}
                          >
                            <div
                              className={`relative w-12 h-12 sm:w-14 sm:h-14 rounded-xl bg-gradient-to-b from-slate-900/90 to-slate-950 border p-1.5 flex items-center justify-center overflow-hidden shrink-0 ${meta.lockedBorderClass}`}
                            >
                              {/* Silueta oscura sutil del talento real */}
                              <PerkIllustration
                                perk={perk}
                                className="w-full h-full brightness-0 opacity-15 contrast-200 select-none pointer-events-none"
                              />
                              <div
                                aria-hidden="true"
                                className="absolute inset-0 bg-slate-950/55 flex items-center justify-center"
                              >
                                <Lock
                                  className={`w-5 h-5 sm:w-6 sm:h-6 ${meta.lockedIconClass}`}
                                  strokeWidth={2}
                                />
                              </div>
                            </div>

                            <div className="min-w-0 flex-1 space-y-1.5">
                              <div className="flex flex-wrap items-center justify-between gap-1.5 min-w-0">
                                <h4 className="font-display text-lg sm:text-xl font-bold text-slate-300 leading-tight break-words">
                                  ???
                                </h4>
                                <span
                                  className={`px-2 py-0.5 rounded-md border bg-slate-950/80 font-mono-tabular text-[10px] mland:text-[11px] font-bold text-slate-400 shrink-0 ${meta.lockedBorderClass}`}
                                >
                                  Bloqueado
                                </span>
                              </div>

                              <p className="text-[11px] sm:text-xs text-slate-500 leading-snug">
                                Equipa o usa este talento al menos una vez en cualquier run para revelar su ilustración, estadísticas y sinergias.
                              </p>
                            </div>
                          </article>
                        );
                      }

                      const buyPrice = getPerkPurchasePrice(perk);
                      const sellPrice = getPerkSellPrice(perk);
                      const perkText = getLocalizedPerkText(perk, lang);

                      return (
                        <article
                          key={perk.id}
                          className={`rounded-2xl border-2 p-3 sm:p-3.5 bg-[#091510] flex items-start gap-2.5 sm:gap-3.5 min-w-0 overflow-hidden ${
                            isEquipped
                              ? 'border-[#34d399] ring-1 ring-[#34d399]/60'
                              : meta.borderClass
                          }`}
                        >
                          <div className="flex flex-col items-center gap-1 shrink-0">
                            <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-xl bg-slate-950 border border-white/20 p-1.5 flex items-center justify-center">
                              <PerkIllustration perk={perk} className="w-full h-full" />
                            </div>
                            <span className="font-mono-tabular text-[10px] mland:text-[11px] font-bold text-slate-400">
                              #{String(number).padStart(2, '0')}
                            </span>
                          </div>

                          <div className="min-w-0 flex-1 space-y-1.5">
                            <div className="flex flex-wrap items-center justify-between gap-1.5 min-w-0">
                              <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                                <h4 className="font-display text-lg sm:text-xl font-bold text-white leading-tight break-words">
                                  {perkText.name}
                                </h4>
                                <PerkArchetypeBadge perk={perk} lang={lang} size="xs" />
                              </div>
                              <div className="flex items-center gap-1.5 font-mono-tabular text-[10px] mland:text-[11px] sm:text-[11px] font-bold shrink-0">
                                {isEquipped && (
                                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-500/20 border border-[#34d399] text-[#34d399] text-[10px] mland:text-[11px]">
                                    <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                                    {lang === 'en' ? 'EQUIPPED' : 'EN USO'}
                                  </span>
                                )}
                                <span className="text-[#ffd700] whitespace-nowrap">
                                  {buyPrice} / +{sellPrice} MON
                                </span>
                              </div>
                            </div>

                            <p className="text-xs sm:text-sm text-slate-200 leading-snug">
                              {perkText.description}
                            </p>

                            <p className="text-[11px] text-emerald-200/85 bg-emerald-950/55 border border-emerald-500/20 rounded-lg px-2.5 py-1.5 leading-snug">
                              {getPerkSynergyTip(perk)}
                            </p>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                </section>
              );
            })}

          {activeTab === 'PERKS' && !hasVisiblePerks && (
            <div className="rounded-2xl border border-white/15 bg-black/40 p-6 text-center space-y-3">
              <p className="text-sm font-bold text-slate-200">
                No hay talentos desbloqueados con este filtro todavía.
              </p>
              <p className="text-xs text-slate-400">
                Equipa o usa talentos durante tus runs para desbloquearlos en el Álbum del Míster.
              </p>
              <button
                type="button"
                onClick={() => {
                  setRarityFilter('ALL');
                  setOnlyUnlocked(false);
                }}
                className="tablet-touch-target arcade-btn-slate mland:min-h-[40px] inline-flex items-center px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer"
              >
                Mostrar todos los talentos
              </button>
            </div>
          )}

          {activeTab === 'EDITIONS' && (
            <section className="space-y-4 min-w-0">
              <div className="pb-2 border-b border-white/15">
                <h3 className="font-display text-xl sm:text-2xl font-bold text-white">
                  Vitrina de Ediciones Especiales de Cromos
                </h3>
                <p className="text-xs text-emerald-100/80 mt-0.5">
                  Inspecciona el acabado visual y la bonificación exacta de cada edición al abrir sobres o fichar en tienda.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                {EDITION_SHOWCASE.map((item, idx) => {
                  const rule = CARD_EDITION_RULES[item.edition];
                  const editionTitle =
                    lang === 'en'
                      ? `${rule.label.en.toUpperCase()} CARD`
                      : `CROMO ${rule.label.es.toUpperCase()}`;
                  return (
                    <article
                      key={item.edition}
                      className={`rounded-2xl border-2 p-3 flex flex-col justify-between gap-3 min-w-0 ${item.accentClass}`}
                    >
                      <div className="flex items-center justify-between gap-2 text-[11px] font-mono-tabular font-black min-w-0">
                        <span className="inline-flex items-center gap-1.5 text-white min-w-0">
                          {item.edition === 'FOIL' && (
                            <Sparkles className="w-3.5 h-3.5 text-[#00f0ff] shrink-0" aria-hidden="true" />
                          )}
                          {item.edition === 'HOLOGRAFICO' && (
                            <Sparkles className="w-3.5 h-3.5 text-fuchsia-300 shrink-0" aria-hidden="true" />
                          )}
                          {item.edition === 'CANTERANO' && (
                            <Sprout className="w-3.5 h-3.5 text-emerald-300 shrink-0" aria-hidden="true" />
                          )}
                          {item.edition === 'MALDITO' && (
                            <Flame className="w-3.5 h-3.5 text-purple-300 shrink-0" aria-hidden="true" />
                          )}
                          <span className="truncate">{editionTitle}</span>
                        </span>
                        <span className="px-1.5 py-0.5 rounded bg-black/55 border border-white/15 text-[#ffd700] shrink-0">
                          {rule.shopRatePct}%
                        </span>
                      </div>

                      {/* Mockup visual real del cromo */}
                      <div className="pointer-events-none select-none">
                        <PitchCollectibleCard
                          card={item.sampleCard}
                          orderNumber={idx + 1}
                          isFinisher={false}
                          lang={lang}
                        />
                      </div>

                      <div className="space-y-1.5">
                        <div className="px-2.5 py-1 rounded-lg bg-black/55 border border-white/15 font-mono-tabular text-xs font-black text-[#00f0ff] text-center">
                          {rule.shortEffect[lang]}
                        </div>
                        <p className="text-[11px] text-slate-200 leading-snug">
                          {rule.fullDescription[lang]}
                        </p>
                      </div>
                    </article>
                  );
                })}
              </div>

              {/* Resumen compacto de Edición Estándar (75%) */}
              <div className="rounded-2xl border border-white/20 bg-black/40 px-4 py-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-mono-tabular font-bold text-slate-200">
                  <Shield className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
                  <span>
                    {lang === 'en'
                      ? 'NORMAL CARD (Standard)'
                      : 'CROMO NORMAL (Estándar)'}
                  </span>
                  <span className="px-1.5 py-0.5 rounded bg-slate-800 border border-white/15 text-[#ffd700]">
                    {CARD_EDITION_RULES.NORMAL.shopRatePct}%
                  </span>
                </div>
                <p className="text-xs text-slate-300">
                  {CARD_EDITION_RULES.NORMAL.synergyTip[lang]}
                </p>
              </div>
            </section>
          )}

          {activeTab === 'FORMATIONS' && (
            <section className="space-y-4 min-w-0">
              <div className="pb-2 border-b border-white/15">
                <h3 className="font-display text-xl sm:text-2xl font-bold text-white">
                  {lang === 'en'
                    ? 'Tactical Formations & Starting Decks'
                    : 'Sistemas Tácticos y Pasivas de Campo'}
                </h3>
                <p className="text-xs text-emerald-100/80 mt-0.5">
                  {lang === 'en'
                    ? 'Your formation is your starting deck: chosen at the start of Career and locked for the entire run (in Daily Challenge it is fixed by the day seed).'
                    : 'Tu formación es tu mazo inicial: se elige al empezar la carrera y queda bloqueada hasta el final de la run (en el Reto Diario viene fijada por la semilla del día).'}
                </p>
              </div>

              <div className="grid grid-cols-1 mland:grid-cols-2 md:grid-cols-2 gap-3.5 sm:gap-4">
                {(['4-4-2', '5-3-2', '4-3-3', '3-5-2'] as FormationId[]).map(
                  (fId) => {
                    const spec = getLocalizedFormationText(fId, lang);
                    const diagram = FORMATION_DIAGRAM_LINES[fId];
                    const isActive = activeFormation === fId;
                    const icon =
                      fId === '5-3-2' ? (
                        <Shield className="w-5 h-5 text-sky-400 shrink-0" aria-hidden="true" />
                      ) : fId === '4-3-3' ? (
                        <Swords className="w-5 h-5 text-rose-400 shrink-0" aria-hidden="true" />
                      ) : fId === '3-5-2' ? (
                        <Zap className="w-5 h-5 text-amber-400 shrink-0" aria-hidden="true" />
                      ) : (
                        <Layers className="w-5 h-5 text-emerald-400 shrink-0" aria-hidden="true" />
                      );

                    return (
                      <article
                        key={fId}
                        className={`rounded-2xl border-2 p-3.5 sm:p-4 bg-[#081d13] flex items-center gap-3 sm:gap-4 min-w-0 ${
                          isActive
                            ? 'border-[#ffd700] ring-1 ring-[#ffd700]/60'
                            : 'border-white/15'
                        }`}
                      >
                        {/* Mini Diagrama Táctico de Puntos */}
                        <div className="w-16 h-24 sm:w-20 sm:h-28 rounded-xl bg-[#0c3c24] border border-white/25 p-1.5 sm:p-2 flex flex-col justify-between shrink-0">
                          {[...diagram.rows].reverse().map((count, rIdx) => (
                            <div
                              key={rIdx}
                              className="flex items-center justify-center gap-1"
                            >
                              {Array.from({ length: count }).map((_, dIdx) => (
                                <span
                                  key={dIdx}
                                  className={`w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full ${
                                    rIdx === 0
                                      ? 'bg-[#ef4444]'
                                      : rIdx === 1
                                      ? 'bg-[#f59e0b]'
                                      : rIdx === 2
                                      ? 'bg-[#3b82f6]'
                                      : 'bg-[#eab308]'
                                  }`}
                                />
                              ))}
                            </div>
                          ))}
                        </div>

                        <div className="min-w-0 flex-1 space-y-1.5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                              {icon}
                              <h4 className="font-display text-xl sm:text-2xl font-bold text-white leading-none">
                                {spec.label}
                              </h4>
                            </div>
                            {isActive && (
                              <span className="font-mono-tabular text-[10px] mland:text-[11px] font-black px-2 py-0.5 rounded bg-[#ffd700] text-slate-950 shrink-0">
                                {lang === 'en' ? 'ACTIVE' : 'ACTIVA'}
                              </span>
                            )}
                          </div>

                          <p className="text-xs sm:text-sm font-bold text-[#00f0ff]">
                            {spec.summary}
                          </p>
                          <p className="text-[11px] sm:text-xs text-slate-300 leading-snug">
                            {diagram.tip[lang]}
                          </p>
                        </div>
                      </article>
                    );
                  }
                )}
              </div>
            </section>
          )}
        </div>

        {/* Pie con Botón Limpio [Cerrar Álbum] */}
        <footer className="px-3 sm:px-6 py-2.5 mland:py-2 sm:py-3 bg-black/55 border-t border-white/15 flex items-center justify-between gap-2 sm:gap-3 shrink-0">
          <span className="text-[10px] mland:text-[11px] sm:text-xs font-mono-tabular text-emerald-200/80 min-w-0 truncate">
            Pulsa Esc o el botón para volver
          </span>
          <button
            type="button"
            onClick={onClose}
            className="tablet-touch-target arcade-btn-gold mland:min-h-[40px] inline-flex items-center gap-2 px-4 sm:px-5 py-2 sm:py-2.5 rounded-xl text-xs sm:text-sm font-black cursor-pointer whitespace-nowrap shrink-0"
          >
            Cerrar Álbum
          </button>
        </footer>
      </div>
    </div>
  );
};
