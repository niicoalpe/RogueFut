import type { RngSuiteSnapshot } from './rng';
import { AccionJugador, RunState } from './types';
import { RULES_VERSION } from './verification';

export const CURRENT_STORAGE_VERSION = 1;
export const SAVED_RUN_KEY = 'roguefut_active_run_v1';

export const OBSOLETE_SAVED_RUN_MESSAGES = {
  es: 'Tu partida anterior usaba reglas de una versión anterior y ya no se puede continuar.',
  en: 'Your previous run used rules from an older version and can no longer be continued.',
} as const;

export interface SavedRunData {
  version: number;
  rulesVersion?: string;
  runState: RunState;
  runRngMasterSeed: string;
  runRngSnapshot: RngSuiteSnapshot;
  matchRngMasterSeed: string;
  matchRngSnapshot: RngSuiteSnapshot;
  decisionLog: AccionJugador[];
  savedAt: string;
}

export type SavedRunObsolescenceReason = 'max_lives' | 'rules_version';

export type SavedRunLoadResult =
  | { status: 'empty' }
  | { status: 'invalid' }
  | {
      status: 'obsolete';
      reason: SavedRunObsolescenceReason;
      savedAt: string;
      data: SavedRunData;
    }
  | { status: 'active'; data: SavedRunData };

export function migrateSavedRunData(data: unknown): SavedRunData | null {
  if (!data || typeof data !== 'object') return null;
  const raw = data as Record<string, unknown>;
  // Si no tiene version, asumimos version 1 inicial
  const version = typeof raw.version === 'number' ? raw.version : 1;
  if (version === 1) {
    const runState = raw.runState as RunState | undefined;
    if (
      !runState ||
      typeof runState !== 'object' ||
      typeof runState.division !== 'number' ||
      typeof runState.matchNumber !== 'number' ||
      typeof raw.runRngMasterSeed !== 'string' ||
      typeof raw.matchRngMasterSeed !== 'string'
    ) {
      return null;
    }
    return {
      version: 1,
      rulesVersion:
        typeof raw.rulesVersion === 'string' ? raw.rulesVersion : undefined,
      runState,
      runRngMasterSeed: raw.runRngMasterSeed,
      runRngSnapshot: raw.runRngSnapshot as RngSuiteSnapshot,
      matchRngMasterSeed: raw.matchRngMasterSeed,
      matchRngSnapshot: raw.matchRngSnapshot as RngSuiteSnapshot,
      decisionLog: Array.isArray(raw.decisionLog)
        ? (raw.decisionLog as AccionJugador[])
        : [],
      savedAt:
        typeof raw.savedAt === 'string' && raw.savedAt
          ? raw.savedAt
          : new Date().toISOString(),
    };
  }
  // Migraciones para versiones futuras si version > CURRENT_STORAGE_VERSION
  return null;
}

export function isSavedRunObsolete(
  data: SavedRunData,
  currentRulesVersion: string = RULES_VERSION
): SavedRunObsolescenceReason | null {
  const maxLives =
    typeof data.runState.maxLives === 'number' ? data.runState.maxLives : 1;
  const lives =
    typeof data.runState.lives === 'number' ? data.runState.lives : 1;
  if (maxLives > 1 || lives > 1) {
    return 'max_lives';
  }
  if (data.rulesVersion !== currentRulesVersion) {
    return 'rules_version';
  }
  return null;
}

export function inspectSavedRunPayload(
  raw: string | null | undefined,
  currentRulesVersion: string = RULES_VERSION
): SavedRunLoadResult {
  if (!raw || typeof raw !== 'string') {
    return { status: 'empty' };
  }
  try {
    const parsed = JSON.parse(raw);
    const data = migrateSavedRunData(parsed);
    if (!data) {
      return { status: 'invalid' };
    }
    if (data.runState.isDailyChallenge || data.runState.phase === 'GAME_OVER') {
      return { status: 'empty' };
    }
    const obsoleteReason = isSavedRunObsolete(data, currentRulesVersion);
    if (obsoleteReason) {
      return {
        status: 'obsolete',
        reason: obsoleteReason,
        savedAt: data.savedAt,
        data,
      };
    }
    return { status: 'active', data };
  } catch {
    return { status: 'invalid' };
  }
}

export function buildSavedRunPayload(params: {
  run: RunState;
  runRngMasterSeed: string;
  runRngSnapshot: RngSuiteSnapshot;
  matchRngMasterSeed: string;
  matchRngSnapshot: RngSuiteSnapshot;
  decisionLog: AccionJugador[];
  rulesVersion?: string;
  savedAt?: string;
}): SavedRunData {
  return {
    version: CURRENT_STORAGE_VERSION,
    rulesVersion: params.rulesVersion ?? RULES_VERSION,
    runState: params.run,
    runRngMasterSeed: params.runRngMasterSeed,
    runRngSnapshot: params.runRngSnapshot,
    matchRngMasterSeed: params.matchRngMasterSeed,
    matchRngSnapshot: params.matchRngSnapshot,
    decisionLog: params.decisionLog,
    savedAt: params.savedAt ?? new Date().toISOString(),
  };
}
