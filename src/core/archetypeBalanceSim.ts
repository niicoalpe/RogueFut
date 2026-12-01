import {
  getLocalizedPerkText,
  getPerkArchetype,
  PERK_CATALOG,
} from './data/perksData';
import {
  calculateChance,
  isRareOrSuperiorOrFoilCard,
} from './formulas';
import { RogueFutRng } from './rng';
import {
  advanceFromShopToNextMatch,
  applySkipShopReward,
  buyShopCardAndReplace,
  buyShopPerk,
  chooseStarterFormation,
  chooseStarterPerk,
  createInitialRun,
  dismissBoosterPack,
  enterShopAfterPromotion,
  levelUpCardInShop,
  proceedAfterPostMatch,
  rerollShopInRun,
  restockRevulsivoInShop,
  runActivateInyeccion,
  runActivateSuero,
  runEmergencyLastBreath,
  runInsertCardAt,
  runResolveDuel,
  runSelectRevulsivo,
  startRunMatch,
  syncPreMatchEdits,
} from './run';
import {
  canSkipShop,
  getCardLevelUpCost,
  getShopCardEffectivePrice,
} from './shop';
import {
  BuildArchetype,
  CardEdition,
  ChanceCalculation,
  FormationId,
  MatchState,
  Perk,
  PlayerCard,
  Revulsivo,
  RunState,
} from './types';

export type SimLang = 'es' | 'en';

export type ArchetypeBotId =
  | 'TIKI_TAKA'
  | 'CONTRAGOLPE'
  | 'MURO'
  | 'ESTRELLAS'
  | 'AZAR';

export const ARCHETYPE_BOT_ORDER: readonly ArchetypeBotId[] = [
  'TIKI_TAKA',
  'CONTRAGOLPE',
  'MURO',
  'ESTRELLAS',
  'AZAR',
];

export const ARCHETYPE_16_PERK_IDS: readonly string[] = [
  'perk-rondo-eterno',
  'perk-cazagoles-contra',
  'perk-fortin-inexpugnable',
  'perk-clausula-rescision',
  'perk-metronomo-centro',
  'perk-caja-b-masia',
  'perk-cerebro-total',
  'perk-balon-en-largo',
  'perk-zancada-supersonica',
  'perk-contragolpe-quirurgico',
  'perk-doble-cerrojo',
  'perk-hormigon-armado',
  'perk-bus-dos-pisos',
  'perk-ojeador-elite',
  'perk-ego-galactico',
  'perk-tridente-galactico',
];

const ARCHETYPE_16_SET = new Set<string>(ARCHETYPE_16_PERK_IDS);
const ALL_FORMATIONS: readonly FormationId[] = ['4-4-2', '4-3-3', '3-5-2', '5-3-2'];
const SIM_MAX_DIVISION = 5;

export interface ArchetypeBotSummary {
  botId: ArchetypeBotId;
  runsCount: number;
  medianMatches: number;
  avgMatches: number;
  avgWins: number;
  pctReachD2: number;
  pctReachD3: number;
  pctReachD4: number;
  pctReachD5: number;
  matchWinRatePct: number;
  avgOnArchetypePerks: number;
}

export interface PerkBalanceStatRow {
  perkId: string;
  archetype: BuildArchetype;
  rarity: 'COMUN' | 'RARA' | 'LEGENDARIA';
  isNewArchetypePerk: boolean;
  offeredCount: number;
  pickedCount: number;
  pickRatePct: number;
  runsEquipped: number;
  avgMatchesWithPerk: number;
  deltaMatchesVsArchetype: number;
  pctReachD4WithPerk: number;
}

export interface ArchetypeBalanceReport {
  runsPerBot: number;
  totalRuns: number;
  maxSimulatedDivision: number;
  durationMs: number;
  bots: ArchetypeBotSummary[];
  archetype16Perks: PerkBalanceStatRow[];
  allPerks: PerkBalanceStatRow[];
  textTable: string;
}

export interface ArchetypeBalanceStepRunner {
  totalBatches: number;
  totalRuns: number;
  getCompletedBatches: () => number;
  getCompletedRuns: () => number;
  getCurrentBotId: () => ArchetypeBotId | null;
  getProgressPct: () => number;
  isDone: () => boolean;
  runNextBatch: () => void;
  finalize: (lang?: SimLang) => ArchetypeBalanceReport;
}

interface PerkStatAcc {
  perkId: string;
  offeredCount: number;
  pickedCount: number;
  runsEquipped: number;
  matchesSum: number;
  reachedD4Count: number;
}

interface BotAcc {
  botId: ArchetypeBotId;
  runsCount: number;
  matchesPerRun: number[];
  totalMatchesPlayed: number;
  totalMatchesWon: number;
  reachDivCounts: Record<number, number>;
  onArchetypePerksSum: number;
}

function makeArchetypeSeeds(count: number): string[] {
  return Array.from({ length: count }, (_, idx) => {
    const n = String(idx + 1).padStart(3, '0');
    return `ARCH-SIM-${n}`;
  });
}

function computePercentile(values: readonly number[], percentile: number): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  if (sorted.length === 1) return sorted[0];
  const idx = (Math.max(0, Math.min(100, percentile)) / 100) * (sorted.length - 1);
  const lo = Math.floor(idx);
  const hi = Math.ceil(idx);
  if (lo === hi) return sorted[lo];
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (idx - lo);
}

function getEditionPriority(ed: CardEdition): number {
  if (ed === 'MALDITO') return 4;
  if (ed === 'HOLOGRAFICO') return 3;
  if (ed === 'FOIL') return 2;
  if (ed === 'CANTERANO') return 1;
  return 0;
}

function baseCardValue(card: PlayerCard): number {
  let ed = 0;
  if (card.edition === 'FOIL') ed = 20;
  else if (card.edition === 'HOLOGRAFICO') ed = 45;
  else if (card.edition === 'MALDITO') ed = 65;
  else if (card.edition === 'CANTERANO') ed = 12;
  const fisBonus = card.attributes.fisico >= 70 ? 4 : 0;
  const crackBonus = card.tags.includes('Crack') ? 8 : 0;
  return card.attributes.calidad + ed + fisBonus + crackBonus;
}

function scoreCardForBot(card: PlayerCard, botId: ArchetypeBotId): number {
  let score = baseCardValue(card);
  const isStar = isRareOrSuperiorOrFoilCard(card) || card.edition === 'HOLOGRAFICO' || card.edition === 'MALDITO';

  switch (botId) {
    case 'TIKI_TAKA':
      if (card.position === 'MED') score += 26;
      else if (card.position === 'DEL') score += 4;
      break;
    case 'CONTRAGOLPE':
      if (card.position === 'DEL') {
        score += 24 + (card.attributes.fisico >= 75 ? 18 : 0);
      } else if (card.position === 'DEF') {
        score += 14;
      } else if (card.position === 'MED') {
        score -= 4;
      }
      break;
    case 'MURO':
      if (card.position === 'DEF') {
        score += 24 + (card.attributes.fisico >= 60 ? 8 : 0);
      } else if (card.position === 'POR') {
        score += 20;
      }
      if (card.attributes.fisico >= 70) score += 8;
      if (card.tags.includes('Muro')) score += 6;
      break;
    case 'ESTRELLAS':
      if (isStar) score += 28;
      if (card.rarity === 'LEGENDARIA') score += 16;
      else if (card.rarity === 'RARA') score += 10;
      if (card.tags.includes('Crack')) score += 12;
      break;
    case 'AZAR':
      break;
  }

  return score;
}

