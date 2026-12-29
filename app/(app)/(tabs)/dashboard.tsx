import { useDashboardSummary } from '@/src/hooks/use-dashboard-summary';
import { useManualRefresh } from '@/src/hooks/use-manual-refresh';
import { useResponsiveLayout } from '@/src/hooks/use-responsive';
import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { api } from '@/src/lib/api';
import { useAuth } from '@/src/features/auth/auth-context';
import { useI18n } from '@/src/i18n';
import { useTheme } from '@/src/theme/theme-context';
import { type ThemeTokens } from '@/src/theme/tokens';
import {
  ArrowRight,
  Calendar,
  ChevronRight,
  ClipboardList,
  Cloud,
  CloudDrizzle,
  CloudFog,
  CloudLightning,
  CloudRain,
  CloudSnow,
  CloudSun,
  Droplets,
  Leaf,
  Map,
  PlusCircle,
  Sparkles,
  Sun,
  Trees,
  WifiOff,
} from 'lucide-react-native';
import { useWeather } from '@/src/features/weather/hooks/use-weather';
import { getWeatherCodeInfo, type WeatherCodeInfo } from '@/src/features/weather/lib/weather-codes';
import { formatTemperature } from '@/src/features/weather/lib/weather-units';
import { QueryErrorCard } from '@/src/components/QueryErrorCard';
import {
  DashboardMetricSkeleton,
  GardenCardsSkeleton,
  SkeletonPulseProvider,
  isQueryWaiting,
} from '@/src/components/skeleton';

function renderWeatherIcon(
  codeInfo: WeatherCodeInfo | null,
  isOnline: boolean,
  fallbackColor: string,
) {
  const size = 18;
  if (!codeInfo) {
    return isOnline ? (
      <CloudSun size={size} color={fallbackColor} />
    ) : (
      <WifiOff size={size} color={fallbackColor} />
    );
  }
  const color = codeInfo.color;
  switch (codeInfo.iconName) {
    case 'sun':
      return <Sun size={size} color={color} />;
    case 'cloud':
      return <Cloud size={size} color={color} />;
    case 'cloud-rain':
      return <CloudRain size={size} color={color} />;
    case 'cloud-drizzle':
      return <CloudDrizzle size={size} color={color} />;
    case 'cloud-snow':
      return <CloudSnow size={size} color={color} />;
    case 'cloud-lightning':
      return <CloudLightning size={size} color={color} />;
    case 'cloud-fog':
      return <CloudFog size={size} color={color} />;
    case 'cloud-sun':
    default:
      return <CloudSun size={size} color={color} />;
  }
}

