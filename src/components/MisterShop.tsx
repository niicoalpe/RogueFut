import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertTriangle,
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
import {
  getLocalizedFormationText,
  getLocalizedPerkText,
  getPerkPurchasePrice,
  getPerkSellPrice,
} from '../core';
import { applyDailyModifierToCard } from '../core/daily';
import {
  applyMutatorShopPrice,
  canSkipShop,
  getCardLevelUpCost,
  getEligibleSquadIndicesForPosition,
  getShopCardEffectivePrice,
  REVULSIVO_RESTOCK_COST,
} from '../core/shop';
import {
  CardRarity,
  PerkRarity,
  PlayerCard,
  Position,
  Revulsivo,
  RunState,
  ShopPerkOffer,
  SkipRewardType,
} from '../core/types';
import { localizeRevulsivo, localizeSkipReward, useI18n } from '../i18n';
import { playShopCoinFx } from '../utils/audio';
import { useMobileLandscape } from '../utils/device';
import {
  CardLang,
  CardMetaLine,
  EDITION_META_I18N,
  getCardDisplayMeta,
  PitchCollectibleCard,
  POSITION_BANNER,
  POSITION_LABELS_I18N,
} from './CollectibleCard';
import {
  getScaledPerkDisplayInfo,
  PerkArchetypeBadge,
  PerkScalingBadge,
} from './PerkBadges';
import { PerkIllustration } from './PerkIllustration';
import { SlotMachinePackModal } from './SlotMachinePackModal';

interface MisterShopProps {
  run: RunState;
  soundEnabled?: boolean;
  lang?: CardLang;
  onRerollShop: () => void;
  onBuyCardAndReplace: (offerId: string, replaceSquadIndex: number) => void;
  onBuyPerk: (offerId: string, replaceSlotIndex: number | null) => void;
  onBuyBoosterPack: () => void;
  onPickPackCard: (packCardIndex: number, replaceSquadIndex: number) => void;
  onDismissPack: () => void;
  onRestockRevulsivo: (slotIndex: number) => void;
  onLevelUpCard: (squadIndex: number) => void;
  onApplySkipReward: (rewardType: SkipRewardType, foilTargetSquadIndex?: number) => void;
  onMoveSquadCard?: (fromIndex: number, toIndex: number) => void;
  onMovePerk?: (fromIndex: number, toIndex: number) => void;
  onSellPerk?: (perkIndex: number) => void;
  onProceedToNextMatch: () => void;
}

type ShopTab = 'cards' | 'perk' | 'pack' | 'revulsivos' | 'training';

type InspectedShopItem =
  | { kind: 'card'; offerId: string; orderIndex: number }
  | { kind: 'perk'; offerId: string }
  | { kind: 'equippedPerk'; idx: number }
  | { kind: 'pack' }
  | { kind: 'revulsivo'; rev: Revulsivo; idx: number }
  | { kind: 'training'; card: PlayerCard; idx: number };

const RARITY_BADGE: Record<PerkRarity, string> = {
  COMUN: 'text-slate-200 bg-slate-700/70 border-slate-500/50',
  RARA: 'text-[#00f0ff] bg-[#00f0ff]/15 border-[#00f0ff]/50',
  LEGENDARIA: 'text-[#ffd700] bg-[#ffd700]/20 border-[#ffd700]/60',
};

