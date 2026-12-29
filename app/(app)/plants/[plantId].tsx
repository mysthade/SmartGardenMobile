import { useState, useCallback, useEffect, useRef } from 'react';
import {
  ActivityIndicator,
  Alert,
  BackHandler,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { ModalKeyboardView } from '@/src/components/ModalKeyboardView';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter, useFocusEffect } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { PlantDto } from '@smart-garden/types';
import { useTheme } from '@/src/theme/theme-context';
import { BotanicalBackdrop } from '@/src/components/ui/BotanicalChrome';
import { useI18n } from '@/src/i18n';
import { api } from '@/src/lib/api';
import { formatApiError } from '@/src/lib/api-errors';
import { PlantHeader } from '@/src/features/plants/components/PlantHeader';
import { PlantTabsBar } from '@/src/features/plants/components/PlantTabsBar';
import { OverviewTab } from '@/src/features/plants/components/tabs/OverviewTab';
import { JournalTab } from '@/src/features/plants/components/tabs/JournalTab';
import { HarvestsTab } from '@/src/features/plants/components/tabs/HarvestsTab';
import { ProblemsTab } from '@/src/features/plants/components/tabs/ProblemsTab';
import { CareTab } from '@/src/features/plants/components/tabs/CareTab';
import { PhotosTab } from '@/src/features/plants/components/tabs/PhotosTab';
import { PlantTasksTab } from '@/src/features/plants/components/tabs/PlantTasksTab';
import type { PlantTabKey } from '@/src/features/plants/lib/plant-helpers';

