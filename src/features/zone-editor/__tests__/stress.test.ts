import { useZoneEditorStore } from '@/src/features/zone-editor/store';
import {
  MAX_GRID_LINES_PER_AXIS,
  computeFillPositions,
  computeRowPositions,
  resolveVisibleGridStep,
  type RowPlantObstacle,
} from '@/src/features/zone-editor/lib/geometry';
import { defaultZoneSettings } from '@smart-garden/validation';
import type { BedLayoutDto, PlantTypeDto } from '@smart-garden/types';

const bedSettings = defaultZoneSettings('BED');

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

function makeLargeLayout(widthM: number, heightM: number, unplacedCount: number): BedLayoutDto {
  return {
    zone: {
      id: 'zone-stress',
      gardenId: 'garden-stress',
      name: 'Велика грядка',
      type: 'BED',
      description: null,
      area: String(widthM * heightM),
      positionX: null,
      positionY: null,
      width: String(widthM),
      height: String(heightM),
      color: null,
      imageUrl: null,
      settings: bedSettings,
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
    },
    garden: { id: 'garden-stress', name: 'Сад' },
    plants: Array.from({ length: unplacedCount }, (_, idx) => ({
      id: `p-${idx}`,
      zoneId: 'zone-stress',
      plantTypeId: 'type-1',
      name: `Рослина ${idx}`,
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
        id: 'type-1',
        name: 'Томат',
        scientificName: 'Solanum lycopersicum',
        category: 'VEGETABLE',
        iconKey: 'tomato',
      },
      openProblemsCount: 0,
    })),
  };
}

