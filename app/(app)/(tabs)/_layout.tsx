import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { Tabs } from 'expo-router';
import { useEffect, useRef, useState, type ComponentProps, type ReactNode } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ClipboardList, CloudSun, LayoutGrid, Menu, Trees } from 'lucide-react-native';
import { useI18n } from '@/src/i18n';
import { useTheme } from '@/src/theme/theme-context';
import { useDashboardSummary } from '@/src/hooks/use-dashboard-summary';
import { useResponsiveLayout } from '@/src/hooks/use-responsive';
import {
  TELEGRAM_TAB_PILL_SPRING,
  TELEGRAM_TAB_TRANSITION_SPEC,
  telegramTabSceneInterpolator,
} from '@/src/navigation/telegram-transitions';

type CustomTabBarProps = Parameters<NonNullable<ComponentProps<typeof Tabs>['tabBar']>>[0];

const BAR_PADDING = 5;

function AnimatedTabButton({
  isFocused,
  label,
  compactBar,
  badge,
  badgeColor,
  labelColor,
  icon,
  showFallbackPill,
  isDark,
  onPress,
}: {
  isFocused: boolean;
  label: string;
  compactBar: boolean;
  badge?: number | string;
  badgeColor: string;
  labelColor: string;
  icon: ReactNode;
  showFallbackPill: boolean;
  isDark: boolean;
  onPress: () => void;
}) {
  const scale = useSharedValue(isFocused ? 1.04 : 1);

  useEffect(() => {
    scale.value = withSpring(isFocused ? 1.04 : 1, TELEGRAM_TAB_PILL_SPRING);
  }, [isFocused, scale]);

  const animatedContentStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const innerContent = (
    <Animated.View style={[styles.tabContentInner, animatedContentStyle]}>
      <View style={styles.iconWrap}>
        {icon}
        {badge !== undefined ? (
          <View style={[styles.badge, { backgroundColor: badgeColor }]}>
            <Text style={styles.badgeText}>{String(badge)}</Text>
          </View>
        ) : null}
      </View>
      <Text
        numberOfLines={1}
        maxFontSizeMultiplier={1.1}
        style={[
          styles.label,
          isFocused && styles.labelActive,
          compactBar && styles.labelCompact,
          { color: labelColor },
        ]}
      >
        {label}
      </Text>
    </Animated.View>
  );

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={isFocused ? { selected: true } : undefined}
      accessibilityLabel={label}
      onPress={onPress}
      style={styles.tabItem}
    >
      {showFallbackPill ? (
        <LinearGradient
          colors={isDark ? ['#2d7f50', '#163825'] : ['#34995d', '#1f6e42']}
          start={{ x: 0.5, y: 0 }}
          end={{ x: 0.5, y: 1 }}
          style={[
            styles.activePill,
            compactBar && styles.activePillCompact,
            {
              borderColor: isDark ? 'rgba(92, 240, 150, 0.5)' : 'rgba(255, 255, 255, 0.35)',
            },
          ]}
        >
          {innerContent}
        </LinearGradient>
      ) : (
        <View style={[styles.inactivePill, compactBar && styles.activePillCompact]}>
          {innerContent}
        </View>
      )}
    </Pressable>
  );
}

