import { createClient, SupabaseClient, User } from '@supabase/supabase-js';
import {
  computeDailyCompositeScore,
  getDailyDateKeyUtc,
  getUtcDateDayDiff,
  isValidUtcDateKey,
  resolveEffectiveDailyStreak,
  selectDailyMutatorForDate,
} from '../core/daily';
import { getDivisionInfo } from '../core/formulas';
import { RogueFutRng } from '../core/rng';
import {
  AccionJugador,
  DailyModifierId,
  RunClientSummary,
  RunState,
  VerificationResult,
} from '../core/types';
import {
  CareerServerErrorCode,
  CONTENT_VERSION,
  DailyServerErrorCode,
  RULES_VERSION,
  verifyCareerRunServer,
  verifyDailyRunServer,
} from '../core/verification';
import { loadDailyStreakState } from './dailyStreak';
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

/**
 * Material de re-simulación que viaja con una run DAILY. El servidor (Edge Function
 * verify-daily-run) lo rejuega; nunca confía en el resumen ni en el mutador del cliente.
 */
export interface DailyReplaySubmission {
  semilla: string;
  versionContenido: string;
  versionReglas: string;
  versionCatalogo: number;
  /** Mutador declarado por el cliente: solo sirve para detectar falsificaciones. */
  modificadorId: string | null;
  decisiones: AccionJugador[];
  resumenCliente?: RunClientSummary;
}

/**
 * Material de re-simulación que viaja con una run CAREER. El servidor (Edge Function
 * verify-career-run) lo rejuega; nunca confía en el resumen del cliente.
 */
export interface CareerReplaySubmission {
  semilla: string;
  versionContenido: string;
  versionReglas: string;
  decisiones: AccionJugador[];
  resumenCliente?: RunClientSummary;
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
  /** Solo para mode === 'DAILY'. No se persiste en el respaldo local. */
  dailyReplay?: DailyReplaySubmission;
  /** Solo para mode === 'CAREER'. No se persiste en el respaldo local. */
  careerReplay?: CareerReplaySubmission;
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
  /** True cuando Supabase falló/estaba sin conexión y se devolvió el respaldo local */
  isOfflineFallback?: boolean;
  /** Código de error estructurado para localización en UI */
  errorCode?: 'OFFLINE_FALLBACK' | 'LOAD_ERROR' | null;
  /** Mensaje técnico/informativo opcional si ocurrió un fallo de red */
  errorMessage?: string | null;
}

export type SubmitRunStatus =
  | 'NEW_PERSONAL_BEST'
  | 'NOT_PERSONAL_BEST'
  | 'CAREER_REJECTED'
  | 'DAILY_ACCEPTED'
  | 'DAILY_ALREADY_PLAYED'
  | 'DAILY_REJECTED';

/** Códigos de rechazo de una run diaria (p. ej. DAILY_DATE_EXPIRED si termina pasada la medianoche UTC). */
export type DailySubmitErrorCode = DailyServerErrorCode | 'REPLAY_MISSING';

/** Códigos de rechazo de una run de Carrera en servidor. */
export type CareerSubmitErrorCode = CareerServerErrorCode | 'REPLAY_MISSING';

export type SubmitRunErrorCode = DailySubmitErrorCode | CareerSubmitErrorCode;

export interface SubmitRunResult {
  accepted: boolean;
  isPersonalBest: boolean;
  status: SubmitRunStatus;
  /** Presente cuando status === 'DAILY_REJECTED' o 'CAREER_REJECTED' */
  errorCode?: SubmitRunErrorCode;
  message: string;
  entry: LeaderboardEntry;
  profile: PlayerProfile;
  ranks: Record<RankingScope, number | null>;
  /** True cuando Supabase falló/estaba sin conexión y se usó respaldo local */
  isOfflineFallback?: boolean;
  /** Mensaje técnico/informativo si ocurrió un fallo de red o servidor */
  errorMessage?: string | null;
}

export const DAILY_COMMUNITY_MIN_SAMPLE = 30;

export interface DailyMatchDeathBucket {
  /** Número de partido donde terminó la run (1..15, o 16 para Modo Infinito 16+) */
  match: number;
  /** Porcentaje de runs verificadas que cayeron en ese partido */
  pct: number;
}

export type DailyCommunityStatsSource =
  | 'community'
  | 'insufficient_sample'
  | 'local_simulated';

export interface DailyCommunityStats {
  dailyDateKey: string;
  source: DailyCommunityStatsSource;
  verifiedRuns: number;
  minSampleSize: number;
  /** Porcentaje que alcanzó al menos el primer Jefe (Partido 3) */
  reachedBossPct: number | null;
  /** Porcentaje que alcanzó el Jefe Final Continental (Partido 15) */
  reachedFinalBossPct: number | null;
  deathByMatch: DailyMatchDeathBucket[];
}

export interface PublicManagerCareerSummary {
  bestScore: number;
  maxDivision: number;
  maxMatchesWon: number;
  totalRuns: number;
}

export interface PublicManagerDailySummary {
  bestScore: number;
  bestMatchesWon: number;
  bestDivisionReached: number;
  totalPlayed: number;
  currentStreak: number;
  bestStreak: number;
}

export interface PublicManagerDailyHistoryItem {
  dailyDate: string;
  mutatorId: DailyModifierId | string | null;
  matchesWon: number;
  divisionReached: number;
  totalScore: number;
}

export interface PublicManagerProfile {
  userId: string;
  managerName: string;
  country: string;
  countryFlag: string;
  career: PublicManagerCareerSummary;
  daily: PublicManagerDailySummary;
  recentDaily: PublicManagerDailyHistoryItem[];
  isCurrentUser: boolean;
}

export interface RogueFutBackend {
  getProfile(): Promise<PlayerProfile>;
  saveProfile(input: UpdateProfileInput): Promise<PlayerProfile>;
  submitRun(run: SubmittedRun): Promise<SubmitRunResult>;
  getRankings(query: RankingsQuery): Promise<RankingsResponse>;
  getDailyCommunityStats(dailyDateKey?: string): Promise<DailyCommunityStats>;
  getPublicManagerProfile(userId: string): Promise<PublicManagerProfile | null>;
  getDailyDateKeyUtc(): Promise<string>;
  getServerClockOffsetMs(): Promise<number>;
}

export interface AuthAccountStatus {
  hasSupabaseClient: boolean;
  isAuthenticated: boolean;
  isAnonymous: boolean;
  isGoogleLinked: boolean;
  userId: string | null;
  email: string | null;
}

export type GoogleLinkResultCode =
  | 'SUPABASE_NOT_CONFIGURED'
  | 'ALREADY_LINKED'
  | 'REDIRECTING_LINK'
  | 'REQUIRES_OAUTH_SWITCH_CONFIRMATION'
  | 'OAUTH_CONNECT_ERROR'
  | 'REDIRECTING_OAUTH'
  | 'NETWORK_ERROR';

export interface GoogleLinkResult {
  ok: boolean;
  code: GoogleLinkResultCode;
  message: string;
  alreadyLinked?: boolean;
  requiresOAuthSwitchConfirmation?: boolean;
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

export function clearLocalBackendRuns(): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.removeItem(BACKEND_RUNS_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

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
const UUID_ANY_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function computeStreaksFromDateKeys(
  dateKeys: readonly string[],
  todayUtc: string
): { currentStreak: number; bestStreak: number } {
  const uniqueSorted = Array.from(
    new Set(dateKeys.filter((d) => isValidUtcDateKey(d)))
  ).sort();
  if (uniqueSorted.length === 0) {
    return { currentStreak: 0, bestStreak: 0 };
  }

  let bestStreak = 1;
  let running = 1;
  for (let i = 1; i < uniqueSorted.length; i++) {
    const diff = getUtcDateDayDiff(uniqueSorted[i - 1], uniqueSorted[i]);
    if (diff === 1) {
      running += 1;
      if (running > bestStreak) {
        bestStreak = running;
      }
    } else {
      running = 1;
    }
  }

  const lastDate = uniqueSorted[uniqueSorted.length - 1];
  const diffToToday = getUtcDateDayDiff(lastDate, todayUtc);
  const currentStreak = diffToToday >= 0 && diffToToday <= 1 ? running : 0;

  return { currentStreak, bestStreak };
}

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
  profile?: Pick<PlayerProfile, 'guestId' | 'nickname' | 'countryCode'> | null,
  decisiones?: readonly AccionJugador[] | null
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
    ...(run.isDailyChallenge && decisiones
      ? {
          dailyReplay: {
            semilla: run.runSeed,
            versionContenido: CONTENT_VERSION,
            versionReglas: RULES_VERSION,
            versionCatalogo: run.dailyChallenge?.catalogVersion ?? 0,
            modificadorId: run.dailyChallenge?.modifierId ?? null,
            decisiones: [...decisiones],
            resumenCliente: {
              partidosGanados: run.matchesWon,
              divisionesSuperadas: run.divisionsCleared ?? 0,
              peligroAcumulado: Math.round((run.totalPeligro ?? 0) * 100) / 100,
              golesTotales: run.totalGoalsScored,
              faseFinal: run.phase,
            },
          } satisfies DailyReplaySubmission,
        }
      : {}),
    ...(!run.isDailyChallenge && decisiones
      ? {
          careerReplay: {
            semilla: run.runSeed,
            versionContenido: CONTENT_VERSION,
            versionReglas: RULES_VERSION,
            decisiones: [...decisiones],
            resumenCliente: {
              partidosGanados: run.matchesWon,
              divisionesSuperadas: run.divisionsCleared ?? 0,
              peligroAcumulado: Math.round((run.totalPeligro ?? 0) * 100) / 100,
              golesTotales: run.totalGoalsScored,
              faseFinal: run.phase,
            },
          } satisfies CareerReplaySubmission,
        }
      : {}),
  };
}

