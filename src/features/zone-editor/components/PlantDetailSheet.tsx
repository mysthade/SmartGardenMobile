import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Alert,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Check,
  ChevronDown,
  ChevronUp,
  Crosshair,
  FileText,
  Info,
  Minus,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react-native';
import { useRouter, type Href } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { translate, useI18n, type TranslationKey } from '@/src/i18n';
import { PlantPhotoAvatar } from '@/src/components/ui/PlantPhotoAvatar';
import { NUDGE_STEPS_M, parseCoordInput, roundCoordM } from '../lib/geometry';
import type { CatalogTheme } from './PlantCatalogSheet';
import type { CanvasPlant } from '../store';
import { useZoneEditorStore } from '../store';

const STATUS_KEY_MAP: Record<string, TranslationKey> = {
  PLANNED: 'plantStatus.PLANNED',
  PLANTED: 'plantStatus.PLANTED',
  GROWING: 'plantStatus.GROWING',
  FLOWERING: 'plantStatus.FLOWERING',
  FRUITING: 'plantStatus.FRUITING',
  HARVESTING: 'plantStatus.HARVESTING',
  FINISHED: 'plantStatus.FINISHED',
  HAS_PROBLEM: 'plantStatus.HAS_PROBLEM',
};

const HOLD_DELAY_MS = 260;
const HOLD_INTERVAL_MS = 80;

type Props = {
  plant: CanvasPlant | null;
  asSidePanel?: boolean;
  onClose: () => void;
  theme: CatalogTheme;
};

function initialStepFromGrid(gridStepM: number): number {
  let closest: number = NUDGE_STEPS_M[2]; // 0.25 m default
  let bestDiff = Math.abs(gridStepM - closest);
  for (const s of NUDGE_STEPS_M) {
    const diff = Math.abs(gridStepM - s);
    if (diff < bestDiff) {
      bestDiff = diff;
      closest = s;
    }
  }
  return closest;
}

