import { PERK_BALANCE } from './data/perksData';
import {
  calculateChance,
  clampAttribute,
  computeBarraRival,
  getDivisionInfo,
  getInfiniteSeason,
  resolveDuel,
  round2,
} from './formulas';
import { RogueFutRng } from './rng';
import {
  BossModifierId,
  ChanceRecord,
  FormationId,
  MatchConfig,
  MatchState,
  MatchType,
  PendingChance,
  Perk,
  PlayerCard,
  Revulsivo,
} from './types';

export const SQUAD_SIZE = 11;
export const REGULAR_CHANCES = 4;

/**
 * Samples base chain length L using the 'partido' stream:
 * L=2: 30%, L=3: 45%, L=4: 25%.
 */
export function rollBaseChainLength(rng: RogueFutRng): number {
  const r = rng.stream('partido').next();
  if (r < 0.3) return 2;
  if (r < 0.75) return 3;
  return 4;
}

/**
 * Checks whether Formation 5-3-2 grants +1 chain length (>= 3 DEF in starting XI).
 */
export function hasFiveThreeTwoBonus(
  squad: readonly PlayerCard[],
  formation: FormationId
): boolean {
  if (formation !== '5-3-2') return false;
  const defCount = squad.filter((c) => c.position === 'DEF').length;
  return defCount >= 3;
}

/**
 * Extracts L cards from the 11-card circular queue starting at cursor,
 * returning the extracted chain and the wrapped next cursor.
 */
export function extractFromCircularQueue(
  squad: readonly PlayerCard[],
  cursor: number,
  length: number
): { chain: PlayerCard[]; nextCursor: number } {
  if (squad.length !== SQUAD_SIZE) {
    throw new Error(`Squad must contain exactly ${SQUAD_SIZE} cards`);
  }
  if (length <= 0) {
    throw new Error(`Chain length must be positive, got ${length}`);
  }

  const normalizedCursor = ((cursor % SQUAD_SIZE) + SQUAD_SIZE) % SQUAD_SIZE;
  const chain: PlayerCard[] = [];

  for (let i = 0; i < length; i++) {
    const idx = (normalizedCursor + i) % SQUAD_SIZE;
    chain.push(squad[idx]);
  }

  const nextCursor = (normalizedCursor + length) % SQUAD_SIZE;
  return { chain, nextCursor };
}

export const BOSS_GOALS_REDUCTION = 1;
export const BOSS_MIN_GOALS = 1;

/**
 * Samples GolesRival deterministically from the 'partido' stream
 * if no explicit override is provided:
 * - Division 1 Match 1 (normal): 0-1
 * - Division 1 Match 2 (mini-jefe): 1-2
 * - Division 1 Match 3 (jefe): base (0-2) + 1 -> 1-3
 * - Division 2+ (normal / mini-jefe): 0-3
 * - Division 2+ (jefe, incluido REGIMEN_PENALTIES_2): max(BOSS_MIN_GOALS, golesRival - BOSS_GOALS_REDUCTION) -> 1-2
 */
export function rollGolesRival(
  rng: RogueFutRng,
  division: number,
  matchType: MatchType = 'normal',
  bossModifier: BossModifierId = 'NONE'
): number {
  const r = rng.stream('partido').next();

  let golesRival: number;
  // Equipo del Régimen: +2 goles de penalti desde el inicio (2-3 goles antes de reducción de jefe)
  if (bossModifier === 'REGIMEN_PENALTIES_2') {
    const base = r < 0.5 ? 0 : 1;
    golesRival = base + 2;
  } else if (division <= 1) {
    if (matchType === 'normal') {
      golesRival = r < 0.45 ? 0 : 1;
    } else if (matchType === 'mini-jefe') {
      golesRival = r < 0.5 ? 1 : 2;
    } else {
      // Jefe D1: GolesRival + 1 (1..3)
      const base = r < 0.35 ? 0 : r < 0.85 ? 1 : 2;
      golesRival = Math.min(3, base + 1);
    }
  } else if (matchType === 'jefe') {
    const base = r < 0.35 ? 1 : 2;
    golesRival = Math.min(3, base + 1);
  } else if (r < 0.15) {
    golesRival = 0;
  } else if (r < 0.55) {
    golesRival = 1;
  } else if (r < 0.9) {
    golesRival = 2;
  } else {
    golesRival = 3;
  }

  if (matchType === 'jefe' && division >= 2) {
    golesRival = Math.max(BOSS_MIN_GOALS, golesRival - BOSS_GOALS_REDUCTION);
  }

  return golesRival;
}

