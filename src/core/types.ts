import type { Mulberry32Stream } from './rng';

export type RngStreamName = 'partido' | 'duelo' | 'tienda' | 'sobres' | 'cosmetico';

export const RNG_STREAMS: readonly RngStreamName[] = [
  'partido',
  'duelo',
  'tienda',
  'sobres',
  'cosmetico',
] as const;

export type Position = 'POR' | 'DEF' | 'MED' | 'DEL';

export type CardEdition = 'NORMAL' | 'FOIL' | 'HOLOGRAFICO' | 'CANTERANO' | 'MALDITO';

export type SynergyTag =
  | 'Canterano'
  | 'Veterano'
  | 'Crack'
  | 'Bocazas'
  | 'Muro'
  | 'Tanque';

export interface CardAttributes {
  calidad: number;    // 1-99: base chips
  fisico: number;     // 1-99: physical resilience
  mentalidad: number; // 1-99: pressure composure
}

export interface PlayerCard {
  id: string;
  name: string;
  position: Position;
  rarity?: CardRarity;
  attributes: CardAttributes;
  edition: CardEdition;
  tags: SynergyTag[];
  matchesPlayed?: number;
  nationality?: string;
  nationalityCode?: string;
  trait?: string;
}

export type FormationId = '4-4-2' | '5-3-2' | '4-3-3' | '3-5-2';

export interface FormationDefinition {
  id: FormationId;
  label: string;
  summary: string;
  i18n?: {
    es: { label: string; summary: string };
    en: { label: string; summary: string };
  };
}

export type PerkOperation = '+fichas' | '+mult' | 'x_mult' | 'rival_barra_pct';

export type PerkRarity = 'COMUN' | 'RARA' | 'LEGENDARIA';

export type BuildArchetype =
  | 'TIKI_TAKA'
  | 'CONTRAGOLPE'
  | 'MURO'
  | 'ESTRELLAS'
  | 'FLEX';

export type CardRarity = 'COMUN' | 'RARA' | 'LEGENDARIA';

export type BossModifierId =
  | 'NONE'
  | 'BARRO_FISICO_60'
  | 'PETRODOLARES_MIN_X2'
  | 'REGIMEN_PENALTIES_2'
  | 'GALACTICOS_LAST_CHANCE_25';

export type DailyModifierId =
  | 'DIA_DEL_BARRO'
  | 'FIEBRE_DE_GOLES'
  | 'BOLSILLOS_LLENOS'
  | 'CESPED_RAPIDO'
  | 'ESTADIO_CALDERA'
  | 'CATENACCIO_EXTREMO'
  | 'BANCARROTA_TOTAL'
  | 'MUERTE_SUBITA_EXTREMA'
  | 'BALON_DE_PLOMO';

export interface LocalizedText {
  es: string;
  en: string;
}

export interface MutatorFilterCardsContext {
  squad: readonly PlayerCard[];
  chain: readonly PlayerCard[];
  exhaustedCardIds: readonly string[];
  division: number;
  matchNumber: number;
  chanceNumber: number;
  rng: Mulberry32Stream;
}

export interface MutatorFilterCardsResult {
  disabledCardIds?: readonly string[];
  requiredCardIds?: readonly string[];
  minCards?: number;
  maxCards?: number;
  chainValid?: boolean;
  reason?: LocalizedText;
}

export interface MutatorModifyChancesContext {
  baseChances: number;
  division: number;
  matchNumber: number;
  matchType: MatchType;
  rng: Mulberry32Stream;
}

export interface MutatorModifyPeligroContext {
  phase: 'PRE_PERKS' | 'POST_PERKS';
  fichas: number;
  mult: number;
  peligro: number;
  chain: readonly PlayerCard[];
  division: number;
  matchNumber: number;
  chanceNumber: number;
  isExtraTime: boolean;
  rng: Mulberry32Stream;
}

export interface MutatorModifyPeligroResult {
  /** Resulting fichas value (chainable override). */
  fichas?: number;
  /** Resulting mult value (chainable override). */
  mult?: number;
  /** Resulting peligro value (chainable override). */
  peligro?: number;
  /** Additive percentage delta applied to Rival Bar modifier. */
  rivalBarraPct?: number;
}

