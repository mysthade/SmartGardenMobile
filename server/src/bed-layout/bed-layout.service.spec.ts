import { ZONE_PLANTS_HARD_CAP } from '@smart-garden/validation';
import { AppHttpException } from '../common/errors/http-errors';
import { BedLayoutService } from './bed-layout.service';
import type { OwnershipService } from '../policies/ownership.service';
import type { PrismaService } from '../prisma/prisma.service';

describe('BedLayoutService dynamic capacity & HARD_CAP', () => {
  const now = new Date('2026-01-01T00:00:00.000Z');
  const plantTypeId = '00000000-0000-0000-0000-000000000001';
  const zoneId = '00000000-0000-0000-0000-000000000002';
  const gardenId = '00000000-0000-0000-0000-000000000003';
  const ownerId = '00000000-0000-0000-0000-000000000004';

  function makeService(params: {
    width: number;
    height: number;
    type?: 'BED' | 'FIELD';
    existingCount: number;
    minExistingSize?: number | null;
  }) {
    const zone = {
      id: zoneId,
      gardenId,
      name: 'Велика ділянка',
      type: params.type ?? 'FIELD',
      description: null,
      area: params.width * params.height,
      positionX: null,
      positionY: null,
      width: params.width,
      height: params.height,
      color: null,
      imageUrl: null,
      settings: null,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    };

    const tx = {
      gardenZone: {
        update: jest.fn().mockResolvedValue(zone),
      },
      plant: {
        findMany: jest.fn().mockResolvedValue([]),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        createMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
    };

    const prisma = {
      garden: {
        findFirstOrThrow: jest.fn().mockResolvedValue({ id: gardenId, name: 'Сад' }),
      },
      plantType: {
        findMany: jest.fn().mockResolvedValue([{ id: plantTypeId }]),
      },
      plant: {
        count: jest.fn().mockResolvedValue(params.existingCount),
        aggregate: jest
          .fn()
          .mockResolvedValue({ _min: { size: params.minExistingSize ?? null } }),
        findMany: jest.fn().mockResolvedValue([]),
      },
      $transaction: jest.fn().mockImplementation(async (cb: (t: typeof tx) => unknown) => cb(tx)),
    } as unknown as PrismaService;

    const ownership = {
      requireZone: jest.fn().mockResolvedValue(zone),
    } as unknown as OwnershipService;

    return { service: new BedLayoutService(prisma, ownership), tx };
  }

  it('rejects the 1001st plant even on a giant 50×50 m FIELD zone', async () => {
    const { service } = makeService({
      width: 50,
      height: 50,
      type: 'FIELD',
      existingCount: ZONE_PLANTS_HARD_CAP,
      minExistingSize: 0.1,
    });

    await expect(
      service.save(ownerId, zoneId, {
        zoneUpdatedAt: now.toISOString(),
        bed: { name: 'Гігантське поле', width: '50', height: '50' },
        plants: [
          {
            op: 'upsert',
            clientId: 'tmp-1001',
            plantTypeId,
            name: 'Рукола 1001',
            positionX: '1',
            positionY: '1',
            size: '0.1',
          },
        ],
      }),
    ).rejects.toThrow(AppHttpException);
  });

  it('allows saving > 100 plants on a 10×11 m bed (capacity = 110)', async () => {
    const { service, tx } = makeService({
      width: 10,
      height: 11,
      type: 'BED',
      existingCount: 105,
      minExistingSize: 0.74,
    });

    await service.save(ownerId, zoneId, {
      zoneUpdatedAt: now.toISOString(),
      bed: { name: 'Грядка 10×11', width: '10', height: '11' },
      plants: [
        {
          op: 'upsert',
          clientId: 'tmp-106',
          plantTypeId,
          name: 'Томат 106',
          positionX: '1',
          positionY: '1',
          size: '0.74',
        },
      ],
    });

    expect(tx.plant.createMany).toHaveBeenCalledTimes(1);
  });
});

