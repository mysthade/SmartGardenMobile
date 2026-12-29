import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ChevronRight,
  Droplets,
  Sprout,
  Wheat,
} from 'lucide-react-native';
import { QueryErrorCard } from '@/src/components/QueryErrorCard';
import { AnalyticsSkeleton, isQueryWaiting } from '@/src/components/skeleton';
import {
  buildProductivityInsights,
  computeCareBreakdown,
  computeHarvestMetrics,
  computeStatusBreakdown,
  computeTaskCompletionRate,
} from '@/src/features/analytics/lib/analytics-metrics';
import { useI18n } from '@/src/i18n';
import { useManualRefresh } from '@/src/hooks/use-manual-refresh';
import { useResponsiveLayout } from '@/src/hooks/use-responsive';
import { api } from '@/src/lib/api';
import { useTheme } from '@/src/theme/theme-context';
import { BotanicalBackdrop, CircleIconButton } from '@/src/components/ui/BotanicalChrome';
import { type ThemeTokens } from '@/src/theme/tokens';

export default function AnalyticsScreen() {
  const { theme } = useTheme();
  const { t, language } = useI18n();
  const insets = useSafeAreaInsets();
  const { isCompact, isTablet, horizontalPadding, contentContainerStyle } = useResponsiveLayout();
  const [selectedGardenId, setSelectedGardenId] = useState<string | undefined>(undefined);

  const gardensQuery = useQuery({
    queryKey: ['gardens', 'list'],
    queryFn: () => api.listGardens({ limit: 50 }),
    staleTime: 60_000,
  });

  const gardens = useMemo(() => gardensQuery.data?.data ?? [], [gardensQuery.data?.data]);
  const effectiveGardenId = useMemo(() => {
    if (selectedGardenId && gardens.some((g) => g.id === selectedGardenId)) {
      return selectedGardenId;
    }
    return undefined;
  }, [selectedGardenId, gardens]);

  const summaryQuery = useQuery({
    queryKey: ['analytics', 'summary', effectiveGardenId ?? 'all'],
    queryFn: () => api.getAnalyticsSummary(effectiveGardenId),
    staleTime: 30_000,
  });

  const data = summaryQuery.data;
  const analyticsWaiting = isQueryWaiting(summaryQuery);
  const currentYear = new Date().getFullYear();

  const { refreshing, onRefresh } = useManualRefresh(() =>
    Promise.all([summaryQuery.refetch(), gardensQuery.refetch()]),
  );

  const harvestMetrics = useMemo(() => {
    void language;
    return computeHarvestMetrics(data, currentYear);
  }, [data, currentYear, language]);
  const taskCompletionRate = useMemo(() => computeTaskCompletionRate(data), [data]);
  const careBreakdown = useMemo(() => {
    void language;
    return computeCareBreakdown(data?.careByType ?? []);
  }, [data?.careByType, language]);
  const statusBreakdown = useMemo(() => {
    void language;
    return computeStatusBreakdown(data?.plantsByStatus ?? []);
  }, [data?.plantsByStatus, language]);
  const insights = useMemo(() => {
    void language;
    return buildProductivityInsights(
      data,
      harvestMetrics.seasonMassKg,
      harvestMetrics.yieldKgPerSqM,
    );
  }, [data, harvestMetrics.seasonMassKg, harvestMetrics.yieldKgPerSqM, language]);

  const maxMonthlyKg = useMemo(
    () => Math.max(0.1, ...harvestMetrics.monthlyMassSeries.map((p) => p.kg)),
    [harvestMetrics.monthlyMassSeries],
  );

  return (
    <BotanicalBackdrop>
      <ScrollView
        style={[styles.screen, { paddingTop: insets.top }]}
        contentContainerStyle={[
          styles.content,
          {
            paddingTop: 12,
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
            colors={[theme.glow]}
            tintColor={theme.glow}
          />
        }
      >
        <View style={contentContainerStyle}>
        {/* Top Bar */}
        <View style={styles.topBar}>
          <CircleIconButton onPress={() => router.back()} size={40} accessibilityLabel={t('common.back')}>
            <ArrowLeft size={18} color={theme.tx} />
          </CircleIconButton>
        <Text style={[styles.screenTitle, { color: theme.tx }]} numberOfLines={1}>
          {t('analytics.title')}
        </Text>
        <View style={{ width: 40, flexShrink: 0 }} />
      </View>

      {/* Garden Filter */}
      {gardens.length > 0 ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterRow}
        >
          <Pressable
            onPress={() => setSelectedGardenId(undefined)}
            style={[
              styles.filterChip,
              {
                backgroundColor: !effectiveGardenId ? theme.ac : theme.pn,
                borderColor: !effectiveGardenId ? theme.ac : theme.bd,
              },
            ]}
          >
            <Text style={[styles.filterText, { color: !effectiveGardenId ? '#fff' : theme.tx }]}>
              {t('analytics.allGardens')}
            </Text>
          </Pressable>
          {gardens.map((garden) => {
            const active = effectiveGardenId === garden.id;
            return (
              <Pressable
                key={garden.id}
                onPress={() => setSelectedGardenId(garden.id)}
                style={[
                  styles.filterChip,
                  {
                    backgroundColor: active ? theme.ac : theme.pn,
                    borderColor: active ? theme.ac : theme.bd,
                  },
                ]}
              >
                <Text style={[styles.filterText, { color: active ? '#fff' : theme.tx }]}>
                  {garden.name}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      ) : null}

      {analyticsWaiting ? (
        <AnalyticsSkeleton />
      ) : summaryQuery.isError && !data ? (
        <QueryErrorCard
          error={summaryQuery.error}
          fallbackMessage={t('analytics.loadError')}
          onRetry={() => void summaryQuery.refetch()}
        />
      ) : (
        <>
          {/* Harvest & Yield Hero Banner */}
          <Pressable
            style={[
              styles.harvestBanner,
              {
                backgroundColor: theme.name === 'dark' ? '#261b11' : '#fef5e7',
                borderColor: theme.bd,
              },
            ]}
            onPress={() => router.push('/harvests' as never)}
          >
            <View style={styles.harvestBannerLeft}>
              <View style={styles.harvestIconWrap}>
                <Wheat size={22} color="#D35400" />
              </View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={[styles.harvestBannerTitle, { color: theme.tx }]}>
                  {t('analytics.harvestYearTitle', {
                    year: currentYear,
                    mass: harvestMetrics.seasonMassKg,
                  })}
                  {harvestMetrics.seasonPieces > 0
                    ? ` · ${harvestMetrics.seasonPieces} ${t('units.pcs')}`
                    : ''}
                  {harvestMetrics.seasonLiters > 0
                    ? ` · ${harvestMetrics.seasonLiters} ${t('units.l')}`
                    : ''}
                </Text>
                <Text style={[styles.harvestBannerSub, { color: theme.mu }]}>
                  {harvestMetrics.yieldKgPerSqM !== null
                    ? t('analytics.yieldSub', {
                        yield: harvestMetrics.yieldKgPerSqM,
                        area: Math.round((data?.totalAreaSqM ?? 0) * 10) / 10,
                      })
                    : t('analytics.zonesSub', { zones: data?.zonesCount ?? 0 })}
                </Text>
              </View>
            </View>
            <ChevronRight size={18} color="#D35400" style={{ flexShrink: 0 }} />
          </Pressable>

          {/* 2x2 Real KPI Grid */}
          <View style={styles.statsGrid}>
            <View
              style={[
                styles.statCard,
                {
                  backgroundColor: theme.pn,
                  borderColor: theme.bd,
                  flexBasis: isTablet ? '23%' : '47%',
                  minWidth: isCompact ? 130 : 145,
                },
              ]}
            >
              <Sprout size={20} color="#27AE60" />
              <Text style={[styles.statNumber, { color: theme.tx }]}>{data?.plantsCount ?? 0}</Text>
              <Text style={[styles.statLabel, { color: theme.mu }]}>
                {t('analytics.plantsInZones', { zones: data?.zonesCount ?? 0 })}
              </Text>
            </View>

            <View
              style={[
                styles.statCard,
                {
                  backgroundColor: theme.pn,
                  borderColor: theme.bd,
                  flexBasis: isTablet ? '23%' : '47%',
                  minWidth: isCompact ? 130 : 145,
                },
              ]}
            >
              <CheckCircle2 size={20} color={theme.ac} />
              <Text style={[styles.statNumber, { color: theme.tx }]}>
                {taskCompletionRate !== null ? `${taskCompletionRate}%` : '—'}
              </Text>
              <Text style={[styles.statLabel, { color: theme.mu }]}>
                {t('analytics.tasksCompleted', {
                  completed: data?.completedTasksCount ?? 0,
                  total: (data?.completedTasksCount ?? 0) + (data?.openTasksCount ?? 0),
                })}
              </Text>
            </View>

            <View
              style={[
                styles.statCard,
                {
                  backgroundColor: theme.pn,
                  borderColor: theme.bd,
                  flexBasis: isTablet ? '23%' : '47%',
                  minWidth: isCompact ? 130 : 145,
                },
              ]}
            >
              <Droplets size={20} color="#2980B9" />
              <Text style={[styles.statNumber, { color: theme.tx }]}>
                {data?.careLast30DaysCount ?? 0}
              </Text>
              <Text style={[styles.statLabel, { color: theme.mu }]}>
                {t('analytics.careLast30Days')}
              </Text>
            </View>

            <View
              style={[
                styles.statCard,
                {
                  backgroundColor: theme.pn,
                  borderColor: theme.bd,
                  flexBasis: isTablet ? '23%' : '47%',
                  minWidth: isCompact ? 130 : 145,
                },
              ]}
            >
              <AlertTriangle
                size={20}
                color={(data?.openProblemsCount ?? 0) > 0 ? '#D35400' : '#27AE60'}
              />
              <Text style={[styles.statNumber, { color: theme.tx }]}>
                {data?.openProblemsCount ?? 0}
              </Text>
              <Text style={[styles.statLabel, { color: theme.mu }]}>
                {t('analytics.problemsSummary', { resolved: data?.resolvedProblemsCount ?? 0 })}
              </Text>
            </View>
          </View>

          {/* Monthly Harvest Dynamics */}
          <View style={[styles.card, { backgroundColor: theme.pn, borderColor: theme.bd }]}>
            <View style={styles.cardHeader}>
              <Text style={[styles.cardTitle, { color: theme.tx, marginBottom: 0 }]}>
                {t('analytics.monthlyTitle')}
              </Text>
              <Text style={[styles.cardMeta, { color: theme.mu }]}>
                {t('analytics.totalMass', { total: harvestMetrics.totalMassKg })}
              </Text>
            </View>

            {harvestMetrics.monthlyMassSeries.length === 0 ? (
              <Text style={[styles.emptyHint, { color: theme.mu }]}>
                {t('analytics.noMonthlyData')}
              </Text>
            ) : (
              <View style={styles.chartRow}>
                {harvestMetrics.monthlyMassSeries.map((point) => {
                  const heightPct = Math.max(8, Math.round((point.kg / maxMonthlyKg) * 100));
                  return (
                    <View key={point.period} style={styles.chartCol}>
                      <Text style={[styles.chartVal, { color: theme.tx }]}>{point.kg}</Text>
                      <View style={[styles.chartTrack, isCompact && { width: 16 }]}>
                        <View
                          style={[
                            styles.chartBar,
                            { height: `${heightPct}%`, backgroundColor: '#D35400' },
                          ]}
                        />
                      </View>
                      <Text style={[styles.chartLabel, { color: theme.mu }]}>{point.label}</Text>
                    </View>
                  );
                })}
              </View>
            )}
          </View>

          {/* Real Care Operations Breakdown */}
          <View style={[styles.card, { backgroundColor: theme.pn, borderColor: theme.bd }]}>
            <View style={styles.cardHeader}>
              <Text style={[styles.cardTitle, { color: theme.tx, marginBottom: 0 }]}>
                {t('analytics.careBalanceTitle')}
              </Text>
              <Activity size={16} color={theme.mu} />
            </View>

            {careBreakdown.length === 0 ? (
              <Text style={[styles.emptyHint, { color: theme.mu }]}>
                {t('analytics.noCareData')}
              </Text>
            ) : (
              careBreakdown.map((row) => (
                <ProgressBar
                  key={row.key}
                  label={`${row.label} (${row.count})`}
                  percentage={row.percentage}
                  color={row.color}
                  theme={theme}
                />
              ))
            )}
          </View>

          {/* Plants by Status */}
          <View style={[styles.card, { backgroundColor: theme.pn, borderColor: theme.bd }]}>
            <Text style={[styles.cardTitle, { color: theme.tx }]}>
              {t('analytics.plantsStatusTitle')}
            </Text>
            {statusBreakdown.length === 0 ? (
              <Text style={[styles.emptyHint, { color: theme.mu }]}>
                {t('analytics.noPlantsInGarden')}
              </Text>
            ) : (
              statusBreakdown.map((row) => (
                <ProgressBar
                  key={row.key}
                  label={`${row.label} (${row.count})`}
                  percentage={row.percentage}
                  color={row.color}
                  theme={theme}
                />
              ))
            )}
          </View>

          {/* Data-driven Insights */}
          {insights.map((insight, index) => {
            const bg =
              insight.tone === 'warn'
                ? theme.name === 'dark'
                  ? '#2b1b14'
                  : '#fdecea'
                : insight.tone === 'info'
                  ? theme.name === 'dark'
                    ? '#18242e'
                    : '#eaf3fa'
                  : theme.name === 'dark'
                    ? '#17251c'
                    : '#eaf6ee';
            const titleColor =
              insight.tone === 'warn' ? '#C0392B' : insight.tone === 'info' ? '#2980B9' : theme.ac;

            return (
              <View
                key={`${insight.title}-${index}`}
                style={[styles.noteCard, { backgroundColor: bg, borderColor: theme.bd }]}
              >
                <Text style={[styles.noteTitle, { color: titleColor }]}>{insight.title}</Text>
                <Text style={[styles.noteText, { color: theme.tx }]}>{insight.message}</Text>
              </View>
            );
          })}
        </>
      )}
      </View>
      </ScrollView>
    </BotanicalBackdrop>
  );
}

function ProgressBar({
  label,
  percentage,
  color,
  theme,
}: {
  label: string;
  percentage: number;
  color: string;
  theme: ThemeTokens;
}) {
  return (
    <View style={styles.progressWrap}>
      <View style={styles.progressHeader}>
        <Text style={[styles.progressLabel, { color: theme.tx }]}>{label}</Text>
        <Text style={[styles.progressVal, { color: theme.mu }]}>{percentage}%</Text>
      </View>
      <View style={[styles.barBg, { backgroundColor: theme.name === 'dark' ? '#222f27' : '#ebf0eb' }]}>
        <View style={[styles.barFill, { width: `${percentage}%`, backgroundColor: color }]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { paddingHorizontal: 18, paddingBottom: 40 },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 14,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  screenTitle: { fontSize: 19, fontWeight: '700', flex: 1, textAlign: 'center' },
  filterRow: {
    gap: 8,
    paddingBottom: 14,
  },
  filterChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
  },
  filterText: {
    fontSize: 13,
    fontWeight: '600',
  },
  harvestBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    marginBottom: 16,
  },
  harvestBannerLeft: { flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1, minWidth: 0 },
  harvestIconWrap: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: 'rgba(211, 84, 0, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  harvestBannerTitle: { fontSize: 15, fontWeight: '700' },
  harvestBannerSub: { fontSize: 12, marginTop: 2 },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginBottom: 16,
  },
  statCard: {
    flexBasis: '47%',
    flexGrow: 1,
    minWidth: 135,
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    gap: 6,
  },
  statNumber: { fontSize: 22, fontWeight: '800' },
  statLabel: { fontSize: 12, fontWeight: '500' },
  card: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 18,
    marginBottom: 16,
  },
  cardHeader: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 14,
  },
  cardTitle: { fontSize: 16, fontWeight: '700', marginBottom: 14 },
  cardMeta: { fontSize: 12, fontWeight: '600' },
  emptyHint: { fontSize: 13, lineHeight: 19 },
  chartRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-around',
    height: 130,
    paddingTop: 12,
  },
  chartCol: {
    alignItems: 'center',
    flex: 1,
    height: '100%',
    justifyContent: 'flex-end',
  },
  chartTrack: {
    width: 22,
    height: 82,
    justifyContent: 'flex-end',
    marginVertical: 4,
  },
  chartBar: {
    width: '100%',
    borderRadius: 6,
  },
  chartVal: { fontSize: 11, fontWeight: '700' },
  chartLabel: { fontSize: 11, fontWeight: '500' },
  progressWrap: { marginBottom: 14 },
  progressHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 6,
    gap: 8,
  },
  progressLabel: { fontSize: 13, fontWeight: '600', flex: 1, minWidth: 0 },
  progressVal: { fontSize: 13, fontWeight: '700', flexShrink: 0 },
  barBg: {
    height: 8,
    borderRadius: 4,
    overflow: 'hidden',
  },
  barFill: {
    height: '100%',
    borderRadius: 4,
  },
  noteCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    marginBottom: 12,
  },
  noteTitle: { fontSize: 15, fontWeight: '700', marginBottom: 4 },
  noteText: { fontSize: 13, lineHeight: 20 },
});
