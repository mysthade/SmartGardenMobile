import { memo } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { AlertTriangle, Check, RotateCw, X } from 'lucide-react-native';
import { ZONE_PLANTS_HARD_CAP } from '@smart-garden/validation';
import { useI18n } from '@/src/i18n';
import type { FillMode, FillScheme } from '../lib/fill-geometry';
import type { RowToolTemplate } from '../store';
import { CmStepper, PlantTemplateChip, type ToolBarTheme } from './ToolBarControls';

type Props = {
  template: RowToolTemplate | null;
  mode: FillMode;
  scheme: FillScheme;
  spacingXCm: number;
  spacingYCm: number;
  rotated: boolean;
  hasAreaRect: boolean;
  snapToGrid: boolean;
  gridStepM: number;
  existingPlantsCount: number;
  effectiveLimit?: number;
  fitCount: number;
  totalPossibleCount: number;
  truncatedByLimit: boolean;
  showSnapDensityWarning: boolean;
  isLandscape?: boolean;
  onPickPlant: () => void;
  onChangeMode: (mode: FillMode) => void;
  onChangeScheme: (scheme: FillScheme) => void;
  onChangeSpacingXCm: (cm: number) => void;
  onChangeSpacingYCm: (cm: number) => void;
  onToggleRotation: () => void;
  onDisableSnap: () => void;
  onConfirm: () => void;
  onClose: () => void;
  theme: ToolBarTheme;
};

