import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  BackHandler,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AlertTriangle, Compass, Plus, RefreshCw } from 'lucide-react-native';
import type { GardenPlanDetailsDto, GardenPlanDto } from '@smart-garden/types';

import { useTheme } from '@/src/theme/theme-context';
import { useI18n } from '@/src/i18n';
import { useGardenPlannerStore } from '@/src/features/planner/store/use-planner-store';
import {
  useGardenPlans,
  useActiveGardenPlan,
  useGardenPlan,
  useCreateGardenPlan,
} from '@/src/features/planner/hooks/use-planner-data';
import { usePlannerAutosave } from '@/src/features/planner/hooks/use-planner-autosave';

import { PlannerCanvas } from '@/src/features/planner/components/canvas/PlannerCanvas';
import { PlannerCanvas25D } from '@/src/features/planner/components/canvas-25d/PlannerCanvas25D';
import { Planner3DErrorBoundary } from '@/src/features/planner/components/canvas-3d/Planner3DErrorBoundary';
import { PlannerTopBar } from '@/src/features/planner/components/toolbar/PlannerTopBar';
import { PlannerBottomBar } from '@/src/features/planner/components/toolbar/PlannerBottomBar';
import { CameraPresetBar } from '@/src/features/planner/components/toolbar/CameraPresetBar';
import { PlannerControlPanel } from '@/src/features/planner/components/overlays/PlannerControlPanel';
import { ScaleBar } from '@/src/features/planner/components/overlays/ScaleBar';
import { LegendOverlay } from '@/src/features/planner/components/overlays/LegendOverlay';

const LazyPlannerCanvas3D = React.lazy(
  () => import('@/src/features/planner/components/canvas-3d/PlannerCanvas3D'),
);

import { ObjectLibrarySheet } from '@/src/features/planner/components/sheets/ObjectLibrarySheet';
import { ObjectPropertiesSheet } from '@/src/features/planner/components/sheets/ObjectPropertiesSheet';
import { LayersSheet } from '@/src/features/planner/components/sheets/LayersSheet';
import { PlanSelectorModal } from '@/src/features/planner/components/sheets/PlanSelectorModal';
import { ConflictModal } from '@/src/features/planner/components/sheets/ConflictModal';
import { AreaSummaryModal } from '@/src/features/planner/components/sheets/AreaSummaryModal';
import { ObjectListModal } from '@/src/features/planner/components/sheets/ObjectListModal';