export function createMatchState(
  config: MatchConfig,
  squad: readonly PlayerCard[],
  perks: readonly Perk[],
  revulsivos: readonly Revulsivo[],
  rng: RogueFutRng,
  lives = 1
): MatchState {
  if (squad.length !== SQUAD_SIZE) {
    throw new Error(`Match requires exactly ${SQUAD_SIZE} cards in squad`);
  }

  const maxSlots = Math.max(1, Math.min(5, config.maxPerkSlots));
  const activePerks = perks.slice(0, maxSlots).map((p) => ({ ...p }));
  const bench = revulsivos.slice(0, 3).map((r) => ({ ...r, used: false }));
  const bossModifier = config.bossModifier ?? 'NONE';
  const infiniteSeason = config.infiniteSeason ?? getInfiniteSeason(config.division);

  const dailyModifierId = config.dailyModifierId ?? null;
  const baseGolesRival =
    config.golesRivalOverride !== undefined && config.golesRivalOverride !== null
      ? Math.max(0, Math.min(4, Math.round(config.golesRivalOverride)))
      : rollGolesRival(rng, config.division, config.matchType, bossModifier);
  const golesRival =
    dailyModifierId === 'FIEBRE_DE_GOLES'
      ? Math.min(4, baseGolesRival + 1)
      : baseGolesRival;

  const baseRawBarraRival = computeBarraRival(
    config.division,
    config.matchNumber,
    config.matchType
  );
  const rawBarraRival =
    dailyModifierId === 'BOLSILLOS_LLENOS' || dailyModifierId === 'CESPED_RAPIDO'
      ? round2(baseRawBarraRival * 1.15)
      : baseRawBarraRival;
  const maletin25 = activePerks.some(
    (p) => p.specialEffect === 'MALETIN_KICKOFF_25'
  );
  const maletin15 = activePerks.some(
    (p) => p.specialEffect === 'MALETIN_KICKOFF_15'
  );
  const maletinApplied = maletin25 || maletin15;
  const barraRivalBase = maletin25
    ? round2(rawBarraRival * 0.75)
    : maletin15
    ? round2(rawBarraRival * 0.85)
    : rawBarraRival;

  return {
    config: {
      ...config,
      maxPerkSlots: maxSlots,
      infiniteSeason,
      isHomeGame: config.isHomeGame ?? config.matchNumber % 2 === 1,
    },
    divisionInfo: getDivisionInfo(config.division),
    squad: squad.map((c) => ({
      ...c,
      attributes: { ...c.attributes },
      tags: [...c.tags],
    })),
    queueCursor: 0,
    perks: activePerks,
    revulsivos: bench,
    golesRival,
    golesUsuario: 0,
    barraRivalBase,
    kickoffBarraOriginal: rawBarraRival,
    maletinApplied,
    chancesRegularTotal: REGULAR_CHANCES,
    currentChanceNumber: 0,
    status: 'IN_PROGRESS',
    lives,
    selectedCardIds: [],
    exhaustedCardIds: [],
    inyeccionUsedThisMatch: false,
    sueroUsedThisMatch: false,
    manoDeDiosUsedThisMatch: false,
    pendingChance: null,
    history: [],
    canteranoUpgradedThisMatch: false,
  };
}

/**
 * Generates the next chance (consumes L cards from circular queue) and places it
 * into the pre-duel Revulsivo window (`state.pendingChance`).
 */
