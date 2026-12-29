const mockStates: unknown[] = [];
const mockRefs: Array<{ current: unknown }> = [];
const mockCleanups: Array<() => void> = [];
let stateIdx = 0;
let refIdx = 0;

jest.mock('react', () => {
  const actual = jest.requireActual('react');
  return {
    ...actual,
    useState: (initial: unknown) => {
      const idx = stateIdx++;
      if (!(idx in mockStates)) {
        mockStates[idx] = initial;
      }
      const setState = (next: unknown) => {
        mockStates[idx] = typeof next === 'function' ? (next as (prev: unknown) => unknown)(mockStates[idx]) : next;
      };
      return [mockStates[idx], setState];
    },
    useRef: (initial: unknown) => {
      const idx = refIdx++;
      if (!(idx in mockRefs)) {
        mockRefs[idx] = { current: initial };
      }
      return mockRefs[idx];
    },
    useEffect: (effect: () => void | (() => void)) => {
      const cleanup = effect();
      if (typeof cleanup === 'function') {
        mockCleanups.push(cleanup);
      }
    },
    useCallback: <T extends (...args: never[]) => unknown>(fn: T) => fn,
  };
});

import { useManualRefresh } from '../use-manual-refresh';

function resetHooks() {
  mockStates.length = 0;
  mockRefs.length = 0;
  mockCleanups.length = 0;
  stateIdx = 0;
  refIdx = 0;
}

function renderHook(onRefresh: () => Promise<unknown> | void) {
  stateIdx = 0;
  refIdx = 0;
  return useManualRefresh(onRefresh);
}

describe('useManualRefresh', () => {
  beforeEach(() => {
    resetHooks();
  });

  it('toggles refreshing true during manual refresh and back to false on resolve', async () => {
    let resolveFn: () => void = () => {};
    const pending = new Promise<void>((resolve) => {
      resolveFn = resolve;
    });

    const initial = renderHook(() => pending);
    expect(initial.refreshing).toBe(false);

    const promise = initial.onRefresh();
    expect(mockStates[0]).toBe(true);

    resolveFn();
    await promise;
    expect(mockStates[0]).toBe(false);
  });

  it('resets refreshing to false even when onRefresh rejects', async () => {
    const initial = renderHook(async () => {
      throw new Error('network failed');
    });

    await expect(initial.onRefresh()).rejects.toThrow('network failed');
    expect(mockStates[0]).toBe(false);
  });

  it('does not update state after unmount', async () => {
    let resolveFn: () => void = () => {};
    const pending = new Promise<void>((resolve) => {
      resolveFn = resolve;
    });

    const initial = renderHook(() => pending);
    const promise = initial.onRefresh();
    expect(mockStates[0]).toBe(true);

    // Simulate unmount
    mockCleanups.forEach((fn) => fn());
    resolveFn();
    await promise;
    // Remains true because mountedRef.current became false before finally
    expect(mockStates[0]).toBe(true);
  });
});
