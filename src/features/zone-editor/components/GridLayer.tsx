import { memo, useMemo } from 'react';
import { Path } from 'react-native-svg';
import { MAX_GRID_LINES_PER_AXIS, resolveVisibleGridStep } from '../lib/geometry';

type GridLayerProps = {
  widthM: number;
  heightM: number;
  pxPerMeter: number;
  gridStepM: number;
  /** Колір тонких допоміжних ліній (середини великих квадратів). */
  minorColor: string;
  /** Колір пунктирних меж великих квадратів. */
  majorColor: string;
  /** Мінімальний крок сітки у пікселях перед подвоєнням (менше для міні-карти). */
  minStepPx?: number;
  /** Зсув зони на полотні (пікселі). За замовчуванням (0,0). */
  originX?: number;
  originY?: number;
};

/**
 * Сітка зони. Малює пунктирні межі великих рівних квадратів (кожен крок
 * `effectiveStepM` — один посадковий квадрат) і, якщо вистачає місця, тонкі
 * допоміжні лінії посередині кожного квадрата.
 */
function GridLayerInner({
  widthM,
  heightM,
  pxPerMeter,
  gridStepM,
  minorColor,
  majorColor,
  minStepPx = 14,
  originX = 0,
  originY = 0,
}: GridLayerProps) {
  const { minorPath, majorPath } = useMemo(() => {
    const effectiveStepM = resolveVisibleGridStep(
      gridStepM,
      pxPerMeter,
      minStepPx,
      Math.max(widthM, heightM),
    );
    const stepPx = effectiveStepM * pxPerMeter;
    const w = widthM * pxPerMeter;
    const h = heightM * pxPerMeter;
    if (stepPx <= 0 || w <= 0 || h <= 0) {
      return { minorPath: '', majorPath: '' };
    }
    const ox = +originX.toFixed(2);
    const oy = +originY.toFixed(2);

    const vCells = Math.ceil(widthM / effectiveStepM - 1e-6);
    const hCells = Math.ceil(heightM / effectiveStepM - 1e-6);

    const minor: string[] = [];
    const major: string[] = [];
    const showMinor =
      stepPx / 2 >= 14 &&
      vCells * 2 <= MAX_GRID_LINES_PER_AXIS &&
      hCells * 2 <= MAX_GRID_LINES_PER_AXIS;

    for (let i = 1; i < vCells; i += 1) {
      const x = +(ox + i * stepPx).toFixed(2);
      major.push(`M${x} ${oy}L${x} ${(oy + h).toFixed(2)}`);
    }
    for (let j = 1; j < hCells; j += 1) {
      const y = +(oy + j * stepPx).toFixed(2);
      major.push(`M${ox} ${y}L${(ox + w).toFixed(2)} ${y}`);
    }

    if (showMinor) {
      for (let i = 0; i < vCells; i += 1) {
        const xm = (i + 0.5) * effectiveStepM;
        if (xm < widthM - 1e-6) {
          const x = +(ox + xm * pxPerMeter).toFixed(2);
          minor.push(`M${x} ${oy}L${x} ${(oy + h).toFixed(2)}`);
        }
      }
      for (let j = 0; j < hCells; j += 1) {
        const ym = (j + 0.5) * effectiveStepM;
        if (ym < heightM - 1e-6) {
          const y = +(oy + ym * pxPerMeter).toFixed(2);
          minor.push(`M${ox} ${y}L${(ox + w).toFixed(2)} ${y}`);
        }
      }
    }

    return { minorPath: minor.join(''), majorPath: major.join('') };
  }, [widthM, heightM, pxPerMeter, gridStepM, minStepPx, originX, originY]);

  if (!minorPath && !majorPath) {
    return null;
  }

  return (
    <>
      {minorPath ? (
        <Path d={minorPath} stroke={minorColor} strokeWidth={1} fill="none" />
      ) : null}
      {majorPath ? (
        <Path
          d={majorPath}
          stroke={majorColor}
          strokeWidth={1.5}
          strokeDasharray="6 5"
          fill="none"
        />
      ) : null}
    </>
  );
}

export const GridLayer = memo(GridLayerInner);
