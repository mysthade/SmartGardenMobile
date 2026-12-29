import { memo, type ReactNode } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, {
  Circle,
  Defs,
  Ellipse,
  LinearGradient as SvgLinearGradient,
  Path,
  RadialGradient,
  Rect,
  Stop,
} from 'react-native-svg';
import { ChevronRight } from 'lucide-react-native';
import { useTheme } from '@/src/theme/theme-context';

export type GlassVariant = 'neutral' | 'emerald' | 'blue' | 'amber' | 'danger';
export type BotanicalDecor = 'leaf' | 'wave' | 'trees' | 'none';

/**
 * Повноекранний ботанічний фон у стилі Obsidian Glassmorphism (темна)
 * або м'якого світло-шавлієвого градієнта (світла).
 */
export const BotanicalBackdrop = memo(function BotanicalBackdrop({
  children,
  style,
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const { theme } = useTheme();
  const isDark = theme.name === 'dark';

  return (
    <View style={[styles.backdropRoot, { backgroundColor: theme.bg }, style]}>
      <LinearGradient
        colors={
          isDark
            ? ['#0d1812', '#070b09', '#050806']
            : ['#e7f4ec', '#f6faf6', '#eff7f2']
        }
        locations={[0, 0.38, 1]}
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
      />
      <Svg
        width="100%"
        height="100%"
        viewBox="0 0 390 844"
        preserveAspectRatio="xMidYMid slice"
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
      >
        <Defs>
          <RadialGradient id="bgGlowTL" cx="15%" cy="4%" r="48%">
            <Stop
              offset="0"
              stopColor={isDark ? '#27a359' : '#38d978'}
              stopOpacity={isDark ? '0.22' : '0.16'}
            />
            <Stop offset="1" stopColor={isDark ? '#070b09' : '#f6faf6'} stopOpacity="0" />
          </RadialGradient>
          <RadialGradient id="bgGlowMR" cx="98%" cy="32%" r="42%">
            <Stop
              offset="0"
              stopColor={isDark ? '#23824b' : '#2f8f57'}
              stopOpacity={isDark ? '0.14' : '0.10'}
            />
            <Stop offset="1" stopColor={isDark ? '#070b09' : '#f6faf6'} stopOpacity="0" />
          </RadialGradient>
          <RadialGradient id="bgGlowBL" cx="10%" cy="88%" r="44%">
            <Stop
              offset="0"
              stopColor={isDark ? '#1a5f38' : '#3fae6d'}
              stopOpacity={isDark ? '0.12' : '0.09'}
            />
            <Stop offset="1" stopColor={isDark ? '#070b09' : '#f6faf6'} stopOpacity="0" />
          </RadialGradient>
        </Defs>
        <Rect x={0} y={0} width={390} height={844} fill="url(#bgGlowTL)" />
        <Rect x={0} y={0} width={390} height={844} fill="url(#bgGlowMR)" />
        <Rect x={0} y={0} width={390} height={844} fill="url(#bgGlowBL)" />
        {/* Тонкі ботанічні дуги вгорі ліворуч */}
        <Path
          d="M-20,60 C60,10 120,-10 170,-30 L-30,-30 Z"
          fill={isDark ? '#1f6e42' : '#2f8f57'}
          opacity={isDark ? 0.16 : 0.08}
        />
        <Path
          d="M-10,120 C55,60 95,25 130,-20"
          stroke={isDark ? '#4ee88a' : '#2f8f57'}
          strokeWidth={1}
          fill="none"
          opacity={isDark ? 0.12 : 0.09}
        />
        {/* Тонка органічна дуга праворуч */}
        <Path
          d="M410,160 C350,200 340,290 410,360 Z"
          fill={isDark ? '#27a359' : '#3fae6d'}
          opacity={isDark ? 0.10 : 0.06}
        />
      </Svg>
      {children}
    </View>
  );
});

function getGlassPalette(
  variant: GlassVariant,
  isDark: boolean,
): { colors: [string, string]; borderColor: string } {
  if (isDark) {
    switch (variant) {
      case 'emerald':
        return { colors: ['#153022', '#0c1310'], borderColor: '#254a35' };
      case 'blue':
        return { colors: ['#122940', '#0a1219'], borderColor: '#22476b' };
      case 'amber':
        return { colors: ['#2b2010', '#110f0b'], borderColor: '#4e391b' };
      case 'danger':
        return { colors: ['#2e1717', '#130c0c'], borderColor: '#562929' };
      case 'neutral':
      default:
        return { colors: ['#16211c', '#0e1411'], borderColor: '#26362d' };
    }
  }
  switch (variant) {
    case 'emerald':
      return { colors: ['#ecf8f0', '#ffffff'], borderColor: '#cde5d5' };
    case 'blue':
      return { colors: ['#eaf4fd', '#ffffff'], borderColor: '#c5def5' };
    case 'amber':
      return { colors: ['#fef6e6', '#ffffff'], borderColor: '#f4ddb0' };
    case 'danger':
      return { colors: ['#fdeded', '#ffffff'], borderColor: '#f4c7c7' };
    case 'neutral':
    default:
      return { colors: ['#ffffff', '#f5faf7'], borderColor: '#dceae0' };
  }
}

/**
 * Скляна градієнтна картка із необовʼязковою акцентною смужкою зліва
 * та делікатним ботанічним силуетом у правому нижньому куті.
 */
export const GlassCard = memo(function GlassCard({
  children,
  variant = 'neutral',
  accentBar = false,
  botanicalDecor = 'none',
  borderRadius = 20,
  style,
}: {
  children: ReactNode;
  variant?: GlassVariant;
  accentBar?: boolean | string;
  botanicalDecor?: BotanicalDecor;
  borderRadius?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const { theme } = useTheme();
  const isDark = theme.name === 'dark';
  const palette = getGlassPalette(variant, isDark);
  const barColor =
    typeof accentBar === 'string' ? accentBar : accentBar ? theme.glow : null;

  return (
    <View
      style={[
        styles.glassCardOuter,
        {
          borderRadius,
          borderColor: palette.borderColor,
          shadowOpacity: isDark ? 0.35 : 0.06,
        },
        style,
      ]}
    >
      <LinearGradient
        colors={palette.colors}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[StyleSheet.absoluteFill, { borderRadius: Math.max(0, borderRadius - 1) }]}
        pointerEvents="none"
      />
      {botanicalDecor !== 'none' ? (
        <View style={StyleSheet.absoluteFill} pointerEvents="none">
          {botanicalDecor === 'trees' ? (
            <Svg
              width="100%"
              height="100%"
              viewBox="0 0 220 110"
              preserveAspectRatio="xMaxYMax slice"
            >
              {/* М'які пагорби */}
              <Path
                d="M72,110 C104,88 134,84 166,90 C186,94 205,86 220,76 L220,110 Z"
                fill={isDark ? '#185431' : '#2f8f57'}
                opacity={isDark ? 0.22 : 0.08}
              />
              <Path
                d="M112,110 C140,94 176,92 220,100 L220,110 Z"
                fill={isDark ? '#27a359' : '#2f8f57'}
                opacity={isDark ? 0.14 : 0.06}
              />
              {/* Стовбури дерев */}
              <Rect x={144} y={76} width={2.2} height={18} rx={1} fill={isDark ? '#38d978' : '#2f8f57'} opacity={isDark ? 0.16 : 0.08} />
              <Rect x={165} y={66} width={2.6} height={28} rx={1} fill={isDark ? '#38d978' : '#2f8f57'} opacity={isDark ? 0.18 : 0.09} />
              <Rect x={186} y={74} width={2.2} height={20} rx={1} fill={isDark ? '#38d978' : '#2f8f57'} opacity={isDark ? 0.16 : 0.08} />
              <Rect x={204} y={68} width={2.4} height={24} rx={1} fill={isDark ? '#38d978' : '#2f8f57'} opacity={isDark ? 0.14 : 0.07} />
              {/* Крони стилізованих дерев */}
              <Ellipse cx={145} cy={70} rx={9} ry={13} fill={isDark ? '#27a359' : '#2f8f57'} opacity={isDark ? 0.2 : 0.1} />
              <Ellipse cx={166} cy={58} rx={12} ry={17} fill={isDark ? '#38d978' : '#2f8f57'} opacity={isDark ? 0.15 : 0.09} />
              <Ellipse cx={166} cy={59} rx={8} ry={12} fill={isDark ? '#27a359' : '#2f8f57'} opacity={isDark ? 0.18 : 0.07} />
              <Ellipse cx={187} cy={68} rx={10} ry={14} fill={isDark ? '#185431' : '#2f8f57'} opacity={isDark ? 0.22 : 0.11} />
              <Ellipse cx={205} cy={62} rx={11} ry={15} fill={isDark ? '#27a359' : '#2f8f57'} opacity={isDark ? 0.16 : 0.08} />
            </Svg>
          ) : (
            <Svg
              width="100%"
              height="100%"
              viewBox="0 0 180 100"
              preserveAspectRatio="xMaxYMax slice"
            >
              {botanicalDecor === 'leaf' ? (
                <>
                  <Path
                    d="M115,100 C125,70 150,55 180,50 L180,100 Z"
                    fill={isDark ? '#38d978' : '#2f8f57'}
                    opacity={isDark ? 0.09 : 0.06}
                  />
                  <Path
                    d="M140,100 C148,80 164,70 180,68"
                    stroke={isDark ? '#4ee88a' : '#2f8f57'}
                    strokeWidth={1.2}
                    fill="none"
                    opacity={isDark ? 0.14 : 0.09}
                  />
                </>
              ) : (
                <>
                  <Path
                    d="M90,100 C120,75 150,82 180,55 L180,100 Z"
                    fill={isDark ? '#38d978' : '#2f8f57'}
                    opacity={isDark ? 0.07 : 0.05}
                  />
                  <Path
                    d="M105,100 C130,82 155,86 180,68"
                    stroke={isDark ? '#4ee88a' : '#2f8f57'}
                    strokeWidth={1}
                    fill="none"
                    opacity={isDark ? 0.12 : 0.08}
                  />
                </>
              )}
            </Svg>
          )}
        </View>
      ) : null}
      {barColor ? (
        <View
          style={[
            styles.accentBar,
            {
              backgroundColor: barColor,
              shadowColor: barColor,
              opacity: isDark ? 0.92 : 0.85,
            },
          ]}
          pointerEvents="none"
        />
      ) : null}
      {children}
    </View>
  );
});

/** Кругла скляна кнопка з іконкою (Налаштування / Назад). */
export const CircleIconButton = memo(function CircleIconButton({
  children,
  onPress,
  accessibilityLabel,
  size = 42,
  style,
}: {
  children: ReactNode;
  onPress: () => void;
  accessibilityLabel?: string;
  size?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const { theme } = useTheme();
  const isDark = theme.name === 'dark';

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      hitSlop={6}
      style={({ pressed }) => [
        styles.circleBtn,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: isDark ? '#131d18' : '#ffffff',
          borderColor: isDark ? '#26362d' : '#dceae0',
          opacity: pressed ? 0.78 : 1,
        },
        style,
      ]}
    >
      {children}
    </Pressable>
  );
});