export function PlantDetailSheet({ plant, asSidePanel = false, onClose, theme }: Props) {
  const { t, locale } = useI18n();
  const { width, height } = useWindowDimensions();
  const router = useRouter();
  const deleteSelected = useZoneEditorStore((s) => s.deleteSelected);
  const updatePlantFields = useZoneEditorStore((s) => s.updatePlantFields);
  const previewPlantPosition = useZoneEditorStore((s) => s.previewPlantPosition);
  const commitPlantPosition = useZoneEditorStore((s) => s.commitPlantPosition);
  const gridStepM = useZoneEditorStore((s) => s.gridStepM);
  const zone = useZoneEditorStore((s) => s.zone);

  const [stepM, setStepM] = useState<number>(() => initialStepFromGrid(gridStepM));
  const [expanded, setExpanded] = useState(false);
  const [isRenaming, setIsRenaming] = useState(false);
  const [nameDraft, setNameDraft] = useState(plant?.name ?? '');

  const [xText, setXText] = useState('');
  const [yText, setYText] = useState('');
  const xFocusedRef = useRef(false);
  const yFocusedRef = useRef(false);

  const holdTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const holdIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const holdingRef = useRef(false);
  const plantIdRef = useRef<string | null>(plant?.id ?? null);
  plantIdRef.current = plant?.id ?? null;

  const stopHold = useCallback((shouldCommit: boolean) => {
    if (holdTimeoutRef.current) {
      clearTimeout(holdTimeoutRef.current);
      holdTimeoutRef.current = null;
    }
    if (holdIntervalRef.current) {
      clearInterval(holdIntervalRef.current);
      holdIntervalRef.current = null;
    }
    if (shouldCommit && holdingRef.current) {
      holdingRef.current = false;
      const id = plantIdRef.current;
      if (id) {
        const latest = useZoneEditorStore.getState().plants[id];
        if (latest && !latest.deleted) {
          commitPlantPosition(
            id,
            roundCoordM(latest.positionX),
            roundCoordM(latest.positionY),
            { snap: false },
          );
        }
      }
    } else {
      holdingRef.current = false;
    }
  }, [commitPlantPosition]);

  useEffect(() => {
    return () => {
      stopHold(false);
    };
  }, [stopHold]);

  useEffect(() => {
    if (!plant) {
      return;
    }
    if (!xFocusedRef.current && Number.isFinite(plant.positionX)) {
      setXText(roundCoordM(plant.positionX).toFixed(2));
    }
    if (!yFocusedRef.current && Number.isFinite(plant.positionY)) {
      setYText(roundCoordM(plant.positionY).toFixed(2));
    }
  }, [plant, plant?.positionX, plant?.positionY, plant?.id]);

  useEffect(() => {
    setIsRenaming(false);
    setNameDraft(plant?.name ?? '');
  }, [plant?.id, plant?.name]);

  const commitRename = useCallback(() => {
    if (!plant) return;
    const trimmed = nameDraft.trim();
    if (trimmed.length >= 2 && trimmed !== plant.name) {
      updatePlantFields(plant.id, { name: trimmed });
    }
    setIsRenaming(false);
  }, [nameDraft, plant, updatePlantFields]);

  const cancelRename = useCallback(() => {
    setNameDraft(plant?.name ?? '');
    setIsRenaming(false);
  }, [plant?.name]);

  const applyDeltaPreview = useCallback(
    (dx: number, dy: number) => {
      const id = plantIdRef.current;
      if (!id) return;
      const latest = useZoneEditorStore.getState().plants[id];
      if (!latest || latest.deleted) return;
      const baseX = Number.isFinite(latest.positionX) ? latest.positionX : 0;
      const baseY = Number.isFinite(latest.positionY) ? latest.positionY : 0;
      previewPlantPosition(id, roundCoordM(baseX + dx), roundCoordM(baseY + dy));
    },
    [previewPlantPosition],
  );

  const startHold = useCallback(
    (dx: number, dy: number) => {
      stopHold(false);
      holdingRef.current = true;
      if (Platform.OS !== 'web') {
        void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
      }
      applyDeltaPreview(dx, dy);
      holdTimeoutRef.current = setTimeout(() => {
        holdIntervalRef.current = setInterval(() => {
          applyDeltaPreview(dx, dy);
        }, HOLD_INTERVAL_MS);
      }, HOLD_DELAY_MS);
    },
    [applyDeltaPreview, stopHold],
  );

  const handleCenter = useCallback(() => {
    if (!plant) return;
    if (Platform.OS !== 'web') {
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    }
    commitPlantPosition(
      plant.id,
      roundCoordM((Number(zone.widthM) || 4) / 2),
      roundCoordM((Number(zone.heightM) || 2) / 2),
      { snap: false },
    );
  }, [commitPlantPosition, plant, zone.heightM, zone.widthM]);

  const commitTypedCoord = useCallback(
    (axis: 'x' | 'y', raw: string) => {
      if (!plant) return;
      const parsed = parseCoordInput(raw);
      if (parsed === null) {
        const fallback = axis === 'x' ? plant.positionX : plant.positionY;
        const formatted = Number.isFinite(fallback) ? roundCoordM(fallback).toFixed(2) : '0.00';
        if (axis === 'x') setXText(formatted);
        else setYText(formatted);
        return;
      }
      const nextX = axis === 'x' ? parsed : plant.positionX;
      const nextY = axis === 'y' ? parsed : plant.positionY;
      commitPlantPosition(plant.id, roundCoordM(nextX), roundCoordM(nextY), { snap: false });
      const updated = useZoneEditorStore.getState().plants[plant.id];
      if (updated) {
        if (axis === 'x') setXText(roundCoordM(updated.positionX).toFixed(2));
        else setYText(roundCoordM(updated.positionY).toFixed(2));
      }
    },
    [commitPlantPosition, plant],
  );

  const confirmDelete = useCallback(() => {
    if (!plant) return;
    Alert.alert(
      t('zoneEditor.detail.deleteTitle'),
      t('zoneEditor.detail.deleteMsg', { name: plant.name }),
      [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: t('common.delete'),
          style: 'destructive',
          onPress: () => {
            deleteSelected();
            onClose();
          },
        },
      ],
    );
  }, [deleteSelected, onClose, plant, t]);

  if (!plant) {
    return null;
  }

  const isDark = theme.name === 'dark';
  const glowColor = theme.glow ?? theme.ac;
  const stackControls = asSidePanel || width < 335;
  const sidePanelWidth = Math.min(290, Math.max(228, Math.round(width * 0.35)));
  const compactLandscapeSide = asSidePanel && height < 430;
  const livePos =
    Number.isFinite(plant.positionX) && Number.isFinite(plant.positionY)
      ? `${roundCoordM(plant.positionX).toFixed(2)} × ${roundCoordM(plant.positionY).toFixed(2)} ${t('zoneEditor.detail.unitM')}`
      : t('zoneEditor.detail.posUnset');

  const detailsActionButtons = (
    <View style={styles.actions}>
      <Pressable
        onPress={() => {
          onClose();
          router.push(`/plants/${plant.id}` as Href);
        }}
        style={[
          styles.btn,
          styles.primaryBtn,
          { borderColor: isDark ? 'rgba(126,248,176,0.5)' : '#2f8f57' },
        ]}
      >
        <LinearGradient
          colors={isDark ? ['#34a862', '#1d6f3d'] : ['#3fae6d', '#247344']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={StyleSheet.absoluteFill}
          pointerEvents="none"
        />
        <FileText size={16} color="#ffffff" />
        <Text maxFontSizeMultiplier={1.25} style={[styles.btnText, { color: '#ffffff' }]}>
          {t('zoneEditor.detail.openCardBtn')}
        </Text>
      </Pressable>

      <Pressable
        onPress={confirmDelete}
        style={[
          styles.btn,
          {
            borderColor: theme.danger,
            backgroundColor: isDark ? 'rgba(240,104,104,0.1)' : 'transparent',
          },
        ]}
      >
        <Trash2 size={16} color={theme.danger} />
        <Text maxFontSizeMultiplier={1.25} style={[styles.btnText, { color: theme.danger }]}>
          {t('common.delete')}
        </Text>
      </Pressable>
    </View>
  );

  const controlsBody = (
    <>
      {/* Step Selector Pills */}
      <View style={styles.stepRow}>
        <Text style={[styles.stepLabel, { color: theme.mu }]} maxFontSizeMultiplier={1.2}>
          {t('zoneEditor.detail.stepLabel')}:
        </Text>
        <View style={styles.stepPills}>
          {NUDGE_STEPS_M.map((s) => {
            const active = Math.abs(stepM - s) < 0.001;
            const cm = Math.round(s * 100);
            return (
              <Pressable
                key={s}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                onPress={() => setStepM(s)}
                style={[
                  styles.stepPill,
                  active
                    ? {
                        borderColor: isDark ? 'rgba(126,248,176,0.55)' : '#2f8f57',
                      }
                    : {
                        backgroundColor: isDark ? '#0e1712' : '#f4faf6',
                        borderColor: isDark ? '#24362c' : '#d2e4d8',
                      },
                ]}
              >
                {active ? (
                  <LinearGradient
                    colors={isDark ? ['#38c471', '#218248'] : ['#3fae6d', '#247344']}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={StyleSheet.absoluteFill}
                    pointerEvents="none"
                  />
                ) : null}
                <Text
                  style={[
                    styles.stepPillText,
                    { color: active ? '#ffffff' : theme.tx },
                  ]}
                  maxFontSizeMultiplier={1.2}
                >
                  {t('zoneEditor.detail.stepCm', { cm })}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      {/* Precision Controls: Cross D-Pad + Direct X/Y Inputs */}
      <View
        style={[
          styles.controlsWrap,
          stackControls ? styles.controlsStacked : styles.controlsRow,
          compactLandscapeSide && styles.controlsWrapCompact,
          {
            backgroundColor: isDark ? 'rgba(8, 15, 11, 0.72)' : '#f5faf7',
            borderColor: isDark ? '#1d2f25' : '#d6e7dc',
          },
        ]}
      >
        {/* Cross D-Pad with Hold-to-Repeat + Center */}
        <View style={styles.dpad}>
          <Pressable
            accessibilityLabel={t('zoneEditor.detail.nudgeUpA11y')}
            onPressIn={() => startHold(0, -stepM)}
            onPressOut={() => stopHold(true)}
            style={({ pressed }) => [
              styles.dpadBtn,
              compactLandscapeSide && styles.dpadBtnCompact,
              {
                backgroundColor: pressed
                  ? `${glowColor}28`
                  : isDark
                    ? '#14201a'
                    : '#ffffff',
                borderColor: pressed ? glowColor : isDark ? '#273a30' : '#d2e4d8',
              },
            ]}
          >
            <ArrowUp size={compactLandscapeSide ? 16 : 18} color={theme.tx} />
          </Pressable>
          <View style={styles.dpadMidRow}>
            <Pressable
              accessibilityLabel={t('zoneEditor.detail.nudgeLeftA11y')}
              onPressIn={() => startHold(-stepM, 0)}
              onPressOut={() => stopHold(true)}
              style={({ pressed }) => [
                styles.dpadBtn,
                compactLandscapeSide && styles.dpadBtnCompact,
                {
                  backgroundColor: pressed
                    ? `${glowColor}28`
                    : isDark
                      ? '#14201a'
                      : '#ffffff',
                  borderColor: pressed ? glowColor : isDark ? '#273a30' : '#d2e4d8',
                },
              ]}
            >
              <ArrowLeft size={compactLandscapeSide ? 16 : 18} color={theme.tx} />
            </Pressable>
            <Pressable
              accessibilityLabel={t('zoneEditor.detail.centerA11y')}
              onPress={handleCenter}
              style={({ pressed }) => [
                styles.dpadBtn,
                styles.dpadCenterBtn,
                compactLandscapeSide && styles.dpadBtnCompact,
                {
                  backgroundColor: pressed
                    ? `${glowColor}38`
                    : isDark
                      ? 'rgba(56,217,120,0.16)'
                      : '#e7f6ec',
                  borderColor: glowColor,
                },
              ]}
            >
              <Crosshair size={compactLandscapeSide ? 14 : 17} color={glowColor} />
            </Pressable>
            <Pressable
              accessibilityLabel={t('zoneEditor.detail.nudgeRightA11y')}
              onPressIn={() => startHold(stepM, 0)}
              onPressOut={() => stopHold(true)}
              style={({ pressed }) => [
                styles.dpadBtn,
                compactLandscapeSide && styles.dpadBtnCompact,
                {
                  backgroundColor: pressed
                    ? `${glowColor}28`
                    : isDark
                      ? '#14201a'
                      : '#ffffff',
                  borderColor: pressed ? glowColor : isDark ? '#273a30' : '#d2e4d8',
                },
              ]}
            >
              <ArrowRight size={compactLandscapeSide ? 16 : 18} color={theme.tx} />
            </Pressable>
          </View>
          <Pressable
            accessibilityLabel={t('zoneEditor.detail.nudgeDownA11y')}
            onPressIn={() => startHold(0, stepM)}
            onPressOut={() => stopHold(true)}
            style={({ pressed }) => [
              styles.dpadBtn,
              compactLandscapeSide && styles.dpadBtnCompact,
              {
                backgroundColor: pressed
                  ? `${glowColor}28`
                  : isDark
                    ? '#14201a'
                    : '#ffffff',
                borderColor: pressed ? glowColor : isDark ? '#273a30' : '#d2e4d8',
              },
            ]}
          >
            <ArrowDown size={compactLandscapeSide ? 16 : 18} color={theme.tx} />
          </Pressable>
        </View>

        {/* Direct X / Y Coordinate Steppers */}
        <View style={styles.coordsCol}>
          <CoordRow
            label="X"
            value={xText}
            unit={t('zoneEditor.detail.unitM')}
            maxVal={Number(zone.widthM) || 4}
            a11yLabel={t('zoneEditor.detail.coordXA11y')}
            onChangeText={setXText}
            onFocus={() => {
              xFocusedRef.current = true;
            }}
            onEndEditing={() => {
              xFocusedRef.current = false;
              commitTypedCoord('x', xText);
            }}
            onDecrementIn={() => startHold(-stepM, 0)}
            onIncrementIn={() => startHold(stepM, 0)}
            onStepOut={() => stopHold(true)}
            theme={theme}
            isDark={isDark}
            glowColor={glowColor}
          />
          <CoordRow
            label="Y"
            value={yText}
            unit={t('zoneEditor.detail.unitM')}
            maxVal={Number(zone.heightM) || 2}
            a11yLabel={t('zoneEditor.detail.coordYA11y')}
            onChangeText={setYText}
            onFocus={() => {
              yFocusedRef.current = true;
            }}
            onEndEditing={() => {
              yFocusedRef.current = false;
              commitTypedCoord('y', yText);
            }}
            onDecrementIn={() => startHold(0, -stepM)}
            onIncrementIn={() => startHold(0, stepM)}
            onStepOut={() => stopHold(true)}
            theme={theme}
            isDark={isDark}
            glowColor={glowColor}
          />
          <View style={styles.holdHintRow}>
            <Info size={13} color={theme.mu} />
            <Text
              style={[styles.holdHint, { color: theme.mu }]}
              numberOfLines={2}
              maxFontSizeMultiplier={1.2}
            >
              {t('zoneEditor.detail.holdHint')}
            </Text>
          </View>
        </View>
      </View>

      {/* Collapsible Details & Full Actions */}
      {expanded ? (
        asSidePanel ? (
          <View style={styles.detailsSection}>
            <View style={styles.meta}>
              <Meta
                label={t('zoneEditor.detail.typeLabel')}
                value={plant.plantType?.name ?? '—'}
                theme={theme}
              />
              <Meta
                label={t('zoneEditor.detail.statusLabel')}
                value={
                  STATUS_KEY_MAP[plant.status]
                    ? translate(STATUS_KEY_MAP[plant.status])
                    : plant.status
                }
                theme={theme}
              />
              <Meta
                label={t('zoneEditor.detail.diameterLabel')}
                value={t('zoneEditor.detail.diameterValue', {
                  size: (Number.isFinite(plant.size) && plant.size > 0 ? plant.size : 0.4).toFixed(2),
                })}
                theme={theme}
              />
              <Meta
                label={t('zoneEditor.detail.plantedLabel')}
                value={plant.plantedAt ? new Date(plant.plantedAt).toLocaleDateString(locale) : '—'}
                theme={theme}
              />
            </View>
            {detailsActionButtons}
          </View>
        ) : (
          <ScrollView
            style={styles.detailsScroll}
            bounces={false}
            showsVerticalScrollIndicator={false}
          >
            <View style={styles.meta}>
              <Meta
                label={t('zoneEditor.detail.typeLabel')}
                value={plant.plantType?.name ?? '—'}
                theme={theme}
              />
              <Meta
                label={t('zoneEditor.detail.statusLabel')}
                value={
                  STATUS_KEY_MAP[plant.status]
                    ? translate(STATUS_KEY_MAP[plant.status])
                    : plant.status
                }
                theme={theme}
              />
              <Meta
                label={t('zoneEditor.detail.diameterLabel')}
                value={t('zoneEditor.detail.diameterValue', {
                  size: (Number.isFinite(plant.size) && plant.size > 0 ? plant.size : 0.4).toFixed(2),
                })}
                theme={theme}
              />
              <Meta
                label={t('zoneEditor.detail.plantedLabel')}
                value={plant.plantedAt ? new Date(plant.plantedAt).toLocaleDateString(locale) : '—'}
                theme={theme}
              />
            </View>
            {detailsActionButtons}
          </ScrollView>
        )
      ) : null}
    </>
  );

  return (
    <View
      style={[
        styles.panel,
        asSidePanel ? [styles.sidePanel, { width: sidePanelWidth }] : styles.bottomPanel,
        { borderColor: isDark ? '#233b2d' : '#d2e4d8' },
      ]}
    >
      <LinearGradient
        colors={isDark ? ['#14241c', '#0b120e'] : ['#ffffff', '#f5faf7']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
      />
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.titleBlock}>
          <PlantPhotoAvatar
            name={plant.name}
            scientificName={plant.plantType?.scientificName}
            category={plant.plantType?.category}
            size={compactLandscapeSide ? 34 : 44}
            isDark={isDark}
            borderColor={isDark ? 'rgba(78,232,138,0.48)' : '#b8dec5'}
          />
          <View style={styles.titleMetaCol}>
            {isRenaming ? (
              <View style={styles.renameRow}>
                <TextInput
                  style={[
                    styles.renameInput,
                    {
                      color: theme.tx,
                      borderColor: glowColor,
                      backgroundColor: isDark ? '#0b140f' : '#ffffff',
                    },
                  ]}
                  value={nameDraft}
                  onChangeText={setNameDraft}
                  placeholder={t('zoneEditor.detail.namePlaceholder')}
                  placeholderTextColor={theme.mu}
                  autoFocus
                  selectTextOnFocus
                  maxLength={120}
                  returnKeyType="done"
                  onSubmitEditing={commitRename}
                />
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t('zoneEditor.detail.saveNameA11y')}
                  hitSlop={6}
                  onPress={commitRename}
                  style={[
                    styles.renameIconBtn,
                    { backgroundColor: glowColor },
                  ]}
                >
                  <Check size={14} color="#06140c" strokeWidth={2.8} />
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t('common.cancel')}
                  hitSlop={6}
                  onPress={cancelRename}
                  style={[
                    styles.renameIconBtn,
                    { backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.06)' },
                  ]}
                >
                  <X size={14} color={theme.mu} />
                </Pressable>
              </View>
            ) : (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('zoneEditor.detail.renameA11y')}
                hitSlop={6}
                onPress={() => {
                  setNameDraft(plant.name);
                  setIsRenaming(true);
                }}
                style={styles.titlePressable}
              >
                <Text
                  numberOfLines={1}
                  ellipsizeMode="tail"
                  maxFontSizeMultiplier={1.25}
                  style={[styles.title, { color: theme.tx }]}
                >
                  {plant.name}
                </Text>
                <Pencil size={13} color={glowColor} style={styles.renamePencil} />
              </Pressable>
            )}
            <View
              style={[
                styles.posPill,
                {
                  backgroundColor: isDark ? '#0f2317' : '#e8f6ed',
                  borderColor: isDark ? '#244a34' : '#cbe4d4',
                },
              ]}
            >
              <Text style={[styles.posPillText, { color: glowColor }]} maxFontSizeMultiplier={1.2}>
                {livePos}
              </Text>
            </View>
          </View>
        </View>

        <View style={styles.headerActions}>
          <Pressable
            accessibilityLabel={
              expanded ? t('zoneEditor.detail.hideDetails') : t('zoneEditor.detail.detailsToggle')
            }
            onPress={() => setExpanded((prev) => !prev)}
            style={[
              styles.detailsToggle,
              {
                backgroundColor: expanded
                  ? isDark
                    ? 'rgba(56,217,120,0.18)'
                    : '#e6f6ec'
                  : isDark
                    ? '#111d17'
                    : '#ffffff',
                borderColor: expanded ? glowColor : isDark ? '#293e32' : '#d2e4d8',
              },
            ]}
            hitSlop={4}
          >
            {expanded ? (
              <ChevronDown size={15} color={glowColor} />
            ) : (
              <ChevronUp size={15} color={theme.tx} />
            )}
            <Text
              style={[styles.detailsToggleText, { color: expanded ? glowColor : theme.tx }]}
              maxFontSizeMultiplier={1.2}
            >
              {expanded ? t('zoneEditor.detail.hideDetails') : t('zoneEditor.detail.detailsToggle')}
            </Text>
          </Pressable>
          <Pressable
            accessibilityLabel={t('zoneEditor.toolbar.closeA11y')}
            hitSlop={8}
            onPress={onClose}
            style={[
              styles.iconActionBtn,
              {
                backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.04)',
              },
            ]}
          >
            <X size={17} color={theme.mu} />
          </Pressable>
        </View>
      </View>

      {asSidePanel ? (
        <ScrollView
          style={styles.sideScroll}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          bounces={false}
        >
          {controlsBody}
        </ScrollView>
      ) : (
        controlsBody
      )}
    </View>
  );
}

