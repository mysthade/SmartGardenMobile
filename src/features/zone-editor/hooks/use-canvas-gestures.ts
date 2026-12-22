import { useMemo } from 'react';
import { Gesture, type ComposedGesture } from 'react-native-gesture-handler';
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
};

/** Поріг руху для початку пану (px). */
const PAN_MIN_DISTANCE = 3;
/** Мінімальна відносна зміна масштабу, щоб вважати pinch активним. */
const ZOOM_EPSILON = 0.001;

/**
 * Жести самого полотна (не маркерів): пан одним пальцем по порожній області,
 * pinch-zoom двома пальцями (обмежений pinchBounds), тап — знімає вибір.
 * Рух та масштабування виконуються на UI-потоці через SharedValues із
 * суворим клампом у межах полотна, а фіксація у стейт стору — на завершенні жесту.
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
}: Options): ComposedGesture {
  return useMemo(() => {
    const pan = Gesture.Pan()
      .minDistance(PAN_MIN_DISTANCE)
      .maxPointers(1)
      .onStart(() => {
        'worklet';
        panTranslateX.value = 0;
        panTranslateY.value = 0;
      })
      .onUpdate((e) => {
        'worklet';
        if (isDragging && isDragging.value) {
          return;
        }
        const b = panBounds.value;
        panTranslateX.value = Math.min(Math.max(e.translationX, b.minX), b.maxX);
        panTranslateY.value = Math.min(Math.max(e.translationY, b.minY), b.maxY);
      })
      .onEnd((e) => {
        'worklet';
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
        if (success) {
          runOnJS(onTapBackground)();
        }
      });

    // Пан/пінч працюють одночасно (різна кількість пальців); тап — запасний варіант.
    return Gesture.Race(Gesture.Simultaneous(pan, pinch), tapBackground);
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
  ]);
}

