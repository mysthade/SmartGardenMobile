import {
  axisLengthForRows,
  cellPlantDiameterM,
  clampCanvasOffset,
  clampMarkerInZone,
  computePxPerMeter,
  isInsideAllowedArea,
  maxRowsForAxis,
  metersToPixels,
  parseCoordInput,
  pixelsToMeters,
  placeInGridCell,
  placePoint,
  resolveGridCellSizeM,
  resolveVisibleGridStep,
  roundCoordM,
  rowStripLengthM,
  screenToWorld,
  shouldSnapToRows,
  snapPointToRow,
  snapToCellCenter,
  spacingFromRowCount,
  suggestedPlantSizeM,
  worldToScreen,
  type ViewTransform,
} from '@/src/features/zone-editor/lib/geometry';
import { defaultZoneSettings, parseZoneSettings } from '@smart-garden/validation';

const bedSettings = defaultZoneSettings('BED');

describe('axisLengthForRows / spacing', () => {
  it('бере правильну вісь', () => {
    expect(axisLengthForRows(4, 2, 'horizontal')).toBe(2);
    expect(axisLengthForRows(4, 2, 'vertical')).toBe(4);
  });

  it('maxRowsForAxis обмежує 1..200', () => {
    expect(maxRowsForAxis(2)).toBe(40);
    expect(maxRowsForAxis(0)).toBe(1);
    expect(maxRowsForAxis(1000)).toBe(200);
  });

  it('spacingFromRowCount ділить вісь', () => {
    expect(spacingFromRowCount(2, 4)).toBe(0.5);
  });
});

describe('shouldSnapToRows', () => {
  it('BED за замовчуванням true', () => {
    expect(shouldSnapToRows(bedSettings)).toBe(true);
  });

  it('FIELD завжди true', () => {
    expect(shouldSnapToRows(defaultZoneSettings('FIELD'))).toBe(true);
  });

  it('ORCHARD — false', () => {
    expect(shouldSnapToRows(defaultZoneSettings('ORCHARD'))).toBe(false);
  });
});

describe('snapPointToRow', () => {
  it('BED horizontal садить Y у центр смуги', () => {
    const p = snapPointToRow({ x: 1.2, y: 0.3, widthM: 4, heightM: 2, settings: bedSettings });
    expect(p.x).toBe(1.2);
    expect(p.y).toBeGreaterThan(0);
    expect(p.y).toBeLessThan(2);
  });

  it('повертає точку без змін, якщо рядів немає', () => {
    const p = snapPointToRow({ x: 1, y: 1, widthM: 4, heightM: 2, settings: defaultZoneSettings('ORCHARD') });
    expect(p).toEqual({ x: 1, y: 1 });
  });
});

describe('suggestedPlantSizeM', () => {
  it('не перевищує бажаний розмір', () => {
    const s = suggestedPlantSizeM({ widthM: 4, heightM: 2, settings: bedSettings, preferred: 0.4 });
    expect(s).toBeLessThanOrEqual(0.4);
    expect(s).toBeGreaterThan(0);
  });

  it('повертає preferred, якщо рядів немає', () => {
    const s = suggestedPlantSizeM({ widthM: 4, heightM: 2, settings: defaultZoneSettings('ORCHARD'), preferred: 0.5 });
    expect(s).toBe(0.5);
  });
});

describe('rowStripLengthM', () => {
  it('null для типів без рядів', () => {
    expect(rowStripLengthM(4, 2, defaultZoneSettings('ORCHARD'))).toBeNull();
  });

  it('число для BED', () => {
    expect(rowStripLengthM(4, 2, bedSettings)).toBeGreaterThan(0);
  });
});

