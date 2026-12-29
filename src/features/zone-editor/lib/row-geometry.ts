/**
 * Чиста та worklet-сумісна геометрія для інструмента «Рядок» (Row Tool).
 * Усі функції працюють як у звичайному JS (store / тести), так і на UI-потоці Reanimated.
 */

import type { ZoneType } from '@smart-garden/types';
import type { MeterPoint } from './geometry';

export const MIN_ROW_SPACING_CM = 5;
export const MAX_ROW_SPACING_CM = 300;
export const ROW_SPACING_STEP_CM = 5;
export const DEFAULT_ROW_SPACING_CM = 30;
/** Поріг, після якого колізії перевіряються через просторову сітку (grid bucketing). */
export const SPATIAL_GRID_THRESHOLD = 200;
/** Мінімальний діаметр маркера рослини (м) — збігається з MIN_PLANT_SIZE_M у geometry.ts. */
export const ROW_MIN_PLANT_SIZE_M = 0.03;

export type RowPlantObstacle = {
  x: number;
  y: number;
  sizeM: number;
};

export type RowZoneBounds = {
  widthM: number;
  heightM: number;
  zoneType: ZoneType;
  shape?: 'rect' | 'ellipse' | 'circle';
  pathWidthM?: number;
};

export type ComputeRowInput = {
  start: MeterPoint;
  end: MeterPoint;
  spacingCm: number;
  existingPlants: RowPlantObstacle[];
  zoneBounds: RowZoneBounds;
  snap: boolean;
  gridStepM: number;
  cellSizeM: number;
  /** Залишок динамічної квоти рослин у зоні (effectiveLimit - activeCount). */
  maxCount?: number;
};

export type ComputeRowResult = {
  positions: MeterPoint[];
  skipped: MeterPoint[];
  plantSizeM: number;
  effectiveSpacingCm: number;
  tooShort: boolean;
  truncatedByLimit: boolean;
};

/** Обмежує крок рядка в діапазоні 5–300 см. */
export function clampRowSpacingCm(cm: number): number {
  'worklet';
  if (!Number.isFinite(cm)) {
    return DEFAULT_ROW_SPACING_CM;
  }
  const rounded = Math.round(cm);
  return Math.min(MAX_ROW_SPACING_CM, Math.max(MIN_ROW_SPACING_CM, rounded));
}

/**
 * Обчислює діаметр маркера рослини для ряду:
 * - при `snap = true`: 1 рослина = 1 великий квадрат сітки (`cellSizeM`);
 * - при `snap = false`: підлаштовується під точний крок `spacingM`, але не більший за `cellSizeM`.
 */
export function resolveRowPlantSizeM(cellSizeM: number, spacingM: number, snap: boolean): number {
  'worklet';
  const safeCell = Number.isFinite(cellSizeM) && cellSizeM > 0 ? cellSizeM : 0.3;
  if (snap) {
    return safeCell;
  }
  const safeSpacing = Number.isFinite(spacingM) && spacingM > 0 ? spacingM : 0.3;
  const shrunk = Math.floor((safeSpacing * 0.82 + 1e-9) * 50) / 50;
  return Math.min(safeCell, Math.max(ROW_MIN_PLANT_SIZE_M, shrunk));
}

export function roundCmWorklet(value: number): number {
  'worklet';
  if (!Number.isFinite(value)) {
    return 0;
  }
  return Math.round(value * 100) / 100 || 0;
}

export function snapCenterWorklet(
  value: number,
  cellSizeM: number,
  axisLengthM: number,
  radiusM: number,
): number {
  'worklet';
  const safeCell = Number.isFinite(cellSizeM) && cellSizeM > 0 ? cellSizeM : 0.25;
  const safeAxis = Number.isFinite(axisLengthM) && axisLengthM > 0 ? axisLengthM : safeCell;
  const safeVal = Number.isFinite(value) ? value : safeAxis / 2;
  const clampedRaw = Math.max(0, Math.min(safeVal, Math.max(0, safeAxis - 1e-6)));
  const index = Math.floor(clampedRaw / safeCell);
  const center = (index + 0.5) * safeCell;
  const minC = radiusM;
  const maxC = Math.max(radiusM, safeAxis - radiusM);
  return roundCmWorklet(Math.min(Math.max(center, minC), maxC));
}

/**
 * Створює worklet-сумісну функцію перевірки колізій із існуючими рослинами.
 * При `existingPlants.length > 200` автоматично будує просторову сітку (grid bucketing).
 */
