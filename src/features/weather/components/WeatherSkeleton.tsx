import { StyleSheet, View } from 'react-native';
import {
  SkeletonBox,
  SkeletonCircle,
  SkeletonLine,
  SkeletonPulseProvider,
  getSkeletonPalette,
} from '@/src/components/skeleton';
import { useTheme } from '@/src/theme/theme-context';

export function WeatherSkeleton() {
  const { theme } = useTheme();
  const palette = getSkeletonPalette(theme);

  return (
    <SkeletonPulseProvider>
      <View style={styles.container} testID="weather-skeleton">
        {/* Header Skeleton */}
        <SkeletonBox width={220} height={28} borderRadius={8} style={styles.headerBox} />
        <SkeletonBox width={160} height={16} borderRadius={6} tone="subtle" style={styles.subHeaderBox} />

        {/* Main Card Skeleton */}
        <View
          style={[
            styles.mainCard,
            {
              backgroundColor: palette.heroBg,
              borderColor: palette.cardBorder,
            },
          ]}
        >
          <View style={styles.topRow}>
            <View style={styles.topCol}>
              <SkeletonLine width={140} height={16} tone="accent" />
              <SkeletonBox width={90} height={40} borderRadius={10} />
              <SkeletonLine width={160} height={14} tone="subtle" />
            </View>
            <SkeletonCircle size={64} tone="accent" />
          </View>
          <View style={[styles.divider, { backgroundColor: palette.cardBorder }]} />
          <View style={styles.statsRow}>
            <SkeletonBox width={60} height={32} borderRadius={8} tone="subtle" />
            <SkeletonBox width={60} height={32} borderRadius={8} tone="subtle" />
            <SkeletonBox width={60} height={32} borderRadius={8} tone="subtle" />
          </View>
        </View>

        {/* Hourly Skeleton */}
        <SkeletonLine width={180} height={16} style={styles.hourlyTitle} />
        <View style={styles.hourlyRow}>
          {[1, 2, 3, 4].map((k) => (
            <View
              key={k}
              style={[
                styles.hourlyBox,
                { backgroundColor: palette.cardBg, borderColor: palette.cardBorder },
              ]}
            >
              <SkeletonLine width={36} height={12} tone="subtle" />
              <SkeletonCircle size={28} tone="accent" style={styles.circleSmall} />
              <SkeletonLine width={32} height={16} />
            </View>
          ))}
        </View>

        {/* Tips Skeleton */}
        <SkeletonLine width={220} height={16} style={styles.tipsTitle} />
        <View
          style={[
            styles.tipCard,
            { backgroundColor: palette.cardBg, borderColor: palette.cardBorder },
          ]}
        >
          <SkeletonBox width={42} height={42} borderRadius={12} tone="accent" />
          <View style={styles.tipContent}>
            <SkeletonLine width={140} height={15} />
            <SkeletonLine width="100%" height={12} tone="subtle" />
          </View>
        </View>
      </View>
    </SkeletonPulseProvider>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 18,
    paddingTop: 16,
  },
  headerBox: {
    marginBottom: 6,
  },
  subHeaderBox: {
    marginBottom: 16,
  },
  mainCard: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 20,
    marginBottom: 20,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  topCol: {
    gap: 8,
  },
  circleSmall: {
    marginVertical: 6,
  },
  divider: {
    height: 1,
    marginBottom: 16,
  },
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  hourlyTitle: {
    marginBottom: 12,
  },
  hourlyRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 20,
  },
  hourlyBox: {
    width: 72,
    height: 96,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tipsTitle: {
    marginVertical: 14,
  },
  tipCard: {
    flexDirection: 'row',
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    gap: 12,
  },
  tipContent: {
    flex: 1,
    gap: 6,
  },
});