function basePerkScore(perk: Perk): number {
  const eff = perk.specialEffect ?? 'NONE';
  if (eff === 'RULETA_X3_OR_PALO') return 26;
  if (eff === 'FALSO_9') return 48;
  if (eff === 'BARRILETE_CHANCE4_X3_PEGADA') return 42;
  if (eff === 'MANO_DE_DIOS_PALO_GOL') return 45;
  if (eff === 'REMATE_DEL_CHIPS_55') return 32;
  if (eff === 'NUEVE_TANQUE_50') return 30;
  if (eff === 'INYECCION_REVIVE_2') return 26;
  if (eff === 'SUERO_REVIVE_1') return 18;
  if (eff === 'PRIMA_POR_GOL_2') return 24;
  if (eff === 'ASPERSOR_2CARDS_X2_PEGADA') return 22;
  if (eff === 'LASER_VERDE_MULT3') return 20;
  if (eff === 'RONDO_ETERNO_PARED_CONTROL') return 34;
  if (eff === 'CAZAGOLES_CONTRA_GOALS_MULT') return 38;
  if (eff === 'FORTIN_INEXPUGNABLE_2DEF_WIN') return 34;
  if (eff === 'CLAUSULA_RESCISION_SHOP_MULT') return 34;
  if (eff === 'METRONOMO_CENTRO_4CARDS_2MED_MULT') return 32;
  if (eff === 'CAJA_B_MASIA_WIN_COINS') return 26;
  if (eff === 'CEREBRO_TOTAL_5CARDS_3MED_XMULT') return 58;
  if (eff === 'BALON_LARGO_FAST_CHIPS') return 28;
  if (eff === 'ZANCADA_SUPERSONICA_DEL_FIS75_MULT') return 32;
  if (eff === 'CONTRAGOLPE_QUIRURGICO_FAST_XMULT') return 60;
  if (eff === 'DOBLE_CERROJO_DEFPOR_CHIPS') return 28;
  if (eff === 'HORMIGON_ARMADO_RIVAL_PCT') return 30;
  if (eff === 'BUS_DOS_PISOS_3DEFPOR_XMULT') return 58;
  if (eff === 'OJEADOR_ELITE_RARE_DISCOUNT') return 26;
  if (eff === 'EGO_GALACTICO_SHORT_STAR_MULT') return 34;
  if (eff === 'TRIDENTE_GALACTICO_3STARS_XMULT') return 58;

  switch (perk.operation) {
    case 'x_mult':
      return perk.value * 40;
    case '+mult':
      return perk.value * 35;
    case 'rival_barra_pct':
      return Math.abs(perk.value) * 140;
    case '+fichas':
    default:
      return perk.value * 0.65;
  }
}

function scorePerkForBot(perk: Perk, botId: ArchetypeBotId): number {
  const base = basePerkScore(perk);
  if (botId === 'AZAR') return base;

  const arch = getPerkArchetype(perk);
  let bonus = 0;
  if (arch === botId) {
    bonus = ARCHETYPE_16_SET.has(perk.id) ? 75 : 60;
  } else if (arch === 'FLEX') {
    bonus = 12;
  } else {
    bonus = -10;
  }
  return base + bonus;
}

function sortPerksOptimalOrder(perks: readonly Perk[]): Perk[] {
  const rank = (op: Perk['operation']): number => {
    if (op === '+fichas') return 0;
    if (op === '+mult') return 1;
    if (op === 'x_mult') return 2;
    return 3;
  };
  return [...perks].sort((a, b) => rank(a.operation) - rank(b.operation));
}

function evalChainForMatch(
  matchState: MatchState,
  chain: readonly PlayerCard[],
  revulsivo: Revulsivo | null
): ChanceCalculation {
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
    isHomeGame:
      matchState.config.isHomeGame ?? matchState.config.matchNumber % 2 === 1,
    chanceNumber: matchState.history.length + 1,
    infiniteSeason: matchState.config.infiniteSeason ?? 0,
    totalRunGoals:
      (matchState.config.runGoalsBeforeMatch ?? 0) + matchState.golesUsuario,
  });
}

function pruneCandidatePoolForBot(
  available: readonly PlayerCard[],
  botId: ArchetypeBotId
): PlayerCard[] {
  if (available.length <= 8) return [...available];

  const picked = new Set<string>();
  const addTop = (cards: readonly PlayerCard[], limit: number) => {
    const sorted = [...cards].sort(
      (a, b) => scoreCardForBot(b, botId) - scoreCardForBot(a, botId)
    );
    for (const c of sorted.slice(0, limit)) {
      picked.add(c.id);
    }
  };

  if (botId === 'TIKI_TAKA') {
    addTop(available.filter((c) => c.position === 'MED'), 4);
    addTop(available.filter((c) => c.position === 'DEL'), 2);
    addTop(available.filter((c) => c.position === 'DEF'), 2);
  } else if (botId === 'CONTRAGOLPE') {
    addTop(available.filter((c) => c.position === 'DEL'), 3);
    addTop(available.filter((c) => c.position === 'DEF'), 3);
    addTop(available.filter((c) => c.position === 'MED'), 1);
    addTop(available.filter((c) => c.position === 'POR'), 1);
  } else if (botId === 'MURO') {
    addTop(available.filter((c) => c.position === 'POR'), 1);
    addTop(available.filter((c) => c.position === 'DEF'), 4);
    addTop(available.filter((c) => c.position === 'MED'), 2);
    addTop(available.filter((c) => c.position === 'DEL'), 1);
  } else {
    // ESTRELLAS: priorizar Rare / Legendary / Foil / Holo / Maldito / Crack
    const starCards = available.filter(
      (c) =>
        isRareOrSuperiorOrFoilCard(c) ||
        c.edition === 'HOLOGRAFICO' ||
        c.edition === 'MALDITO' ||
        c.tags.includes('Crack')
    );
    addTop(starCards, 5);
    addTop(available.filter((c) => c.position === 'DEL'), 2);
    addTop(available.filter((c) => c.position === 'MED'), 2);
    addTop(available.filter((c) => c.position === 'DEF'), 2);
  }

  // Asegurar cartas especiales en el pool
  for (const c of available) {
    if (picked.size >= 8) break;
    if (getEditionPriority(c.edition) >= 2) {
      picked.add(c.id);
    }
  }

  const pool = available.filter((c) => picked.has(c.id));
  if (pool.length <= 8) return pool;
  return pool
    .sort((a, b) => scoreCardForBot(b, botId) - scoreCardForBot(a, botId))
    .slice(0, 8);
}

function generateSubsets<T>(
  items: readonly T[],
  minLen: number,
  maxLen: number
): T[][] {
  const out: T[][] = [];
  const current: T[] = [];
  const clampedMax = Math.min(maxLen, items.length);
  const clampedMin = Math.min(minLen, clampedMax);

  function backtrack(start: number) {
    if (current.length >= clampedMin) {
      out.push([...current]);
    }
    if (current.length === clampedMax) return;
    for (let i = start; i < items.length; i++) {
      current.push(items[i]);
      backtrack(i + 1);
      current.pop();
    }
  }

  backtrack(0);
  return out;
}

function orderChainForBot(
  subset: readonly PlayerCard[],
  falso9Active: boolean,
  botId: ArchetypeBotId
): PlayerCard[][] {
  const pors = subset.filter((c) => c.position === 'POR');
  const defs = subset.filter((c) => c.position === 'DEF');
  const meds = subset.filter((c) => c.position === 'MED');
  const dels = subset.filter((c) => c.position === 'DEL');

  const variants: PlayerCard[][] = [];

  if (dels.length <= 1) {
    if (dels.length === 0 && falso9Active && meds.length >= 2) {
      const sortedMeds = [...meds].sort(
        (a, b) => a.attributes.calidad - b.attributes.calidad
      );
      variants.push([...pors, ...defs, ...sortedMeds]);
    } else {
      variants.push([...pors, ...defs, ...meds, ...dels]);
    }
  } else {
    const byCalidadAsc = [...dels].sort(
      (a, b) => a.attributes.calidad - b.attributes.calidad
    );
    variants.push([...pors, ...defs, ...meds, ...byCalidadAsc]);

    const tanqueDel = dels.find((d) => d.tags.includes('Tanque'));
    if (tanqueDel && tanqueDel.id !== byCalidadAsc[byCalidadAsc.length - 1].id) {
      const restDels = dels.filter((d) => d.id !== tanqueDel.id);
      variants.push([...pors, ...defs, ...meds, ...restDels, tanqueDel]);
    }
  }

  // En Contragolpe: probar salto directo DEF -> DEL (para Balón en Largo) y DEL con Físico >= 75 al final (para Zancada Supersónica)
  if (botId === 'CONTRAGOLPE' && defs.length >= 1 && dels.length >= 1) {
    if (meds.length >= 1) {
      variants.push([...pors, ...meds, ...defs, ...dels]);
    }
    const fastDel = dels.find((d) => d.attributes.fisico >= 75);
    if (fastDel && dels.length >= 2) {
      const restDels = dels.filter((d) => d.id !== fastDel.id);
      variants.push([...pors, ...defs, ...meds, ...restDels, fastDel]);
    }
  }

  return variants;
}

