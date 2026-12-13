import {
  generateOpaqueToken,
  generateVerificationCode,
  normalizeVerificationCode,
  safeEqual,
  sha256,
} from './crypto.util';

describe('crypto.util', () => {
  it('generates opaque tokens', () => {
    const a = generateOpaqueToken();
    const b = generateOpaqueToken();
    expect(a).not.toEqual(b);
    expect(a.length).toBeGreaterThanOrEqual(32);
  });

  it('hashes deterministically', () => {
    expect(sha256('abc')).toEqual(sha256('abc'));
    expect(sha256('abc')).not.toEqual(sha256('abd'));
  });

  it('compares safely', () => {
    expect(safeEqual('same', 'same')).toBe(true);
    expect(safeEqual('same', 'diff')).toBe(false);
  });

  it('generates 6-char alphanumeric verification codes with letters and digits', () => {
    for (let i = 0; i < 200; i += 1) {
      const code = generateVerificationCode();
      expect(code).toHaveLength(6);
      expect(code).toMatch(/^[A-HJ-NP-Z2-9]{6}$/);
      expect(code).toMatch(/[A-Z]/);
      expect(code).toMatch(/[0-9]/);
    }
    expect(normalizeVerificationCode(' a7k9m2 ')).toBe('A7K9M2');
  });
});
