import React from 'react';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const { renderToStaticMarkup } = require('react-dom/server') as {
  renderToStaticMarkup: (element: React.ReactElement) => string;
};

import type { AnalyticsSummaryDto } from '@smart-garden/types';
import LoginScreen from '@/app/login';
import {
  LanguageSegmentControl,
  LanguageTogglePill,
} from '@/src/components/LanguageSwitcher';
import { OfflineScreen } from '@/src/components/OfflineScreen';
import { QueryErrorCard } from '@/src/components/QueryErrorCard';
import { getPasswordStrength } from '@/src/components/auth/password-strength';
import {
  buildProductivityInsights,
  computeCareBreakdown,
} from '@/src/features/analytics/lib/analytics-metrics';
import {
  getQualityLabel,
  getUnitShortLabel,
} from '@/src/features/harvests/lib/harvest-defaults';
import { getPlanObjectPresetLabel } from '@/src/features/planner/utils/planner-i18n';
import { getStatusMeta } from '@/src/features/plants/lib/plant-helpers';
import { generateAgroTips } from '@/src/features/weather/lib/weather-agro-tips';
import { getWeatherCodeInfo } from '@/src/features/weather/lib/weather-codes';
import {
  formatDayLabel,
  formatWindSpeed,
} from '@/src/features/weather/lib/weather-units';
import type {
  CurrentWeather,
  DailyForecastItem,
  HourlyForecastItem,
} from '@/src/features/weather/types';
import {
  I18nProvider,
  getCurrentLanguage,
  getIntlLocale,
  localizeValidationMessage,
  setCurrentLanguage,
  translate,
  translations,
} from '@/src/i18n';
import { formatApiError } from '@/src/lib/api-errors';
import { zoneTypeLabel } from '@/src/lib/zone-labels';
import { lightTheme } from '@/src/theme/tokens';

jest.mock('@/src/theme/theme-context', () => ({
  useTheme: () => ({
    theme: lightTheme,
    toggleTheme: jest.fn(),
  }),
}));

jest.mock('@/src/features/auth/auth-context', () => ({
  useAuth: () => ({
    status: 'anonymous',
    user: null,
    login: jest.fn().mockResolvedValue(undefined),
    register: jest.fn().mockResolvedValue('Check email'),
    logout: jest.fn().mockResolvedValue(undefined),
    setUser: jest.fn(),
  }),
}));

function extractPlaceholders(value: string): string[] {
  const matches = value.match(/\{\{[a-zA-Z0-9_]+\}\}/g) ?? [];
  return [...new Set(matches)].sort();
}

