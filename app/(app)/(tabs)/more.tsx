import { router } from 'expo-router';
import { Alert, Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LanguageSegmentControl } from '@/src/components/LanguageSwitcher';
import { useAuth } from '@/src/features/auth/auth-context';
import { useSyncedLanguage } from '@/src/hooks/use-synced-language';
import { useResponsiveLayout } from '@/src/hooks/use-responsive';
import { resolveAssetUrl } from '@/src/lib/api';
import { useTheme } from '@/src/theme/theme-context';
import {
  Compass,
  BookOpen,
  Wheat,
  AlertTriangle,
  BarChart3,
  Globe,
  Moon,
  Sun,
  LogOut,
  ChevronRight,
  User,
  ShieldCheck,
} from 'lucide-react-native';
import { type ThemeTokens } from '@/src/theme/tokens';

export default function MoreMenuScreen() {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { language, changeLanguage, t } = useSyncedLanguage();
  const insets = useSafeAreaInsets();
  const { isCompact, horizontalPadding, narrowContainerStyle } = useResponsiveLayout();

  const handleLogout = () => {
    Alert.alert(t('more.logout'), t('more.logoutConfirmMsg'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.confirm'),
        style: 'destructive',
        onPress: () => {
          void logout().then(() => {
            router.replace('/login');
          });
        },
      },
    ]);
  };

  return (
    <ScrollView
      style={[styles.screen, { backgroundColor: theme.bg }]}
      contentContainerStyle={[
        styles.content,
        {
          paddingTop: insets.top + 16,
          paddingHorizontal: horizontalPadding,
          paddingBottom: Math.max(40, insets.bottom + 24),
        },
      ]}
      showsVerticalScrollIndicator={false}
    >
      <View style={narrowContainerStyle}>
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={[styles.title, { color: theme.tx, fontSize: isCompact ? 21 : 24 }]}>
            {t('more.title')}
          </Text>
          <Text style={[styles.subtitle, { color: theme.mu }]}>
            {t('more.subtitle')}
          </Text>
        </View>
      </View>

      {/* User Card */}
      <Pressable
        onPress={() => router.push('/profile' as never)}
        style={[styles.userCard, { backgroundColor: theme.pn, borderColor: theme.bd }]}
      >
        <View
          style={[
            styles.avatarWrap,
            { backgroundColor: theme.name === 'dark' ? '#17251c' : '#eaf6ee', overflow: 'hidden' },
          ]}
        >
          {resolveAssetUrl(user?.avatarUrl) ? (
            <Image
              source={{ uri: resolveAssetUrl(user?.avatarUrl)! }}
              style={{ width: '100%', height: '100%' }}
              resizeMode="cover"
            />
          ) : (
            <User size={24} color={theme.ac} />
          )}
        </View>
        <View style={styles.userInfo}>
          <Text style={[styles.userName, { color: theme.tx }]} numberOfLines={1}>
            {user?.name || t('more.defaultUser')}
          </Text>
          <Text style={[styles.userEmail, { color: theme.mu }]} numberOfLines={1}>
            {user?.email || ''}
          </Text>
        </View>
        <ChevronRight size={18} color={theme.mu} style={styles.noShrink} />
      </Pressable>

      {/* Section: Звітність та аналітика */}
      <Text style={[styles.sectionTitle, { color: theme.mu }]}>{t('more.sectionReports')}</Text>
      <View style={[styles.menuBlock, { backgroundColor: theme.pn, borderColor: theme.bd }]}>
        <MenuItem
          icon={<BookOpen size={20} color="#2980B9" />}
          title={t('more.journalTitle')}
          subtitle={t('more.journalSubtitle')}
          onPress={() => router.push('/journal')}
          theme={theme}
        />
        <View style={[styles.divider, { backgroundColor: theme.bd }]} />
        <MenuItem
          icon={<Wheat size={20} color="#D35400" />}
          title={t('more.harvestsTitle')}
          subtitle={t('more.harvestsSubtitle')}
          onPress={() => router.push('/harvests')}
          theme={theme}
        />
        <View style={[styles.divider, { backgroundColor: theme.bd }]} />
        <MenuItem
          icon={<AlertTriangle size={20} color="#E74C3C" />}
          title={t('more.problemsTitle')}
          subtitle={t('more.problemsSubtitle')}
          onPress={() => router.push('/problems')}
          theme={theme}
        />
        <View style={[styles.divider, { backgroundColor: theme.bd }]} />
        <MenuItem
          icon={<BarChart3 size={20} color="#8E44AD" />}
          title={t('more.analyticsTitle')}
          subtitle={t('more.analyticsSubtitle')}
          onPress={() => router.push('/analytics')}
          theme={theme}
        />
      </View>

      {/* Section: Планування */}
      <Text style={[styles.sectionTitle, { color: theme.mu }]}>{t('more.sectionPlanning')}</Text>
      <View style={[styles.menuBlock, { backgroundColor: theme.pn, borderColor: theme.bd }]}>
        <MenuItem
          icon={<Compass size={20} color={theme.ac} />}
          title={t('more.plannerTitle')}
          subtitle={t('more.plannerSubtitle')}
          onPress={() => router.push('/planner')}
          theme={theme}
        />
      </View>

      {/* Section: Налаштування, мова та тема */}
      <Text style={[styles.sectionTitle, { color: theme.mu }]}>{t('more.sectionSettings')}</Text>
      <View style={[styles.menuBlock, { backgroundColor: theme.pn, borderColor: theme.bd }]}>
        <MenuItem
          icon={<ShieldCheck size={20} color={theme.ac} />}
          title={t('more.profileTitle')}
          subtitle={t('more.profileSubtitle')}
          onPress={() => router.push('/profile' as never)}
          theme={theme}
        />
        <View style={[styles.divider, { backgroundColor: theme.bd }]} />
        <View style={styles.languageRow}>
          <View style={styles.languageTop}>
            <View style={styles.menuItemIcon}>
              <Globe size={20} color={theme.ac} />
            </View>
            <View style={styles.menuItemContent}>
              <Text style={[styles.menuItemTitle, { color: theme.tx }]}>{t('common.language')}</Text>
              <Text style={[styles.menuItemSubtitle, { color: theme.mu }]}>
                {t('common.languageSubtitle')}
              </Text>
            </View>
          </View>
          <LanguageSegmentControl
            value={language}
            onChange={changeLanguage}
            testID="more-language-control"
          />
        </View>
        <View style={[styles.divider, { backgroundColor: theme.bd }]} />
        <MenuItem
          icon={theme.name === 'dark' ? <Sun size={20} color="#F39C12" /> : <Moon size={20} color="#34495E" />}
          title={t('common.theme')}
          subtitle={theme.name === 'dark' ? t('common.themeDarkEnabled') : t('common.themeLightEnabled')}
          onPress={toggleTheme}
          theme={theme}
        />
      </View>

      {/* Logout */}
      <Pressable
        style={[styles.logoutBtn, { borderColor: theme.bd, backgroundColor: theme.pn }]}
        onPress={handleLogout}
      >
        <LogOut size={18} color="#C0392B" />
        <Text style={styles.logoutText}>{t('more.logout')}</Text>
      </Pressable>
      </View>
    </ScrollView>
  );
}