function FloatingBotanicalTabBar({ state, descriptors, emitter, navigateToTab }: CustomTabBarProps) {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const { isCompact, isLandscape, isTablet, width } = useResponsiveLayout();
  const isDark = theme.name === 'dark';

  const [capsuleWidth, setCapsuleWidth] = useState(0);
  const innerWidth = Math.max(0, capsuleWidth - BAR_PADDING * 2);
  const slotWidth = state.routes.length > 0 ? innerWidth / state.routes.length : 0;

  const pillX = useSharedValue(0);
  const hasMeasuredRef = useRef(false);
  const prevSlotWidthRef = useRef(0);

  useEffect(() => {
    if (slotWidth <= 0) return;
    const targetX = state.index * slotWidth;
    if (!hasMeasuredRef.current || Math.abs(prevSlotWidthRef.current - slotWidth) > 0.5) {
      hasMeasuredRef.current = true;
      prevSlotWidthRef.current = slotWidth;
      pillX.value = targetX;
      return;
    }
    pillX.value = withSpring(targetX, TELEGRAM_TAB_PILL_SPRING);
  }, [state.index, slotWidth, pillX]);

  const slidingPillStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: pillX.value }],
  }));

  const horizontalMargin = Math.max(
    12,
    isLandscape ? Math.max(insets.left, insets.right) + 8 : 12,
    isTablet ? Math.round((width - 620) / 2) : 0,
  );
  const bottomMargin = Math.max(insets.bottom, 10);
  const compactBar = isLandscape || isCompact;

  return (
    <View
      pointerEvents="box-none"
      style={[
        styles.barOuter,
        {
          paddingBottom: bottomMargin,
          paddingHorizontal: horizontalMargin,
        },
      ]}
    >
      <View
        onLayout={(e) => {
          const next = e.nativeEvent.layout.width;
          setCapsuleWidth((prev) => (Math.abs(prev - next) < 0.5 ? prev : next));
        }}
        style={[
          styles.barCapsule,
          {
            backgroundColor: isDark ? 'rgba(13, 21, 17, 0.96)' : 'rgba(255, 255, 255, 0.97)',
            borderColor: isDark ? '#24362b' : '#d6e6db',
            shadowOpacity: isDark ? 0.5 : 0.14,
          },
        ]}
      >
        {slotWidth > 0 ? (
          <Animated.View
            pointerEvents="none"
            style={[
              styles.slidingPill,
              {
                width: slotWidth,
                borderColor: isDark ? 'rgba(92, 240, 150, 0.5)' : 'rgba(255, 255, 255, 0.35)',
              },
              slidingPillStyle,
            ]}
          >
            <LinearGradient
              colors={isDark ? ['#2d7f50', '#163825'] : ['#34995d', '#1f6e42']}
              start={{ x: 0.5, y: 0 }}
              end={{ x: 0.5, y: 1 }}
              style={StyleSheet.absoluteFill}
            />
          </Animated.View>
        ) : null}

        {state.routes.map((route, index) => {
          const { options } = descriptors[route.key];
          const label =
            typeof options.title === 'string'
              ? options.title
              : route.name;
          const isFocused = state.index === index;
          const badge = options.tabBarBadge;
          const activeColor = isDark ? '#5cf096' : '#ffffff';
          const inactiveColor = theme.mu;

          const onPress = () => {
            const event = emitter.emit({
              type: 'tabPress',
              target: route.key,
              canPreventDefault: true,
            });
            if (!isFocused && !event.defaultPrevented) {
              if (Platform.OS !== 'web') {
                void Haptics.selectionAsync().catch(() => {});
              }
              navigateToTab(route.key);
            }
          };

          const icon = options.tabBarIcon?.({
            focused: isFocused,
            color: isFocused ? activeColor : inactiveColor,
            size: compactBar ? 19 : 21,
          });

          return (
            <AnimatedTabButton
              key={route.key}
              isFocused={isFocused}
              label={label}
              compactBar={compactBar}
              badge={badge}
              badgeColor={isFocused ? theme.glow : theme.ac}
              labelColor={isFocused ? activeColor : inactiveColor}
              icon={icon}
              showFallbackPill={isFocused && slotWidth <= 0}
              isDark={isDark}
              onPress={onPress}
            />
          );
        })}
      </View>
    </View>
  );
}

export default function TabLayout() {
  const { t } = useI18n();
  const { theme } = useTheme();
  const summary = useDashboardSummary();
  const { isCompact, isLandscape } = useResponsiveLayout();
  const iconSize = isCompact ? 19 : isLandscape ? 19 : 21;

  const tasksBadge =
    summary.data?.tasksTodayCount && summary.data.tasksTodayCount > 0
      ? summary.data.tasksTodayCount
      : undefined;

  return (
    <Tabs
      tabBar={(props) => <FloatingBotanicalTabBar {...props} />}
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: theme.bg },
        transitionSpec: TELEGRAM_TAB_TRANSITION_SPEC,
        sceneStyleInterpolator: telegramTabSceneInterpolator,
      }}
    >
      <Tabs.Screen
        name="dashboard"
        options={{
          title: t('tabs.dashboard'),
          tabBarIcon: ({ color }) => <LayoutGrid size={iconSize} color={color} strokeWidth={2.2} />,
        }}
      />
      <Tabs.Screen
        name="gardens"
        options={{
          title: t('tabs.gardens'),
          tabBarIcon: ({ color }) => <Trees size={iconSize} color={color} strokeWidth={2.2} />,
        }}
      />
      <Tabs.Screen
        name="tasks"
        options={{
          title: t('tabs.tasks'),
          tabBarBadge: tasksBadge,
          tabBarIcon: ({ color }) => <ClipboardList size={iconSize} color={color} strokeWidth={2.2} />,
        }}
      />
      <Tabs.Screen
        name="weather"
        options={{
          title: t('tabs.weather'),
          tabBarIcon: ({ color }) => <CloudSun size={iconSize} color={color} strokeWidth={2.2} />,
        }}
      />
      <Tabs.Screen
        name="more"
        options={{
          title: t('tabs.more'),
          tabBarIcon: ({ color }) => <Menu size={iconSize} color={color} strokeWidth={2.2} />,
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  barOuter: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
  },
  barCapsule: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 30,
    borderWidth: 1,
    padding: BAR_PADDING,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowRadius: 20,
    elevation: 14,
  },
  slidingPill: {
    position: 'absolute',
    top: BAR_PADDING,
    bottom: BAR_PADDING,
    left: BAR_PADDING,
    borderRadius: 24,
    borderWidth: 1,
    overflow: 'hidden',
  },
  tabItem: {
    flex: 1,
    minWidth: 0,
  },
  tabContentInner: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  activePill: {
    borderRadius: 24,
    borderWidth: 1,
    paddingVertical: 8,
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inactivePill: {
    borderRadius: 24,
    paddingVertical: 8,
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  activePillCompact: {
    paddingVertical: 5,
  },
  iconWrap: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: {
    position: 'absolute',
    top: -4,
    right: -10,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: {
    color: '#06140c',
    fontSize: 9,
    fontWeight: '800',
  },
  label: {
    fontSize: 10,
    fontWeight: '600',
  },
  labelActive: {
    fontWeight: '700',
  },
  labelCompact: {
    fontSize: 9,
  },
});
