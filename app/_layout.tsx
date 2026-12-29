import { QueryClient, QueryClientProvider, focusManager } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { AppState, Platform, StyleSheet, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { OfflineScreen } from '@/src/components/OfflineScreen';
import { AppLoadingSkeleton } from '@/src/components/skeleton';
import { AuthProvider, useAuth } from '@/src/features/auth/auth-context';
import { NetworkProvider, useNetwork } from '@/src/features/network/network-context';
import { I18nProvider, useI18n } from '@/src/i18n';
import { ApiClientError, api } from '@/src/lib/api';
import {
  createTelegramFadeScreenOptions,
  createTelegramStackOptions,
} from '@/src/navigation/telegram-transitions';
import { ThemeProvider, useTheme } from '@/src/theme/theme-context';

if (Platform.OS !== 'web') {
  void SplashScreen.preventAutoHideAsync().catch(() => {});
}

function ThemedStatusBar() {
  const { theme } = useTheme();
  return <StatusBar style={theme.name === 'dark' ? 'light' : 'dark'} />;
}

function LanguageProfileSync() {
  const { user } = useAuth();
  const { hasExplicitPreference, language, setLanguage } = useI18n();

  useEffect(() => {
    const preferred = user?.preferredLanguage;
    if (!hasExplicitPreference && (preferred === 'uk' || preferred === 'en') && preferred !== language) {
      setLanguage(preferred);
    }
  }, [hasExplicitPreference, language, setLanguage, user?.preferredLanguage]);

  return null;
}

const PREWARM_THROTTLE_MS = 30_000;

function AppLifecycleBridge() {
  const { isOffline } = useNetwork();
  const isOfflineRef = useRef(isOffline);
  isOfflineRef.current = isOffline;
  const lastWarmAtRef = useRef(0);

  useEffect(() => {
    const prewarm = () => {
      if (isOfflineRef.current) return;
      const now = Date.now();
      if (now - lastWarmAtRef.current < PREWARM_THROTTLE_MS) return;
      lastWarmAtRef.current = now;
      void api.getHealthLive({ timeoutMs: 15_000 }).catch(() => {});
    };

    prewarm();

    let lastAppState: string | null | undefined = AppState.currentState;
    const sub = AppState.addEventListener('change', (nextState) => {
      if (Platform.OS !== 'web') {
        focusManager.setFocused(nextState === 'active');
      }
      const returnedToActive = lastAppState !== 'active' && nextState === 'active';
      lastAppState = nextState;
      if (returnedToActive) {
        prewarm();
      }
    });

    return () => {
      sub.remove();
    };
  }, []);

  return null;
}

function OfflineGate({ children }: { children: ReactNode }) {
  const { theme } = useTheme();
  const {
    isOffline,
    isChecking,
    isInitialized,
    allowOfflineBrowsing,
    setAllowOfflineBrowsing,
    retryConnection,
  } = useNetwork();
  const { status, retryRestoreSession } = useAuth();
  const splashHiddenRef = useRef(false);

  useEffect(() => {
    if (Platform.OS === 'web' || splashHiddenRef.current) {
      return;
    }
    const hideSplash = () => {
      if (splashHiddenRef.current) {
        return;
      }
      splashHiddenRef.current = true;
      void SplashScreen.hideAsync().catch(() => {});
    };

    if (isInitialized) {
      hideSplash();
      return;
    }

    const fallbackTimer = setTimeout(hideSplash, 1500);
    return () => clearTimeout(fallbackTimer);
  }, [isInitialized]);

  let overlayContent: ReactNode = null;
  if (!isInitialized) {
    overlayContent = <AppLoadingSkeleton testID="boot-app-skeleton" />;
  } else if (isOffline && !allowOfflineBrowsing) {
    overlayContent = (
      <OfflineScreen
        isChecking={isChecking}
        onRetry={() => {
          void retryConnection().then((online) => {
            if (online) {
              void retryRestoreSession();
            }
          });
        }}
        canContinueOffline={status === 'authenticated'}
        onContinueOffline={() => setAllowOfflineBrowsing(true)}
      />
    );
  }

  return (
    <View style={[styles.root, { backgroundColor: theme.bg }]}>
      {children}
      {overlayContent ? <View style={[StyleSheet.absoluteFill, styles.overlay]}>{overlayContent}</View> : null}
    </View>
  );
}

function RootStackNavigator() {
  const { theme } = useTheme();
  const stackOptions = createTelegramStackOptions(theme.bg);
  const fadeOptions = createTelegramFadeScreenOptions(theme.bg);

  return (
    <Stack screenOptions={stackOptions}>
      <Stack.Screen name="index" options={fadeOptions} />
      <Stack.Screen name="welcome" options={fadeOptions} />
      <Stack.Screen name="login" />
      <Stack.Screen name="register" />
      <Stack.Screen name="offline" options={fadeOptions} />
      <Stack.Screen name="(app)" options={fadeOptions} />
    </Stack>
  );
}

export default function RootLayout() {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 60_000,
            gcTime: 10 * 60_000,
            retry: (failureCount, error) => {
              if (error instanceof ApiClientError && error.statusCode >= 400 && error.statusCode < 500) {
                return false;
              }
              return failureCount < 2;
            },
            retryDelay: (attempt) => Math.min(1000 * 2 ** attempt, 5000),
            refetchOnWindowFocus: true,
            refetchOnReconnect: true,
          },
        },
      }),
  );

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <I18nProvider>
          <ThemeProvider>
            <QueryClientProvider client={queryClient}>
              <NetworkProvider>
                <AuthProvider>
                  <AppLifecycleBridge />
                  <LanguageProfileSync />
                  <OfflineGate>
                    <RootStackNavigator />
                  </OfflineGate>
                  <ThemedStatusBar />
                </AuthProvider>
              </NetworkProvider>
            </QueryClientProvider>
          </ThemeProvider>
        </I18nProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  overlay: {
    zIndex: 9999,
    elevation: 9999,
  },
});
