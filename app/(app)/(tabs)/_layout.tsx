import { Tabs } from 'expo-router';
import { Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LayoutDashboard, Trees, ClipboardList, CloudSun, Menu } from 'lucide-react-native';
import { useI18n } from '@/src/i18n';
import { useTheme } from '@/src/theme/theme-context';
import { useDashboardSummary } from '@/src/hooks/use-dashboard-summary';
import { useResponsiveLayout } from '@/src/hooks/use-responsive';

export default function TabLayout() {
  const { theme } = useTheme();
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  const summary = useDashboardSummary();
  const { width, isCompact, isTablet, isLandscape, isShortViewport } = useResponsiveLayout();
  const compactBar = isLandscape || isShortViewport;

  const iconSize = isCompact ? 20 : compactBar ? 19 : 22;
  const tabBarHeight = compactBar
    ? 50 + Math.max(insets.bottom, 4)
    : Platform.OS === 'ios'
      ? 88
      : 70 + (insets.bottom > 0 ? insets.bottom : 4);
  const tabBarHorizontalPad = Math.max(
    insets.left,
    insets.right,
    isTablet ? Math.round((width - 640) / 2) : 0,
  );

  const tasksBadge = summary.data?.tasksTodayCount && summary.data.tasksTodayCount > 0
    ? summary.data.tasksTodayCount
    : undefined;

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: theme.ac,
        tabBarInactiveTintColor: theme.mu,
        tabBarStyle: {
          backgroundColor: theme.pn,
          borderTopColor: theme.bd,
          borderTopWidth: 1,
          height: tabBarHeight,
          paddingBottom: insets.bottom > 0 ? insets.bottom : compactBar ? 4 : 8,
          paddingTop: compactBar ? 4 : 8,
          paddingHorizontal: tabBarHorizontalPad,
          elevation: 8,
          shadowColor: '#000',
          shadowOffset: { width: 0, height: -2 },
          shadowOpacity: theme.name === 'dark' ? 0.3 : 0.06,
          shadowRadius: 6,
        },
        tabBarItemStyle: {
          justifyContent: 'center',
          alignItems: 'center',
          paddingVertical: 2,
        },
        tabBarLabelStyle: {
          fontSize: isCompact ? 10 : 11,
          fontWeight: '600',
          marginTop: 2,
        },
      }}
    >
      <Tabs.Screen
        name="dashboard"
        options={{
          title: t('tabs.dashboard'),
          tabBarIcon: ({ color }) => <LayoutDashboard size={iconSize} color={color} strokeWidth={2.2} />,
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
          tabBarBadgeStyle: {
            backgroundColor: theme.ac,
            color: '#ffffff',
            fontSize: 10,
            fontWeight: '700',
          },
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
