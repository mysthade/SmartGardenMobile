import { Injectable } from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import * as argon2 from 'argon2';
import { validationError } from '../common/errors/http-errors';

const COMMON_PASSWORDS = new Set(
  [
    'password',
    'password1',
    'password123',
    'password1234',
    '12345678',
    '123456789',
    '1234567890',
    'qwerty123',
    'qwertyuiop',
    'qwerty1234',
    'iloveyou123',
    'adminadmin',
    'admin12345',
    'welcome123',
    'letmein1234',
    'abc123456',
    'passw0rd!',
    'smartgarden',
    'smartgarden1',
    'smartgarden123',
  ].map((value) => value.toLowerCase()),
);

const SALT_BYTES = 16;

@Injectable()
export class PasswordService {
  async hash(password: string): Promise<string> {
    this.assertPolicy(password);
    const salt = randomBytes(SALT_BYTES);
    return argon2.hash(password, {
      type: argon2.argon2id,
      salt,
      memoryCost: 19_456,
      timeCost: 2,
      parallelism: 1,
    });
  }

  async verify(hash: string, password: string): Promise<boolean> {
    try {
      return await argon2.verify(hash, password);
    } catch {
      return false;
    }
  }

  assertPolicy(password: string, context?: { email?: string; name?: string }): void {
    const normalizedPassword = password.toLowerCase();
    if (COMMON_PASSWORDS.has(normalizedPassword)) {
      throw validationError({ password: ['Пароль занадто поширений'] });
    }
    if (context?.email) {
      const normalizedEmail = context.email.trim().toLowerCase();
      if (normalizedPassword === normalizedEmail) {
        throw validationError({ password: ['Пароль не повинен збігатися з email'] });
      }
      const localPart = normalizedEmail.split('@')[0] ?? '';
      if (localPart.length >= 4 && normalizedPassword.includes(localPart)) {
        throw validationError({ password: ['Пароль не повинен містити частину вашого email'] });
      }
    }
  }
}
