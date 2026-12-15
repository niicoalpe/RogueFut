import {
  createProceduralStartingSquad,
  createStartingRevulsivos,
  getPerkArchetype,
  getPerkSellPrice,
  PERK_CATALOG,
} from './data';
import {
  activateInyeccionMilagrosa,
  activateSueroFisiologico,
  clearActiveHandSelection,
  createMatchState,
  emergencyLastBreathRevive,
  generateNextChance,
  insertActiveHandCardAt,
  recalculatePendingChance,
  removeActiveHandCard,
  reorderPerksInMatch,
  resolvePendingDuel,
  selectRevulsivoForPendingChance,
  swapActiveHandCards,
  toggleActiveHandCard,
} from './engine';
import {
  applyDailyModifierToCard,
  getDailyChallengeMeta,
  getDailyDateKeyUtc,
  getMutatorById,
} from './daily';
import {
  clampAttribute,
  getInfiniteSeason,
  getMatchesInDivision,
  round2,
} from './formulas';
import { JerseyPattern, RivalElementalArchetype } from './rivalThemes';
import { RogueFutRng } from './rng';
import {
  applyMutatorShopPrice,
  BOOSTER_PACK_COST,
  canReplaceSquadCardWithPosition,
  canSkipShop,
  computePostMatchRewards,
  generateBoosterPack,
  generateShopState,
  getCardLevelUpCost,
  getShopCardEffectivePrice,
  restockRevulsivoSlot,
  REVULSIVO_RESTOCK_COST,
  SKIP_SHOP_BONUS_COINS,
} from './shop';
import {
  BossModifierId,
  BuildArchetype,
  DailyChallengeMeta,
  DailyModifierId,
  FormationId,
  MatchConfig,
  MatchOpponentMeta,
  MatchState,
  MatchType,
  Mutator,
  Perk,
  PlayerCard,
  RunState,
  SkipRewardType,
} from './types';

let fallbackSeedCounter = 0;

/**
 * Generates an unpredictable run seed for "Nueva Partida" using Web Crypto CSPRNG
 * (zero Math.random / Date.now).
 */
export function createRandomRunSeed(): string {
  fallbackSeedCounter += 1;
  if (
    typeof globalThis !== 'undefined' &&
    globalThis.crypto &&
    typeof globalThis.crypto.getRandomValues === 'function'
  ) {
    const arr = new Uint32Array(2);
    globalThis.crypto.getRandomValues(arr);
    const hex = `${arr[0].toString(16).padStart(8, '0')}${arr[1]
      .toString(16)
      .padStart(8, '0')}`.toUpperCase();
    return `RUN-${hex}`;
  }
  return `RUN-SESSION-${fallbackSeedCounter}`;
}

interface ProceduralRivalTemplate {
  names: readonly string[];
  archetype: RivalElementalArchetype;
  palettes: readonly { primary: string; secondary: string; accent: string }[];
}

const PROCEDURAL_RIVAL_POOLS: Record<number, readonly ProceduralRivalTemplate[]> = {
  1: [
    {
      names: ['Atlético Chabisque', 'Real Terraplén', 'C.D. Gravilla', 'Unión Arrabal'],
      archetype: 'MUD',
      palettes: [
        { primary: '#d97706', secondary: '#78350f', accent: '#a3e635' },
        { primary: '#ea580c', secondary: '#451a03', accent: '#fde047' },
        { primary: '#84cc16', secondary: '#3f6212', accent: '#fef08a' },
      ],
    },
    {
      names: ['Rayo Polígono', 'Chispa del Sur F.C.', 'Voltio Comarcal', 'Trueno de Barrio'],
      archetype: 'LIGHTNING',
      palettes: [
        { primary: '#facc15', secondary: '#0369a1', accent: '#00f0ff' },
        { primary: '#00f0ff', secondary: '#1e1b4b', accent: '#fde047' },
        { primary: '#a3e635', secondary: '#0f172a', accent: '#38bdf8' },
      ],
    },
    {
      names: ['Furia de Ladrillo', 'Brava Cantera C.F.', 'Sporting Albero', 'Diablos de Arena'],
      archetype: 'FIRE',
      palettes: [
        { primary: '#ef4444', secondary: '#7f1d1d', accent: '#fde047' },
        { primary: '#f97316', secondary: '#431407', accent: '#fed7aa' },
      ],
    },
  ],
  2: [
    {
      names: ['Unión Comarcal', 'Costa Brava F.C.', 'Marea del Puerto', 'Atlántico Sur'],
      archetype: 'OCEAN',
      palettes: [
        { primary: '#0ea5e9', secondary: '#1e3a8a', accent: '#00f0ff' },
        { primary: '#14b8a6', secondary: '#0f172a', accent: '#5eead4' },
      ],
    },
    {
      names: ['Deportivo Sierra', 'Muralla de Hormigón', 'Bastión Norte', 'Cemento Unido'],
      archetype: 'WALL',
      palettes: [
        { primary: '#94a3b8', secondary: '#1e293b', accent: '#34d399' },
        { primary: '#64748b', secondary: '#0f172a', accent: '#38bdf8' },
      ],
    },
    {
      names: ['Real Metrópoli', 'Palacio F.C.', 'Corona de Asfalto', 'Distrito Dorado'],
      archetype: 'GOLD',
      palettes: [
        { primary: '#facc15', secondary: '#581c87', accent: '#ffffff' },
        { primary: '#fbbf24', secondary: '#1e293b', accent: '#fde047' },
      ],
    },
  ],
  3: [
    {
      names: ['Atlético Puerto', 'Tiburones Azules', 'Bahía Olímpica', 'Tridente del Mar'],
      archetype: 'OCEAN',
      palettes: [
        { primary: '#0284c7', secondary: '#082f49', accent: '#7dd3fc' },
        { primary: '#2563eb', secondary: '#172554', accent: '#00f0ff' },
      ],
    },
    {
      names: ['Muralla Acero F.C.', 'Sporting Hierro', 'Blindado Central', 'Titán Industrial'],
      archetype: 'WALL',
      palettes: [
        { primary: '#cbd5e1', secondary: '#334155', accent: '#34d399' },
        { primary: '#94a3b8', secondary: '#09090b', accent: '#facc15' },
      ],
    },
    {
      names: ['Relámpago Real', 'Alta Tensión C.F.', 'Centella de Plata', 'Dínamo Voltaje'],
      archetype: 'LIGHTNING',
      palettes: [
        { primary: '#fde047', secondary: '#0c4a6e', accent: '#38bdf8' },
        { primary: '#38bdf8', secondary: '#1e1b4b', accent: '#facc15' },
      ],
    },
  ],
  4: [
    {
      names: ['Furia Roja C.F.', 'Volcán Continental', 'Legión Escarlata', 'Dragones del Este'],
      archetype: 'FIRE',
      palettes: [
        { primary: '#ef4444', secondary: '#450a0a', accent: '#fbbf24' },
        { primary: '#e11d48', secondary: '#1e1b4b', accent: '#fda4af' },
      ],
    },
    {
      names: ['Centella Azul', 'Tormenta Astral', 'Relámpago Boreal', 'Olimpo Eléctrico'],
      archetype: 'LIGHTNING',
      palettes: [
        { primary: '#00f0ff', secondary: '#0c4a6e', accent: '#fef08a' },
        { primary: '#facc15', secondary: '#172554', accent: '#00f0ff' },
      ],
    },
    {
      names: ['Imperio Dorado', 'Soberanos F.C.', 'Dinastía Real', 'Corona Continental'],
      archetype: 'GOLD',
      palettes: [
        { primary: '#fde047', secondary: '#4c1d95', accent: '#ffffff' },
        { primary: '#eab308', secondary: '#0f172a', accent: '#fef08a' },
      ],
    },
  ],
};

