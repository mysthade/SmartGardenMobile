/**
 * Zone geometry helpers in meters (world space), plus screen ↔ world transforms.
 */

import type { ZoneType } from '@smart-garden/types';
import {
  ENTITY_LIMITS,
  defaultZoneSettings,
  parseZoneSettings,
  type GreenhouseSettings,
  type ZoneSettingsInput,
} from './zone-settings';

export const DEFAULT_PLANT_SIZE_M = 0.4;
/**
 * Технічна стеля безпеки кількості рослин в одній зоні.
 * Захищає чанковане автозбереження, пам'ять мобільного клієнта та транзакції PostgreSQL
 * від патологічних конфігурацій (наприклад, грядка 50×50 м із кроком 5 см = 1 000 000 точок).
 */
export const ZONE_PLANTS_HARD_CAP = 1000;
/** Поріг м'якого попередження — 80% від ефективного ліміту зони. */
export const ZONE_CAPACITY_WARNING_RATIO = 0.8;
/** Мінімальний практичний крок посадки для розрахунку динамічної місткості (метри). */
export const MIN_CAPACITY_STEP_M = 0.05;
/** Доступні розміри великого квадрата сітки (метри) залежно від розміру грядки. */
export const GRID_CELL_STEPS_M = [0.25, 0.5, 1, 1.5, 2, 2.5, 3, 4, 5, 10, 20, 25, 50] as const;

export type WorldPoint = { x: number; y: number };
/** @deprecated use WorldPoint */
export type BedPoint = WorldPoint;

export type ViewTransform = {
  pxPerMeter: number;
  originX: number;
  originY: number;
};

export function snapToGrid(value: number, step: number): number {
  if (step <= 0) {
    return value;
  }
  return Math.round(value / step) * step;
}

export function applySnap(point: WorldPoint, snap: boolean, gridStepM: number): WorldPoint {
  if (!snap) {
    return point;
  }
  return {
    x: snapToGrid(point.x, gridStepM),
    y: snapToGrid(point.y, gridStepM),
  };
}

export function metersToPixels(meters: number, pxPerMeter: number): number {
  return meters * pxPerMeter;
}

export function pixelsToMeters(pixels: number, pxPerMeter: number): number {
  if (pxPerMeter === 0) {
    return 0;
  }
  return pixels / pxPerMeter;
}

export function computePxPerMeter(input: {
  stageWidthPx: number;
  stageHeightPx: number;
  bedWidthM: number;
  bedHeightM: number;
  padding?: number;
  scale?: number;
}): number {
  const padding = input.padding ?? 0.9;
  const scale = input.scale ?? 1;
  if (input.bedWidthM <= 0 || input.bedHeightM <= 0) {
    return 1;
  }
  const fit = Math.min(
    input.stageWidthPx / input.bedWidthM,
    input.stageHeightPx / input.bedHeightM,
  );
  return fit * padding * scale;
}

export function worldToScreen(point: WorldPoint, view: ViewTransform): WorldPoint {
  return {
    x: view.originX + metersToPixels(point.x, view.pxPerMeter),
    y: view.originY + metersToPixels(point.y, view.pxPerMeter),
  };
}

export function screenToWorld(point: WorldPoint, view: ViewTransform): WorldPoint {
  return {
    x: pixelsToMeters(point.x - view.originX, view.pxPerMeter),
    y: pixelsToMeters(point.y - view.originY, view.pxPerMeter),
  };
}

export function getPlantBounds(center: WorldPoint, sizeM: number) {
  const r = Math.max(sizeM, 0) / 2;
  return {
    minX: center.x - r,
    maxX: center.x + r,
    minY: center.y - r,
    maxY: center.y + r,
    radius: r,
  };
}

function clampRect(
  x: number,
  y: number,
  widthM: number,
  heightM: number,
  sizeM: number,
): WorldPoint {
  const radius = Math.max(sizeM, 0) / 2;
  const maxX = Math.max(widthM - radius, radius);
  const maxY = Math.max(heightM - radius, radius);
  return {
    x: Math.min(Math.max(x, radius), maxX),
    y: Math.min(Math.max(y, radius), maxY),
  };
}

