import { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ChevronDown, Minus, Plus } from 'lucide-react-native';
import { PlantPhotoAvatar } from '@/src/components/ui/PlantPhotoAvatar';
import { useI18n } from '@/src/i18n';
import {
  MAX_ROW_SPACING_CM,
  MIN_ROW_SPACING_CM,
  ROW_SPACING_STEP_CM,
} from '../lib/row-geometry';
import type { RowToolTemplate } from '../store';

export type ToolBarTheme = {
  name?: string;
  glow?: string;
  tx: string;
  mu: string;
  bd: string;
  ac: string;
};

export const PlantTemplateChip = memo(function PlantTemplateChip({
  template,
  placeholder,
  accessibilityLabel,
  compact = false,
  onPress,
  theme,
}: {
  template: RowToolTemplate | null;
  placeholder: string;
  accessibilityLabel: string;
  compact?: boolean;
  onPress: () => void;
  theme: ToolBarTheme;
}) {
  const isDark = theme.name === 'dark';
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      style={[
        styles.plantChip,
        compact && styles.plantChipCompact,
        {
          backgroundColor: isDark ? '#0e1d15' : '#ffffff',
          borderColor: isDark ? '#254333' : '#cce2d4',
        },
      ]}
    >
      {template ? (
        <PlantPhotoAvatar
          name={template.name}
          scientificName={template.scientificName}
          category={template.category}
          size={compact ? 22 : 24}
          borderWidth={1}
          isDark={isDark}
        />
      ) : null}
      <Text style={[styles.plantName, { color: theme.tx }]} numberOfLines={1}>
        {template ? template.name : placeholder}
      </Text>
      <ChevronDown size={14} color={theme.mu} />
    </Pressable>
  );
});

export const CmStepper = memo(function CmStepper({
  valueCm,
  prefixLabel,
  decreaseA11y,
  increaseA11y,
  compact = false,
  onChangeCm,
  theme,
}: {
  valueCm: number;
  prefixLabel?: string;
  decreaseA11y: string;
  increaseA11y: string;
  compact?: boolean;
  onChangeCm: (next: number) => void;
  theme: ToolBarTheme;
}) {
  const { t } = useI18n();
  const isDark = theme.name === 'dark';
  const glowColor = theme.glow ?? theme.ac;
  const canDecrease = valueCm > MIN_ROW_SPACING_CM;
  const canIncrease = valueCm < MAX_ROW_SPACING_CM;

  return (
    <View
      style={[
        styles.stepper,
        compact && styles.stepperCompact,
        {
          backgroundColor: isDark ? '#0e1d15' : '#ffffff',
          borderColor: isDark ? '#254333' : '#cce2d4',
        },
      ]}
    >
      <Pressable
        disabled={!canDecrease}
        onPress={() => onChangeCm(valueCm - ROW_SPACING_STEP_CM)}
        hitSlop={6}
        accessibilityRole="button"
        accessibilityLabel={decreaseA11y}
        style={[styles.stepBtn, { opacity: canDecrease ? 1 : 0.35 }]}
      >
        <Minus size={14} color={glowColor} />
      </Pressable>

      <Text style={[styles.stepValue, { color: theme.tx }]} numberOfLines={1}>
        {prefixLabel ? `${prefixLabel} ` : ''}
        {t('zoneEditor.detail.stepCm', { cm: valueCm })}
      </Text>

      <Pressable
        disabled={!canIncrease}
        onPress={() => onChangeCm(valueCm + ROW_SPACING_STEP_CM)}
        hitSlop={6}
        accessibilityRole="button"
        accessibilityLabel={increaseA11y}
        style={[styles.stepBtn, { opacity: canIncrease ? 1 : 0.35 }]}
      >
        <Plus size={14} color={glowColor} />
      </Pressable>
    </View>
  );
});

const styles = StyleSheet.create({
  plantChip: {
    flex: 1,
    minWidth: 100,
    height: 34,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 8,
    borderRadius: 999,
    borderWidth: 1,
  },
  plantChipCompact: {
    height: 30,
    minWidth: 96,
  },
  plantName: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: '700',
  },
  stepper: {
    height: 34,
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 4,
    gap: 2,
    flexShrink: 0,
  },
  stepperCompact: {
    height: 30,
  },
  stepBtn: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepValue: {
    minWidth: 46,
    textAlign: 'center',
    fontSize: 11.5,
    fontWeight: '800',
  },
});