function getPreferredLengthRange(
  botId: ArchetypeBotId,
  matchState: MatchState,
  maxLen: number
): { minLen: number; maxLen: number } {
  const minLen = Math.min(2, maxLen);
  if (botId === 'CONTRAGOLPE') {
    // Favorece cadenas rápidas, pero si necesita potencia permite hasta maxLen
    return {
      minLen,
      maxLen: Math.min(maxLen, matchState.config.division >= 3 ? 4 : 3),
    };
  }
  if (botId === 'ESTRELLAS') {
    return { minLen, maxLen: Math.min(maxLen, 4) };
  }
  return { minLen, maxLen };
}

function getArchetypePlayPreferenceBonus(
  botId: ArchetypeBotId,
  ordered: readonly PlayerCard[],
  calc: ChanceCalculation,
  perks: readonly Perk[]
): number {
  let bonus = 0;
  const hasRondo = perks.some(
    (p) => p.specialEffect === 'RONDO_ETERNO_PARED_CONTROL'
  );
  const hasCajaB = perks.some(
    (p) => p.specialEffect === 'CAJA_B_MASIA_WIN_COINS'
  );
  const hasFortin = perks.some(
    (p) => p.specialEffect === 'FORTIN_INEXPUGNABLE_2DEF_WIN'
  );

  if (botId === 'TIKI_TAKA') {
    const medCount = ordered.filter((c) => c.position === 'MED').length;
    if (medCount >= 2) bonus += 8;
    if (
      (hasRondo || hasCajaB) &&
      (calc.tacticalSequence?.paredRapidaActive ||
        calc.pokerCombos?.some((c) => c.id === 'CONTROL_TOTAL'))
    ) {
      bonus += 25;
    }
  } else if (botId === 'CONTRAGOLPE') {
    if (ordered.length <= 3) bonus += 12;
  } else if (botId === 'MURO') {
    const defCount = ordered.filter((c) => c.position === 'DEF').length;
    if (hasFortin && defCount >= 2) bonus += 20;
    if (defCount >= 2) bonus += 8;
  } else if (botId === 'ESTRELLAS') {
    const starCount = ordered.filter((c) => isRareOrSuperiorOrFoilCard(c)).length;
    bonus += starCount * 6;
  }
  return bonus;
}

