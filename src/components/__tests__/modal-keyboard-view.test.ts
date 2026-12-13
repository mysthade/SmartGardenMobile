import { computeAndroidKeyboardPadding } from '@/src/components/ModalKeyboardView';

describe('computeAndroidKeyboardPadding', () => {
  it('returns 0 when keyboard is hidden', () => {
    expect(computeAndroidKeyboardPadding(800, 800, 0)).toBe(0);
    expect(computeAndroidKeyboardPadding(0, 0, -10)).toBe(0);
  });

  it('returns full keyboard height when Android Dialog does not resize', () => {
    expect(computeAndroidKeyboardPadding(800, 800, 312)).toBe(312);
  });

  it('returns 0 when Android window already shrank by full keyboard height', () => {
    expect(computeAndroidKeyboardPadding(800, 488, 312)).toBe(0);
  });

  it('returns only remaining uncovered height on partial resize', () => {
    expect(computeAndroidKeyboardPadding(800, 700, 312)).toBe(212);
  });

  it('falls back to rounded keyboard height before layout measurement completes', () => {
    expect(computeAndroidKeyboardPadding(0, 0, 298.6)).toBe(299);
  });
});