export function generateNextChance(
  state: MatchState,
  rng: RogueFutRng
): MatchState {
  if (state.status === 'VICTORIA' || state.status === 'DERROTA') {
    return state;
  }
  if (state.pendingChance) {
    return state;
  }

  const nextChanceNum = state.history.length + 1;
  const isExtraTime = state.status === 'EXTRA_TIME';

  const baseChainLength = rollBaseChainLength(rng);
  const formationBonus = hasFiveThreeTwoBonus(state.squad, state.config.formation);
  const finalChainLength = baseChainLength + (formationBonus ? 1 : 0);

  const { chain, nextCursor } = extractFromCircularQueue(
    state.squad,
    state.queueCursor,
    finalChainLength
  );

  const calculation = calculateChance({
    chain,
    formation: state.config.formation,
    formationChainBonusApplied: formationBonus,
    perks: state.perks.slice(0, state.config.maxPerkSlots),
    revulsivo: null,
    barraRivalBase: state.barraRivalBase,
    isExtraTime,
    bossModifier: state.config.bossModifier ?? 'NONE',
    dailyModifierId: state.config.dailyModifierId ?? null,
    isHomeGame: state.config.isHomeGame ?? state.config.matchNumber % 2 === 1,
    chanceNumber: nextChanceNum,
    infiniteSeason:
      state.config.infiniteSeason ?? getInfiniteSeason(state.config.division),
    totalRunGoals: getTotalRunGoalsForMatch(state),
  });

  const pendingChance: PendingChance = {
    chanceNumber: nextChanceNum,
    isExtraTime,
    baseChainLength,
    finalChainLength,
    queueStartCursor: state.queueCursor,
    queueEndCursor: nextCursor,
    chain,
    revulsivoSlotIndex: null,
    calculation,
  };

  return {
    ...state,
    currentChanceNumber: nextChanceNum,
    pendingChance,
  };
}

export function getAvailableSquadCount(state: MatchState): number {
  const exhaustedSet = new Set(state.exhaustedCardIds ?? []);
  return state.squad.filter((c) => !exhaustedSet.has(c.id)).length;
}

export function getMinCardsRequiredForAttack(state: MatchState): number {
  const available = getAvailableSquadCount(state);
  if (available <= 0) return 0;
  return available < 2 ? available : 2;
}

export function getMaxCardsAllowedForAttack(
  state: MatchState,
  candidateCardId?: string,
  overrideSelectedIds?: readonly string[]
): number {
  if (state.config.formation !== '5-3-2') return 5;
  const selectedIds = overrideSelectedIds ?? state.selectedCardIds ?? [];
  const cardById = new Map(state.squad.map((c) => [c.id, c]));
  const hasDefSelected = selectedIds.some(
    (id) => cardById.get(id)?.position === 'DEF'
  );
  const candidateIsDef = candidateCardId
    ? cardById.get(candidateCardId)?.position === 'DEF'
    : false;
  return hasDefSelected || candidateIsDef ? 6 : 5;
}

function getTotalRunGoalsForMatch(state: MatchState): number {
  return Math.max(0, (state.config.runGoalsBeforeMatch ?? 0) + state.golesUsuario);
}

function buildActivePlayPendingChance(
  state: MatchState,
  selectedCardIds: string[],
  revulsivoSlotIndex: number | null
): PendingChance | null {
  const minRequired = getMinCardsRequiredForAttack(state);
  const maxAllowed = getMaxCardsAllowedForAttack(
    state,
    undefined,
    selectedCardIds
  );
  if (
    minRequired === 0 ||
    selectedCardIds.length < minRequired ||
    selectedCardIds.length > maxAllowed
  ) {
    return null;
  }

  const cardById = new Map(state.squad.map((c) => [c.id, c]));
  const chain: PlayerCard[] = [];
  for (const id of selectedCardIds) {
    const found = cardById.get(id);
    if (found) chain.push(found);
  }
  if (chain.length < minRequired) return null;

  const revulsivo =
    revulsivoSlotIndex !== null &&
    state.revulsivos[revulsivoSlotIndex] &&
    !state.revulsivos[revulsivoSlotIndex].used
      ? state.revulsivos[revulsivoSlotIndex]
      : null;

  const isExtraTime = state.status === 'EXTRA_TIME';
  const nextChanceNum = state.history.length + 1;
  const calculation = calculateChance({
    chain,
    formation: state.config.formation,
    formationChainBonusApplied: false,
    perks: state.perks.slice(0, state.config.maxPerkSlots),
    revulsivo,
    barraRivalBase: state.barraRivalBase,
    isExtraTime,
    bossModifier: state.config.bossModifier ?? 'NONE',
    dailyModifierId: state.config.dailyModifierId ?? null,
    enablePokerCombos: true,
    enableTacticalOrder: true,
    isHomeGame: state.config.isHomeGame ?? state.config.matchNumber % 2 === 1,
    chanceNumber: nextChanceNum,
    infiniteSeason:
      state.config.infiniteSeason ?? getInfiniteSeason(state.config.division),
    totalRunGoals: getTotalRunGoalsForMatch(state),
  });

  return {
    chanceNumber: nextChanceNum,
    isExtraTime,
    baseChainLength: chain.length,
    finalChainLength: chain.length,
    queueStartCursor: state.queueCursor,
    queueEndCursor: state.queueCursor,
    chain,
    revulsivoSlotIndex: revulsivo ? revulsivoSlotIndex : null,
    calculation,
  };
}