export interface MutatorShopRulesContext {
  division: number;
  matchNumber: number;
  rerollCount: number;
  coins: number;
  rng: Mulberry32Stream;
}

export interface MutatorShopRules {
  closed?: boolean;
  priceMultiplier?: number;
  priceDelta?: number;
  maxCardOffers?: number;
  maxPerkOffers?: number;
  disablePack?: boolean;
  disableReroll?: boolean;
  disableTraining?: boolean;
  disableRevulsivos?: boolean;
  disableSkipRewards?: boolean;
}

export interface MutatorMatchOutcomeContext {
  phase: 'KICKOFF' | 'FULL_TIME';
  golesUsuario: number;
  golesRival: number;
  barraRivalBase: number;
  status: MatchStatus;
  division: number;
  matchNumber: number;
  matchType: MatchType;
  history: readonly ChanceRecord[];
  rng: Mulberry32Stream;
}

export interface MutatorMatchOutcomeResult {
  golesUsuario?: number;
  golesRival?: number;
  barraRivalMultiplier?: number;
  status?: MatchStatus;
  coinsDelta?: number;
}

export interface MutatorChanceResolvedContext {
  record: ChanceRecord;
  squad: readonly PlayerCard[];
  exhaustedCardIds: readonly string[];
  golesUsuario: number;
  golesRival: number;
  division: number;
  matchNumber: number;
  chanceNumber: number;
  rng: Mulberry32Stream;
}

export interface MutatorChanceResolvedResult {
  coinsDelta?: number;
  destroyCardIds?: readonly string[];
  exhaustCardIds?: readonly string[];
  reviveCardIds?: readonly string[];
  golesUsuarioDelta?: number;
  golesRivalDelta?: number;
  overrideOutcome?: DuelOutcome;
}

export interface Mutator {
  id: string;
  titulo: LocalizedText;
  titularPrensa: LocalizedText;
  descripcion: LocalizedText;
  startingCoins?: number;
  transformCard?: (card: PlayerCard) => PlayerCard;
  filtrarCartas?: (ctx: MutatorFilterCardsContext) => MutatorFilterCardsResult;
  modificarOcasiones?: (ctx: MutatorModifyChancesContext) => number;
  /**
   * `fichas`, `mult`, and `peligro` are resulting values (chainable override),
   * while `rivalBarraPct` is an additive percentage delta.
   */
  modificarPeligro?: (
    ctx: MutatorModifyPeligroContext
  ) => MutatorModifyPeligroResult | void;
  reglasTienda?: (ctx: MutatorShopRulesContext) => MutatorShopRules;
  onMatchOutcome?: (
    ctx: MutatorMatchOutcomeContext
  ) => MutatorMatchOutcomeResult | void;
  onChanceResolved?: (
    ctx: MutatorChanceResolvedContext
  ) => MutatorChanceResolvedResult | void;
}

export interface DailyChallengeMeta {
  dateKey: string; // YYYY-MM-DD (UTC)
  dailySeed: string; // DAILY-YYYY-MM-DD
  catalogVersion?: number;
  modifierId: DailyModifierId;
  modifierTitle: string;
  modifierHeadline?: string;
  modifierDescription: string;
}