function selectChainForBot(
  matchState: MatchState,
  available: readonly PlayerCard[],
  botId: ArchetypeBotId,
  simRng: RogueFutRng
): PlayerCard[] {
  if (available.length <= 1) return [...available];

  const isExtraTime = matchState.status === 'EXTRA_TIME';
  const regularRemainingAfter = isExtraTime
    ? 0
    : Math.max(0, 4 - (matchState.history.length + 1));

  const budgetMaxLen =
    regularRemainingAfter > 0 &&
    available.length >= 2 * (1 + regularRemainingAfter)
      ? available.length - 2 * regularRemainingAfter
      : available.length;

  if (botId === 'AZAR') {
    const maxLen = Math.min(4, Math.max(2, budgetMaxLen), available.length);
    const minLen = Math.min(2, maxLen);
    const stream = simRng.stream('cosmetico');
    const len = minLen === maxLen ? minLen : stream.nextInt(minLen, maxLen);
    const pool = [...available];
    for (let i = pool.length - 1; i > 0; i--) {
      const j = stream.nextInt(0, i);
      const tmp = pool[i];
      pool[i] = pool[j];
      pool[j] = tmp;
    }
    return pool.slice(0, len);
  }

  const maxAllowedFormation = matchState.config.formation === '5-3-2' ? 6 : 5;
  const hardMax = Math.min(
    maxAllowedFormation,
    Math.max(2, budgetMaxLen),
    available.length
  );
  const { minLen, maxLen } = getPreferredLengthRange(botId, matchState, hardMax);
  const pool = pruneCandidatePoolForBot(available, botId);
  const falso9Active = matchState.perks.some((p) => p.specialEffect === 'FALSO_9');
  const activePerks = matchState.perks.slice(0, matchState.config.maxPerkSlots);

  let subsets = generateSubsets(pool, minLen, maxLen);
  if (subsets.length === 0) {
    subsets = generateSubsets(pool, Math.min(2, pool.length), hardMax);
  }

  let bestOverall: {
    chain: PlayerCard[];
    peligro: number;
    score: number;
  } | null = null;
  let bestSafeShortest: {
    chain: PlayerCard[];
    peligro: number;
    len: number;
    pref: number;
  } | null = null;

  const goalsNeeded = Math.max(
    0,
    matchState.golesRival + 1 - matchState.golesUsuario
  );
  const conserveCards =
    !isExtraTime && regularRemainingAfter > 0 && goalsNeeded >= 2;

  for (const sub of subsets) {
    if (sub.length === 6 && matchState.config.formation === '5-3-2') {
      if (!sub.some((c) => c.position === 'DEF')) continue;
    }
    const orderings = orderChainForBot(sub, falso9Active, botId);
    for (const ordered of orderings) {
      const calc = evalChainForMatch(matchState, ordered, null);
      const pref = getArchetypePlayPreferenceBonus(
        botId,
        ordered,
        calc,
        activePerks
      );
      const score = calc.peligro + pref * 0.25;
      if (!bestOverall || score > bestOverall.score) {
        bestOverall = {
          chain: ordered,
          peligro: calc.peligro,
          score,
        };
      }
      if (
        conserveCards &&
        ordered.length <= 3 &&
        calc.peligro >= calc.adjustedBarraRival * 1.15
      ) {
        if (
          !bestSafeShortest ||
          ordered.length < bestSafeShortest.len ||
          (ordered.length === bestSafeShortest.len &&
            pref > bestSafeShortest.pref) ||
          (ordered.length === bestSafeShortest.len &&
            pref === bestSafeShortest.pref &&
            calc.peligro > bestSafeShortest.peligro)
        ) {
          bestSafeShortest = {
            chain: ordered,
            peligro: calc.peligro,
            len: ordered.length,
            pref,
          };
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

/**
 * La formación se elige UNA vez al inicio de la run (bloqueada hasta el final).
 */
function pickStarterFormationForBot(
  botId: ArchetypeBotId,
  simRng: RogueFutRng
): FormationId {
  if (botId === 'AZAR') {
    const stream = simRng.stream('cosmetico');
    return ALL_FORMATIONS[stream.nextInt(0, ALL_FORMATIONS.length - 1)];
  }
  if (botId === 'TIKI_TAKA') return '3-5-2';
  if (botId === 'CONTRAGOLPE') return '4-3-3';
  if (botId === 'MURO') return '5-3-2';
  return '4-3-3'; // ESTRELLAS: delanteros estrella
}
function recordShopPerkOffers(
  run: RunState,
  perkStats: Map<string, PerkStatAcc>
): void {
  if (!run.shop) return;
  for (const offer of run.shop.perks) {
    const acc = perkStats.get(offer.perk.id);
    if (acc) {
      acc.offeredCount += 1;
    }
  }
}

function recordPerkPicked(
  perkId: string,
  perkStats: Map<string, PerkStatAcc>
): void {
  const acc = perkStats.get(perkId);
  if (acc) {
    acc.pickedCount += 1;
  }
}

function runShopAndPreMatchForBot(
  initialRun: RunState,
  botId: ArchetypeBotId,
  runRng: RogueFutRng,
  simRng: RogueFutRng,
  perkStats: Map<string, PerkStatAcc>
): RunState {
  let run = initialRun;

  if (run.phase === 'PROMOTED') {
    run = enterShopAfterPromotion(run, runRng);
    recordShopPerkOffers(run, perkStats);
  } else if (run.phase === 'SHOP') {
    recordShopPerkOffers(run, perkStats);
  }

  if (run.phase === 'SHOP' && run.shop) {
    if (botId === 'AZAR') {
      const stream = simRng.stream('cosmetico');

      // Talento aleatorio (50% si hay hueco y dinero)
      const affordablePerks = run.shop.perks.filter(
        (p) => !p.sold && run.coins >= p.price
      );
      if (
        affordablePerks.length > 0 &&
        run.perks.length < run.maxPerkSlots &&
        stream.next() < 0.5
      ) {
        const chosen =
          affordablePerks[stream.nextInt(0, affordablePerks.length - 1)];
        const beforeCount = run.perks.length;
        run = buyShopPerk(run, chosen.offerId, null);
        if (run.perks.length > beforeCount) {
          recordPerkPicked(chosen.perk.id, perkStats);
        }
      }

      // Cromo aleatorio (50%)
      if (run.shop && stream.next() < 0.5) {
        const activePerks = run.perks.slice(0, run.maxPerkSlots);
        const affordableCards = run.shop.cards.filter(
          (c) =>
            !c.sold &&
            run.coins >= getShopCardEffectivePrice(c, activePerks)
        );
        if (affordableCards.length > 0) {
          const offer =
            affordableCards[stream.nextInt(0, affordableCards.length - 1)];
          const samePosIndices: number[] = [];
          run.squad.forEach((c, idx) => {
            if (c.position === offer.card.position) samePosIndices.push(idx);
          });
          if (samePosIndices.length > 0) {
            const replaceIdx =
              samePosIndices[stream.nextInt(0, samePosIndices.length - 1)];
            run = buyShopCardAndReplace(run, offer.offerId, replaceIdx);
          }
        }
      }

      if (run.shop && canSkipShop(run.shop)) {
        const nonFoilIndices: number[] = [];
        run.squad.forEach((c, idx) => {
          if (c.edition === 'NORMAL') nonFoilIndices.push(idx);
        });
        if (nonFoilIndices.length > 0 && stream.next() < 0.5) {
          const foilIdx =
            nonFoilIndices[stream.nextInt(0, nonFoilIndices.length - 1)];
          run = applySkipShopReward(run, 'FOIL_UPGRADE', runRng, foilIdx);
        } else {
          run = applySkipShopReward(run, 'BONUS_COINS', runRng);
        }
      } else if (run.phase === 'SHOP') {
        if (run.activePack) run = dismissBoosterPack(run);
        run = advanceFromShopToNextMatch(run);
      }
    } else {
      // Bot especializado
      const tryBuyPerks = () => {
        if (!run.shop) return;
        const sortedOffers = [...run.shop.perks]
          .filter((p) => !p.sold && run.coins >= p.price)
          .sort(
            (a, b) =>
              scorePerkForBot(b.perk, botId) - scorePerkForBot(a.perk, botId)
          );

        for (const offer of sortedOffers) {
          if (run.coins < offer.price) continue;
          const offerScore = scorePerkForBot(offer.perk, botId);
          const isOwnArchetype = getPerkArchetype(offer.perk) === botId;

          if (run.perks.length < run.maxPerkSlots) {
            if (isOwnArchetype || offerScore >= 24 || run.division >= 2) {
              const beforeIds = new Set(run.perks.map((p) => p.id));
              run = buyShopPerk(run, offer.offerId, null);
              if (
                run.perks.some(
                  (p) => p.id === offer.perk.id && !beforeIds.has(p.id)
                )
              ) {
                recordPerkPicked(offer.perk.id, perkStats);
              }
            }
          } else {
            let worstIdx = 0;
            let worstScore = Infinity;
            run.perks.forEach((p, idx) => {
              const sc = scorePerkForBot(p, botId);
              if (sc < worstScore) {
                worstScore = sc;
                worstIdx = idx;
              }
            });
            const threshold = isOwnArchetype ? 6 : 16;
            if (offerScore > worstScore + threshold) {
              run = buyShopPerk(run, offer.offerId, worstIdx);
              if (run.perks[worstIdx]?.id === offer.perk.id) {
                recordPerkPicked(offer.perk.id, perkStats);
              }
            }
          }
        }
      };

      tryBuyPerks();

      // Si aún tiene hueco libre y no salió ningún Talento de su arquetipo, refrescar 1 vez
      if (run.shop && run.perks.length < run.maxPerkSlots) {
        const hasOwnOffer = run.shop.perks.some(
          (p) => !p.sold && getPerkArchetype(p.perk) === botId
        );
        if (!hasOwnOffer && run.coins >= run.shop.rerollCost + 6) {
          run = rerollShopInRun(run, runRng);
          recordShopPerkOffers(run, perkStats);
          tryBuyPerks();
        }
      }

      // Fichar cromos que mejoren al arquetipo
      if (run.shop) {
        const activePerks = run.perks.slice(0, run.maxPerkSlots);
        const sortedCards = [...run.shop.cards].sort(
          (a, b) =>
            scoreCardForBot(b.card, botId) - scoreCardForBot(a.card, botId)
        );
        for (const offer of sortedCards) {
          const effectivePrice = getShopCardEffectivePrice(offer, activePerks);
          if (offer.sold || run.coins < effectivePrice) continue;
          let bestReplaceIdx = -1;
          let bestGain = 0;
          run.squad.forEach((c, idx) => {
            if (c.position !== offer.card.position) return;
            const gain =
              scoreCardForBot(offer.card, botId) - scoreCardForBot(c, botId);
            if (gain > bestGain) {
              bestGain = gain;
              bestReplaceIdx = idx;
            }
          });
          if (bestReplaceIdx >= 0 && bestGain >= 6) {
            run = buyShopCardAndReplace(run, offer.offerId, bestReplaceIdx);
          }
        }
      }

      // Reponer revulsivos si gastados
      if (run.shop) {
        for (const slot of [1, 2, 0]) {
          if (run.revulsivos[slot]?.used && run.coins >= 8) {
            run = restockRevulsivoInShop(run, slot);
          }
        }
      }

      // Entrenar piezas clave del arquetipo si hay monedas
      let trainGuard = 0;
      const hasClausula = run.perks.some(
        (p) => p.specialEffect === 'CLAUSULA_RESCISION_SHOP_MULT'
      );
      const minReserve = hasClausula ? 6 : 11;
      while (run.shop && run.coins >= minReserve && trainGuard < 2) {
        trainGuard += 1;
        let targetIdx = -1;
        let bestTargetScore = -1;
        run.squad.forEach((c, idx) => {
          if (c.attributes.calidad >= 88) return;
          const cost = getCardLevelUpCost(c);
          if (run.coins < cost) return;
          const sc = scoreCardForBot(c, botId);
          if (sc > bestTargetScore) {
            bestTargetScore = sc;
            targetIdx = idx;
          }
        });
        if (targetIdx < 0) break;
        const before = run.coins;
        run = levelUpCardInShop(run, targetIdx);
        if (run.coins === before) break;
      }

      // Saltar tienda si no compró nada
      if (run.shop && canSkipShop(run.shop)) {
        const foilCandidates = run.squad
          .map((c, idx) => ({ c, idx }))
          .filter(({ c }) => c.edition === 'NORMAL')
          .sort(
            (a, b) =>
              scoreCardForBot(b.c, botId) - scoreCardForBot(a.c, botId)
          );
        if (
          foilCandidates.length > 0 &&
          (botId === 'ESTRELLAS' || run.coins >= 8)
        ) {
          run = applySkipShopReward(
            run,
            'FOIL_UPGRADE',
            runRng,
            foilCandidates[0].idx
          );
        } else {
          run = applySkipShopReward(run, 'BONUS_COINS', runRng);
        }
      } else if (run.phase === 'SHOP') {
        if (run.activePack) run = dismissBoosterPack(run);
        run = advanceFromShopToNextMatch(run);
      }
    }
  }

  if (run.phase === 'PRE_MATCH') {
    const perksToSet =
      botId === 'AZAR' ? run.perks : sortPerksOptimalOrder(run.perks);
    run = syncPreMatchEdits(run, run.squad, perksToSet);
  }

  return run;
}

function playMatchForBot(
  runInput: RunState,
  botId: ArchetypeBotId,
  simRng: RogueFutRng
): { runAfterMatch: RunState; matchWon: boolean } {
  let run = runInput;
  if (run.phase === 'PRE_MATCH') {
    run = startRunMatch(run);
  }
  const matchRng = new RogueFutRng(run.matchState.config.seed);

  let guard = 0;
  while (run.phase === 'IN_MATCH' && guard < 12) {
    guard += 1;
    let exhausted = new Set(run.matchState.exhaustedCardIds ?? []);
    let available = run.squad.filter((c) => !exhausted.has(c.id));

    if (botId !== 'AZAR' && available.length <= 4) {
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

    const chosenChain = selectChainForBot(
      run.matchState,
      available,
      botId,
      simRng
    );
    for (const card of chosenChain) {
      run = runInsertCardAt(run, card.id);
    }

    if (run.matchState.pendingChance) {
      const calc = run.matchState.pendingChance.calculation;
      const isExtraTime = run.matchState.status === 'EXTRA_TIME';
      const isRisky = calc.peligro < calc.adjustedBarraRival * 1.1;
      const stillNeedsGoals =
        run.matchState.golesUsuario <= run.matchState.golesRival;

      if (botId !== 'AZAR') {
        if (isExtraTime || (isRisky && stillNeedsGoals)) {
          let bestRevSlot: number | null = null;
          let bestRevRatio =
            calc.peligro / Math.max(1, calc.adjustedBarraRival);
          run.matchState.revulsivos.forEach((rev, slotIdx) => {
            if (rev.used) return;
            const withRev = evalChainForMatch(run.matchState, chosenChain, rev);
            const ratio =
              withRev.peligro / Math.max(1, withRev.adjustedBarraRival);
            if (ratio > bestRevRatio) {
              bestRevRatio = ratio;
              bestRevSlot = slotIdx;
            }
          });
          if (bestRevSlot !== null) {
            run = runSelectRevulsivo(run, bestRevSlot);
          }
        }
      } else if (
        (isExtraTime || run.matchState.history.length === 3) &&
        simRng.stream('cosmetico').next() < 0.5
      ) {
        const freeSlot = run.matchState.revulsivos.findIndex((r) => !r.used);
        if (freeSlot >= 0) {
          run = runSelectRevulsivo(run, freeSlot);
        }
      }
    }

    run = runResolveDuel(run, matchRng);
  }

  return {
    runAfterMatch: run,
    matchWon: run.matchState.status === 'VICTORIA',
  };
}

function padRight(s: string, len: number): string {
  return s.length >= len ? s : s + ' '.repeat(len - s.length);
}

function padLeft(s: string, len: number): string {
  return s.length >= len ? s : ' '.repeat(len - s.length) + s;
}

const ARCHETYPE_LABELS: Record<SimLang, Record<BuildArchetype, string>> = {
  es: {
    TIKI_TAKA: 'Tiki-Taka',
    CONTRAGOLPE: 'Contragolpe',
    MURO: 'Muro',
    ESTRELLAS: 'Estrellas',
    FLEX: 'Flex',
  },
  en: {
    TIKI_TAKA: 'Tiki-Taka',
    CONTRAGOLPE: 'Counter',
    MURO: 'The Wall',
    ESTRELLAS: 'Galácticos',
    FLEX: 'Flex',
  },
};

const BOT_LABELS: Record<SimLang, Record<ArchetypeBotId, string>> = {
  es: {
    TIKI_TAKA: 'Tiki-Taka',
    CONTRAGOLPE: 'Contragolpe',
    MURO: 'Muro',
    ESTRELLAS: 'Estrellas',
    AZAR: 'Azar (Control)',
  },
  en: {
    TIKI_TAKA: 'Tiki-Taka',
    CONTRAGOLPE: 'Counter',
    MURO: 'The Wall',
    ESTRELLAS: 'Galácticos',
    AZAR: 'Random (Control)',
  },
};

const RARITY_SHORT: Record<SimLang, Record<'COMUN' | 'RARA' | 'LEGENDARIA', string>> = {
  es: {
    COMUN: 'COM',
    RARA: 'RAR',
    LEGENDARIA: 'LEG',
  },
  en: {
    COMUN: 'COM',
    RARA: 'RAR',
    LEGENDARIA: 'LEG',
  },
};

export function formatArchetypeBalanceTextTable(
  report: Omit<ArchetypeBalanceReport, 'textTable'>,
  lang: SimLang = 'es'
): string {
  const perkMap = new Map(PERK_CATALOG.map((p) => [p.id, p]));
  const lines: string[] = [];

  if (lang === 'es') {
    lines.push(
      `=== SIMULACIÓN DE ARQUETIPOS ROGUEFUT (${report.runsPerBot} runs/bot · ${report.totalRuns} runs · 1 vida · ${report.durationMs.toFixed(0)} ms) ===`
    );
    lines.push(
      `Reglas activas: 16 Talentos de arquetipo + tienda de 2 ofertas · Semillas ARCH-SIM-001..${String(report.runsPerBot).padStart(3, '0')}`
    );
    lines.push('');
    lines.push('1) RESUMEN POR ARQUETIPO (BOT ESPECIALIZADO VS AZAR)');
    lines.push(
      'Bot              | Runs | Mediana | Media  |  %D2  |  %D3  |  %D4  | %D5+  |  %Vic | Tal.Arq'
    );
    lines.push(
      '-----------------+------+---------+--------+-------+-------+-------+-------+-------+--------'
    );
  } else {
    lines.push(
      `=== ROGUEFUT ARCHETYPE BALANCE SIMULATION (${report.runsPerBot} runs/bot · ${report.totalRuns} runs · 1 life · ${report.durationMs.toFixed(0)} ms) ===`
    );
    lines.push(
      `Active rules: 16 archetype Talents + 2-offer shop · Seeds ARCH-SIM-001..${String(report.runsPerBot).padStart(3, '0')}`
    );
    lines.push('');
    lines.push('1) SUMMARY BY ARCHETYPE (SPECIALIZED BOT VS RANDOM)');
    lines.push(
      'Bot              | Runs | Median  | Mean   |  %D2  |  %D3  |  %D4  | %D5+  | %Win  | ArchTal'
    );
    lines.push(
      '-----------------+------+---------+--------+-------+-------+-------+-------+-------+--------'
    );
  }

  for (const b of report.bots) {
    lines.push(
      `${padRight(BOT_LABELS[lang][b.botId], 16)} | ${padLeft(String(b.runsCount), 4)} | ${padLeft(b.medianMatches.toFixed(1), 7)} | ${padLeft(b.avgMatches.toFixed(2), 6)} | ${padLeft(`${b.pctReachD2.toFixed(1)}%`, 5)} | ${padLeft(`${b.pctReachD3.toFixed(1)}%`, 5)} | ${padLeft(`${b.pctReachD4.toFixed(1)}%`, 5)} | ${padLeft(`${b.pctReachD5.toFixed(1)}%`, 5)} | ${padLeft(`${b.matchWinRatePct.toFixed(1)}%`, 5)} | ${padLeft(b.avgOnArchetypePerks.toFixed(2), 7)}`
    );
  }
  lines.push('');

  const renderPerkSection = (
    title: string,
    rows: readonly PerkBalanceStatRow[]
  ) => {
    lines.push(title);
    if (lang === 'es') {
      lines.push(
        'Arquetipo   | Rar | Talento                    | Eleg/Ofr  | %Elecc | Runs | PartMed |  ΔArq  | %D4'
      );
      lines.push(
        '------------+-----+----------------------------+-----------+--------+------+---------+--------+------'
      );
    } else {
      lines.push(
        'Archetype   | Rar | Talent                     | Pick/Ofr  | %Pick  | Runs | AvgMat  | ΔArch  | %D4'
      );
      lines.push(
        '------------+-----+----------------------------+-----------+--------+------+---------+--------+------'
      );
    }

    for (const row of rows) {
      const perk = perkMap.get(row.perkId);
      const rawName = perk ? getLocalizedPerkText(perk, lang).name : row.perkId;
      const name = rawName.length > 26 ? `${rawName.slice(0, 25)}…` : rawName;
      const archLabel = ARCHETYPE_LABELS[lang][row.archetype];
      const rarLabel = RARITY_SHORT[lang][row.rarity];
      const pickRatio = `${row.pickedCount}/${row.offeredCount}`;
      const pickPct =
        row.offeredCount > 0 ? `${row.pickRatePct.toFixed(1)}%` : '—';
      const avgMat =
        row.runsEquipped > 0 ? row.avgMatchesWithPerk.toFixed(2) : '—';
      const deltaStr =
        row.runsEquipped > 0
          ? `${row.deltaMatchesVsArchetype >= 0 ? '+' : ''}${row.deltaMatchesVsArchetype.toFixed(2)}`
          : '—';
      const d4Str =
        row.runsEquipped > 0 ? `${row.pctReachD4WithPerk.toFixed(1)}%` : '—';

      lines.push(
        `${padRight(archLabel, 11)} | ${rarLabel} | ${padRight(name, 26)} | ${padLeft(pickRatio, 9)} | ${padLeft(pickPct, 6)} | ${padLeft(String(row.runsEquipped), 4)} | ${padLeft(avgMat, 7)} | ${padLeft(deltaStr, 6)} | ${padLeft(d4Str, 5)}`
      );
    }
    lines.push('');
  };

  renderPerkSection(
    lang === 'es'
      ? '2) LOS 16 TALENTOS DE ARQUETIPO (TASA DE ELECCIÓN Y PARTIDOS MEDIOS EQUIPADO)'
      : '2) THE 16 ARCHETYPE TALENTS (PICK RATE AND AVG MATCHES WHEN EQUIPPED)',
    report.archetype16Perks
  );

  renderPerkSection(
    lang === 'es'
      ? `3) CATÁLOGO COMPLETO DE TALENTOS (${report.allPerks.length} · ORDENADOS POR PARTIDOS MEDIOS)`
      : `3) FULL TALENT CATALOG (${report.allPerks.length} · SORTED BY AVG MATCHES)`,
    report.allPerks
  );

  return lines.join('\n');
}

export function createArchetypeBalanceRunner(
  numRunsPerBot = 100,
  batchSize = 5
): ArchetypeBalanceStepRunner {
  const seeds = makeArchetypeSeeds(numRunsPerBot);
  const startTime = performance.now();

  const botAccMap = new Map<ArchetypeBotId, BotAcc>();
  for (const botId of ARCHETYPE_BOT_ORDER) {
    botAccMap.set(botId, {
      botId,
      runsCount: 0,
      matchesPerRun: [],
      totalMatchesPlayed: 0,
      totalMatchesWon: 0,
      reachDivCounts: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
      onArchetypePerksSum: 0,
    });
  }

  const perkStatMap = new Map<string, PerkStatAcc>();
  for (const perk of PERK_CATALOG) {
    perkStatMap.set(perk.id, {
      perkId: perk.id,
      offeredCount: 0,
      pickedCount: 0,
      runsEquipped: 0,
      matchesSum: 0,
      reachedD4Count: 0,
    });
  }

  interface BatchTask {
    botId: ArchetypeBotId;
    seeds: string[];
  }

  const batches: BatchTask[] = [];
  for (const botId of ARCHETYPE_BOT_ORDER) {
    for (let i = 0; i < seeds.length; i += batchSize) {
      batches.push({
        botId,
        seeds: seeds.slice(i, i + batchSize),
      });
    }
  }

  const totalRuns = ARCHETYPE_BOT_ORDER.length * seeds.length;
  let completedBatches = 0;
  let completedRuns = 0;

  const executeRun = (seed: string, botId: ArchetypeBotId) => {
    const botAcc = botAccMap.get(botId)!;
    const simRng = new RogueFutRng(`${seed}-ARCHBOT-${botId}`);
    let run = createInitialRun(seed);

    // Registrar las 3 ofertas iniciales y elegir según bot
    const starterOffers = run.starterPerkOffers ?? [];
    for (const offer of starterOffers) {
      const acc = perkStatMap.get(offer.id);
      if (acc) acc.offeredCount += 1;
    }

    if (run.phase === 'STARTER_PICK' && starterOffers.length > 0) {
      let chosenStarter = starterOffers[0];
      if (botId === 'AZAR') {
        chosenStarter =
          starterOffers[
            simRng.stream('cosmetico').nextInt(0, starterOffers.length - 1)
          ];
      } else {
        chosenStarter = [...starterOffers].sort(
          (a, b) => scorePerkForBot(b, botId) - scorePerkForBot(a, botId)
        )[0];
      }
      run = chooseStarterPerk(run, chosenStarter.id);
      recordPerkPicked(chosenStarter.id, perkStatMap);
    }

    if (run.phase === 'PRE_MATCH') {
      run = chooseStarterFormation(run, pickStarterFormationForBot(botId, simRng));
    }

    // Modo 1 vida
    run = {
      ...run,
      lives: 1,
      maxLives: 1,
      matchState: { ...run.matchState, lives: 1 },
    };

    const runRng = new RogueFutRng(run.runSeed);
    const recordedDivs = new Set<number>();
    const equippedPerkIdsInRun = new Set<string>();
    for (const p of run.perks) equippedPerkIdsInRun.add(p.id);

    let matchesInRun = 0;
    let winsInRun = 0;
    let loopGuard = 0;

    while (run.phase !== 'GAME_OVER' && loopGuard < 40) {
      loopGuard += 1;

      if (
        run.phase === 'SHOP' ||
        run.phase === 'PROMOTED' ||
        run.phase === 'PRE_MATCH'
      ) {
        run = runShopAndPreMatchForBot(run, botId, runRng, simRng, perkStatMap);
      }

      for (const p of run.perks) equippedPerkIdsInRun.add(p.id);

      if (run.division > SIM_MAX_DIVISION) {
        break;
      }

      if (!recordedDivs.has(run.division)) {
        recordedDivs.add(run.division);
        botAcc.reachDivCounts[run.division] =
          (botAcc.reachDivCounts[run.division] ?? 0) + 1;
      }

      const { runAfterMatch, matchWon } = playMatchForBot(run, botId, simRng);
      run = runAfterMatch;
      matchesInRun += 1;
      if (matchWon) winsInRun += 1;

      if (run.phase === 'POST_MATCH') {
        run = proceedAfterPostMatch(run, runRng);
        if (run.phase === 'PROMOTED' && run.division === 4) {
          if (!recordedDivs.has(5)) {
            recordedDivs.add(5);
            botAcc.reachDivCounts[5] = (botAcc.reachDivCounts[5] ?? 0) + 1;
          }
        }
      }

      if (run.phase === 'PROMOTED') {
        run = enterShopAfterPromotion(run, runRng);
        recordShopPerkOffers(run, perkStatMap);
        if (run.division > SIM_MAX_DIVISION) {
          break;
        }
        if (!recordedDivs.has(run.division)) {
          recordedDivs.add(run.division);
          botAcc.reachDivCounts[run.division] =
            (botAcc.reachDivCounts[run.division] ?? 0) + 1;
        }
      }
    }

    const reachedD4 = recordedDivs.has(4);
    botAcc.runsCount += 1;
    botAcc.matchesPerRun.push(matchesInRun);
    botAcc.totalMatchesPlayed += matchesInRun;
    botAcc.totalMatchesWon += winsInRun;

    const onArchCount = run.perks.filter(
      (p) => getPerkArchetype(p) === botId
    ).length;
    botAcc.onArchetypePerksSum += onArchCount;

    for (const perkId of equippedPerkIdsInRun) {
      const pAcc = perkStatMap.get(perkId);
      if (pAcc) {
        pAcc.runsEquipped += 1;
        pAcc.matchesSum += matchesInRun;
        if (reachedD4) pAcc.reachedD4Count += 1;
      }
    }
  };

  return {
    totalBatches: batches.length,
    totalRuns,
    getCompletedBatches: () => completedBatches,
    getCompletedRuns: () => completedRuns,
    getCurrentBotId: () => batches[completedBatches]?.botId ?? null,
    getProgressPct: () =>
      totalRuns > 0 ? Math.round((completedRuns / totalRuns) * 100) : 100,
    isDone: () => completedBatches >= batches.length,
    runNextBatch: () => {
      const batch = batches[completedBatches];
      if (!batch) return;
      for (const seed of batch.seeds) {
        executeRun(seed, batch.botId);
        completedRuns += 1;
      }
      completedBatches += 1;
    },
    finalize: (lang: SimLang = 'es') => {
      const durationMs = Math.round((performance.now() - startTime) * 100) / 100;

      const bots: ArchetypeBotSummary[] = ARCHETYPE_BOT_ORDER.map((botId) => {
        const acc = botAccMap.get(botId)!;
        const n = Math.max(1, acc.runsCount);
        return {
          botId,
          runsCount: acc.runsCount,
          medianMatches: computePercentile(acc.matchesPerRun, 50),
          avgMatches: acc.totalMatchesPlayed / n,
          avgWins: acc.totalMatchesWon / n,
          pctReachD2: ((acc.reachDivCounts[2] ?? 0) / n) * 100,
          pctReachD3: ((acc.reachDivCounts[3] ?? 0) / n) * 100,
          pctReachD4: ((acc.reachDivCounts[4] ?? 0) / n) * 100,
          pctReachD5: ((acc.reachDivCounts[5] ?? 0) / n) * 100,
          matchWinRatePct:
            acc.totalMatchesPlayed > 0
              ? (acc.totalMatchesWon / acc.totalMatchesPlayed) * 100
              : 0,
          avgOnArchetypePerks: acc.onArchetypePerksSum / n,
        };
      });

      const botAvgByArch = new Map<BuildArchetype, number>();
      let specializedSum = 0;
      let specializedCount = 0;
      for (const b of bots) {
        if (b.botId !== 'AZAR') {
          botAvgByArch.set(b.botId, b.avgMatches);
          specializedSum += b.avgMatches;
          specializedCount += 1;
        }
      }
      const specializedAvg =
        specializedCount > 0 ? specializedSum / specializedCount : 0;

      const allRows: PerkBalanceStatRow[] = PERK_CATALOG.map((perk) => {
        const acc = perkStatMap.get(perk.id)!;
        const arch = getPerkArchetype(perk);
        const avgWithPerk =
          acc.runsEquipped > 0 ? acc.matchesSum / acc.runsEquipped : 0;
        const baseline = botAvgByArch.get(arch) ?? specializedAvg;
        return {
          perkId: perk.id,
          archetype: arch,
          rarity: perk.rarity ?? 'COMUN',
          isNewArchetypePerk: ARCHETYPE_16_SET.has(perk.id),
          offeredCount: acc.offeredCount,
          pickedCount: acc.pickedCount,
          pickRatePct:
            acc.offeredCount > 0
              ? (acc.pickedCount / acc.offeredCount) * 100
              : 0,
          runsEquipped: acc.runsEquipped,
          avgMatchesWithPerk: avgWithPerk,
          deltaMatchesVsArchetype:
            acc.runsEquipped > 0 ? avgWithPerk - baseline : 0,
          pctReachD4WithPerk:
            acc.runsEquipped > 0
              ? (acc.reachedD4Count / acc.runsEquipped) * 100
              : 0,
        };
      });

      const archetype16Perks = ARCHETYPE_16_PERK_IDS.map(
        (id) => allRows.find((r) => r.perkId === id)!
      );

      const allPerksSorted = [...allRows].sort((a, b) => {
        if (a.runsEquipped === 0 && b.runsEquipped > 0) return 1;
        if (b.runsEquipped === 0 && a.runsEquipped > 0) return -1;
        if (b.avgMatchesWithPerk !== a.avgMatchesWithPerk) {
          return b.avgMatchesWithPerk - a.avgMatchesWithPerk;
        }
        return b.pickRatePct - a.pickRatePct;
      });

      const baseReport: Omit<ArchetypeBalanceReport, 'textTable'> = {
        runsPerBot: numRunsPerBot,
        totalRuns,
        maxSimulatedDivision: SIM_MAX_DIVISION,
        durationMs,
        bots,
        archetype16Perks,
        allPerks: allPerksSorted,
      };

      return {
        ...baseReport,
        textTable: formatArchetypeBalanceTextTable(baseReport, lang),
      };
    },
  };
}


// ───────────────────────────────────────────────────────────────────────────
// Simulación de equilibrio por FORMACIÓN (v2.8.0: formación = mazo inicial fijo)
// ───────────────────────────────────────────────────────────────────────────

export const FORMATION_SIM_ORDER: readonly FormationId[] = [
  '4-4-2',
  '4-3-3',
  '3-5-2',
  '5-3-2',
];

const FORMATION_SIM_MAX_DIVISION = 4;
const FORMATION_SIM_BOTS: readonly ArchetypeBotId[] = [
  'TIKI_TAKA',
  'CONTRAGOLPE',
  'MURO',
  'ESTRELLAS',
];

export interface FormationBalanceRow {
  formation: FormationId;
  runsCount: number;
  /** Winrate (%) por división 1..4 (null si no se jugó ningún partido). */
  winratePctByDivision: Record<1 | 2 | 3 | 4, number | null>;
  matchesByDivision: Record<1 | 2 | 3 | 4, number>;
  avgMatchesWon: number;
  avgMatchesPlayed: number;
  overallWinratePct: number;
  /** Peligro medio por ocasión resuelta. */
  avgPeligro: number;
  pctReachD2: number;
  pctReachD3: number;
  pctReachD4: number;
}

export interface FormationBalanceReport {
  runsPerFormation: number;
  totalRuns: number;
  durationMs: number;
  rows: FormationBalanceRow[];
  textTable: string;
}

export interface FormationBalanceStepRunner {
  totalBatches: number;
  totalRuns: number;
  getCompletedBatches: () => number;
  getCompletedRuns: () => number;
  getCurrentFormation: () => FormationId | null;
  getProgressPct: () => number;
  isDone: () => boolean;
  runNextBatch: () => void;
  finalize: (lang?: SimLang) => FormationBalanceReport;
}

interface FormationAcc {
  runsCount: number;
  winsByDiv: Record<1 | 2 | 3 | 4, number>;
  playedByDiv: Record<1 | 2 | 3 | 4, number>;
  reachDiv: Record<1 | 2 | 3 | 4, number>;
  peligroSum: number;
  peligroCount: number;
}

export function formatFormationBalanceTextTable(
  report: Omit<FormationBalanceReport, 'textTable'>,
  lang: SimLang = 'es'
): string {
  const lines: string[] = [];
  const pct = (v: number | null) => (v === null ? '—' : `${v.toFixed(1)}%`);
  if (lang === 'es') {
    lines.push(
      `=== EQUILIBRIO POR FORMACIÓN (${report.runsPerFormation} runs/formación · ${report.totalRuns} runs · 1 vida · D1-D4 · ${report.durationMs.toFixed(0)} ms) ===`
    );
    lines.push(
      'Mismas semillas FORM-SIM-001.. y mismos bots (Tiki/Contra/Muro/Estrellas rotando) para todas las formaciones; solo cambia el mazo inicial y su bonus.'
    );
    lines.push('');
    lines.push(
      'Formación | Runs |  WR D1 |  WR D2 |  WR D3 |  WR D4 | WR total | Gan./run | Part./run | Peligro medio | %D2   | %D3   | %D4'
    );
  } else {
    lines.push(
      `=== FORMATION BALANCE (${report.runsPerFormation} runs/formation · ${report.totalRuns} runs · 1 life · D1-D4 · ${report.durationMs.toFixed(0)} ms) ===`
    );
    lines.push(
      'Same seeds FORM-SIM-001.. and same bots (Tiki/Counter/Wall/Galácticos rotating) for every formation; only the starting deck and its bonus change.'
    );
    lines.push('');
    lines.push(
      'Formation | Runs |  WR D1 |  WR D2 |  WR D3 |  WR D4 | WR total | Wins/run | Played/run | Avg Danger   | %D2   | %D3   | %D4'
    );
  }
  lines.push(
    '----------+------+--------+--------+--------+--------+----------+----------+-----------+---------------+-------+-------+------'
  );
  for (const r of report.rows) {
    lines.push(
      `${padRight(r.formation, 9)} | ${padLeft(String(r.runsCount), 4)} | ${padLeft(pct(r.winratePctByDivision[1]), 6)} | ${padLeft(pct(r.winratePctByDivision[2]), 6)} | ${padLeft(pct(r.winratePctByDivision[3]), 6)} | ${padLeft(pct(r.winratePctByDivision[4]), 6)} | ${padLeft(pct(r.overallWinratePct), 8)} | ${padLeft(r.avgMatchesWon.toFixed(2), 8)} | ${padLeft(r.avgMatchesPlayed.toFixed(2), 9)} | ${padLeft(r.avgPeligro.toFixed(1), 13)} | ${padLeft(`${r.pctReachD2.toFixed(0)}%`, 5)} | ${padLeft(`${r.pctReachD3.toFixed(0)}%`, 5)} | ${padLeft(`${r.pctReachD4.toFixed(0)}%`, 4)}`
    );
  }
  return lines.join('\n');
}

export function createFormationBalanceRunner(
  numRunsPerFormation = 100,
  batchSize = 5
): FormationBalanceStepRunner {
  const seeds = Array.from(
    { length: numRunsPerFormation },
    (_, idx) => `FORM-SIM-${String(idx + 1).padStart(3, '0')}`
  );
  const startTime = performance.now();
  const divKeys = [1, 2, 3, 4] as const;

  const accs = new Map<FormationId, FormationAcc>();
  for (const f of FORMATION_SIM_ORDER) {
    accs.set(f, {
      runsCount: 0,
      winsByDiv: { 1: 0, 2: 0, 3: 0, 4: 0 },
      playedByDiv: { 1: 0, 2: 0, 3: 0, 4: 0 },
      reachDiv: { 1: 0, 2: 0, 3: 0, 4: 0 },
      peligroSum: 0,
      peligroCount: 0,
    });
  }

  interface Batch {
    formation: FormationId;
    seedIdx: number[];
  }
  const batches: Batch[] = [];
  for (const formation of FORMATION_SIM_ORDER) {
    for (let i = 0; i < seeds.length; i += batchSize) {
      const idxs: number[] = [];
      for (let j = i; j < Math.min(seeds.length, i + batchSize); j++) idxs.push(j);
      batches.push({ formation, seedIdx: idxs });
    }
  }

  const totalRuns = FORMATION_SIM_ORDER.length * seeds.length;
  let completedBatches = 0;
  let completedRuns = 0;
  const emptyPerkStats = new Map<string, PerkStatAcc>();

  const executeRun = (seedIdx: number, formation: FormationId) => {
    const seed = seeds[seedIdx];
    const acc = accs.get(formation)!;
    // Mismo bot para la misma semilla en todas las formaciones (comparación pareada)
    const botId = FORMATION_SIM_BOTS[seedIdx % FORMATION_SIM_BOTS.length];
    const simRng = new RogueFutRng(`${seed}-FORMBOT-${botId}`);

    let run = createInitialRun(seed);

    const offers = run.starterPerkOffers ?? [];
    if (run.phase === 'STARTER_PICK' && offers.length > 0) {
      const chosen = [...offers].sort(
        (a, b) => scorePerkForBot(b, botId) - scorePerkForBot(a, botId)
      )[0];
      run = chooseStarterPerk(run, chosen.id);
    }
    run = chooseStarterFormation(run, formation);
    run = {
      ...run,
      lives: 1,
      maxLives: 1,
      matchState: { ...run.matchState, lives: 1 },
    };

    const runRng = new RogueFutRng(run.runSeed);
    const reached = new Set<number>();
    let guard = 0;

    while (run.phase !== 'GAME_OVER' && guard < 40) {
      guard += 1;
      if (
        run.phase === 'SHOP' ||
        run.phase === 'PROMOTED' ||
        run.phase === 'PRE_MATCH'
      ) {
        run = runShopAndPreMatchForBot(run, botId, runRng, simRng, emptyPerkStats);
      }
      if (run.division > FORMATION_SIM_MAX_DIVISION) break;
      reached.add(run.division);

      const division = run.division as 1 | 2 | 3 | 4;
      const { runAfterMatch, matchWon } = playMatchForBot(run, botId, simRng);
      run = runAfterMatch;
      acc.playedByDiv[division] += 1;
      if (matchWon) acc.winsByDiv[division] += 1;
      for (const rec of run.matchState.history) {
        acc.peligroSum += rec.calculation.peligro;
        acc.peligroCount += 1;
      }

      if (run.phase === 'POST_MATCH') {
        run = proceedAfterPostMatch(run, runRng);
      }
      if (run.phase === 'PROMOTED') {
        run = enterShopAfterPromotion(run, runRng);
        if (run.division > FORMATION_SIM_MAX_DIVISION) break;
      }
    }

    acc.runsCount += 1;
    for (const d of divKeys) {
      if (reached.has(d)) acc.reachDiv[d] += 1;
    }
  };

  return {
    totalBatches: batches.length,
    totalRuns,
    getCompletedBatches: () => completedBatches,
    getCompletedRuns: () => completedRuns,
    getCurrentFormation: () => batches[completedBatches]?.formation ?? null,
    getProgressPct: () =>
      totalRuns > 0 ? Math.round((completedRuns / totalRuns) * 100) : 100,
    isDone: () => completedBatches >= batches.length,
    runNextBatch: () => {
      const batch = batches[completedBatches];
      if (!batch) return;
      for (const idx of batch.seedIdx) {
        executeRun(idx, batch.formation);
        completedRuns += 1;
      }
      completedBatches += 1;
    },
    finalize: (lang: SimLang = 'es') => {
      const durationMs = Math.round((performance.now() - startTime) * 100) / 100;
      const rows: FormationBalanceRow[] = FORMATION_SIM_ORDER.map((formation) => {
        const a = accs.get(formation)!;
        const n = Math.max(1, a.runsCount);
        const totalWins = divKeys.reduce((s, d) => s + a.winsByDiv[d], 0);
        const totalPlayed = divKeys.reduce((s, d) => s + a.playedByDiv[d], 0);
        const wr = (d: 1 | 2 | 3 | 4) =>
          a.playedByDiv[d] > 0 ? (a.winsByDiv[d] / a.playedByDiv[d]) * 100 : null;
        return {
          formation,
          runsCount: a.runsCount,
          winratePctByDivision: { 1: wr(1), 2: wr(2), 3: wr(3), 4: wr(4) },
          matchesByDivision: { ...a.playedByDiv },
          avgMatchesWon: totalWins / n,
          avgMatchesPlayed: totalPlayed / n,
          overallWinratePct: totalPlayed > 0 ? (totalWins / totalPlayed) * 100 : 0,
          avgPeligro: a.peligroCount > 0 ? a.peligroSum / a.peligroCount : 0,
          pctReachD2: (a.reachDiv[2] / n) * 100,
          pctReachD3: (a.reachDiv[3] / n) * 100,
          pctReachD4: (a.reachDiv[4] / n) * 100,
        };
      });
      const base = {
        runsPerFormation: numRunsPerFormation,
        totalRuns,
        durationMs,
        rows,
      };
      return { ...base, textTable: formatFormationBalanceTextTable(base, lang) };
    },
  };
}