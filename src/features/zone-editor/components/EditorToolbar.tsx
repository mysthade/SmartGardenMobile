import { memo } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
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
  Trash2,
  Undo2,
  X,
} from 'lucide-react-native';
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
  onDuplicate: () => void;
  onDelete: () => void;
  onOpenCatalog: () => void;
  onSave: () => void;
  theme: { bg: string; pn: string; tx: string; mu: string; bd: string; ac: string; danger: string };
};

const STATUS_COLOR: Record<SaveStatus, string> = {
  idle: '#2f8f57',
  dirty: '#dc9b2b',
  saving: '#2980b9',
  saved: '#2f8f57',
  error: '#d64545',
};

function EditorToolbarInner(props: Props) {
  const { t } = useI18n();
  const { width, isCompact } = useResponsiveLayout();
  const isLandscape = Boolean(props.isLandscape);
  const isNarrowToolbar = width < 420 || isLandscape;
  const { theme } = props;

  const toolsContent = (
    <>
      <ToolBtn
        label={t('zoneEditor.toolbar.undoA11y')}
        icon={<Undo2 size={isLandscape ? 17 : 19} color={props.canUndo ? theme.tx : theme.mu} />}
        disabled={!props.canUndo}
        onPress={props.onUndo}
        narrow={isNarrowToolbar}
        compact={isLandscape}
        theme={theme}
      />
      <ToolBtn
        label={t('zoneEditor.toolbar.redoA11y')}
        icon={<Redo2 size={isLandscape ? 17 : 19} color={props.canRedo ? theme.tx : theme.mu} />}
        disabled={!props.canRedo}
        onPress={props.onRedo}
        narrow={isNarrowToolbar}
        compact={isLandscape}
        theme={theme}
      />
      <View style={[styles.separator, isNarrowToolbar && styles.separatorNarrow, { backgroundColor: theme.bd }]} />
      <ToolBtn
        label={t('zoneEditor.toolbar.zoomOutA11y')}
        icon={<Minus size={isLandscape ? 17 : 19} color={theme.tx} />}
        onPress={props.onZoomOut}
        narrow={isNarrowToolbar}
        compact={isLandscape}
        theme={theme}
      />
      <ToolBtn
        label={t('zoneEditor.toolbar.zoomInA11y')}
        icon={<Plus size={isLandscape ? 17 : 19} color={theme.tx} />}
        onPress={props.onZoomIn}
        narrow={isNarrowToolbar}
        compact={isLandscape}
        theme={theme}
      />
      <ToolBtn
        label={t('zoneEditor.toolbar.fitA11y')}
        icon={<Maximize size={isLandscape ? 17 : 19} color={theme.tx} />}
        onPress={props.onFit}
        narrow={isNarrowToolbar}
        compact={isLandscape}
        theme={theme}
      />
      <View style={[styles.separator, isNarrowToolbar && styles.separatorNarrow, { backgroundColor: theme.bd }]} />
      <ToolBtn
        label={t('zoneEditor.toolbar.gridA11y')}
        icon={<Grid3x3 size={isLandscape ? 17 : 19} color={props.showGrid ? theme.ac : theme.mu} />}
        active={props.showGrid}
        onPress={props.onToggleGrid}
        narrow={isNarrowToolbar}
        compact={isLandscape}
        theme={theme}
      />
      <ToolBtn
        label={t('zoneEditor.toolbar.snapA11y')}
        icon={<Magnet size={isLandscape ? 17 : 19} color={props.snapToGrid ? theme.ac : theme.mu} />}
        active={props.snapToGrid}
        onPress={props.onToggleSnap}
        narrow={isNarrowToolbar}
        compact={isLandscape}
        theme={theme}
      />
      <View style={[styles.separator, isNarrowToolbar && styles.separatorNarrow, { backgroundColor: theme.bd }]} />
      <ToolBtn
        label={t('zoneEditor.toolbar.duplicateA11y')}
        icon={<Copy size={isLandscape ? 17 : 19} color={props.hasSelection ? theme.tx : theme.mu} />}
        disabled={!props.hasSelection}
        onPress={props.onDuplicate}
        narrow={isNarrowToolbar}
        compact={isLandscape}
        theme={theme}
      />
      <ToolBtn
        label={t('zoneEditor.toolbar.deleteA11y')}
        icon={<Trash2 size={isLandscape ? 17 : 19} color={props.hasSelection ? theme.danger : theme.mu} />}
        disabled={!props.hasSelection}
        onPress={props.onDelete}
        narrow={isNarrowToolbar}
        compact={isLandscape}
        theme={theme}
      />
    </>
  );

  const addPlantBtn = (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t('zoneEditor.openCatalogA11y')}
      onPress={props.onOpenCatalog}
      style={[
        styles.addPlantBtn,
        isLandscape && styles.addPlantBtnCompact,
        {
          backgroundColor: theme.ac,
          borderColor: props.catalogOpen ? theme.tx : theme.ac,
          opacity: props.catalogOpen ? 0.92 : 1,
        },
      ]}
    >
      <Plus size={16} color="#fff" />
      <Text maxFontSizeMultiplier={1.2} style={styles.addPlantText} numberOfLines={1}>
        {t('zoneEditor.plantBtn')}
      </Text>
    </Pressable>
  );

  const saveBtn = (
    <Pressable
      accessibilityLabel={t('zoneEditor.toolbar.saveA11y')}
      disabled={props.saveStatus === 'saving'}
      onPress={props.onSave}
      style={[
        styles.saveBtn,
        isLandscape && styles.saveBtnCompact,
        {
          backgroundColor: props.saveStatus === 'dirty' ? theme.ac : theme.bd,
          opacity: props.saveStatus === 'saving' ? 0.7 : 1,
        },
      ]}
    >
      <Save size={16} color={props.saveStatus === 'dirty' ? '#fff' : theme.tx} />
      {!isCompact && (!isLandscape || width >= 720) && (
        <Text
          maxFontSizeMultiplier={1.3}
          style={[
            styles.saveText,
            { color: props.saveStatus === 'dirty' ? '#fff' : theme.tx },
          ]}
        >
          {props.saveStatus === 'saving' ? '…' : t('zoneEditor.toolbar.saveBtn')}
        </Text>
      )}
    </Pressable>
  );

  if (isLandscape) {
    return (
      <View style={[styles.root, { backgroundColor: theme.pn, borderColor: theme.bd }]}>
        <View style={styles.landscapeRow}>
          <Pressable
            accessibilityLabel={t('zoneEditor.toolbar.closeA11y')}
            hitSlop={8}
            onPress={props.onBack}
            style={styles.iconBtnCompact}
          >
            <X size={20} color={theme.tx} />
          </Pressable>

          <View style={styles.landscapeTitleWrap}>
            <Text
              numberOfLines={1}
              ellipsizeMode="tail"
              maxFontSizeMultiplier={1.2}
              style={[styles.titleCompact, { color: theme.tx }]}
            >
              {props.zoneName}
            </Text>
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

          <View style={[styles.separator, styles.separatorNarrow, { backgroundColor: theme.bd }]} />

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.toolsScroll}
            contentContainerStyle={styles.actionsContentNarrow}
          >
            {toolsContent}
          </ScrollView>

          <View style={[styles.separator, styles.separatorNarrow, { backgroundColor: theme.bd }]} />

          <View style={styles.landscapeRightActions}>
            {addPlantBtn}
            {saveBtn}
          </View>
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.root, { backgroundColor: theme.pn, borderColor: theme.bd }]}>
      {/* Верхній рядок: Закрити, назва + бейдж типу, компактна крапка статусу, «Зберегти» */}
      <View style={styles.topRow}>
        <Pressable
          accessibilityLabel={t('zoneEditor.toolbar.closeA11y')}
          hitSlop={8}
          onPress={props.onBack}
          style={styles.iconBtn}
        >
          <X size={22} color={theme.tx} />
        </Pressable>

        <View style={styles.titleWrap}>
          <Text
            numberOfLines={1}
            ellipsizeMode="tail"
            maxFontSizeMultiplier={1.3}
            style={[styles.title, { color: theme.tx }]}
          >
            {props.zoneName}
          </Text>
          <View style={styles.subRow}>
            <View style={[styles.badge, { backgroundColor: theme.bd, flexShrink: 1 }]}>
              <Text numberOfLines={1} maxFontSizeMultiplier={1.3} style={[styles.badgeText, { color: theme.tx }]}>
                {props.dimensionsText
                  ? `${zoneTypeLabel(props.zoneType)} · ${props.dimensionsText}`
                  : zoneTypeLabel(props.zoneType)}
              </Text>
            </View>
            {/* Компактна крапка статусу замість довгого тексту */}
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

      {/* Нижній рядок: горизонтальний скрол інструментів + закріплена кнопка «+ Рослина» */}
      <View style={[styles.bottomRow, { borderTopColor: theme.bd }]}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.toolsScroll}
          contentContainerStyle={[
            styles.actionsContent,
            isNarrowToolbar && styles.actionsContentNarrow,
          ]}
        >
          {toolsContent}
        </ScrollView>

        <View style={[styles.addPlantDock, { borderLeftColor: theme.bd }]}>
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
  narrow,
  compact,
  label,
  theme,
}: {
  icon: React.ReactNode;
  onPress: () => void;
  disabled?: boolean;
  active?: boolean;
  narrow?: boolean;
  compact?: boolean;
  label: string;
  theme: { bd: string; ac: string };
}) {
  return (
    <Pressable
      accessibilityLabel={label}
      disabled={disabled}
      onPress={onPress}
      style={[
        styles.toolBtn,
        narrow && styles.toolBtnNarrow,
        compact && styles.toolBtnCompact,
        active && [styles.toolBtnActive, { borderColor: theme.ac }],
      ]}
      hitSlop={4}
    >
      {icon}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: {
    borderBottomWidth: 1,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 6,
    gap: 8,
    minHeight: 52,
  },
  landscapeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 6,
    paddingVertical: 4,
    gap: 4,
    minHeight: 46,
  },
  iconBtn: {
    minWidth: 44,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconBtnCompact: {
    minWidth: 36,
    minHeight: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleWrap: {
    flex: 1,
    minWidth: 0,
    justifyContent: 'center',
  },
  landscapeTitleWrap: {
    maxWidth: 150,
    minWidth: 72,
    justifyContent: 'center',
  },
  title: {
    fontSize: 16,
    fontWeight: '800',
  },
  titleCompact: {
    fontSize: 14,
    fontWeight: '800',
  },
  subRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 1,
  },
  badge: {
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 1,
  },
  badgeText: {
    fontSize: 10,
    fontWeight: '700',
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
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 12,
    borderRadius: 12,
  },
  saveBtnCompact: {
    minWidth: 36,
    minHeight: 36,
    paddingHorizontal: 10,
    borderRadius: 10,
  },
  saveText: {
    fontSize: 13,
    fontWeight: '700',
  },
  bottomRow: {
    borderTopWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 48,
  },
  toolsScroll: {
    flex: 1,
    minWidth: 0,
  },
  actionsContent: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    gap: 4,
  },
  actionsContentNarrow: {
    paddingHorizontal: 4,
    gap: 2,
  },
  addPlantDock: {
    borderLeftWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 5,
    justifyContent: 'center',
    alignItems: 'center',
  },
  landscapeRightActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  addPlantBtn: {
    minHeight: 36,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingHorizontal: 11,
    borderRadius: 10,
    borderWidth: 1,
  },
  addPlantBtnCompact: {
    minHeight: 34,
    paddingHorizontal: 9,
  },
  addPlantText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '800',
  },
  toolBtn: {
    minWidth: 44,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 10,
  },
  toolBtnNarrow: {
    minWidth: 36,
    minHeight: 38,
  },
  toolBtnCompact: {
    minWidth: 34,
    minHeight: 34,
    borderRadius: 8,
  },
  toolBtnActive: {
    borderWidth: 1,
  },
  separator: {
    width: 1,
    height: 20,
    marginHorizontal: 4,
  },
  separatorNarrow: {
    marginHorizontal: 2,
  },
});

export const EditorToolbar = memo(EditorToolbarInner);
