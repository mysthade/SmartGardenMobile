import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Leaf, Plus } from 'lucide-react-native';

import { api } from '@/src/lib/api';
import { formatApiError } from '@/src/lib/api-errors';
import { useTheme } from '@/src/theme/theme-context';
import { useI18n } from '@/src/i18n';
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
  const plants = useZoneEditorStore((s) => s.plants);
  const selectedId = useZoneEditorStore((s) => s.selectedId);
  const showGrid = useZoneEditorStore((s) => s.showGrid);
  const snapToGrid = useZoneEditorStore((s) => s.snapToGrid);
  const saveStatus = useZoneEditorStore((s) => s.saveStatus);
  const lastError = useZoneEditorStore((s) => s.lastError);
  const history = useZoneEditorStore((s) => s.history);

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

  const selected = selectedId ? (plants[selectedId] ?? null) : null;
  const canUndo = history.past.length > 0;
  const canRedo = history.future.length > 0;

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
      if (zoneId && useZoneEditorStore.getState().saveStatus !== 'dirty') {
        void refetchLayout();
      }
    }, [zoneId, refetchLayout]),
  );

  useEffect(() => {
    if (layoutQuery.data) {
      hydrate(layoutQuery.data);
    }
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

  const goBack = () => {
    if (saveStatus === 'dirty' || saveStatus === 'error') {
      Alert.alert(t('zoneEditor.unsavedTitle'), t('zoneEditor.unsavedMsg'), [
        { text: t('zoneEditor.stay'), style: 'cancel' },
        {
          text: t('zoneEditor.saveAndLeave'),
          onPress: () => {
            saveNow();
            router.back();
          },
        },
        { text: t('zoneEditor.leaveWithoutSaving'), style: 'destructive', onPress: () => router.back() },
      ]);
    } else {
      router.back();
    }
  };

  if (layoutQuery.isLoading) {
    return (
      <View
        style={[
          styles.center,
          { backgroundColor: theme.bg, paddingTop: insets.top, paddingBottom: insets.bottom },
        ]}
      >
        <ActivityIndicator size="large" color={theme.ac} />
        <Text style={[styles.centerText, { color: theme.mu }]}>{t('zoneEditor.loading')}</Text>
      </View>
    );
  }

  if (layoutQuery.isError || !zoneId) {
    return (
      <View
        style={[
          styles.center,
          { backgroundColor: theme.bg, paddingTop: insets.top, paddingBottom: insets.bottom },
        ]}
      >
        <Leaf size={40} color={theme.mu} />
        <Text style={[styles.centerText, { color: theme.mu }]}>
          {zoneId
            ? formatApiError(layoutQuery.error, t('zoneEditor.loadErr'))
            : t('zoneEditor.notFound')}
        </Text>
        <Pressable onPress={goBack} style={[styles.retryBtn, { borderColor: theme.ac }]}>
          <Text style={[styles.retryText, { color: theme.ac }]}>{t('common.back')}</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View
      style={[
        styles.root,
        { backgroundColor: theme.bg, paddingTop: insets.top, paddingBottom: insets.bottom },
      ]}
    >
      <EditorToolbar
        zoneName={zone.name || t('zoneEditor.fallbackZone')}
        zoneType={zoneType}
        saveStatus={saveStatus}
        canUndo={canUndo}
        canRedo={canRedo}
        hasSelection={Boolean(selected)}
        showGrid={showGrid}
        snapToGrid={snapToGrid}
        onBack={goBack}
        onUndo={undo}
        onRedo={redo}
        onZoomIn={() => zoomBy(1.2)}
        onZoomOut={() => zoomBy(1 / 1.2)}
        onFit={resetView}
        onToggleGrid={toggleGrid}
        onToggleSnap={toggleSnap}
        onDuplicate={duplicateSelected}
        onDelete={deleteSelected}
        onSave={saveNow}
        theme={theme}
      />

      {lastError || saveStatus === 'error' ? (
        <View style={[styles.errorBar, { backgroundColor: theme.danger }]}>
          <Text style={styles.errorText} numberOfLines={2}>
            {lastError || t('zoneEditor.saveErr')}
          </Text>
          <Pressable onPress={saveNow} style={styles.retrySaveBtn} hitSlop={8}>
            <Text style={styles.retrySaveText}>{t('zoneEditor.retry')}</Text>
          </Pressable>
        </View>
      ) : null}

      <View style={isWide ? styles.workspaceRow : styles.workspaceCol}>
        {isWide && catalogOpen ? (
          <PlantCatalogSheet
            open={catalogOpen}
            asSidePanel
            onClose={() => setCatalogOpen(false)}
            onCreateCustom={() => {
              setCatalogOpen(false);
              setCreateTypeOpen(true);
            }}
            centerMeters={{ x: zone.widthM / 2, y: zone.heightM / 2 }}
            theme={theme}
          />
        ) : null}

        <View style={styles.canvasArea}>
          <ZoneCanvas theme={theme} />
        </View>
      </View>

      {!catalogOpen ? (
        <Pressable
          accessibilityLabel={t('zoneEditor.openCatalogA11y')}
          onPress={() => setCatalogOpen(true)}
          style={[styles.fab, { backgroundColor: theme.ac, bottom: insets.bottom + 24, right: 24 }]}
        >
          <Plus size={20} color="#fff" />
          <Text style={styles.fabText}>{t('zoneEditor.plantBtn')}</Text>
        </Pressable>
      ) : null}

      {!isWide ? (
        <PlantCatalogSheet
          open={catalogOpen}
          asSidePanel={false}
          onClose={() => setCatalogOpen(false)}
          onCreateCustom={() => {
            setCatalogOpen(false);
            setCreateTypeOpen(true);
          }}
          centerMeters={{ x: zone.widthM / 2, y: zone.heightM / 2 }}
          theme={theme}
        />
      ) : null}

      <PlantDetailSheet
        plant={detailOpen ? selected : null}
        onClose={() => {
          setDetailOpen(false);
          select(null);
        }}
        theme={theme}
      />

      <CreatePlantTypeModal
        open={createTypeOpen}
        onClose={() => setCreateTypeOpen(false)}
        theme={theme}
      />
    </View>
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
  fab: {
    position: 'absolute',
    right: 18,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 28,
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 5,
  },
  fabText: { color: '#fff', fontSize: 14, fontWeight: '800' },
});