function MenuItem({
  icon,
  title,
  subtitle,
  onPress,
  theme,
}: {
  icon: React.ReactNode;
  title: string;
  subtitle: string;
  onPress: () => void;
  theme: ThemeTokens;
}) {
  return (
    <Pressable style={styles.menuItem} onPress={onPress}>
      <View style={styles.menuItemIcon}>{icon}</View>
      <View style={styles.menuItemContent}>
        <Text style={[styles.menuItemTitle, { color: theme.tx }]} numberOfLines={1}>
          {title}
        </Text>
        <Text style={[styles.menuItemSubtitle, { color: theme.mu }]}>{subtitle}</Text>
      </View>
      <ChevronRight size={18} color={theme.mu} style={styles.noShrink} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { paddingHorizontal: 18, paddingBottom: 50 },
  header: { marginBottom: 16 },
  title: { fontSize: 24, fontWeight: '800' },
  subtitle: { fontSize: 13, marginTop: 4 },
  userCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderRadius: 18,
    borderWidth: 1,
    marginBottom: 20,
    gap: 14,
  },
  avatarWrap: {
    width: 48,
    height: 48,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  userInfo: { flex: 1, minWidth: 0 },
  userName: { fontSize: 17, fontWeight: '700' },
  userEmail: { fontSize: 13, marginTop: 2 },
  noShrink: { flexShrink: 0 },
  sectionTitle: { fontSize: 12, fontWeight: '700', marginBottom: 8, marginTop: 12, letterSpacing: 0.5 },
  menuBlock: {
    borderRadius: 18,
    borderWidth: 1,
    overflow: 'hidden',
    marginBottom: 16,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    gap: 12,
  },
  languageRow: {
    padding: 16,
    gap: 12,
  },
  languageTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  menuItemIcon: { width: 28, alignItems: 'center', flexShrink: 0 },
  menuItemContent: { flex: 1, minWidth: 0 },
  menuItemTitle: { fontSize: 15, fontWeight: '700' },
  menuItemSubtitle: { fontSize: 12, marginTop: 2 },
  divider: { height: StyleSheet.hairlineWidth, marginLeft: 56 },
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    marginTop: 10,
  },
  logoutText: { color: '#C0392B', fontSize: 15, fontWeight: '700' },
});
