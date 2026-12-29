import { memo, useCallback, useEffect, useMemo, useState } from 'react';
import { StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import { GestureDetector } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import Svg, { Defs, G, Line, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import {
  clampCanvasOffset,
  computePxPerMeter,
  MAX_CANVAS_SCALE,
  MIN_CANVAS_SCALE,
} from '@/src/features/zone-editor/lib/geometry';
import { GridLayer } from './GridLayer';
import { PlantMarker } from './PlantMarker';
import {
  useCanvasGestures,
  type PanBounds,
  type PinchBounds,
} from '../hooks/use-canvas-gestures';
import { useZoneEditorStore } from '../store';

const CANVAS_PADDING_DP = 16;
const MIN_MARKER_RADIUS_DP = 7; // Візуальний мінімум 14 dp

type CanvasTheme = { bd: string; mu: string; ac: string; glow?: string; name: string; pn?: string };

type BedSvgLayerProps = {
  zoneW: number;
  zoneH: number;
  bedRadius: number;
  widthM: number;
  heightM: number;
  pxPerMeter: number;
  showGrid: boolean;
  gridStepM: number;
  fillColor: string;
  fillEnd: string;
  borderColor: string;
  minorGrid: string;
  majorGrid: string;
  accentColor: string;
  guideX: number | null;
  guideY: number | null;
};

const BedSvgLayer = memo(function BedSvgLayer({
  zoneW,
  zoneH,
  bedRadius,
  widthM,
  heightM,
  pxPerMeter,
  showGrid,
  gridStepM,
  fillColor,
  fillEnd,
  borderColor,
  minorGrid,
  majorGrid,
  accentColor,
  guideX,
  guideY,
}: BedSvgLayerProps) {
  return (
    <Svg width={zoneW} height={zoneH} style={StyleSheet.absoluteFill}>
      <Defs>
        <LinearGradient id="zoneGrad" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={fillColor} />
          <Stop offset="1" stopColor={fillEnd} />
        </LinearGradient>
      </Defs>
      <Rect
        x={0}
        y={0}
        width={zoneW}
        height={zoneH}
        fill="url(#zoneGrad)"
      />
      {showGrid ? (
        <GridLayer
          widthM={widthM}
          heightM={heightM}
          pxPerMeter={pxPerMeter}
          gridStepM={gridStepM}
          minorColor={minorGrid}
          majorColor={majorGrid}
          originX={0}
          originY={0}
        />
      ) : null}
      {guideX !== null && guideY !== null ? (
        <>
          <Line
            x1={guideX}
            y1={0}
            x2={guideX}
            y2={zoneH}
            stroke={accentColor}
            strokeWidth={1}
            strokeDasharray="5 4"
          />
          <Line
            x1={0}
            y1={guideY}
            x2={zoneW}
            y2={guideY}
            stroke={accentColor}
            strokeWidth={1}
            strokeDasharray="5 4"
          />
        </>
      ) : null}
      <Rect
        x={1}
        y={1}
        width={Math.max(0, zoneW - 2)}
        height={Math.max(0, zoneH - 2)}
        rx={Math.max(0, bedRadius - 1)}
        fill="none"
        stroke={borderColor}
        strokeWidth={2}
        strokeDasharray="8 5"
      />
    </Svg>
  );
});

export function ZoneCanvas({ theme }: { theme: CanvasTheme }) {
  const [size, setSize] = useState({ width: 0, height: 0 });
  const isDraggingSV = useSharedValue(false);
  const panTranslateX = useSharedValue(0);
  const panTranslateY = useSharedValue(0);
  const pinchScale = useSharedValue(1);
  const panBoundsSV = useSharedValue<PanBounds>({ minX: 0, maxX: 0, minY: 0, maxY: 0 });
  const pinchBoundsSV = useSharedValue<PinchBounds>({ min: MIN_CANVAS_SCALE, max: MAX_CANVAS_SCALE });

  const zone = useZoneEditorStore((s) => s.zone);
  const plantsMap = useZoneEditorStore((s) => s.plants);
  const selectedId = useZoneEditorStore((s) => s.selectedId);
  const view = useZoneEditorStore((s) => s.view);
  const showGrid = useZoneEditorStore((s) => s.showGrid);
  const gridStepM = useZoneEditorStore((s) => s.gridStepM);
  const select = useZoneEditorStore((s) => s.select);
  const setView = useZoneEditorStore((s) => s.setView);
  const setDragging = useZoneEditorStore((s) => s.setDragging);
  const commitPlantPosition = useZoneEditorStore((s) => s.commitPlantPosition);

  const plants = useMemo(() => Object.values(plantsMap).filter((p) => !p.deleted), [plantsMap]);

  const onLayout = useCallback((e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    setSize((prev) =>
      Math.abs(prev.width - width) < 0.5 && Math.abs(prev.height - height) < 0.5
        ? prev
        : { width, height },
    );
  }, []);

  const safeZoneWidthM = Math.max(0.1, Number(zone.widthM) || 4);
  const safeZoneHeightM = Math.max(0.1, Number(zone.heightM) || 2);

  // Вписування зони в доступну область екрана (fit-to-screen, відступ 16 dp, збереження пропорцій)
  const basePx = useMemo(() => {
    const availableW = Math.max(0, size.width - CANVAS_PADDING_DP * 2);
    const availableH = Math.max(0, size.height - CANVAS_PADDING_DP * 2);
    return computePxPerMeter({
      stageWidthPx: availableW,
      stageHeightPx: availableH,
      bedWidthM: safeZoneWidthM,
      bedHeightM: safeZoneHeightM,
      padding: 1.0,
      scale: 1,
    });
  }, [size.width, size.height, safeZoneWidthM, safeZoneHeightM]);

  const safeBasePx = Number.isFinite(basePx) && basePx > 0 ? basePx : 1;
  const safeScale =
    Number.isFinite(view.scale) && view.scale > 0
      ? Math.min(MAX_CANVAS_SCALE, Math.max(MIN_CANVAS_SCALE, view.scale))
      : MIN_CANVAS_SCALE;
  const pxPerMeter = safeBasePx * safeScale;
  const zoneW = safeZoneWidthM * pxPerMeter;
  const zoneH = safeZoneHeightM * pxPerMeter;
  const bedRadius = Math.min(16, zoneW * 0.04, zoneH * 0.04);

  // Клампимо позицію грядки, щоб вона ніколи не виходила за лінії рамки полотна
  const clamped = useMemo(
    () =>
      clampCanvasOffset({
        offsetX: view.offsetX,
        offsetY: view.offsetY,
        stageW: size.width,
        stageH: size.height,
        zoneW,
        zoneH,
        padding: CANVAS_PADDING_DP,
      }),
    [view.offsetX, view.offsetY, size.width, size.height, zoneW, zoneH],
  );

  // Синхронізуємо живі межі pan/pinch для UI-потоку
  useEffect(() => {
    panBoundsSV.value = {
      minX: -clamped.maxOffsetX - clamped.offsetX,
      maxX: clamped.maxOffsetX - clamped.offsetX,
      minY: -clamped.maxOffsetY - clamped.offsetY,
      maxY: clamped.maxOffsetY - clamped.offsetY,
    };
    pinchBoundsSV.value = {
      min: MIN_CANVAS_SCALE / safeScale,
      max: MAX_CANVAS_SCALE / safeScale,
    };
  }, [clamped.maxOffsetX, clamped.maxOffsetY, clamped.offsetX, clamped.offsetY, safeScale, panBoundsSV, pinchBoundsSV]);

  // Повертаємо зсув/масштаб у допустимі межі після зуму кнопками або зміни розміру екрана
  useEffect(() => {
    if (size.width <= 0 || size.height <= 0) {
      return;
    }
    const driftedX = Math.abs(view.offsetX - clamped.offsetX) > 0.5;
    const driftedY = Math.abs(view.offsetY - clamped.offsetY) > 0.5;
    const driftedScale = Math.abs(view.scale - safeScale) > 0.001;
    if (driftedX || driftedY || driftedScale) {
      setView({ scale: safeScale, offsetX: clamped.offsetX, offsetY: clamped.offsetY });
    }
  }, [size.width, size.height, view.offsetX, view.offsetY, view.scale, clamped.offsetX, clamped.offsetY, safeScale, setView]);

  // Центрування зони на полотні з урахуванням клампленого зміщення
  const originX = (size.width - zoneW) / 2 + clamped.offsetX;
  const originY = (size.height - zoneH) / 2 + clamped.offsetY;

  const onPanEnd = useCallback(
    (dx: number, dy: number) => {
      const v = useZoneEditorStore.getState().view;
      const curScale = Math.min(MAX_CANVAS_SCALE, Math.max(MIN_CANVAS_SCALE, Number.isFinite(v.scale) ? v.scale : 1));
      const curZoneW = safeZoneWidthM * safeBasePx * curScale;
      const curZoneH = safeZoneHeightM * safeBasePx * curScale;
      const next = clampCanvasOffset({
        offsetX: v.offsetX + dx,
        offsetY: v.offsetY + dy,
        stageW: size.width,
        stageH: size.height,
        zoneW: curZoneW,
        zoneH: curZoneH,
        padding: CANVAS_PADDING_DP,
      });
      setView({ offsetX: next.offsetX, offsetY: next.offsetY });
    },
    [safeBasePx, safeZoneWidthM, safeZoneHeightM, setView, size.height, size.width],
  );

  const onZoomEnd = useCallback(
    (rawFactor: number) => {
      const v = useZoneEditorStore.getState().view;
      const current = Number.isFinite(v.scale) && v.scale > 0 ? v.scale : 1;
      if (!Number.isFinite(rawFactor) || rawFactor <= 0) {
        return;
      }
      const targetScale = Math.min(MAX_CANVAS_SCALE, Math.max(MIN_CANVAS_SCALE, current * rawFactor));
      const ratio = targetScale / current;
      if (Math.abs(ratio - 1) <= 0.001) {
        return;
      }
      const nextZoneW = safeZoneWidthM * safeBasePx * targetScale;
      const nextZoneH = safeZoneHeightM * safeBasePx * targetScale;
      const next = clampCanvasOffset({
        offsetX: v.offsetX * ratio,
        offsetY: v.offsetY * ratio,
        stageW: size.width,
        stageH: size.height,
        zoneW: nextZoneW,
        zoneH: nextZoneH,
        padding: CANVAS_PADDING_DP,
      });
      setView({ scale: targetScale, offsetX: next.offsetX, offsetY: next.offsetY });
    },
    [safeBasePx, safeZoneWidthM, safeZoneHeightM, setView, size.height, size.width],
  );

  const onTapBackground = useCallback(() => select(null), [select]);

  const canvasGesture = useCanvasGestures({
    onZoomEnd,
    onPanEnd,
    onTapBackground,
    isDragging: isDraggingSV,
    panBounds: panBoundsSV,
    pinchBounds: pinchBoundsSV,
    panTranslateX,
    panTranslateY,
    pinchScale,
  });

  const canvasAnimatedStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: panTranslateX.value },
      { translateY: panTranslateY.value },
      { scale: pinchScale.value },
    ],
  }));

  const onDragEnd = useCallback(
    (id: string, xM: number, yM: number) => {
      setDragging(false);
      commitPlantPosition(id, xM, yM);
    },
    [commitPlantPosition, setDragging],
  );
  const onDragStart = useCallback(() => setDragging(true), [setDragging]);
  const onSelect = useCallback((id: string) => select(id), [select]);

  const isDark = theme.name === 'dark';
  const glowColor = theme.glow ?? theme.ac;
  const fillColor = isDark ? '#2e2720' : '#c7a17a';
  const fillEnd = isDark ? '#1e1915' : '#a97e52';
  const minorGrid = isDark ? 'rgba(255,255,255,0.09)' : 'rgba(0,0,0,0.08)';
  const majorGrid = isDark ? 'rgba(255,255,255,0.20)' : 'rgba(47,143,87,0.42)';
  const borderColor = isDark ? '#4ee88a' : '#2f8f57';
  const canvasBg = isDark ? '#09140e' : '#edf5ef';
  const canvasBorder = isDark ? '#1f3629' : '#d2e4d8';

  const selectedGuides = useMemo(() => {
    const selectedPlant = selectedId ? (plantsMap[selectedId] ?? null) : null;
    if (
      !selectedPlant ||
      selectedPlant.deleted ||
      !Number.isFinite(selectedPlant.positionX) ||
      !Number.isFinite(selectedPlant.positionY)
    ) {
      return { guideX: null, guideY: null };
    }
    const selSize = Number.isFinite(selectedPlant.size) && selectedPlant.size > 0 ? selectedPlant.size : 0.4;
    const physRadius = (selSize * pxPerMeter) / 2;
    const radius = Math.max(physRadius, MIN_MARKER_RADIUS_DP);
    const boundR = Math.min(radius, zoneW / 2, zoneH / 2);
    const guideX = Math.min(
      Math.max(selectedPlant.positionX * pxPerMeter, boundR),
      zoneW - boundR,
    );
    const guideY = Math.min(
      Math.max(selectedPlant.positionY * pxPerMeter, boundR),
      zoneH - boundR,
    );
    return { guideX, guideY };
  }, [selectedId, plantsMap, pxPerMeter, zoneW, zoneH]);

  return (
    <GestureDetector gesture={canvasGesture}>
      <View
        style={[styles.canvasWrap, { borderColor: canvasBorder, backgroundColor: canvasBg }]}
        onLayout={onLayout}
      >
        {/* Делікатний ботанічний фон по боках рамки полотна */}
        {size.width > 0 && size.height > 0 ? (
          <Svg
            width={size.width}
            height={size.height}
            viewBox="0 0 360 460"
            preserveAspectRatio="xMidYMid slice"
            style={StyleSheet.absoluteFill}
            pointerEvents="none"
          >
            <G opacity={isDark ? 0.22 : 0.11}>
              {/* Ліве листя */}
              <Path d="M-8,120 C24,96 42,68 48,30" stroke={isDark ? '#38d978' : '#2f8f57'} strokeWidth={1.8} fill="none" />
              <Path d="M8,88 C-14,72 -10,48 16,60 Z" fill={isDark ? '#27a359' : '#2f8f57'} />
              <Path d="M22,64 C44,50 48,30 22,40 Z" fill={isDark ? '#38d978' : '#2f8f57'} />
              <Path d="M-10,330 C26,294 38,258 46,214" stroke={isDark ? '#38d978' : '#2f8f57'} strokeWidth={1.8} fill="none" />
              <Path d="M10,294 C-12,276 -8,252 18,266 Z" fill={isDark ? '#1f7b44' : '#2f8f57'} />
              <Path d="M22,262 C46,248 52,226 24,238 Z" fill={isDark ? '#38d978' : '#2f8f57'} />
              <Path d="M-4,442 C24,412 40,382 52,344" stroke={isDark ? '#27a359' : '#2f8f57'} strokeWidth={1.6} fill="none" />
              <Path d="M14,410 C-8,392 -2,370 22,384 Z" fill={isDark ? '#38d978' : '#2f8f57'} />
              {/* Праве листя */}
              <Path d="M368,140 C338,112 324,80 318,40" stroke={isDark ? '#38d978' : '#2f8f57'} strokeWidth={1.8} fill="none" />
              <Path d="M350,104 C372,88 368,64 342,76 Z" fill={isDark ? '#27a359' : '#2f8f57'} />
              <Path d="M336,78 C312,64 308,42 336,54 Z" fill={isDark ? '#38d978' : '#2f8f57'} />
              <Path d="M368,360 C336,326 322,290 314,248" stroke={isDark ? '#38d978' : '#2f8f57'} strokeWidth={1.8} fill="none" />
              <Path d="M348,322 C372,306 368,282 340,294 Z" fill={isDark ? '#1f7b44' : '#2f8f57'} />
              <Path d="M334,292 C310,278 304,256 334,268 Z" fill={isDark ? '#38d978' : '#2f8f57'} />
              <Path d="M362,452 C336,422 322,394 314,360" stroke={isDark ? '#27a359' : '#2f8f57'} strokeWidth={1.6} fill="none" />
              <Path d="M344,424 C368,406 362,384 338,396 Z" fill={isDark ? '#38d978' : '#2f8f57'} />
            </G>
          </Svg>
        ) : null}

        {size.width > 0 && size.height > 0 ? (
          <Animated.View style={[StyleSheet.absoluteFill, canvasAnimatedStyle]}>
            <View
              pointerEvents="none"
              style={{
                position: 'absolute',
                left: originX,
                top: originY,
                width: zoneW,
                height: zoneH,
                borderRadius: bedRadius,
                overflow: 'hidden',
              }}
            >
              <BedSvgLayer
                zoneW={zoneW}
                zoneH={zoneH}
                bedRadius={bedRadius}
                widthM={safeZoneWidthM}
                heightM={safeZoneHeightM}
                pxPerMeter={pxPerMeter}
                showGrid={showGrid}
                gridStepM={gridStepM}
                fillColor={fillColor}
                fillEnd={fillEnd}
                borderColor={borderColor}
                minorGrid={minorGrid}
                majorGrid={majorGrid}
                accentColor={glowColor}
                guideX={selectedGuides.guideX}
                guideY={selectedGuides.guideY}
              />
            </View>

            {plants.map((plant) => {
              const plantSize = Number.isFinite(plant.size) && plant.size > 0 ? plant.size : 0.4;
              const physRadius = (plantSize * pxPerMeter) / 2;
              const radius = Math.max(physRadius, MIN_MARKER_RADIUS_DP);
              const boundR = Math.min(radius, zoneW / 2, zoneH / 2);
              const pX = Number.isFinite(plant.positionX) ? plant.positionX : safeZoneWidthM / 2;
              const pY = Number.isFinite(plant.positionY) ? plant.positionY : safeZoneHeightM / 2;
              const minX = originX + boundR;
              const maxX = originX + zoneW - boundR;
              const minY = originY + boundR;
              const maxY = originY + zoneH - boundR;
              const clampedX = Math.min(Math.max(originX + pX * pxPerMeter, minX), maxX);
              const clampedY = Math.min(Math.max(originY + pY * pxPerMeter, minY), maxY);
              const selected = selectedId === plant.id;
              const labelAbove = originY + zoneH - clampedY < boundR + 18;

              return (
                <PlantMarker
                  key={plant.id}
                  plant={plant}
                  x={clampedX}
                  y={clampedY}
                  radius={radius}
                  selected={selected}
                  pxPerMeter={pxPerMeter}
                  strokeColor={selected ? glowColor : '#4bb872'}
                  fillColor="#ffffff"
                  inkColor={isDark ? '#f0f7f2' : '#1c2418'}
                  isDark={isDark}
                  showLabel={plants.length > 40 && safeScale < 1.5 ? selected : true}
                  labelAbove={labelAbove}
                  minDx={minX - clampedX}
                  maxDx={maxX - clampedX}
                  minDy={minY - clampedY}
                  maxDy={maxY - clampedY}
                  onSelect={onSelect}
                  onDragEnd={onDragEnd}
                  onDragStart={onDragStart}
                  isDraggingCanvas={isDraggingSV}
                />
              );
            })}
          </Animated.View>
        ) : null}
      </View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  canvasWrap: {
    flex: 1,
    borderRadius: 22,
    borderWidth: 1,
    overflow: 'hidden',
  },
});
