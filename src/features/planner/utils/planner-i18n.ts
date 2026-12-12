import type { PlanObjectLayer, PlanObjectPreset, PlanObjectType } from '@smart-garden/types';
import { translate, type TranslationKey } from '../../../i18n';

const PRESET_LABEL_KEYS: Record<PlanObjectType, TranslationKey> = {
  GAZEBO: 'planner.preset.GAZEBO.label',
  BBQ: 'planner.preset.BBQ.label',
  HOUSE: 'planner.preset.HOUSE.label',
  SHED: 'planner.preset.SHED.label',
  GREENHOUSE: 'planner.preset.GREENHOUSE.label',
  GARAGE: 'planner.preset.GARAGE.label',
  WELL: 'planner.preset.WELL.label',
  BOREHOLE: 'planner.preset.BOREHOLE.label',
  COMPOSTER: 'planner.preset.COMPOSTER.label',
  POND: 'planner.preset.POND.label',
  POOL: 'planner.preset.POOL.label',
  FENCE: 'planner.preset.FENCE.label',
  GATE: 'planner.preset.GATE.label',
  PATH: 'planner.preset.PATH.label',
  TREE: 'planner.preset.TREE.label',
  BUSH: 'planner.preset.BUSH.label',
  FLOWERBED: 'planner.preset.FLOWERBED.label',
  RAISED_BED: 'planner.preset.RAISED_BED.label',
  LAWN: 'planner.preset.LAWN.label',
  PARKING: 'planner.preset.PARKING.label',
  TOILET: 'planner.preset.TOILET.label',
  CUSTOM: 'planner.preset.CUSTOM.label',
};

const PRESET_DESC_KEYS: Record<PlanObjectType, TranslationKey> = {
  GAZEBO: 'planner.preset.GAZEBO.desc',
  BBQ: 'planner.preset.BBQ.desc',
  HOUSE: 'planner.preset.HOUSE.desc',
  SHED: 'planner.preset.SHED.desc',
  GREENHOUSE: 'planner.preset.GREENHOUSE.desc',
  GARAGE: 'planner.preset.GARAGE.desc',
  WELL: 'planner.preset.WELL.desc',
  BOREHOLE: 'planner.preset.BOREHOLE.desc',
  COMPOSTER: 'planner.preset.COMPOSTER.desc',
  POND: 'planner.preset.POND.desc',
  POOL: 'planner.preset.POOL.desc',
  FENCE: 'planner.preset.FENCE.desc',
  GATE: 'planner.preset.GATE.desc',
  PATH: 'planner.preset.PATH.desc',
  TREE: 'planner.preset.TREE.desc',
  BUSH: 'planner.preset.BUSH.desc',
  FLOWERBED: 'planner.preset.FLOWERBED.desc',
  RAISED_BED: 'planner.preset.RAISED_BED.desc',
  LAWN: 'planner.preset.LAWN.desc',
  PARKING: 'planner.preset.PARKING.desc',
  TOILET: 'planner.preset.TOILET.desc',
  CUSTOM: 'planner.preset.CUSTOM.desc',
};

const CATEGORY_KEYS: Record<'all' | PlanObjectPreset['category'], TranslationKey> = {
  all: 'planner.category.all',
  buildings: 'planner.category.buildings',
  utilities: 'planner.category.utilities',
  plants: 'planner.category.plants',
  paths: 'planner.category.paths',
  other: 'planner.category.other',
};

const LAYER_KEYS: Record<PlanObjectLayer, TranslationKey> = {
  BUILDINGS: 'planner.layer.BUILDINGS',
  UTILITIES: 'planner.layer.UTILITIES',
  PLANTS: 'planner.layer.PLANTS',
  PATHS: 'planner.layer.PATHS',
  OTHER: 'planner.layer.OTHER',
};

const LAYER_FULL_KEYS: Record<PlanObjectLayer, TranslationKey> = {
  BUILDINGS: 'planner.layerFull.BUILDINGS',
  UTILITIES: 'planner.layerFull.UTILITIES',
  PLANTS: 'planner.layerFull.PLANTS',
  PATHS: 'planner.layerFull.PATHS',
  OTHER: 'planner.layerFull.OTHER',
};

export function getPlanObjectPresetLabel(type: PlanObjectType): string {
  const key = PRESET_LABEL_KEYS[type] ?? PRESET_LABEL_KEYS.CUSTOM;
  return translate(key);
}

export function getPlanObjectPresetDesc(type: PlanObjectType): string {
  const key = PRESET_DESC_KEYS[type] ?? PRESET_DESC_KEYS.CUSTOM;
  return translate(key);
}

export function getPlannerCategoryLabel(
  category: 'all' | PlanObjectPreset['category'],
): string {
  return translate(CATEGORY_KEYS[category] ?? CATEGORY_KEYS.other);
}

export function getPlannerLayerLabel(
  layer: PlanObjectLayer,
  variant: 'short' | 'full' = 'short',
): string {
  const map = variant === 'full' ? LAYER_FULL_KEYS : LAYER_KEYS;
  return translate(map[layer] ?? map.OTHER);
}

