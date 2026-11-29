import {
  applyDailyModifierToCard,
  createMutatorRngStream,
  getMutatorById,
} from '../src/core/daily';
import {
  calculateChance,
  round2,
} from '../src/core/formulas';
import { RogueFutRng } from '../src/core/rng';
import {
  advanceFromShopToNextMatch,
  applySkipShopReward,
  buyBoosterPackInRun,
  buyShopCardAndReplace,
  buyShopPerk,
  chooseStarterPerk,
  createDailyRun,
  createInitialRun,
  dismissBoosterPack,
  enterShopAfterPromotion,
  pickCardFromBoosterPack,
  proceedAfterPostMatch,
  runActivateInyeccion,
  runActivateSuero,
  runEmergencyLastBreath,
  runInsertCardAt,
  runResolveDuel,
  runSelectRevulsivo,
  startRunMatch,
  syncPreMatchEdits,
} from '../src/core/run';
import {
  canReplaceSquadCardWithPosition,
  canSkipShop,
} from '../src/core/shop';
import {
  ChanceRecord,
  DailyModifierId,
  FormationId,
  MatchState,
  Mutator,
  Perk,
  PlayerCard,
  Revulsivo,
  RunState,
} from '../src/core/types';

type StrategyId = 'EXPERT' | 'MEDIO';
type MutatorCaseId =
  | 'SIN_MUTADOR'
  | 'CATENACCIO_EXTREMO'
  | 'BANCARROTA_TOTAL'
  | 'MUERTE_SUBITA_EXTREMA'
  | 'BALON_DE_PLOMO';

const ALL_FORMATIONS: readonly FormationId[] = ['4-4-2', '4-3-3', '3-5-2', '5-3-2'];
const SIM_MAX_DIVISION = 5;
const NUM_RUNS = 50;

const SEEDS: readonly string[] = Array.from({ length: NUM_RUNS }, (_, i) =>
  `MUT-SIM-${String(i + 1).padStart(3, '0')}`
);

const MUTATOR_CASES: readonly MutatorCaseId[] = [
  'SIN_MUTADOR',
  'CATENACCIO_EXTREMO',
  'BANCARROTA_TOTAL',
  'MUERTE_SUBITA_EXTREMA',
  'BALON_DE_PLOMO',
];

function estimateCardValue(card: PlayerCard): number {
  const edBonus =
    card.edition === 'MALDITO'
      ? 14
      : card.edition === 'HOLOGRAFICO'
      ? 11
      : card.edition === 'CANTERANO'
      ? 8
      : card.edition === 'FOIL'
      ? 6
      : 0;
  return card.attributes.calidad + card.attributes.fisico * 0.25 + edBonus;
}

function estimatePerkScore(perk: Perk): number {
  let base = 10;
  switch (perk.operation) {
    case 'x_mult':
      base = perk.value * 18;
      break;
    case '+mult':
      base = perk.value * 14;
      break;
    case '+fichas':
      base = perk.value * 0.45;
      break;
    case 'rival_barra_pct':
      base = Math.abs(perk.value) * 80;
      break;
  }
  if (perk.rarity === 'LEGENDARIA') base += 8;
  else if (perk.rarity === 'RARA') base += 4;
  return base;
}

function sortPerksOptimalOrder(perks: readonly Perk[]): Perk[] {
  const orderWeight = (op: Perk['operation']): number => {
    if (op === '+fichas') return 1;
    if (op === '+mult') return 2;
    if (op === 'x_mult') return 3;
    return 4;
  };
  return [...perks].sort((a, b) => orderWeight(a.operation) - orderWeight(b.operation));
}

function pruneCandidatePoolForExpert(available: readonly PlayerCard[]): PlayerCard[] {
  if (available.length <= 7) return [...available];
  return [...available]
    .sort((a, b) => estimateCardValue(b) - estimateCardValue(a))
    .slice(0, 7);
}

function generateSubsets<T>(items: readonly T[], minLen: number, maxLen: number): T[][] {
  const res: T[][] = [];
  const current: T[] = [];
  const backtrack = (start: number) => {
    if (current.length >= minLen && current.length <= maxLen) {
      res.push([...current]);
    }
    if (current.length === maxLen) return;
    for (let i = start; i < items.length; i++) {
      current.push(items[i]);
      backtrack(i + 1);
      current.pop();
    }
  };
  backtrack(0);
  return res;
}

