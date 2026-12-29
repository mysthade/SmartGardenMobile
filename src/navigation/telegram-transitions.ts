import { Easing, type Animated, type StyleProp, type ViewStyle } from 'react-native';

/**
 * Signature Telegram fast-out, smooth-settle cubic-bezier easing curve.
 * Mirrors Telegram iOS/Android push & tab transition feel.
 */
export const TELEGRAM_EASING = Easing.bezier(0.22, 1, 0.36, 1);

/** Spring config for the sliding active capsule in the bottom tab bar. */
export const TELEGRAM_TAB_PILL_SPRING = {
  damping: 24,
  stiffness: 300,
  mass: 0.85,
} as const;

export const TELEGRAM_TAB_TRANSITION_SPEC = {
  animation: 'timing' as const,
  config: {
    duration: 240,
    easing: TELEGRAM_EASING,
  },
};

export function telegramTabSceneInterpolator({
  current,
}: {
  current: { progress: Animated.Value };
}): { sceneStyle: Animated.WithAnimatedValue<StyleProp<ViewStyle>> } {
  return {
    sceneStyle: {
      opacity: current.progress.interpolate({
        inputRange: [-1, 0, 1],
        outputRange: [0, 1, 0],
        extrapolate: 'clamp',
      }),
      transform: [
        {
          translateX: current.progress.interpolate({
            inputRange: [-1, 0, 1],
            outputRange: [-44, 0, 44],
            extrapolate: 'clamp',
          }),
        },
        {
          scale: current.progress.interpolate({
            inputRange: [-1, 0, 1],
            outputRange: [0.975, 1, 0.975],
            extrapolate: 'clamp',
          }),
        },
      ],
    },
  };
}

/**
 * Default Telegram-style right-to-left parallax push with full-screen swipe-back gesture.
 * Uses `ios_from_right` so both iOS and Android get the same silky slide+parallax feel.
 */
export function createTelegramStackOptions(bgColor: string) {
  return {
    headerShown: false,
    animation: 'ios_from_right' as const,
    animationDuration: 280,
    gestureEnabled: true,
    fullScreenGestureEnabled: true,
    fullScreenGestureShadowEnabled: true,
    contentStyle: { backgroundColor: bgColor },
  };
}

/**
 * Slide-up presentation for full-screen interactive canvas editors (zone editor, planner).
 * Disables horizontal pop gesture so panning/dragging on the canvas never dismisses the screen.
 */
export function createTelegramModalScreenOptions(bgColor: string) {
  return {
    headerShown: false,
    animation: 'slide_from_bottom' as const,
    animationDuration: 280,
    gestureEnabled: false,
    contentStyle: { backgroundColor: bgColor },
  };
}

/**
 * Smooth cross-fade transition for auth/boot/offline flow boundaries.
 */
export function createTelegramFadeScreenOptions(bgColor: string) {
  return {
    headerShown: false,
    animation: 'fade' as const,
    animationDuration: 240,
    contentStyle: { backgroundColor: bgColor },
  };
}

