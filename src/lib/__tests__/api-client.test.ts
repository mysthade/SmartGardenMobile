import { ApiClientError, createApiClient } from '@smart-garden/api-client';
import { isNetworkError } from '../api-errors';

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('ApiClient resilience & auth lifecycle', () => {
  it('aborts hanging requests when defaultTimeoutMs elapses and surfaces a network timeout error', async () => {
    const fetchImpl = ((_url: string, init?: RequestInit) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener(
          'abort',
          () => {
            const err = new Error('Aborted');
            err.name = 'AbortError';
            reject(err);
          },
          { once: true },
        );
      })) as unknown as typeof fetch;

    const client = createApiClient({
      baseUrl: 'http://localhost:3001',
      clientType: 'mobile',
      defaultTimeoutMs: 25,
      fetchImpl,
    });

    await expect(client.request('/api/v1/gardens', { retries: 0 })).rejects.toThrow(
      'Request timed out',
    );

    try {
      await client.request('/api/v1/gardens', { retries: 0 });
    } catch (err) {
      expect(isNetworkError(err)).toBe(true);
    }
  });

  it('retries GET requests on HTTP 503 cold-start responses and succeeds', async () => {
    let attempts = 0;
    const fetchImpl = (() => {
      attempts += 1;
      if (attempts === 1) {
        return Promise.resolve(jsonResponse(503, { message: 'Starting up' }));
      }
      return Promise.resolve(
        jsonResponse(200, { data: [], meta: { nextCursor: null, hasMore: false, limit: 50 } }),
      );
    }) as unknown as typeof fetch;

    const client = createApiClient({
      baseUrl: 'http://localhost:3001',
      clientType: 'mobile',
      fetchImpl,
    });

    const result = await client.request<{ data: unknown[] }>('/api/v1/gardens', {
      retryDelayMs: 5,
    });

    expect(attempts).toBe(2);
    expect(result.data).toEqual([]);
  });

  it('does not retry non-idempotent POST requests on HTTP 503', async () => {
    let attempts = 0;
    const fetchImpl = (() => {
      attempts += 1;
      return Promise.resolve(jsonResponse(503, { message: 'Gateway Timeout' }));
    }) as unknown as typeof fetch;

    const client = createApiClient({
      baseUrl: 'http://localhost:3001',
      clientType: 'mobile',
      fetchImpl,
    });

    await expect(client.createGarden({ name: 'My Garden' })).rejects.toThrow('HTTP 503');
    expect(attempts).toBe(1);
  });

  it('does NOT trigger onAuthFailure when refresh fails due to network error, timeout, or 503', async () => {
    const onAuthFailure = jest.fn();

    const networkFailClient = createApiClient({
      baseUrl: 'http://localhost:3001',
      clientType: 'mobile',
      getRefreshToken: () => 'valid-refresh-token',
      onAuthFailure,
      fetchImpl: (() => Promise.reject(new Error('Network request failed'))) as unknown as typeof fetch,
    });

    await expect(networkFailClient.refresh()).rejects.toThrow('Network request failed');
    expect(onAuthFailure).not.toHaveBeenCalled();

    const gatewayFailClient = createApiClient({
      baseUrl: 'http://localhost:3001',
      clientType: 'mobile',
      getRefreshToken: () => 'valid-refresh-token',
      onAuthFailure,
      fetchImpl: (() =>
        Promise.resolve(jsonResponse(503, { message: 'Service Unavailable' }))) as unknown as typeof fetch,
    });

    await expect(gatewayFailClient.refresh()).rejects.toThrow('HTTP 503');
    expect(onAuthFailure).not.toHaveBeenCalled();
  });

  it('triggers onAuthFailure when refresh fails with HTTP 401 ApiClientError', async () => {
    const onAuthFailure = jest.fn();
    const client = createApiClient({
      baseUrl: 'http://localhost:3001',
      clientType: 'mobile',
      getRefreshToken: () => 'expired-refresh-token',
      onAuthFailure,
      fetchImpl: (() =>
        Promise.resolve(
          jsonResponse(401, {
            statusCode: 401,
            code: 'UNAUTHORIZED',
            message: 'Invalid refresh token',
            requestId: 'req-1',
          }),
        )) as unknown as typeof fetch,
    });

    await expect(client.refresh()).rejects.toBeInstanceOf(ApiClientError);
    expect(onAuthFailure).toHaveBeenCalledTimes(1);
  });

  it('awaits async onRefreshToken before resolving refresh()', async () => {
    let persisted = false;
    const client = createApiClient({
      baseUrl: 'http://localhost:3001',
      clientType: 'mobile',
      getRefreshToken: () => 'old-token',
      onRefreshToken: async () => {
        await new Promise((r) => setTimeout(r, 10));
        persisted = true;
      },
      fetchImpl: (() =>
        Promise.resolve(
          jsonResponse(200, {
            accessToken: 'new-access',
            refreshToken: 'new-refresh',
            expiresIn: 900,
            tokenType: 'Bearer',
            user: { id: 'u1' },
          }),
        )) as unknown as typeof fetch,
    });

    await client.refresh();
    expect(persisted).toBe(true);
  });

  it('resetAuthState prevents a stale in-flight 401 refresh failure from calling onAuthFailure', async () => {
    const onAuthFailure = jest.fn();
    let resolveFetch!: (res: Response) => void;
    let notifyFetchStarted!: () => void;
    const fetchStarted = new Promise<void>((resolve) => {
      notifyFetchStarted = resolve;
    });

    const fetchImpl = (() =>
      new Promise<Response>((resolve) => {
        resolveFetch = resolve;
        notifyFetchStarted();
      })) as unknown as typeof fetch;

    const client = createApiClient({
      baseUrl: 'http://localhost:3001',
      clientType: 'mobile',
      defaultTimeoutMs: 500,
      getRefreshToken: () => 'old-refresh',
      onAuthFailure,
      fetchImpl,
    });

    const staleRefresh = client.refresh();
    await fetchStarted;
    client.resetAuthState();

    resolveFetch(
      jsonResponse(401, {
        statusCode: 401,
        code: 'UNAUTHORIZED',
        message: 'Revoked',
        requestId: 'req-2',
      }),
    );

    await expect(staleRefresh).rejects.toBeInstanceOf(ApiClientError);
    expect(onAuthFailure).not.toHaveBeenCalled();
  });

  it('logout uses explicitly provided accessToken even when getAccessToken returns null', async () => {
    let sentAuthHeader: string | null = null;
    const fetchImpl = ((_url: string, init?: RequestInit) => {
      sentAuthHeader = new Headers(init?.headers).get('Authorization');
      return Promise.resolve(jsonResponse(200, { message: 'ok' }));
    }) as unknown as typeof fetch;

    const client = createApiClient({
      baseUrl: 'http://localhost:3001',
      clientType: 'mobile',
      getAccessToken: () => null,
      fetchImpl,
    });

    await client.logout({ accessToken: 'captured-token', timeoutMs: 100 });
    expect(sentAuthHeader).toBe('Bearer captured-token');
  });
});