export type PerkSpecialEffect =
  | 'NONE'
  | 'MALETIN_KICKOFF_15'
  | 'MALETIN_KICKOFF_25'
  | 'FACTOR_ESTADIO_HOME_20'
  | 'PASE_HUECO_2_MED_25'
  | 'AUTOBUS_DEF_35'
  | 'SUERO_REVIVE_1'
  | 'CORNER_3PLUS_30'
  | 'CANTERA_CHIPS_18'
  | 'POR_MULT_60'
  | 'FISICO70_CHIPS_28'
  | 'FIRST_ATTACK_CHIPS_35'
  | 'GRADA_HOME_MULT_45'
  | 'DEL_CHIPS_15'
  | 'ALL_FIS60_MULT_50'
  | 'MARCAJE_DEF_10'
  | 'CATENACCIO_ROTO_2DEF_X2'
  | 'HOOLIGANS_HOME_25'
  | 'HOOLIGANS_HOME_15'
  | 'ASPERSOR_2CARDS_X2_PEGADA'
  | 'NUEVE_TANQUE_50'
  | 'PRIMA_POR_GOL_2'
  | 'PARED_INFINITA_MULT_50'
  | 'FALSO_9'
  | 'INYECCION_REVIVE_2'
  | 'CLIMAX_BARRA_MINUS_18'
  | 'CRACK_DUO_X2'
  | 'REMATE_DEL_CHIPS_55'
  | 'BARRILETE_CHANCE4_X3_PEGADA'
  | 'LASER_VERDE_MULT3'
  | 'MANO_DE_DIOS_PALO_GOL'
  | 'RULETA_X3_OR_PALO'
  | 'RONDO_ETERNO_PARED_CONTROL'
  | 'CAZAGOLES_CONTRA_GOALS_MULT'
  | 'FORTIN_INEXPUGNABLE_2DEF_WIN'
  | 'CLAUSULA_RESCISION_SHOP_MULT'
  | 'METRONOMO_CENTRO_4CARDS_2MED_MULT'
  | 'CAJA_B_MASIA_WIN_COINS'
  | 'CEREBRO_TOTAL_5CARDS_3MED_XMULT'
  | 'BALON_LARGO_FAST_CHIPS'
  | 'ZANCADA_SUPERSONICA_DEL_FIS75_MULT'
  | 'CONTRAGOLPE_QUIRURGICO_FAST_XMULT'
  | 'DOBLE_CERROJO_DEFPOR_CHIPS'
  | 'HORMIGON_ARMADO_RIVAL_PCT'
  | 'BUS_DOS_PISOS_3DEFPOR_XMULT'
  | 'OJEADOR_ELITE_RARE_DISCOUNT'
  | 'EGO_GALACTICO_SHORT_STAR_MULT'
  | 'TRIDENTE_GALACTICO_3STARS_XMULT';

export interface PerkLocalizedText {
  name: string;
  description: string;
}

export interface Perk {
  id: string;
  name: string;
  description: string;
  operation: PerkOperation;
  value: number;
  rarity?: PerkRarity;
  specialEffect?: PerkSpecialEffect;
  archetype?: BuildArchetype;
  scalingStacks?: number;
  i18n?: {
    es: PerkLocalizedText;
    en: PerkLocalizedText;
  };
}

export interface PerkEvaluationStep {
  slotIndex: number;
  perkId: string;
  perkName: string;
  operation: PerkOperation;
  value: number;
  fichasBefore: number;
  multBefore: number;
  rivalBarraPctBefore: number;
  fichasAfter: number;
  multAfter: number;
  rivalBarraPctAfter: number;
  blockedByBossModifier?: boolean;
}

export interface Revulsivo {
  id: string;
  name: string;
  description: string;
  operation: PerkOperation;
  value: number;
  used: boolean;
  /** False when the run starts with 0 charges and the player has not bought/used it yet. */
  acquired?: boolean;
}

export type MatchType = 'normal' | 'mini-jefe' | 'jefe';

export type DuelOutcome = 'GOL' | 'PALO' | 'PARADA';

export type MatchStatus = 'IN_PROGRESS' | 'EXTRA_TIME' | 'VICTORIA' | 'DERROTA';

export interface DivisionInfo {
  id: number;
  name: string;
  tierLabel: string;
  b0: number;
}

export interface CardContribution {
  cardId: string;
  cardName: string;
  position: Position;
  edition: CardEdition;
  isFinisher: boolean;
  isFalso9?: boolean;
  baseCalidad: number;
  finisherBonusChips: number;
  editionChips: number;
  editionMultFactor: number;
  editionRivalBarraPct: number;
  blockedByBossModifier?: boolean;
  blockedMultByBossModifier?: boolean;
}

export interface SynergyBonus {
  tag: SynergyTag;
  count: number;
  chipsBonus: number;
  multBonus: number;
  rivalBarraPctBonus: number;
  description: string;
}

