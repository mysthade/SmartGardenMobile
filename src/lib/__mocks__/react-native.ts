import React from 'react';

export const StyleSheet = {
  create<T extends Record<string, unknown>>(styles: T): T {
    return styles;
  },
  absoluteFill: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 } as const,
  hairlineWidth: 1,
};

export const Platform = {
  OS: 'ios' as const,
  select: <T>(obj: { ios?: T; android?: T; default?: T }): T | undefined => obj.ios ?? obj.default,
};

export const useWindowDimensions = () => ({ width: 390, height: 844, scale: 3, fontScale: 1 });
export const useColorScheme = () => 'light' as const;

export const Keyboard = {
  dismiss: jest.fn(),
  addListener: jest.fn(() => ({ remove: jest.fn() })),
};

export const AppState = {
  currentState: 'active' as const,
  addEventListener: jest.fn(() => ({ remove: jest.fn() })),
};

export const Alert = {
  alert: jest.fn(),
};

function createMockComponent(name: string) {
  const Component = React.forwardRef<unknown, Record<string, unknown>>((props, ref) => {
    return React.createElement(name, { ...props, ref });
  });
  Component.displayName = name;
  return Component;
}

export const View = createMockComponent('View');
export const Text = createMockComponent('Text');
export const Image = createMockComponent('Image');
export const TextInput = createMockComponent('TextInput');
export const Pressable = React.forwardRef<unknown, Record<string, unknown>>((props, ref) => {
  const resolvedStyle =
    typeof props.style === 'function' ? props.style({ pressed: false }) : props.style;
  return React.createElement('Pressable', { ...props, style: resolvedStyle, ref });
});
Pressable.displayName = 'Pressable';
export const ScrollView = createMockComponent('ScrollView');
export const KeyboardAvoidingView = createMockComponent('KeyboardAvoidingView');
export const TouchableWithoutFeedback = createMockComponent('TouchableWithoutFeedback');
export const ActivityIndicator = createMockComponent('ActivityIndicator');
export const Modal = createMockComponent('Modal');

class MockAnimatedValue {
  private value: number;
  constructor(value: number) {
    this.value = value;
  }
  setValue(next: number) {
    this.value = next;
  }
  interpolate() {
    return this.value;
  }
  toString() {
    return String(this.value);
  }
}

export const Easing = {
  ease: (t: number) => t,
  linear: (t: number) => t,
  inOut: (fn: (t: number) => number) => fn,
  out: (fn: (t: number) => number) => fn,
  bezier: () => (t: number) => t,
};

const createAnimation = () => ({
  start: jest.fn(),
  stop: jest.fn(),
  reset: jest.fn(),
});

export const Animated = {
  Value: MockAnimatedValue,
  View: createMockComponent('AnimatedView'),
  Text: createMockComponent('AnimatedText'),
  timing: jest.fn(() => createAnimation()),
  sequence: jest.fn(() => createAnimation()),
  loop: jest.fn(() => createAnimation()),
  parallel: jest.fn(() => createAnimation()),
};
