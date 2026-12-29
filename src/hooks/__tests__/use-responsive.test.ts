import { computeModalBottomPadding, computeResponsiveLayout } from '../use-responsive';

describe('computeResponsiveLayout', () => {
  it('handles compact narrow phone (320x568)', () => {
    const layout = computeResponsiveLayout(320, 568);
    expect(layout.isCompact).toBe(true);
    expect(layout.isWide).toBe(false);
    expect(layout.isTablet).toBe(false);
    expect(layout.isLandscape).toBe(false);
    expect(layout.isShortViewport).toBe(false);
    expect(layout.horizontalPadding).toBe(12);
    expect(layout.cardPadding).toBe(12);
    expect(layout.metricColumns).toBe(2);
    expect(layout.contentMaxWidth).toBeUndefined();
    expect(layout.narrowMaxWidth).toBeUndefined();
    expect(layout.modalMaxWidth).toBeUndefined();
    expect(layout.contentContainerStyle).toEqual({ width: '100%' });
  });

  it('handles standard narrow Android phone (360x800)', () => {
    const layout = computeResponsiveLayout(360, 800);
    expect(layout.isCompact).toBe(false);
    expect(layout.isWide).toBe(false);
    expect(layout.isTablet).toBe(false);
    expect(layout.horizontalPadding).toBe(18);
    expect(layout.cardPadding).toBe(16);
    expect(layout.metricColumns).toBe(2);
    expect(layout.contentMaxWidth).toBeUndefined();
  });

  it('handles phone landscape (640x360)', () => {
    const layout = computeResponsiveLayout(640, 360);
    expect(layout.isLandscape).toBe(true);
    expect(layout.isShortViewport).toBe(true);
    expect(layout.isWide).toBe(true);
    expect(layout.isTablet).toBe(false);
    expect(layout.narrowMaxWidth).toBe(640);
    expect(layout.modalMaxWidth).toBe(560);
    expect(layout.modalSheetStyle).toEqual({
      width: '100%',
      maxWidth: 560,
      alignSelf: 'center',
      maxHeight: '90%',
    });
  });

  it('handles tablet portrait (768x1024)', () => {
    const layout = computeResponsiveLayout(768, 1024);
    expect(layout.isTablet).toBe(true);
    expect(layout.isWide).toBe(true);
    expect(layout.isLandscape).toBe(false);
    expect(layout.horizontalPadding).toBe(24);
    expect(layout.contentMaxWidth).toBe(840);
    expect(layout.narrowMaxWidth).toBe(640);
    expect(layout.modalMaxWidth).toBe(560);
    expect(layout.metricColumns).toBe(4);
    expect(layout.contentContainerStyle).toEqual({
      width: '100%',
      maxWidth: 840,
      alignSelf: 'center',
    });
  });

  it('handles tablet landscape (1024x768)', () => {
    const layout = computeResponsiveLayout(1024, 768);
    expect(layout.isTablet).toBe(true);
    expect(layout.isLandscape).toBe(true);
    expect(layout.isShortViewport).toBe(false);
    expect(layout.safeHorizontalInset).toBe(0);
    expect(layout.horizontalPadding).toBe(24);
    expect(layout.metricColumns).toBe(4);
  });

  it('adds horizontal safe-area inset in phone landscape (852x393) and ignores it in portrait', () => {
    const landscape = computeResponsiveLayout(852, 393, { left: 59, right: 59 });
    expect(landscape.isLandscape).toBe(true);
    expect(landscape.safeHorizontalInset).toBe(59);
    expect(landscape.horizontalPadding).toBe(24 + 59);

    const portrait = computeResponsiveLayout(393, 852, { left: 16, right: 16 });
    expect(portrait.isLandscape).toBe(false);
    expect(portrait.safeHorizontalInset).toBe(0);
    expect(portrait.horizontalPadding).toBe(18);
  });
});

describe('computeModalBottomPadding', () => {
  it('enforces minimum padding when bottom inset is 0', () => {
    expect(computeModalBottomPadding(0)).toBe(24);
  });

  it('adds breathing room above gesture bar (24dp)', () => {
    expect(computeModalBottomPadding(24)).toBe(40);
  });

  it('adds breathing room above iOS home indicator (34dp)', () => {
    expect(computeModalBottomPadding(34)).toBe(50);
  });

  it('adds breathing room above Android 3-button nav bar (48dp)', () => {
    expect(computeModalBottomPadding(48)).toBe(64);
  });
});

