import { translate } from '@/src/i18n';
import type { AgroTip, DailyForecastItem, CurrentWeather, HourlyForecastItem } from '../types';

export const AGRO_THRESHOLDS = {
  FROST_TEMP_MAX: 0, // <= 0°C
  FROST_DAYS_AHEAD: 3,
  HEAT_TEMP_MIN: 30, // > 30°C
  STRONG_WIND_SPEED_MS: 10, // > 10 m/s
  STORM_GUSTS_MS: 15, // > 15 m/s
  RAIN_PRECIP_THRESHOLD_MM: 5, // >= 5mm today
  RAIN_PROBABILITY_THRESHOLD_PCT: 65, // >= 65%
  HAIL_STORM_CODES: [95, 96, 99],
  DRY_SOIL_MOISTURE_M3M3: 0.22, // < 0.22 m3/m3
  HIGH_ET0_MM_DAY: 4.0, // > 4 mm/day
};

export function generateAgroTips(
  current: CurrentWeather,
  daily: DailyForecastItem[],
  hourly: HourlyForecastItem[]
): AgroTip[] {
  const tips: AgroTip[] = [];

  // 1. Frost Warning (next 3 nights)
  const next3Days = daily.slice(0, AGRO_THRESHOLDS.FROST_DAYS_AHEAD);
  const frostDay = next3Days.find((d) => d.tempMin <= AGRO_THRESHOLDS.FROST_TEMP_MAX);
  if (frostDay) {
    tips.push({
      id: 'tip-frost',
      type: 'frost',
      severity: 'alert',
      title: translate('weather.tip.frost.title'),
      description: translate('weather.tip.frost.desc', {
        temp: Math.round(frostDay.tempMin),
        day: frostDay.dayLabel,
      }),
      iconName: 'thermometer-snowflake',
      bgColorLight: '#FADBD8',
      bgColorDark: '#3A1E1D',
      iconColor: '#C0392B',
    });
  }

  // 2. Heat Wave (> 30°C)
  const todayOrTomorrow = daily.slice(0, 2);
  const hotDay = todayOrTomorrow.find((d) => d.tempMax >= AGRO_THRESHOLDS.HEAT_TEMP_MIN);
  if (hotDay) {
    tips.push({
      id: 'tip-heat',
      type: 'heat',
      severity: 'warning',
      title: translate('weather.tip.heat.title'),
      description: translate('weather.tip.heat.desc', {
        temp: Math.round(hotDay.tempMax),
      }),
      iconName: 'sun',
      bgColorLight: '#FDEBD0',
      bgColorDark: '#3E2F13',
      iconColor: '#D35400',
    });
  }

  // 3. Hail / Severe Thunderstorm Alert
  const todayStorm = AGRO_THRESHOLDS.HAIL_STORM_CODES.includes(current.weatherCode) ||
    (daily[0] && AGRO_THRESHOLDS.HAIL_STORM_CODES.includes(daily[0].weatherCode));
  if (todayStorm) {
    tips.push({
      id: 'tip-storm',
      type: 'storm',
      severity: 'alert',
      title: translate('weather.tip.storm.title'),
      description: translate('weather.tip.storm.desc'),
      iconName: 'cloud-lightning',
      bgColorLight: '#EBDEF0',
      bgColorDark: '#2C1B38',
      iconColor: '#8E44AD',
    });
  }

  // 4. Strong Wind
  if (current.windSpeed >= AGRO_THRESHOLDS.STRONG_WIND_SPEED_MS || current.windGusts >= AGRO_THRESHOLDS.STORM_GUSTS_MS) {
    tips.push({
      id: 'tip-wind',
      type: 'wind',
      severity: 'warning',
      title: translate('weather.tip.wind.title'),
      description: translate('weather.tip.wind.desc', {
        speed: Math.round(current.windSpeed),
        gusts: Math.round(current.windGusts),
      }),
      iconName: 'wind',
      bgColorLight: '#E8F8F5',
      bgColorDark: '#12302A',
      iconColor: '#16A085',
    });
  }

  // 5. Rain & Watering Advice
  const todayDaily = daily[0];
  const next12Hours = hourly.slice(0, 12);
  const rainSum12h = next12Hours.reduce((acc, h) => acc + (h.precipitation || 0), 0);
  const willRainSubstantially = (todayDaily && todayDaily.precipitationSum >= AGRO_THRESHOLDS.RAIN_PRECIP_THRESHOLD_MM) ||
    rainSum12h >= AGRO_THRESHOLDS.RAIN_PRECIP_THRESHOLD_MM ||
    (todayDaily && todayDaily.precipitationProbabilityMax >= AGRO_THRESHOLDS.RAIN_PROBABILITY_THRESHOLD_PCT);

  if (willRainSubstantially) {
    tips.push({
      id: 'tip-rain-watering',
      type: 'rain',
      severity: 'info',
      title: translate('weather.tip.rain.title'),
      description: translate('weather.tip.rain.desc', {
        mm: todayDaily ? Math.round(todayDaily.precipitationSum * 10) / 10 : Math.round(rainSum12h * 10) / 10,
        prob: todayDaily?.precipitationProbabilityMax ?? 70,
      }),
      iconName: 'cloud-rain',
      bgColorLight: '#EBF5FB',
      bgColorDark: '#172B3C',
      iconColor: '#2980B9',
    });
  } else {
    // Check soil moisture & ET0 if available
    const avgMoisture = next12Hours.find((h) => typeof h.soilMoisture0to1cm === 'number')?.soilMoisture0to1cm;
    const isDrySoil = typeof avgMoisture === 'number' && avgMoisture < AGRO_THRESHOLDS.DRY_SOIL_MOISTURE_M3M3;

    if (isDrySoil) {
      tips.push({
        id: 'tip-soil-dry',
        type: 'watering',
        severity: 'warning',
        title: translate('weather.tip.drySoil.title'),
        description: translate('weather.tip.drySoil.desc', {
          pct: Math.round((avgMoisture ?? 0) * 100),
        }),
        iconName: 'droplets',
        bgColorLight: '#FEF9E7',
        bgColorDark: '#363013',
        iconColor: '#B7950B',
      });
    } else {
      // Standard optimal conditions tip
      tips.push({
        id: 'tip-standard-care',
        type: 'watering',
        severity: 'info',
        title: translate('weather.tip.standard.title'),
        description: translate('weather.tip.standard.desc'),
        iconName: 'droplets',
        bgColorLight: '#EAF6EE',
        bgColorDark: '#14281B',
        iconColor: '#2F8F57',
      });
    }
  }

  return tips;
}