function isInsideRect(
  x: number,
  y: number,
  widthM: number,
  heightM: number,
  sizeM: number,
): boolean {
  const c = clampRect(x, y, widthM, heightM, sizeM);
  return Math.abs(c.x - x) < 1e-9 && Math.abs(c.y - y) < 1e-9;
}

function clampEllipse(
  x: number,
  y: number,
  widthM: number,
  heightM: number,
  sizeM: number,
): WorldPoint {
  const radius = Math.max(sizeM, 0) / 2;
  const cx = widthM / 2;
  const cy = heightM / 2;
  const rx = Math.max(widthM / 2 - radius, 0.01);
  const ry = Math.max(heightM / 2 - radius, 0.01);
  const dx = x - cx;
  const dy = y - cy;
  const n = (dx * dx) / (rx * rx) + (dy * dy) / (ry * ry);
  if (n <= 1 || n === 0) {
    return { x, y };
  }
  const scale = Math.sqrt(1 / n);
  return { x: cx + dx * scale, y: cy + dy * scale };
}

function isInsideEllipse(
  x: number,
  y: number,
  widthM: number,
  heightM: number,
  sizeM: number,
): boolean {
  const c = clampEllipse(x, y, widthM, heightM, sizeM);
  return Math.abs(c.x - x) < 1e-9 && Math.abs(c.y - y) < 1e-9;
}

/** Greenhouse: central aisle runs along the long axis (height), beds on left/right. */
export function getGreenhousePathBounds(
  widthM: number,
  heightM: number,
  settings: Pick<GreenhouseSettings, 'pathWidthM'>,
): { minX: number; maxX: number; minY: number; maxY: number } {
  const pathW = Math.min(settings.pathWidthM, widthM * 0.8);
  const mid = widthM / 2;
  return {
    minX: mid - pathW / 2,
    maxX: mid + pathW / 2,
    minY: 0,
    maxY: heightM,
  };
}

function isOnGreenhousePath(
  x: number,
  y: number,
  widthM: number,
  heightM: number,
  sizeM: number,
  settings: Pick<GreenhouseSettings, 'pathWidthM'>,
): boolean {
  const path = getGreenhousePathBounds(widthM, heightM, settings);
  const r = Math.max(sizeM, 0) / 2;
  const EPS = 1e-9;
  // Marker intersects the path strip (with IEEE-754 tolerance so exact boundary x = path.maxX + r is allowed)
  return (
    x + r > path.minX + EPS &&
    x - r < path.maxX - EPS &&
    y + r > path.minY + EPS &&
    y - r < path.maxY - EPS
  );
}

function clampOffGreenhousePath(
  x: number,
  y: number,
  widthM: number,
  heightM: number,
  sizeM: number,
  settings: Pick<GreenhouseSettings, 'pathWidthM'>,
): WorldPoint {
  let point = clampRect(x, y, widthM, heightM, sizeM);
  if (!isOnGreenhousePath(point.x, point.y, widthM, heightM, sizeM, settings)) {
    return point;
  }
  const path = getGreenhousePathBounds(widthM, heightM, settings);
  const mid = widthM / 2;
  const r = Math.max(sizeM, 0) / 2;
  if (point.x < mid) {
    point = { ...point, x: Math.max(r, path.minX - r) };
  } else {
    point = { ...point, x: Math.min(widthM - r, path.maxX + r) };
  }
  return clampRect(point.x, point.y, widthM, heightM, sizeM);
}

export function resolveZoneSettings(type: ZoneType, settings?: unknown): ZoneSettingsInput {
  return parseZoneSettings(type, settings ?? defaultZoneSettings(type));
}

