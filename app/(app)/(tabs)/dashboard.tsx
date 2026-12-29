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
  BarChart2,
  CalendarCheck2,
  Check,
  ChevronDown,
  ClipboardCheck,
  Cloud,
  CloudDrizzle,
  CloudFog,
  CloudLightning,
  CloudRain,
  CloudSnow,
  CloudSun,
  Droplet,
  LayoutGrid,
  Leaf,
  MapPin,
  Settings,
  Sprout,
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
import {
  BotanicalBackdrop,
  ChevronCircle,
  CircleIconButton,
  GardenArtThumbnail,
  GlassCard,
  PillBadgeButton,
  WeatherHeroGlyph,
  type BotanicalDecor,
} from '@/src/components/ui/BotanicalChrome';

function renderMiniWeatherIcon(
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

function renderHighlightedAdvice(text: string, highlightColor: string, baseColor: string) {
  const match = text.match(/(\d+(?:[.,]\d+)?\s*(?:мм|mm|°C|°F|%))/i);
  if (!match || match.index === undefined) {
    return (
      <Text style={[styles.heroHeadline, { color: baseColor }]} numberOfLines={2} maxFontSizeMultiplier={1.25}>
        {text}
      </Text>
    );
  }
  const before = text.slice(0, match.index);
  const token = match[0];
  const after = text.slice(match.index + token.length);
  return (
    <Text style={[styles.heroHeadline, { color: baseColor }]} numberOfLines={2} maxFontSizeMultiplier={1.25}>
      {before}
      <Text style={{ color: highlightColor, fontWeight: '800' }}>{token}</Text>
      {after}
    </Text>
  );
}

export default function DashboardScreen() {
  const { user } = useAuth();
  const { theme } = useTheme();
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  const { isCompact, isTablet, horizontalPadding, cardPadding, contentContainerStyle } =
    useResponsiveLayout();
  const summary = useDashboardSummary();
  const isDark = theme.name === 'dark';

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
  const primaryTip = weather?.agroTips?.[0];
  const weatherHeadline = primaryTip?.title
    ? primaryTip.title
    : weather
      ? `${weatherTemp} · ${weatherCondition}`
      : t('dashboard.gardenStatus');
  const weatherAdvice =
    primaryTip?.description ??
    (isOnline
      ? t('dashboard.weatherDefaultAdvice')
      : t('dashboard.weatherOfflineAdvice'));

  const metricCardDynamicStyle = {
    flexBasis: isTablet ? ('23%' as const) : ('47%' as const),
    flexGrow: 1,
    minWidth: isCompact ? 130 : 145,
  };

  return (
    <BotanicalBackdrop>
      <ScrollView
        style={[styles.flex1, { paddingTop: insets.top }]}
        contentContainerStyle={[
          styles.content,
          {
            paddingTop: 12,
            paddingHorizontal: horizontalPadding,
            paddingBottom: Math.max(116, insets.bottom + 104),
          },
        ]}
        showsVerticalScrollIndicator={false}
        contentInsetAdjustmentBehavior="never"
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={[theme.glow]}
            tintColor={theme.glow}
          />
        }
      >
        <View style={contentContainerStyle}>
          {/* Header Row */}
          <View style={styles.headerRow}>
            <View style={styles.headerTextWrap}>
              <Text
                style={[styles.greeting, { color: theme.tx, fontSize: isCompact ? 24 : 28 }]}
                numberOfLines={1}
                maxFontSizeMultiplier={1.2}
              >
                {t('dashboard.greetingPrefix')}{' '}
                <Text style={{ color: theme.glow }}>{firstName}</Text> 👋
              </Text>
              <Text style={[styles.subtitle, { color: theme.mu }]} numberOfLines={2}>
                {t('dashboard.subtitle')}
              </Text>
            </View>
            <CircleIconButton
              onPress={() => router.push('/more')}
              accessibilityLabel={t('tabs.more')}
              size={44}
            >
              <Settings size={20} color={theme.tx} />
            </CircleIconButton>
          </View>

          {/* Hero Weather & Agro Status Glass Card */}
          <Pressable
            onPress={() => router.push('/weather')}
            accessibilityRole="button"
            accessibilityLabel={t('dashboard.weatherAccessibility')}
            style={({ pressed }) => [styles.heroPress, { opacity: pressed ? 0.88 : 1 }]}
          >
            <GlassCard
              variant="neutral"
              botanicalDecor="wave"
              borderRadius={22}
              style={{ padding: cardPadding }}
            >
              <View style={styles.heroTopRow}>
                <View style={styles.heroLocationWrap}>
                  <MapPin size={15} color={theme.glow} style={styles.noShrink} />
                  <Text
                    style={[styles.heroLocationText, { color: theme.tx }]}
                    numberOfLines={1}
                    maxFontSizeMultiplier={1.2}
                  >
                    {weather
                      ? (weather.location.customLabel || weather.location.name)
                      : t('dashboard.gardenStatus')}
                  </Text>
                  <ChevronDown size={14} color={theme.mu} style={styles.noShrink} />
                </View>

                <View style={styles.heroMiniWeather}>
                  {renderMiniWeatherIcon(weatherCodeInfo, isOnline, theme.mu)}
                  <Text
                    style={[styles.heroTempText, { color: theme.tx }]}
                    numberOfLines={1}
                    maxFontSizeMultiplier={1.2}
                  >
                    {weatherTemp}{' '}
                    <Text style={{ color: theme.mu, fontWeight: '500' }}>
                      {weatherCondition}
                    </Text>
                  </Text>
                </View>
              </View>

              <View style={styles.heroBodyRow}>
                <View
                  style={[
                    styles.weatherTile,
                    {
                      backgroundColor: isDark ? '#142228' : '#e6f2f8',
                      borderColor: isDark ? '#253c44' : '#c6dfec',
                    },
                  ]}
                >
                  <WeatherHeroGlyph iconName={weatherCodeInfo?.iconName} size={48} />
                </View>

                <View
                  style={[
                    styles.heroDivider,
                    { backgroundColor: isDark ? '#24342b' : '#dbe8e0' },
                  ]}
                />

                <View style={styles.heroAdviceCol}>
                  {renderHighlightedAdvice(weatherHeadline, theme.glow, theme.tx)}
                  <Text
                    style={[styles.heroSubAdvice, { color: theme.mu }]}
                    numberOfLines={3}
                    maxFontSizeMultiplier={1.25}
                  >
                    {weatherAdvice}
                  </Text>
                </View>
              </View>
            </GlassCard>
          </Pressable>

          {/* 3 Tinted Gradient Quick Action Cards */}
          <View style={[styles.quickActions, { gap: isCompact ? 8 : 10 }]}>
            <Pressable
              accessibilityRole="button"
              style={({ pressed }) => [styles.actionPress, { opacity: pressed ? 0.84 : 1 }]}
              onPress={() => router.push({ pathname: '/tasks', params: { preset: 'watering' } })}
            >
              <GlassCard variant="blue" borderRadius={20} style={styles.actionCard}>
                <Droplet size={24} color={isDark ? '#4da6ff' : '#0284c7'} strokeWidth={2.2} />
                <View style={styles.actionBottomRow}>
                  <Text
                    style={[styles.actionLabel, { color: theme.tx }]}
                    numberOfLines={1}
                    maxFontSizeMultiplier={1.15}
                  >
                    {t('dashboard.quickWatering')}
                  </Text>
                  <ChevronCircle size={22} />
                </View>
              </GlassCard>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              style={({ pressed }) => [styles.actionPress, { opacity: pressed ? 0.84 : 1 }]}
              onPress={() => router.push('/tasks')}
            >
              <GlassCard variant="emerald" borderRadius={20} style={styles.actionCard}>
                <ClipboardCheck size={24} color={theme.glow} strokeWidth={2.2} />
                <View style={styles.actionBottomRow}>
                  <Text
                    style={[styles.actionLabel, { color: theme.tx }]}
                    numberOfLines={1}
                    maxFontSizeMultiplier={1.15}
                  >
                    {t('dashboard.quickTasks')}
                  </Text>
                  <ChevronCircle size={22} />
                </View>
              </GlassCard>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              style={({ pressed }) => [styles.actionPress, { opacity: pressed ? 0.84 : 1 }]}
              onPress={() => router.push('/gardens')}
            >
              <GlassCard variant="amber" borderRadius={20} style={styles.actionCard}>
                <Sprout size={24} color={isDark ? '#f6b73c' : '#d97706'} strokeWidth={2.2} />
                <View style={styles.actionBottomRow}>
                  <Text
                    style={[styles.actionLabel, { color: theme.tx }]}
                    numberOfLines={1}
                    maxFontSizeMultiplier={1.15}
                  >
                    {t('dashboard.quickNewPlant')}
                  </Text>
                  <ChevronCircle size={22} />
                </View>
              </GlassCard>
            </Pressable>
          </View>

          {/* Metrics Section */}
          <View style={styles.sectionHeader}>
            <View style={styles.sectionTitleWrap}>
              <BarChart2 size={18} color={theme.glow} />
              <Text style={[styles.sectionTitle, { color: theme.tx }]}>
                {t('dashboard.metricsTitle')}
              </Text>
            </View>
            <PillBadgeButton
              label={t('dashboard.detailsBtn')}
              onPress={() => router.push('/analytics')}
            />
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
                  icon={<Trees size={26} color={theme.glow} strokeWidth={1.9} />}
                  decor="wave"
                  theme={theme}
                  cardStyle={metricCardDynamicStyle}
                  onPress={() => router.push('/gardens')}
                />
                <MetricCard
                  label={t('dashboard.metricZones')}
                  value={data?.zonesCount}
                  loading={summaryWaiting}
                  icon={<MapPin size={26} color={theme.glow} strokeWidth={1.9} />}
                  decor="wave"
                  theme={theme}
                  cardStyle={metricCardDynamicStyle}
                  onPress={() => router.push('/gardens')}
                />
                <MetricCard
                  label={t('dashboard.metricPlants')}
                  value={data?.plantsCount}
                  loading={summaryWaiting}
                  icon={<Leaf size={26} color={theme.glow} strokeWidth={1.9} />}
                  decor="leaf"
                  theme={theme}
                  cardStyle={metricCardDynamicStyle}
                  onPress={() => router.push('/gardens')}
                />
                <MetricCard
                  label={t('dashboard.metricTasksToday')}
                  value={data?.tasksTodayCount}
                  loading={summaryWaiting}
                  icon={<CalendarCheck2 size={26} color={theme.glow} strokeWidth={1.9} />}
                  decor="none"
                  showDoneCheck={(data?.tasksTodayCount ?? 0) === 0 && !summaryWaiting}
                  theme={theme}
                  cardStyle={metricCardDynamicStyle}
                  onPress={() => router.push('/tasks')}
                />
              </View>
            </SkeletonPulseProvider>
          )}

          {/* Gardens Section */}
          <View style={styles.sectionHeader}>
            <View style={styles.sectionTitleWrap}>
              <LayoutGrid size={18} color={theme.glow} />
              <Text style={[styles.sectionTitle, { color: theme.tx }]}>
                {t('dashboard.myGardens')}
              </Text>
            </View>
            <Pressable onPress={() => router.push('/gardens')} hitSlop={8}>
              <Text style={[styles.seeAll, { color: theme.glow }]}>
                {t('dashboard.seeAllGardens')} →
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
            <GlassCard variant="neutral" borderRadius={18} style={styles.emptyCard}>
              <Text style={[styles.muted, { color: theme.mu }]}>
                {t('dashboard.noGardens')}
              </Text>
            </GlassCard>
          ) : (
            gardens.data?.data.map((garden, idx) => {
              const subline = garden.description || garden.locationName;
              return (
                <Pressable
                  key={garden.id}
                  accessibilityRole="button"
                  style={({ pressed }) => [styles.gardenPress, { opacity: pressed ? 0.84 : 1 }]}
                  onPress={() =>
                    router.push({ pathname: '/gardens', params: { gardenId: garden.id } })
                  }
                >
                  <GlassCard
                    variant="neutral"
                    accentBar
                    borderRadius={20}
                    style={styles.gardenCard}
                  >
                    <GardenArtThumbnail width={62} height={48} variant={idx} />
                    <View style={styles.gardenTextCol}>
                      <Text
                        style={[styles.gardenName, { color: theme.tx }]}
                        numberOfLines={1}
                        maxFontSizeMultiplier={1.25}
                      >
                        {garden.name}
                      </Text>
                      {subline ? (
                        <View style={styles.gardenLocRow}>
                          <MapPin size={12} color={theme.mu} />
                          <Text
                            style={[styles.gardenSub, { color: theme.mu }]}
                            numberOfLines={1}
                            maxFontSizeMultiplier={1.25}
                          >
                            {subline}
                          </Text>
                        </View>
                      ) : null}
                    </View>
                    <ChevronCircle size={30} />
                  </GlassCard>
                </Pressable>
              );
            })
          )}
        </View>
      </ScrollView>
    </BotanicalBackdrop>
  );
}