function orderChainTacticalOptimal(
  subset: readonly PlayerCard[],
  falso9Active: boolean
): PlayerCard[][] {
  const baseOrder = (c: PlayerCard): number =>
    c.position === 'POR' ? 0 : c.position === 'DEF' ? 1 : c.position === 'MED' ? 2 : 3;

  const sorted = [...subset].sort((a, b) => {
    const diff = baseOrder(a) - baseOrder(b);
    if (diff !== 0) return diff;
    return a.attributes.calidad - b.attributes.calidad;
  });

  const results: PlayerCard[][] = [sorted];
  // Also try putting highest-quality card last as finisher when Falso 9 or mixed
  if (falso9Active || subset.length >= 3) {
    const byQualityAsc = [...subset].sort(
      (a, b) => a.attributes.calidad - b.attributes.calidad
    );
    results.push(byQualityAsc);
  }
  return results;
}

function evalChainForMatch(
  matchState: MatchState,
  chain: readonly PlayerCard[],
  revulsivo: Revulsivo | null = null
) {
  return calculateChance({
    chain,
    formation: matchState.config.formation,
    formationChainBonusApplied: false,
    perks: matchState.perks.slice(0, matchState.config.maxPerkSlots),
    revulsivo,
    barraRivalBase: matchState.barraRivalBase,
    isExtraTime: matchState.status === 'EXTRA_TIME',
    bossModifier: matchState.config.bossModifier ?? 'NONE',
    dailyModifierId: matchState.config.dailyModifierId ?? null,
    mutatorOverride: matchState.config.mutatorOverride ?? null,
    enablePokerCombos: true,
    enableTacticalOrder: true,
    isHomeGame: matchState.config.isHomeGame ?? matchState.config.matchNumber % 2 === 1,
    chanceNumber: matchState.history.length + 1,
    infiniteSeason: matchState.config.infiniteSeason ?? 0,
    totalRunGoals: (matchState.config.runGoalsBeforeMatch ?? 0) + matchState.golesUsuario,
  });
}

function getValidChainCandidates(
  matchState: MatchState,
  chain: readonly PlayerCard[],
  available: readonly PlayerCard[]
): boolean {
  const mutator = getMutatorById(
    matchState.config.dailyModifierId ?? null,
    matchState.config.mutatorOverride ?? null
  );
  if (!mutator?.filtrarCartas) return true;
  const res = mutator.filtrarCartas({
    squad: available,
    chain,
    exhaustedCardIds: matchState.exhaustedCardIds ?? [],
    division: matchState.config.division,
    matchNumber: matchState.config.matchNumber,
    chanceNumber: matchState.history.length + 1,
    rng: createMutatorRngStream(
      matchState.config.seed,
      matchState.config.division,
      matchState.config.matchNumber,
      matchState.history.length + 1,
      'filtro'
    ),
  });
  return res.chainValid !== false;
}

function selectChainExpert(
  matchState: MatchState,
  available: readonly PlayerCard[]
): PlayerCard[] {
  if (available.length <= 1) return [...available];

  const isExtraTime = matchState.status === 'EXTRA_TIME';
  const regularTotal = matchState.chancesRegularTotal || 4;
  const regularRemainingAfter = isExtraTime
    ? 0
    : Math.max(0, regularTotal - (matchState.history.length + 1));

  const budgetMaxLen =
    regularRemainingAfter > 0 && available.length >= 2 * (1 + regularRemainingAfter)
      ? available.length - 2 * regularRemainingAfter
      : available.length;

  const maxAllowedFormation = matchState.config.formation === '5-3-2' ? 6 : 5;
  const maxLen = Math.min(maxAllowedFormation, Math.max(2, budgetMaxLen), available.length);
  const pool = pruneCandidatePoolForExpert(available);
  const falso9Active = matchState.perks.some((p) => p.specialEffect === 'FALSO_9');

  const subsets = generateSubsets(pool, Math.min(2, pool.length), maxLen);
  let bestOverall: { chain: PlayerCard[]; peligro: number } | null = null;
  let bestSafeShortest: { chain: PlayerCard[]; peligro: number; len: number } | null = null;

  const goalsNeeded = Math.max(0, matchState.golesRival + 1 - matchState.golesUsuario);
  const conserveCards = !isExtraTime && regularRemainingAfter > 0 && goalsNeeded >= 2;

  for (const sub of subsets) {
    if (sub.length === 6 && matchState.config.formation === '5-3-2') {
      if (!sub.some((c) => c.position === 'DEF')) continue;
    }
    const orderings = orderChainTacticalOptimal(sub, falso9Active);
    for (const ordered of orderings) {
      if (!getValidChainCandidates(matchState, ordered, available)) continue;
      const calc = evalChainForMatch(matchState, ordered, null);
      if (!bestOverall || calc.peligro > bestOverall.peligro) {
        bestOverall = { chain: ordered, peligro: calc.peligro };
      }
      if (conserveCards && ordered.length <= 3 && calc.peligro >= calc.adjustedBarraRival * 1.15) {
        if (
          !bestSafeShortest ||
          ordered.length < bestSafeShortest.len ||
          (ordered.length === bestSafeShortest.len && calc.peligro > bestSafeShortest.peligro)
        ) {
          bestSafeShortest = { chain: ordered, peligro: calc.peligro, len: ordered.length };
        }
      }
    }
  }

  if (bestSafeShortest && conserveCards) {
    return bestSafeShortest.chain;
  }
  if (bestOverall) return bestOverall.chain;
  return available.slice(0, Math.min(2, available.length));
}

