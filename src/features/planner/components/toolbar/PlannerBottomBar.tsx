import React from 'react';
import {
  Alert,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  Undo2,
  Redo2,
  ZoomIn,
  ZoomOut,
  Maximize2,
  Grid,
  Magnet,
  Ruler,
  Layers,
  Plus,
  CheckSquare,
  Square,
  Copy,
  Trash2,
  Spline,
  PieChart,
  MousePointer,
} from 'lucide-react-native';
import type { ThemeTokens } from '@/src/theme/tokens';
import { useI18n } from '@/src/i18n';
import { usePlannerStore } from '../../store/use-planner-store';

interface PlannerBottomBarProps {
  onOpenObjectLibrary: () => void;
  onOpenLayers: () => void;
  onOpenAreaSummary?: () => void;
  onOpenObjectList?: () => void;
  onFitToScreen: () => void;
  theme: ThemeTokens;
}

export const PlannerBottomBar = React.memo(function PlannerBottomBar({
  onOpenObjectLibrary,
  onOpenLayers,
  onOpenAreaSummary,
  onOpenObjectList,
  onFitToScreen,
  theme,
}: PlannerBottomBarProps) {
  const { t } = useI18n();
  const showGrid = usePlannerStore((s) => s.grid.enabled);
  const snapToGrid = usePlannerStore((s) => s.grid.snap);
  const showRulers = usePlannerStore((s) => s.settings.showRulers);
  const isMultiSelectMode = usePlannerStore((s) => s.isMultiSelectMode);
  const activeTool = usePlannerStore((s) => s.activeTool);
  const selectedIds = usePlannerStore((s) => s.selectedIds);
  const objectIds = usePlannerStore((s) => s.objectIds);
  const objects = usePlannerStore((s) => s.objects);
  const canUndo = usePlannerStore((s) => s.history.past.length > 0);
  const canRedo = usePlannerStore((s) => s.history.future.length > 0);

  const toggleGrid = usePlannerStore((s) => s.toggleGrid);
  const toggleSnap = usePlannerStore((s) => s.toggleSnap);
  const toggleRulers = usePlannerStore((s) => s.toggleRulers);
  const toggleMultiSelect = usePlannerStore((s) => s.toggleMultiSelect);
  const setTool = usePlannerStore((s) => s.setTool);
  const zoomBy = usePlannerStore((s) => s.zoomBy);
  const undo = usePlannerStore((s) => s.undo);
  const redo = usePlannerStore((s) => s.redo);
  const duplicateSelected = usePlannerStore((s) => s.duplicateSelected);
  const deleteSelected = usePlannerStore((s) => s.deleteSelected);

  const isBoundaryEditMode = activeTool === 'boundary';
  const isMeasureMode = activeTool === 'measure';
  const isAreaMode = activeTool === 'area';

  const toggleBoundaryEditMode = () => {
    setTool(isBoundaryEditMode ? 'select' : 'boundary');
  };

  const toggleMeasureMode = () => {
    setTool(isMeasureMode ? 'select' : 'measure');
  };

  const toggleAreaMode = () => {
    setTool(isAreaMode ? 'select' : 'area');
  };
  const zoomIn = () => zoomBy(1.2);
  const zoomOut = () => zoomBy(0.8);

  const hasSelection = selectedIds.length > 0;

  const handleDelete = () => {
    if (!hasSelection) return;
    const count = selectedIds.length;
    const msg =
      count === 1
        ? t('planner.bottomBar.deleteOne')
        : t('planner.bottomBar.deleteMany', { count });

    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      if (window.confirm(msg)) {
        deleteSelected();
      }
    } else {
      Alert.alert(t('planner.bottomBar.confirmTitle'), msg, [
        { text: t('common.cancel'), style: 'cancel' },
        { text: t('common.delete'), style: 'destructive', onPress: deleteSelected },
      ]);
    }
  };

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: theme.pn,
          borderTopColor: theme.bd,
        },
      ]}
    >
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {/* + Add Object primary button */}
        <Pressable
          accessibilityLabel={t('planner.bottomBar.addObjectA11y')}
          accessibilityRole="button"
          style={({ pressed }) => [
            styles.primaryBtn,
            {
              backgroundColor: theme.ac,
              opacity: pressed ? 0.8 : 1,
            },
          ]}
          onPress={onOpenObjectLibrary}
        >
          <Plus size={18} color="#fff" />
          <Text maxFontSizeMultiplier={1.2} style={styles.primaryBtnText}>
            {t('planner.bottomBar.addObjectBtn')}
          </Text>
        </Pressable>

        {onOpenObjectList && (
          <Pressable
            accessibilityLabel={t('planner.bottomBar.objectListA11y', {
              count: objectIds.filter((id) => objects[id] && !objects[id]?.deleted).length,
            })}
            accessibilityRole="button"
            style={({ pressed }) => [
              styles.toggleBtn,
              {
                backgroundColor: theme.bg,
                borderColor: theme.bd,
                opacity: pressed ? 0.7 : 1,
              },
            ]}
            onPress={onOpenObjectList}
          >
            <Layers size={17} color={theme.tx} />
            <Text maxFontSizeMultiplier={1.2} style={[styles.toggleBtnText, { color: theme.tx }]}>
              {t('planner.bottomBar.objectListBtn', {
                count: objectIds.filter((id) => objects[id] && !objects[id]?.deleted).length,
              })}
            </Text>
          </Pressable>
        )}

        <View style={[styles.separator, { backgroundColor: theme.bd }]} />

        {/* 1. Tool selection group (Вибір, Виміряти, Площа) */}
        <Pressable
          accessibilityLabel={t('planner.bottomBar.selectA11y')}
          accessibilityRole="button"
          style={({ pressed }) => [
            styles.toggleBtn,
            {
              backgroundColor: activeTool === 'select' ? theme.ac + '20' : theme.bg,
              borderColor: activeTool === 'select' ? theme.ac : theme.bd,
              opacity: pressed ? 0.7 : 1,
            },
          ]}
          onPress={() => setTool('select')}
        >
          <MousePointer size={17} color={activeTool === 'select' ? theme.ac : theme.tx} />
          <Text
            maxFontSizeMultiplier={1.2}
            style={[styles.toggleBtnText, { color: activeTool === 'select' ? theme.ac : theme.tx }]}
          >
            {t('planner.bottomBar.selectBtn')}
          </Text>
        </Pressable>

        <Pressable
          accessibilityLabel={t('planner.bottomBar.measureA11y')}
          accessibilityRole="button"
          style={({ pressed }) => [
            styles.toggleBtn,
            {
              backgroundColor: isMeasureMode ? '#0284c725' : theme.bg,
              borderColor: isMeasureMode ? '#0284c7' : theme.bd,
              opacity: pressed ? 0.7 : 1,
            },
          ]}
          onPress={toggleMeasureMode}
        >
          <Ruler size={17} color={isMeasureMode ? '#0284c7' : theme.tx} />
          <Text
            maxFontSizeMultiplier={1.2}
            style={[styles.toggleBtnText, { color: isMeasureMode ? '#0284c7' : theme.tx }]}
          >
            {t('planner.bottomBar.measureBtn')}
          </Text>
        </Pressable>

        <Pressable
          accessibilityLabel={t('planner.bottomBar.areaA11y')}
          accessibilityRole="button"
          style={({ pressed }) => [
            styles.toggleBtn,
            {
              backgroundColor: isAreaMode ? '#05966925' : theme.bg,
              borderColor: isAreaMode ? '#059669' : theme.bd,
              opacity: pressed ? 0.7 : 1,
            },
          ]}
          onPress={toggleAreaMode}
        >
          <PieChart size={17} color={isAreaMode ? '#059669' : theme.tx} />
          <Text
            maxFontSizeMultiplier={1.2}
            style={[styles.toggleBtnText, { color: isAreaMode ? '#059669' : theme.tx }]}
          >
            {t('planner.bottomBar.areaBtn')}
          </Text>
        </Pressable>

        {onOpenAreaSummary && (
          <Pressable
            accessibilityLabel={t('planner.bottomBar.areaSummaryA11y')}
            accessibilityRole="button"
            style={({ pressed }) => [
              styles.toolBtn,
              {
                backgroundColor: theme.bg,
                borderColor: theme.bd,
                opacity: pressed ? 0.7 : 1,
              },
            ]}
            onPress={onOpenAreaSummary}
          >
            <PieChart size={18} color="#10b981" />
          </Pressable>
        )}

        <View style={[styles.separator, { backgroundColor: theme.bd }]} />

        {/* Undo */}
        <Pressable
          accessibilityLabel={t('planner.bottomBar.undoA11y')}
          accessibilityRole="button"
          disabled={!canUndo}
          style={({ pressed }) => [
            styles.toolBtn,
            {
              backgroundColor: theme.bg,
              borderColor: theme.bd,
              opacity: !canUndo ? 0.35 : pressed ? 0.7 : 1,
            },
          ]}
          onPress={undo}
        >
          <Undo2 size={18} color={theme.tx} />
        </Pressable>

        {/* Redo */}
        <Pressable
          accessibilityLabel={t('planner.bottomBar.redoA11y')}
          accessibilityRole="button"
          disabled={!canRedo}
          style={({ pressed }) => [
            styles.toolBtn,
            {
              backgroundColor: theme.bg,
              borderColor: theme.bd,
              opacity: !canRedo ? 0.35 : pressed ? 0.7 : 1,
            },
          ]}
          onPress={redo}
        >
          <Redo2 size={18} color={theme.tx} />
        </Pressable>

        <View style={[styles.separator, { backgroundColor: theme.bd }]} />

        {/* Zoom In */}
        <Pressable
          accessibilityLabel={t('planner.bottomBar.zoomInA11y')}
          accessibilityRole="button"
          style={({ pressed }) => [
            styles.toolBtn,
            {
              backgroundColor: theme.bg,
              borderColor: theme.bd,
              opacity: pressed ? 0.7 : 1,
            },
          ]}
          onPress={zoomIn}
        >
          <ZoomIn size={18} color={theme.tx} />
        </Pressable>

        {/* Zoom Out */}
        <Pressable
          accessibilityLabel={t('planner.bottomBar.zoomOutA11y')}
          accessibilityRole="button"
          style={({ pressed }) => [
            styles.toolBtn,
            {
              backgroundColor: theme.bg,
              borderColor: theme.bd,
              opacity: pressed ? 0.7 : 1,
            },
          ]}
          onPress={zoomOut}
        >
          <ZoomOut size={18} color={theme.tx} />
        </Pressable>

        {/* Fit */}
        <Pressable
          accessibilityLabel={t('planner.bottomBar.fitA11y')}
          accessibilityRole="button"
          style={({ pressed }) => [
            styles.toolBtn,
            {
              backgroundColor: theme.bg,
              borderColor: theme.bd,
              opacity: pressed ? 0.7 : 1,
            },
          ]}
          onPress={onFitToScreen}
        >
          <Maximize2 size={18} color={theme.tx} />
        </Pressable>

        <View style={[styles.separator, { backgroundColor: theme.bd }]} />

        {/* Grid toggle */}
        <Pressable
          accessibilityLabel={t('planner.bottomBar.gridA11y', {
            state: showGrid ? t('planner.bottomBar.stateOnF') : t('planner.bottomBar.stateOffF'),
          })}
          accessibilityRole="button"
          style={({ pressed }) => [
            styles.toggleBtn,
            {
              backgroundColor: showGrid ? theme.ac + '20' : theme.bg,
              borderColor: showGrid ? theme.ac : theme.bd,
              opacity: pressed ? 0.7 : 1,
            },
          ]}
          onPress={toggleGrid}
        >
          <Grid size={17} color={showGrid ? theme.ac : theme.tx} />
          <Text
            maxFontSizeMultiplier={1.2}
            style={[
              styles.toggleBtnText,
              { color: showGrid ? theme.ac : theme.tx },
            ]}
          >
            {t('planner.bottomBar.gridBtn')}
          </Text>
        </Pressable>

        {/* Snap toggle */}
        <Pressable
          accessibilityLabel={t('planner.bottomBar.snapA11y', {
            state: snapToGrid ? t('planner.bottomBar.stateOnF') : t('planner.bottomBar.stateOffF'),
          })}
          accessibilityRole="button"
          style={({ pressed }) => [
            styles.toggleBtn,
            {
              backgroundColor: snapToGrid ? theme.ac + '20' : theme.bg,
              borderColor: snapToGrid ? theme.ac : theme.bd,
              opacity: pressed ? 0.7 : 1,
            },
          ]}
          onPress={toggleSnap}
        >
          <Magnet size={17} color={snapToGrid ? theme.ac : theme.tx} />
          <Text
            maxFontSizeMultiplier={1.2}
            style={[
              styles.toggleBtnText,
              { color: snapToGrid ? theme.ac : theme.tx },
            ]}
          >
            {t('planner.bottomBar.snapBtn')}
          </Text>
        </Pressable>

        {/* Rulers toggle */}
        <Pressable
          accessibilityLabel={t('planner.bottomBar.rulersA11y', {
            state: showRulers ? t('planner.bottomBar.stateOnPl') : t('planner.bottomBar.stateOffPl'),
          })}
          accessibilityRole="button"
          style={({ pressed }) => [
            styles.toggleBtn,
            {
              backgroundColor: showRulers ? theme.ac + '20' : theme.bg,
              borderColor: showRulers ? theme.ac : theme.bd,
              opacity: pressed ? 0.7 : 1,
            },
          ]}
          onPress={toggleRulers}
        >
          <Ruler size={17} color={showRulers ? theme.ac : theme.tx} />
          <Text
            maxFontSizeMultiplier={1.2}
            style={[
              styles.toggleBtnText,
              { color: showRulers ? theme.ac : theme.tx },
            ]}
          >
            {t('planner.bottomBar.rulersBtn')}
          </Text>
        </Pressable>

        {/* Boundary Editor toggle */}
        <Pressable
          accessibilityLabel={t('planner.bottomBar.boundaryA11y', {
            state: isBoundaryEditMode
              ? t('planner.bottomBar.boundaryActive')
              : t('planner.bottomBar.boundaryInactive'),
          })}
          accessibilityRole="button"
          style={({ pressed }) => [
            styles.toggleBtn,
            {
              backgroundColor: isBoundaryEditMode ? '#8e44ad20' : theme.bg,
              borderColor: isBoundaryEditMode ? '#8e44ad' : theme.bd,
              opacity: pressed ? 0.7 : 1,
            },
          ]}
          onPress={toggleBoundaryEditMode}
        >
          <Spline size={17} color={isBoundaryEditMode ? '#8e44ad' : theme.tx} />
          <Text
            maxFontSizeMultiplier={1.2}
            style={[
              styles.toggleBtnText,
              { color: isBoundaryEditMode ? '#8e44ad' : theme.tx },
            ]}
          >
            {t('planner.bottomBar.boundaryBtn')}
          </Text>
        </Pressable>

        {/* Layers Sheet Trigger */}
        <Pressable
          accessibilityLabel={t('planner.bottomBar.layersA11y')}
          accessibilityRole="button"
          style={({ pressed }) => [
            styles.toggleBtn,
            {
              backgroundColor: theme.bg,
              borderColor: theme.bd,
              opacity: pressed ? 0.7 : 1,
            },
          ]}
          onPress={onOpenLayers}
        >
          <Layers size={17} color={theme.tx} />
          <Text
            maxFontSizeMultiplier={1.2}
            style={[styles.toggleBtnText, { color: theme.tx }]}
          >
            {t('planner.bottomBar.layersBtn')}
          </Text>
        </Pressable>

        {/* Multi-select toggle */}
        <Pressable
          accessibilityLabel={t('planner.bottomBar.multiSelectA11y', {
            state: isMultiSelectMode
              ? t('planner.bottomBar.stateOnN')
              : t('planner.bottomBar.stateOffN'),
          })}
          accessibilityRole="button"
          style={({ pressed }) => [
            styles.toggleBtn,
            {
              backgroundColor: isMultiSelectMode ? theme.ac + '20' : theme.bg,
              borderColor: isMultiSelectMode ? theme.ac : theme.bd,
              opacity: pressed ? 0.7 : 1,
            },
          ]}
          onPress={toggleMultiSelect}
        >
          {isMultiSelectMode ? (
            <CheckSquare size={17} color={theme.ac} />
          ) : (
            <Square size={17} color={theme.tx} />
          )}
          <Text
            maxFontSizeMultiplier={1.2}
            style={[
              styles.toggleBtnText,
              { color: isMultiSelectMode ? theme.ac : theme.tx },
            ]}
          >
            {t('planner.bottomBar.multiSelectBtn')}
          </Text>
        </Pressable>

        {/* Selection actions: Duplicate & Delete */}
        {hasSelection && (
          <>
            <View style={[styles.separator, { backgroundColor: theme.bd }]} />

            <Pressable
              accessibilityLabel={t('planner.bottomBar.duplicateA11y')}
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.toolBtn,
                {
                  backgroundColor: theme.bg,
                  borderColor: theme.bd,
                  opacity: pressed ? 0.7 : 1,
                },
              ]}
              onPress={duplicateSelected}
            >
              <Copy size={18} color={theme.tx} />
            </Pressable>

            <Pressable
              accessibilityLabel={t('planner.bottomBar.deleteA11y')}
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.toolBtn,
                {
                  backgroundColor: '#e74c3c15',
                  borderColor: '#e74c3c50',
                  opacity: pressed ? 0.7 : 1,
                },
              ]}
              onPress={handleDelete}
            >
              <Trash2 size={18} color="#e74c3c" />
            </Pressable>
          </>
        )}
      </ScrollView>
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    height: 56,
    borderTopWidth: StyleSheet.hairlineWidth,
    zIndex: 10,
    elevation: 3,
  },
  scrollContent: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 10,
    paddingRight: 32,
    gap: 6,
  },
  primaryBtn: {
    height: 44,
    paddingHorizontal: 12,
    borderRadius: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  primaryBtnText: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '700',
  },
  separator: {
    width: 1,
    height: 28,
    marginHorizontal: 2,
  },
  toolBtn: {
    width: 44,
    height: 44,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  toggleBtn: {
    height: 44,
    paddingHorizontal: 10,
    borderRadius: 10,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  toggleBtnText: {
    fontSize: 12,
    fontWeight: '600',
  },
});
