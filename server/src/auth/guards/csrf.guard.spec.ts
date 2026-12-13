import { type ExecutionContext } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { CSRF_COOKIE, CsrfService, REFRESH_COOKIE } from '../csrf.service';
import { CsrfGuard } from './csrf.guard';

describe('CsrfGuard', () => {
  const reflector = {
    getAllAndOverride: jest.fn(() => false),
  } as unknown as Reflector;

  const config = {
    get: (key: string) =>
      key === 'CSRF_SECRET' ? 'test-csrf-secret-at-least-32-chars-long!' : undefined,
  } as unknown as ConfigService;

  const csrfService = new CsrfService(config as never);
  const guard = new CsrfGuard(reflector, csrfService);

  function mockContext(req: Record<string, unknown>): ExecutionContext {
    return {
      getHandler: () => ({}),
      getClass: () => ({}),
      switchToHttp: () => ({
        getRequest: () => req,
      }),
    } as unknown as ExecutionContext;
  }

  it('allows cookie-less mobile JSON requests with body clientType=mobile', () => {
    const req = {
      method: 'POST',
      headers: {},
      cookies: {},
      body: { clientType: 'mobile' },
    };
    expect(guard.canActivate(mockContext(req))).toBe(true);
    expect((req as { clientType?: string }).clientType).toBe('mobile');
  });

  it('rejects requests carrying refresh cookie that only claim clientType=mobile in body without CSRF token', () => {
    const req = {
      method: 'POST',
      headers: {},
      cookies: { [REFRESH_COOKIE]: 'cookie-refresh-token' },
      body: { clientType: 'mobile' },
    };
    expect(() => guard.canActivate(mockContext(req))).toThrow();
  });

  it('allows cookie-based requests when valid double-submit CSRF cookie and header match', () => {
    const token = csrfService.issueToken();
    const req = {
      method: 'POST',
      headers: { 'x-csrf-token': token },
      cookies: {
        [REFRESH_COOKIE]: 'cookie-refresh-token',
        [CSRF_COOKIE]: token,
      },
      body: { clientType: 'web' },
    };
    expect(guard.canActivate(mockContext(req))).toBe(true);
  });
});

