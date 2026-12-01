import { createMutatorRngStream } from './daily';
import {
  INTERNATIONAL_PLAYER_POOLS,
  TRAITS_BY_POSITION,
} from './data';
import {
  PERK_BALANCE,
  PERK_CATALOG,
  PERK_RARITY_PRICE,
} from './data/perksData';
import { clampAttribute, getMatchesInDivision } from './formulas';
import { RogueFutRng } from './rng';
import {
  BoosterPackState,
  CardEdition,
  CardRarity,
  MatchState,
  Mutator,
  MutatorShopRules,
  Perk,
  PerkRarity,
  PlayerCard,
  Position,
  PostMatchRewards,
  Revulsivo,
  RngStreamName,
  ShopCardOffer,
  ShopPerkOffer,
  ShopState,
  SkipShopReward,
  SynergyTag,
} from './types';

export const REVULSIVO_RESTOCK_COST = 3;
export const BOOSTER_PACK_COST = 5;
export const BASE_REROLL_COST = 2;
export const SHOP_PERK_OFFERS_COUNT = 2;

export const SHOP_PERK_RARITY_WEIGHTS_D1: Record<PerkRarity, number> = {
  COMUN: 0.7,
  RARA: 0.3,
  LEGENDARIA: 0,
};

export const SHOP_PERK_RARITY_WEIGHTS_D2_PLUS: Record<PerkRarity, number> = {
  COMUN: 0.6,
  RARA: 0.3,
  LEGENDARIA: 0.1,
};

export function getShopPerkRarityWeights(
  division: number
): Record<PerkRarity, number> {
  return division <= 1
    ? SHOP_PERK_RARITY_WEIGHTS_D1
    : SHOP_PERK_RARITY_WEIGHTS_D2_PLUS;
}

export function rollShopPerkRarity(
  roll: number,
  division: number
): PerkRarity {
  const weights = getShopPerkRarityWeights(division);
  if (roll < weights.COMUN) return 'COMUN';
  if (roll < weights.COMUN + weights.RARA) return 'RARA';
  return weights.LEGENDARIA > 0 ? 'LEGENDARIA' : 'RARA';
}

const SHOP_PERK_FALLBACK_ORDER_D1: Record<PerkRarity, readonly PerkRarity[]> = {
  COMUN: ['COMUN', 'RARA'],
  RARA: ['RARA', 'COMUN'],
  LEGENDARIA: ['RARA', 'COMUN'],
};

const SHOP_PERK_FALLBACK_ORDER_D2_PLUS: Record<
  PerkRarity,
  readonly PerkRarity[]
> = {
  COMUN: ['COMUN', 'RARA', 'LEGENDARIA'],
  RARA: ['RARA', 'COMUN', 'LEGENDARIA'],
  LEGENDARIA: ['LEGENDARIA', 'RARA', 'COMUN'],
};

function pickShopPerkByWeightedRarity(
  s: ReturnType<RogueFutRng['stream']>,
  pool: readonly Perk[],
  division: number
): Perk {
  const targetRarity = rollShopPerkRarity(s.next(), division);
  const fallbackOrder =
    division <= 1
      ? SHOP_PERK_FALLBACK_ORDER_D1[targetRarity]
      : SHOP_PERK_FALLBACK_ORDER_D2_PLUS[targetRarity];

  for (const rarity of fallbackOrder) {
    const candidates = pool.filter((p) => (p.rarity ?? 'COMUN') === rarity);
    if (candidates.length > 0) {
      return s.pick(candidates);
    }
  }

  return s.pick(pool);
}

const FIRST_NAMES = [
  'Mateo',
  'Iker',
  'Hugo',
  'Leo',
  'Santi',
  'Nico',
  'Bruno',
  'Álvaro',
  'Gorka',
  'Marcos',
  'Rafa',
  'Diego',
  'Pau',
  'Adrián',
  'Unai',
  'Javi',
] as const;

const LAST_NAMES = [
  'Mendoza',
  'Salazar',
  'Cárdenas',
  'Roldán',
  'Bastos',
  'Vidal',
  'Ibarra',
  'Cano',
  'Peralta',
  'Soler',
  'Aranda',
  'Zúñiga',
  'Linares',
  'Gallego',
  'Montoya',
  'Fuentes',
] as const;

const POSITIONS: readonly Position[] = ['POR', 'DEF', 'MED', 'DEL'] as const;

