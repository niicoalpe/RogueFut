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
