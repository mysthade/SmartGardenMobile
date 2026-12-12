import { useEffect, useMemo, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import NetInfo from '@react-native-community/netinfo';
import { computeIsOffline } from '@/src/features/network/network-context';
import { translate, useI18n } from '@/src/i18n';
import { useWeatherStore, getCoordinateKey } from '../lib/weather-store';
import { resolveIpLocation } from '../lib/location';
import { generateAgroTips } from '../lib/weather-agro-tips';
import { fetchOpenMeteoForecast } from '../lib/weather-api';
import { formatDayLabel } from '../lib/weather-units';
import type { WeatherData, ResolvedLocation } from '../types';

export function useWeather(customLocation?: ResolvedLocation | null) {
  const { language } = useI18n();
  const {
    settings,
    activeLocation,
    currentIpLocation,
    isLoaded,
    loadSettings,
    setCurrentIpLocation,
    setActiveLocation,
    saveOfflineWeatherCache,
    getOfflineWeatherCache,
  } = useWeatherStore();

  const [isOnline, setIsOnline] = useState<boolean>(true);
  const [offlineData, setOfflineData] = useState<WeatherData | null>(null);
  const lastNetworkTypeRef = useRef<string | null>(null);

  // 1. Initial store loading
  useEffect(() => {
    if (!isLoaded) {
      void loadSettings();
    }
  }, [isLoaded, loadSettings]);

  // 2. NetInfo initial fetch, listener & IP re-resolution on network change
  useEffect(() => {
    let mounted = true;

    void NetInfo.fetch()
      .then((state) => {
        if (mounted) {
          setIsOnline(!computeIsOffline(state));
        }
      })
      .catch(() => {
        // ignore initial fetch error
      });

    const unsubscribe = NetInfo.addEventListener((state) => {
      if (!mounted) return;
      const online = !computeIsOffline(state);
      setIsOnline(online);

      // Check if network changed and user is on auto IP
      const currentNetType = `${state.type}_${state.details ? JSON.stringify(state.details) : ''}`;
      if (lastNetworkTypeRef.current && lastNetworkTypeRef.current !== currentNetType && online) {
        if (settings.autoDetectIp && (!activeLocation || activeLocation.source === 'ip')) {
          void resolveIpLocation(true).then((newLoc) => {
            if (newLoc) {
              setCurrentIpLocation(newLoc);
            }
          });
        }
      }
      lastNetworkTypeRef.current = currentNetType;
    });

    return () => {
      mounted = false;
      unsubscribe();
    };
  }, [settings.autoDetectIp, activeLocation, setCurrentIpLocation]);

  // 3. Resolve initial IP location if autoDetectIp is on and no manual location is picked
  useEffect(() => {
    if (!isLoaded || !isOnline) return;
    if (customLocation) return;

    if (!activeLocation && settings.autoDetectIp && !currentIpLocation) {
      void resolveIpLocation(false).then((loc) => {
        if (loc) {
          setCurrentIpLocation(loc);
        }
      });
    }
  }, [
    isLoaded,
    isOnline,
    activeLocation,
    settings.autoDetectIp,
    currentIpLocation,
    customLocation,
    setCurrentIpLocation,
  ]);

  const targetLocation = customLocation !== undefined ? customLocation : activeLocation;
  const coordKey = targetLocation ? getCoordinateKey(targetLocation.latitude, targetLocation.longitude) : 'none';

  // 4. Load offline cache on mount or location change
  useEffect(() => {
    if (!targetLocation) {
      setOfflineData(null);
      return;
    }
    let isCancelled = false;

    void getOfflineWeatherCache(coordKey).then((cached) => {
      if (!isCancelled) {
        setOfflineData(cached ? { ...cached, isOfflineCached: true } : null);
      }
    });

    return () => {
      isCancelled = true;
    };
  }, [coordKey, targetLocation, getOfflineWeatherCache]);

  // 5. React Query for weather forecast
  const weatherQuery = useQuery({
    queryKey: ['weather', 'forecast', coordKey],
    queryFn: async ({ signal }) => {
      if (!targetLocation) {
        throw new Error(translate('weather.location.noSelected'));
      }
      const data = await fetchOpenMeteoForecast(targetLocation, signal);
      // Cache for offline
      await saveOfflineWeatherCache(coordKey, data);
      setOfflineData(null); // live data available
      return data;
    },
    enabled: Boolean(targetLocation),
    staleTime: 12 * 60_000, // 12 minutes
    gcTime: 60 * 60_000, // 1 hour
    retry: (failureCount) => {
      if (!isOnline) return false;
      return failureCount < 2;
    },
    retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 10000),
  });

  // Pick live data or offline cached fallback, and re-derive localized labels when language changes
  const rawFinalData: WeatherData | null = weatherQuery.data ?? (offlineData ? offlineData : null);
  const finalData: WeatherData | null = useMemo(() => {
    if (!rawFinalData) return null;
    void language;
    const localizedDaily = rawFinalData.daily.map((d, idx) => ({
      ...d,
      dayLabel: formatDayLabel(d.date, idx),
    }));
    const localizedTips = generateAgroTips(rawFinalData.current, localizedDaily, rawFinalData.hourly);
    return {
      ...rawFinalData,
      daily: localizedDaily,
      agroTips: localizedTips,
    };
  }, [rawFinalData, language]);

  // Check if timezone differs from device timezone
  let isDifferentTimezone = false;
  if (finalData?.timezone) {
    try {
      const deviceTz = Intl.DateTimeFormat().resolvedOptions().timeZone;
      if (deviceTz && finalData.timezone !== deviceTz) {
        isDifferentTimezone = true;
      }
    } catch {
      // ignore
    }
  }

  // Format fetchedAt time
  let formattedFetchedAt = '';
  if (finalData?.fetchedAt) {
    try {
      const d = new Date(finalData.fetchedAt);
      const hours = d.getHours().toString().padStart(2, '0');
      const mins = d.getMinutes().toString().padStart(2, '0');
      formattedFetchedAt = `${hours}:${mins}`;
    } catch {
      formattedFetchedAt = '';
    }
  }

  const isQueryPendingOffline =
    weatherQuery.isPending && weatherQuery.fetchStatus === 'paused';
  const isWaiting =
    weatherQuery.isLoading || isQueryPendingOffline || (!targetLocation && !isOnline);

  return {
    weather: finalData,
    isLoading: isWaiting && !finalData,
    isRefetching: weatherQuery.isRefetching,
    isError: weatherQuery.isError && !finalData,
    error: weatherQuery.error,
    isOnline,
    isOfflineCached: Boolean(!weatherQuery.data && offlineData),
    formattedFetchedAt,
    isDifferentTimezone,
    targetLocation,
    activeLocation,
    settings,
    refetch: () => weatherQuery.refetch(),
    setActiveLocation,
  };
}
