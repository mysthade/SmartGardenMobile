import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { MessageResponse, PaginatedResponse, ZoneDto } from '@smart-garden/types';
import type { CreateZoneInput, ListZonesQuery, UpdateZoneInput } from '@smart-garden/validation';
import {
  ENTITY_LIMITS,
  defaultZoneSettings,
  validateZoneDimensions,
} from '@smart-garden/validation';
import { toZoneDto } from '../common/mappers/garden.mapper';
import { validationError } from '../common/errors/http-errors';
import { buildPaginationMeta, decodeCursor, takePage } from '../common/utils/pagination.util';
import { OwnershipService } from '../policies/ownership.service';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class ZonesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ownership: OwnershipService,
  ) {}

  async create(ownerId: string, gardenId: string, input: CreateZoneInput): Promise<ZoneDto> {
    await this.ownership.requireGarden(gardenId, ownerId);
    const existingCount = await this.prisma.gardenZone.count({
      where: { gardenId, deletedAt: null },
    });
    if (existingCount >= ENTITY_LIMITS.maxZonesPerGarden) {
      throw validationError({
        zone: [`Максимум ${ENTITY_LIMITS.maxZonesPerGarden} зон в одному саду`],
      });
    }
    const settings = input.settings ?? defaultZoneSettings(input.type);
    const computedArea =
      input.area ??
      (input.width != null && input.height != null
        ? String(Math.round(Number(input.width) * Number(input.height) * 100) / 100)
        : null);
    const zone = await this.prisma.gardenZone.create({
      data: {
        gardenId,
        name: input.name,
        type: input.type,
        description: input.description ?? null,
        area: computedArea,
        positionX: input.positionX ?? null,
        positionY: input.positionY ?? null,
        width: input.width ?? null,
        height: input.height ?? null,
        color: input.color ?? null,
        settings: settings as Prisma.InputJsonValue,
      },
    });
    return toZoneDto(zone);
  }

  async listByGarden(
    ownerId: string,
    gardenId: string,
    query: ListZonesQuery,
  ): Promise<PaginatedResponse<ZoneDto>> {
    await this.ownership.requireGarden(gardenId, ownerId);
    const cursor = decodeCursor(query.cursor);
    if (query.cursor && !cursor) {
      throw validationError({ cursor: ['Некоректний cursor'] });
    }

    const where: Prisma.GardenZoneWhereInput = {
      gardenId,
      deletedAt: null,
      AND: [
        query.q ? { name: { contains: query.q, mode: 'insensitive' } } : {},
        cursor
          ? {
              OR: [
                { createdAt: { lt: new Date(cursor.createdAt) } },
                { createdAt: new Date(cursor.createdAt), id: { lt: cursor.id } },
              ],
            }
          : {},
      ],
    };

    const orderBy: Prisma.GardenZoneOrderByWithRelationInput[] =
      query.sort === 'name'
        ? [{ name: query.order }, { id: query.order }]
        : query.sort === 'updatedAt'
          ? [{ updatedAt: query.order }, { id: query.order }]
          : [{ createdAt: query.order }, { id: query.order }];

    const rows = await this.prisma.gardenZone.findMany({
      where,
      orderBy,
      take: query.limit + 1,
    });

    return {
      data: takePage(rows, query.limit).map(toZoneDto),
      meta: buildPaginationMeta(rows, query.limit),
    };
  }

  async get(ownerId: string, zoneId: string): Promise<ZoneDto> {
    const zone = await this.ownership.requireZone(zoneId, ownerId);
    return toZoneDto(zone);
  }

  async update(ownerId: string, zoneId: string, input: UpdateZoneInput): Promise<ZoneDto> {
    const existing = await this.ownership.requireZone(zoneId, ownerId);
    let nextArea = input.area;
    if (input.width !== undefined || input.height !== undefined || input.type !== undefined) {
      const effectiveType = input.type ?? existing.type;
      const effectiveW =
        input.width !== undefined
          ? input.width == null
            ? 0
            : Number(input.width)
          : existing.width == null
            ? 0
            : Number(existing.width);
      const effectiveH =
        input.height !== undefined
          ? input.height == null
            ? 0
            : Number(input.height)
          : existing.height == null
            ? 0
            : Number(existing.height);
      if (effectiveW > 0 && effectiveH > 0) {
        const check = validateZoneDimensions(effectiveType, effectiveW, effectiveH);
        if (!check.ok) {
          throw validationError(
            { [check.code === 'max_area' ? 'area' : 'width']: [check.message] },
            check.message,
          );
        }
        if (input.area === undefined && (input.width !== undefined || input.height !== undefined)) {
          nextArea = String(check.areaSqM);
        }
      }
    }
    const zone = await this.prisma.gardenZone.update({
      where: { id: zoneId },
      data: {
        name: input.name,
        type: input.type,
        description: input.description === undefined ? undefined : input.description,
        area: nextArea === undefined ? undefined : nextArea,
        positionX: input.positionX === undefined ? undefined : input.positionX,
        positionY: input.positionY === undefined ? undefined : input.positionY,
        width: input.width === undefined ? undefined : input.width,
        height: input.height === undefined ? undefined : input.height,
        color: input.color === undefined ? undefined : input.color,
        settings:
          input.settings === undefined ? undefined : (input.settings as Prisma.InputJsonValue),
      },
    });
    return toZoneDto(zone);
  }

  async softDelete(ownerId: string, zoneId: string): Promise<MessageResponse> {
    await this.ownership.requireZone(zoneId, ownerId);
    const now = new Date();
    await this.prisma.$transaction([
      this.prisma.plant.updateMany({
        where: { zoneId, deletedAt: null },
        data: { deletedAt: now },
      }),
      this.prisma.gardenZone.update({
        where: { id: zoneId },
        data: { deletedAt: now },
      }),
    ]);
    return { message: 'Зону видалено' };
  }
}
