import { memo, useCallback, useEffect, useMemo } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { runOnJS, useAnimatedStyle, useSharedValue, type SharedValue } from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { CATEGORY_EMOJI } from '@/src/lib/zone-labels';
import type { CanvasPlant } from '../store';

/** Тривалість затримки перед початком перетягування (мс). */
const LONG_PRESS_MS = 200;
/** Поріг руху (px): менше — вважаємо тапом, а не drag. */
const MOVE_THRESHOLD_PX = 4;
/** Мінімальний розмір області натискання за рекомендаціями WCAG / Material (dp). */
const MIN_TOUCH_TARGET_DP = 44;

type PlantMarkerProps = {
  plant: CanvasPlant;
  /** Екранна позиція центру маркера (пікселі, заклампована у межах зони). */
  x: number;
  y: number;
  radius: number;
  selected: boolean;
  pxPerMeter: number;
  strokeColor?: string;
  fillColor?: string;
  inkColor?: string;
  isDark?: boolean;
  showLabel?: boolean;
  /** Показувати підпис над маркером (коли рослина біля нижнього краю грядки). */
  labelAbove?: boolean;
  /** Допустимий зсув під час перетягування (px), щоб не виходити за межі грядки. */
  minDx?: number;
  maxDx?: number;
  minDy?: number;
  maxDy?: number;
  onSelect: (id: string) => void;
  /** Фінальне комітування (зі snap+кламп) після відпускання. */
  onDragEnd: (id: string, xM: number, yM: number) => void;
  onDragStart: () => void;
  onDragMove?: (id: string, xM: number, yM: number) => void;
  isDraggingCanvas?: SharedValue<boolean>;
};

