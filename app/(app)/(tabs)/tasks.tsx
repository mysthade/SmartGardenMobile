import { useCallback, useEffect, useMemo, useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { TaskDto } from '@smart-garden/types';
import {
  Alert,
  FlatList,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { QueryErrorCard } from '@/src/components/QueryErrorCard';
import { TasksListSkeleton, isQueryWaiting } from '@/src/components/skeleton';
import { AddTaskModal } from '@/src/features/tasks/components/AddTaskModal';
import {
  formatTaskDueDate,
  isTaskDone,
  isTaskOverdue,
  sortTasks,
} from '@/src/features/tasks/lib/task-helpers';
import { useManualRefresh } from '@/src/hooks/use-manual-refresh';
import { useResponsiveLayout } from '@/src/hooks/use-responsive';
import { useI18n } from '@/src/i18n';
import { api } from '@/src/lib/api';
import { formatApiError } from '@/src/lib/api-errors';
import { useTheme } from '@/src/theme/theme-context';
import { BotanicalBackdrop } from '@/src/components/ui/BotanicalChrome';
import { type ThemeTokens } from '@/src/theme/tokens';
import {
  Bug,
  Calendar,
  CheckCircle2,
  Circle,
  ClipboardList,
  Droplets,
  Plus,
  Scissors,
  Sparkles,
  Sprout,
  Trash2,
  Wheat,
} from 'lucide-react-native';

type FilterType = 'all' | 'pending' | 'completed';

export default function TasksScreen() {
  const { theme } = useTheme();
  const { t, locale } = useI18n();
  const insets = useSafeAreaInsets();
  const { isCompact, horizontalPadding, contentContainerStyle } = useResponsiveLayout();
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState<FilterType>('pending');
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [presetTitle, setPresetTitle] = useState<string | undefined>(undefined);
  const { preset } = useLocalSearchParams<{ preset?: string }>();

  useEffect(() => {
    if (preset === 'watering') {
      setPresetTitle(t('tasks.presetWatering'));
      setIsAddOpen(true);
      router.setParams({ preset: undefined });
    }
  }, [preset, t]);

  const tasksQuery = useQuery({
    queryKey: ['tasks', 'list'],
    queryFn: () => api.listTasks({ limit: 50 }),
    staleTime: 30_000,
  });

  const gardensQuery = useQuery({
    queryKey: ['gardens', 'list'],
    queryFn: () => api.listGardens({ limit: 50 }),
    staleTime: 60_000,
  });

  const { refreshing, onRefresh } = useManualRefresh(() => tasksQuery.refetch());

  const completeMutation = useMutation({
    mutationFn: ({ taskId, nextDone }: { taskId: string; nextDone: boolean }) =>
      api.updateTask(taskId, { status: nextDone ? 'DONE' : 'TODO' }),
    onMutate: async ({ taskId, nextDone }) => {
      await queryClient.cancelQueries({ queryKey: ['tasks', 'list'] });
      const previousTasks = queryClient.getQueryData(['tasks', 'list']);
      const nowIso = new Date().toISOString();
      queryClient.setQueryData(['tasks', 'list'], (old: typeof tasksQuery.data) => {
        if (!old || !old.data) return old;
        return {
          ...old,
          data: old.data.map((task) =>
            task.id === taskId
              ? {
                  ...task,
                  status: nextDone ? ('DONE' as const) : ('TODO' as const),
                  completedAt: nextDone ? nowIso : null,
                }
              : task,
          ),
        };
      });
      return { previousTasks };
    },
    onError: (err, _vars, context) => {
      if (context?.previousTasks) {
        queryClient.setQueryData(['tasks', 'list'], context.previousTasks);
      }
      Alert.alert(t('common.error'), formatApiError(err, t('tasks.updateError')));
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: ['tasks'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (taskId: string) => api.deleteTask(taskId),
    onMutate: async (taskId) => {
      await queryClient.cancelQueries({ queryKey: ['tasks', 'list'] });
      const previousTasks = queryClient.getQueryData(['tasks', 'list']);
      queryClient.setQueryData(['tasks', 'list'], (old: typeof tasksQuery.data) => {
        if (!old || !old.data) return old;
        return {
          ...old,
          data: old.data.filter((task) => task.id !== taskId),
        };
      });
      return { previousTasks };
    },
    onError: (err, _vars, context) => {
      if (context?.previousTasks) {
        queryClient.setQueryData(['tasks', 'list'], context.previousTasks);
      }
      Alert.alert(t('common.error'), formatApiError(err, t('tasks.deleteError')));
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: ['tasks'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });

  const confirmDelete = useCallback(
    (task: TaskDto) => {
      Alert.alert(
        t('tasks.deleteTitle'),
        t('tasks.deleteMsg', { title: task.title }),
        [
          { text: t('common.cancel'), style: 'cancel' },
          {
            text: t('common.delete'),
            style: 'destructive',
            onPress: () => deleteMutation.mutate(task.id),
          },
        ],
      );
    },
    [deleteMutation, t],
  );

  const allTasks = useMemo(() => tasksQuery.data?.data ?? [], [tasksQuery.data?.data]);
  const gardens = useMemo(() => gardensQuery.data?.data ?? [], [gardensQuery.data?.data]);

  const { pendingCount, completedCount } = useMemo(() => {
    let completed = 0;
    for (const item of allTasks) {
      if (isTaskDone(item)) completed += 1;
    }
    return {
      pendingCount: allTasks.length - completed,
      completedCount: completed,
    };
  }, [allTasks]);

  const filteredTasks = useMemo(() => {
    const filtered = allTasks.filter((task) => {
      const done = isTaskDone(task);
      if (filter === 'pending') return !done;
      if (filter === 'completed') return done;
      return true;
    });
    return sortTasks(filtered);
  }, [allTasks, filter]);

  const getTaskIcon = useCallback(
    (title?: string) => {
      const normalized = title?.toLowerCase() ?? '';
      if (normalized.includes('полив') || normalized.includes('полит') || normalized.includes('water')) {
        return <Droplets size={18} color="#2980B9" />;
      }
      if (normalized.includes('обріз') || normalized.includes('prun')) {
        return <Scissors size={18} color="#8E44AD" />;
      }
      if (
        normalized.includes('піджив') ||
        normalized.includes('добрив') ||
        normalized.includes('fertiliz')
      ) {
        return <Sprout size={18} color="#2E7D32" />;
      }
      if (
        normalized.includes('шкідн') ||
        normalized.includes('оброб') ||
        normalized.includes('хвороб') ||
        normalized.includes('pest')
      ) {
        return <Bug size={18} color="#C0392B" />;
      }
      if (normalized.includes('збір') || normalized.includes('harvest')) {
        return <Wheat size={18} color="#D35400" />;
      }
      return <ClipboardList size={18} color={theme.ac} />;
    },
    [theme.ac],
  );

  const keyExtractor = useCallback((item: TaskDto) => item.id, []);

  const renderItem = useCallback(
    ({ item }: { item: TaskDto }) => {
      const isDone = isTaskDone(item);
      const overdue = isTaskOverdue(item);
      const dueLabel = formatTaskDueDate(item.dueAt, locale);
      const showPriority = !isDone && (item.priority === 'HIGH' || item.priority === 'URGENT');

      return (
        <Pressable
          style={[
            styles.taskCard,
            {
              backgroundColor: theme.pn,
              borderColor: overdue ? `${theme.danger}66` : theme.bd,
              opacity: isDone ? 0.68 : 1,
            },
          ]}
          onPress={() => {
            completeMutation.mutate({ taskId: item.id, nextDone: !isDone });
          }}
        >
          <View style={styles.taskLeft}>
            <View style={styles.checkboxWrap}>
              {isDone ? (
                <CheckCircle2 size={24} color={theme.ac} />
              ) : (
                <Circle size={24} color={overdue ? theme.danger : theme.mu} />
              )}
            </View>
            <View style={styles.taskTextWrap}>
              <Text
                style={[
                  styles.taskTitle,
                  {
                    color: theme.tx,
                    textDecorationLine: isDone ? 'line-through' : 'none',
                  },
                ]}
              >
                {item.title}
              </Text>
              {item.description ? (
                <Text style={[styles.taskDesc, { color: theme.mu }]} numberOfLines={2}>
                  {item.description}
                </Text>
              ) : null}
              {dueLabel || showPriority ? (
                <View style={styles.metaRow}>
                  {dueLabel ? (
                    <View style={styles.dateRow}>
                      <Calendar size={12} color={overdue ? theme.danger : theme.mu} />
                      <Text
                        style={[
                          styles.dateText,
                          {
                            color: overdue ? theme.danger : theme.mu,
                            fontWeight: overdue ? '700' : '500',
                          },
                        ]}
                      >
                        {dueLabel}
                      </Text>
                    </View>
                  ) : null}
                  {overdue ? (
                    <View
                      style={[
                        styles.metaBadge,
                        { backgroundColor: `${theme.danger}1A` },
                      ]}
                    >
                      <Text style={[styles.metaBadgeText, { color: theme.danger }]}>
                        {t('tasks.overdueBadge')}
                      </Text>
                    </View>
                  ) : null}
                  {showPriority ? (
                    <View
                      style={[
                        styles.metaBadge,
                        {
                          backgroundColor:
                            item.priority === 'URGENT'
                              ? `${theme.danger}1A`
                              : '#F59E0B22',
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.metaBadgeText,
                          {
                            color:
                              item.priority === 'URGENT' ? theme.danger : '#B45309',
                          },
                        ]}
                      >
                        {item.priority === 'URGENT'
                          ? t('tasks.priority.URGENT')
                          : t('tasks.priority.HIGH')}
                      </Text>
                    </View>
                  ) : null}
                </View>
              ) : null}
            </View>
          </View>

          <View style={styles.taskRight}>
            <View style={[styles.iconTag, { backgroundColor: theme.mutedSurface }]}>
              {getTaskIcon(item.title)}
            </View>
            <Pressable
              hitSlop={8}
              onPress={(e) => {
                e.stopPropagation();
                confirmDelete(item);
              }}
              accessibilityLabel={t('tasks.deleteA11y')}
              style={[styles.deleteBtn, { borderColor: theme.bd }]}
            >
              <Trash2 size={16} color={theme.danger} />
            </Pressable>
          </View>
        </Pressable>
      );
    },
    [theme, locale, t, getTaskIcon, completeMutation, confirmDelete],
  );

  const renderEmpty = () => {
    if (isQueryWaiting(tasksQuery)) {
      return <TasksListSkeleton count={4} />;
    }
    if (tasksQuery.isError && !tasksQuery.data) {
      return (
        <QueryErrorCard
          error={tasksQuery.error}
          fallbackMessage={t('tasks.loadError')}
          onRetry={() => void tasksQuery.refetch()}
        />
      );
    }

    const isNoTasksAtAll = allTasks.length === 0;
    const isCompletedEmpty = !isNoTasksAtAll && filter === 'completed';

    const emptyIcon = isNoTasksAtAll ? (
      <ClipboardList size={30} color={theme.ac} />
    ) : isCompletedEmpty ? (
      <CheckCircle2 size={30} color={theme.ac} />
    ) : (
      <Sparkles size={30} color={theme.ac} />
    );

    const emptyTitle = isNoTasksAtAll
      ? t('tasks.emptyAll')
      : isCompletedEmpty
        ? t('tasks.emptyCompleted')
        : t('tasks.emptyPending');

    const emptyHint = isNoTasksAtAll
      ? t('tasks.emptyHint')
      : isCompletedEmpty
        ? t('tasks.emptyCompletedHint')
        : t('tasks.emptyPendingHint');

    const showCta = !isCompletedEmpty;

    return (
      <View style={[styles.emptyCard, { backgroundColor: theme.pn, borderColor: theme.bd }]}>
        <View style={[styles.emptyIconCircle, { backgroundColor: `${theme.ac}16` }]}>
          {emptyIcon}
        </View>
        <Text
          maxFontSizeMultiplier={1.3}
          style={[styles.emptyTitle, { color: theme.tx }]}
        >
          {emptyTitle}
        </Text>
        <Text
          maxFontSizeMultiplier={1.3}
          style={[styles.muted, { color: theme.mu }]}
        >
          {emptyHint}
        </Text>
        {showCta ? (
          <Pressable
            onPress={() => setIsAddOpen(true)}
            style={[styles.emptyCtaBtn, { backgroundColor: theme.ac }]}
          >
            <Plus size={16} color="#ffffff" />
            <Text style={styles.emptyCtaText}>{t('tasks.createCta')}</Text>
          </Pressable>
        ) : null}
      </View>
    );
  };

  return (
    <BotanicalBackdrop style={{ paddingTop: insets.top + 16 }}>
      <View style={[contentContainerStyle, styles.flex1]}>
        {/* Header */}
        <View style={[styles.header, { paddingHorizontal: horizontalPadding }]}>
          <View style={styles.headerTextWrap}>
            <Text style={[styles.title, { color: theme.tx, fontSize: isCompact ? 21 : 24 }]}>
              {t('tasks.title')}
            </Text>
            <Text style={[styles.subtitle, { color: theme.mu }]}>
              {t('tasks.subtitle')}
            </Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('tasks.addBtnA11y')}
            onPress={() => {
              setPresetTitle(undefined);
              setIsAddOpen(true);
            }}
            style={[styles.addBtn, { backgroundColor: theme.ac }]}
          >
            <Plus size={16} color="#ffffff" />
            <Text style={styles.addBtnText}>{t('tasks.addBtn')}</Text>
          </Pressable>
        </View>

        {/* Filter Tabs (single horizontal line) */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.filterScroll}
          contentContainerStyle={[
            styles.filterRow,
            { paddingHorizontal: horizontalPadding, gap: isCompact ? 6 : 8 },
          ]}
        >
          <FilterChip
            label={t('tasks.filterPending')}
            count={pendingCount}
            active={filter === 'pending'}
            onPress={() => setFilter('pending')}
            theme={theme}
          />
          <FilterChip
            label={t('tasks.filterAll')}
            count={allTasks.length}
            active={filter === 'all'}
            onPress={() => setFilter('all')}
            theme={theme}
          />
          <FilterChip
            label={t('tasks.filterCompleted')}
            count={completedCount}
            active={filter === 'completed'}
            onPress={() => setFilter('completed')}
            theme={theme}
          />
        </ScrollView>

        {/* Task List */}
        <FlatList
          data={filteredTasks}
          keyExtractor={keyExtractor}
          renderItem={renderItem}
          contentContainerStyle={[
            styles.listContent,
            {
              paddingHorizontal: horizontalPadding,
              paddingBottom: Math.max(116, insets.bottom + 104),
            },
          ]}
          showsVerticalScrollIndicator={false}
          contentInsetAdjustmentBehavior="never"
          initialNumToRender={10}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              colors={[theme.ac]}
              tintColor={theme.ac}
            />
          }
          ListEmptyComponent={renderEmpty}
        />
      </View>

      <AddTaskModal
        visible={isAddOpen}
        onClose={() => {
          setIsAddOpen(false);
          setPresetTitle(undefined);
        }}
        gardens={gardens}
        initialTitle={presetTitle}
        theme={theme}
      />
    </BotanicalBackdrop>
  );
}

function FilterChip({
  label,
  count,
  active,
  onPress,
  theme,
}: {
  label: string;
  count: number;
  active: boolean;
  onPress: () => void;
  theme: ThemeTokens;
}) {
  return (
    <Pressable
      style={[
        styles.filterChip,
        {
          backgroundColor: active ? theme.ac : theme.pn,
          borderColor: active ? theme.ac : theme.bd,
        },
      ]}
      onPress={onPress}
    >
      <Text
        numberOfLines={1}
        style={[styles.filterChipText, { color: active ? '#ffffff' : theme.tx }]}
      >
        {label} ({count})
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  flex1: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    marginBottom: 14,
  },
  headerTextWrap: { flex: 1, minWidth: 0 },
  title: { fontSize: 24, fontWeight: '800' },
  subtitle: { fontSize: 13, marginTop: 4 },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
    minHeight: 40,
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 12,
  },
  addBtnText: { color: '#ffffff', fontSize: 13, fontWeight: '700' },
  filterScroll: { flexGrow: 0, marginBottom: 14 },
  filterRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  filterChip: {
    paddingVertical: 8,
    paddingHorizontal: 13,
    borderRadius: 12,
    borderWidth: 1,
  },
  filterChipText: { fontSize: 13, fontWeight: '600' },
  listContent: { paddingBottom: 40 },
  taskCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
    marginBottom: 10,
    gap: 8,
  },
  taskLeft: { flexDirection: 'row', alignItems: 'flex-start', flex: 1, minWidth: 0, gap: 12 },
  checkboxWrap: { paddingTop: 2, flexShrink: 0 },
  taskTextWrap: { flex: 1, minWidth: 0 },
  taskTitle: { fontSize: 15, fontWeight: '700' },
  taskDesc: { fontSize: 13, marginTop: 4, lineHeight: 18 },
  metaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
    marginTop: 6,
  },
  dateRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  dateText: { fontSize: 12 },
  metaBadge: {
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  metaBadgeText: { fontSize: 11, fontWeight: '700' },
  taskRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexShrink: 0,
  },
  iconTag: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  deleteBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyCard: {
    paddingVertical: 32,
    paddingHorizontal: 24,
    borderRadius: 18,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 12,
    gap: 10,
  },
  emptyIconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  emptyTitle: {
    fontSize: 17,
    fontWeight: '800',
    textAlign: 'center',
  },
  muted: { fontSize: 13, textAlign: 'center', lineHeight: 19 },
  emptyCtaBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 8,
    paddingHorizontal: 18,
    paddingVertical: 11,
    borderRadius: 12,
    minHeight: 42,
  },
  emptyCtaText: { color: '#ffffff', fontSize: 14, fontWeight: '700' },
});
