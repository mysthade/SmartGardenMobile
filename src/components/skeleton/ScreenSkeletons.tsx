import { StyleSheet, View } from 'react-native';
import { useTheme } from '@/src/theme/theme-context';
import {
  SkeletonBox,
  SkeletonCircle,
  SkeletonLine,
  SkeletonPulseProvider,
  getSkeletonPalette,
} from './Skeleton';

/**
 * Компактний скелет значення метрики на головному екрані.
 */
export function DashboardMetricSkeleton() {
  return <SkeletonBox width={36} height={24} borderRadius={8} />;
}

/**
 * Скелет списку карток садів на головному екрані.
 */
export function GardenCardsSkeleton({ count = 3 }: { count?: number }) {
  const { theme } = useTheme();
  const palette = getSkeletonPalette(theme);

  return (
    <SkeletonPulseProvider>
      <View style={styles.listGap}>
        {Array.from({ length: count }).map((_, index) => (
          <View
            key={index}
            style={[
              styles.card,
              { backgroundColor: palette.cardBg, borderColor: palette.cardBorder },
            ]}
          >
            <View style={styles.rowBetween}>
              <View style={styles.rowCenter}>
                <SkeletonCircle size={20} tone="accent" />
                <SkeletonLine width={index % 2 === 0 ? 150 : 120} height={16} />
              </View>
              <SkeletonBox width={16} height={16} borderRadius={6} tone="subtle" />
            </View>
            <SkeletonLine
              width={index % 2 === 0 ? '82%' : '65%'}
              height={13}
              tone="subtle"
              style={styles.mt10}
            />
          </View>
        ))}
      </View>
    </SkeletonPulseProvider>
  );
}

/**
 * Скелет горизонтального ряду чіпсів садів.
 */
export function GardenChipsSkeleton({ count = 3 }: { count?: number }) {
  const { theme } = useTheme();
  const palette = getSkeletonPalette(theme);

  return (
    <SkeletonPulseProvider>
      <View style={styles.chipsRow}>
        {Array.from({ length: count }).map((_, index) => (
          <View
            key={index}
            style={[
              styles.chipCard,
              {
                backgroundColor: index === 0 ? palette.heroBg : palette.cardBg,
                borderColor: palette.cardBorder,
              },
            ]}
          >
            <SkeletonCircle size={16} tone="accent" />
            <SkeletonLine width={index === 0 ? 74 : 58} height={13} tone={index === 0 ? 'accent' : 'base'} />
          </View>
        ))}
      </View>
    </SkeletonPulseProvider>
  );
}

/**
 * Скелет списку зон із вкладеними рядками рослин.
 */
export function ZonesListSkeleton({ count = 3 }: { count?: number }) {
  const { theme } = useTheme();
  const palette = getSkeletonPalette(theme);

  return (
    <SkeletonPulseProvider>
      <View style={styles.listGap}>
        {Array.from({ length: count }).map((_, index) => (
          <View
            key={index}
            style={[
              styles.zoneCard,
              { backgroundColor: palette.cardBg, borderColor: palette.cardBorder },
            ]}
          >
            <View style={styles.rowBetween}>
              <View style={styles.rowCenter}>
                <SkeletonBox width={36} height={36} borderRadius={10} tone="accent" />
                <View style={styles.gap6}>
                  <SkeletonLine width={135} height={16} />
                  <SkeletonLine width={88} height={12} tone="subtle" />
                </View>
              </View>
              <SkeletonBox width={64} height={28} borderRadius={9} tone="subtle" />
            </View>

            <View style={[styles.divider, { backgroundColor: palette.cardBorder }]} />

            {[0, 1].map((row) => (
              <View key={row} style={styles.plantRow}>
                <View style={styles.rowCenter}>
                  <SkeletonCircle size={26} tone="subtle" />
                  <View style={styles.gap5}>
                    <SkeletonLine width={row === 0 ? 118 : 96} height={14} />
                    <SkeletonLine width={72} height={11} tone="subtle" />
                  </View>
                </View>
                <SkeletonBox width={54} height={22} borderRadius={8} tone="accent" />
              </View>
            ))}
          </View>
        ))}
      </View>
    </SkeletonPulseProvider>
  );
}

/**
 * Скелет списку завдань та догляду.
 */
export function TasksListSkeleton({ count = 4 }: { count?: number }) {
  const { theme } = useTheme();
  const palette = getSkeletonPalette(theme);

  return (
    <SkeletonPulseProvider>
      <View style={styles.listGap}>
        {Array.from({ length: count }).map((_, index) => (
          <View
            key={index}
            style={[
              styles.taskCard,
              { backgroundColor: palette.cardBg, borderColor: palette.cardBorder },
            ]}
          >
            <View style={styles.taskLeft}>
              <SkeletonCircle size={24} tone="subtle" />
              <View style={styles.taskLines}>
                <SkeletonLine width={index % 2 === 0 ? '78%' : '62%'} height={15} />
                <SkeletonLine width="92%" height={12} tone="subtle" />
                <SkeletonLine width={82} height={11} tone="subtle" />
              </View>
            </View>
            <SkeletonBox width={36} height={36} borderRadius={10} tone="accent" />
          </View>
        ))}
      </View>
    </SkeletonPulseProvider>
  );
}

