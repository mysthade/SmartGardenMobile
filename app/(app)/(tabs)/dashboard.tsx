import { useDashboardSummary } from '@/src/hooks/use-dashboard-summary';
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
  Trees,
  Map,
  Leaf,
  ClipboardList,
  Sparkles,
  ArrowRight,
  PlusCircle,
  Sun,
  Droplets,
  Calendar,
} from 'lucide-react-native';
import { useWeather } from '@/src/features/weather/hooks/use-weather';
import { getWeatherCodeInfo } from '@/src/features/weather/lib/weather-codes';
import { formatTemperature } from '@/src/features/weather/lib/weather-units';
import { QueryErrorCard } from '@/src/components/QueryErrorCard';
import {
  DashboardMetricSkeleton,
  GardenCardsSkeleton,
  SkeletonPulseProvider,
  isQueryWaiting,
} from '@/src/components/skeleton';

export default function DashboardScreen() {
  const { user } = useAuth();
  const { theme } = useTheme();
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  const { isCompact, isTablet, horizontalPadding, cardPadding, contentContainerStyle } = useResponsiveLayout();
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
  const { weather, settings, isOnline } = useWeather();

  const weatherTemp = weather
    ? formatTemperature(weather.current.temperature, settings.tempUnit)
    : isOnline
      ? t('common.none')
      : t('dashboard.weatherOffline');
  const weatherCondition = weather
    ? getWeatherCodeInfo(weather.current.weatherCode, weather.current.isDay).label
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

  return (
    <ScrollView
      style={[styles.screen, { backgroundColor: theme.bg }]}
      contentContainerStyle={[
        styles.content,
        {
          paddingTop: insets.top + 16,
          paddingHorizontal: horizontalPadding,
          paddingBottom: Math.max(40, insets.bottom + 24),
        },
      ]}
      showsVerticalScrollIndicator={false}
      refreshControl={
        <RefreshControl
          refreshing={summary.isRefetching}
          onRefresh={() => {
            void summary.refetch();
            void gardens.refetch();
          }}
          tintColor={theme.ac}
        />
      }
    >
      <View style={contentContainerStyle}>
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={[styles.greeting, { color: theme.tx, fontSize: isCompact ? 21 : 24 }]}>
            {t('dashboard.greeting', { name: firstName })}
          </Text>
          <Text style={[styles.subtitle, { color: theme.mu }]}>
            {t('dashboard.subtitle')}
          </Text>
        </View>
      </View>

      {/* Weather & Garden Status Banner */}
      <Pressable
        style={[
          styles.statusBanner,
          {
            backgroundColor: theme.name === 'dark' ? '#17281f' : '#eaf6ee',
            borderColor: theme.bd,
            padding: cardPadding,
          },
        ]}
        onPress={() => router.push('/weather')}
        accessibilityRole="button"
        accessibilityLabel={t('dashboard.weatherAccessibility')}
      >
        <View style={styles.bannerHeader}>
          <View style={styles.bannerBadge}>
            <Sparkles size={14} color={theme.ac} />
            <Text style={[styles.badgeText, { color: theme.ac }]} numberOfLines={1}>
              {weather
                ? (weather.location.customLabel || weather.location.name)
                : t('dashboard.gardenStatus')}
            </Text>
          </View>
          <View style={styles.bannerRow}>
            <Sun size={18} color="#E67E22" />
            <Text style={[styles.weatherText, { color: theme.tx }]} numberOfLines={1}>
              {weatherTemp} {weatherCondition}
            </Text>
          </View>
        </View>
        <Text style={[styles.bannerAdvice, { color: theme.tx }]} numberOfLines={2}>
          {weatherAdvice}
        </Text>
      </Pressable>

      {/* Quick Action Chips */}
      <View style={[styles.quickActions, { gap: isCompact ? 8 : 10 }]}>
        <Pressable
          style={[
            styles.actionChip,
            {
              backgroundColor: theme.pn,
              borderColor: theme.bd,
              minWidth: isCompact ? 96 : 100,
              paddingHorizontal: isCompact ? 8 : 12,
            },
          ]}
          onPress={() => router.push('/tasks')}
        >
          <Droplets size={16} color={theme.ac} />
          <Text
            style={[styles.actionChipText, { color: theme.tx }]}
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.85}
          >
            {t('dashboard.quickWatering')}
          </Text>
        </Pressable>

        <Pressable
          style={[
            styles.actionChip,
            {
              backgroundColor: theme.pn,
              borderColor: theme.bd,
              minWidth: isCompact ? 96 : 100,
              paddingHorizontal: isCompact ? 8 : 12,
            },
          ]}
          onPress={() => router.push('/tasks')}
        >
          <Calendar size={16} color={theme.ac} />
          <Text
            style={[styles.actionChipText, { color: theme.tx }]}
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.85}
          >
            {t('dashboard.quickTasks')}
          </Text>
        </Pressable>

        <Pressable
          style={[
            styles.actionChip,
            {
              backgroundColor: theme.pn,
              borderColor: theme.bd,
              minWidth: isCompact ? 96 : 100,
              paddingHorizontal: isCompact ? 8 : 12,
            },
          ]}
          onPress={() => router.push('/gardens')}
        >
          <PlusCircle size={16} color={theme.ac} />
          <Text
            style={[styles.actionChipText, { color: theme.tx }]}
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.85}
          >
            {t('dashboard.quickNewPlant')}
          </Text>
        </Pressable>
      </View>

      {/* Metrics 2x2 Grid */}
      <View style={styles.sectionHeader}>
        <Text style={[styles.sectionTitle, { color: theme.tx }]}>{t('dashboard.metricsTitle')}</Text>
      </View>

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

      {/* Gardens Section */}
      <View style={styles.sectionHeader}>
        <Text style={[styles.sectionTitle, { color: theme.tx }]}>{t('dashboard.myGardens')}</Text>
        <Pressable onPress={() => router.push('/gardens')}>
          <Text style={[styles.seeAll, { color: theme.ac }]}>{t('dashboard.seeAllGardens')}</Text>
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
        gardens.data?.data.map((garden) => (
          <Pressable
            key={garden.id}
            style={[styles.card, { backgroundColor: theme.pn, borderColor: theme.bd }]}
            onPress={() => router.push('/gardens')}
          >
            <View style={styles.gardenCardHeader}>
              <View style={styles.gardenTitleRow}>
                <Trees size={18} color={theme.ac} style={styles.noShrink} />
                <Text style={[styles.gardenName, { color: theme.tx }]} numberOfLines={1}>
                  {garden.name}
                </Text>
              </View>
              <ArrowRight size={16} color={theme.mu} style={styles.noShrink} />
            </View>
            {garden.description ? (
              <Text style={[styles.muted, { color: theme.mu }]} numberOfLines={2}>
                {garden.description}
              </Text>
            ) : null}
          </Pressable>
        ))
      )}
      </View>
    </ScrollView>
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
      style={[styles.metricCard, cardStyle, { backgroundColor: theme.pn, borderColor: theme.bd }]}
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
          <Text style={[styles.metricValue, { color: theme.tx }]}>
            {value ?? 0}
          </Text>
        )}
      </View>
      <Text style={[styles.metricLabel, { color: theme.mu }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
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
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  bannerBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    flexShrink: 1,
    maxWidth: '100%',
    gap: 6,
  },
  badgeText: { fontSize: 12, fontWeight: '700', textTransform: 'uppercase', flexShrink: 1 },
  bannerRow: { flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 1, minWidth: 0 },
  weatherText: { fontSize: 13, fontWeight: '600', flexShrink: 1 },
  bannerAdvice: { fontSize: 14, fontWeight: '500', lineHeight: 20 },
  quickActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 20,
  },
  actionChip: {
    flex: 1,
    minWidth: 100,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  actionChipText: { fontSize: 12, fontWeight: '600', flexShrink: 1 },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
    marginTop: 10,
    marginBottom: 12,
  },
  sectionTitle: { fontSize: 17, fontWeight: '700', flexShrink: 1 },
  seeAll: { fontSize: 13, fontWeight: '600', flexShrink: 0 },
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
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    marginBottom: 10,
  },
  gardenCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  gardenTitleRow: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  gardenName: { fontSize: 16, fontWeight: '700', flex: 1 },
  noShrink: { flexShrink: 0 },
  muted: { fontSize: 13, marginTop: 6, lineHeight: 18 },
});
