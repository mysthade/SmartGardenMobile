import { useNetwork } from '@/src/features/network/network-context';
import { harvestOfflineStore } from '@/src/features/harvests/lib/harvest-offline-store';
import { harvestUsageStore } from '@/src/features/harvests/lib/harvest-usage-store';
import { useGardenPlannerStore } from '@/src/features/planner/store/use-planner-store';
import { useZoneEditorStore } from '@/src/features/zone-editor/store';
import { api } from '@/src/lib/api';
import { isNetworkError, isTransientServerError } from '@/src/lib/api-errors';
import { refreshTokenStore, tokenStore } from '@/src/lib/token-store';
import { useCallback, useContext, useEffect, useMemo, useRef, useState, createContext, type ReactNode } from 'react';
import { AppState, type AppStateStatus } from 'react-native';
import { useQueryClient } from '@tanstack/react-query';
import type { UserPublicDto } from '@smart-garden/types';

type AuthStatus = 'loading' | 'authenticated' | 'anonymous';

type AuthContextValue = {
  status: AuthStatus;
  user: UserPublicDto | null;
  pendingOfflineRestore: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<string>;
  logout: () => Promise<void>;
  setUser: (user: UserPublicDto | null) => void;
  retryRestoreSession: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const { isOffline } = useNetwork();
  const isOfflineRef = useRef(isOffline);
  isOfflineRef.current = isOffline;

  const [status, setStatus] = useState<AuthStatus>('loading');
  const [user, setUser] = useState<UserPublicDto | null>(null);
  const [pendingOfflineRestore, setPendingOfflineRestore] = useState(false);
  const restoringRef = useRef(false);
  const pendingOfflineRestoreRef = useRef(pendingOfflineRestore);
  pendingOfflineRestoreRef.current = pendingOfflineRestore;

  const resetClientCaches = useCallback(async () => {
    useGardenPlannerStore.getState().reset();
    useZoneEditorStore.getState().reset();
    await Promise.all([harvestOfflineStore.clear(), harvestUsageStore.clear()]);
    await queryClient.cancelQueries();
    queryClient.clear();
  }, [queryClient]);

  const clearClientState = useCallback(async () => {
    api.resetAuthState();
    tokenStore.clear();
    setUser(null);
    setPendingOfflineRestore(false);
    setStatus('anonymous');
    await resetClientCaches();
    await refreshTokenStore.clear();
  }, [resetClientCaches]);

  /** Restore session from the stored refresh token (mobile JSON transport). */
  const restoreSession = useCallback(async () => {
    if (restoringRef.current) {
      return;
    }
    restoringRef.current = true;
    try {
      const refreshToken = await refreshTokenStore.get();
      if (!refreshToken) {
        setPendingOfflineRestore(false);
        setStatus('anonymous');
        return;
      }
      if (isOfflineRef.current) {
        setPendingOfflineRestore(true);
        setStatus('anonymous');
        return;
      }
      try {
        const result = await api.refresh({ clientType: 'mobile', refreshToken });
        tokenStore.set(result.accessToken);
        setUser(result.user);
        setPendingOfflineRestore(false);
        setStatus('authenticated');
      } catch (error) {
        if (isOfflineRef.current || isNetworkError(error) || isTransientServerError(error)) {
          // Не видаляємо refreshToken при відсутності інтернету або 5xx/cold-start — відновимо сесію автоматично
          setPendingOfflineRestore(true);
          setStatus('anonymous');
        } else {
          await clearClientState();
        }
      }
    } finally {
      restoringRef.current = false;
    }
  }, [clearClientState]);

  useEffect(() => {
    void restoreSession();
  }, [restoreSession]);

  // Автоматично відновлюємо сесію, щойно з'явиться інтернет
  useEffect(() => {
    if (!isOffline && pendingOfflineRestore) {
      void restoreSession();
    }
  }, [isOffline, pendingOfflineRestore, restoreSession]);

  // При поверненні з фону перевіряємо, чи потрібно відновити сесію
  useEffect(() => {
    let lastState: AppStateStatus = AppState.currentState;
    const sub = AppState.addEventListener('change', (nextState) => {
      const returnedToForeground = lastState !== 'active' && nextState === 'active';
      lastState = nextState;
      if (returnedToForeground && pendingOfflineRestoreRef.current && !isOfflineRef.current) {
        void restoreSession();
      }
    });
    return () => sub.remove();
  }, [restoreSession]);

  useEffect(() => {
    return api.bindAuthHandlers({
      onAccessToken: (token) => {
        tokenStore.set(token);
      },
      onAuthFailure: () => {
        if (isOfflineRef.current) {
          setPendingOfflineRestore(true);
          return;
        }
        void clearClientState();
      },
    });
  }, [clearClientState]);

  const login = useCallback(
    async (email: string, password: string) => {
      api.resetAuthState();
      await resetClientCaches();
      const result = await api.login({ email, password, clientType: 'mobile' });
      tokenStore.set(result.tokens.accessToken);
      if (result.tokens.refreshToken) {
        await refreshTokenStore.set(result.tokens.refreshToken);
      }
      setUser(result.user);
      setPendingOfflineRestore(false);
      setStatus('authenticated');
    },
    [resetClientCaches],
  );

  const register = useCallback(async (name: string, email: string, password: string) => {
    const result = await api.register({ name, email, password });
    return result.message;
  }, []);

  const logout = useCallback(async () => {
    const currentAccessToken = tokenStore.get();
    await clearClientState();
    if (currentAccessToken) {
      void api.logout({ accessToken: currentAccessToken, timeoutMs: 4_000 }).catch(() => {});
    }
  }, [clearClientState]);

  const value = useMemo(
    () => ({
      status,
      user,
      pendingOfflineRestore,
      login,
      register,
      logout,
      setUser,
      retryRestoreSession: restoreSession,
    }),
    [status, user, pendingOfflineRestore, login, register, logout, restoreSession],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return ctx;
}