const SYNERGY_TAGS: readonly SynergyTag[] = [
  'Canterano',
  'Veterano',
  'Crack',
  'Muro',
  'Tanque',
] as const;

export { PERK_RARITY_PRICE };

export const CARD_RARITY_PRICE: Record<CardRarity, number> = {
  COMUN: 4,
  RARA: 7,
  LEGENDARIA: 11,
};

export function getShopCardEffectivePrice(
  offer: Pick<ShopCardOffer, 'rarity' | 'price'>,
  activePerks: readonly Perk[]
): number {
  if (
    offer.rarity !== 'COMUN' &&
    activePerks.some((p) => p.specialEffect === 'OJEADOR_ELITE_RARE_DISCOUNT')
  ) {
    return Math.max(
      PERK_BALANCE.OJEADOR_ELITE.minPrice,
      offer.price - PERK_BALANCE.OJEADOR_ELITE.discountCoins
    );
  }
  return offer.price;
}

export function applyMutatorShopPrice(
  basePrice: number,
  rules?: MutatorShopRules | null
): number {
  if (
    !rules ||
    (rules.priceMultiplier === undefined && rules.priceDelta === undefined)
  ) {
    return basePrice;
  }
  return Math.max(
    1,
    Math.round(basePrice * (rules.priceMultiplier ?? 1) + (rules.priceDelta ?? 0))
  );
}

export function getCardLevelUpCost(
  card: PlayerCard,
  mutatorRules?: MutatorShopRules | null
): number {
  const baseCost = card.attributes.calidad < 35 ? 5 : 8;
  return applyMutatorShopPrice(baseCost, mutatorRules);
}

export function rollCardEdition(roll: number): CardEdition {
  if (roll < 0.75) return 'NORMAL'; // 75%
  if (roll < 0.9) return 'FOIL'; // 15%
  if (roll < 0.96) return 'HOLOGRAFICO'; // 6%
  if (roll < 0.99) return 'CANTERANO'; // 3%
  return 'MALDITO'; // 1%
}

export function generateProceduralCard(
  rng: RogueFutRng,
  streamName: RngStreamName,
  rarity: CardRarity,
  idSuffix: string
): PlayerCard {
  const s = rng.stream(streamName);
  const useIntlPool = s.next() < 0.75;
  const intlPool = s.pick(INTERNATIONAL_PLAYER_POOLS);
  const first = useIntlPool ? s.pick(intlPool.firstNames) : s.pick(FIRST_NAMES);
  const last = useIntlPool ? s.pick(intlPool.lastNames) : s.pick(LAST_NAMES);
  const position = s.pick(POSITIONS);

  const calidad =
    rarity === 'RARA' ? s.nextInt(36, 50) : s.nextInt(25, 35);
  const fisico =
    rarity === 'RARA' ? s.nextInt(62, 88) : s.nextInt(54, 78);
  const mentalidad =
    rarity === 'RARA' ? s.nextInt(65, 90) : s.nextInt(56, 78);

  const edition: CardEdition = rollCardEdition(s.next());

  const tag1 = s.pick(SYNERGY_TAGS);
  const tag2Candidate = s.pick(SYNERGY_TAGS);
  const tags: SynergyTag[] =
    tag2Candidate !== tag1 && s.next() < 0.65 ? [tag1, tag2Candidate] : [tag1];
  if (edition === 'CANTERANO' && !tags.includes('Canterano')) {
    tags.push('Canterano');
  }

  return {
    id: `proc-${idSuffix}-${Math.floor(s.next() * 100000)}`,
    name: `${first} ${last}`,
    position,
    rarity,
    attributes: {
      calidad: clampAttribute(calidad),
      fisico: clampAttribute(fisico),
      mentalidad: clampAttribute(mentalidad),
    },
    edition,
    tags,
    matchesPlayed: 0,
    nationality: intlPool.country,
    nationalityCode: intlPool.code,
    trait: s.pick(TRAITS_BY_POSITION[position]),
  };
}

export function generateBoosterPack(
  rng: RogueFutRng,
  source: BoosterPackState['source'],
  idPrefix: string
): BoosterPackState {
  const s = rng.stream('sobres');
  const cards: PlayerCard[] = [
    generateProceduralCard(rng, 'sobres', 'COMUN', `${idPrefix}-1`),
    generateProceduralCard(rng, 'sobres', 'RARA', `${idPrefix}-2`),
    generateProceduralCard(
      rng,
      'sobres',
      s.next() < 0.55 ? 'RARA' : 'COMUN',
      `${idPrefix}-3`
    ),
  ];
  return { source, cards };
}