/** Компактна кругла стрілка праворуч у стилі референсу. */
export const ChevronCircle = memo(function ChevronCircle({
  size = 26,
  color,
}: {
  size?: number;
  color?: string;
}) {
  const { theme } = useTheme();
  const isDark = theme.name === 'dark';

  return (
    <View
      style={[
        styles.chevronCircle,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: isDark ? 'rgba(255,255,255,0.07)' : 'rgba(20,32,26,0.06)',
          borderColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(20,32,26,0.07)',
        },
      ]}
    >
      <ChevronRight size={Math.round(size * 0.56)} color={color ?? theme.tx} strokeWidth={2.4} />
    </View>
  );
});

/** Смарагдова капсульна кнопка («Детальніше →»). */
export const PillBadgeButton = memo(function PillBadgeButton({
  label,
  onPress,
  accessibilityLabel,
}: {
  label: string;
  onPress: () => void;
  accessibilityLabel?: string;
}) {
  const { theme } = useTheme();
  const isDark = theme.name === 'dark';

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      onPress={onPress}
      hitSlop={6}
      style={({ pressed }) => [
        styles.pillBtn,
        {
          backgroundColor: isDark ? '#12291c' : '#e7f6ec',
          borderColor: isDark ? '#285e3e' : '#b7dfc5',
          opacity: pressed ? 0.78 : 1,
        },
      ]}
    >
      <Text
        style={[styles.pillBtnText, { color: theme.glow }]}
        maxFontSizeMultiplier={1.2}
      >
        {label}
      </Text>
    </Pressable>
  );
});

