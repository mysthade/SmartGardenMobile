import { Redirect, Stack } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { OfflineBanner } from '@/src/components/OfflineBanner';
import { AppLoadingSkeleton } from '@/src/components/skeleton';
import { useAuth } from '@/src/features/auth/auth-context';
import {
  createTelegramModalScreenOptions,
  createTelegramStackOptions,
} from '@/src/navigation/telegram-transitions';
import { useTheme } from '@/src/theme/theme-context';

/** Auth guard for the private area with Tabs and detail sub-screens. */
export default function AppLayout() {
  const { status } = useAuth();
  const { theme } = useTheme();

  if (status === 'loading') {
    return <AppLoadingSkeleton testID="app-layout-loading-skeleton" />;
  }

  if (status === 'anonymous') {
    return <Redirect href="/login" />;
  }

  const stackOptions = createTelegramStackOptions(theme.bg);
  const modalOptions = createTelegramModalScreenOptions(theme.bg);

  return (
    <View style={[styles.flex, { backgroundColor: theme.bg }]}>
      <OfflineBanner />
      <Stack screenOptions={stackOptions}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false, gestureEnabled: false }} />
        <Stack.Screen name="journal" />
        <Stack.Screen name="harvests" />
        <Stack.Screen name="problems" />
        <Stack.Screen name="analytics" />
        <Stack.Screen name="profile" />
        <Stack.Screen name="planner" />
        <Stack.Screen name="gardens/[gardenId]/planner" options={modalOptions} />
        <Stack.Screen name="zones/[zoneId]/editor" options={modalOptions} />
        <Stack.Screen name="plants/[plantId]" />
      </Stack>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
});