export function computePostMatchRewards(
  matchState: MatchState,
  coinsBeforeReward: number
): PostMatchRewards {
  const victory = matchState.status === 'VICTORIA';
  if (!victory) {
    return {
      victory: false,
      baseCoins: 0,
      goalAdvantageBonus: 0,
      interestBonus: 0,
      bossBonus: 0,
      perkBonusCoins: 0,
      totalCoinsEarned: 0,
      isDivisionBossWin: false,
      isContinentalTrophyWin: false,
      unlockedPerkSlot: null,
    };
  }

  const baseCoins = 4;
  const goalAdvantageBonus = Math.max(
    0,
    matchState.golesUsuario - matchState.golesRival
  );
  const interestBonus = Math.min(5, Math.floor(Math.max(0, coinsBeforeReward) / 5));
  const divisionBossMatch = getMatchesInDivision(matchState.config.division);
  const isDivisionBossWin =
    matchState.config.matchType === 'jefe' &&
    matchState.config.matchNumber === divisionBossMatch;
  const isContinentalTrophyWin =
    isDivisionBossWin && matchState.config.division === 4;
  const unlockedPerkSlot =
    isDivisionBossWin && matchState.config.division === 1
      ? 4
      : isDivisionBossWin && matchState.config.division === 2
      ? 5
      : null;
  const bossBonus = isDivisionBossWin ? (matchState.config.division >= 4 ? 15 : 10) : 0;

  const activePerks = matchState.perks.slice(0, matchState.config.maxPerkSlots);
  const hasCajaBMasia = activePerks.some(
    (p) => p.specialEffect === 'CAJA_B_MASIA_WIN_COINS'
  );
  const triggeredParedOrControl = matchState.history.some((rec) =>
    Boolean(
      rec.calculation.tacticalSequence?.paredRapidaActive ||
        rec.calculation.pokerCombos?.some((c) => c.id === 'CONTROL_TOTAL')
    )
  );
  const perkBonusCoins =
    hasCajaBMasia && triggeredParedOrControl
      ? PERK_BALANCE.CAJA_B_MASIA.bonusCoins
      : 0;

  return {
    victory: true,
    baseCoins,
    goalAdvantageBonus,
    interestBonus,
    bossBonus,
    perkBonusCoins,
    totalCoinsEarned:
      baseCoins + goalAdvantageBonus + interestBonus + bossBonus + perkBonusCoins,
    isDivisionBossWin,
    isContinentalTrophyWin,
    unlockedPerkSlot,
  };
}

export function generateSkipShopChoices(): SkipShopReward[] {
  return [
    {
      id: 'skip-free-pack',
      type: 'FREE_PACK',
      title: 'Sobre Gratis',
      description: 'Abre un sobre de 3 cromos sin coste y ficha a 1.',
    },
    {
      id: 'skip-bonus-coins',
      type: 'BONUS_COINS',
      title: '+8 MON',
      description: 'Inyección directa de +8 MON para tu hucha.',
    },
    {
      id: 'skip-foil-upgrade',
      type: 'FOIL_UPGRADE',
      title: 'Mejora Foil / Brillante',
      description: 'Convierte un cromo de tu once a edición FOIL (+20 PEGADA).',
    },
  ];
}

