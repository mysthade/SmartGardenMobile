import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { BedLayoutDto, BedLayoutPlantDto, BedLayoutSaveResponse } from '@smart-garden/types';
import {
  DEFAULT_PLANT_SIZE_M,
  ZONE_PLANTS_HARD_CAP,
  computeZoneCapacity,
  inferServerCellSizeM,
  isInsideAllowedArea,
  parseZoneSettings,
  resolveGridCellSizeM,
  validateZoneDimensions,
  type UpdateBedLayoutInput,
} from '@smart-garden/validation';
import { conflict, notFound, validationError } from '../common/errors/http-errors';
import { toZoneDto } from '../common/mappers/garden.mapper';
import { decimalToString } from '../common/utils/pagination.util';
import { OwnershipService } from '../policies/ownership.service';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class BedLayoutService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ownership: OwnershipService,
  ) {}

  async get(ownerId: string, zoneId: string): Promise<BedLayoutDto> {
    const zone = await this.ownership.requireZone(zoneId, ownerId);
    const garden = await this.prisma.garden.findFirstOrThrow({
      where: { id: zone.gardenId, deletedAt: null },
      select: { id: true, name: true },
    });

    const plants = await this.prisma.plant.findMany({
      where: { zoneId, deletedAt: null },
      include: {
        plantType: {
          select: {
            id: true,
            name: true,
            scientificName: true,
            category: true,
            iconKey: true,
            spacingCm: true,
          },
        },
        _count: {
          select: { problems: { where: { status: { not: 'RESOLVED' } } } },
        },
      },
      orderBy: { createdAt: 'asc' },
    });

    return {
      zone: toZoneDto(zone),
      garden,
      plants: plants.map((plant) => this.toLayoutPlant(plant)),
    };
  }

  async save(
    ownerId: string,
    zoneId: string,
    input: UpdateBedLayoutInput,
  ): Promise<BedLayoutSaveResponse> {
    const zone = await this.ownership.requireZone(zoneId, ownerId);

    if (zone.updatedAt.toISOString() !== new Date(input.zoneUpdatedAt).toISOString()) {
      throw conflict('Зону змінено в іншій сесії. Оновіть дані з сервера.');
    }

    const width = Number(input.bed.width);
    const height = Number(input.bed.height);
    const prevWidth = zone.width == null ? NaN : Number(zone.width);
    const prevHeight = zone.height == null ? NaN : Number(zone.height);
    const dimensionsChanged =
      !Number.isFinite(prevWidth) ||
      !Number.isFinite(prevHeight) ||
      Math.abs(width - prevWidth) > 1e-6 ||
      Math.abs(height - prevHeight) > 1e-6;
    if (dimensionsChanged) {
      const dimCheck = validateZoneDimensions(zone.type, width, height);
      if (!dimCheck.ok) {
        throw validationError(
          { [dimCheck.code === 'max_area' ? 'area' : 'width']: [dimCheck.message] },
          dimCheck.message,
        );
      }
    }

    const settings = parseZoneSettings(
      zone.type,
      input.settings !== undefined ? input.settings : zone.settings,
    );

    for (const item of input.plants) {
      if (item.op === 'delete') {
        continue;
      }
      const size = item.size != null ? Number(item.size) : DEFAULT_PLANT_SIZE_M;
      const x = Number(item.positionX);
      const y = Number(item.positionY);
      if (
        !isInsideAllowedArea({
          x,
          y,
          widthM: width,
          heightM: height,
          sizeM: size,
          zoneType: zone.type,
          settings,
        })
      ) {
        throw validationError(
          { plants: [`Рослина «${item.name ?? item.id}» виходить за дозволену зону`] },
          'Некоректні координати',
        );
      }
    }

    const nonDeleteItems = input.plants.filter((item) => item.op !== 'delete');
    const deleteItems = input.plants.filter((item) => item.op === 'delete' && item.id);
    const updateItems = nonDeleteItems.filter((item) => Boolean(item.id));
    const createItems = nonDeleteItems.filter((item) => !item.id);
    const uniquePlantTypeIds = Array.from(
      new Set(nonDeleteItems.map((item) => item.plantTypeId!).filter(Boolean)),
    );

    const [garden, validTypes, existingCount, existingSizeAgg] = await Promise.all([
      this.prisma.garden.findFirstOrThrow({
        where: { id: zone.gardenId, deletedAt: null },
        select: { id: true, name: true },
      }),
      uniquePlantTypeIds.length > 0
        ? this.prisma.plantType.findMany({
            where: {
              id: { in: uniquePlantTypeIds },
              OR: [{ ownerId: null }, { ownerId }],
            },
            select: { id: true },
          })
        : Promise.resolve([]),
      createItems.length > 0
        ? this.prisma.plant.count({ where: { zoneId, deletedAt: null } })
        : Promise.resolve(0),
      createItems.length > 0
        ? this.prisma.plant.aggregate({
            where: { zoneId, deletedAt: null },
            _min: { size: true },
          })
        : Promise.resolve({ _min: { size: null } }),
    ]);

    if (createItems.length > 0) {
      const gridStepM = resolveGridCellSizeM(width, height);
      const payloadSizes = nonDeleteItems.map((item) =>
        item.size != null ? Number(item.size) : null,
      );
      const minExistingSize =
        existingSizeAgg._min.size != null ? Number(existingSizeAgg._min.size) : null;
      const effectiveCellM = inferServerCellSizeM(gridStepM, [...payloadSizes, minExistingSize]);
      const effectiveLimit = computeZoneCapacity({
        widthM: width,
        heightM: height,
        cellSizeM: effectiveCellM,
        zoneType: zone.type,
        settings,
        hardCap: ZONE_PLANTS_HARD_CAP,
      });

      if (existingCount + createItems.length - deleteItems.length > effectiveLimit) {
        throw validationError({
          plants: [`Максимум ${effectiveLimit} рослин у цій зоні`],
        });
      }
    }

    if (validTypes.length !== uniquePlantTypeIds.length) {
      throw validationError({ plantTypeId: ['Тип рослини недоступний'] });
    }

    const idMap: Record<string, string> = {};

    const updatedZone = await this.prisma.$transaction(
      async (tx) => {
        const nextZone = await tx.gardenZone.update({
          where: { id: zoneId },
          data: {
            ...(input.bed.name ? { name: input.bed.name } : {}),
            width: input.bed.width,
            height: input.bed.height,
            area: width * height,
            ...(input.settings !== undefined
              ? { settings: settings as unknown as Prisma.InputJsonValue }
              : {}),
          },
        });

        if (deleteItems.length > 0) {
          const deleteIds = deleteItems.map((item) => item.id!);
          const owned = await tx.plant.findMany({
            where: { id: { in: deleteIds }, zoneId, deletedAt: null },
            select: { id: true },
          });
          if (owned.length !== deleteIds.length) {
            throw notFound('Рослину не знайдено');
          }
          await tx.plant.updateMany({
            where: { id: { in: deleteIds }, zoneId, deletedAt: null },
            data: { deletedAt: new Date() },
          });
        }

        if (createItems.length > 0) {
          const createData = createItems.map((item) => {
            const id = randomUUID();
            if (item.clientId) {
              idMap[item.clientId] = id;
            }
            return {
              id,
              zoneId,
              plantTypeId: item.plantTypeId!,
              name: item.name!,
              variety: item.variety ?? null,
              description: item.description ?? null,
              quantity: item.quantity ?? 1,
              status: item.status ?? 'PLANNED',
              plantedAt: item.plantedAt ? new Date(item.plantedAt) : null,
              positionX: item.positionX!,
              positionY: item.positionY!,
              size: item.size ?? String(DEFAULT_PLANT_SIZE_M),
              rotation: item.rotation ?? '0',
            };
          });
          await tx.plant.createMany({ data: createData });
        }

        const UPDATE_BATCH_SIZE = 10;
        for (let i = 0; i < updateItems.length; i += UPDATE_BATCH_SIZE) {
          const batch = updateItems.slice(i, i + UPDATE_BATCH_SIZE);
          const results = await Promise.all(
            batch.map((item) =>
              tx.plant.updateMany({
                where: { id: item.id!, zoneId, deletedAt: null, version: item.version },
                data: {
                  plantTypeId: item.plantTypeId!,
                  name: item.name!,
                  variety: item.variety ?? null,
                  description: item.description ?? null,
                  quantity: item.quantity ?? 1,
                  status: item.status,
                  plantedAt: item.plantedAt ? new Date(item.plantedAt) : null,
                  positionX: item.positionX!,
                  positionY: item.positionY!,
                  size: item.size ?? String(DEFAULT_PLANT_SIZE_M),
                  rotation: item.rotation ?? '0',
                  version: { increment: 1 },
                },
              }),
            ),
          );
          for (let j = 0; j < batch.length; j += 1) {
            const res = results[j];
            const item = batch[j];
            if (!res || !item) {
              continue;
            }
            if (res.count === 0) {
              throw conflict('Конфлікт версії рослини. Оновіть схему.');
            }
            if (item.clientId && item.id) {
              idMap[item.clientId] = item.id;
            }
          }
        }

        return nextZone;
      },
      { maxWait: 10_000, timeout: 25_000 },
    );

    const plants = await this.prisma.plant.findMany({
      where: { zoneId, deletedAt: null },
      include: {
        plantType: {
          select: {
            id: true,
            name: true,
            scientificName: true,
            category: true,
            iconKey: true,
            spacingCm: true,
          },
        },
        _count: {
          select: { problems: { where: { status: { not: 'RESOLVED' } } } },
        },
      },
      orderBy: { createdAt: 'asc' },
    });

    const layout: BedLayoutDto = {
      zone: toZoneDto(updatedZone),
      garden,
      plants: plants.map((plant) => this.toLayoutPlant(plant)),
    };
    return { layout, idMap };
  }

  private toLayoutPlant(plant: {
    id: string;
    zoneId: string;
    plantTypeId: string;
    name: string;
    variety: string | null;
    description: string | null;
    quantity: number;
    positionX: { toString(): string } | null;
    positionY: { toString(): string } | null;
    size: { toString(): string } | null;
    rotation: { toString(): string } | null;
    plantedAt: Date | null;
    status: BedLayoutPlantDto['status'];
    version: number;
    createdAt: Date;
    updatedAt: Date;
    plantType: {
      id: string;
      name: string;
      scientificName: string | null;
      category: BedLayoutPlantDto['plantType']['category'];
      iconKey: string | null;
      spacingCm?: number;
    };
    _count: { problems: number };
  }): BedLayoutPlantDto {
    return {
      id: plant.id,
      zoneId: plant.zoneId,
      plantTypeId: plant.plantTypeId,
      name: plant.name,
      variety: plant.variety,
      description: plant.description,
      quantity: plant.quantity,
      positionX: decimalToString(plant.positionX) ?? '0',
      positionY: decimalToString(plant.positionY) ?? '0',
      size: decimalToString(plant.size) ?? String(DEFAULT_PLANT_SIZE_M),
      rotation: decimalToString(plant.rotation) ?? '0',
      plantedAt: plant.plantedAt?.toISOString() ?? null,
      status: plant.status,
      version: plant.version,
      createdAt: plant.createdAt.toISOString(),
      updatedAt: plant.updatedAt.toISOString(),
      plantType: plant.plantType,
      openProblemsCount: plant._count.problems,
    };
  }
}
