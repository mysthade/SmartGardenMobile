import { useMemo } from 'react';
import { Gesture } from 'react-native-gesture-handler';
import { runOnJS, type SharedValue } from 'react-native-reanimated';

export type PanBounds = { minX: number; maxX: number; minY: number; maxY: number };
export type PinchBounds = { min: number; max: number };

type Options = {
  /** Поточний масштаб (опціонально, для сумісності). */
  getScale?: () => number;
  onZoomEnd: (factor: number) => void;
  onPanEnd: (dxPx: number, dyPx: number) => void;
  /** Тап по порожньому місцю (знімає вибір). */
  onTapBackground: () => void;
  /** SharedValue прапорця перетягування маркера (щоб не панити полотно на UI-ниті). */
  isDragging?: SharedValue<boolean>;
  /** Допустимі межі живого зміщення полотна відносно поточного стану. */
  panBounds: SharedValue<PanBounds>;
  /** Допустимі межі відносного коефіцієнта pinch-zoom. */
  pinchBounds: SharedValue<PinchBounds>;
  /** SharedValues для переміщення полотна на UI-потоці без ререндерів React. */
  panTranslateX: SharedValue<number>;
  panTranslateY: SharedValue<number>;
  pinchScale: SharedValue<number>;
  /** Опціональна інтеграція режиму «Рядок» / «Заповнити область» (малювання одним пальцем, пан/зум — двома). */
  rowModeActive?: SharedValue<boolean>;
  fillAreaModeActive?: SharedValue<boolean>;
  rowGestureActive?: SharedValue<boolean>;
  rowStartPxX?: SharedValue<number>;
  rowStartPxY?: SharedValue<number>;
  rowEndPxX?: SharedValue<number>;
  rowEndPxY?: SharedValue<number>;
  onRowCommit?: (startPxX: number, startPxY: number, endPxX: number, endPxY: number) => void;
  onFillAreaCommit?: (startPxX: number, startPxY: number, endPxX: number, endPxY: number) => void;
};

/** Поріг руху для початку пану (px). */
const PAN_MIN_DISTANCE = 3;
/** Мінімальна відносна зміна масштабу, щоб вважати pinch активним. */
const ZOOM_EPSILON = 0.001;

/**
 * Жести самого полотна (не маркерів):
 * - У звичайному режимі: пан одним пальцем, pinch-zoom двома, тап — зняти вибір.
 * - У режимі «Рядок»: 1 палець малює лінію ряду (UI thread), 2 пальці — пан і pinch-zoom.
 */