describe('placePoint', () => {
  const base = {
    sizeM: 0.2,
    widthM: 4,
    heightM: 2,
    zoneType: 'ORCHARD' as const,
    settings: defaultZoneSettings('ORCHARD'),
    snap: false,
    gridStepM: 0.25,
  };

  it('клампить у межі зони з урахуванням радіуса маркера', () => {
    const p = placePoint({ ...base, x: 10, y: -5 });
    expect(p.x).toBeLessThanOrEqual(4 - 0.1);
    expect(p.y).toBeGreaterThanOrEqual(0.1);
  });

  it('snap округлює до кроку сітки', () => {
    const p = placePoint({ ...base, x: 1.13, y: 1.13, snap: true });
    expect(p.x).toBeCloseTo(1.25, 5);
    expect(p.y).toBeCloseTo(1.25, 5);
  });

  it('BED зберігає центр ряду по Y', () => {
    const bedBase = { ...base, zoneType: 'BED' as const, settings: bedSettings };
    const rowed = snapPointToRow({ x: 1, y: 0.5, widthM: 4, heightM: 2, settings: bedSettings });
    const p = placePoint({ ...bedBase, x: 1, y: 0.5, snap: false });
    expect(p.y).toBeCloseTo(rowed.y, 5);
  });

  it('вертикальні ряди не дозволяють центру бути менше ніж радіус (не обрізаються зліва)', () => {
    const vertSettings = parseZoneSettings('BED', {
      type: 'BED',
      rowCount: 20,
      rowDirection: 'vertical',
      snapToRows: true,
    });
    // sizeM = 0.4 -> radius = 0.2m. First vertical row center = 0.1m.
    const p = placePoint({
      x: 0,
      y: 0.5,
      sizeM: 0.4,
      widthM: 4,
      heightM: 2,
      zoneType: 'BED',
      settings: vertSettings,
      snap: false,
    });
    // Центр маркера не повинен бути меншим за радіус (0.2m)
    expect(p.x).toBeGreaterThanOrEqual(0.2);
    expect(p.x - 0.2).toBeGreaterThanOrEqual(0);
  });
});

describe('Web-Mobile координатна сумісність та реальні фікстури', () => {
  // Реальні записи рослин із БД
  const fixtures = [
    { name: 'Айва', x: 1.25, y: 0.25, size: 0.4, zoneW: 10, zoneH: 5 },
    { name: 'Помідор 1', x: 1.0, y: 1.0, size: 0.4, zoneW: 4, zoneH: 2 },
    { name: 'Інжир', x: 1.5, y: 0.25, size: 0.144, zoneW: 4, zoneH: 2 },
    { name: 'Аґрус', x: 0.9, y: 1.25, size: 0.144, zoneW: 4, zoneH: 2 },
    { name: 'Баклажан', x: 0.1, y: 0.072, size: 0.144, zoneW: 4, zoneH: 2 },
  ];

  const view: ViewTransform = {
    pxPerMeter: 120,
    originX: 32,
    originY: 48,
  };

  it('round-trip перетворення метри -> пікселі -> метри збігається до 1e-6', () => {
    for (const f of fixtures) {
      const screen = worldToScreen({ x: f.x, y: f.y }, view);
      const roundTrip = screenToWorld(screen, view);

      expect(Math.abs(roundTrip.x - f.x)).toBeLessThan(1e-6);
      expect(Math.abs(roundTrip.y - f.y)).toBeLessThan(1e-6);
    }
  });

  it('прямі формули metersToPixels / pixelsToMeters збігаються з web-трансформом', () => {
    for (const f of fixtures) {
      const pxX = view.originX + metersToPixels(f.x, view.pxPerMeter);
      const pxY = view.originY + metersToPixels(f.y, view.pxPerMeter);

      const screen = worldToScreen({ x: f.x, y: f.y }, view);
      expect(screen.x).toBeCloseTo(pxX, 9);
      expect(screen.y).toBeCloseTo(pxY, 9);

      const backX = pixelsToMeters(screen.x - view.originX, view.pxPerMeter);
      const backY = pixelsToMeters(screen.y - view.originY, view.pxPerMeter);
      expect(backX).toBeCloseTo(f.x, 9);
      expect(backY).toBeCloseTo(f.y, 9);
    }
  });

  it('computePxPerMeter зберігає пропорції та padding', () => {
    const stageWidthPx = 360;
    const stageHeightPx = 520;
    const pxPerM = computePxPerMeter({
      stageWidthPx,
      stageHeightPx,
      bedWidthM: 4,
      bedHeightM: 2,
      padding: 0.88,
      scale: 1,
    });

    const zoneWPx = 4 * pxPerM;
    const zoneHPx = 2 * pxPerM;
    expect(zoneWPx).toBeLessThanOrEqual(stageWidthPx);
    expect(zoneHPx).toBeLessThanOrEqual(stageHeightPx);
  });

  it('clampMarkerInZone утримує крайні рослини від виходу за межі грядки', () => {
    const point = { x: 0.05, y: 1.98 };
    const sizeM = 0.4; // radius = 0.2m
    const clamped = clampMarkerInZone(point, sizeM, 4, 2);

    expect(clamped.x).toBe(0.2);
    expect(clamped.y).toBe(1.8);
    // Коло повністю всередині [0..4, 0..2]
    expect(clamped.x - 0.2).toBeGreaterThanOrEqual(0);
    expect(clamped.x + 0.2).toBeLessThanOrEqual(4);
    expect(clamped.y - 0.2).toBeGreaterThanOrEqual(0);
    expect(clamped.y + 0.2).toBeLessThanOrEqual(2);
  });
});