describe('i18n localization system', () => {
  afterEach(() => {
    setCurrentLanguage('uk');
  });

  describe('dictionary parity & integrity', () => {
    it('uk and en dictionaries have identical sorted keys', () => {
      const ukKeys = Object.keys(translations.uk).sort();
      const enKeys = Object.keys(translations.en).sort();
      expect(enKeys).toEqual(ukKeys);
      expect(ukKeys.length).toBeGreaterThan(200);
    });

    it('every value in uk and en is a non-empty trimmed string', () => {
      for (const lang of ['uk', 'en'] as const) {
        for (const [key, val] of Object.entries(translations[lang])) {
          expect(typeof val).toBe('string');
          expect(val.trim().length).toBeGreaterThan(0);
          if (val.trim().length === 0) {
            throw new Error(`Empty value for ${lang}:${key}`);
          }
        }
      }
    });

    it('interpolation {{param}} placeholders match between uk and en for every key', () => {
      for (const key of Object.keys(translations.uk) as Array<keyof typeof translations.uk>) {
        const ukVars = extractPlaceholders(translations.uk[key]);
        const enVars = extractPlaceholders(translations.en[key]);
        expect({ key, vars: enVars }).toEqual({ key, vars: ukVars });
      }
    });
  });

  describe('core helpers', () => {
    it('interpolates parameters and respects language switches', () => {
      expect(getCurrentLanguage()).toBe('uk');
      expect(getIntlLocale()).toBe('uk-UA');
      expect(getIntlLocale('en')).toBe('en-US');

      const ukStr = translate('planner.props.multiTitle', { count: 4 }, 'uk');
      const enStr = translate('planner.props.multiTitle', { count: 4 }, 'en');
      expect(ukStr).toContain('4');
      expect(enStr).toContain('4');
      expect(ukStr).not.toEqual(enStr);

      setCurrentLanguage('en');
      expect(getCurrentLanguage()).toBe('en');
      expect(getIntlLocale()).toBe('en-US');
      expect(translate('common.save')).toBe('Save');

      setCurrentLanguage('uk');
      expect(translate('common.save')).toBe('Зберегти');
    });

    it('localizes Zod validation messages in uk and en', () => {
      setCurrentLanguage('uk');
      expect(
        localizeValidationMessage('Пароль має містити щонайменше 10 символів'),
      ).toContain('10');

      setCurrentLanguage('en');
      expect(
        localizeValidationMessage('Пароль має містити щонайменше 10 символів'),
      ).toMatch(/10 characters/i);
      expect(localizeValidationMessage('Invalid email address', 'email')).toMatch(
        /email/i,
      );
      expect(localizeValidationMessage('Пароль занадто довгий')).toMatch(/too long/i);
      expect(localizeValidationMessage('Недопустимі керівні символи')).toMatch(
        /control characters/i,
      );
    });
  });

  describe('localized domain helpers (uk vs en)', () => {
    const sampleSummary: AnalyticsSummaryDto = {
      gardensCount: 1,
      zonesCount: 2,
      plantsCount: 5,
      openProblemsCount: 1,
      resolvedProblemsCount: 0,
      openTasksCount: 2,
      completedTasksCount: 3,
      overdueTasksCount: 2,
      careLast30DaysCount: 0,
      totalAreaSqM: 12,
      harvestByMassGrams: [],
      harvestByPieces: [],
      harvestByLiters: [],
      plantsByStatus: [{ status: 'GROWING', count: 5 }],
      careByType: [{ type: 'WATERING', count: 4 }],
    };

    const sampleCurrent: CurrentWeather = {
      time: '2026-10-22T12:00:00Z',
      temperature: 20,
      apparentTemperature: 20,
      relativeHumidity: 55,
      precipitation: 0,
      weatherCode: 0,
      windSpeed: 5,
      windGusts: 8,
      windDirection: 180,
      surfacePressure: 1013,
      isDay: true,
    };

    const sampleDaily: DailyForecastItem[] = [
      {
        date: '2026-10-22',
        dayLabel: 'Today',
        weatherCode: 0,
        tempMax: 15,
        tempMin: 1,
        precipitationSum: 0,
        precipitationProbabilityMax: 10,
      },
    ];

    const sampleHourly: HourlyForecastItem[] = [
      {
        time: '12:00',
        isoTime: '2026-10-22T12:00:00Z',
        hour: 12,
        temperature: 20,
        precipitationProbability: 0,
        precipitation: 0,
        windSpeed: 5,
        weatherCode: 0,
      },
    ];

    it('switches outputs cleanly between uk and en', () => {
      setCurrentLanguage('uk');
      const ukApiErr = formatApiError(new TypeError('Network request failed'), 'Fallback');
      const ukStrength = getPasswordStrength('weak');
      const ukWeather = getWeatherCodeInfo(0, true);
      const ukWind = formatWindSpeed(5, 'ms');
      const ukDay = formatDayLabel('2026-10-22', 0);
      const ukTips = generateAgroTips(sampleCurrent, sampleDaily, sampleHourly);
      const ukCare = computeCareBreakdown(sampleSummary.careByType);
      const ukInsights = buildProductivityInsights(sampleSummary, 0, null);
      const ukZone = zoneTypeLabel('GREENHOUSE');
      const ukPlantStatus = getStatusMeta('GROWING');
      const ukQuality = getQualityLabel('EXCELLENT');
      const ukUnit = getUnitShortLabel('KILOGRAM');
      const ukPreset = getPlanObjectPresetLabel('GREENHOUSE');

      setCurrentLanguage('en');
      const enApiErr = formatApiError(new TypeError('Network request failed'), 'Fallback');
      const enStrength = getPasswordStrength('weak');
      const enWeather = getWeatherCodeInfo(0, true);
      const enWind = formatWindSpeed(5, 'ms');
      const enDay = formatDayLabel('2026-10-22', 0);
      const enTips = generateAgroTips(sampleCurrent, sampleDaily, sampleHourly);
      const enCare = computeCareBreakdown(sampleSummary.careByType);
      const enInsights = buildProductivityInsights(sampleSummary, 0, null);
      const enZone = zoneTypeLabel('GREENHOUSE');
      const enPlantStatus = getStatusMeta('GROWING');
      const enQuality = getQualityLabel('EXCELLENT');
      const enUnit = getUnitShortLabel('KILOGRAM');
      const enPreset = getPlanObjectPresetLabel('GREENHOUSE');

      expect(ukApiErr).not.toEqual(enApiErr);
      expect(ukStrength.label).not.toEqual(enStrength.label);
      expect(ukWeather.label).not.toEqual(enWeather.label);
      expect(ukWind).not.toEqual(enWind);
      expect(ukDay).toBe('Сьогодні');
      expect(enDay).toBe('Today');
      expect(ukTips[0]?.title).not.toEqual(enTips[0]?.title);
      expect(ukCare[0]?.label).not.toEqual(enCare[0]?.label);
      expect(ukInsights[0]?.title).not.toEqual(enInsights[0]?.title);
      expect(ukZone).toBe('Теплиця');
      expect(enZone).toBe('Greenhouse');
      expect(ukPlantStatus.label).toBe('Росте');
      expect(enPlantStatus.label).toBe('Growing');
      expect(ukQuality).toBe('Відмінна');
      expect(enQuality).toBe('Excellent');
      expect(ukUnit).toBe('кг');
      expect(enUnit).toBe('kg');
      expect(ukPreset).toBe('Теплиця');
      expect(enPreset).toBe('Greenhouse');
    });
  });

  describe('component rendering in uk vs en', () => {
    it('renders OfflineScreen and QueryErrorCard in current language', () => {
      setCurrentLanguage('uk');
      const ukOffline = renderToStaticMarkup(
        <I18nProvider>
          <OfflineScreen onRetry={jest.fn()} canContinueOffline onContinueOffline={jest.fn()} />
        </I18nProvider>,
      );
      const ukError = renderToStaticMarkup(
        <I18nProvider>
          <QueryErrorCard error={new TypeError('Network request failed')} onRetry={jest.fn()} />
        </I18nProvider>,
      );
      expect(ukOffline).toContain(translations.uk['offline.title']);
      expect(ukOffline).toContain(translations.uk['offline.retry']);
      expect(ukError).toContain(translations.uk['errors.noServerConnection']);

      setCurrentLanguage('en');
      const enOffline = renderToStaticMarkup(
        <I18nProvider>
          <OfflineScreen onRetry={jest.fn()} canContinueOffline onContinueOffline={jest.fn()} />
        </I18nProvider>,
      );
      const enError = renderToStaticMarkup(
        <I18nProvider>
          <QueryErrorCard error={new TypeError('Network request failed')} onRetry={jest.fn()} />
        </I18nProvider>,
      );
      expect(enOffline).toContain(translations.en['offline.title']);
      expect(enOffline).toContain(translations.en['offline.retry']);
      expect(enError).toContain(translations.en['errors.noServerConnection']);
    });

    it('renders LanguageSegmentControl, LanguageTogglePill, and LoginScreen', () => {
      setCurrentLanguage('uk');
      const ukSegment = renderToStaticMarkup(
        <I18nProvider>
          <LanguageSegmentControl value="uk" onChange={jest.fn()} />
        </I18nProvider>,
      );
      const ukPill = renderToStaticMarkup(
        <I18nProvider>
          <LanguageTogglePill />
        </I18nProvider>,
      );
      const ukLogin = renderToStaticMarkup(
        <I18nProvider>
          <LoginScreen />
        </I18nProvider>,
      );
      expect(ukSegment).toContain('Українська');
      expect(ukSegment).toContain('English');
      expect(ukPill).toContain('УКР');
      expect(ukLogin).toContain(translations.uk['auth.login.submit']);

      setCurrentLanguage('en');
      const enPill = renderToStaticMarkup(
        <I18nProvider>
          <LanguageTogglePill />
        </I18nProvider>,
      );
      const enLogin = renderToStaticMarkup(
        <I18nProvider>
          <LoginScreen />
        </I18nProvider>,
      );
      expect(enPill).toContain('EN');
      expect(enLogin).toContain(translations.en['auth.login.submit']);
    });
  });
});