export function clampToZone(input: {
  x: number;
  y: number;
  widthM: number;
  heightM: number;
  sizeM?: number;
  zoneType: ZoneType;
  settings?: unknown;
}): WorldPoint {
  const sizeM = input.sizeM ?? DEFAULT_PLANT_SIZE_M;
  const settings = resolveZoneSettings(input.zoneType, input.settings);

  if (settings.type === 'FLOWERBED') {
    if (settings.shape === 'circle' || settings.shape === 'ellipse') {
      return clampEllipse(input.x, input.y, input.widthM, input.heightM, sizeM);
    }
    return clampRect(input.x, input.y, input.widthM, input.heightM, sizeM);
  }

  if (settings.type === 'OTHER' && settings.shape === 'ellipse') {
    return clampEllipse(input.x, input.y, input.widthM, input.heightM, sizeM);
  }

  if (settings.type === 'GREENHOUSE') {
    return clampOffGreenhousePath(input.x, input.y, input.widthM, input.heightM, sizeM, settings);
  }

  return clampRect(input.x, input.y, input.widthM, input.heightM, sizeM);
}

export function isInsideZone(input: {
  x: number;
  y: number;
  widthM: number;
  heightM: number;
  sizeM?: number;
  zoneType: ZoneType;
  settings?: unknown;
}): boolean {
  const sizeM = input.sizeM ?? DEFAULT_PLANT_SIZE_M;
  const settings = resolveZoneSettings(input.zoneType, input.settings);

  if (settings.type === 'FLOWERBED') {
    if (settings.shape === 'circle' || settings.shape === 'ellipse') {
      return isInsideEllipse(input.x, input.y, input.widthM, input.heightM, sizeM);
    }
    return isInsideRect(input.x, input.y, input.widthM, input.heightM, sizeM);
  }

  if (settings.type === 'OTHER' && settings.shape === 'ellipse') {
    return isInsideEllipse(input.x, input.y, input.widthM, input.heightM, sizeM);
  }

  return isInsideRect(input.x, input.y, input.widthM, input.heightM, sizeM);
}

export function isInsideAllowedArea(input: {
  x: number;
  y: number;
  widthM: number;
  heightM: number;
  sizeM?: number;
  zoneType: ZoneType;
  settings?: unknown;
}): boolean {
  const sizeM = input.sizeM ?? DEFAULT_PLANT_SIZE_M;
  if (!isInsideZone({ ...input, sizeM })) {
    return false;
  }
  const settings = resolveZoneSettings(input.zoneType, input.settings);
  if (settings.type === 'GREENHOUSE') {
    return !isOnGreenhousePath(input.x, input.y, input.widthM, input.heightM, sizeM, settings);
  }
  return true;
}

/** Clamp circular marker inside rectangular bed (legacy). */
export function clampPlantCenter(
  x: number,
  y: number,
  bedWidthM: number,
  bedHeightM: number,
  sizeM = DEFAULT_PLANT_SIZE_M,
): WorldPoint {
  return clampRect(x, y, bedWidthM, bedHeightM, sizeM);
}

export function normalizePlantPlacement(input: {
  x: number;
  y: number;
  bedWidthM: number;
  bedHeightM: number;
  sizeM?: number;
  snap?: boolean;
  gridStepM?: number;
  zoneType?: ZoneType;
  settings?: unknown;
}): WorldPoint {
  const sizeM = input.sizeM ?? DEFAULT_PLANT_SIZE_M;
  const snapped = applySnap(
    { x: input.x, y: input.y },
    Boolean(input.snap),
    input.gridStepM ?? 0.25,
  );
  return clampToZone({
    x: snapped.x,
    y: snapped.y,
    widthM: input.bedWidthM,
    heightM: input.bedHeightM,
    sizeM,
    zoneType: input.zoneType ?? 'BED',
    settings: input.settings,
  });
}

/** True if marker center is fully inside rectangular bed (legacy). */
export function isPlantInsideBed(
  x: number,
  y: number,
  bedWidthM: number,
  bedHeightM: number,
  sizeM = DEFAULT_PLANT_SIZE_M,
): boolean {
  return isInsideRect(x, y, bedWidthM, bedHeightM, sizeM);
}

function isExactMultiple(axisM: number, stepM: number): boolean {
  if (stepM <= 0) {
    return false;
  }
  const ratio = axisM / stepM;
  return Math.abs(ratio - Math.round(ratio)) < 1e-6;
}

/**
 * Підбирає рівний великий квадрат сітки, що ділить ширину і висоту грядки без обрізаних країв
 * і тримає пропорційну кількість квадратів на обох осях.
 * Єдине джерело правди для клієнта та сервера.
 */
