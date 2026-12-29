import { memo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import {
  ChevronDown,
  ChevronUp,
  Maximize2,
  Plus,
  Sprout,
  Trash2,
  Wheat,
} from 'lucide-react-native';
import type { PlantDto, ZoneDto } from '@smart-garden/types';
import { ZoneMiniMap } from '@/src/features/zone-editor/components/ZoneMiniMap';
import { useI18n } from '../../../i18n';
import { getZoneTypeLabel } from '../lib/gardens-helpers';
import { PlantRow } from './PlantRow';

type Theme = {
  name: string;
  pn: string;
  bd: string;
  ac: string;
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
  onQuickHarvestZone,
}: ZoneCardProps) {
  const { t } = useI18n();
  const [contentWidth, setContentWidth] = useState(0);
  const hasHarvestable = plants.some((p) => p.status === 'HARVESTING' || p.status === 'FRUITING');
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
    <View style={[styles.zoneBlock, { backgroundColor: theme.pn, borderColor: theme.bd }]}>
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
                { backgroundColor: theme.ac3 ?? (theme.name === 'dark' ? '#17251c' : '#eaf6ee') },
              ]}
            >
              <Sprout size={18} color={theme.ac} />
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
                      { backgroundColor: theme.warnBg ?? (theme.name === 'dark' ? '#332814' : '#fdebd0') },
                    ]}
                  >
                    <Text
                      style={[
                        styles.harvestableText,
                        { color: theme.warnText ?? (theme.name === 'dark' ? '#fcd34d' : '#D35400') },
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
              <Maximize2 size={16} color={theme.ac} />
            </Pressable>

            <Pressable
              hitSlop={8}
              style={styles.deleteZoneBtn}
              onPress={onDeleteZone}
            >
              <Trash2 size={16} color="#C0392B" />
            </Pressable>

            <Pressable
              hitSlop={8}
              style={styles.toggleChevronBtn}
              onPress={onToggleExpand}
            >
              {expanded ? (
                <ChevronUp size={20} color={theme.mu} />
              ) : (
                <ChevronDown size={20} color={theme.mu} />
              )}
            </Pressable>
          </View>
        </View>

        <View style={styles.zoneActionRow}>
          <Pressable
            style={[styles.plantInZoneBtn, { backgroundColor: theme.ac }]}
            onPress={onAddPlant}
          >
            <Plus size={14} color="#fff" />
            <Text style={styles.plantInZoneText}>{t('gardens.zone.plantBtn')}</Text>
          </Pressable>

          {onQuickHarvestZone && plants.length > 0 ? (
            <Pressable
              style={[styles.harvestInZoneBtn, { backgroundColor: '#D35400' }]}
              onPress={onQuickHarvestZone}
              accessibilityRole="button"
              accessibilityLabel={t('gardens.zone.harvestA11y', { name: zone.name })}
            >
              <Wheat size={14} color="#fff" />
              <Text style={styles.harvestInZoneText}>{t('gardens.zone.harvestBtn')}</Text>
            </Pressable>
          ) : null}
        </View>
      </View>

      {/* Plants in this Zone */}
      {expanded ? (
        <View
          style={[styles.plantsContainer, { borderTopColor: theme.bd }]}
          onLayout={(e) => {
            const next = e.nativeEvent.layout.width - 24;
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
              <Text style={[styles.noPlantsText, { color: theme.mu }]}>
                {t('gardens.zone.noPlants')}
              </Text>
              <Pressable
                style={[styles.smallAddPlantBtn, { borderColor: theme.ac }]}
                onPress={onAddPlant}
              >
                <Plus size={14} color={theme.ac} />
                <Text style={[styles.smallAddPlantText, { color: theme.ac }]}>
                  {t('gardens.zone.plantFirst')}
                </Text>
              </Pressable>
            </View>
          ) : (
            plants.map((plant) => (
              <PlantRow
                key={plant.id}
                plant={plant}
                isHighlighted={highlightedPlantId === plant.id}
                theme={theme}
                onToggleHighlight={() => onToggleHighlightPlant(plant.id)}
                onCare={() => onCarePlant({ id: plant.id, name: plant.name })}
                onHarvest={() => onHarvestPlant({ id: plant.id, name: plant.name })}
                onDelete={() => onDeletePlant(plant.id, plant.name)}
              />
            ))
          )}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  zoneBlock: {
    borderRadius: 18,
    borderWidth: 1,
    marginBottom: 12,
    overflow: 'hidden',
  },
  zoneHeaderBar: {
    padding: 14,
    gap: 10,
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
    gap: 10,
  },
  zoneIconWrap: {
    width: 38,
    height: 38,
    flexShrink: 0,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  zoneInfo: { flex: 1, minWidth: 0 },
  zoneTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
  zoneName: { fontSize: 16, fontWeight: '700', flexShrink: 1 },
  zoneMeta: { fontSize: 12, marginTop: 2 },
  harvestableBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  harvestableText: {
    fontSize: 10,
    fontWeight: '800',
  },
  zoneIconActions: { flexDirection: 'row', alignItems: 'center', gap: 2, flexShrink: 0 },
  zoneActionRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 },
  harvestInZoneBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 10,
  },
  harvestInZoneText: { color: '#fff', fontSize: 12, fontWeight: '700' },
  plantInZoneBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 10,
  },
  plantInZoneText: { color: '#fff', fontSize: 12, fontWeight: '700' },
  actionIconBtn: { padding: 6, borderRadius: 8 },
  deleteZoneBtn: { padding: 4 },
  toggleChevronBtn: { padding: 4, borderRadius: 8 },
  plantsContainer: {
    borderTopWidth: 1,
    padding: 12,
    gap: 10,
  },
  noPlantsWrap: {
    alignItems: 'center',
    paddingVertical: 14,
    gap: 8,
  },
  noPlantsText: { fontSize: 13 },
  smallAddPlantBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 10,
  },
  smallAddPlantText: { fontSize: 12, fontWeight: '700' },
});

export const ZoneCard = memo(ZoneCardInner);
