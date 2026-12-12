export interface QueryLoadingLike {
  isLoading: boolean;
  isPending?: boolean;
  fetchStatus?: string;
  data?: unknown;
}

/**
 * Визначає, чи очікує запит початкового завантаження або заблокований офлайн-паузою без кешованих даних.
 */
export function isQueryWaiting(query: QueryLoadingLike): boolean {
  if (query.isLoading) {
    return true;
  }
  return Boolean(query.isPending) && query.fetchStatus === 'paused' && query.data === undefined;
}