const JERSEY_PATTERNS: readonly JerseyPattern[] = [
  'stripes',
  'sash',
  'halves',
  'hoops',
  'armored',
] as const;

const INFINITE_BOSS_ROTATION: readonly {
  modifier: BossModifierId;
  title: string;
  description: string;
}[] = [
  {
    modifier: 'GALACTICOS_LAST_CHANCE_25',
    title: 'Modificador Élite: Presión Galáctica',
    description: 'La barra rival gana +25% de defensa en la última ocasión.',
  },
  {
    modifier: 'PETRODOLARES_MIN_X2',
    title: 'Modificador Élite: Chequera Galáctica',
    description:
      'Anula multiplicadores individuales < x2.0 (incl. Holográfico x1.5 y Chilena x1.5), no el Mult total.',
  },
  {
    modifier: 'REGIMEN_PENALTIES_2',
    title: 'Modificador Élite: Arbitraje Comprado',
    description: 'El rival arranca con ventaja arbitral (1 - 2 goles).',
  },
  {
    modifier: 'BARRO_FISICO_60',
    title: 'Modificador Élite: Terreno Pesado',
    description: 'Solo aportan PEGADA los cromos con Físico >= 60.',
  },
];

export function getOpponentMeta(
  division: number,
  matchNumber: number,
  runSeed?: string
): MatchOpponentMeta {
  const isHomeGame = matchNumber % 2 === 1;
  const maxMatches = getMatchesInDivision(division);
  const isBossMatch = matchNumber >= maxMatches;

  // Procedurally roll opponent club, crest archetype, and kit colors when runSeed is provided
  const rollNonBossFromPool = (
    divKey: number,
    fallbackName: string,
    matchType: MatchType,
    golesRivalHint: string
  ): MatchOpponentMeta => {
    if (!runSeed) {
      return {
        division,
        matchNumber,
        matchType,
        rivalName: fallbackName,
        isHomeGame,
        bossModifier: 'NONE',
        bossModifierTitle: null,
        bossModifierDescription: null,
        golesRivalHint,
      };
    }

    const divRng = new RogueFutRng(`${runSeed}-DIV-${division}`).stream('partido');
    const rRng = new RogueFutRng(`${runSeed}-OPP-D${division}-P${matchNumber}`).stream('partido');
    const templates = PROCEDURAL_RIVAL_POOLS[divKey] ?? PROCEDURAL_RIVAL_POOLS[1];
    const divOffset = divRng.nextInt(0, templates.length - 1);
    const template = templates[(matchNumber - 1 + divOffset) % templates.length];
    const rivalName = rRng.pick(template.names);
    const palette = rRng.pick(template.palettes);
    const jerseyPattern = rRng.pick(JERSEY_PATTERNS);

    return {
      division,
      matchNumber,
      matchType,
      rivalName,
      isHomeGame,
      bossModifier: 'NONE',
      bossModifierTitle: null,
      bossModifierDescription: null,
      golesRivalHint,
      archetypeHint: template.archetype,
      kitPrimary: palette.primary,
      kitSecondary: palette.secondary,
      kitAccent: palette.accent,
      jerseyPattern,
    };
  };

  // 3ª División (interna 1): Liga del Barro (3 partidos)
  if (division === 1) {
    if (matchNumber === 1) {
      return rollNonBossFromPool(1, 'Atlético Chabisque', 'normal', '0 - 1 goles');
    }
    if (matchNumber === 2) {
      return rollNonBossFromPool(1, 'Rayo Polígono', 'mini-jefe', '0 - 1 goles');
    }
    return {
      division: 1,
      matchNumber: 3,
      matchType: 'jefe',
      rivalName: 'Barro F.C.',
      isHomeGame,
      bossModifier: 'BARRO_FISICO_60',
      bossModifierTitle: 'Modificador de Jefe: Barrizal Extremo',
      bossModifierDescription:
        'Solo aportan PEGADA los cromos con Físico >= 60.',
      golesRivalHint: '0 - 2 goles',
    };
  }

  const matchType: MatchType =
    matchNumber === 2 ? 'mini-jefe' : isBossMatch ? 'jefe' : 'normal';

  // 2ª División (interna 2): Copa de Cemento (4 partidos)
  if (division === 2) {
    if (!isBossMatch) {
      const defaults: Record<number, string> = {
        1: 'Unión Comarcal',
        2: 'Deportivo Sierra',
        3: 'Real Metrópoli',
      };
      return rollNonBossFromPool(
        2,
        defaults[matchNumber] ?? 'Unión Comarcal',
        matchType,
        '0 - 1 goles'
      );
    }
    return {
      division: 2,
      matchNumber,
      matchType: 'jefe',
      rivalName: 'Club de los Petrodólares',
      isHomeGame,
      bossModifier: 'PETRODOLARES_MIN_X2',
      bossModifierTitle: 'Modificador de Jefe: Chequera Galáctica',
      bossModifierDescription:
        'Anula multiplicadores individuales < x2.0 (incl. Holográfico x1.5 y Chilena x1.5), no el Mult total.',
      golesRivalHint: '0 - 2 goles',
    };
  }

  // 1ª División (interna 3): Superliga de Plata (4 partidos)
  if (division === 3) {
    if (!isBossMatch) {
      const defaults: Record<number, string> = {
        1: 'Atlético Puerto',
        2: 'Muralla Acero F.C.',
        3: 'Sporting Hierro',
      };
      return rollNonBossFromPool(
        3,
        defaults[matchNumber] ?? 'Atlético Puerto',
        matchType,
        '0 - 1 goles'
      );
    }
    return {
      division: 3,
      matchNumber,
      matchType: 'jefe',
      rivalName: 'Equipo del Régimen',
      isHomeGame,
      bossModifier: 'REGIMEN_PENALTIES_2',
      bossModifierTitle: 'Modificador de Jefe: Arbitraje Comprado',
      bossModifierDescription:
        'El rival arranca con ventaja arbitral (1 - 2 goles).',
      golesRivalHint: '1 - 2 goles (penalti)',
    };
  }

  // División de Élite (interna 4): Olimpo Continental (4 partidos)
  if (division === 4) {
    if (!isBossMatch) {
      const defaults: Record<number, string> = {
        1: 'Furia Roja C.F.',
        2: 'Centella Azul',
        3: 'Imperio Dorado',
      };
      return rollNonBossFromPool(
        4,
        defaults[matchNumber] ?? 'Furia Roja C.F.',
        matchType,
        '0 - 1 goles'
      );
    }
    return {
      division: 4,
      matchNumber,
      matchType: 'jefe',
      rivalName: 'Galácticos Continentales',
      isHomeGame,
      bossModifier: 'GALACTICOS_LAST_CHANCE_25',
      bossModifierTitle: 'GRAN FINAL: Galácticos Continentales',
      bossModifierDescription:
        'La barra rival gana +25% de defensa en la última ocasión.',
      golesRivalHint: '0 - 2 goles',
    };
  }

  // Modo Infinito (División 5+, Temporada s = division - 4)
  const season = getInfiniteSeason(division);
  const infiniteNames: Record<number, string> = {
    1: `Élite Cósmica T${season}`,
    2: `Rayo Estelar T${season}`,
    3: `Titanes de Oro T${season}`,
    4: `Soberanos Élite T${season}`,
  };
  const isBoss = matchNumber >= 4;
  const bossConfig =
    INFINITE_BOSS_ROTATION[(season - 1) % INFINITE_BOSS_ROTATION.length];

  const baseInfinite = rollNonBossFromPool(
    ((season + matchNumber) % 4) + 1,
    infiniteNames[matchNumber] ?? `Club Infinito T${season}-${matchNumber}`,
    matchType,
    isBoss && bossConfig.modifier === 'REGIMEN_PENALTIES_2'
      ? '1 - 2 goles (penalti)'
      : isBoss
      ? '0 - 2 goles'
      : '0 - 1 goles'
  );

  return {
    ...baseInfinite,
    bossModifier: isBoss ? bossConfig.modifier : 'NONE',
    bossModifierTitle: isBoss ? bossConfig.title : null,
    bossModifierDescription: isBoss ? bossConfig.description : null,
  };
}