function PlantMarkerInner({
  plant,
  x,
  y,
  radius,
  selected,
  pxPerMeter,
  strokeColor = '#e67e22',
  fillColor = '#ffffff',
  inkColor = '#1c2418',
  isDark = false,
  showLabel = true,
  labelAbove = false,
  minDx = -10000,
  maxDx = 10000,
  minDy = -10000,
  maxDy = 10000,
  onSelect,
  onDragEnd,
  onDragStart,
  isDraggingCanvas,
}: PlantMarkerProps) {
  // Живий офсет під час перетягування — оновлюється на UI thread без зайвих ререндерів стору.
  const translateX = useSharedValue(0);
  const translateY = useSharedValue(0);
  const moved = useSharedValue(false);
  const dragBoundsSV = useSharedValue({ minDx, maxDx, minDy, maxDy });

  useEffect(() => {
    dragBoundsSV.value = { minDx, maxDx, minDy, maxDy };
  }, [dragBoundsSV, minDx, maxDx, minDy, maxDy]);

  const fireHaptic = useCallback(() => {
    if (Platform.OS !== 'web') {
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    }
  }, []);

  const handleDragStart = useCallback(() => {
    onDragStart();
    fireHaptic();
  }, [onDragStart, fireHaptic]);

  const handleDragEnd = useCallback(
    (translationX: number, translationY: number) => {
      const dxM = pxPerMeter > 0 && Number.isFinite(translationX) ? translationX / pxPerMeter : 0;
      const dyM = pxPerMeter > 0 && Number.isFinite(translationY) ? translationY / pxPerMeter : 0;
      const baseX = Number.isFinite(plant.positionX) ? plant.positionX : 0;
      const baseY = Number.isFinite(plant.positionY) ? plant.positionY : 0;
      onDragEnd(plant.id, baseX + dxM, baseY + dyM);
    },
    [onDragEnd, plant.id, plant.positionX, plant.positionY, pxPerMeter],
  );

  const handleSelect = useCallback(() => {
    onSelect(plant.id);
  }, [onSelect, plant.id]);

  const composed = useMemo(() => {
    const pan = Gesture.Pan()
      .activateAfterLongPress(LONG_PRESS_MS)
      .onStart(() => {
        'worklet';
        moved.value = false;
        if (isDraggingCanvas) {
          isDraggingCanvas.value = true;
        }
        runOnJS(handleDragStart)();
      })
      .onUpdate((e) => {
        'worklet';
        const b = dragBoundsSV.value;
        const dx = Math.min(Math.max(e.translationX, b.minDx), b.maxDx);
        const dy = Math.min(Math.max(e.translationY, b.minDy), b.maxDy);
        if (Math.abs(dx) > MOVE_THRESHOLD_PX || Math.abs(dy) > MOVE_THRESHOLD_PX) {
          moved.value = true;
        }
        translateX.value = dx;
        translateY.value = dy;
      })
      .onEnd((e) => {
        'worklet';
        const b = dragBoundsSV.value;
        const dx = Math.min(Math.max(e.translationX, b.minDx), b.maxDx);
        const dy = Math.min(Math.max(e.translationY, b.minDy), b.maxDy);
        translateX.value = 0;
        translateY.value = 0;
        if (!moved.value) {
          // Long-press без суттєвого руху трактуємо як тап (виділення).
          runOnJS(handleSelect)();
          return;
        }
        runOnJS(handleDragEnd)(dx, dy);
      })
      .onFinalize(() => {
        'worklet';
        translateX.value = 0;
        translateY.value = 0;
        if (isDraggingCanvas) {
          isDraggingCanvas.value = false;
        }
      });

    const tap = Gesture.Tap()
      .maxDuration(LONG_PRESS_MS)
      .onEnd((_e, success) => {
        'worklet';
        if (success) {
          runOnJS(handleSelect)();
        }
      });

    return Gesture.Exclusive(pan, tap);
  }, [
    dragBoundsSV,
    handleDragEnd,
    handleDragStart,
    handleSelect,
    isDraggingCanvas,
    moved,
    translateX,
    translateY,
  ]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: translateX.value }, { translateY: translateY.value }],
  }));

  const validRadius = Number.isFinite(radius) && radius > 0 ? radius : MIN_TOUCH_TARGET_DP / 2;
  const diameter = validRadius * 2;
  const emoji = plant.plantType?.category
    ? (CATEGORY_EMOJI[plant.plantType.category] ?? '🌱')
    : '🌱';
  const wrapSize = Math.max(diameter, MIN_TOUCH_TARGET_DP);
  const safeX = Number.isFinite(x) ? x : 0;
  const safeY = Number.isFinite(y) ? y : 0;
  const labelOffset = (wrapSize + diameter) / 2 + 2;

  const useShadow = selected || validRadius >= 12;

  return (
    <GestureDetector gesture={composed}>
      <Animated.View
        style={[
          styles.wrap,
          {
            left: safeX - wrapSize / 2,
            top: safeY - wrapSize / 2,
            width: wrapSize,
            height: wrapSize,
          },
          animatedStyle,
        ]}
        pointerEvents="box-only"
      >
        <View
          style={[
            styles.circle,
            {
              width: diameter,
              height: diameter,
              borderRadius: validRadius,
              backgroundColor: fillColor,
              borderWidth: selected
                ? Math.min(3.5, Math.max(2.5, validRadius * 0.16))
                : Math.min(2.5, Math.max(1.6, validRadius * 0.12)),
              borderColor: selected ? '#2f8f57' : strokeColor,
              ...(useShadow
                ? {
                    shadowColor: '#000',
                    shadowOpacity: selected ? 0.25 : 0.12,
                    shadowRadius: selected ? 5 : 2,
                    shadowOffset: { width: 0, height: 1 },
                    elevation: selected ? 4 : 2,
                  }
                : null),
            },
          ]}
        >
          {validRadius >= 6 ? (
            <Text
              style={{
                fontSize: Math.max(10, Math.min(30, validRadius * 1.05)),
                textAlign: 'center',
                includeFontPadding: false,
              }}
            >
              {emoji}
            </Text>
          ) : null}
        </View>

        {showLabel ? (
          <View
            style={[
              styles.labelContainer,
              labelAbove ? { bottom: labelOffset } : { top: labelOffset },
            ]}
            pointerEvents="none"
          >
            <Text
              numberOfLines={1}
              ellipsizeMode="tail"
              maxFontSizeMultiplier={1.3}
              style={[
                styles.label,
                {
                  color: inkColor,
                  textShadowColor: isDark ? 'rgba(0, 0, 0, 0.78)' : 'rgba(255, 255, 255, 0.85)',
                },
              ]}
            >
              {plant.name}
            </Text>
          </View>
        ) : null}
      </Animated.View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  circle: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  labelContainer: {
    position: 'absolute',
    width: 96,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    fontSize: 10,
    fontWeight: '700',
    textAlign: 'center',
    textShadowColor: 'rgba(255, 255, 255, 0.85)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
  },
});

export const PlantMarker = memo(PlantMarkerInner, (prev, next) => {
  return (
    prev.plant.id === next.plant.id &&
    prev.plant.positionX === next.plant.positionX &&
    prev.plant.positionY === next.plant.positionY &&
    prev.plant.size === next.plant.size &&
    prev.plant.status === next.plant.status &&
    prev.plant.name === next.plant.name &&
    prev.plant.version === next.plant.version &&
    prev.selected === next.selected &&
    prev.x === next.x &&
    prev.y === next.y &&
    prev.radius === next.radius &&
    prev.pxPerMeter === next.pxPerMeter &&
    prev.strokeColor === next.strokeColor &&
    prev.fillColor === next.fillColor &&
    prev.inkColor === next.inkColor &&
    prev.isDark === next.isDark &&
    prev.showLabel === next.showLabel &&
    prev.labelAbove === next.labelAbove &&
    prev.minDx === next.minDx &&
    prev.maxDx === next.maxDx &&
    prev.minDy === next.minDy &&
    prev.maxDy === next.maxDy
  );
});
