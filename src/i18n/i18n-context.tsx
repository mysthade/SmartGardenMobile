import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  getCurrentLanguage,
  getIntlLocale,
  setCurrentLanguage,
  translate,
} from './i18n-core';
import { getStoredLanguage, setStoredLanguage } from './language-storage';
import type { TranslationKey } from './translations';
import type { Language, TranslationParams } from './types';

export interface I18nContextValue {
  language: Language;
  locale: string;
  hasExplicitPreference: boolean;
  setLanguage: (lang: Language) => void;
  toggleLanguage: () => void;
  t: (key: TranslationKey, params?: TranslationParams) => string;
}

const I18nContext = createContext<I18nContextValue | null>(null);

export function I18nProvider({ children }: { children: ReactNode }) {
  const [language, setLanguageState] = useState<Language>(() => getCurrentLanguage());
  const [hasExplicitPreference, setHasExplicitPreference] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const stored = await getStoredLanguage();
      if (!cancelled && stored) {
        setHasExplicitPreference(true);
        setCurrentLanguage(stored);
        setLanguageState(stored);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const setLanguage = useCallback((next: Language) => {
    setHasExplicitPreference(true);
    setCurrentLanguage(next);
    setLanguageState(next);
    void setStoredLanguage(next);
  }, []);

  const toggleLanguage = useCallback(() => {
    const next: Language = getCurrentLanguage() === 'uk' ? 'en' : 'uk';
    setHasExplicitPreference(true);
    setCurrentLanguage(next);
    setLanguageState(next);
    void setStoredLanguage(next);
  }, []);

  const t = useCallback(
    (key: TranslationKey, params?: TranslationParams) => translate(key, params, language),
    [language],
  );

  const locale = getIntlLocale(language);

  const value = useMemo<I18nContextValue>(
    () => ({
      language,
      locale,
      hasExplicitPreference,
      setLanguage,
      toggleLanguage,
      t,
    }),
    [language, locale, hasExplicitPreference, setLanguage, toggleLanguage, t],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

/**
 * Повертає контекст локалізації; поза I18nProvider (наприклад, у ізольованих тестах)
 * повертає безпечний fallback із поточною мовою модуля.
 */
export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (ctx) {
    return ctx;
  }

  const lang = getCurrentLanguage();
  return {
    language: lang,
    locale: getIntlLocale(lang),
    hasExplicitPreference: false,
    setLanguage: (next: Language) => {
      setCurrentLanguage(next);
      void setStoredLanguage(next);
    },
    toggleLanguage: () => {
      const next: Language = getCurrentLanguage() === 'uk' ? 'en' : 'uk';
      setCurrentLanguage(next);
      void setStoredLanguage(next);
    },
    t: (key: TranslationKey, params?: TranslationParams) => translate(key, params, lang),
  };
}