/**
 * Toggles a squad card into/out of the active attacking play (2..5 cards on every attack).
 * Cards in `exhaustedCardIds` ("AGOTADO") cannot be selected for the remainder of the match
 * unless revived by Inyección Milagrosa.
 */
export function toggleActiveHandCard(
  state: MatchState,
  cardId: string
): MatchState {
  if (state.status === 'VICTORIA' || state.status === 'DERROTA') {
    return state;
  }
  const exhaustedSet = new Set(state.exhaustedCardIds ?? []);
  if (exhaustedSet.has(cardId)) {
    return state;
  }
  const exists = state.squad.some((c) => c.id === cardId);
  if (!exists) return state;

  const prevSelected = state.selectedCardIds ?? [];
  const alreadyIdx = prevSelected.indexOf(cardId);
  let nextSelected: string[];

  if (alreadyIdx >= 0) {
    nextSelected = prevSelected.filter((id) => id !== cardId);
  } else {
    const maxAllowed = getMaxCardsAllowedForAttack(state, cardId, prevSelected);
    if (prevSelected.length >= maxAllowed) return state;
    nextSelected = [...prevSelected, cardId];
  }

  const prevRevSlot = state.pendingChance?.revulsivoSlotIndex ?? null;
  const pendingChance = buildActivePlayPendingChance(
    state,
    nextSelected,
    prevRevSlot
  );

  return {
    ...state,
    currentChanceNumber: state.history.length + 1,
    selectedCardIds: nextSelected,
    pendingChance,
  };
}

/**
 * Inserts (or moves) a squad card at a target slot index in `selectedCardIds`.
 */
export function insertActiveHandCardAt(
  state: MatchState,
  cardId: string,
  insertIndex?: number
): MatchState {
  if (state.status === 'VICTORIA' || state.status === 'DERROTA') {
    return state;
  }
  const exhaustedSet = new Set(state.exhaustedCardIds ?? []);
  if (exhaustedSet.has(cardId)) return state;
  if (!state.squad.some((c) => c.id === cardId)) return state;

  const prevSelected = state.selectedCardIds ?? [];
  const existingIdx = prevSelected.indexOf(cardId);
  let nextSelected: string[];

  if (existingIdx >= 0) {
    nextSelected = prevSelected.filter((id) => id !== cardId);
    const clamped =
      insertIndex !== undefined
        ? Math.max(0, Math.min(nextSelected.length, insertIndex))
        : nextSelected.length;
    nextSelected.splice(clamped, 0, cardId);
  } else {
    const maxAllowed = getMaxCardsAllowedForAttack(state, cardId, prevSelected);
    if (prevSelected.length >= maxAllowed) return state;
    nextSelected = [...prevSelected];
    const clamped =
      insertIndex !== undefined
        ? Math.max(0, Math.min(nextSelected.length, insertIndex))
        : nextSelected.length;
    nextSelected.splice(clamped, 0, cardId);
  }

  const prevRevSlot = state.pendingChance?.revulsivoSlotIndex ?? null;
  const pendingChance = buildActivePlayPendingChance(
    state,
    nextSelected,
    prevRevSlot
  );

  return {
    ...state,
    currentChanceNumber: state.history.length + 1,
    selectedCardIds: nextSelected,
    pendingChance,
  };
}

/**
 * Swaps two cards within the active play slots so players can optimize
 * Salida Limpia (1st) and Remate DEL (+50% final slot).
 */
