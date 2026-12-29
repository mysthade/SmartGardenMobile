import {
  STATUS_MAP,
  ZONE_TYPE_LABEL,
  ZONE_TYPES,
  getPlantStatusInfo,
  groupPlantsByZone,
  sortPlantsNaturally,
  summarizeZonePlants,
  genKey,
} from '@/src/features/gardens/lib/gardens-helpers';
import type { PlantDto } from '@smart-garden/types';

describe('gardens-smoke: helpers & data structures', () => {
  describe('ZONE_TYPE_LABEL', () => {
    it('має коректні українські мітки для всіх канонічних типів', () => {
      expect(ZONE_TYPE_LABEL.BED).toBe('Грядка');
      expect(ZONE_TYPE_LABEL.GREENHOUSE).toBe('Теплиця');
      expect(ZONE_TYPE_LABEL.ORCHARD).toBe('Сад');
      expect(ZONE_TYPE_LABEL.FLOWERBED).toBe('Клумба');
      expect(ZONE_TYPE_LABEL.FIELD).toBe('Відкритий ґрунт');
      expect(ZONE_TYPE_LABEL.OTHER).toBe('Інше');
    });

    it('ZONE_TYPES містить рівно стільки елементів, скільки в ZONE_TYPE_LABEL', () => {
      expect(ZONE_TYPES).toHaveLength(Object.keys(ZONE_TYPE_LABEL).length);
      expect(ZONE_TYPES[0]).toEqual({ value: 'BED', label: 'Грядка' });
    });
  });

  describe('STATUS_MAP', () => {
    it('містить кольори та описи для життєвого циклу рослин', () => {
      expect(STATUS_MAP.GROWING.label).toBe('Росте');
      expect(STATUS_MAP.PLANNED.label).toBe('Заплановано');
      expect(STATUS_MAP.HARVESTING.label).toBe('Збір урожаю');
      expect(STATUS_MAP.FINISHED.label).toBe('Завершено');
      expect(STATUS_MAP.GROWING.color).toBe('#27AE60');
    });
  });

  describe('groupPlantsByZone', () => {
    it('групує рослини за zoneId', () => {
      const mockPlants: PlantDto[] = [
        {
          id: 'p1',
          zoneId: 'z1',
          plantTypeId: 't1',
          name: 'Томат',
          status: 'GROWING',
          quantity: 2,
          positionX: 0,
          positionY: 0,
          size: 0.5,
          createdAt: '2026-01-01',
          updatedAt: '2026-01-01',
        } as unknown as PlantDto,
        {
          id: 'p2',
          zoneId: 'z1',
          plantTypeId: 't2',
          name: 'Перець',
          status: 'PLANTED',
          quantity: 1,
          positionX: 1,
          positionY: 0,
          size: 0.4,
          createdAt: '2026-01-01',
          updatedAt: '2026-01-01',
        } as unknown as PlantDto,
        {
          id: 'p3',
          zoneId: 'z2',
          plantTypeId: 't3',
          name: 'Яблуня',
          status: 'GROWING',
          quantity: 1,
          positionX: 2,
          positionY: 2,
          size: 1.5,
          createdAt: '2026-01-01',
          updatedAt: '2026-01-01',
        } as unknown as PlantDto,
      ];

      const grouped = groupPlantsByZone(mockPlants);
      expect(grouped['z1']).toHaveLength(2);
      expect(grouped['z1'][0].name).toBe('Томат');
      expect(grouped['z1'][1].name).toBe('Перець');
      expect(grouped['z2']).toHaveLength(1);
      expect(grouped['z2'][0].name).toBe('Яблуня');
    });

    it('ігнорує рослини без zoneId', () => {
      const mockPlants: PlantDto[] = [
        {
          id: 'p1',
          zoneId: null,
          name: 'Без зони',
        } as unknown as PlantDto,
      ];

      const grouped = groupPlantsByZone(mockPlants);
      expect(Object.keys(grouped)).toHaveLength(0);
    });

    it('коректно працює з порожнім масивом', () => {
      expect(groupPlantsByZone([])).toEqual({});
    });
  });

  describe('getPlantStatusInfo', () => {
    it('повертає світлі кольори за замовчуванням і темні при isDark = true', () => {
      const lightPlanned = getPlantStatusInfo('PLANNED');
      const darkPlanned = getPlantStatusInfo('PLANNED', true);
      expect(lightPlanned.bg).toBe('#EAEDED');
      expect(darkPlanned.bg).toBe('#1d2923');
      expect(darkPlanned.color).toBe('#cbd5e1');

      const darkGrowing = getPlantStatusInfo('GROWING', true);
      expect(darkGrowing.color).toBe('#4ee88a');

      const darkUnknown = getPlantStatusInfo('UNKNOWN_STATUS', true);
      expect(darkUnknown.bg).toBe('#132d1e');
    });
  });

  describe('sortPlantsNaturally', () => {
    it('сортує нумеровані рослини у природному порядку (1, 2, 10)', () => {
      const mockPlants = [
        { id: '1', name: 'Рукола 10' },
        { id: '2', name: 'Рукола 2' },
        { id: '3', name: 'Рукола 1' },
        { id: '4', name: 'Аґрус 3' },
      ] as unknown as PlantDto[];

      const sorted = sortPlantsNaturally(mockPlants);
      expect(sorted.map((p) => p.name)).toEqual([
        'Аґрус 3',
        'Рукола 1',
        'Рукола 2',
        'Рукола 10',
      ]);
      // Не мутує вхідний масив
      expect(mockPlants[0]?.name).toBe('Рукола 10');
    });
  });

  describe('summarizeZonePlants', () => {
    it('групує рослини за культурою або базовою назвою і рахує кількість', () => {
      const mockPlants = [
        { id: '1', name: 'Рукола 1', plantType: { name: 'Рукола' } },
        { id: '2', name: 'Рукола 2', plantType: { name: 'Рукола' } },
        { id: '3', name: 'Рукола 3' },
        { id: '4', name: 'Аґрус 1' },
        { id: '5', name: 'Аґрус 2' },
      ] as unknown as PlantDto[];

      const summary = summarizeZonePlants(mockPlants);
      expect(summary).toHaveLength(2);
      expect(summary[0]?.label).toBe('Рукола');
      expect(summary[0]?.count).toBe(3);
      expect(summary[1]?.label).toBe('Аґрус');
      expect(summary[1]?.count).toBe(2);
    });
  });

  describe('genKey', () => {
    it('генерує унікальні ключі з заданим префіксом', () => {
      const k1 = genKey('item');
      const k2 = genKey('item');
      expect(k1.startsWith('item-')).toBe(true);
      expect(k1).not.toBe(k2);
    });
  });
});
