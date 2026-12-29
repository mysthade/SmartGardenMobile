/**
 * Чиста та worklet-сумісна геометрія для інструмента «Заповнити зону» (Fill Tool).
 * Перевикористовує перевірки меж, колізій і просторову сітку (grid bucketing) з row-geometry.ts.
 */

import type { MeterPoint } from './geometry';
import {
  clampRowSpacingCm,
  createObstacleChecker,
  isInsideRowZoneWorklet,
  resolveRowPlantSizeM,
  roundCmWorklet,
  snapCenterWorklet,
  type RowPlantObstacle,
  type RowZoneBounds,
} from './row-geometry';

export type FillScheme = 'grid' | 'staggered';
export type FillMode = 'zone' | 'area';
export type FillRect = {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
};

/** Понад 150 точок — у превʼю показуємо маску області + лічильник без рендеру сотень кіл. */
export const FILL_PREVIEW_DOT_LIMIT = 150;
/** Захисна стеля сканування кандидатів (захист від зависання на великих зонах із кроком 5 см). */
export const FILL_MAX_SCAN_CANDIDATES = 2000;
/** Поріг попередження, коли сітка приховує більшість позицій (< 30% від вільного розміщення). */
export const SNAP_DENSITY_WARNING_RATIO = 0.3;

export type ComputeFillInput = {
  zoneBounds: RowZoneBounds;
  area?: FillRect | null;
  scheme: FillScheme;
  spacingXCm: number;
  spacingYCm: number;
  rotated: boolean;
  existingPlants: RowPlantObstacle[];
  snap: boolean;
  gridStepM: number;
  cellSizeM: number;
  /** Залишок динамічної квоти рослин у зоні (effectiveLimit - activeCount). */
  maxCount?: number;
};

export type ComputeFillResult = {
  positions: MeterPoint[];
  skipped: MeterPoint[];
  totalPossibleCount: number;
  plantSizeM: number;
  effectiveSpacingXCm: number;
  effectiveSpacingYCm: number;
  truncatedByLimit: boolean;
  rowDirection: 'horizontal' | 'vertical';
};

/** Нормалізує дві точки перетягування у валідний прямокутник у межах зони. */
export function buildFillRect(
  a: MeterPoint,
  b: MeterPoint,
  widthM: number,
  heightM: number,
): FillRect {
  'worklet';
  const safeW = Number.isFinite(widthM) && widthM > 0 ? widthM : 4;
  const safeH = Number.isFinite(heightM) && heightM > 0 ? heightM : 2;
  const minX = Math.max(0, Math.min(safeW, Math.min(a.x, b.x)));
  const maxX = Math.max(0, Math.min(safeW, Math.max(a.x, b.x)));
  const minY = Math.max(0, Math.min(safeH, Math.min(a.y, b.y)));
  const maxY = Math.max(0, Math.min(safeH, Math.max(a.y, b.y)));
  return {
    minX: roundCmWorklet(minX),
    minY: roundCmWorklet(minY),
    maxX: roundCmWorklet(maxX),
    maxY: roundCmWorklet(maxY),
  };
}

/** Визначає напрям рядів: за замовчуванням уздовж довшої сторони; `rotated` повертає на 90°. */
export function resolveFillRowDirection(
  widthM: number,
  heightM: number,
  rotated: boolean,
): 'horizontal' | 'vertical' {
  'worklet';
  const defaultHorizontal = widthM >= heightM;
  if (rotated) {
    return defaultHorizontal ? 'vertical' : 'horizontal';
  }
  return defaultHorizontal ? 'horizontal' : 'vertical';
}

/** Діаметр маркера для заповнення: при `snap` = `cellSizeM`, без `snap` — під менший із кроків X/Y. */
export function resolveFillPlantSizeM(
  cellSizeM: number,
  spacingXM: number,
  spacingYM: number,
  snap: boolean,
): number {
  'worklet';
  return resolveRowPlantSizeM(cellSizeM, Math.min(spacingXM, spacingYM), snap);
}

/** Чи приховує магніт (snap) більшість позицій (< 30% відносно `snap = false`). */
export function isSnapHidingMostPositions(
  snappedPossible: number,
  unsnappedPossible: number,
): boolean {
  'worklet';
  if (unsnappedPossible <= 0) {
    return false;
  }
  return snappedPossible / unsnappedPossible < SNAP_DENSITY_WARNING_RATIO;
}

