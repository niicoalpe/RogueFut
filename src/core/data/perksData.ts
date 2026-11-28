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
  },
  CAZAGOLES_CONTRA: {
    rarity: 'RARA' as PerkRarity,
    archetype: 'CONTRAGOLPE' as BuildArchetype,
    initialMult: 0,
    multPerGoal: 0.12,
  },
  FORTIN_INEXPUGNABLE: {
    rarity: 'RARA' as PerkRarity,
    archetype: 'MURO' as BuildArchetype,
    initialChips: 15,
    stepChips: 12,
    minDefInPlay: 2,
  },
  CLAUSULA_RESCISION: {
    rarity: 'RARA' as PerkRarity,
    archetype: 'ESTRELLAS' as BuildArchetype,
    initialMult: 0,
    stepMult: 0.08,
  },
} as const;

export function getScaledPerkValue(
  perk: Pick<Perk, 'specialEffect' | 'value' | 'scalingStacks'>,
  totalRunGoals = 0
): number {
  const stacks = Math.max(0, perk.scalingStacks ?? 0);
  switch (perk.specialEffect) {
    case 'RONDO_ETERNO_PARED_CONTROL':
      return (
        PERK_BALANCE.RONDO_ETERNO.initialChips +
        stacks * PERK_BALANCE.RONDO_ETERNO.stepChips
      );
    case 'CAZAGOLES_CONTRA_GOALS_MULT':
      return (
        Math.round(
          (PERK_BALANCE.CAZAGOLES_CONTRA.initialMult +
            Math.max(0, totalRunGoals) *
              PERK_BALANCE.CAZAGOLES_CONTRA.multPerGoal +
            Number.EPSILON) *
            100
        ) / 100
      );
    case 'FORTIN_INEXPUGNABLE_2DEF_WIN':
      return (
        PERK_BALANCE.FORTIN_INEXPUGNABLE.initialChips +
        stacks * PERK_BALANCE.FORTIN_INEXPUGNABLE.stepChips
      );
    case 'CLAUSULA_RESCISION_SHOP_MULT':
      return (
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
 * Catálogo completo de 44 Perks (21 Comunes, 17 Raros, 6 Legendarios).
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
  },
  // [3] R2
  {
    id: 'perk-presion-alta',
    name: 'Presión Alta',
    description: 'Reduce la Barra Rival un 14% (-0.14).',
    operation: 'rival_barra_pct',
    value: -0.14,
    rarity: 'RARA',
    archetype: 'CONTRAGOLPE',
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
  },
  // [6] R3
  {
    id: 'perk-charla-vestuario',
    name: 'Charla de Vestuario',
    description: '+0.65 Mult antes de los multiplicadores.',
    operation: '+mult',
    value: 0.65,
    rarity: 'RARA',
    archetype: 'FLEX',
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
  },
  // [8] C4
  {
    id: 'perk-el-maletin',
    name: 'El Maletín',
    description: 'Reduce un 15% la Barra de Defensa rival desde el pitido inicial.',
    operation: 'rival_barra_pct',
    value: -0.15,
    rarity: 'COMUN',
    archetype: 'FLEX',
    specialEffect: 'MALETIN_KICKOFF_15',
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
  },
  // [10] R4
  {
    id: 'perk-falso-9',
    name: 'Falso 9',
    description: 'Tu MED con mayor Calidad cuenta como DEL y suma +25% remate.',
    operation: '+fichas',
    value: 0,
    rarity: 'RARA',
    archetype: 'TIKI_TAKA',
    specialEffect: 'FALSO_9',
  },
  // [11] R5
  {
    id: 'perk-inyeccion-milagrosa',
    name: 'Inyección Milagrosa',
    description: 'Revive hasta 2 jugadores agotados para volver a alinearlos este partido.',
    operation: '+fichas',
    value: 0,
    rarity: 'RARA',
    archetype: 'FLEX',
    specialEffect: 'INYECCION_REVIVE_2',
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
  },

  // --- RAROS ADICIONALES (R8..R14) ---
  // [30] R8
  {
    id: 'perk-catenaccio-roto',
    name: 'Catenaçço Roto',
    description: 'Cadenas con >= 2 DEF otorgan x2.00 Mult en este hueco.',
    operation: 'x_mult',
    value: 2.0,
    rarity: 'RARA',
    archetype: 'MURO',
    specialEffect: 'CATENACCIO_ROTO_2DEF_X2',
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
  },
  // [32] R10
  {
    id: 'perk-el-9-tanque',
    name: "El '9' Tanque",
    description: 'Un DEL colocado tras un MED o extremo suma +50% de su Calidad en PEGADA.',
    operation: '+fichas',
    value: 0,
    rarity: 'RARA',
    archetype: 'CONTRAGOLPE',
    specialEffect: 'NUEVE_TANQUE_50',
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
  },
  // [34] R12
  {
    id: 'perk-estadio-caldera',
    name: 'Caldera de Nervión',
    description: 'Reduce un 18% la Barra Rival en la 4ª ocasión y en la Prórroga.',
    operation: 'rival_barra_pct',
    value: -0.18,
    rarity: 'RARA',
    archetype: 'FLEX',
    specialEffect: 'CLIMAX_BARRA_MINUS_18',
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
  },

  // --- LEGENDARIOS ADICIONALES (L4..L6) ---
  // [37] L4
  {
    id: 'perk-barrilete-cosmico',
    name: 'Barrilete Cósmico',
    description: 'En la 4ª ocasión, tu mejor cromo en cancha aporta x3.0 PEGADA.',
    operation: '+fichas',
    value: 0,
    rarity: 'LEGENDARIA',
    archetype: 'ESTRELLAS',
    specialEffect: 'BARRILETE_CHANCE4_X3_PEGADA',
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
  },

  // --- ESCALABLES DE ARQUETIPO (TANDA 1) ---
  // [40] C21 (TIKI_TAKA)
  {
    id: 'perk-rondo-eterno',
    name: 'Rondo Eterno',
    description: `Empieza en +${PERK_BALANCE.RONDO_ETERNO.initialChips} PEGADA y gana +${PERK_BALANCE.RONDO_ETERNO.stepChips} PEGADA permanente cada vez que se activa Pared Rápida o el combo Control Total.`,
    operation: '+fichas',
    value: PERK_BALANCE.RONDO_ETERNO.initialChips,
    rarity: PERK_BALANCE.RONDO_ETERNO.rarity,
    archetype: PERK_BALANCE.RONDO_ETERNO.archetype,
    specialEffect: 'RONDO_ETERNO_PARED_CONTROL',
  },
  // [41] R15 (CONTRAGOLPE)
  {
    id: 'perk-cazagoles-contra',
    name: 'Cazagoles de Contra',
    description: `+${PERK_BALANCE.CAZAGOLES_CONTRA.multPerGoal.toFixed(2)} Mult por cada gol marcado en esta run.`,
    operation: '+mult',
    value: PERK_BALANCE.CAZAGOLES_CONTRA.initialMult,
    rarity: PERK_BALANCE.CAZAGOLES_CONTRA.rarity,
    archetype: PERK_BALANCE.CAZAGOLES_CONTRA.archetype,
    specialEffect: 'CAZAGOLES_CONTRA_GOALS_MULT',
  },
  // [42] R16 (MURO)
  {
    id: 'perk-fortin-inexpugnable',
    name: 'Fortín Inexpugnable',
    description: `Empieza en +${PERK_BALANCE.FORTIN_INEXPUGNABLE.initialChips} PEGADA y gana +${PERK_BALANCE.FORTIN_INEXPUGNABLE.stepChips} PEGADA permanente cada vez que ganas un partido habiendo usado al menos ${PERK_BALANCE.FORTIN_INEXPUGNABLE.minDefInPlay} DEF en alguna jugada.`,
    operation: '+fichas',
    value: PERK_BALANCE.FORTIN_INEXPUGNABLE.initialChips,
    rarity: PERK_BALANCE.FORTIN_INEXPUGNABLE.rarity,
    archetype: PERK_BALANCE.FORTIN_INEXPUGNABLE.archetype,
    specialEffect: 'FORTIN_INEXPUGNABLE_2DEF_WIN',
  },
  // [43] R17 (ESTRELLAS)
  {
    id: 'perk-clausula-rescision',
    name: 'Cláusula de Rescisión',
    description: `Gana +${PERK_BALANCE.CLAUSULA_RESCISION.stepMult.toFixed(2)} Mult permanente cada vez que fichas, entrenas o mejoras a Foil un cromo en la tienda.`,
    operation: '+mult',
    value: PERK_BALANCE.CLAUSULA_RESCISION.initialMult,
    rarity: PERK_BALANCE.CLAUSULA_RESCISION.rarity,
    archetype: PERK_BALANCE.CLAUSULA_RESCISION.archetype,
    specialEffect: 'CLAUSULA_RESCISION_SHOP_MULT',
  },
];

export const PERK_CATALOG_STATS = {
  total: PERK_CATALOG.length,
  comun: PERK_CATALOG.filter((p) => p.rarity === 'COMUN').length,
  rara: PERK_CATALOG.filter((p) => p.rarity === 'RARA').length,
  legendaria: PERK_CATALOG.filter((p) => p.rarity === 'LEGENDARIA').length,
} as const;
