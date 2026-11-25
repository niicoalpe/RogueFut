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

export type DailyUiLang = 'es' | 'en';

export interface DailyModifierLocalizedText {
  title: string;
  description: string;
}

export const DAILY_MODIFIER_TEXTS: Record<
  DailyModifierId,
  Record<DailyUiLang, DailyModifierLocalizedText>
> = {
  DIA_DEL_BARRO: {
    es: {
      title: 'Día del Barro',
      description: 'Tus cromos ganan +15 Físico y pierden 10 Calidad.',
    },
    en: {
      title: 'Muddy Pitch',
      description: 'Your cards gain +15 Physical and lose 10 Quality.',
    },
  },
  FIEBRE_DE_GOLES: {
    es: {
      title: 'Fiebre de Goles',
      description:
        'El rival marca 1 gol más en cada partido, pero todas tus jugadas tienen ×1,3 de Mult.',
    },
    en: {
      title: 'Goal Fever',
      description:
        'The rival scores 1 more goal each match, but all your plays get ×1.3 Mult.',
    },
  },
  BOLSILLOS_LLENOS: {
    es: {
      title: 'Bolsillos Llenos',
      description:
        'Empiezas con 10 monedas (4 más de lo normal), pero la Barra Rival sube un 15 %.',
    },
    en: {
      title: 'Deep Pockets',
      description:
        'You start with 10 coins (4 more than usual), but the Rival Bar rises 15%.',
    },
  },
  CESPED_RAPIDO: {
    es: {
      title: 'Césped Rápido',
      description:
        'Todas tus jugadas ganan +25 de Pegada base, pero la Barra Rival sube un 15 %.',
    },
    en: {
      title: 'Fast Turf',
      description:
        'All your plays gain +25 base PEGADA, but the Rival Bar rises 15%.',
    },
  },
  ESTADIO_CALDERA: {
    es: {
      title: 'Estadio Caldera',
      description:
        'Todas tus jugadas suman +0,35 de Mult y +10 de Mentalidad, pero tus cromos pierden 10 Físico.',
    },
    en: {
      title: 'Cauldron Stadium',
      description:
        'All your plays add +0.35 Mult and +10 Mentality, but your cards lose 10 Physical.',
    },
  },
};

const DAILY_MODIFIER_ORDER: readonly DailyModifierId[] = [
  'DIA_DEL_BARRO',
  'FIEBRE_DE_GOLES',
  'BOLSILLOS_LLENOS',
  'CESPED_RAPIDO',
  'ESTADIO_CALDERA',
] as const;

interface DailyModifierSpec {
  id: DailyModifierId;
  title: string;
  description: string;
}

export const DAILY_MODIFIERS: readonly DailyModifierSpec[] =
  DAILY_MODIFIER_ORDER.map((id) => ({
    id,
    title: DAILY_MODIFIER_TEXTS[id].es.title,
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
  for (const id of DAILY_MODIFIER_ORDER) {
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