function syncOpponentGolesHintWithMatch(
  opponent: MatchOpponentMeta,
  matchState: MatchState,
  isDailyChallenge: boolean
): MatchOpponentMeta {
  if (!isDailyChallenge) return opponent;
  return {
    ...opponent,
    golesRivalHint: `0 - ${matchState.golesRival}`,
  };
}

function buildMatchConfigForRun(
  runSeed: string,
  division: number,
  matchNumber: number,
  retryCount: number,
  formation: FormationId,
  maxPerkSlots: number,
  dailyModifierId: DailyModifierId | null = null,
  runGoalsBeforeMatch = 0,
  mutatorOverride: Mutator | null = null
): { config: MatchConfig; opponent: MatchOpponentMeta } {
  const opponent = getOpponentMeta(division, matchNumber, runSeed);
  const seed = `${runSeed}-D${division}-P${matchNumber}-R${retryCount}`;
  return {
    opponent,
    config: {
      seed,
      division,
      matchNumber,
      matchType: opponent.matchType,
      golesRivalOverride: null,
      formation,
      maxPerkSlots,
      bossModifier: opponent.bossModifier,
      dailyModifierId,
      ...(mutatorOverride ? { mutatorOverride } : {}),
      rivalName: opponent.rivalName,
      isHomeGame: opponent.isHomeGame,
      infiniteSeason: getInfiniteSeason(division),
      runGoalsBeforeMatch,
    },
  };
}

const STARTER_ARCHETYPE_ORDER: readonly BuildArchetype[] = [
  'TIKI_TAKA',
  'CONTRAGOLPE',
  'MURO',
  'ESTRELLAS',
  'FLEX',
] as const;