export function swapActiveHandCards(
  state: MatchState,
  fromIndex: number,
  toIndex: number
): MatchState {
  if (state.status === 'VICTORIA' || state.status === 'DERROTA') {
    return state;
  }
  const prevSelected = state.selectedCardIds ?? [];
  if (
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= prevSelected.length ||
    toIndex >= prevSelected.length ||
    fromIndex === toIndex
  ) {
    return state;
  }

  const nextSelected = [...prevSelected];
  const temp = nextSelected[fromIndex];
  nextSelected[fromIndex] = nextSelected[toIndex];
  nextSelected[toIndex] = temp;

  const prevRevSlot = state.pendingChance?.revulsivoSlotIndex ?? null;
  const pendingChance = buildActivePlayPendingChance(
    state,
    nextSelected,
    prevRevSlot
  );

  return {
    ...state,
    currentChanceNumber: state.history.length + 1,
    selectedCardIds: nextSelected,
    pendingChance,
  };
}

/**
 * Removes a selected card from the play zone and returns it to the hand tray.
 */
export function removeActiveHandCard(
  state: MatchState,
  cardId: string
): MatchState {
  if (state.status === 'VICTORIA' || state.status === 'DERROTA') {
    return state;
  }
  const prevSelected = state.selectedCardIds ?? [];
  if (!prevSelected.includes(cardId)) return state;

  const nextSelected = prevSelected.filter((id) => id !== cardId);
  const prevRevSlot = state.pendingChance?.revulsivoSlotIndex ?? null;
  const pendingChance = buildActivePlayPendingChance(
    state,
    nextSelected,
    prevRevSlot
  );

  return {
    ...state,
    currentChanceNumber: state.history.length + 1,
    selectedCardIds: nextSelected,
    pendingChance,
  };
}

/**
 * Uses "Inyección Milagrosa" once per match to revive up to 2 exhausted players.
 */
export function activateInyeccionMilagrosa(
  state: MatchState,
  targetCardIds?: readonly string[]
): MatchState {
  const activePerks = state.perks.slice(0, state.config.maxPerkSlots);
  const hasPerk = activePerks.some(
    (p) => p.specialEffect === 'INYECCION_REVIVE_2'
  );
  if (!hasPerk || state.inyeccionUsedThisMatch) {
    return state;
  }

  const exhaustedIds = state.exhaustedCardIds ?? [];
  if (exhaustedIds.length === 0) return state;

  let toRevive: string[];
  if (targetCardIds && targetCardIds.length > 0) {
    const exhaustedSet = new Set(exhaustedIds);
    toRevive = Array.from(
      new Set(targetCardIds.filter((id) => exhaustedSet.has(id)))
    ).slice(0, 2);
  } else {
    const exhaustedCards = state.squad
      .filter((c) => exhaustedIds.includes(c.id))
      .sort((a, b) => b.attributes.calidad - a.attributes.calidad);
    toRevive = exhaustedCards.slice(0, 2).map((c) => c.id);
  }

  if (toRevive.length === 0) return state;

  const reviveSet = new Set(toRevive);
  const nextExhausted = exhaustedIds.filter((id) => !reviveSet.has(id));
  const nextState: MatchState = {
    ...state,
    exhaustedCardIds: nextExhausted,
    inyeccionUsedThisMatch: true,
  };

  const pendingChance = buildActivePlayPendingChance(
    nextState,
    nextState.selectedCardIds ?? [],
    nextState.pendingChance?.revulsivoSlotIndex ?? null
  );

  return {
    ...nextState,
    pendingChance,
  };
}

/**
 * Uses "Suero Fisiológico" once per match to revive 1 exhausted player.
 */
export function activateSueroFisiologico(
  state: MatchState,
  targetCardId?: string
): MatchState {
  const activePerks = state.perks.slice(0, state.config.maxPerkSlots);
  const hasPerk = activePerks.some(
    (p) => p.specialEffect === 'SUERO_REVIVE_1'
  );
  if (!hasPerk || state.sueroUsedThisMatch) {
    return state;
  }

  const exhaustedIds = state.exhaustedCardIds ?? [];
  if (exhaustedIds.length === 0) return state;

  let toReviveId: string | undefined;
  if (targetCardId && exhaustedIds.includes(targetCardId)) {
    toReviveId = targetCardId;
  } else {
    const bestExhausted = state.squad
      .filter((c) => exhaustedIds.includes(c.id))
      .sort((a, b) => b.attributes.calidad - a.attributes.calidad)[0];
    toReviveId = bestExhausted?.id;
  }

  if (!toReviveId) return state;

  const nextExhausted = exhaustedIds.filter((id) => id !== toReviveId);
  const nextState: MatchState = {
    ...state,
    exhaustedCardIds: nextExhausted,
    sueroUsedThisMatch: true,
  };

  const pendingChance = buildActivePlayPendingChance(
    nextState,
    nextState.selectedCardIds ?? [],
    nextState.pendingChance?.revulsivoSlotIndex ?? null
  );

  return {
    ...nextState,
    pendingChance,
  };
}

