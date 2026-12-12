import { LinearGradient } from 'expo-linear-gradient';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { RotateCw, Sprout, WifiOff } from 'lucide-react-native';
import { AppLoadingSkeleton } from '@/src/components/skeleton';
import { useTheme } from '@/src/theme/theme-context';

export interface OfflineScreenProps {
  /** Чи триває зараз повторна перевірка з'єднання. */
  isChecking?: boolean;
  /** Колбек для кнопки "Спробувати знову". */
  onRetry: () => void;
  /** Чи дозволити перехід до збережених офлайн-даних (наприклад, для авторизованих користувачів). */
  canContinueOffline?: boolean;
  /** Колбек для кнопки "Переглянути збережені дані". */
  onContinueOffline?: () => void;
  testID?: string;
}

/**
 * Повноекранна сторінка стану "Немає інтернету" зі скелетом завантаження додатку на фоні.
 * Відображається автоматично, коли пристрій втрачає з'єднання, та зникає після відновлення мережі.
 */
export function OfflineScreen({
  isChecking = false,
  onRetry,
  canContinueOffline = false,
  onContinueOffline,
  testID = 'offline-screen',
}: OfflineScreenProps) {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const isDark = theme.name === 'dark';

  const fadeStart = isDark ? 'rgba(14, 21, 18, 0)' : 'rgba(246, 250, 246, 0)';

  return (
    <View testID={testID} style={[styles.root, { backgroundColor: theme.bg }]}>
      {/* Compact top header */}
      <View
        style={[
          styles.topBar,
          {
            paddingTop: insets.top + 10,
            backgroundColor: theme.pn,
            borderBottomColor: theme.bd,
          },
        ]}
      >
        <View style={styles.brandRow}>
          <Sprout size={18} color={theme.ac} />
          <Text style={[styles.brandText, { color: theme.ac2 }]} maxFontSizeMultiplier={1.3}>
            Smart Garden
          </Text>
        </View>

        <View style={[styles.offlinePill, { backgroundColor: theme.errorBg }]}>
          <View style={[styles.offlinePillDot, { backgroundColor: theme.danger }]} />
          <Text style={[styles.offlinePillText, { color: theme.danger }]} maxFontSizeMultiplier={1.3}>
            Офлайн
          </Text>
        </View>
      </View>

      {/* Background animated app skeleton */}
      <View
        style={styles.skeletonLayer}
        pointerEvents="none"
        importantForAccessibility="no-hide-descendants"
        accessibilityElementsHidden={true}
      >
        <AppLoadingSkeleton
          showTabBar={false}
          includeSafeAreaTop={false}
          animated={true}
          testID="offline-app-skeleton"
        />
      </View>

      {/* Docked bottom offline status card */}
      <View style={styles.bottomDock}>
        <LinearGradient
          colors={[fadeStart, theme.bg]}
          style={styles.topFade}
          pointerEvents="none"
        />
        <View
          style={[
            styles.bottomContainer,
            {
              backgroundColor: theme.bg,
              paddingBottom: Math.max(insets.bottom, 16),
            },
          ]}
        >
          <ScrollView
            bounces={false}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.scrollContent}
          >
            <View
              style={[
                styles.card,
                {
                  backgroundColor: theme.pn,
                  borderColor: theme.bd,
                },
              ]}
            >
              <View
                style={[
                  styles.iconCircle,
                  {
                    backgroundColor: isDark ? '#2e1919' : '#fdeeed',
                    borderColor: isDark ? '#542626' : '#f8d2cf',
                  },
                ]}
              >
                <WifiOff size={28} color={theme.danger} strokeWidth={2} />
              </View>

              <Text style={[styles.title, { color: theme.tx }]} maxFontSizeMultiplier={1.3}>
                Немає підключення до інтернету
              </Text>

              <Text style={[styles.description, { color: theme.mu }]} maxFontSizeMultiplier={1.3}>
                Перевірте Wi-Fi або мобільну мережу. Щойно зʼєднання відновиться, Smart Garden
                автоматично синхронізує ваші дані.
              </Text>

              <View style={[styles.statusPill, { backgroundColor: theme.ac3 }]}>
                <View
                  style={[
                    styles.statusDot,
                    { backgroundColor: isChecking ? theme.ac : theme.danger },
                  ]}
                />
                <Text style={[styles.statusText, { color: theme.tx }]} maxFontSizeMultiplier={1.3}>
                  {isChecking ? 'Перевірка зʼєднання…' : 'Очікування мережі…'}
                </Text>
              </View>

              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Спробувати підключитися знову"
                disabled={isChecking}
                onPress={onRetry}
                style={[
                  styles.retryBtn,
                  {
                    backgroundColor: theme.ac,
                    opacity: isChecking ? 0.85 : 1,
                  },
                ]}
                testID="offline-retry-button"
              >
                {isChecking ? (
                  <ActivityIndicator size="small" color="#ffffff" />
                ) : (
                  <>
                    <RotateCw size={18} color="#ffffff" />
                    <Text style={styles.retryBtnText} maxFontSizeMultiplier={1.3}>
                      Спробувати знову
                    </Text>
                  </>
                )}
              </Pressable>

              {canContinueOffline && onContinueOffline ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Переглянути збережені дані офлайн"
                  onPress={onContinueOffline}
                  style={[
                    styles.offlineBtn,
                    {
                      borderColor: theme.bd,
                      backgroundColor: theme.bg,
                    },
                  ]}
                  testID="offline-continue-button"
                >
                  <Text style={[styles.offlineBtnText, { color: theme.tx }]} maxFontSizeMultiplier={1.3}>
                    Переглянути збережені дані
                  </Text>
                </Pressable>
              ) : null}
            </View>
          </ScrollView>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingBottom: 10,
    borderBottomWidth: 1,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  brandText: {
    fontSize: 16,
    fontWeight: '800',
  },
  offlinePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  offlinePillDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  offlinePillText: {
    fontSize: 12,
    fontWeight: '700',
  },
  skeletonLayer: {
    flex: 1,
    overflow: 'hidden',
  },
  bottomDock: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    maxHeight: '78%',
  },
  topFade: {
    height: 44,
  },
  bottomContainer: {
    flexShrink: 1,
    paddingHorizontal: 16,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'flex-end',
  },
  card: {
    width: '100%',
    maxWidth: 460,
    alignSelf: 'center',
    borderRadius: 22,
    borderWidth: 1,
    padding: 20,
    alignItems: 'center',
  },
  iconCircle: {
    width: 54,
    height: 54,
    borderRadius: 27,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  title: {
    fontSize: 19,
    fontWeight: '800',
    textAlign: 'center',
    marginBottom: 8,
  },
  description: {
    fontSize: 13,
    lineHeight: 19,
    textAlign: 'center',
    marginBottom: 14,
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 20,
    marginBottom: 16,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  statusText: {
    fontSize: 12,
    fontWeight: '600',
  },
  retryBtn: {
    width: '100%',
    minHeight: 48,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  retryBtnText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '700',
  },
  offlineBtn: {
    width: '100%',
    minHeight: 44,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 10,
    paddingHorizontal: 16,
  },
  offlineBtnText: {
    fontSize: 14,
    fontWeight: '600',
  },
});
