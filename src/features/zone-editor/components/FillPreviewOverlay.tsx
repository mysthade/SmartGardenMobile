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
import Svg, { Path, Rect } from 'react-native-svg';
import { useI18n } from '@/src/i18n';
import {
  FILL_PREVIEW_DOT_LIMIT,
  buildFillRect,
  computeFillPositions,
  type FillMode,
  type FillRect,
  type FillScheme,
} from '../lib/fill-geometry';
import type { RowPlantObstacle, RowZoneBounds } from '../lib/row-geometry';

const AnimatedRect = Animated.createAnimatedComponent(Rect);
const AnimatedPath = Animated.createAnimatedComponent(Path);

const MIN_PREVIEW_RADIUS_DP = 4.5;

type BadgeState = {
  visible: boolean;
  count: number;
  maskOnly: boolean;
};

type Props = {
  stageWidth: number;
  stageHeight: number;
  originX: number;
  originY: number;
  pxPerMeter: number;
  fillMode: FillMode;
  dragActive: SharedValue<boolean>;
  startPxX: SharedValue<number>;
  startPxY: SharedValue<number>;
  endPxX: SharedValue<number>;
  endPxY: SharedValue<number>;
  committedAreaSV: SharedValue<FillRect | null>;
  existingObstaclesSV: SharedValue<RowPlantObstacle[]>;
  zoneBoundsSV: SharedValue<RowZoneBounds>;
  schemeSV: SharedValue<FillScheme>;
  spacingXCmSV: SharedValue<number>;
  spacingYCmSV: SharedValue<number>;
  rotatedSV: SharedValue<boolean>;
  snapSV: SharedValue<boolean>;
  gridStepMSV: SharedValue<number>;
  cellSizeMSV: SharedValue<number>;
  maxCountSV: SharedValue<number>;
  isDark: boolean;
};

