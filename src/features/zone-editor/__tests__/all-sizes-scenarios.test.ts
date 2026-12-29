import type { PlantTypeDto, ZoneType } from '@smart-garden/types';
import {
  defaultZoneSettings,
  getZoneTypeLimits,
  isInsideAllowedArea,
  validateZoneDimensions,
  type ZoneSettingsInput,
} from '@smart-garden/validation';
import {
  MAX_GRID_LINES_PER_AXIS,
  cellPlantDiameterM,
  clampCanvasOffset,
  computePxPerMeter,
  resolveGridCellSizeM,
  resolveVisibleGridStep,
} from '../lib/geometry';
import { useZoneEditorStore } from '../store';

const samplePlantType: PlantTypeDto = {
  id: 'type-1',
  name: 'Томат',
  scientificName: 'Solanum lycopersicum',
  description: null,
  defaultImageUrl: null,
  category: 'VEGETABLE',
  ownerId: null,
  iconKey: 'tomato',
  recommendedMinMoisture: null,
  recommendedMaxMoisture: null,
  recommendedTemperatureMin: null,
  recommendedTemperatureMax: null,
  typicalGrowingDays: null,
  spacingCm: 45,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

const TEST_SIZES: Array<[number, number]> = [
  [0.5, 0.5],
  [0.5, 1],
  [0.5, 5],
  [5, 0.5],
  [1, 1],
  [1, 2],
  [2, 1],
  [1, 5],
  [1, 10],
  [10, 1],
  [1.5, 1.5],
  [1.5, 3],
  [2, 2],
  [2, 3],
  [2, 4],
  [2, 10],
  [2, 20],
  [20, 2],
  [3, 3],
  [3, 5],
  [3, 6],
  [3, 9],
  [3, 30],
  [3.7, 2.3],
  [4, 2],
  [4, 4],
  [4, 8],
  [5, 5],
  [5, 10],
  [6, 4],
  [6, 6],
  [7, 5],
  [7, 7],
  [7, 13],
  [8, 8],
  [9, 9],
  [9, 11],
  [10, 5],
  [10, 6],
  [10, 10],
  [10, 15],
  [10, 20],
  [20, 10],
  [12, 12],
  [13, 15],
  [15, 10],
  [15, 15],
  [20, 20],
  [30, 13],
  [50, 50],
  [100, 10],
  [100, 100],
];

const ZONE_CONFIGS: Array<{ label: string; zoneType: ZoneType; settings: ZoneSettingsInput }> = [
  { label: 'BED', zoneType: 'BED', settings: defaultZoneSettings('BED') },
  { label: 'FLOWERBED:ellipse', zoneType: 'FLOWERBED', settings: { type: 'FLOWERBED', shape: 'ellipse' } },
  { label: 'FLOWERBED:circle', zoneType: 'FLOWERBED', settings: { type: 'FLOWERBED', shape: 'circle' } },
  { label: 'FLOWERBED:rect', zoneType: 'FLOWERBED', settings: { type: 'FLOWERBED', shape: 'rect' } },
  { label: 'GREENHOUSE:default', zoneType: 'GREENHOUSE', settings: defaultZoneSettings('GREENHOUSE') },
  {
    label: 'GREENHOUSE:wide-aisle',
    zoneType: 'GREENHOUSE',
    settings: { type: 'GREENHOUSE', innerBedCount: 2, pathWidthM: 1.2, entrance: 'south' },
  },
  { label: 'ORCHARD', zoneType: 'ORCHARD', settings: defaultZoneSettings('ORCHARD') },
  { label: 'FIELD', zoneType: 'FIELD', settings: defaultZoneSettings('FIELD') },
  { label: 'OTHER:rect', zoneType: 'OTHER', settings: { type: 'OTHER', shape: 'rect' } },
  { label: 'OTHER:ellipse', zoneType: 'OTHER', settings: { type: 'OTHER', shape: 'ellipse' } },
];

describe('all-sizes & all-scenarios zone matrix', () => {
  beforeEach(() => {
    useZoneEditorStore.getState().reset();
  });

  it('validateZoneDimensions accepts valid limits and rejects out-of-bounds sides, area, and > 1:10 ratio', () => {
    const types: ZoneType[] = ['BED', 'FLOWERBED', 'GREENHOUSE', 'ORCHARD', 'FIELD', 'OTHER'];
    for (const zt of types) {
      const lim = getZoneTypeLimits(zt);
      expect(validateZoneDimensions(zt, lim.minSideM, lim.minSideM).ok).toBe(true);
      expect(validateZoneDimensions(zt, lim.minSideM - 0.1, lim.minSideM).ok).toBe(false);
      expect(validateZoneDimensions(zt, lim.maxSideM + 1, lim.minSideM).ok).toBe(false);

      const narrowLen = Math.min(lim.maxSideM, lim.minSideM * (lim.maxAspectRatio + 1));
      if (narrowLen / lim.minSideM > lim.maxAspectRatio + 1e-6) {
        expect(validateZoneDimensions(zt, narrowLen, lim.minSideM).ok).toBe(false);
      }

      if (lim.maxSideM * lim.maxSideM > lim.maxAreaSqM) {
        expect(validateZoneDimensions(zt, lim.maxSideM, lim.maxSideM).ok).toBe(false);
      }
    }
  });

  it.each(ZONE_CONFIGS)(
    '$label: hydrate, add, duplicate, drag/commit (snap on/off), undo/redo, delete across all valid sizes',
    ({ zoneType, settings }) => {
      let testedCount = 0;

      for (const [w, h] of TEST_SIZES) {
        if (!validateZoneDimensions(zoneType, w, h).ok) {
          continue;
        }
        testedCount += 1;

        const cell = resolveGridCellSizeM(w, h);
        const size = cellPlantDiameterM({ widthM: w, heightM: h, settings, cellSizeM: cell });
        expect(cell).toBeGreaterThan(0);
        expect(cell).toBeLessThanOrEqual(Math.min(w, h) + 1e-6);
        expect(size).toBeGreaterThan(0);
        expect(size).toBeLessThan(cell + 1e-6);

        const store = useZoneEditorStore;
        store.getState().reset();
        store.getState().hydrate({
          zone: {
            id: `z-${zoneType}-${w}x${h}`,
            gardenId: 'g-matrix',
            name: `${zoneType} ${w}x${h}`,
            type: zoneType,
            description: null,
            area: String(w * h),
            positionX: null,
            positionY: null,
            width: String(w),
            height: String(h),
            color: null,
            imageUrl: null,
            settings,
            createdAt: '2026-01-01T00:00:00.000Z',
            updatedAt: '2026-01-01T00:00:00.000Z',
          },
          garden: { id: 'g-matrix', name: 'Сад' },
          plants: [
            {
              id: 'p-unplaced',
              zoneId: `z-${zoneType}-${w}x${h}`,
              plantTypeId: samplePlantType.id,
              name: 'Unplaced',
              variety: null,
              description: null,
              quantity: 1,
              positionX: '0',
              positionY: '0',
              size: '0.4',
              rotation: '0',
              plantedAt: null,
              status: 'PLANNED',
              version: 1,
              createdAt: '2026-01-01T00:00:00.000Z',
              updatedAt: '2026-01-01T00:00:00.000Z',
              plantType: {
                id: samplePlantType.id,
                name: samplePlantType.name,
                scientificName: samplePlantType.scientificName,
                category: samplePlantType.category,
                iconKey: samplePlantType.iconKey,
              },
              openProblemsCount: 0,
            },
          ],
        });

        let addedCount = 0;
        for (let i = 0; i < 8; i += 1) {
          if (store.getState().addPlantFromType(samplePlantType, { x: w / 2, y: h / 2 })) {
            addedCount += 1;
          } else {
            expect(store.getState().lastBlockReason).toBe('full');
          }
        }
        const dupOk = store.getState().duplicateSelected();
        if (dupOk) {
          addedCount += 1;
        } else {
          expect(store.getState().lastBlockReason).toBe('full');
        }

        const active = store.getState().getActivePlants();
        expect(active).toHaveLength(1 + addedCount);
        expect(active.length).toBeGreaterThanOrEqual(1);
        for (const p of active) {
          expect(Number.isFinite(p.positionX)).toBe(true);
          expect(Number.isFinite(p.positionY)).toBe(true);
          expect(
            isInsideAllowedArea({
              x: p.positionX,
              y: p.positionY,
              widthM: w,
              heightM: h,
              sizeM: p.size,
              zoneType,
              settings,
            }),
          ).toBe(true);
        }

        // Жодна пара рослин не повинна накладатися одна на одну
        for (let i = 0; i < active.length; i += 1) {
          for (let j = i + 1; j < active.length; j += 1) {
            const dist = Math.hypot(
              active[i].positionX - active[j].positionX,
              active[i].positionY - active[j].positionY,
            );
            expect(dist).toBeGreaterThanOrEqual(active[i].size * 0.85 - 1e-6);
          }
        }

        // Corner, center, and out-of-bounds drag/commit checks
        const pid = active[0].id;
        const targets: Array<[number, number]> = [
          [0, 0],
          [w, 0],
          [0, h],
          [w, h],
          [w / 2, h / 2],
          [-5, -5],
          [w + 5, h + 5],
        ];
        for (const [tx, ty] of targets) {
          store.getState().previewPlantPosition(pid, tx, ty);
          const preview = store.getState().plants[pid];
          expect(Number.isFinite(preview.positionX)).toBe(true);
          expect(Number.isFinite(preview.positionY)).toBe(true);

          for (const snap of [true, false]) {
            store.getState().commitPlantPosition(pid, tx, ty, { snap });
            const cur = store.getState().plants[pid];
            expect(
              isInsideAllowedArea({
                x: cur.positionX,
                y: cur.positionY,
                widthM: w,
                heightM: h,
                sizeM: cur.size,
                zoneType,
                settings,
              }),
            ).toBe(true);
          }
        }

        // Undo / redo / delete consistency
        const beforeUndo = { ...store.getState().plants[pid] };
        store.getState().undo();
        store.getState().redo();
        expect(store.getState().plants[pid].positionX).toBe(beforeUndo.positionX);
        expect(store.getState().plants[pid].positionY).toBe(beforeUndo.positionY);

        const countBeforeDelete = store.getState().getActivePlants().length;
        store.getState().select(pid);
        store.getState().deleteSelected();
        expect(store.getState().getActivePlants()).toHaveLength(countBeforeDelete - 1);
      }

      expect(testedCount).toBeGreaterThan(0);
    },
  );

  it('keeps canvas bounds and SVG line counts safe across phones, tablets, zooms, and aspect ratios', () => {
    const viewports: Array<[number, number]> = [
      [320, 568],
      [390, 844],
      [430, 932],
      [768, 1024],
      [1024, 768],
    ];
    const beds: Array<[number, number]> = [
      [10, 20],
      [20, 10],
      [10, 10],
      [1, 10],
      [10, 1],
      [100, 100],
    ];
    const scales = [1, 2, 4];
    const padding = 16;

    for (const [stageW, stageH] of viewports) {
      const innerW = stageW - padding * 2;
      const innerH = stageH - padding * 2;

      for (const [w, h] of beds) {
        const basePx = computePxPerMeter({
          stageWidthPx: innerW,
          stageHeightPx: innerH,
          bedWidthM: w,
          bedHeightM: h,
          padding: 1,
          scale: 1,
        });
        const gridStepM = resolveGridCellSizeM(w, h);

        for (const scale of scales) {
          const pxPerMeter = basePx * scale;
          const zoneW = w * pxPerMeter;
          const zoneH = h * pxPerMeter;

          const res = clampCanvasOffset({
            offsetX: 9999,
            offsetY: -9999,
            stageW,
            stageH,
            zoneW,
            zoneH,
            padding,
          });
          const originX = (stageW - zoneW) / 2 + res.offsetX;
          const originY = (stageH - zoneH) / 2 + res.offsetY;

          if (zoneW <= innerW + 1e-6) {
            expect(originX).toBeGreaterThanOrEqual(padding - 1e-6);
            expect(originX + zoneW).toBeLessThanOrEqual(stageW - padding + 1e-6);
          } else {
            expect(originX).toBeLessThanOrEqual(padding + 1e-6);
            expect(originX + zoneW).toBeGreaterThanOrEqual(stageW - padding - 1e-6);
          }

          if (zoneH <= innerH + 1e-6) {
            expect(originY).toBeGreaterThanOrEqual(padding - 1e-6);
            expect(originY + zoneH).toBeLessThanOrEqual(stageH - padding + 1e-6);
          } else {
            expect(originY).toBeLessThanOrEqual(padding + 1e-6);
            expect(originY + zoneH).toBeGreaterThanOrEqual(stageH - padding - 1e-6);
          }

          const effStep = resolveVisibleGridStep(gridStepM, pxPerMeter, 14, Math.max(w, h));
          expect(Math.max(w, h) / effStep).toBeLessThanOrEqual(MAX_GRID_LINES_PER_AXIS);
        }
      }
    }
  });
});

