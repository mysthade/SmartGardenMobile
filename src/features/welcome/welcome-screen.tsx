import { router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AuthBackground, PrimaryButton } from '@/src/components/auth/auth-chrome';
import { BackButton, ThemeToggleButton } from '@/src/components/auth/icon-buttons';
import { LanguageTogglePill } from '@/src/components/LanguageSwitcher';
import { useResponsiveLayout } from '@/src/hooks/use-responsive';
import { useI18n } from '@/src/i18n';
import { useTheme } from '@/src/theme/theme-context';
import type { ThemeTokens } from '@/src/theme/tokens';
import { sheetShadow } from '@/src/components/auth/shadows';
import { GardenHero } from './garden-hero';
import { welcomeStyles as s } from './welcome-styles';

export default function WelcomeScreen() {
  const { theme } = useTheme();
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  const { width: windowWidth, height: windowHeight, isCompact, isWide } = useResponsiveLayout();
  const wideCardStyle = isWide ? { width: '100%' as const, maxWidth: 560, alignSelf: 'center' as const } : undefined;

  const heroWidth = Math.min(windowWidth * 0.82, 340);
  const heroHeight = (heroWidth * 190) / 300;
  const heroScale = windowHeight < 700 ? 0.82 : 1;

  const features: Array<{ icon: string; label: string }> = [
    { icon: '🗺️', label: t('welcome.featurePlanner') },
    { icon: '🌦️', label: t('welcome.featureWeather') },
    { icon: '🥕', label: t('welcome.featureCrops') },
  ];

  return (
    <AuthBackground>
      <ScrollView
        contentContainerStyle={[
          s.scrollContent,
          { paddingTop: insets.top + 12, minHeight: windowHeight },
        ]}
        showsVerticalScrollIndicator={false}
        bounces={false}
      >
        <View style={[s.topZone, wideCardStyle]}>
          <View style={styles.topRow}>
            <View style={styles.spacer} />
            <View style={styles.topActions}>
              <LanguageTogglePill />
              <ThemeToggleButton />
            </View>
          </View>

          <Text style={[s.logo, { color: theme.ac2 }]}>🌱 {t('common.appName')}</Text>

          <View style={{ transform: [{ scale: heroScale }] }}>
            <GardenHero theme={theme} width={heroWidth} height={heroHeight} />
          </View>

          <View style={s.chips}>
            <HintChip theme={theme} text={t('welcome.chipTasks')} />
            <HintChip theme={theme} text={t('welcome.chipJournal')} />
          </View>
        </View>

        <View
          style={[
            s.sheet,
            wideCardStyle,
            {
              backgroundColor: theme.pn,
              borderColor: theme.bd,
              paddingBottom: Math.max(insets.bottom, 16) + 8,
              ...sheetShadow(theme),
            },
          ]}
        >
          <Text style={[s.title, { color: theme.tx, fontSize: isCompact ? 24 : 28, lineHeight: isCompact ? 30 : 34 }]}>
            {t('welcome.titleLine1')}{'\n'}
            <Text style={{ color: theme.ac2 }}>{t('welcome.titleAccent')}</Text>
          </Text>
          <Text style={[s.subtitle, { color: theme.mu }]}>
            {t('welcome.subtitle')}
          </Text>

          <View style={s.features}>
            {features.map((f) => (
              <View key={f.label} style={[s.feature, { backgroundColor: theme.ac3, minWidth: isCompact ? 88 : 96 }]}>
                <Text style={s.featureIcon}>{f.icon}</Text>
                <Text style={[s.featureLabel, { color: theme.tx }]}>{f.label}</Text>
              </View>
            ))}
          </View>

          <PrimaryButton onPress={() => router.push('/register')}>
            <Text style={s.primaryText}>{t('welcome.createAccount')}</Text>
          </PrimaryButton>
          <GhostLoginButton />
        </View>
      </ScrollView>
    </AuthBackground>
  );
}

/** Ghost "Увійти" лишаємо локально: Welcome — єдине місце з парою primary+ghost. */
function GhostLoginButton() {
  const { theme } = useTheme();
  const { t } = useI18n();
  return (
    <Pressable
      onPress={() => router.push('/login')}
      accessibilityRole="button"
      style={[s.ghost, { borderColor: theme.bd }]}
    >
      <Text style={[s.ghostText, { color: theme.ac2 }]}>{t('welcome.signIn')}</Text>
    </Pressable>
  );
}

function HintChip({ theme, text }: { theme: ThemeTokens; text: string }) {
  const dark = theme.name === 'dark';
  return (
    <View
      style={[
        s.chip,
        {
          backgroundColor: theme.pn,
          borderColor: dark ? theme.bd : 'transparent',
          borderWidth: dark ? StyleSheet.hairlineWidth : 0,
          ...(dark ? {} : s.chipShadow),
        },
      ]}
    >
      <Text style={[s.chipText, { color: theme.tx }]}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  topRow: { flexDirection: 'row', alignItems: 'center', width: '100%' },
  spacer: { flex: 1 },
  topActions: { flexDirection: 'row', alignItems: 'center', gap: 10 },
});

export { BackButton };
