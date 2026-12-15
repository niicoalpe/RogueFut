import { createMutatorRngStream, getMutatorById } from './daily';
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
  Mutator,
  MutatorFilterCardsResult,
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
export const LAST_BREATH_REVIVE_COUNT = 3;
export const CANTERANO_MATCH_WIN_GROWTH = 3;

/**
 * Samples GolesRival deterministically from the 'partido' stream
 * if no explicit override is provided:
 * - Normal / mini-jefe (all divisions & Infinite Mode): 0-1 goals (max 1)
 * - Boss (all divisions & Infinite Mode): 0-2 goals (max 2; REGIMEN_PENALTIES_2: 1-2)
 */
export function rollGolesRival(
  rng: RogueFutRng,
  division: number,
  matchType: MatchType = 'normal',
  bossModifier: BossModifierId = 'NONE'
): number {
  const r = rng.stream('partido').next();

  // Equipo del Régimen: ventaja arbitral estandarizada (1-2 goles)
  if (bossModifier === 'REGIMEN_PENALTIES_2') {
    return r < 0.35 ? 1 : 2;
  }

  if (matchType === 'jefe') {
    if (division <= 1) {
      return r < 0.25 ? 0 : r < 0.7 ? 1 : 2;
    }
    return r < 0.15 ? 0 : r < 0.55 ? 1 : 2;
  }

  if (matchType === 'mini-jefe') {
    return r < 0.3 ? 0 : 1;
  }

  // normal
  return r < 0.45 ? 0 : 1;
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
  const bench = revulsivos.slice(0, 3).map((r) => ({ ...r }));
  const bossModifier = config.bossModifier ?? 'NONE';
  const infiniteSeason = config.infiniteSeason ?? getInfiniteSeason(config.division);

  const dailyModifierId = config.dailyModifierId ?? null;
  const activeMutator = getMutatorById(dailyModifierId, config.mutatorOverride);
  const baseGolesRival =
    config.golesRivalOverride !== undefined && config.golesRivalOverride !== null
      ? Math.max(0, Math.min(4, Math.round(config.golesRivalOverride)))
      : rollGolesRival(rng, config.division, config.matchType, bossModifier);

  const baseRawBarraRival = computeBarraRival(
    config.division,
    config.matchNumber,
    config.matchType
  );

  let golesRival = baseGolesRival;
  let rawBarraRival = baseRawBarraRival;

  if (activeMutator?.onMatchOutcome) {
    const kickoffOutcome = activeMutator.onMatchOutcome({
      phase: 'KICKOFF',
      golesUsuario: 0,
      golesRival,
      barraRivalBase: rawBarraRival,
      status: 'IN_PROGRESS',
      division: config.division,
      matchNumber: config.matchNumber,
      matchType: config.matchType,
      history: [],
      rng: createMutatorRngStream(
        config.seed,
        config.division,
        config.matchNumber,
        0,
        'outcome-kickoff'
      ),
    });
    if (kickoffOutcome) {
      if (typeof kickoffOutcome.golesRival === 'number') {
        golesRival = Math.max(0, Math.min(4, Math.round(kickoffOutcome.golesRival)));
      }
      if (typeof kickoffOutcome.barraRivalMultiplier === 'number') {
        rawBarraRival = round2(rawBarraRival * kickoffOutcome.barraRivalMultiplier);
      }
    }
  }

  const baseRegularChances = config.chancesRegularTotal ?? REGULAR_CHANCES;
  const chancesRegularTotal = activeMutator?.modificarOcasiones
    ? Math.max(
        1,
        Math.round(
          activeMutator.modificarOcasiones({
            baseChances: baseRegularChances,
            division: config.division,
            matchNumber: config.matchNumber,
            matchType: config.matchType,
            rng: createMutatorRngStream(
              config.seed,
              config.division,
              config.matchNumber,
              0,
              'ocasiones'
            ),
          })
        )
      )
    : baseRegularChances;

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
    chancesRegularTotal,
    currentChanceNumber: 0,
    status: 'IN_PROGRESS',
    lives,
    selectedCardIds: [],
    exhaustedCardIds: [],
    inyeccionUsedThisMatch: false,
    sueroUsedThisMatch: false,
    manoDeDiosUsedThisMatch: false,
    paloWearActive: false,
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
    kickoffBarraOriginal: state.kickoffBarraOriginal ?? state.barraRivalBase,
    paloWearActive: Boolean(state.paloWearActive),
    isExtraTime,
    bossModifier: state.config.bossModifier ?? 'NONE',
    dailyModifierId: state.config.dailyModifierId ?? null,
    mutatorOverride: state.config.mutatorOverride ?? null,
    division: state.config.division,
    matchNumber: state.config.matchNumber,
    matchSeed: state.config.seed,
    isHomeGame: state.config.isHomeGame ?? state.config.matchNumber % 2 === 1,
    chanceNumber: nextChanceNum,
    chancesRegularTotal: state.chancesRegularTotal,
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

function getActiveMatchMutator(state: MatchState): Mutator | null {
  return getMutatorById(
    state.config.dailyModifierId ?? null,
    state.config.mutatorOverride ?? null
  );
}

export function evaluateMutatorCardFilter(
  state: MatchState,
  overrideSelectedIds?: readonly string[]
): MutatorFilterCardsResult | null {
  const mutator = getActiveMatchMutator(state);
  if (!mutator?.filtrarCartas) return null;

  const selectedIds = overrideSelectedIds ?? state.selectedCardIds ?? [];
  const cardById = new Map(state.squad.map((c) => [c.id, c]));
  const chain: PlayerCard[] = [];
  for (const id of selectedIds) {
    const found = cardById.get(id);
    if (found) chain.push(found);
  }
  const chanceNumber = state.history.length + 1;

  return mutator.filtrarCartas({
    squad: state.squad,
    chain,
    exhaustedCardIds: state.exhaustedCardIds ?? [],
    division: state.config.division,
    matchNumber: state.config.matchNumber,
    chanceNumber,
    rng: createMutatorRngStream(
      state.config.seed,
      state.config.division,
      state.config.matchNumber,
      chanceNumber,
      'filtrar-cartas'
    ),
  });
}

export function isCardBlockedByBossModifier(
  card: PlayerCard,
  bossModifier?: BossModifierId
): boolean {
  return bossModifier === 'BARRO_FISICO_60' && card.attributes.fisico < 60;
}

export function getAvailableSquadCount(state: MatchState): number {
  const exhaustedSet = new Set(state.exhaustedCardIds ?? []);
  const filter = evaluateMutatorCardFilter(state);
  const disabledSet = new Set(filter?.disabledCardIds ?? []);
  return state.squad.filter(
    (c) => !exhaustedSet.has(c.id) && !disabledSet.has(c.id)
  ).length;
}

export function getUsableAvailableSquadCount(state: MatchState): number {
  const exhaustedSet = new Set(state.exhaustedCardIds ?? []);
  const filter = evaluateMutatorCardFilter(state);
  const disabledSet = new Set(filter?.disabledCardIds ?? []);
  const bossModifier = state.config.bossModifier ?? 'NONE';
  return state.squad.filter(
    (c) =>
      !exhaustedSet.has(c.id) &&
      !disabledSet.has(c.id) &&
      !isCardBlockedByBossModifier(c, bossModifier)
  ).length;
}

export function canUseEmergencyLastBreath(state: MatchState): boolean {
  const exhaustedIds = state.exhaustedCardIds ?? [];
  if (exhaustedIds.length === 0) return false;
  const rawAvailable = getAvailableSquadCount(state);
  if (rawAvailable === 0) return true;
  const isGoldenGoal = state.status === 'EXTRA_TIME';
  if (!isGoldenGoal) return false;

  const usableAvailable = getUsableAvailableSquadCount(state);
  if (usableAvailable >= LAST_BREATH_REVIVE_COUNT) return false;

  const cardById = new Map(state.squad.map((c) => [c.id, c]));
  const filter = evaluateMutatorCardFilter(state);
  const disabledSet = new Set(filter?.disabledCardIds ?? []);
  const bossModifier = state.config.bossModifier ?? 'NONE';
  const hasUsableExhausted = exhaustedIds.some((id) => {
    const card = cardById.get(id);
    return (
      Boolean(card) &&
      !disabledSet.has(id) &&
      !isCardBlockedByBossModifier(card!, bossModifier)
    );
  });

  return rawAvailable < LAST_BREATH_REVIVE_COUNT || hasUsableExhausted;
}

export function getMinCardsRequiredForAttack(state: MatchState): number {
  const available = getAvailableSquadCount(state);
  if (available <= 0) return 0;
  const filter = evaluateMutatorCardFilter(state);
  const baseMin = available < 2 ? available : 2;
  if (typeof filter?.minCards === 'number') {
    return Math.max(1, Math.min(available, Math.round(filter.minCards)));
  }
  return baseMin;
}

export function getMaxCardsAllowedForAttack(
  state: MatchState,
  candidateCardId?: string,
  overrideSelectedIds?: readonly string[]
): number {
  const filter = evaluateMutatorCardFilter(state, overrideSelectedIds);
  let baseMax = 5;
  if (state.config.formation === '5-3-2') {
    const selectedIds = overrideSelectedIds ?? state.selectedCardIds ?? [];
    const cardById = new Map(state.squad.map((c) => [c.id, c]));
    const hasDefSelected = selectedIds.some(
      (id) => cardById.get(id)?.position === 'DEF'
    );
    const candidateIsDef = candidateCardId
      ? cardById.get(candidateCardId)?.position === 'DEF'
      : false;
    baseMax = hasDefSelected || candidateIsDef ? 6 : 5;
  }
  if (typeof filter?.maxCards === 'number') {
    return Math.max(1, Math.min(baseMax, Math.round(filter.maxCards)));
  }
  return baseMax;
}

function getTotalRunGoalsForMatch(state: MatchState): number {
  return Math.max(0, (state.config.runGoalsBeforeMatch ?? 0) + state.golesUsuario);
}

export function isRevulsivoBlockedByBoss(
  rev: Revulsivo | null | undefined,
  bossModifier?: BossModifierId
): boolean {
  return Boolean(
    rev &&
      bossModifier === 'PETRODOLARES_MIN_X2' &&
      rev.operation === 'x_mult' &&
      rev.value < 2.0
  );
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

  const filter = evaluateMutatorCardFilter(state, selectedCardIds);
  if (filter) {
    if (filter.chainValid === false) return null;
    const disabledSet = new Set(filter.disabledCardIds ?? []);
    if (chain.some((c) => disabledSet.has(c.id))) return null;
    if (filter.requiredCardIds && filter.requiredCardIds.length > 0) {
      const exhaustedSet = new Set(state.exhaustedCardIds ?? []);
      const selectedSet = new Set(selectedCardIds);
      for (const reqId of filter.requiredCardIds) {
        if (!exhaustedSet.has(reqId) && !disabledSet.has(reqId) && !selectedSet.has(reqId)) {
          return null;
        }
      }
    }
  }

  const candidateRevulsivo =
    revulsivoSlotIndex !== null &&
    state.revulsivos[revulsivoSlotIndex] &&
    !state.revulsivos[revulsivoSlotIndex].used
      ? state.revulsivos[revulsivoSlotIndex]
      : null;
  const revulsivo =
    candidateRevulsivo &&
    !isRevulsivoBlockedByBoss(candidateRevulsivo, state.config.bossModifier)
      ? candidateRevulsivo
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
    kickoffBarraOriginal: state.kickoffBarraOriginal ?? state.barraRivalBase,
    paloWearActive: Boolean(state.paloWearActive),
    isExtraTime,
    bossModifier: state.config.bossModifier ?? 'NONE',
    dailyModifierId: state.config.dailyModifierId ?? null,
    mutatorOverride: state.config.mutatorOverride ?? null,
    division: state.config.division,
    matchNumber: state.config.matchNumber,
    matchSeed: state.config.seed,
    enablePokerCombos: true,
    enableTacticalOrder: true,
    isHomeGame: state.config.isHomeGame ?? state.config.matchNumber % 2 === 1,
    chanceNumber: nextChanceNum,
    chancesRegularTotal: state.chancesRegularTotal,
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
    const filter = evaluateMutatorCardFilter(state, prevSelected);
    if (filter?.disabledCardIds?.includes(cardId)) return state;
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
    const filter = evaluateMutatorCardFilter(state, prevSelected);
    if (filter?.disabledCardIds?.includes(cardId)) return state;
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
 * Emergency fallback when 0 available players remain, or in Extra Time (Golden Goal)
 * when fewer than 3 usable (non-exhausted, non-boss-blocked) players remain:
 * recovers exhausted players (prioritizing usable ones) up to 3 playable cards.
 */
export function emergencyLastBreathRevive(state: MatchState): MatchState {
  if (!canUseEmergencyLastBreath(state)) return state;
  const exhaustedIds = state.exhaustedCardIds ?? [];
  if (exhaustedIds.length === 0) return state;

  const isGoldenGoal = state.status === 'EXTRA_TIME';
  const usableAvailable = getUsableAvailableSquadCount(state);
  const reviveCount = isGoldenGoal
    ? Math.max(1, LAST_BREATH_REVIVE_COUNT - usableAvailable)
    : LAST_BREATH_REVIVE_COUNT;

  const cardById = new Map(state.squad.map((c) => [c.id, c]));
  const filter = evaluateMutatorCardFilter(state);
  const disabledSet = new Set(filter?.disabledCardIds ?? []);
  const bossModifier = state.config.bossModifier ?? 'NONE';

  const usableExhaustedIds = exhaustedIds.filter((id) => {
    const card = cardById.get(id);
    if (!card) return false;
    return !disabledSet.has(id) && !isCardBlockedByBossModifier(card, bossModifier);
  });
  const otherExhaustedIds = exhaustedIds.filter(
    (id) => !usableExhaustedIds.includes(id)
  );
  const prioritized = [...usableExhaustedIds, ...otherExhaustedIds];
  const toRevive = new Set(prioritized.slice(0, reviveCount));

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
    if (
      !candidate.used &&
      !isRevulsivoBlockedByBoss(candidate, state.config.bossModifier)
    ) {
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
    kickoffBarraOriginal: state.kickoffBarraOriginal ?? state.barraRivalBase,
    paloWearActive: Boolean(state.paloWearActive),
    isExtraTime: state.pendingChance.isExtraTime,
    bossModifier: state.config.bossModifier ?? 'NONE',
    dailyModifierId: state.config.dailyModifierId ?? null,
    mutatorOverride: state.config.mutatorOverride ?? null,
    division: state.config.division,
    matchNumber: state.config.matchNumber,
    matchSeed: state.config.seed,
    enablePokerCombos,
    enableTacticalOrder: enablePokerCombos,
    isHomeGame: state.config.isHomeGame ?? state.config.matchNumber % 2 === 1,
    chanceNumber: state.pendingChance.chanceNumber,
    chancesRegularTotal: state.chancesRegularTotal,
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
  const candidateRev =
    slotIdx !== null && state.revulsivos[slotIdx] && !state.revulsivos[slotIdx].used
      ? state.revulsivos[slotIdx]
      : null;
  const revulsivo =
    candidateRev && !isRevulsivoBlockedByBoss(candidateRev, state.config.bossModifier)
      ? candidateRev
      : null;

  const enablePokerCombos = (state.selectedCardIds?.length ?? 0) >= 1;

  const calculation = calculateChance({
    chain: state.pendingChance.chain,
    formation: state.config.formation,
    formationChainBonusApplied: state.pendingChance.calculation.formationChainBonusApplied,
    perks: state.perks.slice(0, state.config.maxPerkSlots),
    revulsivo,
    barraRivalBase: state.barraRivalBase,
    kickoffBarraOriginal: state.kickoffBarraOriginal ?? state.barraRivalBase,
    paloWearActive: Boolean(state.paloWearActive),
    isExtraTime: state.pendingChance.isExtraTime,
    bossModifier: state.config.bossModifier ?? 'NONE',
    dailyModifierId: state.config.dailyModifierId ?? null,
    mutatorOverride: state.config.mutatorOverride ?? null,
    division: state.config.division,
    matchNumber: state.config.matchNumber,
    matchSeed: state.config.seed,
    enablePokerCombos,
    enableTacticalOrder: enablePokerCombos,
    isHomeGame: state.config.isHomeGame ?? state.config.matchNumber % 2 === 1,
    chanceNumber: state.pendingChance.chanceNumber,
    chancesRegularTotal: state.chancesRegularTotal,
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
 * Applies +3 Calidad to CANTERANO edition cards after a won match (capped at 99).
 * When `participatedCardIds` is provided, only cards that played in the match grow.
 */
export function applyCanteranoMatchGrowth(
  squad: readonly PlayerCard[],
  wonMatch = true,
  participatedCardIds?: ReadonlySet<string> | readonly string[]
): PlayerCard[] {
  const playedSet =
    participatedCardIds === undefined
      ? null
      : participatedCardIds instanceof Set
      ? participatedCardIds
      : new Set(participatedCardIds);

  return squad.map((card) => {
    const participated = playedSet === null || playedSet.has(card.id);
    if (!participated) {
      return { ...card };
    }
    const matchesPlayed = (card.matchesPlayed ?? 0) + 1;
    if (!wonMatch || card.edition !== 'CANTERANO') {
      return { ...card, matchesPlayed };
    }
    return {
      ...card,
      matchesPlayed,
      attributes: {
        ...card.attributes,
        calidad: clampAttribute(
          card.attributes.calidad + CANTERANO_MATCH_WIN_GROWTH
        ),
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

  if (
    duel.outcome === 'PARADA' &&
    duel.peligro < duel.barraEfectiva &&
    (duel.peligro >= 0.9 * duel.barraEfectiva ||
      duel.peligro >= duel.paloThreshold)
  ) {
    duel = {
      ...duel,
      outcome: 'PALO',
    };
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

  // Mark revulsivo as consumed if used (never consume silently if nullified by Chequera Galáctica)
  const nextRevulsivos = state.revulsivos.map((rev, idx) =>
    idx === pending.revulsivoSlotIndex &&
    !isRevulsivoBlockedByBoss(rev, state.config.bossModifier)
      ? { ...rev, used: true, acquired: true }
      : rev
  );

  let nextGolesUsuario =
    duel.outcome === 'GOL' ? state.golesUsuario + 1 : state.golesUsuario;
  let nextGolesRival = state.golesRival;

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

  // Full-match exhaustion: every card played stays exhausted for the remainder of the match
  let nextExhaustedIds = Array.from(
    new Set([
      ...(state.exhaustedCardIds ?? []),
      ...pending.chain.map((c) => c.id),
    ])
  );

  let nextSquad = state.squad;
  const activeMutator = getActiveMatchMutator(state);

  if (activeMutator?.onChanceResolved) {
    const chanceHookRes = activeMutator.onChanceResolved({
      record,
      squad: nextSquad,
      exhaustedCardIds: nextExhaustedIds,
      golesUsuario: nextGolesUsuario,
      golesRival: nextGolesRival,
      division: state.config.division,
      matchNumber: state.config.matchNumber,
      chanceNumber: pending.chanceNumber,
      rng: createMutatorRngStream(
        state.config.seed,
        state.config.division,
        state.config.matchNumber,
        pending.chanceNumber,
        'chance-resolved'
      ),
    });

    if (chanceHookRes) {
      if (
        chanceHookRes.overrideOutcome &&
        chanceHookRes.overrideOutcome !== duel.outcome
      ) {
        const wasGol = duel.outcome === 'GOL';
        const isNowGol = chanceHookRes.overrideOutcome === 'GOL';
        duel = {
          ...duel,
          outcome: chanceHookRes.overrideOutcome,
        };
        record.duel = duel;
        if (wasGol && !isNowGol) {
          nextGolesUsuario = Math.max(0, nextGolesUsuario - 1);
          if (hasPrimaPorGol) {
            record.instantCoinsEarned = Math.max(
              0,
              (record.instantCoinsEarned ?? 0) - 2
            );
          }
          if (manoDeDiosTriggered) {
            nextManoDeDiosUsed = Boolean(state.manoDeDiosUsedThisMatch);
            manoDeDiosTriggered = false;
            duel = {
              ...duel,
              manoDeDiosTriggered: false,
            };
            record.duel = duel;
          }
        } else if (!wasGol && isNowGol) {
          nextGolesUsuario += 1;
          if (hasPrimaPorGol) {
            record.instantCoinsEarned = (record.instantCoinsEarned ?? 0) + 2;
          }
        }
      }
      if (typeof chanceHookRes.coinsDelta === 'number') {
        record.instantCoinsEarned =
          (record.instantCoinsEarned ?? 0) + chanceHookRes.coinsDelta;
      }
      if (typeof chanceHookRes.golesUsuarioDelta === 'number') {
        nextGolesUsuario = Math.max(
          0,
          nextGolesUsuario + Math.round(chanceHookRes.golesUsuarioDelta)
        );
      }
      if (typeof chanceHookRes.golesRivalDelta === 'number') {
        nextGolesRival = Math.max(
          0,
          nextGolesRival + Math.round(chanceHookRes.golesRivalDelta)
        );
      }
      if (chanceHookRes.exhaustCardIds && chanceHookRes.exhaustCardIds.length > 0) {
        nextExhaustedIds = Array.from(
          new Set([...nextExhaustedIds, ...chanceHookRes.exhaustCardIds])
        );
      }
      if (chanceHookRes.reviveCardIds && chanceHookRes.reviveCardIds.length > 0) {
        const reviveSet = new Set(chanceHookRes.reviveCardIds);
        nextExhaustedIds = nextExhaustedIds.filter((id) => !reviveSet.has(id));
      }
      if (chanceHookRes.destroyCardIds && chanceHookRes.destroyCardIds.length > 0) {
        // Protect squad minimum (SQUAD_SIZE): substitute each destroyed slot with a
        // deterministic academy replacement of the same position so the 11-card invariant holds.
        const destroySet = new Set(chanceHookRes.destroyCardIds);
        nextSquad = nextSquad.map((card, idx) => {
          if (!destroySet.has(card.id)) return card;
          nextExhaustedIds = nextExhaustedIds.filter((id) => id !== card.id);
          return {
            id: `mut-sub-d${state.config.division}-p${state.config.matchNumber}-c${pending.chanceNumber}-${idx}`,
            name: `Canterano #${idx + 1}`,
            position: card.position,
            rarity: 'COMUN',
            attributes: {
              calidad: 20,
              fisico: 50,
              mentalidad: 50,
            },
            edition: 'NORMAL',
            tags: [],
            matchesPlayed: 0,
          };
        });
      }
    }
  }

  const nextHistory = [...state.history, record];
  let nextStatus = state.status;
  let nextLives = state.lives;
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
    // End of regular chances: check hybrid outcome
    if (nextGolesUsuario > nextGolesRival) {
      nextStatus = 'VICTORIA';
    } else if (nextGolesUsuario < nextGolesRival) {
      nextStatus = 'DERROTA';
      nextLives = Math.max(0, state.lives - 1);
    } else {
      nextStatus = 'EXTRA_TIME';
    }
  }

  let mutatorOutcomeCoinsDelta: number | undefined;
  const reachedMatchBoundary =
    pending.isExtraTime || nextHistory.length >= state.chancesRegularTotal;

  if (reachedMatchBoundary && activeMutator?.onMatchOutcome) {
    const fullTimeOutcome = activeMutator.onMatchOutcome({
      phase: 'FULL_TIME',
      golesUsuario: nextGolesUsuario,
      golesRival: nextGolesRival,
      barraRivalBase: state.barraRivalBase,
      status: nextStatus,
      division: state.config.division,
      matchNumber: state.config.matchNumber,
      matchType: state.config.matchType,
      history: nextHistory,
      rng: createMutatorRngStream(
        state.config.seed,
        state.config.division,
        state.config.matchNumber,
        pending.chanceNumber,
        'outcome-fulltime'
      ),
    });

    if (fullTimeOutcome) {
      let goalsChanged = false;
      if (typeof fullTimeOutcome.golesUsuario === 'number') {
        nextGolesUsuario = Math.max(0, Math.round(fullTimeOutcome.golesUsuario));
        goalsChanged = true;
      }
      if (typeof fullTimeOutcome.golesRival === 'number') {
        nextGolesRival = Math.max(0, Math.round(fullTimeOutcome.golesRival));
        goalsChanged = true;
      }
      if (fullTimeOutcome.status) {
        nextStatus = fullTimeOutcome.status;
        nextLives =
          nextStatus === 'DERROTA'
            ? Math.max(0, state.lives - 1)
            : state.lives;
      } else if (goalsChanged) {
        if (pending.isExtraTime) {
          if (nextGolesUsuario > nextGolesRival) {
            nextStatus = 'VICTORIA';
            nextLives = state.lives;
          } else {
            nextStatus = 'DERROTA';
            nextLives = Math.max(0, state.lives - 1);
          }
        } else if (nextGolesUsuario > nextGolesRival) {
          nextStatus = 'VICTORIA';
          nextLives = state.lives;
        } else if (nextGolesUsuario < nextGolesRival) {
          nextStatus = 'DERROTA';
          nextLives = Math.max(0, state.lives - 1);
        } else {
          nextStatus = 'EXTRA_TIME';
          nextLives = state.lives;
        }
      }
      if (
        typeof fullTimeOutcome.coinsDelta === 'number' &&
        fullTimeOutcome.coinsDelta !== 0
      ) {
        mutatorOutcomeCoinsDelta = fullTimeOutcome.coinsDelta;
      }
    }
  }

  if (
    (nextStatus === 'VICTORIA' || nextStatus === 'DERROTA') &&
    !canteranoUpgraded
  ) {
    const playedCardIds = new Set<string>();
    for (const rec of nextHistory) {
      for (const c of rec.chain) {
        playedCardIds.add(c.id);
      }
    }
    nextSquad = applyCanteranoMatchGrowth(
      nextSquad,
      nextStatus === 'VICTORIA',
      playedCardIds
    );
    canteranoUpgraded = true;
  }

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
    golesRival: nextGolesRival,
    status: nextStatus,
    lives: nextLives,
    selectedCardIds: [],
    exhaustedCardIds: nextExhaustedIds,
    manoDeDiosUsedThisMatch: nextManoDeDiosUsed,
    paloWearActive: duel.outcome === 'PALO',
    pendingChance: null,
    history: nextHistory,
    canteranoUpgradedThisMatch: canteranoUpgraded,
    ...(mutatorOutcomeCoinsDelta !== undefined
      ? { mutatorOutcomeCoinsDelta }
      : {}),
  };
}
