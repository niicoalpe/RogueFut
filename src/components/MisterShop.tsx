import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Coins,
  FastForward,
  Info,
  PackageOpen,
  RefreshCw,
  ShoppingBag,
  Sparkles,
  TrendingUp,
  Users,
  X,
  Zap,
} from 'lucide-react';
import { FORMATIONS } from '../core';
import {
  canSkipShop,
  getCardLevelUpCost,
  getEligibleSquadIndicesForPosition,
  REVULSIVO_RESTOCK_COST,
} from '../core/shop';
import {
  FormationId,
  PerkRarity,
  PlayerCard,
  Position,
  Revulsivo,
  RunState,
  SkipRewardType,
} from '../core/types';
import { playShopCoinFx } from '../utils/audio';
import {
  CardLang,
  EDITION_META,
  EDITION_META_I18N,
  getCardDisplayMeta,
  PitchCollectibleCard,
  POSITION_BANNER,
  POSITION_LABELS_I18N,
} from './CollectibleCard';
import { PerkIllustration } from './PerkIllustration';
import { SlotMachinePackModal } from './SlotMachinePackModal';

interface MisterShopProps {
  run: RunState;
  soundEnabled?: boolean;
  lang?: CardLang;
  onRerollShop: () => void;
  onBuyCardAndReplace: (offerId: string, replaceSquadIndex: number) => void;
  onBuyPerk: (replaceSlotIndex: number | null) => void;
  onBuyBoosterPack: () => void;
  onPickPackCard: (packCardIndex: number, replaceSquadIndex: number) => void;
  onDismissPack: () => void;
  onRestockRevulsivo: (slotIndex: number) => void;
  onLevelUpCard: (squadIndex: number) => void;
  onApplySkipReward: (rewardType: SkipRewardType, foilTargetSquadIndex?: number) => void;
  onChangeFormation?: (formation: FormationId) => void;
  onMoveSquadCard?: (fromIndex: number, toIndex: number) => void;
  onMovePerk?: (fromIndex: number, toIndex: number) => void;
  onProceedToNextMatch: () => void;
}

type ShopTab = 'cards' | 'perk' | 'pack' | 'revulsivos' | 'training';

type InspectedShopItem =
  | { kind: 'card'; offerId: string; orderIndex: number }
  | { kind: 'perk' }
  | { kind: 'pack' }
  | { kind: 'revulsivo'; rev: Revulsivo; idx: number }
  | { kind: 'training'; card: PlayerCard; idx: number };

const RARITY_BADGE: Record<PerkRarity, string> = {
  COMUN: 'text-slate-200 bg-slate-700/70 border-slate-500/50',
  RARA: 'text-[#00f0ff] bg-[#00f0ff]/15 border-[#00f0ff]/50',
  LEGENDARIA: 'text-[#ffd700] bg-[#ffd700]/20 border-[#ffd700]/60',
};

const RARITY_LABEL: Record<PerkRarity, string> = {
  COMUN: 'Común',
  RARA: 'Rara',
  LEGENDARIA: 'Legendaria',
};

const RARITY_LABEL_I18N: Record<CardLang, Record<PerkRarity, string>> = {
  es: { COMUN: 'Común', RARA: 'Rara', LEGENDARIA: 'Legendaria' },
  en: { COMUN: 'Common', RARA: 'Rare', LEGENDARIA: 'Legendary' },
};

const SHOP_TEXTS: Record<
  CardLang,
  {
    shopTitle: string;
    interestShort: (n: number) => string;
    tacticsShort: (f: string) => string;
    tacticsCompact: string;
    rerollShort: (cost: number) => string;
    skipShort: string;
    nextMatchBtn: string;
    tabs: Record<ShopTab, string>;
    rareCard: string;
    commonCard: string;
    tapDetail: string;
    signShort: string;
    signed: string;
    noPosShort: (pos: string) => string;
    noPosLong: (pos: string) => string;
    signFor: (price: number) => string;
    talentLabel: string;
    noTalents: string;
    buyShort: string;
    replaceShort: string;
    equipped: string;
    buyFor: (price: number) => string;
    buyAndReplaceFor: (price: number) => string;
    packLabel: string;
    packCardsBadge: string;
    packTitle: string;
    packDesc: string;
    packShortDesc: string;
    openShort: string;
    opened: string;
    openFor: (price: number) => string;
    revulsivoLabel: string;
    revulsivosSection: string;
    usedBadge: string;
    readyBadge: string;
    restockShort: string;
    restockFor: (cost: number) => string;
    trainingSection: string;
    trainingShortHint: string;
    trainingHint: string;
    maxed: string;
    levelUpShort: string;
    levelUpFor: (cost: number) => string;
    closeAria: string;
    closeBtn: string;
  }
> = {
  es: {
    shopTitle: 'La Tienda del Míster',
    interestShort: (n) => `+${n} MON interés`,
    tacticsShort: (f) => `Táctica (${f})`,
    tacticsCompact: 'Táctica',
    rerollShort: (cost) => `Refrescar (${cost})`,
    skipShort: 'Saltar',
    nextMatchBtn: 'Siguiente Partido',
    tabs: {
      cards: 'Cromos',
      perk: 'Talentos',
      pack: 'Sobres',
      revulsivos: 'Revulsivos',
      training: 'Mejoras',
    },
    rareCard: 'Cromo Raro',
    commonCard: 'Cromo Común',
    tapDetail: 'Toca para detalle',
    signShort: 'Fichar',
    signed: 'FICHADO',
    noPosShort: (pos) => `Sin ${pos}`,
    noPosLong: (pos) =>
      `No tienes ningún jugador ${pos} en tu plantilla para intercambiar. Compra bloqueada.`,
    signFor: (price) => `Fichar por ${price} MON`,
    talentLabel: 'Talento Táctico',
    noTalents: 'Sin talentos disponibles.',
    buyShort: 'Comprar',
    replaceShort: 'Sustituir',
    equipped: 'EQUIPADO',
    buyFor: (price) => `Comprar (${price} MON)`,
    buyAndReplaceFor: (price) => `Comprar y Sustituir (${price} MON)`,
    packLabel: 'Sobre de Cromos',
    packCardsBadge: '3 Cromos',
    packTitle: 'Sobre Clásico (3 Cromos)',
    packDesc:
      'Abre un sobre y elige 1 de entre 3 cromos generados para reforzar tu Once Titular.',
    packShortDesc: 'Elige 1 de 3 cromos para reforzar tu Once.',
    openShort: 'Abrir',
    opened: 'ABIERTO',
    openFor: (price) => `Abrir Sobre (${price} MON)`,
    revulsivoLabel: 'Revulsivo',
    revulsivosSection: 'Revulsivos',
    usedBadge: 'Usado',
    readyBadge: 'LISTO',
    restockShort: 'Reponer',
    restockFor: (cost) => `Reponer (${cost} MON)`,
    trainingSection: 'Entrenamiento',
    trainingShortHint: '+5 CAL · 5/8 MON',
    trainingHint: '+5 Calidad · 5 MON base / 8 MON si CAL ≥ 35',
    maxed: 'MÁX',
    levelUpShort: '+5 CAL',
    levelUpFor: (cost) => `+5 CAL (${cost} MON)`,
    closeAria: 'Cerrar detalle',
    closeBtn: 'Cerrar',
  },
  en: {
    shopTitle: "Mister's Shop",
    interestShort: (n) => `+${n} MON interest`,
    tacticsShort: (f) => `Tactics (${f})`,
    tacticsCompact: 'Tactics',
    rerollShort: (cost) => `Reroll (${cost})`,
    skipShort: 'Skip',
    nextMatchBtn: 'Next Match',
    tabs: {
      cards: 'Cards',
      perk: 'Talents',
      pack: 'Packs',
      revulsivos: 'Subs',
      training: 'Train',
    },
    rareCard: 'Rare Card',
    commonCard: 'Common Card',
    tapDetail: 'Tap for details',
    signShort: 'Sign',
    signed: 'SIGNED',
    noPosShort: (pos) => `No ${pos}`,
    noPosLong: (pos) =>
      `You have no ${pos} player in your squad to swap. Purchase blocked.`,
    signFor: (price) => `Sign for ${price} MON`,
    talentLabel: 'Tactical Talent',
    noTalents: 'No talents available.',
    buyShort: 'Buy',
    replaceShort: 'Replace',
    equipped: 'EQUIPPED',
    buyFor: (price) => `Buy (${price} MON)`,
    buyAndReplaceFor: (price) => `Buy & Replace (${price} MON)`,
    packLabel: 'Card Pack',
    packCardsBadge: '3 Cards',
    packTitle: 'Classic Pack (3 Cards)',
    packDesc:
      'Open a pack and pick 1 of 3 generated cards to strengthen your Starting XI.',
    packShortDesc: 'Pick 1 of 3 cards for your Starting XI.',
    openShort: 'Open',
    opened: 'OPENED',
    openFor: (price) => `Open Pack (${price} MON)`,
    revulsivoLabel: 'Super-Sub',
    revulsivosSection: 'Super-Subs',
    usedBadge: 'Used',
    readyBadge: 'READY',
    restockShort: 'Restock',
    restockFor: (cost) => `Restock (${cost} MON)`,
    trainingSection: 'Training',
    trainingShortHint: '+5 QUA · 5/8 MON',
    trainingHint: '+5 Quality · 5 MON base / 8 MON if QUA ≥ 35',
    maxed: 'MAX',
    levelUpShort: '+5 QUA',
    levelUpFor: (cost) => `+5 QUA (${cost} MON)`,
    closeAria: 'Close details',
    closeBtn: 'Close',
  },
};

