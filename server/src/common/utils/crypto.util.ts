import { createHash, createHmac, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';

const CODE_LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const CODE_DIGITS = '23456789';

/**
 * Generates a 6-character unambiguous alphanumeric verification code
 * guaranteed to contain both letters and digits (e.g. A7K9M2).
 */
export function generateVerificationCode(): string {
  const chars: string[] = [];
  for (let i = 0; i < 3; i += 1) {
    chars.push(CODE_LETTERS[randomInt(0, CODE_LETTERS.length)]!);
    chars.push(CODE_DIGITS[randomInt(0, CODE_DIGITS.length)]!);
  }
  for (let i = chars.length - 1; i > 0; i -= 1) {
    const j = randomInt(0, i + 1);
    const tmp = chars[i]!;
    chars[i] = chars[j]!;
    chars[j] = tmp;
  }
  return chars.join('');
}

export function normalizeVerificationCode(code: string): string {
  return code.trim().toUpperCase();
}

export function generateOpaqueToken(bytes = 32): string {
  return randomBytes(bytes).toString('base64url');
}

export function sha256(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

export function hmacSha256(secret: string, value: string): string {
  return createHmac('sha256', secret).update(value).digest('hex');
}

export function safeEqual(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  if (left.length !== right.length) {
    return false;
  }
  return timingSafeEqual(left, right);
}

export function hashIp(ip: string | undefined): string | null {
  if (!ip) {
    return null;
  }
  return sha256(ip);
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase().normalize('NFKC');
}