/** Construye la respuesta de rechazo de una run diaria (sin escribir nada). */
function buildRejectedDailyResult(params: {
  run: SubmittedRun;
  profile: PlayerProfile;
  errorCode: DailySubmitErrorCode;
  message: string;
}): SubmitRunResult {
  return {
    accepted: false,
    isPersonalBest: false,
    status: 'DAILY_REJECTED',
    errorCode: params.errorCode,
    message: params.message,
    entry: toLeaderboardEntry({
      run: params.run,
      id: `rejected-daily-${params.errorCode}`,
      isCurrentUser: true,
      isSimulated: false,
    }),
    profile: params.profile,
    ranks: { DAILY: null, MUNDIAL: null, NACIONAL: null },
  };
}

/** Construye la respuesta de rechazo de una run de Carrera (sin escribir nada). */
function buildRejectedCareerResult(params: {
  run: SubmittedRun;
  profile: PlayerProfile;
  errorCode: CareerSubmitErrorCode;
  message: string;
}): SubmitRunResult {
  return {
    accepted: false,
    isPersonalBest: false,
    status: 'CAREER_REJECTED',
    errorCode: params.errorCode,
    message: params.message,
    entry: toLeaderboardEntry({
      run: params.run,
      id: `rejected-career-${params.errorCode}`,
      isCurrentUser: true,
      isSimulated: false,
    }),
    profile: params.profile,
    ranks: { DAILY: null, MUNDIAL: null, NACIONAL: null },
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
    const prevMatchesWon =
      divisionsCleared === 0 ? 0 : 3 + (divisionsCleared - 1) * 4;
    const maxExtraMatches = divisionsCleared === 0 ? 2 : 3;
    const matchesWon = Math.max(1, prevMatchesWon + rng.nextInt(0, maxExtraMatches));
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

export type CareerComparableRun = Pick<
  SubmittedRun,
  'divisionReached' | 'totalScore' | 'matchesWon' | 'timestamp'
>;

/**
 * Devuelve true únicamente si `candidate` supera estrictamente a `existing`
 * según el criterio oficial de Carrera:
 *   1. Mayor divisionReached
 *   2. Mayor totalScore
 *   3. Mayor matchesWon
 *   4. Mayor antigüedad (menor timestamp) en caso de empate exacto
 */
export function isBetterCareerRun(
  candidate: CareerComparableRun,
  existing: CareerComparableRun
): boolean {
  if (candidate.divisionReached !== existing.divisionReached) {
    return candidate.divisionReached > existing.divisionReached;
  }
  if (candidate.totalScore !== existing.totalScore) {
    return candidate.totalScore > existing.totalScore;
  }
  if (candidate.matchesWon !== existing.matchesWon) {
    return candidate.matchesWon > existing.matchesWon;
  }
  return candidate.timestamp < existing.timestamp;
}

export function compareCareerEntries(a: LeaderboardEntry, b: LeaderboardEntry): number {
  // Ordenado por divisiones o temporadas superadas y desempate por Peligro total, victorias y antigüedad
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

export function compareDailyEntries(a: LeaderboardEntry, b: LeaderboardEntry): number {
  if (b.divisionReached !== a.divisionReached) return b.divisionReached - a.divisionReached;
  if (b.matchesWon !== a.matchesWon) return b.matchesWon - a.matchesWon;
  if (b.totalScore !== a.totalScore) return b.totalScore - a.totalScore;
  return a.timestamp - b.timestamp;
}

/**
 * Garantiza una única entrada por jugador (userId) en el ámbito consultado,
 * conservando siempre su mejor run según el comparador correspondiente.
 */
export function deduplicateBestEntriesByUser(
  entries: readonly LeaderboardEntry[],
  scope: RankingScope
): LeaderboardEntry[] {
  const comparator = scope === 'DAILY' ? compareDailyEntries : compareCareerEntries;
  const bestByKey = new Map<string, LeaderboardEntry>();

  for (const entry of entries) {
    const key =
      scope === 'DAILY'
        ? `${entry.userId}::${entry.dailyDateKey ?? getDailyDateKeyUtc(new Date(entry.timestamp))}`
        : entry.userId;
    const prev = bestByKey.get(key);
    if (!prev || comparator(entry, prev) < 0) {
      bestByKey.set(key, entry);
    }
  }

  return Array.from(bestByKey.values());
}

export function filterAndRankEntries(params: {
  allEntries: readonly LeaderboardEntry[];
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

  const uniqueByPlayer = deduplicateBestEntriesByUser(filtered, params.scope);
  const sorted = [...uniqueByPlayer].sort(
    params.scope === 'DAILY' ? compareDailyEntries : compareCareerEntries
  );

  return sorted.map((entry, idx) => ({
    ...entry,
    rank: idx + 1,
    isCurrentUser: entry.userId === params.currentUserId,
  }));
}

/**
 * Calcula la tabla limitada, la entrada exacta del jugador actual (aunque quede
 * fuera del límite) y el total exacto de jugadores únicos.
 */
export function computeExactRankFromPool(params: {
  allEntries: readonly LeaderboardEntry[];
  scope: RankingScope;
  countryCode: string | null;
  dailyDateKey: string;
  currentUserId: string;
  limit: number;
}): {
  entries: LeaderboardEntry[];
  currentUserEntry: LeaderboardEntry | null;
  totalParticipants: number;
} {
  const ranked = filterAndRankEntries({
    allEntries: params.allEntries,
    scope: params.scope,
    countryCode: params.countryCode,
    dailyDateKey: params.dailyDateKey,
    currentUserId: params.currentUserId,
  });

  const currentUserEntry =
    ranked.find((entry) => entry.userId === params.currentUserId) ?? null;

  return {
    entries: ranked.slice(0, Math.max(1, params.limit)),
    currentUserEntry,
    totalParticipants: ranked.length,
  };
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

  private deduplicateStoredRuns(runs: readonly SubmittedRun[]): {
    runs: SubmittedRun[];
    changed: boolean;
  } {
    const careerByUser = new Map<string, SubmittedRun>();
    const dailyByUserDay = new Map<string, SubmittedRun>();
    let changed = false;

    for (const run of runs) {
      if (run.mode === 'DAILY') {
        const key = `${run.userId}::${getDailyDateKeyUtc(new Date(run.timestamp))}`;
        const prev = dailyByUserDay.get(key);
        if (!prev) {
          dailyByUserDay.set(key, run);
        } else {
          changed = true;
          // Conserva la más antigua o la mejor si empatan
          if (run.timestamp < prev.timestamp) {
            dailyByUserDay.set(key, run);
          }
        }
      } else {
        const prev = careerByUser.get(run.userId);
        if (!prev) {
          careerByUser.set(run.userId, run);
        } else {
          changed = true;
          const prevCurrentSeason = prev.timestamp >= SUDDEN_DEATH_SEASON_START_MS;
          const runCurrentSeason = run.timestamp >= SUDDEN_DEATH_SEASON_START_MS;
          if (runCurrentSeason && !prevCurrentSeason) {
            careerByUser.set(run.userId, run);
          } else if (runCurrentSeason === prevCurrentSeason && isBetterCareerRun(run, prev)) {
            careerByUser.set(run.userId, run);
          }
        }
      }
    }

    const merged = [...careerByUser.values(), ...dailyByUserDay.values()].sort((a, b) => {
      if (b.divisionReached !== a.divisionReached) return b.divisionReached - a.divisionReached;
      if (b.totalScore !== a.totalScore) return b.totalScore - a.totalScore;
      if (b.matchesWon !== a.matchesWon) return b.matchesWon - a.matchesWon;
      return a.timestamp - b.timestamp;
    });

    if (merged.length !== runs.length) {
      changed = true;
    }

    return {
      runs: merged.slice(0, MAX_STORED_USER_RUNS),
      changed,
    };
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

      const deduped = this.deduplicateStoredRuns(cleaned);
      if (needsRewrite || deduped.changed) {
        this.writeUserRuns(deduped.runs);
      }

      return deduped.runs;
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

  /**
   * Sincroniza la mejor marca vigente del usuario desde Supabase en el almacén
   * local para que siga disponible si se consultan rankings sin conexión.
   */
  async syncRemoteBestRun(remoteEntry: LeaderboardEntry): Promise<void> {
    const profile = await this.getProfile();
    const mirrored: SubmittedRun = {
      userId: profile.guestId,
      managerName: remoteEntry.managerName,
      country: normalizeCountryCode(remoteEntry.country, profile.countryCode),
      mode: remoteEntry.mode,
      divisionReached: remoteEntry.divisionReached,
      matchesWon: remoteEntry.matchesWon,
      totalScore: remoteEntry.totalScore,
      verifiedHash: remoteEntry.verifiedHash,
      timestamp: remoteEntry.timestamp,
    };

    const existingRuns = this.readUserRuns(profile.guestId);
    if (mirrored.mode === 'CAREER') {
      const others = existingRuns.filter(
        (r) => !(r.mode === 'CAREER' && r.userId === profile.guestId)
      );
      this.writeUserRuns([mirrored, ...others]);
    } else {
      const dateKey =
        remoteEntry.dailyDateKey ?? getDailyDateKeyUtc(new Date(mirrored.timestamp));
      const others = existingRuns.filter(
        (r) =>
          !(
            r.mode === 'DAILY' &&
            r.userId === profile.guestId &&
            getDailyDateKeyUtc(new Date(r.timestamp)) === dateKey
          )
      );
      this.writeUserRuns([mirrored, ...others]);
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

    // Modo simulado local: misma verificación autoritativa que la Edge Function,
    // usando el reloj del dispositivo como "hora del servidor".
    if (normalizedRun.mode === 'DAILY') {
      if (!run.dailyReplay) {
        return buildRejectedDailyResult({
          run: normalizedRun,
          profile,
          errorCode: 'REPLAY_MISSING',
          message: 'Falta el registro de decisiones de la run diaria.',
        });
      }
      const localCheck = verifyDailyRunServer(run.dailyReplay, new Date());
      if (!localCheck.ok) {
        return buildRejectedDailyResult({
          run: normalizedRun,
          profile,
          errorCode: localCheck.errorCode ?? 'REPLAY_INVALID',
          message: localCheck.message ?? 'Run diaria rechazada.',
        });
      }
      const verified = localCheck.verification!;
      normalizedRun.divisionReached = Math.max(
        1,
        Math.round(verified.resumenVerificado.divisionesSuperadas) + 1
      );
      normalizedRun.matchesWon = Math.max(
        0,
        Math.round(verified.resumenVerificado.partidosGanados)
      );
      normalizedRun.totalScore =
        Math.round(Math.max(0, verified.resumenVerificado.peligroAcumulado) * 100) / 100;
      normalizedRun.verifiedHash = verified.hashCriptografico;
    } else if (run.careerReplay) {
      const localCheck = verifyCareerRunServer(run.careerReplay);
      if (!localCheck.ok) {
        return buildRejectedCareerResult({
          run: normalizedRun,
          profile,
          errorCode: localCheck.errorCode ?? 'REPLAY_INVALID',
          message: localCheck.message ?? 'Run de Carrera rechazada.',
        });
      }
      const verified = localCheck.verification!;
      normalizedRun.divisionReached = Math.max(
        1,
        Math.round(verified.finalRunState?.division ?? 1),
        Math.round(verified.resumenVerificado.divisionesSuperadas) + 1
      );
      normalizedRun.matchesWon = Math.max(
        0,
        Math.round(verified.resumenVerificado.partidosGanados)
      );
      normalizedRun.totalScore =
        Math.round(Math.max(0, verified.resumenVerificado.peligroAcumulado) * 100) / 100;
      normalizedRun.verifiedHash = verified.hashCriptografico;
    }

    const existingRuns = this.readUserRuns(profile.guestId);
    const dailyDateKey = getDailyDateKeyUtc(new Date(normalizedRun.timestamp));

    let accepted = true;
    let isPersonalBest = true;
    let status: SubmitRunStatus =
      normalizedRun.mode === 'DAILY' ? 'DAILY_ACCEPTED' : 'NEW_PERSONAL_BEST';
    let message =
      normalizedRun.mode === 'DAILY'
        ? '¡Marca diaria registrada!'
        : '¡Nuevo récord personal!';
    let winningRun: SubmittedRun = normalizedRun;

    if (normalizedRun.mode === 'DAILY') {
      const existingDaily = existingRuns.find(
        (r) =>
          r.mode === 'DAILY' &&
          r.userId === normalizedRun.userId &&
          getDailyDateKeyUtc(new Date(r.timestamp)) === dailyDateKey
      );
      if (existingDaily) {
        accepted = false;
        isPersonalBest = false;
        status = 'DAILY_ALREADY_PLAYED';
        message = 'Ya existe una marca para hoy';
        winningRun = existingDaily;
      } else {
        const updatedRuns = [normalizedRun, ...existingRuns].slice(0, MAX_STORED_USER_RUNS);
        this.writeUserRuns(updatedRuns);
      }
    } else {
      const existingCareer = existingRuns.find(
        (r) => r.mode === 'CAREER' && r.userId === normalizedRun.userId
      );

      const shouldReplace =
        !existingCareer ||
        (existingCareer.timestamp < SUDDEN_DEATH_SEASON_START_MS &&
          normalizedRun.timestamp >= SUDDEN_DEATH_SEASON_START_MS) ||
        isBetterCareerRun(normalizedRun, existingCareer);

      if (shouldReplace) {
        const remainingRuns = existingRuns.filter(
          (r) => !(r.mode === 'CAREER' && r.userId === normalizedRun.userId)
        );
        const updatedRuns = [normalizedRun, ...remainingRuns].slice(0, MAX_STORED_USER_RUNS);
        this.writeUserRuns(updatedRuns);
        accepted = true;
        isPersonalBest = true;
        status = 'NEW_PERSONAL_BEST';
        message = '¡Nuevo récord personal!';
        winningRun = normalizedRun;
      } else {
        accepted = false;
        isPersonalBest = false;
        status = 'NOT_PERSONAL_BEST';
        message = 'No supera tu mejor run';
        winningRun = existingCareer;
      }
    }

    const targetEntry = toLeaderboardEntry({
      run: winningRun,
      id: buildRunRecordId(winningRun),
      isCurrentUser: winningRun.userId === profile.guestId,
      isSimulated: false,
    });

    const combined = this.buildCombinedPool({
      profile,
      targetCountryCode: winningRun.country,
      dailyDateKey,
    });

    const findRank = (scope: RankingScope): number | null => {
      const ranked = filterAndRankEntries({
        allEntries: combined,
        scope,
        countryCode: scope === 'NACIONAL' ? winningRun.country : null,
        dailyDateKey,
        currentUserId: winningRun.userId,
      });
      return ranked.find((e) => e.userId === winningRun.userId)?.rank ?? null;
    };

    const dailyRank = normalizedRun.mode === 'DAILY' ? findRank('DAILY') : null;
    const mundialRank = normalizedRun.mode === 'CAREER' ? findRank('MUNDIAL') : null;
    const nacionalRank = normalizedRun.mode === 'CAREER' ? findRank('NACIONAL') : null;

    const primaryRank =
      normalizedRun.mode === 'DAILY' ? dailyRank : mundialRank;

    return {
      accepted,
      isPersonalBest,
      status,
      message,
      entry: { ...targetEntry, rank: primaryRank ?? 1 },
      profile,
      ranks: {
        DAILY: dailyRank,
        MUNDIAL: mundialRank,
        NACIONAL: nacionalRank,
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

    const summary = computeExactRankFromPool({
      allEntries: combined,
      scope: query.scope,
      countryCode: filterCountryCode,
      dailyDateKey,
      currentUserId: profile.guestId,
      limit,
    });

    return {
      scope: query.scope,
      mode: query.scope === 'DAILY' ? 'DAILY' : 'CAREER',
      filterCountryCode,
      dailyDateKey: query.scope === 'DAILY' ? dailyDateKey : null,
      entries: summary.entries,
      currentUserEntry: summary.currentUserEntry,
      totalParticipants: summary.totalParticipants,
      updatedAtIso: new Date().toISOString(),
    };
  }

  async getDailyCommunityStats(dailyDateKey?: string): Promise<DailyCommunityStats> {
    return {
      dailyDateKey: dailyDateKey ?? getDailyDateKeyUtc(),
      source: 'local_simulated',
      verifiedRuns: 0,
      minSampleSize: DAILY_COMMUNITY_MIN_SAMPLE,
      reachedBossPct: null,
      reachedFinalBossPct: null,
      deathByMatch: [],
    };
  }

  async getPublicManagerProfile(
    userId: string,
    options?: { isCurrentUserOverride?: boolean }
  ): Promise<PublicManagerProfile | null> {
    const trimmedId = userId.trim();
    if (!trimmedId) return null;

    const profile = await this.getProfile();
    const todayUtc = getDailyDateKeyUtc();
    const isCurrentUser =
      trimmedId === profile.guestId || Boolean(options?.isCurrentUserOverride);
    const storedRuns = this.readUserRuns(profile.guestId);

    if (isCurrentUser) {
      const userRuns = storedRuns.filter(
        (r) => r.userId === profile.guestId || r.userId === trimmedId
      );
      const careerRuns = userRuns.filter((r) => r.mode === 'CAREER');
      const verifiedDailyRuns = userRuns.filter(
        (r) => r.mode === 'DAILY' && Boolean(r.verifiedHash)
      );

      let careerBestScore = 0;
      let careerMaxDivision = 0;
      let careerMaxMatchesWon = 0;
      for (const r of careerRuns) {
        if (r.totalScore > careerBestScore) careerBestScore = r.totalScore;
        if (r.divisionReached > careerMaxDivision) careerMaxDivision = r.divisionReached;
        if (r.matchesWon > careerMaxMatchesWon) careerMaxMatchesWon = r.matchesWon;
      }

      const dailyWithDate = verifiedDailyRuns
        .map((r) => ({
          run: r,
          dailyDate: getDailyDateKeyUtc(new Date(r.timestamp)),
        }))
        .sort((a, b) => {
          if (b.dailyDate !== a.dailyDate) return b.dailyDate.localeCompare(a.dailyDate);
          return b.run.timestamp - a.run.timestamp;
        });

      const distinctDailyDates = Array.from(new Set(dailyWithDate.map((item) => item.dailyDate)));
      let dailyBestScore = 0;
      let bestDailyRun: SubmittedRun | null = null;
      for (const { run } of dailyWithDate) {
        if (run.totalScore > dailyBestScore) dailyBestScore = run.totalScore;
        if (
          !bestDailyRun ||
          run.divisionReached > bestDailyRun.divisionReached ||
          (run.divisionReached === bestDailyRun.divisionReached &&
            run.matchesWon > bestDailyRun.matchesWon) ||
          (run.divisionReached === bestDailyRun.divisionReached &&
            run.matchesWon === bestDailyRun.matchesWon &&
            run.totalScore > bestDailyRun.totalScore)
        ) {
          bestDailyRun = run;
        }
      }

      const streakFromStorage = resolveEffectiveDailyStreak(
        loadDailyStreakState(),
        todayUtc
      );
      const computedFromRuns = computeStreaksFromDateKeys(distinctDailyDates, todayUtc);

      const recentDaily: PublicManagerDailyHistoryItem[] = dailyWithDate
        .slice(0, 5)
        .map(({ run, dailyDate }) => ({
          dailyDate,
          mutatorId:
            run.dailyReplay?.modificadorId ??
            selectDailyMutatorForDate(dailyDate).mutator.id,
          matchesWon: run.matchesWon,
          divisionReached: run.divisionReached,
          totalScore: Math.round(Math.max(0, run.totalScore) * 100) / 100,
        }));

      return {
        userId: trimmedId,
        managerName: profile.nickname,
        country: profile.countryCode,
        countryFlag: profile.countryFlag,
        career: {
          bestScore: Math.round(Math.max(0, careerBestScore) * 100) / 100,
          maxDivision: careerMaxDivision,
          maxMatchesWon: careerMaxMatchesWon,
          totalRuns: careerRuns.length,
        },
        daily: {
          bestScore: Math.round(Math.max(0, dailyBestScore) * 100) / 100,
          bestMatchesWon: bestDailyRun?.matchesWon ?? 0,
          bestDivisionReached: bestDailyRun?.divisionReached ?? 0,
          totalPlayed: distinctDailyDates.length,
          currentStreak: Math.max(
            streakFromStorage.currentStreak,
            computedFromRuns.currentStreak
          ),
          bestStreak: Math.max(
            streakFromStorage.bestStreak,
            computedFromRuns.bestStreak
          ),
        },
        recentDaily,
        isCurrentUser: true,
      };
    }

    // Jugador externo / simulado del ranking en modo local
    const natMatch = /^sim-user-nat-([A-Z]{2})-/i.exec(trimmedId);
    const dailyMatch = /^sim-user-daily-(\d{4}-\d{2}-\d{2})-/i.exec(trimmedId);
    const targetCountryCode = natMatch ? natMatch[1].toUpperCase() : profile.countryCode;
    const dailyDateKey = dailyMatch ? dailyMatch[1] : todayUtc;

    const pool = this.buildCombinedPool({
      profile,
      targetCountryCode,
      dailyDateKey,
    });

    const localMatchingRuns = storedRuns
      .filter((r) => r.userId === trimmedId)
      .map((run) =>
        toLeaderboardEntry({
          run,
          id: buildRunRecordId(run),
          isCurrentUser: false,
          isSimulated: false,
        })
      );

    const seenKeys = new Set<string>();
    const playerEntries: LeaderboardEntry[] = [];
    for (const entry of [...localMatchingRuns, ...pool]) {
      if (entry.userId !== trimmedId) continue;
      const dedupeKey = `${entry.mode}:${entry.dailyDateKey ?? ''}:${entry.timestamp}:${entry.totalScore}`;
      if (seenKeys.has(dedupeKey)) continue;
      seenKeys.add(dedupeKey);
      playerEntries.push(entry);
    }

    if (playerEntries.length === 0) {
      return null;
    }

    const latestEntry = [...playerEntries].sort((a, b) => b.timestamp - a.timestamp)[0];
    const careerEntries = playerEntries.filter((e) => e.mode === 'CAREER');
    const dailyEntries = playerEntries.filter(
      (e) => e.mode === 'DAILY' && (Boolean(e.verifiedHash) || e.isSimulated)
    );

    let careerBestScore = 0;
    let careerMaxDivision = 0;
    let careerMaxMatchesWon = 0;
    for (const e of careerEntries) {
      if (e.totalScore > careerBestScore) careerBestScore = e.totalScore;
      if (e.divisionReached > careerMaxDivision) careerMaxDivision = e.divisionReached;
      if (e.matchesWon > careerMaxMatchesWon) careerMaxMatchesWon = e.matchesWon;
    }

    const dailyWithDate = dailyEntries
      .map((e) => ({
        entry: e,
        dailyDate: e.dailyDateKey ?? getDailyDateKeyUtc(new Date(e.timestamp)),
      }))
      .sort((a, b) => {
        if (b.dailyDate !== a.dailyDate) return b.dailyDate.localeCompare(a.dailyDate);
        return b.entry.timestamp - a.entry.timestamp;
      });

    const distinctDailyDates = Array.from(new Set(dailyWithDate.map((item) => item.dailyDate)));
    let dailyBestScore = 0;
    let bestDailyEntry: LeaderboardEntry | null = null;
    for (const { entry } of dailyWithDate) {
      if (entry.totalScore > dailyBestScore) dailyBestScore = entry.totalScore;
      if (!bestDailyEntry || compareDailyEntries(entry, bestDailyEntry) < 0) {
        bestDailyEntry = entry;
      }
    }

    const computedStreaks = computeStreaksFromDateKeys(distinctDailyDates, todayUtc);
    const recentDaily: PublicManagerDailyHistoryItem[] = dailyWithDate
      .slice(0, 5)
      .map(({ entry, dailyDate }) => ({
        dailyDate,
        mutatorId: selectDailyMutatorForDate(dailyDate).mutator.id,
        matchesWon: entry.matchesWon,
        divisionReached: entry.divisionReached,
        totalScore: Math.round(Math.max(0, entry.totalScore) * 100) / 100,
      }));

    return {
      userId: trimmedId,
      managerName: latestEntry.managerName,
      country: latestEntry.country,
      countryFlag: latestEntry.countryFlag,
      career: {
        bestScore: Math.round(Math.max(0, careerBestScore) * 100) / 100,
        maxDivision: careerMaxDivision,
        maxMatchesWon: careerMaxMatchesWon,
        totalRuns: careerEntries.length,
      },
      daily: {
        bestScore: Math.round(Math.max(0, dailyBestScore) * 100) / 100,
        bestMatchesWon: bestDailyEntry?.matchesWon ?? 0,
        bestDivisionReached: bestDailyEntry?.divisionReached ?? 0,
        totalPlayed: distinctDailyDates.length,
        currentStreak: computedStreaks.currentStreak,
        bestStreak: computedStreaks.bestStreak,
      },
      recentDaily,
      isCurrentUser: false,
    };
  }

  async getDailyDateKeyUtc(): Promise<string> {
    return getDailyDateKeyUtc();
  }

  async getServerClockOffsetMs(): Promise<number> {
    return 0;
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

const SERVER_CLOCK_CACHE_TTL_MS = 60_000;

export class SupabaseBackend implements RogueFutBackend {
  private readonly client: SupabaseClient | null;
  private readonly fallback: LocalStorageBackend;
  private pendingAuthPromise: Promise<User | null> | null = null;
  private serverClockCache: { offsetMs: number; fetchedAtMs: number } | null = null;
  private pendingClockPromise: Promise<number> | null = null;

  constructor(
    client: SupabaseClient | null = supabaseClient,
    fallback: LocalStorageBackend = new LocalStorageBackend()
  ) {
    this.client = client;
    this.fallback = fallback;
  }

  private async fetchServerUtcNowMs(): Promise<number | null> {
    if (!this.client) return null;

    if (isSupabaseConfigured() && typeof fetch === 'function') {
      try {
        const res = await fetch(`${SUPABASE_URL.trim()}/rest/v1/`, {
          method: 'HEAD',
          headers: {
            apikey: SUPABASE_PUBLISHABLE_KEY.trim(),
          },
        });
        const headerDate = res.headers.get('date');
        if (headerDate) {
          const parsed = Date.parse(headerDate);
          if (Number.isFinite(parsed) && parsed > 0) {
            return parsed;
          }
        }
      } catch {
        // Intentar respaldo RPC si la cabecera Date no está disponible
      }
    }

    try {
      const { data, error } = await this.client.rpc('get_server_utc_now');
      if (!error && data !== null && data !== undefined) {
        if (typeof data === 'number' && Number.isFinite(data) && data > 0) {
          return data;
        }
        if (typeof data === 'string') {
          const parsed = Date.parse(data);
          if (Number.isFinite(parsed) && parsed > 0) {
            return parsed;
          }
        }
      }
    } catch {
      // Sin RPC opcional de reloj en servidor
    }

    return null;
  }

  async getServerClockOffsetMs(): Promise<number> {
    if (!this.client) {
      return this.fallback.getServerClockOffsetMs();
    }

    const now = Date.now();
    if (
      this.serverClockCache &&
      now - this.serverClockCache.fetchedAtMs < SERVER_CLOCK_CACHE_TTL_MS
    ) {
      return this.serverClockCache.offsetMs;
    }

    if (this.pendingClockPromise) {
      return this.pendingClockPromise;
    }

    this.pendingClockPromise = (async () => {
      try {
        const serverMs = await this.fetchServerUtcNowMs();
        if (serverMs !== null) {
          const localNow = Date.now();
          const offsetMs = serverMs - localNow;
          this.serverClockCache = { offsetMs, fetchedAtMs: localNow };
          return offsetMs;
        }
        return this.serverClockCache?.offsetMs ?? 0;
      } catch {
        return this.serverClockCache?.offsetMs ?? 0;
      } finally {
        this.pendingClockPromise = null;
      }
    })();

    return this.pendingClockPromise;
  }

  async getDailyDateKeyUtc(): Promise<string> {
    if (!this.client) {
      return this.fallback.getDailyDateKeyUtc();
    }
    const offsetMs = await this.getServerClockOffsetMs();
    return getDailyDateKeyUtc(new Date(Date.now() + offsetMs));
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

    const localSeed = await this.fallback.getProfile();

    if (existing) {
      let resolvedRow = existing;
      // Si el perfil remoto quedó con el apodo por defecto por un fallo previo de guardado,
      // pero el jugador ya había guardado un apodo personalizado en local, sincronizarlo.
      const remoteName = sanitizeNickname(existing.manager_name, DEFAULT_NICKNAME);
      const localName = sanitizeNickname(localSeed.nickname, DEFAULT_NICKNAME);
      const localCountry = normalizeCountryCode(localSeed.countryCode, DEFAULT_COUNTRY_CODE);
      if (remoteName === DEFAULT_NICKNAME && localName !== DEFAULT_NICKNAME) {
        const { data: syncedRow, error: syncError } = await this.client
          .from('profiles')
          .update({
            manager_name: localName,
            country: localCountry,
          })
          .eq('id', user.id)
          .select('id, manager_name, country, created_at')
          .single<SupabaseProfileRow>();
        if (!syncError && syncedRow) {
          resolvedRow = syncedRow;
        }
      }
      const mapped = this.mapProfileRow(resolvedRow);
      try {
        await this.fallback.saveProfile({
          nickname: mapped.nickname,
          countryCode: mapped.countryCode,
          countryFlag: mapped.countryFlag,
        });
      } catch {
        // Ignorar errores de almacenamiento local
      }
      return mapped;
    }

    const initialName = sanitizeNickname(localSeed.nickname, DEFAULT_NICKNAME);
    const initialCountry = normalizeCountryCode(
      localSeed.countryCode,
      DEFAULT_COUNTRY_CODE
    );

    // Usar INSERT (nunca UPSERT): authenticated tiene GRANT INSERT y GRANT UPDATE (manager_name, country),
    // sin UPDATE sobre `id`, por lo que ON CONFLICT DO UPDATE falla con 42501 en PostgreSQL.
    const { data: inserted, error: insertError } = await this.client
      .from('profiles')
      .insert({
        id: user.id,
        manager_name: initialName,
        country: initialCountry,
      })
      .select('id, manager_name, country, created_at')
      .single<SupabaseProfileRow>();

    if (insertError) {
      // Condición de carrera: otro tab/petición creó el perfil justo antes
      if (insertError.code === '23505') {
        const { data: raced, error: raceErr } = await this.client
          .from('profiles')
          .select('id, manager_name, country, created_at')
          .eq('id', user.id)
          .single<SupabaseProfileRow>();
        if (!raceErr && raced) {
          return this.mapProfileRow(raced);
        }
      }
      throw insertError;
    }

    if (!inserted) {
      throw new Error('No se pudo inicializar el perfil en Supabase.');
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

      // Usar UPDATE sobre las únicas columnas con GRANT UPDATE (manager_name, country)
      // tras asegurar la fila vía ensureProfileForUser (INSERT).
      const { data: savedRow, error: updateError } = await this.client
        .from('profiles')
        .update({
          manager_name: nextNickname,
          country: nextCountryCode,
        })
        .eq('id', user.id)
        .select('id, manager_name, country, created_at')
        .single<SupabaseProfileRow>();

      if (updateError || !savedRow) {
        throw updateError ?? new Error('No se pudo guardar el perfil en Supabase.');
      }

      // La sincronización de manager_name y country hacia public.runs se realiza
      // automáticamente en PostgreSQL mediante el trigger AFTER UPDATE en public.profiles.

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

  private async getExactRankForRow(params: {
    scope: RankingScope;
    row: Pick<
      SupabaseRunRow,
      'user_id' | 'country' | 'division_reached' | 'matches_won' | 'total_score' | 'daily_date' | 'created_at'
    >;
    countryCode?: string | null;
    dailyDateKey?: string | null;
  }): Promise<number | null> {
    if (!this.client) return null;

    const div = Math.max(1, Math.round(params.row.division_reached || 1));
    const won = Math.max(0, Math.round(params.row.matches_won || 0));
    const score = Number(params.row.total_score) || 0;
    const createdAtIso = params.row.created_at;
    const tsQuoted = `"${createdAtIso}"`;

    let countQuery = this.client
      .from('runs')
      .select('id', { count: 'exact', head: true })
      .neq('user_id', params.row.user_id);

    if (params.scope === 'DAILY') {
      const targetDate = params.dailyDateKey ?? params.row.daily_date ?? getDailyDateKeyUtc();
      countQuery = countQuery
        .eq('mode', 'DAILY')
        .eq('daily_date', targetDate)
        .not('verified_hash', 'is', null)
        .or(
          [
            `division_reached.gt.${div}`,
            `and(division_reached.eq.${div},matches_won.gt.${won})`,
            `and(division_reached.eq.${div},matches_won.eq.${won},total_score.gt.${score})`,
            `and(division_reached.eq.${div},matches_won.eq.${won},total_score.eq.${score},created_at.lt.${tsQuoted})`,
          ].join(',')
        );
    } else {
      countQuery = countQuery
        .eq('mode', 'CAREER')
        .gte('created_at', SUDDEN_DEATH_SEASON_START_ISO);

      const targetCountry =
        params.scope === 'NACIONAL'
          ? normalizeCountryCode(params.countryCode ?? params.row.country, DEFAULT_COUNTRY_CODE)
          : null;
      if (targetCountry) {
        countQuery = countQuery.eq('country', targetCountry);
      }

      countQuery = countQuery.or(
        [
          `division_reached.gt.${div}`,
          `and(division_reached.eq.${div},total_score.gt.${score})`,
          `and(division_reached.eq.${div},total_score.eq.${score},matches_won.gt.${won})`,
          `and(division_reached.eq.${div},total_score.eq.${score},matches_won.eq.${won},created_at.lt.${tsQuoted})`,
        ].join(',')
      );
    }

    const { count, error } = await countQuery;
    if (error || typeof count !== 'number') {
      return null;
    }
    return count + 1;
  }

  async submitRun(run: SubmittedRun): Promise<SubmitRunResult> {
    if (!this.client) {
      return this.fallback.submitRun(run);
    }

    // Anti-trampa:
    // - DAILY: la verificación autoritativa ocurre en la Edge Function `verify-daily-run`
    //   (verifyDailyRunServer sobre el log de decisiones y la hora del servidor).
    // - CAREER: la verificación autoritativa (Nivel 1) ocurre en la Edge Function
    //   `verify-career-run` (verifyCareerRunServer sobre el log de decisiones).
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
      const dailyDate = mode === 'DAILY' ? await this.getDailyDateKeyUtc() : null;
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

      let accepted = true;
      let isPersonalBest = true;
      let status: SubmitRunStatus =
        mode === 'DAILY' ? 'DAILY_ACCEPTED' : 'NEW_PERSONAL_BEST';
      let message =
        mode === 'DAILY' ? '¡Marca diaria registrada!' : '¡Nuevo récord personal!';
      let targetRow: SupabaseRunRow;
      let targetEntry: LeaderboardEntry;

      if (mode === 'CAREER') {
        // El cliente ya NO escribe runs CAREER vía RPC directa: la Edge Function
        // verify-career-run rejuega la partida y persiste vía submit_career_run_verified.
        const replay = run.careerReplay;
        if (!replay) {
          return buildRejectedCareerResult({
            run: normalizedRun,
            profile,
            errorCode: 'REPLAY_MISSING',
            message: 'Falta el registro de decisiones de la run de Carrera.',
          });
        }

        const { data: sessionData } = await this.client.auth.getSession();
        const accessToken = sessionData.session?.access_token;
        const { data: fnData, error: fnError } = await this.client.functions.invoke(
          'verify-career-run',
          {
            body: { careerReplay: replay },
            ...(accessToken ? { headers: { Authorization: `Bearer ${accessToken}` } } : {}),
          }
        );
        if (fnError) {
          const errCtx = (fnError as { context?: { json?: () => Promise<unknown> } })?.context;
          if (errCtx && typeof errCtx.json === 'function') {
            try {
              const parsed = (await errCtx.json()) as {
                ok?: boolean;
                errorCode?: CareerSubmitErrorCode;
                message?: string;
              } | null;
              if (parsed && parsed.ok === false && parsed.errorCode) {
                return buildRejectedCareerResult({
                  run: normalizedRun,
                  profile,
                  errorCode: parsed.errorCode,
                  message: parsed.message ?? 'Run de Carrera rechazada por el servidor.',
                });
              }
            } catch {
              // Ignorar error al parsear cuerpo HTTP y propagar al catch de red
            }
          }
          throw fnError;
        }

        const fnResult = fnData as {
          ok?: boolean;
          status?: 'NEW_PERSONAL_BEST' | 'NOT_PERSONAL_BEST';
          accepted?: boolean;
          isPersonalBest?: boolean;
          errorCode?: CareerSubmitErrorCode;
          message?: string;
          row?: SupabaseRunRow;
        } | null;

        if (!fnResult || fnResult.ok !== true) {
          return buildRejectedCareerResult({
            run: normalizedRun,
            profile,
            errorCode: fnResult?.errorCode ?? 'REPLAY_INVALID',
            message: fnResult?.message ?? 'Run de Carrera rechazada por el servidor.',
          });
        }
        if (!fnResult.row) {
          throw new Error('La Edge Function no devolvió la fila de la run de Carrera.');
        }

        isPersonalBest = Boolean(
          fnResult.isPersonalBest ?? fnResult.status === 'NEW_PERSONAL_BEST'
        );
        accepted = Boolean(fnResult.accepted ?? isPersonalBest);
        status = isPersonalBest ? 'NEW_PERSONAL_BEST' : 'NOT_PERSONAL_BEST';
        message = isPersonalBest
          ? '¡Nuevo récord personal!'
          : 'No supera tu mejor run';
        targetRow = fnResult.row;
        targetEntry = this.mapRunRowToLeaderboardEntry(fnResult.row, user.id);
      } else {
        // El cliente ya NO inserta runs DAILY: la Edge Function verify-daily-run rejuega la
        // partida con la hora del servidor, deriva el mutador de la fecha UTC y la inserta.
        const replay = run.dailyReplay;
        if (!replay) {
          return buildRejectedDailyResult({
            run: normalizedRun,
            profile,
            errorCode: 'REPLAY_MISSING',
            message: 'Falta el registro de decisiones de la run diaria.',
          });
        }

        const { data: sessionData } = await this.client.auth.getSession();
        const accessToken = sessionData.session?.access_token;
        const { data: fnData, error: fnError } = await this.client.functions.invoke(
          'verify-daily-run',
          {
            body: { dailyReplay: replay },
            ...(accessToken ? { headers: { Authorization: `Bearer ${accessToken}` } } : {}),
          }
        );
        if (fnError) {
          // Intentar extraer respuesta JSON estructurada de errores HTTP (p. ej. 400/401/413/500)
          const errCtx = (fnError as { context?: { json?: () => Promise<unknown> } })?.context;
          if (errCtx && typeof errCtx.json === 'function') {
            try {
              const parsed = (await errCtx.json()) as {
                ok?: boolean;
                errorCode?: DailySubmitErrorCode;
                message?: string;
              } | null;
              if (parsed && parsed.ok === false && parsed.errorCode) {
                return buildRejectedDailyResult({
                  run: normalizedRun,
                  profile,
                  errorCode: parsed.errorCode,
                  message: parsed.message ?? 'Run diaria rechazada por el servidor.',
                });
              }
            } catch {
              // Ignorar error al parsear cuerpo HTTP y propagar al catch de red
            }
          }
          throw fnError;
        }
        const fnResult = fnData as {
          ok?: boolean;
          status?: 'DAILY_ACCEPTED' | 'DAILY_ALREADY_PLAYED';
          errorCode?: DailySubmitErrorCode;
          message?: string;
          row?: SupabaseRunRow;
        } | null;

        if (!fnResult || fnResult.ok !== true) {
          return buildRejectedDailyResult({
            run: normalizedRun,
            profile,
            errorCode: fnResult?.errorCode ?? 'REPLAY_INVALID',
            message: fnResult?.message ?? 'Run diaria rechazada por el servidor.',
          });
        }
        if (!fnResult.row) {
          throw new Error('La Edge Function no devolvió la fila de la run diaria.');
        }

        if (fnResult.status === 'DAILY_ALREADY_PLAYED') {
          accepted = false;
          isPersonalBest = false;
          status = 'DAILY_ALREADY_PLAYED';
          message = 'Ya existe una marca para hoy';
        }
        targetRow = fnResult.row;
        targetEntry = this.mapRunRowToLeaderboardEntry(fnResult.row, user.id);
      }

      // Reflejar la marca vigente en el respaldo local para consultas sin conexión
      try {
        await this.fallback.syncRemoteBestRun(targetEntry);
      } catch {
        // Ignorar errores de almacenamiento local
      }

      const [dailyRank, mundialRank, nacionalRank] = await Promise.all([
        mode === 'DAILY'
          ? this.getExactRankForRow({
              scope: 'DAILY',
              row: targetRow,
              dailyDateKey: targetRow.daily_date ?? dailyDate,
            })
          : Promise.resolve(null),
        mode === 'CAREER'
          ? this.getExactRankForRow({
              scope: 'MUNDIAL',
              row: targetRow,
            })
          : Promise.resolve(null),
        mode === 'CAREER'
          ? this.getExactRankForRow({
              scope: 'NACIONAL',
              row: targetRow,
              countryCode: targetEntry.country,
            })
          : Promise.resolve(null),
      ]);

      const primaryRank = mode === 'DAILY' ? dailyRank : mundialRank;

      return {
        accepted,
        isPersonalBest,
        status,
        message,
        entry: { ...targetEntry, rank: primaryRank ?? 1 },
        profile,
        ranks: {
          DAILY: dailyRank,
          MUNDIAL: mundialRank,
          NACIONAL: nacionalRank,
        },
      };
    } catch (err) {
      const errorMessage =
        err instanceof Error
          ? err.message
          : typeof err === 'string'
            ? err
            : null;
      const fallbackResult = await this.fallback.submitRun(run);
      return {
        ...fallbackResult,
        accepted: run.mode === 'DAILY' ? false : fallbackResult.accepted,
        isOfflineFallback: true,
        errorMessage,
      };
    }
  }

  async getRankings(query: RankingsQuery): Promise<RankingsResponse> {
    if (!this.client) {
      return this.fallback.getRankings(query);
    }

    try {
      const dailyDateKey =
        query.dailyDateKey ??
        (query.scope === 'DAILY'
          ? await this.getDailyDateKeyUtc()
          : getDailyDateKeyUtc());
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
          .not('verified_hash', 'is', null)
          .order('division_reached', { ascending: false })
          .order('matches_won', { ascending: false })
          .order('total_score', { ascending: false })
          .order('created_at', { ascending: true })
          .limit(limit);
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
          .limit(limit);
      }

      const { data: rows, error, count } = await dbQuery;
      if (error || !rows) {
        throw error ?? new Error('No se pudieron consultar los rankings.');
      }

      const mapped = (rows as SupabaseRunRow[]).map((row) =>
        this.mapRunRowToLeaderboardEntry(row, currentUserId)
      );

      const deduped = deduplicateBestEntriesByUser(mapped, query.scope);
      const sorted = [...deduped].sort(
        query.scope === 'DAILY' ? compareDailyEntries : compareCareerEntries
      );

      const ranked: LeaderboardEntry[] = sorted.map((entry, idx) => ({
        ...entry,
        rank: idx + 1,
      }));

      let currentUserEntry: LeaderboardEntry | null = currentUserId
        ? ranked.find((entry) => entry.userId === currentUserId) ?? null
        : null;

      // Si el usuario tiene una marca fuera del bloque visible, consultarla y contar su posición exacta
      if (currentUserId && !currentUserEntry) {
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
            .not('verified_hash', 'is', null)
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
            .order('created_at', { ascending: true })
            .limit(1);
        }

        const { data: userRow } = await userQuery.maybeSingle<SupabaseRunRow>();
        if (userRow) {
          const exactRank = await this.getExactRankForRow({
            scope: query.scope,
            row: userRow,
            countryCode: filterCountryCode,
            dailyDateKey,
          });
          currentUserEntry = {
            ...this.mapRunRowToLeaderboardEntry(userRow, currentUserId),
            rank: exactRank ?? ranked.length + 1,
          };
        }
      }

      if (currentUserEntry) {
        try {
          await this.fallback.syncRemoteBestRun(currentUserEntry);
        } catch {
          // Ignorar errores de almacenamiento local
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
        isOfflineFallback: false,
        errorCode: null,
        errorMessage: null,
      };
    } catch {
      const offlineRes = await this.fallback.getRankings(query);
      return {
        ...offlineRes,
        isOfflineFallback: true,
        errorCode: 'OFFLINE_FALLBACK',
        errorMessage: null,
      };
    }
  }

  async getDailyCommunityStats(dailyDateKey?: string): Promise<DailyCommunityStats> {
    if (!this.client) {
      return this.fallback.getDailyCommunityStats(dailyDateKey);
    }

    const targetDate = dailyDateKey ?? (await this.getDailyDateKeyUtc());
    try {
      const { data, error } = await this.client.rpc('get_daily_community_stats', {
        p_daily_date: targetDate,
      });

      if (error || !data || typeof data !== 'object' || Array.isArray(data)) {
        return this.fallback.getDailyCommunityStats(targetDate);
      }

      const raw = data as Record<string, unknown>;
      const verifiedRuns =
        typeof raw.verified_runs === 'number' && Number.isFinite(raw.verified_runs)
          ? Math.max(0, Math.floor(raw.verified_runs))
          : 0;
      const minSampleSize =
        typeof raw.min_sample_size === 'number' && Number.isFinite(raw.min_sample_size)
          ? Math.max(1, Math.floor(raw.min_sample_size))
          : DAILY_COMMUNITY_MIN_SAMPLE;
      const hasEnoughData =
        raw.has_enough_data === true && verifiedRuns >= DAILY_COMMUNITY_MIN_SAMPLE;

      const parsePct = (val: unknown): number | null => {
        if (typeof val === 'number' && Number.isFinite(val)) {
          return Math.round(Math.max(0, Math.min(100, val)) * 10) / 10;
        }
        if (typeof val === 'string' && val.trim() !== '') {
          const parsed = Number(val);
          if (Number.isFinite(parsed)) {
            return Math.round(Math.max(0, Math.min(100, parsed)) * 10) / 10;
          }
        }
        return null;
      };

      const deathByMatch: DailyMatchDeathBucket[] = Array.isArray(raw.death_by_match)
        ? raw.death_by_match
            .map((item): DailyMatchDeathBucket | null => {
              if (!item || typeof item !== 'object') return null;
              const obj = item as Record<string, unknown>;
              const match =
                typeof obj.match === 'number' && Number.isFinite(obj.match)
                  ? Math.max(1, Math.min(16, Math.round(obj.match)))
                  : null;
              const pct = parsePct(obj.pct);
              if (match === null || pct === null) return null;
              return { match, pct };
            })
            .filter((bucket): bucket is DailyMatchDeathBucket => bucket !== null)
            .sort((a, b) => a.match - b.match)
        : [];

      if (!hasEnoughData || deathByMatch.length === 0) {
        return {
          dailyDateKey: typeof raw.daily_date === 'string' ? raw.daily_date : targetDate,
          source: 'insufficient_sample',
          verifiedRuns,
          minSampleSize,
          reachedBossPct: null,
          reachedFinalBossPct: null,
          deathByMatch: [],
        };
      }

      return {
        dailyDateKey: typeof raw.daily_date === 'string' ? raw.daily_date : targetDate,
        source: 'community',
        verifiedRuns,
        minSampleSize,
        reachedBossPct: parsePct(raw.reached_boss_pct),
        reachedFinalBossPct: parsePct(raw.reached_final_boss_pct),
        deathByMatch,
      };
    } catch {
      return this.fallback.getDailyCommunityStats(targetDate);
    }
  }

  async getPublicManagerProfile(userId: string): Promise<PublicManagerProfile | null> {
    const trimmedId = userId.trim();
    if (!trimmedId) return null;

    if (!this.client || !UUID_ANY_REGEX.test(trimmedId)) {
      return this.fallback.getPublicManagerProfile(trimmedId);
    }

    let currentUserId: string | null = null;
    try {
      const { data: sessionData } = await this.client.auth.getSession();
      currentUserId = sessionData.session?.user?.id ?? null;
    } catch {
      currentUserId = null;
    }

    let data: unknown = null;
    let rpcError: unknown = null;
    try {
      const result = await this.client.rpc('get_public_manager_profile', {
        p_user_id: trimmedId,
      });
      data = result.data;
      rpcError = result.error;
    } catch (err) {
      rpcError = err;
    }

    if (rpcError) {
      const localProfile = await this.fallback.getProfile();
      const isSelf =
        (currentUserId !== null && trimmedId === currentUserId) ||
        trimmedId === localProfile.guestId;
      if (isSelf) {
        return this.fallback.getPublicManagerProfile(trimmedId, {
          isCurrentUserOverride: true,
        });
      }
      throw rpcError;
    }

    if (!data || typeof data !== 'object' || Array.isArray(data)) {
      return null;
    }

    const raw = data as Record<string, unknown>;
    const toNonNegInt = (val: unknown): number => {
      if (typeof val === 'number' && Number.isFinite(val)) {
        return Math.max(0, Math.floor(val));
      }
      if (typeof val === 'string' && val.trim() !== '') {
        const parsed = Number(val);
        if (Number.isFinite(parsed)) return Math.max(0, Math.floor(parsed));
      }
      return 0;
    };
    const toNonNegScore = (val: unknown): number => {
      if (typeof val === 'number' && Number.isFinite(val)) {
        return Math.round(Math.max(0, val) * 100) / 100;
      }
      if (typeof val === 'string' && val.trim() !== '') {
        const parsed = Number(val);
        if (Number.isFinite(parsed)) {
          return Math.round(Math.max(0, parsed) * 100) / 100;
        }
      }
      return 0;
    };

    const resolvedUserId =
      typeof raw.user_id === 'string' && raw.user_id.trim() ? raw.user_id.trim() : trimmedId;
    const country = normalizeCountryCode(
      typeof raw.country === 'string' ? raw.country : undefined,
      DEFAULT_COUNTRY_CODE
    );
    const careerRaw =
      raw.career && typeof raw.career === 'object' && !Array.isArray(raw.career)
        ? (raw.career as Record<string, unknown>)
        : {};
    const dailyRaw =
      raw.daily && typeof raw.daily === 'object' && !Array.isArray(raw.daily)
        ? (raw.daily as Record<string, unknown>)
        : {};

    const recentDaily: PublicManagerDailyHistoryItem[] = Array.isArray(raw.recent_daily)
      ? raw.recent_daily
          .map((item): PublicManagerDailyHistoryItem | null => {
            if (!item || typeof item !== 'object' || Array.isArray(item)) return null;
            const obj = item as Record<string, unknown>;
            const dailyDate =
              typeof obj.daily_date === 'string' ? obj.daily_date.trim() : '';
            if (!dailyDate) return null;
            const rawMutator =
              typeof obj.mutator_id === 'string' && obj.mutator_id.trim()
                ? obj.mutator_id.trim()
                : null;
            return {
              dailyDate,
              mutatorId: rawMutator,
              matchesWon: toNonNegInt(obj.matches_won),
              divisionReached: Math.max(1, toNonNegInt(obj.division_reached) || 1),
              totalScore: toNonNegScore(obj.total_score),
            };
          })
          .filter((row): row is PublicManagerDailyHistoryItem => row !== null)
      : [];

    return {
      userId: resolvedUserId,
      managerName: sanitizeNickname(
        typeof raw.manager_name === 'string' ? raw.manager_name : undefined,
        DEFAULT_NICKNAME
      ),
      country,
      countryFlag: countryCodeToFlagEmoji(country),
      career: {
        bestScore: toNonNegScore(careerRaw.best_score),
        maxDivision: toNonNegInt(careerRaw.max_division),
        maxMatchesWon: toNonNegInt(careerRaw.max_matches_won),
        totalRuns: toNonNegInt(careerRaw.total_runs),
      },
      daily: {
        bestScore: toNonNegScore(dailyRaw.best_score),
        bestMatchesWon: toNonNegInt(dailyRaw.best_matches_won),
        bestDivisionReached: toNonNegInt(dailyRaw.best_division_reached),
        totalPlayed: toNonNegInt(dailyRaw.total_played),
        currentStreak: toNonNegInt(dailyRaw.current_streak),
        bestStreak: toNonNegInt(dailyRaw.best_streak),
      },
      recentDaily,
      isCurrentUser: Boolean(currentUserId && resolvedUserId === currentUserId),
    };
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

  async linkWithGoogle(options?: {
    allowOAuthAccountSwitch?: boolean;
  }): Promise<GoogleLinkResult> {
    if (!this.client) {
      return {
        ok: false,
        code: 'SUPABASE_NOT_CONFIGURED',
        message: 'SUPABASE_NOT_CONFIGURED',
      };
    }

    try {
      const user = await this.ensureUser();
      if (user && isUserGoogleLinked(user)) {
        return {
          ok: true,
          code: 'ALREADY_LINKED',
          alreadyLinked: true,
          message: 'ALREADY_LINKED',
        };
      }

      const redirectTo =
        typeof window !== 'undefined' ? window.location.origin : undefined;

      // Si existe sesión anónima, priorizamos linkIdentity para conservar el mismo
      // auth.uid() y mantener todas las runs y el perfil del invitado.
      // Nunca hacemos fallback silencioso a signInWithOAuth sin confirmación explícita
      // del jugador, ya que cambiaría de cuenta y sus runs de invitado no se fusionarían.
      if (user && !options?.allowOAuthAccountSwitch) {
        const { error: linkError } = await this.client.auth.linkIdentity({
          provider: 'google',
          options: redirectTo ? { redirectTo } : undefined,
        });

        if (!linkError) {
          return {
            ok: true,
            code: 'REDIRECTING_LINK',
            message: 'REDIRECTING_LINK',
          };
        }

        return {
          ok: false,
          code: 'REQUIRES_OAUTH_SWITCH_CONFIRMATION',
          requiresOAuthSwitchConfirmation: true,
          message: 'REQUIRES_OAUTH_SWITCH_CONFIRMATION',
        };
      }

      const { error: oauthError } = await this.client.auth.signInWithOAuth({
        provider: 'google',
        options: redirectTo ? { redirectTo } : undefined,
      });

      if (oauthError) {
        return {
          ok: false,
          code: 'OAUTH_CONNECT_ERROR',
          message: 'OAUTH_CONNECT_ERROR',
        };
      }

      return {
        ok: true,
        code: 'REDIRECTING_OAUTH',
        message: 'REDIRECTING_OAUTH',
      };
    } catch {
      return {
        ok: false,
        code: 'NETWORK_ERROR',
        message: 'NETWORK_ERROR',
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

export async function linkAccountWithGoogle(options?: {
  allowOAuthAccountSwitch?: boolean;
}): Promise<GoogleLinkResult> {
  if (!supabaseBackendInstance) {
    return {
      ok: false,
      code: 'SUPABASE_NOT_CONFIGURED',
      message: 'SUPABASE_NOT_CONFIGURED',
    };
  }
  return supabaseBackendInstance.linkWithGoogle(options);
}

export function getLocalRankingsSnapshot(
  query: RankingsQuery
): Promise<RankingsResponse> {
  return localFallbackBackend.getRankings(query);
}

export function getLocalProfileSnapshot(): Promise<PlayerProfile> {
  return localFallbackBackend.getProfile();
}

/**
 * Lee de forma síncrona el perfil guardado en localStorage (si existe) para evitar
 * el parpadeo inicial de "Míster_Invitado" antes de que resuelva backend.getProfile().
 */
export function readCachedLocalProfileSync(): PlayerProfile | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const raw = window.localStorage.getItem(BACKEND_PROFILE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PlayerProfile> | null;
    if (!parsed || typeof parsed !== 'object') return null;
    const nickname = sanitizeNickname(parsed.nickname, DEFAULT_NICKNAME);
    const countryCode = normalizeCountryCode(parsed.countryCode, DEFAULT_COUNTRY_CODE);
    const guestId =
      typeof parsed.guestId === 'string' && UUID_ANY_REGEX.test(parsed.guestId)
        ? parsed.guestId
        : '';
    return {
      guestId,
      nickname,
      countryCode,
      countryFlag: countryCodeToFlagEmoji(countryCode),
      createdAtIso:
        typeof parsed.createdAtIso === 'string'
          ? parsed.createdAtIso
          : new Date().toISOString(),
      updatedAtIso:
        typeof parsed.updatedAtIso === 'string'
          ? parsed.updatedAtIso
          : new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

export const backend: RogueFutBackend =
  supabaseBackendInstance ?? localFallbackBackend;
