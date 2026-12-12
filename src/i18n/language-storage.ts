import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import type { Language } from './types';

const LANGUAGE_KEY = 'sg_language';

function isValidLanguage(value: string | null): value is Language {
  return value === 'uk' || value === 'en';
}

/**
 * Читає збережену мову інтерфейсу (SecureStore на нативі, localStorage на вебі).
 */
export async function getStoredLanguage(): Promise<Language | null> {
  try {
    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined' && window.localStorage) {
        const stored = window.localStorage.getItem(LANGUAGE_KEY);
        return isValidLanguage(stored) ? stored : null;
      }
      return null;
    }
    const stored = await SecureStore.getItemAsync(LANGUAGE_KEY);
    return isValidLanguage(stored) ? stored : null;
  } catch {
    return null;
  }
}

/**
 * Зберігає вибір мови інтерфейсу (uk / en).
 */
export async function setStoredLanguage(lang: Language): Promise<void> {
  try {
    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(LANGUAGE_KEY, lang);
      }
      return;
    }
    await SecureStore.setItemAsync(LANGUAGE_KEY, lang);
  } catch {
    // Ignore storage errors (e.g. private mode / restricted environment)
  }
}