export default function GardenPlannerScreen() {
  const params = useLocalSearchParams<{
    gardenId?: string | string[];
    planId?: string | string[];
  }>();

  const gardenId = Array.isArray(params.gardenId)
    ? params.gardenId[0] || ''
    : params.gardenId || '';
  const routePlanId = Array.isArray(params.planId)
    ? params.planId[0]
    : params.planId;

  const { theme, toggleTheme } = useTheme();
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();

  // Selected plan state
  const [selectedPlanId, setSelectedPlanId] = useState<string | null>(routePlanId || null);

  // Sheets and modals state
  const [isLibraryOpen, setIsLibraryOpen] = useState(false);
  const [isPropertiesOpen, setIsPropertiesOpen] = useState(false);
  const [isLayersOpen, setIsLayersOpen] = useState(false);
  const [isPlanSelectorOpen, setIsPlanSelectorOpen] = useState(false);
  const [isAreaSummaryOpen, setIsAreaSummaryOpen] = useState(false);
  const [isObjectListOpen, setIsObjectListOpen] = useState(false);
  const [conflictPendingData, setConflictPendingData] = useState<GardenPlanDetailsDto | null>(null);

  // Store bindings
  const storePlanName = useGardenPlannerStore((s) => s.plan.name);
  const storeVersion = useGardenPlannerStore((s) => s.plan.version);
  const dirtyIds = useGardenPlannerStore((s) => s.dirtyIds);
  const saveStatus = useGardenPlannerStore((s) => s.saveStatus);
  const isDirty = dirtyIds.length > 0 || saveStatus === 'dirty';
  const selectedIds = useGardenPlannerStore((s) => s.selectedIds);
  const viewMode = useGardenPlannerStore((s) => s.viewMode);
  const setViewMode = useGardenPlannerStore((s) => s.setViewMode);
  const applyCameraPreset = useGardenPlannerStore((s) => s.applyCameraPreset);
  const resetCamera3D = useGardenPlannerStore((s) => s.resetCamera3D);
  const hydrate = useGardenPlannerStore((s) => s.hydrate);
  const clearSelection = useGardenPlannerStore((s) => s.clearSelection);
  const select = useGardenPlannerStore((s) => s.select);
  const setView = useGardenPlannerStore((s) => s.setView);
  const zoomToFit = useGardenPlannerStore((s) => s.zoomToFit);

  // Queries
  const {
    data: rawPlans,
    isLoading: plansLoading,
    error: plansError,
    refetch: refetchPlans,
  } = useGardenPlans(gardenId);

  const plans = useMemo<GardenPlanDto[]>(() => {
    if (Array.isArray(rawPlans)) return rawPlans;
    if (
      rawPlans &&
      typeof rawPlans === 'object' &&
      'data' in rawPlans &&
      Array.isArray((rawPlans as { data: unknown }).data)
    ) {
      return (rawPlans as { data: GardenPlanDto[] }).data;
    }
    return [];
  }, [rawPlans]);

  const {
    data: activePlan,
    isLoading: activePlanLoading,
  } = useActiveGardenPlan(gardenId);

  // Decide which plan ID to load: user selection -> route parameter -> active plan -> first in list
  const effectivePlanId = useMemo(() => {
    if (selectedPlanId) return selectedPlanId;
    if (activePlan?.id) return activePlan.id;
    if (plans.length > 0 && plans[0]?.id) return plans[0].id;
    return null;
  }, [selectedPlanId, activePlan, plans]);

  const {
    data: planDetails,
    isLoading: planDetailsLoading,
    error: planDetailsError,
    refetch: refetchPlanDetails,
  } = useGardenPlan(effectivePlanId);

  const createPlanMutation = useCreateGardenPlan(gardenId);

  // Hydrate store when planDetails finishes loading or plan changes
  const lastLoadedPlanIdRef = useRef<string | null>(null);
  useEffect(() => {
    if (planDetails && planDetails.id) {
      if (lastLoadedPlanIdRef.current !== planDetails.id) {
        lastLoadedPlanIdRef.current = planDetails.id;
        hydrate(planDetails, plans);
      } else if (planDetails.version > storeVersion) {
        // If server version is newer and user has no local changes, rehydrate smoothly
        if (!isDirty) {
          hydrate(planDetails, plans);
        } else {
          // Conflict detected: local unsaved changes while server has newer version
          setConflictPendingData(planDetails);
        }
      }
    }
  }, [planDetails, plans, hydrate, storeVersion, isDirty]);

  // Connect autosave hook (debounced 1.5s batch save)
  const { saveNow, saveStatus: autoSaveStatus } = usePlannerAutosave(
    gardenId,
    effectivePlanId,
  );

  // Open properties sheet automatically when a single object is selected in 2D
  useEffect(() => {
    if (viewMode === '2D') {
      if (selectedIds.length === 1) {
        setIsPropertiesOpen(true);
      } else if (selectedIds.length === 0) {
        setIsPropertiesOpen(false);
      }
    }
  }, [selectedIds.length, viewMode]);

  // Fit to screen callback
  const handleFitToScreen = useCallback(() => {
    zoomToFit(width, Math.max(100, height - 120));
  }, [zoomToFit, width, height]);

  // Back action with unsaved changes confirmation
  const handleBack = useCallback(() => {
    if (isDirty) {
      const confirmLeave = () => router.back();
      if (Platform.OS === 'web' && typeof window !== 'undefined') {
        if (window.confirm(t('planner.screen.unsavedMsg'))) {
          confirmLeave();
        }
      } else {
        Alert.alert(
          t('planner.screen.unsavedTitle'),
          t('planner.screen.unsavedMsg'),
          [
            { text: t('planner.screen.stay'), style: 'cancel' },
            { text: t('planner.screen.saveAndLeave'), onPress: () => { void saveNow(); router.back(); } },
            { text: t('planner.screen.leaveWithoutSaving'), style: 'destructive', onPress: confirmLeave },
          ],
        );
      }
    } else {
      router.back();
    }
  }, [isDirty, saveNow, t]);

  const handleBackRef = useRef(handleBack);
  useEffect(() => {
    handleBackRef.current = handleBack;
  }, [handleBack]);

  // Android Hardware Back button handling
  useEffect(() => {
    const onHardwareBack = () => {
      if (isLibraryOpen) {
        setIsLibraryOpen(false);
        return true;
      }
      if (isPropertiesOpen) {
        setIsPropertiesOpen(false);
        return true;
      }
      if (isLayersOpen) {
        setIsLayersOpen(false);
        return true;
      }
      if (isPlanSelectorOpen) {
        setIsPlanSelectorOpen(false);
        return true;
      }
      if (isAreaSummaryOpen) {
        setIsAreaSummaryOpen(false);
        return true;
      }
      if (selectedIds.length > 0) {
        clearSelection();
        return true;
      }
      handleBackRef.current();
      return true;
    };

    const sub = BackHandler.addEventListener('hardwareBackPress', onHardwareBack);
    return () => sub.remove();
  }, [
    isLibraryOpen,
    isPropertiesOpen,
    isLayersOpen,
    isPlanSelectorOpen,
    isAreaSummaryOpen,
    selectedIds.length,
    clearSelection,
  ]);

  // Conflict resolution
  const handleKeepMine = useCallback(() => {
    setConflictPendingData(null);
  }, []);

  const handleTakeServer = useCallback(() => {
    if (conflictPendingData) {
      hydrate(conflictPendingData, plans);
    }
    setConflictPendingData(null);
  }, [conflictPendingData, hydrate, plans]);

  // Loading state
  const isInitialLoading = (plansLoading || activePlanLoading) && plans.length === 0;

  if (isInitialLoading) {
    return (
      <View
        style={[
          styles.centerScreen,
          {
            backgroundColor: theme.bg,
            paddingTop: insets.top + 24,
            paddingBottom: insets.bottom + 24,
            paddingLeft: insets.left + 24,
            paddingRight: insets.right + 24,
          },
        ]}
      >
        <ActivityIndicator size="large" color={theme.ac} />
        <Text style={[styles.loadingText, { color: theme.tx }]}>{t('planner.screen.loading')}</Text>
      </View>
    );
  }

  // Error state for plans list
  if (plansError) {
    return (
      <View
        style={[
          styles.centerScreen,
          {
            backgroundColor: theme.bg,
            padding: 24,
            paddingTop: insets.top + 24,
            paddingBottom: insets.bottom + 24,
            paddingLeft: insets.left + 24,
            paddingRight: insets.right + 24,
          },
        ]}
      >
        <AlertTriangle size={48} color="#e74c3c" />
        <Text style={[styles.errorTitle, { color: theme.tx }]}>{t('planner.screen.loadErrTitle')}</Text>
        <Text style={[styles.errorSubtitle, { color: theme.mu }]}>
          {t('planner.screen.loadErrSub')}
        </Text>
        <Pressable
          style={[styles.retryBtn, { backgroundColor: theme.ac }]}
          onPress={() => refetchPlans()}
        >
          <RefreshCw size={18} color="#fff" />
          <Text style={styles.retryBtnText}>{t('planner.screen.retry')}</Text>
        </Pressable>
      </View>
    );
  }

  // Empty state: no plans created yet in this garden
  if (!plansLoading && plans.length === 0) {
    return (
      <View
        style={[
          styles.centerScreen,
          {
            backgroundColor: theme.bg,
            padding: 24,
            paddingTop: insets.top + 24,
            paddingBottom: insets.bottom + 24,
            paddingLeft: insets.left + 24,
            paddingRight: insets.right + 24,
          },
        ]}
      >
        <Compass size={64} color={theme.ac} />
        <Text style={[styles.emptyTitle, { color: theme.tx }]}>{t('planner.screen.emptyTitle')}</Text>
        <Text style={[styles.emptySubtitle, { color: theme.mu }]}>
          {t('planner.screen.emptySub')}
        </Text>
        <Pressable
          style={[styles.primaryActionBtn, { backgroundColor: theme.ac }]}
          onPress={() => {
            createPlanMutation.mutate(
              {
                name: t('planner.store.defaultPlan'),
                widthCm: 2000,
                heightCm: 1500,
                gridSizeCm: 50,
                northAngleDeg: 0,
              },
              {
                onSuccess: (newPlan) => {
                  setSelectedPlanId(newPlan.id);
                },
              },
            );
          }}
        >
          <Plus size={20} color="#fff" />
          <Text style={styles.primaryActionBtnText}>{t('planner.screen.createPlanBtn')}</Text>
        </Pressable>
      </View>
    );
  }

  // Plan details error
  if (planDetailsError && !planDetails) {
    return (
      <View
        style={[
          styles.centerScreen,
          {
            backgroundColor: theme.bg,
            padding: 24,
            paddingTop: insets.top + 24,
            paddingBottom: insets.bottom + 24,
            paddingLeft: insets.left + 24,
            paddingRight: insets.right + 24,
          },
        ]}
      >
        <AlertTriangle size={48} color="#e74c3c" />
        <Text style={[styles.errorTitle, { color: theme.tx }]}>{t('planner.screen.planErrTitle')}</Text>
        <Text style={[styles.errorSubtitle, { color: theme.mu }]}>
          {t('planner.screen.planErrSub')}
        </Text>
        <Pressable
          style={[styles.retryBtn, { backgroundColor: theme.ac }]}
          onPress={() => refetchPlanDetails()}
        >
          <RefreshCw size={18} color="#fff" />
          <Text style={styles.retryBtnText}>{t('planner.screen.retry')}</Text>
        </Pressable>
      </View>
    );
  }

  const isDark = theme.name === 'dark';

  return (
    <View
      style={[
        styles.screen,
        { backgroundColor: theme.bg, paddingLeft: insets.left, paddingRight: insets.right },
      ]}
    >
      {/* Safe Area Top Offset */}
      <View style={{ height: insets.top, backgroundColor: theme.pn }} />

      {/* Top Toolbar */}
      <PlannerTopBar
        planTitle={storePlanName || planDetails?.name || t('planner.screen.fallbackPlanTitle')}
        saveStatus={autoSaveStatus}
        isDirty={isDirty}
        onBack={handleBack}
        onOpenPlanSelector={() => setIsPlanSelectorOpen(true)}
        onSave={() => void saveNow()}
        onOpenSettings={() => setIsLayersOpen(true)}
        onToggleTheme={toggleTheme}
        isDark={isDark}
        theme={theme}
      />

      {/* Main Canvas Area */}
      <View style={styles.canvasContainer}>
        {planDetailsLoading && !planDetails ? (
          <View style={styles.centerAbsolute}>
            <ActivityIndicator size="large" color={theme.ac} />
          </View>
        ) : viewMode === '2D' ? (
          <PlannerCanvas isDark={isDark} />
        ) : viewMode === '2.5D' ? (
          <PlannerCanvas25D isDark={isDark} />
        ) : (
          <Planner3DErrorBoundary
            isDark={isDark}
            onFallbackTo25D={() => setViewMode('2.5D')}
          >
            <React.Suspense
              fallback={
                <View style={styles.centerAbsolute}>
                  <ActivityIndicator size="large" color={theme.ac} />
                  <Text style={[styles.loadingText, { color: theme.tx }]}>
                    {t('planner.screen.loading3D')}
                  </Text>
                </View>
              }
            >
              <LazyPlannerCanvas3D
                isDark={isDark}
                onFallbackTo25D={() => setViewMode('2.5D')}
                onOpenProperties={() => setIsPropertiesOpen(true)}
              />
            </React.Suspense>
          </Planner3DErrorBoundary>
        )}

        {/* Floating Overlays on Canvas */}
        <PlannerControlPanel isDark={isDark} onFitToScreen={handleFitToScreen} />
        {viewMode === '2D' && (
          <>
            <ScaleBar isDark={isDark} />
            <LegendOverlay isDark={isDark} />
          </>
        )}
      </View>

      {/* Bottom Area: 2D Toolbar or Camera Presets Bar */}
      {viewMode === '2D' ? (
        <PlannerBottomBar
          onOpenObjectLibrary={() => setIsLibraryOpen(true)}
          onOpenLayers={() => setIsLayersOpen(true)}
          onOpenAreaSummary={() => setIsAreaSummaryOpen(true)}
          onOpenObjectList={() => setIsObjectListOpen(true)}
          onFitToScreen={handleFitToScreen}
          theme={theme}
        />
      ) : (
        <CameraPresetBar
          onApplyPreset={applyCameraPreset}
          onResetCamera={resetCamera3D}
          onEditIn2D={() => setViewMode('2D')}
          hasSelection={selectedIds.length > 0}
          theme={theme}
        />
      )}

      {/* Safe Area Bottom Offset */}
      <View style={{ height: insets.bottom, backgroundColor: theme.pn }} />

      {/* Object Library Bottom Sheet */}
      <ObjectLibrarySheet
        visible={isLibraryOpen}
        onClose={() => setIsLibraryOpen(false)}
        isDark={isDark}
      />

      {/* Object Properties Sheet */}
      <ObjectPropertiesSheet
        visible={isPropertiesOpen}
        onClose={() => setIsPropertiesOpen(false)}
        isDark={isDark}
      />

      {/* Layers Sheet */}
      <LayersSheet
        visible={isLayersOpen}
        onClose={() => setIsLayersOpen(false)}
        isDark={isDark}
      />

      {/* Plan Switcher Modal */}
      <PlanSelectorModal
        visible={isPlanSelectorOpen}
        onClose={() => setIsPlanSelectorOpen(false)}
        gardenId={gardenId}
        activePlanId={effectivePlanId || ''}
        plans={plans}
        onSelectPlan={(id: string) => {
          setSelectedPlanId(id);
          setIsPlanSelectorOpen(false);
        }}
        isDark={isDark}
      />

      {/* Conflict Resolution Modal */}
      <ConflictModal
        visible={Boolean(conflictPendingData)}
        onKeepMine={handleKeepMine}
        onTakeServer={handleTakeServer}
        theme={theme}
      />

      {/* Area Breakdown Summary Modal */}
      <AreaSummaryModal
        visible={isAreaSummaryOpen}
        onClose={() => setIsAreaSummaryOpen(false)}
        isDark={isDark}
      />

      {/* Object List Modal */}
      <ObjectListModal
        visible={isObjectListOpen}
        onClose={() => setIsObjectListOpen(false)}
        onSelectAndCenter={(obj) => {
          select(obj.id, false);
          setView({
            offsetX: width / 2 - (obj.xCm + obj.widthCm / 2) * 0.25,
            offsetY: height / 2 - (obj.yCm + obj.heightCm / 2) * 0.25,
          });
        }}
        onFitToScreen={handleFitToScreen}
        isDark={isDark}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  canvasContainer: {
    flex: 1,
    position: 'relative',
    overflow: 'hidden',
  },
  centerScreen: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerAbsolute: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.05)',
  },
  loadingText: {
    marginTop: 14,
    fontSize: 15,
    fontWeight: '600',
  },
  errorTitle: {
    fontSize: 18,
    fontWeight: '700',
    marginTop: 16,
    textAlign: 'center',
  },
  errorSubtitle: {
    fontSize: 14,
    textAlign: 'center',
    marginTop: 8,
    marginBottom: 20,
    lineHeight: 20,
  },
  retryBtn: {
    height: 44,
    paddingHorizontal: 20,
    borderRadius: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  retryBtnText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '700',
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: '700',
    marginTop: 16,
    textAlign: 'center',
  },
  emptySubtitle: {
    fontSize: 14,
    textAlign: 'center',
    marginTop: 8,
    marginBottom: 24,
    lineHeight: 20,
    maxWidth: 320,
  },
  primaryActionBtn: {
    height: 48,
    paddingHorizontal: 24,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  primaryActionBtnText: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '700',
  },
});
