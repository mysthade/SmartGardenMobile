/**
 * Дизайн-токени Smart Garden (єдине джерело для світлої/темної теми).
 * Власна ботанічна колірна схема без перекриття динамічним кольором зі шпалер.
 */
export type ThemeName = 'light' | 'dark';

export interface ThemeFontSizes {
  xs: number;
  sm: number;
  md: number;
  lg: number;
  xl: number;
  title: number;
}

export interface ThemeTokens {
  name: ThemeName;
  bg: string;
  pn: string;
  tx: string;
  mu: string;
  bd: string;
  ac: string;
  ac2: string;
  ac3: string;
  /** Колір помилок/небезпечних дій: світла #d64545, темна #e5695f. */
  danger: string;
  errorBg: string;
  mutedSurface: string;
  warnBg: string;
  warnBorder: string;
  warnText: string;
  infoBg: string;
  infoBorder: string;
  infoText: string;
  fontSize: ThemeFontSizes;
}

const fontSizes: ThemeFontSizes = {
  xs: 11,
  sm: 13,
  md: 15,
  lg: 17,
  xl: 20,
  title: 24,
};

export const lightTheme: ThemeTokens = {
  name: 'light',
  bg: '#f6faf6',
  pn: '#ffffff',
  tx: '#14201a',
  mu: '#5f6f66',
  bd: '#e2ece2',
  ac: '#2f8f57',
  ac2: '#1f6e42',
  ac3: '#eaf6ee',
  danger: '#d64545',
  errorBg: '#fdeeed',
  mutedSurface: '#f0f4f1',
  warnBg: '#fef3c7',
  warnBorder: '#f59e0b',
  warnText: '#b45309',
  infoBg: '#e0f2fe',
  infoBorder: '#0284c7',
  infoText: '#0369a1',
  fontSize: fontSizes,
};

export const darkTheme: ThemeTokens = {
  name: 'dark',
  bg: '#0e1512',
  pn: '#151f1a',
  tx: '#eaf2ec',
  mu: '#8ea497',
  bd: '#243228',
  ac: '#3fae6d',
  ac2: '#2f8f57',
  ac3: '#17251c',
  danger: '#e5695f',
  errorBg: '#2e1919',
  mutedSurface: '#1d2a23',
  warnBg: '#332814',
  warnBorder: '#a16207',
  warnText: '#fcd34d',
  infoBg: '#142a3a',
  infoBorder: '#0369a1',
  infoText: '#7dd3fc',
  fontSize: fontSizes,
};

export const themes: Record<ThemeName, ThemeTokens> = {
  light: lightTheme,
  dark: darkTheme,
};
