/**
 * Дизайн-токени Smart Garden (Obsidian Botanical Glassmorphism / Light Botanical).
 * Єдине джерело для світлої та темної теми; усі кольори у форматі #RRGGBB,
 * щоб безпечно додавати hex-альфу (`${theme.ac}22`).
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
  /** Яскравий смарагдовий акцент для світіння, іконок і числових підсвіток. */
  glow: string;
  /** Верхній і нижній кольори градієнта скляної картки. */
  cardTop: string;
  cardBottom: string;
  /** Світла скляна рамка картки. */
  cardRim: string;
  /** Фон плаваючої нижньої панелі вкладок. */
  tabBarBg: string;
  /** Колір помилок/небезпечних дій: світла #d64545, темна #f06868. */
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
  glow: '#23824b',
  cardTop: '#ffffff',
  cardBottom: '#f4faf6',
  cardRim: '#d7e7dc',
  tabBarBg: '#ffffff',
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
  bg: '#070b09',
  pn: '#101714',
  tx: '#f2f7f4',
  mu: '#8a9e93',
  bd: '#1f2d25',
  ac: '#38d978',
  ac2: '#27a359',
  ac3: '#112419',
  glow: '#4ee88a',
  cardTop: '#141f1a',
  cardBottom: '#0d1310',
  cardRim: '#223229',
  tabBarBg: '#0e1612',
  danger: '#f06868',
  errorBg: '#2b1616',
  mutedSurface: '#141f19',
  warnBg: '#271e0f',
  warnBorder: '#a16c17',
  warnText: '#f6b73c',
  infoBg: '#102234',
  infoBorder: '#2463a6',
  infoText: '#4da6ff',
  fontSize: fontSizes,
};

export const themes: Record<ThemeName, ThemeTokens> = {
  light: lightTheme,
  dark: darkTheme,
};
