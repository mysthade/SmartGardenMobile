import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { ENTITY_LIMITS } from '@smart-garden/validation';
import { useQuery } from '@tanstack/react-query';
import { Plus, Search, X } from 'lucide-react-native';
import { api } from '@/src/lib/api';
import { ModalKeyboardView } from '@/src/components/ModalKeyboardView';
import { CATEGORY_EMOJI, plantCategoryLabel } from '@/src/lib/zone-labels';
import { useModalSafePadding, useResponsiveLayout } from '@/src/hooks/use-responsive';
import { useI18n } from '@/src/i18n';
import { useZoneEditorStore } from '../store';

export type CatalogTheme = {
  pn: string;
  bg: string;
  tx: string;
  mu: string;
  bd: string;
  ac: string;
  danger: string;
};

const FILTERS = ['ALL', 'VEGETABLE', 'TREE', 'FLOWER', 'SHRUB', 'BERRY', 'HERB', 'OTHER'] as const;

type Props = {
  open: boolean;
  onClose: () => void;
  onCreateCustom: () => void;
  theme: CatalogTheme;
  centerMeters: { x: number; y: number };
  asSidePanel?: boolean;
};

export function PlantCatalogSheet({
  open,
  onClose,
  onCreateCustom,
  theme,
  centerMeters,
  asSidePanel = false,
}: Props) {
  const { t } = useI18n();
  const { width, modalSheetStyle } = useResponsiveLayout();
  const { bottomPadding, topPadding } = useModalSafePadding();
  const sidePanelWidth = Math.min(270, Math.max(210, Math.round(width * 0.34)));
  const catalog = useZoneEditorStore((s) => s.catalog);
  const setCatalog = useZoneEditorStore((s) => s.setCatalog);
  const add = useZoneEditorStore((s) => s.addPlantFromType);

  const [localQ, setLocalQ] = useState(catalog.q);

  useEffect(() => {
    setLocalQ(catalog.q);
  }, [catalog.q]);

  useEffect(() => {
    const handler = setTimeout(() => {
      if (localQ !== catalog.q) {
        setCatalog({ q: localQ });
      }
    }, 200);
    return () => clearTimeout(handler);
  }, [localQ, catalog.q, setCatalog]);

  const query = useQuery({
    queryKey: ['plant-types', 'editor', catalog.category, catalog.q],
    queryFn: () =>
      api.listPlantTypes({
        q: catalog.q || undefined,
        category: catalog.category === 'ALL' ? undefined : catalog.category,
        limit: 50,
      }),
    staleTime: 15 * 60_000,
    gcTime: 60 * 60_000,
    enabled: open,
  });

  const items = useMemo(() => query.data?.data ?? [], [query.data]);
  const shown = useMemo(
    () => (catalog.tab === 'mine' ? items.filter((t) => t.ownerId) : items),
    [catalog.tab, items],
  );
  const total = query.data?.meta.total ?? shown.length;

  const onAdd = useCallback(
    (type: { id: string }) => {
      const full = items.find((t) => t.id === type.id);
      if (!full) {
        return;
      }
      const ok = add(full, centerMeters);
      if (!ok) {
        Alert.alert(
          t('zoneEditor.maxPlantsTitle'),
          t('zoneEditor.maxPlantsMsg', { max: ENTITY_LIMITS.maxPlantsPerZone }),
        );
        return;
      }
      if (!asSidePanel) {
        onClose();
      }
    },
    [items, add, centerMeters, asSidePanel, onClose, t],
  );

  const content = (
    <View
      style={[
        asSidePanel
          ? [styles.sidePanel, { width: sidePanelWidth }]
          : [styles.sheet, modalSheetStyle, { paddingBottom: bottomPadding }],
        { backgroundColor: theme.pn, borderColor: theme.bd },
      ]}
    >
      <View style={styles.header}>
        <Text maxFontSizeMultiplier={1.3} style={[styles.title, { color: theme.tx }]}>
          {t('zoneEditor.catalog.title')}
        </Text>
        <Pressable hitSlop={12} onPress={onClose} style={styles.closeBtn}>
          <X size={20} color={theme.mu} />
        </Pressable>
      </View>

      <View style={[styles.searchRow, { borderColor: theme.bd, backgroundColor: theme.bg }]}>
        <Search size={16} color={theme.mu} />
        <TextInput
          style={[styles.searchInput, { color: theme.tx }]}
          placeholder={t('zoneEditor.catalog.searchPlaceholder')}
          placeholderTextColor={theme.mu}
          value={localQ}
          onChangeText={setLocalQ}
          maxFontSizeMultiplier={1.3}
        />
      </View>

      <View style={styles.tabs}>
        {(['catalog', 'mine'] as const).map((tab) => (
          <Pressable
            key={tab}
            onPress={() => setCatalog({ tab })}
            style={[
              styles.tab,
              {
                backgroundColor: catalog.tab === tab ? theme.ac : theme.bg,
                borderColor: theme.bd,
              },
            ]}
          >
            <Text
              maxFontSizeMultiplier={1.3}
              style={[styles.tabText, { color: catalog.tab === tab ? '#fff' : theme.tx }]}
            >
              {tab === 'catalog'
                ? t('zoneEditor.catalog.tabCatalog')
                : t('zoneEditor.catalog.tabMine')}
            </Text>
          </Pressable>
        ))}
        <Text maxFontSizeMultiplier={1.3} style={[styles.count, { color: theme.mu }]}>
          {t('zoneEditor.catalog.typesCount', { count: total })}
        </Text>
      </View>

      <FlatList
        horizontal
        showsHorizontalScrollIndicator={false}
        data={FILTERS}
        keyExtractor={(c) => c}
        contentContainerStyle={styles.filters}
        renderItem={({ item }) => (
          <Pressable
            onPress={() => setCatalog({ category: item })}
            style={[
              styles.chip,
              {
                backgroundColor: catalog.category === item ? theme.ac : theme.bg,
                borderColor: theme.bd,
              },
            ]}
          >
            <Text
              maxFontSizeMultiplier={1.3}
              style={[styles.chipText, { color: catalog.category === item ? '#fff' : theme.tx }]}
            >
              {item === 'ALL' ? t('zoneEditor.catalog.filterAll') : plantCategoryLabel(item)}
            </Text>
          </Pressable>
        )}
      />

      <CatalogBody
        shown={shown}
        loading={query.isLoading}
        error={query.isError}
        onAdd={onAdd}
        theme={theme}
      />

      <Pressable
        onPress={onCreateCustom}
        style={[styles.createBtn, { borderColor: theme.bd, backgroundColor: theme.bg }]}
      >
        <Text maxFontSizeMultiplier={1.3} style={[styles.createText, { color: theme.ac }]}>
          {t('zoneEditor.catalog.createCustomBtn')}
        </Text>
      </Pressable>
    </View>
  );

  if (asSidePanel) {
    if (!open) {
      return null;
    }
    return content;
  }

  return (
    <Modal visible={open} transparent animationType="slide" onRequestClose={onClose}>
      <ModalKeyboardView>
        <View style={[styles.overlay, { paddingTop: topPadding }]}>
          <Pressable style={styles.backdrop} onPress={onClose} />
          {content}
        </View>
      </ModalKeyboardView>
    </Modal>
  );
}

