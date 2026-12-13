import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { OfflineScreen } from '@/src/components/OfflineScreen';
import { AppLoadingSkeleton } from '@/src/components/skeleton';
import { AuthProvider, useAuth } from '@/src/features/auth/auth-context';
import { NetworkProvider, useNetwork } from '@/src/features/network/network-context';
import { I18nProvider, useI18n } from '@/src/i18n';
import { ThemeProvider, useTheme } from '@/src/theme/theme-context';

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

function OfflineGate({ children }: { children: ReactNode }) {
  const {
    isOffline,
    isChecking,
    isInitialized,
    allowOfflineBrowsing,
    setAllowOfflineBrowsing,
    retryConnection,
  } = useNetwork();
  const { status, retryRestoreSession } = useAuth();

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
    <View style={styles.root}>
      {children}
      {overlayContent ? <View style={[StyleSheet.absoluteFill, styles.overlay]}>{overlayContent}</View> : null}
    </View>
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
            retry: 1,
            refetchOnWindowFocus: false,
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
                  <LanguageProfileSync />
                  <OfflineGate>
                    <Stack screenOptions={{ headerShown: false }}>
                      <Stack.Screen name="index" />
                      <Stack.Screen name="welcome" />
                      <Stack.Screen name="login" />
                      <Stack.Screen name="register" />
                      <Stack.Screen name="offline" />
                      <Stack.Screen name="(app)" />
                    </Stack>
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
