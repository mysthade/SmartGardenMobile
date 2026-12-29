import { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Droplets, Pencil, Trash2, Wheat } from 'lucide-react-native';
import { useRouter, type Href } from 'expo-router';
import type { PlantDto } from '@smart-garden/types';
import { useI18n } from '../../../i18n';
import { PlantPhotoAvatar } from '@/src/components/ui/PlantPhotoAvatar';
import { getPlantStatusInfo } from '../lib/gardens-helpers';

type Theme = {
  name: string;
  tx: string;
  mu: string;
  bd: string;
};

type PlantRowProps = {
  plant: PlantDto;
  isHighlighted: boolean;
  theme: Theme;
  onToggleHighlight: () => void;
  onCare: () => void;
  onHarvest: () => void;
  onDelete: () => void;
  onRename?: () => void;
  onOpenCard?: () => void;
};

function PlantRowInner({
  plant,
  isHighlighted,
  theme,
  onToggleHighlight,
  onCare,
  onHarvest,
  onDelete,
  onRename,
  onOpenCard,
}: PlantRowProps) {
  const { t } = useI18n();
  const router = useRouter();
  const isDark = theme.name === 'dark';
  const st = getPlantStatusInfo(plant.status, isDark);

  const handlePress = () => {
    if (onOpenCard) {
      onOpenCard();
    } else {
      router.push(`/plants/${plant.id}` as Href);
    }
  };

  return (
    <View
      style={[
        styles.plantCard,
        {
          backgroundColor: isDark ? '#142119' : '#f9fcf9',
          borderColor: isHighlighted ? '#4ee88a' : theme.bd,
          borderWidth: isHighlighted ? 1.5 : 1,
        },
      ]}
    >
      <Pressable
        style={styles.plantTopRow}
        onPress={handlePress}
        onLongPress={onToggleHighlight}
        accessibilityLabel={t('gardens.plant.openA11y', { name: plant.name })}
      >
        <PlantPhotoAvatar
          name={plant.name}
          scientificName={plant.plantType?.scientificName}
          category={plant.plantType?.category}
          imageUrl={plant.mainImageUrl}
          size={36}
          isDark={isDark}
        />
        <View style={styles.plantTitleWrap}>
          <View style={styles.plantTitleRow}>
            <Text style={[styles.plantNameText, { color: theme.tx }]} numberOfLines={1}>
              {plant.name}
            </Text>
            {onRename ? (
              <Pressable
                hitSlop={8}
                onPress={onRename}
                accessibilityRole="button"
                accessibilityLabel={t('gardens.plant.renameA11y', { name: plant.name })}
                style={styles.renameBtn}
              >
                <Pencil size={13} color={theme.mu} />
              </Pressable>
            ) : null}
          </View>
          {plant.variety ? (
            <Text style={[styles.plantVarietyText, { color: theme.mu }]} numberOfLines={1}>
              {t('gardens.plant.variety', { variety: plant.variety })}
            </Text>
          ) : null}
        </View>
        <View style={[styles.statusBadge, { backgroundColor: st.bg }]}>
          <Text style={[styles.statusBadgeText, { color: st.color }]} numberOfLines={1}>
            {st.label}
          </Text>
        </View>
      </Pressable>

      {/* Compact single-line meta + quick actions */}
      <View style={styles.plantFooterRow}>
        <Text style={[styles.plantQty, { color: theme.mu }]} numberOfLines={1}>
          {t('gardens.plant.qtyShort', { qty: plant.quantity ?? 1 })}
        </Text>

        <View style={styles.plantButtonsRow}>
          <Pressable
            style={[
              styles.pActionPill,
              { backgroundColor: isDark ? 'rgba(56,189,248,0.12)' : '#ebf5fb' },
            ]}
            onPress={onCare}
          >
            <Droplets size={13} color={isDark ? '#38bdf8' : '#2980B9'} />
            <Text style={[styles.pActionText, { color: isDark ? '#38bdf8' : '#2980B9' }]}>
              {t('gardens.plant.care')}
            </Text>
          </Pressable>

          <Pressable
            style={[
              styles.pActionPill,
              { backgroundColor: isDark ? 'rgba(251,146,60,0.12)' : '#fbeee6' },
            ]}
            onPress={onHarvest}
          >
            <Wheat size={13} color={isDark ? '#fb923c' : '#D35400'} />
            <Text style={[styles.pActionText, { color: isDark ? '#fb923c' : '#D35400' }]}>
              {t('gardens.plant.harvest')}
            </Text>
          </Pressable>

          <Pressable
            style={[
              styles.pDeletePill,
              { backgroundColor: isDark ? 'rgba(248,113,113,0.12)' : '#fdedec' },
            ]}
            onPress={onDelete}
            hitSlop={6}
            accessibilityRole="button"
            accessibilityLabel={t('common.delete')}
          >
            <Trash2 size={14} color={isDark ? '#f87171' : '#C0392B'} />
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  plantCard: {
    paddingHorizontal: 10,
    paddingVertical: 9,
    borderRadius: 14,
    gap: 7,
  },
  plantTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 9,
  },
  plantTitleWrap: { flex: 1, minWidth: 0 },
  plantTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  renameBtn: { padding: 2, flexShrink: 0 },
  plantNameText: { fontSize: 14, fontWeight: '700', flexShrink: 1 },
  plantVarietyText: { fontSize: 11, marginTop: 1 },
  statusBadge: {
    flexShrink: 0,
    paddingVertical: 3,
    paddingHorizontal: 8,
    borderRadius: 999,
  },
  statusBadgeText: { fontSize: 10.5, fontWeight: '700' },
  plantFooterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  plantQty: { fontSize: 11.5, fontWeight: '500', flexShrink: 1 },
  plantButtonsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexShrink: 0,
  },
  pActionPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 5,
    paddingHorizontal: 9,
    borderRadius: 999,
  },
  pDeletePill: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 5,
    paddingHorizontal: 8,
    borderRadius: 999,
  },
  pActionText: { fontSize: 11.5, fontWeight: '700' },
});

export const PlantRow = memo(PlantRowInner, (prev, next) => {
  return (
    prev.plant.id === next.plant.id &&
    prev.plant.name === next.plant.name &&
    prev.plant.variety === next.plant.variety &&
    prev.plant.status === next.plant.status &&
    prev.plant.quantity === next.plant.quantity &&
    prev.plant.mainImageUrl === next.plant.mainImageUrl &&
    prev.plant.plantType?.scientificName === next.plant.plantType?.scientificName &&
    prev.plant.plantType?.category === next.plant.plantType?.category &&
    prev.isHighlighted === next.isHighlighted &&
    prev.theme.name === next.theme.name &&
    prev.theme.bd === next.theme.bd &&
    prev.theme.tx === next.theme.tx &&
    prev.theme.mu === next.theme.mu
  );
});