export function generateStarterPerkChoices(runSeed: string): Perk[] {
  const rng = new RogueFutRng(`${runSeed}-STARTER-PERK`).stream('tienda');
  const eligible = PERK_CATALOG.filter(
    (p) => p.rarity === 'COMUN' || p.rarity === 'RARA'
  );

  const buckets = new Map<BuildArchetype, Perk[]>();
  for (const arch of STARTER_ARCHETYPE_ORDER) {
    buckets.set(arch, []);
  }
  for (const perk of eligible) {
    const arch = getPerkArchetype(perk);
    const list = buckets.get(arch);
    if (list) {
      list.push(perk);
    }
  }

  const availableArchetypes = STARTER_ARCHETYPE_ORDER.filter(
    (arch) => (buckets.get(arch)?.length ?? 0) > 0
  );

  const selectedArchetypes: BuildArchetype[] = [];
  const pool = [...availableArchetypes];
  while (selectedArchetypes.length < 3 && pool.length > 0) {
    const idx = rng.nextInt(0, pool.length - 1);
    const [pickedArch] = pool.splice(idx, 1);
    selectedArchetypes.push(pickedArch);
  }

  return selectedArchetypes.map((arch) => {
    const bucket = buckets.get(arch)!;
    return { ...rng.pick(bucket) };
  });
}

export const DEFAULT_STARTER_FORMATION: FormationId = '4-4-2';
export const STARTER_FORMATION_OPTIONS: readonly FormationId[] = [
  '4-4-2',
  '4-3-3',
  '3-5-2',
  '5-3-2',
] as const;

/**
 * Reto Diario: formación determinista a partir de la semilla del día,
 * para que todos los jugadores compitan con el mismo dibujo.
 */
export function getDailyFormationForSeed(dailySeed: string): FormationId {
  const rng = new RogueFutRng(`${dailySeed}-FORMATION`).stream('partido');
  return STARTER_FORMATION_OPTIONS[
    rng.nextInt(0, STARTER_FORMATION_OPTIONS.length - 1)
  ];
}
/**
 * Returns the exact cumulative goals scored in the run without double-counting
 * match goals once `runResolveDuel` has committed them in POST_MATCH.
 */
export function getLiveTotalRunGoals(
  run: Pick<RunState, 'phase' | 'totalGoalsScored' | 'matchState'>
): number {
  return run.phase === 'IN_MATCH'
    ? Math.max(0, run.totalGoalsScored + run.matchState.golesUsuario)
    : Math.max(0, run.totalGoalsScored);
}

export function createInitialRun(runSeed = createRandomRunSeed()): RunState {
  const division = 1;
  const matchNumber = 1;
  const retryCount = 0;
  const lives = 1;
  const maxLives = 1;
  const coins = 6;
  const maxPerkSlots = 3;
  const formation: FormationId = DEFAULT_STARTER_FORMATION;
  const squad = createProceduralStartingSquad(
    new RogueFutRng(`${runSeed}-SQUAD`),
    formation
  );
  const perks: Perk[] = [];
  const starterPerkOffers = null;
  const revulsivos = createStartingRevulsivos();

  const { config, opponent } = buildMatchConfigForRun(
    runSeed,
    division,
    matchNumber,
    retryCount,
    formation,
    maxPerkSlots,
    null
  );
  const matchRng = new RogueFutRng(config.seed);
  const matchState = createMatchState(
    config,
    squad,
    perks,
    revulsivos,
    matchRng,
    lives
  );
  const syncedOpponent = syncOpponentGolesHintWithMatch(
    opponent,
    matchState,
    true
  );

  return {
    runSeed,
    phase: 'PRE_MATCH',
    division,
    matchNumber,
    retryCount,
    lives,
    maxLives,
    coins,
    maxPerkSlots,
    isInfiniteMode: false,
    infiniteSeason: 0,
    hasContinentalTrophy: false,
    squad,
    perks,
    starterPerkOffers,
    revulsivos,
    formation,
    opponent: syncedOpponent,
    matchState,
    lastRewards: null,
    shop: null,
    activePack: null,
    matchesWon: 0,
    divisionsCleared: 0,
    totalGoalsScored: 0,
    totalCoinsEarned: 0,
    totalPeligro: 0,
    isDailyChallenge: false,
    dailyChallenge: null,
  };
}

export function createDailyRun(
  dateKeyOrSeed: string = getDailyDateKeyUtc(),
  forcedModifierId?: DailyModifierId | null
): RunState {
  const dailyMeta: DailyChallengeMeta = getDailyChallengeMeta(
    dateKeyOrSeed,
    forcedModifierId
  );
  const mutator = getMutatorById(dailyMeta.modifierId);
  const runSeed = dailyMeta.dailySeed;
  const division = 1;
  const matchNumber = 1;
  const retryCount = 0;
  const lives = 1;
  const maxLives = 1;
  const coins = mutator?.startingCoins ?? 6;
  const maxPerkSlots = 3;
  const formation: FormationId = getDailyFormationForSeed(runSeed);

  const baseSquad = createProceduralStartingSquad(
    new RogueFutRng(`${runSeed}-SQUAD`),
    formation
  );
  const squad = baseSquad.map((c) =>
    applyDailyModifierToCard(c, dailyMeta.modifierId)
  );
  const perks: Perk[] = [];
  const starterPerkOffers = null;
  const revulsivos = createStartingRevulsivos();

  const { config, opponent } = buildMatchConfigForRun(
    runSeed,
    division,
    matchNumber,
    retryCount,
    formation,
    maxPerkSlots,
    dailyMeta.modifierId
  );
  const matchRng = new RogueFutRng(config.seed);
  const matchState = createMatchState(
    config,
    squad,
    perks,
    revulsivos,
    matchRng,
    lives
  );
  const syncedOpponent = syncOpponentGolesHintWithMatch(
    opponent,
    matchState,
    true
  );

  return {
    runSeed,
    phase: 'PRE_MATCH',
    division,
    matchNumber,
    retryCount,
    lives,
    maxLives,
    coins,
    maxPerkSlots,
    isInfiniteMode: false,
    infiniteSeason: 0,
    hasContinentalTrophy: false,
    squad,
    perks,
    starterPerkOffers,
    revulsivos,
    formation,
    opponent: syncedOpponent,
    matchState,
    lastRewards: null,
    shop: null,
    activePack: null,
    matchesWon: 0,
    divisionsCleared: 0,
    totalGoalsScored: 0,
    totalCoinsEarned: 0,
    totalPeligro: 0,
    isDailyChallenge: true,
    dailyChallenge: dailyMeta,
  };
}