/** Декоративний SVG-ескіз саду для карток «Мої сади» (без зовнішніх картинок). */
export const GardenArtThumbnail = memo(function GardenArtThumbnail({
  width = 64,
  height = 48,
  variant = 0,
}: {
  width?: number;
  height?: number;
  variant?: number;
}) {
  const alt = variant % 2 === 1;
  return (
    <View style={[styles.thumbWrap, { width, height }]}>
      <Svg width={width} height={height} viewBox="0 0 64 48">
        <Defs>
          <SvgLinearGradient id={`sky-${alt ? 'b' : 'a'}`} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={alt ? '#68a2c8' : '#7cb4d8'} />
            <Stop offset="1" stopColor={alt ? '#cfe8d2' : '#d6edd8'} />
          </SvgLinearGradient>
        </Defs>
        <Rect x={0} y={0} width={64} height={48} fill={`url(#sky-${alt ? 'b' : 'a'})`} />
        <Circle cx={alt ? 16 : 48} cy={12} r={5} fill="#ffe48f" opacity={0.9} />
        {/* Дальні пагорби */}
        <Path d="M0,34 Q18,22 36,30 T64,26 L64,48 L0,48 Z" fill="#4f995f" />
        {/* Будиночок/теплиця */}
        <Rect x={24} y={24} width={16} height={12} rx={1} fill="#efe5d5" />
        <Path d="M22,25 L32,17 L42,25 Z" fill="#9c5c3e" />
        <Rect x={29} y={29} width={6} height={7} fill="#5e4332" />
        {/* Дерева і кущі */}
        <Circle cx={10} cy={24} r={11} fill="#2e6f3d" />
        <Circle cx={17} cy={28} r={8} fill="#3d8a4b" />
        <Circle cx={54} cy={23} r={11} fill="#276335" />
        <Circle cx={47} cy={29} r={8} fill="#469650" />
        {/* Газон / квіти */}
        <Path d="M0,38 Q22,33 44,39 T64,37 L64,48 L0,48 Z" fill="#2d7a40" />
        <Circle cx={14} cy={42} r={1.8} fill="#f7a8b8" />
        <Circle cx={22} cy={43} r={1.6} fill="#ffd966" />
        <Circle cx={46} cy={42} r={1.8} fill="#f7a8b8" />
        <Circle cx={52} cy={43} r={1.5} fill="#ffffff" />
      </Svg>
    </View>
  );
});