function selectChainMedio(
  matchState: MatchState,
  available: readonly PlayerCard[],
  simRng: RogueFutRng
): PlayerCard[] {
  if (available.length <= 1) return [...available];

  const isExtraTime = matchState.status === 'EXTRA_TIME';
  const regularTotal = matchState.chancesRegularTotal || 4;
  const regularRemainingAfter = isExtraTime
    ? 0
    : Math.max(0, regularTotal - (matchState.history.length + 1));

  const budgetMaxLen =
    regularRemainingAfter > 0 && available.length >= 2 * (1 + regularRemainingAfter)
      ? available.length - 2 * regularRemainingAfter
      : available.length;

  const maxLen = Math.min(4, Math.max(2, budgetMaxLen), available.length);
  const minLen = Math.min(2, maxLen);
  const stream = simRng.stream('cosmetico');

  const candidates: { chain: PlayerCard[]; rawScore: number }[] = [];
  for (let s = 0; s < 14; s++) {
    const len = minLen === maxLen ? minLen : stream.nextInt(minLen, maxLen);
    const pool = [...available];
    for (let i = pool.length - 1; i > 0; i--) {
      const j = stream.nextInt(0, i);
      const tmp = pool[i];
      pool[i] = pool[j];
      pool[j] = tmp;
    }
    const chosen = pool.slice(0, len);
    if (!getValidChainCandidates(matchState, chosen, available)) continue;
    const rawScore = chosen.reduce((acc, c) => acc + estimateCardValue(c), 0);
    candidates.push({ chain: chosen, rawScore });
  }

  if (candidates.length === 0) {
    return available.slice(0, Math.min(2, available.length));
  }
  candidates.sort((a, b) => b.rawScore - a.rawScore);
  const topThree = candidates.slice(0, Math.min(3, candidates.length));
  return topThree[stream.nextInt(0, topThree.length - 1)].chain;
}

function pickBestFormationForExpert(run: RunState): FormationId {
  let bestFormation: FormationId = '4-4-2';
  let bestScore = -1;

  for (const f of ALL_FORMATIONS) {
    const tempMatch: MatchState = {
      ...run.matchState,
      config: { ...run.matchState.config, formation: f },
      perks: sortPerksOptimalOrder(run.perks),
      status: 'IN_PROGRESS',
      history: [],
      exhaustedCardIds: [],
    };
    const bestChain = selectChainExpert(tempMatch, run.squad);
    const calc = evalChainForMatch(tempMatch, bestChain, null);
    if (calc.peligro > bestScore) {
      bestScore = calc.peligro;
      bestFormation = f;
    }
  }
  return bestFormation;
}

