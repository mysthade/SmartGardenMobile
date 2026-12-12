import React from 'react';
import {
  AnalyticsSkeleton,
  AppLoadingSkeleton,
  FeedCardsSkeleton,
  GardenCardsSkeleton,
  GardenChipsSkeleton,
  SkeletonBox,
  SkeletonPulseProvider,
  TasksListSkeleton,
  ZonesListSkeleton,
  getSkeletonPalette,
  isQueryWaiting,
} from '@/src/components/skeleton';
import { WeatherSkeleton } from '@/src/features/weather/components/WeatherSkeleton';
import { darkTheme, lightTheme } from '@/src/theme/tokens';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const { renderToStaticMarkup } = require('react-dom/server') as {
  renderToStaticMarkup: (element: React.ReactElement) => string;
};

let currentTheme = lightTheme;

jest.mock('@/src/theme/theme-context', () => ({
  useTheme: () => ({
    theme: currentTheme,
    toggleTheme: jest.fn(),
  }),
}));

describe('Скелетони завантаження (Skeleton Components)', () => {
  beforeEach(() => {
    currentTheme = lightTheme;
  });

  describe('isQueryWaiting', () => {
    it('повертає true при початковому завантаженні (isLoading)', () => {
      expect(
        isQueryWaiting({
          isLoading: true,
          isPending: true,
          fetchStatus: 'fetching',
          data: undefined,
        }),
      ).toBe(true);
    });

    it('повертає true, коли запит на офлайн-паузі без кешованих даних', () => {
      expect(
        isQueryWaiting({
          isLoading: false,
          isPending: true,
          fetchStatus: 'paused',
          data: undefined,
        }),
      ).toBe(true);
    });

    it('повертає false, коли запит на паузі, але є кешовані дані', () => {
      expect(
        isQueryWaiting({
          isLoading: false,
          isPending: false,
          fetchStatus: 'paused',
          data: { data: [] },
        }),
      ).toBe(false);
    });

    it('повертає false для вимкненого запиту (fetchStatus: idle)', () => {
      expect(
        isQueryWaiting({
          isLoading: false,
          isPending: true,
          fetchStatus: 'idle',
          data: undefined,
        }),
      ).toBe(false);
    });

    it('повертає false після завершення запиту навіть з порожнім масивом', () => {
      expect(
        isQueryWaiting({
          isLoading: false,
          isPending: false,
          fetchStatus: 'idle',
          data: [],
        }),
      ).toBe(false);
    });
  });

  describe('getSkeletonPalette', () => {
    it('повертає окремі валідні hex-токени для світлої та темної теми', () => {
      const light = getSkeletonPalette(lightTheme);
      const dark = getSkeletonPalette(darkTheme);

      expect(light.base).not.toBe(dark.base);
      expect(light.subtle).not.toBe(dark.subtle);
      expect(light.accent).not.toBe(dark.accent);
      expect(light.heroBg).not.toBe(dark.heroBg);
      expect(light.base).toMatch(/^#[0-9a-f]{6}$/i);
      expect(dark.base).toMatch(/^#[0-9a-f]{6}$/i);
    });
  });

  describe('AppLoadingSkeleton', () => {
    it('рендериться з нижньою панеллю вкладок за замовчуванням у світлій та темній темі', () => {
      const lightMarkup = renderToStaticMarkup(React.createElement(AppLoadingSkeleton));
      expect(lightMarkup).toContain('app-loading-skeleton');
      expect(lightMarkup).toContain('app-skeleton-tabbar');
      expect(lightMarkup).toContain('AnimatedView');

      currentTheme = darkTheme;
      const darkMarkup = renderToStaticMarkup(React.createElement(AppLoadingSkeleton));
      expect(darkMarkup).toContain('app-loading-skeleton');
      expect(darkMarkup).toContain('app-skeleton-tabbar');
      expect(darkMarkup).toContain('AnimatedView');
    });

    it('приховує нижню панель вкладок, коли showTabBar={false}', () => {
      const markup = renderToStaticMarkup(
        React.createElement(AppLoadingSkeleton, {
          showTabBar: false,
          testID: 'custom-skeleton',
        }),
      );
      expect(markup).toContain('custom-skeleton');
      expect(markup).not.toContain('app-skeleton-tabbar');
    });
  });

  describe('SkeletonBox', () => {
    it('коректно рендериться як самостійно, так і всередині SkeletonPulseProvider', () => {
      const standalone = renderToStaticMarkup(
        React.createElement(SkeletonBox, { width: 120, height: 24, testID: 'standalone-box' }),
      );
      expect(standalone).toContain('standalone-box');
      expect(standalone).toContain('AnimatedView');

      const wrapped = renderToStaticMarkup(
        React.createElement(SkeletonPulseProvider, {
          animated: true,
          children: React.createElement(SkeletonBox, {
            width: 120,
            height: 24,
            testID: 'wrapped-box',
          }),
        }),
      );
      expect(wrapped).toContain('wrapped-box');
      expect(wrapped).toContain('AnimatedView');
    });
  });

  describe('Screen & Feature Skeletons', () => {
    it('рендерить усі екранні скелетони у світлій та темній темах', () => {
      const components = [
        React.createElement(GardenCardsSkeleton, { count: 2 }),
        React.createElement(GardenChipsSkeleton, { count: 3 }),
        React.createElement(ZonesListSkeleton, { count: 2 }),
        React.createElement(TasksListSkeleton, { count: 3 }),
        React.createElement(FeedCardsSkeleton, { count: 3 }),
        React.createElement(AnalyticsSkeleton),
        React.createElement(WeatherSkeleton),
      ];

      for (const theme of [lightTheme, darkTheme]) {
        currentTheme = theme;
        for (const el of components) {
          const markup = renderToStaticMarkup(el);
          expect(markup).toContain('AnimatedView');
        }
      }
    });
  });
});