/**
 * Emergency fallback when 0 available players remain in Attack 4 / Extra Time
 * and no Inyección Milagrosa is available: recovers up to 2 exhausted players.
 */
export function emergencyLastBreathRevive(state: MatchState): MatchState {
  if (getAvailableSquadCount(state) > 0) return state;
  const exhaustedIds = state.exhaustedCardIds ?? [];
  if (exhaustedIds.length === 0) return state;

  const toRevive = new Set(exhaustedIds.slice(0, 2));
  return {
    ...state,
    exhaustedCardIds: exhaustedIds.filter((id) => !toRevive.has(id)),
  };
}

export function clearActiveHandSelection(state: MatchState): MatchState {
  return {
    ...state,
    selectedCardIds: [],
    pendingChance: null,
  };
}

export function reorderPerksInMatch(
  state: MatchState,
  fromIndex: number,
  toIndex: number
): MatchState {
  const maxAllowed = Math.min(state.perks.length, state.config.maxPerkSlots);
  if (
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= maxAllowed ||
    toIndex >= maxAllowed ||
    fromIndex === toIndex
  ) {
    return state;
  }
  const nextPerks = [...state.perks];
  const [moved] = nextPerks.splice(fromIndex, 1);
  nextPerks.splice(toIndex, 0, moved);

  return recalculatePendingChance({
    ...state,
    perks: nextPerks,
  });
}

/**
 * Toggles or sets a single-use Revulsivo bench card (slot 0..2) on the pending chance
 * before the duel is resolved, recalculating Peligro immediately.
 */
export function selectRevulsivoForPendingChance(
  state: MatchState,
  slotIndex: number | null
): MatchState {
  if (!state.pendingChance) return state;

  let chosenRevulsivo: Revulsivo | null = null;
  let nextSlotIndex: number | null = null;

  if (slotIndex !== null && slotIndex >= 0 && slotIndex < state.revulsivos.length) {
    const candidate = state.revulsivos[slotIndex];
    if (!candidate.used) {
      chosenRevulsivo = candidate;
      nextSlotIndex = slotIndex;
    }
  }

  const enablePokerCombos = (state.selectedCardIds?.length ?? 0) >= 1;

  const calculation = calculateChance({
    chain: state.pendingChance.chain,
    formation: state.config.formation,
    formationChainBonusApplied: state.pendingChance.calculation.formationChainBonusApplied,
    perks: state.perks.slice(0, state.config.maxPerkSlots),
    revulsivo: chosenRevulsivo,
    barraRivalBase: state.barraRivalBase,
    isExtraTime: state.pendingChance.isExtraTime,
    bossModifier: state.config.bossModifier ?? 'NONE',
    dailyModifierId: state.config.dailyModifierId ?? null,
    enablePokerCombos,
    enableTacticalOrder: enablePokerCombos,
    isHomeGame: state.config.isHomeGame ?? state.config.matchNumber % 2 === 1,
    chanceNumber: state.pendingChance.chanceNumber,
    infiniteSeason:
      state.config.infiniteSeason ?? getInfiniteSeason(state.config.division),
    totalRunGoals: getTotalRunGoalsForMatch(state),
  });

  return {
    ...state,
    pendingChance: {
      ...state.pendingChance,
      revulsivoSlotIndex: nextSlotIndex,
      calculation,
    },
  };
}

/**
 * Re-evaluates the pending chance if squad/perks/formation were edited.
 */
