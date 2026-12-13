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
import { ArrowLeft, Calendar, Camera, Wheat } from 'lucide-react-native';

export default function JournalScreen() {
  const { theme } = useTheme();
  const { t, locale } = useI18n();
  const insets = useSafeAreaInsets();

  const plantsQuery = useQuery({
    queryKey: ['plants', 'journal'],
    queryFn: () => api.listPlants({ limit: 30 }),
    staleTime: 60_000,
  });

  const plants = plantsQuery.data?.data ?? [];
  const plantIdsKey = plants.map((p) => p.id).join(',');

  const journalQuery = useQuery({
    queryKey: ['journal', 'all', plantIdsKey],
    queryFn: async () => {
      const settled = await Promise.allSettled(
        plants.map(async (p) => {
          const res = await api.listJournal(p.id);
          return res.data.map((entry) => ({
            ...entry,
            plantName: p.name,
          }));
        }),
      );
      const items = settled.flatMap((r) => (r.status === 'fulfilled' ? r.value : []));
      if (items.length === 0 && settled.length > 0 && settled.every((r) => r.status === 'rejected')) {
        const firstErr = settled[0];
        throw firstErr.status === 'rejected' ? firstErr.reason : new Error(t('journal.loadError'));
      }
      return items.sort(
        (a, b) =>
          new Date(b.observedAt || b.createdAt).getTime() -
          new Date(a.observedAt || a.createdAt).getTime(),
      );
    },
    enabled: plants.length > 0,
    staleTime: 60_000,
  });

  const entries = journalQuery.data ?? [];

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
        <Text style={[styles.screenTitle, { color: theme.tx }]}>{t('journal.title')}</Text>
        <Pressable
          style={[styles.harvestQuickBtn, { backgroundColor: '#D35400' }]}
          onPress={() => router.push('/harvests' as never)}
          accessibilityRole="button"
          accessibilityLabel={t('journal.harvestBtnA11y')}
        >
          <Wheat size={14} color="#ffffff" />
          <Text style={styles.harvestQuickBtnText}>{t('journal.harvestBtn')}</Text>
        </Pressable>
      </View>

      <FlatList
        data={entries}
        keyExtractor={(item) => item.id}
        contentContainerStyle={[
          styles.listContent,
          { paddingBottom: Math.max(40, insets.bottom + 24) },
        ]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={journalQuery.isRefetching || plantsQuery.isRefetching}
            onRefresh={() => {
              void plantsQuery.refetch();
              if (plants.length > 0) void journalQuery.refetch();
            }}
            tintColor={theme.ac}
          />
        }
        ListEmptyComponent={
          isQueryWaiting(journalQuery) || isQueryWaiting(plantsQuery) ? (
            <FeedCardsSkeleton count={4} />
          ) : (plantsQuery.isError && !plantsQuery.data) || (journalQuery.isError && !journalQuery.data) ? (
            <QueryErrorCard
              error={journalQuery.error ?? plantsQuery.error}
              fallbackMessage={t('journal.loadError')}
              onRetry={() => {
                void plantsQuery.refetch();
                if (plants.length > 0) void journalQuery.refetch();
              }}
            />
          ) : (
            <View style={[styles.emptyCard, { backgroundColor: theme.pn, borderColor: theme.bd }]}>
              <Camera size={40} color={theme.ac} />
              <Text style={[styles.emptyTitle, { color: theme.tx }]}>
                {t('journal.emptyTitle')}
              </Text>
              <Text style={[styles.muted, { color: theme.mu }]}>
                {t('journal.emptyHint')}
              </Text>
            </View>
          )
        }
        renderItem={({ item }) => (
          <Pressable
            onPress={() => {
              if (item.plantId) {
                router.push(`/plants/${item.plantId}` as Href);
              }
            }}
            style={[styles.card, { backgroundColor: theme.pn, borderColor: theme.bd }]}
          >
            <View style={styles.cardHeader}>
              <View style={styles.dateRow}>
                <Calendar size={14} color={theme.mu} />
                <Text style={[styles.dateText, { color: theme.mu }]}>
                  {new Date(item.observedAt).toLocaleDateString(locale)}
                </Text>
              </View>
              <Text style={[styles.plantTag, { color: theme.ac }]}>
                {item.plantName || t('journal.entryTag')}
              </Text>
            </View>
            <Text style={[styles.cardTitle, { color: theme.tx }]}>{item.title}</Text>
            {item.description ? (
              <Text style={[styles.cardText, { color: theme.mu }]}>{item.description}</Text>
            ) : null}
          </Pressable>
        )}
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
  harvestQuickBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 7,
    paddingHorizontal: 12,
    borderRadius: 10,
  },
  harvestQuickBtnText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '700',
  },
  listContent: { paddingHorizontal: 18, paddingBottom: 40 },
  card: {
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    marginBottom: 12,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  dateRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dateText: { fontSize: 13, fontWeight: '500' },
  plantTag: { fontSize: 13, fontWeight: '600' },
  cardTitle: { fontSize: 15, fontWeight: '700', marginBottom: 4 },
  cardText: { fontSize: 13, lineHeight: 18 },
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