function runExpertShopAndPreMatch(initialRun: RunState, runRng: RogueFutRng): RunState {
  let run = initialRun;

  if (run.phase === 'PROMOTED') {
    run = enterShopAfterPromotion(run, runRng);
  }

  if (run.phase === 'SHOP' && run.shop && !run.shop.mutatorRules?.closed) {
    // 1. Perks
    const affordablePerkOffers = [...run.shop.perks]
      .filter((p) => !p.sold && run.coins >= p.price)
      .sort((a, b) => estimatePerkScore(b.perk) - estimatePerkScore(a.perk));
    for (const perkOffer of affordablePerkOffers) {
      if (run.coins < perkOffer.price) continue;
      const offerScore = estimatePerkScore(perkOffer.perk);
      if (run.perks.length < run.maxPerkSlots) {
        if (offerScore >= 14 || run.division >= 2) {
          run = buyShopPerk(run, perkOffer.offerId, null);
        }
      } else {
        let worstIdx = 0;
        let worstScore = Infinity;
        run.perks.forEach((p, idx) => {
          const sc = estimatePerkScore(p);
          if (sc < worstScore) {
            worstScore = sc;
            worstIdx = idx;
          }
        });
        if (offerScore > worstScore + 12) {
          run = buyShopPerk(run, perkOffer.offerId, worstIdx);
        }
      }
    }

    // 2. Comprar cromo mejorador (evaluado tras aplicar mutador a la carta)
    if (run.shop) {
      const sortedOffers = [...run.shop.cards].sort((a, b) => b.price - a.price);
      for (const offer of sortedOffers) {
        if (offer.sold || run.coins < offer.price) continue;
        const drafted = applyDailyModifierToCard(
          { ...offer.card },
          run.dailyChallenge?.modifierId ?? null,
          run.mutatorOverride ?? null
        );
        let bestReplaceIdx = -1;
        let bestGain = 4;
        run.squad.forEach((sqCard, idx) => {
          if (!canReplaceSquadCardWithPosition(run.squad, idx, drafted.position)) return;
          const gain = estimateCardValue(drafted) - estimateCardValue(sqCard);
          if (gain > bestGain) {
            bestGain = gain;
            bestReplaceIdx = idx;
          }
        });
        if (bestReplaceIdx >= 0) {
          run = buyShopCardAndReplace(run, offer.offerId, bestReplaceIdx);
          break;
        }
      }
    }

    // 3. Saltar tienda con recompensa si no compró nada, si no avanzar
    if (run.phase === 'SHOP' && run.shop && canSkipShop(run.shop)) {
      if (run.division <= 2) {
        run = applySkipShopReward(run, 'FREE_PACK', runRng);
        if (run.activePack) {
          let bestPackIdx = -1;
          let bestSquadIdx = -1;
          let bestGain = 2;
          run.activePack.cards.forEach((pc, pIdx) => {
            const drafted = applyDailyModifierToCard(
              { ...pc },
              run.dailyChallenge?.modifierId ?? null,
              run.mutatorOverride ?? null
            );
            run.squad.forEach((sqCard, sIdx) => {
              if (!canReplaceSquadCardWithPosition(run.squad, sIdx, drafted.position)) return;
              const gain = estimateCardValue(drafted) - estimateCardValue(sqCard);
              if (gain > bestGain) {
                bestGain = gain;
                bestPackIdx = pIdx;
                bestSquadIdx = sIdx;
              }
            });
          });
          if (bestPackIdx >= 0 && bestSquadIdx >= 0) {
            run = pickCardFromBoosterPack(run, bestPackIdx, bestSquadIdx);
          } else {
            run = dismissBoosterPack(run);
          }
        }
      } else {
        run = applySkipShopReward(run, 'BONUS_COINS', runRng);
      }
    } else if (run.phase === 'SHOP') {
      if (run.activePack) run = dismissBoosterPack(run);
      run = advanceFromShopToNextMatch(run);
    }
  }

  if (run.phase === 'PRE_MATCH') {
    const sortedPerks = sortPerksOptimalOrder(run.perks);
    const formation = pickBestFormationForExpert(run);
    run = syncPreMatchEdits(run, run.squad, sortedPerks, formation);
  }

  return run;
}