export default function PlantDetailScreen() {
  const { plantId } = useLocalSearchParams<{ plantId: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { theme } = useTheme();
  const { t } = useI18n();
  const queryClient = useQueryClient();

  const [activeTab, setActiveTab] = useState<PlantTabKey>('overview');
  const [isOverviewDirty, setIsOverviewDirty] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const didFocusRef = useRef(false);

  // Fetch Plant
  const {
    data: plant,
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ['plants', plantId],
    queryFn: () => api.getPlant(plantId),
    enabled: Boolean(plantId),
    staleTime: 30_000,
  });

  // Refetch on subsequent screen focuses to keep synced with web changes
  useFocusEffect(
    useCallback(() => {
      if (!didFocusRef.current) {
        didFocusRef.current = true;
        return;
      }
      if (plantId) {
        void refetch();
      }
    }, [plantId, refetch]),
  );

  const handleSelectTab = useCallback((tab: PlantTabKey) => {
    setActiveTab(tab);
  }, []);

  // Save Plant Overview Mutation
  const saveMutation = useMutation({
    mutationFn: (values: Partial<PlantDto> & { version: number }) =>
      api.updatePlant(plantId, values),
    onSuccess: (updated) => {
      queryClient.setQueryData(['plants', plantId], updated);
      setServerError(null);
      void queryClient.invalidateQueries({ queryKey: ['plants', plantId] });
      void queryClient.invalidateQueries({ queryKey: ['plants'] });
      if (updated.zoneId) {
        void queryClient.invalidateQueries({ queryKey: ['bed-layout', updated.zoneId] });
      }
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      void queryClient.invalidateQueries({ queryKey: ['analytics'] });
      Alert.alert(t('plant.screen.savedTitle'), t('plant.screen.savedMsg'));
    },
    onError: (err) => {
      setServerError(formatApiError(err, t('plant.screen.saveErr')));
    },
  });

  // Delete Plant Mutation
  const deleteMutation = useMutation({
    mutationFn: () => api.deletePlant(plantId),
    onSuccess: () => {
      router.back();
      void queryClient.invalidateQueries({ queryKey: ['plants'] });
      if (plant?.zoneId) {
        void queryClient.invalidateQueries({ queryKey: ['bed-layout', plant.zoneId] });
      }
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      void queryClient.invalidateQueries({ queryKey: ['analytics'] });
    },
    onError: (err) => {
      Alert.alert(t('common.error'), formatApiError(err, t('plant.screen.deleteErr')));
    },
  });

  const confirmDelete = useCallback(() => {
    Alert.alert(
      t('plant.screen.deleteTitle'),
      t('plant.screen.deleteMsg', { name: plant?.name ?? t('plant.screen.fallbackPlant') }),
      [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: t('common.delete'),
          style: 'destructive',
          onPress: () => {
            deleteMutation.mutate();
          },
        },
      ],
    );
  }, [plant?.name, deleteMutation, t]);

  // Handle Safe Navigation Back with Dirty Check
  const handleBack = useCallback(() => {
    if (isOverviewDirty) {
      Alert.alert(
        t('plant.screen.unsavedTitle'),
        t('plant.screen.unsavedMsg'),
        [
          { text: t('plant.screen.stay'), style: 'cancel' },
          {
            text: t('plant.screen.leaveWithoutSaving'),
            style: 'destructive',
            onPress: () => router.back(),
          },
        ],
      );
    } else {
      router.back();
    }
  }, [isOverviewDirty, router, t]);

  // Hardware Back Handler on Android
  useEffect(() => {
    const onHardwareBack = () => {
      if (isOverviewDirty) {
        handleBack();
        return true;
      }
      return false;
    };
    const sub = BackHandler.addEventListener('hardwareBackPress', onHardwareBack);
    return () => sub.remove();
  }, [isOverviewDirty, handleBack]);

  if (isLoading) {
    return (
      <View
        style={[
          styles.loadingCenter,
          {
            backgroundColor: theme.bg,
            paddingTop: insets.top,
            paddingBottom: insets.bottom,
            paddingLeft: insets.left,
            paddingRight: insets.right,
          },
        ]}
      >
        <ActivityIndicator size="large" color={theme.ac} />
        <Text maxFontSizeMultiplier={1.3} style={[styles.loadingText, { color: theme.mu }]}>
          {t('plant.screen.loading')}
        </Text>
      </View>
    );
  }

  if (isError || !plant) {
    return (
      <View
        style={[
          styles.errorCenter,
          {
            backgroundColor: theme.bg,
            paddingTop: insets.top,
            paddingBottom: insets.bottom,
            paddingLeft: insets.left,
            paddingRight: insets.right,
          },
        ]}
      >
        <Text maxFontSizeMultiplier={1.3} style={[styles.errorTitle, { color: theme.danger }]}>
          {t('plant.screen.loadErrTitle')}
        </Text>
        <Text maxFontSizeMultiplier={1.3} style={[styles.errorDesc, { color: theme.mu }]}>
          {error instanceof Error ? error.message : t('plant.screen.loadErrFallback')}
        </Text>
        <Pressable
          onPress={() => void refetch()}
          style={[styles.retryBtn, { backgroundColor: theme.ac }]}
        >
          <Text style={styles.retryBtnText}>{t('plant.screen.retry')}</Text>
        </Pressable>
        <Pressable onPress={() => router.back()} style={styles.cancelLink}>
          <Text style={[styles.cancelLinkText, { color: theme.mu }]}>{t('plant.screen.goBack')}</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <BotanicalBackdrop
      style={{
        paddingTop: insets.top,
        paddingBottom: insets.bottom,
        paddingLeft: insets.left,
        paddingRight: insets.right,
      }}
    >
      {/* 1. Header (Fixed, not inside scroll to prevent horizontal tabs conflict) */}
      <PlantHeader
        plant={plant}
        theme={theme}
        onBack={handleBack}
        onDelete={confirmDelete}
        isDeleting={deleteMutation.isPending}
      />

      {/* 2. Horizontally scrollable Segmented Tab Control */}
      <PlantTabsBar
        activeTab={activeTab}
        onSelectTab={handleSelectTab}
        counts={{
          problems: plant.openProblemsCount ?? 0,
        }}
        theme={theme}
      />

      {/* 3. Tab Content Area with Keyboard handling */}
      <ModalKeyboardView style={styles.flex1}>
        {activeTab === 'overview' ? (
          <OverviewTab
            plant={plant}
            theme={theme}
            onSave={async (values) => {
              await saveMutation.mutateAsync(values);
            }}
            isSaving={saveMutation.isPending}
            serverError={serverError}
            onDirtyChange={setIsOverviewDirty}
          />
        ) : null}

        {activeTab === 'notes' ? (
          <JournalTab plantId={plantId} theme={theme} />
        ) : null}

        {activeTab === 'harvests' ? (
          <HarvestsTab plantId={plantId} theme={theme} />
        ) : null}

        {activeTab === 'problems' ? (
          <ProblemsTab plant={plant} theme={theme} />
        ) : null}

        {activeTab === 'care' ? (
          <CareTab plantId={plantId} theme={theme} />
        ) : null}

        {activeTab === 'photos' ? (
          <PhotosTab plantId={plantId} theme={theme} />
        ) : null}

        {activeTab === 'tasks' ? (
          <PlantTasksTab plantId={plantId} theme={theme} />
        ) : null}
      </ModalKeyboardView>
    </BotanicalBackdrop>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  flex1: {
    flex: 1,
  },
  loadingCenter: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
    fontWeight: '600',
  },
  errorCenter: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  errorTitle: {
    fontSize: 18,
    fontWeight: '800',
    marginBottom: 8,
  },
  errorDesc: {
    fontSize: 14,
    textAlign: 'center',
    marginBottom: 20,
  },
  retryBtn: {
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 12,
    marginBottom: 12,
  },
  retryBtnText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '700',
  },
  cancelLink: {
    padding: 8,
  },
  cancelLinkText: {
    fontSize: 14,
    fontWeight: '600',
  },
  placeholderContainer: {
    flex: 1,
    padding: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  placeholderText: {
    fontSize: 14,
    fontWeight: '600',
  },
});
