import { computeResponsiveLayout } from '../use-responsive';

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
    expect(layout.horizontalPadding).toBe(24);
    expect(layout.metricColumns).toBe(4);
  });
});