export const MisterShop: React.FC<MisterShopProps> = ({
  run,
  soundEnabled = true,
  lang = 'es',
  onRerollShop,
  onBuyCardAndReplace,
  onBuyPerk,
  onBuyBoosterPack,
  onPickPackCard,
  onDismissPack,
  onRestockRevulsivo,
  onLevelUpCard,
  onApplySkipReward,
  onChangeFormation,
  onMoveSquadCard,
  onMovePerk,
  onProceedToNextMatch,
}) => {
  const { shop, coins, squad, perks, maxPerkSlots, revulsivos, activePack } = run;

  const [pendingCardOfferId, setPendingCardOfferId] = useState<string | null>(null);
  const [pendingPackCardIdx, setPendingPackCardIdx] = useState<number | null>(null);
  const [revealedPackKey, setRevealedPackKey] = useState<string | null>(null);
  const [pendingPerkReplace, setPendingPerkReplace] = useState(false);
  const [showSkipModal, setShowSkipModal] = useState(false);
  const [pickingFoilTarget, setPickingFoilTarget] = useState(false);
  const [showTacticsModal, setShowTacticsModal] = useState(false);
  const [activeTab, setActiveTab] = useState<ShopTab>('cards');
  const [inspectedItem, setInspectedItem] = useState<InspectedShopItem | null>(null);

  useEffect(() => {
    if (!inspectedItem) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setInspectedItem(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [inspectedItem]);

  if (!shop) return null;

  const t = SHOP_TEXTS[lang];

  const activePackKey = activePack ? activePack.cards.map((c) => c.id).join('-') : null;

  const interestPreview = Math.min(5, Math.floor(coins / 5));
  const skipAllowed = canSkipShop(shop);
  const pendingCardOffer = pendingCardOfferId
    ? shop.cards.find((c) => c.offerId === pendingCardOfferId) ?? null
    : null;
  const pendingPackCard =
    activePack && pendingPackCardIdx !== null
      ? activePack.cards[pendingPackCardIdx] ?? null
      : null;

  const renderSquadSwapList = (
    title: string,
    subtitle: string,
    onSelectIndex: (idx: number) => void,
    onCancel: () => void,
    requiredPosition?: Position
  ) => {
    const candidates = squad
      .map((card, idx) => ({ card, idx }))
      .filter(({ card }) => !requiredPosition || card.position === requiredPosition);

    return (
      <div className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-2.5 sm:p-4">
        <div className="dugout-shelf border-2 border-[#ffd700]/70 rounded-2xl max-w-2xl w-full max-h-[92dvh] flex flex-col overflow-hidden shadow-[0_12px_28px_rgba(0,0,0,0.75)]">
          <div className="px-3.5 py-3 sm:px-5 sm:py-4 border-b border-white/15 flex items-center justify-between gap-3 bg-black/35 shrink-0">
            <div className="min-w-0">
              <h3 className="font-display text-xl sm:text-2xl font-bold text-white leading-tight">
                {title}
              </h3>
              <p className="text-xs text-emerald-200/85 mt-0.5">{subtitle}</p>
            </div>
            <button
              type="button"
              onClick={onCancel}
              aria-label="Cerrar selector"
              className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/15 cursor-pointer shrink-0"
            >
              <X className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>

          {candidates.length === 0 ? (
            <div className="p-5 text-center space-y-3">
              <p className="text-sm text-amber-300 font-semibold">
                No tienes ningún jugador en posición {requiredPosition} en tu plantilla para intercambiar.
              </p>
              <button
                type="button"
                onClick={onCancel}
                className="arcade-btn-slate px-4 py-2 text-xs font-bold rounded-xl cursor-pointer"
              >
                Volver a la tienda
              </button>
            </div>
          ) : (
            <div className="p-3 sm:p-4 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {candidates.map(({ card: c, idx }) => {
                const pos = POSITION_BANNER[c.position];
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => onSelectIndex(idx)}
                    className="p-3 rounded-xl bg-black/40 hover:bg-emerald-500/20 border border-white/15 hover:border-[#ffd700] text-left transition-colors cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`px-1.5 py-0.5 rounded text-[10px] font-mono-tabular font-bold ${pos.bg} ${pos.text}`}
                      >
                        {pos.label}
                      </span>
                      <span className="font-mono-tabular text-[11px] text-slate-300">
                        {EDITION_META[c.edition].label}
                      </span>
                    </div>
                    <div className="font-display text-lg font-bold text-white mt-1">
                      {c.name}
                    </div>
                    <div className="text-xs font-mono-tabular text-slate-300 mt-1">
                      CAL <strong className="text-[#00f0ff]">{c.attributes.calidad}</strong> · FIS{' '}
                      <strong>{c.attributes.fisico}</strong> · MEN{' '}
                      <strong>{c.attributes.mentalidad}</strong>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    );
  };

  const unsoldCardsCount = shop.cards.filter((c) => !c.sold).length;
  const perkAvailableCount = shop.perk && !shop.perk.sold ? 1 : 0;
  const packAvailableCount = shop.packBought ? 0 : 1;
  const usedRevulsivosCount = revulsivos.filter((r) => r.used).length;
  const trainableCount = squad.filter((c) => c.attributes.calidad < 99).length;

  const shopTabs: { id: ShopTab; label: string; badge?: number }[] = [
    { id: 'cards', label: t.tabs.cards, badge: unsoldCardsCount },
    { id: 'perk', label: t.tabs.perk, badge: perkAvailableCount },
    { id: 'pack', label: t.tabs.pack, badge: packAvailableCount },
    { id: 'revulsivos', label: t.tabs.revulsivos, badge: usedRevulsivosCount },
    { id: 'training', label: t.tabs.training, badge: trainableCount },
  ];

  const inspectedCardOffer =
    inspectedItem?.kind === 'card'
      ? shop.cards.find((c) => c.offerId === inspectedItem.offerId) ?? null
      : null;

  const perkOffers = shop.perk ? [shop.perk] : [];

  const renderMobilePortraitShop = () => (
    <section
      aria-label={t.shopTitle}
      className="md:hidden flex-1 min-h-0 flex flex-col dugout-shelf border-2 border-[#ffd700]/45 rounded-2xl overflow-hidden"
    >
      {/* Cabecera compacta en una fila (sin píldora duplicada de monedas) */}
      <div className="shrink-0 bg-black/40 border-b border-white/15 px-2 py-1.5 flex items-center justify-between gap-1.5 min-w-0">
        <div className="flex items-center gap-1.5 min-w-0">
          <div className="w-7 h-7 rounded-lg bg-gradient-to-b from-[#fde047] to-[#eab308] text-slate-950 flex items-center justify-center shadow-[0_2px_8px_rgba(250,204,21,0.35)] shrink-0">
            <ShoppingBag className="w-4 h-4" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h2 className="font-display text-[15px] font-bold text-white leading-none whitespace-nowrap">
              {t.shopTitle}
            </h2>
            <p className="text-[10.5px] text-emerald-200/85 font-mono-tabular leading-tight mt-0.5 whitespace-nowrap">
              {t.interestShort(interestPreview)}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {onChangeFormation && onMoveSquadCard && (
            <button
              type="button"
              onClick={() => setShowTacticsModal(true)}
              aria-label={t.tacticsShort(run.formation)}
              title={t.tacticsShort(run.formation)}
              className="arcade-btn-slate inline-flex flex-col items-center justify-center gap-0.5 px-1.5 py-1 min-w-[44px] min-h-[38px] text-[10px] font-bold leading-none rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Users className="w-3.5 h-3.5 text-[#34d399]" aria-hidden="true" />
              <span>{t.tacticsCompact}</span>
            </button>
          )}

          <button
            type="button"
            disabled={coins < shop.rerollCost}
            onClick={() => {
              playShopCoinFx(soundEnabled);
              onRerollShop();
            }}
            className="arcade-btn-slate inline-flex flex-col items-center justify-center gap-0.5 px-1.5 py-1 min-w-[44px] min-h-[38px] text-[10px] font-bold leading-none rounded-lg disabled:opacity-40 disabled:pointer-events-none whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5 text-[#00f0ff]" aria-hidden="true" />
            <span className="font-mono-tabular">{t.rerollShort(shop.rerollCost)}</span>
          </button>

          {skipAllowed && (
            <button
              type="button"
              onClick={() => {
                setPickingFoilTarget(false);
                setShowSkipModal(true);
              }}
              className="arcade-btn-slate inline-flex flex-col items-center justify-center gap-0.5 px-1.5 py-1 min-w-[44px] min-h-[38px] text-[10px] font-bold leading-none rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
            >
              <FastForward className="w-3.5 h-3.5 text-[#ffd700]" aria-hidden="true" />
              <span>{t.skipShort}</span>
            </button>
          )}
        </div>
      </div>

      {/* Escaparate completo sin pestañas, con scroll vertical suave solo en mercancía */}
      <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-2 space-y-2.5">
        {/* 1. Cromos (2 columnas compactas) */}
        <div className="space-y-1">
          <h3 className="text-[11px] font-bold uppercase tracking-wider text-emerald-200 px-0.5">
            {t.tabs.cards}
          </h3>
          <div className="grid grid-cols-2 gap-1.5">
            {shop.cards.map((offer, idx) => {
              const hasMatchingPosition =
                getEligibleSquadIndicesForPosition(squad, offer.card.position).length > 0;
              const pos = POSITION_BANNER[offer.card.position];
              const canBuy = !offer.sold && coins >= offer.price && hasMatchingPosition;
              const { editionLabel, filteredTags } = getCardDisplayMeta(offer.card, lang);
              const primaryTrait = offer.card.trait?.trim() || null;
              const primaryTag = filteredTags[0] ?? null;
              const traitOrTag =
                primaryTrait && primaryTag
                  ? `${primaryTrait} · ${primaryTag}`
                  : primaryTrait || primaryTag || EDITION_META_I18N[lang][offer.card.edition].effect;

              return (
                <div
                  key={offer.offerId}
                  role="button"
                  tabIndex={0}
                  onClick={() =>
                    setInspectedItem({ kind: 'card', offerId: offer.offerId, orderIndex: idx })
                  }
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setInspectedItem({ kind: 'card', offerId: offer.offerId, orderIndex: idx });
                    }
                  }}
                  className={`p-2 rounded-xl bg-black/40 border text-left flex flex-col justify-between gap-1.5 transition-colors cursor-pointer min-w-0 ${
                    offer.sold
                      ? 'opacity-50 border-white/10'
                      : offer.rarity === 'RARA'
                      ? 'border-[#00f0ff]/45 hover:border-[#00f0ff]'
                      : 'border-white/15 hover:border-[#ffd700]/60'
                  }`}
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center justify-between gap-1 min-w-0">
                      <span
                        className={`px-1.5 py-0.5 rounded text-[10px] font-mono-tabular font-bold shrink-0 ${pos.bg} ${pos.text}`}
                      >
                        {POSITION_LABELS_I18N[lang][offer.card.position].label}
                      </span>
                      <span
                        className={`px-1.5 py-0.5 rounded border text-[9px] font-mono-tabular font-bold truncate ${
                          offer.rarity === 'RARA' ? RARITY_BADGE.RARA : RARITY_BADGE.COMUN
                        }`}
                      >
                        {editionLabel
                          ? editionLabel
                          : offer.rarity === 'RARA'
                          ? RARITY_LABEL_I18N[lang].RARA
                          : RARITY_LABEL_I18N[lang].COMUN}
                      </span>
                    </div>

                    <div className="font-display text-[15px] font-bold text-white leading-tight truncate">
                      {offer.card.name}
                    </div>

                    <div className="flex items-center justify-between text-[10px] font-mono-tabular text-slate-300 bg-black/35 rounded-lg px-1.5 py-0.5">
                      <span>
                        CAL <strong className="text-[#00f0ff]">{offer.card.attributes.calidad}</strong>
                      </span>
                      <span>
                        FIS <strong>{offer.card.attributes.fisico}</strong>
                      </span>
                      <span>
                        MEN <strong>{offer.card.attributes.mentalidad}</strong>
                      </span>
                    </div>

                    <div
                      className={`text-[10.5px] leading-tight truncate ${
                        primaryTrait ? 'text-amber-200/90' : 'text-emerald-200/85'
                      }`}
                    >
                      {traitOrTag}
                    </div>
                  </div>

                  <div className="pt-1 border-t border-white/10 flex items-center justify-between gap-1.5">
                    {offer.sold ? (
                      <span className="w-full text-center py-0.5 rounded-lg bg-emerald-950/60 border border-emerald-500/30 text-[10.5px] font-mono-tabular font-black text-emerald-300">
                        {t.signed}
                      </span>
                    ) : (
                      <>
                        <span className="inline-flex items-center gap-0.5 font-mono-tabular text-xs font-black text-[#ffd700] shrink-0">
                          <Coins className="w-3 h-3" aria-hidden="true" />
                          {offer.price}
                        </span>
                        <button
                          type="button"
                          disabled={!canBuy}
                          onClick={(e) => {
                            e.stopPropagation();
                            setPendingCardOfferId(offer.offerId);
                          }}
                          className="arcade-btn-gold px-2.5 py-1 min-h-[28px] text-[11px] font-bold rounded-lg disabled:opacity-40 disabled:pointer-events-none cursor-pointer truncate"
                        >
                          {!hasMatchingPosition ? t.noPosShort(offer.card.position) : t.signShort}
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* 2. Talentos (tarjetas horizontales a ancho completo, apilables) */}
        <div className="space-y-1">
          <h3 className="text-[11px] font-bold uppercase tracking-wider text-emerald-200 px-0.5">
            {t.tabs.perk}
          </h3>
          {perkOffers.length > 0 ? (
            <div className="space-y-1.5">
              {perkOffers.map((perkOffer) => {
                const rarityTextClass =
                  perkOffer.rarity === 'LEGENDARIA'
                    ? 'text-[#ffd700]'
                    : perkOffer.rarity === 'RARA'
                    ? 'text-[#00f0ff]'
                    : 'text-slate-300';
                return (
                  <div
                    key={perkOffer.offerId}
                    role="button"
                    tabIndex={0}
                    onClick={() => setInspectedItem({ kind: 'perk' })}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setInspectedItem({ kind: 'perk' });
                      }
                    }}
                    className={`w-full min-h-[64px] px-2.5 py-1.5 rounded-xl bg-black/40 border flex items-center gap-2.5 cursor-pointer transition-colors ${
                      perkOffer.sold
                        ? 'opacity-50 border-white/10'
                        : 'border-white/15 hover:border-[#ffd700]/60'
                    }`}
                  >
                    <div className="w-10 h-10 rounded-xl bg-slate-950/90 border border-white/20 flex items-center justify-center p-1.5 shrink-0">
                      <PerkIllustration perk={perkOffer.perk} className="w-full h-full" />
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1 min-w-0">
                        <span className="font-display text-[15px] font-bold text-white leading-tight truncate">
                          {perkOffer.perk.name}
                        </span>
                        <span
                          className={`text-[10px] font-mono-tabular font-bold shrink-0 ${rarityTextClass}`}
                        >
                          · {RARITY_LABEL_I18N[lang][perkOffer.rarity]}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-300 leading-snug line-clamp-2 mt-0.5">
                        {perkOffer.perk.description}
                      </p>
                    </div>

                    <div className="shrink-0 flex flex-col items-end justify-center gap-1">
                      {perkOffer.sold ? (
                        <span className="px-2 py-1 rounded-lg bg-emerald-950/60 border border-emerald-500/35 text-[10.5px] font-mono-tabular font-black text-emerald-300">
                          {t.equipped}
                        </span>
                      ) : (
                        <>
                          <span className="inline-flex items-center gap-0.5 font-mono-tabular text-xs font-black text-[#ffd700]">
                            <Coins className="w-3 h-3" aria-hidden="true" />
                            {perkOffer.price}
                          </span>
                          <button
                            type="button"
                            disabled={coins < perkOffer.price}
                            onClick={(e) => {
                              e.stopPropagation();
                              if (perks.length < maxPerkSlots) {
                                playShopCoinFx(soundEnabled);
                                onBuyPerk(null);
                              } else {
                                setPendingPerkReplace(true);
                              }
                            }}
                            className="arcade-btn-emerald px-2.5 py-1 min-h-[28px] text-[11px] font-bold rounded-lg disabled:opacity-40 disabled:pointer-events-none cursor-pointer whitespace-nowrap"
                          >
                            {perks.length < maxPerkSlots ? t.buyShort : t.replaceShort}
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="text-xs text-slate-400 px-1">{t.noTalents}</p>
          )}
        </div>

        {/* 3. Sobres (tarjeta horizontal a ancho completo) */}
        <div className="space-y-1">
          <h3 className="text-[11px] font-bold uppercase tracking-wider text-[#00f0ff] px-0.5">
            {t.tabs.pack}
          </h3>
          <div
            role="button"
            tabIndex={0}
            onClick={() => setInspectedItem({ kind: 'pack' })}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                setInspectedItem({ kind: 'pack' });
              }
            }}
            className={`w-full min-h-[64px] px-2.5 py-1.5 rounded-xl bg-gradient-to-r from-[#1e1b4b]/90 to-[#0f172a] border border-[#00f0ff]/60 flex items-center gap-2.5 cursor-pointer transition-colors ${
              shop.packBought ? 'opacity-50' : ''
            }`}
          >
            <div className="w-10 h-10 rounded-xl bg-[#00f0ff]/20 border border-[#00f0ff]/50 flex items-center justify-center text-[#00f0ff] shrink-0">
              <PackageOpen className="w-5 h-5" aria-hidden="true" />
            </div>

            <div className="flex-1 min-w-0">
              <div className="font-display text-[15px] font-bold text-white leading-tight truncate">
                {t.packTitle}
              </div>
              <p className="text-[11px] text-slate-300 leading-snug line-clamp-2 mt-0.5">
                {t.packShortDesc}
              </p>
            </div>

            <div className="shrink-0 flex flex-col items-end justify-center gap-1">
              {shop.packBought ? (
                <span className="px-2 py-1 rounded-lg bg-sky-950/60 border border-sky-400/35 text-[10.5px] font-mono-tabular font-black text-sky-200">
                  {t.opened}
                </span>
              ) : (
                <>
                  <span className="inline-flex items-center gap-0.5 font-mono-tabular text-xs font-black text-[#ffd700]">
                    <Coins className="w-3 h-3" aria-hidden="true" />
                    {shop.packPrice}
                  </span>
                  <button
                    type="button"
                    disabled={coins < shop.packPrice}
                    onClick={(e) => {
                      e.stopPropagation();
                      playShopCoinFx(soundEnabled);
                      onBuyBoosterPack();
                    }}
                    className="arcade-btn-gold px-2.5 py-1 min-h-[28px] text-[11px] font-bold rounded-lg disabled:opacity-40 disabled:pointer-events-none cursor-pointer whitespace-nowrap"
                  >
                    {t.openShort}
                  </button>
                </>
              )}
            </div>
          </div>
        </div>

        {/* 4. Revulsivos (tarjetas horizontales a ancho completo, apiladas) */}
        <div className="space-y-1">
          <h3 className="text-[11px] font-bold uppercase tracking-wider text-emerald-200 px-0.5">
            {t.revulsivosSection}
          </h3>
          <div className="space-y-1.5">
            {revulsivos.map((rev, idx) => (
              <div
                key={rev.id}
                role="button"
                tabIndex={0}
                onClick={() => setInspectedItem({ kind: 'revulsivo', rev, idx })}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setInspectedItem({ kind: 'revulsivo', rev, idx });
                  }
                }}
                className="w-full min-h-[60px] px-2.5 py-1.5 rounded-xl bg-black/40 border border-white/15 hover:border-[#ffd700]/60 flex items-center gap-2.5 cursor-pointer transition-colors"
              >
                <div className="w-9 h-9 rounded-xl bg-amber-500/15 border border-[#ffd700]/40 flex items-center justify-center text-[#ffd700] shrink-0">
                  <Zap className="w-4 h-4" aria-hidden="true" />
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1 min-w-0">
                    <span className="font-display text-[14.5px] font-bold text-white leading-tight truncate">
                      {rev.name}
                    </span>
                    <span
                      className={`text-[10px] font-mono-tabular font-bold shrink-0 ${
                        rev.used ? 'text-amber-300' : 'text-emerald-300'
                      }`}
                    >
                      · {rev.used ? t.usedBadge : t.readyBadge}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-300 leading-snug line-clamp-2 mt-0.5">
                    {rev.description}
                  </p>
                </div>

                <div className="shrink-0 flex flex-col items-end justify-center gap-1">
                  {rev.used ? (
                    <>
                      <span className="inline-flex items-center gap-0.5 font-mono-tabular text-xs font-black text-[#ffd700]">
                        <Coins className="w-3 h-3" aria-hidden="true" />
                        {REVULSIVO_RESTOCK_COST}
                      </span>
                      <button
                        type="button"
                        disabled={coins < REVULSIVO_RESTOCK_COST}
                        onClick={(e) => {
                          e.stopPropagation();
                          playShopCoinFx(soundEnabled);
                          onRestockRevulsivo(idx);
                        }}
                        className="arcade-btn-slate px-2.5 py-1 min-h-[28px] text-[11px] font-bold rounded-lg disabled:opacity-40 disabled:pointer-events-none cursor-pointer whitespace-nowrap"
                      >
                        {t.restockShort}
                      </button>
                    </>
                  ) : (
                    <span className="px-2 py-1 rounded-lg bg-emerald-950/60 border border-emerald-500/35 text-[10.5px] font-mono-tabular font-black text-emerald-300">
                      {t.readyBadge}
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* 5. Entrenamiento / Mejoras (+5 CAL en plantilla) */}
        <div className="space-y-1">
          <div className="flex items-center justify-between gap-2 px-0.5">
            <h3 className="text-[11px] font-bold uppercase tracking-wider text-emerald-200 flex items-center gap-1">
              <TrendingUp className="w-3.5 h-3.5 text-[#34d399]" aria-hidden="true" />
              <span>{t.trainingSection}</span>
            </h3>
            <span className="text-[10px] font-mono-tabular text-slate-300/85">
              {t.trainingShortHint}
            </span>
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            {squad.map((card, idx) => {
              const cost = getCardLevelUpCost(card);
              const maxed = card.attributes.calidad >= 99;
              const pos = POSITION_BANNER[card.position];
              return (
                <div
                  key={card.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => setInspectedItem({ kind: 'training', card, idx })}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setInspectedItem({ kind: 'training', card, idx });
                    }
                  }}
                  className="p-2 rounded-xl bg-black/40 border border-white/12 hover:border-[#34d399]/60 flex flex-col justify-between gap-1.5 cursor-pointer min-w-0"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center justify-between gap-1">
                      <span
                        className={`px-1.5 py-0.5 rounded text-[9px] font-mono-tabular font-bold shrink-0 ${pos.bg} ${pos.text}`}
                      >
                        {POSITION_LABELS_I18N[lang][card.position].label}
                      </span>
                      <span className="text-[10px] font-mono-tabular text-slate-300 truncate">
                        CAL <strong className="text-[#00f0ff]">{card.attributes.calidad}</strong> · FIS{' '}
                        <strong className={card.attributes.fisico < 60 ? 'text-amber-300' : ''}>
                          {card.attributes.fisico}
                        </strong>
                      </span>
                    </div>
                    <div className="text-xs font-bold text-white truncate">{card.name}</div>
                  </div>

                  <div className="pt-1 border-t border-white/10 flex items-center justify-between gap-1">
                    <span className="inline-flex items-center gap-0.5 font-mono-tabular text-[11px] font-black text-[#ffd700] shrink-0">
                      <Coins className="w-3 h-3" aria-hidden="true" />
                      {maxed ? '—' : cost}
                    </span>
                    <button
                      type="button"
                      disabled={maxed || coins < cost}
                      onClick={(e) => {
                        e.stopPropagation();
                        playShopCoinFx(soundEnabled);
                        onLevelUpCard(idx);
                      }}
                      className="arcade-btn-emerald px-2 py-1 text-[10px] font-bold rounded-lg disabled:opacity-40 disabled:pointer-events-none cursor-pointer shrink-0"
                    >
                      {maxed ? t.maxed : t.levelUpShort}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Barra inferior fija con CTA principal siempre a mano */}
      <div className="shrink-0 px-2.5 py-2 border-t border-white/15 bg-black/50 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
        <button
          type="button"
          onClick={onProceedToNextMatch}
          className="arcade-btn-emerald w-full min-h-[44px] py-2 px-4 text-sm font-bold rounded-xl flex items-center justify-center gap-2 transition-colors cursor-pointer"
        >
          <span>{t.nextMatchBtn}</span>
          <ArrowRight className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>
    </section>
  );

  const renderTabletShop = () => (
    <section
      aria-label={t.shopTitle}
      className="hidden md:flex pc:hidden flex-1 min-h-0 flex-col dugout-shelf border-2 border-[#ffd700]/45 rounded-2xl overflow-hidden"
    >
      {/* Cabecera fija y compacta */}
      <div className="shrink-0 bg-black/40 border-b border-white/15">
        <div className="px-2.5 py-1.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-7 h-7 rounded-lg bg-gradient-to-b from-[#fde047] to-[#eab308] text-slate-950 flex items-center justify-center shadow-[0_2px_8px_rgba(250,204,21,0.35)] shrink-0">
              <ShoppingBag className="w-4 h-4" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-lg font-bold text-white leading-none truncate">
                {t.shopTitle}
              </h2>
              <p className="text-[10px] text-emerald-200/80 font-mono-tabular leading-tight mt-0.5 truncate">
                {t.interestShort(interestPreview)}
              </p>
            </div>
          </div>

          <div
            aria-label={`${coins} MON`}
            className="px-2 py-1 rounded-lg bg-[#051d10]/90 border border-[#ffd700]/55 text-[#ffd700] font-mono-tabular text-xs font-black inline-flex items-center gap-1 shrink-0"
          >
            <Coins className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{coins} MON</span>
          </div>
        </div>

        {/* Barra de utilidades compacta (Táctica, Refrescar, Saltar) */}
        <div className="px-2.5 pb-1.5 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {onChangeFormation && onMoveSquadCard && (
            <button
              type="button"
              onClick={() => setShowTacticsModal(true)}
              className="arcade-btn-slate inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-bold rounded-lg shrink-0 cursor-pointer"
            >
              <Users className="w-3.5 h-3.5 text-[#34d399]" aria-hidden="true" />
              {t.tacticsShort(run.formation)}
            </button>
          )}

          <button
            type="button"
            disabled={coins < shop.rerollCost}
            onClick={() => {
              playShopCoinFx(soundEnabled);
              onRerollShop();
            }}
            className="arcade-btn-slate inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-bold rounded-lg disabled:opacity-40 disabled:pointer-events-none shrink-0 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5 text-[#00f0ff]" aria-hidden="true" />
            {t.rerollShort(shop.rerollCost)}
          </button>

          {skipAllowed && (
            <button
              type="button"
              onClick={() => {
                setPickingFoilTarget(false);
                setShowSkipModal(true);
              }}
              className="arcade-btn-slate inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-bold rounded-lg shrink-0 cursor-pointer"
            >
              <FastForward className="w-3.5 h-3.5 text-[#ffd700]" aria-hidden="true" />
              {t.skipShort}
            </button>
          )}
        </div>
      </div>

      {/* Barra fija de categorías con scroll horizontal */}
      <nav
        aria-label="Categorías de la tienda"
        className="shrink-0 px-2 py-1.5 border-b border-white/15 bg-black/25 flex items-center gap-1.5 overflow-x-auto no-scrollbar"
      >
        {shopTabs.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              aria-pressed={isActive}
              className={`px-2.5 py-1.5 rounded-lg border text-xs font-bold whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                isActive
                  ? 'bg-[#ffd700] text-slate-950 border-[#ffd700] shadow-[0_2px_8px_rgba(255,215,0,0.3)]'
                  : 'bg-black/40 text-slate-200 border-white/15 hover:border-white/35'
              }`}
            >
              <span>{tab.label}</span>
              {typeof tab.badge === 'number' && tab.badge > 0 && (
                <span
                  className={`px-1.5 py-0.2 rounded-full text-[10px] font-mono-tabular font-black ${
                    isActive ? 'bg-slate-950/20 text-slate-950' : 'bg-white/15 text-[#ffd700]'
                  }`}
                >
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Contenido de la categoría activa */}
      <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-2 sm:p-2.5">
        {activeTab === 'cards' && (
          <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
            {shop.cards.map((offer, idx) => {
              const hasMatchingPosition =
                getEligibleSquadIndicesForPosition(squad, offer.card.position).length > 0;
              const pos = POSITION_BANNER[offer.card.position];
              const canBuy = !offer.sold && coins >= offer.price && hasMatchingPosition;
              const editionLabel = EDITION_META_I18N[lang][offer.card.edition].label;
              return (
                <div
                  key={offer.offerId}
                  role="button"
                  tabIndex={0}
                  onClick={() =>
                    setInspectedItem({ kind: 'card', offerId: offer.offerId, orderIndex: idx })
                  }
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setInspectedItem({ kind: 'card', offerId: offer.offerId, orderIndex: idx });
                    }
                  }}
                  className={`p-2 rounded-xl bg-black/40 border text-left flex flex-col justify-between gap-2 transition-colors cursor-pointer ${
                    offer.sold
                      ? 'opacity-45 border-white/10'
                      : offer.rarity === 'RARA'
                      ? 'border-[#00f0ff]/45 hover:border-[#00f0ff]'
                      : 'border-white/15 hover:border-[#ffd700]/60'
                  }`}
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-1">
                      <span
                        className={`px-1.5 py-0.5 rounded text-[10px] font-mono-tabular font-bold ${pos.bg} ${pos.text}`}
                      >
                        {POSITION_LABELS_I18N[lang][offer.card.position].label}
                      </span>
                      <span
                        className={`px-1.5 py-0.5 rounded border text-[9px] font-mono-tabular font-bold truncate ${
                          offer.rarity === 'RARA'
                            ? RARITY_BADGE.RARA
                            : RARITY_BADGE.COMUN
                        }`}
                      >
                        {offer.card.edition !== 'NORMAL'
                          ? editionLabel
                          : offer.rarity === 'RARA'
                          ? RARITY_LABEL_I18N[lang].RARA
                          : RARITY_LABEL_I18N[lang].COMUN}
                      </span>
                    </div>

                    <div className="font-display text-base font-bold text-white leading-tight line-clamp-2 min-h-[2.25rem]">
                      {offer.card.name}
                    </div>

                    <div className="flex items-center justify-between text-[10px] font-mono-tabular text-slate-300 bg-black/35 rounded-lg px-1.5 py-1">
                      <span>
                        CAL <strong className="text-[#00f0ff]">{offer.card.attributes.calidad}</strong>
                      </span>
                      <span>
                        FIS <strong>{offer.card.attributes.fisico}</strong>
                      </span>
                      <span>
                        MEN <strong>{offer.card.attributes.mentalidad}</strong>
                      </span>
                    </div>

                    <div className="flex items-center gap-1 text-[10px] text-slate-400">
                      <Info className="w-3 h-3 shrink-0" aria-hidden="true" />
                      <span className="truncate">{t.tapDetail}</span>
                    </div>
                  </div>

                  <div className="pt-1 border-t border-white/10 flex items-center justify-between gap-1.5">
                    <span className="inline-flex items-center gap-0.5 font-mono-tabular text-xs font-black text-[#ffd700] shrink-0">
                      <Coins className="w-3 h-3" aria-hidden="true" />
                      {offer.price}
                    </span>
                    <button
                      type="button"
                      disabled={!canBuy}
                      onClick={(e) => {
                        e.stopPropagation();
                        setPendingCardOfferId(offer.offerId);
                      }}
                      className="arcade-btn-gold px-2.5 py-1 text-[11px] font-bold rounded-lg disabled:opacity-40 disabled:pointer-events-none cursor-pointer truncate"
                    >
                      {offer.sold
                        ? t.signed
                        : !hasMatchingPosition
                        ? t.noPosShort(offer.card.position)
                        : t.signShort}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {activeTab === 'perk' && (
          <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
            {shop.perk ? (
              <div
                role="button"
                tabIndex={0}
                onClick={() => setInspectedItem({ kind: 'perk' })}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setInspectedItem({ kind: 'perk' });
                  }
                }}
                className={`p-2.5 rounded-xl bg-black/40 border border-white/15 hover:border-[#ffd700]/60 flex flex-col justify-between gap-2 cursor-pointer ${
                  shop.perk.sold ? 'opacity-45' : ''
                }`}
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-200 truncate">
                      {t.talentLabel}
                    </span>
                    <span
                      className={`px-1.5 py-0.5 rounded border text-[9px] font-mono-tabular font-bold shrink-0 ${
                        RARITY_BADGE[shop.perk.rarity]
                      }`}
                    >
                      {RARITY_LABEL_I18N[lang][shop.perk.rarity]}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <div className="w-10 h-10 rounded-xl bg-slate-950/90 border border-white/20 flex items-center justify-center p-1.5 shrink-0">
                      <PerkIllustration perk={shop.perk.perk} className="w-full h-full" />
                    </div>
                    <div className="font-display text-base font-bold text-white leading-tight line-clamp-2 min-w-0">
                      {shop.perk.perk.name}
                    </div>
                  </div>

                  <div className="flex items-center gap-1 text-[10px] text-slate-400">
                    <Info className="w-3 h-3 shrink-0" aria-hidden="true" />
                    <span className="truncate">{t.tapDetail}</span>
                  </div>
                </div>

                <div className="pt-1 border-t border-white/10 flex items-center justify-between gap-1.5">
                  <span className="inline-flex items-center gap-0.5 font-mono-tabular text-xs font-black text-[#ffd700] shrink-0">
                    <Coins className="w-3 h-3" aria-hidden="true" />
                    {shop.perk.price}
                  </span>
                  <button
                    type="button"
                    disabled={shop.perk.sold || coins < shop.perk.price}
                    onClick={(e) => {
                      e.stopPropagation();
                      if (perks.length < maxPerkSlots) {
                        playShopCoinFx(soundEnabled);
                        onBuyPerk(null);
                      } else {
                        setPendingPerkReplace(true);
                      }
                    }}
                    className="arcade-btn-emerald px-2.5 py-1 text-[11px] font-bold rounded-lg disabled:opacity-40 disabled:pointer-events-none cursor-pointer truncate"
                  >
                    {shop.perk.sold
                      ? t.equipped
                      : perks.length < maxPerkSlots
                      ? t.buyShort
                      : t.replaceShort}
                  </button>
                </div>
              </div>
            ) : (
              <p className="col-span-2 text-xs text-slate-400 p-2">{t.noTalents}</p>
            )}
          </div>
        )}

        {activeTab === 'pack' && (
          <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
            <div
              role="button"
              tabIndex={0}
              onClick={() => setInspectedItem({ kind: 'pack' })}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setInspectedItem({ kind: 'pack' });
                }
              }}
              className={`p-2.5 rounded-xl bg-gradient-to-b from-[#1e1b4b]/90 to-[#0f172a] border-2 border-[#00f0ff]/60 flex flex-col justify-between gap-2 cursor-pointer ${
                shop.packBought ? 'opacity-45' : ''
              }`}
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#00f0ff] truncate">
                    {t.packLabel}
                  </span>
                  <span className="px-1.5 py-0.5 rounded bg-[#00f0ff]/15 border border-[#00f0ff]/40 text-[9px] font-mono-tabular font-bold text-[#00f0ff] shrink-0">
                    {t.packCardsBadge}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <div className="w-10 h-10 rounded-xl bg-[#00f0ff]/20 border border-[#00f0ff]/50 flex items-center justify-center text-[#00f0ff] shrink-0">
                    <PackageOpen className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <div className="font-display text-base font-bold text-white leading-tight line-clamp-2 min-w-0">
                    {t.packTitle}
                  </div>
                </div>

                <div className="flex items-center gap-1 text-[10px] text-slate-300/80">
                  <Info className="w-3 h-3 shrink-0" aria-hidden="true" />
                  <span className="truncate">{t.tapDetail}</span>
                </div>
              </div>

              <div className="pt-1 border-t border-white/10 flex items-center justify-between gap-1.5">
                <span className="inline-flex items-center gap-0.5 font-mono-tabular text-xs font-black text-[#ffd700] shrink-0">
                  <Coins className="w-3 h-3" aria-hidden="true" />
                  {shop.packPrice}
                </span>
                <button
                  type="button"
                  disabled={shop.packBought || coins < shop.packPrice}
                  onClick={(e) => {
                    e.stopPropagation();
                    playShopCoinFx(soundEnabled);
                    onBuyBoosterPack();
                  }}
                  className="arcade-btn-gold px-2.5 py-1 text-[11px] font-bold rounded-lg disabled:opacity-40 disabled:pointer-events-none cursor-pointer truncate"
                >
                  {shop.packBought ? t.opened : t.openShort}
                </button>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'revulsivos' && (
          <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
            {revulsivos.map((rev, idx) => (
              <div
                key={rev.id}
                role="button"
                tabIndex={0}
                onClick={() => setInspectedItem({ kind: 'revulsivo', rev, idx })}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setInspectedItem({ kind: 'revulsivo', rev, idx });
                  }
                }}
                className="p-2 rounded-xl bg-black/40 border border-white/15 hover:border-[#ffd700]/60 flex flex-col justify-between gap-2 cursor-pointer"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-1">
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase text-emerald-200">
                      <Zap className="w-3 h-3 text-[#ffd700]" aria-hidden="true" />
                      {t.revulsivoLabel}
                    </span>
                    <span
                      className={`px-1.5 py-0.5 rounded text-[9px] font-mono-tabular font-bold ${
                        rev.used
                          ? 'bg-amber-500/20 text-amber-300 border border-amber-400/40'
                          : 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40'
                      }`}
                    >
                      {rev.used ? t.usedBadge : t.readyBadge}
                    </span>
                  </div>

                  <div className="font-display text-base font-bold text-white leading-tight line-clamp-2 min-h-[2.25rem]">
                    {rev.name}
                  </div>

                  <div className="flex items-center gap-1 text-[10px] text-slate-400">
                    <Info className="w-3 h-3 shrink-0" aria-hidden="true" />
                    <span className="truncate">{t.tapDetail}</span>
                  </div>
                </div>

                <div className="pt-1 border-t border-white/10 flex items-center justify-between gap-1.5">
                  <span className="inline-flex items-center gap-0.5 font-mono-tabular text-xs font-black text-[#ffd700] shrink-0">
                    <Coins className="w-3 h-3" aria-hidden="true" />
                    {REVULSIVO_RESTOCK_COST}
                  </span>
                  <button
                    type="button"
                    disabled={!rev.used || coins < REVULSIVO_RESTOCK_COST}
                    onClick={(e) => {
                      e.stopPropagation();
                      playShopCoinFx(soundEnabled);
                      onRestockRevulsivo(idx);
                    }}
                    className="arcade-btn-slate px-2 py-1 text-[11px] font-bold rounded-lg disabled:opacity-40 disabled:pointer-events-none cursor-pointer truncate"
                  >
                    {rev.used ? t.restockShort : t.readyBadge}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {activeTab === 'training' && (
          <div className="space-y-1.5">
            <div className="flex items-center gap-1.5 text-[10px] font-semibold text-emerald-200/85 px-0.5">
              <TrendingUp className="w-3.5 h-3.5 text-[#34d399] shrink-0" aria-hidden="true" />
              <span className="truncate">{t.trainingHint}</span>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-3 gap-1.5">
              {squad.map((card, idx) => {
                const cost = getCardLevelUpCost(card);
                const maxed = card.attributes.calidad >= 99;
                const pos = POSITION_BANNER[card.position];
                return (
                  <div
                    key={card.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => setInspectedItem({ kind: 'training', card, idx })}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setInspectedItem({ kind: 'training', card, idx });
                      }
                    }}
                    className="p-2 rounded-xl bg-black/40 border border-white/12 hover:border-[#34d399]/60 flex flex-col justify-between gap-1.5 cursor-pointer"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center justify-between gap-1">
                        <span
                          className={`px-1.5 py-0.5 rounded text-[9px] font-mono-tabular font-bold ${pos.bg} ${pos.text}`}
                        >
                          {POSITION_LABELS_I18N[lang][card.position].label}
                        </span>
                        <span className="text-[10px] font-mono-tabular text-slate-300 truncate">
                          CAL <strong className="text-[#00f0ff]">{card.attributes.calidad}</strong> · FIS{' '}
                          <strong className={card.attributes.fisico < 60 ? 'text-amber-300' : ''}>
                            {card.attributes.fisico}
                          </strong>
                        </span>
                      </div>
                      <div className="text-xs font-bold text-white truncate">{card.name}</div>
                    </div>

                    <div className="pt-1 border-t border-white/10 flex items-center justify-between gap-1">
                      <span className="inline-flex items-center gap-0.5 font-mono-tabular text-[11px] font-black text-[#ffd700] shrink-0">
                        <Coins className="w-3 h-3" aria-hidden="true" />
                        {maxed ? '—' : cost}
                      </span>
                      <button
                        type="button"
                        disabled={maxed || coins < cost}
                        onClick={(e) => {
                          e.stopPropagation();
                          playShopCoinFx(soundEnabled);
                          onLevelUpCard(idx);
                        }}
                        className="arcade-btn-emerald px-2 py-1 text-[10px] font-bold rounded-lg disabled:opacity-40 disabled:pointer-events-none cursor-pointer shrink-0"
                      >
                        {maxed ? t.maxed : '+5 CAL'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Barra inferior fija con CTA principal siempre a mano */}
      <div className="shrink-0 px-2.5 py-2 border-t border-white/15 bg-black/45 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
        <button
          type="button"
          onClick={onProceedToNextMatch}
          className="arcade-btn-emerald w-full min-h-[44px] py-2 px-4 text-sm font-bold rounded-xl flex items-center justify-center gap-2 transition-colors cursor-pointer"
        >
          <span>{t.nextMatchBtn}</span>
          <ArrowRight className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>
    </section>
  );

  const renderInspectedSheet = () => {
    if (!inspectedItem) return null;

    return createPortal(
      <div
        role="dialog"
        aria-modal="true"
        className="fixed inset-0 z-[60] bg-black/75 flex items-end sm:items-center justify-center p-0 sm:p-4"
        onClick={() => setInspectedItem(null)}
      >
        <div
          className="dugout-shelf border-t-2 sm:border-2 border-[#ffd700]/70 rounded-t-2xl sm:rounded-2xl w-full max-w-md max-h-[88dvh] flex flex-col overflow-hidden shadow-[0_-10px_30px_rgba(0,0,0,0.8)]"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="px-4 py-3 border-b border-white/15 bg-black/40 flex items-center justify-between gap-2 shrink-0">
            <span className="inline-flex items-center gap-1.5 font-mono-tabular text-xs font-black text-[#ffd700]">
              <Coins className="w-4 h-4" aria-hidden="true" />
              {coins} MON
            </span>
            <button
              type="button"
              onClick={() => setInspectedItem(null)}
              aria-label={t.closeAria}
              className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/15 cursor-pointer"
            >
              <X className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>

          <div className="p-4 overflow-y-auto space-y-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
            {inspectedItem.kind === 'card' && inspectedCardOffer && (() => {
              const hasMatchingPosition =
                getEligibleSquadIndicesForPosition(squad, inspectedCardOffer.card.position).length > 0;
              return (
                <>
                  <div className="flex items-center justify-between text-xs font-mono-tabular">
                    <span className="text-slate-300 font-semibold">
                      {inspectedCardOffer.rarity === 'RARA' ? t.rareCard : t.commonCard}
                    </span>
                    <span className="inline-flex items-center gap-1 text-[#ffd700] font-bold">
                      <Coins className="w-3.5 h-3.5" aria-hidden="true" />
                      {inspectedCardOffer.price} MON
                    </span>
                  </div>
                  <div className={inspectedCardOffer.sold ? 'opacity-40 pointer-events-none' : ''}>
                    <PitchCollectibleCard
                      card={inspectedCardOffer.card}
                      orderNumber={inspectedItem.orderIndex + 1}
                      isFinisher={false}
                      lang={lang}
                    />
                  </div>
                  {!inspectedCardOffer.sold && !hasMatchingPosition && (
                    <p
                      role="status"
                      className="text-xs text-amber-200 bg-amber-500/15 border border-amber-400/40 rounded-lg px-3 py-2 leading-snug"
                    >
                      {t.noPosLong(inspectedCardOffer.card.position)}
                    </p>
                  )}
                  <button
                    type="button"
                    disabled={
                      inspectedCardOffer.sold ||
                      coins < inspectedCardOffer.price ||
                      !hasMatchingPosition
                    }
                    onClick={() => {
                      const offerId = inspectedCardOffer.offerId;
                      setInspectedItem(null);
                      setPendingCardOfferId(offerId);
                    }}
                    className="arcade-btn-gold w-full min-h-[44px] py-2.5 px-4 text-xs font-bold rounded-xl disabled:opacity-40 disabled:pointer-events-none cursor-pointer"
                  >
                    {inspectedCardOffer.sold
                      ? t.signed
                      : !hasMatchingPosition
                      ? t.noPosShort(inspectedCardOffer.card.position)
                      : t.signFor(inspectedCardOffer.price)}
                  </button>
                </>
              );
            })()}

            {inspectedItem.kind === 'perk' && shop.perk && (
              <>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-emerald-200">
                    {t.talentLabel}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded border text-[10px] font-mono-tabular font-bold ${
                      RARITY_BADGE[shop.perk.rarity]
                    }`}
                  >
                    {RARITY_LABEL_I18N[lang][shop.perk.rarity]}
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  <div className="w-14 h-14 rounded-2xl bg-slate-950/90 border border-white/20 flex items-center justify-center p-2 shrink-0">
                    <PerkIllustration perk={shop.perk.perk} className="w-full h-full" />
                  </div>
                  <div className="font-display text-2xl font-bold text-white leading-tight">
                    {shop.perk.perk.name}
                  </div>
                </div>
                <p className="text-sm text-slate-200 leading-relaxed">
                  {shop.perk.perk.description}
                </p>
                <button
                  type="button"
                  disabled={shop.perk.sold || coins < shop.perk.price}
                  onClick={() => {
                    setInspectedItem(null);
                    if (perks.length < maxPerkSlots) {
                      playShopCoinFx(soundEnabled);
                      onBuyPerk(null);
                    } else {
                      setPendingPerkReplace(true);
                    }
                  }}
                  className="arcade-btn-emerald w-full min-h-[44px] py-2.5 px-4 text-xs font-bold rounded-xl disabled:opacity-40 disabled:pointer-events-none cursor-pointer"
                >
                  {shop.perk.sold
                    ? t.equipped
                    : perks.length < maxPerkSlots
                    ? t.buyFor(shop.perk.price)
                    : t.buyAndReplaceFor(shop.perk.price)}
                </button>
              </>
            )}

            {inspectedItem.kind === 'pack' && (
              <>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-[#00f0ff]">
                    {t.packLabel}
                  </span>
                  <span className="inline-flex items-center gap-1 font-mono-tabular text-xs font-bold text-[#ffd700]">
                    <Coins className="w-3.5 h-3.5" aria-hidden="true" />
                    {shop.packPrice} MON
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-xl bg-[#00f0ff]/20 border border-[#00f0ff]/50 flex items-center justify-center text-[#00f0ff] shrink-0">
                    <PackageOpen className="w-6 h-6" aria-hidden="true" />
                  </div>
                  <div className="font-display text-2xl font-bold text-white leading-tight">
                    {t.packTitle}
                  </div>
                </div>
                <p className="text-sm text-slate-200 leading-relaxed">{t.packDesc}</p>
                <button
                  type="button"
                  disabled={shop.packBought || coins < shop.packPrice}
                  onClick={() => {
                    setInspectedItem(null);
                    playShopCoinFx(soundEnabled);
                    onBuyBoosterPack();
                  }}
                  className="arcade-btn-gold w-full min-h-[44px] py-2.5 px-4 text-xs font-bold rounded-xl disabled:opacity-40 disabled:pointer-events-none cursor-pointer"
                >
                  {shop.packBought ? t.opened : t.openFor(shop.packPrice)}
                </button>
              </>
            )}

            {inspectedItem.kind === 'revulsivo' && (() => {
              const currentRev = revulsivos[inspectedItem.idx] ?? inspectedItem.rev;
              return (
                <>
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-emerald-200">
                      <Zap className="w-4 h-4 text-[#ffd700]" aria-hidden="true" />
                      {t.revulsivoLabel}
                    </span>
                    <span className="inline-flex items-center gap-1 font-mono-tabular text-xs font-bold text-[#ffd700]">
                      <Coins className="w-3.5 h-3.5" aria-hidden="true" />
                      {REVULSIVO_RESTOCK_COST} MON
                    </span>
                  </div>
                  <div className="font-display text-2xl font-bold text-white leading-tight">
                    {currentRev.name}
                  </div>
                  <p className="text-sm text-slate-200 leading-relaxed">
                    {currentRev.description}
                  </p>
                  <button
                    type="button"
                    disabled={!currentRev.used || coins < REVULSIVO_RESTOCK_COST}
                    onClick={() => {
                      playShopCoinFx(soundEnabled);
                      onRestockRevulsivo(inspectedItem.idx);
                      setInspectedItem(null);
                    }}
                    className="arcade-btn-slate w-full min-h-[44px] py-2.5 px-4 text-xs font-bold rounded-xl disabled:opacity-40 disabled:pointer-events-none cursor-pointer"
                  >
                    {currentRev.used
                      ? t.restockFor(REVULSIVO_RESTOCK_COST)
                      : t.readyBadge}
                  </button>
                </>
              );
            })()}

            {inspectedItem.kind === 'training' && (() => {
              const currentCard = squad[inspectedItem.idx] ?? inspectedItem.card;
              const cost = getCardLevelUpCost(currentCard);
              const maxed = currentCard.attributes.calidad >= 99;
              return (
                <>
                  <PitchCollectibleCard
                    card={currentCard}
                    orderNumber={inspectedItem.idx + 1}
                    isFinisher={false}
                    lang={lang}
                  />
                  <button
                    type="button"
                    disabled={maxed || coins < cost}
                    onClick={() => {
                      playShopCoinFx(soundEnabled);
                      onLevelUpCard(inspectedItem.idx);
                    }}
                    className="arcade-btn-emerald w-full min-h-[44px] py-2.5 px-4 text-xs font-bold rounded-xl disabled:opacity-40 disabled:pointer-events-none cursor-pointer"
                  >
                    {maxed ? t.maxed : t.levelUpFor(cost)}
                  </button>
                </>
              );
            })()}
          </div>
        </div>
      </div>,
      document.body
    );
  };

  return (
    <div className="flex-1 min-h-0 flex flex-col pc:block pc:space-y-6">
      {renderMobilePortraitShop()}
      {renderTabletShop()}

      {/* Cabecera de La Tienda del Míster (PC sin cambios) */}
      <section
        aria-label="La Tienda del Míster"
        className="hidden pc:block dugout-shelf border-2 border-[#ffd700]/45 rounded-2xl overflow-hidden"
      >
        <div className="px-3 py-2.5 pc:px-6 pc:py-4 border-b border-white/15 bg-black/35 flex flex-wrap items-center justify-between gap-2.5 pc:gap-4">
          <div className="flex items-center gap-2.5 pc:gap-3 min-w-0">
            <div className="w-10 h-10 pc:w-11 pc:h-11 rounded-xl bg-gradient-to-b from-[#fde047] to-[#eab308] text-slate-950 flex items-center justify-center shadow-[0_4px_14px_rgba(250,204,21,0.4)] shrink-0">
              <ShoppingBag className="w-5 h-5 pc:w-6 pc:h-6" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-2xl pc:text-3xl font-bold text-white leading-none">
                La Tienda del Míster
              </h2>
              <p className="text-[11px] pc:text-xs text-emerald-200/85 mt-1 font-mono-tabular">
                Monedero: <strong className="text-[#ffd700]">{coins} MON</strong> · Interés próximo partido: +{interestPreview} MON (máx +5)
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 pc:gap-2.5">
            {onChangeFormation && onMoveSquadCard && (
              <button
                type="button"
                onClick={() => setShowTacticsModal(true)}
                className="arcade-btn-slate inline-flex items-center gap-1.5 pc:gap-2 px-2.5 pc:px-4 py-2 pc:py-2.5 text-xs font-bold rounded-xl transition-colors cursor-pointer"
              >
                <Users className="w-4 h-4 text-[#34d399]" aria-hidden="true" />
                Táctica y Once ({run.formation})
              </button>
            )}

            <button
              type="button"
              disabled={coins < shop.rerollCost}
              onClick={() => {
                playShopCoinFx(soundEnabled);
                onRerollShop();
              }}
              className="arcade-btn-slate inline-flex items-center gap-1.5 pc:gap-2 px-2.5 pc:px-4 py-2 pc:py-2.5 text-xs font-bold rounded-xl disabled:opacity-40 disabled:pointer-events-none transition-colors cursor-pointer"
            >
              <RefreshCw className="w-4 h-4 text-[#00f0ff]" aria-hidden="true" />
              Refrescar ({shop.rerollCost} MON)
            </button>

            {skipAllowed && (
              <button
                type="button"
                onClick={() => {
                  setPickingFoilTarget(false);
                  setShowSkipModal(true);
                }}
                className="arcade-btn-slate inline-flex items-center gap-1.5 pc:gap-2 px-2.5 pc:px-4 py-2 pc:py-2.5 text-xs font-bold rounded-xl transition-colors cursor-pointer"
              >
                <FastForward className="w-4 h-4 text-[#ffd700]" aria-hidden="true" />
                Saltar Tienda
              </button>
            )}

            <button
              type="button"
              onClick={onProceedToNextMatch}
              className="arcade-btn-emerald inline-flex items-center gap-1.5 pc:gap-2 px-3.5 pc:px-5 py-2 pc:py-2.5 text-xs pc:text-sm font-bold rounded-xl transition-colors cursor-pointer"
            >
              Siguiente Partido
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Inventario Principal: 2 Cromos, 1 Perk, 1 Sobre */}
        <div className="p-3 pc:p-6 grid grid-cols-1 pc:grid-cols-12 gap-4 pc:gap-6 border-b border-white/15">
          {/* 2 Cromos Procedurales */}
          <div className="pc:col-span-6 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-200">
              Cromos en Mercado (Fichar y Sustituir)
            </h3>
            <div className="grid grid-cols-1 pc:grid-cols-2 gap-4">
              {shop.cards.map((offer, idx) => {
                const hasMatchingPosition =
                  getEligibleSquadIndicesForPosition(squad, offer.card.position).length > 0;
                return (
                  <div key={offer.offerId} className="flex flex-col gap-2.5">
                    <div className="flex items-center justify-between text-xs font-mono-tabular px-1">
                      <span className="text-slate-300 font-semibold">
                        {offer.rarity === 'RARA' ? 'Cromo Raro' : 'Cromo Común'}
                      </span>
                      <span className="inline-flex items-center gap-1 text-[#ffd700] font-bold">
                        <Coins className="w-3.5 h-3.5" aria-hidden="true" />
                        {offer.price} MON
                      </span>
                    </div>
                    <div className={offer.sold ? 'opacity-35 pointer-events-none' : ''}>
                      <PitchCollectibleCard
                        card={offer.card}
                        orderNumber={idx + 1}
                        isFinisher={false}
                      />
                    </div>
                    {!offer.sold && !hasMatchingPosition && (
                      <p
                        role="status"
                        className="text-[11px] text-amber-200 bg-amber-500/15 border border-amber-400/40 rounded-lg px-2.5 py-1.5 leading-snug"
                      >
                        No tienes ningún jugador <strong>{offer.card.position}</strong> en tu plantilla para intercambiar. Compra bloqueada.
                      </p>
                    )}
                    <button
                      type="button"
                      disabled={offer.sold || coins < offer.price || !hasMatchingPosition}
                      onClick={() => setPendingCardOfferId(offer.offerId)}
                      className="arcade-btn-gold py-2.5 px-4 text-xs font-bold rounded-xl disabled:opacity-40 disabled:pointer-events-none transition-colors cursor-pointer"
                    >
                      {offer.sold
                        ? 'FICHADO'
                        : !hasMatchingPosition
                        ? `Sin ${offer.card.position} en tu plantilla`
                        : `Fichar por ${offer.price} MON`}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {/* 1 Perk + 1 Sobre de Cromos */}
          <div className="pc:col-span-6 grid grid-cols-1 pc:grid-cols-2 gap-4">
            {/* 1 Perk */}
            <div className="flex flex-col justify-between p-4 rounded-2xl bg-black/35 border border-white/15">
              <div>
                <div className="flex items-center justify-between gap-2 mb-3">
                  <span className="text-xs font-bold uppercase tracking-wider text-emerald-200">
                    Talento Táctico
                  </span>
                  {shop.perk && (
                    <span
                      className={`px-2 py-0.5 rounded border text-[10px] font-mono-tabular font-bold ${
                        RARITY_BADGE[shop.perk.rarity]
                      }`}
                    >
                      {RARITY_LABEL[shop.perk.rarity]}
                    </span>
                  )}
                </div>

                {shop.perk ? (
                  <div className={shop.perk.sold ? 'opacity-40' : ''}>
                    <div className="w-16 h-16 rounded-2xl bg-slate-950/90 border border-white/20 flex items-center justify-center p-2 mb-3 shadow-[0_8px_20px_rgba(0,0,0,0.45)]">
                      <PerkIllustration perk={shop.perk.perk} className="w-full h-full" />
                    </div>
                    <div className="font-display text-2xl font-bold text-white">
                      {shop.perk.perk.name}
                    </div>
                    <p className="text-xs text-slate-300 mt-1.5 leading-relaxed">
                      {shop.perk.perk.description}
                    </p>
                    <div className="mt-3 inline-flex items-center gap-1 text-xs font-mono-tabular text-[#ffd700] font-bold">
                      <Coins className="w-3.5 h-3.5" aria-hidden="true" />
                      Precio: {shop.perk.price} MON
                    </div>
                  </div>
                ) : (
                  <p className="text-xs text-slate-400">Sin talentos disponibles.</p>
                )}
              </div>

              {shop.perk && (
                <button
                  type="button"
                  disabled={shop.perk.sold || coins < shop.perk.price}
                  onClick={() => {
                    if (perks.length < maxPerkSlots) {
                      playShopCoinFx(soundEnabled);
                      onBuyPerk(null);
                    } else {
                      setPendingPerkReplace(true);
                    }
                  }}
                  className="arcade-btn-emerald mt-4 py-2.5 px-4 text-xs font-bold rounded-xl disabled:opacity-40 disabled:pointer-events-none transition-colors cursor-pointer"
                >
                  {shop.perk.sold
                    ? 'EQUIPADO'
                    : perks.length < maxPerkSlots
                    ? `Comprar (${shop.perk.price} MON)`
                    : `Comprar y Sustituir (${shop.perk.price} MON)`}
                </button>
              )}
            </div>

            {/* 1 Sobre de Cromos (5 MON) */}
            <div className="flex flex-col justify-between p-4 rounded-2xl bg-gradient-to-b from-[#1e1b4b]/90 to-[#0f172a] border-2 border-[#00f0ff]/60">
              <div>
                <div className="flex items-center justify-between gap-2 mb-3">
                  <span className="text-xs font-bold uppercase tracking-wider text-[#00f0ff]">
                    Sobre de Cromos
                  </span>
                  <span className="inline-flex items-center gap-1 font-mono-tabular text-xs font-bold text-[#ffd700]">
                    <Coins className="w-3.5 h-3.5" aria-hidden="true" />
                    {shop.packPrice} MON
                  </span>
                </div>

                <div className="w-12 h-12 rounded-xl bg-[#00f0ff]/20 border border-[#00f0ff]/50 flex items-center justify-center text-[#00f0ff] mb-3">
                  <PackageOpen className="w-7 h-7" aria-hidden="true" />
                </div>

                <div className="font-display text-2xl font-bold text-white">
                  Sobre Clásico (3 Cromos)
                </div>
                <p className="text-xs text-slate-300 mt-1.5 leading-relaxed">
                  Abre un sobre y elige 1 de entre 3 cromos generados para reforzar tu Once Titular.
                </p>
              </div>

              <button
                type="button"
                disabled={shop.packBought || coins < shop.packPrice}
                onClick={() => {
                  playShopCoinFx(soundEnabled);
                  onBuyBoosterPack();
                }}
                className="arcade-btn-gold mt-4 py-2.5 px-4 text-xs font-bold rounded-xl disabled:opacity-40 disabled:pointer-events-none transition-colors cursor-pointer"
              >
                {shop.packBought
                  ? 'SOBRE ABIERTO'
                  : `Abrir Sobre (${shop.packPrice} MON)`}
              </button>
            </div>
          </div>
        </div>

        {/* Fila Inferior: Revulsivos + Entrenamiento (+5 Calidad) */}
        <div className="p-3 pc:p-6 grid grid-cols-1 pc:grid-cols-12 gap-4 pc:gap-6 bg-black/20">
          {/* Banquillo de Revulsivos */}
          <div className="pc:col-span-5 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-200 flex items-center gap-1.5">
              <Zap className="w-4 h-4 text-[#ffd700]" aria-hidden="true" />
              Reponer Revulsivos ({REVULSIVO_RESTOCK_COST} MON c/u)
            </h3>
            <div className="space-y-2.5">
              {revulsivos.map((rev, idx) => (
                <div
                  key={rev.id}
                  className="p-2.5 pc:p-3 rounded-xl bg-black/35 border border-white/12 flex items-center justify-between gap-2.5 pc:gap-3"
                >
                  <div className="min-w-0">
                    <div className="font-display text-lg font-bold text-white leading-none">
                      {rev.name}
                    </div>
                    <div className="text-xs text-slate-300 mt-1">{rev.description}</div>
                  </div>
                  <button
                    type="button"
                    disabled={!rev.used || coins < REVULSIVO_RESTOCK_COST}
                    onClick={() => {
                      playShopCoinFx(soundEnabled);
                      onRestockRevulsivo(idx);
                    }}
                    className="arcade-btn-slate px-3 py-2 text-xs font-bold rounded-lg disabled:opacity-40 disabled:pointer-events-none shrink-0 cursor-pointer"
                  >
                    {rev.used ? `Reponer (${REVULSIVO_RESTOCK_COST} MON)` : 'LISTO'}
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Entrenamiento de Cromos (+5 Calidad) */}
          <div className="pc:col-span-7 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-200 flex items-center gap-1.5">
              <TrendingUp className="w-4 h-4 text-[#34d399]" aria-hidden="true" />
              Entrenamiento (+5 Calidad · 5 MON base / 8 MON si CAL &ge; 35)
            </h3>
            <div className="grid grid-cols-1 pc:grid-cols-2 gap-2 max-h-[260px] overflow-y-auto pr-1">
              {squad.map((card, idx) => {
                const cost = getCardLevelUpCost(card);
                const maxed = card.attributes.calidad >= 99;
                return (
                  <div
                    key={card.id}
                    className="px-3 py-2 rounded-xl bg-black/35 border border-white/12 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-white truncate">
                        {card.position} · {card.name}
                      </div>
                      <div className="text-[11px] font-mono-tabular text-slate-300">
                        CAL <strong className="text-[#00f0ff]">{card.attributes.calidad}</strong> · FIS{' '}
                        <strong className={card.attributes.fisico < 60 ? 'text-amber-300' : ''}>
                          {card.attributes.fisico}
                        </strong>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={maxed || coins < cost}
                      onClick={() => {
                        playShopCoinFx(soundEnabled);
                        onLevelUpCard(idx);
                      }}
                      className="arcade-btn-emerald px-2.5 py-1.5 text-[11px] font-bold rounded-lg disabled:opacity-40 disabled:pointer-events-none shrink-0 cursor-pointer"
                    >
                      {maxed ? 'MÁX' : `+5 CAL (${cost} MON)`}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Modal: Sustituir Cromo al Comprar en Tienda */}
      {pendingCardOffer &&
        renderSquadSwapList(
          `Intercambiar por ${pendingCardOffer.card.name} (${pendingCardOffer.card.position})`,
          `Solo puedes sustituirlo por un jugador de su misma posición (${pendingCardOffer.card.position}).`,
          (squadIdx) => {
            playShopCoinFx(soundEnabled);
            onBuyCardAndReplace(pendingCardOffer.offerId, squadIdx);
            setPendingCardOfferId(null);
          },
          () => setPendingCardOfferId(null),
          pendingCardOffer.card.position
        )}

      {/* Modal: Sustituir Perk si los Huecos están Llenos */}
      {pendingPerkReplace && shop.perk && (
        <div className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-2.5 sm:p-4">
          <div className="dugout-shelf border-2 border-[#ffd700]/70 rounded-2xl max-w-lg w-full max-h-[92dvh] flex flex-col overflow-hidden shadow-[0_12px_28px_rgba(0,0,0,0.75)]">
            <div className="px-4 py-3 sm:px-5 sm:py-4 border-b border-white/15 bg-black/35 flex items-center justify-between gap-2 shrink-0">
              <h3 className="font-display text-xl sm:text-2xl font-bold text-white leading-tight">
                Banquillo Lleno · Elige Hueco a Sustituir
              </h3>
              <button
                type="button"
                onClick={() => setPendingPerkReplace(false)}
                aria-label="Cerrar selector de talento"
                className="p-1 text-slate-300 hover:text-white cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>
            <div className="p-3.5 sm:p-5 space-y-3 overflow-y-auto">
              <p className="text-xs text-slate-300">
                Sustituye uno de tus {maxPerkSlots} talentos actuales por{' '}
                <strong className="text-[#ffd700]">{shop.perk.perk.name}</strong>.
              </p>
              <div className="space-y-2">
                {perks.slice(0, maxPerkSlots).map((p, idx) => (
                  <button
                    key={`${p.id}-${idx}`}
                    type="button"
                    onClick={() => {
                      onBuyPerk(idx);
                      setPendingPerkReplace(false);
                    }}
                    className="w-full p-2.5 sm:p-3 rounded-xl bg-black/40 hover:bg-emerald-500/20 border border-white/15 hover:border-[#ffd700] text-left flex items-center gap-3 cursor-pointer"
                  >
                    <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-slate-950/90 border border-white/15 flex items-center justify-center p-1.5 shrink-0">
                      <PerkIllustration perk={p} className="w-full h-full" />
                    </div>
                    <div className="min-w-0">
                      <div className="font-display text-base sm:text-lg font-bold text-white truncate">
                        Hueco #{idx + 1}: {p.name}
                      </div>
                      <div className="text-xs text-slate-300">{p.description}</div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Ruleta / Máquina Tragaperras de Sobre de 3 Cromos */}
      {activePack && pendingPackCardIdx === null && (
        <SlotMachinePackModal
          activePack={activePack}
          squad={squad}
          soundEnabled={soundEnabled}
          alreadyRevealed={Boolean(activePackKey && revealedPackKey === activePackKey)}
          onFinishReveal={() => {
            if (activePackKey) setRevealedPackKey(activePackKey);
          }}
          onSelectCard={(idx) => setPendingPackCardIdx(idx)}
          onDismiss={() => {
            setRevealedPackKey(null);
            onDismissPack();
          }}
        />
      )}

      {/* Modal: Sustituir Cromo tras Elegir del Sobre */}
      {activePack &&
        pendingPackCard &&
        pendingPackCardIdx !== null &&
        renderSquadSwapList(
          `Sustituir por ${pendingPackCard.name} (${pendingPackCard.position})`,
          `Solo puedes sustituirlo por un jugador de su misma posición (${pendingPackCard.position}).`,
          (squadIdx) => {
            onPickPackCard(pendingPackCardIdx, squadIdx);
            setPendingPackCardIdx(null);
            setRevealedPackKey(null);
          },
          () => setPendingPackCardIdx(null),
          pendingPackCard.position
        )}

      {/* Modal: Saltar Tienda (1 de 3 Etiquetas de Recompensa) */}
      {showSkipModal && skipAllowed && !pickingFoilTarget && (
        <div className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-2.5 sm:p-4">
          <div className="dugout-shelf border-2 border-[#ffd700] rounded-2xl max-w-2xl w-full max-h-[92dvh] overflow-y-auto p-4 sm:p-6 space-y-3.5 sm:space-y-5 shadow-[0_12px_28px_rgba(0,0,0,0.75)]">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h3 className="font-display text-2xl sm:text-3xl font-bold text-white leading-tight">
                  Saltar Tienda · Elige 1 Recompensa
                </h3>
                <p className="text-xs text-slate-300 mt-1">
                  Renuncia a comprar en la tienda a cambio de una ventaja instantánea antes del siguiente partido.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowSkipModal(false)}
                aria-label="Volver a la tienda"
                className="p-1.5 text-slate-300 hover:text-white cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-3.5">
              {shop.skipChoices.map((choice) => (
                <button
                  key={choice.id}
                  type="button"
                  onClick={() => {
                    if (choice.type === 'FOIL_UPGRADE') {
                      setPickingFoilTarget(true);
                    } else {
                      setShowSkipModal(false);
                      onApplySkipReward(choice.type);
                    }
                  }}
                  className="p-3 sm:p-4 rounded-xl bg-black/40 hover:bg-emerald-500/20 border-2 border-white/15 hover:border-[#ffd700] text-left flex flex-col justify-between gap-2.5 sm:gap-3 transition-colors cursor-pointer"
                >
                  <div>
                    <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg bg-[#ffd700]/20 text-[#ffd700] flex items-center justify-center mb-2">
                      {choice.type === 'FREE_PACK' && (
                        <PackageOpen className="w-4 h-4 sm:w-5 sm:h-5" aria-hidden="true" />
                      )}
                      {choice.type === 'BONUS_COINS' && (
                        <Coins className="w-4 h-4 sm:w-5 sm:h-5" aria-hidden="true" />
                      )}
                      {choice.type === 'FOIL_UPGRADE' && (
                        <Sparkles className="w-4 h-4 sm:w-5 sm:h-5" aria-hidden="true" />
                      )}
                    </div>
                    <div className="font-display text-lg sm:text-xl font-bold text-white">
                      {choice.title}
                    </div>
                    <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                      {choice.description}
                    </p>
                  </div>
                  <span className="text-xs font-mono-tabular font-bold text-[#ffd700]">
                    ELEGIR →
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Modal: Elegir Cromo para Mejora Foil / Brillante */}
      {showSkipModal &&
        skipAllowed &&
        pickingFoilTarget &&
        renderSquadSwapList(
          'Mejora Foil / Brillante (+20 PEGADA)',
          'Elige el cromo de tu Once Titular que pasará a edición FOIL.',
          (squadIdx) => {
            playShopCoinFx(soundEnabled);
            setPickingFoilTarget(false);
            setShowSkipModal(false);
            onApplySkipReward('FOIL_UPGRADE', squadIdx);
          },
          () => setPickingFoilTarget(false)
        )}

      {/* Modal: Táctica, Formación y Orden del Once / Medallas */}
      {showTacticsModal && onChangeFormation && onMoveSquadCard && (
        <div className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-2.5 sm:p-4">
          <div className="dugout-shelf border-2 border-white/25 rounded-2xl max-w-3xl w-full max-h-[92dvh] flex flex-col overflow-hidden shadow-[0_12px_28px_rgba(0,0,0,0.75)]">
            <div className="px-3.5 py-3 sm:px-5 sm:py-4 border-b border-white/15 flex items-center justify-between gap-3 bg-black/35 shrink-0">
              <div className="min-w-0">
                <h3 className="font-display text-xl sm:text-2xl font-bold text-white leading-tight">
                  Pizarra Táctica del Míster
                </h3>
                <p className="text-xs text-emerald-200/85 mt-0.5">
                  Ajusta tu dibujo táctico y el orden de salida antes del siguiente partido.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowTacticsModal(false)}
                aria-label="Cerrar pizarra táctica"
                className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/15 cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <div className="p-3.5 sm:p-5 overflow-y-auto space-y-4 sm:space-y-5">
              {/* Formación */}
              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-emerald-200 mb-2">
                  Formación ({FORMATIONS[run.formation].summary})
                </div>
                <div className="grid grid-cols-4 gap-1.5 sm:gap-2">
                  {(Object.keys(FORMATIONS) as FormationId[]).map((fId) => (
                    <button
                      key={fId}
                      type="button"
                      onClick={() => onChangeFormation(fId)}
                      className={`py-2 px-1.5 sm:px-3 text-xs font-mono-tabular font-bold rounded-xl cursor-pointer ${
                        run.formation === fId ? 'arcade-btn-emerald' : 'arcade-btn-slate'
                      }`}
                    >
                      {fId}
                    </button>
                  ))}
                </div>
              </div>

              {/* Orden de Medallas */}
              {onMovePerk && perks.length > 1 && (
                <div>
                  <div className="text-xs font-bold uppercase tracking-wider text-emerald-200 mb-2">
                    Orden de Medallas (Izquierda a Derecha)
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {perks.slice(0, maxPerkSlots).map((perk, idx) => (
                      <div
                        key={`${perk.id}-${idx}`}
                        className="px-3 py-2 rounded-xl bg-black/40 border border-white/15 flex items-center justify-between gap-2"
                      >
                        <span className="text-xs font-bold text-white truncate">
                          #{idx + 1} · {perk.name}
                        </span>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => onMovePerk(idx, idx - 1)}
                            aria-label={`Mover ${perk.name} a la izquierda`}
                            className="p-1 rounded bg-slate-800 text-slate-200 disabled:opacity-30 cursor-pointer"
                          >
                            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === perks.length - 1}
                            onClick={() => onMovePerk(idx, idx + 1)}
                            aria-label={`Mover ${perk.name} a la derecha`}
                            className="p-1 rounded bg-slate-800 text-slate-200 disabled:opacity-30 cursor-pointer"
                          >
                            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Orden de los 11 Cromos */}
              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-emerald-200 mb-2">
                  Orden del Once Titular (11 Cromos)
                </div>
                <div className="space-y-1.5">
                  {squad.map((card, idx) => {
                    const pos = POSITION_BANNER[card.position];
                    return (
                      <div
                        key={card.id}
                        className="px-3 py-2 rounded-xl bg-black/40 border border-white/12 flex items-center justify-between gap-2"
                      >
                        <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
                          <span className="font-mono-tabular text-[11px] sm:text-xs text-slate-400 shrink-0">
                            #{String(idx + 1).padStart(2, '0')}
                          </span>
                          <span
                            className={`px-1.5 py-0.5 rounded text-[10px] font-mono-tabular font-bold shrink-0 ${pos.bg} ${pos.text}`}
                          >
                            {pos.label}
                          </span>
                          <span className="text-xs sm:text-sm font-semibold text-white truncate">
                            {card.name}
                          </span>
                          <span className="font-mono-tabular text-[11px] sm:text-xs text-[#00f0ff] shrink-0">
                            CAL {card.attributes.calidad} · FIS {card.attributes.fisico}
                          </span>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => onMoveSquadCard(idx, idx - 1)}
                            aria-label={`Subir a ${card.name}`}
                            className="p-1 rounded bg-slate-800 text-slate-200 disabled:opacity-30 cursor-pointer"
                          >
                            <ArrowUp className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === squad.length - 1}
                            onClick={() => onMoveSquadCard(idx, idx + 1)}
                            aria-label={`Bajar a ${card.name}`}
                            className="p-1 rounded bg-slate-800 text-slate-200 disabled:opacity-30 cursor-pointer"
                          >
                            <ArrowDown className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {renderInspectedSheet()}
    </div>
  );
};
