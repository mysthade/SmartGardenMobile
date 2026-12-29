import { memo, useMemo } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Svg, {
  Circle,
  Defs,
  G,
  LinearGradient,
  Path,
  Rect,
  Stop,
} from 'react-native-svg';
import { useQuery } from '@tanstack/react-query';
import { computePxPerMeter, resolveGridCellSizeM } from '@/src/features/zone-editor/lib/geometry';
import { api } from '@/src/lib/api';
import { useI18n } from '@/src/i18n';
import { GridLayer } from './GridLayer';

const MINIMAP_PADDING_DP = 12;
const MIN_MARKER_RADIUS_DP = 7; // Візуальний мінімум 14 dp

type Theme = { name: string; bd: string; mu: string; ac: string };

type Props = {
  zoneId: string;
  /** Максимальна доступна ширина картки (без горизонтальних падінгів). */
  availableWidth: number;
  /** id рослини, підсвіченої зі списку (під час тапу по рядку). */
  highlightedId: string | null;
  onPress: () => void;
  theme: Theme;
};

/**
 * Міні-схема зони в картці (перегляд зі збереженням пропорцій та центруванням).
 * Використовує ту саму геометрію, що й основний редактор.
 */
function ZoneMiniMapInner({ zoneId, availableWidth, highlightedId, onPress, theme }: Props) {
  const { t } = useI18n();
  const layoutQuery = useQuery({
    queryKey: ['bed-layout', zoneId],
    queryFn: () => api.getBedLayout(zoneId),
    enabled: Boolean(zoneId) && availableWidth > 0,
    staleTime: 30_000,
    gcTime: 5 * 60_000,
  });

  const layout = layoutQuery.data;
  const widthM = Number(layout?.zone.width) || 4;
  const heightM = Number(layout?.zone.height) || 2;
  const gridStepM = useMemo(() => resolveGridCellSizeM(widthM, heightM), [widthM, heightM]);

  // Висота слота під міні-схему (від 112 до 176 dp) пропорційно реальному співвідношенню сторін
  const slotHeight = useMemo(() => {
    if (availableWidth <= 0 || widthM <= 0 || heightM <= 0) return 140;
    const aspect = heightM / widthM;
    const computedH = availableWidth * aspect + MINIMAP_PADDING_DP * 2;
    return Math.max(112, Math.min(Math.round(computedH), 176));
  }, [availableWidth, widthM, heightM]);

  // Масштаб через ту саму функцію computePxPerMeter
  const pxPerMeter = useMemo(() => {
    if (availableWidth <= 0 || widthM <= 0 || heightM <= 0) return 1;
    const availW = Math.max(0, availableWidth - MINIMAP_PADDING_DP * 2);
    const availH = Math.max(0, slotHeight - MINIMAP_PADDING_DP * 2);
    return computePxPerMeter({
      stageWidthPx: availW,
      stageHeightPx: availH,
      bedWidthM: widthM,
      bedHeightM: heightM,
      padding: 1.0,
      scale: 1,
    });
  }, [availableWidth, slotHeight, widthM, heightM]);

  const drawW = widthM * pxPerMeter;
  const drawH = heightM * pxPerMeter;
  // Відцентроване розташування зони на міні-карті
  const originX = Math.max(0, (availableWidth - drawW) / 2);
  const originY = Math.max(0, (slotHeight - drawH) / 2);

  const plants = useMemo(
    () => (layout?.plants ?? []).filter((p) => p.positionX != null && p.positionY != null),
    [layout],
  );

  const isDark = theme.name === 'dark';
  const miniRadius = Math.min(10, drawW * 0.04, drawH * 0.04);

  const plantMarkers = useMemo(() => {
    if (plants.length === 0 || drawW <= 0 || drawH <= 0) return [];
    const cols = Math.max(1, Math.min(6, Math.round(drawW / 28)));
    const rows = Math.max(1, Math.min(8, Math.ceil(plants.length / cols), Math.round(drawH / 24) || 1));
    const cellW = drawW / cols;
    const cellH = drawH / rows;
    let unplacedIdx = 0;

    return plants.map((plant) => {
      const rawPlantSize = Number(plant.size) || 0.4;
      const r = Math.max(MIN_MARKER_RADIUS_DP, (rawPlantSize * pxPerMeter) / 2);
      const boundR = Math.min(r, drawW / 2, drawH / 2);
      const posX = Number(plant.positionX);
      const posY = Number(plant.positionY);
      const isPlaced = posX > 0 || posY > 0;

      let rawX: number;
      let rawY: number;
      if (isPlaced) {
        rawX = posX * pxPerMeter;
        rawY = posY * pxPerMeter;
      } else {
        const col = unplacedIdx % cols;
        const row = Math.floor(unplacedIdx / cols) % rows;
        unplacedIdx += 1;
        rawX = (col + 0.5) * cellW;
        rawY = (row + 0.5) * cellH;
      }

      // Центр маркера клампиться з урахуванням радіуса, щоб не обрізався на краях
      const cx = Math.min(Math.max(rawX, boundR), drawW - boundR);
      const cy = Math.min(Math.max(rawY, boundR), drawH - boundR);

      return { id: plant.id, cx, cy, boundR };
    });
  }, [plants, drawW, drawH, pxPerMeter]);

  if (availableWidth <= 0) return null;

  return (
    <Pressable
      onPress={onPress}
      style={[
        styles.wrap,
        {
          width: availableWidth,
          height: slotHeight,
          backgroundColor: isDark ? '#0b1510' : '#edf5ef',
          borderColor: isDark ? '#203629' : '#d2e4d8',
        },
      ]}
    >
      {/* Декоративні ботанічні гілочки з боків за грядкою */}
      <Svg
        width={availableWidth}
        height={slotHeight}
        viewBox="0 0 340 200"
        preserveAspectRatio="xMidYMid slice"
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
      >
        <G opacity={isDark ? 0.14 : 0.1}>
          {/* Ліва гілочка */}
          <Path
            d="M-4,196 C18,150 32,110 40,62"
            stroke={isDark ? '#4ee88a' : '#2f8f57'}
            strokeWidth={1.6}
            fill="none"
          />
          <Path d="M12,162 C-4,152 -2,134 18,140 Z" fill={isDark ? '#38d978' : '#2f8f57'} />
          <Path d="M22,136 C42,126 48,110 26,118 Z" fill={isDark ? '#27a359' : '#2f8f57'} />
          <Path d="M28,112 C10,100 12,84 32,92 Z" fill={isDark ? '#38d978' : '#2f8f57'} />
          <Path d="M34,88 C52,78 56,64 36,72 Z" fill={isDark ? '#27a359' : '#2f8f57'} />
          {/* Права гілочка */}
          <Path
            d="M344,196 C322,150 308,110 300,62"
            stroke={isDark ? '#4ee88a' : '#2f8f57'}
            strokeWidth={1.6}
            fill="none"
          />
          <Path d="M328,162 C344,152 342,134 322,140 Z" fill={isDark ? '#38d978' : '#2f8f57'} />
          <Path d="M318,136 C298,126 292,110 314,118 Z" fill={isDark ? '#27a359' : '#2f8f57'} />
          <Path d="M312,112 C330,100 328,84 308,92 Z" fill={isDark ? '#38d978' : '#2f8f57'} />
          <Path d="M306,88 C288,78 284,64 304,72 Z" fill={isDark ? '#27a359' : '#2f8f57'} />
        </G>
      </Svg>

      {layoutQuery.isLoading ? (
        <View style={styles.center}>
          <ActivityIndicator size="small" color={theme.mu} />
        </View>
      ) : layout ? (
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            left: originX,
            top: originY,
            width: drawW,
            height: drawH,
            borderRadius: miniRadius,
            overflow: 'hidden',
          }}
        >
          <Svg width={drawW} height={drawH} style={StyleSheet.absoluteFill}>
            <Defs>
              <LinearGradient id={`mm-${zoneId}`} x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor={isDark ? '#2e2822' : '#c7a17a'} />
                <Stop offset="1" stopColor={isDark ? '#1f1b16' : '#a97e52'} />
              </LinearGradient>
            </Defs>
            <Rect
              x={0}
              y={0}
              width={drawW}
              height={drawH}
              fill={`url(#mm-${zoneId})`}
            />
            <GridLayer
              widthM={widthM}
              heightM={heightM}
              pxPerMeter={pxPerMeter}
              gridStepM={gridStepM}
              minStepPx={6}
              minorColor={isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.07)'}
              majorColor={isDark ? 'rgba(78,232,138,0.22)' : 'rgba(47,143,87,0.32)'}
              originX={0}
              originY={0}
            />
            <Rect
              x={1}
              y={1}
              width={Math.max(0, drawW - 2)}
              height={Math.max(0, drawH - 2)}
              rx={Math.max(0, miniRadius - 0.5)}
              fill="none"
              stroke={isDark ? 'rgba(255,255,255,0.52)' : 'rgba(62,48,34,0.45)'}
              strokeWidth={1.5}
              strokeDasharray="6 4"
            />
            {plantMarkers.map((marker) => {
              const { id, cx, cy, boundR } = marker;
              const active = highlightedId === id;
              const sproutScale = Math.max(0.65, Math.min(1.45, boundR / 6.5));

              return (
                <G key={id} transform={`translate(${cx}, ${cy})`}>
                  {active ? (
                    <Circle
                      cx={0}
                      cy={0}
                      r={Math.max(9, boundR + 2)}
                      fill={isDark ? 'rgba(78,232,138,0.22)' : 'rgba(47,143,87,0.18)'}
                      stroke={theme.ac}
                      strokeWidth={1.6}
                    />
                  ) : null}
                  <G transform={`scale(${sproutScale})`}>
                    <Path
                      d="M0,5 L0,-1"
                      stroke={isDark ? '#4bb872' : '#2f8f57'}
                      strokeWidth={1.3}
                      strokeLinecap="round"
                    />
                    <Path
                      d="M0,0 C-5,-1 -6,-6 -1,-5 C-0.5,-3 0,-1 0,0 Z"
                      fill={isDark ? '#72e89d' : '#2f8f57'}
                      opacity={isDark ? 0.92 : 0.85}
                    />
                    <Path
                      d="M0,0 C5,-1 6,-6 1,-5 C0.5,-3 0,-1 0,0 Z"
                      fill={isDark ? '#4bb872' : '#257345'}
                      opacity={isDark ? 0.95 : 0.9}
                    />
                  </G>
                </G>
              );
            })}
          </Svg>
        </View>
      ) : (
        <View style={styles.center}>
          <Pressable onPress={onPress} hitSlop={8}>
            <Text style={[styles.fallbackText, { color: theme.mu }]}>
              {t('zoneEditor.minimap.empty')}
            </Text>
          </Pressable>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: {
    borderRadius: 18,
    borderWidth: 1,
    overflow: 'hidden',
    marginVertical: 6,
  },
  center: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fallbackText: { fontSize: 11, fontWeight: '600' },
});

export const ZoneMiniMap = memo(ZoneMiniMapInner, (prev, next) => {
  return (
    prev.zoneId === next.zoneId &&
    Math.round(prev.availableWidth) === Math.round(next.availableWidth) &&
    prev.highlightedId === next.highlightedId &&
    prev.theme.name === next.theme.name &&
    prev.theme.bd === next.theme.bd &&
    prev.theme.ac === next.theme.ac &&
    prev.theme.mu === next.theme.mu
  );
});
