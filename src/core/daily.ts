import { deriveStreamSeed, Mulberry32Stream } from './rng';
import {
  DailyAttemptRecord,
  DailyChallengeMeta,
  DailyModifierId,
  LocalizedText,
  Mutator,
  MutatorChanceResolvedContext,
  MutatorChanceResolvedResult,
  MutatorFilterCardsContext,
  MutatorFilterCardsResult,
  MutatorMatchOutcomeContext,
  MutatorMatchOutcomeResult,
  MutatorModifyChancesContext,
  MutatorModifyPeligroContext,
  MutatorModifyPeligroResult,
  MutatorShopRules,
  MutatorShopRulesContext,
  PlayerCard,
  RunState,
} from './types';

export type {
  LocalizedText,
  Mutator,
  MutatorChanceResolvedContext,
  MutatorChanceResolvedResult,
  MutatorFilterCardsContext,
  MutatorFilterCardsResult,
  MutatorMatchOutcomeContext,
  MutatorMatchOutcomeResult,
  MutatorModifyChancesContext,
  MutatorModifyPeligroContext,
  MutatorModifyPeligroResult,
  MutatorShopRules,
  MutatorShopRulesContext,
};

export const DAILY_LOCKOUT_STORAGE_KEY = 'roguefut_daily_lockout_v1';

export type DailyUiLang = 'es' | 'en';

export interface DailyModifierLocalizedText {
  title: string;
  headline?: string;
  description: string;
}

function clampAttributeLocal(value: number): number {
  return Math.max(1, Math.min(99, Math.round(value)));
}

function round2Local(value: number): number {
  return Math.round(value * 100) / 100;
}

/**
 * Derives an isolated deterministic RNG stream for a mutator hook keyed solely by
 * (seed, division, matchNumber, chanceNumber, scope) so random rolls never depend
 * on call order or main stream consumption.
 */
export function createMutatorRngStream(
  seed: string,
  division: number,
  matchNumber: number,
  chanceNumber = 0,
  scope = 'mutator'
): Mulberry32Stream {
  return new Mulberry32Stream(
    deriveStreamSeed(
      `${seed}::MUTATOR::${scope}::D${division}::M${matchNumber}::C${chanceNumber}`,
      'partido'
    )
  );
}