function FillToolBarInner({
  template,
  mode,
  scheme,
  spacingXCm,
  spacingYCm,
  rotated,
  hasAreaRect,
  snapToGrid,
  gridStepM,
  existingPlantsCount,
  effectiveLimit = ZONE_PLANTS_HARD_CAP,
  fitCount,
  totalPossibleCount,
  truncatedByLimit,
  showSnapDensityWarning,
  isLandscape = false,
  onPickPlant,
  onChangeMode,
  onChangeScheme,
  onChangeSpacingXCm,
  onChangeSpacingYCm,
  onToggleRotation,
  onDisableSnap,
  onConfirm,
  onClose,
  theme,
}: Props) {
  const { t } = useI18n();
  const isDark = theme.name === 'dark';
  const glowColor = theme.glow ?? theme.ac;
  const gridStepCm = Math.round(gridStepM * 100);
  const showGridBadge =
    snapToGrid && !showSnapDensityWarning && gridStepCm > Math.min(spacingXCm, spacingYCm);
  const waitingForArea = mode === 'area' && !hasAreaRect;
  const canConfirm = Boolean(template) && !waitingForArea && fitCount > 0;

  const chipBg = isDark ? '#0e1d15' : '#ffffff';
  const chipBorder = isDark ? '#254333' : '#cce2d4';
  const activeSegBg = isDark ? 'rgba(78,232,138,0.2)' : '#e0f5e8';

  const countLabel = waitingForArea
    ? t('zoneEditor.fillTool.areaDragHint')
    : truncatedByLimit
      ? t('zoneEditor.fillTool.fitCountLimited', {
          count: fitCount,
          possible: totalPossibleCount,
          max: effectiveLimit,
        })
      : t('zoneEditor.fillTool.fitCount', { count: fitCount });

  const modeSeg = (
    <View style={[styles.segGroup, isLandscape && styles.segGroupCompact, { backgroundColor: chipBg, borderColor: chipBorder }]}>
      {(['zone', 'area'] as const).map((m) => {
        const active = mode === m;
        return (
          <Pressable
            key={m}
            onPress={() => onChangeMode(m)}
            style={[
              styles.segBtn,
              isLandscape && styles.segBtnCompact,
              active && { backgroundColor: activeSegBg, borderColor: glowColor },
            ]}
          >
            <Text style={[styles.segText, { color: active ? glowColor : theme.mu }]} numberOfLines={1}>
              {m === 'zone' ? t('zoneEditor.fillTool.modeZone') : t('zoneEditor.fillTool.modeArea')}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );

  const schemeSeg = (
    <View style={[styles.segGroup, isLandscape && styles.segGroupCompact, { backgroundColor: chipBg, borderColor: chipBorder }]}>
      {(['grid', 'staggered'] as const).map((s) => {
        const active = scheme === s;
        return (
          <Pressable
            key={s}
            onPress={() => onChangeScheme(s)}
            style={[
              styles.segBtn,
              isLandscape && styles.segBtnCompact,
              active && { backgroundColor: activeSegBg, borderColor: glowColor },
            ]}
          >
            <Text style={[styles.segText, { color: active ? glowColor : theme.mu }]} numberOfLines={1}>
              {s === 'grid'
                ? t('zoneEditor.fillTool.schemeGrid')
                : t('zoneEditor.fillTool.schemeStaggered')}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );

  const rotateBtn = (
    <Pressable
      onPress={onToggleRotation}
      accessibilityRole="button"
      accessibilityLabel={t('zoneEditor.fillTool.rotateA11y')}
      style={[
        styles.iconPill,
        isLandscape && styles.iconPillCompact,
        {
          backgroundColor: rotated ? activeSegBg : chipBg,
          borderColor: rotated ? glowColor : chipBorder,
        },
      ]}
    >
      <RotateCw size={14} color={rotated ? glowColor : theme.tx} />
    </Pressable>
  );

  const confirmBtn = (
    <Pressable
      disabled={!canConfirm}
      onPress={onConfirm}
      accessibilityRole="button"
      accessibilityLabel={t('zoneEditor.fillTool.confirmBtn', { count: fitCount })}
      style={[
        styles.confirmBtn,
        isLandscape && styles.confirmBtnCompact,
        {
          opacity: canConfirm ? 1 : 0.45,
          borderColor: isDark ? 'rgba(126,248,176,0.5)' : '#2f8f57',
        },
      ]}
    >
      <LinearGradient
        colors={isDark ? ['#38c16f', '#1f7b44'] : ['#3fae6d', '#247344']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
      />
      <Check size={14} color="#fff" strokeWidth={2.6} />
      <Text style={styles.confirmText} numberOfLines={1}>
        {t('zoneEditor.fillTool.confirmBtn', { count: waitingForArea ? 0 : fitCount })}
      </Text>
    </Pressable>
  );

  const closeBtn = (
    <Pressable
      onPress={onClose}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel={t('zoneEditor.fillTool.exitA11y')}
      style={[
        styles.closeBtn,
        isLandscape && styles.closeBtnCompact,
        {
          backgroundColor: isDark ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.05)',
          borderColor: isDark ? '#253b2f' : '#d2e4d8',
        },
      ]}
    >
      <X size={15} color={theme.tx} />
    </Pressable>
  );

  const warningsBlock = (
    <>
      {showSnapDensityWarning ? (
        <View
          style={[
            styles.warningStrip,
            {
              backgroundColor: isDark ? 'rgba(245, 158, 11, 0.14)' : '#fef3c7',
              borderColor: isDark ? 'rgba(245, 158, 11, 0.45)' : '#f59e0b',
            },
          ]}
        >
          <AlertTriangle size={13} color={isDark ? '#fcd34d' : '#b45309'} />
          <Text
            style={[
              styles.warningText,
              { color: isDark ? '#fde68a' : '#92400e' },
            ]}
            numberOfLines={1}
          >
            {t('zoneEditor.fillTool.snapDensityWarn', { cm: gridStepCm })}
          </Text>
          <Pressable
            onPress={onDisableSnap}
            style={[
              styles.disableSnapBtn,
              {
                backgroundColor: isDark ? 'rgba(245, 158, 11, 0.24)' : '#fde68a',
                borderColor: isDark ? '#fbbf24' : '#d97706',
              },
            ]}
          >
            <Text
              style={[
                styles.disableSnapText,
                { color: isDark ? '#fff7ed' : '#78350f' },
              ]}
              numberOfLines={1}
            >
              {t('zoneEditor.fillTool.disableSnapBtn')}
            </Text>
          </Pressable>
        </View>
      ) : null}

      <View style={styles.metaRow}>
        <Text
          style={[
            styles.metaText,
            {
              color: truncatedByLimit
                ? isDark
                  ? '#fcd34d'
                  : '#b45309'
                : theme.mu,
            },
          ]}
          numberOfLines={1}
        >
          {countLabel}
          {existingPlantsCount > 0 && !waitingForArea
            ? ` · ${t('zoneEditor.fillTool.existingHint', { count: existingPlantsCount })}`
            : ''}
        </Text>
        {showGridBadge ? (
          <View
            style={[
              styles.gridBadge,
              { backgroundColor: isDark ? 'rgba(78,232,138,0.14)' : '#e2f6ea' },
            ]}
          >
            <Text style={[styles.gridBadgeText, { color: glowColor }]}>
              {t('zoneEditor.rowTool.snapGridBadge', { cm: gridStepCm })}
            </Text>
          </View>
        ) : null}
      </View>
    </>
  );

  if (isLandscape) {
    return (
      <View
        style={[
          styles.bar,
          styles.barLandscape,
          {
            backgroundColor: isDark ? 'rgba(13, 25, 19, 0.94)' : 'rgba(241, 250, 244, 0.98)',
            borderColor: isDark ? 'rgba(78, 232, 138, 0.34)' : '#b9dfc7',
          },
        ]}
      >
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.landscapeContent}
        >
          <PlantTemplateChip
            template={template}
            placeholder={t('zoneEditor.rowTool.pickPlant')}
            accessibilityLabel={t('zoneEditor.fillTool.changePlantA11y')}
            compact
            onPress={onPickPlant}
            theme={theme}
          />
          {modeSeg}
          {schemeSeg}
          <CmStepper
            valueCm={spacingXCm}
            prefixLabel="X"
            decreaseA11y={t('zoneEditor.fillTool.stepXDecA11y')}
            increaseA11y={t('zoneEditor.fillTool.stepXIncA11y')}
            compact
            onChangeCm={onChangeSpacingXCm}
            theme={theme}
          />
          <CmStepper
            valueCm={spacingYCm}
            prefixLabel="Y"
            decreaseA11y={t('zoneEditor.fillTool.stepYDecA11y')}
            increaseA11y={t('zoneEditor.fillTool.stepYIncA11y')}
            compact
            onChangeCm={onChangeSpacingYCm}
            theme={theme}
          />
          {rotateBtn}
          {showSnapDensityWarning ? (
            <Pressable
              onPress={onDisableSnap}
              style={[
                styles.disableSnapBtn,
                {
                  backgroundColor: isDark ? 'rgba(245, 158, 11, 0.24)' : '#fde68a',
                  borderColor: isDark ? '#fbbf24' : '#d97706',
                },
              ]}
            >
              <Text style={[styles.disableSnapText, { color: isDark ? '#fff7ed' : '#78350f' }]}>
                {t('zoneEditor.fillTool.disableSnapBtn')}
              </Text>
            </Pressable>
          ) : null}
          {confirmBtn}
          {closeBtn}
        </ScrollView>
      </View>
    );
  }

  return (
    <View
      style={[
        styles.bar,
        {
          backgroundColor: isDark ? 'rgba(13, 25, 19, 0.94)' : 'rgba(241, 250, 244, 0.98)',
          borderColor: isDark ? 'rgba(78, 232, 138, 0.34)' : '#b9dfc7',
        },
      ]}
    >
      {/* Рядок 1: культура + Вся зона/Область + закриття */}
      <View style={styles.row}>
        <PlantTemplateChip
          template={template}
          placeholder={t('zoneEditor.rowTool.pickPlant')}
          accessibilityLabel={t('zoneEditor.fillTool.changePlantA11y')}
          onPress={onPickPlant}
          theme={theme}
        />
        {modeSeg}
        {closeBtn}
      </View>

      {/* Рядок 2: Ряди/Шахматка + поворот 90° + кнопка «Заповнити (N)» */}
      <View style={styles.row}>
        {schemeSeg}
        {rotateBtn}
        <View style={styles.flexSpacer} />
        {confirmBtn}
      </View>

      {/* Рядок 3: окремі степпери кроку X та Y */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.steppersRow}
      >
        <CmStepper
          valueCm={spacingXCm}
          prefixLabel="X"
          decreaseA11y={t('zoneEditor.fillTool.stepXDecA11y')}
          increaseA11y={t('zoneEditor.fillTool.stepXIncA11y')}
          onChangeCm={onChangeSpacingXCm}
          theme={theme}
        />
        <CmStepper
          valueCm={spacingYCm}
          prefixLabel="Y"
          decreaseA11y={t('zoneEditor.fillTool.stepYDecA11y')}
          increaseA11y={t('zoneEditor.fillTool.stepYIncA11y')}
          onChangeCm={onChangeSpacingYCm}
          theme={theme}
        />
      </ScrollView>

      {warningsBlock}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    marginHorizontal: 10,
    marginTop: 2,
    marginBottom: 2,
    borderRadius: 16,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 8,
    gap: 6,
  },
  barLandscape: {
    marginHorizontal: 8,
    marginTop: 0,
    borderRadius: 12,
    paddingHorizontal: 6,
    paddingVertical: 4,
  },
  landscapeContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingRight: 4,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  steppersRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  flexSpacer: {
    flex: 1,
  },
  segGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 34,
    borderRadius: 999,
    borderWidth: 1,
    padding: 2,
    gap: 2,
    flexShrink: 0,
  },
  segGroupCompact: {
    height: 30,
  },
  segBtn: {
    height: '100%',
    paddingHorizontal: 9,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
  },
  segBtnCompact: {
    paddingHorizontal: 7,
  },
  segText: {
    fontSize: 11,
    fontWeight: '700',
  },
  iconPill: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  iconPillCompact: {
    width: 30,
    height: 30,
    borderRadius: 15,
  },
  confirmBtn: {
    height: 34,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingHorizontal: 12,
    borderRadius: 999,
    borderWidth: 1,
    overflow: 'hidden',
    flexShrink: 0,
  },
  confirmBtnCompact: {
    height: 30,
    paddingHorizontal: 10,
  },
  confirmText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '800',
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  closeBtnCompact: {
    width: 28,
    height: 28,
    borderRadius: 14,
  },
  warningStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 5,
  },
  warningText: {
    flex: 1,
    fontSize: 11,
    fontWeight: '600',
  },
  disableSnapBtn: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 3,
    flexShrink: 0,
  },
  disableSnapText: {
    fontSize: 10.5,
    fontWeight: '800',
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  metaText: {
    flex: 1,
    fontSize: 11,
    fontWeight: '600',
  },
  gridBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
    flexShrink: 0,
  },
  gridBadgeText: {
    fontSize: 10.5,
    fontWeight: '700',
  },
});

export const FillToolBar = memo(FillToolBarInner);

