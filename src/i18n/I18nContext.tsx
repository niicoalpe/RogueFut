import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import type { TranslationKey } from './es';
import {
  detectInitialLanguage,
  formatDate as formatDateIntl,
  formatNumber as formatNumberIntl,
  formatRegionName as formatRegionNameIntl,
  formatTime as formatTimeIntl,
  formatUtcDateKey as formatUtcDateKeyIntl,
  getLocale,
  type Language,
  saveLanguage,
  translate,
  type TranslationVars,
} from './format';

export type TranslateFn = (key: TranslationKey, vars?: TranslationVars) => string;

export interface I18nContextValue {
  lang: Language;
  setLang: (lang: Language) => void;
  locale: string;
  t: TranslateFn;
  formatNumber: (value: number, options?: Intl.NumberFormatOptions) => string;
  formatDate: (
    date: Date | number | string,
    options?: Intl.DateTimeFormatOptions
  ) => string;
  formatUtcDateKey: (
    dateKey: string,
    options?: Intl.DateTimeFormatOptions
  ) => string;
  formatTime: (
    date: Date | number,
    options?: Intl.DateTimeFormatOptions
  ) => string;
  formatRegionName: (countryCode: string, fallback?: string) => string;
}

function createContextValue(
  lang: Language,
  setLang: (lang: Language) => void
): I18nContextValue {
  return {
    lang,
    setLang,
    locale: getLocale(lang),
    t: (key, vars) => translate(lang, key, vars),
    formatNumber: (value, options) => formatNumberIntl(value, lang, options),
    formatDate: (date, options) => formatDateIntl(date, lang, options),
    formatUtcDateKey: (dateKey, options) =>
      formatUtcDateKeyIntl(dateKey, lang, options),
    formatTime: (date, options) => formatTimeIntl(date, lang, options),
    formatRegionName: (countryCode, fallback) =>
      formatRegionNameIntl(countryCode, lang, fallback),
  };
}

const FALLBACK_CONTEXT: I18nContextValue = createContextValue(
  detectInitialLanguage(),
  saveLanguage
);

const I18nContext = createContext<I18nContextValue>(FALLBACK_CONTEXT);

export const I18nProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [lang, setLangState] = useState<Language>(() => detectInitialLanguage());

  const setLang = useCallback((nextLang: Language) => {
    setLangState(nextLang);
    saveLanguage(nextLang);
  }, []);

  useEffect(() => {
    saveLanguage(lang);
    if (typeof document !== 'undefined') {
      document.documentElement.lang = lang;
    }
  }, [lang]);

  const value = useMemo(() => createContextValue(lang, setLang), [lang, setLang]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
};

export function useI18n(): I18nContextValue {
  return useContext(I18nContext);
}

export function useT(): TranslateFn {
  return useContext(I18nContext).t;
}