export const DAILY_MUTATORS: readonly Mutator[] = [
  {
    id: 'DIA_DEL_BARRO',
    titulo: {
      es: 'Día del Barro',
      en: 'Muddy Pitch',
    },
    titularPrensa: {
      es: 'EL BARRO IGUALA EL FÚTBOL',
      en: 'MUD LEVELS THE PITCH',
    },
    descripcion: {
      es: 'Tus cromos ganan +15 Físico y pierden 10 Calidad.',
      en: 'Your cards gain +15 Physical and lose 10 Quality.',
    },
    transformCard: (card) => ({
      ...card,
      attributes: {
        ...card.attributes,
        calidad: clampAttributeLocal(card.attributes.calidad - 10),
        fisico: clampAttributeLocal(card.attributes.fisico + 15),
      },
    }),
  },
  {
    id: 'FIEBRE_DE_GOLES',
    titulo: {
      es: 'Fiebre de Goles',
      en: 'Goal Fever',
    },
    titularPrensa: {
      es: 'LLUVIA DE GOLES EN AMBAS ÁREAS',
      en: 'GOAL FEST AT BOTH ENDS',
    },
    descripcion: {
      es: 'El rival marca 1 gol más en cada partido, pero todas tus jugadas tienen ×1,3 de Mult base.',
      en: 'The rival scores 1 more goal each match, but all your plays get ×1.3 base Mult.',
    },
    onMatchOutcome: (ctx) => {
      if (ctx.phase !== 'KICKOFF') return;
      return {
        golesRival: Math.min(4, ctx.golesRival + 1),
      };
    },
    modificarPeligro: (ctx) => {
      if (ctx.phase !== 'PRE_PERKS') return;
      return {
        mult: round2Local(ctx.mult * 1.3),
      };
    },
  },
  {
    id: 'BOLSILLOS_LLENOS',
    titulo: {
      es: 'Bolsillos Llenos',
      en: 'Deep Pockets',
    },
    titularPrensa: {
      es: 'PRIMA EXTRA ANTES DEL PITIDO',
      en: 'CASH INJECTION AT KICKOFF',
    },
    descripcion: {
      es: 'Empiezas con 10 monedas (4 más de lo normal), pero la Barra Rival sube un 15 %.',
      en: 'You start with 10 coins (4 more than usual), but the Rival Bar rises 15%.',
    },
    startingCoins: 10,
    onMatchOutcome: (ctx) => {
      if (ctx.phase !== 'KICKOFF') return;
      return {
        barraRivalMultiplier: 1.15,
      };
    },
  },
  {
    id: 'CESPED_RAPIDO',
    titulo: {
      es: 'Césped Rápido',
      en: 'Fast Turf',
    },
    titularPrensa: {
      es: 'EL BALÓN CORRE COMO UN COHETE',
      en: 'LIGHTNING-FAST SURFACE',
    },
    descripcion: {
      es: 'Todas tus jugadas ganan +25 de Pegada base, pero la Barra Rival sube un 15 %.',
      en: 'All your plays gain +25 base Power, but the Rival Bar rises 15%.',
    },
    modificarPeligro: (ctx) => {
      if (ctx.phase !== 'PRE_PERKS') return;
      return {
        fichas: round2Local(ctx.fichas + 25),
      };
    },
    onMatchOutcome: (ctx) => {
      if (ctx.phase !== 'KICKOFF') return;
      return {
        barraRivalMultiplier: 1.15,
      };
    },
  },
  {
    id: 'ESTADIO_CALDERA',
    titulo: {
      es: 'Estadio Caldera',
      en: 'Cauldron Stadium',
    },
    titularPrensa: {
      es: 'AMBIENTE ELÉCTRICO EN LA GRADA',
      en: 'BOILING CROWD ATMOSPHERE',
    },
    descripcion: {
      es: 'Todas tus jugadas suman +0,35 de Mult y tus cromos ganan +10 Mentalidad, pero pierden 10 Físico.',
      en: 'All your plays add +0.35 Mult and your cards gain +10 Mentality, but lose 10 Physical.',
    },
    transformCard: (card) => ({
      ...card,
      attributes: {
        ...card.attributes,
        fisico: clampAttributeLocal(card.attributes.fisico - 10),
        mentalidad: clampAttributeLocal(card.attributes.mentalidad + 10),
      },
    }),
    modificarPeligro: (ctx) => {
      if (ctx.phase !== 'PRE_PERKS') return;
      return {
        mult: round2Local(ctx.mult + 0.35),
      };
    },
  },
  {
    id: 'CATENACCIO_EXTREMO',
    titulo: {
      es: 'Catenaccio Extremo',
      en: 'Extreme Catenaccio',
    },
    titularPrensa: {
      es: '¡El míster aparca el autobús! Hoy todo el equipo baja a defender',
      en: 'The gaffer parks the bus! Everyone drops back to defend today',
    },
    descripcion: {
      es: 'Todos tus MED y DEL pasan a jugar como DEF (solo juegan DEF y POR); cada DEF en la cadena suma +0,20 Mult.',
      en: 'All your MIDs and FWDs switch to play as DEF (only DEF and GK can play); each DEF in the chain adds +0.20 Mult.',
    },
    transformCard: (card) =>
      card.position === 'MED' || card.position === 'DEL'
        ? { ...card, position: 'DEF' }
        : card,
    filtrarCartas: (ctx) => {
      const disabledCardIds = ctx.squad
        .filter((c) => c.position !== 'DEF' && c.position !== 'POR')
        .map((c) => c.id);
      const chainValid = ctx.chain.every(
        (c) => c.position === 'DEF' || c.position === 'POR'
      );
      return {
        disabledCardIds,
        chainValid,
        ...(!chainValid
          ? {
              reason: {
                es: 'Solo cartas DEF y POR pueden formar parte de la cadena.',
                en: 'Only DEF and GK cards can be part of the chain.',
              },
            }
          : {}),
      };
    },
    modificarPeligro: (ctx) => {
      if (ctx.phase !== 'PRE_PERKS') return;
      const defCount = ctx.chain.filter((c) => c.position === 'DEF').length;
      if (defCount === 0) return;
      return {
        mult: round2Local(ctx.mult + 0.2 * defCount),
      };
    },
  },
  {
    id: 'BANCARROTA_TOTAL',
    titulo: {
      es: 'Bancarrota Total',
      en: 'Total Bankruptcy',
    },
    titularPrensa: {
      es: '¡Hacienda interviene el club! Cero fichajes: ganas con lo que tienes',
      en: 'Tax inspectors seize the club! Zero signings: win with what you have',
    },
    descripcion: {
      es: 'La tienda está cerrada y se salta automáticamente sin recompensa: juegas toda la run con el 11 inicial.',
      en: 'The shop is closed and skipped automatically with no reward: play the entire run with your starting XI.',
    },
    reglasTienda: () => ({
      closed: true,
      disableSkipRewards: true,
    }),
  },
  {
    id: 'MUERTE_SUBITA_EXTREMA',
    titulo: {
      es: 'Muerte Súbita Extrema',
      en: 'Extreme Sudden Death',
    },
    titularPrensa: {
      es: '¡La liga recorta el tiempo! Solo 2 ocasiones por partido',
      en: 'The league cuts match time! Only 2 chances per match',
    },
    descripcion: {
      es: 'Solo 2 ocasiones por partido en vez de 4 y el rival nunca supera los 2 goles iniciales. Si hay empate tras las 2, se juega la prórroga normal (gol de oro).',
      en: 'Only 2 chances per match instead of 4 and the opponent never starts with more than 2 goals. If tied after 2, normal extra time (golden goal) is played.',
    },
    modificarOcasiones: () => 2,
    onMatchOutcome: (ctx) => {
      if (ctx.phase !== 'KICKOFF') return;
      return {
        golesRival: Math.min(2, ctx.golesRival),
      };
    },
  },
  {
    id: 'BALON_DE_PLOMO',
    titulo: {
      es: 'Balón de Plomo',
      en: 'Lead Ball',
    },
    titularPrensa: {
      es: '¡Balones empapados de plomo! Chutar cuesta el doble',
      en: 'Lead-soaked match balls! Shooting takes twice the punch',
    },
    descripcion: {
      es: 'La Calidad base de cada cromo se reduce a la mitad y solo es GOL si el multiplicador total es ≥ ×2,0 (si no, como máximo PALO).',
      en: "Every card's base Quality is halved, and a shot can only score a GOAL if total multiplier is ≥ ×2.0 (otherwise post at best).",
    },
    transformCard: (card) => ({
      ...card,
      attributes: {
        ...card.attributes,
        calidad: clampAttributeLocal(card.attributes.calidad * 0.5),
      },
    }),
    onChanceResolved: (ctx) => {
      if (
        ctx.record.duel.outcome === 'GOL' &&
        ctx.record.calculation.finalMult < 2.0
      ) {
        return { overrideOutcome: 'PALO' };
      }
    },
  },
];

