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

import * as Haptics from 'expo-haptics';
import {
  ZONE_PLANTS_HARD_CAP,
  computeZoneCapacity,
  getZoneWarningThreshold,
} from '@smart-garden/validation';
import type { PlantTypeDto } from '@smart-garden/types';
import { api } from '@/src/lib/api';
import { formatApiError } from '@/src/lib/api-errors';
import { useTheme } from '@/src/theme/theme-context';
import { useI18n } from '@/src/i18n';
import { BotanicalBackdrop } from '@/src/components/ui/BotanicalChrome';
import { useZoneEditorStore } from '@/src/features/zone-editor/store';
import { useZoneAutosave } from '@/src/features/zone-editor/hooks/use-zone-autosave';
import {
  cellPlantDiameterM,
  computeFillPositions,
  isSnapHidingMostPositions,
  type RowZoneBounds,
} from '@/src/features/zone-editor/lib/geometry';
import { EditorToolbar } from '@/src/features/zone-editor/components/EditorToolbar';
import { RowToolBar } from '@/src/features/zone-editor/components/RowToolBar';
import { FillToolBar } from '@/src/features/zone-editor/components/FillToolBar';
import { ZoneCanvas, type RowCommitFeedback } from '@/src/features/zone-editor/components/ZoneCanvas';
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
  const [catalogPurpose, setCatalogPurpose] = useState<'add' | 'row-template' | 'fill-template'>('add');
  const [detailOpen, setDetailOpen] = useState(false);
  const [createTypeOpen, setCreateTypeOpen] = useState(false);
  const [rowToast, setRowToast] = useState<string | null>(null);
  const rowToastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const zone = useZoneEditorStore((s) => s.zone);
  const zoneType = useZoneEditorStore((s) => s.zoneType);
  const settings = useZoneEditorStore((s) => s.settings);
  const plantsMap = useZoneEditorStore((s) => s.plants);
  const selectedId = useZoneEditorStore((s) => s.selectedId);
  const selected = useZoneEditorStore((s) => (s.selectedId ? (s.plants[s.selectedId] ?? null) : null));
  const showGrid = useZoneEditorStore((s) => s.showGrid);
  const snapToGrid = useZoneEditorStore((s) => s.snapToGrid);
  const gridStepM = useZoneEditorStore((s) => s.gridStepM);
  const rowTool = useZoneEditorStore((s) => s.rowTool);
  const fillTool = useZoneEditorStore((s) => s.fillTool);
  const saveStatus = useZoneEditorStore((s) => s.saveStatus);
  const lastError = useZoneEditorStore((s) => s.lastError);
  const canUndo = useZoneEditorStore((s) => s.history.past.length > 0);
  const canRedo = useZoneEditorStore((s) => s.history.future.length > 0);
  const activePlants = useMemo(
    () => Object.values(plantsMap).filter((p) => !p.deleted),
    [plantsMap],
  );
  const activePlantsCount = activePlants.length;

  const hydrate = useZoneEditorStore((s) => s.hydrate);
  const select = useZoneEditorStore((s) => s.select);
  const zoomBy = useZoneEditorStore((s) => s.zoomBy);
  const resetView = useZoneEditorStore((s) => s.resetView);
  const toggleGrid = useZoneEditorStore((s) => s.toggleGrid);
  const toggleSnap = useZoneEditorStore((s) => s.toggleSnap);
  const setRowMode = useZoneEditorStore((s) => s.setRowMode);
  const setRowTemplate = useZoneEditorStore((s) => s.setRowTemplate);
  const setRowSpacingCm = useZoneEditorStore((s) => s.setRowSpacingCm);
  const setFillMode = useZoneEditorStore((s) => s.setFillMode);
  const setFillTemplate = useZoneEditorStore((s) => s.setFillTemplate);
  const setFillTargetMode = useZoneEditorStore((s) => s.setFillTargetMode);
  const setFillScheme = useZoneEditorStore((s) => s.setFillScheme);
  const setFillSpacingXCm = useZoneEditorStore((s) => s.setFillSpacingXCm);
  const setFillSpacingYCm = useZoneEditorStore((s) => s.setFillSpacingYCm);
  const toggleFillRotation = useZoneEditorStore((s) => s.toggleFillRotation);
  const fillZone = useZoneEditorStore((s) => s.fillZone);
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
  const handleToggleCatalog = useCallback(() => {
    setCatalogPurpose('add');
    setCatalogOpen((prev) => !prev);
  }, []);
  const handleCloseCatalog = useCallback(() => setCatalogOpen(false), []);
  const handleOpenRowTemplatePicker = useCallback(() => {
    setCatalogPurpose('row-template');
    setCatalogOpen(true);
  }, []);
  const handleToggleRowMode = useCallback(() => {
    const cur = useZoneEditorStore.getState();
    if (cur.rowTool.active) {
      setRowMode(false);
      return;
    }
    const sel = cur.selectedId ? cur.plants[cur.selectedId] : null;
    if (sel && !sel.deleted) {
      setRowMode(true, sel.plantType);
      return;
    }
    if (cur.rowTool.template) {
      setRowMode(true);
      return;
    }
    setCatalogPurpose('row-template');
    setCatalogOpen(true);
  }, [setRowMode]);
  const handleSelectRowTemplate = useCallback(
    (type: PlantTypeDto) => {
      if (useZoneEditorStore.getState().rowTool.active) {
        setRowTemplate(type);
      } else {
        setRowMode(true, type);
      }
      setCatalogPurpose('add');
    },
    [setRowMode, setRowTemplate],
  );
  const handleOpenFillTemplatePicker = useCallback(() => {
    setCatalogPurpose('fill-template');
    setCatalogOpen(true);
  }, []);
  const handleToggleFillMode = useCallback(() => {
    const cur = useZoneEditorStore.getState();
    if (cur.fillTool.active) {
      setFillMode(false);
      return;
    }
    const sel = cur.selectedId ? cur.plants[cur.selectedId] : null;
    if (sel && !sel.deleted) {
      setFillMode(true, sel.plantType);
      return;
    }
    const fallbackTemplate = cur.fillTool.template ?? cur.rowTool.template;
    if (fallbackTemplate) {
      setFillMode(true, fallbackTemplate);
      return;
    }
    setCatalogPurpose('fill-template');
    setCatalogOpen(true);
  }, [setFillMode]);
  const handleSelectFillTemplate = useCallback(
    (type: PlantTypeDto) => {
      if (useZoneEditorStore.getState().fillTool.active) {
        setFillTemplate(type);
      } else {
        setFillMode(true, type);
      }
      setCatalogPurpose('add');
    },
    [setFillMode, setFillTemplate],
  );

  const fillZoneBounds = useMemo<RowZoneBounds>(() => {
    const base: RowZoneBounds = {
      widthM: Math.max(0.1, Number(zone.widthM) || 4),
      heightM: Math.max(0.1, Number(zone.heightM) || 2),
      zoneType,
    };
    if (settings.type === 'GREENHOUSE') {
      base.pathWidthM = settings.pathWidthM;
    } else if (settings.type === 'FLOWERBED' || settings.type === 'OTHER') {
      base.shape = settings.shape;
    }
    return base;
  }, [zone.widthM, zone.heightM, zoneType, settings]);

  const fillCellSizeM = useMemo(
    () =>
      cellPlantDiameterM({
        widthM: fillZoneBounds.widthM,
        heightM: fillZoneBounds.heightM,
        settings,
        cellSizeM: gridStepM,
      }),
    [fillZoneBounds.widthM, fillZoneBounds.heightM, settings, gridStepM],
  );

  const effectiveZoneLimit = useMemo(() => {
    if (!snapToGrid && fillTool.active) {
      return computeZoneCapacity({
        widthM: fillZoneBounds.widthM,
        heightM: fillZoneBounds.heightM,
        cellSizeM: fillTool.spacingXCm / 100,
        cellHeightM: fillTool.spacingYCm / 100,
        zoneType,
        settings,
        hardCap: ZONE_PLANTS_HARD_CAP,
      });
    }
    if (!snapToGrid && rowTool.active) {
      return computeZoneCapacity({
        widthM: fillZoneBounds.widthM,
        heightM: fillZoneBounds.heightM,
        cellSizeM: rowTool.spacingCm / 100,
        zoneType,
        settings,
        hardCap: ZONE_PLANTS_HARD_CAP,
      });
    }
    return computeZoneCapacity({
      widthM: fillZoneBounds.widthM,
      heightM: fillZoneBounds.heightM,
      cellSizeM: gridStepM,
      zoneType,
      settings,
      hardCap: ZONE_PLANTS_HARD_CAP,
    });
  }, [
    snapToGrid,
    fillTool.active,
    fillTool.spacingXCm,
    fillTool.spacingYCm,
    rowTool.active,
    rowTool.spacingCm,
    fillZoneBounds.widthM,
    fillZoneBounds.heightM,
    gridStepM,
    zoneType,
    settings,
  ]);
  const warningThreshold = useMemo(
    () => getZoneWarningThreshold(effectiveZoneLimit),
    [effectiveZoneLimit],
  );
  const isZoneFull = activePlantsCount >= effectiveZoneLimit;
  const isZoneWarning = !isZoneFull && activePlantsCount >= warningThreshold;

  const fillPreview = useMemo(() => {
    if (!fillTool.active || !fillTool.template) {
      return null;
    }
    if (fillTool.mode === 'area' && !fillTool.areaRect) {
      return null;
    }
    const existing = activePlants
      .filter((p) => Number.isFinite(p.positionX) && Number.isFinite(p.positionY))
      .map((p) => ({
        x: p.positionX,
        y: p.positionY,
        sizeM: Number.isFinite(p.size) && p.size > 0 ? p.size : fillCellSizeM,
      }));
    const remaining = Math.max(0, effectiveZoneLimit - activePlants.length);
    return computeFillPositions({
      zoneBounds: fillZoneBounds,
      area: fillTool.mode === 'area' ? fillTool.areaRect : null,
      scheme: fillTool.scheme,
      spacingXCm: fillTool.spacingXCm,
      spacingYCm: fillTool.spacingYCm,
      rotated: fillTool.rotated,
      existingPlants: existing,
      snap: snapToGrid,
      gridStepM,
      cellSizeM: fillCellSizeM,
      maxCount: remaining,
    });
  }, [
    fillTool.active,
    fillTool.template,
    fillTool.mode,
    fillTool.areaRect,
    fillTool.scheme,
    fillTool.spacingXCm,
    fillTool.spacingYCm,
    fillTool.rotated,
    activePlants,
    fillZoneBounds,
    fillCellSizeM,
    snapToGrid,
    gridStepM,
    effectiveZoneLimit,
  ]);

  const showSnapDensityWarning = useMemo(() => {
    if (!fillPreview || !snapToGrid || !fillTool.active || !fillTool.template) {
      return false;
    }
    const existing = activePlants
      .filter((p) => Number.isFinite(p.positionX) && Number.isFinite(p.positionY))
      .map((p) => ({
        x: p.positionX,
        y: p.positionY,
        sizeM: Number.isFinite(p.size) && p.size > 0 ? p.size : fillCellSizeM,
      }));
    const unsnapped = computeFillPositions({
      zoneBounds: fillZoneBounds,
      area: fillTool.mode === 'area' ? fillTool.areaRect : null,
      scheme: fillTool.scheme,
      spacingXCm: fillTool.spacingXCm,
      spacingYCm: fillTool.spacingYCm,
      rotated: fillTool.rotated,
      existingPlants: existing,
      snap: false,
      gridStepM,
      cellSizeM: fillCellSizeM,
      maxCount: ZONE_PLANTS_HARD_CAP,
    });
    return isSnapHidingMostPositions(fillPreview.totalPossibleCount, unsnapped.totalPossibleCount);
  }, [
    fillPreview,
    snapToGrid,
    fillTool.active,
    fillTool.template,
    fillTool.mode,
    fillTool.areaRect,
    fillTool.scheme,
    fillTool.spacingXCm,
    fillTool.spacingYCm,
    fillTool.rotated,
    activePlants,
    fillZoneBounds,
    fillCellSizeM,
    gridStepM,
  ]);

  const executeFill = useCallback(() => {
    const tpl = useZoneEditorStore.getState().fillTool.template;
    if (!tpl || !fillPreview || fillPreview.positions.length === 0) {
      return;
    }
    const created = fillZone(tpl, fillPreview.positions, fillPreview.plantSizeM);
    if (Platform.OS !== 'web') {
      void Haptics.notificationAsync(
        created > 0
          ? Haptics.NotificationFeedbackType.Success
          : Haptics.NotificationFeedbackType.Warning,
      ).catch(() => {});
    }
  }, [fillPreview, fillZone]);

  const handleRowFeedback = useCallback(
    (feedback: RowCommitFeedback) => {
      const msg =
        feedback === 'tooShort'
          ? t('zoneEditor.rowTool.lineTooShort')
          : feedback === 'allBlocked'
            ? t('zoneEditor.rowTool.allBlocked')
            : t('zoneEditor.rowTool.limitReached', { max: effectiveZoneLimit });
      setRowToast(msg);
      if (rowToastTimerRef.current) {
        clearTimeout(rowToastTimerRef.current);
      }
      rowToastTimerRef.current = setTimeout(() => {
        setRowToast(null);
      }, 2200);
    },
    [t, effectiveZoneLimit],
  );
  useEffect(
    () => () => {
      if (rowToastTimerRef.current) {
        clearTimeout(rowToastTimerRef.current);
      }
    },
    [],
  );

  const handleConfirmFill = useCallback(() => {
    if (!fillPreview) {
      return;
    }
    if (fillPreview.positions.length === 0) {
      const remaining = Math.max(0, effectiveZoneLimit - activePlants.length);
      handleRowFeedback(remaining <= 0 ? 'limit' : 'allBlocked');
      return;
    }
    if (fillPreview.truncatedByLimit) {
      const title = t('zoneEditor.fillTool.quotaConfirmTitle');
      const msg = t('zoneEditor.fillTool.quotaConfirmMsg', {
        count: fillPreview.positions.length,
        possible: fillPreview.totalPossibleCount,
        max: effectiveZoneLimit,
      });
      if (Platform.OS === 'web' && typeof window !== 'undefined') {
        if (window.confirm(`${title}\n${msg}`)) {
          executeFill();
        }
      } else {
        Alert.alert(title, msg, [
          { text: t('common.cancel'), style: 'cancel' },
          { text: t('zoneEditor.fillTool.confirmAction'), onPress: executeFill },
        ]);
      }
      return;
    }
    executeFill();
  }, [fillPreview, activePlants.length, effectiveZoneLimit, executeFill, t, handleRowFeedback]);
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
          t('zoneEditor.maxPlantsMsg', { max: effectiveZoneLimit }),
        );
      }
    }
  }, [duplicateSelected, effectiveZoneLimit, t]);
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
        rowModeActive={rowTool.active}
        fillModeActive={fillTool.active}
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
        onToggleRowMode={handleToggleRowMode}
        onToggleFillMode={handleToggleFillMode}
        onDuplicate={handleDuplicate}
        onDelete={deleteSelected}
        onOpenCatalog={handleToggleCatalog}
        onSave={() => void saveNow()}
        theme={theme}
      />

      {rowTool.active ? (
        <RowToolBar
          template={rowTool.template}
          spacingCm={rowTool.spacingCm}
          snapToGrid={snapToGrid}
          gridStepM={gridStepM}
          isLandscape={isLandscape}
          onChangeSpacingCm={setRowSpacingCm}
          onPickPlant={handleOpenRowTemplatePicker}
          onClose={() => setRowMode(false)}
          theme={theme}
        />
      ) : null}

      {fillTool.active ? (
        <FillToolBar
          template={fillTool.template}
          mode={fillTool.mode}
          scheme={fillTool.scheme}
          spacingXCm={fillTool.spacingXCm}
          spacingYCm={fillTool.spacingYCm}
          rotated={fillTool.rotated}
          hasAreaRect={Boolean(fillTool.areaRect)}
          snapToGrid={snapToGrid}
          gridStepM={gridStepM}
          existingPlantsCount={activePlantsCount}
          effectiveLimit={effectiveZoneLimit}
          fitCount={fillPreview?.positions.length ?? 0}
          totalPossibleCount={fillPreview?.totalPossibleCount ?? 0}
          truncatedByLimit={Boolean(fillPreview?.truncatedByLimit)}
          showSnapDensityWarning={showSnapDensityWarning}
          isLandscape={isLandscape}
          onPickPlant={handleOpenFillTemplatePicker}
          onChangeMode={setFillTargetMode}
          onChangeScheme={setFillScheme}
          onChangeSpacingXCm={setFillSpacingXCm}
          onChangeSpacingYCm={setFillSpacingYCm}
          onToggleRotation={toggleFillRotation}
          onDisableSnap={toggleSnap}
          onConfirm={handleConfirmFill}
          onClose={() => setFillMode(false)}
          theme={theme}
        />
      ) : null}

      {rowToast ? (
        <View
          style={[
            styles.warnBar,
            { backgroundColor: theme.warnBg, borderBottomColor: theme.warnBorder },
          ]}
        >
          <Text style={[styles.warnText, { color: theme.warnText }]}>{rowToast}</Text>
        </View>
      ) : null}

      {isZoneFull ? (
        <View
          style={[
            styles.capacityBar,
            { backgroundColor: theme.errorBg, borderColor: `${theme.danger}66` },
          ]}
        >
          <Text style={[styles.warnText, { color: theme.danger }]}>
            {t('zoneEditor.capacityFullStatus', {
              count: activePlantsCount,
              max: effectiveZoneLimit,
            })}
          </Text>
        </View>
      ) : isZoneWarning ? (
        <View
          style={[
            styles.capacityBar,
            { backgroundColor: theme.warnBg, borderColor: theme.warnBorder },
          ]}
        >
          <Text style={[styles.warnText, { color: theme.warnText }]}>
            {t('zoneEditor.capacityStatus', {
              count: activePlantsCount,
              max: effectiveZoneLimit,
            })}
          </Text>
        </View>
      ) : activePlantsCount > 0 ? (
        <View style={[styles.warnBar, { backgroundColor: 'transparent', borderBottomColor: theme.bd }]}>
          <Text style={[styles.warnText, { color: theme.mu }]}>
            {t('zoneEditor.capacityStatus', {
              count: activePlantsCount,
              max: effectiveZoneLimit,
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
            effectiveLimit={effectiveZoneLimit}
            onSelectType={
              catalogPurpose === 'row-template'
                ? handleSelectRowTemplate
                : catalogPurpose === 'fill-template'
                  ? handleSelectFillTemplate
                  : undefined
            }
            titleOverride={
              catalogPurpose === 'row-template'
                ? t('zoneEditor.catalog.pickForRowTitle')
                : catalogPurpose === 'fill-template'
                  ? t('zoneEditor.catalog.pickForFillTitle')
                  : undefined
            }
            centerMeters={centerMeters}
            theme={theme}
          />
        ) : null}

        <View style={[styles.canvasArea, isLandscape && styles.canvasAreaLandscape]}>
          <ZoneCanvas theme={theme} onRowFeedback={handleRowFeedback} />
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
          effectiveLimit={effectiveZoneLimit}
          onSelectType={
            catalogPurpose === 'row-template'
              ? handleSelectRowTemplate
              : catalogPurpose === 'fill-template'
                ? handleSelectFillTemplate
                : undefined
          }
          titleOverride={
            catalogPurpose === 'row-template'
              ? t('zoneEditor.catalog.pickForRowTitle')
              : catalogPurpose === 'fill-template'
                ? t('zoneEditor.catalog.pickForFillTitle')
                : undefined
          }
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
    marginHorizontal: 10,
    marginTop: 4,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 12,
    gap: 8,
  },
  capacityBar: {
    marginHorizontal: 10,
    marginTop: 4,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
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

