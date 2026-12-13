import { ApiClientError } from '@smart-garden/api-client';
import { isNetworkError, isTransientServerError } from '../api-errors';

describe('api-errors helpers', () => {
  it('detects network errors including timeouts and AbortError', () => {
    expect(isNetworkError(new Error('Request timed out'))).toBe(true);
    expect(isNetworkError(new Error('Network request failed'))).toBe(true);

    const abortErr = new Error('Aborted');
    abortErr.name = 'AbortError';
    expect(isNetworkError(abortErr)).toBe(true);

    expect(
      isNetworkError(
        new ApiClientError({
          statusCode: 401,
          code: 'UNAUTHORIZED',
          message: 'Unauthorized',
          requestId: 'r1',
        }),
      ),
    ).toBe(false);
  });

  it('detects transient 5xx / 408 / 429 server errors without matching 401/403/400', () => {
    expect(isTransientServerError(new Error('HTTP 503'))).toBe(true);
    expect(isTransientServerError(new Error('HTTP 502'))).toBe(true);
    expect(isTransientServerError(new Error('HTTP 401'))).toBe(false);

    expect(
      isTransientServerError(
        new ApiClientError({
          statusCode: 503,
          code: 'INTERNAL_ERROR',
          message: 'Busy',
          requestId: 'r2',
        }),
      ),
    ).toBe(true);

    expect(
      isTransientServerError(
        new ApiClientError({
          statusCode: 401,
          code: 'UNAUTHORIZED',
          message: 'Bad token',
          requestId: 'r3',
        }),
      ),
    ).toBe(false);
  });
});

