import type { ReactNode } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

export interface ModalKeyboardViewProps {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}

/**
 * Wraps modal overlays so inputs remain visible above the soft keyboard on iOS and Android.
 */
export function ModalKeyboardView({ children, style }: ModalKeyboardViewProps) {
  return (
    <KeyboardAvoidingView
      style={[{ flex: 1 }, style]}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      {children}
    </KeyboardAvoidingView>
  );
}