export function useCanvasGestures({
  onZoomEnd,
  onPanEnd,
  onTapBackground,
  isDragging,
  panBounds,
  pinchBounds,
  panTranslateX,
  panTranslateY,
  pinchScale,
  rowModeActive,
  fillAreaModeActive,
  rowGestureActive,
  rowStartPxX,
  rowStartPxY,
  rowEndPxX,
  rowEndPxY,
  onRowCommit,
  onFillAreaCommit,
}: Options) {
  return useMemo(() => {
    const oneFingerPan = Gesture.Pan()
      .minDistance(PAN_MIN_DISTANCE)
      .minPointers(1)
      .maxPointers(1)
      .onStart((e) => {
        'worklet';
        const drawActive = Boolean(
          (rowModeActive && rowModeActive.value) ||
            (fillAreaModeActive && fillAreaModeActive.value),
        );
        if (drawActive) {
          if (rowStartPxX && rowStartPxY && rowEndPxX && rowEndPxY && rowGestureActive) {
            rowStartPxX.value = e.x;
            rowStartPxY.value = e.y;
            rowEndPxX.value = e.x;
            rowEndPxY.value = e.y;
            rowGestureActive.value = true;
          }
          return;
        }
        panTranslateX.value = 0;
        panTranslateY.value = 0;
      })
      .onUpdate((e) => {
        'worklet';
        const drawActive = Boolean(
          (rowModeActive && rowModeActive.value) ||
            (fillAreaModeActive && fillAreaModeActive.value),
        );
        if (drawActive) {
          if (rowEndPxX && rowEndPxY && rowGestureActive && rowGestureActive.value) {
            rowEndPxX.value = e.x;
            rowEndPxY.value = e.y;
          }
          return;
        }
        if (isDragging && isDragging.value) {
          return;
        }
        const b = panBounds.value;
        panTranslateX.value = Math.min(Math.max(e.translationX, b.minX), b.maxX);
        panTranslateY.value = Math.min(Math.max(e.translationY, b.minY), b.maxY);
      })
      .onEnd((e) => {
        'worklet';
        const isRow = Boolean(rowModeActive && rowModeActive.value);
        const isFillArea = Boolean(fillAreaModeActive && fillAreaModeActive.value);
        if (isRow || isFillArea) {
          if (
            rowStartPxX &&
            rowStartPxY &&
            rowEndPxX &&
            rowEndPxY &&
            rowGestureActive &&
            rowGestureActive.value
          ) {
            const sx = rowStartPxX.value;
            const sy = rowStartPxY.value;
            const ex = e.x;
            const ey = e.y;
            rowGestureActive.value = false;
            if (isFillArea && onFillAreaCommit) {
              runOnJS(onFillAreaCommit)(sx, sy, ex, ey);
            } else if (isRow && onRowCommit) {
              runOnJS(onRowCommit)(sx, sy, ex, ey);
            }
          }
          return;
        }
        if (isDragging && isDragging.value) {
          return;
        }
        const b = panBounds.value;
        const dx = Math.min(Math.max(e.translationX, b.minX), b.maxX);
        const dy = Math.min(Math.max(e.translationY, b.minY), b.maxY);
        panTranslateX.value = 0;
        panTranslateY.value = 0;
        if (Math.abs(dx) > 0.5 || Math.abs(dy) > 0.5) {
          runOnJS(onPanEnd)(dx, dy);
        }
      })
      .onFinalize(() => {
        'worklet';
        if (rowGestureActive) {
          rowGestureActive.value = false;
        }
        panTranslateX.value = 0;
        panTranslateY.value = 0;
      });

    const twoFingerPan = Gesture.Pan()
      .minDistance(PAN_MIN_DISTANCE)
      .minPointers(2)
      .maxPointers(2)
      .onStart(() => {
        'worklet';
        if (rowGestureActive) {
          rowGestureActive.value = false;
        }
        panTranslateX.value = 0;
        panTranslateY.value = 0;
      })
      .onUpdate((e) => {
        'worklet';
        const drawActive = Boolean(
          (rowModeActive && rowModeActive.value) ||
            (fillAreaModeActive && fillAreaModeActive.value),
        );
        if (!drawActive) {
          return;
        }
        const b = panBounds.value;
        panTranslateX.value = Math.min(Math.max(e.translationX, b.minX), b.maxX);
        panTranslateY.value = Math.min(Math.max(e.translationY, b.minY), b.maxY);
      })
      .onEnd((e) => {
        'worklet';
        const drawActive = Boolean(
          (rowModeActive && rowModeActive.value) ||
            (fillAreaModeActive && fillAreaModeActive.value),
        );
        if (!drawActive) {
          return;
        }
        const b = panBounds.value;
        const dx = Math.min(Math.max(e.translationX, b.minX), b.maxX);
        const dy = Math.min(Math.max(e.translationY, b.minY), b.maxY);
        panTranslateX.value = 0;
        panTranslateY.value = 0;
        if (Math.abs(dx) > 0.5 || Math.abs(dy) > 0.5) {
          runOnJS(onPanEnd)(dx, dy);
        }
      })
      .onFinalize(() => {
        'worklet';
        panTranslateX.value = 0;
        panTranslateY.value = 0;
      });

    const pinch = Gesture.Pinch()
      .onStart(() => {
        'worklet';
        pinchScale.value = 1;
      })
      .onUpdate((e) => {
        'worklet';
        if (e.scale > 0 && Number.isFinite(e.scale)) {
          const b = pinchBounds.value;
          pinchScale.value = Math.min(Math.max(e.scale, b.min), b.max);
        }
      })
      .onEnd((e) => {
        'worklet';
        const rawScale = e.scale;
        const b = pinchBounds.value;
        pinchScale.value = 1;
        if (Number.isFinite(rawScale) && rawScale > 0) {
          const clampedScale = Math.min(Math.max(rawScale, b.min), b.max);
          if (Math.abs(clampedScale - 1) > ZOOM_EPSILON) {
            runOnJS(onZoomEnd)(clampedScale);
          }
        }
      })
      .onFinalize(() => {
        'worklet';
        pinchScale.value = 1;
      });

    const tapBackground = Gesture.Tap()
      .maxDuration(300)
      .onEnd((_e, success) => {
        'worklet';
        const drawActive = Boolean(
          (rowModeActive && rowModeActive.value) ||
            (fillAreaModeActive && fillAreaModeActive.value),
        );
        if (success && !drawActive) {
          runOnJS(onTapBackground)();
        }
      });

    return Gesture.Race(
      Gesture.Simultaneous(oneFingerPan, twoFingerPan, pinch),
      tapBackground,
    );
  }, [
    onZoomEnd,
    onPanEnd,
    onTapBackground,
    isDragging,
    panBounds,
    pinchBounds,
    panTranslateX,
    panTranslateY,
    pinchScale,
    rowModeActive,
    fillAreaModeActive,
    rowGestureActive,
    rowStartPxX,
    rowStartPxY,
    rowEndPxX,
    rowEndPxY,
    onRowCommit,
    onFillAreaCommit,
  ]);
}