/** Велика кольорова ілюстрація погоди для геро-картки Дашборду. */
export const WeatherHeroGlyph = memo(function WeatherHeroGlyph({
  iconName,
  size = 52,
}: {
  iconName?: string;
  size?: number;
}) {
  const isRain = iconName === 'cloud-rain' || iconName === 'cloud-drizzle';
  const isSun = iconName === 'sun';
  const isPartly = iconName === 'cloud-sun' || !iconName;
  const isStorm = iconName === 'cloud-lightning';
  const isSnow = iconName === 'cloud-snow';

  return (
    <Svg width={size} height={size} viewBox="0 0 64 64">
      <Defs>
        <SvgLinearGradient id="cloudGrad" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#ffffff" />
          <Stop offset="1" stopColor="#b8c9d4" />
        </SvgLinearGradient>
        <RadialGradient id="sunGrad" cx="45%" cy="40%" r="55%">
          <Stop offset="0" stopColor="#fff2a6" />
          <Stop offset="1" stopColor="#f59e0b" />
        </RadialGradient>
      </Defs>

      {(isSun || isPartly) ? (
        <Circle cx={isSun ? 32 : 42} cy={isSun ? 32 : 22} r={isSun ? 14 : 11} fill="url(#sunGrad)" />
      ) : null}

      {!isSun ? (
        <Path
          d="M18,40 H46 A10,10 0 0,0 46,20 A14,14 0 0,0 20,21 A9,9 0 0,0 18,40 Z"
          fill="url(#cloudGrad)"
        />
      ) : null}

      {isRain ? (
        <>
          <Ellipse cx={22} cy={49} rx={2.5} ry={4.2} fill="#38bdf8" />
          <Ellipse cx={32} cy={53} rx={2.5} ry={4.2} fill="#0ea5e9" />
          <Ellipse cx={42} cy={49} rx={2.5} ry={4.2} fill="#38bdf8" />
        </>
      ) : null}

      {isStorm ? (
        <Path d="M33,40 L26,52 H32 L29,60 L40,46 H34 Z" fill="#facc15" />
      ) : null}

      {isSnow ? (
        <>
          <Circle cx={22} cy={49} r={2.6} fill="#e0f2fe" />
          <Circle cx={32} cy={53} r={2.6} fill="#bae6fd" />
          <Circle cx={42} cy={49} r={2.6} fill="#e0f2fe" />
        </>
      ) : null}
    </Svg>
  );
});

const styles = StyleSheet.create({
  backdropRoot: {
    flex: 1,
  },
  glassCardOuter: {
    borderWidth: 1,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowRadius: 16,
    elevation: 4,
  },
  accentBar: {
    position: 'absolute',
    left: 0,
    top: 10,
    bottom: 10,
    width: 4,
    borderTopRightRadius: 4,
    borderBottomRightRadius: 4,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.7,
    shadowRadius: 6,
  },
  circleBtn: {
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chevronCircle: {
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  pillBtn: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 13,
    paddingVertical: 6,
    flexShrink: 0,
  },
  pillBtnText: {
    fontSize: 12,
    fontWeight: '700',
  },
  thumbWrap: {
    borderRadius: 12,
    overflow: 'hidden',
    flexShrink: 0,
  },
});

