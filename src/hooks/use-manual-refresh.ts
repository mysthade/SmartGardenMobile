import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Керує станом `refreshing` для <RefreshControl> лише під час ручного pull-to-refresh.
 * Усуває баг iOS UIRefreshControl, коли фоновий `isRefetching` з React Query
 * (після інвалідації кешу або повернення з редактора) опускає весь список донизу.
 */
export function useManualRefresh(onRefresh: () => Promise<unknown> | void) {
  const [refreshing, setRefreshing] = useState(false);
  const mountedRef = useRef(true);
  const onRefreshRef = useRef(onRefresh);
  onRefreshRef.current = onRefresh;

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await onRefreshRef.current();
    } finally {
      if (mountedRef.current) {
        setRefreshing(false);
      }
    }
  }, []);

  return { refreshing, onRefresh: handleRefresh };
}

