import {
  advanceDailyStreakOnStart,
  DailyStreakAdvanceResult,
  DailyStreakState,
  INITIAL_DAILY_STREAK_STATE,
  isValidUtcDateKey,
} from '../core/daily';

export const DAILY_STREAK_STORAGE_KEY = 'roguefut_daily_streak_v1';

function sanitizeDailyStreakState(raw: unknown): DailyStreakState {
  if (!raw || typeof raw !== 'object') {
    return INITIAL_DAILY_STREAK_STATE;
  }
  const obj = raw as Record<string, unknown>;
  const currentStreak =
    typeof obj.currentStreak === 'number' && Number.isFinite(obj.currentStreak)
      ? Math.max(0, Math.floor(obj.currentStreak))
      : 0;
  const bestStreak =
    typeof obj.bestStreak === 'number' && Number.isFinite(obj.bestStreak)
      ? Math.max(currentStreak, Math.floor(obj.bestStreak))
      : currentStreak;
  const lastPlayedDateKey =
    typeof obj.lastPlayedDateKey === 'string' &&
    isValidUtcDateKey(obj.lastPlayedDateKey)
      ? obj.lastPlayedDateKey.trim()
      : null;
  const unlockedMilestones = Array.isArray(obj.unlockedMilestones)
    ? Array.from(
        new Set(
          obj.unlockedMilestones.filter(
            (n): n is number =>
              typeof n === 'number' && Number.isFinite(n) && n > 0
          )
        )
      ).sort((a, b) => a - b)
    : [];

  return {
    currentStreak,
    bestStreak,
    lastPlayedDateKey,
    unlockedMilestones,
  };
}

export function loadDailyStreakState(): DailyStreakState {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return INITIAL_DAILY_STREAK_STATE;
    }
    const raw = window.localStorage.getItem(DAILY_STREAK_STORAGE_KEY);
    if (!raw) return INITIAL_DAILY_STREAK_STATE;
    return sanitizeDailyStreakState(JSON.parse(raw));
  } catch {
    return INITIAL_DAILY_STREAK_STATE;
  }
}

export function saveDailyStreakState(state: DailyStreakState): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(
      DAILY_STREAK_STORAGE_KEY,
      JSON.stringify(state)
    );
  } catch {
    // Ignore storage quota or restricted iframe storage errors
  }
}

export function clearDailyStreakState(): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.removeItem(DAILY_STREAK_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function recordDailyChallengeStarted(
  dateKeyUtc: string
): DailyStreakAdvanceResult {
  const current = loadDailyStreakState();
  const result = advanceDailyStreakOnStart(current, dateKeyUtc);
  if (result.didGrow || current.lastPlayedDateKey !== result.state.lastPlayedDateKey) {
    saveDailyStreakState(result.state);
  }
  return result;
}
