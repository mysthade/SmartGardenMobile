import { useQuery } from '@tanstack/react-query';
import { router, type Href } from 'expo-router';
import {
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { QueryErrorCard } from '@/src/components/QueryErrorCard';
import { FeedCardsSkeleton, isQueryWaiting } from '@/src/components/skeleton';
import { useI18n } from '@/src/i18n';
import { api } from '@/src/lib/api';
import { useTheme } from '@/src/theme/theme-context';
import { ArrowLeft, CheckCircle2, ShieldAlert } from 'lucide-react-native';

export default function ProblemsScreen() {
  const { theme } = useTheme();
  const { t } = useI18n();
  const insets = useSafeAreaInsets();

  const plantsQuery = useQuery({
    queryKey: ['plants', 'problems'],
    queryFn: () => api.listPlants({ limit: 30 }),
    staleTime: 60_000,
  });

  const plants = plantsQuery.data?.data ?? [];
  const plantIdsKey = plants.map((p) => p.id).join(',');

  const problemsQuery = useQuery({
    queryKey: ['problems', 'all', plantIdsKey],
    queryFn: async () => {
      const settled = await Promise.allSettled(
        plants.map(async (p) => {
          const res = await api.listProblems(p.id);
          return res.data.map((problem) => ({
            ...problem,
            plantName: p.name,
          }));
        }),
      );
      const items = settled.flatMap((r) => (r.status === 'fulfilled' ? r.value : []));
      if (items.length === 0 && settled.length > 0 && settled.every((r) => r.status === 'rejected')) {
        const firstErr = settled[0];
        throw firstErr.status === 'rejected' ? firstErr.reason : new Error(t('problems.loadError'));
      }
      return items.sort(
        (a, b) =>
          new Date(b.detectedAt || b.createdAt).getTime() -
          new Date(a.detectedAt || a.createdAt).getTime(),
      );
    },
    enabled: plants.length > 0,
    staleTime: 60_000,
  });

  const problems = problemsQuery.data ?? [];

  return (
    <View style={[styles.screen, { backgroundColor: theme.bg, paddingTop: insets.top + 12 }]}>
      {/* Top Bar */}
      <View style={styles.topBar}>
        <Pressable
          style={[styles.backBtn, { backgroundColor: theme.pn, borderColor: theme.bd }]}
          onPress={() => router.back()}
        >
          <ArrowLeft size={18} color={theme.tx} />
        </Pressable>
        <Text style={[styles.screenTitle, { color: theme.tx }]}>{t('problems.title')}</Text>
        <View style={{ width: 40 }} />
      </View>

      <FlatList
        data={problems}
        keyExtractor={(item) => item.id}
        contentContainerStyle={[
          styles.listContent,
          { paddingBottom: Math.max(40, insets.bottom + 24) },
        ]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={problemsQuery.isRefetching || plantsQuery.isRefetching}
            onRefresh={() => {
              void plantsQuery.refetch();
              if (plants.length > 0) void problemsQuery.refetch();
            }}
            tintColor={theme.ac}
          />
        }
        ListEmptyComponent={
          isQueryWaiting(problemsQuery) || isQueryWaiting(plantsQuery) ? (
            <FeedCardsSkeleton count={4} />
          ) : (plantsQuery.isError && !plantsQuery.data) || (problemsQuery.isError && !problemsQuery.data) ? (
            <QueryErrorCard
              error={problemsQuery.error ?? plantsQuery.error}
              fallbackMessage={t('problems.loadError')}
              onRetry={() => {
                void plantsQuery.refetch();
                if (plants.length > 0) void problemsQuery.refetch();
              }}
            />
          ) : (
            <View style={[styles.emptyCard, { backgroundColor: theme.pn, borderColor: theme.bd }]}>
              <CheckCircle2 size={40} color={theme.ac} />
              <Text style={[styles.emptyTitle, { color: theme.tx }]}>
                {t('problems.emptyTitle')}
              </Text>
              <Text style={[styles.muted, { color: theme.mu }]}>
                {t('problems.emptyHint')}
              </Text>
            </View>
          )
        }
        renderItem={({ item }) => {
          const isResolved = Boolean(item.resolvedAt);
          return (
            <Pressable
              onPress={() => {
                if (item.plantId) {
                  router.push(`/plants/${item.plantId}` as Href);
                }
              }}
              style={[styles.card, { backgroundColor: theme.pn, borderColor: theme.bd }]}
            >
              <View style={styles.cardHeader}>
                <View style={styles.titleRow}>
                  <ShieldAlert size={18} color={isResolved ? theme.ac : '#E74C3C'} />
                  <Text style={[styles.problemTitle, { color: theme.tx }]}>{item.title}</Text>
                </View>
                <View
                  style={[
                    styles.statusBadge,
                    { backgroundColor: isResolved ? theme.ac3 : theme.warnBg },
                  ]}
                >
                  <Text
                    style={[
                      styles.statusText,
                      { color: isResolved ? theme.ac : theme.warnText },
                    ]}
                  >
                    {isResolved ? t('problems.statusResolved') : t('problems.statusActive')}
                  </Text>
                </View>
              </View>
              {item.plantName ? (
                <Text style={[styles.plantLabel, { color: theme.ac }]}>{item.plantName}</Text>
              ) : null}
              {item.description ? (
                <Text style={[styles.desc, { color: theme.mu }]}>{item.description}</Text>
              ) : null}
            </Pressable>
          );
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    marginBottom: 16,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  screenTitle: { fontSize: 18, fontWeight: '700' },
  listContent: { paddingHorizontal: 18, paddingBottom: 40 },
  card: {
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    marginBottom: 10,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 },
  problemTitle: { fontSize: 15, fontWeight: '700' },
  plantLabel: { fontSize: 12, fontWeight: '600', marginBottom: 2 },
  statusBadge: {
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 8,
  },
  statusText: { fontSize: 11, fontWeight: '700' },
  desc: { fontSize: 13, lineHeight: 18, marginTop: 4 },
  emptyCard: {
    padding: 30,
    borderRadius: 18,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 20,
    gap: 8,
  },
  emptyTitle: { fontSize: 16, fontWeight: '700', marginTop: 6 },
  muted: { fontSize: 13, textAlign: 'center', lineHeight: 18 },
});
