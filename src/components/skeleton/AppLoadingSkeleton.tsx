import { Platform, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@/src/theme/theme-context';
import {
  SkeletonBox,
  SkeletonCircle,
  SkeletonLine,
  SkeletonPulseProvider,
  getSkeletonPalette,
} from './Skeleton';

export interface AppLoadingSkeletonProps {
  /** Показувати імітацію нижньої панелі вкладок (для повноекранного завантаження додатку). */
  showTabBar?: boolean;
  /** Чи вмикати пульсацію елементів. */
  animated?: boolean;
  /** Чи враховувати верхній безпечний відступ (SafeArea). */
  includeSafeAreaTop?: boolean;
  /** Нижній внутрішній відступ основного вмісту. */
  contentBottomPadding?: number;
  testID?: string;
}

/**
 * Повноцінний скелет інтерфейсу Smart Garden (Огляд + показники + сади + панель навігації),
 * що використовується при холодному запуску або у фоні стану без інтернету.
 */
export function AppLoadingSkeleton({
  showTabBar = true,
  animated = true,
  includeSafeAreaTop = true,
  contentBottomPadding = 24,
  testID = 'app-loading-skeleton',
}: AppLoadingSkeletonProps) {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const palette = getSkeletonPalette(theme);

  const tabBarHeight = Platform.OS === 'ios' ? 88 : 70 + (insets.bottom > 0 ? insets.bottom : 4);

  return (
    <SkeletonPulseProvider animated={animated}>
      <View testID={testID} style={[styles.root, { backgroundColor: theme.bg }]}>
        <View
          style={[
            styles.content,
            {
              paddingTop: includeSafeAreaTop ? insets.top + 16 : 16,
              paddingBottom: contentBottomPadding,
            },
          ]}
        >
          {/* Header row */}
          <View style={styles.headerRow}>
            <View style={styles.headerText}>
              <SkeletonBox width={185} height={26} borderRadius={10} />
              <SkeletonLine width={245} height={13} tone="subtle" />
            </View>
            <SkeletonCircle size={40} tone="accent" />
          </View>

          {/* Hero weather & garden status card */}
          <View
            style={[
              styles.heroCard,
              {
                backgroundColor: palette.heroBg,
                borderColor: palette.cardBorder,
              },
            ]}
          >
            <View style={styles.heroTopRow}>
              <View style={styles.heroBadgeGroup}>
                <SkeletonCircle size={16} tone="accent" />
                <SkeletonLine width={96} height={12} tone="accent" />
              </View>
              <View style={styles.heroTempGroup}>
                <SkeletonCircle size={20} tone="accent" />
                <SkeletonLine width={68} height={14} tone="accent" />
              </View>
            </View>
            <View style={styles.heroAdviceLines}>
              <SkeletonLine width="92%" height={13} tone="base" />
              <SkeletonLine width="68%" height={13} tone="subtle" />
            </View>
          </View>

          {/* Quick action chips */}
          <View style={styles.quickActionsRow}>
            {[0, 1, 2].map((index) => (
              <View
                key={index}
                style={[
                  styles.quickChip,
                  {
                    backgroundColor: palette.cardBg,
                    borderColor: palette.cardBorder,
                  },
                ]}
              >
                <SkeletonCircle size={16} tone="accent" />
                <SkeletonLine width={52} height={12} tone="subtle" />
              </View>
            ))}
          </View>

          {/* Metrics 2x2 section */}
          <SkeletonLine width={145} height={17} style={styles.sectionTitle} />
          <View style={styles.metricsGrid}>
            {[0, 1, 2, 3].map((index) => (
              <View
                key={index}
                style={[
                  styles.metricCard,
                  {
                    backgroundColor: palette.cardBg,
                    borderColor: palette.cardBorder,
                  },
                ]}
              >
                <View style={styles.metricTop}>
                  <SkeletonBox width={36} height={36} borderRadius={10} tone="accent" />
                  <SkeletonBox width={36} height={24} borderRadius={8} />
                </View>
                <SkeletonLine width={index === 3 ? 112 : 76} height={13} tone="subtle" />
              </View>
            ))}
          </View>

          {/* Gardens list section */}
          <View style={styles.gardensHeader}>
            <SkeletonLine width={105} height={17} />
            <SkeletonLine width={68} height={13} tone="accent" />
          </View>

          {[0, 1].map((index) => (
            <View
              key={index}
              style={[
                styles.gardenCard,
                {
                  backgroundColor: palette.cardBg,
                  borderColor: palette.cardBorder,
                },
              ]}
            >
              <View style={styles.gardenCardTop}>
                <View style={styles.gardenTitleGroup}>
                  <SkeletonCircle size={20} tone="accent" />
                  <SkeletonLine width={index === 0 ? 150 : 124} height={16} />
                </View>
                <SkeletonBox width={16} height={16} borderRadius={6} tone="subtle" />
              </View>
              <SkeletonLine
                width={index === 0 ? '82%' : '64%'}
                height={13}
                tone="subtle"
                style={styles.gardenDesc}
              />
            </View>
          ))}
        </View>

        {/* Bottom Tab Bar skeleton */}
        {showTabBar ? (
          <View
            testID="app-skeleton-tabbar"
            style={[
              styles.tabBar,
              {
                height: tabBarHeight,
                paddingBottom: insets.bottom > 0 ? insets.bottom : 8,
                backgroundColor: palette.cardBg,
                borderTopColor: palette.cardBorder,
              },
            ]}
          >
            {[0, 1, 2, 3, 4].map((index) => (
              <View key={index} style={styles.tabItem}>
                <SkeletonBox
                  width={22}
                  height={22}
                  borderRadius={7}
                  tone={index === 0 ? 'accent' : 'subtle'}
                />
                <SkeletonLine
                  width={42}
                  height={10}
                  tone={index === 0 ? 'accent' : 'subtle'}
                />
              </View>
            ))}
          </View>
        ) : null}
      </View>
    </SkeletonPulseProvider>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  content: {
    flex: 1,
    paddingHorizontal: 18,
    overflow: 'hidden',
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
    gap: 12,
  },
  headerText: {
    flex: 1,
    gap: 8,
  },
  heroCard: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 16,
    marginBottom: 16,
    gap: 12,
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  heroBadgeGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  heroTempGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  heroAdviceLines: {
    gap: 7,
  },
  quickActionsRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 20,
  },
  quickChip: {
    flex: 1,
    height: 42,
    borderRadius: 12,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 8,
  },
  sectionTitle: {
    marginTop: 4,
    marginBottom: 12,
  },
  metricsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginBottom: 20,
  },
  metricCard: {
    flexBasis: '46%',
    flexGrow: 1,
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    gap: 10,
  },
  metricTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  gardensHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  gardenCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    marginBottom: 10,
  },
  gardenCardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  gardenTitleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  gardenDesc: {
    marginTop: 10,
  },
  tabBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    borderTopWidth: 1,
    paddingTop: 8,
    paddingHorizontal: 8,
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
});