/**
 * Детерміновано заповнює всю зону (або прямокутну область `area`) ряд за рядом від origin `(minX, minY)`:
 * - `scheme = 'grid'`: рівна сітка з кроками `spacingXCm` (уздовж ряду) і `spacingYCm` (між рядами).
 * - `scheme = 'staggered'`: парні ряди зміщені рівно на `+0.5` кроку уздовж ряду (при `snap` на базовій клітинці — шаховий порядок).
 * - При `snap = true`: та сама логіка привʼязки до центрів клітинок і дедуплікації, що й у «Рядку».
 * - При `truncatedByLimit`: заповнення строго від `(minX, minY)` ряд за рядом без випадкових пропусків.
 */
export function computeFillPositions(input: ComputeFillInput): ComputeFillResult {
  'worklet';
  const spacingXCm = clampRowSpacingCm(input.spacingXCm);
  const spacingYCm = clampRowSpacingCm(input.spacingYCm);
  const spacingXM = spacingXCm / 100;
  const spacingYM = spacingYCm / 100;
  const safeGridStepM =
    Number.isFinite(input.gridStepM) && input.gridStepM > 0 ? input.gridStepM : 0.25;
  const bounds = input.zoneBounds;
  const rowDirection = resolveFillRowDirection(bounds.widthM, bounds.heightM, input.rotated);
  const plantSizeM = resolveFillPlantSizeM(input.cellSizeM, spacingXM, spacingYM, input.snap);
  const radiusM = plantSizeM / 2;
  const maxCount =
    typeof input.maxCount === 'number' && Number.isFinite(input.maxCount)
      ? Math.max(0, Math.floor(input.maxCount))
      : 1000;

  const hasCustomArea = Boolean(input.area);
  const rect: FillRect = input.area
    ? buildFillRect(
        { x: input.area.minX, y: input.area.minY },
        { x: input.area.maxX, y: input.area.maxY },
        bounds.widthM,
        bounds.heightM,
      )
    : { minX: 0, minY: 0, maxX: bounds.widthM, maxY: bounds.heightM };

  const stepAlongM = input.snap ? Math.max(spacingXM, safeGridStepM) : spacingXM;
  const stepAcrossM = input.snap ? Math.max(spacingYM, safeGridStepM) : spacingYM;
  const effectiveSpacingXCm = input.snap ? Math.round(stepAlongM * 100) : spacingXCm;
  const effectiveSpacingYCm = input.snap ? Math.round(stepAcrossM * 100) : spacingYCm;

  const positions: MeterPoint[] = [];
  const skipped: MeterPoint[] = [];
  let totalPossibleCount = 0;
  let truncatedByLimit = false;
  let scanned = 0;

  const isHorizontal = rowDirection === 'horizontal';
  const hasObstacleCollision = createObstacleChecker(
    input.existingPlants,
    plantSizeM,
    input.snap,
    safeGridStepM,
  );
  const selfMinDist = input.snap
    ? Math.max(safeGridStepM * 0.55, plantSizeM * 0.85)
    : plantSizeM * 0.85;
  const selfMinDistSq = selfMinDist * selfMinDist;
  const seen: Record<string, boolean> = {};

  const considerCandidate = (rawX: number, rawY: number, cellCol: number, cellRow: number) => {
    if (scanned >= FILL_MAX_SCAN_CANDIDATES) {
      return;
    }

    let px: number;
    let py: number;

    if (input.snap) {
      if (
        input.scheme === 'staggered' &&
        stepAlongM <= safeGridStepM + 1e-6 &&
        stepAcrossM <= safeGridStepM + 1e-6
      ) {
        if ((cellCol + cellRow) % 2 === 1) {
          return;
        }
      }
      px = snapCenterWorklet(rawX, safeGridStepM, bounds.widthM, radiusM);
      py = snapCenterWorklet(rawY, safeGridStepM, bounds.heightM, radiusM);

      if (
        hasCustomArea &&
        (px < rect.minX - 1e-6 ||
          px > rect.maxX + 1e-6 ||
          py < rect.minY - 1e-6 ||
          py > rect.maxY + 1e-6)
      ) {
        return;
      }

      const key = `${px}:${py}`;
      if (seen[key]) {
        return;
      }
      seen[key] = true;
    } else {
      px = roundCmWorklet(rawX);
      py = roundCmWorklet(rawY);
    }

    scanned += 1;

    if (!isInsideRowZoneWorklet(px, py, radiusM, bounds)) {
      skipped.push({ x: px, y: py });
      return;
    }

    if (hasObstacleCollision(px, py)) {
      skipped.push({ x: px, y: py });
      return;
    }

    // При snap дублікати вже відсіяно через `seen`, але страхуємо самоперетин для країв зони
    for (let i = 0; i < positions.length; i += 1) {
      const prev = positions[i];
      const ddx = prev.x - px;
      const ddy = prev.y - py;
      if (ddx * ddx + ddy * ddy < selfMinDistSq) {
        skipped.push({ x: px, y: py });
        return;
      }
    }

    totalPossibleCount += 1;
    if (positions.length < maxCount) {
      positions.push({ x: px, y: py });
    } else {
      truncatedByLimit = true;
    }
  };

  if (rect.maxX - rect.minX >= 1e-4 && rect.maxY - rect.minY >= 1e-4) {
    if (input.snap) {
      const startCol = Math.max(0, Math.floor(rect.minX / safeGridStepM));
      const endCol = Math.max(0, Math.floor(Math.max(0, rect.maxX - 1e-6) / safeGridStepM));
      const startRow = Math.max(0, Math.floor(rect.minY / safeGridStepM));
      const endRow = Math.max(0, Math.floor(Math.max(0, rect.maxY - 1e-6) / safeGridStepM));

      const colStep = Math.max(1, Math.round(stepAlongM / safeGridStepM));
      const rowStep = Math.max(1, Math.round(stepAcrossM / safeGridStepM));

      if (isHorizontal) {
        let localRow = 0;
        for (let r = startRow; r <= endRow && scanned < FILL_MAX_SCAN_CANDIDATES; r += rowStep) {
          const staggerCols =
            input.scheme === 'staggered' && colStep > 1 && localRow % 2 === 1
              ? Math.floor(colStep / 2)
              : 0;
          const cy = (r + 0.5) * safeGridStepM;
          for (
            let c = startCol + staggerCols;
            c <= endCol && scanned < FILL_MAX_SCAN_CANDIDATES;
            c += colStep
          ) {
            const cx = (c + 0.5) * safeGridStepM;
            considerCandidate(cx, cy, c, r);
          }
          localRow += 1;
        }
      } else {
        let localCol = 0;
        for (let c = startCol; c <= endCol && scanned < FILL_MAX_SCAN_CANDIDATES; c += rowStep) {
          const staggerRows =
            input.scheme === 'staggered' && colStep > 1 && localCol % 2 === 1
              ? Math.floor(colStep / 2)
              : 0;
          const cx = (c + 0.5) * safeGridStepM;
          for (
            let r = startRow + staggerRows;
            r <= endRow && scanned < FILL_MAX_SCAN_CANDIDATES;
            r += colStep
          ) {
            const cy = (r + 0.5) * safeGridStepM;
            considerCandidate(cx, cy, c, r);
          }
          localCol += 1;
        }
      }
    } else if (isHorizontal) {
      const y0 = rect.minY + radiusM;
      const yMax = rect.maxY - radiusM + 1e-6;
      const xMax = rect.maxX - radiusM + 1e-6;
      let rowIdx = 0;
      for (let y = y0; y <= yMax && scanned < FILL_MAX_SCAN_CANDIDATES; y += stepAcrossM) {
        const stagger =
          input.scheme === 'staggered' && rowIdx % 2 === 1 ? stepAlongM * 0.5 : 0;
        const x0 = rect.minX + radiusM + stagger;
        let colIdx = 0;
        for (let x = x0; x <= xMax && scanned < FILL_MAX_SCAN_CANDIDATES; x += stepAlongM) {
          considerCandidate(x, y, colIdx, rowIdx);
          colIdx += 1;
        }
        rowIdx += 1;
      }
    } else {
      const x0 = rect.minX + radiusM;
      const xMax = rect.maxX - radiusM + 1e-6;
      const yMax = rect.maxY - radiusM + 1e-6;
      let colIdx = 0;
      for (let x = x0; x <= xMax && scanned < FILL_MAX_SCAN_CANDIDATES; x += stepAcrossM) {
        const stagger =
          input.scheme === 'staggered' && colIdx % 2 === 1 ? stepAlongM * 0.5 : 0;
        const y0 = rect.minY + radiusM + stagger;
        let rowIdx = 0;
        for (let y = y0; y <= yMax && scanned < FILL_MAX_SCAN_CANDIDATES; y += stepAlongM) {
          considerCandidate(x, y, colIdx, rowIdx);
          rowIdx += 1;
        }
        colIdx += 1;
      }
    }
  }

  return {
    positions,
    skipped,
    totalPossibleCount,
    plantSizeM,
    effectiveSpacingXCm,
    effectiveSpacingYCm,
    truncatedByLimit,
    rowDirection,
  };
}