const DAILY_MUTATOR_BY_ID = new Map<string, Mutator>(
  DAILY_MUTATORS.map((m) => [m.id, m])
);

export function getMutatorById(
  modifierId?: DailyModifierId | string | null,
  override?: Mutator | null
): Mutator | null {
  if (override) return override;
  if (!modifierId) return null;
  return DAILY_MUTATOR_BY_ID.get(modifierId) ?? null;
}

export const DAILY_EPOCH_UTC = '2026-01-01';
export const CATALOG_VERSION = 2;

const DAILY_MODIFIER_ORDER: readonly DailyModifierId[] = [
  'DIA_DEL_BARRO',
  'FIEBRE_DE_GOLES',
  'BOLSILLOS_LLENOS',
  'CESPED_RAPIDO',
  'ESTADIO_CALDERA',
] as const;

const DAILY_MODIFIER_ORDER_V2: readonly DailyModifierId[] = [
  'DIA_DEL_BARRO',
  'CATENACCIO_EXTREMO',
  'FIEBRE_DE_GOLES',
  'BANCARROTA_TOTAL',
  'BOLSILLOS_LLENOS',
  'MUERTE_SUBITA_EXTREMA',
  'CESPED_RAPIDO',
  'BALON_DE_PLOMO',
  'ESTADIO_CALDERA',
] as const;