function runMedioShopAndPreMatch(
  initialRun: RunState,
  runRng: RogueFutRng,
  simRng: RogueFutRng
): RunState {
  let run = initialRun;

  if (run.phase === 'PROMOTED') {
    run = enterShopAfterPromotion(run, runRng);
  }

  if (run.phase === 'SHOP' && run.shop && !run.shop.mutatorRules?.closed) {
    const perkOffer = run.shop.perks.find((p) => !p.sold && run.coins >= p.price);
    if (perkOffer && run.perks.length < run.maxPerkSlots) {
      run = buyShopPerk(run, perkOffer.offerId, null);
    }

    if (run.shop) {
      for (const offer of run.shop.cards) {
        if (offer.sold || run.coins < offer.price) continue;
        const drafted = applyDailyModifierToCard(
          { ...offer.card },
          run.dailyChallenge?.modifierId ?? null,
          run.mutatorOverride ?? null
        );
        const idx = run.squad.findIndex(
          (c) =>
            c.position === drafted.position &&
            drafted.attributes.calidad >= c.attributes.calidad + 6
        );
        if (idx >= 0) {
          run = buyShopCardAndReplace(run, offer.offerId, idx);
          break;
        }
      }
    }

    if (
      run.shop &&
      !run.shop.packBought &&
      run.coins >= 8 &&
      simRng.stream('cosmetico').next() < 0.5
    ) {
      run = buyBoosterPackInRun(run, runRng);
      if (run.activePack) {
        let pickedUpgrade = false;
        for (let i = 0; i < run.activePack.cards.length; i++) {
          const drafted = applyDailyModifierToCard(
            { ...run.activePack.cards[i] },
            run.dailyChallenge?.modifierId ?? null,
            run.mutatorOverride ?? null
          );
          const replaceIdx = run.squad.findIndex(
            (c) =>
              c.position === drafted.position &&
              drafted.attributes.calidad > c.attributes.calidad
          );
          if (replaceIdx >= 0) {
            run = pickCardFromBoosterPack(run, i, replaceIdx);
            pickedUpgrade = true;
            break;
          }
        }
        if (!pickedUpgrade && run.activePack) {
          run = dismissBoosterPack(run);
        }
      }
    }

    if (run.phase === 'SHOP' && run.shop && canSkipShop(run.shop)) {
      run = applySkipShopReward(run, 'BONUS_COINS', runRng);
    } else if (run.phase === 'SHOP') {
      if (run.activePack) run = dismissBoosterPack(run);
      run = advanceFromShopToNextMatch(run);
    }
  }

  if (run.phase === 'PRE_MATCH') {
    run = syncPreMatchEdits(run, run.squad, run.perks, run.matchState.config.formation);
  }

  return run;
}

interface MatchPlayResult {
  runAfterMatch: RunState;
  matchWon: boolean;
  division: number;
  history: readonly ChanceRecord[];
  softLock: boolean;
}

