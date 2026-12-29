import { Animated } from 'react-native';
import {
  TELEGRAM_TAB_PILL_SPRING,
  TELEGRAM_TAB_TRANSITION_SPEC,
  createTelegramFadeScreenOptions,
  createTelegramModalScreenOptions,
  createTelegramStackOptions,
  telegramTabSceneInterpolator,
} from '../telegram-transitions';

describe('telegram-transitions', () => {
  it('createTelegramStackOptions configures ios_from_right push with full-screen swipe back', () => {
    const opts = createTelegramStackOptions('#08100c');
    expect(opts.headerShown).toBe(false);
    expect(opts.animation).toBe('ios_from_right');
    expect(opts.animationDuration).toBe(280);
    expect(opts.gestureEnabled).toBe(true);
    expect(opts.fullScreenGestureEnabled).toBe(true);
    expect(opts.fullScreenGestureShadowEnabled).toBe(true);
    expect(opts.contentStyle).toEqual({ backgroundColor: '#08100c' });
  });

  it('createTelegramModalScreenOptions configures slide_from_bottom with gesture disabled', () => {
    const opts = createTelegramModalScreenOptions('#08100c');
    expect(opts.headerShown).toBe(false);
    expect(opts.animation).toBe('slide_from_bottom');
    expect(opts.gestureEnabled).toBe(false);
    expect(opts.contentStyle).toEqual({ backgroundColor: '#08100c' });
  });

  it('createTelegramFadeScreenOptions configures smooth fade transition', () => {
    const opts = createTelegramFadeScreenOptions('#08100c');
    expect(opts.headerShown).toBe(false);
    expect(opts.animation).toBe('fade');
    expect(opts.contentStyle).toEqual({ backgroundColor: '#08100c' });
  });

  it('exposes valid tab transition spec, spring config, and directional scene interpolator', () => {
    expect(TELEGRAM_TAB_TRANSITION_SPEC.animation).toBe('timing');
    expect(TELEGRAM_TAB_TRANSITION_SPEC.config.duration).toBe(240);
    expect(TELEGRAM_TAB_PILL_SPRING.damping).toBeGreaterThan(0);
    expect(TELEGRAM_TAB_PILL_SPRING.stiffness).toBeGreaterThan(0);

    const progress = new Animated.Value(0);
    const result = telegramTabSceneInterpolator({ current: { progress } });
    expect(result.sceneStyle).toBeDefined();
    const styleObj = result.sceneStyle as {
      opacity: unknown;
      transform: { translateX?: unknown; scale?: unknown }[];
    };
    expect(styleObj.opacity).toBeDefined();
    expect(styleObj.transform).toHaveLength(2);
    expect(styleObj.transform[0]).toHaveProperty('translateX');
    expect(styleObj.transform[1]).toHaveProperty('scale');
  });
});
