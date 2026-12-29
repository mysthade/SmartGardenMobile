import { memo } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import {
  Copy,
  Grid3x3,
  Magnet,
  Maximize,
  Minus,
  Plus,
  Redo2,
  RotateCcw,
  Save,
  Sprout,
  Trash2,
  Undo2,
  X,
} from 'lucide-react-native';
import Svg, { Circle, Line, Rect } from 'react-native-svg';
import type { ZoneType } from '@smart-garden/types';
import { zoneTypeLabel } from '@/src/lib/zone-labels';
import { useResponsiveLayout } from '@/src/hooks/use-responsive';
import { useI18n } from '@/src/i18n';
import type { SaveStatus } from '../store';

type Props = {
  zoneName: string;
  zoneType: ZoneType;
  dimensionsText?: string;
  saveStatus: SaveStatus;
  canUndo: boolean;
  canRedo: boolean;
  hasSelection: boolean;
  showGrid: boolean;
  snapToGrid: boolean;
  rowModeActive?: boolean;
  fillModeActive?: boolean;
  catalogOpen?: boolean;
  isLandscape?: boolean;
  onBack: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onFit: () => void;
  onToggleGrid: () => void;
  onToggleSnap: () => void;
  onToggleRowMode?: () => void;
  onToggleFillMode?: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
  onOpenCatalog: () => void;
  onSave: () => void;
  theme: {
    name?: string;
    glow?: string;
    bg: string;
    pn: string;
    tx: string;
    mu: string;
    bd: string;
    ac: string;
    danger: string;
  };
};

const STATUS_COLOR: Record<SaveStatus, string> = {
  idle: '#4ee88a',
  dirty: '#dc9b2b',
  saving: '#2980b9',
  saved: '#4ee88a',
  error: '#d64545',
};

