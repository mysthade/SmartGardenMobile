import { z } from 'zod';
import type { ZoneType } from '@smart-garden/types';

const positiveNumber = z.coerce.number().positive().max(10_000);

export const rowDirectionSchema = z.enum(['horizontal', 'vertical']);
export const entranceSchema = z.enum(['north', 'south', 'east', 'west']);
export const flowerbedShapeSchema = z.enum(['rect', 'ellipse', 'circle']);
export const otherShapeSchema = z.enum(['rect', 'ellipse']);

export const bedSettingsSchema = z.object({
  type: z.literal('BED'),
  rowCount: z.coerce
    .number({ invalid_type_error: 'Вкажіть ціле число' })
    .int('Кількість рядків має бути цілим числом')
    .min(1, 'Мінімум 1 рядок')
    .max(200, 'Максимум 200 рядків')
    .default(4),
  rowDirection: rowDirectionSchema.default('horizontal'),
  rowSpacingM: positiveNumber.default(0.4),
  snapToRows: z.boolean().default(true),
});

export const greenhouseSettingsSchema = z.object({
  type: z.literal('GREENHOUSE'),
  innerBedCount: z.coerce.number().int().min(2).max(12).default(2),
  pathWidthM: positiveNumber.default(0.6),
  entrance: entranceSchema.default('south'),
});

export const orchardSettingsSchema = z.object({
  type: z.literal('ORCHARD'),
  treeSpacingM: positiveNumber.default(3),
  showCanopyRadius: z.boolean().default(true),
});

export const flowerbedSettingsSchema = z.object({
  type: z.literal('FLOWERBED'),
  shape: flowerbedShapeSchema.default('ellipse'),
  accentColor: z
    .string()
    .max(32)
    .regex(/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/, { message: 'Некоректний колір' })
    .optional()
    .nullable(),
});

export const fieldSettingsSchema = z.object({
  type: z.literal('FIELD'),
  sectorCount: z.coerce
    .number({ invalid_type_error: 'Вкажіть ціле число' })
    .int('Кількість секторів має бути цілим числом')
    .min(1, 'Мінімум 1 сектор')
    .max(100, 'Максимум 100 секторів')
    .default(4),
  rowDirection: rowDirectionSchema.default('horizontal'),
  rowSpacingM: positiveNumber.default(0.5),
});

export const otherSettingsSchema = z.object({
  type: z.literal('OTHER'),
  shape: otherShapeSchema.default('rect'),
  fillColor: z
    .string()
    .max(32)
    .regex(/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/, { message: 'Некоректний колір' })
    .optional()
    .nullable(),
});

export const zoneSettingsSchema = z.discriminatedUnion('type', [
  bedSettingsSchema,
  greenhouseSettingsSchema,
  orchardSettingsSchema,
  flowerbedSettingsSchema,
  fieldSettingsSchema,
  otherSettingsSchema,
]);

export type ZoneSettingsInput = z.infer<typeof zoneSettingsSchema>;
export type BedSettings = z.infer<typeof bedSettingsSchema>;
export type GreenhouseSettings = z.infer<typeof greenhouseSettingsSchema>;
export type OrchardSettings = z.infer<typeof orchardSettingsSchema>;
export type FlowerbedSettings = z.infer<typeof flowerbedSettingsSchema>;
export type FieldSettings = z.infer<typeof fieldSettingsSchema>;
export type OtherSettings = z.infer<typeof otherSettingsSchema>;

export function defaultZoneSettings(type: ZoneType): ZoneSettingsInput {
  switch (type) {
    case 'BED':
      return bedSettingsSchema.parse({ type: 'BED' });
    case 'GREENHOUSE':
      return greenhouseSettingsSchema.parse({ type: 'GREENHOUSE' });
    case 'ORCHARD':
      return orchardSettingsSchema.parse({ type: 'ORCHARD' });
    case 'FLOWERBED':
      return flowerbedSettingsSchema.parse({ type: 'FLOWERBED' });
    case 'FIELD':
      return fieldSettingsSchema.parse({ type: 'FIELD' });
    case 'OTHER':
    default:
      return otherSettingsSchema.parse({ type: 'OTHER' });
  }
}

export function parseZoneSettings(type: ZoneType, raw: unknown): ZoneSettingsInput {
  if (raw == null || typeof raw !== 'object') {
    return defaultZoneSettings(type);
  }
  const withType = { ...(raw as Record<string, unknown>), type };
  const parsed = zoneSettingsSchema.safeParse(withType);
  if (parsed.success) {
    return parsed.data;
  }
  return defaultZoneSettings(type);
}

/** Максимальне співвідношення сторін зони (захист від надто вузьких «смужок» у мобільному редакторі). */
export const MAX_ZONE_ASPECT_RATIO = 10;

export type ZoneTypeLimits = {
  minSideM: number;
  maxSideM: number;
  maxAreaSqM: number;
  maxAspectRatio: number;
};