export function resolveGridCellSizeM(widthM: number, heightM: number): number {
  const safeW = Number.isFinite(widthM) && widthM > 0 ? widthM : 4;
  const safeH = Number.isFinite(heightM) && heightM > 0 ? heightM : 2;
  const maxAxis = Math.max(safeW, safeH);
  const minAxis = Math.min(safeW, safeH);

  const pickClosestMinCount = (candidates: number[], targetMinCount = 5): number => {
    let best = candidates[0]!;
    let bestDiff = Math.abs(minAxis / best - targetMinCount);
    for (let i = 1; i < candidates.length; i += 1) {
      const candidate = candidates[i]!;
      const diff = Math.abs(minAxis / candidate - targetMinCount);
      if (diff < bestDiff - 1e-9 || (Math.abs(diff - bestDiff) <= 1e-9 && candidate > best)) {
        best = candidate;
        bestDiff = diff;
      }
    }
    return best;
  };

  const pass1 = GRID_CELL_STEPS_M.filter(
    (step) =>
      step <= minAxis + 1e-9 &&
      isExactMultiple(safeW, step) &&
      isExactMultiple(safeH, step) &&
      minAxis / step >= 4 - 1e-6 &&
      maxAxis / step <= 12 + 1e-6,
  );
  if (pass1.length > 0) {
    return pickClosestMinCount(pass1, 5);
  }

  const pass2 = GRID_CELL_STEPS_M.filter(
    (step) =>
      step <= minAxis + 1e-9 &&
      isExactMultiple(safeW, step) &&
      isExactMultiple(safeH, step) &&
      minAxis / step >= 2 - 1e-6 &&
      maxAxis / step <= 20 + 1e-6,
  );
  if (pass2.length > 0) {
    return pickClosestMinCount(pass2, 4);
  }

  const pass3 = GRID_CELL_STEPS_M.filter(
    (step) =>
      step <= minAxis + 1e-9 &&
      isExactMultiple(safeW, step) &&
      isExactMultiple(safeH, step) &&
      maxAxis / step <= 24 + 1e-6,
  );
  if (pass3.length > 0) {
    return pickClosestMinCount(pass3, 4);
  }

  const fitting = GRID_CELL_STEPS_M.filter((step) => step <= minAxis + 1e-9);
  if (fitting.length > 0) {
    const withinCap = fitting.filter((step) => maxAxis / step <= 20 + 1e-6);
    if (withinCap.length > 0) {
      return pickClosestMinCount(withinCap, 4);
    }
    return fitting[fitting.length - 1]!;
  }

  const minPlantSizeM = 0.03;
  const rounded = Math.floor((minAxis + 1e-9) * 50) / 50;
  return Math.max(minPlantSizeM, rounded);
}

export type ComputeZoneCapacityInput = {
  widthM?: number | null;
  heightM?: number | null;
  /** Крок/розмір клітинки у метрах (за замовчуванням resolveGridCellSizeM(widthM, heightM)). */
  cellSizeM?: number | null;
  /** Опціональний крок по осі Y (метри). За замовчуванням дорівнює cellSizeM. */
  cellHeightM?: number | null;
  zoneType: ZoneType;
  settings?: unknown;
  /** Технічна стеля безпеки (за замовчуванням ZONE_PLANTS_HARD_CAP = 1000). */
  hardCap?: number;
};

/**
 * Рахує динамічну місткість зони = min(кількість клітинок у допустимій області, hardCap).
 * - Для зон без геометрії повертає fallback ENTITY_LIMITS.maxPlantsPerZone (100).
 * - Для GREENHOUSE виключає центральну доріжку через isInsideAllowedArea.
 * - Для FLOWERBED/OTHER (ellipse/circle) рахує лише клітинки, чиї центри всередині еліпса.
 */
