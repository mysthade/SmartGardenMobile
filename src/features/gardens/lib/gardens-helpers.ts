import type { PlantDto } from '@smart-garden/types';
import { translate, type TranslationKey } from '../../../i18n';

const STATUS_STYLE_MAP: Record<string, { color: string; bg: string }> = {
  PLANNED: { color: '#7F8C8D', bg: '#EAEDED' },
  PLANTED: { color: '#2980B9', bg: '#EBF5FB' },
  GROWING: { color: '#27AE60', bg: '#EAFaf1' },
  FLOWERING: { color: '#8E44AD', bg: '#F4ECF7' },
  FRUITING: { color: '#D35400', bg: '#FBEEE6' },
  HARVESTING: { color: '#D68910', bg: '#FEF9E7' },
  FINISHED: { color: '#95A5A6', bg: '#F2F4F4' },
  HAS_PROBLEM: { color: '#C0392B', bg: '#FDEDEC' },
};

const DARK_STATUS_STYLE_MAP: Record<string, { color: string; bg: string }> = {
  PLANNED: { color: '#cbd5e1', bg: '#1d2923' },
  PLANTED: { color: '#60a5fa', bg: '#14263b' },
  GROWING: { color: '#4ee88a', bg: '#132d1e' },
  FLOWERING: { color: '#c084fc', bg: '#271936' },
  FRUITING: { color: '#fb923c', bg: '#332012' },
  HARVESTING: { color: '#fbbf24', bg: '#332812' },
  FINISHED: { color: '#94a3b8', bg: '#1c2420' },
  HAS_PROBLEM: { color: '#f87171', bg: '#331717' },
};

const PLANT_STATUS_KEY_MAP: Record<string, TranslationKey> = {
  PLANNED: 'plantStatus.PLANNED',
  PLANTED: 'plantStatus.PLANTED',
  GROWING: 'plantStatus.GROWING',
  FLOWERING: 'plantStatus.FLOWERING',
  FRUITING: 'plantStatus.FRUITING',
  HARVESTING: 'plantStatus.HARVESTING',
  FINISHED: 'plantStatus.FINISHED',
  HAS_PROBLEM: 'plantStatus.HAS_PROBLEM',
};

const ZONE_TYPE_KEY_MAP: Record<string, TranslationKey> = {
  BED: 'zoneType.BED',
  GREENHOUSE: 'zoneType.GREENHOUSE',
  ORCHARD: 'zoneType.ORCHARD',
  FLOWERBED: 'zoneType.FLOWERBED',
  FIELD: 'zoneType.FIELD',
  OTHER: 'zoneType.OTHER',
};

export function getPlantStatusInfo(
  status: string,
  isDark = false,
): { label: string; color: string; bg: string } {
  const palette = isDark ? DARK_STATUS_STYLE_MAP : STATUS_STYLE_MAP;
  const style = palette[status] ?? palette.GROWING;
  const key = PLANT_STATUS_KEY_MAP[status] ?? 'plantStatus.GROWING';
  return {
    label: translate(key),
    color: style.color,
    bg: style.bg,
  };
}

export function getZoneTypeLabel(type?: string | null): string {
  if (!type) return translate('zoneType.BED');
  const key = ZONE_TYPE_KEY_MAP[type];
  return key ? translate(key) : type;
}

export function getZoneTypes(): { value: string; label: string }[] {
  return Object.keys(ZONE_TYPE_KEY_MAP).map((value) => ({
    value,
    label: translate(ZONE_TYPE_KEY_MAP[value]),
  }));
}

export const STATUS_MAP: Record<string, { label: string; color: string; bg: string }> = {
  PLANNED: { label: 'Заплановано', color: '#7F8C8D', bg: '#EAEDED' },
  PLANTED: { label: 'Посаджено', color: '#2980B9', bg: '#EBF5FB' },
  GROWING: { label: 'Росте', color: '#27AE60', bg: '#EAFaf1' },
  FLOWERING: { label: 'Цвіте', color: '#8E44AD', bg: '#F4ECF7' },
  FRUITING: { label: 'Плодоносить', color: '#D35400', bg: '#FBEEE6' },
  HARVESTING: { label: 'Збір урожаю', color: '#D68910', bg: '#FEF9E7' },
  FINISHED: { label: 'Завершено', color: '#95A5A6', bg: '#F2F4F4' },
};

/** Канонічні типи зон — мають збігатися з zoneTypeSchema бекенда. */
export const ZONE_TYPE_LABEL: Record<string, string> = {
  BED: 'Грядка',
  GREENHOUSE: 'Теплиця',
  ORCHARD: 'Сад',
  FLOWERBED: 'Клумба',
  FIELD: 'Відкритий ґрунт',
  OTHER: 'Інше',
};

export const ZONE_TYPES = Object.entries(ZONE_TYPE_LABEL).map(([value, label]) => ({ value, label }));

export function genKey(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function groupPlantsByZone(allPlants: PlantDto[]): Record<string, PlantDto[]> {
  const map: Record<string, PlantDto[]> = {};
  for (const p of allPlants) {
    if (p.zoneId) {
      if (!map[p.zoneId]) map[p.zoneId] = [];
      map[p.zoneId].push(p);
    }
  }
  return map;
}

export type ZoneCropSummary = {
  key: string;
  label: string;
  count: number;
  samplePlant: PlantDto;
};

export function sortPlantsNaturally(plants: PlantDto[]): PlantDto[] {
  return [...plants].sort((a, b) =>
    a.name.localeCompare(b.name, 'uk', { numeric: true, sensitivity: 'base' }),
  );
}

export function getPlantCropKey(plant: PlantDto): string {
  const fromType = plant.plantType?.name?.trim();
  if (fromType) return fromType;
  const stripped = plant.name.replace(/\s+\d+$/, '').trim();
  return stripped || plant.name;
}

export function summarizeZonePlants(plants: PlantDto[]): ZoneCropSummary[] {
  const groups = new Map<string, ZoneCropSummary>();
  for (const plant of plants) {
    const label = getPlantCropKey(plant);
    const key = label.toLowerCase();
    const existing = groups.get(key);
    if (existing) {
      existing.count += 1;
    } else {
      groups.set(key, { key, label, count: 1, samplePlant: plant });
    }
  }
  return [...groups.values()].sort(
    (a, b) => b.count - a.count || a.label.localeCompare(b.label, 'uk'),
  );
}