function playSingleMatchInRun(
  runInput: RunState,
  strategy: StrategyId,
  simRng: RogueFutRng
): MatchPlayResult {
  let run = runInput;
  if (run.phase === 'PRE_MATCH') {
    run = startRunMatch(run);
  }
  if (run.mutatorOverride && !run.matchState.config.mutatorOverride) {
    run = {
      ...run,
      matchState: {
        ...run.matchState,
        config: {
          ...run.matchState.config,
          mutatorOverride: run.mutatorOverride,
        },
      },
    };
  }
  const matchRng = new RogueFutRng(run.matchState.config.seed);
  const division = run.division;

  let guard = 0;
  while (run.phase === 'IN_MATCH' && guard < 12) {
    guard += 1;
    let exhausted = new Set(run.matchState.exhaustedCardIds ?? []);
    let available = run.squad.filter((c) => !exhausted.has(c.id));

    if (strategy === 'EXPERT' && available.length <= 4) {
      if (!run.matchState.inyeccionUsedThisMatch) {
        run = runActivateInyeccion(run);
      }
      exhausted = new Set(run.matchState.exhaustedCardIds ?? []);
      available = run.squad.filter((c) => !exhausted.has(c.id));
      if (available.length <= 4 && !run.matchState.sueroUsedThisMatch) {
        run = runActivateSuero(run);
      }
      exhausted = new Set(run.matchState.exhaustedCardIds ?? []);
      available = run.squad.filter((c) => !exhausted.has(c.id));
    }

    if (available.length === 0) {
      run = runEmergencyLastBreath(run);
      exhausted = new Set(run.matchState.exhaustedCardIds ?? []);
      available = run.squad.filter((c) => !exhausted.has(c.id));
    }

    const chosenChain =
      strategy === 'EXPERT'
        ? selectChainExpert(run.matchState, available)
        : selectChainMedio(run.matchState, available, simRng);

    for (const card of chosenChain) {
      run = runInsertCardAt(run, card.id);
    }

    if (run.matchState.pendingChance) {
      const calc = run.matchState.pendingChance.calculation;
      const isExtraTime = run.matchState.status === 'EXTRA_TIME';
      const isRisky = calc.peligro < calc.adjustedBarraRival * 1.1;
      const stillNeedsGoals = run.matchState.golesUsuario <= run.matchState.golesRival;

      if (strategy === 'EXPERT' && (isExtraTime || (isRisky && stillNeedsGoals))) {
        let bestRevSlot: number | null = null;
        let bestRevRatio = calc.peligro / Math.max(1, calc.adjustedBarraRival);
        run.matchState.revulsivos.forEach((rev, slotIdx) => {
          if (rev.used) return;
          const withRev = evalChainForMatch(run.matchState, chosenChain, rev);
          const ratio = withRev.peligro / Math.max(1, withRev.adjustedBarraRival);
          if (ratio > bestRevRatio) {
            bestRevRatio = ratio;
            bestRevSlot = slotIdx;
          }
        });
        if (bestRevSlot !== null) {
          run = runSelectRevulsivo(run, bestRevSlot);
        }
      } else if (
        strategy === 'MEDIO' &&
        (isExtraTime ||
          (run.matchState.history.length >= (run.matchState.chancesRegularTotal || 4) - 1 &&
            stillNeedsGoals))
      ) {
        const unusedIdx = run.matchState.revulsivos.findIndex((r) => !r.used);
        if (unusedIdx >= 0) {
          run = runSelectRevulsivo(run, unusedIdx);
        }
      }
    }

    run = runResolveDuel(run, matchRng);
  }

  return {
    runAfterMatch: run,
    matchWon: run.matchState.status === 'VICTORIA',
    division,
    history: run.matchState.history,
    softLock: run.phase === 'IN_MATCH' || guard >= 12,
  };
}

interface SimSummaryRow {
  label: string;
  avgMatches: number;
  medianMatches: number;
  d2Pct: number;
  d3Pct: number;
  d4Pct: number;
  d5PlusPct: number;
  winPct: number;
  softLocksOrErrors: number;
  d1d2WouldBeGoalTotal: number;
  d1d2DegradedToPalo: number;
}

function median(nums: readonly number[]): number {
  if (nums.length === 0) return 0;
  const sorted = [...nums].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
}

