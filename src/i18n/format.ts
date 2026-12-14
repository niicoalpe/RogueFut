import { PLAYBOOK_COMBO_RULES } from '../core/rulesMetadata';
import type { RivalElementalArchetype } from '../core/rivalThemes';
import type { SkipRewardType } from '../core/types';
import { en } from './en';
import { es, type TranslationKey } from './es';

export type Language = 'es' | 'en';

export type TranslationVars = Record<string, string | number>;

export const LANGUAGE_STORAGE_KEY = 'roguefut_lang_v1';

const DICTIONARIES: Record<Language, Record<TranslationKey, string>> = {
  es,
  en,
};

export function getLocale(lang: Language): string {
  return lang === 'es' ? 'es-ES' : 'en-US';
}

export function detectInitialLanguage(): Language {
  try {
    if (typeof localStorage !== 'undefined') {
      const saved = localStorage.getItem(LANGUAGE_STORAGE_KEY);
      if (saved === 'es' || saved === 'en') {
        return saved;
      }
    }
  } catch {
    // Ignorar errores de acceso a localStorage en contextos restringidos
  }

  try {
    if (typeof navigator !== 'undefined') {
      const browserLang = (
        navigator.languages?.[0] ??
        navigator.language ??
        ''
      )
        .trim()
        .toLowerCase();
      if (browserLang.startsWith('es')) {
        return 'es';
      }
    }
  } catch {
    // Fallback seguro a inglés
  }

  return 'en';
}

export function saveLanguage(lang: Language): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(LANGUAGE_STORAGE_KEY, lang);
    }
  } catch {
    // Ignorar errores de escritura en localStorage
  }
}

export function translate(
  lang: Language,
  key: TranslationKey,
  vars?: TranslationVars
): string {
  const dict = DICTIONARIES[lang] ?? es;
  const template = dict[key] ?? es[key] ?? key;
  if (!vars) return template;

  return template.replace(/\{([a-zA-Z0-9_]+)\}/g, (match, token: string) => {
    if (Object.prototype.hasOwnProperty.call(vars, token)) {
      return String(vars[token]);
    }
    return match;
  });
}

export function formatNumber(
  value: number,
  lang: Language,
  options?: Intl.NumberFormatOptions
): string {
  try {
    return new Intl.NumberFormat(getLocale(lang), options).format(value);
  } catch {
    return String(value);
  }
}

export function formatDate(
  date: Date | number | string,
  lang: Language,
  options?: Intl.DateTimeFormatOptions
): string {
  const parsed = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(parsed.getTime())) {
    return String(date);
  }

  try {
    return new Intl.DateTimeFormat(getLocale(lang), options).format(parsed);
  } catch {
    return parsed.toISOString().slice(0, 10);
  }
}

export function formatUtcDateKey(
  dateKey: string,
  lang: Language,
  options?: Intl.DateTimeFormatOptions
): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey.trim());
  if (!match) {
    return formatDate(dateKey, lang, options);
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const utcDate = new Date(Date.UTC(year, month - 1, day));

  try {
    return new Intl.DateTimeFormat(getLocale(lang), {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      timeZone: 'UTC',
      ...options,
    }).format(utcDate);
  } catch {
    return dateKey;
  }
}

export function formatTime(
  date: Date | number,
  lang: Language,
  options?: Intl.DateTimeFormatOptions
): string {
  const parsed = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(parsed.getTime())) {
    return '';
  }

  try {
    return new Intl.DateTimeFormat(getLocale(lang), {
      hour: '2-digit',
      minute: '2-digit',
      ...options,
    }).format(parsed);
  } catch {
    return `${String(parsed.getHours()).padStart(2, '0')}:${String(parsed.getMinutes()).padStart(2, '0')}`;
  }
}

export function formatRegionName(
  countryCode: string,
  lang: Language,
  fallback?: string
): string {
  const normalized = countryCode.trim().toUpperCase();
  if (!normalized) return fallback ?? countryCode;

  try {
    if (typeof Intl !== 'undefined' && typeof Intl.DisplayNames === 'function') {
      const displayNames = new Intl.DisplayNames([getLocale(lang)], {
        type: 'region',
      });
      const resolved = displayNames.of(normalized);
      if (resolved) return resolved;
    }
  } catch {
    // Fallback al nombre provisto o código ISO
  }

  return fallback ?? normalized;
}

export type DivisionTierKey =
  | 'divisions.tier1'
  | 'divisions.tier2'
  | 'divisions.tier3'
  | 'divisions.tier4';