/**
 * Comprueba si la run permite todavía elegir formación inicial:
 * solo en Carrera normal, en la previa (PRE_MATCH) del Partido 1 de 3ª División
 * (antes de iniciar el primer partido).
 */
export function canChooseStarterFormation(run: RunState): boolean {
  return (
    !run.isDailyChallenge &&
    run.phase === 'PRE_MATCH' &&
    run.division === 1 &&
    run.matchNumber === 1 &&
    run.retryCount === 0
  );
}

/**
 * Carrera normal: elige la formación inicial en la previa del Partido 1
 * (PRE_MATCH, D1-P1). Regenera la plantilla acorde a la formación. Queda
 * bloqueada para toda la run al iniciar el Partido 1.
 */
export function chooseStarterFormation(
  run: RunState,
  formation: FormationId
): RunState {
  if (!canChooseStarterFormation(run)) return run;
  if (!STARTER_FORMATION_OPTIONS.includes(formation)) return run;
  if (run.formation === formation) return run;

  const squad = createProceduralStartingSquad(
    new RogueFutRng(`${run.runSeed}-SQUAD`),
    formation
  );
  const config = { ...run.matchState.config, formation };
  const matchState = createMatchState(
    config,
    squad,
    run.perks,
    run.revulsivos,
    new RogueFutRng(config.seed),
    run.lives
  );
  return { ...run, formation, squad, matchState };
}
export function chooseStarterPerk(run: RunState, perkId: string): RunState {
  if (run.phase !== 'STARTER_PICK') return run;
  const offers =
    run.starterPerkOffers && run.starterPerkOffers.length === 3
      ? run.starterPerkOffers
      : generateStarterPerkChoices(run.runSeed);
  const chosen = offers.find((p) => p.id === perkId);
  if (!chosen) return run;

  const nextPerks: Perk[] = [{ ...chosen }];
  const matchRng = new RogueFutRng(run.matchState.config.seed);
  const nextMatchState = createMatchState(
    run.matchState.config,
    run.squad,
    nextPerks,
    run.revulsivos,
    matchRng,
    run.lives
  );

  return {
    ...run,
    phase: 'PRE_MATCH',
    perks: nextPerks,
    starterPerkOffers: null,
    matchState: nextMatchState,
  };
}

export function startRunMatch(run: RunState): RunState {
  if (run.phase !== 'PRE_MATCH') return run;
  const { config, opponent } = buildMatchConfigForRun(
    run.runSeed,
    run.division,
    run.matchNumber,
    run.retryCount,
    run.formation,
    run.maxPerkSlots,
    run.dailyChallenge?.modifierId ?? null,
    run.totalGoalsScored,
    run.mutatorOverride ?? null
  );
  const matchRng = new RogueFutRng(config.seed);
  const matchState = createMatchState(
    config,
    run.squad,
    run.perks,
    run.revulsivos,
    matchRng,
    run.lives
  );
  const syncedOpponent = syncOpponentGolesHintWithMatch(
    opponent,
    matchState,
    Boolean(run.isDailyChallenge)
  );

  return {
    ...run,
    phase: 'IN_MATCH',
    opponent: syncedOpponent,
    matchState,
    lastRewards: null,
  };
}

export function runGenerateNextChance(
  run: RunState,
  matchRng: RogueFutRng
): RunState {
  if (run.phase !== 'IN_MATCH') return run;
  return {
    ...run,
    matchState: generateNextChance(run.matchState, matchRng),
  };
}

export function runToggleCardSelection(run: RunState, cardId: string): RunState {
  if (run.phase !== 'IN_MATCH') return run;
  return {
    ...run,
    matchState: toggleActiveHandCard(run.matchState, cardId),
  };
}

export function runInsertCardAt(
  run: RunState,
  cardId: string,
  insertIndex?: number
): RunState {
  if (run.phase !== 'IN_MATCH') return run;
  return {
    ...run,
    matchState: insertActiveHandCardAt(run.matchState, cardId, insertIndex),
  };
}

export function runSwapSelectedCards(
  run: RunState,
  fromIndex: number,
  toIndex: number
): RunState {
  if (run.phase !== 'IN_MATCH') return run;
  return {
    ...run,
    matchState: swapActiveHandCards(run.matchState, fromIndex, toIndex),
  };
}

export function runRemoveSelectedCard(run: RunState, cardId: string): RunState {
  if (run.phase !== 'IN_MATCH') return run;
  return {
    ...run,
    matchState: removeActiveHandCard(run.matchState, cardId),
  };
}

export function runClearCardSelection(run: RunState): RunState {
  if (run.phase !== 'IN_MATCH') return run;
  return {
    ...run,
    matchState: clearActiveHandSelection(run.matchState),
  };
}

export function runReorderPerks(
  run: RunState,
  fromIndex: number,
  toIndex: number
): RunState {
  const nextMatch = reorderPerksInMatch(run.matchState, fromIndex, toIndex);
  return {
    ...run,
    perks: nextMatch.perks,
    matchState: nextMatch,
  };
}

export function runSelectRevulsivo(
  run: RunState,
  slotIndex: number | null
): RunState {
  if (run.phase !== 'IN_MATCH') return run;
  return {
    ...run,
    matchState: selectRevulsivoForPendingChance(run.matchState, slotIndex),
  };
}

export function runActivateInyeccion(
  run: RunState,
  targetCardIds?: readonly string[]
): RunState {
  if (run.phase !== 'IN_MATCH') return run;
  return {
    ...run,
    matchState: activateInyeccionMilagrosa(run.matchState, targetCardIds),
  };
}

export function runActivateSuero(
  run: RunState,
  targetCardId?: string
): RunState {
  if (run.phase !== 'IN_MATCH') return run;
  return {
    ...run,
    matchState: activateSueroFisiologico(run.matchState, targetCardId),
  };
}

export function runSellPerk(run: RunState, slotIndex: number): RunState {
  if (slotIndex < 0 || slotIndex >= run.perks.length) return run;
  const soldPerk = run.perks[slotIndex];
  if (!soldPerk) return run;

  const refund = getPerkSellPrice(soldPerk);
  const nextPerks = run.perks.filter((_, idx) => idx !== slotIndex);
  const updatedMatch = recalculatePendingChance({
    ...run.matchState,
    perks: nextPerks,
  });

  return {
    ...run,
    coins: run.coins + refund,
    perks: nextPerks,
    matchState: updatedMatch,
  };
}