export function computeZoneCapacity(input: ComputeZoneCapacityInput): number {
  const hardCap = Math.max(1, Math.floor(input.hardCap ?? ZONE_PLANTS_HARD_CAP));
  const widthM = typeof input.widthM === 'number' ? input.widthM : Number(input.widthM);
  const heightM = typeof input.heightM === 'number' ? input.heightM : Number(input.heightM);

  if (!Number.isFinite(widthM) || !Number.isFinite(heightM) || widthM <= 0 || heightM <= 0) {
    return Math.min(ENTITY_LIMITS.maxPlantsPerZone, hardCap);
  }

  const stepX =
    typeof input.cellSizeM === 'number' && Number.isFinite(input.cellSizeM) && input.cellSizeM > 0
      ? Math.max(MIN_CAPACITY_STEP_M, input.cellSizeM)
      : resolveGridCellSizeM(widthM, heightM);
  const stepY =
    typeof input.cellHeightM === 'number' &&
    Number.isFinite(input.cellHeightM) &&
    input.cellHeightM > 0
      ? Math.max(MIN_CAPACITY_STEP_M, input.cellHeightM)
      : stepX;

  const cols = Math.max(1, Math.floor((widthM + 1e-6) / stepX));
  const rows = Math.max(1, Math.floor((heightM + 1e-6) / stepY));
  const settings = resolveZoneSettings(input.zoneType, input.settings);

  const isEllipse =
    (settings.type === 'FLOWERBED' && (settings.shape === 'circle' || settings.shape === 'ellipse')) ||
    (settings.type === 'OTHER' && settings.shape === 'ellipse');

  if (settings.type === 'GREENHOUSE') {
    const markerSize = Math.min(stepX, stepY) * 0.74;
    let validCols = 0;
    for (let c = 0; c < cols; c += 1) {
      const cx = (c + 0.5) * stepX;
      if (
        isInsideAllowedArea({
          x: cx,
          y: heightM / 2,
          widthM,
          heightM,
          sizeM: markerSize,
          zoneType: input.zoneType,
          settings,
        })
      ) {
        validCols += 1;
      }
    }
    return Math.max(1, Math.min(validCols * rows, hardCap));
  }

  if (isEllipse) {
    const cx0 = widthM / 2;
    const cy0 = heightM / 2;
    const rx = Math.max(widthM / 2, 0.01);
    const ry = Math.max(heightM / 2, 0.01);
    let count = 0;
    for (let r = 0; r < rows; r += 1) {
      const cy = (r + 0.5) * stepY;
      const ny = (cy - cy0) / ry;
      const nySq = ny * ny;
      if (nySq > 1 + 1e-6) {
        continue;
      }
      for (let c = 0; c < cols; c += 1) {
        const cx = (c + 0.5) * stepX;
        const nx = (cx - cx0) / rx;
        if (nx * nx + nySq <= 1 + 1e-6) {
          count += 1;
          if (count >= hardCap) {
            return hardCap;
          }
        }
      }
    }
    return Math.max(1, Math.min(count, hardCap));
  }

  return Math.max(1, Math.min(cols * rows, hardCap));
}

/** Поріг м'якого попередження — 80% від ефективного ліміту зони. */
export function getZoneWarningThreshold(effectiveLimit: number): number {
  const safe = Number.isFinite(effectiveLimit) && effectiveLimit > 0 ? effectiveLimit : 1;
  return Math.max(1, Math.ceil(safe * ZONE_CAPACITY_WARNING_RATIO));
}

/**
 * Оцінює ефективний крок посадки на сервері (і при перевірці рядка/заповнення):
 * якщо в зоні або запиті є рослини, менші за стандартну клітинку сітки (режим snap-off),
 * повертає відповідний менший крок (не нижче 5 см), інакше — `gridStepM`.
 */
export function inferServerCellSizeM(
  gridStepM: number,
  plantSizesM: Array<number | null | undefined>,
): number {
  const safeGrid = Number.isFinite(gridStepM) && gridStepM > 0 ? gridStepM : 0.25;
  let minSize = Number.POSITIVE_INFINITY;
  for (let i = 0; i < plantSizesM.length; i += 1) {
    const s = plantSizesM[i];
    if (typeof s === 'number' && Number.isFinite(s) && s > 0 && s < minSize) {
      minSize = s;
    }
  }
  if (Number.isFinite(minSize) && minSize < safeGrid * 0.7) {
    return Math.max(MIN_CAPACITY_STEP_M, Math.min(safeGrid, minSize / 0.82));
  }
  return safeGrid;
}
