import { ConflictException, NotFoundException } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import { AppHttpException } from '../common/errors/http-errors';
import type { AppEnv } from '../config/env.validation';
import type { MailService } from '../mail/mail.service';
import type { PrismaService } from '../prisma/prisma.service';
import type { StorageService } from '../storage/storage.service';
import { AuthService } from './auth.service';
import type { CookieService } from './cookie.service';
import type { CsrfService } from './csrf.service';
import type { PasswordService } from './password.service';
import type { RateLimitService } from './rate-limit.service';
import type { TokenService } from './token.service';

function createAuthServiceHarness(options?: {
  user?: {
    id: string;
    name: string;
    email: string;
    normalizedEmail: string;
    emailVerifiedAt: Date | null;
    deletedAt: Date | null;
  } | null;
  mailSendResult?: boolean;
}) {
  const user = options?.user ?? null;
  const mailSendResult = options?.mailSendResult ?? true;

  const prisma = {
    user: {
      findUnique: jest.fn().mockResolvedValue(user),
      update: jest.fn().mockResolvedValue(user),
    },
    passwordResetToken: {
      findFirst: jest.fn().mockResolvedValue(
        user
          ? {
              id: 'reset-1',
              userId: user.id,
              user,
            }
          : null,
      ),
      update: jest.fn().mockResolvedValue({ id: 'reset-1' }),
      updateMany: jest.fn().mockResolvedValue({ count: 0 }),
      create: jest.fn().mockResolvedValue({ id: 'reset-1' }),
    },
    emailVerificationToken: {
      updateMany: jest.fn().mockResolvedValue({ count: 0 }),
      create: jest.fn().mockResolvedValue({ id: 'verify-1' }),
    },
    session: {
      updateMany: jest.fn().mockResolvedValue({ count: 0 }),
    },
    auditLog: {
      create: jest.fn().mockResolvedValue({ id: 'audit-1' }),
    },
    $transaction: jest.fn(async (ops: Promise<unknown>[]) => Promise.all(ops)),
  };

  const passwords = {
    assertPolicy: jest.fn(),
    hash: jest.fn().mockResolvedValue('hashed-new-password'),
  };

  const mail = {
    sendPasswordReset: jest.fn().mockResolvedValue(mailSendResult),
    sendEmailVerification: jest.fn().mockResolvedValue(mailSendResult),
  };

  const rateLimit = {
    consume: jest.fn().mockResolvedValue(undefined),
  };

  const configValues: Record<string, unknown> = {
    EMAIL_VERIFICATION_TTL_SECONDS: 86400,
    PASSWORD_RESET_TTL_SECONDS: 3600,
    REFRESH_TOKEN_TTL_SECONDS: 604800,
    AUTO_VERIFY_EMAIL: false,
  };

  const config = {
    get: jest.fn((key: string) => configValues[key]),
  };

  const service = new AuthService(
    prisma as unknown as PrismaService,
    passwords as unknown as PasswordService,
    {} as TokenService,
    mail as unknown as MailService,
    rateLimit as unknown as RateLimitService,
    {} as CookieService,
    {} as CsrfService,
    {} as StorageService,
    config as unknown as ConfigService<AppEnv, true>,
  );

  return { service, prisma, mail, rateLimit, passwords };
}