describe('clampCanvasOffset', () => {
  it('утримує грядку в межах [padding, stage - padding], коли вона вміщується', () => {
    const res = clampCanvasOffset({
      offsetX: 500,
      offsetY: -500,
      stageW: 372,
      stageH: 600,
      zoneW: 300,
      zoneH: 200,
      padding: 16,
    });
    // innerW = 340, innerH = 568 → maxOffsetX = 20, maxOffsetY = 184
    expect(res.maxOffsetX).toBe(20);
    expect(res.maxOffsetY).toBe(184);
    expect(res.offsetX).toBe(20);
    expect(res.offsetY).toBe(-184);

    const originX = (372 - 300) / 2 + res.offsetX;
    const originY = (600 - 200) / 2 + res.offsetY;
    expect(originX + 300).toBeLessThanOrEqual(372 - 16);
    expect(originY).toBeGreaterThanOrEqual(16);
  });

  it('блокує рух при точному вписуванні грядки у рамку', () => {
    const res = clampCanvasOffset({
      offsetX: 40,
      offsetY: -40,
      stageW: 372,
      stageH: 372,
      zoneW: 340,
      zoneH: 340,
      padding: 16,
    });
    expect(res.maxOffsetX).toBe(0);
    expect(res.maxOffsetY).toBe(0);
    expect(res.offsetX).toBe(0);
    expect(res.offsetY).toBe(0);
  });

  it('при масштабуванні (>1x) не дозволяє відірвати краї грядки від рамки', () => {
    const res = clampCanvasOffset({
      offsetX: -999,
      offsetY: 999,
      stageW: 372,
      stageH: 500,
      zoneW: 600,
      zoneH: 600,
      padding: 16,
    });
    // innerW = 340 → maxOffsetX = |340 - 600| / 2 = 130
    // innerH = 468 → maxOffsetY = |468 - 600| / 2 = 66
    expect(res.maxOffsetX).toBe(130);
    expect(res.maxOffsetY).toBe(66);
    expect(res.offsetX).toBe(-130);
    expect(res.offsetY).toBe(66);

    const originX = (372 - 600) / 2 + res.offsetX;
    const originY = (500 - 600) / 2 + res.offsetY;
    expect(originX + 600).toBeGreaterThanOrEqual(372 - 16);
    expect(originY).toBeLessThanOrEqual(16);
  });

  it('безпечно обробляє нульові або невалідні розміри', () => {
    expect(
      clampCanvasOffset({
        offsetX: 10,
        offsetY: 20,
        stageW: 0,
        stageH: 0,
        zoneW: 300,
        zoneH: 200,
      }),
    ).toEqual({ offsetX: 0, offsetY: 0, maxOffsetX: 0, maxOffsetY: 0 });
  });
});

describe('resolveVisibleGridStep', () => {
  it('зберігає базовий крок, якщо відстань між лініями достатня', () => {
    expect(resolveVisibleGridStep(0.25, 60)).toBe(0.25);
  });

  it('подвоює крок для великих зон із малим pxPerMeter', () => {
    expect(resolveVisibleGridStep(0.25, 20)).toBe(0.5);
    expect(resolveVisibleGridStep(0.25, 10)).toBe(1);
  });

  it('безпечно обробляє невалідні аргументи', () => {
    expect(resolveVisibleGridStep(0, 40)).toBe(0.25);
    expect(resolveVisibleGridStep(0.5, 0)).toBe(0.5);
    expect(resolveVisibleGridStep(Number.NaN, -5)).toBe(0.25);
  });
});

describe('roundCoordM / parseCoordInput', () => {
  it('округлює координати до 0.01 м без похибок float та -0', () => {
    expect(roundCoordM(1.1 + 0.2)).toBe(1.3);
    expect(roundCoordM(-0)).toBe(0);
    expect(roundCoordM(Number.NaN)).toBe(0);
  });

  it('парсить координати з крапкою та комою, відхиляє некоректні/від’ємні', () => {
    expect(parseCoordInput('2.35')).toBe(2.35);
    expect(parseCoordInput(' 1,456 ')).toBe(1.46);
    expect(parseCoordInput('0')).toBe(0);
    expect(parseCoordInput('')).toBeNull();
    expect(parseCoordInput('abc')).toBeNull();
    expect(parseCoordInput('-0.5')).toBeNull();
  });
});