export function runEmergencyLastBreath(run: RunState): RunState {
  if (run.phase !== 'IN_MATCH') return run;
  return {
    ...run,
    matchState: emergencyLastBreathRevive(run.matchState),
  };
}

function incrementShopScalingPerks(
  perks: readonly Perk[],
  maxSlots: number
): Perk[] {
  return perks.map((perk, idx) => {
    if (idx >= maxSlots) return perk;
    if (perk.specialEffect === 'CLAUSULA_RESCISION_SHOP_MULT') {
      return { ...perk, scalingStacks: (perk.scalingStacks ?? 0) + 1 };
    }
    return perk;
  });
}

export function runResolveDuel(
  run: RunState,
  matchRng: RogueFutRng
): RunState {
  if (run.phase !== 'IN_MATCH') return run;
  const nextMatch = resolvePendingDuel(run.matchState, matchRng);
  const syncedPerks = run.perks.map((p, idx) =>
    idx < nextMatch.perks.length ? nextMatch.perks[idx] : p
  );
  const lastRecord = nextMatch.history[nextMatch.history.length - 1];
  const instantCoins = lastRecord?.instantCoinsEarned ?? 0;
  const outcomeCoins = nextMatch.mutatorOutcomeCoinsDelta ?? 0;
  const shotPeligro = lastRecord?.calculation.peligro ?? 0;
  const nextTotalPeligro = round2((run.totalPeligro ?? 0) + shotPeligro);
  const coinsAfterGoal = Math.max(0, run.coins + instantCoins + outcomeCoins);
  const totalEarnedWithInstant =
    run.totalCoinsEarned +
    Math.max(0, instantCoins) +
    Math.max(0, outcomeCoins);

  if (nextMatch.status === 'VICTORIA') {
    const rewards = computePostMatchRewards(nextMatch, coinsAfterGoal);
    return {
      ...run,
      coins: coinsAfterGoal,
      squad: nextMatch.squad,
      perks: syncedPerks,
      revulsivos: nextMatch.revulsivos,
      matchState: nextMatch,
      lastRewards: rewards,
      phase: 'POST_MATCH',
      matchesWon: run.matchesWon + 1,
      totalGoalsScored: run.totalGoalsScored + nextMatch.golesUsuario,
      totalCoinsEarned: totalEarnedWithInstant + rewards.totalCoinsEarned,
      totalPeligro: nextTotalPeligro,
    };
  }

  if (nextMatch.status === 'DERROTA') {
    const rewards = computePostMatchRewards(nextMatch, coinsAfterGoal);
    return {
      ...run,
      coins: coinsAfterGoal,
      lives: nextMatch.lives,
      squad: nextMatch.squad,
      perks: syncedPerks,
      revulsivos: nextMatch.revulsivos,
      matchState: nextMatch,
      lastRewards: rewards,
      phase: 'POST_MATCH',
      totalGoalsScored: run.totalGoalsScored + nextMatch.golesUsuario,
      totalCoinsEarned: totalEarnedWithInstant,
      totalPeligro: nextTotalPeligro,
    };
  }

  return {
    ...run,
    coins: coinsAfterGoal,
    squad:
      nextMatch.squad !== run.matchState.squad ? nextMatch.squad : run.squad,
    perks: syncedPerks,
    totalCoinsEarned: totalEarnedWithInstant,
    totalPeligro: nextTotalPeligro,
    matchState: nextMatch,
  };
}

export function proceedAfterPostMatch(
  run: RunState,
  runRng: RogueFutRng
): RunState {
  if (run.phase !== 'POST_MATCH') return run;

  if (run.matchState.status === 'DERROTA') {
    return {
      ...run,
      lives: 0,
      phase: 'GAME_OVER',
    };
  }

  // VICTORIA
  const earned = run.lastRewards?.totalCoinsEarned ?? 0;
  const nextCoins = run.coins + earned;

  if (run.lastRewards?.isDivisionBossWin) {
    // Div 1 -> Desbloquea Hueco 4; Div 2 -> Desbloquea Hueco 5; Div 4 -> Trofeo Continental + Modo Infinito
    let unlockedSlots = run.maxPerkSlots;
    if (run.division === 1) {
      unlockedSlots = Math.max(4, run.maxPerkSlots);
    } else if (run.division >= 2) {
      unlockedSlots = Math.max(5, run.maxPerkSlots);
    }
    const wonTrophy = run.hasContinentalTrophy || run.division >= 4;

    return {
      ...run,
      coins: nextCoins,
      maxPerkSlots: unlockedSlots,
      hasContinentalTrophy: wonTrophy,
      divisionsCleared: (run.divisionsCleared ?? 0) + 1,
      phase: 'PROMOTED',
    };
  }

  const activeMutator = getMutatorById(
    run.dailyChallenge?.modifierId ?? null,
    run.mutatorOverride ?? null
  );
  const shop = generateShopState(
    runRng,
    run.perks.map((p) => p.id),
    0,
    run.division,
    activeMutator,
    {
      seed: run.runSeed,
      matchNumber: run.matchNumber,
      coins: nextCoins,
      excludedSquadNames: run.squad.map((c) => c.name),
    }
  );

  const shopRun: RunState = {
    ...run,
    coins: nextCoins,
    shop,
    phase: 'SHOP',
  };

  if (shop.mutatorRules?.closed) {
    return advanceFromShopToNextMatch(shopRun);
  }

  return shopRun;
}

