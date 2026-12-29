import { useZoneEditorStore } from '@/src/features/zone-editor/store';
import { markerTone } from '@/src/features/zone-editor/store';
import type { CanvasPlant } from '@/src/features/zone-editor/store';
import { defaultZoneSettings } from '@smart-garden/validation';
import { shouldSnapToRows } from '@/src/features/zone-editor/lib/geometry';

const bedSettings = defaultZoneSettings('BED');

const basePlant = (overrides: Partial<Pick<CanvasPlant, 'status' | 'openProblemsCount'>> = {}): CanvasPlant => ({
  id: 'p1',
  plantTypeId: 't1',
  name: 'Томат',
  variety: null,
  description: null,
  quantity: 1,
  positionX: 1,
  positionY: 1,
  size: 0.4,
  rotation: 0,
  plantedAt: null,
  status: 'GROWING',
  version: 1,
  plantType: {
    id: 't1',
    name: 'Томат',
    scientificName: '',
    category: 'VEGETABLE',
    iconKey: '🍅',
  },
  openProblemsCount: 0,
  ...overrides,
});

describe('markerTone', () => {
  it('FINISHED → done', () => {
    expect(markerTone(basePlant({ status: 'FINISHED' }))).toBe('done');
  });

  it('HAS_PROBLEM або відкритих проблем > 0 → danger', () => {
    expect(markerTone(basePlant({ status: 'HAS_PROBLEM', openProblemsCount: 1 }))).toBe('danger');
  });

  it('PLANNED → attention', () => {
    expect(markerTone(basePlant({ status: 'PLANNED' }))).toBe('attention');
  });

  it('за замовчуванням ok', () => {
    expect(markerTone(basePlant())).toBe('ok');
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

describe('store initial state', () => {
  it('не падає при getState', () => {
    const state = useZoneEditorStore.getState();
    expect(state.zoneId).toBe('');
    expect(state.plants).toEqual({});
    expect(state.history).toEqual({ past: [], future: [] });
  });
});

describe('hydrate — рослини з вебу без позиції', () => {
  const layoutNull = {
    zone: {
      id: 'z1',
      gardenId: 'g1',
      name: 'мвапвап',
      type: 'BED' as const,
      width: '4',
      height: '2',
      settings: bedSettings,
      updatedAt: '2026-01-01T00:00:00.000Z',
    },
    garden: { id: 'g1', name: 'Сад' },
    plants: [
      {
        id: 'plant-null',
        zoneId: 'z1',
        plantTypeId: 't1',
        name: 'Інжир',
        variety: null,
        description: null,
        quantity: 1,
        // null — як у зон, створених у вебі через форму (без редактора)
        positionX: null,
        positionY: null,
        size: null,
        rotation: null,
        plantedAt: null,
        status: 'PLANNED' as const,
        version: 1,
        createdAt: '',
        updatedAt: '',
        plantType: {
          id: 't1',
          name: 'Інжир',
          scientificName: '',
          category: 'OTHER' as const,
          iconKey: '🪴',
        },
        openProblemsCount: 0,
      },
    ],
  };

  it('розставляє NaN-координати у вільне місце зони', () => {
    useZoneEditorStore.getState().hydrate(layoutNull as never);
    const plant = useZoneEditorStore.getState().plants['plant-null'];
    expect(plant).toBeDefined();
    expect(Number.isFinite(plant.positionX)).toBe(true);
    expect(Number.isFinite(plant.positionY)).toBe(true);
    // центр рослини в межах зони 4×2
    expect(plant.positionX).toBeGreaterThanOrEqual(0);
    expect(plant.positionY).toBeGreaterThanOrEqual(0);
    expect(plant.positionX).toBeLessThanOrEqual(4);
    expect(plant.positionY).toBeLessThanOrEqual(2);
  });

  it('позначає зону як dirty, щоб автозбереження зберегло нові позиції', () => {
    useZoneEditorStore.getState().hydrate(layoutNull as never);
    expect(useZoneEditorStore.getState().saveStatus).toBe('dirty');
  });

  it('серіалізований бекендом \'0\' теж вважається «без позиції»', () => {
    const layoutZero = {
      ...layoutNull,
      plants: [
        {
          ...layoutNull.plants[0],
          // саме так бекенд віддає NULL: decimalToString(positionX) ?? '0'
          positionX: '0',
          positionY: '0',
          size: '0.4',
          rotation: '0',
        },
      ],
    };
    useZoneEditorStore.getState().hydrate(layoutZero as never);
    const plant = useZoneEditorStore.getState().plants['plant-null'];
    expect(Number.isFinite(plant.positionX)).toBe(true);
    // не стоїть рівно в куті (0,0)
    expect(plant.positionX === 0 && plant.positionY === 0).toBe(false);
  });

  it('кілька рослин без позиції не накладаються одна на одну', () => {
    const many = {
      ...layoutNull,
      plants: Array.from({ length: 4 }, (_, i) => ({
        ...layoutNull.plants[0],
        id: `plant-${i}`,
        positionX: null,
        positionY: null,
      })),
    };
    useZoneEditorStore.getState().hydrate(many as never);
    const plants = useZoneEditorStore.getState().plants;
    const placed = Object.values(plants);
    expect(placed).toHaveLength(4);
    // усі мають фінальні координати в межах зони
    for (const p of placed) {
      expect(Number.isFinite(p.positionX)).toBe(true);
      expect(Number.isFinite(p.positionY)).toBe(true);
    }
    // перевіряємо попарну відстань — жодна пара не накладається (радіус ~0.2)
    for (let i = 0; i < placed.length; i += 1) {
      for (let j = i + 1; j < placed.length; j += 1) {
        const d = Math.hypot(
          placed[i].positionX - placed[j].positionX,
          placed[i].positionY - placed[j].positionY,
        );
        expect(d).toBeGreaterThan(0);
      }
    }
  });
});

describe('commitPlantPosition — крайні верхні та нижні рядки сітки', () => {
  it('дозволяє ставити рослину у верхні та нижні 2 рядки грядки BED (5x5m)', () => {
    const bed5x5 = {
      zone: {
        id: 'z-5x5',
        gardenId: 'g1',
        name: 'Грядка',
        type: 'BED' as const,
        width: '5',
        height: '5',
        settings: bedSettings,
        updatedAt: '2026-01-01T00:00:00.000Z',
      },
      garden: { id: 'g1', name: 'Сад' },
      plants: [
        {
          id: 'p-edge',
          zoneId: 'z-5x5',
          plantTypeId: 't1',
          name: 'Абрикос',
          variety: null,
          description: null,
          quantity: 1,
          positionX: '1.0',
          positionY: '2.5',
          size: '0.4',
          rotation: '0',
          plantedAt: null,
          status: 'PLANNED' as const,
          version: 1,
          plantType: {
            id: 't1',
            name: 'Абрикос',
            scientificName: '',
            category: 'TREE' as const,
            iconKey: null,
          },
          openProblemsCount: 0,
        },
      ],
    };

    useZoneEditorStore.getState().hydrate(bed5x5 as never);

    // Верхні квадрати (0..1.0м) стають у центр 0.5м і не відкидаються всередину
    useZoneEditorStore.getState().commitPlantPosition('p-edge', 1, 0.25);
    expect(useZoneEditorStore.getState().plants['p-edge'].positionY).toBeCloseTo(0.5, 5);

    useZoneEditorStore.getState().commitPlantPosition('p-edge', 1, 0.05);
    expect(useZoneEditorStore.getState().plants['p-edge'].positionY).toBeCloseTo(0.5, 5);

    // Нижні квадрати (4.0..5.0м) стають у центр 4.5м
    useZoneEditorStore.getState().commitPlantPosition('p-edge', 1, 4.75);
    expect(useZoneEditorStore.getState().plants['p-edge'].positionY).toBeCloseTo(4.5, 5);

    useZoneEditorStore.getState().commitPlantPosition('p-edge', 1, 4.95);
    expect(useZoneEditorStore.getState().plants['p-edge'].positionY).toBeCloseTo(4.5, 5);
  });

  it('підтримує точний зсув { snap: false } з кроком 0.05м навіть при увімкненому snapToGrid', () => {
    const store = useZoneEditorStore.getState();
    store.commitPlantPosition('p-edge', 1.0, 2.5);
    expect(useZoneEditorStore.getState().snapToGrid).toBe(true);

    // Зсув на +0.05 м має зберегтися рівно 1.05 м і 2.55 м, а не притягнутися назад до центру
    useZoneEditorStore.getState().commitPlantPosition('p-edge', 1.05, 2.55, { snap: false });
    expect(useZoneEditorStore.getState().plants['p-edge'].positionX).toBeCloseTo(1.05, 5);
    expect(useZoneEditorStore.getState().plants['p-edge'].positionY).toBeCloseTo(2.55, 5);

    // Кламп за межами грядки (5×5, квадрат 1.0м, розмір рослини 0.74м → радіус 0.37м) лишається активним
    useZoneEditorStore.getState().commitPlantPosition('p-edge', 99, -5, { snap: false });
    expect(useZoneEditorStore.getState().plants['p-edge'].positionX).toBeCloseTo(4.63, 5);
    expect(useZoneEditorStore.getState().plants['p-edge'].positionY).toBeCloseTo(0.37, 5);
  });
});

describe('10×10 грядка — розміщення 1 рослина = 1 великий квадрат (5×5 по 2 м)', () => {
  const bed10x10 = {
    zone: {
      id: 'z-10',
      gardenId: 'g1',
      name: 'Велика грядка',
      type: 'BED' as const,
      width: '10',
      height: '10',
      settings: bedSettings,
      updatedAt: '2026-01-01T00:00:00.000Z',
    },
    garden: { id: 'g1', name: 'Сад' },
    plants: [
      {
        id: 'p-existing',
        zoneId: 'z-10',
        plantTypeId: 't1',
        name: 'Бузок',
        variety: null,
        description: null,
        quantity: 1,
        positionX: '3.0',
        positionY: '1.0',
        size: '0.4',
        rotation: '0',
        plantedAt: null,
        status: 'PLANNED' as const,
        version: 1,
        createdAt: '',
        updatedAt: '',
        plantType: { id: 't1', name: 'Бузок', scientificName: '', category: 'SHRUB' as const, iconKey: null },
        openProblemsCount: 0,
      },
    ],
  };

  it('hydrate виставляє gridStepM=2 та масштабує рослину до 1.48 м', () => {
    useZoneEditorStore.getState().hydrate(bed10x10 as never);
    const state = useZoneEditorStore.getState();
    expect(state.gridStepM).toBe(2);
    expect(state.plants['p-existing'].size).toBeCloseTo(1.48, 5);
  });

  it('нові рослини стають по центру вільних великих квадратів без накладання', () => {
    useZoneEditorStore.getState().hydrate(bed10x10 as never);
    const type = {
      id: 't1',
      name: 'Томат',
      scientificName: null,
      description: null,
      category: 'VEGETABLE' as const,
      iconKey: null,
      isCustom: false,
      ownerId: null,
    };
    useZoneEditorStore.getState().addPlantFromType(type as never, { x: 0.2, y: 0.2 });
    useZoneEditorStore.getState().addPlantFromType(type as never, { x: 0.2, y: 0.2 });
    const added = Object.values(useZoneEditorStore.getState().plants).filter((p) => p.isNew);
    expect(added).toHaveLength(2);
    expect(added[0]).toMatchObject({ positionX: 1, positionY: 1, size: 1.48 });
    // (3, 1) уже зайнятий рослиною Бузок → наступний вільний великий квадрат (5, 1)
    expect(added[1]).toMatchObject({ positionX: 5, positionY: 1, size: 1.48 });
  });
});

describe('mergeSavedLayout — захист від багів автозбереження', () => {
  it('оновлює версію вже існуючої рослини та прибирає видалену, не затираючи новіші локальні правки', () => {
    const baseLayout = {
      zone: {
        id: 'z-merge',
        gardenId: 'g1',
        name: 'Тест',
        type: 'BED' as const,
        width: '10',
        height: '10',
        settings: bedSettings,
        updatedAt: '2026-01-01T00:00:00.000Z',
      },
      garden: { id: 'g1', name: 'Сад' },
      plants: [
        {
          id: 'srv-1',
          zoneId: 'z-merge',
          plantTypeId: 't1',
          name: 'Томат',
          variety: null,
          description: null,
          quantity: 1,
          positionX: '1.0',
          positionY: '1.0',
          size: '1.48',
          rotation: '0',
          plantedAt: null,
          status: 'PLANNED' as const,
          version: 1,
          createdAt: '',
          updatedAt: '',
          plantType: { id: 't1', name: 'Томат', scientificName: '', category: 'VEGETABLE' as const, iconKey: null },
          openProblemsCount: 0,
        },
        {
          id: 'srv-del',
          zoneId: 'z-merge',
          plantTypeId: 't1',
          name: 'Видалена',
          variety: null,
          description: null,
          quantity: 1,
          positionX: '3.0',
          positionY: '1.0',
          size: '1.48',
          rotation: '0',
          plantedAt: null,
          status: 'PLANNED' as const,
          version: 1,
          createdAt: '',
          updatedAt: '',
          plantType: { id: 't1', name: 'Видалена', scientificName: '', category: 'VEGETABLE' as const, iconKey: null },
          openProblemsCount: 0,
        },
      ],
    };

    useZoneEditorStore.getState().hydrate(baseLayout as never);
    // Користувач посунув srv-1 вже ПІСЛЯ старту попереднього save, і видалив srv-del
    useZoneEditorStore.getState().commitPlantPosition('srv-1', 4.5, 4.5);
    useZoneEditorStore.getState().select('srv-del');
    useZoneEditorStore.getState().deleteSelected();

    // Користувач додав нову рослину локально після старту попереднього save
    useZoneEditorStore.getState().addPlantFromType(
      {
        id: 't1',
        name: 'Огірок',
        scientificName: null,
        description: null,
        category: 'VEGETABLE' as const,
        iconKey: null,
        isCustom: false,
        ownerId: null,
      } as never,
      { x: 2.5, y: 2.5 },
    );

    // Сервер повернув оновлений layout: srv-1 має version: 2, srv-del вже видалена на сервері
    const savedLayout = {
      ...baseLayout,
      zone: { ...baseLayout.zone, updatedAt: '2026-01-01T00:01:00.000Z' },
      plants: [{ ...baseLayout.plants[0], version: 2 }],
    };

    useZoneEditorStore.getState().mergeSavedLayout({}, savedLayout as never);

    const state = useZoneEditorStore.getState();
    // srv-1 зберегла новішу локальну позицію 5×5 (центр квадрата [4..6, 4..6]), але отримала свіжу версію 2 із сервера
    expect(state.plants['srv-1'].positionX).toBe(5);
    expect(state.plants['srv-1'].positionY).toBe(5);
    expect(state.plants['srv-1'].version).toBe(2);
    // srv-del прибрана, щоб наступний save не слав повторний delete → 404
    expect(state.plants['srv-del']).toBeUndefined();
    // Нова рослина, додана під час save, не загубилась
    const localNew = Object.values(state.plants).filter((p) => p.isNew);
    expect(localNew).toHaveLength(1);
    expect(localNew[0].name).toBe('Огірок');
    expect(state.zone.updatedAt).toBe('2026-01-01T00:01:00.000Z');
  });
});

describe('ліміт рослин у зоні (100)', () => {
  it('не дозволяє додати або дублювати понад 100 активних рослин', () => {
    const layout = {
      zone: {
        id: 'z-limit',
        gardenId: 'g1',
        name: 'Тест',
        type: 'BED' as const,
        width: '10',
        height: '10',
        settings: bedSettings,
        updatedAt: '2026-01-01T00:00:00.000Z',
      },
      garden: { id: 'g1', name: 'Сад' },
      plants: Array.from({ length: 100 }, (_, i) => ({
        id: `p-${i}`,
        zoneId: 'z-limit',
        plantTypeId: 't1',
        name: `Рослина ${i}`,
        variety: null,
        description: null,
        quantity: 1,
        positionX: String(1 + (i % 5) * 2),
        positionY: String(1 + Math.floor(i / 20) * 2),
        size: '1.48',
        rotation: '0',
        plantedAt: null,
        status: 'PLANNED' as const,
        version: 1,
        createdAt: '',
        updatedAt: '',
        plantType: { id: 't1', name: 'Томат', scientificName: '', category: 'VEGETABLE' as const, iconKey: null },
        openProblemsCount: 0,
      })),
    };

    useZoneEditorStore.getState().hydrate(layout as never);
    const type = {
      id: 't1',
      name: 'Огірок',
      scientificName: null,
      description: null,
      category: 'VEGETABLE' as const,
      iconKey: null,
      isCustom: false,
      ownerId: null,
    };

    expect(useZoneEditorStore.getState().addPlantFromType(type as never, { x: 1, y: 1 })).toBe(false);
    useZoneEditorStore.getState().select('p-0');
    expect(useZoneEditorStore.getState().duplicateSelected()).toBe(false);
    expect(useZoneEditorStore.getState().getActivePlants()).toHaveLength(100);
  });
});

describe('duplicateSelected — послідовна нумерація без "(копія)"', () => {
  const layoutForClone = (names: string[]) => ({
    zone: {
      id: 'z-clone',
      gardenId: 'g1',
      name: 'Грядка',
      type: 'BED' as const,
      width: '10',
      height: '10',
      settings: bedSettings,
      updatedAt: '2026-01-01T00:00:00.000Z',
    },
    garden: { id: 'g1', name: 'Сад' },
    plants: names.map((name, i) => ({
      id: `clone-${i}`,
      zoneId: 'z-clone',
      plantTypeId: 't1',
      name,
      variety: null,
      description: null,
      quantity: 1,
      positionX: String(1 + i * 2),
      positionY: '1',
      size: '1.48',
      rotation: '0',
      plantedAt: null,
      status: 'PLANNED' as const,
      version: 1,
      createdAt: '',
      updatedAt: '',
      plantType: { id: 't1', name: 'Аґрус', scientificName: 'Ribes uva-crispa', category: 'SHRUB' as const, iconKey: null },
      openProblemsCount: 0,
    })),
  });

  it('створює Аґрус 1, Аґрус 2, Аґрус 3 замість (копія)', () => {
    useZoneEditorStore.getState().hydrate(layoutForClone(['Аґрус']) as never);
    useZoneEditorStore.getState().select('clone-0');
    expect(useZoneEditorStore.getState().duplicateSelected()).toBe(true);
    expect(useZoneEditorStore.getState().getSelectedPlant()?.name).toBe('Аґрус 1');

    // Клонуємо вже Аґрус 1 → має стати Аґрус 2 (а не «Аґрус 1 1»)
    expect(useZoneEditorStore.getState().duplicateSelected()).toBe(true);
    expect(useZoneEditorStore.getState().getSelectedPlant()?.name).toBe('Аґрус 2');

    // Клонуємо знову → Аґрус 3
    expect(useZoneEditorStore.getState().duplicateSelected()).toBe(true);
    expect(useZoneEditorStore.getState().getSelectedPlant()?.name).toBe('Аґрус 3');
  });

  it('очищає старі суфікси "(копія) (копія)" при клонуванні', () => {
    useZoneEditorStore.getState().hydrate(layoutForClone(['Аґрус (копія) (копія)']) as never);
    useZoneEditorStore.getState().select('clone-0');
    expect(useZoneEditorStore.getState().duplicateSelected()).toBe(true);
    expect(useZoneEditorStore.getState().getSelectedPlant()?.name).toBe('Аґрус 1');
  });

  it('повторно використовує звільнений номер після видалення', () => {
    useZoneEditorStore.getState().hydrate(layoutForClone(['Аґрус', 'Аґрус 1', 'Аґрус 2', 'Аґрус 3']) as never);
    useZoneEditorStore.getState().select('clone-2');
    useZoneEditorStore.getState().deleteSelected();
    useZoneEditorStore.getState().select('clone-0');
    expect(useZoneEditorStore.getState().duplicateSelected()).toBe(true);
    expect(useZoneEditorStore.getState().getSelectedPlant()?.name).toBe('Аґрус 2');
  });

  it('дозволяє перейменувати рослину через updatePlantFields і ставить dirty', () => {
    useZoneEditorStore.getState().hydrate(layoutForClone(['Аґрус']) as never);
    useZoneEditorStore.getState().updatePlantFields('clone-0', { name: 'Мій аґрус' });
    expect(useZoneEditorStore.getState().plants['clone-0'].name).toBe('Мій аґрус');
    expect(useZoneEditorStore.getState().plants['clone-0'].dirty).toBe(true);
    expect(useZoneEditorStore.getState().saveStatus).toBe('dirty');
  });
});

describe('delta dirty tracking та applyChunkSaved', () => {
  const makeLayout50 = () => ({
    zone: {
      id: 'z-delta',
      gardenId: 'g1',
      name: 'Велика грядка',
      type: 'BED' as const,
      width: '10',
      height: '20',
      settings: bedSettings,
      updatedAt: '2026-01-01T00:00:00.000Z',
    },
    garden: { id: 'g1', name: 'Сад' },
    plants: Array.from({ length: 50 }, (_, i) => ({
      id: `srv-${i}`,
      zoneId: 'z-delta',
      plantTypeId: 't1',
      name: `Аґрус ${i + 1}`,
      variety: null,
      description: null,
      quantity: 1,
      positionX: String(1 + (i % 5) * 2),
      positionY: String(1 + Math.floor(i / 5) * 2),
      size: '1.48',
      rotation: '0',
      plantedAt: null,
      status: 'PLANNED' as const,
      version: 1,
      createdAt: '',
      updatedAt: '',
      plantType: { id: 't1', name: 'Аґрус', scientificName: 'Ribes uva-crispa', category: 'SHRUB' as const, iconKey: null },
      openProblemsCount: 0,
    })),
  });

  it('помічає dirty тільки змінену рослину на грядці з 50 рослинами', () => {
    useZoneEditorStore.getState().hydrate(makeLayout50() as never);
    const initiallyDirty = Object.values(useZoneEditorStore.getState().plants).filter((p) => p.dirty);
    expect(initiallyDirty).toHaveLength(0);

    useZoneEditorStore.getState().updatePlantFields('srv-7', { name: 'Аґрус Особливий' });
    const afterRename = Object.values(useZoneEditorStore.getState().plants).filter((p) => p.dirty);
    expect(afterRename).toHaveLength(1);
    expect(afterRename[0].id).toBe('srv-7');
  });

  it('applyChunkSaved очищає dirty лише збереженого чанка та перемаплює selectedId', () => {
    const baseLayout = makeLayout50();
    const layout48 = { ...baseLayout, plants: baseLayout.plants.slice(0, 48) };
    useZoneEditorStore.getState().hydrate(layout48 as never);
    const type = {
      id: 't1',
      name: 'Аґрус',
      scientificName: null,
      description: null,
      category: 'SHRUB' as const,
      iconKey: null,
      isCustom: false,
      ownerId: null,
    };
    expect(useZoneEditorStore.getState().addPlantFromType(type as never, { x: 1, y: 1 })).toBe(
      true,
    );
    const firstTmpId = useZoneEditorStore.getState().selectedId!;
    expect(useZoneEditorStore.getState().addPlantFromType(type as never, { x: 3, y: 1 })).toBe(
      true,
    );
    const secondTmpId = useZoneEditorStore.getState().selectedId!;

    const serverAfterChunk1 = {
      ...layout48,
      zone: { ...layout48.zone, updatedAt: '2026-01-01T00:05:00.000Z' },
      plants: [
        ...layout48.plants,
        {
          ...layout48.plants[0],
          id: 'real-new-1',
          version: 1,
        },
      ],
    };

    useZoneEditorStore.getState().select(firstTmpId);
    useZoneEditorStore
      .getState()
      .applyChunkSaved([firstTmpId], { [firstTmpId]: 'real-new-1' }, serverAfterChunk1 as never, true);

    const state = useZoneEditorStore.getState();
    expect(state.selectedId).toBe('real-new-1');
    expect(state.plants['real-new-1'].isNew).toBe(false);
    expect(state.plants['real-new-1'].dirty).toBe(false);
    expect(state.plants[secondTmpId].isNew).toBe(true);
    expect(state.plants[secondTmpId].dirty).toBe(true);
    expect(state.zone.updatedAt).toBe('2026-01-01T00:05:00.000Z');
  });

  it('undo коректно зберігає dirty та не губить серверну рослину', () => {
    useZoneEditorStore.getState().hydrate(makeLayout50() as never);
    useZoneEditorStore.getState().updatePlantFields('srv-0', { name: 'Змінена назва' });
    useZoneEditorStore.getState().undo();
    const p0 = useZoneEditorStore.getState().plants['srv-0'];
    expect(p0.name).toBe('Аґрус 1');
    expect(p0.dirty).toBe(true);
  });
});

describe('заборона накладання та переповнення грядки', () => {
  const emptyBed10x20 = {
    zone: {
      id: 'z-full-10x20',
      gardenId: 'g1',
      name: 'Грядка 10×20',
      type: 'BED' as const,
      width: '10',
      height: '20',
      settings: bedSettings,
      updatedAt: '2026-01-01T00:00:00.000Z',
    },
    garden: { id: 'g1', name: 'Сад' },
    plants: [],
  };

  const plantType = {
    id: 't1',
    name: 'Рукола',
    scientificName: 'Eruca vesicaria',
    category: 'HERB' as const,
    iconKey: null,
  };

  it('заповнює всі 50 клітинок і забороняє 51-е додавання чи клонування поверх інших', () => {
    useZoneEditorStore.getState().hydrate(emptyBed10x20 as never);
    for (let i = 0; i < 50; i += 1) {
      expect(useZoneEditorStore.getState().addPlantFromType(plantType as never, { x: 5, y: 10 })).toBe(
        true,
      );
    }
    expect(useZoneEditorStore.getState().getActivePlants()).toHaveLength(50);

    // 51-ша рослина — блок (грядка заповнена)
    expect(useZoneEditorStore.getState().addPlantFromType(plantType as never, { x: 1, y: 1 })).toBe(
      false,
    );
    expect(useZoneEditorStore.getState().lastBlockReason).toBe('full');

    // Клонування при заповненій грядці — блок (грядка заповнена)
    expect(useZoneEditorStore.getState().duplicateSelected()).toBe(false);
    expect(useZoneEditorStore.getState().lastBlockReason).toBe('full');
    expect(useZoneEditorStore.getState().getActivePlants()).toHaveLength(50);
  });

  it('не дозволяє перемістити або перетягнути рослину поверх зайнятої клітинки', () => {
    useZoneEditorStore.getState().hydrate(emptyBed10x20 as never);
    useZoneEditorStore.getState().addPlantFromType(plantType as never, { x: 1, y: 1 });
    const idA = useZoneEditorStore.getState().selectedId!;
    useZoneEditorStore.getState().addPlantFromType(plantType as never, { x: 3, y: 1 });
    const idB = useZoneEditorStore.getState().selectedId!;

    const aBefore = { ...useZoneEditorStore.getState().plants[idA] };
    const bPos = useZoneEditorStore.getState().plants[idB];

    useZoneEditorStore.getState().previewPlantPosition(idA, bPos.positionX, bPos.positionY);
    expect(useZoneEditorStore.getState().plants[idA].positionX).toBe(aBefore.positionX);
    expect(useZoneEditorStore.getState().plants[idA].positionY).toBe(aBefore.positionY);

    useZoneEditorStore.getState().commitPlantPosition(idA, bPos.positionX, bPos.positionY);
    expect(useZoneEditorStore.getState().plants[idA].positionX).toBe(aBefore.positionX);
    expect(useZoneEditorStore.getState().plants[idA].positionY).toBe(aBefore.positionY);
    expect(useZoneEditorStore.getState().lastBlockReason).toBe('full');
  });

  it('після видалення 1 рослини із заповненої грядки знову дозволяє посадити 1 рослину', () => {
    useZoneEditorStore.getState().hydrate(emptyBed10x20 as never);
    for (let i = 0; i < 50; i += 1) {
      useZoneEditorStore.getState().addPlantFromType(plantType as never, { x: 5, y: 10 });
    }
    const lastId = useZoneEditorStore.getState().selectedId!;
    const freed = { ...useZoneEditorStore.getState().plants[lastId] };
    useZoneEditorStore.getState().deleteSelected();
    expect(useZoneEditorStore.getState().getActivePlants()).toHaveLength(49);

    expect(useZoneEditorStore.getState().addPlantFromType(plantType as never, { x: 1, y: 1 })).toBe(
      true,
    );
    const added = useZoneEditorStore.getState().getSelectedPlant()!;
    expect(added.positionX).toBeCloseTo(freed.positionX, 5);
    expect(added.positionY).toBeCloseTo(freed.positionY, 5);
    expect(useZoneEditorStore.getState().lastBlockReason).toBeNull();
  });
});

describe('інструмент «Рядок» (addPlantRow, undo/redo одним кроком, квота, hydrate)', () => {
  const rowBed = {
    zone: {
      id: 'z-row-test',
      gardenId: 'g1',
      name: 'Грядка рядків',
      type: 'BED' as const,
      width: '10',
      height: '10',
      settings: bedSettings,
      updatedAt: '2026-01-01T00:00:00.000Z',
    },
    garden: { id: 'g1', name: 'Сад' },
    plants: [
      {
        id: 'existing-tomato',
        zoneId: 'z-row-test',
        plantTypeId: 't-tomato',
        name: 'Томат 1',
        variety: null,
        description: null,
        quantity: 1,
        positionX: '0.5',
        positionY: '0.5',
        size: '0.3',
        rotation: '0',
        plantedAt: null,
        status: 'PLANNED' as const,
        version: 1,
        createdAt: '',
        updatedAt: '',
        plantType: {
          id: 't-tomato',
          name: 'Томат',
          scientificName: 'Solanum lycopersicum',
          category: 'VEGETABLE' as const,
          iconKey: '🍅',
          spacingCm: 45,
        },
        openProblemsCount: 0,
      },
    ],
  };

  const tomatoTemplate = {
    id: 't-tomato',
    name: 'Томат',
    scientificName: 'Solanum lycopersicum',
    category: 'VEGETABLE' as const,
    iconKey: '🍅',
    spacingCm: 45,
  };

  beforeEach(() => {
    useZoneEditorStore.getState().reset();
    useZoneEditorStore.getState().hydrate(rowBed as never);
  });

  it('hydrate зберігає менший діаметр рослин із рядка, а не розтягує до cellSize', () => {
    expect(useZoneEditorStore.getState().plants['existing-tomato'].size).toBeCloseTo(0.3, 5);
  });

  it('addPlantRow продовжує нумерацію, позначає dirty та відміняється одним Undo', () => {
    const added = useZoneEditorStore.getState().addPlantRow(
      tomatoTemplate,
      [
        { x: 1, y: 2 },
        { x: 1.45, y: 2 },
        { x: 1.9, y: 2 },
      ],
      0.36,
    );
    expect(added).toBe(3);

    const active = useZoneEditorStore.getState().getActivePlants();
    expect(active).toHaveLength(4);
    const created = active.filter((p) => p.isNew);
    expect(created.map((p) => p.name)).toEqual(['Томат 2', 'Томат 3', 'Томат 4']);
    expect(created.every((p) => p.dirty === true)).toBe(true);
    expect(created.every((p) => Math.abs(p.size - 0.36) < 1e-6)).toBe(true);
    expect(useZoneEditorStore.getState().history.past).toHaveLength(1);

    // Один Undo видаляє весь ряд
    useZoneEditorStore.getState().undo();
    expect(useZoneEditorStore.getState().getActivePlants()).toHaveLength(1);
    expect(useZoneEditorStore.getState().getActivePlants()[0]?.name).toBe('Томат 1');

    // Один Redo повертає весь ряд
    useZoneEditorStore.getState().redo();
    expect(useZoneEditorStore.getState().getActivePlants()).toHaveLength(4);
  });

  it('setRowMode / setRowSpacingCm / setRowTemplate коректно працюють і кламплять крок', () => {
    useZoneEditorStore.getState().setRowMode(true, tomatoTemplate);
    expect(useZoneEditorStore.getState().rowTool.active).toBe(true);
    expect(useZoneEditorStore.getState().rowTool.spacingCm).toBe(45);

    useZoneEditorStore.getState().setRowSpacingCm(999);
    expect(useZoneEditorStore.getState().rowTool.spacingCm).toBe(300);

    useZoneEditorStore.getState().setRowSpacingCm(1);
    expect(useZoneEditorStore.getState().rowTool.spacingCm).toBe(5);

    useZoneEditorStore.getState().setRowMode(false);
    expect(useZoneEditorStore.getState().rowTool.active).toBe(false);
  });

  it('обмежує кількість рослин у рядку динамічною місткістю зони (10×10 = 25 на великій клітинці, snap-off до HARD_CAP 1000)', () => {
    // Без snap (size = 0.3 → крок ~0.365 м) на грядці 10×10 поміститься > 100 рослин!
    const positions120 = Array.from({ length: 120 }, (_, i) => ({
      x: 0.5 + (i % 12) * 0.75,
      y: 1.5 + Math.floor(i / 12) * 0.6,
    }));
    const added = useZoneEditorStore.getState().addPlantRow(tomatoTemplate, positions120, 0.3);
    expect(added).toBe(120);
    expect(useZoneEditorStore.getState().getActivePlants()).toHaveLength(121);
    expect(useZoneEditorStore.getState().lastBlockReason).toBeNull();

    // Зі звичайною великою клітинкою (25 місць) заповнена 10×10 блокується з причиною 'full'
    useZoneEditorStore.getState().reset();
    useZoneEditorStore.getState().hydrate(rowBed as never);
    const gridPositions = Array.from({ length: 30 }, (_, i) => ({
      x: 1 + (i % 5) * 2,
      y: 1 + Math.floor(i / 5) * 2,
    }));
    const addedGrid = useZoneEditorStore.getState().addPlantRow(tomatoTemplate, gridPositions);
    // 1 уже була → залишок 24 із 25 місць
    expect(addedGrid).toBe(24);
    expect(useZoneEditorStore.getState().getActivePlants()).toHaveLength(25);
    expect(useZoneEditorStore.getState().lastBlockReason).toBe('limit');

    // Спроба додати понад HARD_CAP (1000) на гігантській зоні 50×50 м обрізається до 1000
    useZoneEditorStore.getState().reset();
    useZoneEditorStore.getState().hydrate({
      ...rowBed,
      zone: { ...rowBed.zone, id: 'z-giant', type: 'FIELD' as const, width: '50', height: '50' },
      plants: [],
    } as never);
    const hugePositions = Array.from({ length: 1050 }, (_, i) => ({
      x: 0.5 + (i % 50) * 0.5,
      y: 0.5 + Math.floor(i / 50) * 0.5,
    }));
    const addedGiant = useZoneEditorStore.getState().addPlantRow(tomatoTemplate, hugePositions, 0.12);
    expect(addedGiant).toBe(1000);
    expect(useZoneEditorStore.getState().getActivePlants()).toHaveLength(1000);
    expect(useZoneEditorStore.getState().lastBlockReason).toBe('limit');
  });

  it('fillZone створює рослини одним Undo, вимикає fillTool і взаємовиключається з rowTool', () => {
    useZoneEditorStore.getState().setRowMode(true, tomatoTemplate);
    expect(useZoneEditorStore.getState().rowTool.active).toBe(true);

    useZoneEditorStore.getState().setFillMode(true, tomatoTemplate);
    expect(useZoneEditorStore.getState().fillTool.active).toBe(true);
    expect(useZoneEditorStore.getState().rowTool.active).toBe(false);
    expect(useZoneEditorStore.getState().fillTool.spacingXCm).toBe(45);
    expect(useZoneEditorStore.getState().fillTool.spacingYCm).toBe(45);

    useZoneEditorStore.getState().setFillScheme('staggered');
    useZoneEditorStore.getState().setFillSpacingXCm(50);
    useZoneEditorStore.getState().setFillSpacingYCm(60);
    useZoneEditorStore.getState().toggleFillRotation();
    expect(useZoneEditorStore.getState().fillTool.scheme).toBe('staggered');
    expect(useZoneEditorStore.getState().fillTool.spacingXCm).toBe(50);
    expect(useZoneEditorStore.getState().fillTool.spacingYCm).toBe(60);
    expect(useZoneEditorStore.getState().fillTool.rotated).toBe(true);

    const added = useZoneEditorStore.getState().fillZone(
      tomatoTemplate,
      [
        { x: 2, y: 2 },
        { x: 2.5, y: 2 },
        { x: 3, y: 2 },
        { x: 3.5, y: 2 },
      ],
      0.36,
    );
    expect(added).toBe(4);
    expect(useZoneEditorStore.getState().fillTool.active).toBe(false);
    expect(useZoneEditorStore.getState().fillTool.areaRect).toBeNull();
    expect(useZoneEditorStore.getState().getActivePlants()).toHaveLength(5);
    expect(
      useZoneEditorStore
        .getState()
        .getActivePlants()
        .filter((p) => p.isNew)
        .map((p) => p.name),
    ).toEqual(['Томат 2', 'Томат 3', 'Томат 4', 'Томат 5']);

    // Один Undo знімає все заповнення
    useZoneEditorStore.getState().undo();
    expect(useZoneEditorStore.getState().getActivePlants()).toHaveLength(1);
    useZoneEditorStore.getState().redo();
    expect(useZoneEditorStore.getState().getActivePlants()).toHaveLength(5);
  });
});