describe('Zone Bed load & concurrency stress tests', () => {
  beforeEach(() => {
    useZoneEditorStore.getState().reset();
  });

  it('hydrate з 200 нерозміщеними рослинами на грядці 50×50 м виконується швидко і без NaN', () => {
    const start = Date.now();
    useZoneEditorStore.getState().hydrate(makeLargeLayout(50, 50, 200));
    const elapsedMs = Date.now() - start;

    const state = useZoneEditorStore.getState();
    const list = Object.values(state.plants);
    expect(list).toHaveLength(200);
    expect(elapsedMs).toBeLessThan(500);
    expect(state.saveStatus).toBe('dirty');
    expect(state.editRevision).toBe(1);

    for (const plant of list) {
      expect(Number.isFinite(plant.positionX)).toBe(true);
      expect(Number.isFinite(plant.positionY)).toBe(true);
      expect(plant.positionX).toBeGreaterThanOrEqual(0);
      expect(plant.positionX).toBeLessThanOrEqual(50);
      expect(plant.positionY).toBeGreaterThanOrEqual(0);
      expect(plant.positionY).toBeLessThanOrEqual(50);
    }
  });

  it('40 швидких додавань у ту саму точку розкладають рослини по грядці замість однієї купи', () => {
    useZoneEditorStore.getState().hydrate(makeLargeLayout(10, 6, 0));

    for (let i = 0; i < 40; i += 1) {
      useZoneEditorStore.getState().addPlantFromType(samplePlantType, { x: 5, y: 3 });
    }

    const list = Object.values(useZoneEditorStore.getState().plants);
    expect(list).toHaveLength(40);
    const uniqueCoords = new Set(list.map((p) => `${p.positionX.toFixed(2)},${p.positionY.toFixed(2)}`));
    expect(uniqueCoords.size).toBeGreaterThan(20);
  });

  it('200 preview-тіків + 1 commit створюють лише 1 запис історії undo', () => {
    useZoneEditorStore.getState().hydrate(makeLargeLayout(10, 6, 1));
    const id = 'p-0';

    const beforeHistory = useZoneEditorStore.getState().history.past.length;
    const beforeRev = useZoneEditorStore.getState().editRevision;

    for (let i = 1; i <= 200; i += 1) {
      useZoneEditorStore.getState().previewPlantPosition(id, 1 + i * 0.02, 2.5);
    }
    expect(useZoneEditorStore.getState().history.past.length).toBe(beforeHistory);

    useZoneEditorStore.getState().commitPlantPosition(id, 5.05, 2.55, { snap: false });
    const after = useZoneEditorStore.getState();
    expect(after.history.past.length).toBe(beforeHistory + 1);
    expect(after.editRevision).toBe(beforeRev + 1);
    expect(after.plants[id].positionX).toBeCloseTo(5.05, 5);
    expect(after.plants[id].positionY).toBeCloseTo(2.55, 5);
  });

  it('mergeSavedLayout не затирає новіші локальні правки під час паралельного збереження', () => {
    useZoneEditorStore.getState().hydrate(makeLargeLayout(10, 6, 0));
    useZoneEditorStore.getState().addPlantFromType(samplePlantType, { x: 2, y: 2 });
    const tempId = Object.keys(useZoneEditorStore.getState().plants)[0];

    // Імітуємо: користувач ще раз посунув рослину і додав другу поки тривало збереження першої
    useZoneEditorStore.getState().commitPlantPosition(tempId, 7.15, 4.25, { snap: false });
    useZoneEditorStore.getState().addPlantFromType(samplePlantType, { x: 3, y: 3 });

    const serverLayout = makeLargeLayout(10, 6, 0);
    serverLayout.zone.updatedAt = '2026-12-22T20:00:00.000Z';
    serverLayout.plants = [
      {
        ...makeLargeLayout(10, 6, 1).plants[0],
        id: 'server-id-1',
        positionX: '2',
        positionY: '2',
        version: 2,
      },
    ];

    useZoneEditorStore.getState().mergeSavedLayout({ [tempId]: 'server-id-1' }, serverLayout);
    const merged = useZoneEditorStore.getState();
    expect(merged.zone.updatedAt).toBe('2026-12-22T20:00:00.000Z');
    expect(merged.saveStatus).toBe('dirty');
    expect(merged.plants[tempId]).toBeUndefined();
    expect(merged.plants['server-id-1']).toBeDefined();
    expect(merged.plants['server-id-1'].isNew).toBe(false);
    expect(merged.plants['server-id-1'].version).toBe(2);
    // Новіші локальні координати збереглися!
    expect(merged.plants['server-id-1'].positionX).toBeCloseTo(7.15, 5);
    expect(merged.plants['server-id-1'].positionY).toBeCloseTo(4.25, 5);
    // Друга локальна рослина теж не зникла!
    expect(Object.keys(merged.plants)).toHaveLength(2);
  });

  it('resolveVisibleGridStep обмежує кількість ліній на вісь навіть для 200×200 м при 4x зумі', () => {
    const step = resolveVisibleGridStep(0.25, 200, 10, 200);
    expect(200 / step).toBeLessThanOrEqual(MAX_GRID_LINES_PER_AXIS);
  });

  it('стрес-тест геометрії: computeRowPositions і computeFillPositions при 1000 існуючих рослинах', () => {
    const existing: RowPlantObstacle[] = [];
    for (let i = 0; i < 1000; i += 1) {
      const col = i % 40;
      const row = Math.floor(i / 40);
      existing.push({ x: 0.5 + col * 0.5, y: 0.5 + row * 0.5, sizeM: 0.25 });
    }

    const rowStart = Date.now();
    const rowRes = computeRowPositions({
      start: { x: 0.5, y: 0.5 },
      end: { x: 19.5, y: 0.5 },
      spacingCm: 50,
      existingPlants: existing,
      zoneBounds: { widthM: 25, heightM: 20, zoneType: 'FIELD' },
      snap: false,
      gridStepM: 1,
      cellSizeM: 0.4,
      maxCount: 1000,
    });
    const rowMs = Date.now() - rowStart;

    const fillStart = Date.now();
    const fillRes = computeFillPositions({
      zoneBounds: { widthM: 25, heightM: 20, zoneType: 'FIELD' },
      scheme: 'staggered',
      spacingXCm: 60,
      spacingYCm: 60,
      rotated: false,
      existingPlants: existing,
      snap: false,
      gridStepM: 1,
      cellSizeM: 0.4,
      maxCount: 1000,
    });
    const fillMs = Date.now() - fillStart;

    expect(rowRes.skipped.length).toBeGreaterThan(20);
    expect(fillRes.positions.length).toBeGreaterThan(0);
    expect(fillRes.skipped.length).toBeGreaterThan(0);
    expect(rowMs).toBeLessThan(25);
    expect(fillMs).toBeLessThan(50);
  });

  it('стрес-тест даних/координат маркерів: hydrate і проекція 500 та 1000 рослин на зоні 50×50 м', () => {
    for (const count of [500, 1000]) {
      useZoneEditorStore.getState().reset();
      const layout = makeLargeLayout(50, 50, 0);
      layout.plants = Array.from({ length: count }, (_, idx) => ({
        ...makeLargeLayout(50, 50, 1).plants[0],
        id: `m-${idx}`,
        name: `Маркер ${idx}`,
        positionX: String(0.5 + (idx % 40) * 1.1),
        positionY: String(0.5 + Math.floor(idx / 40) * 1.1),
        size: '0.4',
      }));

      const t0 = Date.now();
      useZoneEditorStore.getState().hydrate(layout);
      const hydrateMs = Date.now() - t0;

      const list = Object.values(useZoneEditorStore.getState().plants);
      expect(list).toHaveLength(count);
      expect(hydrateMs).toBeLessThan(500);

      // Імітуємо обчислення екранних координат для всіх N маркерів у ZoneCanvas
      const pxPerMeter = 16;
      const t1 = Date.now();
      const projected = list.map((p) => {
        const radius = Math.max((p.size * pxPerMeter) / 2, 7);
        return {
          id: p.id,
          x: Math.min(Math.max(p.positionX * pxPerMeter, radius), 50 * pxPerMeter - radius),
          y: Math.min(Math.max(p.positionY * pxPerMeter, radius), 50 * pxPerMeter - radius),
          radius,
        };
      });
      const projMs = Date.now() - t1;
      expect(projected).toHaveLength(count);
      expect(projMs).toBeLessThan(50);
    }
  });
});

