import { useEffect, useState } from 'react';
import { router } from 'expo-router';
import {
  ActivityIndicator,
  Alert,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LanguageSegmentControl } from '@/src/components/LanguageSwitcher';
import { useAuth } from '@/src/features/auth/auth-context';
import { useSyncedLanguage } from '@/src/hooks/use-synced-language';
import { useResponsiveLayout } from '@/src/hooks/use-responsive';
import { resolveAssetUrl } from '@/src/lib/api';
import { useTheme } from '@/src/theme/theme-context';
import {
  BotanicalBackdrop,
  ChevronCircle,
  GlassCard,
} from '@/src/components/ui/BotanicalChrome';
import {
  AlertTriangle,
  BarChart3,
  BookOpen,
  Compass,
  Globe,
  LogOut,
  Moon,
  ShieldCheck,
  Sun,
  User,
  Wheat,
} from 'lucide-react-native';
import { type ThemeTokens } from '@/src/theme/tokens';

export default function MoreMenuScreen() {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { language, changeLanguage, t } = useSyncedLanguage();
  const insets = useSafeAreaInsets();
  const { isCompact, horizontalPadding, narrowContainerStyle } = useResponsiveLayout();
  const isDark = theme.name === 'dark';

  const avatarUri = resolveAssetUrl(user?.avatarUrl);
  const [avatarError, setAvatarError] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  useEffect(() => {
    setAvatarError(false);
  }, [avatarUri]);

  const handleLogout = () => {
    if (isLoggingOut) {
      return;
    }
    Alert.alert(t('more.logout'), t('more.logoutConfirmMsg'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.confirm'),
        style: 'destructive',
        onPress: () => {
          setIsLoggingOut(true);
          void logout()
            .then(() => {
              router.replace('/login');
            })
            .finally(() => {
              setIsLoggingOut(false);
            });
        },
      },
    ]);
  };

  return (
    <BotanicalBackdrop>
      <ScrollView
        style={[styles.flex1, { paddingTop: insets.top }]}
        contentContainerStyle={[
          styles.content,
          {
            paddingTop: 16,
            paddingHorizontal: horizontalPadding,
            paddingBottom: Math.max(116, insets.bottom + 104),
          },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={narrowContainerStyle}>
          {/* Header */}
          <View style={styles.header}>
            <Text style={[styles.title, { color: theme.tx, fontSize: isCompact ? 22 : 26 }]}>
              {t('more.title')}
            </Text>
            <Text style={[styles.subtitle, { color: theme.mu }]}>
              {t('more.subtitle')}
            </Text>
          </View>

          {/* User Card */}
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push('/profile' as never)}
            style={({ pressed }) => [{ marginBottom: 20, opacity: pressed ? 0.84 : 1 }]}
          >
            <GlassCard variant="emerald" accentBar borderRadius={20} style={styles.userCard}>
              <View
                style={[
                  styles.avatarWrap,
                  { backgroundColor: isDark ? '#172e21' : '#eaf6ee', overflow: 'hidden' },
                ]}
              >
                {avatarUri && !avatarError ? (
                  <Image
                    source={{ uri: avatarUri }}
                    style={styles.avatarImage}
                    resizeMode="cover"
                    onError={() => setAvatarError(true)}
                  />
                ) : (
                  <User size={24} color={theme.glow} />
                )}
              </View>
              <View style={styles.userInfo}>
                <Text
                  style={[styles.userName, { color: theme.tx }]}
                  numberOfLines={1}
                  maxFontSizeMultiplier={1.3}
                >
                  {user?.name || t('more.defaultUser')}
                </Text>
                <Text
                  style={[styles.userEmail, { color: theme.mu }]}
                  numberOfLines={1}
                  maxFontSizeMultiplier={1.3}
                >
                  {user?.email || ''}
                </Text>
              </View>
              <ChevronCircle size={30} />
            </GlassCard>
          </Pressable>

          {/* Section: Звітність та аналітика */}
          <Text style={[styles.sectionTitle, { color: theme.mu }]}>
            {t('more.sectionReports')}
          </Text>
          <View style={[styles.menuBlock, { backgroundColor: theme.pn, borderColor: theme.bd }]}>
            <MenuItem
              icon={<BookOpen size={19} color="#2980B9" />}
              iconBg={isDark ? '#172936' : '#EBF5FB'}
              title={t('more.journalTitle')}
              subtitle={t('more.journalSubtitle')}
              onPress={() => router.push('/journal')}
              theme={theme}
            />
            <View style={[styles.divider, { backgroundColor: theme.bd }]} />
            <MenuItem
              icon={<Wheat size={19} color="#D35400" />}
              iconBg={isDark ? '#2d2015' : '#FDF2E9'}
              title={t('more.harvestsTitle')}
              subtitle={t('more.harvestsSubtitle')}
              onPress={() => router.push('/harvests')}
              theme={theme}
            />
            <View style={[styles.divider, { backgroundColor: theme.bd }]} />
            <MenuItem
              icon={<AlertTriangle size={19} color="#E74C3C" />}
              iconBg={isDark ? '#2e1a1a' : '#FDEDEC'}
              title={t('more.problemsTitle')}
              subtitle={t('more.problemsSubtitle')}
              onPress={() => router.push('/problems')}
              theme={theme}
            />
            <View style={[styles.divider, { backgroundColor: theme.bd }]} />
            <MenuItem
              icon={<BarChart3 size={19} color="#8E44AD" />}
              iconBg={isDark ? '#251a2e' : '#F4ECF7'}
              title={t('more.analyticsTitle')}
              subtitle={t('more.analyticsSubtitle')}
              onPress={() => router.push('/analytics')}
              theme={theme}
            />
          </View>

          {/* Section: Планування (у розробці) */}
          <Text style={[styles.sectionTitle, { color: theme.mu }]}>
            {t('more.sectionPlanning')}
          </Text>
          <View style={[styles.menuBlock, { backgroundColor: theme.pn, borderColor: theme.bd }]}>
            <MenuItem
              icon={<Compass size={19} color={theme.mu} />}
              iconBg={isDark ? '#1e2420' : '#F3F4F6'}
              title={t('more.plannerTitle')}
              subtitle={t('more.plannerInDevSubtitle')}
              badge={t('more.inDevelopment')}
              disabled
              theme={theme}
            />
          </View>

          {/* Section: Налаштування, мова та тема */}
          <Text style={[styles.sectionTitle, { color: theme.mu }]}>
            {t('more.sectionSettings')}
          </Text>
          <View style={[styles.menuBlock, { backgroundColor: theme.pn, borderColor: theme.bd }]}>
            <MenuItem
              icon={<ShieldCheck size={19} color={theme.ac} />}
              iconBg={isDark ? '#17251c' : '#eaf6ee'}
              title={t('more.profileTitle')}
              subtitle={t('more.profileSubtitle')}
              onPress={() => router.push('/profile' as never)}
              theme={theme}
            />
            <View style={[styles.divider, { backgroundColor: theme.bd }]} />
            <View style={styles.languageRow}>
              <View style={styles.languageTop}>
                <View
                  style={[
                    styles.menuItemIconBox,
                    { backgroundColor: isDark ? '#17251c' : '#eaf6ee' },
                  ]}
                >
                  <Globe size={19} color={theme.ac} />
                </View>
                <View style={styles.menuItemContent}>
                  <Text
                    style={[styles.menuItemTitle, { color: theme.tx }]}
                    maxFontSizeMultiplier={1.3}
                  >
                    {t('common.language')}
                  </Text>
                  <Text
                    style={[styles.menuItemSubtitle, { color: theme.mu }]}
                    maxFontSizeMultiplier={1.3}
                  >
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
              icon={
                isDark ? (
                  <Sun size={19} color="#F39C12" />
                ) : (
                  <Moon size={19} color="#34495E" />
                )
              }
              iconBg={isDark ? '#2c2214' : '#EEF2F6'}
              title={t('common.theme')}
              subtitle={
                isDark ? t('common.themeDarkEnabled') : t('common.themeLightEnabled')
              }
              onPress={toggleTheme}
              rightElement={
                <Switch
                  value={isDark}
                  onValueChange={toggleTheme}
                  trackColor={{ false: theme.bd, true: theme.ac }}
                  thumbColor="#ffffff"
                />
              }
              theme={theme}
            />
          </View>

          {/* Logout */}
          <Pressable
            accessibilityRole="button"
            disabled={isLoggingOut}
            style={({ pressed }) => [
              styles.logoutBtn,
              {
                borderColor: theme.bd,
                backgroundColor: theme.pn,
                opacity: isLoggingOut ? 0.6 : pressed ? 0.78 : 1,
              },
            ]}
            onPress={handleLogout}
          >
            {isLoggingOut ? (
              <ActivityIndicator size="small" color="#C0392B" />
            ) : (
              <LogOut size={18} color="#C0392B" />
            )}
            <Text style={styles.logoutText} maxFontSizeMultiplier={1.3}>
              {t('more.logout')}
            </Text>
          </Pressable>
        </View>
      </ScrollView>
    </BotanicalBackdrop>
  );
}

