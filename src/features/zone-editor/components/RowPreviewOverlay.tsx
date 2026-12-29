import { memo, useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  runOnJS,
  useAnimatedProps,
  useAnimatedReaction,
  useAnimatedStyle,
  useDerivedValue,
  type SharedValue,
} from 'react-native-reanimated';
import Svg, { Line, Path } from 'react-native-svg';
import { useI18n } from '@/src/i18n';
import {
  computeRowPositions,
  type RowPlantObstacle,
  type RowZoneBounds,
} from '../lib/row-geometry';

const AnimatedLine = Animated.createAnimatedComponent(Line);
const AnimatedPath = Animated.createAnimatedComponent(Path);

const MIN_PREVIEW_RADIUS_DP = 5;

type BadgeSummary = {
  visible: boolean;
  validCount: number;
  skippedCount: number;
  effectiveSpacingCm: number;
  tooShort: boolean;
  truncatedByLimit: boolean;
};

type Props = {
  stageWidth: number;
  stageHeight: number;
  originX: number;
  originY: number;
  pxPerMeter: number;
  rowGestureActive: SharedValue<boolean>;
  rowStartPxX: SharedValue<number>;
  rowStartPxY: SharedValue<number>;
  rowEndPxX: SharedValue<number>;
  rowEndPxY: SharedValue<number>;
  existingObstaclesSV: SharedValue<RowPlantObstacle[]>;
  zoneBoundsSV: SharedValue<RowZoneBounds>;
  spacingCmSV: SharedValue<number>;
  snapSV: SharedValue<boolean>;
  gridStepMSV: SharedValue<number>;
  cellSizeMSV: SharedValue<number>;
  maxCountSV: SharedValue<number>;
  isDark: boolean;
};

function buildCirclesPath(points: { x: number; y: number }[], originX: number, originY: number, pxPerMeter: number, r: number): string {
  'worklet';
  let d = '';
  const twoR = r * 2;
  for (let i = 0; i < points.length; i += 1) {
    const cx = originX + points[i].x * pxPerMeter;
    const cy = originY + points[i].y * pxPerMeter;
    d += `M${cx - r},${cy}a${r},${r} 0 1,0 ${twoR},0a${r},${r} 0 1,0 ${-twoR},0`;
  }
  return d;
}