describe('grid-cell plant sizing & placement', () => {
  it('resolveGridCellSizeM підбирає рівний великий квадрат без обрізаних країв на квадратних і прямокутних грядках', () => {
    expect(resolveGridCellSizeM(10, 20)).toBe(2);
    expect(resolveGridCellSizeM(20, 10)).toBe(2);
    expect(resolveGridCellSizeM(10, 10)).toBe(2);
    expect(resolveGridCellSizeM(10, 6)).toBe(1);
    expect(resolveGridCellSizeM(10, 5)).toBe(1);
    expect(resolveGridCellSizeM(8, 8)).toBe(2);
    expect(resolveGridCellSizeM(6, 4)).toBe(1);
    expect(resolveGridCellSizeM(3, 6)).toBe(0.5);
    expect(resolveGridCellSizeM(5, 5)).toBe(1);
    expect(resolveGridCellSizeM(4, 2)).toBe(0.5);
    expect(resolveGridCellSizeM(2, 1)).toBe(0.25);
    expect(resolveGridCellSizeM(1, 1)).toBe(0.25);
    expect(resolveGridCellSizeM(7, 5)).toBe(1);
    expect(resolveGridCellSizeM(20, 20)).toBe(4);
    expect(resolveGridCellSizeM(50, 50)).toBe(10);
    expect(resolveGridCellSizeM(10, 0.5)).toBe(0.5);

    const evenBeds = [
      [10, 20],
      [20, 10],
      [10, 10],
      [10, 6],
      [10, 5],
      [8, 8],
      [6, 4],
      [3, 6],
      [5, 5],
      [4, 2],
      [2, 1],
      [1, 1],
      [7, 5],
      [20, 20],
      [50, 50],
    ];
    for (const [w, h] of evenBeds) {
      const step = resolveGridCellSizeM(w, h);
      expect(Math.abs(w / step - Math.round(w / step))).toBeLessThan(1e-6);
      expect(Math.abs(h / step - Math.round(h / step))).toBeLessThan(1e-6);
      expect(Math.min(w, h) / step).toBeGreaterThanOrEqual(4);
    }
  });

  it('cellPlantDiameterM робить рослину пропорційною великому квадрату з відступом від ліній', () => {
    const bed = defaultZoneSettings('BED');
    const sizes = [
      { w: 10, h: 20, expectedCell: 2, expectedSize: 1.48 },
      { w: 10, h: 10, expectedCell: 2, expectedSize: 1.48 },
      { w: 4, h: 2, expectedCell: 0.5, expectedSize: 0.36 },
      { w: 1, h: 1, expectedCell: 0.25, expectedSize: 0.18 },
      { w: 20, h: 20, expectedCell: 4, expectedSize: 2.96 },
    ];
    for (const s of sizes) {
      const cell = resolveGridCellSizeM(s.w, s.h);
      expect(cell).toBe(s.expectedCell);
      const size = cellPlantDiameterM({ widthM: s.w, heightM: s.h, settings: bed, cellSizeM: cell });
      expect(size).toBeCloseTo(s.expectedSize, 5);
      expect(size).toBeLessThan(cell);
      expect(size / cell).toBeGreaterThanOrEqual(0.65);
    }
  });

  it('cellPlantDiameterM враховує центральну доріжку у GREENHOUSE', () => {
    const gh = defaultZoneSettings('GREENHOUSE');
    const size = cellPlantDiameterM({ widthM: 3, heightM: 6, settings: gh });
    const placed = placeInGridCell({
      x: 0.2,
      y: 0.2,
      sizeM: size,
      cellSizeM: resolveGridCellSizeM(3, 6),
      widthM: 3,
      heightM: 6,
      zoneType: 'GREENHOUSE',
      settings: gh,
      snap: true,
    });
    expect(
      isInsideAllowedArea({
        x: placed.x,
        y: placed.y,
        widthM: 3,
        heightM: 6,
        sizeM: size,
        zoneType: 'GREENHOUSE',
        settings: gh,
      }),
    ).toBe(true);
  });

  it('snapToCellCenter та placeInGridCell ставлять рослину рівно в центр великого квадрата 10×10 (5×5 по 2 м)', () => {
    expect(snapToCellCenter(0.12, 2, 10, 0.74)).toBe(1);
    expect(snapToCellCenter(3.12, 2, 10, 0.74)).toBe(3);
    expect(snapToCellCenter(9.99, 2, 10, 0.74)).toBe(9);

    const bed = defaultZoneSettings('BED');
    const pt = placeInGridCell({
      x: 3.12,
      y: 1.88,
      sizeM: 1.48,
      cellSizeM: 2,
      widthM: 10,
      heightM: 10,
      zoneType: 'BED',
      settings: bed,
      snap: true,
    });
    expect(pt).toEqual({ x: 3, y: 1 });
    expect(
      isInsideAllowedArea({
        x: pt.x,
        y: pt.y,
        widthM: 10,
        heightM: 10,
        sizeM: 1.48,
        zoneType: 'BED',
        settings: bed,
      }),
    ).toBe(true);
  });
});
