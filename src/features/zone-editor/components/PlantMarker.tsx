import { memo, useCallback, useEffect, useMemo } from 'react';
import { Image, Platform, StyleSheet, Text, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { runOnJS, useAnimatedStyle, useSharedValue, type SharedValue } from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { resolvePlantPhoto } from '@/src/lib/plant-photos';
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
  disabled?: boolean;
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
  disabled = false,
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
      .enabled(!disabled)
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
      .enabled(!disabled)
      .maxDuration(LONG_PRESS_MS)
      .onEnd((_e, success) => {
        'worklet';
        if (success) {
          runOnJS(handleSelect)();
        }
      });

    return Gesture.Exclusive(pan, tap);
  }, [
    disabled,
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
  const borderWidth = selected
    ? Math.min(3.5, Math.max(2.5, validRadius * 0.16))
    : Math.min(2.5, Math.max(1.6, validRadius * 0.12));
  const innerDiameter = Math.max(4, diameter - borderWidth * 2);
  const photoSource = useMemo(
    () =>
      resolvePlantPhoto({
        name: plant.name,
        scientificName: plant.plantType?.scientificName,
        category: plant.plantType?.category,
      }),
    [plant.name, plant.plantType?.scientificName, plant.plantType?.category],
  );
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
        pointerEvents={disabled ? 'none' : 'box-only'}
      >
        <View
          style={[
            styles.circle,
            {
              width: diameter,
              height: diameter,
              borderRadius: validRadius,
              backgroundColor: fillColor,
              borderWidth,
              borderColor: selected ? '#4ee88a' : strokeColor,
              ...(useShadow
                ? {
                    shadowColor: selected ? '#4ee88a' : '#000',
                    shadowOpacity: selected ? 0.45 : 0.14,
                    shadowRadius: selected ? 7 : 2,
                    shadowOffset: { width: 0, height: 1 },
                    elevation: selected ? 5 : 2,
                  }
                : null),
            },
          ]}
        >
          {validRadius >= 6 ? (
            <Image
              source={photoSource}
              resizeMode="cover"
              style={{
                width: innerDiameter,
                height: innerDiameter,
                borderRadius: innerDiameter / 2,
              }}
            />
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
            <View
              style={[
                styles.labelPill,
                {
                  backgroundColor: isDark ? 'rgba(11, 22, 16, 0.88)' : 'rgba(255, 255, 255, 0.92)',
                  borderColor: selected
                    ? isDark
                      ? 'rgba(78,232,138,0.55)'
                      : '#2f8f57'
                    : isDark
                      ? 'rgba(255,255,255,0.12)'
                      : 'rgba(0,0,0,0.1)',
                },
              ]}
            >
              <Text
                numberOfLines={1}
                ellipsizeMode="tail"
                maxFontSizeMultiplier={1.3}
                style={[styles.label, { color: inkColor }]}
              >
                {plant.name}
              </Text>
            </View>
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
    overflow: 'hidden',
  },
  labelContainer: {
    position: 'absolute',
    width: 108,
    alignItems: 'center',
    justifyContent: 'center',
  },
  labelPill: {
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 2,
    maxWidth: 104,
  },
  label: {
    fontSize: 10,
    fontWeight: '700',
    textAlign: 'center',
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