function MetricCard({
  label,
  value,
  loading,
  icon,
  decor,
  showDoneCheck = false,
  theme,
  cardStyle,
  onPress,
}: {
  label: string;
  value: number | undefined;
  loading: boolean;
  icon: React.ReactNode;
  decor: BotanicalDecor;
  showDoneCheck?: boolean;
  theme: ThemeTokens;
  cardStyle?: object;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      style={({ pressed }) => [cardStyle, { opacity: pressed ? 0.84 : 1 }]}
      onPress={onPress}
    >
      <GlassCard variant="emerald" botanicalDecor={decor} borderRadius={20} style={styles.metricCard}>
        <View style={styles.metricIconWrap}>{icon}</View>
        <View style={styles.metricTextCol}>
          {loading ? (
            <DashboardMetricSkeleton />
          ) : (
            <Text style={[styles.metricValue, { color: theme.tx }]} maxFontSizeMultiplier={1.25}>
              {value ?? 0}
            </Text>
          )}
          <Text
            style={[styles.metricLabel, { color: theme.mu }]}
            numberOfLines={1}
            maxFontSizeMultiplier={1.15}
          >
            {label}
          </Text>
        </View>
        {showDoneCheck ? (
          <View
            style={[
              styles.doneCheckCircle,
              {
                backgroundColor:
                  theme.name === 'dark' ? 'rgba(255,255,255,0.08)' : 'rgba(20,32,26,0.07)',
              },
            ]}
          >
            <Check size={12} color={theme.tx} strokeWidth={2.5} />
          </View>
        ) : null}
      </GlassCard>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex1: { flex: 1 },
  content: { paddingHorizontal: 18, paddingBottom: 116 },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    marginBottom: 16,
  },
  headerTextWrap: { flex: 1, minWidth: 0 },
  greeting: { fontSize: 28, fontWeight: '800', letterSpacing: -0.4 },
  subtitle: { fontSize: 13, marginTop: 3 },
  heroPress: { marginBottom: 14 },
  heroTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  heroLocationWrap: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  heroLocationText: {
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
    flexShrink: 1,
  },
  heroMiniWeather: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    flexShrink: 0,
  },
  heroTempText: { fontSize: 12, fontWeight: '700' },
  heroBodyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  weatherTile: {
    width: 72,
    height: 72,
    borderRadius: 18,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  heroDivider: {
    width: 1,
    height: 58,
  },
  heroAdviceCol: {
    flex: 1,
    minWidth: 0,
    gap: 4,
  },
  heroHeadline: {
    fontSize: 15,
    fontWeight: '700',
    lineHeight: 20,
  },
  heroSubAdvice: {
    fontSize: 12,
    lineHeight: 16,
  },
  quickActions: {
    flexDirection: 'row',
    marginBottom: 22,
  },
  actionPress: { flex: 1, minWidth: 0 },
  actionCard: {
    paddingHorizontal: 12,
    paddingVertical: 14,
    minHeight: 92,
    justifyContent: 'space-between',
    gap: 12,
  },
  actionBottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 4,
  },
  actionLabel: {
    fontSize: 12,
    fontWeight: '700',
    flexShrink: 1,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
    marginTop: 6,
    marginBottom: 12,
  },
  sectionTitleWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexShrink: 1,
  },
  sectionTitle: { fontSize: 18, fontWeight: '800', flexShrink: 1 },
  seeAll: { fontSize: 13, fontWeight: '700', flexShrink: 0 },
  errorWrap: { marginBottom: 16 },
  metricsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 11,
    marginBottom: 20,
  },
  metricCard: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 14,
    gap: 12,
    minHeight: 74,
  },
  metricIconWrap: {
    width: 34,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  metricTextCol: { flex: 1, minWidth: 0 },
  metricValue: { fontSize: 24, fontWeight: '800', lineHeight: 26 },
  metricLabel: { fontSize: 12, fontWeight: '500', marginTop: 2 },
  doneCheckCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  emptyCard: { padding: 16, marginBottom: 10 },
  gardenPress: { marginBottom: 10 },
  gardenCard: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingLeft: 14,
    paddingRight: 14,
    gap: 12,
  },
  gardenTextCol: { flex: 1, minWidth: 0, gap: 3 },
  gardenName: { fontSize: 16, fontWeight: '800' },
  gardenLocRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  gardenSub: { fontSize: 12, flexShrink: 1 },
  noShrink: { flexShrink: 0 },
  muted: { fontSize: 13, lineHeight: 18 },
});
