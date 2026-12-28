import React, { useRef } from 'react';
import {
  Pressable,
  ScrollView,
  type ScrollViewInstance,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  Compass,
  Edit3,
  Eye,
  Layers,
  RotateCcw,
} from 'lucide-react-native';
import type { ThemeTokens } from '@/src/theme/tokens';
import { useI18n, type TranslationKey } from '@/src/i18n';
import type { CameraPreset } from '../../types';

interface CameraPresetBarProps {
  onApplyPreset: (preset: CameraPreset) => void;
  onResetCamera: () => void;
  onEditIn2D: () => void;
  hasSelection: boolean;
  theme: ThemeTokens;
}

interface PresetOption {
  key: CameraPreset;
  labelKey: TranslationKey;
  icon?: typeof Eye;
  descKey: TranslationKey;
}

const PRESETS: PresetOption[] = [
  { key: 'top', labelKey: 'planner.camera.top', icon: Eye, descKey: 'planner.camera.topDesc' },
  { key: 'isometric', labelKey: 'planner.camera.isometric', icon: Layers, descKey: 'planner.camera.isometricDesc' },
  { key: 'perspective', labelKey: 'planner.camera.perspective', descKey: 'planner.camera.perspectiveDesc' },
  { key: 'ground', labelKey: 'planner.camera.ground', descKey: 'planner.camera.groundDesc' },
  { key: 'north', labelKey: 'planner.camera.north', icon: Compass, descKey: 'planner.camera.northDesc' },
  { key: 'east', labelKey: 'planner.camera.east', descKey: 'planner.camera.eastDesc' },
  { key: 'south', labelKey: 'planner.camera.south', descKey: 'planner.camera.southDesc' },
  { key: 'west', labelKey: 'planner.camera.west', descKey: 'planner.camera.westDesc' },
];

export const CameraPresetBar = React.memo(function CameraPresetBar({
  onApplyPreset,
  onResetCamera,
  onEditIn2D,
  hasSelection,
  theme,
}: CameraPresetBarProps) {
  const { t } = useI18n();
  const scrollRef = useRef<ScrollViewInstance>(null);

  return (
    <View style={styles.outerContainer} pointerEvents="box-none">
      <View
        style={[
          styles.container,
          {
            backgroundColor: theme.pn,
            borderColor: theme.bd,
          },
        ]}
      >
        {/* Scrollable Presets Section */}
        <ScrollView
          ref={scrollRef}
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
          style={styles.scrollView}
        >
          {/* Edit in 2D button if object selected */}
          {hasSelection && (
            <Pressable
              accessibilityLabel={t('planner.camera.edit2DA11y')}
              accessibilityRole="button"
              hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
              style={({ pressed }) => [
                styles.editBtn,
                {
                  backgroundColor: theme.ac,
                  opacity: pressed ? 0.8 : 1,
                },
              ]}
              onPress={onEditIn2D}
            >
              <Edit3 size={15} color="#fff" />
              <Text style={styles.editBtnText}>{t('planner.camera.edit2DBtn')}</Text>
            </Pressable>
          )}

          {PRESETS.map((p) => {
            const IconComp = p.icon;
            return (
              <Pressable
                key={p.key}
                accessibilityLabel={t(p.descKey)}
                accessibilityRole="button"
                hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
                style={({ pressed }) => [
                  styles.presetBtn,
                  {
                    backgroundColor: theme.bg,
                    borderColor: theme.bd,
                    opacity: pressed ? 0.7 : 1,
                  },
                ]}
                onPress={() => onApplyPreset(p.key)}
              >
                {IconComp && <IconComp size={14} color={theme.tx} />}
                <Text style={[styles.presetBtnText, { color: theme.tx }]}>
                  {t(p.labelKey)}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {/* Vertical Divider */}
        <View style={[styles.divider, { backgroundColor: theme.bd }]} />

        {/* Pinned Reset Camera Button (Always visible on any screen width) */}
        <Pressable
          accessibilityLabel={t('planner.camera.resetA11y')}
          accessibilityRole="button"
          hitSlop={{ top: 8, bottom: 8, left: 6, right: 8 }}
          style={({ pressed }) => [
            styles.resetBtn,
            {
              backgroundColor: theme.bg,
              borderColor: theme.bd,
              opacity: pressed ? 0.7 : 1,
            },
          ]}
          onPress={onResetCamera}
        >
          <RotateCcw size={15} color={theme.tx} />
          <Text style={[styles.resetBtnText, { color: theme.tx }]}>{t('planner.camera.resetBtn')}</Text>
        </Pressable>
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  outerContainer: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    alignItems: 'center',
    width: '100%',
  },
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 24,
    borderWidth: 1,
    paddingVertical: 4,
    paddingHorizontal: 4,
    maxWidth: '100%',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.18,
    shadowRadius: 5,
    elevation: 4,
  },
  scrollView: {
    flexShrink: 1,
  },
  scrollContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 4,
  },
  editBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    minHeight: 38,
    paddingHorizontal: 12,
    borderRadius: 19,
  },
  editBtnText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '700',
  },
  presetBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    minHeight: 38,
    paddingHorizontal: 11,
    borderRadius: 19,
    borderWidth: 1,
  },
  presetBtnText: {
    fontSize: 12,
    fontWeight: '600',
  },
  divider: {
    width: 1,
    height: 24,
    marginHorizontal: 4,
  },
  resetBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    minHeight: 38,
    paddingHorizontal: 10,
    borderRadius: 19,
    borderWidth: 1,
    marginLeft: 2,
    marginRight: 2,
  },
  resetBtnText: {
    fontSize: 12,
    fontWeight: '600',
  },
});
