import { createClient, SupabaseClient, User } from '@supabase/supabase-js';
import { computeDailyCompositeScore, getDailyDateKeyUtc } from '../core/daily';
import { getDivisionInfo } from '../core/formulas';
import { RogueFutRng } from '../core/rng';
import { RunState, VerificationResult } from '../core/types';
import {
  isSupabaseConfigured,
  SUPABASE_PUBLISHABLE_KEY,
  SUPABASE_URL,
} from './supabaseConfig';

// ============================================================================
// Tipos públicos del servicio Backend (listos para migración futura a Supabase)
// ============================================================================

export type RankingScope = 'DAILY' | 'MUNDIAL' | 'NACIONAL';

export type RunMode = 'DAILY' | 'CAREER';

export interface PlayerProfile {
  /** UUID v4 de invitado generado automáticamente la primera vez */
  guestId: string;
  /** Apodo del míster visible en clasificaciones */
  nickname: string;
  /** Código ISO 3166-1 alpha-2 de 2 letras en mayúsculas (p. ej. "ES", "AR", "MX") */
  countryCode: string;
  /** Emoji de bandera asociado al código ISO (p. ej. "🇪🇸") */
  countryFlag: string;
  createdAtIso: string;
  updatedAtIso: string;
}

export interface UpdateProfileInput {
  nickname?: string;
  countryCode?: string;
  countryFlag?: string;
}

export interface SubmittedRun {
  userId: string;
  managerName: string;
  country: string;
  mode: RunMode;
  divisionReached: number;
  matchesWon: number;
  totalScore: number;
  verifiedHash: string | null;
  timestamp: number;
}

export type SubmittedRunInput = SubmittedRun;

export interface LeaderboardEntry extends SubmittedRun {
  id: string;
  rank: number;
  countryFlag: string;
  divisionLabel: string;
  divisionsCleared: number;
  hasContinentalTrophy: boolean;
  dailyDateKey: string | null;
  verified: boolean;
  isCurrentUser: boolean;
  isSimulated: boolean;
}

export interface RankingsQuery {
  scope: RankingScope;
  /** Si se omite en ámbito NACIONAL, usa el countryCode del perfil actual */
  countryCode?: string;
  /** Fecha UTC (YYYY-MM-DD) opcional cuando scope === 'DAILY' */
  dailyDateKey?: string;
  /** Límite de filas devueltas (por defecto 50) */
  limit?: number;
}

export interface RankingsResponse {
  scope: RankingScope;
  mode: RunMode;
  filterCountryCode: string | null;
  dailyDateKey: string | null;
  entries: LeaderboardEntry[];
  /** Mejor entrada del jugador actual dentro del ámbito consultado (aunque quede fuera del limit) */
  currentUserEntry: LeaderboardEntry | null;
  totalParticipants: number;
  updatedAtIso: string;
}

export interface SubmitRunResult {
  accepted: boolean;
  entry: LeaderboardEntry;
  profile: PlayerProfile;
  ranks: Record<RankingScope, number | null>;
}

export interface RogueFutBackend {
  getProfile(): Promise<PlayerProfile>;
  saveProfile(input: UpdateProfileInput): Promise<PlayerProfile>;
  submitRun(run: SubmittedRun): Promise<SubmitRunResult>;
  getRankings(query: RankingsQuery): Promise<RankingsResponse>;
}

export interface AuthAccountStatus {
  hasSupabaseClient: boolean;
  isAuthenticated: boolean;
  isAnonymous: boolean;
  isGoogleLinked: boolean;
  userId: string | null;
  email: string | null;
}

export interface GoogleLinkResult {
  ok: boolean;
  message: string;
  alreadyLinked?: boolean;
}

export interface CountryPreset {
  code: string;
  flag: string;
  name: string;
}

// ============================================================================
// Constantes, almacenamiento y utilidades puras
// ============================================================================

export const BACKEND_PROFILE_STORAGE_KEY = 'roguefut_backend_profile_v1';
export const BACKEND_RUNS_STORAGE_KEY = 'roguefut_backend_runs_v1';

const MAX_STORED_USER_RUNS = 100;
const DEFAULT_RANKINGS_LIMIT = 50;

export const COUNTRY_PRESETS: readonly CountryPreset[] = [
  { code: 'ES', flag: '🇪🇸', name: 'España' },
  { code: 'AR', flag: '🇦🇷', name: 'Argentina' },
  { code: 'MX', flag: '🇲🇽', name: 'México' },
  { code: 'CO', flag: '🇨🇴', name: 'Colombia' },
  { code: 'BR', flag: '🇧🇷', name: 'Brasil' },
  { code: 'UY', flag: '🇺🇾', name: 'Uruguay' },
  { code: 'CL', flag: '🇨🇱', name: 'Chile' },
  { code: 'PE', flag: '🇵🇪', name: 'Perú' },
  { code: 'FR', flag: '🇫🇷', name: 'Francia' },
  { code: 'IT', flag: '🇮🇹', name: 'Italia' },
  { code: 'DE', flag: '🇩🇪', name: 'Alemania' },
  { code: 'PT', flag: '🇵🇹', name: 'Portugal' },
  { code: 'GB', flag: '🇬🇧', name: 'Reino Unido' },
  { code: 'JP', flag: '🇯🇵', name: 'Japón' },
  { code: 'US', flag: '🇺🇸', name: 'Estados Unidos' },
] as const;

const DEFAULT_COUNTRY_CODE = 'ES';
const DEFAULT_NICKNAME = 'Míster_Invitado';

const UUID_V4_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/**
 * Convierte un código ISO 3166-1 alpha-2 ("ES", "AR", etc.) en su emoji de bandera.
 */
export function countryCodeToFlagEmoji(isoCode: string): string {
  const normalized = isoCode.trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(normalized)) {
    return '🏳️';
  }
  const first = 0x1f1e6 + (normalized.charCodeAt(0) - 65);
  const second = 0x1f1e6 + (normalized.charCodeAt(1) - 65);
  return String.fromCodePoint(first, second);
}

export function normalizeCountryCode(
  code?: string | null,
  fallback: string = DEFAULT_COUNTRY_CODE
): string {
  const trimmed = (code ?? '').trim().toUpperCase();
  if (/^[A-Z]{2}$/.test(trimmed)) {
    return trimmed;
  }
  return fallback;
}

function sanitizeNickname(raw?: string | null, fallback: string = DEFAULT_NICKNAME): string {
  const cleaned = (raw ?? '').replace(/\s+/g, ' ').trim().slice(0, 24);
  return cleaned.length >= 2 ? cleaned : fallback;
}

/**
 * Genera un UUID v4 usando Web Crypto CSPRNG (sin Math.random).
 */
