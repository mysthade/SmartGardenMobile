import { authEn, authUk } from './dictionaries/auth';
import { commonEn, commonUk } from './dictionaries/common';
import { gardensEn, gardensUk } from './dictionaries/gardens';
import { harvestsEn, harvestsUk } from './dictionaries/harvests';
import { navigationEn, navigationUk } from './dictionaries/navigation';
import { plannerEn, plannerUk } from './dictionaries/planner';
import { plantsEn, plantsUk } from './dictionaries/plants';
import { weatherEn, weatherUk } from './dictionaries/weather';
import { zoneEditorEn, zoneEditorUk } from './dictionaries/zone-editor';
import type { Language } from './types';

export const uk = {
  ...commonUk,
  ...authUk,
  ...navigationUk,
  ...gardensUk,
  ...plantsUk,
  ...harvestsUk,
  ...weatherUk,
  ...plannerUk,
  ...zoneEditorUk,
} as const;

export type TranslationKey = keyof typeof uk;

export const en: Record<TranslationKey, string> = {
  ...commonEn,
  ...authEn,
  ...navigationEn,
  ...gardensEn,
  ...plantsEn,
  ...harvestsEn,
  ...weatherEn,
  ...plannerEn,
  ...zoneEditorEn,
};

export const translations: Record<Language, Record<TranslationKey, string>> = {
  uk,
  en,
};
