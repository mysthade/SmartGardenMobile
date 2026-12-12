import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import {
  Animated,
  Easing,
  Platform,
  type DimensionValue,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { useTheme } from '@/src/theme/theme-context';
import type { ThemeTokens } from '@/src/theme/tokens';

export interface SkeletonPalette {
  base: string;
  subtle: string;
  accent: string;
  cardBg: string;
  cardBorder: string;
  heroBg: string;
}

export type SkeletonTone = 'base' | 'subtle' | 'accent';

/**
 * Повертає узгоджену з темою палітру кольорів для скелетонів завантаження.
 */
export function getSkeletonPalette(theme: ThemeTokens): SkeletonPalette {
  if (theme.name === 'dark') {
    return {
      base: '#203027',
      subtle: '#18241d',
      accent: '#1f3b2b',
      cardBg: theme.pn,
      cardBorder: theme.bd,
      heroBg: '#17281f',
    };
  }
  return {
    base: '#dce8df',
    subtle: '#e9f2eb',
    accent: '#c8e4d1',
    cardBg: theme.pn,
    cardBorder: theme.bd,
    heroBg: '#eaf6ee',
  };
}

const SkeletonPulseContext = createContext<Animated.Value | null>(null);

function usePulseAnimation(animated: boolean): Animated.Value {
  const [opacity] = useState(() => new Animated.Value(animated ? 0.45 : 0.8));

  useEffect(() => {
    if (!animated) {
      opacity.setValue(0.8);
      return;
    }

    opacity.setValue(0.45);
    const useNativeDriver = Platform.OS !== 'web';
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, {
          toValue: 1,
          duration: 850,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver,
        }),
        Animated.timing(opacity, {
          toValue: 0.45,
          duration: 850,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver,
        }),
      ]),
    );
    loop.start();

    return () => {
      loop.stop();
    };
  }, [animated, opacity]);

  return opacity;
}

export interface SkeletonPulseProviderProps {
  animated?: boolean;
  children: ReactNode;
}

/**
 * Спільний провайдер пульсації, щоб усі вкладені елементи скелетона анімувалися синхронно одним циклом.
 */
export function SkeletonPulseProvider({
  animated = true,
  children,
}: SkeletonPulseProviderProps) {
  const pulse = usePulseAnimation(animated);
  return <SkeletonPulseContext.Provider value={pulse}>{children}</SkeletonPulseContext.Provider>;
}

export interface SkeletonBoxProps {
  width?: DimensionValue;
  height: DimensionValue;
  borderRadius?: number;
  tone?: SkeletonTone;
  animated?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

function AnimatedSkeletonBox({
  width = '100%',
  height,
  borderRadius = 8,
  tone = 'base',
  opacity,
  style,
  testID,
}: Omit<SkeletonBoxProps, 'animated'> & { opacity: Animated.Value }) {
  const { theme } = useTheme();
  const palette = getSkeletonPalette(theme);

  return (
    <Animated.View
      testID={testID}
      style={[
        {
          width,
          height,
          borderRadius,
          backgroundColor: palette[tone],
          opacity,
        },
        style,
      ]}
    />
  );
}

function StandaloneSkeletonBox({
  animated = true,
  ...rest
}: SkeletonBoxProps) {
  const opacity = usePulseAnimation(animated);
  return <AnimatedSkeletonBox {...rest} opacity={opacity} />;
}

/**
 * Базовий прямокутний блок-заглушка з плавною пульсацією.
 */
export function SkeletonBox({
  animated = true,
  ...rest
}: SkeletonBoxProps) {
  const sharedPulse = useContext(SkeletonPulseContext);
  if (sharedPulse !== null) {
    return <AnimatedSkeletonBox {...rest} opacity={sharedPulse} />;
  }
  return <StandaloneSkeletonBox {...rest} animated={animated} />;
}

export interface SkeletonCircleProps {
  size: number;
  tone?: SkeletonTone;
  animated?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

/**
 * Кругла заглушка для аватарів, іконок та бейджів.
 */
export function SkeletonCircle({
  size,
  tone = 'base',
  animated = true,
  style,
  testID,
}: SkeletonCircleProps) {
  return (
    <SkeletonBox
      width={size}
      height={size}
      borderRadius={size / 2}
      tone={tone}
      animated={animated}
      style={style}
      testID={testID}
    />
  );
}

export interface SkeletonLineProps {
  width?: DimensionValue;
  height?: number;
  tone?: SkeletonTone;
  animated?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

/**
 * Текстова лінія-заглушка для заголовків та описів.
 */
export function SkeletonLine({
  width = '100%',
  height = 14,
  tone = 'base',
  animated = true,
  style,
  testID,
}: SkeletonLineProps) {
  const borderRadius = typeof height === 'number' ? Math.max(4, Math.round(height / 2)) : 7;
  return (
    <SkeletonBox
      width={width}
      height={height}
      borderRadius={borderRadius}
      tone={tone}
      animated={animated}
      style={style}
      testID={testID}
    />
  );
}

