import { useMemo } from 'react';
import { useWindowDimensions, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export interface ResponsiveLayout {
  width: number;
  height: number;
  isCompact: boolean;
  isWide: boolean;
  isTablet: boolean;
  isLandscape: boolean;
  isShortViewport: boolean;
  horizontalPadding: number;
  contentMaxWidth: number | undefined;
  narrowMaxWidth: number | undefined;
  modalMaxWidth: number | undefined;
  metricColumns: 2 | 4;
  cardPadding: number;
  contentContainerStyle: ViewStyle;
  narrowContainerStyle: ViewStyle;
  modalSheetStyle: ViewStyle;
}

export function computeResponsiveLayout(width: number, height: number): ResponsiveLayout {
  const isCompact = width < 360;
  const isWide = width >= 600;
  const isTablet = width >= 768;
  const isLandscape = width > height;
  const isShortViewport = height < 520;

  const horizontalPadding = isCompact ? 12 : isTablet ? 24 : 18;
  const contentMaxWidth = isTablet ? 840 : undefined;
  const narrowMaxWidth = isWide ? 640 : undefined;
  const modalMaxWidth = isWide ? 560 : undefined;
  const metricColumns: 2 | 4 = isTablet ? 4 : 2;
  const cardPadding = isCompact ? 12 : 16;

  const contentContainerStyle: ViewStyle = contentMaxWidth
    ? { width: '100%', maxWidth: contentMaxWidth, alignSelf: 'center' }
    : { width: '100%' };

  const narrowContainerStyle: ViewStyle = narrowMaxWidth
    ? { width: '100%', maxWidth: narrowMaxWidth, alignSelf: 'center' }
    : { width: '100%' };

  const modalSheetStyle: ViewStyle = {
    width: '100%',
    maxWidth: modalMaxWidth,
    alignSelf: 'center',
    maxHeight: '90%',
  };

  return {
    width,
    height,
    isCompact,
    isWide,
    isTablet,
    isLandscape,
    isShortViewport,
    horizontalPadding,
    contentMaxWidth,
    narrowMaxWidth,
    modalMaxWidth,
    metricColumns,
    cardPadding,
    contentContainerStyle,
    narrowContainerStyle,
    modalSheetStyle,
  };
}

export function useResponsiveLayout(): ResponsiveLayout {
  const { width, height } = useWindowDimensions();
  return useMemo(() => computeResponsiveLayout(width, height), [width, height]);
}

/**
 * Computes bottom padding for bottom-sheet modals so interactive controls
 * always sit comfortably above Android 3-button/gesture navigation bars
 * and iOS home indicators.
 */
export function computeModalBottomPadding(
  bottomInset: number,
  extra = 16,
  minPadding = 24,
): number {
  return Math.max(bottomInset + extra, minPadding);
}

export function useModalSafePadding(extra = 16) {
  const insets = useSafeAreaInsets();
  return {
    bottomPadding: computeModalBottomPadding(insets.bottom, extra),
    topPadding: Math.max(insets.top + 8, 16),
    insets,
  };
}