export type DivisionNameKey =
  | 'divisions.name1'
  | 'divisions.name2'
  | 'divisions.name3'
  | 'divisions.name4';

export function getDivisionTierKey(division: number): DivisionTierKey {
  const clamped = Math.max(1, Math.min(4, Math.round(division)));
  return `divisions.tier${clamped}` as DivisionTierKey;
}

export function getDivisionNameKey(division: number): DivisionNameKey {
  const clamped = Math.max(1, Math.min(4, Math.round(division)));
  return `divisions.name${clamped}` as DivisionNameKey;
}

export function formatOrdinal(n: number, lang: Language): string {
  const safe = Math.max(0, Math.round(n));
  if (lang === 'es') {
    return `${safe}º`;
  }
  const mod100 = safe % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${safe}th`;
  switch (safe % 10) {
    case 1:
      return `${safe}st`;
    case 2:
      return `${safe}nd`;
    case 3:
      return `${safe}rd`;
    default:
      return `${safe}th`;
  }
}

export function localizeElementLabel(
  archetype: RivalElementalArchetype,
  lang: Language
): string {
  const key = `rival.element.${archetype}` as TranslationKey;
  return translate(lang, key);
}

const BOSS_NAME_KEY_MAP: Readonly<Record<string, TranslationKey>> = {
  'Barro F.C.': 'rival.boss.barro',
  'Club de los Petrodólares': 'rival.boss.petrodolares',
  'Equipo del Régimen': 'rival.boss.regimen',
  'Galácticos Continentales': 'rival.boss.galacticos',
};

export function localizeRivalName(name: string, lang: Language): string {
  const key = BOSS_NAME_KEY_MAP[name];
  return key ? translate(lang, key) : name;
}

const REVULSIVO_KEY_MAP: Readonly<
  Record<string, { nameKey: TranslationKey; descKey: TranslationKey }>
> = {
  'rev-sprint-final': {
    nameKey: 'revulsivo.sprintFinal.name',
    descKey: 'revulsivo.sprintFinal.desc',
  },
  'rev-chilena': {
    nameKey: 'revulsivo.chilena.name',
    descKey: 'revulsivo.chilena.desc',
  },
  'rev-marcaje': {
    nameKey: 'revulsivo.marcaje.name',
    descKey: 'revulsivo.marcaje.desc',
  },
};

export function localizeRevulsivo(
  rev: { id: string; name: string; description: string; value?: number },
  lang: Language
): { name: string; description: string } {
  const keys = REVULSIVO_KEY_MAP[rev.id];
  if (!keys) return { name: rev.name, description: rev.description };
  const params =
    rev.id === 'rev-sprint-final'
      ? { value: Math.round(rev.value ?? 35) }
      : undefined;
  return {
    name: translate(lang, keys.nameKey),
    description: translate(lang, keys.descKey, params),
  };
}

export function localizeSkipReward(
  choice: { type: SkipRewardType; title: string; description: string },
  lang: Language
): { title: string; description: string } {
  const titleKey = `shop.skip.${choice.type}.title` as TranslationKey;
  const descKey = `shop.skip.${choice.type}.desc` as TranslationKey;
  return {
    title: translate(lang, titleKey),
    description: translate(lang, descKey),
  };
}

const COMBO_ID_TO_PLAYBOOK_ID: Readonly<Record<string, string>> = {
  CONTRAGOLPE_DIRECTO: 'contragolpe-directo',
  PARED_CORTA: 'pared-corta',
  DOBLE_DELANTERO: 'doble-delantero',
  JUGADA_DE_PIZARRA: 'jugada-pizarra',
  TIKI_TAKA_TOTAL: 'tiki-taka-total',
  ASEDIO_DESESPERADA: 'asedio-masivo',
  CONTRAGOLPE_LETAL: 'contragolpe-letal',
  TRANSICION_PERFECTA: 'transicion-perfecta',
  TRIDENTE_OFENSIVO: 'tridente-ofensivo',
  CONTROL_TOTAL: 'control-total',
  QUIMICA_CANTERA: 'quimica-cantera',
  SOCIEDAD_GALACTICA: 'sociedad-galactica',
  MURO_INFRANQUEABLE: 'muro-infranqueable',
  TANQUE_ROMPEDOR: 'tanque-rompedor',
};

export function localizeComboName(
  combo: { id: string; name: string },
  lang: Language
): string {
  const playbookId = COMBO_ID_TO_PLAYBOOK_ID[combo.id];
  const rule = playbookId ? PLAYBOOK_COMBO_RULES[playbookId] : undefined;
  return rule ? rule.title[lang] : combo.name;
}
