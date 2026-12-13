import NetInfo, { type NetInfoState } from '@react-native-community/netinfo';
import { onlineManager, useQueryClient } from '@tanstack/react-query';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { AppState, type AppStateStatus } from 'react-native';

export interface NetworkContextValue {
  /** Чи підключений пристрій до мережі (Wi-Fi / Cellular). */
  isConnected: boolean;
  /** Чи доступний реальний інтернет (null поки не визначено). */
  isInternetReachable: boolean | null;
  /** true, якщо пристрій офлайн або інтернет недоступний. */
  isOffline: boolean;
  /** true під час ручної перевірки з'єднання. */
  isChecking: boolean;
  /** true, коли початкова перевірка стану мережі вже завершилася. */
  isInitialized: boolean;
  /** Чи дозволив користувач тимчасовий перегляд кешованих даних в офлайні. */
  allowOfflineBrowsing: boolean;
  setAllowOfflineBrowsing: (allow: boolean) => void;
  /** Ручна перевірка підключення; повертає true, якщо мережа доступна. */
  retryConnection: () => Promise<boolean>;
}

const NetworkContext = createContext<NetworkContextValue | null>(null);

export function computeIsOffline(state: Pick<NetInfoState, 'isConnected' | 'isInternetReachable'>): boolean {
  if (state.isConnected === false) return true;
  if (state.isInternetReachable === false) return true;
  return false;
}

export function NetworkProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [isConnected, setIsConnected] = useState<boolean>(true);
  const [isInternetReachable, setIsInternetReachable] = useState<boolean | null>(true);
  const [isChecking, setIsChecking] = useState<boolean>(false);
  const [isInitialized, setIsInitialized] = useState<boolean>(false);
  const [allowOfflineBrowsing, setAllowOfflineBrowsing] = useState<boolean>(false);

  const wasOfflineRef = useRef<boolean>(false);

  const applyNetState = useCallback(
    (state: NetInfoState) => {
      const connected = state.isConnected ?? true;
      const reachable = state.isInternetReachable ?? null;
      const offline = computeIsOffline({ isConnected: connected, isInternetReachable: reachable });

      setIsConnected(connected);
      setIsInternetReachable(reachable);
      setIsInitialized(true);
      onlineManager.setOnline(!offline);

      if (wasOfflineRef.current && !offline) {
        setAllowOfflineBrowsing(false);
        void queryClient.refetchQueries({ type: 'active' });
      }
      wasOfflineRef.current = offline;
      return !offline;
    },
    [queryClient],
  );

  useEffect(() => {
    let mounted = true;
    let safetyTimer: ReturnType<typeof setTimeout> | null = setTimeout(() => {
      safetyTimer = null;
      if (mounted) {
        setIsInitialized(true);
      }
    }, 400);

    const clearSafetyTimer = () => {
      if (safetyTimer !== null) {
        clearTimeout(safetyTimer);
        safetyTimer = null;
      }
    };

    void NetInfo.fetch()
      .then((state) => {
        clearSafetyTimer();
        if (mounted) {
          applyNetState(state);
        }
      })
      .catch(() => {
        clearSafetyTimer();
        if (mounted) {
          setIsInitialized(true);
        }
      });

    const unsubscribe = NetInfo.addEventListener((state) => {
      clearSafetyTimer();
      if (mounted) {
        applyNetState(state);
      }
    });

    let lastAppState: AppStateStatus = AppState.currentState;
    const appStateSub = AppState.addEventListener('change', (nextState) => {
      const returnedToActive = lastAppState !== 'active' && nextState === 'active';
      lastAppState = nextState;
      if (!returnedToActive || !mounted) {
        return;
      }
      const refreshPromise =
        typeof NetInfo.refresh === 'function' ? NetInfo.refresh() : NetInfo.fetch();
      void refreshPromise
        .then((state) => {
          if (!mounted) return;
          const online = applyNetState(state);
          if (online) {
            void queryClient.refetchQueries({
              type: 'active',
              predicate: (q) => q.state.status === 'error',
            });
          }
        })
        .catch(() => {
          // ignore
        });
    });

    return () => {
      mounted = false;
      clearSafetyTimer();
      unsubscribe();
      appStateSub.remove();
    };
  }, [applyNetState, queryClient]);

  const retryConnection = useCallback(async (): Promise<boolean> => {
    setIsChecking(true);
    try {
      const state = typeof NetInfo.refresh === 'function' ? await NetInfo.refresh() : await NetInfo.fetch();
      const online = applyNetState(state);
      if (online) {
        void queryClient.refetchQueries({ type: 'active' });
      }
      return online;
    } catch {
      return false;
    } finally {
      setIsChecking(false);
    }
  }, [applyNetState, queryClient]);

  const isOffline = computeIsOffline({ isConnected, isInternetReachable });

  const value = useMemo<NetworkContextValue>(
    () => ({
      isConnected,
      isInternetReachable,
      isOffline,
      isChecking,
      isInitialized,
      allowOfflineBrowsing,
      setAllowOfflineBrowsing,
      retryConnection,
    }),
    [
      isConnected,
      isInternetReachable,
      isOffline,
      isChecking,
      isInitialized,
      allowOfflineBrowsing,
      retryConnection,
    ],
  );

  return <NetworkContext.Provider value={value}>{children}</NetworkContext.Provider>;
}

export function useNetwork(): NetworkContextValue {
  const ctx = useContext(NetworkContext);
  if (!ctx) {
    throw new Error('useNetwork must be used within NetworkProvider');
  }
  return ctx;
}

