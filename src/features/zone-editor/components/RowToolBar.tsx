import { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { X } from 'lucide-react-native';
import { useI18n } from '@/src/i18n';
import type { RowToolTemplate } from '../store';
import { CmStepper, PlantTemplateChip, type ToolBarTheme } from './ToolBarControls';

type Props = {
  template: RowToolTemplate | null;
  spacingCm: number;
  snapToGrid: boolean;
  gridStepM: number;
  isLandscape?: boolean;
  onChangeSpacingCm: (next: number) => void;
  onPickPlant: () => void;
  onClose: () => void;
  theme: ToolBarTheme;
};

function RowToolBarInner({
  template,
  spacingCm,
  snapToGrid,
  gridStepM,
  isLandscape = false,
  onChangeSpacingCm,
  onPickPlant,
  onClose,
  theme,
}: Props) {
  const { t } = useI18n();
  const isDark = theme.name === 'dark';
  const glowColor = theme.glow ?? theme.ac;
  const gridStepCm = Math.round(gridStepM * 100);
  const showGridOverride = snapToGrid && gridStepCm > spacingCm;

  return (
    <View
      style={[
        styles.bar,
        isLandscape && styles.barLandscape,
        {
          backgroundColor: isDark ? 'rgba(13, 25, 19, 0.94)' : 'rgba(241, 250, 244, 0.98)',
          borderColor: isDark ? 'rgba(78, 232, 138, 0.34)' : '#b9dfc7',
        },
      ]}
    >
      <View style={styles.mainRow}>
        <PlantTemplateChip
          template={template}
          placeholder={t('zoneEditor.rowTool.pickPlant')}
          accessibilityLabel={t('zoneEditor.rowTool.changePlantA11y')}
          compact={isLandscape}
          onPress={onPickPlant}
          theme={theme}
        />

        <CmStepper
          valueCm={spacingCm}
          decreaseA11y={t('zoneEditor.rowTool.stepDecreaseA11y')}
          increaseA11y={t('zoneEditor.rowTool.stepIncreaseA11y')}
          compact={isLandscape}
          onChangeCm={onChangeSpacingCm}
          theme={theme}
        />

        {isLandscape && showGridOverride ? (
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

        <Pressable
          onPress={onClose}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={t('zoneEditor.rowTool.exitA11y')}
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
      </View>

      {!isLandscape ? (
        <View style={styles.hintRow}>
          <Text style={[styles.hintText, { color: theme.mu }]} numberOfLines={1}>
            {t('zoneEditor.rowTool.hint')}
          </Text>
          {showGridOverride ? (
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
      ) : null}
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
    paddingVertical: 7,
    gap: 5,
  },
  barLandscape: {
    marginHorizontal: 8,
    marginTop: 0,
    marginBottom: 2,
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  mainRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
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
  hintRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  hintText: {
    fontSize: 11,
    flex: 1,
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

export const RowToolBar = memo(RowToolBarInner);
