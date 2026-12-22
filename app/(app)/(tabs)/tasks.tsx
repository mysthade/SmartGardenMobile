import { useCallback, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { TaskDto } from '@smart-garden/types';
import {
  Alert,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { QueryErrorCard } from '@/src/components/QueryErrorCard';
import { TasksListSkeleton, isQueryWaiting } from '@/src/components/skeleton';
import { useI18n } from '@/src/i18n';
import { useResponsiveLayout } from '@/src/hooks/use-responsive';
import { api } from '@/src/lib/api';
import { formatApiError } from '@/src/lib/api-errors';
import { useTheme } from '@/src/theme/theme-context';
import { type ThemeTokens } from '@/src/theme/tokens';
import {
  ClipboardList,
  CheckCircle2,
  Circle,
  Droplets,
  Calendar,
  Sparkles,
  Scissors,
  Wheat,
} from 'lucide-react-native';

type FilterType = 'all' | 'pending' | 'completed';

function isTaskDone(task: Pick<TaskDto, 'completedAt' | 'status'>): boolean {
  return Boolean(task.completedAt) || task.status === 'DONE';
}

export default function TasksScreen() {
  const { theme } = useTheme();
  const { t, locale } = useI18n();
  const insets = useSafeAreaInsets();
  const { isCompact, horizontalPadding, contentContainerStyle } = useResponsiveLayout();
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState<FilterType>('pending');

  const tasksQuery = useQuery({
    queryKey: ['tasks', 'list'],
    queryFn: () => api.listTasks({ limit: 50 }),
    staleTime: 30_000,
  });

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

  const allTasks = useMemo(() => tasksQuery.data?.data ?? [], [tasksQuery.data?.data]);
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

  const filteredTasks = useMemo(
    () =>
      allTasks.filter((task) => {
        const done = isTaskDone(task);
        if (filter === 'pending') return !done;
        if (filter === 'completed') return done;
        return true;
      }),
    [allTasks, filter],
  );

  const getTaskIcon = useCallback(
    (type?: string) => {
      const normalized = type?.toLowerCase() ?? '';
      if (normalized.includes('полив') || normalized.includes('water')) {
        return <Droplets size={18} color="#2980B9" />;
      }
      if (normalized.includes('обріз') || normalized.includes('prun')) {
        return <Scissors size={18} color="#8E44AD" />;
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
      return (
        <Pressable
          style={[
            styles.taskCard,
            {
              backgroundColor: theme.pn,
              borderColor: theme.bd,
              opacity: isDone ? 0.65 : 1,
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
                <Circle size={24} color={theme.mu} />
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
              {item.dueAt ? (
                <View style={styles.dateRow}>
                  <Calendar size={12} color={theme.mu} />
                  <Text style={[styles.dateText, { color: theme.mu }]}>
                    {new Date(item.dueAt).toLocaleDateString(locale)}
                  </Text>
                </View>
              ) : null}
            </View>
          </View>
          <View style={[styles.iconTag, { backgroundColor: theme.mutedSurface }]}>
            {getTaskIcon(item.title)}
          </View>
        </Pressable>
      );
    },
    [theme, locale, getTaskIcon, completeMutation],
  );

  return (
    <View style={[styles.screen, { backgroundColor: theme.bg, paddingTop: insets.top + 16 }]}>
      <View style={[contentContainerStyle, { flex: 1 }]}>
      {/* Header */}
      <View style={[styles.header, { paddingHorizontal: horizontalPadding }]}>
        <View>
          <Text style={[styles.title, { color: theme.tx, fontSize: isCompact ? 21 : 24 }]}>
            {t('tasks.title')}
          </Text>
          <Text style={[styles.subtitle, { color: theme.mu }]}>
            {t('tasks.subtitle')}
          </Text>
        </View>
      </View>

      {/* Filter Tabs */}
      <View style={[styles.filterRow, { paddingHorizontal: horizontalPadding, gap: isCompact ? 6 : 8 }]}>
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
      </View>

      {/* Task List */}
      <FlatList
        data={filteredTasks}
        keyExtractor={keyExtractor}
        renderItem={renderItem}
        contentContainerStyle={[
          styles.listContent,
          {
            paddingHorizontal: horizontalPadding,
            paddingBottom: Math.max(40, insets.bottom + 24),
          },
        ]}
        showsVerticalScrollIndicator={false}
        removeClippedSubviews={true}
        initialNumToRender={10}
        refreshControl={
          <RefreshControl
            refreshing={tasksQuery.isRefetching}
            onRefresh={() => void tasksQuery.refetch()}
            tintColor={theme.ac}
          />
        }
        ListEmptyComponent={
          isQueryWaiting(tasksQuery) ? (
            <TasksListSkeleton count={4} />
          ) : tasksQuery.isError && !tasksQuery.data ? (
            <QueryErrorCard
              error={tasksQuery.error}
              fallbackMessage={t('tasks.loadError')}
              onRetry={() => void tasksQuery.refetch()}
            />
          ) : (
            <View style={[styles.emptyCard, { backgroundColor: theme.pn, borderColor: theme.bd }]}>
              <Sparkles size={36} color={theme.ac} />
              <Text style={[styles.emptyTitle, { color: theme.tx }]}>
                {filter === 'pending'
                  ? t('tasks.emptyPending')
                  : t('tasks.emptyAll')}
              </Text>
              <Text style={[styles.muted, { color: theme.mu }]}>
                {t('tasks.emptyHint')}
              </Text>
            </View>
          )
        }
      />
      </View>
    </View>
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
      <Text style={[styles.filterChipText, { color: active ? '#ffffff' : theme.tx }]}>
        {label} ({count})
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  header: { paddingHorizontal: 18, marginBottom: 12 },
  title: { fontSize: 24, fontWeight: '800' },
  subtitle: { fontSize: 13, marginTop: 4 },
  filterRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: 18,
    gap: 8,
    marginBottom: 16,
  },
  filterChip: {
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  filterChipText: { fontSize: 13, fontWeight: '600' },
  listContent: { paddingHorizontal: 18, paddingBottom: 40 },
  taskCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    marginBottom: 10,
  },
  taskLeft: { flexDirection: 'row', alignItems: 'flex-start', flex: 1, minWidth: 0, gap: 12 },
  checkboxWrap: { paddingTop: 2, flexShrink: 0 },
  taskTextWrap: { flex: 1, minWidth: 0 },
  taskTitle: { fontSize: 15, fontWeight: '700' },
  taskDesc: { fontSize: 13, marginTop: 4, lineHeight: 18 },
  dateRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 6 },
  dateText: { fontSize: 12 },
  iconTag: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 8,
    flexShrink: 0,
  },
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