export interface DailyCatalogEra {
  readonly version: number;
  readonly effectiveFromUtc: string;
  readonly mutatorIds: readonly DailyModifierId[];
}

export const DAILY_CATALOG_ERAS: readonly DailyCatalogEra[] = [
  {
    version: 1,
    effectiveFromUtc: DAILY_EPOCH_UTC,
    mutatorIds: DAILY_MODIFIER_ORDER,
  },
  {
    version: CATALOG_VERSION,
    effectiveFromUtc: '2026-11-30',
    mutatorIds: DAILY_MODIFIER_ORDER_V2,
  },
] as const;

export function pickLocalizedText(text: LocalizedText, lang: DailyUiLang = 'es'): string {
  return text[lang] ?? text.es;
}

function buildLocalizedEntry(mutator: Mutator, lang: DailyUiLang): DailyModifierLocalizedText {
  return {
    title: mutator.titulo[lang] ?? mutator.titulo.es,
    headline: mutator.titularPrensa[lang] ?? mutator.titularPrensa.es,
    description: mutator.descripcion[lang] ?? mutator.descripcion.es,
  };
}

const ALL_DAILY_MODIFIER_IDS: readonly DailyModifierId[] = DAILY_MUTATORS.map(
  (m) => m.id as DailyModifierId
);

export const DAILY_MODIFIER_TEXTS: Record<
  DailyModifierId,
  Record<DailyUiLang, DailyModifierLocalizedText>
> = ALL_DAILY_MODIFIER_IDS.reduce((acc, id) => {
  const mutator = DAILY_MUTATOR_BY_ID.get(id)!;
  acc[id] = {
    es: buildLocalizedEntry(mutator, 'es'),
    en: buildLocalizedEntry(mutator, 'en'),
  };
  return acc;
}, {} as Record<DailyModifierId, Record<DailyUiLang, DailyModifierLocalizedText>>);

interface DailyModifierSpec {
  id: DailyModifierId;
  title: string;
  headline: string;
  description: string;
}

export const DAILY_MODIFIERS: readonly DailyModifierSpec[] =
  ALL_DAILY_MODIFIER_IDS.map((id) => ({
    id,
    title: DAILY_MODIFIER_TEXTS[id].es.title,
    headline: DAILY_MODIFIER_TEXTS[id].es.headline ?? DAILY_MODIFIER_TEXTS[id].es.title,
    description: DAILY_MODIFIER_TEXTS[id].es.description,
  }));

export function getDailyModifierTexts(
  modifierId: DailyModifierId,
  lang: DailyUiLang = 'es'
): DailyModifierLocalizedText {
  const entry = DAILY_MODIFIER_TEXTS[modifierId];
  return entry[lang] ?? entry.es;
}

export function getDailyModifierTextsByTitle(
  title: string,
  lang: DailyUiLang = 'es'
): DailyModifierLocalizedText | null {
  const normalized = title.trim().toLowerCase();
  for (const id of ALL_DAILY_MODIFIER_IDS) {
    const texts = DAILY_MODIFIER_TEXTS[id];
    if (
      texts.es.title.toLowerCase() === normalized ||
      texts.en.title.toLowerCase() === normalized
    ) {
      return texts[lang] ?? texts.es;
    }
  }
  return null;
}