export function generateGuestUuid(): string {
  const gCrypto = typeof globalThis !== 'undefined' ? globalThis.crypto : undefined;
  if (gCrypto && typeof gCrypto.randomUUID === 'function') {
    return gCrypto.randomUUID();
  }

  const bytes = new Uint8Array(16);
  if (gCrypto && typeof gCrypto.getRandomValues === 'function') {
    gCrypto.getRandomValues(bytes);
  } else {
    // Respaldo determinista sobre timestamp si no existe Web Crypto (entornos exóticos)
    let seed = Date.now() ^ 0x9e3779b9;
    for (let i = 0; i < 16; i++) {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      bytes[i] = (seed >>> 24) & 0xff;
    }
  }

  bytes[6] = (bytes[6] & 0x0f) | 0x40; // versión 4
  bytes[8] = (bytes[8] & 0x3f) | 0x80; // variante RFC 4122

  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20, 32)}`;
}

function formatDivisionLabel(divisionReached: number): string {
  const safeDiv = Math.max(1, Math.round(divisionReached || 1));
  const info = getDivisionInfo(safeDiv);
  return safeDiv >= 5 ? info.tierLabel : `${info.tierLabel} · ${info.name}`;
}

export function computeRunScore(params: {
  divisionsCleared: number;
  matchesWon: number;
  totalPeligro: number;
}): number {
  return computeDailyCompositeScore({
    divisionsCleared: Math.max(0, Math.round(params.divisionsCleared)),
    matchesWon: Math.max(0, Math.round(params.matchesWon)),
    totalPeligro: Math.max(0, params.totalPeligro),
  });
}

/**
 * Helper puro para construir un SubmittedRun a partir del RunState y su verificación opcional.
 */
export function buildSubmittedRunFromState(
  run: RunState,
  verification?: VerificationResult | null,
  profile?: Pick<PlayerProfile, 'guestId' | 'nickname' | 'countryCode'> | null
): SubmittedRun {
  const summary = verification?.resumenVerificado;
  const matchesWon = summary?.partidosGanados ?? run.matchesWon;
  const divisionsCleared = summary?.divisionesSuperadas ?? run.divisionsCleared ?? 0;
  const totalPeligro = summary?.peligroAcumulado ?? run.totalPeligro ?? 0;
  const divisionReached = Math.max(
    1,
    Math.round(run.division || 1),
    Math.round(divisionsCleared) + 1
  );

  return {
    userId: profile?.guestId ?? '',
    managerName: profile?.nickname ?? DEFAULT_NICKNAME,
    country: normalizeCountryCode(profile?.countryCode, DEFAULT_COUNTRY_CODE),
    mode: run.isDailyChallenge ? 'DAILY' : 'CAREER',
    divisionReached,
    matchesWon: Math.max(0, Math.round(matchesWon || 0)),
    totalScore: Math.round(Math.max(0, totalPeligro) * 100) / 100,
    verifiedHash: verification?.hashCriptografico ?? null,
    timestamp: Date.now(),
  };
}

// ============================================================================
// Datos simulados de jugadores ficticios (varios países + diario determinista)
// ============================================================================

interface SimulatedCareerSeed {
  id: string;
  managerName: string;
  country: string;
  divisionReached: number;
  matchesWon: number;
  totalScore: number;
  timestamp: number;
}

// TODO: Sustituir este corte temporal por fecha (created_at / timestamp) por un filtro
// explícito de columna `rules_version` cuando se modifique el esquema de Supabase (supabase/schema.sql).
export const SUDDEN_DEATH_SEASON_START_MS = Date.UTC(2026, 10, 23, 0, 0, 0);
export const SUDDEN_DEATH_SEASON_START_ISO = new Date(
  SUDDEN_DEATH_SEASON_START_MS
).toISOString();

const REFERENCE_CAREER_TIMESTAMP = SUDDEN_DEATH_SEASON_START_MS + 24 * 3600_000;

const FICTIONAL_CAREER_SEEDS: readonly SimulatedCareerSeed[] = [
  {
    id: 'sim-career-01',
    managerName: 'Míster_Relámpago',
    country: 'ES',
    divisionReached: 5,
    matchesWon: 17,
    totalScore: 26840,
    timestamp: REFERENCE_CAREER_TIMESTAMP - 2 * 3600_000,
  },
  {
    id: 'sim-career-02',
    managerName: 'Táctica_Vórtice',
    country: 'AR',
    divisionReached: 5,
    matchesWon: 16,
    totalScore: 23910,
    timestamp: REFERENCE_CAREER_TIMESTAMP - 4 * 3600_000,
  },
  {
    id: 'sim-career-03',
    managerName: 'Capitán_Búfalo',
    country: 'BR',
    divisionReached: 4,
    matchesWon: 14,
    totalScore: 19840,
    timestamp: REFERENCE_CAREER_TIMESTAMP - 5 * 3600_000,
  },
  {
    id: 'sim-career-04',
    managerName: 'Catenaccio_Zeta',
    country: 'IT',
    divisionReached: 4,
    matchesWon: 13,
    totalScore: 17620,
    timestamp: REFERENCE_CAREER_TIMESTAMP - 7 * 3600_000,
  },
  {
    id: 'sim-career-05',
    managerName: 'Pizarra_Delta',
    country: 'MX',
    divisionReached: 4,
    matchesWon: 12,
    totalScore: 15840,
    timestamp: REFERENCE_CAREER_TIMESTAMP - 3 * 3600_000,
  },
  {
    id: 'sim-career-06',
    managerName: 'Estratega_Orión',
    country: 'FR',
    divisionReached: 4,
    matchesWon: 11,
    totalScore: 14180,
    timestamp: REFERENCE_CAREER_TIMESTAMP - 9 * 3600_000,
  },
  {
    id: 'sim-career-07',
    managerName: 'Gambeta_Kriptón',
    country: 'CO',
    divisionReached: 3,
    matchesWon: 10,
    totalScore: 12490,
    timestamp: REFERENCE_CAREER_TIMESTAMP - 11 * 3600_000,
  },
  {
    id: 'sim-career-08',
    managerName: 'Zurda_Cobalto',
    country: 'UY',
    divisionReached: 3,
    matchesWon: 9,
    totalScore: 10950,
    timestamp: REFERENCE_CAREER_TIMESTAMP - 6 * 3600_000,
  },
  {
    id: 'sim-career-09',
    managerName: 'Línea_Titán',
    country: 'DE',
    divisionReached: 3,
    matchesWon: 8,
    totalScore: 9540,
    timestamp: REFERENCE_CAREER_TIMESTAMP - 12 * 3600_000,
  },
  {
    id: 'sim-career-10',
    managerName: 'Cantera_Solar',
    country: 'ES',
    divisionReached: 3,
    matchesWon: 8,
    totalScore: 8710,
    timestamp: REFERENCE_CAREER_TIMESTAMP - 8 * 3600_000,
  },
  {
    id: 'sim-career-11',
    managerName: 'Remate_Boreal',
    country: 'JP',
    divisionReached: 3,
    matchesWon: 7,
    totalScore: 7650,
    timestamp: REFERENCE_CAREER_TIMESTAMP - 10 * 3600_000,
  },
  {
    id: 'sim-career-12',
    managerName: 'Portería_Zero',
    country: 'PT',
    divisionReached: 2,
    matchesWon: 6,
    totalScore: 6280,
    timestamp: REFERENCE_CAREER_TIMESTAMP - 13 * 3600_000,
  },
  {
    id: 'sim-career-13',
    managerName: 'Estadio_Nébula',
    country: 'CL',
    divisionReached: 2,
    matchesWon: 5,
    totalScore: 5320,
    timestamp: REFERENCE_CAREER_TIMESTAMP - 14 * 3600_000,
  },
  {
    id: 'sim-career-14',
    managerName: 'Balón_Acero99',
    country: 'AR',
    divisionReached: 2,
    matchesWon: 4,
    totalScore: 4480,
    timestamp: REFERENCE_CAREER_TIMESTAMP - 15 * 3600_000,
  },
  {
    id: 'sim-career-15',
    managerName: 'Cóndor_Táctico',
    country: 'PE',
    divisionReached: 2,
    matchesWon: 4,
    totalScore: 3840,
    timestamp: REFERENCE_CAREER_TIMESTAMP - 16 * 3600_000,
  },
  {
    id: 'sim-career-16',
    managerName: 'Chilena_Vector',
    country: 'GB',
    divisionReached: 2,
    matchesWon: 3,
    totalScore: 3120,
    timestamp: REFERENCE_CAREER_TIMESTAMP - 17 * 3600_000,
  },
  {
    id: 'sim-career-17',
    managerName: 'Puntero_Fénix',
    country: 'US',
    divisionReached: 1,
    matchesWon: 2,
    totalScore: 2290,
    timestamp: REFERENCE_CAREER_TIMESTAMP - 18 * 3600_000,
  },
  {
    id: 'sim-career-18',
    managerName: 'Escuadra_Ámbar',
    country: 'ES',
    divisionReached: 1,
    matchesWon: 1,
    totalScore: 1450,
    timestamp: REFERENCE_CAREER_TIMESTAMP - 19 * 3600_000,
  },
] as const;

const FICTIONAL_PREFIXES = [
  'Míster',
  'Táctica',
  'Pizarra',
  'Cantera',
  'Dorsal',
  'Escuadra',
  'Gambeta',
  'Catenaccio',
  'Chilena',
  'Remate',
  'Puntero',
  'Zurda',
] as const;

const FICTIONAL_SUFFIXES = [
  'Vértigo',
  'Cuarzo',
  'Nébula',
  'Cobalto',
  'Prisma',
  'Trébol',
  'Brújula',
  'Cometa',
  'Granito',
  'Ábaco',
  'Orión',
  'Fénix',
] as const;

// ============================================================================
// Implementación en localStorage
// ============================================================================

interface StorageAdapter {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

class MemoryStorageFallback implements StorageAdapter {
  private readonly store = new Map<string, string>();
  getItem(key: string): string | null {
    return this.store.get(key) ?? null;
  }
  setItem(key: string, value: string): void {
    this.store.set(key, value);
  }
}

function getSafeStorage(): StorageAdapter {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const testKey = '__roguefut_storage_probe__';
      window.localStorage.setItem(testKey, '1');
      window.localStorage.removeItem(testKey);
      return window.localStorage;
    }
  } catch {
    // Modo incógnito estricto, SSR o iframe restringido -> usar respaldo en memoria
  }
  return new MemoryStorageFallback();
}

function parseTimestampMs(raw: unknown, fallback: number = Date.now()): number {
  if (typeof raw === 'number' && Number.isFinite(raw) && raw > 0) {
    return Math.round(raw);
  }
  if (typeof raw === 'string' && raw.trim()) {
    const parsed = Date.parse(raw);
    if (Number.isFinite(parsed) && parsed > 0) {
      return parsed;
    }
  }
  return fallback;
}

function parseDailyDateKeyToUtcStartMs(dailyDateKey: string): number {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dailyDateKey.trim());
  if (!match) {
    const today = getDailyDateKeyUtc();
    return parseDailyDateKeyToUtcStartMs(today);
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  return Date.UTC(year, month - 1, day, 0, 0, 0, 0);
}

function toLeaderboardEntry(params: {
  run: SubmittedRun;
  id: string;
  isCurrentUser: boolean;
  isSimulated: boolean;
}): LeaderboardEntry {
  const divisionReached = Math.max(1, Math.round(params.run.divisionReached || 1));
  const divisionsCleared = Math.max(0, divisionReached - 1);
  const matchesWon = Math.max(0, Math.round(params.run.matchesWon || 0));
  const totalScore = Math.round(Math.max(0, params.run.totalScore || 0) * 100) / 100;
  const country = normalizeCountryCode(params.run.country, DEFAULT_COUNTRY_CODE);
  const timestamp = parseTimestampMs(params.run.timestamp);

  return {
    id: params.id,
    rank: 0,
    userId: params.run.userId,
    managerName: sanitizeNickname(params.run.managerName, DEFAULT_NICKNAME),
    country,
    countryFlag: countryCodeToFlagEmoji(country),
    mode: params.run.mode,
    divisionReached,
    divisionLabel: formatDivisionLabel(divisionReached),
    divisionsCleared,
    matchesWon,
    totalScore,
    hasContinentalTrophy: divisionsCleared >= 4,
    dailyDateKey:
      params.run.mode === 'DAILY' ? getDailyDateKeyUtc(new Date(timestamp)) : null,
    verified: Boolean(params.run.verifiedHash || params.isSimulated),
    verifiedHash: params.run.verifiedHash ?? null,
    timestamp,
    isCurrentUser: params.isCurrentUser,
    isSimulated: params.isSimulated,
  };
}

function buildSimulatedCareerEntry(seed: SimulatedCareerSeed): LeaderboardEntry {
  return toLeaderboardEntry({
    id: seed.id,
    isCurrentUser: false,
    isSimulated: true,
    run: {
      userId: `sim-user-${seed.id}`,
      managerName: seed.managerName,
      country: seed.country,
      mode: 'CAREER',
      divisionReached: seed.divisionReached,
      matchesWon: seed.matchesWon,
      totalScore: seed.totalScore,
      verifiedHash: null,
      timestamp: seed.timestamp,
    },
  });
}

/**
 * Genera rivales ficticios de modo CAREER deterministas para cualquier país
 * que tenga pocos representantes en la tabla internacional base.
 */
function generateDeterministicNationalCareerRivals(params: {
  countryCode: string;
  neededCount: number;
  existingNames: Set<string>;
}): LeaderboardEntry[] {
  if (params.neededCount <= 0) return [];
  const rng = new RogueFutRng(`SIM-NATIONAL-CAREER-${params.countryCode}`).stream('cosmetico');
  const rivals: LeaderboardEntry[] = [];

  for (let i = 0; i < params.neededCount; i++) {
    let managerName = `${rng.pick(FICTIONAL_PREFIXES)}_${rng.pick(FICTIONAL_SUFFIXES)}`;
    let guard = 0;
    while (params.existingNames.has(managerName) && guard < 12) {
      managerName = `${rng.pick(FICTIONAL_PREFIXES)}_${rng.pick(FICTIONAL_SUFFIXES)}${rng.nextInt(10, 99)}`;
      guard++;
    }
    params.existingNames.add(managerName);

    const divisionReached = Math.max(1, 4 - i);
    const divisionsCleared = divisionReached - 1;
    const prevMatchesWon = divisionsCleared === 0 ? 0 : 3 + (divisionsCleared - 1) * 4;
    const matchesWon = prevMatchesWon + rng.nextInt(1, 2);
    const totalScore = Math.round(
      divisionsCleared * 4100 + matchesWon * 320 + rng.nextInt(350, 1450)
    );

    rivals.push(
      toLeaderboardEntry({
        id: `sim-nat-${params.countryCode}-${i + 1}`,
        isCurrentUser: false,
        isSimulated: true,
        run: {
          userId: `sim-user-nat-${params.countryCode}-${i + 1}`,
          managerName,
          country: params.countryCode,
          mode: 'CAREER',
          divisionReached,
          matchesWon,
          totalScore,
          verifiedHash: null,
          timestamp: REFERENCE_CAREER_TIMESTAMP - (i + 20) * 3600_000,
        },
      })
    );
  }

  return rivals;
}

/**
 * Genera jugadores ficticios de varios países para el Reto Diario de forma
 * 100% determinista a partir de la fecha UTC (YYYY-MM-DD).
 */
function generateDeterministicDailyRivals(
  dailyDateKey: string,
  existingNames: Set<string>
): LeaderboardEntry[] {
  const rng = new RogueFutRng(`SIM-DAILY-${dailyDateKey}`).stream('cosmetico');
  const dayStartUtcMs = parseDailyDateKeyToUtcStartMs(dailyDateKey);
  const rivals: LeaderboardEntry[] = [];
  const totalSimulated = 16;

  for (let i = 0; i < totalSimulated; i++) {
    let managerName = `${rng.pick(FICTIONAL_PREFIXES)}_${rng.pick(FICTIONAL_SUFFIXES)}`;
    let guard = 0;
    while (existingNames.has(managerName) && guard < 16) {
      managerName = `${rng.pick(FICTIONAL_PREFIXES)}_${rng.pick(FICTIONAL_SUFFIXES)}${rng.nextInt(10, 99)}`;
      guard++;
    }
    existingNames.add(managerName);

    const preset = COUNTRY_PRESETS[(i + rng.nextInt(0, COUNTRY_PRESETS.length - 1)) % COUNTRY_PRESETS.length];
    const tierRoll = rng.nextInt(1, 100);
    const divisionReached =
      tierRoll >= 90 ? 5 : tierRoll >= 68 ? 4 : tierRoll >= 38 ? 3 : tierRoll >= 15 ? 2 : 1;
    const divisionsCleared = divisionReached - 1;
    const matchesWon = Math.max(1, divisionsCleared * 4 + rng.nextInt(0, 3));
    const totalScore = Math.round(
      divisionsCleared * 5200 + matchesWon * 420 + rng.nextInt(300, 2900)
    );
    const offsetWithinUtcDayMs = rng.nextInt(15, 23 * 60) * 60_000;

    rivals.push(
      toLeaderboardEntry({
        id: `sim-daily-${dailyDateKey}-${i + 1}`,
        isCurrentUser: false,
        isSimulated: true,
        run: {
          userId: `sim-user-daily-${dailyDateKey}-${i + 1}`,
          managerName,
          country: preset.code,
          mode: 'DAILY',
          divisionReached,
          matchesWon,
          totalScore,
          verifiedHash: null,
          timestamp: dayStartUtcMs + offsetWithinUtcDayMs,
        },
      })
    );
  }

  return rivals;
}

function compareCareerEntries(a: LeaderboardEntry, b: LeaderboardEntry): number {
  // Ordenado por divisiones o temporadas superadas y desempate por Peligro total
  if (b.divisionReached !== a.divisionReached) {
    return b.divisionReached - a.divisionReached;
  }
  if (b.totalScore !== a.totalScore) {
    return b.totalScore - a.totalScore;
  }
  if (b.matchesWon !== a.matchesWon) {
    return b.matchesWon - a.matchesWon;
  }
  return a.timestamp - b.timestamp;
}

function compareDailyEntries(a: LeaderboardEntry, b: LeaderboardEntry): number {
  const scoreA = computeDailyCompositeScore({
    divisionsCleared: a.divisionsCleared,
    matchesWon: a.matchesWon,
    totalPeligro: a.totalScore,
  });
  const scoreB = computeDailyCompositeScore({
    divisionsCleared: b.divisionsCleared,
    matchesWon: b.matchesWon,
    totalPeligro: b.totalScore,
  });
  if (scoreB !== scoreA) return scoreB - scoreA;
  if (b.divisionReached !== a.divisionReached) return b.divisionReached - a.divisionReached;
  if (b.matchesWon !== a.matchesWon) return b.matchesWon - a.matchesWon;
  if (b.totalScore !== a.totalScore) return b.totalScore - a.totalScore;
  return a.timestamp - b.timestamp;
}

function filterAndRankEntries(params: {
  allEntries: LeaderboardEntry[];
  scope: RankingScope;
  countryCode: string | null;
  dailyDateKey: string;
  currentUserId: string;
}): LeaderboardEntry[] {
  const filtered = params.allEntries.filter((entry) => {
    if (params.scope === 'DAILY') {
      return (
        entry.mode === 'DAILY' &&
        getDailyDateKeyUtc(new Date(entry.timestamp)) === params.dailyDateKey
      );
    }
    // Solo temporada actual (muerte súbita): ignorar runs anteriores al corte
    if (entry.mode !== 'CAREER' || entry.timestamp < SUDDEN_DEATH_SEASON_START_MS) {
      return false;
    }
    if (params.scope === 'NACIONAL' && params.countryCode) {
      return entry.country.toUpperCase() === params.countryCode.toUpperCase();
    }
    return true;
  });

  const sorted = [...filtered].sort(
    params.scope === 'DAILY' ? compareDailyEntries : compareCareerEntries
  );

  return sorted.map((entry, idx) => ({
    ...entry,
    rank: idx + 1,
    isCurrentUser: entry.userId === params.currentUserId,
  }));
}

function buildRunRecordId(run: SubmittedRun): string {
  const hashPart = run.verifiedHash ? run.verifiedHash.slice(0, 12) : String(run.timestamp);
  return `run-${run.mode.toLowerCase()}-${run.userId.slice(0, 8)}-${hashPart}-${run.timestamp}`;
}

function migrateStoredRunItem(
  raw: unknown,
  fallbackUserId: string
): { run: SubmittedRun; migrated: boolean } | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;

  // Formato actual: { userId, managerName, country, mode, divisionReached, matchesWon, totalScore, verifiedHash, timestamp }
  if (
    typeof obj.userId === 'string' &&
    (obj.mode === 'DAILY' || obj.mode === 'CAREER') &&
    typeof obj.divisionReached === 'number' &&
    typeof obj.matchesWon === 'number' &&
    typeof obj.totalScore === 'number'
  ) {
    const timestamp = parseTimestampMs(obj.timestamp);
    return {
      migrated: typeof obj.timestamp !== 'number',
      run: {
        userId: obj.userId.trim() || fallbackUserId,
        managerName: sanitizeNickname(
          typeof obj.managerName === 'string' ? obj.managerName : undefined,
          DEFAULT_NICKNAME
        ),
        country: normalizeCountryCode(
          typeof obj.country === 'string' ? obj.country : undefined,
          DEFAULT_COUNTRY_CODE
        ),
        mode: obj.mode,
        divisionReached: Math.max(1, Math.round(obj.divisionReached)),
        matchesWon: Math.max(0, Math.round(obj.matchesWon)),
        totalScore: Math.round(Math.max(0, obj.totalScore) * 100) / 100,
        verifiedHash: typeof obj.verifiedHash === 'string' ? obj.verifiedHash : null,
        timestamp,
      },
    };
  }

  // Formato antiguo (v1 con region / guestId / nickname / countryCode / isDaily / totalPeligro / submittedAtIso)
  const hasLegacyShape =
    typeof obj.guestId === 'string' ||
    typeof obj.nickname === 'string' ||
    typeof obj.countryCode === 'string' ||
    typeof obj.isDaily === 'boolean' ||
    typeof obj.totalPeligro === 'number' ||
    'region' in obj;

  if (!hasLegacyShape) return null;

  const divisionReached = Number(obj.divisionReached);
  const matchesWon = Number(obj.matchesWon);
  const rawScore =
    typeof obj.totalPeligro === 'number' && Number.isFinite(obj.totalPeligro)
      ? obj.totalPeligro
      : typeof obj.score === 'number' && Number.isFinite(obj.score)
      ? obj.score
      : 0;

  if (!Number.isFinite(divisionReached) || !Number.isFinite(matchesWon)) {
    return null;
  }

  const userId =
    typeof obj.guestId === 'string' && UUID_V4_REGEX.test(obj.guestId)
      ? obj.guestId
      : fallbackUserId;

  return {
    migrated: true,
    run: {
      userId,
      managerName: sanitizeNickname(
        typeof obj.nickname === 'string' ? obj.nickname : undefined,
        DEFAULT_NICKNAME
      ),
      country: normalizeCountryCode(
        typeof obj.countryCode === 'string' ? obj.countryCode : undefined,
        DEFAULT_COUNTRY_CODE
      ),
      mode: obj.isDaily ? 'DAILY' : 'CAREER',
      divisionReached: Math.max(1, Math.round(divisionReached)),
      matchesWon: Math.max(0, Math.round(matchesWon)),
      totalScore: Math.round(Math.max(0, rawScore) * 100) / 100,
      verifiedHash:
        typeof obj.verificationHash === 'string' ? obj.verificationHash : null,
      timestamp: parseTimestampMs(obj.submittedAtIso),
    },
  };
}

export class LocalStorageBackend implements RogueFutBackend {
  private readonly storage: StorageAdapter;

  constructor(storage: StorageAdapter = getSafeStorage()) {
    this.storage = storage;
  }

  private readStoredProfile(): PlayerProfile | null {
    try {
      const raw = this.storage.getItem(BACKEND_PROFILE_STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as Record<string, unknown>;
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        return null;
      }

      const hadLegacyRegion = 'region' in parsed;
      const validGuestId =
        typeof parsed.guestId === 'string' && UUID_V4_REGEX.test(parsed.guestId);
      const guestId = validGuestId ? (parsed.guestId as string) : generateGuestUuid();
      const rawCountryCode =
        typeof parsed.countryCode === 'string' ? parsed.countryCode.trim().toUpperCase() : '';
      const countryCode = normalizeCountryCode(rawCountryCode, DEFAULT_COUNTRY_CODE);
      const nowIso = new Date().toISOString();
      const countryWasNormalized = rawCountryCode !== countryCode;

      const profile: PlayerProfile = {
        guestId,
        nickname: sanitizeNickname(
          typeof parsed.nickname === 'string' ? parsed.nickname : undefined,
          DEFAULT_NICKNAME
        ),
        countryCode,
        countryFlag:
          !countryWasNormalized &&
          typeof parsed.countryFlag === 'string' &&
          parsed.countryFlag.trim()
            ? parsed.countryFlag.trim()
            : countryCodeToFlagEmoji(countryCode),
        createdAtIso: typeof parsed.createdAtIso === 'string' ? parsed.createdAtIso : nowIso,
        updatedAtIso: typeof parsed.updatedAtIso === 'string' ? parsed.updatedAtIso : nowIso,
      };

      if (hadLegacyRegion || !validGuestId || countryWasNormalized) {
        this.writeStoredProfile(profile);
      }

      return profile;
    } catch {
      return null;
    }
  }

  private writeStoredProfile(profile: PlayerProfile): void {
    try {
      this.storage.setItem(BACKEND_PROFILE_STORAGE_KEY, JSON.stringify(profile));
    } catch {
      // Ignorar errores de cuota o almacenamiento restringido
    }
  }

  private readUserRuns(fallbackUserId: string): SubmittedRun[] {
    try {
      const raw = this.storage.getItem(BACKEND_RUNS_STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) {
        this.writeUserRuns([]);
        return [];
      }

      const cleaned: SubmittedRun[] = [];
      let needsRewrite = false;

      for (const item of parsed) {
        const result = migrateStoredRunItem(item, fallbackUserId);
        if (!result) {
          needsRewrite = true;
          continue;
        }
        if (result.migrated) {
          needsRewrite = true;
        }
        cleaned.push(result.run);
      }

      if (needsRewrite) {
        this.writeUserRuns(cleaned);
      }

      return cleaned;
    } catch {
      this.writeUserRuns([]);
      return [];
    }
  }

  private writeUserRuns(runs: SubmittedRun[]): void {
    try {
      this.storage.setItem(
        BACKEND_RUNS_STORAGE_KEY,
        JSON.stringify(runs.slice(0, MAX_STORED_USER_RUNS))
      );
    } catch {
      // Ignorar errores de cuota o almacenamiento restringido
    }
  }

  private buildCombinedPool(params: {
    profile: PlayerProfile;
    targetCountryCode: string | null;
    dailyDateKey: string;
  }): LeaderboardEntry[] {
    const userRuns = this.readUserRuns(params.profile.guestId).map((run) =>
      toLeaderboardEntry({
        run,
        id: buildRunRecordId(run),
        isCurrentUser: run.userId === params.profile.guestId,
        isSimulated: false,
      })
    );

    const careerSimulated = FICTIONAL_CAREER_SEEDS.map(buildSimulatedCareerEntry);
    const pool: LeaderboardEntry[] = [...userRuns, ...careerSimulated];
    const existingNames = new Set(pool.map((e) => e.managerName));

    const nationalCountry = params.targetCountryCode ?? params.profile.countryCode;
    const existingNationalCareer = careerSimulated.filter(
      (entry) => entry.country.toUpperCase() === nationalCountry.toUpperCase()
    );
    if (existingNationalCareer.length < 3) {
      pool.push(
        ...generateDeterministicNationalCareerRivals({
          countryCode: nationalCountry,
          neededCount: 3 - existingNationalCareer.length,
          existingNames,
        })
      );
    }

    pool.push(...generateDeterministicDailyRivals(params.dailyDateKey, existingNames));

    return pool;
  }

  async getProfile(): Promise<PlayerProfile> {
    const existing = this.readStoredProfile();
    if (existing) {
      return existing;
    }

    const nowIso = new Date().toISOString();
    const initial: PlayerProfile = {
      guestId: generateGuestUuid(),
      nickname: DEFAULT_NICKNAME,
      countryCode: DEFAULT_COUNTRY_CODE,
      countryFlag: countryCodeToFlagEmoji(DEFAULT_COUNTRY_CODE),
      createdAtIso: nowIso,
      updatedAtIso: nowIso,
    };
    this.writeStoredProfile(initial);
    return initial;
  }

  async saveProfile(input: UpdateProfileInput): Promise<PlayerProfile> {
    const current = await this.getProfile();
    const nextCountryCode =
      input.countryCode !== undefined
        ? normalizeCountryCode(input.countryCode, current.countryCode)
        : current.countryCode;

    const nextCountryFlag =
      input.countryFlag !== undefined && input.countryFlag.trim()
        ? input.countryFlag.trim()
        : input.countryCode !== undefined
        ? countryCodeToFlagEmoji(nextCountryCode)
        : current.countryFlag;

    const updated: PlayerProfile = {
      ...current,
      nickname:
        input.nickname !== undefined
          ? sanitizeNickname(input.nickname, current.nickname)
          : current.nickname,
      countryCode: nextCountryCode,
      countryFlag: nextCountryFlag,
      updatedAtIso: new Date().toISOString(),
    };

    this.writeStoredProfile(updated);

    // Mantener coherentes las runs previas del mismo invitado en rankings locales
    const existingRuns = this.readUserRuns(updated.guestId);
    if (existingRuns.length > 0) {
      const syncedRuns = existingRuns.map((run) =>
        run.userId === updated.guestId
          ? {
              ...run,
              managerName: updated.nickname,
              country: updated.countryCode,
            }
          : run
      );
      this.writeUserRuns(syncedRuns);
    }

    return updated;
  }

  async submitRun(run: SubmittedRun): Promise<SubmitRunResult> {
    const profile = await this.getProfile();
    const normalizedRun: SubmittedRun = {
      userId: run.userId && run.userId.trim() ? run.userId.trim() : profile.guestId,
      managerName: sanitizeNickname(run.managerName, profile.nickname),
      country: normalizeCountryCode(run.country, profile.countryCode),
      mode: run.mode === 'DAILY' ? 'DAILY' : 'CAREER',
      divisionReached: Math.max(1, Math.round(run.divisionReached || 1)),
      matchesWon: Math.max(0, Math.round(run.matchesWon || 0)),
      totalScore: Math.round(Math.max(0, run.totalScore || 0) * 100) / 100,
      verifiedHash: run.verifiedHash ?? null,
      timestamp: parseTimestampMs(run.timestamp),
    };

    const newEntry = toLeaderboardEntry({
      run: normalizedRun,
      id: buildRunRecordId(normalizedRun),
      isCurrentUser: normalizedRun.userId === profile.guestId,
      isSimulated: false,
    });

    const existingRuns = this.readUserRuns(profile.guestId);
    const deduped = existingRuns.filter((item) => buildRunRecordId(item) !== newEntry.id);
    const updatedRuns = [normalizedRun, ...deduped]
      .sort((a, b) => {
        if (b.divisionReached !== a.divisionReached) return b.divisionReached - a.divisionReached;
        if (b.totalScore !== a.totalScore) return b.totalScore - a.totalScore;
        if (b.matchesWon !== a.matchesWon) return b.matchesWon - a.matchesWon;
        return b.timestamp - a.timestamp;
      })
      .slice(0, MAX_STORED_USER_RUNS);
    this.writeUserRuns(updatedRuns);

    const dailyDateKey = getDailyDateKeyUtc(new Date(normalizedRun.timestamp));
    const combined = this.buildCombinedPool({
      profile,
      targetCountryCode: normalizedRun.country,
      dailyDateKey,
    });

    const findRank = (scope: RankingScope): number | null => {
      const ranked = filterAndRankEntries({
        allEntries: combined,
        scope,
        countryCode: scope === 'NACIONAL' ? normalizedRun.country : null,
        dailyDateKey,
        currentUserId: profile.guestId,
      });
      return ranked.find((e) => e.id === newEntry.id)?.rank ?? null;
    };

    const primaryRank =
      normalizedRun.mode === 'DAILY' ? findRank('DAILY') : findRank('MUNDIAL');

    return {
      accepted: true,
      entry: { ...newEntry, rank: primaryRank ?? 1 },
      profile,
      ranks: {
        DAILY: findRank('DAILY'),
        MUNDIAL: findRank('MUNDIAL'),
        NACIONAL: findRank('NACIONAL'),
      },
    };
  }

  async getRankings(query: RankingsQuery): Promise<RankingsResponse> {
    const profile = await this.getProfile();
    const dailyDateKey = query.dailyDateKey ?? getDailyDateKeyUtc();
    const limit = Math.max(1, Math.min(200, query.limit ?? DEFAULT_RANKINGS_LIMIT));

    const filterCountryCode =
      query.scope === 'NACIONAL'
        ? normalizeCountryCode(query.countryCode, profile.countryCode)
        : null;

    const combined = this.buildCombinedPool({
      profile,
      targetCountryCode: filterCountryCode,
      dailyDateKey,
    });

    const ranked = filterAndRankEntries({
      allEntries: combined,
      scope: query.scope,
      countryCode: filterCountryCode,
      dailyDateKey,
      currentUserId: profile.guestId,
    });

    const currentUserEntry =
      ranked.find((entry) => entry.userId === profile.guestId) ?? null;

    return {
      scope: query.scope,
      mode: query.scope === 'DAILY' ? 'DAILY' : 'CAREER',
      filterCountryCode,
      dailyDateKey: query.scope === 'DAILY' ? dailyDateKey : null,
      entries: ranked.slice(0, limit),
      currentUserEntry,
      totalParticipants: ranked.length,
      updatedAtIso: new Date().toISOString(),
    };
  }
}

// ============================================================================
// Implementación en Supabase (con respaldo automático en LocalStorageBackend)
// ============================================================================

interface SupabaseProfileRow {
  id: string;
  manager_name: string;
  country: string;
  created_at: string;
}

interface SupabaseRunRow {
  id: string;
  user_id: string;
  manager_name: string;
  country: string;
  mode: RunMode;
  division_reached: number;
  matches_won: number;
  total_score: number;
  verified_hash: string | null;
  daily_date: string | null;
  created_at: string;
}

function isUserGoogleLinked(user: User | null | undefined): boolean {
  if (!user) return false;
  if (Array.isArray(user.identities)) {
    if (user.identities.some((identity) => identity.provider === 'google')) {
      return true;
    }
  }
  const provider = user.app_metadata?.provider;
  const providers = user.app_metadata?.providers;
  if (provider === 'google') return true;
  if (Array.isArray(providers) && providers.includes('google')) return true;
  return false;
}

function createConfiguredSupabaseClient(): SupabaseClient | null {
  if (!isSupabaseConfigured()) {
    return null;
  }
  try {
    return createClient(SUPABASE_URL.trim(), SUPABASE_PUBLISHABLE_KEY.trim(), {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    });
  } catch {
    return null;
  }
}

export const supabaseClient: SupabaseClient | null = createConfiguredSupabaseClient();

export class SupabaseBackend implements RogueFutBackend {
  private readonly client: SupabaseClient | null;
  private readonly fallback: LocalStorageBackend;
  private pendingAuthPromise: Promise<User | null> | null = null;

  constructor(
    client: SupabaseClient | null = supabaseClient,
    fallback: LocalStorageBackend = new LocalStorageBackend()
  ) {
    this.client = client;
    this.fallback = fallback;
  }

  private async ensureUser(): Promise<User | null> {
    if (!this.client) return null;
    if (this.pendingAuthPromise) {
      return this.pendingAuthPromise;
    }

    this.pendingAuthPromise = (async () => {
      try {
        const { data: sessionData, error: sessionError } =
          await this.client!.auth.getSession();
        if (!sessionError && sessionData.session?.user) {
          return sessionData.session.user;
        }

        const { data: anonData, error: anonError } =
          await this.client!.auth.signInAnonymously();
        if (anonError || !anonData.user) {
          return null;
        }
        return anonData.user;
      } catch {
        return null;
      } finally {
        this.pendingAuthPromise = null;
      }
    })();

    return this.pendingAuthPromise;
  }

  private mapProfileRow(row: SupabaseProfileRow): PlayerProfile {
    const countryCode = normalizeCountryCode(row.country, DEFAULT_COUNTRY_CODE);
    return {
      guestId: row.id,
      nickname: sanitizeNickname(row.manager_name, DEFAULT_NICKNAME),
      countryCode,
      countryFlag: countryCodeToFlagEmoji(countryCode),
      createdAtIso: row.created_at || new Date().toISOString(),
      updatedAtIso: new Date().toISOString(),
    };
  }

  private mapRunRowToLeaderboardEntry(
    row: SupabaseRunRow,
    currentUserId: string | null
  ): LeaderboardEntry {
    const timestamp = parseTimestampMs(row.created_at);
    const entry = toLeaderboardEntry({
      id: row.id,
      isCurrentUser: Boolean(currentUserId && row.user_id === currentUserId),
      isSimulated: false,
      run: {
        userId: row.user_id,
        managerName: row.manager_name,
        country: row.country,
        mode: row.mode,
        divisionReached: row.division_reached,
        matchesWon: row.matches_won,
        totalScore: Number(row.total_score) || 0,
        verifiedHash: row.verified_hash,
        timestamp,
      },
    });

    if (row.mode === 'DAILY' && row.daily_date) {
      return {
        ...entry,
        dailyDateKey: row.daily_date,
      };
    }
    return entry;
  }

  private async ensureProfileForUser(user: User): Promise<PlayerProfile | null> {
    if (!this.client) return null;

    const { data: existing, error: selectError } = await this.client
      .from('profiles')
      .select('id, manager_name, country, created_at')
      .eq('id', user.id)
      .maybeSingle<SupabaseProfileRow>();

    if (selectError) {
      throw selectError;
    }

    if (existing) {
      return this.mapProfileRow(existing);
    }

    const localSeed = await this.fallback.getProfile();
    const initialName = sanitizeNickname(localSeed.nickname, DEFAULT_NICKNAME);
    const initialCountry = normalizeCountryCode(
      localSeed.countryCode,
      DEFAULT_COUNTRY_CODE
    );

    const { data: inserted, error: upsertError } = await this.client
      .from('profiles')
      .upsert(
        {
          id: user.id,
          manager_name: initialName,
          country: initialCountry,
        },
        { onConflict: 'id' }
      )
      .select('id, manager_name, country, created_at')
      .single<SupabaseProfileRow>();

    if (upsertError || !inserted) {
      throw upsertError ?? new Error('No se pudo inicializar el perfil en Supabase.');
    }

    return this.mapProfileRow(inserted);
  }

  async getProfile(): Promise<PlayerProfile> {
    if (!this.client) {
      return this.fallback.getProfile();
    }

    try {
      const user = await this.ensureUser();
      if (!user) {
        return this.fallback.getProfile();
      }
      const profile = await this.ensureProfileForUser(user);
      if (!profile) {
        return this.fallback.getProfile();
      }
      return profile;
    } catch {
      return this.fallback.getProfile();
    }
  }

  async saveProfile(input: UpdateProfileInput): Promise<PlayerProfile> {
    if (!this.client) {
      return this.fallback.saveProfile(input);
    }

    try {
      const user = await this.ensureUser();
      if (!user) {
        return this.fallback.saveProfile(input);
      }
      const current =
        (await this.ensureProfileForUser(user)) ?? (await this.fallback.getProfile());

      const nextNickname =
        input.nickname !== undefined
          ? sanitizeNickname(input.nickname, current.nickname)
          : current.nickname;
      const nextCountryCode =
        input.countryCode !== undefined
          ? normalizeCountryCode(input.countryCode, current.countryCode)
          : current.countryCode;

      const { data: savedRow, error: upsertError } = await this.client
        .from('profiles')
        .upsert(
          {
            id: user.id,
            manager_name: nextNickname,
            country: nextCountryCode,
          },
          { onConflict: 'id' }
        )
        .select('id, manager_name, country, created_at')
        .single<SupabaseProfileRow>();

      if (upsertError || !savedRow) {
        throw upsertError ?? new Error('No se pudo guardar el perfil en Supabase.');
      }

      // Mantener coherentes las runs previas del mismo usuario en los rankings
      await this.client
        .from('runs')
        .update({
          manager_name: nextNickname,
          country: nextCountryCode,
        })
        .eq('user_id', user.id);

      await this.fallback.saveProfile({
        nickname: nextNickname,
        countryCode: nextCountryCode,
        countryFlag: countryCodeToFlagEmoji(nextCountryCode),
      });

      return this.mapProfileRow(savedRow);
    } catch {
      return this.fallback.saveProfile(input);
    }
  }

  async submitRun(run: SubmittedRun): Promise<SubmitRunResult> {
    if (!this.client) {
      return this.fallback.submitRun(run);
    }

    // IMPORTANTE (anti-trampa):
    // En producción, verifyRun() (src/core/verification.ts) DEBE repetirse en el
    // servidor (por ejemplo, en una Supabase Edge Function con el log completo de
    // decisiones) antes de aceptar e insertar una run en la tabla `public.runs`.
    try {
      const user = await this.ensureUser();
      if (!user) {
        return this.fallback.submitRun(run);
      }

      const profile = await this.ensureProfileForUser(user);
      if (!profile) {
        return this.fallback.submitRun(run);
      }

      const mode: RunMode = run.mode === 'DAILY' ? 'DAILY' : 'CAREER';
      const timestamp = parseTimestampMs(run.timestamp);
      const dailyDate = mode === 'DAILY' ? getDailyDateKeyUtc(new Date(timestamp)) : null;
      const normalizedRun: SubmittedRun = {
        userId: user.id,
        managerName: sanitizeNickname(run.managerName, profile.nickname),
        country: normalizeCountryCode(run.country, profile.countryCode),
        mode,
        divisionReached: Math.max(1, Math.round(run.divisionReached || 1)),
        matchesWon: Math.max(0, Math.round(run.matchesWon || 0)),
        totalScore: Math.round(Math.max(0, run.totalScore || 0) * 100) / 100,
        verifiedHash: run.verifiedHash ?? null,
        timestamp,
      };

      const { data: insertedRow, error: insertError } = await this.client
        .from('runs')
        .insert({
          user_id: user.id,
          manager_name: normalizedRun.managerName,
          country: normalizedRun.country,
          mode: normalizedRun.mode,
          division_reached: normalizedRun.divisionReached,
          matches_won: normalizedRun.matchesWon,
          total_score: normalizedRun.totalScore,
          verified_hash: normalizedRun.verifiedHash,
          daily_date: dailyDate,
        })
        .select(
          'id, user_id, manager_name, country, mode, division_reached, matches_won, total_score, verified_hash, daily_date, created_at'
        )
        .single<SupabaseRunRow>();

      let accepted = true;
      let targetEntry: LeaderboardEntry;

      if (insertError) {
        // 23505 = índice único (una sola run DAILY por usuario y día)
        if (insertError.code === '23505' && mode === 'DAILY' && dailyDate) {
          accepted = false;
          const { data: existingDaily } = await this.client
            .from('runs')
            .select(
              'id, user_id, manager_name, country, mode, division_reached, matches_won, total_score, verified_hash, daily_date, created_at'
            )
            .eq('user_id', user.id)
            .eq('mode', 'DAILY')
            .eq('daily_date', dailyDate)
            .maybeSingle<SupabaseRunRow>();

          targetEntry = existingDaily
            ? this.mapRunRowToLeaderboardEntry(existingDaily, user.id)
            : toLeaderboardEntry({
                run: normalizedRun,
                id: buildRunRecordId(normalizedRun),
                isCurrentUser: true,
                isSimulated: false,
              });
        } else {
          throw insertError;
        }
      } else if (!insertedRow) {
        throw new Error('No se recibió la fila insertada desde Supabase.');
      } else {
        targetEntry = this.mapRunRowToLeaderboardEntry(insertedRow, user.id);
      }

      const [dailyRes, mundialRes, nacionalRes] = await Promise.all([
        mode === 'DAILY'
          ? this.getRankings({
              scope: 'DAILY',
              dailyDateKey: dailyDate ?? undefined,
              limit: 200,
            })
          : Promise.resolve(null),
        mode === 'CAREER'
          ? this.getRankings({ scope: 'MUNDIAL', limit: 200 })
          : Promise.resolve(null),
        mode === 'CAREER'
          ? this.getRankings({
              scope: 'NACIONAL',
              countryCode: normalizedRun.country,
              limit: 200,
            })
          : Promise.resolve(null),
      ]);

      const dailyRank =
        dailyRes?.entries.find((e) => e.id === targetEntry.id)?.rank ??
        dailyRes?.currentUserEntry?.rank ??
        null;
      const mundialRank =
        mundialRes?.entries.find((e) => e.id === targetEntry.id)?.rank ??
        mundialRes?.currentUserEntry?.rank ??
        null;
      const nacionalRank =
        nacionalRes?.entries.find((e) => e.id === targetEntry.id)?.rank ??
        nacionalRes?.currentUserEntry?.rank ??
        null;

      const primaryRank = mode === 'DAILY' ? dailyRank : mundialRank;

      return {
        accepted,
        entry: { ...targetEntry, rank: primaryRank ?? 1 },
        profile,
        ranks: {
          DAILY: dailyRank,
          MUNDIAL: mundialRank,
          NACIONAL: nacionalRank,
        },
      };
    } catch {
      return this.fallback.submitRun(run);
    }
  }

  async getRankings(query: RankingsQuery): Promise<RankingsResponse> {
    if (!this.client) {
      return this.fallback.getRankings(query);
    }

    try {
      const dailyDateKey = query.dailyDateKey ?? getDailyDateKeyUtc();
      const limit = Math.max(1, Math.min(200, query.limit ?? DEFAULT_RANKINGS_LIMIT));

      const user = await this.ensureUser();
      const currentUserId = user?.id ?? null;

      let fallbackCountry = DEFAULT_COUNTRY_CODE;
      if (user) {
        try {
          const profile = await this.ensureProfileForUser(user);
          if (profile) fallbackCountry = profile.countryCode;
        } catch {
          // Mantener país por defecto si falla la consulta de perfil
        }
      } else {
        const localProfile = await this.fallback.getProfile();
        fallbackCountry = localProfile.countryCode;
      }

      const filterCountryCode =
        query.scope === 'NACIONAL'
          ? normalizeCountryCode(query.countryCode, fallbackCountry)
          : null;

      let dbQuery = this.client
        .from('runs')
        .select(
          'id, user_id, manager_name, country, mode, division_reached, matches_won, total_score, verified_hash, daily_date, created_at',
          { count: 'exact' }
        );

      if (query.scope === 'DAILY') {
        dbQuery = dbQuery
          .eq('mode', 'DAILY')
          .eq('daily_date', dailyDateKey)
          .order('division_reached', { ascending: false })
          .order('matches_won', { ascending: false })
          .order('total_score', { ascending: false })
          .order('created_at', { ascending: true })
          .limit(Math.max(limit, 200));
      } else {
        // TODO: Sustituir .gte('created_at', SUDDEN_DEATH_SEASON_START_ISO) por un filtro
        // de columna `rules_version` cuando se actualice el esquema de Supabase.
        dbQuery = dbQuery
          .eq('mode', 'CAREER')
          .gte('created_at', SUDDEN_DEATH_SEASON_START_ISO);
        if (query.scope === 'NACIONAL' && filterCountryCode) {
          dbQuery = dbQuery.eq('country', filterCountryCode);
        }
        dbQuery = dbQuery
          .order('division_reached', { ascending: false })
          .order('total_score', { ascending: false })
          .order('matches_won', { ascending: false })
          .order('created_at', { ascending: true })
          .limit(Math.max(limit, 200));
      }

      const { data: rows, error, count } = await dbQuery;
      if (error || !rows) {
        throw error ?? new Error('No se pudieron consultar los rankings.');
      }

      const mapped = (rows as SupabaseRunRow[]).map((row) =>
        this.mapRunRowToLeaderboardEntry(row, currentUserId)
      );

      const sorted = [...mapped].sort(
        query.scope === 'DAILY' ? compareDailyEntries : compareCareerEntries
      );

      const ranked: LeaderboardEntry[] = sorted.map((entry, idx) => ({
        ...entry,
        rank: idx + 1,
      }));

      let currentUserEntry: LeaderboardEntry | null = currentUserId
        ? ranked.find((entry) => entry.userId === currentUserId) ?? null
        : null;

      // Si el usuario tiene una marca fuera del bloque obtenido, consultarla directamente
      if (currentUserId && !currentUserEntry && (count ?? ranked.length) > ranked.length) {
        let userQuery = this.client
          .from('runs')
          .select(
            'id, user_id, manager_name, country, mode, division_reached, matches_won, total_score, verified_hash, daily_date, created_at'
          )
          .eq('user_id', currentUserId);

        if (query.scope === 'DAILY') {
          userQuery = userQuery
            .eq('mode', 'DAILY')
            .eq('daily_date', dailyDateKey)
            .order('division_reached', { ascending: false })
            .order('matches_won', { ascending: false })
            .order('total_score', { ascending: false })
            .limit(1);
        } else {
          userQuery = userQuery
            .eq('mode', 'CAREER')
            .gte('created_at', SUDDEN_DEATH_SEASON_START_ISO);
          if (query.scope === 'NACIONAL' && filterCountryCode) {
            userQuery = userQuery.eq('country', filterCountryCode);
          }
          userQuery = userQuery
            .order('division_reached', { ascending: false })
            .order('total_score', { ascending: false })
            .order('matches_won', { ascending: false })
            .limit(1);
        }

        const { data: userRow } = await userQuery.maybeSingle<SupabaseRunRow>();
        if (userRow) {
          currentUserEntry = {
            ...this.mapRunRowToLeaderboardEntry(userRow, currentUserId),
            rank: ranked.length + 1,
          };
        }
      }

      return {
        scope: query.scope,
        mode: query.scope === 'DAILY' ? 'DAILY' : 'CAREER',
        filterCountryCode,
        dailyDateKey: query.scope === 'DAILY' ? dailyDateKey : null,
        entries: ranked.slice(0, limit),
        currentUserEntry,
        totalParticipants: count ?? ranked.length,
        updatedAtIso: new Date().toISOString(),
      };
    } catch {
      return this.fallback.getRankings(query);
    }
  }

  async getAuthStatus(): Promise<AuthAccountStatus> {
    if (!this.client) {
      return {
        hasSupabaseClient: false,
        isAuthenticated: false,
        isAnonymous: true,
        isGoogleLinked: false,
        userId: null,
        email: null,
      };
    }

    try {
      const user = await this.ensureUser();
      if (!user) {
        return {
          hasSupabaseClient: true,
          isAuthenticated: false,
          isAnonymous: true,
          isGoogleLinked: false,
          userId: null,
          email: null,
        };
      }

      return {
        hasSupabaseClient: true,
        isAuthenticated: true,
        isAnonymous: Boolean(user.is_anonymous),
        isGoogleLinked: isUserGoogleLinked(user),
        userId: user.id,
        email: user.email ?? null,
      };
    } catch {
      return {
        hasSupabaseClient: true,
        isAuthenticated: false,
        isAnonymous: true,
        isGoogleLinked: false,
        userId: null,
        email: null,
      };
    }
  }

  async linkWithGoogle(): Promise<GoogleLinkResult> {
    if (!this.client) {
      return {
        ok: false,
        message: 'Supabase no está configurado en este entorno.',
      };
    }

    try {
      const user = await this.ensureUser();
      if (user && isUserGoogleLinked(user)) {
        return {
          ok: true,
          alreadyLinked: true,
          message: 'Tu cuenta ya está vinculada con Google.',
        };
      }

      const redirectTo =
        typeof window !== 'undefined' ? window.location.origin : undefined;

      // Si existe sesión anónima, priorizamos linkIdentity para conservar el mismo
      // auth.uid() y mantener todas las runs y el perfil del invitado.
      if (user) {
        const { error: linkError } = await this.client.auth.linkIdentity({
          provider: 'google',
          options: redirectTo ? { redirectTo } : undefined,
        });

        if (!linkError) {
          return {
            ok: true,
            message: 'Redirigiendo a Google para vincular tu cuenta...',
          };
        }

        // Si linkIdentity no está habilitado o la identidad ya existe en otra cuenta,
        // recurrimos a signInWithOAuth para completar el acceso con Google.
        const { error: oauthError } = await this.client.auth.signInWithOAuth({
          provider: 'google',
          options: redirectTo ? { redirectTo } : undefined,
        });

        if (oauthError) {
          return {
            ok: false,
            message: 'No se pudo iniciar la vinculación con Google.',
          };
        }

        return {
          ok: true,
          message: 'Redirigiendo a Google...',
        };
      }

      const { error: oauthError } = await this.client.auth.signInWithOAuth({
        provider: 'google',
        options: redirectTo ? { redirectTo } : undefined,
      });

      if (oauthError) {
        return {
          ok: false,
          message: 'No se pudo conectar con Google Auth.',
        };
      }

      return {
        ok: true,
        message: 'Redirigiendo a Google...',
      };
    } catch {
      return {
        ok: false,
        message: 'Error de red al intentar vincular con Google.',
      };
    }
  }
}

const localFallbackBackend = new LocalStorageBackend();
const supabaseBackendInstance = supabaseClient
  ? new SupabaseBackend(supabaseClient, localFallbackBackend)
  : null;

export function hasSupabaseClient(): boolean {
  return Boolean(supabaseBackendInstance);
}

export async function getAuthStatus(): Promise<AuthAccountStatus> {
  if (!supabaseBackendInstance) {
    return {
      hasSupabaseClient: false,
      isAuthenticated: false,
      isAnonymous: true,
      isGoogleLinked: false,
      userId: null,
      email: null,
    };
  }
  return supabaseBackendInstance.getAuthStatus();
}

export async function linkAccountWithGoogle(): Promise<GoogleLinkResult> {
  if (!supabaseBackendInstance) {
    return {
      ok: false,
      message: 'Disponible al configurar la cuenta con las claves de Supabase.',
    };
  }
  return supabaseBackendInstance.linkWithGoogle();
}

export const backend: RogueFutBackend =
  supabaseBackendInstance ?? localFallbackBackend;
