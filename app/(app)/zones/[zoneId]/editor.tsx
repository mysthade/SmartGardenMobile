import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Leaf } from 'lucide-react-native';

import { ENTITY_LIMITS } from '@smart-garden/validation';
import { api } from '@/src/lib/api';
import { formatApiError } from '@/src/lib/api-errors';
import { useTheme } from '@/src/theme/theme-context';
import { useI18n } from '@/src/i18n';
import { BotanicalBackdrop } from '@/src/components/ui/BotanicalChrome';
import { useZoneEditorStore } from '@/src/features/zone-editor/store';
import { useZoneAutosave } from '@/src/features/zone-editor/hooks/use-zone-autosave';
import { EditorToolbar } from '@/src/features/zone-editor/components/EditorToolbar';
import { ZoneCanvas } from '@/src/features/zone-editor/components/ZoneCanvas';
import { PlantCatalogSheet } from '@/src/features/zone-editor/components/PlantCatalogSheet';
import { PlantDetailSheet } from '@/src/features/zone-editor/components/PlantDetailSheet';
import { CreatePlantTypeModal } from '@/src/features/zone-editor/components/CreatePlantTypeModal';

/**
 * Мобільний редактор зони (порт веб zone-editor).
 * Дані: getBedLayout(zoneId) → store.hydrate; автозбереження: saveBedLayout (1.5с).
 */