export function recalculatePendingChance(state: MatchState): MatchState {
  if (!state.pendingChance) return state;

  const slotIdx = state.pendingChance.revulsivoSlotIndex;
  const revulsivo =
    slotIdx !== null && state.revulsivos[slotIdx] && !state.revulsivos[slotIdx].used
      ? state.revulsivos[slotIdx]
      : null;

  const enablePokerCombos = (state.selectedCardIds?.length ?? 0) >= 1;

  const calculation = calculateChance({
    chain: state.pendingChance.chain,
    formation: state.config.formation,
    formationChainBonusApplied: state.pendingChance.calculation.formationChainBonusApplied,
    perks: state.perks.slice(0, state.config.maxPerkSlots),
    revulsivo,
    barraRivalBase: state.barraRivalBase,
    isExtraTime: state.pendingChance.isExtraTime,
    bossModifier: state.config.bossModifier ?? 'NONE',
    dailyModifierId: state.config.dailyModifierId ?? null,
    enablePokerCombos,
    enableTacticalOrder: enablePokerCombos,
    isHomeGame: state.config.isHomeGame ?? state.config.matchNumber % 2 === 1,
    chanceNumber: state.pendingChance.chanceNumber,
    infiniteSeason:
      state.config.infiniteSeason ?? getInfiniteSeason(state.config.division),
    totalRunGoals: getTotalRunGoalsForMatch(state),
  });

  return {
    ...state,
    pendingChance: {
      ...state.pendingChance,
      calculation,
    },
  };
}

/**
 * Applies +5 Calidad to all CANTERANO edition cards after a won match (capped at 99).
 */
export function applyCanteranoMatchGrowth(
  squad: readonly PlayerCard[],
  wonMatch = true
): PlayerCard[] {
  return squad.map((card) => {
    const matchesPlayed = (card.matchesPlayed ?? 0) + 1;
    if (!wonMatch || card.edition !== 'CANTERANO') {
      return { ...card, matchesPlayed };
    }
    return {
      ...card,
      matchesPlayed,
      attributes: {
        ...card.attributes,
        calidad: clampAttribute(card.attributes.calidad + 5),
      },
    };
  });
}

/**
 * Resolves the pending duel using the isolated 'duelo' RNG stream,
 * updates goals, queueCursor, revulsivo usage, and evaluates hybrid match outcome.
 */