export type PokerComboId =
  | 'CONTRAGOLPE_DIRECTO'
  | 'PARED_CORTA'
  | 'DOBLE_DELANTERO'
  | 'JUGADA_DE_PIZARRA'
  | 'TIKI_TAKA_TOTAL'
  | 'ASEDIO_DESESPERADA'
  | 'TRANSICION_PERFECTA'
  | 'TRIDENTE_OFENSIVO'
  | 'CONTROL_TOTAL'
  | 'CONTRAGOLPE_LETAL'
  | 'QUIMICA_CANTERA'
  | 'SOCIEDAD_GALACTICA'
  | 'MURO_INFRANQUEABLE'
  | 'TANQUE_ROMPEDOR';

export interface PokerCombo {
  id: PokerComboId;
  name: string;
  requirementLabel: string;
  effectLabel: string;
  chipsBonus: number;
  multFactor: number;
}

export type TacticalRoleKind = 'SALIDA' | 'PASE' | 'REMATE';

export interface TacticalCardRole {
  index: number;
  cardId: string;
  position: Position;
  effectivePosition: Position;
  role: TacticalRoleKind;
  roleLabel: string;
  bonusLabel: string | null;
  bonusActive: boolean;
  chipsBonus: number;
  multBonus: number;
  paredWithPrevious: boolean;
}

export interface TacticalSequenceSummary {
  cardRoles: TacticalCardRole[];
  salidaLimpiaActive: boolean;
  salidaLimpiaChips: number;
  middleMedCount: number;
  middleMedMultBonus: number;
  paredRapidaActive: boolean;
  paredRapidaChips: number;
  definicionActive: boolean;
  definicionChips: number;
  jugadaDePizarraActive: boolean;
}

export interface ChanceCalculation {
  chain: PlayerCard[];
  finisherCardId: string;
  falso9CardId?: string | null;
  cardContributions: CardContribution[];
  formationId: FormationId;
  formationChipsBonus: number;
  formationMultBonus: number;
  formationChainBonusApplied: boolean;
  synergies: SynergyBonus[];
  pokerCombos?: PokerCombo[];
  tacticalSequence?: TacticalSequenceSummary;
  pressureMultBonus: number;
  physicalChipsBonus: number;
  baseFichasBeforePerks: number;
  baseMultBeforePerks: number;
  malditoRivalPct: number;
  perkSteps: PerkEvaluationStep[];
  revulsivoApplied: Revulsivo | null;
  finalFichas: number;
  finalMult: number;
  peligro: number;
  rawPeligroBeforeSoftCap?: number;
  softCapThreshold?: number | null;
  softCapApplied?: boolean;
  totalRivalBarraPctModifier: number;
  adjustedBarraRival: number;
  paloWearApplied?: boolean;
  bossModifier?: BossModifierId;
  dailyModifierId?: DailyModifierId | null;
  chanceNumber?: number;
}

export interface DuelResolution {
  barraRivalBase: number;
  adjustedBarraRival: number;
  varianceE: number;
  barraEfectiva: number;
  paloThreshold: number;
  peligro: number;
  outcome: DuelOutcome;
  ruletaResult?: 'JACKPOT_X3' | 'PALO_FORZADO' | null;
  manoDeDiosTriggered?: boolean;
  laserVerdeApplied?: boolean;
}

export interface PendingChance {
  chanceNumber: number; // 1..4 regular, 5 extra time
  isExtraTime: boolean;
  baseChainLength: number;
  finalChainLength: number;
  queueStartCursor: number;
  queueEndCursor: number;
  chain: PlayerCard[];
  revulsivoSlotIndex: number | null;
  calculation: ChanceCalculation;
}

export interface ChanceRecord {
  chanceNumber: number;
  isExtraTime: boolean;
  chain: PlayerCard[];
  queueStartCursor: number;
  queueEndCursor: number;
  calculation: ChanceCalculation;
  duel: DuelResolution;
  instantCoinsEarned?: number;
}