function RowPreviewOverlayInner({
  stageWidth,
  stageHeight,
  originX,
  originY,
  pxPerMeter,
  rowGestureActive,
  rowStartPxX,
  rowStartPxY,
  rowEndPxX,
  rowEndPxY,
  existingObstaclesSV,
  zoneBoundsSV,
  spacingCmSV,
  snapSV,
  gridStepMSV,
  cellSizeMSV,
  maxCountSV,
  isDark,
}: Props) {
  const { t } = useI18n();
  const [badge, setBadge] = useState<BadgeSummary>({
    visible: false,
    validCount: 0,
    skippedCount: 0,
    effectiveSpacingCm: 30,
    tooShort: false,
    truncatedByLimit: false,
  });

  const preview = useDerivedValue(() => {
    if (!rowGestureActive.value || pxPerMeter <= 0) {
      return {
        active: false,
        x1: 0,
        y1: 0,
        x2: 0,
        y2: 0,
        validPath: '',
        skippedPath: '',
        validCount: 0,
        skippedCount: 0,
        effectiveSpacingCm: spacingCmSV.value,
        tooShort: false,
        truncatedByLimit: false,
        badgeX: 0,
        badgeY: 0,
      };
    }

    const sxPx = rowStartPxX.value;
    const syPx = rowStartPxY.value;
    const exPx = rowEndPxX.value;
    const eyPx = rowEndPxY.value;

    const startM = {
      x: (sxPx - originX) / pxPerMeter,
      y: (syPx - originY) / pxPerMeter,
    };
    const endM = {
      x: (exPx - originX) / pxPerMeter,
      y: (eyPx - originY) / pxPerMeter,
    };

    const result = computeRowPositions({
      start: startM,
      end: endM,
      spacingCm: spacingCmSV.value,
      existingPlants: existingObstaclesSV.value,
      zoneBounds: zoneBoundsSV.value,
      snap: snapSV.value,
      gridStepM: gridStepMSV.value,
      cellSizeM: cellSizeMSV.value,
      maxCount: maxCountSV.value,
    });

    const rDp = Math.max(MIN_PREVIEW_RADIUS_DP, (result.plantSizeM * pxPerMeter) / 2);
    const validPath = buildCirclesPath(result.positions, originX, originY, pxPerMeter, rDp);
    const skippedPath = buildCirclesPath(result.skipped, originX, originY, pxPerMeter, rDp);

    // Зсуваємо підпис подалі від пальця, щоб не перекривався
    const rawBadgeX = exPx - 80;
    const maxBadgeX = Math.max(10, stageWidth - 190);
    const badgeX = Math.min(Math.max(10, rawBadgeX), maxBadgeX);
    const badgeY = eyPx > 72 ? eyPx - 58 : Math.min(stageHeight - 40, eyPx + 34);

    return {
      active: true,
      x1: sxPx,
      y1: syPx,
      x2: exPx,
      y2: eyPx,
      validPath,
      skippedPath,
      validCount: result.positions.length,
      skippedCount: result.skipped.length,
      effectiveSpacingCm: result.effectiveSpacingCm,
      tooShort: result.tooShort,
      truncatedByLimit: result.truncatedByLimit,
      badgeX,
      badgeY,
    };
  }, [originX, originY, pxPerMeter, stageWidth, stageHeight]);

  const updateBadge = useCallback((next: BadgeSummary) => {
    setBadge((prev) => {
      if (
        prev.visible === next.visible &&
        prev.validCount === next.validCount &&
        prev.skippedCount === next.skippedCount &&
        prev.effectiveSpacingCm === next.effectiveSpacingCm &&
        prev.tooShort === next.tooShort &&
        prev.truncatedByLimit === next.truncatedByLimit
      ) {
        return prev;
      }
      return next;
    });
  }, []);

  useAnimatedReaction(
    () => {
      const p = preview.value;
      return `${p.active ? 1 : 0}|${p.validCount}|${p.skippedCount}|${p.effectiveSpacingCm}|${p.tooShort ? 1 : 0}|${p.truncatedByLimit ? 1 : 0}`;
    },
    (key, prevKey) => {
      if (key === prevKey) {
        return;
      }
      const p = preview.value;
      runOnJS(updateBadge)({
        visible: p.active,
        validCount: p.validCount,
        skippedCount: p.skippedCount,
        effectiveSpacingCm: p.effectiveSpacingCm,
        tooShort: p.tooShort,
        truncatedByLimit: p.truncatedByLimit,
      });
    },
  );

  const lineAnimatedProps = useAnimatedProps(() => ({
    x1: preview.value.x1,
    y1: preview.value.y1,
    x2: preview.value.x2,
    y2: preview.value.y2,
    strokeOpacity: preview.value.active ? 0.9 : 0,
  }));

  const validPathProps = useAnimatedProps(() => ({
    d: preview.value.validPath,
  }));

  const skippedPathProps = useAnimatedProps(() => ({
    d: preview.value.skippedPath,
  }));

  const badgeStyle = useAnimatedStyle(() => ({
    opacity: preview.value.active ? 1 : 0,
    transform: [
      { translateX: preview.value.badgeX },
      { translateY: preview.value.badgeY },
    ],
  }));

  const labelText = badge.tooShort
    ? t('zoneEditor.rowTool.lineTooShort')
    : `${t('zoneEditor.rowTool.previewBadge', {
        count: badge.validCount,
        cm: badge.effectiveSpacingCm,
      })}${badge.skippedCount > 0 ? t('zoneEditor.rowTool.previewSkipped', { skipped: badge.skippedCount }) : ''}${badge.truncatedByLimit ? t('zoneEditor.rowTool.previewLimit') : ''}`;

  const badgeBorderColor = badge.tooShort
    ? '#f59e0b'
    : badge.validCount === 0
      ? '#ef4444'
      : isDark
        ? 'rgba(78,232,138,0.58)'
        : '#2f8f57';

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Svg width={stageWidth} height={stageHeight} style={StyleSheet.absoluteFill}>
        <AnimatedLine
          animatedProps={lineAnimatedProps}
          stroke={isDark ? '#4ee88a' : '#2f8f57'}
          strokeWidth={2}
          strokeDasharray="6 4"
        />
        <AnimatedPath
          animatedProps={validPathProps}
          fill={isDark ? 'rgba(78, 232, 138, 0.32)' : 'rgba(47, 143, 87, 0.28)'}
          stroke={isDark ? '#4ee88a' : '#2f8f57'}
          strokeWidth={1.6}
        />
        <AnimatedPath
          animatedProps={skippedPathProps}
          fill="rgba(239, 68, 68, 0.28)"
          stroke="#ef4444"
          strokeWidth={1.6}
        />
      </Svg>

      {badge.visible ? (
        <Animated.View
          style={[
            styles.badge,
            {
              backgroundColor: isDark ? 'rgba(10, 20, 14, 0.92)' : 'rgba(255, 255, 255, 0.95)',
              borderColor: badgeBorderColor,
            },
            badgeStyle,
          ]}
        >
          <Text
            style={[
              styles.badgeText,
              {
                color: badge.tooShort
                  ? isDark
                    ? '#fcd34d'
                    : '#b45309'
                  : badge.validCount === 0
                    ? isDark
                      ? '#fca5a5'
                      : '#b91c1c'
                    : isDark
                      ? '#ecfdf5'
                      : '#0f2a1a',
              },
            ]}
            numberOfLines={1}
          >
            {labelText}
          </Text>
        </Animated.View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    position: 'absolute',
    left: 0,
    top: 0,
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 11,
    paddingVertical: 5,
    maxWidth: 210,
    shadowColor: '#000',
    shadowOpacity: 0.28,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 6,
  },
  badgeText: {
    fontSize: 12,
    fontWeight: '700',
  },
});

export const RowPreviewOverlay = memo(RowPreviewOverlayInner);