function CatalogBody({
  shown,
  loading,
  error,
  onAdd,
  theme,
}: {
  shown: { id: string; name: string; category: string }[];
  loading: boolean;
  error: boolean;
  onAdd: (t: { id: string; name: string; category: string }) => void;
  theme: { bd: string; bg: string; tx: string; mu: string; ac: string };
}) {
  const { t } = useI18n();
  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={theme.ac} />
      </View>
    );
  }
  if (error) {
    return (
      <View style={styles.center}>
        <Text maxFontSizeMultiplier={1.3} style={[styles.muted, { color: theme.mu }]}>
          {t('zoneEditor.catalog.loadErr')}
        </Text>
      </View>
    );
  }
  return (
    <FlatList
      data={shown}
      keyExtractor={(item) => item.id}
      showsVerticalScrollIndicator={false}
      removeClippedSubviews={true}
      initialNumToRender={12}
      maxToRenderPerBatch={10}
      windowSize={5}
      contentContainerStyle={{ paddingBottom: 12 }}
      renderItem={({ item }) => (
        <View style={[styles.row, { borderColor: theme.bd, backgroundColor: theme.bg }]}>
          <Text style={styles.icon}>{CATEGORY_EMOJI[item.category] ?? '🌱'}</Text>
          <View style={styles.rowInfo}>
            <Text
              numberOfLines={1}
              ellipsizeMode="tail"
              maxFontSizeMultiplier={1.3}
              style={[styles.rowName, { color: theme.tx }]}
            >
              {item.name}
            </Text>
            <Text maxFontSizeMultiplier={1.3} style={[styles.rowCat, { color: theme.mu }]}>
              {plantCategoryLabel(item.category)}
            </Text>
          </View>
          <Pressable
            accessibilityLabel={t('zoneEditor.catalog.addA11y', { name: item.name })}
            onPress={() => onAdd(item)}
            style={[styles.addBtn, { backgroundColor: theme.ac }]}
            hitSlop={6}
          >
            <Plus size={18} color="#fff" />
          </Pressable>
        </View>
      )}
    />
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'flex-end' },
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(0,0,0,0.5)' },
  sheet: {
    maxHeight: '85%',
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    borderWidth: 1,
    padding: 16,
  },
  sidePanel: {
    width: 280,
    borderRightWidth: 1,
    padding: 14,
    height: '100%',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  title: { fontSize: 17, fontWeight: '800' },
  closeBtn: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginBottom: 10,
  },
  searchInput: { flex: 1, fontSize: 14, padding: 0 },
  tabs: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8, marginBottom: 8 },
  tab: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 6 },
  tabText: { fontSize: 13, fontWeight: '700' },
  count: { fontSize: 12, marginLeft: 'auto' },
  filters: { gap: 8, paddingVertical: 4 },
  chip: { borderWidth: 1, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 6 },
  chipText: { fontSize: 12, fontWeight: '600' },
  center: { alignItems: 'center', paddingVertical: 32 },
  muted: { fontSize: 13 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    borderRadius: 14,
    padding: 10,
    marginBottom: 8,
  },
  icon: { fontSize: 22, flexShrink: 0 },
  rowInfo: { flex: 1, minWidth: 0 },
  rowName: { fontSize: 14, fontWeight: '700' },
  rowCat: { fontSize: 12, marginTop: 2 },
  addBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  createBtn: {
    borderWidth: 1,
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
    marginTop: 4,
  },
  createText: { fontSize: 14, fontWeight: '700' },
});