export default function DashboardScreen() {
  const { user } = useAuth();
  const { theme } = useTheme();
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  const { isCompact, isTablet, horizontalPadding, cardPadding, contentContainerStyle } =
    useResponsiveLayout();
  const summary = useDashboardSummary();

  const gardens = useQuery({
    queryKey: ['gardens', 'list'],
    queryFn: () => api.listGardens({ limit: 50 }),
    staleTime: 60_000,
    select: (res) => ({
      ...res,
      data: res.data.slice(0, 5),
    }),
  });

  const data = summary.data;
  const summaryWaiting = isQueryWaiting(summary);
  const gardensWaiting = isQueryWaiting(gardens);
  const firstName = user?.name?.split(/\s+/)[0] ?? t('dashboard.defaultName');
  const {
    weather,
    settings,
    isOnline,
    refetch: refetchWeather,
  } = useWeather();

  const { refreshing, onRefresh } = useManualRefresh(() =>
    Promise.all([summary.refetch(), gardens.refetch(), refetchWeather()]),
  );

  const weatherCodeInfo = weather
    ? getWeatherCodeInfo(weather.current.weatherCode, weather.current.isDay)
    : null;
  const weatherTemp = weather
    ? formatTemperature(weather.current.temperature, settings.tempUnit)
    : isOnline
      ? t('common.none')
      : t('dashboard.weatherOffline');
  const weatherCondition = weatherCodeInfo
    ? weatherCodeInfo.label
    : isOnline
      ? t('dashboard.weatherLoading')
      : t('dashboard.weatherNoData');
  const weatherAdvice =
    weather?.agroTips?.[0]?.description ??
    (isOnline
      ? t('dashboard.weatherDefaultAdvice')
      : t('dashboard.weatherOfflineAdvice'));

  const metricCardDynamicStyle = {
    flexBasis: isTablet ? ('23%' as const) : ('47%' as const),
    flexGrow: 1,
    minWidth: isCompact ? 130 : 145,
    padding: cardPadding,
  };

  const quickLabelSize = isCompact ? 11 : 12;

  return (
    <View style={[styles.screen, { backgroundColor: theme.bg, paddingTop: insets.top }]}>
      <ScrollView
        style={styles.flex1}
        contentContainerStyle={[
          styles.content,
          {
            paddingTop: 16,
            paddingHorizontal: horizontalPadding,
            paddingBottom: Math.max(40, insets.bottom + 24),
          },
        ]}
        showsVerticalScrollIndicator={false}
        contentInsetAdjustmentBehavior="never"
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={[theme.ac]}
            tintColor={theme.ac}
          />
        }
      >
      <View style={contentContainerStyle}>
        {/* Header */}
        <View style={styles.header}>
          <Text style={[styles.greeting, { color: theme.tx, fontSize: isCompact ? 21 : 24 }]}>
            {t('dashboard.greeting', { name: firstName })}
          </Text>
          <Text style={[styles.subtitle, { color: theme.mu }]}>
            {t('dashboard.subtitle')}
          </Text>
        </View>

        {/* Weather & Garden Status Banner */}
        <Pressable
          style={({ pressed }) => [
            styles.statusBanner,
            {
              backgroundColor: theme.name === 'dark' ? '#17281f' : '#eaf6ee',
              borderColor: theme.bd,
              padding: cardPadding,
              opacity: pressed ? 0.85 : 1,
            },
          ]}
          onPress={() => router.push('/weather')}
          accessibilityRole="button"
          accessibilityLabel={t('dashboard.weatherAccessibility')}
        >
          <View style={styles.bannerHeader}>
            <View style={styles.bannerBadge}>
              <Sparkles size={14} color={theme.ac} style={styles.noShrink} />
              <Text
                style={[styles.badgeText, { color: theme.ac }]}
                numberOfLines={1}
                maxFontSizeMultiplier={1.2}
              >
                {weather
                  ? (weather.location.customLabel || weather.location.name)
                  : t('dashboard.gardenStatus')}
              </Text>
            </View>
            <View style={styles.bannerRow}>
              {renderWeatherIcon(weatherCodeInfo, isOnline, theme.mu)}
              <Text
                style={[styles.weatherText, { color: theme.tx }]}
                numberOfLines={1}
                maxFontSizeMultiplier={1.2}
              >
                {weatherTemp} {weatherCondition}
              </Text>
              <ChevronRight size={15} color={theme.mu} style={styles.noShrink} />
            </View>
          </View>
          <Text
            style={[styles.bannerAdvice, { color: theme.tx }]}
            numberOfLines={4}
            maxFontSizeMultiplier={1.3}
          >
            {weatherAdvice}
          </Text>
        </Pressable>

        {/* Quick Action Tiles (uniform vertical layout & equal font size) */}
        <View style={[styles.quickActions, { gap: isCompact ? 8 : 10 }]}>
          <Pressable
            accessibilityRole="button"
            style={({ pressed }) => [
              styles.actionTile,
              {
                backgroundColor: theme.pn,
                borderColor: theme.bd,
                opacity: pressed ? 0.82 : 1,
              },
            ]}
            onPress={() => router.push({ pathname: '/tasks', params: { preset: 'watering' } })}
          >
            <View
              style={[
                styles.actionIconCircle,
                { backgroundColor: theme.name === 'dark' ? '#172936' : '#EBF5FB' },
              ]}
            >
              <Droplets size={18} color="#2980B9" />
            </View>
            <Text
              style={[styles.actionTileText, { color: theme.tx, fontSize: quickLabelSize }]}
              numberOfLines={1}
              maxFontSizeMultiplier={1.2}
            >
              {t('dashboard.quickWatering')}
            </Text>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            style={({ pressed }) => [
              styles.actionTile,
              {
                backgroundColor: theme.pn,
                borderColor: theme.bd,
                opacity: pressed ? 0.82 : 1,
              },
            ]}
            onPress={() => router.push('/tasks')}
          >
            <View
              style={[
                styles.actionIconCircle,
                { backgroundColor: theme.name === 'dark' ? '#17251c' : '#eaf6ee' },
              ]}
            >
              <Calendar size={18} color={theme.ac} />
            </View>
            <Text
              style={[styles.actionTileText, { color: theme.tx, fontSize: quickLabelSize }]}
              numberOfLines={1}
              maxFontSizeMultiplier={1.2}
            >
              {t('dashboard.quickTasks')}
            </Text>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            style={({ pressed }) => [
              styles.actionTile,
              {
                backgroundColor: theme.pn,
                borderColor: theme.bd,
                opacity: pressed ? 0.82 : 1,
              },
            ]}
            onPress={() => router.push('/gardens')}
          >
            <View
              style={[
                styles.actionIconCircle,
                { backgroundColor: theme.name === 'dark' ? '#2c2214' : '#FEF3C7' },
              ]}
            >
              <PlusCircle size={18} color="#D97706" />
            </View>
            <Text
              style={[styles.actionTileText, { color: theme.tx, fontSize: quickLabelSize }]}
              numberOfLines={1}
              maxFontSizeMultiplier={1.2}
            >
              {t('dashboard.quickNewPlant')}
            </Text>
          </Pressable>
        </View>

        {/* Metrics Grid */}
        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, { color: theme.tx }]}>
            {t('dashboard.metricsTitle')}
          </Text>
        </View>

        {summary.isError && !summary.data ? (
          <View style={styles.errorWrap}>
            <QueryErrorCard
              error={summary.error}
              fallbackMessage={t('dashboard.gardensLoadError')}
              onRetry={() => {
                void summary.refetch();
                void gardens.refetch();
              }}
            />
          </View>
        ) : (
          <SkeletonPulseProvider animated={summaryWaiting}>
            <View style={styles.metricsGrid}>
              <MetricCard
                label={t('dashboard.metricGardens')}
                value={data?.gardensCount}
                loading={summaryWaiting}
                icon={<Trees size={20} color={theme.ac} />}
                theme={theme}
                cardStyle={metricCardDynamicStyle}
                onPress={() => router.push('/gardens')}
              />
              <MetricCard
                label={t('dashboard.metricZones')}
                value={data?.zonesCount}
                loading={summaryWaiting}
                icon={<Map size={20} color={theme.ac} />}
                theme={theme}
                cardStyle={metricCardDynamicStyle}
                onPress={() => router.push('/gardens')}
              />
              <MetricCard
                label={t('dashboard.metricPlants')}
                value={data?.plantsCount}
                loading={summaryWaiting}
                icon={<Leaf size={20} color={theme.ac} />}
                theme={theme}
                cardStyle={metricCardDynamicStyle}
                onPress={() => router.push('/gardens')}
              />
              <MetricCard
                label={t('dashboard.metricTasksToday')}
                value={data?.tasksTodayCount}
                loading={summaryWaiting}
                icon={<ClipboardList size={20} color={theme.ac} />}
                theme={theme}
                cardStyle={metricCardDynamicStyle}
                onPress={() => router.push('/tasks')}
              />
            </View>
          </SkeletonPulseProvider>
        )}

        {/* Gardens Section */}
        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, { color: theme.tx }]}>
            {t('dashboard.myGardens')}
          </Text>
          <Pressable onPress={() => router.push('/gardens')} hitSlop={8}>
            <Text style={[styles.seeAll, { color: theme.ac }]}>
              {t('dashboard.seeAllGardens')}
            </Text>
          </Pressable>
        </View>

        {gardensWaiting ? (
          <GardenCardsSkeleton count={3} />
        ) : gardens.isError && !gardens.data ? (
          <QueryErrorCard
            error={gardens.error}
            fallbackMessage={t('dashboard.gardensLoadError')}
            onRetry={() => {
              void summary.refetch();
              void gardens.refetch();
            }}
          />
        ) : (gardens.data?.data.length ?? 0) === 0 ? (
          <View style={[styles.card, { backgroundColor: theme.pn, borderColor: theme.bd }]}>
            <Text style={[styles.muted, { color: theme.mu }]}>
              {t('dashboard.noGardens')}
            </Text>
          </View>
        ) : (
          gardens.data?.data.map((garden) => {
            const subline = garden.description || garden.locationName;
            return (
              <Pressable
                key={garden.id}
                accessibilityRole="button"
                style={({ pressed }) => [
                  styles.card,
                  {
                    backgroundColor: theme.pn,
                    borderColor: theme.bd,
                    opacity: pressed ? 0.82 : 1,
                  },
                ]}
                onPress={() =>
                  router.push({ pathname: '/gardens', params: { gardenId: garden.id } })
                }
              >
                <View style={styles.gardenCardHeader}>
                  <View style={styles.gardenTitleRow}>
                    <View
                      style={[
                        styles.gardenIconWrap,
                        { backgroundColor: theme.name === 'dark' ? '#17251c' : '#eaf6ee' },
                      ]}
                    >
                      <Trees size={18} color={theme.ac} />
                    </View>
                    <View style={styles.gardenTextCol}>
                      <Text
                        style={[styles.gardenName, { color: theme.tx }]}
                        numberOfLines={1}
                        maxFontSizeMultiplier={1.3}
                      >
                        {garden.name}
                      </Text>
                      {subline ? (
                        <Text
                          style={[styles.gardenSub, { color: theme.mu }]}
                          numberOfLines={1}
                          maxFontSizeMultiplier={1.3}
                        >
                          {subline}
                        </Text>
                      ) : null}
                    </View>
                  </View>
                  <ArrowRight size={16} color={theme.mu} style={styles.noShrink} />
                </View>
              </Pressable>
            );
          })
        )}
      </View>
      </ScrollView>
    </View>
  );
}