describe('AuthService recovery & verification checks', () => {
  const activeUser = {
    id: 'user-1',
    name: 'Андрій',
    email: 'andrii@example.com',
    normalizedEmail: 'andrii@example.com',
    emailVerifiedAt: new Date(),
    deletedAt: null,
  };

  const meta = { ip: '127.0.0.1', userAgent: 'jest', clientType: 'mobile' as const };

  describe('forgotPassword', () => {
    it('throws 404 NotFound when email does not exist and does not send mail', async () => {
      const { service, mail } = createAuthServiceHarness({ user: null });

      await expect(
        service.forgotPassword({ email: 'missing@example.com' }, meta),
      ).rejects.toThrow(NotFoundException);

      expect(mail.sendPasswordReset).not.toHaveBeenCalled();
    });

    it('throws 404 NotFound when account is soft-deleted', async () => {
      const { service, mail } = createAuthServiceHarness({
        user: { ...activeUser, deletedAt: new Date() },
      });

      await expect(
        service.forgotPassword({ email: activeUser.email }, meta),
      ).rejects.toThrow(NotFoundException);

      expect(mail.sendPasswordReset).not.toHaveBeenCalled();
    });

    it('creates a 6-character code and confirms delivery when email exists', async () => {
      const { service, prisma, mail } = createAuthServiceHarness({
        user: activeUser,
        mailSendResult: true,
      });

      const res = await service.forgotPassword({ email: '  ANDRII@example.com ' }, meta);

      expect(res.message).toBe('Код для відновлення пароля надіслано на пошту');
      expect(prisma.passwordResetToken.create).toHaveBeenCalledTimes(1);
      expect(mail.sendPasswordReset).toHaveBeenCalledTimes(1);
      const sentToken = mail.sendPasswordReset.mock.calls[0][2] as string;
      expect(sentToken).toMatch(/^[A-Z0-9]{6}$/);
    });

    it('throws 503 when mail delivery fails', async () => {
      const { service } = createAuthServiceHarness({
        user: activeUser,
        mailSendResult: false,
      });

      await expect(
        service.forgotPassword({ email: activeUser.email }, meta),
      ).rejects.toThrow(AppHttpException);

      try {
        await service.forgotPassword({ email: activeUser.email }, meta);
      } catch (err) {
        expect((err as AppHttpException).getStatus()).toBe(503);
      }
    });
  });

  describe('resendVerification', () => {
    it('throws 404 NotFound when email does not exist', async () => {
      const { service, mail } = createAuthServiceHarness({ user: null });

      await expect(
        service.resendVerification({ email: 'missing@example.com' }, meta),
      ).rejects.toThrow(NotFoundException);

      expect(mail.sendEmailVerification).not.toHaveBeenCalled();
    });

    it('throws 409 Conflict when email is already verified', async () => {
      const { service, mail } = createAuthServiceHarness({ user: activeUser });

      await expect(
        service.resendVerification({ email: activeUser.email }, meta),
      ).rejects.toThrow(ConflictException);

      expect(mail.sendEmailVerification).not.toHaveBeenCalled();
    });

    it('sends a 6-character code when user is unverified', async () => {
      const { service, prisma, mail } = createAuthServiceHarness({
        user: { ...activeUser, emailVerifiedAt: null },
        mailSendResult: true,
      });

      const res = await service.resendVerification({ email: activeUser.email }, meta);

      expect(res.message).toBe('Код підтвердження надіслано на пошту');
      expect(prisma.emailVerificationToken.create).toHaveBeenCalledTimes(1);
      expect(mail.sendEmailVerification).toHaveBeenCalledTimes(1);
      const sentToken = mail.sendEmailVerification.mock.calls[0][2] as string;
      expect(sentToken).toMatch(/^[A-Z0-9]{6}$/);
    });

    it('throws 503 when verification mail delivery fails', async () => {
      const { service } = createAuthServiceHarness({
        user: { ...activeUser, emailVerifiedAt: null },
        mailSendResult: false,
      });

      await expect(
        service.resendVerification({ email: activeUser.email }, meta),
      ).rejects.toThrow(AppHttpException);
    });
  });

  describe('resetPassword', () => {
    it('marks email as verified and invalidates pending verification codes when unverified', async () => {
      const { service, prisma } = createAuthServiceHarness({
        user: { ...activeUser, emailVerifiedAt: null },
      });

      const res = await service.resetPassword(
        {
          token: 'A7K9M2',
          password: 'NewStrongPassword123!',
          email: activeUser.email,
        },
        meta,
      );

      expect(res.message).toBe('Пароль оновлено. Увійдіть знову');
      expect(prisma.user.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: activeUser.id },
          data: expect.objectContaining({
            passwordHash: 'hashed-new-password',
            emailVerifiedAt: expect.any(Date),
          }),
        }),
      );
      expect(prisma.emailVerificationToken.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { userId: activeUser.id, usedAt: null },
          data: { usedAt: expect.any(Date) },
        }),
      );
    });

    it('does not overwrite emailVerifiedAt when account is already verified', async () => {
      const { service, prisma } = createAuthServiceHarness({
        user: activeUser,
      });

      await service.resetPassword(
        {
          token: 'A7K9M2',
          password: 'NewStrongPassword123!',
          email: activeUser.email,
        },
        meta,
      );

      expect(prisma.user.update).toHaveBeenCalledWith({
        where: { id: activeUser.id },
        data: { passwordHash: 'hashed-new-password' },
      });
      expect(prisma.emailVerificationToken.updateMany).not.toHaveBeenCalled();
    });
  });
});