export function isMutatorActiveInCalendar(
  modifierId: DailyModifierId,
  dateKeyUtc: string = getDailyDateKeyUtc(),
  eras: readonly DailyCatalogEra[] = DAILY_CATALOG_ERAS
): boolean {
  const era = resolveDailyCatalogEra(dateKeyUtc, eras);
  return era.mutatorIds.includes(modifierId);
}

export function getDailyDateKeyUtc(date: Date = new Date()): string {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  const day = String(date.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getDailySeedForDate(dateKey: string = getDailyDateKeyUtc()): string {
  const trimmed = dateKey.trim().toUpperCase();
  if (trimmed.startsWith('DAILY-')) {
    return trimmed;
  }
  return `DAILY-${trimmed}`;
}

export function parseDateKeyFromDailySeed(seedOrDateKey: string): string {
  const trimmed = seedOrDateKey.trim().toUpperCase();
  if (trimmed.startsWith('DAILY-')) {
    return trimmed.slice('DAILY-'.length);
  }
  return trimmed;
}

const MS_PER_DAY = 86_400_000;

export function parseUtcDateKeyToMs(dateKeyUtc: string): number {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKeyUtc.trim());
  if (!match) {
    return parseUtcDateKeyToMs(getDailyDateKeyUtc());
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  return Date.UTC(year, month - 1, day, 0, 0, 0, 0);
}

export function daysSinceFixedDateUtc(
  dateKeyUtc: string,
  epochUtc: string = DAILY_EPOCH_UTC
): number {
  return Math.floor((parseUtcDateKeyToMs(dateKeyUtc) - parseUtcDateKeyToMs(epochUtc)) / MS_PER_DAY);
}

export function resolveDailyCatalogEra(
  dateKeyUtc: string,
  eras: readonly DailyCatalogEra[] = DAILY_CATALOG_ERAS
): DailyCatalogEra {
  const sorted = [...eras].sort((a, b) =>
    a.effectiveFromUtc.localeCompare(b.effectiveFromUtc)
  );
  let active = sorted[0];
  for (const era of sorted) {
    if (era.effectiveFromUtc <= dateKeyUtc) {
      active = era;
    }
  }
  return active;
}

export function selectDailyMutatorForDate(
  dateKeyUtc: string,
  eras: readonly DailyCatalogEra[] = DAILY_CATALOG_ERAS
): { mutator: Mutator; catalogVersion: number; dayIndex: number } {
  const era = resolveDailyCatalogEra(dateKeyUtc, eras);
  const dayIndex = daysSinceFixedDateUtc(dateKeyUtc, DAILY_EPOCH_UTC);
  const n = era.mutatorIds.length;
  const idx = ((dayIndex % n) + n) % n;
  const mutatorId = era.mutatorIds[idx];
  const mutator = DAILY_MUTATOR_BY_ID.get(mutatorId) ?? DAILY_MUTATORS[0];
  return {
    mutator,
    catalogVersion: era.version,
    dayIndex,
  };
}

export interface DailyServerContext {
  /** Fecha UTC autoritativa (YYYY-MM-DD) */
  dateKey: string;
  /** Semilla diaria canónica (`DAILY-YYYY-MM-DD`) */
  dailySeed: string;
  /** Versión de la era del catálogo vigente en `dateKey` */
  catalogVersion: number;
  /** Mutador activo derivado ÚNICAMENTE de la fecha UTC */
  modifierId: DailyModifierId;
}

/**
 * Deriva el contexto del reto diario exclusivamente a partir de un instante
 * (hora del servidor). Pura y sin acceso a `window`/`localStorage`, por lo que
 * es segura en Deno / Edge Functions. Nunca recibe datos del cliente.
 */
export function resolveDailyContextForServerDate(serverNow: Date): DailyServerContext {
  const dateKey = getDailyDateKeyUtc(serverNow);
  const { mutator, catalogVersion } = selectDailyMutatorForDate(dateKey);
  return {
    dateKey,
    dailySeed: getDailySeedForDate(dateKey),
    catalogVersion,
    modifierId: mutator.id as DailyModifierId,
  };
}

export function getDailyChallengeMeta(
  seedOrDateKey: string = getDailyDateKeyUtc(),
  forcedModifierId?: DailyModifierId | null
): DailyChallengeMeta {
  const dailySeed = getDailySeedForDate(seedOrDateKey);
  const dateKey = parseDateKeyFromDailySeed(dailySeed);
  const { mutator: calendarMutator, catalogVersion } =
    selectDailyMutatorForDate(dateKey);
  const resolvedMutator =
    (forcedModifierId ? DAILY_MUTATOR_BY_ID.get(forcedModifierId) : null) ??
    calendarMutator;
  const modId = resolvedMutator.id as DailyModifierId;
  const esText = getDailyModifierTexts(modId, 'es');

  return {
    dateKey,
    dailySeed,
    catalogVersion,
    modifierId: modId,
    modifierTitle: esText.title,
    modifierHeadline: esText.headline ?? esText.title,
    modifierDescription: esText.description,
  };
}

export function applyDailyModifierToCard(
  card: PlayerCard,
  modifierId?: DailyModifierId | null,
  mutatorOverride?: Mutator | null
): PlayerCard {
  const mutator = getMutatorById(modifierId, mutatorOverride);
  if (!mutator?.transformCard) return card;
  return mutator.transformCard(card);
}

export function computeDailyCompositeScore(
  run: Pick<RunState, 'matchesWon' | 'divisionsCleared' | 'totalPeligro'>
): number {
  const divisions = run.divisionsCleared ?? 0;
  const wins = run.matchesWon ?? 0;
  const peligroTieBreaker = Math.round(run.totalPeligro ?? 0);
  return divisions * 10000 + wins * 1000 + Math.min(999999, Math.max(0, peligroTieBreaker));
}

export function isDailyAttemptLockedForDate(
  records: Record<string, DailyAttemptRecord> | null | undefined,
  dateKeyUtc: string
): boolean {
  return Boolean(records?.[dateKeyUtc] && records[dateKeyUtc].dateKey === dateKeyUtc);
}

export function hasPlayedDailyOnDate(
  dateKeyUtc: string = getDailyDateKeyUtc()
): boolean {
  return loadDailyLockoutRecord(dateKeyUtc) !== null;
}

export function loadDailyLockoutRecord(
  dateKey: string = getDailyDateKeyUtc()
): DailyAttemptRecord | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const raw = window.localStorage.getItem(DAILY_LOCKOUT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Record<string, DailyAttemptRecord>;
    if (!isDailyAttemptLockedForDate(parsed, dateKey)) return null;
    return parsed[dateKey];
  } catch {
    return null;
  }
}

export function saveDailyLockoutRecord(record: DailyAttemptRecord): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    const raw = window.localStorage.getItem(DAILY_LOCKOUT_STORAGE_KEY);
    const parsed: Record<string, DailyAttemptRecord> = raw ? JSON.parse(raw) : {};
    parsed[record.dateKey] = record;
    window.localStorage.setItem(DAILY_LOCKOUT_STORAGE_KEY, JSON.stringify(parsed));
  } catch {
    // Ignore storage quota or restricted iframe storage errors
  }
}

