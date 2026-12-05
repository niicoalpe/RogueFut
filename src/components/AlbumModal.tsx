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
import { formatNumber, formatRegionName, translate, useI18n } from '../i18n';
import type { TranslationKey } from '../i18n/es';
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
    titleKey: TranslationKey;
    priceInfoKey: TranslationKey;
    badgeClass: string;
    borderClass: string;
    lockedBorderClass: string;
    lockedIconClass: string;
  }
> = {
  LEGENDARIA: {
    titleKey: 'album.rarity.LEGENDARIA.title',
    priceInfoKey: 'album.rarity.LEGENDARIA.priceInfo',
    badgeClass: 'bg-[#ffd700] text-slate-950',
    borderClass: 'border-[#ffd700]/65',
    lockedBorderClass: 'border-[#ffd700]/25',
    lockedIconClass: 'text-[#ffd700]/75',
  },
  RARA: {
    titleKey: 'album.rarity.RARA.title',
    priceInfoKey: 'album.rarity.RARA.priceInfo',
    badgeClass: 'bg-[#00f0ff] text-slate-950',
    borderClass: 'border-[#00f0ff]/60',
    lockedBorderClass: 'border-[#00f0ff]/25',
    lockedIconClass: 'text-[#00f0ff]/75',
  },
  COMUN: {
    titleKey: 'album.rarity.COMUN.title',
    priceInfoKey: 'album.rarity.COMUN.priceInfo',
    badgeClass: 'bg-slate-200 text-slate-950',
    borderClass: 'border-slate-300/45',
    lockedBorderClass: 'border-slate-500/35',
    lockedIconClass: 'text-slate-400',
  },
};

function getPerkSynergyTip(
  perk: Perk,
  t: ReturnType<typeof useI18n>['t']
): string {
  switch (perk.specialEffect) {
    case 'MALETIN_KICKOFF_15':
    case 'MALETIN_KICKOFF_25':
      return t('album.synergy.maletin');
    case 'FACTOR_ESTADIO_HOME_20':
    case 'GRADA_HOME_MULT_45':
    case 'HOOLIGANS_HOME_15':
    case 'HOOLIGANS_HOME_25':
      return t('album.synergy.home');
    case 'PASE_HUECO_2_MED_25':
    case 'PARED_INFINITA_MULT_50':
      return t('album.synergy.pasePared');
    case 'AUTOBUS_DEF_35':
    case 'MARCAJE_DEF_10':
    case 'CATENACCIO_ROTO_2DEF_X2':
      return t('album.synergy.defMuro');
    case 'SUERO_REVIVE_1':
    case 'INYECCION_REVIVE_2':
      return t('album.synergy.revive');
    case 'CORNER_3PLUS_30':
      return t('album.synergy.corner');
    case 'CANTERA_CHIPS_18':
      return t('album.synergy.cantera');
    case 'POR_MULT_60':
      return t('album.synergy.porMult');
    case 'FISICO70_CHIPS_28':
    case 'ALL_FIS60_MULT_50':
      return t('album.synergy.fisico');
    case 'FIRST_ATTACK_CHIPS_35':
      return t('album.synergy.firstAttack');
    case 'DEL_CHIPS_15':
    case 'REMATE_DEL_CHIPS_55':
    case 'NUEVE_TANQUE_50':
      return t('album.synergy.delFinish');
    case 'ASPERSOR_2CARDS_X2_PEGADA':
      return t('album.synergy.aspersor');
    case 'PRIMA_POR_GOL_2':
      return t('album.synergy.primaGol');
    case 'FALSO_9':
      return t('album.synergy.falso9');
    case 'CLIMAX_BARRA_MINUS_18':
      return t('album.synergy.climax');
    case 'CRACK_DUO_X2':
      return t('album.synergy.crackDuo');
    case 'BARRILETE_CHANCE4_X3_PEGADA':
      return t('album.synergy.barrilete');
    case 'LASER_VERDE_MULT3':
      return t('album.synergy.laser');
    case 'MANO_DE_DIOS_PALO_GOL':
      return t('album.synergy.manoDios');
    case 'RULETA_X3_OR_PALO':
      return t('album.synergy.ruleta');
    case 'RONDO_ETERNO_PARED_CONTROL':
      return t('album.synergy.rondo');
    case 'CAZAGOLES_CONTRA_GOALS_MULT':
      return t('album.synergy.cazagoles');
    case 'FORTIN_INEXPUGNABLE_2DEF_WIN':
      return t('album.synergy.fortin');
    case 'CLAUSULA_RESCISION_SHOP_MULT':
      return t('album.synergy.clausula');
    case 'METRONOMO_CENTRO_4CARDS_2MED_MULT':
      return t('album.synergy.metronomo');
    case 'CAJA_B_MASIA_WIN_COINS':
      return t('album.synergy.cajaB');
    case 'CEREBRO_TOTAL_5CARDS_3MED_XMULT':
      return t('album.synergy.cerebro');
    case 'BALON_LARGO_FAST_CHIPS':
      return t('album.synergy.balonLargo');
    case 'ZANCADA_SUPERSONICA_DEL_FIS75_MULT':
      return t('album.synergy.zancada');
    case 'CONTRAGOLPE_QUIRURGICO_FAST_XMULT':
      return t('album.synergy.contragolpeQuirurgico');
    case 'DOBLE_CERROJO_DEFPOR_CHIPS':
      return t('album.synergy.dobleCerrojo');
    case 'HORMIGON_ARMADO_RIVAL_PCT':
      return t('album.synergy.hormigon', {
        pct: Math.round(Math.abs(PERK_BALANCE.HORMIGON_ARMADO.rivalBarraPct) * 100),
      });
    case 'BUS_DOS_PISOS_3DEFPOR_XMULT':
      return t('album.synergy.busDosPisos');
    case 'OJEADOR_ELITE_RARE_DISCOUNT':
      return t('album.synergy.ojeador');
    case 'EGO_GALACTICO_SHORT_STAR_MULT':
      return t('album.synergy.egoGalactico');
    case 'TRIDENTE_GALACTICO_3STARS_XMULT':
      return t('album.synergy.tridenteGalactico');
    default:
      if (perk.operation === '+mult') {
        return t('album.synergy.defaultAddMult');
      }
      if (perk.operation === 'x_mult') {
        return t('album.synergy.defaultXMult');
      }
      if (perk.operation === 'rival_barra_pct') {
        return t('album.synergy.defaultRivalPct');
      }
      return t('album.synergy.defaultPower');
  }
}

