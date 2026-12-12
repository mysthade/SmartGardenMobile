import type { ZoneType } from '@smart-garden/types';
import { translate, type TranslationKey } from '@/src/i18n';

/** Канонічні підписи типів зон (мають збігатися з zoneTypeSchema бекенда). */
export const ZONE_TYPE_LABEL: Record<string, string> = {
  BED: 'Грядка',
  GREENHOUSE: 'Теплиця',
  ORCHARD: 'Сад',
  FLOWERBED: 'Клумба',
  FIELD: 'Відкритий ґрунт',
  OTHER: 'Інше',
};

/** Категорії типів рослин для фільтра каталогу. */
export const PLANT_CATEGORY_LABEL: Record<string, string> = {
  VEGETABLE: 'Овочі',
  FRUIT: 'Фрукти',
  BERRY: 'Ягоди',
  HERB: 'Зелень',
  FLOWER: 'Квіти',
  TREE: 'Дерева',
  SHRUB: 'Кущі',
  OTHER: 'Інше',
};

/** Емодзі-іконки за категорією рослини (для маркерів/каталогу). */
export const CATEGORY_EMOJI: Record<string, string> = {
  VEGETABLE: '🥕',
  FRUIT: '🍎',
  BERRY: '🍓',
  HERB: '🌿',
  FLOWER: '🌸',
  TREE: '🌳',
  SHRUB: '🪴',
  OTHER: '🌱',
};

const ZONE_TYPE_KEYS: Record<string, TranslationKey> = {
  BED: 'zoneType.BED',
  GREENHOUSE: 'zoneType.GREENHOUSE',
  ORCHARD: 'zoneType.ORCHARD',
  FLOWERBED: 'zoneType.FLOWERBED',
  FIELD: 'zoneType.FIELD',
  OTHER: 'zoneType.OTHER',
};

const PLANT_CATEGORY_KEYS: Record<string, TranslationKey> = {
  VEGETABLE: 'plantCategory.VEGETABLE',
  FRUIT: 'plantCategory.FRUIT',
  BERRY: 'plantCategory.BERRY',
  HERB: 'plantCategory.HERB',
  FLOWER: 'plantCategory.FLOWER',
  TREE: 'plantCategory.TREE',
  SHRUB: 'plantCategory.SHRUB',
  OTHER: 'plantCategory.OTHER',
};

export function zoneTypeLabel(type: ZoneType | string): string {
  const key = ZONE_TYPE_KEYS[type];
  return key ? translate(key) : type;
}

export function plantCategoryLabel(category: string): string {
  const key = PLANT_CATEGORY_KEYS[category];
  return key ? translate(key) : category;
}
