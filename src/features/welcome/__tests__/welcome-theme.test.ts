import { darkTheme, lightTheme } from '@/src/theme/tokens';
import { primaryShadow, sheetShadow } from '@/src/components/auth/shadows';

describe('welcome theme tokens (з референсу)', () => {
  it('світла тема — точні значення', () => {
    expect(lightTheme).toMatchObject({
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
    });
  });

  it('темна тема — точні значення (Obsidian Botanical)', () => {
    expect(darkTheme).toMatchObject({
      name: 'dark',
      bg: '#070b09',
      pn: '#101714',
      tx: '#f2f7f4',
      mu: '#8a9e93',
      bd: '#1f2d25',
      ac: '#38d978',
      ac2: '#27a359',
      ac3: '#112419',
      danger: '#f06868',
    });
  });
});

describe('welcome shadows (нюанси темної теми)', () => {
  it('тінь primary у темній темі слабша, ніж у світлій', () => {
    const light = primaryShadow(lightTheme);
    const dark = primaryShadow(darkTheme);
    expect(dark.shadowOpacity).toBeLessThan(light.shadowOpacity);
    expect(dark.shadowRadius).toBeLessThan(light.shadowRadius);
  });

  it('тінь картки в темній темі — чорна (не акцентне світіння)', () => {
    expect(sheetShadow(darkTheme).shadowColor).toBe('#000');
  });

  it('тінь primary використовує акцентний колір обох тем', () => {
    expect(primaryShadow(lightTheme).shadowColor).toBe(lightTheme.ac);
    expect(primaryShadow(darkTheme).shadowColor).toBe(darkTheme.ac);
  });
});
