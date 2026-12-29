import {
  DEFAULT_ROW_SPACING_CM,
  MAX_ROW_SPACING_CM,
  MIN_ROW_SPACING_CM,
  SPATIAL_GRID_THRESHOLD,
  clampRowSpacingCm,
  computeRowPositions,
  resolveRowPlantSizeM,
  type RowPlantObstacle,
} from '../lib/row-geometry';

const BED_10X4 = { widthM: 10, heightM: 4, zoneType: 'BED' as const };

describe('row-geometry', () => {
  it('clampRowSpacingCm обмежує значення в межах 5–300 см', () => {
    expect(clampRowSpacingCm(1)).toBe(MIN_ROW_SPACING_CM);
    expect(clampRowSpacingCm(999)).toBe(MAX_ROW_SPACING_CM);
    expect(clampRowSpacingCm(Number.NaN)).toBe(DEFAULT_ROW_SPACING_CM);
    expect(clampRowSpacingCm(42.6)).toBe(43);
  });

  it('resolveRowPlantSizeM тримає розмір клітинки при snap і зменшує при точному кроці', () => {
    expect(resolveRowPlantSizeM(1.48, 0.3, true)).toBe(1.48);
    expect(resolveRowPlantSizeM(1.48, 0.15, false)).toBeCloseTo(0.12, 2);
    expect(resolveRowPlantSizeM(0.2, 1.5, false)).toBe(0.2);
  });

  it('рівномірно розставляє рослини вздовж горизонтальної лінії без snap', () => {
    const res = computeRowPositions({
      start: { x: 1, y: 1 },
      end: { x: 2.5, y: 1 },
      spacingCm: 50,
      existingPlants: [],
      zoneBounds: BED_10X4,
      snap: false,
      gridStepM: 1,
      cellSizeM: 0.74,
      maxCount: 100,
    });
    expect(res.tooShort).toBe(false);
    expect(res.skipped).toHaveLength(0);
    expect(res.effectiveSpacingCm).toBe(50);
    expect(res.positions).toEqual([
      { x: 1, y: 1 },
      { x: 1.5, y: 1 },
      { x: 2, y: 1 },
      { x: 2.5, y: 1 },
    ]);
  });

  it('рівномірно розставляє рослини вздовж діагональної лінії та реагує на зміну кроку', () => {
    const res30 = computeRowPositions({
      start: { x: 1, y: 1 },
      end: { x: 2.2, y: 2.6 }, // length = sqrt(1.2^2 + 1.6^2) = 2.0 m
      spacingCm: 50,
      existingPlants: [],
      zoneBounds: BED_10X4,
      snap: false,
      gridStepM: 1,
      cellSizeM: 0.74,
      maxCount: 100,
    });
    const res100 = computeRowPositions({
      start: { x: 1, y: 1 },
      end: { x: 2.2, y: 2.6 },
      spacingCm: 100,
      existingPlants: [],
      zoneBounds: BED_10X4,
      snap: false,
      gridStepM: 1,
      cellSizeM: 0.74,
      maxCount: 100,
    });
    expect(res30.positions).toHaveLength(5);
    expect(res100.positions).toHaveLength(3);
    expect(res30.plantSizeM).toBeLessThan(res100.plantSizeM);
  });

  it('повертає tooShort = true, якщо лінія коротша за крок', () => {
    const res = computeRowPositions({
      start: { x: 2, y: 2 },
      end: { x: 2.2, y: 2 },
      spacingCm: 40,
      existingPlants: [],
      zoneBounds: BED_10X4,
      snap: false,
      gridStepM: 1,
      cellSizeM: 0.74,
      maxCount: 100,
    });
    expect(res.tooShort).toBe(true);
    expect(res.positions).toHaveLength(0);
    expect(res.skipped).toHaveLength(0);
  });

  it('при snap = true прив’язує до центрів великих квадратів і дедуплікує дублікати', () => {
    const res = computeRowPositions({
      start: { x: 0.2, y: 0.3 },
      end: { x: 3.8, y: 0.4 },
      spacingCm: 20, // менше за клітинку 1 м -> ефективний крок = 100 см
      existingPlants: [],
      zoneBounds: BED_10X4,
      snap: true,
      gridStepM: 1,
      cellSizeM: 0.74,
      maxCount: 100,
    });
    expect(res.tooShort).toBe(false);
    expect(res.effectiveSpacingCm).toBe(100);
    expect(res.plantSizeM).toBe(0.74);
    expect(res.positions).toEqual([
      { x: 0.5, y: 0.5 },
      { x: 1.5, y: 0.5 },
      { x: 2.5, y: 0.5 },
      { x: 3.5, y: 0.5 },
    ]);
  });

  it('пропускає точки з колізіями у skipped і не блокує решту ряду', () => {
    const res = computeRowPositions({
      start: { x: 1, y: 1 },
      end: { x: 3, y: 1 },
      spacingCm: 50,
      existingPlants: [{ x: 2, y: 1, sizeM: 0.4 }],
      zoneBounds: BED_10X4,
      snap: false,
      gridStepM: 1,
      cellSizeM: 0.74,
      maxCount: 100,
    });
    expect(res.positions).toEqual([
      { x: 1, y: 1 },
      { x: 1.5, y: 1 },
      { x: 2.5, y: 1 },
      { x: 3, y: 1 },
    ]);
    expect(res.skipped).toEqual([{ x: 2, y: 1 }]);
  });

  it('пропускає точки поза межами прямокутної зони, на доріжці теплиці та поза еліпсом клумби', () => {
    const outRect = computeRowPositions({
      start: { x: 0.5, y: 0.5 },
      end: { x: 12, y: 0.5 },
      spacingCm: 100,
      existingPlants: [],
      zoneBounds: BED_10X4,
      snap: false,
      gridStepM: 1,
      cellSizeM: 0.74,
      maxCount: 100,
    });
    expect(outRect.skipped.length).toBeGreaterThanOrEqual(2);
    expect(outRect.positions.every((p) => p.x <= 10)).toBe(true);

    const greenhouse = computeRowPositions({
      start: { x: 0.5, y: 1 },
      end: { x: 3.5, y: 1 },
      spacingCm: 50,
      existingPlants: [],
      zoneBounds: { widthM: 4, heightM: 4, zoneType: 'GREENHOUSE', pathWidthM: 0.8 },
      snap: false,
      gridStepM: 1,
      cellSizeM: 0.4,
      maxCount: 100,
    });
    expect(greenhouse.skipped.some((p) => Math.abs(p.x - 2) < 0.4)).toBe(true);
    expect(greenhouse.positions.length).toBeGreaterThan(0);

    const ellipse = computeRowPositions({
      start: { x: 0.3, y: 0.3 },
      end: { x: 3.7, y: 0.3 },
      spacingCm: 50,
      existingPlants: [],
      zoneBounds: { widthM: 4, heightM: 4, zoneType: 'FLOWERBED', shape: 'circle' },
      snap: false,
      gridStepM: 1,
      cellSizeM: 0.3,
      maxCount: 100,
    });
    expect(ellipse.skipped.length).toBeGreaterThan(0);
  });

  it('обрізає ряд за maxCount і виставляє truncatedByLimit = true', () => {
    const res = computeRowPositions({
      start: { x: 1, y: 1 },
      end: { x: 5, y: 1 },
      spacingCm: 40,
      existingPlants: [],
      zoneBounds: BED_10X4,
      snap: false,
      gridStepM: 1,
      cellSizeM: 0.74,
      maxCount: 4,
    });
    expect(res.positions).toHaveLength(4);
    expect(res.truncatedByLimit).toBe(true);
  });

  it('працює коректно і швидко з 250+ рослинами (spatial grid bucketing)', () => {
    const existing: RowPlantObstacle[] = [];
    for (let i = 0; i < SPATIAL_GRID_THRESHOLD + 50; i += 1) {
      const col = i % 25;
      const row = Math.floor(i / 25);
      existing.push({ x: 0.4 + col * 0.35, y: 0.4 + row * 0.35, sizeM: 0.2 });
    }

    const t0 = Date.now();
    const res = computeRowPositions({
      start: { x: 0.4, y: 0.4 },
      end: { x: 8.8, y: 0.4 },
      spacingCm: 35,
      existingPlants: existing,
      zoneBounds: { widthM: 10, heightM: 10, zoneType: 'FIELD' },
      snap: false,
      gridStepM: 1,
      cellSizeM: 0.74,
      maxCount: 100,
    });
    const elapsedMs = Date.now() - t0;

    expect(res.positions).toHaveLength(0);
    expect(res.skipped.length).toBeGreaterThan(10);
    expect(elapsedMs).toBeLessThan(50);
  });
});

