import { memo, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import {
  ChevronDown,
  ChevronUp,
  Info,
  Maximize2,
  Plus,
  Search,
  Sprout,
  Trash2,
  Wheat,
  X,
} from 'lucide-react-native';
import type { PlantDto, ZoneDto } from '@smart-garden/types';
import { ZoneMiniMap } from '@/src/features/zone-editor/components/ZoneMiniMap';
import { GlassCard } from '@/src/components/ui/BotanicalChrome';
import { PlantPhotoAvatar } from '@/src/components/ui/PlantPhotoAvatar';
import { useI18n } from '../../../i18n';
import {
  getPlantCropKey,
  getZoneTypeLabel,
  sortPlantsNaturally,
  summarizeZonePlants,
} from '../lib/gardens-helpers';
import { PlantRow } from './PlantRow';

const INITIAL_VISIBLE_PLANTS = 4;
const EXPAND_STEP = 12;
const SEARCH_THRESHOLD = 6;

type Theme = {
  name: string;
  pn: string;
  bd: string;
  ac: string;
  glow?: string;
  ac3?: string;
  warnBg?: string;
  warnText?: string;
  tx: string;
  mu: string;
};

type ZoneCardProps = {
  zone: ZoneDto;
  plants: PlantDto[];
  expanded: boolean;
  highlightedPlantId: string | null;
  theme: Theme;
  onToggleExpand: () => void;
  onLongPress: () => void;
  onAddPlant: () => void;
  onOpenEditor: () => void;
  onDeleteZone: () => void;
  onToggleHighlightPlant: (plantId: string) => void;
  onCarePlant: (plant: { id: string; name: string }) => void;
  onHarvestPlant: (plant: { id: string; name: string }) => void;
  onDeletePlant: (plantId: string, plantName: string) => void;
  onRenamePlant?: (plant: { id: string; name: string; version: number }) => void;
  onQuickHarvestZone?: () => void;
};

function ZoneCardInner({
  zone,
  plants,
  expanded,
  highlightedPlantId,
  theme,
  onToggleExpand,
  onLongPress,
  onAddPlant,
  onOpenEditor,
  onDeleteZone,
  onToggleHighlightPlant,
  onCarePlant,
  onHarvestPlant,
  onDeletePlant,
  onRenamePlant,
  onQuickHarvestZone,
}: ZoneCardProps) {
  const { t } = useI18n();
  const isDark = theme.name === 'dark';
  const glowColor = theme.glow ?? theme.ac;
  const [contentWidth, setContentWidth] = useState(0);
  const [selectedCropKey, setSelectedCropKey] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [visibleCount, setVisibleCount] = useState(INITIAL_VISIBLE_PLANTS);

  const hasHarvestable = plants.some((p) => p.status === 'HARVESTING' || p.status === 'FRUITING');
  const sortedPlants = useMemo(() => sortPlantsNaturally(plants), [plants]);
  const cropSummaries = useMemo(() => summarizeZonePlants(sortedPlants), [sortedPlants]);

  const activeCropKey = useMemo(() => {
    if (!selectedCropKey) return null;
    return cropSummaries.some((g) => g.key === selectedCropKey) ? selectedCropKey : null;
  }, [cropSummaries, selectedCropKey]);

  const filteredPlants = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return sortedPlants.filter((plant) => {
      if (activeCropKey && getPlantCropKey(plant).toLowerCase() !== activeCropKey) {
        return false;
      }
      if (!q) return true;
      return (
        plant.name.toLowerCase().includes(q) ||
        Boolean(plant.variety && plant.variety.toLowerCase().includes(q))
      );
    });
  }, [sortedPlants, activeCropKey, searchQuery]);

  const effectiveVisibleCount = useMemo(() => {
    if (!highlightedPlantId) return visibleCount;
    const idx = filteredPlants.findIndex((p) => p.id === highlightedPlantId);
    return idx >= visibleCount ? idx + 1 : visibleCount;
  }, [filteredPlants, highlightedPlantId, visibleCount]);

  const visiblePlants = useMemo(
    () => filteredPlants.slice(0, effectiveVisibleCount),
    [filteredPlants, effectiveVisibleCount],
  );
  const remainingCount = Math.max(0, filteredPlants.length - visiblePlants.length);

  const dimsText =
    zone.width && zone.height
      ? `${Number(zone.width)}×${Number(zone.height)} ${t('zoneEditor.detail.unitM')}`
      : null;
  const displayArea = zone.area
    ? String(Number(zone.area))
    : zone.width && zone.height
      ? String(Math.round(Number(zone.width) * Number(zone.height) * 100) / 100)
      : null;

  return (
    <GlassCard
      variant="neutral"
      botanicalDecor="wave"
      borderRadius={22}
      style={styles.zoneBlock}
    >
      {/* Zone Header Bar */}
      <View style={styles.zoneHeaderBar}>
        <View style={styles.zoneHeaderTop}>
          <Pressable
            style={styles.zoneHeaderLeft}
            onPress={onToggleExpand}
            onLongPress={onLongPress}
          >
            <View
              style={[
                styles.zoneIconWrap,
                {
                  backgroundColor: isDark ? '#0f2217' : '#e8f6ed',
                  borderColor: isDark ? '#214732' : '#cbe4d4',
                },
              ]}
            >
              <Sprout size={24} color={glowColor} />
            </View>
            <View style={styles.zoneInfo}>
              <View style={styles.zoneTitleRow}>
                <Text style={[styles.zoneName, { color: theme.tx }]} numberOfLines={2}>
                  {zone.name}
                </Text>
                {hasHarvestable ? (
                  <View
                    style={[
                      styles.harvestableBadge,
                      { backgroundColor: theme.warnBg ?? (isDark ? '#332814' : '#fdebd0') },
                    ]}
                  >
                    <Text
                      style={[
                        styles.harvestableText,
                        { color: theme.warnText ?? (isDark ? '#fcd34d' : '#D35400') },
                      ]}
                    >
                      {t('gardens.zone.harvestable')}
                    </Text>
                  </View>
                ) : null}
              </View>
              <Text style={[styles.zoneMeta, { color: theme.mu }]} numberOfLines={2}>
                {t('gardens.zone.metaType', { type: getZoneTypeLabel(zone.type) })}
                {dimsText ? ` • ${dimsText}` : ''}
                {displayArea ? ` • ${displayArea} ${t('units.sqM')}` : ''}
                {t('gardens.zone.metaPlants', { count: plants.length })}
              </Text>
            </View>
          </Pressable>

          <View style={styles.zoneIconActions}>
            <Pressable
              hitSlop={8}
              style={styles.actionIconBtn}
              accessibilityLabel={t('gardens.zone.openEditorA11y')}
              onPress={onOpenEditor}
            >
              <Maximize2 size={18} color={glowColor} />
            </Pressable>

            <Pressable
              hitSlop={8}
              style={styles.deleteZoneBtn}
              onPress={onDeleteZone}
            >
              <Trash2 size={18} color="#e05252" />
            </Pressable>

            <Pressable
              hitSlop={8}
              style={styles.toggleChevronBtn}
              onPress={onToggleExpand}
            >
              {expanded ? (
                <ChevronUp size={20} color={theme.tx} />
              ) : (
                <ChevronDown size={20} color={theme.tx} />
              )}
            </Pressable>
          </View>
        </View>

        <View style={styles.zoneActionRow}>
          <Pressable
            style={[
              styles.plantInZoneBtn,
              { borderColor: isDark ? 'rgba(126,248,176,0.45)' : '#2f8f57' },
            ]}
            onPress={onAddPlant}
          >
            <LinearGradient
              colors={isDark ? ['#329f5d', '#1c693b'] : ['#3fae6d', '#247344']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={StyleSheet.absoluteFill}
              pointerEvents="none"
            />
            <Plus size={15} color="#fff" strokeWidth={2.5} />
            <Text style={styles.plantInZoneText}>{t('gardens.zone.plantBtn')}</Text>
          </Pressable>

          {onQuickHarvestZone && plants.length > 0 ? (
            <Pressable
              style={styles.harvestInZoneBtn}
              onPress={onQuickHarvestZone}
              accessibilityRole="button"
              accessibilityLabel={t('gardens.zone.harvestA11y', { name: zone.name })}
            >
              <LinearGradient
                colors={['#d97706', '#b45309']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={StyleSheet.absoluteFill}
                pointerEvents="none"
              />
              <Wheat size={14} color="#fff" />
              <Text style={styles.harvestInZoneText}>{t('gardens.zone.harvestBtn')}</Text>
            </Pressable>
          ) : null}
        </View>
      </View>

      {/* Plants in this Zone */}
      {expanded ? (
        <View
          style={styles.plantsContainer}
          onLayout={(e) => {
            const next = e.nativeEvent.layout.width - 28;
            setContentWidth((prev) => (Math.abs(prev - next) < 1 ? prev : next));
          }}
        >
          {contentWidth > 0 ? (
            <ZoneMiniMap
              zoneId={zone.id}
              availableWidth={contentWidth}
              highlightedId={highlightedPlantId}
              onPress={onOpenEditor}
              theme={theme}
            />
          ) : null}

          {plants.length === 0 ? (
            <View style={styles.noPlantsWrap}>
              <View style={styles.noPlantsInfoRow}>
                <Info size={15} color={theme.mu} />
                <Text style={[styles.noPlantsText, { color: theme.mu }]}>
                  {t('gardens.zone.noPlants')}
                </Text>
              </View>
              <Pressable
                style={[
                  styles.smallAddPlantBtn,
                  {
                    borderColor: glowColor,
                    backgroundColor: isDark ? '#0e1f16' : '#ecf8f0',
                  },
                ]}
                onPress={onAddPlant}
              >
                <Plus size={16} color={glowColor} strokeWidth={2.5} />
                <Text style={[styles.smallAddPlantText, { color: glowColor }]}>
                  {t('gardens.zone.plantFirst')}
                </Text>
              </Pressable>
            </View>
          ) : (
            <View style={styles.plantsListWrap}>
              {/* Grouped Crop Summary Chips */}
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.cropChipsRow}
              >
                {cropSummaries.length > 1 ? (
                  <Pressable
                    onPress={() => {
                      setSelectedCropKey(null);
                      setVisibleCount(INITIAL_VISIBLE_PLANTS);
                    }}
                    style={[
                      styles.cropChip,
                      {
                        backgroundColor:
                          activeCropKey === null
                            ? isDark
                              ? 'rgba(78,232,138,0.18)'
                              : '#e2f5e9'
                            : isDark
                              ? '#101d16'
                              : '#f2f7f3',
                        borderColor:
                          activeCropKey === null ? glowColor : theme.bd,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.cropChipLabel,
                        { color: activeCropKey === null ? glowColor : theme.tx },
                      ]}
                    >
                      {t('gardens.zone.allCrops', { count: sortedPlants.length })}
                    </Text>
                  </Pressable>
                ) : null}

                {cropSummaries.map((group) => {
                  const isActive = activeCropKey === group.key;
                  const canToggle = cropSummaries.length > 1;
                  return (
                    <Pressable
                      key={group.key}
                      disabled={!canToggle}
                      onPress={() => {
                        setSelectedCropKey((prev) => (prev === group.key ? null : group.key));
                        setVisibleCount(INITIAL_VISIBLE_PLANTS);
                      }}
                      style={[
                        styles.cropChip,
                        {
                          backgroundColor: isActive
                            ? isDark
                              ? 'rgba(78,232,138,0.18)'
                              : '#e2f5e9'
                            : isDark
                              ? '#101d16'
                              : '#f2f7f3',
                          borderColor: isActive ? glowColor : theme.bd,
                        },
                      ]}
                    >
                      <PlantPhotoAvatar
                        name={group.samplePlant.name}
                        scientificName={group.samplePlant.plantType?.scientificName}
                        category={group.samplePlant.plantType?.category}
                        imageUrl={group.samplePlant.mainImageUrl}
                        size={20}
                        borderWidth={1}
                        isDark={isDark}
                      />
                      <Text
                        style={[
                          styles.cropChipLabel,
                          { color: isActive ? glowColor : theme.tx },
                        ]}
                        numberOfLines={1}
                      >
                        {group.label}
                      </Text>
                      <Text style={[styles.cropChipCount, { color: glowColor }]}>
                        ×{group.count}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>

              {/* Inline Search for Larger Zones */}
              {plants.length > SEARCH_THRESHOLD ? (
                <View
                  style={[
                    styles.searchWrap,
                    {
                      backgroundColor: isDark ? '#0e1913' : '#f2f7f3',
                      borderColor: theme.bd,
                    },
                  ]}
                >
                  <Search size={14} color={theme.mu} />
                  <TextInput
                    value={searchQuery}
                    onChangeText={(value) => {
                      setSearchQuery(value);
                      setVisibleCount(INITIAL_VISIBLE_PLANTS);
                    }}
                    placeholder={t('gardens.zone.searchPlantsPlaceholder')}
                    placeholderTextColor={theme.mu}
                    style={[styles.searchInput, { color: theme.tx }]}
                    returnKeyType="search"
                    autoCorrect={false}
                    clearButtonMode="never"
                  />
                  {searchQuery.length > 0 ? (
                    <Pressable
                      hitSlop={8}
                      onPress={() => {
                        setSearchQuery('');
                        setVisibleCount(INITIAL_VISIBLE_PLANTS);
                      }}
                      accessibilityRole="button"
                      accessibilityLabel={t('common.close')}
                    >
                      <X size={14} color={theme.mu} />
                    </Pressable>
                  ) : null}
                </View>
              ) : null}

              {/* Visible Plant Rows */}
              {filteredPlants.length === 0 ? (
                <Text style={[styles.noMatchText, { color: theme.mu }]}>
                  {t('gardens.zone.noSearchMatch')}
                </Text>
              ) : (
                <View style={styles.plantRowsGap}>
                  {visiblePlants.map((plant) => (
                    <PlantRow
                      key={plant.id}
                      plant={plant}
                      isHighlighted={highlightedPlantId === plant.id}
                      theme={theme}
                      onToggleHighlight={() => onToggleHighlightPlant(plant.id)}
                      onCare={() => onCarePlant({ id: plant.id, name: plant.name })}
                      onHarvest={() => onHarvestPlant({ id: plant.id, name: plant.name })}
                      onDelete={() => onDeletePlant(plant.id, plant.name)}
                      onRename={
                        onRenamePlant
                          ? () =>
                              onRenamePlant({
                                id: plant.id,
                                name: plant.name,
                                version: plant.version,
                              })
                          : undefined
                      }
                    />
                  ))}
                </View>
              )}

              {/* Collapsible Footer Controls */}
              {filteredPlants.length > INITIAL_VISIBLE_PLANTS ? (
                <View style={styles.expandControlsRow}>
                  {remainingCount > 0 ? (
                    <>
                      <Pressable
                        onPress={() => {
                          if (remainingCount <= EXPAND_STEP) {
                            setVisibleCount(filteredPlants.length);
                          } else {
                            setVisibleCount((prev) =>
                              Math.min(filteredPlants.length, prev + EXPAND_STEP),
                            );
                          }
                        }}
                        style={[
                          styles.expandBtn,
                          styles.expandBtnPrimary,
                          {
                            backgroundColor: isDark ? '#102118' : '#edf8f1',
                            borderColor: isDark ? '#254a34' : '#b7dec5',
                          },
                        ]}
                      >
                        <ChevronDown size={15} color={glowColor} />
                        <Text style={[styles.expandBtnText, { color: glowColor }]}>
                          {remainingCount <= EXPAND_STEP
                            ? t('gardens.zone.showAllPlants', { count: filteredPlants.length })
                            : t('gardens.zone.showMorePlants', {
                                step: Math.min(EXPAND_STEP, remainingCount),
                                remaining: remainingCount,
                              })}
                        </Text>
                      </Pressable>

                      {remainingCount > EXPAND_STEP ? (
                        <Pressable
                          onPress={() => setVisibleCount(filteredPlants.length)}
                          style={[
                            styles.expandBtn,
                            {
                              backgroundColor: isDark ? '#101d16' : '#f2f7f3',
                              borderColor: theme.bd,
                            },
                          ]}
                        >
                          <Text style={[styles.expandBtnText, { color: theme.tx }]}>
                            {t('gardens.zone.showAllPlants', { count: filteredPlants.length })}
                          </Text>
                        </Pressable>
                      ) : null}
                    </>
                  ) : null}

                  {effectiveVisibleCount > INITIAL_VISIBLE_PLANTS ? (
                    <Pressable
                      onPress={() => setVisibleCount(INITIAL_VISIBLE_PLANTS)}
                      style={[
                        styles.expandBtn,
                        remainingCount === 0 ? styles.expandBtnPrimary : null,
                        {
                          backgroundColor: isDark ? '#101d16' : '#f2f7f3',
                          borderColor: theme.bd,
                        },
                      ]}
                    >
                      <ChevronUp size={15} color={theme.mu} />
                      <Text style={[styles.expandBtnText, { color: theme.mu }]}>
                        {t('gardens.zone.collapsePlants')}
                      </Text>
                    </Pressable>
                  ) : null}
                </View>
              ) : null}
            </View>
          )}
        </View>
      ) : null}
    </GlassCard>
  );
}

const styles = StyleSheet.create({
  zoneBlock: {
    marginBottom: 14,
  },
  zoneHeaderBar: {
    paddingHorizontal: 14,
    paddingTop: 14,
    paddingBottom: 10,
    gap: 12,
  },
  zoneHeaderTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  zoneHeaderLeft: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  zoneIconWrap: {
    width: 48,
    height: 48,
    flexShrink: 0,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  zoneInfo: { flex: 1, minWidth: 0 },
  zoneTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
  zoneName: { fontSize: 16, fontWeight: '700', flexShrink: 1 },
  zoneMeta: { fontSize: 12, marginTop: 3, lineHeight: 16 },
  harvestableBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 999,
  },
  harvestableText: {
    fontSize: 10,
    fontWeight: '800',
  },
  zoneIconActions: { flexDirection: 'row', alignItems: 'center', gap: 4, flexShrink: 0 },
  zoneActionRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 },
  harvestInZoneBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 999,
    overflow: 'hidden',
  },
  harvestInZoneText: { color: '#fff', fontSize: 13, fontWeight: '700' },
  plantInZoneBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 999,
    borderWidth: 1,
    overflow: 'hidden',
  },
  plantInZoneText: { color: '#fff', fontSize: 13, fontWeight: '700' },
  actionIconBtn: { padding: 6, borderRadius: 8 },
  deleteZoneBtn: { padding: 6 },
  toggleChevronBtn: { padding: 4, borderRadius: 8 },
  plantsContainer: {
    paddingHorizontal: 14,
    paddingTop: 2,
    paddingBottom: 14,
    gap: 8,
  },
  plantsListWrap: {
    gap: 8,
  },
  cropChipsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 1,
  },
  cropChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 5,
    paddingHorizontal: 10,
    borderRadius: 999,
    borderWidth: 1,
  },
  cropChipLabel: {
    fontSize: 12,
    fontWeight: '700',
    maxWidth: 140,
  },
  cropChipCount: {
    fontSize: 12,
    fontWeight: '800',
  },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
  },
  searchInput: {
    flex: 1,
    minWidth: 0,
    fontSize: 13,
    paddingVertical: 0,
  },
  noMatchText: {
    fontSize: 12.5,
    textAlign: 'center',
    paddingVertical: 12,
  },
  plantRowsGap: {
    gap: 8,
  },
  expandControlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 2,
  },
  expandBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 9,
    paddingHorizontal: 12,
    borderRadius: 999,
    borderWidth: 1,
  },
  expandBtnPrimary: {
    flex: 1,
  },
  expandBtnText: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  noPlantsWrap: {
    alignItems: 'center',
    paddingTop: 6,
    paddingBottom: 2,
    gap: 12,
  },
  noPlantsInfoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  noPlantsText: { fontSize: 13 },
  smallAddPlantBtn: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    borderWidth: 1.5,
    paddingVertical: 13,
    paddingHorizontal: 18,
    borderRadius: 999,
  },
  smallAddPlantText: { fontSize: 14, fontWeight: '700' },
});

export const ZoneCard = memo(ZoneCardInner);
