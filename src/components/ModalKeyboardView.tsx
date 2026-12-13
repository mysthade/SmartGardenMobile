import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import {
  Keyboard,
  KeyboardAvoidingView,
  type LayoutChangeEvent,
  Platform,
  type StyleProp,
  View,
  type ViewStyle,
} from 'react-native';

export interface ModalKeyboardViewProps {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}

/**
 * Computes additional bottom padding needed on Android so a modal or screen
 * lifts above the soft keyboard without double-padding when the OS resizes the window.
 */
export function computeAndroidKeyboardPadding(
  initialHeight: number,
  currentHeight: number,
  keyboardHeight: number,
): number {
  if (keyboardHeight <= 0) {
    return 0;
  }
  if (initialHeight <= 0 || currentHeight <= 0) {
    return Math.round(keyboardHeight);
  }
  const shrunkBy = Math.max(0, initialHeight - currentHeight);
  return Math.max(0, Math.round(keyboardHeight - shrunkBy));
}

/**
 * Wraps modal overlays and full-screen forms so inputs remain visible above
 * the soft keyboard on both iOS and Android (including Android 15/16 edge-to-edge Dialogs).
 */
export function ModalKeyboardView({ children, style }: ModalKeyboardViewProps) {
  const initialHeightRef = useRef(0);
  const currentHeightRef = useRef(0);
  const keyboardHeightRef = useRef(0);
  const [keyboardPadding, setKeyboardPadding] = useState(0);

  const syncPadding = useCallback(() => {
    const next = computeAndroidKeyboardPadding(
      initialHeightRef.current,
      currentHeightRef.current,
      keyboardHeightRef.current,
    );
    setKeyboardPadding(next);
  }, []);

  useEffect(() => {
    if (Platform.OS !== 'android') {
      return;
    }

    const initialMetrics =
      typeof Keyboard.metrics === 'function' ? Keyboard.metrics() : undefined;
    if (initialMetrics && initialMetrics.height > 0) {
      keyboardHeightRef.current = initialMetrics.height;
      syncPadding();
    }

    const showSub = Keyboard.addListener('keyboardDidShow', (event) => {
      const h = event.endCoordinates?.height ?? 0;
      keyboardHeightRef.current = h > 0 ? h : 0;
      syncPadding();
    });

    const hideSub = Keyboard.addListener('keyboardDidHide', () => {
      keyboardHeightRef.current = 0;
      syncPadding();
    });

    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, [syncPadding]);

  const handleLayout = useCallback(
    (event: LayoutChangeEvent) => {
      const { height } = event.nativeEvent.layout;
      currentHeightRef.current = height;
      if (keyboardHeightRef.current === 0 || initialHeightRef.current === 0) {
        initialHeightRef.current = height;
      }
      syncPadding();
    },
    [syncPadding],
  );

  if (Platform.OS === 'ios') {
    return (
      <KeyboardAvoidingView style={[{ flex: 1 }, style]} behavior="padding">
        {children}
      </KeyboardAvoidingView>
    );
  }

  return (
    <View
      onLayout={handleLayout}
      style={[{ flex: 1, paddingBottom: keyboardPadding }, style]}
    >
      {children}
    </View>
  );
}
