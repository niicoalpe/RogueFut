import { clampAttribute } from './formulas';
import { RogueFutRng } from './rng';
import {
  DailyAttemptRecord,
  DailyChallengeMeta,
  DailyModifierId,
  PlayerCard,
  RunState,
} from './types';

export const DAILY_LOCKOUT_STORAGE_KEY = 'roguefut_daily_lockout_v1';

interface DailyModifierSpec {
  id: DailyModifierId;
  title: string;
  description: string;
}

export const DAILY_MODIFIERS: readonly DailyModifierSpec[] = [
  {
    id: 'DIA_DEL_BARRO',
    title: 'Día del Barro',
    description: 'Todos los cromos ganan +15 Físico pero pierden -10 Calidad.',
  },
  {
    id: 'FIEBRE_DE_GOLES',
    title: 'Fiebre de Goles',
    description: 'GolesRival +1 en cada partido, pero todas las jugadas tienen x1.3 Mult.',
  },
  {
    id: 'BOLSILLOS_LLENOS',
    title: 'Bolsillos Llenos',
    description: 'Empiezas con 10 MON (+4 MON), pero la Barra Rival aumenta +15%.',
  },
  {
    id: 'CESPED_RAPIDO',
    title: 'Césped Rápido',
    description: 'Todas las jugadas ganan +25 PEGADA base, pero la Barra Rival sube +15%.',
  },
  {
    id: 'ESTADIO_CALDERA',
    title: 'Estadio Caldera',
    description: 'Todas las jugadas suman +0.35 Mult y +10 Mentalidad, pero los cromos pierden -10 Físico.',
  },
] as const;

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

export function getDailyChallengeMeta(
  seedOrDateKey: string = getDailyDateKeyUtc()
): DailyChallengeMeta {
  const dailySeed = getDailySeedForDate(seedOrDateKey);
  const dateKey = parseDateKeyFromDailySeed(dailySeed);
  const modRng = new RogueFutRng(`${dailySeed}-MODIFIER`).stream('partido');
  const mod = modRng.pick(DAILY_MODIFIERS);

  return {
    dateKey,
    dailySeed,
    modifierId: mod.id,
    modifierTitle: mod.title,
    modifierDescription: mod.description,
  };
}

export function applyDailyModifierToCard(
  card: PlayerCard,
  modifierId?: DailyModifierId | null
): PlayerCard {
  if (!modifierId) return card;

  if (modifierId === 'DIA_DEL_BARRO') {
    return {
      ...card,
      attributes: {
        ...card.attributes,
        calidad: clampAttribute(card.attributes.calidad - 10),
        fisico: clampAttribute(card.attributes.fisico + 15),
      },
    };
  }

  if (modifierId === 'ESTADIO_CALDERA') {
    return {
      ...card,
      attributes: {
        ...card.attributes,
        fisico: clampAttribute(card.attributes.fisico - 10),
        mentalidad: clampAttribute(card.attributes.mentalidad + 10),
      },
    };
  }

  return card;
}

export function computeDailyCompositeScore(
  run: Pick<RunState, 'matchesWon' | 'divisionsCleared' | 'totalPeligro'>
): number {
  const divisions = run.divisionsCleared ?? 0;
  const wins = run.matchesWon ?? 0;
  const peligroTieBreaker = Math.round(run.totalPeligro ?? 0);
  return divisions * 10000 + wins * 1000 + Math.min(999999, Math.max(0, peligroTieBreaker));
}

export function loadDailyLockoutRecord(
  dateKey: string = getDailyDateKeyUtc()
): DailyAttemptRecord | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const raw = window.localStorage.getItem(DAILY_LOCKOUT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Record<string, DailyAttemptRecord>;
    const record = parsed?.[dateKey];
    if (!record || record.dateKey !== dateKey) return null;
    return record;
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