export interface MatchConfig {
  seed: string;
  division: number;
  matchNumber: number; // k (1-based)
  matchType: MatchType;
  golesRivalOverride?: number | null; // Optional fixed target (0..3); if null/undefined, sampled from 'partido'
  formation: FormationId;
  maxPerkSlots: number; // 3..5
  bossModifier?: BossModifierId;
  dailyModifierId?: DailyModifierId | null;
  mutatorOverride?: Mutator | null;
  rivalName?: string;
  isHomeGame?: boolean;
  infiniteSeason?: number;
  chancesRegularTotal?: number;
  runGoalsBeforeMatch?: number;
}

export interface MatchState {
  config: MatchConfig;
  divisionInfo: DivisionInfo;
  squad: PlayerCard[]; // Circular queue of 11 cards
  queueCursor: number; // 0..10
  perks: Perk[];
  revulsivos: Revulsivo[]; // 3 bench slots
  golesRival: number; // 0..3
  golesUsuario: number;
  barraRivalBase: number;
  kickoffBarraOriginal?: number;
  maletinApplied?: boolean;
  chancesRegularTotal: number; // 4
  currentChanceNumber: number; // 1..4, or 5 in extra time
  status: MatchStatus;
  lives: number;
  selectedCardIds?: string[];
  exhaustedCardIds?: string[];
  inyeccionUsedThisMatch?: boolean;
  sueroUsedThisMatch?: boolean;
  manoDeDiosUsedThisMatch?: boolean;
  paloWearActive?: boolean;
  pendingChance: PendingChance | null;
  history: ChanceRecord[];
  canteranoUpgradedThisMatch: boolean;
  mutatorOutcomeCoinsDelta?: number;
}

export interface PostMatchRewards {
  victory: boolean;
  baseCoins: number;
  goalAdvantageBonus: number;
  interestBonus: number;
  bossBonus: number;
  perkBonusCoins?: number;
  totalCoinsEarned: number;
  isDivisionBossWin: boolean;
  isContinentalTrophyWin?: boolean;
  unlockedPerkSlot?: number | null;
}

export interface ShopCardOffer {
  offerId: string;
  card: PlayerCard;
  rarity: CardRarity;
  price: number;
  sold: boolean;
}

export interface ShopPerkOffer {
  offerId: string;
  perk: Perk;
  rarity: PerkRarity;
  price: number;
  sold: boolean;
}

export type SkipRewardType = 'FREE_PACK' | 'BONUS_COINS' | 'FOIL_UPGRADE';

export interface SkipShopReward {
  id: string;
  type: SkipRewardType;
  title: string;
  description: string;
}

export interface BoosterPackState {
  source: 'SHOP' | 'SKIP_REWARD';
  cards: PlayerCard[];
}

export interface ShopState {
  cards: ShopCardOffer[];
  perks: ShopPerkOffer[];
  packPrice: number;
  packBought: boolean;
  hasPurchased?: boolean;
  trainingUsed?: boolean;
  rerollCount: number;
  rerollCost: number;
  skipChoices: SkipShopReward[];
  mutatorRules?: MutatorShopRules | null;
}

export type RunPhase =
  | 'STARTER_PICK'
  | 'PRE_MATCH'
  | 'IN_MATCH'
  | 'POST_MATCH'
  | 'SHOP'
  | 'PROMOTED'
  | 'GAME_OVER';

export interface MatchOpponentMeta {
  division: number;
  matchNumber: number;
  matchType: MatchType;
  rivalName: string;
  isHomeGame?: boolean;
  bossModifier: BossModifierId;
  bossModifierTitle: string | null;
  bossModifierDescription: string | null;
  golesRivalHint: string;
  archetypeHint?: 'LIGHTNING' | 'FIRE' | 'MUD' | 'GOLD' | 'OCEAN' | 'WALL';
  kitPrimary?: string;
  kitSecondary?: string;
  kitAccent?: string;
  jerseyPattern?: 'stripes' | 'sash' | 'halves' | 'hoops' | 'armored';
}