function CoordRow({
  label,
  value,
  unit,
  maxVal,
  a11yLabel,
  onChangeText,
  onFocus,
  onEndEditing,
  onDecrementIn,
  onIncrementIn,
  onStepOut,
  theme,
  isDark,
  glowColor,
}: {
  label: string;
  value: string;
  unit: string;
  maxVal: number;
  a11yLabel: string;
  onChangeText: (text: string) => void;
  onFocus: () => void;
  onEndEditing: () => void;
  onDecrementIn: () => void;
  onIncrementIn: () => void;
  onStepOut: () => void;
  theme: CatalogTheme;
  isDark: boolean;
  glowColor: string;
}) {
  const stepperBorder = isDark ? '#26392e' : '#d2e4d8';
  return (
    <View style={styles.coordRow}>
      <View style={styles.coordAxisWrap}>
        <Text style={[styles.coordAxis, { color: theme.tx }]}>{label}</Text>
        <Text style={[styles.coordMax, { color: theme.mu }]}>
          /{roundCoordM(maxVal)}
        </Text>
      </View>
      <View
        style={[
          styles.stepperWrap,
          {
            backgroundColor: isDark ? '#121d17' : '#ffffff',
            borderColor: stepperBorder,
          },
        ]}
      >
        <Pressable
          accessibilityLabel={`${a11yLabel} -`}
          onPressIn={onDecrementIn}
          onPressOut={onStepOut}
          style={({ pressed }) => [
            styles.stepperBtn,
            {
              borderRightColor: stepperBorder,
              backgroundColor: pressed ? `${glowColor}22` : 'transparent',
            },
          ]}
        >
          <Minus size={14} color={theme.tx} />
        </Pressable>
        <TextInput
          accessibilityLabel={a11yLabel}
          value={value}
          onChangeText={onChangeText}
          onFocus={onFocus}
          onEndEditing={onEndEditing}
          onSubmitEditing={onEndEditing}
          keyboardType="decimal-pad"
          selectTextOnFocus
          returnKeyType="done"
          maxLength={6}
          style={[styles.coordInput, { color: theme.tx }]}
        />
        <Text style={[styles.coordUnit, { color: theme.mu }]}>{unit}</Text>
        <Pressable
          accessibilityLabel={`${a11yLabel} +`}
          onPressIn={onIncrementIn}
          onPressOut={onStepOut}
          style={({ pressed }) => [
            styles.stepperBtn,
            styles.stepperBtnRight,
            {
              borderLeftColor: stepperBorder,
              backgroundColor: pressed ? `${glowColor}22` : 'transparent',
            },
          ]}
        >
          <Plus size={14} color={theme.tx} />
        </Pressable>
      </View>
    </View>
  );
}