/**
 * Універсальний скелет стрічки карток (щоденник, проблеми, список садів планувальника).
 */
export function FeedCardsSkeleton({ count = 4 }: { count?: number }) {
  const { theme } = useTheme();
  const palette = getSkeletonPalette(theme);

  return (
    <SkeletonPulseProvider>
      <View style={styles.listGap}>
        {Array.from({ length: count }).map((_, index) => (
          <View
            key={index}
            style={[
              styles.card,
              { backgroundColor: palette.cardBg, borderColor: palette.cardBorder },
            ]}
          >
            <View style={styles.rowBetween}>
              <SkeletonLine width={94} height={12} tone="subtle" />
              <SkeletonBox width={74} height={20} borderRadius={8} tone="accent" />
            </View>
            <SkeletonLine width={index % 2 === 0 ? '72%' : '58%'} height={16} style={styles.mt10} />
            <SkeletonLine width="94%" height={12} tone="subtle" style={styles.mt8} />
          </View>
        ))}
      </View>
    </SkeletonPulseProvider>
  );
}

/**
 * Скелет екрана аналітики продуктивності саду.
 */
export function AnalyticsSkeleton() {
  const { theme } = useTheme();
  const palette = getSkeletonPalette(theme);

  return (
    <SkeletonPulseProvider>
      <View style={styles.analyticsContainer}>
        {/* Harvest hero banner */}
        <View
          style={[
            styles.card,
            styles.rowBetween,
            { backgroundColor: palette.heroBg, borderColor: palette.cardBorder },
          ]}
        >
          <View style={styles.rowCenter}>
            <SkeletonBox width={42} height={42} borderRadius={12} tone="accent" />
            <View style={styles.gap6}>
              <SkeletonLine width={175} height={15} />
              <SkeletonLine width={145} height={12} tone="subtle" />
            </View>
          </View>
          <SkeletonBox width={16} height={16} borderRadius={6} tone="subtle" />
        </View>

        {/* 2x2 KPI Grid */}
        <View style={styles.kpiGrid}>
          {[0, 1, 2, 3].map((index) => (
            <View
              key={index}
              style={[
                styles.kpiCard,
                { backgroundColor: palette.cardBg, borderColor: palette.cardBorder },
              ]}
            >
              <SkeletonCircle size={22} tone="accent" />
              <SkeletonBox width={54} height={24} borderRadius={8} />
              <SkeletonLine width="84%" height={12} tone="subtle" />
            </View>
          ))}
        </View>

        {/* Monthly bar chart card */}
        <View
          style={[
            styles.card,
            { backgroundColor: palette.cardBg, borderColor: palette.cardBorder },
          ]}
        >
          <View style={styles.rowBetween}>
            <SkeletonLine width={165} height={16} />
            <SkeletonLine width={72} height={12} tone="subtle" />
          </View>
          <View style={styles.barsRow}>
            {[42, 74, 56, 86, 62].map((barHeight, index) => (
              <View key={index} style={styles.barCol}>
                <SkeletonBox width={22} height={barHeight} borderRadius={6} tone="accent" />
                <SkeletonLine width={28} height={10} tone="subtle" />
              </View>
            ))}
          </View>
        </View>

        {/* Progress bars card */}
        <View
          style={[
            styles.card,
            { backgroundColor: palette.cardBg, borderColor: palette.cardBorder },
          ]}
        >
          <SkeletonLine width={180} height={16} style={styles.mb14} />
          {[0, 1, 2].map((index) => (
            <View key={index} style={styles.progressItem}>
              <View style={styles.rowBetween}>
                <SkeletonLine width={125} height={13} />
                <SkeletonLine width={34} height={13} tone="subtle" />
              </View>
              <SkeletonBox width="100%" height={8} borderRadius={4} tone="subtle" />
            </View>
          ))}
        </View>
      </View>
    </SkeletonPulseProvider>
  );
}

const styles = StyleSheet.create({
  listGap: {
    gap: 10,
  },
  card: {
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
  },
  zoneCard: {
    padding: 16,
    borderRadius: 18,
    borderWidth: 1,
    gap: 12,
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  rowCenter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  gap5: {
    gap: 5,
  },
  gap6: {
    gap: 6,
  },
  mt8: {
    marginTop: 8,
  },
  mt10: {
    marginTop: 10,
  },
  mb14: {
    marginBottom: 14,
  },
  chipsRow: {
    flexDirection: 'row',
    paddingHorizontal: 18,
    gap: 8,
    marginBottom: 14,
  },
  chipCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 999,
    borderWidth: 1,
  },
  divider: {
    height: 1,
  },
  plantRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 4,
  },
  taskCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    gap: 12,
  },
  taskLeft: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    flex: 1,
    gap: 12,
  },
  taskLines: {
    flex: 1,
    gap: 7,
  },
  analyticsContainer: {
    gap: 16,
  },
  kpiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  kpiCard: {
    flexBasis: '46%',
    flexGrow: 1,
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    gap: 8,
  },
  barsRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-around',
    height: 118,
    paddingTop: 14,
  },
  barCol: {
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 6,
  },
  progressItem: {
    gap: 6,
    marginBottom: 12,
  },
});

