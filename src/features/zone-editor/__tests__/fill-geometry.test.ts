import {
  computeFillPositions,
  isSnapHidingMostPositions,
  resolveFillRowDirection,
} from '../lib/fill-geometry';
import type { RowPlantObstacle } from '../lib/row-geometry';

const BED_4X2 = { widthM: 4, heightM: 2, zoneType: 'BED' as const };

describe('fill-geometry', () => {
  it('resolveFillRowDirection вирівнює ряди уздовж довшої сторони та повертає на 90°', () => {
    expect(resolveFillRowDirection(10, 4, false)).toBe('horizontal');
    expect(resolveFillRowDirection(10, 4, true)).toBe('vertical');
    expect(resolveFillRowDirection(4, 10, false)).toBe('vertical');
    expect(resolveFillRowDirection(4, 10, true)).toBe('horizontal');
  });

  it('заповнює грядку схемою grid із окремими кроками X та Y', () => {
    const res = computeFillPositions({
      zoneBounds: BED_4X2,
      scheme: 'grid',
      spacingXCm: 100,
      spacingYCm: 50,
      rotated: false,
      existingPlants: [],
      snap: false,
      gridStepM: 0.5,
      cellSizeM: 0.36,
      maxCount: 100,
    });
    expect(res.rowDirection).toBe('horizontal');
    expect(res.truncatedByLimit).toBe(false);
    expect(res.skipped).toHaveLength(0);
    // X step 1.0 м, Y step 0.5 м, radius ≈ 0.18 м → 4×4 = 16 рослин
    expect(res.positions.length).toBeGreaterThanOrEqual(12);
    const xs = Array.from(new Set(res.positions.map((p) => p.x))).sort((a, b) => a - b);
    const ys = Array.from(new Set(res.positions.map((p) => p.y))).sort((a, b) => a - b);
    expect(xs[1] - xs[0]).toBeCloseTo(1.0, 2);
    expect(ys[1] - ys[0]).toBeCloseTo(0.5, 2);
  });

  it('у схемі staggered парні (з індексом 1, 3...) ряди зміщені рівно на +0.5 кроку', () => {
    const res = computeFillPositions({
      zoneBounds: { widthM: 5, heightM: 3, zoneType: 'BED' },
      scheme: 'staggered',
      spacingXCm: 100,
      spacingYCm: 80,
      rotated: false,
      existingPlants: [],
      snap: false,
      gridStepM: 1,
      cellSizeM: 0.74,
      maxCount: 100,
    });

    const ys = Array.from(new Set(res.positions.map((p) => p.y))).sort((a, b) => a - b);
    expect(ys.length).toBeGreaterThanOrEqual(2);
    const row0 = res.positions.filter((p) => p.y === ys[0]);
    const row1 = res.positions.filter((p) => p.y === ys[1]);
    expect(row0.length).toBeGreaterThanOrEqual(2);
    expect(row1.length).toBeGreaterThanOrEqual(1);
    expect(row1[0].x - row0[0].x).toBeCloseTo(0.5, 2);
  });

  it('поворот 90° перемикає напрямок рядів і зміщення шахматки на вертикальну вісь', () => {
    const res = computeFillPositions({
      zoneBounds: { widthM: 4, heightM: 4, zoneType: 'BED' },
      scheme: 'staggered',
      spacingXCm: 100,
      spacingYCm: 100,
      rotated: true,
      existingPlants: [],
      snap: false,
      gridStepM: 1,
      cellSizeM: 0.74,
      maxCount: 100,
    });
    expect(res.rowDirection).toBe('vertical');
    const xs = Array.from(new Set(res.positions.map((p) => p.x))).sort((a, b) => a - b);
    const col0 = res.positions.filter((p) => p.x === xs[0]);
    const col1 = res.positions.filter((p) => p.x === xs[1]);
    expect(col1[0].y - col0[0].y).toBeCloseTo(0.5, 2);
  });

  it('заповнює еліптичну клумбу без виходу точок за межі еліпса', () => {
    const w = 6;
    const h = 4;
    const res = computeFillPositions({
      zoneBounds: { widthM: w, heightM: h, zoneType: 'FLOWERBED', shape: 'ellipse' },
      scheme: 'grid',
      spacingXCm: 60,
      spacingYCm: 60,
      rotated: false,
      existingPlants: [],
      snap: false,
      gridStepM: 1,
      cellSizeM: 0.4,
      maxCount: 100,
    });
    expect(res.positions.length).toBeGreaterThan(0);
    expect(res.skipped.length).toBeGreaterThan(0);
    const r = res.plantSizeM / 2;
    const rx = w / 2 - r;
    const ry = h / 2 - r;
    for (const p of res.positions) {
      const nx = (p.x - w / 2) / rx;
      const ny = (p.y - h / 2) / ry;
      expect(nx * nx + ny * ny).toBeLessThanOrEqual(1.001);
    }
  });

  it('теплиця: центральна доріжка лишається повністю порожньою', () => {
    const pathWidthM = 0.8;
    const w = 4;
    const res = computeFillPositions({
      zoneBounds: { widthM: w, heightM: 6, zoneType: 'GREENHOUSE', pathWidthM },
      scheme: 'grid',
      spacingXCm: 50,
      spacingYCm: 50,
      rotated: false,
      existingPlants: [],
      snap: false,
      gridStepM: 1,
      cellSizeM: 0.4,
      maxCount: 100,
    });
    const r = res.plantSizeM / 2;
    expect(res.positions.length).toBeGreaterThan(0);
    expect(res.skipped.length).toBeGreaterThan(0);
    for (const p of res.positions) {
      expect(Math.abs(p.x - w / 2)).toBeGreaterThanOrEqual(pathWidthM / 2 + r - 1e-4);
    }
    // Заповнені обидві сторони від доріжки
    expect(res.positions.some((p) => p.x < w / 2)).toBe(true);
    expect(res.positions.some((p) => p.x > w / 2)).toBe(true);
  });

  it('заповнює лише виділену підобласть (сценарій «пів грядки томати, пів — перець»)', () => {
    const area = { minX: 2, minY: 0.5, maxX: 4, maxY: 2 };
    const res = computeFillPositions({
      zoneBounds: BED_4X2,
      area,
      scheme: 'grid',
      spacingXCm: 50,
      spacingYCm: 50,
      rotated: false,
      existingPlants: [],
      snap: false,
      gridStepM: 0.5,
      cellSizeM: 0.36,
      maxCount: 100,
    });
    expect(res.positions.length).toBeGreaterThan(0);
    for (const p of res.positions) {
      expect(p.x).toBeGreaterThanOrEqual(area.minX);
      expect(p.x).toBeLessThanOrEqual(area.maxX);
      expect(p.y).toBeGreaterThanOrEqual(area.minY);
      expect(p.y).toBeLessThanOrEqual(area.maxY);
    }
  });

  it('пропускає зайняті існуючими рослинами позиції у skipped', () => {
    const res = computeFillPositions({
      zoneBounds: { widthM: 4, heightM: 2, zoneType: 'BED' },
      scheme: 'grid',
      spacingXCm: 100,
      spacingYCm: 100,
      rotated: false,
      existingPlants: [{ x: 0.5, y: 0.5, sizeM: 0.6 }],
      snap: true,
      gridStepM: 1,
      cellSizeM: 0.74,
      maxCount: 100,
    });
    expect(res.skipped).toEqual([{ x: 0.5, y: 0.5 }]);
    expect(res.positions).toHaveLength(7); // 4×2 - 1 зайнята
  });

  it('детерміновано обрізає заповнення від origin (0,0) ряд за рядом без випадкових пропусків', () => {
    const full = computeFillPositions({
      zoneBounds: { widthM: 4, heightM: 3, zoneType: 'BED' },
      scheme: 'grid',
      spacingXCm: 100,
      spacingYCm: 100,
      rotated: false,
      existingPlants: [],
      snap: true,
      gridStepM: 1,
      cellSizeM: 0.74,
      maxCount: 100,
    });
    expect(full.positions).toHaveLength(12);

    const limited = computeFillPositions({
      zoneBounds: { widthM: 4, heightM: 3, zoneType: 'BED' },
      scheme: 'grid',
      spacingXCm: 100,
      spacingYCm: 100,
      rotated: false,
      existingPlants: [],
      snap: true,
      gridStepM: 1,
      cellSizeM: 0.74,
      maxCount: 6,
    });
    expect(limited.truncatedByLimit).toBe(true);
    expect(limited.totalPossibleCount).toBe(12);
    expect(limited.positions).toEqual([
      // Повний ряд 0 зліва направо
      { x: 0.5, y: 0.5 },
      { x: 1.5, y: 0.5 },
      { x: 2.5, y: 0.5 },
      { x: 3.5, y: 0.5 },
      // Перші 2 точки ряду 1 зліва направо
      { x: 0.5, y: 1.5 },
      { x: 1.5, y: 1.5 },
    ]);

    // Повернута (vertical) схема обрізається колонка за колонкою зверху вниз
    const limitedVert = computeFillPositions({
      zoneBounds: { widthM: 4, heightM: 3, zoneType: 'BED' },
      scheme: 'grid',
      spacingXCm: 100,
      spacingYCm: 100,
      rotated: true,
      existingPlants: [],
      snap: true,
      gridStepM: 1,
      cellSizeM: 0.74,
      maxCount: 4,
    });
    expect(limitedVert.positions).toEqual([
      { x: 0.5, y: 0.5 },
      { x: 0.5, y: 1.5 },
      { x: 0.5, y: 2.5 },
      { x: 1.5, y: 0.5 },
    ]);
  });

  it('snap-дедуплікація та isSnapHidingMostPositions (< 30%)', () => {
    const snapped = computeFillPositions({
      zoneBounds: { widthM: 10, heightM: 10, zoneType: 'BED' },
      scheme: 'grid',
      spacingXCm: 30,
      spacingYCm: 30,
      rotated: false,
      existingPlants: [],
      snap: true,
      gridStepM: 2,
      cellSizeM: 1.48,
      maxCount: 100,
    });
    const unsnapped = computeFillPositions({
      zoneBounds: { widthM: 10, heightM: 10, zoneType: 'BED' },
      scheme: 'grid',
      spacingXCm: 30,
      spacingYCm: 30,
      rotated: false,
      existingPlants: [],
      snap: false,
      gridStepM: 2,
      cellSizeM: 1.48,
      maxCount: 100,
    });
    expect(snapped.totalPossibleCount).toBe(25); // 5×5 клітинок по 2 м
    const uniqueKeys = new Set(snapped.positions.map((p) => `${p.x}:${p.y}`));
    expect(uniqueKeys.size).toBe(snapped.positions.length);
    expect(
      isSnapHidingMostPositions(snapped.totalPossibleCount, unsnapped.totalPossibleCount),
    ).toBe(true);
    expect(isSnapHidingMostPositions(30, 100)).toBe(false);
    expect(isSnapHidingMostPositions(29, 100)).toBe(true);
  });

  it('працює швидко з 300+ рослинами (spatial grid bucketing)', () => {
    const existing: RowPlantObstacle[] = [];
    for (let i = 0; i < 320; i += 1) {
      const col = i % 20;
      const row = Math.floor(i / 20);
      existing.push({ x: 0.4 + col * 0.45, y: 0.4 + row * 0.45, sizeM: 0.25 });
    }

    const t0 = Date.now();
    const res = computeFillPositions({
      zoneBounds: { widthM: 12, heightM: 10, zoneType: 'FIELD' },
      scheme: 'staggered',
      spacingXCm: 50,
      spacingYCm: 50,
      rotated: false,
      existingPlants: existing,
      snap: false,
      gridStepM: 1,
      cellSizeM: 0.4,
      maxCount: 100,
    });
    const elapsedMs = Date.now() - t0;

    expect(res.positions.length).toBeGreaterThan(0);
    expect(res.skipped.length).toBeGreaterThan(0);
    expect(elapsedMs).toBeLessThan(80);
  });
});