function simulateCase(
  label: string,
  modifierId: DailyModifierId | null,
  strategy: StrategyId,
  mutatorOverride: Mutator | null = null,
  plomoThreshold = 3.5
): SimSummaryRow {
  const matchesPerRun: number[] = [];
  let totalMatches = 0;
  let totalWins = 0;
  let reachedD2 = 0;
  let reachedD3 = 0;
  let reachedD4 = 0;
  let reachedD5Plus = 0;
  let softLocksOrErrors = 0;
  let d1d2WouldBeGoalTotal = 0;
  let d1d2DegradedToPalo = 0;

  for (const seed of SEEDS) {
    try {
      let run: RunState =
        modifierId === null
          ? createInitialRun(`DAILY-${seed}`)
          : createDailyRun(seed, modifierId);

      if (run.phase === 'STARTER_PICK' && run.starterPerkOffers?.[0]) {
        run = chooseStarterPerk(run, run.starterPerkOffers[0].id);
      }

      run = {
        ...run,
        lives: 1,
        maxLives: 1,
        mutatorOverride,
        matchState: {
          ...run.matchState,
          lives: 1,
          config: {
            ...run.matchState.config,
            mutatorOverride,
          },
        },
      };

      const runRng = new RogueFutRng(run.runSeed);
      const simRng = new RogueFutRng(`${seed}-SIM-${strategy}`);
      const seenDivs = new Set<number>([run.division]);
      let runMatches = 0;
      let loopGuard = 0;

      while (run.phase !== 'GAME_OVER' && loopGuard < 40) {
        loopGuard += 1;

        if (run.phase === 'SHOP' || run.phase === 'PROMOTED' || run.phase === 'PRE_MATCH') {
          run =
            strategy === 'EXPERT'
              ? runExpertShopAndPreMatch(run, runRng)
              : runMedioShopAndPreMatch(run, runRng, simRng);
        }

        if (run.division >= SIM_MAX_DIVISION) {
          seenDivs.add(run.division);
          break;
        }

        if (run.phase === 'GAME_OVER') break;

        seenDivs.add(run.division);
        const res = playSingleMatchInRun(run, strategy, simRng);
        run = res.runAfterMatch;
        if (res.softLock) softLocksOrErrors += 1;
        runMatches += 1;
        totalMatches += 1;
        if (res.matchWon) totalWins += 1;

        if (res.division === 1 || res.division === 2) {
          for (const rec of res.history) {
            if (rec.calculation.peligro >= rec.calculation.adjustedBarraRival) {
              d1d2WouldBeGoalTotal += 1;
              if (
                rec.duel.outcome === 'PALO' &&
                rec.calculation.finalMult < plomoThreshold
              ) {
                d1d2DegradedToPalo += 1;
              }
            }
          }
        }

        if (run.phase === 'POST_MATCH') {
          run = proceedAfterPostMatch(run, runRng);
          if (mutatorOverride) {
            run = {
              ...run,
              mutatorOverride,
              matchState: {
                ...run.matchState,
                config: {
                  ...run.matchState.config,
                  mutatorOverride,
                },
              },
            };
          }
          if (run.division >= SIM_MAX_DIVISION) {
            seenDivs.add(run.division);
            break;
          }
        }
      }

      if (loopGuard >= 40) softLocksOrErrors += 1;
      matchesPerRun.push(runMatches);
      if (seenDivs.has(2) || seenDivs.has(3) || seenDivs.has(4) || seenDivs.has(5)) reachedD2 += 1;
      if (seenDivs.has(3) || seenDivs.has(4) || seenDivs.has(5)) reachedD3 += 1;
      if (seenDivs.has(4) || seenDivs.has(5)) reachedD4 += 1;
      if (seenDivs.has(5)) reachedD5Plus += 1;
    } catch {
      softLocksOrErrors += 1;
    }
  }

  const pct = (n: number) => (n / NUM_RUNS) * 100;
  return {
    label,
    avgMatches: totalMatches / NUM_RUNS,
    medianMatches: median(matchesPerRun),
    d2Pct: pct(reachedD2),
    d3Pct: pct(reachedD3),
    d4Pct: pct(reachedD4),
    d5PlusPct: pct(reachedD5Plus),
    winPct: totalMatches > 0 ? (totalWins / totalMatches) * 100 : 0,
    softLocksOrErrors,
    d1d2WouldBeGoalTotal,
    d1d2DegradedToPalo,
  };
}

function makePlomoThresholdOverride(threshold: number): Mutator {
  const base = getMutatorById('BALON_DE_PLOMO')!;
  return {
    ...base,
    onChanceResolved: (ctx) => {
      if (
        ctx.record.duel.outcome === 'GOL' &&
        ctx.record.calculation.finalMult < threshold
      ) {
        return { overrideOutcome: 'PALO' };
      }
    },
  };
}

function padRight(str: string, width: number): string {
  return str.length >= width ? str : str + ' '.repeat(width - str.length);
}

function padLeft(str: string, width: number): string {
  return str.length >= width ? str : ' '.repeat(width - str.length) + str;
}

function printTable(title: string, rows: readonly SimSummaryRow[]) {
  console.log(`\n=== ${title} (N=${NUM_RUNS}, 1 vida, MUT-SIM-001..050) ===`);
  const header =
    `${padRight('Mutador', 23)} | ${padLeft('Part/Run', 8)} | ${padLeft('Mediana', 7)} | ` +
    `${padLeft('%D2', 6)} | ${padLeft('%D3', 6)} | ${padLeft('%D4', 6)} | ${padLeft('%D5+', 6)} | ` +
    `${padLeft('%Vic', 6)} | ${padLeft('SoftLocks/Err', 13)}`;
  console.log(header);
  console.log('-'.repeat(header.length));
  for (const r of rows) {
    console.log(
      `${padRight(r.label, 23)} | ${padLeft(r.avgMatches.toFixed(2), 8)} | ` +
        `${padLeft(r.medianMatches.toFixed(1), 7)} | ${padLeft(`${r.d2Pct.toFixed(1)}%`, 6)} | ` +
        `${padLeft(`${r.d3Pct.toFixed(1)}%`, 6)} | ${padLeft(`${r.d4Pct.toFixed(1)}%`, 6)} | ` +
        `${padLeft(`${r.d5PlusPct.toFixed(1)}%`, 6)} | ${padLeft(`${r.winPct.toFixed(1)}%`, 6)} | ` +
        `${padLeft(String(r.softLocksOrErrors), 13)}`
    );
  }
}