export default function ZoneEditorScreen() {
  const params = useLocalSearchParams<{ zoneId?: string }>();
  const zoneId = params.zoneId ?? '';
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const isLandscape = width > height;
  const isWide = width >= 600 || isLandscape;
  const { theme } = useTheme();
  const { t } = useI18n();

  const [catalogOpen, setCatalogOpen] = useState(false);
  const [detailOpen, setDetailOpen] = useState(false);
  const [createTypeOpen, setCreateTypeOpen] = useState(false);

  const zone = useZoneEditorStore((s) => s.zone);
  const zoneType = useZoneEditorStore((s) => s.zoneType);
  const selectedId = useZoneEditorStore((s) => s.selectedId);
  const selected = useZoneEditorStore((s) => (s.selectedId ? (s.plants[s.selectedId] ?? null) : null));
  const showGrid = useZoneEditorStore((s) => s.showGrid);
  const snapToGrid = useZoneEditorStore((s) => s.snapToGrid);
  const saveStatus = useZoneEditorStore((s) => s.saveStatus);
  const lastError = useZoneEditorStore((s) => s.lastError);
  const canUndo = useZoneEditorStore((s) => s.history.past.length > 0);
  const canRedo = useZoneEditorStore((s) => s.history.future.length > 0);
  const activePlantsCount = useZoneEditorStore((s) =>
    Object.values(s.plants).reduce((acc, p) => (p.deleted ? acc : acc + 1), 0),
  );

  const hydrate = useZoneEditorStore((s) => s.hydrate);
  const select = useZoneEditorStore((s) => s.select);
  const zoomBy = useZoneEditorStore((s) => s.zoomBy);
  const resetView = useZoneEditorStore((s) => s.resetView);
  const toggleGrid = useZoneEditorStore((s) => s.toggleGrid);
  const toggleSnap = useZoneEditorStore((s) => s.toggleSnap);
  const duplicateSelected = useZoneEditorStore((s) => s.duplicateSelected);
  const deleteSelected = useZoneEditorStore((s) => s.deleteSelected);
  const undo = useZoneEditorStore((s) => s.undo);
  const redo = useZoneEditorStore((s) => s.redo);

  const { saveNow } = useZoneAutosave(zoneId);

  const layoutQuery = useQuery({
    queryKey: ['bed-layout', zoneId],
    queryFn: () => api.getBedLayout(zoneId),
    enabled: Boolean(zoneId),
    staleTime: 30_000,
  });

  const { refetch: refetchLayout } = layoutQuery;
  const didFocusRef = useRef(false);

  // При поверненні фокуса оновлюємо схему, якщо немає незбережених змін
  useFocusEffect(
    useCallback(() => {
      if (!didFocusRef.current) {
        didFocusRef.current = true;
        return;
      }
      const st = useZoneEditorStore.getState().saveStatus;
      if (zoneId && st !== 'dirty' && st !== 'saving' && st !== 'error') {
        void refetchLayout();
      }
    }, [zoneId, refetchLayout]),
  );

  useEffect(() => {
    if (!layoutQuery.data) {
      return;
    }
    const cur = useZoneEditorStore.getState();
    // Не перезаписуємо незбережені локальні зміни фоновим рефетчем
    if (
      cur.zoneId === layoutQuery.data.zone.id &&
      (cur.saveStatus === 'dirty' || cur.saveStatus === 'saving' || cur.saveStatus === 'error')
    ) {
      return;
    }
    hydrate(layoutQuery.data);
  }, [layoutQuery.data, hydrate]);

  // Відкривати деталі рослини при новому виборі.
  const prevSelected = useRef<string | null>(null);
  useEffect(() => {
    if (selectedId && selectedId !== prevSelected.current) {
      setDetailOpen(true);
    }
    if (!selectedId) {
      setDetailOpen(false);
    }
    prevSelected.current = selectedId;
  }, [selectedId]);

  // При зміні орієнтації перецентровуємо і вписуємо грядку у нові розміри екрана
  const prevLandscapeRef = useRef(isLandscape);
  useEffect(() => {
    if (prevLandscapeRef.current !== isLandscape) {
      prevLandscapeRef.current = isLandscape;
      resetView();
    }
  }, [isLandscape, resetView]);

  const handleZoomIn = useCallback(() => zoomBy(1.2), [zoomBy]);
  const handleZoomOut = useCallback(() => zoomBy(1 / 1.2), [zoomBy]);
  const handleToggleCatalog = useCallback(() => setCatalogOpen((prev) => !prev), []);
  const handleCloseCatalog = useCallback(() => setCatalogOpen(false), []);
  const handleCreateCustom = useCallback(() => {
    setCatalogOpen(false);
    setCreateTypeOpen(true);
  }, []);
  const handleDuplicate = useCallback(() => {
    const ok = duplicateSelected();
    if (!ok) {
      const reason = useZoneEditorStore.getState().lastBlockReason;
      if (reason === 'full') {
        Alert.alert(t('zoneEditor.bedFullTitle'), t('zoneEditor.bedFullMsg'));
      } else {
        Alert.alert(
          t('zoneEditor.maxPlantsTitle'),
          t('zoneEditor.maxPlantsMsg', { max: ENTITY_LIMITS.maxPlantsPerZone }),
        );
      }
    }
  }, [duplicateSelected, t]);
  const handleCloseDetail = useCallback(() => {
    setDetailOpen(false);
    select(null);
  }, [select]);
  const centerMeters = useMemo(
    () => ({ x: zone.widthM / 2, y: zone.heightM / 2 }),
    [zone.widthM, zone.heightM],
  );

  const goBack = useCallback(() => {
    if (saveStatus === 'saving') {
      void saveNow().then((ok) => {
        if (ok) {
          router.back();
        }
      });
      return;
    }
    if (saveStatus === 'dirty' || saveStatus === 'error') {
      Alert.alert(t('zoneEditor.unsavedTitle'), t('zoneEditor.unsavedMsg'), [
        { text: t('zoneEditor.stay'), style: 'cancel' },
        {
          text: t('zoneEditor.saveAndLeave'),
          onPress: () => {
            void saveNow().then((ok) => {
              if (ok) {
                router.back();
              }
            });
          },
        },
        {
          text: t('zoneEditor.leaveWithoutSaving'),
          style: 'destructive',
          onPress: () => {
            useZoneEditorStore.getState().reset();
            router.back();
          },
        },
      ]);
    } else {
      router.back();
    }
  }, [saveStatus, t, saveNow, router]);

  if (layoutQuery.isLoading) {
    return (
      <BotanicalBackdrop
        style={[
          styles.center,
          { paddingTop: insets.top, paddingBottom: insets.bottom },
        ]}
      >
        <ActivityIndicator size="large" color={theme.glow} />
        <Text style={[styles.centerText, { color: theme.mu }]}>{t('zoneEditor.loading')}</Text>
      </BotanicalBackdrop>
    );
  }

  if (layoutQuery.isError || !zoneId) {
    return (
      <BotanicalBackdrop
        style={[
          styles.center,
          { paddingTop: insets.top, paddingBottom: insets.bottom },
        ]}
      >
        <Leaf size={40} color={theme.mu} />
        <Text style={[styles.centerText, { color: theme.mu }]}>
          {zoneId
            ? formatApiError(layoutQuery.error, t('zoneEditor.loadErr'))
            : t('zoneEditor.notFound')}
        </Text>
        <Pressable onPress={goBack} style={[styles.retryBtn, { borderColor: theme.glow }]}>
          <Text style={[styles.retryText, { color: theme.glow }]}>{t('common.back')}</Text>
        </Pressable>
      </BotanicalBackdrop>
    );
  }

  return (
    <BotanicalBackdrop>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={[
          styles.root,
          {
            paddingTop: insets.top,
            paddingBottom: insets.bottom,
            paddingLeft: insets.left,
            paddingRight: insets.right,
          },
        ]}
      >
      <EditorToolbar
        zoneName={zone.name || t('zoneEditor.fallbackZone')}
        zoneType={zoneType}
        dimensionsText={`${Number(zone.widthM)}×${Number(zone.heightM)} ${t('zoneEditor.detail.unitM')}`}
        saveStatus={saveStatus}
        canUndo={canUndo}
        canRedo={canRedo}
        hasSelection={Boolean(selected)}
        showGrid={showGrid}
        snapToGrid={snapToGrid}
        catalogOpen={catalogOpen}
        isLandscape={isLandscape}
        onBack={goBack}
        onUndo={undo}
        onRedo={redo}
        onZoomIn={handleZoomIn}
        onZoomOut={handleZoomOut}
        onFit={resetView}
        onToggleGrid={toggleGrid}
        onToggleSnap={toggleSnap}
        onDuplicate={handleDuplicate}
        onDelete={deleteSelected}
        onOpenCatalog={handleToggleCatalog}
        onSave={() => void saveNow()}
        theme={theme}
      />

      {activePlantsCount >= ENTITY_LIMITS.softPlantsWarningPerZone ? (
        <View style={[styles.warnBar, { backgroundColor: theme.warnBg, borderBottomColor: theme.warnBorder }]}>
          <Text style={[styles.warnText, { color: theme.warnText }]}>
            {t('zoneEditor.plantsWarningBar', {
              count: activePlantsCount,
              max: ENTITY_LIMITS.maxPlantsPerZone,
            })}
          </Text>
        </View>
      ) : null}

      {lastError || saveStatus === 'error' ? (
        <View style={[styles.errorBar, { backgroundColor: theme.danger }]}>
          <Text style={styles.errorText} numberOfLines={2}>
            {lastError || t('zoneEditor.saveErr')}
          </Text>
          <Pressable onPress={() => void saveNow()} style={styles.retrySaveBtn} hitSlop={8}>
            <Text style={styles.retrySaveText}>{t('zoneEditor.retry')}</Text>
          </Pressable>
        </View>
      ) : null}

      <View style={isWide ? styles.workspaceRow : styles.workspaceCol}>
        {isWide && catalogOpen ? (
          <PlantCatalogSheet
            open={catalogOpen}
            asSidePanel
            onClose={handleCloseCatalog}
            onCreateCustom={handleCreateCustom}
            centerMeters={centerMeters}
            theme={theme}
          />
        ) : null}

        <View style={[styles.canvasArea, isLandscape && styles.canvasAreaLandscape]}>
          <ZoneCanvas theme={theme} />
        </View>

        <PlantDetailSheet
          plant={detailOpen ? selected : null}
          asSidePanel={isWide}
          onClose={handleCloseDetail}
          theme={theme}
        />
      </View>

      {!isWide ? (
        <PlantCatalogSheet
          open={catalogOpen}
          asSidePanel={false}
          onClose={handleCloseCatalog}
          onCreateCustom={handleCreateCustom}
          centerMeters={centerMeters}
          theme={theme}
        />
      ) : null}

      <CreatePlantTypeModal
        open={createTypeOpen}
        onClose={() => setCreateTypeOpen(false)}
        theme={theme}
      />
      </KeyboardAvoidingView>
    </BotanicalBackdrop>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, padding: 24 },
  centerText: { fontSize: 14, textAlign: 'center' },
  retryBtn: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 20, paddingVertical: 10, marginTop: 8 },
  retryText: { fontSize: 14, fontWeight: '700' },
  workspaceCol: { flex: 1 },
  workspaceRow: { flex: 1, flexDirection: 'row' },
  canvasArea: { flex: 1, padding: 10 },
  canvasAreaLandscape: { padding: 6 },
  errorBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 8,
    gap: 8,
  },
  errorText: { flex: 1, color: '#fff', fontSize: 12, fontWeight: '600' },
  retrySaveBtn: {
    backgroundColor: 'rgba(255,255,255,0.25)',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  retrySaveText: { color: '#fff', fontSize: 12, fontWeight: '700' },
  warnBar: {
    paddingHorizontal: 14,
    paddingVertical: 5,
    borderBottomWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
  },
  warnText: { fontSize: 12, fontWeight: '600' },
});