function MenuItem({
  icon,
  iconBg,
  title,
  subtitle,
  badge,
  disabled = false,
  onPress,
  rightElement,
  theme,
}: {
  icon: React.ReactNode;
  iconBg?: string;
  title: string;
  subtitle: string;
  badge?: string;
  disabled?: boolean;
  onPress?: () => void;
  rightElement?: React.ReactNode;
  theme: ThemeTokens;
}) {
  const isDark = theme.name === 'dark';

  return (
    <Pressable
      accessibilityRole={disabled ? 'text' : 'button'}
      accessibilityState={disabled ? { disabled: true } : undefined}
      disabled={disabled || !onPress}
      style={({ pressed }) => [
        styles.menuItem,
        {
          opacity: disabled ? 0.72 : pressed ? 0.75 : 1,
        },
      ]}
      onPress={onPress}
    >
      <View
        style={[
          styles.menuItemIconBox,
          { backgroundColor: iconBg ?? (isDark ? '#17251c' : '#eaf6ee') },
        ]}
      >
        {icon}
      </View>
      <View style={styles.menuItemContent}>
        <View style={styles.titleRow}>
          <Text
            style={[styles.menuItemTitle, { color: disabled ? theme.mu : theme.tx }]}
            numberOfLines={1}
            maxFontSizeMultiplier={1.3}
          >
            {title}
          </Text>
          {badge ? (
            <View
              style={[
                styles.devBadge,
                { backgroundColor: isDark ? '#2c2214' : '#FEF3C7' },
              ]}
            >
              <Text
                style={[
                  styles.devBadgeText,
                  { color: isDark ? '#FBBF24' : '#B45309' },
                ]}
                maxFontSizeMultiplier={1.2}
              >
                {badge}
              </Text>
            </View>
          ) : null}
        </View>
        <Text
          style={[styles.menuItemSubtitle, { color: theme.mu }]}
          maxFontSizeMultiplier={1.3}
        >
          {subtitle}
        </Text>
      </View>
      {rightElement ? (
        <View style={styles.noShrink}>{rightElement}</View>
      ) : !disabled ? (
        <ChevronCircle size={26} />
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  flex1: { flex: 1 },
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
    flexShrink: 0,
  },
  avatarImage: {
    width: '100%',
    height: '100%',
  },
  userInfo: { flex: 1, minWidth: 0 },
  userName: { fontSize: 17, fontWeight: '700' },
  userEmail: { fontSize: 13, marginTop: 2 },
  noShrink: { flexShrink: 0 },
  sectionTitle: {
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 8,
    marginTop: 12,
    letterSpacing: 0.5,
  },
  menuBlock: {
    borderRadius: 18,
    borderWidth: 1,
    overflow: 'hidden',
    marginBottom: 16,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 15,
    gap: 12,
  },
  languageRow: {
    padding: 15,
    gap: 12,
  },
  languageTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  menuItemIconBox: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  menuItemContent: { flex: 1, minWidth: 0 },
  titleRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
  },
  menuItemTitle: { fontSize: 15, fontWeight: '700', flexShrink: 1 },
  menuItemSubtitle: { fontSize: 12, marginTop: 2, lineHeight: 16 },
  devBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  devBadgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  divider: { height: StyleSheet.hairlineWidth, marginLeft: 63 },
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