function EditorToolbarInner(props: Props) {
  const { t } = useI18n();
  const { width, isCompact } = useResponsiveLayout();
  const isLandscape = Boolean(props.isLandscape);
  const isExtraCompact = width < 385 && !isLandscape;
  const isNarrowToolbar = width < 420 || isLandscape;
  const { theme } = props;
  const isDark = theme.name === 'dark';
  const glowColor = theme.glow ?? theme.ac;
  const capsuleBg = isDark ? 'rgba(15, 24, 19, 0.9)' : '#ffffff';
  const capsuleBorder = isDark ? '#24352b' : '#d5e5da';
  const iconSz = isLandscape ? 16 : isExtraCompact ? 16 : 17;

  const toolsContent = (
    <>
      {/* Capsule 1: Undo / Redo */}
      <View
        style={[
          styles.capsuleGroup,
          isLandscape && styles.capsuleGroupCompact,
          { backgroundColor: capsuleBg, borderColor: capsuleBorder },
        ]}
      >
        <ToolBtn
          label={t('zoneEditor.toolbar.undoA11y')}
          icon={<Undo2 size={iconSz} color={props.canUndo ? theme.tx : theme.mu} />}
          disabled={!props.canUndo}
          onPress={props.onUndo}
          extraCompact={isExtraCompact}
          compact={isLandscape}
        />
        <ToolBtn
          label={t('zoneEditor.toolbar.redoA11y')}
          icon={<Redo2 size={iconSz} color={props.canRedo ? theme.tx : theme.mu} />}
          disabled={!props.canRedo}
          onPress={props.onRedo}
          extraCompact={isExtraCompact}
          compact={isLandscape}
        />
      </View>

      {/* Capsule 2: Zoom Out / Zoom In / Fit */}
      <View
        style={[
          styles.capsuleGroup,
          isLandscape && styles.capsuleGroupCompact,
          { backgroundColor: capsuleBg, borderColor: capsuleBorder },
        ]}
      >
        <ToolBtn
          label={t('zoneEditor.toolbar.zoomOutA11y')}
          icon={<Minus size={iconSz} color={theme.tx} />}
          onPress={props.onZoomOut}
          extraCompact={isExtraCompact}
          compact={isLandscape}
        />
        <ToolBtn
          label={t('zoneEditor.toolbar.zoomInA11y')}
          icon={<Plus size={iconSz} color={theme.tx} />}
          onPress={props.onZoomIn}
          extraCompact={isExtraCompact}
          compact={isLandscape}
        />
        <ToolBtn
          label={t('zoneEditor.toolbar.fitA11y')}
          icon={<Maximize size={iconSz} color={theme.tx} />}
          onPress={props.onFit}
          extraCompact={isExtraCompact}
          compact={isLandscape}
        />
      </View>

      {/* Capsule 3: Grid & Snap (Magnet) */}
      <View
        style={[
          styles.capsuleGroup,
          isLandscape && styles.capsuleGroupCompact,
          { backgroundColor: capsuleBg, borderColor: capsuleBorder },
        ]}
      >
        <ToolBtn
          label={t('zoneEditor.toolbar.gridA11y')}
          icon={<Grid3x3 size={iconSz} color={props.showGrid ? glowColor : theme.mu} />}
          active={props.showGrid}
          onPress={props.onToggleGrid}
          extraCompact={isExtraCompact}
          compact={isLandscape}
          isDark={isDark}
          glowColor={glowColor}
        />
        <ToolBtn
          label={t('zoneEditor.toolbar.snapA11y')}
          icon={<Magnet size={iconSz} color={props.snapToGrid ? glowColor : theme.mu} />}
          active={props.snapToGrid}
          onPress={props.onToggleSnap}
          extraCompact={isExtraCompact}
          compact={isLandscape}
          isDark={isDark}
          glowColor={glowColor}
        />
        {props.onToggleRowMode ? (
          <ToolBtn
            label={t('zoneEditor.toolbar.rowToolA11y')}
            icon={
              <Svg width={iconSz} height={iconSz} viewBox="0 0 20 20" fill="none">
                <Line
                  x1={3}
                  y1={15}
                  x2={17}
                  y2={5}
                  stroke={props.rowModeActive ? glowColor : theme.mu}
                  strokeWidth={1.6}
                  strokeDasharray="2.5 2"
                />
                <Circle cx={4} cy={14.3} r={2.2} fill={props.rowModeActive ? glowColor : theme.mu} />
                <Circle cx={10} cy={10} r={2.2} fill={props.rowModeActive ? glowColor : theme.mu} />
                <Circle cx={16} cy={5.7} r={2.2} fill={props.rowModeActive ? glowColor : theme.mu} />
              </Svg>
            }
            active={Boolean(props.rowModeActive)}
            onPress={props.onToggleRowMode}
            extraCompact={isExtraCompact}
            compact={isLandscape}
            isDark={isDark}
            glowColor={glowColor}
          />
        ) : null}
        {props.onToggleFillMode ? (
          <ToolBtn
            label={t('zoneEditor.toolbar.fillToolA11y')}
            icon={
              <Svg width={iconSz} height={iconSz} viewBox="0 0 20 20" fill="none">
                <Rect
                  x={2.5}
                  y={2.5}
                  width={15}
                  height={15}
                  rx={3}
                  stroke={props.fillModeActive ? glowColor : theme.mu}
                  strokeWidth={1.4}
                  strokeDasharray="2.5 2"
                />
                <Circle cx={6.5} cy={6.5} r={1.6} fill={props.fillModeActive ? glowColor : theme.mu} />
                <Circle cx={10} cy={6.5} r={1.6} fill={props.fillModeActive ? glowColor : theme.mu} />
                <Circle cx={13.5} cy={6.5} r={1.6} fill={props.fillModeActive ? glowColor : theme.mu} />
                <Circle cx={6.5} cy={10} r={1.6} fill={props.fillModeActive ? glowColor : theme.mu} />
                <Circle cx={10} cy={10} r={1.6} fill={props.fillModeActive ? glowColor : theme.mu} />
                <Circle cx={13.5} cy={10} r={1.6} fill={props.fillModeActive ? glowColor : theme.mu} />
                <Circle cx={6.5} cy={13.5} r={1.6} fill={props.fillModeActive ? glowColor : theme.mu} />
                <Circle cx={10} cy={13.5} r={1.6} fill={props.fillModeActive ? glowColor : theme.mu} />
                <Circle cx={13.5} cy={13.5} r={1.6} fill={props.fillModeActive ? glowColor : theme.mu} />
              </Svg>
            }
            active={Boolean(props.fillModeActive)}
            onPress={props.onToggleFillMode}
            extraCompact={isExtraCompact}
            compact={isLandscape}
            isDark={isDark}
            glowColor={glowColor}
          />
        ) : null}
      </View>

      {/* Capsule 4: Duplicate / Delete (shown only when a plant is selected) */}
      {props.hasSelection ? (
        <View
          style={[
            styles.capsuleGroup,
            isLandscape && styles.capsuleGroupCompact,
            { backgroundColor: capsuleBg, borderColor: capsuleBorder },
          ]}
        >
          <ToolBtn
            label={t('zoneEditor.toolbar.duplicateA11y')}
            icon={<Copy size={iconSz} color={theme.tx} />}
            onPress={props.onDuplicate}
            extraCompact={isExtraCompact}
            compact={isLandscape}
          />
          <ToolBtn
            label={t('zoneEditor.toolbar.deleteA11y')}
            icon={<Trash2 size={iconSz} color={theme.danger} />}
            onPress={props.onDelete}
            extraCompact={isExtraCompact}
            compact={isLandscape}
          />
        </View>
      ) : null}
    </>
  );

  const addPlantBtn = (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t('zoneEditor.openCatalogA11y')}
      onPress={props.onOpenCatalog}
      style={[
        styles.addPlantBtn,
        isExtraCompact && styles.addPlantBtnExtraCompact,
        isLandscape && styles.addPlantBtnCompact,
        {
          borderColor: props.catalogOpen
            ? theme.tx
            : isDark
              ? 'rgba(126,248,176,0.55)'
              : '#2f8f57',
          opacity: props.catalogOpen ? 0.92 : 1,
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
      <Plus size={15} color="#fff" strokeWidth={2.5} />
      <Text maxFontSizeMultiplier={1.2} style={styles.addPlantText} numberOfLines={1}>
        {t('zoneEditor.plantBtn')}
      </Text>
    </Pressable>
  );

  const isDirty = props.saveStatus === 'dirty';
  const saveBtn = (
    <Pressable
      accessibilityLabel={t('zoneEditor.toolbar.saveA11y')}
      disabled={props.saveStatus === 'saving'}
      onPress={props.onSave}
      style={[
        styles.saveBtn,
        isLandscape && styles.saveBtnCompact,
        isDirty
          ? {
              borderColor: isDark ? 'rgba(126,248,176,0.52)' : '#2f8f57',
            }
          : {
              backgroundColor: isDark ? '#102017' : '#ffffff',
              borderColor: isDark ? '#274835' : '#cde5d5',
            },
        { opacity: props.saveStatus === 'saving' ? 0.7 : 1 },
      ]}
    >
      {isDirty ? (
        <LinearGradient
          colors={isDark ? ['#34a862', '#1d6f3d'] : ['#3fae6d', '#247344']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={StyleSheet.absoluteFill}
          pointerEvents="none"
        />
      ) : null}
      <Save size={16} color={isDirty ? '#fff' : glowColor} />
      {!isCompact && (!isLandscape || width >= 720) && (
        <Text
          maxFontSizeMultiplier={1.3}
          style={[
            styles.saveText,
            { color: isDirty ? '#fff' : theme.tx },
          ]}
        >
          {props.saveStatus === 'saving' ? '…' : t('zoneEditor.toolbar.saveBtn')}
        </Text>
      )}
    </Pressable>
  );

  if (isLandscape) {
    return (
      <View style={styles.root}>
        <View style={styles.landscapeRow}>
          <Pressable
            accessibilityLabel={t('zoneEditor.toolbar.closeA11y')}
            hitSlop={8}
            onPress={props.onBack}
            style={[
              styles.iconBtnCompact,
              { backgroundColor: capsuleBg, borderColor: capsuleBorder },
            ]}
          >
            <X size={18} color={theme.tx} />
          </Pressable>

          <View style={styles.landscapeTitleWrap}>
            <View style={styles.titleNameRow}>
              <Sprout size={15} color={glowColor} style={styles.noShrink} />
              <Text
                numberOfLines={1}
                ellipsizeMode="tail"
                maxFontSizeMultiplier={1.2}
                style={[styles.titleCompact, { color: theme.tx }]}
              >
                {props.zoneName}
              </Text>
            </View>
            <View style={styles.subRow}>
              <Text
                numberOfLines={1}
                maxFontSizeMultiplier={1.15}
                style={[styles.badgeText, { color: theme.mu, flexShrink: 1 }]}
              >
                {props.dimensionsText ?? zoneTypeLabel(props.zoneType)}
              </Text>
              <View style={styles.statusIndicator}>
                {props.saveStatus === 'saving' ? (
                  <ActivityIndicator size={9} color="#2980b9" />
                ) : (
                  <View
                    style={[
                      styles.statusDot,
                      { backgroundColor: STATUS_COLOR[props.saveStatus] },
                    ]}
                  />
                )}
              </View>
            </View>
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.toolsScroll}
            contentContainerStyle={styles.actionsContentNarrow}
          >
            {toolsContent}
          </ScrollView>

          <View style={styles.landscapeRightActions}>
            {addPlantBtn}
            {saveBtn}
          </View>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.root}>
      {/* Верхній рядок: кругла кнопка «X», паросток + назва + бейдж розміру, пігулка «Зберегти» */}
      <View style={styles.topRow}>
        <Pressable
          accessibilityLabel={t('zoneEditor.toolbar.closeA11y')}
          hitSlop={8}
          onPress={props.onBack}
          style={[
            styles.iconBtn,
            { backgroundColor: capsuleBg, borderColor: capsuleBorder },
          ]}
        >
          <X size={20} color={theme.tx} />
        </Pressable>

        <View style={styles.titleWrap}>
          <View style={styles.titleNameRow}>
            <Sprout size={20} color={glowColor} style={styles.noShrink} />
            <Text
              numberOfLines={1}
              ellipsizeMode="tail"
              maxFontSizeMultiplier={1.3}
              style={[styles.title, { color: theme.tx }]}
            >
              {props.zoneName}
            </Text>
          </View>
          <View style={styles.subRow}>
            <View
              style={[
                styles.badge,
                {
                  backgroundColor: isDark ? 'rgba(16, 27, 21, 0.88)' : '#eaf5ee',
                  borderColor: isDark ? '#25382e' : '#d2e4d8',
                  flexShrink: 1,
                },
              ]}
            >
              <Text
                numberOfLines={1}
                maxFontSizeMultiplier={1.3}
                style={[styles.badgeText, { color: isDark ? '#d7e6dc' : theme.tx }]}
              >
                {props.dimensionsText
                  ? `${zoneTypeLabel(props.zoneType)} · ${props.dimensionsText}`
                  : zoneTypeLabel(props.zoneType)}
              </Text>
            </View>
            <View style={styles.statusIndicator}>
              {props.saveStatus === 'saving' ? (
                <ActivityIndicator size={10} color="#2980b9" />
              ) : (
                <View
                  style={[
                    styles.statusDot,
                    { backgroundColor: STATUS_COLOR[props.saveStatus] },
                  ]}
                />
              )}
              {props.saveStatus === 'error' ? (
                <Pressable
                  hitSlop={6}
                  onPress={props.onSave}
                  style={styles.retryChip}
                >
                  <RotateCcw size={10} color="#d64545" />
                  <Text maxFontSizeMultiplier={1.3} style={styles.retryText}>
                    {t('zoneEditor.retry')}
                  </Text>
                </Pressable>
              ) : null}
            </View>
          </View>
        </View>

        {saveBtn}
      </View>

      {/* Нижній рядок: плаваючі скляні капсули інструментів + закріплена кнопка «+ Рослина» */}
      <View style={styles.bottomRow}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.toolsScroll}
          contentContainerStyle={[
            styles.actionsContent,
            isNarrowToolbar && styles.actionsContentNarrow,
            isExtraCompact && styles.actionsContentExtraCompact,
          ]}
        >
          {toolsContent}
        </ScrollView>

        <View style={styles.addPlantDock}>
          {addPlantBtn}
        </View>
      </View>
    </View>
  );
}

function ToolBtn({
  icon,
  onPress,
  disabled,
  active,
  extraCompact,
  compact,
  label,
  isDark,
  glowColor,
}: {
  icon: React.ReactNode;
  onPress: () => void;
  disabled?: boolean;
  active?: boolean;
  extraCompact?: boolean;
  compact?: boolean;
  label: string;
  isDark?: boolean;
  glowColor?: string;
}) {
  return (
    <Pressable
      accessibilityLabel={label}
      disabled={disabled}
      onPress={onPress}
      style={[
        styles.toolBtn,
        extraCompact && styles.toolBtnExtraCompact,
        compact && styles.toolBtnCompact,
        active && [
          styles.toolBtnActiveInGroup,
          {
            backgroundColor: isDark ? 'rgba(56, 217, 120, 0.22)' : '#e2f6ea',
            borderColor: glowColor,
          },
        ],
      ]}
      hitSlop={4}
    >
      {icon}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: {
    backgroundColor: 'transparent',
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingTop: 8,
    paddingBottom: 6,
    gap: 10,
    minHeight: 54,
  },
  landscapeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 5,
    gap: 6,
    minHeight: 46,
  },
  iconBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  iconBtnCompact: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  titleWrap: {
    flex: 1,
    minWidth: 0,
    justifyContent: 'center',
    gap: 3,
  },
  titleNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minWidth: 0,
  },
  noShrink: {
    flexShrink: 0,
  },
  landscapeTitleWrap: {
    maxWidth: 150,
    minWidth: 72,
    justifyContent: 'center',
  },
  title: {
    fontSize: 18,
    fontWeight: '800',
    flexShrink: 1,
  },
  titleCompact: {
    fontSize: 14,
    fontWeight: '800',
    flexShrink: 1,
  },
  subRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  badge: {
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 9,
    paddingVertical: 2,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '600',
  },
  statusIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  retryChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 4,
    paddingVertical: 1,
  },
  retryText: {
    fontSize: 10,
    color: '#d64545',
    fontWeight: '700',
  },
  saveBtn: {
    minWidth: 44,
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 14,
    borderRadius: 16,
    borderWidth: 1,
    overflow: 'hidden',
    flexShrink: 0,
  },
  saveBtnCompact: {
    minWidth: 36,
    minHeight: 34,
    paddingHorizontal: 10,
    borderRadius: 12,
  },
  saveText: {
    fontSize: 13,
    fontWeight: '700',
  },
  bottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingTop: 4,
    paddingBottom: 6,
    gap: 6,
    minHeight: 44,
  },
  toolsScroll: {
    flex: 1,
    minWidth: 0,
  },
  actionsContent: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 0,
    paddingRight: 2,
    gap: 6,
  },
  actionsContentNarrow: {
    paddingLeft: 0,
    paddingRight: 2,
    gap: 6,
  },
  actionsContentExtraCompact: {
    gap: 5,
  },
  capsuleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 13,
    borderWidth: 1,
    paddingHorizontal: 3,
    gap: 2,
    height: 38,
  },
  capsuleGroupCompact: {
    height: 34,
    borderRadius: 11,
    paddingHorizontal: 2,
    gap: 1,
  },
  addPlantDock: {
    justifyContent: 'center',
    alignItems: 'center',
    flexShrink: 0,
  },
  landscapeRightActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  addPlantBtn: {
    height: 38,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingHorizontal: 12,
    borderRadius: 13,
    borderWidth: 1,
    overflow: 'hidden',
  },
  addPlantBtnExtraCompact: {
    paddingHorizontal: 10,
  },
  addPlantBtnCompact: {
    height: 34,
    paddingHorizontal: 10,
    borderRadius: 11,
  },
  addPlantText: {
    color: '#fff',
    fontSize: 12.5,
    fontWeight: '800',
  },
  toolBtn: {
    minWidth: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 9,
  },
  toolBtnExtraCompact: {
    minWidth: 28,
    height: 30,
    borderRadius: 8,
  },
  toolBtnCompact: {
    minWidth: 28,
    height: 28,
    borderRadius: 8,
  },
  toolBtnActiveInGroup: {
    borderWidth: 1.2,
  },
});

export const EditorToolbar = memo(EditorToolbarInner);