export function createObstacleChecker(
  existingPlants: RowPlantObstacle[],
  plantSizeM: number,
  snap: boolean,
  gridStepM: number,
): (cx: number, cy: number) => boolean {
  'worklet';
  const safeGridStepM = Number.isFinite(gridStepM) && gridStepM > 0 ? gridStepM : 0.25;
  const useSpatialGrid = existingPlants.length > SPATIAL_GRID_THRESHOLD;
  let buckets: Record<string, RowPlantObstacle[]> | null = null;
  let bucketSize = 0.25;

  if (useSpatialGrid) {
    let maxObsSize = plantSizeM;
    for (let i = 0; i < existingPlants.length; i += 1) {
      if (existingPlants[i].sizeM > maxObsSize) {
        maxObsSize = existingPlants[i].sizeM;
      }
    }
    bucketSize = Math.max(plantSizeM, maxObsSize, 0.25);
    buckets = {};
    for (let i = 0; i < existingPlants.length; i += 1) {
      const obs = existingPlants[i];
      const bx = Math.floor(obs.x / bucketSize);
      const by = Math.floor(obs.y / bucketSize);
      const key = `${bx}:${by}`;
      const list = buckets[key];
      if (list) {
        list.push(obs);
      } else {
        buckets[key] = [obs];
      }
    }
  }

  return (cx: number, cy: number): boolean => {
    'worklet';
    const checkOne = (obs: RowPlantObstacle): boolean => {
      const obsSize = obs.sizeM > 0 ? obs.sizeM : plantSizeM;
      const minDist = snap
        ? Math.max(safeGridStepM * 0.55, (plantSizeM + obsSize) * 0.45)
        : (plantSizeM + obsSize) * 0.46;
      const ddx = obs.x - cx;
      const ddy = obs.y - cy;
      return ddx * ddx + ddy * ddy < minDist * minDist;
    };

    if (buckets) {
      const bx = Math.floor(cx / bucketSize);
      const by = Math.floor(cy / bucketSize);
      for (let oy = -1; oy <= 1; oy += 1) {
        for (let ox = -1; ox <= 1; ox += 1) {
          const list = buckets[`${bx + ox}:${by + oy}`];
          if (!list) {
            continue;
          }
          for (let i = 0; i < list.length; i += 1) {
            if (checkOne(list[i])) {
              return true;
            }
          }
        }
      }
      return false;
    }

    for (let i = 0; i < existingPlants.length; i += 1) {
      if (checkOne(existingPlants[i])) {
        return true;
      }
    }
    return false;
  };
}

/**
 * Worklet-сумісна перевірка знаходження рослини в дозволеній зоні
 * (прямокутник, теплиця з центральною доріжкою, еліпс/коло клумби).
 */
export function isInsideRowZoneWorklet(
  x: number,
  y: number,
  radiusM: number,
  bounds: RowZoneBounds,
): boolean {
  'worklet';
  const eps = 1e-6;
  const w = bounds.widthM;
  const h = bounds.heightM;
  if (!Number.isFinite(x) || !Number.isFinite(y) || w <= 0 || h <= 0) {
    return false;
  }
  if (x < radiusM - eps || x > w - radiusM + eps || y < radiusM - eps || y > h - radiusM + eps) {
    return false;
  }

  if (bounds.zoneType === 'GREENHOUSE' && bounds.pathWidthM && bounds.pathWidthM > 0) {
    const pathW = Math.min(bounds.pathWidthM, w * 0.8);
    if (Math.abs(x - w / 2) < pathW / 2 + radiusM - eps) {
      return false;
    }
  }

  if (
    (bounds.zoneType === 'FLOWERBED' || bounds.zoneType === 'OTHER') &&
    (bounds.shape === 'ellipse' || bounds.shape === 'circle')
  ) {
    const cx = w / 2;
    const cy = h / 2;
    let rx: number;
    let ry: number;
    if (bounds.shape === 'circle') {
      const r = Math.max(0.01, Math.min(w, h) / 2 - radiusM);
      rx = r;
      ry = r;
    } else {
      rx = Math.max(0.01, w / 2 - radiusM);
      ry = Math.max(0.01, h / 2 - radiusM);
    }
    const nx = (x - cx) / rx;
    const ny = (y - cy) / ry;
    if (nx * nx + ny * ny > 1 + 1e-4) {
      return false;
    }
  }

  return true;
}

/**
 * Обчислює позиції рослин уздовж лінії `start → end`:
 * - `snap = true`: вирівнює по центрах великих квадратів сітки (1 рослина = 1 квадрат) з дедуплікацією.
 * - `snap = false`: точний рівномірний крок `spacingCm` уздовж вектора з підібраним діаметром маркера.
 * - Колізії та вихід за межі зони потрапляють у `skipped` (не блокують весь ряд).
 * - При `existingPlants.length > 200` використовується просторова сітка (grid bucketing).
 */