export function enterShopAfterPromotion(
  run: RunState,
  runRng: RogueFutRng
): RunState {
  if (run.phase !== 'PROMOTED') return run;
  const nextDivision = run.division + 1;
  const infiniteSeason = getInfiniteSeason(nextDivision);
  const activeMutator = getMutatorById(
    run.dailyChallenge?.modifierId ?? null,
    run.mutatorOverride ?? null
  );
  const shop = generateShopState(
    runRng,
    run.perks.map((p) => p.id),
    0,
    nextDivision,
    activeMutator,
    {
      seed: run.runSeed,
      matchNumber: 1,
      coins: run.coins,
      excludedSquadNames: run.squad.map((c) => c.name),
    }
  );
  const shopRun: RunState = {
    ...run,
    division: nextDivision,
    matchNumber: 1,
    retryCount: 0,
    isInfiniteMode: nextDivision >= 5,
    infiniteSeason,
    shop,
    phase: 'SHOP',
  };

  if (shop.mutatorRules?.closed) {
    return advanceFromShopToNextMatch(shopRun);
  }

  return shopRun;
}

export function advanceFromShopToNextMatch(run: RunState): RunState {
  if (run.phase !== 'SHOP') return run;
  const maxMatches = getMatchesInDivision(run.division);
  const nextMatchNum =
    run.lastRewards?.isDivisionBossWin ? 1 : Math.min(maxMatches, run.matchNumber + 1);
  const { config, opponent } = buildMatchConfigForRun(
    run.runSeed,
    run.division,
    nextMatchNum,
    0,
    run.formation,
    run.maxPerkSlots,
    run.dailyChallenge?.modifierId ?? null,
    run.totalGoalsScored,
    run.mutatorOverride ?? null
  );
  const freshRng = new RogueFutRng(config.seed);
  const matchState = createMatchState(
    config,
    run.squad,
    run.perks,
    run.revulsivos,
    freshRng,
    run.lives
  );
  const syncedOpponent = syncOpponentGolesHintWithMatch(
    opponent,
    matchState,
    Boolean(run.isDailyChallenge)
  );

  return {
    ...run,
    matchNumber: nextMatchNum,
    retryCount: 0,
    phase: 'PRE_MATCH',
    opponent: syncedOpponent,
    matchState,
    shop: null,
    activePack: null,
    lastRewards: null,
  };
}

export function rerollShopInRun(run: RunState, runRng: RogueFutRng): RunState {
  if (
    !run.shop ||
    run.shop.mutatorRules?.closed ||
    run.shop.mutatorRules?.disableReroll ||
    run.coins < run.shop.rerollCost
  ) {
    return run;
  }
  const nextRerollCount = run.shop.rerollCount + 1;
  const remainingCoins = run.coins - run.shop.rerollCost;
  const activeMutator = getMutatorById(
    run.dailyChallenge?.modifierId ?? null,
    run.mutatorOverride ?? null
  );
  const nextShop = {
    ...generateShopState(
      runRng,
      run.perks.map((p) => p.id),
      nextRerollCount,
      run.division,
      activeMutator,
      {
        seed: run.runSeed,
        matchNumber: run.matchNumber,
        coins: remainingCoins,
        excludedSquadNames: run.squad.map((c) => c.name),
      }
    ),
    hasPurchased: Boolean(run.shop.hasPurchased),
    packBought: Boolean(run.shop.packBought),
    trainingUsed: Boolean(run.shop.trainingUsed),
  };
  return {
    ...run,
    coins: remainingCoins,
    shop: nextShop,
  };
}

export function buyShopCardAndReplace(
  run: RunState,
  offerId: string,
  replaceSquadIndex: number
): RunState {
  if (!run.shop || run.shop.mutatorRules?.closed) return run;
  const offer = run.shop.cards.find((c) => c.offerId === offerId);
  const effectivePrice = offer
    ? getShopCardEffectivePrice(offer, run.perks.slice(0, run.maxPerkSlots))
    : 0;
  if (!offer || offer.sold || run.coins < effectivePrice) return run;
  const draftedCard = applyDailyModifierToCard(
    { ...offer.card },
    run.dailyChallenge?.modifierId ?? null,
    run.mutatorOverride ?? null
  );
  if (
    !canReplaceSquadCardWithPosition(
      run.squad,
      replaceSquadIndex,
      draftedCard.position
    )
  ) {
    return run;
  }
  const nextSquad = run.squad.map((c, idx) =>
    idx === replaceSquadIndex ? draftedCard : c
  );
  const nextCards = run.shop.cards.map((c) =>
    c.offerId === offerId ? { ...c, sold: true } : c
  );
  const nextPerks = incrementShopScalingPerks(run.perks, run.maxPerkSlots);

  return {
    ...run,
    coins: run.coins - effectivePrice,
    squad: nextSquad,
    perks: nextPerks,
    shop: { ...run.shop, cards: nextCards, hasPurchased: true },
  };
}

export function buyShopPerk(
  run: RunState,
  offerId: string,
  replaceSlotIndex: number | null = null
): RunState {
  if (!run.shop || run.shop.mutatorRules?.closed) return run;
  const perkOffer = run.shop.perks.find((p) => p.offerId === offerId);
  if (!perkOffer || perkOffer.sold || run.coins < perkOffer.price) return run;

  let nextPerks = [...run.perks];
  if (nextPerks.length < run.maxPerkSlots) {
    nextPerks.push({ ...perkOffer.perk });
  } else if (
    replaceSlotIndex !== null &&
    replaceSlotIndex >= 0 &&
    replaceSlotIndex < run.maxPerkSlots
  ) {
    nextPerks = nextPerks.map((p, idx) =>
      idx === replaceSlotIndex ? { ...perkOffer.perk } : p
    );
  } else {
    return run;
  }

  return {
    ...run,
    coins: run.coins - perkOffer.price,
    perks: nextPerks,
    shop: {
      ...run.shop,
      perks: run.shop.perks.map((p) =>
        p.offerId === offerId ? { ...p, sold: true } : p
      ),
      hasPurchased: true,
    },
  };
}

export function buyBoosterPackInRun(
  run: RunState,
  runRng: RogueFutRng
): RunState {
  if (
    !run.shop ||
    run.shop.mutatorRules?.closed ||
    run.shop.mutatorRules?.disablePack ||
    run.shop.packBought ||
    run.coins < run.shop.packPrice
  ) {
    return run;
  }
  const pack = generateBoosterPack(
    runRng,
    'SHOP',
    `d${run.division}-p${run.matchNumber}-r${run.shop.rerollCount}`,
    run.division,
    run.squad.map((c) => c.name)
  );
  return {
    ...run,
    coins: run.coins - run.shop.packPrice,
    activePack: pack,
    shop: {
      ...run.shop,
      packBought: true,
      hasPurchased: true,
    },
  };
}

