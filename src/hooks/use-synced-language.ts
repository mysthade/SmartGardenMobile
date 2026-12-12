import { useCallback } from 'react';
import { useAuth } from '@/src/features/auth/auth-context';
import { useNetwork } from '@/src/features/network/network-context';
import { useI18n, type Language } from '@/src/i18n';
import { api } from '@/src/lib/api';

/**
 * Повертає поточну мову та функцію зміни мови, яка при активній онлайн-сесії
 * синхронізує preferredLanguage із профілем користувача на сервері.
 */
export function useSyncedLanguage() {
  const { language, setLanguage, t, locale } = useI18n();
  const { status, setUser } = useAuth();
  const { isOffline } = useNetwork();

  const changeLanguage = useCallback(
    (next: Language) => {
      setLanguage(next);
      if (status === 'authenticated' && !isOffline) {
        void api
          .updateProfile({ preferredLanguage: next })
          .then((updatedUser) => {
            setUser(updatedUser);
          })
          .catch(() => {
            // Локальна мова вже збережена; не блокуємо користувача при збої мережі
          });
      }
    },
    [isOffline, setLanguage, setUser, status],
  );

  return {
    language,
    locale,
    t,
    changeLanguage,
    toggleLanguage: () => changeLanguage(language === 'uk' ? 'en' : 'uk'),
  };
}