/** Обмеження розмірів і площі за типом зони (домашнє садівництво та малий бізнес). */
export const ZONE_TYPE_LIMITS: Record<ZoneType, ZoneTypeLimits> = {
  BED: { minSideM: 0.5, maxSideM: 20, maxAreaSqM: 200, maxAspectRatio: MAX_ZONE_ASPECT_RATIO },
  FLOWERBED: {
    minSideM: 0.5,
    maxSideM: 15,
    maxAreaSqM: 150,
    maxAspectRatio: MAX_ZONE_ASPECT_RATIO,
  },
  GREENHOUSE: {
    minSideM: 1,
    maxSideM: 30,
    maxAreaSqM: 400,
    maxAspectRatio: MAX_ZONE_ASPECT_RATIO,
  },
  ORCHARD: {
    minSideM: 2,
    maxSideM: 50,
    maxAreaSqM: 2_500,
    maxAspectRatio: MAX_ZONE_ASPECT_RATIO,
  },
  FIELD: {
    minSideM: 2,
    maxSideM: 100,
    maxAreaSqM: 10_000,
    maxAspectRatio: MAX_ZONE_ASPECT_RATIO,
  },
  OTHER: { minSideM: 0.5, maxSideM: 50, maxAreaSqM: 1_000, maxAspectRatio: MAX_ZONE_ASPECT_RATIO },
};

/** Квоти кількості сутностей для стабільної роботи мобільного додатку та БД. */
export const ENTITY_LIMITS = {
  maxGardensPerUser: 20,
  maxZonesPerGarden: 30,
  /**
   * @deprecated Фолбек лише для legacy-зон без розмірів (`width`/`height`) та форми поза редактором.
   * Для динамічної місткості використовуйте `computeZoneCapacity()` і `ZONE_PLANTS_HARD_CAP` (1000).
   */
  maxPlantsPerZone: 100,
  /**
   * @deprecated Замінено на динамічний поріг 80% через `getZoneWarningThreshold(effectiveLimit)`.
   */
  softPlantsWarningPerZone: 60,
  minGardenAreaSqM: 1,
  maxGardenAreaSqM: 100_000,
} as const;

export function getZoneTypeLimits(type: ZoneType): ZoneTypeLimits {
  return ZONE_TYPE_LIMITS[type] ?? ZONE_TYPE_LIMITS.OTHER;
}

export type ZoneDimensionsValidationResult =
  | { ok: true; areaSqM: number }
  | {
      ok: false;
      code: 'min_side' | 'max_side' | 'max_area' | 'max_aspect_ratio';
      message: string;
      limits: ZoneTypeLimits;
    };

/**
 * Перевіряє ширину, довжину, співвідношення сторін і площу зони відповідно до її типу.
 */
export function validateZoneDimensions(
  type: ZoneType,
  widthM: number,
  heightM: number,
): ZoneDimensionsValidationResult {
  const limits = getZoneTypeLimits(type);
  if (!Number.isFinite(widthM) || !Number.isFinite(heightM) || widthM <= 0 || heightM <= 0) {
    return {
      ok: false,
      code: 'min_side',
      message: `Мінімальна сторона для цього типу зони — ${limits.minSideM} м`,
      limits,
    };
  }
  const minSide = Math.min(widthM, heightM);
  const maxSide = Math.max(widthM, heightM);

  if (minSide < limits.minSideM - 1e-9) {
    return {
      ok: false,
      code: 'min_side',
      message: `Мінімальна сторона для цього типу зони — ${limits.minSideM} м`,
      limits,
    };
  }
  if (maxSide > limits.maxSideM + 1e-9) {
    return {
      ok: false,
      code: 'max_side',
      message: `Максимальна сторона для цього типу зони — ${limits.maxSideM} м`,
      limits,
    };
  }
  if (maxSide / minSide > limits.maxAspectRatio + 1e-9) {
    return {
      ok: false,
      code: 'max_aspect_ratio',
      message: `Співвідношення сторін не має перевищувати 1:${limits.maxAspectRatio}`,
      limits,
    };
  }
  const areaSqM = Math.round(widthM * heightM * 100) / 100;
  if (widthM * heightM > limits.maxAreaSqM + 1e-9) {
    return {
      ok: false,
      code: 'max_area',
      message: `Максимальна площа для цього типу зони — ${limits.maxAreaSqM} м²`,
      limits,
    };
  }
  return { ok: true, areaSqM };
}

/** Global hard bounds for zone dimensions (meters, up to FIELD 100 m). */
export const ZONE_SIZE_LIMITS = {
  minWidth: 0.5,
  maxWidth: 100,
  minHeight: 0.5,
  maxHeight: 100,
} as const;

export const zoneDimensionSchema = z
  .union([z.string(), z.number()])
  .transform((value) => String(value))
  .refine((value) => /^(?:\d+)(?:\.\d+)?$/.test(value) && Number(value) > 0, {
    message: 'Розмір має бути більше 0',
  })
  .refine((value) => Number(value) >= ZONE_SIZE_LIMITS.minWidth, {
    message: `Мінімум ${ZONE_SIZE_LIMITS.minWidth} м`,
  })
  .refine((value) => Number(value) <= ZONE_SIZE_LIMITS.maxWidth, {
    message: `Максимум ${ZONE_SIZE_LIMITS.maxWidth} м`,
  });