export function getNextUtcMidnightMs(nowMs: number = Date.now()): number {
  const d = new Date(nowMs);
  return Date.UTC(
    d.getUTCFullYear(),
    d.getUTCMonth(),
    d.getUTCDate() + 1,
    0,
    0,
    0,
    0
  );
}

export function getMsUntilNextUtcMidnight(nowMs: number = Date.now()): number {
  return Math.max(0, getNextUtcMidnightMs(nowMs) - nowMs);
}

export function formatCountdownHms(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export function formatNextUtcMidnightInLocalTime(
  nowMs: number = Date.now(),
  lang: DailyUiLang = 'es'
): string {
  const target = new Date(getNextUtcMidnightMs(nowMs));
  try {
    return new Intl.DateTimeFormat(lang === 'en' ? 'en-US' : 'es-ES', {
      hour: '2-digit',
      minute: '2-digit',
    }).format(target);
  } catch {
    return `${String(target.getHours()).padStart(2, '0')}:${String(target.getMinutes()).padStart(2, '0')}`;
  }
}

// ============================================================================
// RACHA DIARIA (lógica pura de días UTC consecutivos, sin window/localStorage)
// ============================================================================

export const DAILY_STREAK_MILESTONES = [3, 7, 14, 30] as const;

export type DailyStreakMilestone = (typeof DAILY_STREAK_MILESTONES)[number];

export interface DailyStreakState {
  /** Racha actual de días UTC consecutivos */
  currentStreak: number;
  /** Mejor racha histórica alcanzada */
  bestStreak: number;
  /** Última fecha UTC ('YYYY-MM-DD') en la que se empezó el reto diario */
  lastPlayedDateKey: string | null;
  /** Hitos alcanzados (p. ej. 3, 7, 14, 30) */
  unlockedMilestones: number[];
}

export const INITIAL_DAILY_STREAK_STATE: DailyStreakState = {
  currentStreak: 0,
  bestStreak: 0,
  lastPlayedDateKey: null,
  unlockedMilestones: [],
};

export interface DailyStreakAdvanceResult {
  state: DailyStreakState;
  /** true si la racha aumentó al empezar este reto diario */
  didGrow: boolean;
  /** Hito recién alcanzado en este inicio (3, 7, 14, 30) o null */
  newlyReachedMilestone: number | null;
  /** Racha efectiva antes de empezar hoy */
  previousStreak: number;
}

const UTC_DATE_KEY_RE = /^\d{4}-\d{2}-\d{2}$/;

export function isValidUtcDateKey(dateKey: string | null | undefined): dateKey is string {
  if (!dateKey) return false;
  const trimmed = dateKey.trim();
  if (!UTC_DATE_KEY_RE.test(trimmed)) return false;
  const [y, m, d] = trimmed.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d, 0, 0, 0, 0));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