export function pickCardFromBoosterPack(
  run: RunState,
  packCardIndex: number,
  replaceSquadIndex: number
): RunState {
  if (!run.activePack) return run;
  const chosen = run.activePack.cards[packCardIndex];
  if (!chosen) return run;
  const draftedCard = applyDailyModifierToCard(
    { ...chosen },
    run.dailyChallenge?.modifierId ?? null,
    run.mutatorOverride ?? null
  );
  if (
    !canReplaceSquadCardWithPosition(
      run.squad,
      replaceSquadIndex,
      draftedCard.position
    )
  ) {
    return run;
  }
  const nextSquad = run.squad.map((c, idx) =>
    idx === replaceSquadIndex ? draftedCard : c
  );

  const wasSkipPack = run.activePack.source === 'SKIP_REWARD';
  const nextPerks = incrementShopScalingPerks(run.perks, run.maxPerkSlots);
  const nextRun: RunState = {
    ...run,
    squad: nextSquad,
    perks: nextPerks,
    activePack: null,
  };

  return wasSkipPack ? advanceFromShopToNextMatch(nextRun) : nextRun;
}

export function dismissBoosterPack(run: RunState): RunState {
  if (!run.activePack) return run;
  const wasSkipPack = run.activePack.source === 'SKIP_REWARD';
  const nextRun: RunState = {
    ...run,
    activePack: null,
  };
  return wasSkipPack ? advanceFromShopToNextMatch(nextRun) : nextRun;
}

export function restockRevulsivoInShop(
  run: RunState,
  slotIndex: number
): RunState {
  if (
    !run.shop ||
    run.shop.mutatorRules?.closed ||
    run.shop.mutatorRules?.disableRevulsivos
  ) {
    return run;
  }
  const cost = applyMutatorShopPrice(
    REVULSIVO_RESTOCK_COST,
    run.shop.mutatorRules
  );
  if (run.coins < cost) return run;
  const target = run.revulsivos[slotIndex];
  if (!target || !target.used) return run;

  return {
    ...run,
    coins: run.coins - cost,
    revulsivos: restockRevulsivoSlot(run.revulsivos, slotIndex),
    shop: {
      ...run.shop,
      hasPurchased: true,
    },
  };
}

export function levelUpCardInShop(run: RunState, squadIndex: number): RunState {
  if (
    !run.shop ||
    run.shop.mutatorRules?.closed ||
    run.shop.mutatorRules?.disableTraining ||
    run.shop.trainingUsed
  ) {
    return run;
  }
  const card = run.squad[squadIndex];
  if (!card || card.attributes.calidad >= 99) return run;

  const cost = getCardLevelUpCost(card, run.shop.mutatorRules);
  if (run.coins < cost) return run;

  const nextSquad = run.squad.map((c, idx) =>
    idx === squadIndex
      ? {
          ...c,
          attributes: {
            ...c.attributes,
            calidad: clampAttribute(c.attributes.calidad + 5),
          },
        }
      : c
  );

  const nextPerks = incrementShopScalingPerks(run.perks, run.maxPerkSlots);

  return {
    ...run,
    coins: run.coins - cost,
    squad: nextSquad,
    perks: nextPerks,
    shop: {
      ...run.shop,
      hasPurchased: true,
      trainingUsed: true,
    },
  };
}

export function applySkipShopReward(
  run: RunState,
  rewardType: SkipRewardType,
  runRng: RogueFutRng,
  foilTargetSquadIndex?: number
): RunState {
  if (run.phase !== 'SHOP' || !canSkipShop(run.shop)) return run;

  if (rewardType === 'BONUS_COINS') {
    const rewarded: RunState = {
      ...run,
      coins: run.coins + SKIP_SHOP_BONUS_COINS,
      totalCoinsEarned: run.totalCoinsEarned + SKIP_SHOP_BONUS_COINS,
    };
    return advanceFromShopToNextMatch(rewarded);
  }

  if (rewardType === 'FREE_PACK') {
    const pack = generateBoosterPack(
      runRng,
      'SKIP_REWARD',
      `skip-d${run.division}-p${run.matchNumber}`,
      run.division,
      run.squad.map((c) => c.name)
    );
    return {
      ...run,
      activePack: pack,
    };
  }

  // FOIL_UPGRADE
  if (
    foilTargetSquadIndex !== undefined &&
    foilTargetSquadIndex >= 0 &&
    foilTargetSquadIndex < run.squad.length
  ) {
    const nextSquad: PlayerCard[] = run.squad.map((c, idx) =>
      idx === foilTargetSquadIndex ? { ...c, edition: 'FOIL' } : c
    );
    const nextPerks = incrementShopScalingPerks(run.perks, run.maxPerkSlots);
    return advanceFromShopToNextMatch({
      ...run,
      squad: nextSquad,
      perks: nextPerks,
    });
  }

  return run;
}

export function abandonRunToGameOver(run: RunState): RunState {
  if (run.phase === 'GAME_OVER') return run;
  return {
    ...run,
    lives: 0,
    phase: 'GAME_OVER',
    abandoned: true,
    shop: null,
    activePack: null,
    lastRewards: null,
  };
}

export function syncPreMatchEdits(
  run: RunState,
  squad: PlayerCard[],
  perks: Perk[]
): RunState {
  // La formación está bloqueada durante toda la run (v2.8.0): se toma siempre de run.formation.
  const formation = run.formation;
  const updatedMatch = recalculatePendingChance({
    ...run.matchState,
    squad,
    perks,
    config: {
      ...run.matchState.config,
      formation,
      maxPerkSlots: run.maxPerkSlots,
    },
  });

  return {
    ...run,
    squad,
    perks,
    formation,
    matchState: updatedMatch,
  };
}
