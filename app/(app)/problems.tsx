import { useCallback, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import type { ProblemListItemDto } from '@smart-garden/types';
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
import { useManualRefresh } from '@/src/hooks/use-manual-refresh';
import { useResponsiveLayout } from '@/src/hooks/use-responsive';
import { api } from '@/src/lib/api';
import { useTheme } from '@/src/theme/theme-context';
import { BotanicalBackdrop, CircleIconButton } from '@/src/components/ui/BotanicalChrome';
import { ArrowLeft, CheckCircle2, ShieldAlert } from 'lucide-react-native';

export default function ProblemsScreen() {
  const { theme } = useTheme();
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  const { horizontalPadding, contentContainerStyle } = useResponsiveLayout();

  const problemsQuery = useQuery({
    queryKey: ['problems', 'all'],
    queryFn: () => api.listAllProblems({ limit: 100 }),
    staleTime: 60_000,
  });

  const problems = useMemo(() => problemsQuery.data?.data ?? [], [problemsQuery.data?.data]);
  const { refreshing, onRefresh } = useManualRefresh(() => problemsQuery.refetch());

  const keyExtractor = useCallback((item: ProblemListItemDto) => item.id, []);

  const renderItem = useCallback(
    ({ item }: { item: ProblemListItemDto }) => {
      const isResolved = Boolean(item.resolvedAt) || item.status === 'RESOLVED';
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
    },
    [theme, t],
  );

  return (
    <BotanicalBackdrop style={{ paddingTop: insets.top + 12 }}>
      <View style={[contentContainerStyle, { flex: 1 }]}>
      {/* Top Bar */}
      <View style={[styles.topBar, { paddingHorizontal: horizontalPadding }]}>
        <CircleIconButton onPress={() => router.back()} size={40} accessibilityLabel={t('common.back')}>
          <ArrowLeft size={18} color={theme.tx} />
        </CircleIconButton>
        <Text style={[styles.screenTitle, { color: theme.tx }]} numberOfLines={1}>
          {t('problems.title')}
        </Text>
        <View style={{ width: 40, flexShrink: 0 }} />
      </View>

      <FlatList
        data={problems}
        keyExtractor={keyExtractor}
        renderItem={renderItem}
        contentContainerStyle={[
          styles.listContent,
          { paddingHorizontal: horizontalPadding, paddingBottom: Math.max(40, insets.bottom + 24) },
        ]}
        showsVerticalScrollIndicator={false}
        contentInsetAdjustmentBehavior="never"
        removeClippedSubviews={true}
        initialNumToRender={8}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={theme.ac}
            colors={[theme.ac]}
          />
        }
        ListEmptyComponent={
          isQueryWaiting(problemsQuery) ? (
            <FeedCardsSkeleton count={4} />
          ) : problemsQuery.isError && !problemsQuery.data ? (
            <QueryErrorCard
              error={problemsQuery.error}
              fallbackMessage={t('problems.loadError')}
              onRetry={() => void problemsQuery.refetch()}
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
      />
      </View>
    </BotanicalBackdrop>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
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
    flexShrink: 0,
  },
  screenTitle: { fontSize: 18, fontWeight: '700', flex: 1, textAlign: 'center' },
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
    gap: 8,
    marginBottom: 6,
  },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1, minWidth: 0 },
  problemTitle: { fontSize: 15, fontWeight: '700', flex: 1, minWidth: 0 },
  plantLabel: { fontSize: 12, fontWeight: '600', marginBottom: 2 },
  statusBadge: {
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 8,
    flexShrink: 0,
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