export function resolvePendingDuel(
  state: MatchState,
  rng: RogueFutRng
): MatchState {
  if (!state.pendingChance) return state;

  const pending = state.pendingChance;
  const activePerks = state.perks.slice(0, state.config.maxPerkSlots);
  const hasLaserVerde =
    activePerks.some((p) => p.specialEffect === 'LASER_VERDE_MULT3') &&
    pending.calculation.finalMult > 3.0;
  const varianceE = hasLaserVerde
    ? 0
    : rng.stream('duelo').nextFloat(-0.1, 0.1);

  const hasRuleta = activePerks.some(
    (p) => p.specialEffect === 'RULETA_X3_OR_PALO'
  );
  let duel = resolveDuel(
    pending.calculation.peligro,
    state.barraRivalBase,
    pending.calculation.adjustedBarraRival,
    varianceE
  );

  if (hasRuleta) {
    const ruletaRoll = rng.stream('duelo').next();
    if (ruletaRoll < 0.5) {
      const boostedPeligro = round2(pending.calculation.peligro * 3.0);
      duel = {
        ...resolveDuel(
          boostedPeligro,
          state.barraRivalBase,
          pending.calculation.adjustedBarraRival,
          varianceE
        ),
        ruletaResult: 'JACKPOT_X3',
      };
    } else {
      duel = {
        ...duel,
        outcome: 'PALO',
        ruletaResult: 'PALO_FORZADO',
      };
    }
  } else {
    duel = { ...duel, ruletaResult: null };
  }

  // Mano de Dios: convierte 1 tiro al PALO por partido en ¡GOL! directo
  const hasManoDeDios =
    activePerks.some((p) => p.specialEffect === 'MANO_DE_DIOS_PALO_GOL') &&
    !state.manoDeDiosUsedThisMatch;
  let nextManoDeDiosUsed = Boolean(state.manoDeDiosUsedThisMatch);
  let manoDeDiosTriggered = false;
  if (duel.outcome === 'PALO' && hasManoDeDios) {
    duel = {
      ...duel,
      outcome: 'GOL',
    };
    nextManoDeDiosUsed = true;
    manoDeDiosTriggered = true;
  }

  duel = {
    ...duel,
    laserVerdeApplied: hasLaserVerde,
    manoDeDiosTriggered,
  };

  const hasPrimaPorGol = activePerks.some(
    (p) => p.specialEffect === 'PRIMA_POR_GOL_2'
  );
  const instantCoinsEarned =
    duel.outcome === 'GOL' && hasPrimaPorGol ? 2 : 0;

  // Mark revulsivo as consumed if used
  const nextRevulsivos = state.revulsivos.map((rev, idx) =>
    idx === pending.revulsivoSlotIndex ? { ...rev, used: true } : rev
  );

  const nextGolesUsuario =
    duel.outcome === 'GOL' ? state.golesUsuario + 1 : state.golesUsuario;

  const record: ChanceRecord = {
    chanceNumber: pending.chanceNumber,
    isExtraTime: pending.isExtraTime,
    chain: pending.chain,
    queueStartCursor: pending.queueStartCursor,
    queueEndCursor: pending.queueEndCursor,
    calculation: pending.calculation,
    duel,
    instantCoinsEarned,
  };

  const nextHistory = [...state.history, record];
  let nextStatus = state.status;
  let nextLives = state.lives;
  let nextSquad = state.squad;
  let canteranoUpgraded = state.canteranoUpgradedThisMatch;

  if (pending.isExtraTime) {
    // 5th Golden Goal chance settles the match immediately
    if (duel.outcome === 'GOL') {
      nextStatus = 'VICTORIA';
    } else {
      nextStatus = 'DERROTA';
      nextLives = Math.max(0, state.lives - 1);
    }
  } else if (nextHistory.length >= state.chancesRegularTotal) {
    // End of 4 regular chances: check hybrid outcome
    if (nextGolesUsuario > state.golesRival) {
      nextStatus = 'VICTORIA';
    } else if (nextGolesUsuario < state.golesRival) {
      nextStatus = 'DERROTA';
      nextLives = Math.max(0, state.lives - 1);
    } else {
      nextStatus = 'EXTRA_TIME';
    }
  }

  if (
    (nextStatus === 'VICTORIA' || nextStatus === 'DERROTA') &&
    !canteranoUpgraded
  ) {
    nextSquad = applyCanteranoMatchGrowth(nextSquad, nextStatus === 'VICTORIA');
    canteranoUpgraded = true;
  }

  // Full-match exhaustion: every card played stays exhausted for the remainder of the match
  const nextExhaustedIds = Array.from(
    new Set([
      ...(state.exhaustedCardIds ?? []),
      ...pending.chain.map((c) => c.id),
    ])
  );

  // Escalado permanente de perks en duelo real (nunca en vista previa)
  const rondoTriggered = Boolean(
    pending.calculation.tacticalSequence?.paredRapidaActive ||
      pending.calculation.pokerCombos?.some((c) => c.id === 'CONTROL_TOTAL')
  );
  const fortinTriggered =
    nextStatus === 'VICTORIA' &&
    state.status !== 'VICTORIA' &&
    nextHistory.some(
      (rec) =>
        rec.chain.filter((c) => c.position === 'DEF').length >=
        PERK_BALANCE.FORTIN_INEXPUGNABLE.minDefInPlay
    );

  const nextPerks = state.perks.map((perk, idx) => {
    if (idx >= state.config.maxPerkSlots) return perk;
    if (perk.specialEffect === 'RONDO_ETERNO_PARED_CONTROL' && rondoTriggered) {
      return { ...perk, scalingStacks: (perk.scalingStacks ?? 0) + 1 };
    }
    if (
      perk.specialEffect === 'FORTIN_INEXPUGNABLE_2DEF_WIN' &&
      fortinTriggered
    ) {
      return { ...perk, scalingStacks: (perk.scalingStacks ?? 0) + 1 };
    }
    return perk;
  });

  return {
    ...state,
    squad: nextSquad,
    perks: nextPerks,
    queueCursor: pending.queueEndCursor,
    revulsivos: nextRevulsivos,
    golesUsuario: nextGolesUsuario,
    status: nextStatus,
    lives: nextLives,
    selectedCardIds: [],
    exhaustedCardIds: nextExhaustedIds,
    manoDeDiosUsedThisMatch: nextManoDeDiosUsed,
    pendingChance: null,
    history: nextHistory,
    canteranoUpgradedThisMatch: canteranoUpgraded,
  };
}