function Meta({
  label,
  value,
  theme,
}: {
  label: string;
  value: string;
  theme: CatalogTheme;
}) {
  return (
    <View style={styles.metaRow}>
      <Text maxFontSizeMultiplier={1.25} style={[styles.metaLabel, { color: theme.mu }]}>
        {label}
      </Text>
      <Text maxFontSizeMultiplier={1.25} style={[styles.metaValue, { color: theme.tx }]}>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  panel: {
    paddingHorizontal: 14,
    paddingTop: 12,
    paddingBottom: 14,
    overflow: 'hidden',
  },
  bottomPanel: {
    borderRadius: 22,
    marginHorizontal: 10,
    marginBottom: 4,
    borderWidth: 1,
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: -2 },
    elevation: 8,
  },
  sidePanel: {
    width: 280,
    borderLeftWidth: 1,
    justifyContent: 'flex-start',
    height: '100%',
  },
  sideScroll: {
    flex: 1,
  },
  detailsSection: {
    marginTop: 10,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    marginBottom: 12,
  },
  titleBlock: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  titleMetaCol: {
    flex: 1,
    minWidth: 0,
    alignItems: 'flex-start',
    gap: 4,
  },
  titlePressable: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    maxWidth: '100%',
  },
  renamePencil: {
    flexShrink: 0,
    opacity: 0.9,
  },
  renameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    width: '100%',
  },
  renameInput: {
    flex: 1,
    minWidth: 72,
    height: 30,
    borderRadius: 9,
    borderWidth: 1.2,
    paddingHorizontal: 8,
    paddingVertical: 0,
    fontSize: 13,
    fontWeight: '700',
  },
  renameIconBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  title: { fontSize: 17, fontWeight: '800', flexShrink: 1 },
  posPill: {
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 9,
    paddingVertical: 2,
    flexShrink: 0,
  },
  posPillText: { fontSize: 11, fontWeight: '700' },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexShrink: 0,
  },
  detailsToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
    minHeight: 34,
  },
  detailsToggleText: { fontSize: 12, fontWeight: '700' },
  iconActionBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 10,
  },
  stepLabel: { fontSize: 12, fontWeight: '600' },
  stepPills: {
    flex: 1,
    flexDirection: 'row',
    gap: 6,
  },
  stepPill: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    overflow: 'hidden',
    minHeight: 34,
  },
  stepPillText: { fontSize: 11, fontWeight: '700' },
  controlsWrap: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 12,
    gap: 12,
  },
  controlsWrapCompact: {
    padding: 8,
    gap: 8,
  },
  controlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  controlsStacked: {
    flexDirection: 'column',
    alignItems: 'stretch',
  },
  dpad: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    flexShrink: 0,
  },
  dpadMidRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  dpadBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dpadBtnCompact: {
    width: 34,
    height: 34,
    borderRadius: 9,
  },
  dpadCenterBtn: {
    borderRadius: 20,
    borderWidth: 1.8,
  },
  coordsCol: {
    flex: 1,
    minWidth: 0,
    gap: 8,
    justifyContent: 'center',
  },
  coordRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  coordAxisWrap: {
    width: 36,
    flexDirection: 'row',
    alignItems: 'baseline',
  },
  coordAxis: { fontSize: 13, fontWeight: '800' },
  coordMax: { fontSize: 10, fontWeight: '600' },
  stepperWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    height: 40,
    borderRadius: 12,
    borderWidth: 1,
    overflow: 'hidden',
  },
  stepperBtn: {
    width: 34,
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    borderRightWidth: 1,
  },
  stepperBtnRight: {
    borderRightWidth: 0,
    borderLeftWidth: 1,
  },
  coordInput: {
    flex: 1,
    minWidth: 36,
    textAlign: 'right',
    fontSize: 13,
    fontWeight: '700',
    paddingHorizontal: 4,
    paddingVertical: 0,
  },
  coordUnit: {
    fontSize: 11,
    fontWeight: '600',
    paddingRight: 6,
  },
  holdHintRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  holdHint: {
    flex: 1,
    fontSize: 10,
    fontWeight: '500',
    lineHeight: 13,
  },
  detailsScroll: {
    maxHeight: 165,
    marginTop: 10,
  },
  meta: { gap: 5, marginBottom: 10 },
  metaRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  metaLabel: { fontSize: 12 },
  metaValue: { fontSize: 12, fontWeight: '700' },
  actions: { flexDirection: 'row', gap: 10 },
  btn: {
    flex: 1,
    minHeight: 42,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderWidth: 1,
    borderRadius: 999,
    overflow: 'hidden',
    paddingVertical: 8,
  },
  primaryBtn: {
    borderWidth: 1,
  },
  btnText: { fontSize: 13, fontWeight: '700' },
});