function buildCirclesPath(
  points: { x: number; y: number }[],
  originX: number,
  originY: number,
  pxPerMeter: number,
  r: number,
): string {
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

function FillPreviewOverlayInner({
  stageWidth,
  stageHeight,
  originX,
  originY,
  pxPerMeter,
  fillMode,
  dragActive,
  startPxX,
  startPxY,
  endPxX,
  endPxY,
  committedAreaSV,
  existingObstaclesSV,
  zoneBoundsSV,
  schemeSV,
  spacingXCmSV,
  spacingYCmSV,
  rotatedSV,
  snapSV,
  gridStepMSV,
  cellSizeMSV,
  maxCountSV,
  isDark,
}: Props) {
  const { t } = useI18n();
  const [badge, setBadge] = useState<BadgeState>({
    visible: false,
    count: 0,
    maskOnly: false,
  });

  const preview = useDerivedValue(() => {
    const bounds = zoneBoundsSV.value;
    if (pxPerMeter <= 0 || bounds.widthM <= 0 || bounds.heightM <= 0) {
      return {
        visible: false,
        rectX: 0,
        rectY: 0,
        rectW: 0,
        rectH: 0,
        validPath: '',
        skippedPath: '',
        count: 0,
        maskOnly: false,
        showBadge: false,
        badgeX: 0,
        badgeY: 0,
      };
    }

    let area: FillRect | null = null;
    if (fillMode === 'area') {
      if (dragActive.value) {
        const a = {
          x: (startPxX.value - originX) / pxPerMeter,
          y: (startPxY.value - originY) / pxPerMeter,
        };
        const b = {
          x: (endPxX.value - originX) / pxPerMeter,
          y: (endPxY.value - originY) / pxPerMeter,
        };
        area = buildFillRect(a, b, bounds.widthM, bounds.heightM);
      } else {
        area = committedAreaSV.value;
      }
      if (!area) {
        return {
          visible: false,
          rectX: 0,
          rectY: 0,
          rectW: 0,
          rectH: 0,
          validPath: '',
          skippedPath: '',
          count: 0,
          maskOnly: false,
          showBadge: false,
          badgeX: 0,
          badgeY: 0,
        };
      }
    }

    const result = computeFillPositions({
      zoneBounds: bounds,
      area,
      scheme: schemeSV.value,
      spacingXCm: spacingXCmSV.value,
      spacingYCm: spacingYCmSV.value,
      rotated: rotatedSV.value,
      existingPlants: existingObstaclesSV.value,
      snap: snapSV.value,
      gridStepM: gridStepMSV.value,
      cellSizeM: cellSizeMSV.value,
      maxCount: maxCountSV.value,
    });

    const targetRect: FillRect = area ?? {
      minX: 0,
      minY: 0,
      maxX: bounds.widthM,
      maxY: bounds.heightM,
    };

    const rectX = originX + targetRect.minX * pxPerMeter;
    const rectY = originY + targetRect.minY * pxPerMeter;
    const rectW = Math.max(0, (targetRect.maxX - targetRect.minX) * pxPerMeter);
    const rectH = Math.max(0, (targetRect.maxY - targetRect.minY) * pxPerMeter);

    const totalDots = result.positions.length + result.skipped.length;
    const maskOnly = totalDots > FILL_PREVIEW_DOT_LIMIT;
    const rDp = Math.max(MIN_PREVIEW_RADIUS_DP, (result.plantSizeM * pxPerMeter) / 2);

    const validPath = maskOnly
      ? ''
      : buildCirclesPath(result.positions, originX, originY, pxPerMeter, rDp);
    const skippedPath = maskOnly
      ? ''
      : buildCirclesPath(result.skipped, originX, originY, pxPerMeter, rDp);

    const rawBadgeX = dragActive.value ? endPxX.value - 64 : rectX + rectW / 2 - 58;
    const maxBadgeX = Math.max(10, stageWidth - 150);
    const badgeX = Math.min(Math.max(10, rawBadgeX), maxBadgeX);
    const anchorY = dragActive.value ? endPxY.value : rectY;
    const badgeY = anchorY > 64 ? anchorY - 46 : Math.min(stageHeight - 36, rectY + 12);

    return {
      visible: true,
      rectX,
      rectY,
      rectW,
      rectH,
      validPath,
      skippedPath,
      count: result.positions.length,
      maskOnly,
      showBadge: fillMode === 'area' && dragActive.value,
      badgeX,
      badgeY,
    };
  }, [fillMode, originX, originY, pxPerMeter, stageWidth, stageHeight]);

  const updateBadge = useCallback((next: BadgeState) => {
    setBadge((prev) => {
      if (
        prev.visible === next.visible &&
        prev.count === next.count &&
        prev.maskOnly === next.maskOnly
      ) {
        return prev;
      }
      return next;
    });
  }, []);

  useAnimatedReaction(
    () => {
      const p = preview.value;
      return `${p.showBadge ? 1 : 0}|${p.count}|${p.maskOnly ? 1 : 0}`;
    },
    (key, prevKey) => {
      if (key === prevKey) {
        return;
      }
      const p = preview.value;
      runOnJS(updateBadge)({
        visible: p.showBadge,
        count: p.count,
        maskOnly: p.maskOnly,
      });
    },
  );

  const rectProps = useAnimatedProps(() => ({
    x: preview.value.rectX,
    y: preview.value.rectY,
    width: preview.value.rectW,
    height: preview.value.rectH,
    opacity: preview.value.visible ? 1 : 0,
  }));

  const validPathProps = useAnimatedProps(() => ({
    d: preview.value.validPath,
  }));

  const skippedPathProps = useAnimatedProps(() => ({
    d: preview.value.skippedPath,
  }));

  const badgeStyle = useAnimatedStyle(() => ({
    opacity: preview.value.showBadge ? 1 : 0,
    transform: [
      { translateX: preview.value.badgeX },
      { translateY: preview.value.badgeY },
    ],
  }));

  const badgeText = badge.maskOnly
    ? t('zoneEditor.fillTool.previewMaskOnly', { count: badge.count })
    : t('zoneEditor.fillTool.previewBadge', { count: badge.count });

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Svg width={stageWidth} height={stageHeight} style={StyleSheet.absoluteFill}>
        <AnimatedRect
          animatedProps={rectProps}
          fill={isDark ? 'rgba(78, 232, 138, 0.14)' : 'rgba(47, 143, 87, 0.12)'}
          stroke={isDark ? '#4ee88a' : '#2f8f57'}
          strokeWidth={1.8}
          strokeDasharray="6 4"
          rx={6}
        />
        <AnimatedPath
          animatedProps={validPathProps}
          fill={isDark ? 'rgba(78, 232, 138, 0.34)' : 'rgba(47, 143, 87, 0.28)'}
          stroke={isDark ? '#4ee88a' : '#2f8f57'}
          strokeWidth={1.4}
        />
        <AnimatedPath
          animatedProps={skippedPathProps}
          fill="rgba(239, 68, 68, 0.26)"
          stroke="#ef4444"
          strokeWidth={1.4}
        />
      </Svg>

      {badge.visible ? (
        <Animated.View
          style={[
            styles.badge,
            {
              backgroundColor: isDark ? 'rgba(10, 20, 14, 0.92)' : 'rgba(255, 255, 255, 0.95)',
              borderColor: isDark ? 'rgba(78,232,138,0.58)' : '#2f8f57',
            },
            badgeStyle,
          ]}
        >
          <Text style={[styles.badgeText, { color: isDark ? '#ecfdf5' : '#0f2a1a' }]} numberOfLines={1}>
            {badgeText}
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
    paddingHorizontal: 10,
    paddingVertical: 4,
    maxWidth: 190,
    shadowColor: '#000',
    shadowOpacity: 0.28,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 6,
  },
  badgeText: {
    fontSize: 11.5,
    fontWeight: '700',
  },
});

export const FillPreviewOverlay = memo(FillPreviewOverlayInner);

