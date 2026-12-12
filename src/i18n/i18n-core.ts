import { translations, type TranslationKey } from './translations';
import type { Language, TranslationParams } from './types';

let currentLanguage: Language = 'uk';

export function getCurrentLanguage(): Language {
  return currentLanguage;
}

export function setCurrentLanguage(lang: Language): void {
  currentLanguage = lang;
}

export function getIntlLocale(lang: Language = currentLanguage): string {
  return lang === 'en' ? 'en-US' : 'uk-UA';
}

export function translate(
  key: TranslationKey,
  params?: TranslationParams,
  lang: Language = currentLanguage,
): string {
  const table = translations[lang] ?? translations.uk;
  let result = table[key] ?? translations.uk[key] ?? String(key);

  if (params) {
    for (const [paramKey, paramValue] of Object.entries(params)) {
      result = result.split(`{{${paramKey}}}`).join(String(paramValue));
    }
  }

  return result;
}

/**
 * Локалізує повідомлення валідації (Zod тощо) відповідно до поточної мови.
 */
export function localizeValidationMessage(
  message: string,
  field?: 'name' | 'email' | 'password',
): string {
  if (message === 'Пароль має містити щонайменше 10 символів') {
    return translate('validation.passwordMin');
  }
  if (message === 'Пароль занадто довгий') {
    return translate('validation.passwordMax');
  }
  if (message === 'Недопустимі керівні символи') {
    return translate('validation.controlChars');
  }
  const lower = message.toLowerCase();
  if (field === 'email' || lower.includes('invalid email')) {
    return translate('validation.invalidEmail');
  }
  if (field === 'name' && (lower.includes('2') || lower.includes('too small') || lower.includes('at least'))) {
    return translate('validation.nameMin');
  }
  if (field === 'password' && (lower.includes('too small') || lower.includes('>=1') || lower.includes('at least 1'))) {
    return translate('validation.passwordRequired');
  }
  return message;
}

