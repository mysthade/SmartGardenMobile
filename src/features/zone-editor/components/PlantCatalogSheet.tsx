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
import { computeZoneCapacity } from '@smart-garden/validation';
import { useQuery } from '@tanstack/react-query';
import { LinearGradient } from 'expo-linear-gradient';
import { Plus, Search, X } from 'lucide-react-native';
import { fetchAllPlantTypes } from '@/src/lib/plant-types-query';
import type { PlantTypeDto } from '@smart-garden/types';
import { ModalKeyboardView } from '@/src/components/ModalKeyboardView';
import { PlantPhotoAvatar } from '@/src/components/ui/PlantPhotoAvatar';
import { plantCategoryLabel } from '@/src/lib/zone-labels';
import { useModalSafePadding, useResponsiveLayout } from '@/src/hooks/use-responsive';
import { useI18n } from '@/src/i18n';
import { useZoneEditorStore } from '../store';

export type CatalogTheme = {
  name?: string;
  glow?: string;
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
  effectiveLimit?: number;
  onSelectType?: (type: PlantTypeDto) => void;
  titleOverride?: string;
};

export function PlantCatalogSheet({
  open,
  onClose,
  onCreateCustom,
  theme,
  centerMeters,
  asSidePanel = false,
  effectiveLimit,
  onSelectType,
  titleOverride,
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
      fetchAllPlantTypes({
        q: catalog.q || undefined,
        category: catalog.category === 'ALL' ? undefined : catalog.category,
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
      if (onSelectType) {
        onSelectType(full);
        onClose();
        return;
      }
      const ok = add(full, centerMeters);
      if (!ok) {
        const reason = useZoneEditorStore.getState().lastBlockReason;
        if (reason === 'full') {
          Alert.alert(t('zoneEditor.bedFullTitle'), t('zoneEditor.bedFullMsg'));
        } else {
          const st = useZoneEditorStore.getState();
          const max =
            effectiveLimit ??
            computeZoneCapacity({
              widthM: st.zone.widthM,
              heightM: st.zone.heightM,
              cellSizeM: st.gridStepM,
              zoneType: st.zoneType,
              settings: st.settings,
            });
          Alert.alert(t('zoneEditor.maxPlantsTitle'), t('zoneEditor.maxPlantsMsg', { max }));
        }
        return;
      }
      if (!asSidePanel) {
        onClose();
      }
    },
    [items, add, centerMeters, asSidePanel, onClose, onSelectType, effectiveLimit, t],
  );

  const isDark = theme.name === 'dark';
  const glowColor = theme.glow ?? theme.ac;

  const content = (
    <View
      style={[
        asSidePanel
          ? [styles.sidePanel, { width: sidePanelWidth }]
          : [styles.sheet, modalSheetStyle, { paddingBottom: bottomPadding }],
        {
          borderColor: isDark ? '#243c2e' : theme.bd,
          backgroundColor: isDark ? '#0e1712' : theme.pn,
        },
      ]}
    >
      <LinearGradient
        colors={isDark ? ['#14241c', '#0b120e'] : ['#ffffff', '#f5faf7']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
      />
      <View style={styles.header}>
        <Text maxFontSizeMultiplier={1.3} style={[styles.title, { color: theme.tx }]}>
          {titleOverride ?? t('zoneEditor.catalog.title')}
        </Text>
        <Pressable
          hitSlop={12}
          onPress={onClose}
          style={[
            styles.closeBtn,
            { backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.04)' },
          ]}
        >
          <X size={20} color={theme.mu} />
        </Pressable>
      </View>

      <View
        style={[
          styles.searchRow,
          {
            borderColor: isDark ? '#243a2e' : theme.bd,
            backgroundColor: isDark ? 'rgba(8, 15, 11, 0.72)' : theme.bg,
          },
        ]}
      >
        <Search size={16} color={isDark ? glowColor : theme.mu} />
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
        {(['catalog', 'mine'] as const).map((tab) => {
          const active = catalog.tab === tab;
          return (
            <Pressable
              key={tab}
              onPress={() => setCatalog({ tab })}
              style={[
                styles.tab,
                active
                  ? { borderColor: isDark ? 'rgba(126,248,176,0.5)' : '#2f8f57' }
                  : {
                      backgroundColor: isDark ? '#0e1712' : theme.bg,
                      borderColor: isDark ? '#24362c' : theme.bd,
                    },
              ]}
            >
              {active ? (
                <LinearGradient
                  colors={isDark ? ['#34a862', '#1d6f3d'] : ['#3fae6d', '#247344']}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={StyleSheet.absoluteFill}
                  pointerEvents="none"
                />
              ) : null}
              <Text
                maxFontSizeMultiplier={1.3}
                style={[styles.tabText, { color: active ? '#fff' : theme.tx }]}
              >
                {tab === 'catalog'
                  ? t('zoneEditor.catalog.tabCatalog')
                  : t('zoneEditor.catalog.tabMine')}
              </Text>
            </Pressable>
          );
        })}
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
        renderItem={({ item }) => {
          const active = catalog.category === item;
          return (
            <Pressable
              onPress={() => setCatalog({ category: item })}
              style={[
                styles.chip,
                active
                  ? {
                      borderColor: isDark ? 'rgba(126,248,176,0.52)' : '#2f8f57',
                      backgroundColor: isDark ? '#1a472d' : theme.ac,
                    }
                  : {
                      backgroundColor: isDark ? '#0e1712' : theme.bg,
                      borderColor: isDark ? '#24362c' : theme.bd,
                    },
              ]}
            >
              <Text
                maxFontSizeMultiplier={1.3}
                style={[styles.chipText, { color: active ? (isDark ? '#8af2b2' : '#fff') : theme.tx }]}
              >
                {item === 'ALL' ? t('zoneEditor.catalog.filterAll') : plantCategoryLabel(item)}
              </Text>
            </Pressable>
          );
        }}
      />

      <CatalogBody
        shown={shown}
        loading={query.isLoading}
        error={query.isError}
        onAdd={onAdd}
        theme={theme}
        isDark={isDark}
        glowColor={glowColor}
      />

      <Pressable
        onPress={onCreateCustom}
        style={[
          styles.createBtn,
          {
            borderColor: isDark ? 'rgba(78,232,138,0.45)' : theme.bd,
            backgroundColor: isDark ? 'rgba(16, 36, 24, 0.85)' : theme.bg,
          },
        ]}
      >
        <Text maxFontSizeMultiplier={1.3} style={[styles.createText, { color: glowColor }]}>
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
  isDark,
  glowColor,
}: {
  shown: { id: string; name: string; scientificName?: string | null; category: string }[];
  loading: boolean;
  error: boolean;
  onAdd: (t: { id: string; name: string; category: string }) => void;
  theme: { bd: string; bg: string; tx: string; mu: string; ac: string };
  isDark: boolean;
  glowColor: string;
}) {
  const { t } = useI18n();
  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={glowColor} />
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
      contentContainerStyle={{ paddingBottom: 12, paddingTop: 6 }}
      renderItem={({ item }) => (
        <View
          style={[
            styles.row,
            {
              borderColor: isDark ? '#203529' : theme.bd,
              backgroundColor: isDark ? 'rgba(11, 20, 15, 0.85)' : theme.bg,
            },
          ]}
        >
          <PlantPhotoAvatar
            name={item.name}
            scientificName={item.scientificName}
            category={item.category}
            size={44}
            rounded="circle"
            isDark={isDark}
          />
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
              {item.scientificName ? ` · ${item.scientificName}` : ''}
            </Text>
          </View>
          <Pressable
            accessibilityLabel={t('zoneEditor.catalog.addA11y', { name: item.name })}
            onPress={() => onAdd(item)}
            style={[
              styles.addBtn,
              {
                borderColor: isDark ? 'rgba(126,248,176,0.52)' : '#2f8f57',
              },
            ]}
            hitSlop={6}
          >
            <LinearGradient
              colors={isDark ? ['#38c16f', '#1f7b44'] : ['#3fae6d', '#247344']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={StyleSheet.absoluteFill}
              pointerEvents="none"
            />
            <Plus size={18} color="#fff" strokeWidth={2.5} />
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
    maxHeight: '86%',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderWidth: 1,
    padding: 16,
    overflow: 'hidden',
  },
  sidePanel: {
    width: 280,
    borderRightWidth: 1,
    padding: 14,
    height: '100%',
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  title: { fontSize: 17, fontWeight: '800' },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 9,
    marginBottom: 10,
  },
  searchInput: { flex: 1, fontSize: 14, padding: 0 },
  tabs: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8, marginBottom: 8 },
  tab: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 6,
    overflow: 'hidden',
  },
  tabText: { fontSize: 13, fontWeight: '700' },
  count: { fontSize: 12, marginLeft: 'auto' },
  filters: { gap: 8, paddingVertical: 4 },
  chip: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 13, paddingVertical: 6 },
  chipText: { fontSize: 12, fontWeight: '600' },
  center: { alignItems: 'center', paddingVertical: 32 },
  muted: { fontSize: 13 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    borderRadius: 16,
    padding: 10,
    marginBottom: 8,
  },
  rowInfo: { flex: 1, minWidth: 0 },
  rowName: { fontSize: 14, fontWeight: '700' },
  rowCat: { fontSize: 11, marginTop: 2 },
  addBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  createBtn: {
    borderWidth: 1,
    borderRadius: 999,
    paddingVertical: 12,
    alignItems: 'center',
    marginTop: 6,
  },
  createText: { fontSize: 14, fontWeight: '700' },
});