interface EditionShowcaseItem {
  edition: Exclude<CardEdition, 'NORMAL'>;
  accentClass: string;
  countryIso: string;
  traitKey: TranslationKey;
  sampleCard: PlayerCard;
}

const EDITION_SHOWCASE: EditionShowcaseItem[] = [
  {
    edition: 'FOIL',
    accentClass: 'border-[#00f0ff]/75 bg-gradient-to-b from-cyan-950/60 to-slate-950/90',
    countryIso: 'ES',
    traitKey: 'album.showcase.foilTrait',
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
    countryIso: 'AR',
    traitKey: 'album.showcase.holoTrait',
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
    countryIso: 'ES',
    traitKey: 'album.showcase.canteranoTrait',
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
    countryIso: 'BR',
    traitKey: 'album.showcase.malditoTrait',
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
  { rows: number[]; tipKey: TranslationKey }
> = {
  '4-4-2': {
    rows: [1, 4, 4, 2],
    tipKey: 'album.formationTip.4-4-2',
  },
  '5-3-2': {
    rows: [1, 5, 3, 2],
    tipKey: 'album.formationTip.5-3-2',
  },
  '4-3-3': {
    rows: [1, 4, 3, 3],
    tipKey: 'album.formationTip.4-3-3',
  },
  '3-5-2': {
    rows: [1, 3, 5, 2],
    tipKey: 'album.formationTip.3-5-2',
  },
};

export const AlbumModal: React.FC<AlbumModalProps> = ({
  isOpen,
  equippedPerks = [],
  discoveredPerkIds = [],
  activeFormation,
  lang,
  onClose,
}) => {
  const { t, lang: ctxLang } = useI18n();
  const activeLang = lang ?? ctxLang;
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
      aria-label={t('album.dialogAria')}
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
                  {t('album.title')}
                </h2>
                <p className="text-[10px] mland:text-[11px] sm:text-xs text-emerald-100/85 mt-1 mland:mt-0.5 font-mono-tabular leading-tight truncate">
                  {t('album.subtitle', { count: totalPerksCount })}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label={t('album.closeAria')}
              className="tablet-touch-target arcade-btn-slate min-h-[40px] min-w-[40px] inline-flex items-center justify-center gap-1 sm:gap-1.5 px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-xl text-[11px] sm:text-xs font-bold cursor-pointer whitespace-nowrap shrink-0"
            >
              <X className="w-3.5 h-3.5 sm:w-4 sm:h-4" aria-hidden="true" />
              <span className="hidden xs:inline sm:inline">{t('common.close')}</span>
              <span className="hidden sm:inline mland:hidden">{t('common.album')}</span>
            </button>
          </div>

          {/* Barra de Progreso de Colección */}
          <div
            data-tutorial="album-progress"
            className="rounded-xl bg-black/45 border border-[#ffd700]/30 px-2.5 sm:px-3.5 py-2 mland:py-1.5 space-y-1.5 mland:space-y-1 min-w-0"
          >
            <div className="flex flex-wrap items-center justify-between gap-1.5 min-w-0">
              <span className="text-[11px] sm:text-xs font-mono-tabular font-bold text-[#ffd700] leading-snug">
                {t('album.progressSummary', {
                  discovered: formatNumber(discoveryStats.discoveredCount, activeLang),
                  total: formatNumber(totalPerksCount, activeLang),
                  pct: formatNumber(discoveryStats.percentage, activeLang),
                })}
              </span>
              <span className="text-[10px] mland:text-[11px] font-mono-tabular text-emerald-200/75 hidden sm:inline">
                {t('album.progressHint')}
              </span>
            </div>
            <div
              role="progressbar"
              aria-label={t('album.progressAria')}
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
              className={`tablet-touch-target min-h-[40px] flex-1 sm:flex-none px-2 sm:px-3 py-1.5 rounded-lg text-[10.5px] mland:text-[11px] sm:text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                activeTab === 'PERKS'
                  ? 'bg-[#ffd700] text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              {t('album.tab.perks')}
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('EDITIONS')}
              className={`tablet-touch-target min-h-[40px] flex-1 sm:flex-none px-2 sm:px-3 py-1.5 rounded-lg text-[10.5px] mland:text-[11px] sm:text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                activeTab === 'EDITIONS'
                  ? 'bg-[#00f0ff] text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              {t('album.tab.editions')}
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('FORMATIONS')}
              className={`tablet-touch-target min-h-[40px] flex-1 sm:flex-none px-2 sm:px-3 py-1.5 rounded-lg text-[10.5px] mland:text-[11px] sm:text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                activeTab === 'FORMATIONS'
                  ? 'bg-[#34d399] text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              {t('album.tab.formations')}
            </button>
          </div>

          {activeTab === 'PERKS' && (
            <div
              role="group"
              aria-label={t('album.filtersAria')}
              className="flex flex-nowrap sm:flex-wrap items-center gap-1.5 w-full sm:w-auto max-w-full overflow-x-auto no-scrollbar"
            >
              {(
                [
                  {
                    id: 'ALL' as const,
                    label: t('album.filter.all'),
                    unlocked: discoveryStats.discoveredCount,
                    total: totalPerksCount,
                  },
                  {
                    id: 'LEGENDARIA' as const,
                    label: t('album.filter.legendary'),
                    unlocked: rarityCounts.LEGENDARIA.unlocked,
                    total: rarityCounts.LEGENDARIA.total,
                  },
                  {
                    id: 'RARA' as const,
                    label: t('album.filter.rare'),
                    unlocked: rarityCounts.RARA.unlocked,
                    total: rarityCounts.RARA.total,
                  },
                  {
                    id: 'COMUN' as const,
                    label: t('album.filter.common'),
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
                  className={`tablet-touch-target min-h-[40px] px-2.5 sm:px-2.5 py-1.5 rounded-lg text-[10.5px] mland:text-[11px] sm:text-[11px] font-mono-tabular font-bold border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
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
                className={`tablet-touch-target min-h-[40px] inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[10.5px] mland:text-[11px] sm:text-[11px] font-mono-tabular font-bold border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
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
                  {t('album.filter.onlyUnlocked', {
                    unlocked: scopedCounts.unlocked,
                    total: scopedCounts.total,
                  })}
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
                          ? t('album.filter.legendary')
                          : rarity === 'RARA'
                          ? t('album.filter.rare')
                          : t('album.filter.common')}
                      </span>
                      <h3 className="font-display text-lg sm:text-2xl font-bold text-white leading-tight">
                        {t(meta.titleKey)} ({unlockedInSection}/{allEntries.length})
                      </h3>
                    </div>
                    <span className="text-[11px] sm:text-xs font-mono-tabular text-[#ffd700] font-bold">
                      {t(meta.priceInfoKey)}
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
                            aria-label={t('album.lockedCardAria')}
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
                                  {t('album.lockedBadge')}
                                </span>
                              </div>

                              <p className="text-[11px] sm:text-xs text-slate-500 leading-snug">
                                {t('album.lockedDesc')}
                              </p>
                            </div>
                          </article>
                        );
                      }

                      const buyPrice = getPerkPurchasePrice(perk);
                      const sellPrice = getPerkSellPrice(perk);
                      const perkText = getLocalizedPerkText(perk, activeLang);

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
                                <PerkArchetypeBadge perk={perk} lang={activeLang} size="xs" />
                              </div>
                              <div className="flex items-center gap-1.5 font-mono-tabular text-[10px] mland:text-[11px] sm:text-[11px] font-bold shrink-0">
                                {isEquipped && (
                                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-500/20 border border-[#34d399] text-[#34d399] text-[10px] mland:text-[11px]">
                                    <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                                    {t('album.equippedBadge')}
                                  </span>
                                )}
                                <span className="text-[#ffd700] whitespace-nowrap">
                                  {t('album.pricePair', { buy: buyPrice, sell: sellPrice })}
                                </span>
                              </div>
                            </div>

                            <p className="text-xs sm:text-sm text-slate-200 leading-snug">
                              {perkText.description}
                            </p>

                            <p className="text-[11px] text-emerald-200/85 bg-emerald-950/55 border border-emerald-500/20 rounded-lg px-2.5 py-1.5 leading-snug">
                              {getPerkSynergyTip(perk, t)}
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
                {t('album.emptyTitle')}
              </p>
              <p className="text-xs text-slate-400">
                {t('album.emptyDesc')}
              </p>
              <button
                type="button"
                onClick={() => {
                  setRarityFilter('ALL');
                  setOnlyUnlocked(false);
                }}
                className="tablet-touch-target arcade-btn-slate min-h-[40px] inline-flex items-center px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer"
              >
                {t('album.showAllBtn')}
              </button>
            </div>
          )}

          {activeTab === 'EDITIONS' && (
            <section className="space-y-4 min-w-0">
              <div className="pb-2 border-b border-white/15">
                <h3 className="font-display text-xl sm:text-2xl font-bold text-white">
                  {t('album.editions.title')}
                </h3>
                <p className="text-xs text-emerald-100/80 mt-0.5">
                  {t('album.editions.subtitle')}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                {EDITION_SHOWCASE.map((item, idx) => {
                  const rule = CARD_EDITION_RULES[item.edition];
                  const editionTitle = t('album.editions.cardTitle', {
                    label: rule.label[activeLang].toUpperCase(),
                  });
                  const localizedSampleCard: PlayerCard = {
                    ...item.sampleCard,
                    nationality: formatRegionName(
                      item.countryIso,
                      activeLang,
                      item.sampleCard.nationality
                    ),
                    trait: translate(activeLang, item.traitKey),
                  };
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
                          {formatNumber(rule.shopRatePct, activeLang)}%
                        </span>
                      </div>

                      {/* Mockup visual real del cromo */}
                      <div className="pointer-events-none select-none">
                        <PitchCollectibleCard
                          card={localizedSampleCard}
                          orderNumber={idx + 1}
                          isFinisher={false}
                          lang={activeLang}
                        />
                      </div>

                      <div className="space-y-1.5">
                        <div className="px-2.5 py-1 rounded-lg bg-black/55 border border-white/15 font-mono-tabular text-xs font-black text-[#00f0ff] text-center">
                          {rule.shortEffect[activeLang]}
                        </div>
                        <p className="text-[11px] text-slate-200 leading-snug">
                          {rule.fullDescription[activeLang]}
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
                    {t('album.editions.normalTitle')}
                  </span>
                  <span className="px-1.5 py-0.5 rounded bg-slate-800 border border-white/15 text-[#ffd700]">
                    {formatNumber(CARD_EDITION_RULES.NORMAL.shopRatePct, activeLang)}%
                  </span>
                </div>
                <p className="text-xs text-slate-300">
                  {CARD_EDITION_RULES.NORMAL.synergyTip[activeLang]}
                </p>
              </div>
            </section>
          )}

          {activeTab === 'FORMATIONS' && (
            <section className="space-y-4 min-w-0">
              <div className="pb-2 border-b border-white/15">
                <h3 className="font-display text-xl sm:text-2xl font-bold text-white">
                  {t('album.formations.title')}
                </h3>
                <p className="text-xs text-emerald-100/80 mt-0.5">
                  {t('album.formations.subtitle')}
                </p>
              </div>

              <div className="grid grid-cols-1 mland:grid-cols-2 md:grid-cols-2 gap-3.5 sm:gap-4">
                {(['4-4-2', '5-3-2', '4-3-3', '3-5-2'] as FormationId[]).map(
                  (fId) => {
                    const spec = getLocalizedFormationText(fId, activeLang);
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
                                {t('album.formations.activeBadge')}
                              </span>
                            )}
                          </div>

                          <p className="text-xs sm:text-sm font-bold text-[#00f0ff]">
                            {spec.summary}
                          </p>
                          <p className="text-[11px] sm:text-xs text-slate-300 leading-snug">
                            {t(diagram.tipKey)}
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
            {t('album.footerHint')}
          </span>
          <button
            type="button"
            onClick={onClose}
            className="tablet-touch-target arcade-btn-gold min-h-[40px] inline-flex items-center gap-2 px-4 sm:px-5 py-2 sm:py-2.5 rounded-xl text-xs sm:text-sm font-black cursor-pointer whitespace-nowrap shrink-0"
          >
            {t('album.closeBtn')}
          </button>
        </footer>
      </div>
    </div>
  );
};
