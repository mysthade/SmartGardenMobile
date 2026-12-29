import {
  ENTITY_LIMITS,
  ZONE_PLANTS_HARD_CAP,
  clampToZone,
  computeZoneCapacity,
  getGreenhousePathBounds,
  getZoneWarningThreshold,
  inferServerCellSizeM,
  isInsideAllowedArea,
  isInsideZone,
  normalizePlantPlacement,
  screenToWorld,
  snapToGrid,
  worldToScreen,
  type ViewTransform,
} from '@smart-garden/validation';

describe('zone geometry', () => {
  it('snaps to grid', () => {
    expect(snapToGrid(1.12, 0.25)).toBe(1);
  });

  it('clamps flowerbed ellipse', () => {
    const inside = clampToZone({
      x: 2,
      y: 1,
      widthM: 4,
      heightM: 2,
      sizeM: 0.4,
      zoneType: 'FLOWERBED',
      settings: { type: 'FLOWERBED', shape: 'ellipse' },
    });
    expect(
      isInsideZone({
        ...inside,
        widthM: 4,
        heightM: 2,
        sizeM: 0.4,
        zoneType: 'FLOWERBED',
        settings: { type: 'FLOWERBED', shape: 'ellipse' },
      }),
    ).toBe(true);

    const edge = clampToZone({
      x: 10,
      y: 10,
      widthM: 4,
      heightM: 2,
      sizeM: 0.4,
      zoneType: 'FLOWERBED',
      settings: { type: 'FLOWERBED', shape: 'ellipse' },
    });
    expect(
      isInsideZone({
        ...edge,
        widthM: 4,
        heightM: 2,
        sizeM: 0.4,
        zoneType: 'FLOWERBED',
        settings: { type: 'FLOWERBED', shape: 'ellipse' },
      }),
    ).toBe(true);
  });

  it('rejects greenhouse central path', () => {
    const settings = {
      type: 'GREENHOUSE' as const,
      innerBedCount: 2,
      pathWidthM: 0.6,
      entrance: 'south' as const,
    };
    const path = getGreenhousePathBounds(4, 6, settings);
    const midX = (path.minX + path.maxX) / 2;
    expect(
      isInsideAllowedArea({
        x: midX,
        y: 3,
        widthM: 4,
        heightM: 6,
        sizeM: 0.4,
        zoneType: 'GREENHOUSE',
        settings,
      }),
    ).toBe(false);

    const placed = normalizePlantPlacement({
      x: midX,
      y: 3,
      bedWidthM: 4,
      bedHeightM: 6,
      zoneType: 'GREENHOUSE',
      settings,
      snap: false,
    });
    expect(
      isInsideAllowedArea({
        ...placed,
        widthM: 4,
        heightM: 6,
        sizeM: 0.4,
        zoneType: 'GREENHOUSE',
        settings,
      }),
    ).toBe(true);
  });

  it('allows clamped greenhouse plants on exact IEEE-754 path boundaries and rejects ellipse corners', () => {
    const ghSettings = {
      type: 'GREENHOUSE' as const,
      innerBedCount: 2,
      pathWidthM: 0.6,
      entrance: 'south' as const,
    };

    const ghCases = [
      { widthM: 3, heightM: 9, sizeM: 0.74 },
      { widthM: 3, heightM: 30, sizeM: 1.0 },
    ];
    for (const c of ghCases) {
      const clamped = clampToZone({
        x: c.widthM / 2,
        y: c.heightM / 2,
        widthM: c.widthM,
        heightM: c.heightM,
        sizeM: c.sizeM,
        zoneType: 'GREENHOUSE',
        settings: ghSettings,
      });
      expect(
        isInsideAllowedArea({
          ...clamped,
          widthM: c.widthM,
          heightM: c.heightM,
          sizeM: c.sizeM,
          zoneType: 'GREENHOUSE',
          settings: ghSettings,
        }),
      ).toBe(true);
    }

    // Exact floating-point edge: 2.17 - 0.37 === 1.7999999999999998 vs path.maxX === 1.8
    expect(
      isInsideAllowedArea({
        x: 2.17,
        y: 4.5,
        widthM: 3,
        heightM: 9,
        sizeM: 0.74,
        zoneType: 'GREENHOUSE',
        settings: ghSettings,
      }),
    ).toBe(true);

    // Ellipse corner must remain outside allowed area
    expect(
      isInsideAllowedArea({
        x: 0.25,
        y: 0.25,
        widthM: 10,
        heightM: 10,
        sizeM: 0.4,
        zoneType: 'FLOWERBED',
        settings: { type: 'FLOWERBED', shape: 'ellipse' },
      }),
    ).toBe(false);
  });

  it('round-trips screen and world after resize', () => {
    const viewA: ViewTransform = { pxPerMeter: 100, originX: 40, originY: 20 };
    const viewB: ViewTransform = { pxPerMeter: 200, originX: 80, originY: 40 };
    const world = { x: 1.5, y: 0.75 };
    const screenA = worldToScreen(world, viewA);
    expect(screenToWorld(screenA, viewA).x).toBeCloseTo(world.x);
    expect(screenToWorld(screenA, viewA).y).toBeCloseTo(world.y);
    const screenB = worldToScreen(world, viewB);
    expect(screenToWorld(screenB, viewB).x).toBeCloseTo(world.x);
  });

  it('computeZoneCapacity calculates rectangle, greenhouse, ellipse, fallback, and HARD_CAP', () => {
    // 10×11 м: resolveGridCellSizeM = 1 м → 110 клітинок (більше старого фіксованого 100!)
    expect(
      computeZoneCapacity({
        widthM: 10,
        heightM: 11,
        zoneType: 'BED',
      }),
    ).toBe(110);

    // 10×20 м: клітинка 2 м → 5×10 = 50 клітинок
    expect(
      computeZoneCapacity({
        widthM: 10,
        heightM: 20,
        zoneType: 'BED',
      }),
    ).toBe(50);

    // Теплиця з центральною доріжкою має меншу місткість, ніж прямокутник того ж розміру
    const ghRect = computeZoneCapacity({
      widthM: 6,
      heightM: 10,
      cellSizeM: 1,
      zoneType: 'BED',
    });
    const ghWithPath = computeZoneCapacity({
      widthM: 6,
      heightM: 10,
      cellSizeM: 1,
      zoneType: 'GREENHOUSE',
      settings: { type: 'GREENHOUSE', innerBedCount: 2, pathWidthM: 0.8, entrance: 'south' },
    });
    expect(ghWithPath).toBeLessThan(ghRect);
    expect(ghWithPath).toBeGreaterThan(0);

    // Еліптична клумба: рахуються клітинки, чиї центри всередині еліпса (< прямокутника)
    const ellipseRect = computeZoneCapacity({
      widthM: 6,
      heightM: 4,
      cellSizeM: 1,
      zoneType: 'FLOWERBED',
      settings: { type: 'FLOWERBED', shape: 'rect' },
    });
    const ellipse = computeZoneCapacity({
      widthM: 6,
      heightM: 4,
      cellSizeM: 1,
      zoneType: 'FLOWERBED',
      settings: { type: 'FLOWERBED', shape: 'ellipse' },
    });
    expect(ellipse).toBeLessThan(ellipseRect);
    expect(ellipse).toBeGreaterThan(0);

    // Без геометрії → фолбек на deprecated ENTITY_LIMITS.maxPlantsPerZone (100)
    expect(
      computeZoneCapacity({
        widthM: null,
        heightM: null,
        zoneType: 'BED',
      }),
    ).toBe(ENTITY_LIMITS.maxPlantsPerZone);

    // Патологічна зона 50×50 м із кроком 5 см → обмеження ZONE_PLANTS_HARD_CAP = 1000
    expect(
      computeZoneCapacity({
        widthM: 50,
        heightM: 50,
        cellSizeM: 0.05,
        zoneType: 'FIELD',
      }),
    ).toBe(ZONE_PLANTS_HARD_CAP);

    // Поріг 80% попередження
    expect(getZoneWarningThreshold(110)).toBe(88);
    expect(getZoneWarningThreshold(1000)).toBe(800);

    // inferServerCellSizeM
    expect(inferServerCellSizeM(2, [1.48])).toBe(2);
    expect(inferServerCellSizeM(2, [0.12])).toBeCloseTo(0.12 / 0.82, 4);
    expect(inferServerCellSizeM(2, [0.01])).toBe(0.05);
  });
});
