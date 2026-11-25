import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Coins,
  FastForward,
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
  RunState,
  SkipRewardType,
} from '../core/types';
import { playShopCoinFx } from '../utils/audio';
import { EDITION_META, PitchCollectibleCard, POSITION_BANNER } from './CollectibleCard';
import { PerkIllustration } from './PerkIllustration';
import { SlotMachinePackModal } from './SlotMachinePackModal';

interface MisterShopProps {
  run: RunState;
  soundEnabled?: boolean;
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

export const MisterShop: React.FC<MisterShopProps> = ({
  run,
  soundEnabled = true,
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

  if (!shop) return null;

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

  return (
    <div className="space-y-3 pc:space-y-6">
      {/* Cabecera de La Tienda del Míster */}
      <section
        aria-label="La Tienda del Míster"
        className="dugout-shelf border-2 border-[#ffd700]/45 rounded-2xl overflow-hidden"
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
    </div>
  );
};
