import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  type StyleProp,
  ScrollView,
  type ScrollViewInstance,
  StyleSheet,
  Text,
  TouchableWithoutFeedback,
  useWindowDimensions,
  View,
  type ViewStyle,
} from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AuthSettingsModal } from '@/src/components/LanguageSwitcher';
import { useI18n } from '@/src/i18n';
import { useTheme } from '@/src/theme/theme-context';
import { AuthBackground, AuthSheet, AuthTopBar } from './auth-chrome';
import { AuthFormTopBar } from './auth-rows';
import { SproutBadge } from './sprout-badge';

export interface AuthScreenLayoutProps {
  children?: ReactNode;
  onBack?: () => void;
  onSettings?: () => void;
  hero?: ReactNode;
  topBar?: ReactNode;
  contentContainerStyle?: StyleProp<ViewStyle>;
  sheetStyle?: StyleProp<ViewStyle>;
  scrollViewRef?: React.RefObject<ScrollViewInstance | null>;
  testID?: string;
}

/**
 * Спільний уніфікований каркас для екранів аутентифікації (Login, Register тощо):
 * - Градієнтний фон ac3→bg з декоративними плямами
 * - Верхній ряд із безпечними відступами (BackButton ліворуч, Settings + ThemeToggle праворуч)
 * - Адаптивний хедер із SproutBadge + назва (зменшується на компактних екранах та в ландшафті)
 * - Біла картка (AuthSheet) з округленими кутами та центруванням на планшетах (≥ 600 dp)
 * - ScrollView з keyboardShouldPersistTaps="handled" та KeyboardAvoidingView
 * - Приховування клавіатури при тапі поза полями
 */
export function AuthScreenLayout({
  children,
  onBack,
  onSettings,
  hero,
  topBar,
  contentContainerStyle,
  scrollViewRef,
  testID,
}: AuthScreenLayoutProps) {
  const { theme } = useTheme();
  const { t } = useI18n();
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [keyboardOpen, setKeyboardOpen] = useState(false);
  const internalScrollRef = useRef<ScrollViewInstance | null>(null);
  const activeScrollRef = scrollViewRef ?? internalScrollRef;

  useEffect(() => {
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const showSub = Keyboard.addListener(showEvent, () => setKeyboardOpen(true));
    const hideSub = Keyboard.addListener(hideEvent, () => {
      setKeyboardOpen(false);
      activeScrollRef.current?.scrollTo({ y: 0, animated: true });
    });
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, [activeScrollRef]);

  // Адаптивність: низькі екрани або ландшафтний режим
  const isLandscape = windowWidth > windowHeight;
  const isCompact = windowHeight < 680 || isLandscape;

  const handleBack = onBack ?? (() => router.replace('/welcome'));
  const handleSettings = onSettings ?? (() => setSettingsOpen(true));

  const defaultTopBar = (
    <AuthFormTopBar onBack={handleBack} onSettings={handleSettings} />
  );

  const defaultHero = (
    <View style={styles.heroInner}>
      <SproutBadge theme={theme} size={isCompact ? 32 : 38} />
      <Text
        style={[styles.logo, { color: theme.ac2 }, isCompact && styles.logoCompact]}
        maxFontSizeMultiplier={1.2}
      >
        {t('common.appName')}
      </Text>
    </View>
  );

  return (
    <AuthBackground>
      <View
        style={[
          styles.flex,
          { paddingLeft: insets.left, paddingRight: insets.right },
        ]}
      >
      <AuthTopBar>{topBar ?? defaultTopBar}</AuthTopBar>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={0}
      >
        <TouchableWithoutFeedback onPress={Keyboard.dismiss} accessible={false}>
          <ScrollView
            ref={activeScrollRef}
            scrollEnabled={keyboardOpen || isLandscape}
            contentContainerStyle={[styles.scrollContent, contentContainerStyle]}
            showsVerticalScrollIndicator={false}
            bounces={false}
            overScrollMode="never"
            keyboardShouldPersistTaps="handled"
            testID={testID}
          >
            <View style={[styles.heroWrapper, isCompact && styles.heroWrapperCompact]}>
              {hero ?? defaultHero}
            </View>
            <AuthSheet>{children}</AuthSheet>
          </ScrollView>
        </TouchableWithoutFeedback>
      </KeyboardAvoidingView>
      <AuthSettingsModal visible={settingsOpen} onClose={() => setSettingsOpen(false)} />
      </View>
    </AuthBackground>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
  },
  heroWrapper: {
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 2,
    paddingBottom: 8,
  },
  heroWrapperCompact: {
    paddingTop: 0,
    paddingBottom: 6,
  },
  heroInner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  logo: {
    fontSize: 20,
    fontWeight: '800',
    textAlign: 'center',
  },
  logoCompact: {
    fontSize: 18,
  },
});
