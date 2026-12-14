import { BuildArchetype, Perk, PerkRarity } from '../types';

export const PERK_RARITY_PRICE: Record<PerkRarity, number> = {
  COMUN: 6,
  RARA: 9,
  LEGENDARIA: 14,
};

export const PERK_BALANCE = {
  RONDO_ETERNO: {
    rarity: 'COMUN' as PerkRarity,
    archetype: 'TIKI_TAKA' as BuildArchetype,
    initialChips: 10,
    stepChips: 12,
    maxChips: 120,
  },
  CAZAGOLES_CONTRA: {
    rarity: 'RARA' as PerkRarity,
    archetype: 'CONTRAGOLPE' as BuildArchetype,
    initialMult: 0,
    multPerGoal: 0.07,
    maxMult: 2.0,
  },
  FORTIN_INEXPUGNABLE: {
    rarity: 'RARA' as PerkRarity,
    archetype: 'MURO' as BuildArchetype,
    initialChips: 15,
    stepChips: 12,
    minDefInPlay: 2,
    maxChips: 120,
  },
  CLAUSULA_RESCISION: {
    rarity: 'RARA' as PerkRarity,
    archetype: 'ESTRELLAS' as BuildArchetype,
    initialMult: 0,
    stepMult: 0.1,
    maxMult: 2.0,
    maxStacks: 20,
  },
  METRONOMO_CENTRO: {
    rarity: 'RARA' as PerkRarity,
    archetype: 'TIKI_TAKA' as BuildArchetype,
    minCards: 4,
    minMed: 2,
    multBonus: 1.0,
  },
  CAJA_B_MASIA: {
    rarity: 'RARA' as PerkRarity,
    archetype: 'TIKI_TAKA' as BuildArchetype,
    bonusCoins: 4,
  },
  CEREBRO_TOTAL: {
    rarity: 'LEGENDARIA' as PerkRarity,
    archetype: 'TIKI_TAKA' as BuildArchetype,
    exactCards: 5,
    minMed: 3,
    multFactor: 2.0,
  },
  BALON_EN_LARGO: {
    rarity: 'COMUN' as PerkRarity,
    archetype: 'CONTRAGOLPE' as BuildArchetype,
    minCards: 2,
    maxCards: 3,
    chipsBonus: 35,
  },
  ZANCADA_SUPERSONICA: {
    rarity: 'RARA' as PerkRarity,
    archetype: 'CONTRAGOLPE' as BuildArchetype,
    maxCards: 3,
    minFisico: 75,
    multBonus: 0.8,
  },
  CONTRAGOLPE_QUIRURGICO: {
    rarity: 'LEGENDARIA' as PerkRarity,
    archetype: 'CONTRAGOLPE' as BuildArchetype,
    minCards: 2,
    maxCards: 3,
    multFactor: 1.7,
  },
  DOBLE_CERROJO: {
    rarity: 'COMUN' as PerkRarity,
    archetype: 'MURO' as BuildArchetype,
    chipsPerDefPor: 16,
  },
  HORMIGON_ARMADO: {
    rarity: 'RARA' as PerkRarity,
    archetype: 'MURO' as BuildArchetype,
    rivalBarraPct: -0.22,
    minDefPor: 2,
  },
  BUS_DOS_PISOS: {
    rarity: 'LEGENDARIA' as PerkRarity,
    archetype: 'MURO' as BuildArchetype,
    minDefPor: 3,
    multFactor: 1.75,
  },
  OJEADOR_ELITE: {
    rarity: 'COMUN' as PerkRarity,
    archetype: 'ESTRELLAS' as BuildArchetype,
    discountCoins: 2,
    minPrice: 1,
  },
  EGO_GALACTICO: {
    rarity: 'RARA' as PerkRarity,
    archetype: 'ESTRELLAS' as BuildArchetype,
    maxCards: 2,
    multBonus: 1.15,
  },
  TRIDENTE_GALACTICO: {
    rarity: 'LEGENDARIA' as PerkRarity,
    archetype: 'ESTRELLAS' as BuildArchetype,
    exactCards: 3,
    multFactor: 1.8,
  },
} as const;

export function getLocalizedPerkText(
  perk: Pick<Perk, 'name' | 'description' | 'i18n'>,
  lang: 'es' | 'en' = 'es'
): { name: string; description: string } {
  const localized = perk.i18n?.[lang];
  if (localized) return localized;
  return { name: perk.name, description: perk.description };
}

export function getScaledPerkValue(
  perk: Pick<Perk, 'specialEffect' | 'value' | 'scalingStacks'>,
  totalRunGoals = 0
): number {
  const stacks = Math.max(0, perk.scalingStacks ?? 0);
  switch (perk.specialEffect) {
    case 'RONDO_ETERNO_PARED_CONTROL':
      return Math.min(
        PERK_BALANCE.RONDO_ETERNO.maxChips,
        PERK_BALANCE.RONDO_ETERNO.initialChips +
          stacks * PERK_BALANCE.RONDO_ETERNO.stepChips
      );
    case 'CAZAGOLES_CONTRA_GOALS_MULT':
      return Math.min(
        PERK_BALANCE.CAZAGOLES_CONTRA.maxMult,
        Math.round(
          (PERK_BALANCE.CAZAGOLES_CONTRA.initialMult +
            Math.max(0, totalRunGoals) *
              PERK_BALANCE.CAZAGOLES_CONTRA.multPerGoal +
            Number.EPSILON) *
            100
        ) / 100
      );
    case 'FORTIN_INEXPUGNABLE_2DEF_WIN':
      return Math.min(
        PERK_BALANCE.FORTIN_INEXPUGNABLE.maxChips,
        PERK_BALANCE.FORTIN_INEXPUGNABLE.initialChips +
          stacks * PERK_BALANCE.FORTIN_INEXPUGNABLE.stepChips
      );
    case 'CLAUSULA_RESCISION_SHOP_MULT':
      return Math.min(
        PERK_BALANCE.CLAUSULA_RESCISION.maxMult,
        Math.round(
          (PERK_BALANCE.CLAUSULA_RESCISION.initialMult +
            stacks * PERK_BALANCE.CLAUSULA_RESCISION.stepMult +
            Number.EPSILON) *
            100
        ) / 100
      );
    default:
      return perk.value;
  }
}

export function getPerkArchetype(perk: Pick<Perk, 'archetype'>): BuildArchetype {
  return perk.archetype ?? 'FLEX';
}

export function getPerkPurchasePrice(perk: Pick<Perk, 'rarity'>): number {
  const rarity: PerkRarity = perk.rarity ?? 'COMUN';
  return PERK_RARITY_PRICE[rarity];
}

export function getPerkSellPrice(perk: Pick<Perk, 'rarity'>): number {
  return Math.floor(getPerkPurchasePrice(perk) / 2);
}

/**
 * Catálogo completo de 56 Talentos (23 Comunes, 23 Raros, 10 Legendarios).
 * Se conservan los índices base [0, 1, 2, 5, 11] por compatibilidad de inicio y pruebas.
 */