/**
 * Diferencia en días UTC enteros entre `fromDateKeyUtc` y `toDateKeyUtc`.
 * Devuelve positivo si `toDateKeyUtc` es posterior.
 */
export function getUtcDateDayDiff(
  fromDateKeyUtc: string,
  toDateKeyUtc: string
): number {
  return Math.round(
    (parseUtcDateKeyToMs(toDateKeyUtc) - parseUtcDateKeyToMs(fromDateKeyUtc)) /
      MS_PER_DAY
  );
}

/**
 * Calcula el estado efectivo de la racha para una fecha UTC dada.
 * Si el jugador se saltó al menos un día UTC completo (`diff > 1`),
 * la racha actual vuelve a 0 (conservando `bestStreak` y `unlockedMilestones`).
 */
export function resolveEffectiveDailyStreak(
  state: DailyStreakState,
  currentDateKeyUtc: string
): DailyStreakState {
  if (!isValidUtcDateKey(state.lastPlayedDateKey) || state.currentStreak <= 0) {
    return {
      ...state,
      currentStreak: 0,
    };
  }
  if (!isValidUtcDateKey(currentDateKeyUtc)) {
    return state;
  }
  const diff = getUtcDateDayDiff(state.lastPlayedDateKey, currentDateKeyUtc);
  if (diff > 1) {
    return {
      ...state,
      currentStreak: 0,
    };
  }
  return state;
}

/**
 * Actualiza la racha cuando el jugador empieza el reto diario en `startedDateKeyUtc`.
 * Función 100% pura (sin acceso a `window` ni `localStorage`).
 */