function MetricCard({
  label,
  value,
  loading,
  icon,
  theme,
  cardStyle,
  onPress,
}: {
  label: string;
  value: number | undefined;
  loading: boolean;
  icon: React.ReactNode;
  theme: ThemeTokens;
  cardStyle?: object;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.metricCard,
        cardStyle,
        {
          backgroundColor: theme.pn,
          borderColor: theme.bd,
          opacity: pressed ? 0.82 : 1,
        },
      ]}
      onPress={onPress}
    >
      <View style={styles.metricIconRow}>
        <View
          style={[
            styles.metricIconWrap,
            { backgroundColor: theme.name === 'dark' ? '#17251c' : '#eaf6ee' },
          ]}
        >
          {icon}
        </View>
        {loading ? (
          <DashboardMetricSkeleton />
        ) : (
          <Text
            style={[styles.metricValue, { color: theme.tx }]}
            maxFontSizeMultiplier={1.3}
          >
            {value ?? 0}
          </Text>
        )}
      </View>
      <Text
        style={[styles.metricLabel, { color: theme.mu }]}
        numberOfLines={1}
        maxFontSizeMultiplier={1.3}
      >
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  flex1: { flex: 1 },
  content: { paddingHorizontal: 18, paddingBottom: 40 },
  header: {
    marginBottom: 16,
  },
  greeting: { fontSize: 24, fontWeight: '800' },
  subtitle: { fontSize: 13, marginTop: 4 },
  statusBanner: {
    padding: 16,
    borderRadius: 18,
    borderWidth: 1,
    marginBottom: 16,
  },
  bannerHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
    marginBottom: 8,
  },
  bannerBadge: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  badgeText: { fontSize: 12, fontWeight: '700', textTransform: 'uppercase', flexShrink: 1 },
  bannerRow: { flexDirection: 'row', alignItems: 'center', gap: 5, flexShrink: 0 },
  weatherText: { fontSize: 13, fontWeight: '700' },
  bannerAdvice: { fontSize: 14, fontWeight: '500', lineHeight: 20 },
  quickActions: {
    flexDirection: 'row',
    marginBottom: 20,
  },
  actionTile: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    paddingHorizontal: 6,
    borderRadius: 16,
    borderWidth: 1,
  },
  actionIconCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionTileText: {
    fontWeight: '700',
    textAlign: 'center',
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
    marginTop: 8,
    marginBottom: 12,
  },
  sectionTitle: { fontSize: 17, fontWeight: '700', flexShrink: 1 },
  seeAll: { fontSize: 13, fontWeight: '600', flexShrink: 0 },
  errorWrap: { marginBottom: 16 },
  metricsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginBottom: 16,
  },
  metricCard: {
    flexBasis: '47%',
    flexGrow: 1,
    minWidth: 135,
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
  },
  metricIconRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  metricIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  metricValue: { fontSize: 24, fontWeight: '800' },
  metricLabel: { fontSize: 13, fontWeight: '500' },
  card: {
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
    marginBottom: 10,
  },
  gardenCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
  },
  gardenTitleRow: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  gardenIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  gardenTextCol: { flex: 1, minWidth: 0 },
  gardenName: { fontSize: 15, fontWeight: '700' },
  gardenSub: { fontSize: 12, marginTop: 2 },
  noShrink: { flexShrink: 0 },
  muted: { fontSize: 13, lineHeight: 18 },
});
