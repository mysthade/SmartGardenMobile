import type { BedLayoutDto, BedLayoutPlantDto, BedLayoutSaveResponse } from '@smart-garden/types';
import { defaultZoneSettings } from '@smart-garden/validation';
import { FAST_CHUNK_SIZE, flushDirtyZoneLayout } from '../hooks/use-zone-autosave';
import { useZoneEditorStore } from '../store';

describe('autosave stress test: 500 plants batching', () => {
  beforeEach(() => {
    useZoneEditorStore.getState().reset();
  });

  it('розбиває 500 нових рослин (fillZone) рівно на 10 батчів по 50 і доставляє всі', async () => {
    const baseUpdatedAt = '2026-01-01T00:00:00.000Z';
    const layout: BedLayoutDto = {
      zone: {
        id: 'zone-500',
        gardenId: 'garden-1',
        name: 'Велике поле 20×20',
        type: 'FIELD',
        description: null,
        area: '400',
        positionX: null,
        positionY: null,
        width: '20',
        height: '20',
        color: null,
        imageUrl: null,
        settings: defaultZoneSettings('FIELD'),
        createdAt: baseUpdatedAt,
        updatedAt: baseUpdatedAt,
      },
      garden: { id: 'garden-1', name: 'Сад' },
      plants: [],
    };

    useZoneEditorStore.getState().hydrate(layout);

    const template = {
      id: 't-arugula',
      name: 'Рукола',
      scientificName: 'Eruca vesicaria',
      category: 'HERB' as const,
      iconKey: '🌿',
      spacingCm: 15,
    };

    const positions = Array.from({ length: 500 }, (_, i) => ({
      x: 0.5 + (i % 25) * 0.75,
      y: 0.5 + Math.floor(i / 25) * 0.9,
    }));

    const created = useZoneEditorStore.getState().fillZone(template, positions, 0.25);
    expect(created).toBe(500);

    const persisted: BedLayoutPlantDto[] = [];
    let callCounter = 0;

    const result = await flushDirtyZoneLayout({
      zoneId: 'zone-500',
      saveBedLayout: async (_zoneId, payload): Promise<BedLayoutSaveResponse> => {
        callCounter += 1;
        const idMap: Record<string, string> = {};
        for (const item of payload.plants) {
          const serverId = `srv-${persisted.length + 1}`;
          if (item.clientId) {
            idMap[item.clientId] = serverId;
          }
          persisted.push({
            id: serverId,
            zoneId: 'zone-500',
            plantTypeId: item.plantTypeId!,
            name: item.name!,
            variety: null,
            description: null,
            quantity: 1,
            positionX: String(item.positionX ?? '1'),
            positionY: String(item.positionY ?? '1'),
            size: String(item.size ?? '0.25'),
            rotation: '0',
            plantedAt: null,
            status: 'PLANNED',
            version: 1,
            createdAt: baseUpdatedAt,
            updatedAt: baseUpdatedAt,
            plantType: template,
            openProblemsCount: 0,
          });
        }
        return {
          idMap,
          layout: {
            ...layout,
            zone: {
              ...layout.zone,
              updatedAt: `2026-01-01T00:00:0${callCounter % 10}.000Z`,
            },
            plants: [...persisted],
          },
        };
      },
    });

    expect(result.chunkSizes).toEqual(Array(10).fill(FAST_CHUNK_SIZE));
    expect(callCounter).toBe(10);
    expect(persisted).toHaveLength(500);

    const remainingDirty = Object.values(useZoneEditorStore.getState().plants).filter(
      (p) => p.dirty || p.isNew,
    );
    expect(remainingDirty).toHaveLength(0);
    expect(Object.keys(useZoneEditorStore.getState().plants)).toHaveLength(500);
  });
});