function main() {
  const expertRows: SimSummaryRow[] = [];
  const medioRows: SimSummaryRow[] = [];

  for (const caseId of MUTATOR_CASES) {
    const modId = caseId === 'SIN_MUTADOR' ? null : caseId;
    expertRows.push(simulateCase(caseId, modId, 'EXPERT'));
    medioRows.push(simulateCase(caseId, modId, 'MEDIO'));
  }

  printTable('ESTRATEGIA EXPERTO', expertRows);
  printTable('ESTRATEGIA MEDIO', medioRows);

  const expPlomo = expertRows.find((r) => r.label === 'BALON_DE_PLOMO')!;
  const medPlomo = medioRows.find((r) => r.label === 'BALON_DE_PLOMO')!;
  const expDegPct =
    expPlomo.d1d2WouldBeGoalTotal > 0
      ? (expPlomo.d1d2DegradedToPalo / expPlomo.d1d2WouldBeGoalTotal) * 100
      : 0;
  const medDegPct =
    medPlomo.d1d2WouldBeGoalTotal > 0
      ? (medPlomo.d1d2DegradedToPalo / medPlomo.d1d2WouldBeGoalTotal) * 100
      : 0;

  console.log('\n=== DIAGNÓSTICO BALÓN DE PLOMO (D1-D2 · umbral x3.5) ===');
  console.log(
    `Experto: ${expPlomo.d1d2DegradedToPalo}/${expPlomo.d1d2WouldBeGoalTotal} ocasiones que superaron Barra Rival en D1-D2 fueron degradadas GOL -> PALO (${expDegPct.toFixed(1)}%)`
  );
  console.log(
    `Medio:   ${medPlomo.d1d2DegradedToPalo}/${medPlomo.d1d2WouldBeGoalTotal} ocasiones que superaron Barra Rival en D1-D2 fueron degradadas GOL -> PALO (${medDegPct.toFixed(1)}%)`
  );

  const thresholds = [1.8, 2.0, 2.2, 2.5];
  const expThreshRows: SimSummaryRow[] = [];
  const medThreshRows: SimSummaryRow[] = [];
  for (const th of thresholds) {
    const ov = makePlomoThresholdOverride(th);
    expThreshRows.push(
      simulateCase(`PLOMO_x${th.toFixed(1)}`, 'BALON_DE_PLOMO', 'EXPERT', ov, th)
    );
    medThreshRows.push(
      simulateCase(`PLOMO_x${th.toFixed(1)}`, 'BALON_DE_PLOMO', 'MEDIO', ov, th)
    );
  }

  printTable('BALÓN DE PLOMO · UMBRAL x1.8 vs x2.0 vs x2.2 vs x2.5 (EXPERTO)', expThreshRows);
  printTable('BALÓN DE PLOMO · UMBRAL x1.8 vs x2.0 vs x2.2 vs x2.5 (MEDIO)', medThreshRows);

  console.log('\n=== DEGRADACIÓN GOL -> PALO EN D1-D2 POR UMBRAL ===');
  for (let i = 0; i < thresholds.length; i++) {
    const th = thresholds[i];
    const er = expThreshRows[i];
    const mr = medThreshRows[i];
    const erPct =
      er.d1d2WouldBeGoalTotal > 0 ? (er.d1d2DegradedToPalo / er.d1d2WouldBeGoalTotal) * 100 : 0;
    const mrPct =
      mr.d1d2WouldBeGoalTotal > 0 ? (mr.d1d2DegradedToPalo / mr.d1d2WouldBeGoalTotal) * 100 : 0;
    console.log(
      `x${th.toFixed(1)} -> Experto: ${er.d1d2DegradedToPalo}/${er.d1d2WouldBeGoalTotal} (${erPct.toFixed(1)}%) | Medio: ${mr.d1d2DegradedToPalo}/${mr.d1d2WouldBeGoalTotal} (${mrPct.toFixed(1)}%)`
    );
  }
}

main();