export interface RunState {
  runSeed: string;
  phase: RunPhase;
  division: number; // 1..4 = Liga del Barro..Olimpo Continental; 5+ = Modo Infinito
  matchNumber: number; // 1..3 in Div 1, 1..4 in Div 2..4 & Infinite Mode
  retryCount: number;
  lives: number;
  maxLives: number;
  coins: number;
  maxPerkSlots: number; // starts at 3, unlocks 4 after Barro F.C., 5 after Petrodólares
  isInfiniteMode: boolean;
  infiniteSeason: number; // 0 during Div 1..4, 1+ in Modo Infinito
  hasContinentalTrophy: boolean;
  squad: PlayerCard[];
  perks: Perk[];
  starterPerkOffers?: Perk[] | null;
  revulsivos: Revulsivo[];
  formation: FormationId;
  opponent: MatchOpponentMeta;
  matchState: MatchState;
  lastRewards: PostMatchRewards | null;
  shop: ShopState | null;
  activePack: BoosterPackState | null;
  matchesWon: number;
  divisionsCleared?: number;
  totalGoalsScored: number;
  totalCoinsEarned: number;
  totalPeligro?: number;
  isDailyChallenge?: boolean;
  dailyChallenge?: DailyChallengeMeta | null;
  mutatorOverride?: Mutator | null;
  abandoned?: boolean;
}

export type AccionJugador =
  | { tipo: 'ELEGIR_PERK_INICIAL'; perkId: string }
  | { tipo: 'ELEGIR_FORMACION_INICIAL'; formacion: FormationId }
  | { tipo: 'MOVER_CROMO_PLANTILLA'; desde: number; hasta: number }
  | { tipo: 'REORDENAR_PERKS'; desde: number; hasta: number }
  | { tipo: 'VENDER_PERK'; hueco: number }
  | { tipo: 'INICIAR_PARTIDO' }
  | { tipo: 'ACTIVAR_INYECCION'; targetCardIds?: string[] }
  | { tipo: 'ACTIVAR_SUERO'; targetCardId?: string }
  | { tipo: 'ULTIMO_ALIENTO' }
  | {
      tipo: 'EJECUTAR_ATAQUE';
      indiceAtaque: number;
      cardIds: string[];
      revulsivoSlot: number | null;
    }
  | { tipo: 'AVANZAR_POST_PARTIDO' }
  | { tipo: 'ENTRAR_TIENDA_ASCENSO' }
  | { tipo: 'REFRESCAR_TIENDA' }
  | { tipo: 'COMPRAR_CROMO_TIENDA'; offerId: string; replaceSquadIndex: number }
  | { tipo: 'COMPRAR_PERK_TIENDA'; offerId: string; replaceSlotIndex: number | null }
  | { tipo: 'COMPRAR_SOBRE' }
  | { tipo: 'ELEGIR_CROMO_SOBRE'; packCardIndex: number; replaceSquadIndex: number }
  | { tipo: 'DESCARTAR_SOBRE' }
  | { tipo: 'REPONER_REVULSIVO'; slotIndex: number }
  | { tipo: 'ENTRENAR_CROMO'; squadIndex: number }
  | {
      tipo: 'SALTAR_TIENDA';
      rewardType: SkipRewardType;
      foilTargetSquadIndex?: number;
    }
  | { tipo: 'SIGUIENTE_PARTIDO' }
  | { tipo: 'ABANDONAR_RUN' };

export interface RunClientSummary {
  partidosGanados: number;
  divisionesSuperadas: number;
  peligroAcumulado: number;
  golesTotales: number;
  faseFinal: RunPhase;
}

export interface RunReplayPayload {
  versionContenido: string;
  versionReglas?: string;
  semilla: string;
  esRetoDiario?: boolean;
  decisiones: AccionJugador[];
  resumenCliente?: RunClientSummary;
}

export interface VerificationResult {
  valida: boolean;
  motivoInvalidez: string | null;
  hashCriptografico: string;
  versionContenido: string;
  versionReglas: string;
  semilla: string;
  esRetoDiario: boolean;
  decisionesValidadas: number;
  resumenVerificado: RunClientSummary;
  finalRunState: RunState | null;
}

export interface DailyAttemptRecord {
  dateKey: string;
  dailySeed: string;
  modifierTitle: string;
  modifierDescription: string;
  completedAtIso: string;
  verified: boolean;
  hashCriptografico: string;
  partidosGanados: number;
  divisionesSuperadas: number;
  peligroAcumulado: number;
  golesTotales: number;
  decisionesCount: number;
  invalidReason: string | null;
}