export function generateShopState(
  rng: RogueFutRng,
  ownedPerkIds: readonly string[],
  rerollCount = 0,
  division = 1,
  mutator?: Mutator | null,
  shopContext?: { seed: string; matchNumber: number; coins: number }
): ShopState {
  const rules: MutatorShopRules | null = mutator?.reglasTienda
    ? mutator.reglasTienda({
        division,
        matchNumber: shopContext?.matchNumber ?? 1,
        rerollCount,
        coins: shopContext?.coins ?? 0,
        rng: createMutatorRngStream(
          shopContext?.seed ?? rng.masterSeed,
          division,
          shopContext?.matchNumber ?? 1,
          rerollCount,
          'tienda'
        ),
      })
    : null;

  if (rules?.closed) {
    return {
      cards: [],
      perks: [],
      packPrice: applyMutatorShopPrice(BOOSTER_PACK_COST, rules),
      packBought: true,
      hasPurchased: false,
      rerollCount,
      rerollCost: applyMutatorShopPrice(BASE_REROLL_COST + rerollCount, rules),
      skipChoices: rules.disableSkipRewards ? [] : generateSkipShopChoices(),
      mutatorRules: rules,
    };
  }

  const s = rng.stream('tienda');
  const tag = `r${rerollCount}`;

  const commonCard = generateProceduralCard(rng, 'tienda', 'COMUN', `${tag}-c1`);
  const rareCard = generateProceduralCard(rng, 'tienda', 'RARA', `${tag}-c2`);

  let cards: ShopCardOffer[] = [
    {
      offerId: `offer-card-1-${tag}`,
      card: commonCard,
      rarity: 'COMUN',
      price: CARD_RARITY_PRICE.COMUN,
      sold: false,
    },
    {
      offerId: `offer-card-2-${tag}`,
      card: rareCard,
      rarity: 'RARA',
      price: CARD_RARITY_PRICE.RARA,
      sold: false,
    },
  ];

  // Pick 2 distinct unowned perks via 2-step rarity-weighted selection
  const excludedIds = new Set<string>(ownedPerkIds);
  const pickedIds = new Set<string>();
  let perks: ShopPerkOffer[] = [];

  for (let i = 0; i < SHOP_PERK_OFFERS_COUNT; i++) {
    const unowned = PERK_CATALOG.filter((p) => !excludedIds.has(p.id));
    const fallbackDistinct =
      unowned.length > 0
        ? unowned
        : PERK_CATALOG.filter((p) => !pickedIds.has(p.id));
    const pool = fallbackDistinct.length > 0 ? fallbackDistinct : PERK_CATALOG;
    const chosenPerk = pickShopPerkByWeightedRarity(s, pool, division);
    excludedIds.add(chosenPerk.id);
    pickedIds.add(chosenPerk.id);
    const rarity: PerkRarity = chosenPerk.rarity ?? 'COMUN';

    perks.push({
      offerId: `offer-perk-${i + 1}-${chosenPerk.id}-${tag}`,
      perk: { ...chosenPerk },
      rarity,
      price: PERK_RARITY_PRICE[rarity],
      sold: false,
    });
  }

  if (rules) {
    if (typeof rules.maxCardOffers === 'number') {
      cards = cards.slice(0, Math.max(0, Math.round(rules.maxCardOffers)));
    }
    if (typeof rules.maxPerkOffers === 'number') {
      perks = perks.slice(0, Math.max(0, Math.round(rules.maxPerkOffers)));
    }
    cards = cards.map((c) => ({
      ...c,
      price: applyMutatorShopPrice(c.price, rules),
    }));
    perks = perks.map((p) => ({
      ...p,
      price: applyMutatorShopPrice(p.price, rules),
    }));

    return {
      cards,
      perks,
      packPrice: applyMutatorShopPrice(BOOSTER_PACK_COST, rules),
      packBought: Boolean(rules.disablePack),
      hasPurchased: false,
      rerollCount,
      rerollCost: applyMutatorShopPrice(BASE_REROLL_COST + rerollCount, rules),
      skipChoices: rules.disableSkipRewards ? [] : generateSkipShopChoices(),
      mutatorRules: rules,
    };
  }

  return {
    cards,
    perks,
    packPrice: BOOSTER_PACK_COST,
    packBought: false,
    hasPurchased: false,
    rerollCount,
    rerollCost: BASE_REROLL_COST + rerollCount,
    skipChoices: generateSkipShopChoices(),
  };
}

export function restockRevulsivoSlot(
  revulsivos: readonly Revulsivo[],
  slotIndex: number
): Revulsivo[] {
  return revulsivos.map((rev, idx) =>
    idx === slotIndex ? { ...rev, used: false } : { ...rev }
  );
}

export function getEligibleSquadIndicesForPosition(
  squad: readonly PlayerCard[],
  position: Position
): number[] {
  const indices: number[] = [];
  for (let i = 0; i < squad.length; i++) {
    if (squad[i].position === position) {
      indices.push(i);
    }
  }
  return indices;
}

export function canReplaceSquadCardWithPosition(
  squad: readonly PlayerCard[],
  replaceSquadIndex: number,
  incomingPosition: Position
): boolean {
  const target = squad[replaceSquadIndex];
  return Boolean(target && target.position === incomingPosition);
}

export function canSkipShop(shop: ShopState | null): boolean {
  if (!shop) return false;
  if (shop.mutatorRules?.disableSkipRewards) return false;
  if (shop.hasPurchased) return false;
  if (shop.packBought) return false;
  if (shop.cards.some((c) => c.sold)) return false;
  if (shop.perks.some((p) => p.sold)) return false;
  return true;
}
