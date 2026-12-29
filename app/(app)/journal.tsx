import { useCallback, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import type { JournalListItemDto } from '@smart-garden/types';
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
import { ArrowLeft, Calendar, Camera, Wheat } from 'lucide-react-native';

export default function JournalScreen() {
  const { theme } = useTheme();
  const { t, locale } = useI18n();
  const insets = useSafeAreaInsets();
  const { horizontalPadding, contentContainerStyle } = useResponsiveLayout();

  const journalQuery = useQuery({
    queryKey: ['journal', 'all'],
    queryFn: () => api.listAllJournal({ limit: 100 }),
    staleTime: 60_000,
  });

  const entries = useMemo(() => journalQuery.data?.data ?? [], [journalQuery.data?.data]);
  const { refreshing, onRefresh } = useManualRefresh(() => journalQuery.refetch());

  const keyExtractor = useCallback((item: JournalListItemDto) => item.id, []);

  const renderItem = useCallback(
    ({ item }: { item: JournalListItemDto }) => (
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
          <Text style={[styles.plantTag, { color: theme.ac }]} numberOfLines={1}>
            {item.plantName || t('journal.entryTag')}
          </Text>
        </View>
        <Text style={[styles.cardTitle, { color: theme.tx }]}>{item.title}</Text>
        {item.description ? (
          <Text style={[styles.cardText, { color: theme.mu }]}>{item.description}</Text>
        ) : null}
      </Pressable>
    ),
    [theme, locale, t],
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
          {t('journal.title')}
        </Text>
        <Pressable
          style={[styles.harvestQuickBtn, { backgroundColor: '#D35400' }]}
          onPress={() => router.push('/harvests' as never)}
          accessibilityRole="button"
          accessibilityLabel={t('journal.harvestBtnA11y')}
        >
          <Wheat size={14} color="#ffffff" />
          <Text style={styles.harvestQuickBtnText} numberOfLines={1}>
            {t('journal.harvestBtn')}
          </Text>
        </Pressable>
      </View>

      <FlatList
        data={entries}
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
          isQueryWaiting(journalQuery) ? (
            <FeedCardsSkeleton count={4} />
          ) : journalQuery.isError && !journalQuery.data ? (
            <QueryErrorCard
              error={journalQuery.error}
              fallbackMessage={t('journal.loadError')}
              onRetry={() => void journalQuery.refetch()}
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
  harvestQuickBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    flexShrink: 0,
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
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  dateRow: { flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 0 },
  dateText: { fontSize: 13, fontWeight: '500' },
  plantTag: { fontSize: 13, fontWeight: '600', flexShrink: 1 },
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