export function advanceDailyStreakOnStart(
  state: DailyStreakState,
  startedDateKeyUtc: string
): DailyStreakAdvanceResult {
  if (!isValidUtcDateKey(startedDateKeyUtc)) {
    return {
      state,
      didGrow: false,
      newlyReachedMilestone: null,
      previousStreak: state.currentStreak,
    };
  }

  const effective = resolveEffectiveDailyStreak(state, startedDateKeyUtc);

  if (
    isValidUtcDateKey(effective.lastPlayedDateKey) &&
    effective.currentStreak > 0
  ) {
    const diff = getUtcDateDayDiff(effective.lastPlayedDateKey, startedDateKeyUtc);
    if (diff === 0) {
      return {
        state: effective,
        didGrow: false,
        newlyReachedMilestone: null,
        previousStreak: effective.currentStreak,
      };
    }
    if (diff < 0) {
      return {
        state: effective,
        didGrow: false,
        newlyReachedMilestone: null,
        previousStreak: effective.currentStreak,
      };
    }
  }

  const previousStreak = effective.currentStreak;
  const nextStreak = previousStreak + 1;
  const newlyReachedMilestone =
    DAILY_STREAK_MILESTONES.find((m) => m === nextStreak) ?? null;

  const unlockedSet = new Set<number>(effective.unlockedMilestones);
  if (newlyReachedMilestone !== null) {
    unlockedSet.add(newlyReachedMilestone);
  }

  const nextState: DailyStreakState = {
    currentStreak: nextStreak,
    bestStreak: Math.max(effective.bestStreak, nextStreak),
    lastPlayedDateKey: startedDateKeyUtc,
    unlockedMilestones: Array.from(unlockedSet).sort((a, b) => a - b),
  };

  return {
    state: nextState,
    didGrow: true,
    newlyReachedMilestone,
    previousStreak,
  };
}

export function getNextDailyStreakMilestone(currentStreak: number): number | null {
  for (const milestone of DAILY_STREAK_MILESTONES) {
    if (currentStreak < milestone) {
      return milestone;
    }
  }
  return null;
}

export const DAILY_STREAK_I18N: Record<
  DailyUiLang,
  {
    daySingular: string;
    dayPlural: string;
    menuLabel: (streak: number) => string;
    menuTooltip: (streak: number, best: number, nextMilestone: number | null) => string;
    summaryGrewFirst: string;
    summaryGrewNext: string;
    summaryKept: string;
    milestoneBadge: (days: number) => string;
  }
> = {
  es: {
    daySingular: 'día',
    dayPlural: 'días',
    menuLabel: (streak) => `${streak}`,
    menuTooltip: (streak, best, nextMilestone) => {
      const unit = streak === 1 ? 'día' : 'días';
      const base = `Racha diaria: ${streak} ${unit} · Récord: ${best}`;
      return nextMilestone !== null
        ? `${base} · Próximo hito: ${nextMilestone} días`
        : base;
    },
    summaryGrewFirst: '¡Racha iniciada!',
    summaryGrewNext: '¡Tu racha crece!',
    summaryKept: 'Racha de hoy registrada',
    milestoneBadge: (days) => `Hito ${days} días`,
  },
  en: {
    daySingular: 'day',
    dayPlural: 'days',
    menuLabel: (streak) => `${streak}`,
    menuTooltip: (streak, best, nextMilestone) => {
      const unit = streak === 1 ? 'day' : 'days';
      const base = `Daily streak: ${streak} ${unit} · Best: ${best}`;
      return nextMilestone !== null
        ? `${base} · Next milestone: ${nextMilestone} days`
        : base;
    },
    summaryGrewFirst: 'Streak started!',
    summaryGrewNext: 'Streak up!',
    summaryKept: 'Streak kept today',
    milestoneBadge: (days) => `${days}-day milestone`,
  },
};