export const MisterShop: React.FC<MisterShopProps> = ({
  run,
  soundEnabled = true,
  lang,
  onRerollShop,
  onBuyCardAndReplace,
  onBuyPerk,
  onBuyBoosterPack,
  onPickPackCard,
  onDismissPack,
  onRestockRevulsivo,
  onLevelUpCard,
  onApplySkipReward,
  onMoveSquadCard,
  onMovePerk,
  onSellPerk,
  onProceedToNextMatch,
}) => {
  const { lang: i18nLang, t: tr } = useI18n();
  const activeLang: CardLang = lang ?? i18nLang;
  const { shop, coins, squad, perks, maxPerkSlots, revulsivos, activePack } = run;

  const [pendingCardOfferId, setPendingCardOfferId] = useState<string | null>(null);
  const [pendingPackCardIdx, setPendingPackCardIdx] = useState<number | null>(null);
  const [revealedPackKey, setRevealedPackKey] = useState<string | null>(null);
  const [pendingPerkOfferId, setPendingPerkOfferId] = useState<string | null>(null);
  const [showSkipModal, setShowSkipModal] = useState(false);
  const [pickingFoilTarget, setPickingFoilTarget] = useState(false);
  const [pendingFoilOverwriteIdx, setPendingFoilOverwriteIdx] = useState<number | null>(null);
  const [showTacticsModal, setShowTacticsModal] = useState(false);
  const [activeTab, setActiveTab] = useState<ShopTab>('cards');
  const [mobilePortraitTab, setMobilePortraitTab] = useState<'market' | 'training'>('market');
  const [inspectedItem, setInspectedItem] = useState<InspectedShopItem | null>(null);
  const [coinPulse, setCoinPulse] = useState<'up' | 'down' | null>(null);
  const prevCoinsRef = useRef<number>(coins);
  const isMobileLandscape = useMobileLandscape();

  useEffect(() => {
    if (coins !== prevCoinsRef.current) {
      setCoinPulse(coins > prevCoinsRef.current ? 'up' : 'down');
      const timer = window.setTimeout(() => setCoinPulse(null), 520);
      prevCoinsRef.current = coins;
      return () => window.clearTimeout(timer);
    }
    return undefined;
  }, [coins]);

  const shopCoinPulseClass =
    coinPulse === 'up'
      ? 'animate-coin-pop ring-2 ring-[#34d399] brightness-110'
      : coinPulse === 'down'
      ? 'animate-coin-pop ring-2 ring-amber-200 brightness-110'
      : '';

  useEffect(() => {
    if (!inspectedItem) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setInspectedItem(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [inspectedItem]);

  if (!shop) return null;

  const rarityLabel = (rarity: PerkRarity) => tr(`shop.rarity.${rarity}`);
  const cardRarityLabel = (rarity: CardRarity) =>
    rarity === 'LEGENDARIA'
      ? tr('shop.legendaryCard')
      : rarity === 'RARA'
      ? tr('shop.rareCard')
      : tr('shop.commonCard');
  const cardRarityBorderClass = (rarity: CardRarity) =>
    rarity === 'LEGENDARIA'
      ? 'border-[#ffd700]/65 hover:border-[#ffd700]'
      : rarity === 'RARA'
      ? 'border-[#00f0ff]/45 hover:border-[#00f0ff]'
      : 'border-white/15 hover:border-[#ffd700]/60';
  const cardRarityTextClass = (rarity: CardRarity) =>
    rarity === 'LEGENDARIA'
      ? 'text-[#ffd700]'
      : rarity === 'RARA'
      ? 'text-[#00f0ff]'
      : 'text-slate-300';
  const posLabel = (position: Position) => POSITION_LABELS_I18N[activeLang][position].label;
  const coinsShort = tr('common.coinsShort');
  const quaShort = tr('common.quaShort');
  const phyShort = tr('common.phyShort');
  const menShort = tr('common.menShort');

  const t = {
    shopTitle: tr('shop.title'),
    interestShort: (amount: number) => tr('shop.interestShort', { amount }),
    tacticsShort: (formation: string) => tr('shop.tacticsShort', { formation }),
    tacticsCompact: tr('shop.tacticsCompact'),
    rerollShort: (cost: number) => tr('shop.rerollShort', { cost }),
    skipShort: tr('shop.skipShort'),
    nextMatchBtn: tr('shop.nextMatchBtn'),
    tabs: {
      cards: tr('shop.tab.cards'),
      perk: tr('shop.tab.perk'),
      pack: tr('shop.tab.pack'),
      revulsivos: tr('shop.tab.revulsivos'),
      training: tr('shop.tab.training'),
    },
    legendaryCard: tr('shop.legendaryCard'),
    rareCard: tr('shop.rareCard'),
    commonCard: tr('shop.commonCard'),
    tapDetail: tr('shop.tapDetail'),
    signShort: tr('shop.signShort'),
    signed: tr('shop.signed'),
    noPosShort: (pos: Position) => tr('shop.noPosShort', { pos: posLabel(pos) }),
    noPosLong: (pos: Position) => tr('shop.noPosLong', { pos: posLabel(pos) }),
    signFor: (price: number) => tr('shop.signFor', { price }),
    talentLabel: tr('shop.talentLabel'),
    noTalents: tr('shop.noTalents'),
    buyShort: tr('shop.buyShort'),
    replaceShort: tr('shop.replaceShort'),
    equipped: tr('shop.equipped'),
    buyFor: (price: number) => tr('shop.buyFor', { price }),
    buyAndReplaceFor: (price: number) => tr('shop.buyAndReplaceFor', { price }),
    packLabel: tr('shop.packLabel'),
    packCardsBadge: tr('shop.packCardsBadge'),
    packTitle: tr('shop.packTitle'),
    packDesc: tr('shop.packDesc'),
    packShortDesc: tr('shop.packShortDesc'),
    openShort: tr('shop.openShort'),
    opened: tr('shop.opened'),
    openFor: (price: number) => tr('shop.openFor', { price }),
    revulsivoLabel: tr('shop.revulsivoLabel'),
    revulsivosSection: tr('shop.revulsivosSection'),
    usedBadge: tr('shop.usedBadge'),
    readyBadge: tr('shop.readyBadge'),
    restockShort: tr('shop.restockShort'),
    restockFor: (cost: number) => tr('shop.restockFor', { cost }),
    trainingSection: tr('shop.trainingSection'),
    trainingShortHint: tr('shop.trainingShortHint'),
    trainingHint: tr('shop.trainingHint'),
    maxed: tr('shop.maxed'),
    levelUpShort: tr('shop.levelUpShort'),
    levelUpFor: (cost: number) => tr('shop.levelUpFor', { cost }),
    closeAria: tr('shop.closeDetailAria'),
    closeBtn: tr('common.close'),
    equippedTalentsTitle: tr('shop.equippedTalentsTitle'),
    noEquippedTalents: tr('shop.noEquippedTalents'),
    slotLabel: (idx: number) => tr('shop.slotLabel', { num: idx + 1 }),
    currentValueLabel: tr('shop.currentValueLabel'),
    shopCostLabel: tr('shop.shopCostLabel'),
    sellValueLabel: tr('shop.sellValueLabel'),
    sellFor: (price: number) => tr('shop.sellFor', { price }),
    sellBadgeLabel: (price: number) => tr('shop.sellBadgeLabel', { price }),
    moveLeftAria: (name: string) => tr('shop.moveLeftAria', { name }),
    moveRightAria: (name: string) => tr('shop.moveRightAria', { name }),
    inspectTalentAria: (name: string) => tr('shop.inspectTalentAria', { name }),
    mobileTabMarket: tr('shop.mobileTabMarket'),
    mobileTabTraining: (count: number) => tr('shop.mobileTabTraining', { count }),
    balanceLabel: (c: number) => tr('shop.balanceLabel', { coins: c }),
  };

  const activePackKey = activePack ? activePack.cards.map((c) => c.id).join('-') : null;

  const interestPreview = Math.min(5, Math.floor(coins / 5));
  const skipAllowed = canSkipShop(shop);
  const activePerks = perks.slice(0, maxPerkSlots);
  const perkOffers = shop.perks ?? [];
  const shopMutatorRules = shop.mutatorRules;
  const revulsivoCost = applyMutatorShopPrice(
    REVULSIVO_RESTOCK_COST,
    shopMutatorRules
  );
  const isRerollDisabled = Boolean(
    shopMutatorRules?.closed || shopMutatorRules?.disableReroll
  );
  const isPackDisabled = Boolean(
    shopMutatorRules?.closed || shopMutatorRules?.disablePack
  );
  const isTrainingUsed = Boolean(shop.trainingUsed);
  const isTrainingDisabled = Boolean(
    shopMutatorRules?.closed || shopMutatorRules?.disableTraining || isTrainingUsed
  );
  const isRevulsivosDisabled = Boolean(
    shopMutatorRules?.closed || shopMutatorRules?.disableRevulsivos
  );
  const isRevulsivoUnowned = (rev: Revulsivo) =>
    rev.used && rev.acquired === false;
  const allRevulsivosUnowned =
    revulsivos.length > 0 && revulsivos.every(isRevulsivoUnowned);
  const effectiveShopCards = shop.cards.map((offer) => ({
    ...offer,
    card: applyDailyModifierToCard(
      offer.card,
      run.dailyChallenge?.modifierId ?? null,
      run.mutatorOverride ?? null
    ),
  }));
  const pendingCardOffer = pendingCardOfferId
    ? effectiveShopCards.find((c) => c.offerId === pendingCardOfferId) ?? null
    : null;
  const pendingPerkOffer = pendingPerkOfferId
    ? perkOffers.find((p) => p.offerId === pendingPerkOfferId) ?? null
    : null;
  const pendingPackCard =
    activePack && pendingPackCardIdx !== null
      ? activePack.cards[pendingPackCardIdx] ?? null
      : null;

  const handlePerkBuyClick = (perkOffer: ShopPerkOffer) => {
    if (perkOffer.sold || coins < perkOffer.price) return;
    if (perks.length < maxPerkSlots) {
      playShopCoinFx(soundEnabled);
      onBuyPerk(perkOffer.offerId, null);
    } else {
      setPendingPerkOfferId(perkOffer.offerId);
    }
  };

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
      <div className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-2.5 sm:p-4 overlay-safe-padding">
        <div className="dugout-shelf border-2 border-[#ffd700]/70 rounded-2xl max-w-2xl w-full max-h-[92dvh] flex flex-col overflow-hidden shadow-[0_12px_28px_rgba(0,0,0,0.75)]">
          <div className="px-3.5 py-3 sm:px-5 sm:py-4 border-b border-white/15 flex items-center justify-between gap-3 bg-black/35 shrink-0">
            <div className="min-w-0">
              <h3 className="font-display text-xl mland:text-lg sm:text-2xl font-bold text-white leading-tight">
                {title}
              </h3>
              <p className="text-xs mland:text-[11px] text-emerald-200/85 mt-0.5">{subtitle}</p>
            </div>
            <button
              type="button"
              onClick={onCancel}
              aria-label={tr('shop.closeSelectorAria')}
              className="tablet-touch-target min-w-[40px] min-h-[40px] p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/15 cursor-pointer shrink-0 flex items-center justify-center"
            >
              <X className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>

          {candidates.length === 0 ? (
            <div className="p-5 text-center space-y-3">
              <p className="text-sm text-amber-300 font-semibold">
                {tr('shop.noPosSwapEmpty', {
                  pos: requiredPosition ? posLabel(requiredPosition) : '',
                })}
              </p>
              <button
                type="button"
                onClick={onCancel}
                className="arcade-btn-slate min-h-[40px] px-4 py-2 text-xs font-bold rounded-xl cursor-pointer"
              >
                {tr('shop.backToShop')}
              </button>
            </div>
          ) : (
            <div className="p-3 sm:p-4 overflow-y-auto grid grid-cols-1 mland:grid-cols-2 sm:grid-cols-2 gap-2.5">
              {candidates.map(({ card: c, idx }) => {
                const pos = POSITION_BANNER[c.position];
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => onSelectIndex(idx)}
                    className="p-3 mland:p-2.5 mland:min-h-[44px] rounded-xl bg-black/40 hover:bg-emerald-500/20 border border-white/15 hover:border-[#ffd700] text-left transition-colors cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`px-1.5 py-0.5 rounded text-[10px] mland:text-[11px] font-mono-tabular font-bold ${pos.bg} ${pos.text}`}
                      >
                        {posLabel(c.position)}
                      </span>
                      <span className="font-mono-tabular text-[11px] text-slate-300">
                        {EDITION_META_I18N[activeLang][c.edition].label}
                      </span>
                    </div>
                    <div className="font-display text-lg mland:text-base font-bold text-white mt-1">
                      {c.name}
                    </div>
                    <div className="text-xs font-mono-tabular text-slate-300 mt-1">
                      {quaShort} <strong className="text-[#00f0ff]">{c.attributes.calidad}</strong> · {phyShort}{' '}
                      <strong>{c.attributes.fisico}</strong> · {menShort}{' '}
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
  const perkAvailableCount = perkOffers.filter((p) => !p.sold).length;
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
      ? effectiveShopCards.find((c) => c.offerId === inspectedItem.offerId) ?? null
      : null;
  const inspectedPerkOffer =
    inspectedItem?.kind === 'perk'
      ? perkOffers.find((p) => p.offerId === inspectedItem.offerId) ?? null
      : null;

  const renderMobilePortraitShop = () => (
    <section
      aria-label={t.shopTitle}
      className="md:hidden flex-1 min-h-0 flex flex-col dugout-shelf border-2 border-[#ffd700]/45 rounded-2xl overflow-hidden"
    >
      {/* Cabecera móvil en 2 filas equilibradas (sin compresión vertical) */}
      <div className="shrink-0 bg-black/45 border-b border-white/15 px-2.5 py-2 flex flex-col gap-2 min-w-0">
        {/* Fila 1: Icono + Título en una sola línea a la izquierda; badge dorado MON + interés compacto a la derecha */}
        <div className="flex items-center justify-between gap-2 min-w-0">
          <div className="flex items-center gap-1.5 min-w-0">
            <div className="w-7 h-7 rounded-lg bg-gradient-to-b from-[#fde047] to-[#eab308] text-slate-950 flex items-center justify-center shadow-[0_2px_8px_rgba(250,204,21,0.35)] shrink-0">
              <ShoppingBag className="w-4 h-4" aria-hidden="true" />
            </div>
            <h2 className="font-display text-[15px] min-[380px]:text-base font-bold text-white leading-none truncate whitespace-nowrap">
              {t.shopTitle}
            </h2>
          </div>

          <div className="flex flex-col min-[430px]:flex-row items-end min-[430px]:items-center gap-0.5 min-[430px]:gap-1.5 shrink-0">
            <div
              aria-label={`${coins} ${coinsShort}`}
              className={`gpu-layer px-2.5 py-1 rounded-xl bg-gradient-to-b from-[#fef08a] via-[#facc15] to-[#eab308] text-slate-950 border-2 border-[#fffbeb]/85 shadow-[0_3px_12px_rgba(250,204,21,0.45)] font-mono-tabular text-xs min-[380px]:text-sm font-black inline-flex items-center gap-1 shrink-0 transition-all ${shopCoinPulseClass}`}
            >
              <Coins className="w-3.5 h-3.5 text-amber-950 shrink-0" aria-hidden="true" />
              <span>{coins}</span>
              <span className="text-[10px] font-extrabold opacity-85">{coinsShort}</span>
            </div>
            <span className="text-[10px] font-mono-tabular font-semibold text-emerald-200/90 leading-none whitespace-nowrap">
              {activeLang === 'en'
                ? `+${interestPreview} ${coinsShort} interest`
                : `+${interestPreview} ${coinsShort} interés`}
            </span>
          </div>
        </div>

        {/* Fila 2: Botones Táctica, Refrescar (X) y Saltar en cuadrícula equilibrada de 3 columnas */}
        <div className="grid grid-cols-3 gap-1.5 w-full">
          <button
            type="button"
            disabled={!onMoveSquadCard}
            onClick={() => setShowTacticsModal(true)}
            aria-label={t.tacticsShort(run.formation)}
            title={t.tacticsShort(run.formation)}
            className="arcade-btn-slate inline-flex items-center justify-center gap-1 px-2 py-1.5 min-h-[40px] text-[11px] font-bold leading-none rounded-xl disabled:opacity-40 disabled:pointer-events-none whitespace-nowrap cursor-pointer"
          >
            <Users className="w-3.5 h-3.5 text-[#34d399] shrink-0" aria-hidden="true" />
            <span className="truncate">{t.tacticsCompact}</span>
          </button>

          <button
            type="button"
            disabled={isRerollDisabled || coins < shop.rerollCost}
            onClick={() => {
              playShopCoinFx(soundEnabled);
              onRerollShop();
            }}
            className="arcade-btn-slate inline-flex items-center justify-center gap-1 px-2 py-1.5 min-h-[40px] text-[11px] font-bold leading-none rounded-xl disabled:opacity-40 disabled:pointer-events-none whitespace-nowrap cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5 text-[#00f0ff] shrink-0" aria-hidden="true" />
            <span className="font-mono-tabular truncate">{t.rerollShort(shop.rerollCost)}</span>
          </button>

          <button
            type="button"
            disabled={!skipAllowed}
            onClick={() => {
              setPickingFoilTarget(false);
              setPendingFoilOverwriteIdx(null);
              setShowSkipModal(true);
            }}
            className="arcade-btn-slate inline-flex items-center justify-center gap-1 px-2 py-1.5 min-h-[40px] text-[11px] font-bold leading-none rounded-xl disabled:opacity-40 disabled:pointer-events-none whitespace-nowrap cursor-pointer"
          >
            <FastForward className="w-3.5 h-3.5 text-[#ffd700] shrink-0" aria-hidden="true" />
            <span className="truncate">{t.skipShort}</span>
          </button>
        </div>
      </div>

      {/* 2 pestañas limpias arriba para reducir el scroll en móvil vertical */}
      <div
        role="tablist"
        aria-label={t.shopTitle}
        className="shrink-0 grid grid-cols-2 gap-1.5 px-2 py-1.5 bg-black/30 border-b border-white/12"
      >
        <button
          type="button"
          role="tab"
          aria-selected={mobilePortraitTab === 'market'}
          onClick={() => setMobilePortraitTab('market')}
          className={`min-h-[40px] px-2.5 py-1.5 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
            mobilePortraitTab === 'market'
              ? 'arcade-btn-gold'
              : 'bg-black/40 text-slate-300 border border-white/15 hover:text-white'
          }`}
        >
          <ShoppingBag className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span className="truncate">{t.mobileTabMarket}</span>
        </button>

        <button
          type="button"
          role="tab"
          data-tutorial="shop-training"
          aria-selected={mobilePortraitTab === 'training'}
          onClick={() => setMobilePortraitTab('training')}
          className={`min-h-[40px] px-2.5 py-1.5 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
            mobilePortraitTab === 'training'
              ? 'arcade-btn-emerald'
              : 'bg-black/40 text-slate-300 border border-white/15 hover:text-white'
          }`}
        >
          <TrendingUp className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span className="truncate">{t.mobileTabTraining(squad.length)}</span>
        </button>
      </div>

      {/* Contenido de pestaña activa con scroll vertical interno */}
      <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-2 space-y-2.5">
        {mobilePortraitTab === 'market' ? (
          <>
            {/* 1. Cromos (2 columnas compactas) */}
            <div data-tutorial="shop-offers" className="space-y-1">
              <h3 className="text-[11px] font-bold uppercase tracking-wider text-emerald-200 px-0.5">
                {t.tabs.cards}
              </h3>
              <div className="grid grid-cols-2 gap-1.5">
            {effectiveShopCards.map((offer, idx) => {
              const hasMatchingPosition =
                getEligibleSquadIndicesForPosition(squad, offer.card.position).length > 0;
              const pos = POSITION_BANNER[offer.card.position];
              const effectivePrice = getShopCardEffectivePrice(offer, activePerks);
              const isDiscounted = effectivePrice < offer.price;
              const canBuy = !offer.sold && coins >= effectivePrice && hasMatchingPosition;
              const { editionLabel, filteredTags } = getCardDisplayMeta(offer.card, activeLang);
              const fallbackEffect =
                filteredTags.length === 0
                  ? EDITION_META_I18N[activeLang][offer.card.edition].effect
                  : null;

              return (
                <div
                  key={offer.offerId}
                  role={offer.sold ? undefined : 'button'}
                  tabIndex={offer.sold ? undefined : 0}
                  aria-disabled={offer.sold || undefined}
                  onClick={
                    offer.sold
                      ? undefined
                      : () =>
                          setInspectedItem({ kind: 'card', offerId: offer.offerId, orderIndex: idx })
                  }
                  onKeyDown={
                    offer.sold
                      ? undefined
                      : (e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            setInspectedItem({
                              kind: 'card',
                              offerId: offer.offerId,
                              orderIndex: idx,
                            });
                          }
                        }
                  }
                  className={`p-2 rounded-xl bg-black/40 border text-left flex flex-col justify-between gap-1.5 transition-colors min-w-0 ${
                    offer.sold
                      ? 'grayscale opacity-40 pointer-events-none select-none border-white/10'
                      : `cursor-pointer ${cardRarityBorderClass(offer.rarity)}`
                  }`}
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center justify-between gap-1 min-w-0">
                      <span
                        className={`px-1.5 py-0.5 rounded text-[10px] font-mono-tabular font-bold shrink-0 ${pos.bg} ${pos.text}`}
                      >
                        {posLabel(offer.card.position)}
                      </span>
                      <span
                        className={`px-1.5 py-0.5 rounded border text-[9px] font-mono-tabular font-bold leading-tight ${
                          offer.sold
                            ? 'text-slate-400 bg-slate-800/70 border-slate-600/40'
                            : RARITY_BADGE[offer.rarity]
                        }`}
                      >
                        {editionLabel ? editionLabel : rarityLabel(offer.rarity)}
                      </span>
                    </div>

                    <div className="font-display text-[14px] min-[380px]:text-[15px] font-bold text-white leading-tight break-words">
                      {offer.card.name}
                    </div>

                    <div className="flex items-center justify-between text-[10px] font-mono-tabular text-slate-300 bg-black/35 rounded-lg px-1.5 py-0.5">
                      <span>
                        {quaShort} <strong className="text-[#00f0ff]">{offer.card.attributes.calidad}</strong>
                      </span>
                      <span>
                        {phyShort} <strong>{offer.card.attributes.fisico}</strong>
                      </span>
                      <span>
                        {menShort} <strong>{offer.card.attributes.mentalidad}</strong>
                      </span>
                    </div>

                    {fallbackEffect ? (
                      <div className="text-[10.5px] leading-snug break-words text-emerald-200/85">
                        {fallbackEffect}
                      </div>
                    ) : (
                      <CardMetaLine
                        tags={filteredTags}
                        lang={activeLang}
                        isDarkSurface
                      />
                    )}
                  </div>

                  <div className="pt-1 border-t border-white/10 flex items-center justify-between gap-1.5">
                    {offer.sold ? (
                      <span className="w-full text-center py-0.5 rounded-lg bg-slate-800/80 border border-slate-600/40 text-[10.5px] font-mono-tabular font-black text-slate-300">
                        {t.signed}
                      </span>
                    ) : (
                      <>
                        <span className="inline-flex items-center gap-0.5 font-mono-tabular text-xs font-black text-[#ffd700] shrink-0">
                          <Coins className="w-3 h-3" aria-hidden="true" />
                          {isDiscounted && (
                            <span className="line-through text-slate-400 font-normal text-[10px] mr-0.5">
                              {offer.price}
                            </span>
                          )}
                          {effectivePrice}
                        </span>
                        <button
                          type="button"
                          disabled={!canBuy}
                          onClick={(e) => {
                            e.stopPropagation();
                            setPendingCardOfferId(offer.offerId);
                          }}
                          className="arcade-btn-gold px-2 py-1 min-h-[40px] text-[10.5px] min-[380px]:text-[11px] font-bold rounded-lg disabled:opacity-40 disabled:pointer-events-none cursor-pointer whitespace-nowrap shrink-0"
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

        {/* 2. Talentos (escaparate compacto en 2 columnas) */}
        <div data-tutorial="shop-talents" className="space-y-1">
          <h3 className="text-[11px] font-bold uppercase tracking-wider text-emerald-200 px-0.5">
            {t.tabs.perk}
          </h3>
          {perkOffers.length > 0 ? (
            <div className="grid grid-cols-2 gap-1.5">
              {perkOffers.map((perkOffer) => {
                const perkText = getLocalizedPerkText(perkOffer.perk, activeLang);
                return (
                  <div
                    key={perkOffer.offerId}
                    role="button"
                    tabIndex={0}
                    onClick={() => setInspectedItem({ kind: 'perk', offerId: perkOffer.offerId })}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setInspectedItem({ kind: 'perk', offerId: perkOffer.offerId });
                      }
                    }}
                    className={`p-2 rounded-xl bg-black/40 border text-left flex flex-col justify-between gap-1.5 cursor-pointer transition-colors min-w-0 ${
                      perkOffer.sold
                        ? 'opacity-50 border-white/10'
                        : 'border-white/15 hover:border-[#ffd700]/60'
                    }`}
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <div className="w-8 h-8 rounded-lg bg-slate-950/90 border border-white/20 flex items-center justify-center p-1 shrink-0">
                          <PerkIllustration perk={perkOffer.perk} className="w-full h-full" />
                        </div>
                        <div className="font-display text-[13.5px] min-[380px]:text-[14px] font-bold text-white leading-tight break-words min-w-0">
                          {perkText.name}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-1 min-w-0">
                          <PerkArchetypeBadge perk={perkOffer.perk} lang={activeLang} size="xs" />
                          <span
                            className={`px-1.5 py-0.5 rounded border text-[9px] font-mono-tabular font-bold shrink-0 ${
                              RARITY_BADGE[perkOffer.rarity]
                            }`}
                          >
                            {rarityLabel(perkOffer.rarity)}
                          </span>
                        </div>
                        <span className="inline-flex items-center gap-0.5 font-mono-tabular text-[11px] font-black text-[#ffd700] whitespace-nowrap shrink-0">
                          <Coins className="w-3 h-3" aria-hidden="true" />
                          {perkOffer.price} {coinsShort}
                        </span>
                      </div>

                      <p className="text-[10.5px] text-slate-300 leading-snug break-words">
                        {perkText.description}
                      </p>

                      <PerkScalingBadge
                        perk={perkOffer.perk}
                        totalRunGoals={run.totalGoalsScored}
                        lang={activeLang}
                      />
                    </div>

                    <div className="pt-1 border-t border-white/10 flex items-center justify-between gap-1.5">
                      {perkOffer.sold ? (
                        <span className="w-full text-center py-0.5 rounded-lg bg-emerald-950/60 border border-emerald-500/35 text-[10.5px] font-mono-tabular font-black text-emerald-300">
                          {t.equipped}
                        </span>
                      ) : (
                        <>
                          <span className="inline-flex items-center gap-0.5 font-mono-tabular text-xs font-black text-[#ffd700] shrink-0">
                            <Coins className="w-3 h-3" aria-hidden="true" />
                            {perkOffer.price}
                          </span>
                          <button
                            type="button"
                            disabled={coins < perkOffer.price}
                            onClick={(e) => {
                              e.stopPropagation();
                              handlePerkBuyClick(perkOffer);
                            }}
                            className="arcade-btn-emerald px-2 py-1 min-h-[40px] text-[10.5px] font-bold rounded-lg disabled:opacity-40 disabled:pointer-events-none cursor-pointer whitespace-nowrap shrink-0"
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
              <div className="font-display text-[15px] font-bold text-white leading-tight break-words">
                {t.packTitle}
              </div>
              <p className="text-[11px] text-slate-300 leading-snug break-words mt-0.5">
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
                    disabled={isPackDisabled || coins < shop.packPrice}
                    onClick={(e) => {
                      e.stopPropagation();
                      playShopCoinFx(soundEnabled);
                      onBuyBoosterPack();
                    }}
                    className="arcade-btn-gold px-2.5 py-1 min-h-[40px] text-[11px] font-bold rounded-lg disabled:opacity-40 disabled:pointer-events-none cursor-pointer whitespace-nowrap"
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
            {revulsivos.map((rev, idx) => {
              const revText = localizeRevulsivo(rev, activeLang);
              const unowned = isRevulsivoUnowned(rev);
              return (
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
                  <div className="flex flex-wrap items-center gap-1 min-w-0">
                    <span className="font-display text-[14.5px] font-bold text-white leading-tight break-words">
                      {revText.name}
                    </span>
                    <span
                      className={`text-[10px] font-mono-tabular font-bold shrink-0 ${
                        rev.used
                          ? unowned
                            ? 'text-[#ffd700]'
                            : 'text-amber-300'
                          : 'text-emerald-300'
                      }`}
                    >
                      · {rev.used ? (unowned ? t.buyShort : t.usedBadge) : t.readyBadge}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-300 leading-snug break-words mt-0.5">
                    {revText.description}
                  </p>
                </div>

                <div className="shrink-0 flex flex-col items-end justify-center gap-1">
                  {rev.used ? (
                    <>
                      <span className="inline-flex items-center gap-0.5 font-mono-tabular text-xs font-black text-[#ffd700]">
                        <Coins className="w-3 h-3" aria-hidden="true" />
                        {revulsivoCost}
                      </span>
                      <button
                        type="button"
                        disabled={isRevulsivosDisabled || coins < revulsivoCost}
                        onClick={(e) => {
                          e.stopPropagation();
                          playShopCoinFx(soundEnabled);
                          onRestockRevulsivo(idx);
                        }}
                        className="arcade-btn-slate px-2.5 py-1 min-h-[40px] text-[11px] font-bold rounded-lg disabled:opacity-40 disabled:pointer-events-none cursor-pointer whitespace-nowrap"
                      >
                        {unowned ? t.buyShort : t.restockShort}
                      </button>
                    </>
                  ) : (
                    <span className="px-2 py-1 rounded-lg bg-emerald-950/60 border border-emerald-500/35 text-[10.5px] font-mono-tabular font-black text-emerald-300">
                      {t.readyBadge}
                    </span>
                  )}
                </div>
              </div>
              );
            })}
          </div>
        </div>
          </>
        ) : (
          /* Pestaña 2: Entrenar (11 jugadores) con saldo y coste actual */
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2 px-2 py-1.5 rounded-xl bg-black/35 border border-white/12">
              <div className="min-w-0">
                <h3 className="text-[11px] font-bold uppercase tracking-wider text-emerald-200 flex items-center gap-1">
                  <TrendingUp className="w-3.5 h-3.5 text-[#34d399] shrink-0" aria-hidden="true" />
                  <span>{t.trainingSection}</span>
                </h3>
                <p className="text-[10.5px] font-mono-tabular text-slate-300/85 leading-snug">
                  {t.trainingShortHint}
                </p>
              </div>
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#ffd700] border border-[#fef08a] font-mono-tabular text-xs font-black text-slate-950 shadow-[0_2px_8px_rgba(255,215,0,0.3)] shrink-0">
                <Coins className="w-3.5 h-3.5" aria-hidden="true" />
                {t.balanceLabel(coins)}
              </span>
            </div>

            <div className="space-y-1.5">
              {squad.map((card, idx) => {
                const cost = getCardLevelUpCost(card, shopMutatorRules);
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
                    className="px-2.5 py-2 rounded-xl bg-black/40 border border-white/12 hover:border-[#34d399]/60 flex items-center justify-between gap-2 cursor-pointer min-w-0"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span
                          className={`px-1.5 py-0.5 rounded text-[9.5px] font-mono-tabular font-bold shrink-0 ${pos.bg} ${pos.text}`}
                        >
                          {posLabel(card.position)}
                        </span>
                        <span className="text-xs font-bold text-white leading-tight break-words">{card.name}</span>
                      </div>
                      <div className="text-[11px] font-mono-tabular text-slate-300 mt-0.5 flex items-center gap-2">
                        <span>
                          {quaShort} <strong className="text-[#00f0ff]">{card.attributes.calidad}</strong> · {phyShort}{' '}
                          <strong className={card.attributes.fisico < 60 ? 'text-amber-300' : ''}>
                            {card.attributes.fisico}
                          </strong>
                        </span>
                        {!maxed && (
                          <span className="inline-flex items-center gap-0.5 text-[#ffd700] font-bold">
                            <Coins className="w-3 h-3" aria-hidden="true" />
                            {cost} {coinsShort}
                          </span>
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={isTrainingDisabled || maxed || coins < cost}
                      onClick={(e) => {
                        e.stopPropagation();
                        playShopCoinFx(soundEnabled);
                        onLevelUpCard(idx);
                      }}
                      className="arcade-btn-emerald px-2.5 py-1.5 min-h-[40px] text-[11px] font-bold rounded-lg disabled:opacity-40 disabled:pointer-events-none cursor-pointer shrink-0 whitespace-nowrap"
                    >
                      {maxed ? t.maxed : isTrainingUsed ? tr('shop.trainingUsed') : t.levelUpFor(cost)}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Barra inferior fija con CTA principal siempre a mano */}
      <div className="shrink-0 px-2.5 py-2 border-t border-white/15 bg-black/50 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
        <button
          type="button"
          data-tutorial="shop-next"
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
            aria-label={`${coins} ${coinsShort}`}
            className={`gpu-layer px-3 py-1.5 rounded-xl bg-gradient-to-b from-[#fef08a] via-[#facc15] to-[#eab308] border-2 border-[#fffbeb]/85 text-slate-950 shadow-[0_3px_12px_rgba(250,204,21,0.45)] font-mono-tabular text-sm font-black inline-flex items-center gap-1.5 shrink-0 transition-all ${shopCoinPulseClass}`}
          >
            <Coins className="w-4 h-4 text-amber-950 shrink-0" aria-hidden="true" />
            <span>{coins} {coinsShort}</span>
          </div>
        </div>

        {/* Barra de utilidades compacta (Táctica, Refrescar, Saltar) */}
        <div className="px-2.5 pb-1.5 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {onMoveSquadCard && (
            <button
              type="button"
              onClick={() => setShowTacticsModal(true)}
              className="arcade-btn-slate min-h-[40px] inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-bold rounded-lg shrink-0 cursor-pointer"
            >
              <Users className="w-3.5 h-3.5 text-[#34d399]" aria-hidden="true" />
              {t.tacticsShort(run.formation)}
            </button>
          )}

          <button
            type="button"
            disabled={isRerollDisabled || coins < shop.rerollCost}
            onClick={() => {
              playShopCoinFx(soundEnabled);
              onRerollShop();
            }}
            className="arcade-btn-slate min-h-[40px] inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-bold rounded-lg disabled:opacity-40 disabled:pointer-events-none shrink-0 cursor-pointer"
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
              className="arcade-btn-slate min-h-[40px] inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-bold rounded-lg shrink-0 cursor-pointer"
            >
              <FastForward className="w-3.5 h-3.5 text-[#ffd700]" aria-hidden="true" />
              {t.skipShort}
            </button>
          )}
        </div>
      </div>

      {/* Barra fija de categorías con scroll horizontal */}
      <nav
        aria-label={tr('shop.categoriesAria')}
        className="shrink-0 px-2 py-1.5 border-b border-white/15 bg-black/25 flex items-center gap-1.5 overflow-x-auto no-scrollbar"
      >
        {shopTabs.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              data-tutorial={
                tab.id === 'perk'
                  ? 'shop-talents'
                  : tab.id === 'training'
                  ? 'shop-training'
                  : undefined
              }
              onClick={() => setActiveTab(tab.id)}
              aria-pressed={isActive}
              className={`min-h-[40px] px-2.5 py-1.5 rounded-lg border text-xs font-bold whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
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
          <div data-tutorial="shop-offers" className="grid grid-cols-2 md:grid-cols-3 gap-2">
            {effectiveShopCards.map((offer, idx) => {
              const hasMatchingPosition =
                getEligibleSquadIndicesForPosition(squad, offer.card.position).length > 0;
              const pos = POSITION_BANNER[offer.card.position];
              const effectivePrice = getShopCardEffectivePrice(offer, activePerks);
              const isDiscounted = effectivePrice < offer.price;
              const canBuy = !offer.sold && coins >= effectivePrice && hasMatchingPosition;
              const { editionLabel, filteredTags } = getCardDisplayMeta(offer.card, activeLang);
              return (
                <div
                  key={offer.offerId}
                  role={offer.sold ? undefined : 'button'}
                  tabIndex={offer.sold ? undefined : 0}
                  aria-disabled={offer.sold || undefined}
                  onClick={
                    offer.sold
                      ? undefined
                      : () =>
                          setInspectedItem({ kind: 'card', offerId: offer.offerId, orderIndex: idx })
                  }
                  onKeyDown={
                    offer.sold
                      ? undefined
                      : (e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            setInspectedItem({
                              kind: 'card',
                              offerId: offer.offerId,
                              orderIndex: idx,
                            });
                          }
                        }
                  }
                  className={`p-2 rounded-xl bg-black/40 border text-left flex flex-col justify-between gap-2 transition-colors ${
                    offer.sold
                      ? 'grayscale opacity-40 pointer-events-none select-none border-white/10'
                      : `cursor-pointer ${cardRarityBorderClass(offer.rarity)}`
                  }`}
                >
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-1">
                      <span
                        className={`px-1.5 py-0.5 rounded text-[10px] font-mono-tabular font-bold ${pos.bg} ${pos.text}`}
                      >
                        {posLabel(offer.card.position)}
                      </span>
                      <span
                        className={`px-1.5 py-0.5 rounded border text-[9px] font-mono-tabular font-bold leading-tight ${
                          offer.sold
                            ? 'text-slate-400 bg-slate-800/70 border-slate-600/40'
                            : RARITY_BADGE[offer.rarity]
                        }`}
                      >
                        {offer.card.edition !== 'NORMAL'
                          ? editionLabel
                          : rarityLabel(offer.rarity)}
                      </span>
                    </div>

                    <div className="font-display text-base font-bold text-white leading-tight break-words min-h-[2.25rem]">
                      {offer.card.name}
                    </div>

                    <div className="flex items-center justify-between text-[10px] font-mono-tabular text-slate-300 bg-black/35 rounded-lg px-1.5 py-1">
                      <span>
                        {quaShort} <strong className="text-[#00f0ff]">{offer.card.attributes.calidad}</strong>
                      </span>
                      <span>
                        {phyShort} <strong>{offer.card.attributes.fisico}</strong>
                      </span>
                      <span>
                        {menShort} <strong>{offer.card.attributes.mentalidad}</strong>
                      </span>
                    </div>

                    <CardMetaLine
                      tags={filteredTags}
                      lang={activeLang}
                      isDarkSurface
                    />

                    <div className="flex items-center gap-1 text-[10px] text-slate-400">
                      <Info className="w-3 h-3 shrink-0" aria-hidden="true" />
                      <span className="truncate">{t.tapDetail}</span>
                    </div>
                  </div>

                  <div className="pt-1 border-t border-white/10 flex items-center justify-between gap-1.5">
                    <span className="inline-flex items-center gap-0.5 font-mono-tabular text-xs font-black text-[#ffd700] shrink-0">
                      <Coins className="w-3 h-3" aria-hidden="true" />
                      {isDiscounted && (
                        <span className="line-through text-slate-400 font-normal text-[10px] mr-0.5">
                          {offer.price}
                        </span>
                      )}
                      {effectivePrice}
                    </span>
                    <button
                      type="button"
                      disabled={!canBuy}
                      onClick={(e) => {
                        e.stopPropagation();
                        setPendingCardOfferId(offer.offerId);
                      }}
                      className="arcade-btn-gold px-2.5 py-1 min-h-[40px] text-[11px] font-bold rounded-lg disabled:opacity-40 disabled:pointer-events-none cursor-pointer truncate"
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
            {perkOffers.length > 0 ? (
              perkOffers.map((perkOffer) => {
                const perkText = getLocalizedPerkText(perkOffer.perk, activeLang);
                return (
                  <div
                    key={perkOffer.offerId}
                    role="button"
                    tabIndex={0}
                    onClick={() => setInspectedItem({ kind: 'perk', offerId: perkOffer.offerId })}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setInspectedItem({ kind: 'perk', offerId: perkOffer.offerId });
                      }
                    }}
                    className={`p-2.5 rounded-xl bg-black/40 border border-white/15 hover:border-[#ffd700]/60 flex flex-col justify-between gap-2 cursor-pointer ${
                      perkOffer.sold ? 'opacity-45' : ''
                    }`}
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-center gap-2 min-w-0">
                        <div className="w-10 h-10 rounded-xl bg-slate-950/90 border border-white/20 flex items-center justify-center p-1.5 shrink-0">
                          <PerkIllustration perk={perkOffer.perk} className="w-full h-full" />
                        </div>
                        <div className="font-display text-base font-bold text-white leading-tight line-clamp-2 min-w-0">
                          {perkText.name}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-1">
                        <div className="flex flex-wrap items-center gap-1">
                          <PerkArchetypeBadge perk={perkOffer.perk} lang={activeLang} size="xs" />
                          <span
                            className={`px-1.5 py-0.5 rounded border text-[9px] font-mono-tabular font-bold shrink-0 ${
                              RARITY_BADGE[perkOffer.rarity]
                            }`}
                          >
                            {rarityLabel(perkOffer.rarity)}
                          </span>
                        </div>
                        <span className="inline-flex items-center gap-0.5 font-mono-tabular text-xs font-black text-[#ffd700] whitespace-nowrap shrink-0">
                          <Coins className="w-3 h-3" aria-hidden="true" />
                          {perkOffer.price} {coinsShort}
                        </span>
                      </div>

                      <p className="text-[11px] text-slate-300 leading-snug">
                        {perkText.description}
                      </p>

                      <PerkScalingBadge
                        perk={perkOffer.perk}
                        totalRunGoals={run.totalGoalsScored}
                        lang={activeLang}
                      />
                    </div>

                    <div className="pt-1 border-t border-white/10 flex items-center justify-between gap-1.5">
                      <span className="inline-flex items-center gap-0.5 font-mono-tabular text-xs font-black text-[#ffd700] shrink-0">
                        <Coins className="w-3 h-3" aria-hidden="true" />
                        {perkOffer.price}
                      </span>
                      <button
                        type="button"
                        disabled={perkOffer.sold || coins < perkOffer.price}
                        onClick={(e) => {
                          e.stopPropagation();
                          handlePerkBuyClick(perkOffer);
                        }}
                        className="arcade-btn-emerald px-2.5 py-1 min-h-[40px] text-[11px] font-bold rounded-lg disabled:opacity-40 disabled:pointer-events-none cursor-pointer truncate"
                      >
                        {perkOffer.sold
                          ? t.equipped
                          : perks.length < maxPerkSlots
                          ? t.buyShort
                          : t.replaceShort}
                      </button>
                    </div>
                  </div>
                );
              })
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
                  disabled={isPackDisabled || shop.packBought || coins < shop.packPrice}
                  onClick={(e) => {
                    e.stopPropagation();
                    playShopCoinFx(soundEnabled);
                    onBuyBoosterPack();
                  }}
                  className="arcade-btn-gold px-2.5 py-1 min-h-[40px] text-[11px] font-bold rounded-lg disabled:opacity-40 disabled:pointer-events-none cursor-pointer truncate"
                >
                  {shop.packBought ? t.opened : t.openShort}
                </button>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'revulsivos' && (
          <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
            {revulsivos.map((rev, idx) => {
              const revText = localizeRevulsivo(rev, activeLang);
              const unowned = isRevulsivoUnowned(rev);
              return (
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
                          ? unowned
                            ? 'bg-amber-400/20 text-[#ffd700] border border-[#ffd700]/45'
                            : 'bg-amber-500/20 text-amber-300 border border-amber-400/40'
                          : 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40'
                      }`}
                    >
                      {rev.used ? (unowned ? t.buyShort : t.usedBadge) : t.readyBadge}
                    </span>
                  </div>

                  <div className="font-display text-base font-bold text-white leading-tight line-clamp-2 min-h-[2.25rem]">
                    {revText.name}
                  </div>

                  <div className="flex items-center gap-1 text-[10px] text-slate-400">
                    <Info className="w-3 h-3 shrink-0" aria-hidden="true" />
                    <span className="truncate">{t.tapDetail}</span>
                  </div>
                </div>

                <div className="pt-1 border-t border-white/10 flex items-center justify-between gap-1.5">
                  <span className="inline-flex items-center gap-0.5 font-mono-tabular text-xs font-black text-[#ffd700] shrink-0">
                    <Coins className="w-3 h-3" aria-hidden="true" />
                    {revulsivoCost}
                  </span>
                  <button
                    type="button"
                    disabled={isRevulsivosDisabled || !rev.used || coins < revulsivoCost}
                    onClick={(e) => {
                      e.stopPropagation();
                      playShopCoinFx(soundEnabled);
                      onRestockRevulsivo(idx);
                    }}
                    className="arcade-btn-slate px-2 py-1 min-h-[40px] text-[11px] font-bold rounded-lg disabled:opacity-40 disabled:pointer-events-none cursor-pointer truncate"
                  >
                    {rev.used ? (unowned ? t.buyShort : t.restockShort) : t.readyBadge}
                  </button>
                </div>
              </div>
              );
            })}
          </div>
        )}

        {activeTab === 'training' && (
          <div className="space-y-1.5">
            <div className="flex items-center gap-1.5 text-[10.5px] font-semibold text-emerald-200/85 px-0.5">
              <TrendingUp className="w-3.5 h-3.5 text-[#34d399] shrink-0" aria-hidden="true" />
              <span className="leading-snug">{t.trainingHint}</span>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-3 gap-1.5">
              {squad.map((card, idx) => {
                const cost = getCardLevelUpCost(card, shopMutatorRules);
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
                          {posLabel(card.position)}
                        </span>
                        <span className="text-[10px] font-mono-tabular text-slate-300 truncate">
                          {quaShort} <strong className="text-[#00f0ff]">{card.attributes.calidad}</strong> · {phyShort}{' '}
                          <strong className={card.attributes.fisico < 60 ? 'text-amber-300' : ''}>
                            {card.attributes.fisico}
                          </strong>
                        </span>
                      </div>
                      <div className="text-xs font-bold text-white leading-tight break-words">{card.name}</div>
                    </div>

                    <div className="pt-1 border-t border-white/10 flex items-center justify-between gap-1">
                      <span className="inline-flex items-center gap-0.5 font-mono-tabular text-[11px] font-black text-[#ffd700] shrink-0">
                        <Coins className="w-3 h-3" aria-hidden="true" />
                        {maxed ? '—' : cost}
                      </span>
                      <button
                        type="button"
                        disabled={isTrainingDisabled || maxed || coins < cost}
                        onClick={(e) => {
                          e.stopPropagation();
                          playShopCoinFx(soundEnabled);
                          onLevelUpCard(idx);
                        }}
                        className="arcade-btn-emerald px-2 py-1 min-h-[40px] text-[10px] font-bold rounded-lg disabled:opacity-40 disabled:pointer-events-none cursor-pointer shrink-0"
                      >
                        {maxed ? t.maxed : isTrainingUsed ? tr('shop.trainingUsed') : t.levelUpShort}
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
          data-tutorial="shop-next"
          onClick={onProceedToNextMatch}
          className="arcade-btn-emerald w-full min-h-[44px] py-2 px-4 text-sm font-bold rounded-xl flex items-center justify-center gap-2 transition-colors cursor-pointer"
        >
          <span>{t.nextMatchBtn}</span>
          <ArrowRight className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>
    </section>
  );

  const renderMobileLandscapeShop = () => (
    <section
      aria-label={t.shopTitle}
      className="flex-1 min-h-0 flex flex-col dugout-shelf border-2 border-[#ffd700]/45 rounded-2xl overflow-hidden"
    >
      {/* Cabecera compacta en una fila con utilidades y CTA principal siempre visible */}
      <div className="shrink-0 bg-black/45 border-b border-white/15 px-2 py-1 flex items-center justify-between gap-1.5 min-w-0">
        <div className="flex-1 flex items-center gap-1.5 min-w-0">
          <div className="w-7 h-7 rounded-lg bg-gradient-to-b from-[#fde047] to-[#eab308] text-slate-950 flex items-center justify-center shadow-[0_2px_8px_rgba(250,204,21,0.35)] shrink-0">
            <ShoppingBag className="w-4 h-4" aria-hidden="true" />
          </div>
          <div className="min-w-0 flex-1">
            <h2 className="font-display text-sm min-[740px]:text-base font-bold text-white leading-none truncate">
              {t.shopTitle}
            </h2>
            <p className="text-[10.5px] min-[740px]:text-[11px] text-emerald-200/85 font-mono-tabular leading-tight truncate">
              {t.interestShort(interestPreview)}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1 min-[740px]:gap-1.5 shrink-0">
          <div
            aria-label={`${coins} ${coinsShort}`}
            className={`gpu-layer px-3 py-1 min-h-[38px] rounded-xl bg-gradient-to-b from-[#fef08a] via-[#facc15] to-[#eab308] text-slate-950 border-2 border-[#fffbeb]/85 shadow-[0_3px_12px_rgba(250,204,21,0.45)] font-mono-tabular text-sm font-black inline-flex items-center gap-1.5 shrink-0 transition-all ${shopCoinPulseClass}`}
          >
            <Coins className="w-4 h-4 text-amber-950 shrink-0" aria-hidden="true" />
            <span>{coins} {coinsShort}</span>
          </div>

          {onMoveSquadCard && (
            <button
              type="button"
              onClick={() => setShowTacticsModal(true)}
              aria-label={t.tacticsShort(run.formation)}
              title={t.tacticsShort(run.formation)}
              className="arcade-btn-slate min-h-[40px] inline-flex items-center gap-1 px-2 min-[740px]:px-2.5 py-1 text-[11px] font-bold rounded-xl whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Users className="w-3.5 h-3.5 text-[#34d399]" aria-hidden="true" />
              <span>{t.tacticsCompact}</span>
              <span className="hidden min-[780px]:inline font-mono-tabular text-[#00f0ff]">({run.formation})</span>
            </button>
          )}

          <button
            type="button"
            disabled={isRerollDisabled || coins < shop.rerollCost}
            onClick={() => {
              playShopCoinFx(soundEnabled);
              onRerollShop();
            }}
            className="arcade-btn-slate min-h-[40px] inline-flex items-center gap-1 px-2 min-[740px]:px-2.5 py-1 text-[11px] font-bold rounded-xl disabled:opacity-40 disabled:pointer-events-none whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5 text-[#00f0ff]" aria-hidden="true" />
            <span className="font-mono-tabular">{t.rerollShort(shop.rerollCost)}</span>
          </button>

          {skipAllowed && (
            <button
              type="button"
              onClick={() => {
                setPickingFoilTarget(false);
                setPendingFoilOverwriteIdx(null);
                setShowSkipModal(true);
              }}
              className="arcade-btn-slate min-h-[40px] inline-flex items-center gap-1 px-2 min-[740px]:px-2.5 py-1 text-[11px] font-bold rounded-xl whitespace-nowrap shrink-0 cursor-pointer"
            >
              <FastForward className="w-3.5 h-3.5 text-[#ffd700]" aria-hidden="true" />
              <span>{t.skipShort}</span>
            </button>
          )}

          <button
            type="button"
            data-tutorial="shop-next"
            onClick={onProceedToNextMatch}
            className="arcade-btn-emerald min-h-[40px] inline-flex items-center gap-1 px-2.5 min-[740px]:px-3 py-1 text-[11px] min-[740px]:text-xs font-bold rounded-xl whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>{t.nextMatchBtn}</span>
            <ArrowRight className="w-3.5 h-3.5 min-[740px]:w-4 min-[740px]:h-4 shrink-0" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Contenido en 2 columnas independientes con scroll vertical interno */}
      <div className="flex-1 min-h-0 grid grid-cols-[minmax(0,54fr)_minmax(0,46fr)] overflow-hidden">
        {/* Columna Izquierda: Cromos en Mercado + Talento + Sobre */}
        <div className="min-h-0 overflow-y-auto overscroll-contain p-2 space-y-2 border-r border-white/15">
          {/* Cromos */}
          <div data-tutorial="shop-offers" className="space-y-1">
            <h3 className="text-[11px] font-bold uppercase tracking-wider text-emerald-200 px-0.5">
              {t.tabs.cards}
            </h3>
            <div className="grid grid-cols-2 gap-1.5">
              {effectiveShopCards.map((offer, idx) => {
                const hasMatchingPosition =
                  getEligibleSquadIndicesForPosition(squad, offer.card.position).length > 0;
                const pos = POSITION_BANNER[offer.card.position];
                const effectivePrice = getShopCardEffectivePrice(offer, activePerks);
                const isDiscounted = effectivePrice < offer.price;
                const canBuy = !offer.sold && coins >= effectivePrice && hasMatchingPosition;
                const { editionLabel, filteredTags } = getCardDisplayMeta(offer.card, activeLang);
                const fallbackEffect =
                  filteredTags.length === 0
                    ? EDITION_META_I18N[activeLang][offer.card.edition].effect
                    : null;

                return (
                  <div
                    key={offer.offerId}
                    role={offer.sold ? undefined : 'button'}
                    tabIndex={offer.sold ? undefined : 0}
                    aria-disabled={offer.sold || undefined}
                    onClick={
                      offer.sold
                        ? undefined
                        : () =>
                            setInspectedItem({ kind: 'card', offerId: offer.offerId, orderIndex: idx })
                    }
                    onKeyDown={
                      offer.sold
                        ? undefined
                        : (e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              setInspectedItem({
                                kind: 'card',
                                offerId: offer.offerId,
                                orderIndex: idx,
                              });
                            }
                          }
                    }
                    className={`p-2 rounded-xl bg-black/40 border text-left flex flex-col justify-between gap-1.5 transition-colors min-w-0 ${
                      offer.sold
                        ? 'grayscale opacity-40 pointer-events-none select-none border-white/10'
                        : `cursor-pointer ${cardRarityBorderClass(offer.rarity)}`
                    }`}
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center justify-between gap-1 min-w-0">
                        <span
                          className={`px-1.5 py-0.5 rounded text-[11px] font-mono-tabular font-bold shrink-0 leading-none ${pos.bg} ${pos.text}`}
                        >
                          {posLabel(offer.card.position)}
                        </span>
                        <span
                          className={`px-1.5 py-0.5 rounded border text-[10px] font-mono-tabular font-bold leading-tight ${
                            offer.sold
                              ? 'text-slate-400 bg-slate-800/70 border-slate-600/40'
                              : RARITY_BADGE[offer.rarity]
                          }`}
                        >
                          {editionLabel ? editionLabel : rarityLabel(offer.rarity)}
                        </span>
                      </div>

                      <div className="font-display text-sm font-bold text-white leading-tight break-words">
                        {offer.card.name}
                      </div>

                      <div className="flex items-center justify-between text-[11px] font-mono-tabular text-slate-300 bg-black/35 rounded-lg px-1.5 py-0.5">
                        <span>
                          {tr('arena.statC')} <strong className="text-[#00f0ff]">{offer.card.attributes.calidad}</strong>
                        </span>
                        <span>
                          {tr('arena.statF')} <strong>{offer.card.attributes.fisico}</strong>
                        </span>
                        <span>
                          {tr('arena.statM')} <strong>{offer.card.attributes.mentalidad}</strong>
                        </span>
                      </div>

                      {fallbackEffect ? (
                        <div className="text-[11px] leading-snug break-words text-emerald-200/85">
                          {fallbackEffect}
                        </div>
                      ) : (
                        <CardMetaLine
                          tags={filteredTags}
                          lang={activeLang}
                          isDarkSurface
                        />
                      )}
                    </div>

                    <div className="pt-1 border-t border-white/10 flex items-center justify-between gap-1.5">
                      {offer.sold ? (
                        <span className="w-full text-center min-h-[40px] inline-flex items-center justify-center rounded-lg bg-slate-800/80 border border-slate-600/40 text-[11px] font-mono-tabular font-black text-slate-300">
                          {t.signed}
                        </span>
                      ) : (
                        <>
                          <span className="inline-flex items-center gap-0.5 font-mono-tabular text-xs font-black text-[#ffd700] shrink-0">
                            <Coins className="w-3.5 h-3.5" aria-hidden="true" />
                            {isDiscounted && (
                              <span className="line-through text-slate-400 font-normal text-[10px] mr-0.5">
                                {offer.price}
                              </span>
                            )}
                            {effectivePrice}
                          </span>
                          <button
                            type="button"
                            disabled={!canBuy}
                            onClick={(e) => {
                              e.stopPropagation();
                              setPendingCardOfferId(offer.offerId);
                            }}
                            className="arcade-btn-gold px-2.5 min-h-[40px] text-[11px] font-bold rounded-lg disabled:opacity-40 disabled:pointer-events-none cursor-pointer truncate"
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

          {/* Talentos + Sobre */}
          <div data-tutorial="shop-talents" className="grid grid-cols-1 gap-1.5">
            {perkOffers.map((perkOffer) => {
              const perkText = getLocalizedPerkText(perkOffer.perk, activeLang);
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
                  onClick={() => setInspectedItem({ kind: 'perk', offerId: perkOffer.offerId })}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setInspectedItem({ kind: 'perk', offerId: perkOffer.offerId });
                    }
                  }}
                  className={`w-full px-2.5 py-2 rounded-xl bg-black/40 border flex items-center gap-2 cursor-pointer transition-colors ${
                    perkOffer.sold
                      ? 'opacity-50 border-white/10'
                      : 'border-white/15 hover:border-[#ffd700]/60'
                  }`}
                >
                  <div className="w-10 h-10 rounded-xl bg-slate-950/90 border border-white/20 flex items-center justify-center p-1.5 shrink-0">
                    <PerkIllustration perk={perkOffer.perk} className="w-full h-full" />
                  </div>

                  <div className="flex-1 min-w-0 space-y-0.5">
                    <div className="font-display text-sm font-bold text-white leading-tight break-words">
                      {perkText.name}
                    </div>
                    <div className="flex flex-wrap items-center gap-1 min-w-0">
                      <PerkArchetypeBadge perk={perkOffer.perk} lang={activeLang} size="xs" />
                      <span className={`text-[11px] font-mono-tabular font-bold shrink-0 ${rarityTextClass}`}>
                        {rarityLabel(perkOffer.rarity)}
                      </span>
                      <span className="inline-flex items-center gap-0.5 text-[11px] font-mono-tabular font-bold text-[#ffd700] whitespace-nowrap shrink-0">
                        <Coins className="w-3 h-3" aria-hidden="true" />
                        {perkOffer.price} {coinsShort}
                      </span>
                      <PerkScalingBadge
                        perk={perkOffer.perk}
                        totalRunGoals={run.totalGoalsScored}
                        lang={activeLang}
                        compact
                      />
                    </div>
                    <p className="text-[11px] text-slate-300 leading-snug break-words">
                      {perkText.description}
                    </p>
                  </div>

                  <div className="shrink-0 flex items-center gap-1.5">
                    {perkOffer.sold ? (
                      <span className="px-2.5 min-h-[40px] inline-flex items-center rounded-lg bg-emerald-950/60 border border-emerald-500/35 text-[11px] font-mono-tabular font-black text-emerald-300">
                        {t.equipped}
                      </span>
                    ) : (
                      <button
                        type="button"
                        disabled={coins < perkOffer.price}
                        onClick={(e) => {
                          e.stopPropagation();
                          handlePerkBuyClick(perkOffer);
                        }}
                        className="arcade-btn-emerald px-2.5 min-h-[40px] text-[11px] font-bold rounded-lg disabled:opacity-40 disabled:pointer-events-none cursor-pointer whitespace-nowrap inline-flex items-center gap-1"
                      >
                        <span>{perks.length < maxPerkSlots ? t.buyShort : t.replaceShort}</span>
                        <span className="font-mono-tabular text-[#ffd700]">({perkOffer.price})</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}

            {/* Sobre */}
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
              className={`w-full px-2.5 py-2 rounded-xl bg-gradient-to-r from-[#1e1b4b]/90 to-[#0f172a] border border-[#00f0ff]/60 flex items-center gap-2 cursor-pointer transition-colors ${
                shop.packBought ? 'opacity-50' : ''
              }`}
            >
              <div className="w-10 h-10 rounded-xl bg-[#00f0ff]/20 border border-[#00f0ff]/50 flex items-center justify-center text-[#00f0ff] shrink-0">
                <PackageOpen className="w-5 h-5" aria-hidden="true" />
              </div>

              <div className="flex-1 min-w-0">
                <div className="font-display text-sm font-bold text-white leading-tight break-words">
                  {t.packTitle}
                </div>
                <p className="text-[11px] text-slate-300 leading-snug break-words mt-0.5">
                  {t.packShortDesc}
                </p>
              </div>

              <div className="shrink-0">
                {shop.packBought ? (
                  <span className="px-2.5 min-h-[40px] inline-flex items-center rounded-lg bg-sky-950/60 border border-sky-400/35 text-[11px] font-mono-tabular font-black text-sky-200">
                    {t.opened}
                  </span>
                ) : (
                  <button
                    type="button"
                    disabled={isPackDisabled || coins < shop.packPrice}
                    onClick={(e) => {
                      e.stopPropagation();
                      playShopCoinFx(soundEnabled);
                      onBuyBoosterPack();
                    }}
                    className="arcade-btn-gold px-2.5 min-h-[40px] text-[11px] font-bold rounded-lg disabled:opacity-40 disabled:pointer-events-none cursor-pointer whitespace-nowrap inline-flex items-center gap-1"
                  >
                    <span>{t.openShort}</span>
                    <span className="font-mono-tabular">({shop.packPrice})</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Columna Derecha: Revulsivos + Entrenamiento (+5 CAL) */}
        <div data-tutorial="shop-training" className="min-h-0 overflow-y-auto overscroll-contain p-2 space-y-2">
          {/* Revulsivos */}
          <div className="space-y-1">
            <h3 className="text-[11px] font-bold uppercase tracking-wider text-emerald-200 px-0.5 flex items-center gap-1">
              <Zap className="w-3.5 h-3.5 text-[#ffd700]" aria-hidden="true" />
              <span>{t.revulsivosSection}</span>
            </h3>
            <div className="space-y-1.5">
              {revulsivos.map((rev, idx) => {
                const revText = localizeRevulsivo(rev, activeLang);
                const unowned = isRevulsivoUnowned(rev);
                return (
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
                  className="w-full px-2.5 py-1.5 rounded-xl bg-black/40 border border-white/15 hover:border-[#ffd700]/60 flex items-center gap-2 cursor-pointer transition-colors"
                >
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-1 min-w-0">
                      <span className="font-display text-sm font-bold text-white leading-tight break-words">
                        {revText.name}
                      </span>
                      <span
                        className={`text-[11px] font-mono-tabular font-bold shrink-0 ${
                          rev.used
                            ? unowned
                              ? 'text-[#ffd700]'
                              : 'text-amber-300'
                            : 'text-emerald-300'
                        }`}
                      >
                        · {rev.used ? (unowned ? t.buyShort : t.usedBadge) : t.readyBadge}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-300 leading-snug break-words">
                      {revText.description}
                    </p>
                  </div>

                  <div className="shrink-0">
                    {rev.used ? (
                      <button
                        type="button"
                        disabled={isRevulsivosDisabled || coins < revulsivoCost}
                        onClick={(e) => {
                          e.stopPropagation();
                          playShopCoinFx(soundEnabled);
                          onRestockRevulsivo(idx);
                        }}
                        className="arcade-btn-slate px-2.5 min-h-[40px] text-[11px] font-bold rounded-lg disabled:opacity-40 disabled:pointer-events-none cursor-pointer whitespace-nowrap"
                      >
                        {unowned ? t.buyShort : t.restockShort} ({revulsivoCost})
                      </button>
                    ) : (
                      <span className="px-2.5 min-h-[40px] inline-flex items-center rounded-lg bg-emerald-950/60 border border-emerald-500/35 text-[11px] font-mono-tabular font-black text-emerald-300">
                        {t.readyBadge}
                      </span>
                    )}
                  </div>
                </div>
                );
              })}
            </div>
          </div>

          {/* Entrenamiento (+5 CAL) */}
          <div className="space-y-1">
            <div className="flex items-center justify-between gap-2 px-0.5">
              <h3 className="text-[11px] font-bold uppercase tracking-wider text-emerald-200 flex items-center gap-1">
                <TrendingUp className="w-3.5 h-3.5 text-[#34d399]" aria-hidden="true" />
                <span>{t.trainingSection}</span>
              </h3>
              <span className="text-[11px] font-mono-tabular text-slate-300/85">
                {t.trainingShortHint}
              </span>
            </div>
            <div className="space-y-1.5">
              {squad.map((card, idx) => {
                const cost = getCardLevelUpCost(card, shopMutatorRules);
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
                    className="px-2.5 py-1.5 rounded-xl bg-black/40 border border-white/12 hover:border-[#34d399]/60 flex items-center justify-between gap-2 cursor-pointer min-w-0"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span
                          className={`px-1.5 py-0.5 rounded text-[11px] font-mono-tabular font-bold shrink-0 leading-none ${pos.bg} ${pos.text}`}
                        >
                          {posLabel(card.position)}
                        </span>
                        <span className="text-xs font-bold text-white leading-tight break-words">{card.name}</span>
                      </div>
                      <div className="text-[11px] font-mono-tabular text-slate-300 mt-0.5">
                        {quaShort} <strong className="text-[#00f0ff]">{card.attributes.calidad}</strong> · {phyShort}{' '}
                        <strong className={card.attributes.fisico < 60 ? 'text-amber-300' : ''}>
                          {card.attributes.fisico}
                        </strong>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={isTrainingDisabled || maxed || coins < cost}
                      onClick={(e) => {
                        e.stopPropagation();
                        playShopCoinFx(soundEnabled);
                        onLevelUpCard(idx);
                      }}
                      className="arcade-btn-emerald px-2.5 min-h-[40px] text-[11px] font-bold rounded-lg disabled:opacity-40 disabled:pointer-events-none cursor-pointer shrink-0 whitespace-nowrap"
                    >
                      {maxed ? t.maxed : isTrainingUsed ? tr('shop.trainingUsed') : `${t.levelUpShort} (${cost})`}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  );

  const renderInspectedSheet = () => {
    if (!inspectedItem) return null;

    return createPortal(
      <div
        role="dialog"
        aria-modal="true"
        className="fixed inset-0 z-[60] bg-black/75 flex items-end mland:items-center sm:items-center justify-center p-0 mland:p-2 sm:p-4 overlay-safe-padding"
        onClick={() => setInspectedItem(null)}
      >
        <div
          className="dugout-shelf border-t-2 mland:border-2 sm:border-2 border-[#ffd700]/70 rounded-t-2xl mland:rounded-2xl sm:rounded-2xl w-full max-w-md mland:max-w-[460px] max-h-[88dvh] mland:max-h-[92dvh] flex flex-col overflow-hidden shadow-[0_-10px_30px_rgba(0,0,0,0.8)]"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="px-4 py-3 mland:py-2 border-b border-white/15 bg-black/40 flex items-center justify-between gap-2 shrink-0">
            <span className="inline-flex items-center gap-1.5 font-mono-tabular text-xs font-black text-[#ffd700]">
              <Coins className="w-4 h-4" aria-hidden="true" />
              {coins} {coinsShort}
            </span>
            <button
              type="button"
              onClick={() => setInspectedItem(null)}
              aria-label={t.closeAria}
              className="tablet-touch-target min-w-[40px] min-h-[40px] p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/15 cursor-pointer flex items-center justify-center"
            >
              <X className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>

          <div className="p-4 mland:p-3 overflow-y-auto space-y-3 pb-[max(1rem,env(safe-area-inset-bottom))] mland:pb-3">
            {inspectedItem.kind === 'card' && inspectedCardOffer && (() => {
              const hasMatchingPosition =
                getEligibleSquadIndicesForPosition(squad, inspectedCardOffer.card.position).length > 0;
              const effectivePrice = getShopCardEffectivePrice(inspectedCardOffer, activePerks);
              const isDiscounted = effectivePrice < inspectedCardOffer.price;
              return (
                <>
                  <div className="flex items-center justify-between text-xs font-mono-tabular">
                    <span className={`font-semibold ${cardRarityTextClass(inspectedCardOffer.rarity)}`}>
                      {cardRarityLabel(inspectedCardOffer.rarity)}
                    </span>
                    <span className="inline-flex items-center gap-1 text-[#ffd700] font-bold">
                      <Coins className="w-3.5 h-3.5" aria-hidden="true" />
                      {isDiscounted && (
                        <span className="line-through text-slate-400 font-normal">
                          {inspectedCardOffer.price}
                        </span>
                      )}
                      {effectivePrice} {coinsShort}
                    </span>
                  </div>
                  <div className={inspectedCardOffer.sold ? 'grayscale opacity-40 pointer-events-none select-none' : ''}>
                    <PitchCollectibleCard
                      card={inspectedCardOffer.card}
                      orderNumber={inspectedItem.orderIndex + 1}
                      isFinisher={false}
                      disabled={inspectedCardOffer.sold}
                      lang={activeLang}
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
                      coins < effectivePrice ||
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
                      : t.signFor(effectivePrice)}
                  </button>
                </>
              );
            })()}

            {inspectedItem.kind === 'perk' && inspectedPerkOffer && (() => {
              const inspectedPerkText = getLocalizedPerkText(inspectedPerkOffer.perk, activeLang);
              const scalingInfo = getScaledPerkDisplayInfo(
                inspectedPerkOffer.perk,
                run.totalGoalsScored,
                activeLang
              );
              return (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-emerald-200">
                      {t.talentLabel}
                    </span>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <PerkArchetypeBadge perk={inspectedPerkOffer.perk} lang={activeLang} size="sm" />
                      <span
                        className={`px-2 py-0.5 rounded border text-[10px] font-mono-tabular font-bold ${
                          RARITY_BADGE[inspectedPerkOffer.rarity]
                        }`}
                      >
                        {rarityLabel(inspectedPerkOffer.rarity)}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="w-14 h-14 rounded-2xl bg-slate-950/90 border border-white/20 flex items-center justify-center p-2 shrink-0">
                      <PerkIllustration perk={inspectedPerkOffer.perk} className="w-full h-full" />
                    </div>
                    <div className="font-display text-2xl font-bold text-white leading-tight">
                      {inspectedPerkText.name}
                    </div>
                  </div>
                  <p className="text-sm text-slate-200 leading-relaxed">
                    {inspectedPerkText.description}
                  </p>
                  {scalingInfo && (
                    <div className="flex items-center justify-between gap-2 text-xs font-mono-tabular bg-black/45 px-3.5 py-2.5 rounded-xl border border-[#ffd700]/35">
                      <span className="text-slate-300">
                        {t.currentValueLabel}:{' '}
                        <strong className={scalingInfo.colorClass}>
                          {scalingInfo.currentValueLabel}
                        </strong>
                      </span>
                      <span className="text-slate-400">
                        {scalingInfo.progressLabel}
                      </span>
                    </div>
                  )}
                  <button
                    type="button"
                    disabled={inspectedPerkOffer.sold || coins < inspectedPerkOffer.price}
                    onClick={() => {
                      setInspectedItem(null);
                      handlePerkBuyClick(inspectedPerkOffer);
                    }}
                    className="arcade-btn-emerald w-full min-h-[44px] py-2.5 px-4 text-xs font-bold rounded-xl disabled:opacity-40 disabled:pointer-events-none cursor-pointer"
                  >
                    {inspectedPerkOffer.sold
                      ? t.equipped
                      : perks.length < maxPerkSlots
                      ? t.buyFor(inspectedPerkOffer.price)
                      : t.buyAndReplaceFor(inspectedPerkOffer.price)}
                  </button>
                </>
              );
            })()}

            {inspectedItem.kind === 'equippedPerk' && (() => {
              const equippedPerks = perks.slice(0, maxPerkSlots);
              const perk = equippedPerks[inspectedItem.idx];
              if (!perk) return null;
              const perkText = getLocalizedPerkText(perk, activeLang);
              const perkRarity = perk.rarity ?? 'COMUN';
              const scalingInfo = getScaledPerkDisplayInfo(perk, run.totalGoalsScored, activeLang);
              const sellPrice = getPerkSellPrice(perk);
              const buyPrice = getPerkPurchasePrice(perk);
              return (
                <>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-12 h-12 rounded-xl bg-slate-950/90 border border-white/20 flex items-center justify-center p-1.5 shrink-0">
                        <PerkIllustration perk={perk} className="w-full h-full" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <PerkArchetypeBadge perk={perk} lang={activeLang} size="sm" />
                          <span
                            className={`px-2 py-0.5 rounded border text-[10px] font-mono-tabular font-bold uppercase ${
                              RARITY_BADGE[perkRarity]
                            }`}
                          >
                            {rarityLabel(perkRarity)}
                          </span>
                          <span className="text-[11px] font-mono-tabular text-slate-400">
                            {t.slotLabel(inspectedItem.idx)}
                          </span>
                        </div>
                        <div className="font-display text-xl font-bold text-white leading-tight mt-0.5">
                          {perkText.name}
                        </div>
                      </div>
                    </div>
                  </div>

                  <p className="text-sm text-slate-200 leading-relaxed bg-black/35 border border-white/10 rounded-xl p-3">
                    {perkText.description}
                  </p>

                  {scalingInfo && (
                    <div className="flex items-center justify-between gap-2 text-xs font-mono-tabular bg-black/45 px-3 py-2 rounded-xl border border-[#ffd700]/35">
                      <span className="text-slate-300">
                        {t.currentValueLabel}:{' '}
                        <strong className={scalingInfo.colorClass}>
                          {scalingInfo.currentValueLabel}
                        </strong>
                      </span>
                      <span className="text-slate-400">{scalingInfo.progressLabel}</span>
                    </div>
                  )}

                  <div className="flex items-center justify-between gap-2 text-xs font-mono-tabular text-slate-300 bg-black/25 px-3 py-2 rounded-xl border border-white/10">
                    <span>
                      {t.shopCostLabel}: <strong className="text-white">{buyPrice} {coinsShort}</strong>
                    </span>
                    <span>
                      {t.sellValueLabel}: <strong className="text-[#ffd700]">+{sellPrice} {coinsShort}</strong>
                    </span>
                  </div>

                  {onMovePerk && equippedPerks.length > 1 && (
                    <div className="flex items-center justify-between gap-2 pt-1 border-t border-white/10 text-xs">
                      <span className="text-slate-400 font-mono-tabular">{t.tabs.perk}:</span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={inspectedItem.idx === 0}
                          onClick={() => {
                            const nextIdx = inspectedItem.idx - 1;
                            onMovePerk(inspectedItem.idx, nextIdx);
                            setInspectedItem({ kind: 'equippedPerk', idx: nextIdx });
                          }}
                          aria-label={t.moveLeftAria(perkText.name)}
                          className="tablet-touch-target min-w-[40px] min-h-[40px] px-2.5 py-1.5 rounded-lg bg-white/10 text-slate-200 hover:text-white disabled:opacity-30 cursor-pointer inline-flex items-center justify-center gap-1 font-bold"
                        >
                          <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          disabled={inspectedItem.idx >= equippedPerks.length - 1}
                          onClick={() => {
                            const nextIdx = inspectedItem.idx + 1;
                            onMovePerk(inspectedItem.idx, nextIdx);
                            setInspectedItem({ kind: 'equippedPerk', idx: nextIdx });
                          }}
                          aria-label={t.moveRightAria(perkText.name)}
                          className="tablet-touch-target min-w-[40px] min-h-[40px] px-2.5 py-1.5 rounded-lg bg-white/10 text-slate-200 hover:text-white disabled:opacity-30 cursor-pointer inline-flex items-center justify-center gap-1 font-bold"
                        >
                          <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  )}

                  {onSellPerk && (
                    <button
                      type="button"
                      onClick={() => {
                        const idxToSell = inspectedItem.idx;
                        setInspectedItem(null);
                        onSellPerk(idxToSell);
                      }}
                      className="arcade-btn-gold w-full min-h-[44px] py-2.5 px-4 text-xs font-extrabold rounded-xl inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Coins className="w-4 h-4" aria-hidden="true" />
                      {t.sellFor(sellPrice)}
                    </button>
                  )}
                </>
              );
            })()}

            {inspectedItem.kind === 'pack' && (
              <>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-[#00f0ff]">
                    {t.packLabel}
                  </span>
                  <span className="inline-flex items-center gap-1 font-mono-tabular text-xs font-bold text-[#ffd700]">
                    <Coins className="w-3.5 h-3.5" aria-hidden="true" />
                    {shop.packPrice} {coinsShort}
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
                  disabled={isPackDisabled || shop.packBought || coins < shop.packPrice}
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
              const currentRevText = localizeRevulsivo(currentRev, activeLang);
              return (
                <>
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-emerald-200">
                      <Zap className="w-4 h-4 text-[#ffd700]" aria-hidden="true" />
                      {t.revulsivoLabel}
                    </span>
                    <span className="inline-flex items-center gap-1 font-mono-tabular text-xs font-bold text-[#ffd700]">
                      <Coins className="w-3.5 h-3.5" aria-hidden="true" />
                      {revulsivoCost} {coinsShort}
                    </span>
                  </div>
                  <div className="font-display text-2xl font-bold text-white leading-tight">
                    {currentRevText.name}
                  </div>
                  <p className="text-sm text-slate-200 leading-relaxed">
                    {currentRevText.description}
                  </p>
                  <button
                    type="button"
                    disabled={isRevulsivosDisabled || !currentRev.used || coins < revulsivoCost}
                    onClick={() => {
                      playShopCoinFx(soundEnabled);
                      onRestockRevulsivo(inspectedItem.idx);
                      setInspectedItem(null);
                    }}
                    className="arcade-btn-slate w-full min-h-[44px] py-2.5 px-4 text-xs font-bold rounded-xl disabled:opacity-40 disabled:pointer-events-none cursor-pointer"
                  >
                    {currentRev.used
                      ? isRevulsivoUnowned(currentRev)
                        ? t.buyFor(revulsivoCost)
                        : t.restockFor(revulsivoCost)
                      : t.readyBadge}
                  </button>
                </>
              );
            })()}

            {inspectedItem.kind === 'training' && (() => {
              const currentCard = squad[inspectedItem.idx] ?? inspectedItem.card;
              const cost = getCardLevelUpCost(currentCard, shopMutatorRules);
              const maxed = currentCard.attributes.calidad >= 99;
              return (
                <>
                  <PitchCollectibleCard
                    card={currentCard}
                    orderNumber={inspectedItem.idx + 1}
                    isFinisher={false}
                    lang={activeLang}
                  />
                  <button
                    type="button"
                    disabled={isTrainingDisabled || maxed || coins < cost}
                    onClick={() => {
                      playShopCoinFx(soundEnabled);
                      onLevelUpCard(inspectedItem.idx);
                    }}
                    className="arcade-btn-emerald w-full min-h-[44px] py-2.5 px-4 text-xs font-bold rounded-xl disabled:opacity-40 disabled:pointer-events-none cursor-pointer"
                  >
                    {maxed ? t.maxed : isTrainingUsed ? tr('shop.trainingUsed') : t.levelUpFor(cost)}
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
    <div className="flex-1 min-h-0 flex flex-col">
      {isMobileLandscape ? (
        renderMobileLandscapeShop()
      ) : (
        <>
          {renderMobilePortraitShop()}
          {renderTabletShop()}

          {/* Tienda del Míster (PC y Tablet Horizontal >= 1024px: 100dvh sin scroll de página) */}
          <section
            aria-label={t.shopTitle}
            className="hidden pc:flex pc:flex-col pc:flex-1 pc:min-h-0 dugout-shelf border-2 border-[#ffd700]/45 rounded-2xl overflow-hidden pc-scroll-pane-fallback"
          >
        {/* Cabecera compacta */}
        <div className="shrink-0 px-4 py-2 border-b border-white/15 bg-black/35 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-b from-[#fde047] to-[#eab308] text-slate-950 flex items-center justify-center shadow-[0_4px_14px_rgba(250,204,21,0.4)] shrink-0">
              <ShoppingBag className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-xl xl:text-2xl font-bold text-white leading-none">
                {t.shopTitle}
              </h2>
              <p className="text-[11px] xl:text-xs text-emerald-200/85 mt-0.5 font-mono-tabular leading-snug">
                {tr('shop.walletSummary', { coins, interest: interestPreview })}
              </p>
            </div>
            <div
              aria-label={`${coins} ${coinsShort}`}
              className={`gpu-layer px-3.5 py-1.5 rounded-xl bg-gradient-to-b from-[#fef08a] via-[#facc15] to-[#eab308] border-2 border-[#fffbeb]/85 text-slate-950 shadow-[0_3px_14px_rgba(250,204,21,0.45)] font-mono-tabular text-base xl:text-lg font-black inline-flex items-center gap-1.5 shrink-0 transition-all ${shopCoinPulseClass}`}
            >
              <Coins className="w-5 h-5 text-amber-950 shrink-0" aria-hidden="true" />
              <span>{coins} {coinsShort}</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {onMoveSquadCard && (
              <button
                type="button"
                onClick={() => setShowTacticsModal(true)}
                className="tablet-touch-target arcade-btn-slate inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-xl transition-colors cursor-pointer"
              >
                <Users className="w-4 h-4 text-[#34d399]" aria-hidden="true" />
                {tr('shop.tacticsFull', { formation: run.formation })}
              </button>
            )}

            <button
              type="button"
              disabled={isRerollDisabled || coins < shop.rerollCost}
              onClick={() => {
                playShopCoinFx(soundEnabled);
                onRerollShop();
              }}
              className="tablet-touch-target arcade-btn-slate inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-xl disabled:opacity-40 disabled:pointer-events-none transition-colors cursor-pointer"
            >
              <RefreshCw className="w-4 h-4 text-[#00f0ff]" aria-hidden="true" />
              {tr('shop.rerollFull', { cost: shop.rerollCost })}
            </button>

            {skipAllowed && (
              <button
                type="button"
                onClick={() => {
                  setPickingFoilTarget(false);
                  setShowSkipModal(true);
                }}
                className="tablet-touch-target arcade-btn-slate inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-xl transition-colors cursor-pointer"
              >
                <FastForward className="w-4 h-4 text-[#ffd700]" aria-hidden="true" />
                {tr('shop.skipFull')}
              </button>
            )}

            <button
              type="button"
              data-tutorial="shop-next"
              onClick={onProceedToNextMatch}
              className="tablet-touch-target arcade-btn-emerald inline-flex items-center gap-1.5 px-4 py-1.5 text-xs xl:text-sm font-bold rounded-xl transition-colors cursor-pointer"
            >
              {t.nextMatchBtn}
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Cuadrícula unificada en 12 columnas dentro de 100dvh */}
        <div className="flex-1 min-h-0 p-2.5 xl:p-3.5 grid grid-cols-12 gap-2.5 xl:gap-3.5 overflow-hidden pc-scroll-pane-fallback">
          {/* Columna Izquierda (5 cols): 2 Cromos + Reponer Revulsivos */}
          <div className="col-span-5 flex flex-col min-h-0 gap-2.5 overflow-y-auto no-scrollbar pr-0.5 pc-scroll-pane-fallback">
            <div data-tutorial="shop-offers" className="space-y-1.5 shrink-0">
              <h3 className="text-[11px] font-bold uppercase tracking-wider text-emerald-200 flex items-center justify-between gap-2">
                <span>{tr('shop.cardsMarketHeading')}</span>
                <span className="text-[10px] font-normal text-slate-300/80 normal-case">
                  {tr('shop.clickCardDetail')}
                </span>
              </h3>
              <div className="grid grid-cols-2 gap-2.5">
                {effectiveShopCards.map((offer, idx) => {
                  const hasMatchingPosition =
                    getEligibleSquadIndicesForPosition(squad, offer.card.position).length > 0;
                  const effectivePrice = getShopCardEffectivePrice(offer, activePerks);
                  const isDiscounted = effectivePrice < offer.price;
                  return (
                    <div
                      key={offer.offerId}
                      className={`flex flex-col gap-1.5 min-w-0 ${
                        offer.sold ? 'grayscale opacity-40 pointer-events-none select-none' : ''
                      }`}
                    >
                      <div className="flex items-center justify-between text-[11px] font-mono-tabular px-0.5 gap-1">
                        <span
                          className={`font-semibold leading-tight ${
                            offer.sold ? 'text-slate-400' : cardRarityTextClass(offer.rarity)
                          }`}
                        >
                          {cardRarityLabel(offer.rarity)}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 font-bold shrink-0 ${
                            offer.sold ? 'text-slate-400' : 'text-[#ffd700]'
                          }`}
                        >
                          <Coins className="w-3 h-3" aria-hidden="true" />
                          {isDiscounted && (
                            <span className="line-through text-slate-400 font-normal">
                              {offer.price}
                            </span>
                          )}
                          {effectivePrice} {coinsShort}
                        </span>
                      </div>
                      <button
                        type="button"
                        disabled={offer.sold}
                        tabIndex={offer.sold ? -1 : 0}
                        onClick={() => {
                          if (!offer.sold) {
                            setInspectedItem({
                              kind: 'card',
                              offerId: offer.offerId,
                              orderIndex: idx,
                            });
                          }
                        }}
                        aria-label={tr('shop.inspectCardAria', { name: offer.card.name })}
                        className={`text-left rounded-2xl transition-opacity ${
                          offer.sold
                            ? 'cursor-default pointer-events-none'
                            : 'cursor-pointer focus-visible:outline-2 focus-visible:outline-[#ffd700] hover:ring-2 hover:ring-[#ffd700]/70'
                        }`}
                      >
                        <PitchCollectibleCard
                          card={{ ...offer.card, trait: undefined }}
                          orderNumber={idx + 1}
                          isFinisher={false}
                          disabled={offer.sold}
                          lang={activeLang}
                        />
                      </button>
                      {!offer.sold && !hasMatchingPosition && (
                        <p
                          role="status"
                          className="text-[10px] text-amber-200 bg-amber-500/15 border border-amber-400/40 rounded-lg px-2 py-1 leading-tight"
                        >
                          {tr('shop.noPosSquad', { pos: posLabel(offer.card.position) })}
                        </p>
                      )}
                      <button
                        type="button"
                        disabled={offer.sold || coins < effectivePrice || !hasMatchingPosition}
                        onClick={() => setPendingCardOfferId(offer.offerId)}
                        className="tablet-touch-target arcade-btn-gold py-1.5 px-2.5 text-xs font-bold rounded-xl disabled:opacity-40 disabled:pointer-events-none transition-colors cursor-pointer"
                      >
                        {offer.sold
                          ? t.signed
                          : !hasMatchingPosition
                          ? t.noPosShort(offer.card.position)
                          : tr('shop.signWithPrice', { price: effectivePrice })}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Banquillo de Revulsivos */}
            <div className="space-y-1.5 shrink-0">
              <h3 className="text-[11px] font-bold uppercase tracking-wider text-emerald-200 flex items-center gap-1.5">
                <Zap className="w-3.5 h-3.5 text-[#ffd700]" aria-hidden="true" />
                {allRevulsivosUnowned
                  ? tr('shop.buyRevulsivosHeading', { cost: revulsivoCost })
                  : tr('shop.restockHeading', { cost: revulsivoCost })}
              </h3>
              <div className="space-y-1.5">
                {revulsivos.map((rev, idx) => {
                  const revText = localizeRevulsivo(rev, activeLang);
                  const unowned = isRevulsivoUnowned(rev);
                  return (
                  <div
                    key={rev.id}
                    onClick={() => setInspectedItem({ kind: 'revulsivo', rev, idx })}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setInspectedItem({ kind: 'revulsivo', rev, idx });
                      }
                    }}
                    className="px-2.5 py-1.5 rounded-xl bg-black/35 border border-white/12 hover:border-[#ffd700]/55 flex items-center justify-between gap-2 cursor-pointer transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="font-display text-sm xl:text-base font-bold text-white leading-tight break-words">
                        {revText.name}
                      </div>
                      <div className="text-[11px] text-slate-300 leading-snug break-words">
                        {revText.description}
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={isRevulsivosDisabled || !rev.used || coins < revulsivoCost}
                      onClick={(e) => {
                        e.stopPropagation();
                        playShopCoinFx(soundEnabled);
                        onRestockRevulsivo(idx);
                      }}
                      className="tablet-touch-target arcade-btn-slate px-2.5 py-1.5 text-[11px] font-bold rounded-lg disabled:opacity-40 disabled:pointer-events-none shrink-0 cursor-pointer"
                    >
                      {rev.used
                        ? unowned
                          ? t.buyFor(revulsivoCost)
                          : t.restockFor(revulsivoCost)
                        : t.readyBadge}
                    </button>
                  </div>
                  );
                })}
              </div>
            </div>

            {/* Bloque compacto: Tus Talentos equipados (aprovecha el hueco bajo Reponer Revulsivos) */}
            <div className="space-y-1.5 shrink-0 p-2 rounded-2xl bg-black/25 border border-white/12">
              <div className="flex items-center justify-between gap-2 px-0.5">
                <h3 className="text-[11px] font-bold uppercase tracking-wider text-emerald-200 flex items-center gap-1.5 min-w-0">
                  <Sparkles className="w-3.5 h-3.5 text-[#ffd700] shrink-0" aria-hidden="true" />
                  <span className="truncate">{t.equippedTalentsTitle}</span>
                </h3>
                <span className="text-[10px] font-mono-tabular font-bold text-[#ffd700] shrink-0">
                  {Math.min(perks.length, maxPerkSlots)}/{maxPerkSlots}
                </span>
              </div>

              {perks.slice(0, maxPerkSlots).length > 0 ? (
                <div className="grid grid-cols-1 xl:grid-cols-2 gap-1.5">
                  {perks.slice(0, maxPerkSlots).map((perk, idx) => {
                    const perkText = getLocalizedPerkText(perk, activeLang);
                    const sellPrice = getPerkSellPrice(perk);
                    const equippedCount = Math.min(perks.length, maxPerkSlots);
                    return (
                      <div
                        key={`${perk.id}-${idx}`}
                        role="button"
                        tabIndex={0}
                        onClick={() => setInspectedItem({ kind: 'equippedPerk', idx })}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            setInspectedItem({ kind: 'equippedPerk', idx });
                          }
                        }}
                        aria-label={t.inspectTalentAria(perkText.name)}
                        className="px-2 py-1.5 rounded-xl bg-black/40 border border-white/12 hover:border-[#ffd700]/60 flex items-center justify-between gap-1.5 cursor-pointer transition-colors min-w-0"
                      >
                        <div className="flex items-center gap-1.5 min-w-0">
                          <div className="w-7 h-7 rounded-lg bg-slate-950/90 border border-white/20 flex items-center justify-center p-1 shrink-0">
                            <PerkIllustration perk={perk} className="w-full h-full" />
                          </div>
                          <div className="min-w-0 space-y-0.5">
                            <div className="text-[11px] font-bold text-white leading-tight break-normal">
                              {perkText.name}
                            </div>
                            <div className="flex flex-wrap items-center gap-1">
                              <PerkArchetypeBadge perk={perk} lang={activeLang} size="xs" />
                              <PerkScalingBadge
                                perk={perk}
                                totalRunGoals={run.totalGoalsScored}
                                lang={activeLang}
                              />
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-0.5 shrink-0">
                          {onMovePerk && equippedCount > 1 && (
                            <>
                              <button
                                type="button"
                                disabled={idx === 0}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onMovePerk(idx, idx - 1);
                                }}
                                aria-label={t.moveLeftAria(perkText.name)}
                                className="tablet-touch-target p-1 rounded bg-slate-800/90 text-slate-200 hover:text-white disabled:opacity-30 cursor-pointer flex items-center justify-center"
                              >
                                <ArrowLeft className="w-3 h-3" aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                disabled={idx >= equippedCount - 1}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onMovePerk(idx, idx + 1);
                                }}
                                aria-label={t.moveRightAria(perkText.name)}
                                className="tablet-touch-target p-1 rounded bg-slate-800/90 text-slate-200 hover:text-white disabled:opacity-30 cursor-pointer flex items-center justify-center"
                              >
                                <ArrowRight className="w-3 h-3" aria-hidden="true" />
                              </button>
                            </>
                          )}
                          {onSellPerk && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onSellPerk(idx);
                              }}
                              title={t.sellFor(sellPrice)}
                              aria-label={`${t.sellFor(sellPrice)} — ${perkText.name}`}
                              className="px-2 py-1 rounded-lg bg-amber-500/20 border border-[#ffd700]/60 text-[#ffd700] hover:bg-[#ffd700] hover:text-slate-950 hover:border-[#ffd700] text-[10px] font-mono-tabular font-extrabold cursor-pointer inline-flex items-center gap-1 transition-colors shadow-sm whitespace-nowrap"
                            >
                              <Coins className="w-3 h-3 shrink-0" aria-hidden="true" />
                              <span>{t.sellBadgeLabel(sellPrice)}</span>
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="text-[11px] text-slate-400 px-1 py-1">{t.noEquippedTalents}</p>
              )}
            </div>
          </div>

          {/* Columna Central (3 cols): 2 Talentos Tácticos + Sobre de Cromos apilados sin scroll de página */}
          <div className="col-span-3 flex flex-col min-h-0 gap-2 overflow-y-auto no-scrollbar pc-scroll-pane-fallback">
            {/* 2 Talentos Tácticos */}
            <div data-tutorial="shop-talents" className="flex flex-col gap-1.5 shrink-0">
              <div className="flex items-center justify-between gap-1.5 px-0.5">
                <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-200 truncate">
                  {t.tabs.perk}
                </span>
                <span className="text-[10px] font-mono-tabular text-slate-300/80 shrink-0">
                  {perkAvailableCount}/{perkOffers.length}
                </span>
              </div>

              {perkOffers.length > 0 ? (
                perkOffers.map((perkOffer) => {
                  const perkText = getLocalizedPerkText(perkOffer.perk, activeLang);
                  return (
                    <div
                      key={perkOffer.offerId}
                      role="button"
                      tabIndex={0}
                      onClick={() => setInspectedItem({ kind: 'perk', offerId: perkOffer.offerId })}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setInspectedItem({ kind: 'perk', offerId: perkOffer.offerId });
                        }
                      }}
                      className={`p-2.5 rounded-2xl bg-black/35 border flex flex-col justify-between gap-1.5 cursor-pointer transition-colors ${
                        perkOffer.sold
                          ? 'opacity-45 border-white/10'
                          : 'border-white/15 hover:border-[#ffd700]/60'
                      }`}
                    >
                      <div className="min-w-0 space-y-1.5">
                        <div className="flex items-center gap-2 min-w-0">
                          <div className="w-9 h-9 rounded-xl bg-slate-950/90 border border-white/20 flex items-center justify-center p-1 shrink-0 shadow-[0_4px_12px_rgba(0,0,0,0.45)]">
                            <PerkIllustration perk={perkOffer.perk} className="w-full h-full" />
                          </div>
                          <div className="font-display text-base xl:text-lg font-bold text-white leading-tight break-words min-w-0">
                            {perkText.name}
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-1.5">
                          <div className="flex flex-wrap items-center gap-1">
                            <PerkArchetypeBadge perk={perkOffer.perk} lang={activeLang} size="xs" />
                            <span
                              className={`px-1.5 py-0.5 rounded border text-[9px] font-mono-tabular font-bold shrink-0 ${
                                RARITY_BADGE[perkOffer.rarity]
                              }`}
                            >
                              {rarityLabel(perkOffer.rarity)}
                            </span>
                          </div>
                          <span className="inline-flex items-center gap-1 text-[11px] font-mono-tabular text-[#ffd700] font-bold whitespace-nowrap shrink-0">
                            <Coins className="w-3 h-3" aria-hidden="true" />
                            {perkOffer.price} {coinsShort}
                          </span>
                        </div>

                        <p className="text-[11px] xl:text-xs text-slate-300 leading-snug">
                          {perkText.description}
                        </p>

                        <PerkScalingBadge
                          perk={perkOffer.perk}
                          totalRunGoals={run.totalGoalsScored}
                          lang={activeLang}
                        />
                      </div>

                      <button
                        type="button"
                        disabled={perkOffer.sold || coins < perkOffer.price}
                        onClick={(e) => {
                          e.stopPropagation();
                          handlePerkBuyClick(perkOffer);
                        }}
                        className="tablet-touch-target arcade-btn-emerald py-1.5 px-2.5 text-xs font-bold rounded-xl disabled:opacity-40 disabled:pointer-events-none transition-colors cursor-pointer shrink-0"
                      >
                        {perkOffer.sold
                          ? t.equipped
                          : perks.length < maxPerkSlots
                          ? t.buyFor(perkOffer.price)
                          : t.buyAndReplaceFor(perkOffer.price)}
                      </button>
                    </div>
                  );
                })
              ) : (
                <div className="p-3 rounded-2xl bg-black/35 border border-white/15">
                  <p className="text-xs text-slate-400">{t.noTalents}</p>
                </div>
              )}
            </div>

            {/* Sobre de Cromos */}
            <div className="flex-1 min-h-0 flex flex-col justify-between p-2.5 rounded-2xl bg-gradient-to-b from-[#1e1b4b]/90 to-[#0f172a] border-2 border-[#00f0ff]/60">
              <div className="min-h-0">
                <div className="flex items-center justify-between gap-1.5 mb-1.5">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#00f0ff] truncate">
                    {t.packLabel}
                  </span>
                  <span className="inline-flex items-center gap-1 font-mono-tabular text-[11px] font-bold text-[#ffd700] shrink-0">
                    <Coins className="w-3 h-3" aria-hidden="true" />
                    {shop.packPrice} {coinsShort}
                  </span>
                </div>

                <div className="flex items-center gap-2 mb-1.5">
                  <div className="w-9 h-9 rounded-xl bg-[#00f0ff]/20 border border-[#00f0ff]/50 flex items-center justify-center text-[#00f0ff] shrink-0">
                    <PackageOpen className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <div className="font-display text-base xl:text-lg font-bold text-white leading-tight">
                    {t.packTitle}
                  </div>
                </div>
                <p className="text-[11px] xl:text-xs text-slate-300 leading-snug break-words">
                  {t.packDesc}
                </p>
              </div>

              <button
                type="button"
                disabled={isPackDisabled || shop.packBought || coins < shop.packPrice}
                onClick={() => {
                  playShopCoinFx(soundEnabled);
                  onBuyBoosterPack();
                }}
                className="tablet-touch-target arcade-btn-gold mt-2 py-1.5 px-3 text-xs font-bold rounded-xl disabled:opacity-40 disabled:pointer-events-none transition-colors cursor-pointer shrink-0"
              >
                {shop.packBought
                  ? tr('shop.packOpenedFull')
                  : t.openFor(shop.packPrice)}
              </button>
            </div>
          </div>

          {/* Columna Derecha (4 cols): Entrenamiento (+5 Calidad) a altura completa con scroll interno */}
          <div data-tutorial="shop-training" className="col-span-4 flex flex-col min-h-0 p-3 rounded-2xl bg-black/25 border border-white/12">
            <div className="shrink-0 mb-2 flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5">
              <h3 className="text-[11px] font-bold uppercase tracking-wider text-emerald-200 flex items-center gap-1.5 min-w-0">
                <TrendingUp className="w-3.5 h-3.5 text-[#34d399] shrink-0" aria-hidden="true" />
                <span>{tr('shop.trainingDesktopHeading')}</span>
              </h3>
              <span className="text-[10.5px] font-mono-tabular text-slate-200/90 shrink-0">
                {tr('shop.trainingDesktopHint')}
              </span>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain pr-1 space-y-1.5">
              {squad.map((card, idx) => {
                const cost = getCardLevelUpCost(card, shopMutatorRules);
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
                    className="px-2.5 py-1.5 rounded-xl bg-black/40 border border-white/12 hover:border-[#34d399]/60 flex items-center justify-between gap-2 cursor-pointer transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span
                          className={`px-1.5 py-0.5 rounded text-[9px] font-mono-tabular font-bold shrink-0 ${pos.bg} ${pos.text}`}
                        >
                          {posLabel(card.position)}
                        </span>
                        <span className="text-xs xl:text-sm font-semibold text-white leading-tight break-words">
                          {card.name}
                        </span>
                      </div>
                      <div className="text-[11px] font-mono-tabular text-slate-300 mt-0.5">
                        {quaShort} <strong className="text-[#00f0ff]">{card.attributes.calidad}</strong> · {phyShort}{' '}
                        <strong className={card.attributes.fisico < 60 ? 'text-amber-300' : ''}>
                          {card.attributes.fisico}
                        </strong>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={isTrainingDisabled || maxed || coins < cost}
                      onClick={(e) => {
                        e.stopPropagation();
                        playShopCoinFx(soundEnabled);
                        onLevelUpCard(idx);
                      }}
                      className="tablet-touch-target arcade-btn-emerald px-2.5 py-1.5 text-[11px] font-bold rounded-lg disabled:opacity-40 disabled:pointer-events-none shrink-0 cursor-pointer"
                    >
                      {maxed ? t.maxed : isTrainingUsed ? tr('shop.trainingUsed') : t.levelUpFor(cost)}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>
        </>
      )}

      {/* Modal: Sustituir Cromo al Comprar en Tienda */}
      {pendingCardOffer && (() => {
        const draftedPosition = applyDailyModifierToCard(
          pendingCardOffer.card,
          run.dailyChallenge?.modifierId ?? null,
          run.mutatorOverride ?? null
        ).position;
        const draftedPosLabel = posLabel(draftedPosition);
        return renderSquadSwapList(
          tr('shop.swapTitleBuy', { name: pendingCardOffer.card.name, pos: draftedPosLabel }),
          tr('shop.swapSubtitlePos', { pos: draftedPosLabel }),
          (squadIdx) => {
            playShopCoinFx(soundEnabled);
            onBuyCardAndReplace(pendingCardOffer.offerId, squadIdx);
            setPendingCardOfferId(null);
          },
          () => setPendingCardOfferId(null),
          draftedPosition
        );
      })()}

      {/* Modal: Sustituir Perk si los Huecos están Llenos */}
      {pendingPerkOffer && (
        <div className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-2.5 sm:p-4 overlay-safe-padding">
          <div className="dugout-shelf border-2 border-[#ffd700]/70 rounded-2xl max-w-lg w-full max-h-[92dvh] flex flex-col overflow-hidden shadow-[0_12px_28px_rgba(0,0,0,0.75)]">
            <div className="px-4 py-3 sm:px-5 sm:py-4 border-b border-white/15 bg-black/35 flex items-center justify-between gap-2 shrink-0">
              <h3 className="font-display text-xl sm:text-2xl font-bold text-white leading-tight">
                {tr('shop.perkFullTitle')}
              </h3>
              <button
                type="button"
                onClick={() => setPendingPerkOfferId(null)}
                aria-label={tr('shop.perkFullCloseAria')}
                className="tablet-touch-target min-w-[40px] min-h-[40px] p-1 text-slate-300 hover:text-white cursor-pointer shrink-0 flex items-center justify-center"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>
            <div className="p-3.5 sm:p-5 space-y-3 overflow-y-auto">
              <p className="text-xs text-slate-300">
                {tr('shop.perkFullDesc', { max: maxPerkSlots })}{' '}
                <strong className="text-[#ffd700]">
                  {getLocalizedPerkText(pendingPerkOffer.perk, activeLang).name}
                </strong>.
              </p>
              <div
                role="note"
                className="rounded-xl bg-amber-950/60 border border-amber-400/45 px-3 py-2 flex items-start gap-2 text-[11px] sm:text-xs text-amber-100 leading-snug"
              >
                <AlertTriangle className="w-4 h-4 text-[#ffd700] shrink-0 mt-0.5" aria-hidden="true" />
                <span>{tr('shop.perkFullNoRefundWarning')}</span>
              </div>
              <div className="space-y-2">
                {perks.slice(0, maxPerkSlots).map((p, idx) => {
                  const pText = getLocalizedPerkText(p, activeLang);
                  const sellPrice = getPerkSellPrice(p);
                  return (
                    <div
                      key={`${p.id}-${idx}`}
                      className="w-full p-2.5 sm:p-3 rounded-xl bg-black/40 border border-white/15 space-y-2"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-slate-950/90 border border-white/15 flex items-center justify-center p-1.5 shrink-0">
                          <PerkIllustration perk={p} className="w-full h-full" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="font-display text-base sm:text-lg font-bold text-white truncate">
                            {tr('shop.slotHeading', { num: idx + 1, name: pText.name })}
                          </div>
                          <div className="text-xs text-slate-300 leading-snug">{pText.description}</div>
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-white/10">
                        {onSellPerk && (
                          <button
                            type="button"
                            onClick={() => {
                              onSellPerk(idx);
                              setPendingPerkOfferId(null);
                            }}
                            className="tablet-touch-target arcade-btn-gold flex-1 min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                          >
                            <Coins className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            <span>{tr('shop.perkFullSellFirstBtn', { price: sellPrice })}</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            playShopCoinFx(soundEnabled);
                            onBuyPerk(pendingPerkOffer.offerId, idx);
                            setPendingPerkOfferId(null);
                          }}
                          className="tablet-touch-target arcade-btn-slate border border-white/20 flex-1 min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-bold text-slate-200 inline-flex items-center justify-center cursor-pointer whitespace-nowrap"
                        >
                          <span>{tr('shop.perkFullReplaceNoRefundBtn')}</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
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
          dailyModifierId={run.dailyChallenge?.modifierId ?? null}
          mutatorOverride={run.mutatorOverride ?? null}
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
        pendingPackCardIdx !== null && (() => {
          const draftedPosition = applyDailyModifierToCard(
            pendingPackCard,
            run.dailyChallenge?.modifierId ?? null,
            run.mutatorOverride ?? null
          ).position;
          const draftedPosLabel = posLabel(draftedPosition);
          return renderSquadSwapList(
            tr('shop.swapTitlePack', { name: pendingPackCard.name, pos: draftedPosLabel }),
            tr('shop.swapSubtitlePos', { pos: draftedPosLabel }),
            (squadIdx) => {
              onPickPackCard(pendingPackCardIdx, squadIdx);
              setPendingPackCardIdx(null);
              setRevealedPackKey(null);
            },
            () => setPendingPackCardIdx(null),
            draftedPosition
          );
        })()}

      {/* Modal: Saltar Tienda (1 de 3 Etiquetas de Recompensa) */}
      {showSkipModal && skipAllowed && !pickingFoilTarget && (
        <div className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-2.5 sm:p-4 overlay-safe-padding">
          <div className="dugout-shelf border-2 border-[#ffd700] rounded-2xl max-w-2xl w-full max-h-[92dvh] overflow-y-auto p-4 mland:p-3 sm:p-6 space-y-3.5 mland:space-y-2.5 sm:space-y-5 shadow-[0_12px_28px_rgba(0,0,0,0.75)]">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h3 className="font-display text-2xl mland:text-xl sm:text-3xl font-bold text-white leading-tight">
                  {tr('shop.skipModalTitle')}
                </h3>
                <p className="text-xs mland:text-[11px] text-slate-300 mt-1">
                  {tr('shop.skipModalDesc')}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowSkipModal(false)}
                aria-label={tr('shop.backToShop')}
                className="tablet-touch-target min-w-[40px] min-h-[40px] p-1.5 text-slate-300 hover:text-white cursor-pointer shrink-0 flex items-center justify-center"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <div className="grid grid-cols-1 mland:grid-cols-3 sm:grid-cols-3 gap-2.5 sm:gap-3.5">
              {shop.skipChoices.map((choice) => {
                const skipText = localizeSkipReward(choice, activeLang);
                return (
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
                      {skipText.title}
                    </div>
                    <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                      {skipText.description}
                    </p>
                  </div>
                  <span className="text-xs font-mono-tabular font-bold text-[#ffd700]">
                    {tr('shop.skipChooseCta')}
                  </span>
                </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Modal: Elegir Cromo para Mejora Foil / Brillante */}
      {showSkipModal &&
        skipAllowed &&
        pickingFoilTarget && (() => {
          const specialEditions = new Set(['HOLOGRAFICO', 'CANTERANO', 'MALDITO']);
          const hasEligibleFoilTarget = squad.some((c) => c.edition !== 'FOIL');
          const pendingOverwriteCard =
            pendingFoilOverwriteIdx !== null ? squad[pendingFoilOverwriteIdx] ?? null : null;

          const confirmApplyFoil = (squadIdx: number) => {
            playShopCoinFx(soundEnabled);
            setPendingFoilOverwriteIdx(null);
            setPickingFoilTarget(false);
            setShowSkipModal(false);
            onApplySkipReward('FOIL_UPGRADE', squadIdx);
          };

          return (
            <div className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-2.5 sm:p-4 overlay-safe-padding">
              <div className="dugout-shelf border-2 border-[#ffd700]/70 rounded-2xl max-w-2xl w-full max-h-[92dvh] flex flex-col overflow-hidden shadow-[0_12px_28px_rgba(0,0,0,0.75)]">
                <div className="px-3.5 py-3 sm:px-5 sm:py-4 border-b border-white/15 flex items-center justify-between gap-3 bg-black/35 shrink-0">
                  <div className="min-w-0">
                    <h3 className="font-display text-xl mland:text-lg sm:text-2xl font-bold text-white leading-tight">
                      {tr('shop.foilModalTitle')}
                    </h3>
                    <p className="text-xs mland:text-[11px] text-emerald-200/85 mt-0.5">
                      {tr('shop.foilModalDesc')}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setPendingFoilOverwriteIdx(null);
                      setPickingFoilTarget(false);
                    }}
                    aria-label={tr('shop.closeSelectorAria')}
                    className="tablet-touch-target min-w-[40px] min-h-[40px] p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/15 cursor-pointer shrink-0 flex items-center justify-center"
                  >
                    <X className="w-5 h-5" aria-hidden="true" />
                  </button>
                </div>

                {pendingOverwriteCard && pendingFoilOverwriteIdx !== null ? (
                  <div className="p-4 sm:p-5 space-y-4">
                    <div
                      role="alert"
                      className="rounded-xl bg-amber-950/65 border-2 border-amber-400/60 p-3.5 flex items-start gap-2.5 text-xs sm:text-sm text-amber-100 leading-snug"
                    >
                      <AlertTriangle className="w-5 h-5 text-[#ffd700] shrink-0 mt-0.5" aria-hidden="true" />
                      <div className="space-y-1">
                        <div className="font-display text-base sm:text-lg font-bold text-[#ffd700]">
                          {tr('shop.foilOverwriteTitle', {
                            edition: EDITION_META_I18N[activeLang][pendingOverwriteCard.edition].label,
                          })}
                        </div>
                        <p>
                          {tr('shop.foilOverwriteWarning', {
                            name: pendingOverwriteCard.name,
                            edition: EDITION_META_I18N[activeLang][pendingOverwriteCard.edition].label,
                          })}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => setPendingFoilOverwriteIdx(null)}
                        className="tablet-touch-target arcade-btn-slate flex-1 min-h-[42px] px-4 py-2 text-xs font-bold rounded-xl cursor-pointer"
                      >
                        {tr('common.cancel')}
                      </button>
                      <button
                        type="button"
                        onClick={() => confirmApplyFoil(pendingFoilOverwriteIdx)}
                        className="tablet-touch-target arcade-btn-gold flex-1 min-h-[42px] px-4 py-2 text-xs font-extrabold rounded-xl cursor-pointer"
                      >
                        {tr('shop.foilOverwriteConfirmBtn')}
                      </button>
                    </div>
                  </div>
                ) : !hasEligibleFoilTarget ? (
                  <div className="p-5 text-center space-y-3">
                    <p className="text-sm text-amber-300 font-semibold">
                      {tr('shop.foilAllAlreadyMsg')}
                    </p>
                    <button
                      type="button"
                      onClick={() => setPickingFoilTarget(false)}
                      className="arcade-btn-slate min-h-[40px] px-4 py-2 text-xs font-bold rounded-xl cursor-pointer"
                    >
                      {tr('shop.backToShop')}
                    </button>
                  </div>
                ) : (
                  <div className="p-3 sm:p-4 overflow-y-auto grid grid-cols-1 mland:grid-cols-2 sm:grid-cols-2 gap-2.5">
                    {squad.map((c, idx) => {
                      const pos = POSITION_BANNER[c.position];
                      const isAlreadyFoil = c.edition === 'FOIL';
                      const willOverwriteSpecial = specialEditions.has(c.edition);
                      const editionLabel = EDITION_META_I18N[activeLang][c.edition].label;
                      return (
                        <button
                          key={c.id}
                          type="button"
                          disabled={isAlreadyFoil}
                          onClick={() => {
                            if (isAlreadyFoil) return;
                            if (willOverwriteSpecial) {
                              setPendingFoilOverwriteIdx(idx);
                            } else {
                              confirmApplyFoil(idx);
                            }
                          }}
                          className={`p-3 mland:p-2.5 mland:min-h-[44px] rounded-xl text-left transition-colors border ${
                            isAlreadyFoil
                              ? 'bg-black/25 border-white/10 opacity-45 cursor-not-allowed'
                              : willOverwriteSpecial
                              ? 'bg-black/40 hover:bg-amber-950/40 border-amber-400/50 hover:border-[#ffd700] cursor-pointer'
                              : 'bg-black/40 hover:bg-emerald-500/20 border-white/15 hover:border-[#ffd700] cursor-pointer'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span
                              className={`px-1.5 py-0.5 rounded text-[10px] mland:text-[11px] font-mono-tabular font-bold ${pos.bg} ${pos.text}`}
                            >
                              {posLabel(c.position)}
                            </span>
                            {isAlreadyFoil ? (
                              <span className="px-1.5 py-0.5 rounded bg-cyan-950/80 border border-[#00f0ff]/45 font-mono-tabular text-[10px] font-bold text-[#00f0ff]">
                                {tr('shop.foilAlreadyBadge')}
                              </span>
                            ) : willOverwriteSpecial ? (
                              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-950/80 border border-amber-400/55 font-mono-tabular text-[10px] font-bold text-[#ffd700]">
                                <AlertTriangle className="w-3 h-3 shrink-0" aria-hidden="true" />
                                <span>{tr('shop.foilOverwriteBadge', { edition: editionLabel })}</span>
                              </span>
                            ) : (
                              <span className="font-mono-tabular text-[11px] text-slate-300">
                                {editionLabel}
                              </span>
                            )}
                          </div>
                          <div className="font-display text-lg mland:text-base font-bold text-white mt-1">
                            {c.name}
                          </div>
                          <div className="text-xs font-mono-tabular text-slate-300 mt-1">
                            {quaShort} <strong className="text-[#00f0ff]">{c.attributes.calidad}</strong> · {phyShort}{' '}
                            <strong>{c.attributes.fisico}</strong> · {menShort}{' '}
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
        })()}

      {/* Modal: Táctica, Formación y Orden del Once / Medallas */}
      {showTacticsModal && onMoveSquadCard && (
        <div className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-2.5 sm:p-4 overlay-safe-padding">
          <div className="dugout-shelf border-2 border-white/25 rounded-2xl max-w-3xl w-full max-h-[92dvh] flex flex-col overflow-hidden shadow-[0_12px_28px_rgba(0,0,0,0.75)]">
            <div className="px-3.5 py-3 mland:py-2 sm:px-5 sm:py-4 border-b border-white/15 flex items-center justify-between gap-3 bg-black/35 shrink-0">
              <div className="min-w-0">
                <h3 className="font-display text-xl mland:text-lg sm:text-2xl font-bold text-white leading-tight">
                  {tr('shop.tacticsModalTitle')}
                </h3>
                <p className="text-xs mland:text-[11px] text-emerald-200/85 mt-0.5">
                  {tr('shop.tacticsModalDesc')}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowTacticsModal(false)}
                aria-label={tr('common.close')}
                className="tablet-touch-target min-w-[40px] min-h-[40px] p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/15 cursor-pointer shrink-0 flex items-center justify-center"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <div className="p-3.5 mland:p-3 sm:p-5 overflow-y-auto space-y-4 mland:space-y-3 sm:space-y-5">
              {/* Formación */}
              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-emerald-200 mb-2">
                  {tr('prematch.formationPrefix')} ({getLocalizedFormationText(run.formation, activeLang).summary})
                </div>
                <div className="px-3 py-2 rounded-xl bg-black/40 border border-[#ffd700]/50 flex items-center justify-between gap-2">
                  <span className="font-display text-base font-bold text-white">
                    {getLocalizedFormationText(run.formation, activeLang).label}
                  </span>
                  <span className="text-[11px] font-mono-tabular text-amber-200/90 shrink-0">
                    {tr('shop.tacticsLocked')}
                  </span>
                </div>
              </div>

              {/* Orden de Medallas */}
              {onMovePerk && perks.length > 1 && (
                <div>
                  <div className="text-xs font-bold uppercase tracking-wider text-emerald-200 mb-2">
                    {tr('shop.tacticsPerksOrder')}
                  </div>
                  <div className="grid grid-cols-1 mland:grid-cols-2 sm:grid-cols-2 gap-2">
                    {perks.slice(0, maxPerkSlots).map((perk, idx) => {
                      const perkText = getLocalizedPerkText(perk, activeLang);
                      return (
                        <div
                          key={`${perk.id}-${idx}`}
                          className="px-3 py-2 rounded-xl bg-black/40 border border-white/15 flex items-center justify-between gap-2"
                        >
                          <span className="text-xs font-bold text-white truncate">
                            #{idx + 1} · {perkText.name}
                          </span>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              disabled={idx === 0}
                              onClick={() => onMovePerk(idx, idx - 1)}
                              aria-label={t.moveLeftAria(perkText.name)}
                              className="tablet-touch-target min-w-[40px] min-h-[40px] p-1 rounded bg-slate-800 text-slate-200 disabled:opacity-30 cursor-pointer flex items-center justify-center"
                            >
                              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              disabled={idx === perks.length - 1}
                              onClick={() => onMovePerk(idx, idx + 1)}
                              aria-label={t.moveRightAria(perkText.name)}
                              className="tablet-touch-target min-w-[40px] min-h-[40px] p-1 rounded bg-slate-800 text-slate-200 disabled:opacity-30 cursor-pointer flex items-center justify-center"
                            >
                              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Orden de los 11 Cromos */}
              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-emerald-200 mb-2">
                  {tr('shop.tacticsSquadOrder')}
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
                            className={`px-1.5 py-0.5 rounded text-[10px] mland:text-[11px] font-mono-tabular font-bold shrink-0 ${pos.bg} ${pos.text}`}
                          >
                            {posLabel(card.position)}
                          </span>
                          <span className="text-xs sm:text-sm font-semibold text-white truncate">
                            {card.name}
                          </span>
                          <span className="font-mono-tabular text-[11px] sm:text-xs text-[#00f0ff] shrink-0">
                            {quaShort} {card.attributes.calidad} · {phyShort} {card.attributes.fisico}
                          </span>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => onMoveSquadCard(idx, idx - 1)}
                            aria-label={tr('shop.moveUpAria', { name: card.name })}
                            className="tablet-touch-target min-w-[40px] min-h-[40px] p-1 rounded bg-slate-800 text-slate-200 disabled:opacity-30 cursor-pointer flex items-center justify-center"
                          >
                            <ArrowUp className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === squad.length - 1}
                            onClick={() => onMoveSquadCard(idx, idx + 1)}
                            aria-label={tr('shop.moveDownAria', { name: card.name })}
                            className="tablet-touch-target min-w-[40px] min-h-[40px] p-1 rounded bg-slate-800 text-slate-200 disabled:opacity-30 cursor-pointer flex items-center justify-center"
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