export const PERK_CATALOG: readonly Perk[] = [
  // [0] C1
  {
    id: 'perk-botas-hierro',
    name: 'Botas de Hierro',
    description: '+25 PEGADA base a cada cadena ofensiva.',
    operation: '+fichas',
    value: 25,
    rarity: 'COMUN',
    archetype: 'MURO',
    i18n: {
      es: {
        name: 'Botas de Hierro',
        description: '+25 PEGADA base a cada cadena ofensiva.',
      },
      en: {
        name: 'Iron Boots',
        description: '+25 base POWER to every attacking chain.',
      },
    },
  },
  // [1] C2
  {
    id: 'perk-pizarra-tactica',
    name: 'Pizarra Táctica',
    description: '+0.40 Mult sumado secuencialmente.',
    operation: '+mult',
    value: 0.4,
    rarity: 'COMUN',
    archetype: 'TIKI_TAKA',
    i18n: {
      es: {
        name: 'Pizarra Táctica',
        description: '+0.40 Mult sumado secuencialmente.',
      },
      en: {
        name: 'Tactical Whiteboard',
        description: '+0.40 Mult added sequentially.',
      },
    },
  },
  // [2] R1
  {
    id: 'perk-doble-punta',
    name: 'Doble Punta',
    description: 'x1.50 Mult aplicado en su hueco.',
    operation: 'x_mult',
    value: 1.5,
    rarity: 'RARA',
    archetype: 'CONTRAGOLPE',
    i18n: {
      es: {
        name: 'Doble Punta',
        description: 'x1.50 Mult aplicado en su hueco.',
      },
      en: {
        name: 'Twin Strikers',
        description: 'x1.50 Mult applied in its slot.',
      },
    },
  },
  // [3] R2
  {
    id: 'perk-presion-alta',
    name: 'Presión Alta',
    description: 'Reduce la Barra Rival un 18%.',
    operation: 'rival_barra_pct',
    value: -0.18,
    rarity: 'RARA',
    archetype: 'CONTRAGOLPE',
    i18n: {
      es: {
        name: 'Presión Alta',
        description: 'Reduce la Barra Rival un 18%.',
      },
      en: {
        name: 'High Press',
        description: 'Reduces the Rival Bar by 18%.',
      },
    },
  },
  // [4] C3
  {
    id: 'perk-bombonera',
    name: 'Factor Estadio',
    description: '+20 PEGADA en partidos jugados en casa.',
    operation: '+fichas',
    value: 20,
    rarity: 'COMUN',
    archetype: 'FLEX',
    specialEffect: 'FACTOR_ESTADIO_HOME_20',
    i18n: {
      es: {
        name: 'Factor Estadio',
        description: '+20 PEGADA en partidos jugados en casa.',
      },
      en: {
        name: 'Home Fortress',
        description: '+20 POWER in home matches.',
      },
    },
  },
  // [5] L1
  {
    id: 'perk-contraataque',
    name: 'Contra Letal',
    description: 'x2.00 Mult (amplifica los +Mult previos).',
    operation: 'x_mult',
    value: 2.0,
    rarity: 'LEGENDARIA',
    archetype: 'CONTRAGOLPE',
    i18n: {
      es: {
        name: 'Contra Letal',
        description: 'x2.00 Mult (amplifica los +Mult previos).',
      },
      en: {
        name: 'Lethal Counter',
        description: 'x2.00 Mult (amplifies prior +Mult bonuses).',
      },
    },
  },
  // [6] R3
  {
    id: 'perk-charla-vestuario',
    name: 'Charla de Vestuario',
    description: '+0.65 Mult sumado en su hueco de talentos.',
    operation: '+mult',
    value: 0.65,
    rarity: 'RARA',
    archetype: 'FLEX',
    i18n: {
      es: {
        name: 'Charla de Vestuario',
        description: '+0.65 Mult sumado en su hueco de talentos.',
      },
      en: {
        name: 'Locker Room Talk',
        description: '+0.65 Mult added in its talent slot.',
      },
    },
  },
  // [7] L2
  {
    id: 'perk-balon-oro',
    name: 'Balón de Oro',
    description: 'x2.25 Mult legendario en el remate.',
    operation: 'x_mult',
    value: 2.25,
    rarity: 'LEGENDARIA',
    archetype: 'ESTRELLAS',
    i18n: {
      es: {
        name: 'Balón de Oro',
        description: 'x2.25 Mult legendario en el remate.',
      },
      en: {
        name: 'Golden Ball',
        description: 'Legendary x2.25 Mult in its slot.',
      },
    },
  },
  // [8] R23
  {
    id: 'perk-el-maletin',
    name: 'El Maletín',
    description: 'Reduce un 15% la Barra de Defensa rival desde el pitido inicial.',
    operation: 'rival_barra_pct',
    value: -0.15,
    rarity: 'RARA',
    archetype: 'FLEX',
    specialEffect: 'MALETIN_KICKOFF_15',
    i18n: {
      es: {
        name: 'El Maletín',
        description: 'Reduce un 15% la Barra de Defensa rival desde el pitido inicial.',
      },
      en: {
        name: 'The Briefcase',
        description: 'Reduces the Rival Defense Bar by 15% from kickoff.',
      },
    },
  },
  // [9] L3
  {
    id: 'perk-ruleta-mister',
    name: 'Ruleta Rusa del Míster',
    description: '50% de probabilidad de multiplicar el Peligro x3.0; 50% de disparo al palo.',
    operation: 'x_mult',
    value: 3.0,
    rarity: 'LEGENDARIA',
    archetype: 'FLEX',
    specialEffect: 'RULETA_X3_OR_PALO',
    i18n: {
      es: {
        name: 'Ruleta Rusa del Míster',
        description: '50% de probabilidad de multiplicar el Peligro x3.0; 50% de disparo al palo.',
      },
      en: {
        name: "Gaffer's Russian Roulette",
        description: '50% chance to multiply Danger by x3.0; 50% forced hit off the post.',
      },
    },
  },
  // [10] R4
  {
    id: 'perk-falso-9',
    name: 'Falso 9',
    description: 'Tu MED con mayor Calidad en la jugada cuenta también como DEL (+50% Calidad si remata al final, +25% en otra posición).',
    operation: '+fichas',
    value: 0,
    rarity: 'RARA',
    archetype: 'TIKI_TAKA',
    specialEffect: 'FALSO_9',
    i18n: {
      es: {
        name: 'Falso 9',
        description: 'Tu MED con mayor Calidad en la jugada cuenta también como DEL (+50% Calidad si remata al final, +25% en otra posición).',
      },
      en: {
        name: 'False 9',
        description: 'Your highest-Quality MID in play also counts as FWD (+50% QUA if finishing last, +25% otherwise).',
      },
    },
  },
  // [11] R5
  {
    id: 'perk-inyeccion-milagrosa',
    name: 'Inyección Milagrosa',
    description: 'Revive hasta 2 jugadores agotados una vez por partido para volver a alinearlos.',
    operation: '+fichas',
    value: 0,
    rarity: 'RARA',
    archetype: 'FLEX',
    specialEffect: 'INYECCION_REVIVE_2',
    i18n: {
      es: {
        name: 'Inyección Milagrosa',
        description: 'Revive hasta 2 jugadores agotados una vez por partido para volver a alinearlos.',
      },
      en: {
        name: 'Miracle Injection',
        description: 'Revives up to 2 exhausted players once per match so they can play again.',
      },
    },
  },
  // [12] R6
  {
    id: 'perk-prima-por-gol',
    name: 'Prima por Gol',
    description: 'Otorga +2 MON instantáneas a tu hucha cada vez que marcas un gol.',
    operation: '+fichas',
    value: 0,
    rarity: 'RARA',
    archetype: 'ESTRELLAS',
    specialEffect: 'PRIMA_POR_GOL_2',
    i18n: {
      es: {
        name: 'Prima por Gol',
        description: 'Otorga +2 MON instantáneas a tu hucha cada vez que marcas un gol.',
      },
      en: {
        name: 'Goal Bonus',
        description: 'Grants +2 instant COINS every time you score a goal.',
      },
    },
  },
  // [13] R7
  {
    id: 'perk-hooligans-valla',
    name: 'Hooligans en la Valla',
    description: 'En partidos de local, la Barra Rival pierde un 25% de defensa.',
    operation: 'rival_barra_pct',
    value: -0.25,
    rarity: 'RARA',
    archetype: 'FLEX',
    specialEffect: 'HOOLIGANS_HOME_25',
    i18n: {
      es: {
        name: 'Hooligans en la Valla',
        description: 'En partidos de local, la Barra Rival pierde un 25% de defensa.',
      },
      en: {
        name: 'Fence Hooligans',
        description: 'In home matches, the Rival Bar loses 25% defense.',
      },
    },
  },
  // [14] C5
  {
    id: 'perk-charla-motivacional',
    name: 'Charla Motivacional',
    description: '+0.40 Mult constante en cada ocasión de ataque.',
    operation: '+mult',
    value: 0.4,
    rarity: 'COMUN',
    archetype: 'FLEX',
    i18n: {
      es: {
        name: 'Charla Motivacional',
        description: '+0.40 Mult constante en cada ocasión de ataque.',
      },
      en: {
        name: 'Pep Talk',
        description: 'Steady +0.40 Mult on every attacking chance.',
      },
    },
  },

  // --- COMUNES ADICIONALES (C6..C20) ---
  // [15] C6
  {
    id: 'perk-pase-hueco',
    name: 'Pase al Hueco',
    description: '+25 PEGADA si participan al menos 2 MED en la jugada.',
    operation: '+fichas',
    value: 25,
    rarity: 'COMUN',
    archetype: 'TIKI_TAKA',
    specialEffect: 'PASE_HUECO_2_MED_25',
    i18n: {
      es: {
        name: 'Pase al Hueco',
        description: '+25 PEGADA si participan al menos 2 MED en la jugada.',
      },
      en: {
        name: 'Through Ball',
        description: '+25 POWER if at least 2 MIDs participate in the play.',
      },
    },
  },
  // [16] C7
  {
    id: 'perk-autobus-barrio',
    name: 'Autobús de Barrio',
    description: '+35 PEGADA si juegas con al menos 1 DEF en la cadena.',
    operation: '+fichas',
    value: 35,
    rarity: 'COMUN',
    archetype: 'MURO',
    specialEffect: 'AUTOBUS_DEF_35',
    i18n: {
      es: {
        name: 'Autobús de Barrio',
        description: '+35 PEGADA si juegas con al menos 1 DEF en la cadena.',
      },
      en: {
        name: 'Neighborhood Bus',
        description: '+35 POWER if at least 1 DEF is in the chain.',
      },
    },
  },
  // [17] C8
  {
    id: 'perk-suero-fisiologico',
    name: 'Suero Fisiológico',
    description: 'Recupera a 1 jugador agotado una vez por partido.',
    operation: '+fichas',
    value: 0,
    rarity: 'COMUN',
    archetype: 'FLEX',
    specialEffect: 'SUERO_REVIVE_1',
    i18n: {
      es: {
        name: 'Suero Fisiológico',
        description: 'Recupera a 1 jugador agotado una vez por partido.',
      },
      en: {
        name: 'Saline Drip',
        description: 'Recovers 1 exhausted player once per match.',
      },
    },
  },
  // [18] C9
  {
    id: 'perk-canillera-carbono',
    name: 'Canillera de Carbono',
    description: '+20 PEGADA directa en cada disparo a puerta.',
    operation: '+fichas',
    value: 20,
    rarity: 'COMUN',
    archetype: 'MURO',
    i18n: {
      es: {
        name: 'Canillera de Carbono',
        description: '+20 PEGADA directa en cada disparo a puerta.',
      },
      en: {
        name: 'Carbon Shin Guards',
        description: '+20 direct POWER on every shot on goal.',
      },
    },
  },
  // [19] C10
  {
    id: 'perk-cafe-vestuario',
    name: 'Café de Vestuario',
    description: '+0.35 Mult rápido en su hueco de medalla.',
    operation: '+mult',
    value: 0.35,
    rarity: 'COMUN',
    archetype: 'FLEX',
    i18n: {
      es: {
        name: 'Café de Vestuario',
        description: '+0.35 Mult rápido en su hueco de medalla.',
      },
      en: {
        name: 'Halftime Espresso',
        description: 'Quick +0.35 Mult in its medal slot.',
      },
    },
  },
  // [20] C11
  {
    id: 'perk-balon-parado',
    name: 'Pizarra de Córner',
    description: '+30 PEGADA en jugadas de 3 o más cromos.',
    operation: '+fichas',
    value: 30,
    rarity: 'COMUN',
    archetype: 'TIKI_TAKA',
    specialEffect: 'CORNER_3PLUS_30',
    i18n: {
      es: {
        name: 'Pizarra de Córner',
        description: '+30 PEGADA en jugadas de 3 o más cromos.',
      },
      en: {
        name: 'Corner Playbook',
        description: '+30 POWER on plays of 3 or more cards.',
      },
    },
  },
  // [21] C12
  {
    id: 'perk-silbato-casero',
    name: 'Silbato Casero',
    description: 'Reduce la Barra Rival un 8% (-0.08).',
    operation: 'rival_barra_pct',
    value: -0.08,
    rarity: 'COMUN',
    archetype: 'FLEX',
    i18n: {
      es: {
        name: 'Silbato Casero',
        description: 'Reduce la Barra Rival un 8% (-0.08).',
      },
      en: {
        name: 'Hometown Whistle',
        description: 'Reduces the Rival Bar by 8% (-0.08).',
      },
    },
  },
  // [22] C13
  {
    id: 'perk-espiritu-cantera',
    name: 'Espíritu de Cantera',
    description: '+18 PEGADA por cada cromo Canterano en la jugada.',
    operation: '+fichas',
    value: 18,
    rarity: 'COMUN',
    archetype: 'ESTRELLAS',
    specialEffect: 'CANTERA_CHIPS_18',
    i18n: {
      es: {
        name: 'Espíritu de Cantera',
        description: '+18 PEGADA por cada cromo Canterano en la jugada.',
      },
      en: {
        name: 'Academy Spirit',
        description: '+18 POWER for each Academy card in the play.',
      },
    },
  },
  // [23] C14
  {
    id: 'perk-portero-libero',
    name: 'Portero Líbero',
    description: '+0.60 Mult si un POR inicia o participa en la jugada.',
    operation: '+mult',
    value: 0.6,
    rarity: 'COMUN',
    archetype: 'MURO',
    specialEffect: 'POR_MULT_60',
    i18n: {
      es: {
        name: 'Portero Líbero',
        description: '+0.60 Mult si un POR inicia o participa en la jugada.',
      },
      en: {
        name: 'Sweeper Keeper',
        description: '+0.60 Mult if a GK starts or joins the play.',
      },
    },
  },
  // [24] C15
  {
    id: 'perk-venda-guerrera',
    name: 'Vendaje de Guerra',
    description: '+28 PEGADA si algún cromo de la jugada tiene Físico >= 70.',
    operation: '+fichas',
    value: 28,
    rarity: 'COMUN',
    archetype: 'MURO',
    specialEffect: 'FISICO70_CHIPS_28',
    i18n: {
      es: {
        name: 'Vendaje de Guerra',
        description: '+28 PEGADA si algún cromo de la jugada tiene Físico >= 70.',
      },
      en: {
        name: 'Battle Tape',
        description: '+28 POWER if any card in play has Physical >= 70.',
      },
    },
  },
  // [25] C16
  {
    id: 'perk-calentamiento-expres',
    name: 'Calentamiento Exprés',
    description: '+35 PEGADA en el primer ataque de cada partido.',
    operation: '+fichas',
    value: 35,
    rarity: 'COMUN',
    archetype: 'CONTRAGOLPE',
    specialEffect: 'FIRST_ATTACK_CHIPS_35',
    i18n: {
      es: {
        name: 'Calentamiento Exprés',
        description: '+35 PEGADA en el primer ataque de cada partido.',
      },
      en: {
        name: 'Express Warmup',
        description: '+35 POWER on the first attack of each match.',
      },
    },
  },
  // [26] C17
  {
    id: 'perk-grada-joven',
    name: 'Grada Joven',
    description: '+0.45 Mult adicional cuando juegas en casa.',
    operation: '+mult',
    value: 0.45,
    rarity: 'COMUN',
    archetype: 'FLEX',
    specialEffect: 'GRADA_HOME_MULT_45',
    i18n: {
      es: {
        name: 'Grada Joven',
        description: '+0.45 Mult adicional cuando juegas en casa.',
      },
      en: {
        name: 'Youth Stand',
        description: '+0.45 extra Mult when playing at home.',
      },
    },
  },
  // [27] C18
  {
    id: 'perk-banderin-corner',
    name: 'Banderín Afilado',
    description: '+15 PEGADA por cada DEL presente en la jugada.',
    operation: '+fichas',
    value: 15,
    rarity: 'COMUN',
    archetype: 'CONTRAGOLPE',
    specialEffect: 'DEL_CHIPS_15',
    i18n: {
      es: {
        name: 'Banderín Afilado',
        description: '+15 PEGADA por cada DEL presente en la jugada.',
      },
      en: {
        name: 'Sharp Corner Flag',
        description: '+15 POWER for each FWD in the play.',
      },
    },
  },
  // [28] C19
  {
    id: 'perk-chubasquero-tactico',
    name: 'Chubasquero del Míster',
    description: '+0.50 Mult si todos los cromos de la jugada tienen Físico >= 60.',
    operation: '+mult',
    value: 0.5,
    rarity: 'COMUN',
    archetype: 'MURO',
    specialEffect: 'ALL_FIS60_MULT_50',
    i18n: {
      es: {
        name: 'Chubasquero del Míster',
        description: '+0.50 Mult si todos los cromos de la jugada tienen Físico >= 60.',
      },
      en: {
        name: "Gaffer's Raincoat",
        description: '+0.50 Mult if every card in play has Physical >= 60.',
      },
    },
  },
  // [29] C20
  {
    id: 'perk-marcaje-hombre',
    name: 'Marcaje al Hombre',
    description: 'Reduce la Barra Rival un 10% si participa al menos 1 DEF.',
    operation: 'rival_barra_pct',
    value: -0.1,
    rarity: 'COMUN',
    archetype: 'MURO',
    specialEffect: 'MARCAJE_DEF_10',
    i18n: {
      es: {
        name: 'Marcaje al Hombre',
        description: 'Reduce la Barra Rival un 10% si participa al menos 1 DEF.',
      },
      en: {
        name: 'Man-Marking',
        description: 'Reduces the Rival Bar by 10% if at least 1 DEF is in play.',
      },
    },
  },

  // --- RAROS ADICIONALES (R8..R14) ---
  // [30] R8
  {
    id: 'perk-catenaccio-roto',
    name: 'Catenaccio Roto',
    description: 'Cadenas con >= 2 DEF otorgan x2.00 Mult en este hueco.',
    operation: 'x_mult',
    value: 2.0,
    rarity: 'RARA',
    archetype: 'MURO',
    specialEffect: 'CATENACCIO_ROTO_2DEF_X2',
    i18n: {
      es: {
        name: 'Catenaccio Roto',
        description: 'Cadenas con >= 2 DEF otorgan x2.00 Mult en este hueco.',
      },
      en: {
        name: 'Broken Catenaccio',
        description: 'Chains with >= 2 DEF grant x2.00 Mult in this slot.',
      },
    },
  },
  // [31] R9
  {
    id: 'perk-aspersor-traicionero',
    name: 'Aspersor Traicionero',
    description: 'Las jugadas de exactamente 2 cartas multiplican su PEGADA x2.',
    operation: '+fichas',
    value: 0,
    rarity: 'RARA',
    archetype: 'CONTRAGOLPE',
    specialEffect: 'ASPERSOR_2CARDS_X2_PEGADA',
    i18n: {
      es: {
        name: 'Aspersor Traicionero',
        description: 'Las jugadas de exactamente 2 cartas multiplican su PEGADA x2.',
      },
      en: {
        name: 'Rogue Sprinkler',
        description: 'Exact 2-card plays multiply their POWER by x2.',
      },
    },
  },
  // [32] R10
  {
    id: 'perk-el-9-tanque',
    name: "El '9' Tanque",
    description: 'Cada DEL colocado tras un MED o DEL suma +50% de su Calidad en PEGADA.',
    operation: '+fichas',
    value: 0,
    rarity: 'RARA',
    archetype: 'CONTRAGOLPE',
    specialEffect: 'NUEVE_TANQUE_50',
    i18n: {
      es: {
        name: "El '9' Tanque",
        description: 'Cada DEL colocado tras un MED o DEL suma +50% de su Calidad en PEGADA.',
      },
      en: {
        name: "Target Man '9'",
        description: 'Each FWD placed after a MID or FWD adds +50% of their Quality as POWER.',
      },
    },
  },
  // [33] R11
  {
    id: 'perk-pared-infinita',
    name: 'Pared Infinita',
    description: 'Dos MED consecutivos en la jugada otorgan +0.50 Mult adicional.',
    operation: '+mult',
    value: 0.5,
    rarity: 'RARA',
    archetype: 'TIKI_TAKA',
    specialEffect: 'PARED_INFINITA_MULT_50',
    i18n: {
      es: {
        name: 'Pared Infinita',
        description: 'Dos MED consecutivos en la jugada otorgan +0.50 Mult adicional.',
      },
      en: {
        name: 'Endless One-Two',
        description: 'Two consecutive MIDs in play grant an extra +0.50 Mult.',
      },
    },
  },
  // [34] R12
  {
    id: 'perk-estadio-caldera',
    name: 'Caldera de Nervión',
    description: 'Reduce un 18% la Barra Rival en la última ocasión y en la Prórroga.',
    operation: 'rival_barra_pct',
    value: -0.18,
    rarity: 'RARA',
    archetype: 'FLEX',
    specialEffect: 'CLIMAX_BARRA_MINUS_18',
    i18n: {
      es: {
        name: 'Caldera de Nervión',
        description: 'Reduce un 18% la Barra Rival en la última ocasión y en la Prórroga.',
      },
      en: {
        name: 'Boiling Cauldron',
        description: 'Reduces the Rival Bar by 18% on the final chance and Extra Time.',
      },
    },
  },
  // [35] R13
  {
    id: 'perk-dupla-dorada',
    name: 'Dupla Dorada',
    description: 'Otorga x2.00 Mult si participan 2 o más cromos Crack en la jugada.',
    operation: 'x_mult',
    value: 2.0,
    rarity: 'RARA',
    archetype: 'ESTRELLAS',
    specialEffect: 'CRACK_DUO_X2',
    i18n: {
      es: {
        name: 'Dupla Dorada',
        description: 'Otorga x2.00 Mult si participan 2 o más cromos Crack en la jugada.',
      },
      en: {
        name: 'Golden Duo',
        description: 'Grants x2.00 Mult if 2 or more Star cards are in play.',
      },
    },
  },
  // [36] R14
  {
    id: 'perk-bota-fuego',
    name: 'Bota de Fuego',
    description: '+55 PEGADA si el último cromo rematador es un DEL.',
    operation: '+fichas',
    value: 55,
    rarity: 'RARA',
    archetype: 'CONTRAGOLPE',
    specialEffect: 'REMATE_DEL_CHIPS_55',
    i18n: {
      es: {
        name: 'Bota de Fuego',
        description: '+55 PEGADA si el último cromo rematador es un DEL.',
      },
      en: {
        name: 'Blazing Boot',
        description: '+55 POWER if the finishing last card is a FWD.',
      },
    },
  },

  // --- LEGENDARIOS ADICIONALES (L4..L6) ---
  // [37] L4
  {
    id: 'perk-barrilete-cosmico',
    name: 'Barrilete Cósmico',
    description: 'En la última ocasión regular, tu mejor cromo en cancha aporta x3.0 PEGADA.',
    operation: '+fichas',
    value: 0,
    rarity: 'LEGENDARIA',
    archetype: 'ESTRELLAS',
    specialEffect: 'BARRILETE_CHANCE4_X3_PEGADA',
    i18n: {
      es: {
        name: 'Barrilete Cósmico',
        description: 'En la última ocasión regular, tu mejor cromo en cancha aporta x3.0 PEGADA.',
      },
      en: {
        name: 'Cosmic Kite',
        description: 'On the final regular chance, your best card on the pitch adds x3.0 POWER.',
      },
    },
  },
  // [38] L5
  {
    id: 'perk-laser-verde',
    name: 'Láser Verde en el Ojo',
    description: 'Anula el margen aleatorio del portero en el duelo si tu Mult supera x3.0.',
    operation: 'rival_barra_pct',
    value: 0,
    rarity: 'LEGENDARIA',
    archetype: 'TIKI_TAKA',
    specialEffect: 'LASER_VERDE_MULT3',
    i18n: {
      es: {
        name: 'Láser Verde en el Ojo',
        description: 'Anula el margen aleatorio del portero en el duelo si tu Mult supera x3.0.',
      },
      en: {
        name: 'Green Laser Pointer',
        description: 'Cancels the goalkeeper random variance in the duel if your Mult exceeds x3.0.',
      },
    },
  },
  // [39] L6
  {
    id: 'perk-mano-de-dios',
    name: 'Mano de Dios',
    description: 'Convierte 1 tiro al PALO por partido en ¡GOL! directo.',
    operation: '+fichas',
    value: 0,
    rarity: 'LEGENDARIA',
    archetype: 'FLEX',
    specialEffect: 'MANO_DE_DIOS_PALO_GOL',
    i18n: {
      es: {
        name: 'Mano de Dios',
        description: 'Convierte 1 tiro al PALO por partido en ¡GOL! directo.',
      },
      en: {
        name: 'Hand of God',
        description: 'Turns 1 shot off the POST per match into a direct GOAL.',
      },
    },
  },

  // --- ESCALABLES DE ARQUETIPO (TANDA 1) ---
  // [40] C21 (TIKI_TAKA)
  {
    id: 'perk-rondo-eterno',
    name: 'Rondo Eterno',
    description: `Empieza en +${PERK_BALANCE.RONDO_ETERNO.initialChips} PEGADA y gana +${PERK_BALANCE.RONDO_ETERNO.stepChips} PEGADA permanente cada vez que se activa Pared Rápida o el combo Control Total (máx. +${PERK_BALANCE.RONDO_ETERNO.maxChips} PEGADA).`,
    operation: '+fichas',
    value: PERK_BALANCE.RONDO_ETERNO.initialChips,
    rarity: PERK_BALANCE.RONDO_ETERNO.rarity,
    archetype: PERK_BALANCE.RONDO_ETERNO.archetype,
    specialEffect: 'RONDO_ETERNO_PARED_CONTROL',
    i18n: {
      es: {
        name: 'Rondo Eterno',
        description: `Empieza en +${PERK_BALANCE.RONDO_ETERNO.initialChips} PEGADA y gana +${PERK_BALANCE.RONDO_ETERNO.stepChips} PEGADA permanente cada vez que se activa Pared Rápida o el combo Control Total (máx. +${PERK_BALANCE.RONDO_ETERNO.maxChips} PEGADA).`,
      },
      en: {
        name: 'Eternal Rondo',
        description: `Starts at +${PERK_BALANCE.RONDO_ETERNO.initialChips} POWER and gains +${PERK_BALANCE.RONDO_ETERNO.stepChips} permanent POWER whenever Quick One-Two or Total Control triggers (max +${PERK_BALANCE.RONDO_ETERNO.maxChips} POWER).`,
      },
    },
  },
  // [41] R15 (CONTRAGOLPE)
  {
    id: 'perk-cazagoles-contra',
    name: 'Cazagoles de Contra',
    description: `+${PERK_BALANCE.CAZAGOLES_CONTRA.multPerGoal.toFixed(2)} Mult por cada gol marcado en esta run (máx. +${PERK_BALANCE.CAZAGOLES_CONTRA.maxMult.toFixed(2)} Mult).`,
    operation: '+mult',
    value: PERK_BALANCE.CAZAGOLES_CONTRA.initialMult,
    rarity: PERK_BALANCE.CAZAGOLES_CONTRA.rarity,
    archetype: PERK_BALANCE.CAZAGOLES_CONTRA.archetype,
    specialEffect: 'CAZAGOLES_CONTRA_GOALS_MULT',
    i18n: {
      es: {
        name: 'Cazagoles de Contra',
        description: `+${PERK_BALANCE.CAZAGOLES_CONTRA.multPerGoal.toFixed(2)} Mult por cada gol marcado en esta run (máx. +${PERK_BALANCE.CAZAGOLES_CONTRA.maxMult.toFixed(2)} Mult).`,
      },
      en: {
        name: 'Counter Poacher',
        description: `+${PERK_BALANCE.CAZAGOLES_CONTRA.multPerGoal.toFixed(2)} Mult for every goal scored in this run (max +${PERK_BALANCE.CAZAGOLES_CONTRA.maxMult.toFixed(2)} Mult).`,
      },
    },
  },
  // [42] R16 (MURO)
  {
    id: 'perk-fortin-inexpugnable',
    name: 'Fortín Inexpugnable',
    description: `Empieza en +${PERK_BALANCE.FORTIN_INEXPUGNABLE.initialChips} PEGADA y gana +${PERK_BALANCE.FORTIN_INEXPUGNABLE.stepChips} PEGADA permanente cada vez que ganas un partido habiendo usado al menos ${PERK_BALANCE.FORTIN_INEXPUGNABLE.minDefInPlay} DEF en alguna jugada (máx. +${PERK_BALANCE.FORTIN_INEXPUGNABLE.maxChips} PEGADA).`,
    operation: '+fichas',
    value: PERK_BALANCE.FORTIN_INEXPUGNABLE.initialChips,
    rarity: PERK_BALANCE.FORTIN_INEXPUGNABLE.rarity,
    archetype: PERK_BALANCE.FORTIN_INEXPUGNABLE.archetype,
    specialEffect: 'FORTIN_INEXPUGNABLE_2DEF_WIN',
    i18n: {
      es: {
        name: 'Fortín Inexpugnable',
        description: `Empieza en +${PERK_BALANCE.FORTIN_INEXPUGNABLE.initialChips} PEGADA y gana +${PERK_BALANCE.FORTIN_INEXPUGNABLE.stepChips} PEGADA permanente cada vez que ganas un partido habiendo usado al menos ${PERK_BALANCE.FORTIN_INEXPUGNABLE.minDefInPlay} DEF en alguna jugada (máx. +${PERK_BALANCE.FORTIN_INEXPUGNABLE.maxChips} PEGADA).`,
      },
      en: {
        name: 'Impregnable Fortress',
        description: `Starts at +${PERK_BALANCE.FORTIN_INEXPUGNABLE.initialChips} POWER and gains +${PERK_BALANCE.FORTIN_INEXPUGNABLE.stepChips} permanent POWER whenever you win a match after playing ${PERK_BALANCE.FORTIN_INEXPUGNABLE.minDefInPlay}+ DEF in a chain (max +${PERK_BALANCE.FORTIN_INEXPUGNABLE.maxChips} POWER).`,
      },
    },
  },
  // [43] R17 (ESTRELLAS)
  {
    id: 'perk-clausula-rescision',
    name: 'Cláusula de Rescisión',
    description: `Gana +${PERK_BALANCE.CLAUSULA_RESCISION.stepMult.toFixed(2)} Mult permanente cada vez que fichas, entrenas o mejoras a Foil un cromo en la tienda (máx. +${PERK_BALANCE.CLAUSULA_RESCISION.maxMult.toFixed(2)} Mult).`,
    operation: '+mult',
    value: PERK_BALANCE.CLAUSULA_RESCISION.initialMult,
    rarity: PERK_BALANCE.CLAUSULA_RESCISION.rarity,
    archetype: PERK_BALANCE.CLAUSULA_RESCISION.archetype,
    specialEffect: 'CLAUSULA_RESCISION_SHOP_MULT',
    i18n: {
      es: {
        name: 'Cláusula de Rescisión',
        description: `Gana +${PERK_BALANCE.CLAUSULA_RESCISION.stepMult.toFixed(2)} Mult permanente cada vez que fichas, entrenas o mejoras a Foil un cromo en la tienda (máx. +${PERK_BALANCE.CLAUSULA_RESCISION.maxMult.toFixed(2)} Mult).`,
      },
      en: {
        name: 'Release Clause',
        description: `Gains +${PERK_BALANCE.CLAUSULA_RESCISION.stepMult.toFixed(2)} permanent Mult every time you sign, train, or upgrade a card to Foil in the shop (max +${PERK_BALANCE.CLAUSULA_RESCISION.maxMult.toFixed(2)} Mult).`,
      },
    },
  },

  // --- TALENTOS DE ARQUETIPO RESTANTES (TANDA 3: 12 Talentos) ---
  // [44] R18 (TIKI_TAKA)
  {
    id: 'perk-metronomo-centro',
    name: 'Metrónomo del Centro',
    description: `+${PERK_BALANCE.METRONOMO_CENTRO.multBonus.toFixed(2)} Mult si la cadena tiene ${PERK_BALANCE.METRONOMO_CENTRO.minCards} o más cromos y al menos ${PERK_BALANCE.METRONOMO_CENTRO.minMed} MED.`,
    operation: '+mult',
    value: PERK_BALANCE.METRONOMO_CENTRO.multBonus,
    rarity: PERK_BALANCE.METRONOMO_CENTRO.rarity,
    archetype: PERK_BALANCE.METRONOMO_CENTRO.archetype,
    specialEffect: 'METRONOMO_CENTRO_4CARDS_2MED_MULT',
    i18n: {
      es: {
        name: 'Metrónomo del Centro',
        description: `+${PERK_BALANCE.METRONOMO_CENTRO.multBonus.toFixed(2)} Mult si la cadena tiene ${PERK_BALANCE.METRONOMO_CENTRO.minCards} o más cromos y al menos ${PERK_BALANCE.METRONOMO_CENTRO.minMed} MED.`,
      },
      en: {
        name: 'Midfield Metronome',
        description: `+${PERK_BALANCE.METRONOMO_CENTRO.multBonus.toFixed(2)} Mult if the chain has ${PERK_BALANCE.METRONOMO_CENTRO.minCards}+ cards and at least ${PERK_BALANCE.METRONOMO_CENTRO.minMed} MID.`,
      },
    },
  },
  // [45] R19 (TIKI_TAKA)
  {
    id: 'perk-caja-b-masia',
    name: 'Caja B de la Masía',
    description: `Al ganar un partido habiendo activado Pared Rápida o Control Total, ganas +${PERK_BALANCE.CAJA_B_MASIA.bonusCoins} MON extra.`,
    operation: '+fichas',
    value: 0,
    rarity: PERK_BALANCE.CAJA_B_MASIA.rarity,
    archetype: PERK_BALANCE.CAJA_B_MASIA.archetype,
    specialEffect: 'CAJA_B_MASIA_WIN_COINS',
    i18n: {
      es: {
        name: 'Caja B de la Masía',
        description: `Al ganar un partido habiendo activado Pared Rápida o Control Total, ganas +${PERK_BALANCE.CAJA_B_MASIA.bonusCoins} MON extra.`,
      },
      en: {
        name: 'Academy Slush Fund',
        description: `Winning a match after triggering Quick One-Two or Total Control grants +${PERK_BALANCE.CAJA_B_MASIA.bonusCoins} bonus COINS.`,
      },
    },
  },
  // [46] L7 (TIKI_TAKA)
  {
    id: 'perk-cerebro-total',
    name: 'Cerebro Total',
    description: `x${PERK_BALANCE.CEREBRO_TOTAL.multFactor.toFixed(2)} Mult si juegas exactamente ${PERK_BALANCE.CEREBRO_TOTAL.exactCards} cromos y al menos ${PERK_BALANCE.CEREBRO_TOTAL.minMed} MED.`,
    operation: 'x_mult',
    value: PERK_BALANCE.CEREBRO_TOTAL.multFactor,
    rarity: PERK_BALANCE.CEREBRO_TOTAL.rarity,
    archetype: PERK_BALANCE.CEREBRO_TOTAL.archetype,
    specialEffect: 'CEREBRO_TOTAL_5CARDS_3MED_XMULT',
    i18n: {
      es: {
        name: 'Cerebro Total',
        description: `x${PERK_BALANCE.CEREBRO_TOTAL.multFactor.toFixed(2)} Mult si juegas exactamente ${PERK_BALANCE.CEREBRO_TOTAL.exactCards} cromos y al menos ${PERK_BALANCE.CEREBRO_TOTAL.minMed} MED.`,
      },
      en: {
        name: 'Total Mastermind',
        description: `x${PERK_BALANCE.CEREBRO_TOTAL.multFactor.toFixed(2)} Mult if you play exactly ${PERK_BALANCE.CEREBRO_TOTAL.exactCards} cards and at least ${PERK_BALANCE.CEREBRO_TOTAL.minMed} MID.`,
      },
    },
  },
  // [47] C22 (CONTRAGOLPE)
  {
    id: 'perk-balon-en-largo',
    name: 'Balón en Largo',
    description: `+${PERK_BALANCE.BALON_EN_LARGO.chipsBonus} PEGADA si la cadena tiene ${PERK_BALANCE.BALON_EN_LARGO.minCards}-${PERK_BALANCE.BALON_EN_LARGO.maxCards} cromos sin MED o con salto directo DEF → DEL.`,
    operation: '+fichas',
    value: PERK_BALANCE.BALON_EN_LARGO.chipsBonus,
    rarity: PERK_BALANCE.BALON_EN_LARGO.rarity,
    archetype: PERK_BALANCE.BALON_EN_LARGO.archetype,
    specialEffect: 'BALON_LARGO_FAST_CHIPS',
    i18n: {
      es: {
        name: 'Balón en Largo',
        description: `+${PERK_BALANCE.BALON_EN_LARGO.chipsBonus} PEGADA si la cadena tiene ${PERK_BALANCE.BALON_EN_LARGO.minCards}-${PERK_BALANCE.BALON_EN_LARGO.maxCards} cromos sin MED o con salto directo DEF → DEL.`,
      },
      en: {
        name: 'Long Ball',
        description: `+${PERK_BALANCE.BALON_EN_LARGO.chipsBonus} POWER if the chain has ${PERK_BALANCE.BALON_EN_LARGO.minCards}-${PERK_BALANCE.BALON_EN_LARGO.maxCards} cards with no MID or a direct DEF → FWD link.`,
      },
    },
  },
  // [48] R20 (CONTRAGOLPE)
  {
    id: 'perk-zancada-supersonica',
    name: 'Zancada Supersónica',
    description: `+${PERK_BALANCE.ZANCADA_SUPERSONICA.multBonus.toFixed(2)} Mult si la cadena tiene ${PERK_BALANCE.ZANCADA_SUPERSONICA.maxCards} cromos o menos y el último es DEL con Físico >= ${PERK_BALANCE.ZANCADA_SUPERSONICA.minFisico}.`,
    operation: '+mult',
    value: PERK_BALANCE.ZANCADA_SUPERSONICA.multBonus,
    rarity: PERK_BALANCE.ZANCADA_SUPERSONICA.rarity,
    archetype: PERK_BALANCE.ZANCADA_SUPERSONICA.archetype,
    specialEffect: 'ZANCADA_SUPERSONICA_DEL_FIS75_MULT',
    i18n: {
      es: {
        name: 'Zancada Supersónica',
        description: `+${PERK_BALANCE.ZANCADA_SUPERSONICA.multBonus.toFixed(2)} Mult si la cadena tiene ${PERK_BALANCE.ZANCADA_SUPERSONICA.maxCards} cromos o menos y el último es DEL con Físico >= ${PERK_BALANCE.ZANCADA_SUPERSONICA.minFisico}.`,
      },
      en: {
        name: 'Supersonic Stride',
        description: `+${PERK_BALANCE.ZANCADA_SUPERSONICA.multBonus.toFixed(2)} Mult if the chain has ${PERK_BALANCE.ZANCADA_SUPERSONICA.maxCards} or fewer cards and ends with a FWD having Physical >= ${PERK_BALANCE.ZANCADA_SUPERSONICA.minFisico}.`,
      },
    },
  },
  // [49] L8 (CONTRAGOLPE)
  {
    id: 'perk-contragolpe-quirurgico',
    name: 'Contragolpe Quirúrgico',
    description: `x${PERK_BALANCE.CONTRAGOLPE_QUIRURGICO.multFactor.toFixed(2)} Mult en cadenas rápidas de ${PERK_BALANCE.CONTRAGOLPE_QUIRURGICO.minCards}-${PERK_BALANCE.CONTRAGOLPE_QUIRURGICO.maxCards} cromos.`,
    operation: 'x_mult',
    value: PERK_BALANCE.CONTRAGOLPE_QUIRURGICO.multFactor,
    rarity: PERK_BALANCE.CONTRAGOLPE_QUIRURGICO.rarity,
    archetype: PERK_BALANCE.CONTRAGOLPE_QUIRURGICO.archetype,
    specialEffect: 'CONTRAGOLPE_QUIRURGICO_FAST_XMULT',
    i18n: {
      es: {
        name: 'Contragolpe Quirúrgico',
        description: `x${PERK_BALANCE.CONTRAGOLPE_QUIRURGICO.multFactor.toFixed(2)} Mult en cadenas rápidas de ${PERK_BALANCE.CONTRAGOLPE_QUIRURGICO.minCards}-${PERK_BALANCE.CONTRAGOLPE_QUIRURGICO.maxCards} cromos.`,
      },
      en: {
        name: 'Surgical Counter',
        description: `x${PERK_BALANCE.CONTRAGOLPE_QUIRURGICO.multFactor.toFixed(2)} Mult on fast ${PERK_BALANCE.CONTRAGOLPE_QUIRURGICO.minCards}-${PERK_BALANCE.CONTRAGOLPE_QUIRURGICO.maxCards} card chains.`,
      },
    },
  },
  // [50] C23 (MURO)
  {
    id: 'perk-doble-cerrojo',
    name: 'Doble Cerrojo',
    description: `+${PERK_BALANCE.DOBLE_CERROJO.chipsPerDefPor} PEGADA por cada cromo DEF o POR en la cadena.`,
    operation: '+fichas',
    value: PERK_BALANCE.DOBLE_CERROJO.chipsPerDefPor,
    rarity: PERK_BALANCE.DOBLE_CERROJO.rarity,
    archetype: PERK_BALANCE.DOBLE_CERROJO.archetype,
    specialEffect: 'DOBLE_CERROJO_DEFPOR_CHIPS',
    i18n: {
      es: {
        name: 'Doble Cerrojo',
        description: `+${PERK_BALANCE.DOBLE_CERROJO.chipsPerDefPor} PEGADA por cada cromo DEF o POR en la cadena.`,
      },
      en: {
        name: 'Double Deadbolt',
        description: `+${PERK_BALANCE.DOBLE_CERROJO.chipsPerDefPor} POWER for each DEF or GK card in the chain.`,
      },
    },
  },
  // [51] R21 (MURO)
  {
    id: 'perk-hormigon-armado',
    name: 'Hormigón Armado',
    description: `Reduce la Barra Rival un ${Math.round(Math.abs(PERK_BALANCE.HORMIGON_ARMADO.rivalBarraPct) * 100)}% si juegas al menos ${PERK_BALANCE.HORMIGON_ARMADO.minDefPor} DEF/POR en la ocasión.`,
    operation: 'rival_barra_pct',
    value: PERK_BALANCE.HORMIGON_ARMADO.rivalBarraPct,
    rarity: PERK_BALANCE.HORMIGON_ARMADO.rarity,
    archetype: PERK_BALANCE.HORMIGON_ARMADO.archetype,
    specialEffect: 'HORMIGON_ARMADO_RIVAL_PCT',
    i18n: {
      es: {
        name: 'Hormigón Armado',
        description: `Reduce la Barra Rival un ${Math.round(Math.abs(PERK_BALANCE.HORMIGON_ARMADO.rivalBarraPct) * 100)}% si juegas al menos ${PERK_BALANCE.HORMIGON_ARMADO.minDefPor} DEF/POR en la ocasión.`,
      },
      en: {
        name: 'Reinforced Concrete',
        description: `Reduces the Rival Bar by ${Math.round(Math.abs(PERK_BALANCE.HORMIGON_ARMADO.rivalBarraPct) * 100)}% if you play at least ${PERK_BALANCE.HORMIGON_ARMADO.minDefPor} DEF/GK in the chance.`,
      },
    },
  },
  // [52] L9 (MURO)
  {
    id: 'perk-bus-dos-pisos',
    name: 'Bus de Dos Pisos',
    description: `x${PERK_BALANCE.BUS_DOS_PISOS.multFactor.toFixed(2)} Mult si juegas ${PERK_BALANCE.BUS_DOS_PISOS.minDefPor} o más DEF/POR en la cadena.`,
    operation: 'x_mult',
    value: PERK_BALANCE.BUS_DOS_PISOS.multFactor,
    rarity: PERK_BALANCE.BUS_DOS_PISOS.rarity,
    archetype: PERK_BALANCE.BUS_DOS_PISOS.archetype,
    specialEffect: 'BUS_DOS_PISOS_3DEFPOR_XMULT',
    i18n: {
      es: {
        name: 'Bus de Dos Pisos',
        description: `x${PERK_BALANCE.BUS_DOS_PISOS.multFactor.toFixed(2)} Mult si juegas ${PERK_BALANCE.BUS_DOS_PISOS.minDefPor} o más DEF/POR en la cadena.`,
      },
      en: {
        name: 'Double-Decker Bus',
        description: `x${PERK_BALANCE.BUS_DOS_PISOS.multFactor.toFixed(2)} Mult if you play ${PERK_BALANCE.BUS_DOS_PISOS.minDefPor}+ DEF/GK in the chain.`,
      },
    },
  },
  // [53] C24 (ESTRELLAS)
  {
    id: 'perk-ojeador-elite',
    name: 'Ojeador de Élite',
    description: `Rebaja ${PERK_BALANCE.OJEADOR_ELITE.discountCoins} MON el coste de fichar cromos Raros en la tienda.`,
    operation: '+fichas',
    value: 0,
    rarity: PERK_BALANCE.OJEADOR_ELITE.rarity,
    archetype: PERK_BALANCE.OJEADOR_ELITE.archetype,
    specialEffect: 'OJEADOR_ELITE_RARE_DISCOUNT',
    i18n: {
      es: {
        name: 'Ojeador de Élite',
        description: `Rebaja ${PERK_BALANCE.OJEADOR_ELITE.discountCoins} MON el coste de fichar cromos Raros en la tienda.`,
      },
      en: {
        name: 'Elite Scout',
        description: `Discounts signing Rare cards in the shop by ${PERK_BALANCE.OJEADOR_ELITE.discountCoins} COINS.`,
      },
    },
  },
  // [54] R22 (ESTRELLAS)
  {
    id: 'perk-ego-galactico',
    name: 'Ego Galáctico',
    description: `+${PERK_BALANCE.EGO_GALACTICO.multBonus.toFixed(2)} Mult si la cadena tiene ${PERK_BALANCE.EGO_GALACTICO.maxCards} cromos o menos y al menos uno es Raro o Foil.`,
    operation: '+mult',
    value: PERK_BALANCE.EGO_GALACTICO.multBonus,
    rarity: PERK_BALANCE.EGO_GALACTICO.rarity,
    archetype: PERK_BALANCE.EGO_GALACTICO.archetype,
    specialEffect: 'EGO_GALACTICO_SHORT_STAR_MULT',
    i18n: {
      es: {
        name: 'Ego Galáctico',
        description: `+${PERK_BALANCE.EGO_GALACTICO.multBonus.toFixed(2)} Mult si la cadena tiene ${PERK_BALANCE.EGO_GALACTICO.maxCards} cromos o menos y al menos uno es Raro o Foil.`,
      },
      en: {
        name: 'Galáctico Ego',
        description: `+${PERK_BALANCE.EGO_GALACTICO.multBonus.toFixed(2)} Mult if the chain has ${PERK_BALANCE.EGO_GALACTICO.maxCards} or fewer cards and at least one is Rare or Foil.`,
      },
    },
  },
  // [55] L10 (ESTRELLAS)
  {
    id: 'perk-tridente-galactico',
    name: 'Tridente Galáctico',
    description: `x${PERK_BALANCE.TRIDENTE_GALACTICO.multFactor.toFixed(2)} Mult si juegas exactamente ${PERK_BALANCE.TRIDENTE_GALACTICO.exactCards} cromos y todos son Raros o Foil.`,
    operation: 'x_mult',
    value: PERK_BALANCE.TRIDENTE_GALACTICO.multFactor,
    rarity: PERK_BALANCE.TRIDENTE_GALACTICO.rarity,
    archetype: PERK_BALANCE.TRIDENTE_GALACTICO.archetype,
    specialEffect: 'TRIDENTE_GALACTICO_3STARS_XMULT',
    i18n: {
      es: {
        name: 'Tridente Galáctico',
        description: `x${PERK_BALANCE.TRIDENTE_GALACTICO.multFactor.toFixed(2)} Mult si juegas exactamente ${PERK_BALANCE.TRIDENTE_GALACTICO.exactCards} cromos y todos son Raros o Foil.`,
      },
      en: {
        name: 'Galáctico Trident',
        description: `x${PERK_BALANCE.TRIDENTE_GALACTICO.multFactor.toFixed(2)} Mult if you play exactly ${PERK_BALANCE.TRIDENTE_GALACTICO.exactCards} cards and all are Rare or Foil.`,
      },
    },
  },
];

export const PERK_CATALOG_STATS = {
  total: PERK_CATALOG.length,
  comun: PERK_CATALOG.filter((p) => p.rarity === 'COMUN').length,
  rara: PERK_CATALOG.filter((p) => p.rarity === 'RARA').length,
  legendaria: PERK_CATALOG.filter((p) => p.rarity === 'LEGENDARIA').length,
} as const;