export function computeRowPositions(input: ComputeRowInput): ComputeRowResult {
  'worklet';
  const spacingCm = clampRowSpacingCm(input.spacingCm);
  const spacingM = spacingCm / 100;
  const safeGridStepM =
    Number.isFinite(input.gridStepM) && input.gridStepM > 0 ? input.gridStepM : 0.25;
  const plantSizeM = resolveRowPlantSizeM(input.cellSizeM, spacingM, input.snap);
  const radiusM = plantSizeM / 2;
  const maxCount =
    typeof input.maxCount === 'number' && Number.isFinite(input.maxCount)
      ? Math.max(0, Math.floor(input.maxCount))
      : 1000;

  const bounds = input.zoneBounds;
  const stepM = input.snap ? Math.max(spacingM, safeGridStepM) : spacingM;
  const effectiveSpacingCm = input.snap ? Math.round(stepM * 100) : spacingCm;

  const candidates: MeterPoint[] = [];

  if (input.snap) {
    const s0x = snapCenterWorklet(input.start.x, safeGridStepM, bounds.widthM, radiusM);
    const s0y = snapCenterWorklet(input.start.y, safeGridStepM, bounds.heightM, radiusM);
    const e0x = snapCenterWorklet(input.end.x, safeGridStepM, bounds.widthM, radiusM);
    const e0y = snapCenterWorklet(input.end.y, safeGridStepM, bounds.heightM, radiusM);
    const dx = e0x - s0x;
    const dy = e0y - s0y;
    const dist = Math.sqrt(dx * dx + dy * dy);
    if (dist < stepM - 1e-4) {
      return {
        positions: [],
        skipped: [],
        plantSizeM,
        effectiveSpacingCm,
        tooShort: true,
        truncatedByLimit: false,
      };
    }

    const steps = Math.floor((dist + 1e-6) / stepM);
    const seen: Record<string, boolean> = {};
    for (let i = 0; i <= steps; i += 1) {
      const t = dist > 0 ? (i * stepM) / dist : 0;
      const px = snapCenterWorklet(s0x + dx * t, safeGridStepM, bounds.widthM, radiusM);
      const py = snapCenterWorklet(s0y + dy * t, safeGridStepM, bounds.heightM, radiusM);
      const key = `${px}:${py}`;
      if (!seen[key]) {
        seen[key] = true;
        candidates.push({ x: px, y: py });
      }
    }
    if (candidates.length < 2) {
      return {
        positions: [],
        skipped: [],
        plantSizeM,
        effectiveSpacingCm,
        tooShort: true,
        truncatedByLimit: false,
      };
    }
  } else {
    const dx = input.end.x - input.start.x;
    const dy = input.end.y - input.start.y;
    const dist = Math.sqrt(dx * dx + dy * dy);
    if (dist < stepM - 1e-6) {
      return {
        positions: [],
        skipped: [],
        plantSizeM,
        effectiveSpacingCm,
        tooShort: true,
        truncatedByLimit: false,
      };
    }

    const steps = Math.floor((dist + 1e-6) / stepM);
    for (let i = 0; i <= steps; i += 1) {
      const t = dist > 0 ? (i * stepM) / dist : 0;
      candidates.push({
        x: roundCmWorklet(input.start.x + dx * t),
        y: roundCmWorklet(input.start.y + dy * t),
      });
    }
  }

  const hasObstacleCollision = createObstacleChecker(
    input.existingPlants,
    plantSizeM,
    input.snap,
    safeGridStepM,
  );

  const positions: MeterPoint[] = [];
  const skipped: MeterPoint[] = [];
  let truncatedByLimit = false;
  const selfMinDist = input.snap
    ? Math.max(safeGridStepM * 0.55, plantSizeM * 0.85)
    : plantSizeM * 0.85;
  const selfMinDistSq = selfMinDist * selfMinDist;

  for (let i = 0; i < candidates.length; i += 1) {
    const pt = candidates[i];
    if (!isInsideRowZoneWorklet(pt.x, pt.y, radiusM, bounds)) {
      skipped.push(pt);
      continue;
    }
    if (hasObstacleCollision(pt.x, pt.y)) {
      skipped.push(pt);
      continue;
    }
    let selfHit = false;
    for (let j = 0; j < positions.length; j += 1) {
      const prev = positions[j];
      const ddx = prev.x - pt.x;
      const ddy = prev.y - pt.y;
      if (ddx * ddx + ddy * ddy < selfMinDistSq) {
        selfHit = true;
        break;
      }
    }
    if (selfHit) {
      skipped.push(pt);
      continue;
    }

    if (positions.length >= maxCount) {
      truncatedByLimit = true;
      break;
    }

    positions.push(pt);
  }

  return {
    positions,
    skipped,
    plantSizeM,
    effectiveSpacingCm,
    tooShort: false,
    truncatedByLimit,
  };
}

