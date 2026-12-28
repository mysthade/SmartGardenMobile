import { forwardRef, type ReactNode } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  type ReturnKeyTypeOptions,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  type TextInputInstance,
  View,
} from 'react-native';
import { useI18n } from '@/src/i18n';
import { useTheme } from '@/src/theme/theme-context';
import { AuthBackground, AuthSheet, AuthTopBar } from './auth-chrome';
import { SproutBadge } from './sprout-badge';

export interface AuthFieldProps {
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
  leadingIcon: ReactNode;
  error?: string;
  success?: boolean;
  successMessage?: string;
  focused: boolean;
  onFocus: () => void;
  onBlur: () => void;
  keyboardType?: 'default' | 'email-address';
  autoCapitalize?: 'none' | 'sentences' | 'words' | 'characters';
  autoComplete?: 'email' | 'password' | 'new-password' | 'name';
  autoCorrect?: boolean;
  maxLength?: number;
  secureTextEntry?: boolean;
  textContentType?: 'emailAddress' | 'password' | 'newPassword' | 'name';
  returnKeyType?: ReturnKeyTypeOptions;
  onSubmitEditing?: () => void;
  trailing?: ReactNode;
  testID?: string;
}

/**
 * Поле форми auth-екранів: лейбл (--mu) + "коробка" з іконкою зліва,
 * рамка --bd 1.5, фон --bg, підсвітка --ac у фокусі або при успіху, червона рамка при помилці.
 */
export const AuthField = forwardRef<TextInputInstance, AuthFieldProps>(function AuthField(props, ref) {
  const { theme } = useTheme();
  const {
    label,
    leadingIcon,
    error,
    success,
    successMessage,
    focused,
    trailing,
    testID,
    ...inputProps
  } = props;
  const borderColor = error
    ? theme.danger
    : success
      ? theme.ac
      : focused
        ? theme.ac
        : theme.bd;
  return (
    <View style={styles.fieldWrap}>
      <Text style={[styles.label, { color: theme.mu }]} maxFontSizeMultiplier={1.3}>
        {label}
      </Text>
      <View
        style={[
          styles.box,
          {
            backgroundColor: theme.bg,
            borderColor,
            ...((focused || success) && !error ? { borderWidth: 2 } : {}),
          },
        ]}
      >
        {typeof leadingIcon === 'string' ? (
          <Text style={styles.leadingIcon}>{leadingIcon}</Text>
        ) : (
          <View style={styles.leadingIconWrap}>{leadingIcon}</View>
        )}
        <TextInput
          ref={ref}
          style={[styles.input, { color: theme.tx }]}
          placeholderTextColor={theme.mu}
          accessibilityLabel={label}
          maxFontSizeMultiplier={1.3}
          testID={testID}
          {...inputProps}
        />
        {trailing}
      </View>
      {error ? (
        <Text
          style={[styles.error, { color: theme.danger }]}
          maxFontSizeMultiplier={1.3}
          testID={testID ? `${testID}-error` : undefined}
        >
          {error}
        </Text>
      ) : successMessage ? (
        <Text
          style={[styles.success, { color: theme.ac }]}
          maxFontSizeMultiplier={1.3}
          testID={testID ? `${testID}-success` : undefined}
        >
          {successMessage}
        </Text>
      ) : null}
    </View>
  );
});

/** Тонка кнопка-око для пароля 👁️/🙈. */
export function PasswordVisibilityToggle({
  visible,
  onToggle,
}: {
  visible: boolean;
  onToggle: () => void;
}) {
  const { t } = useI18n();
  return (
    <Pressable
      onPress={onToggle}
      accessibilityRole="button"
      accessibilityLabel={visible ? t('auth.password.hide') : t('auth.password.show')}
      hitSlop={10}
      style={styles.eye}
    >
      <Text style={styles.eyeText}>{visible ? '🙈' : '👁️'}</Text>
    </Pressable>
  );
}

/** Заголовок картки: h1 (--tx) + підзаголовок (--mu). */
export function AuthSheetHeader({ title, subtitle }: { title: string; subtitle: string }) {
  const { theme } = useTheme();
  return (
    <View>
      <Text style={[styles.title, { color: theme.tx }]} maxFontSizeMultiplier={1.3}>
        {title}
      </Text>
      <Text style={[styles.subtitle, { color: theme.mu }]} maxFontSizeMultiplier={1.3}>
        {subtitle}
      </Text>
    </View>
  );
}

/** Текст помилки форми (серверної) кольором danger. */
export function AuthFormError({ message }: { message: string }) {
  const { theme } = useTheme();
  return (
    <Text style={[styles.formError, { color: theme.danger }]} maxFontSizeMultiplier={1.3}>
      {message}
    </Text>
  );
}

export interface AuthScreenShellProps {
  hero: ReactNode;
  children: ReactNode;
  topBar?: ReactNode;
}

/**
 * Спільний каркас auth-екрана: фон + топбар-наповнювач + ScrollView + картка.
 * Клавіатуру обробляє KeyboardAvoidingView (iOS padding, Android — нічого).
 */
export function AuthScreenShell({ hero, children, topBar }: AuthScreenShellProps) {
  return (
    <AuthBackground>
      {topBar ? <AuthTopBar>{topBar}</AuthTopBar> : null}
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={0}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          bounces={false}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.hero}>{hero}</View>
          <AuthSheet>{children}</AuthSheet>
        </ScrollView>
      </KeyboardAvoidingView>
    </AuthBackground>
  );
}

export { SproutBadge };

const styles = StyleSheet.create({
  flex: { flex: 1 },
  scrollContent: { flexGrow: 1 },
  hero: { alignItems: 'center', paddingHorizontal: 24, paddingTop: 8, paddingBottom: 16 },
  fieldWrap: { marginTop: 9 },
  label: { fontSize: 12, fontWeight: '700', marginBottom: 4 },
  box: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.5,
    borderRadius: 12,
    paddingHorizontal: 12,
    minHeight: 44,
  },
  leadingIcon: { fontSize: 16, marginRight: 8 },
  leadingIconWrap: { marginRight: 8, justifyContent: 'center', alignItems: 'center' },
  input: { flex: 1, fontSize: 15, paddingVertical: 8 },
  eye: { padding: 4, marginLeft: 4 },
  eyeText: { fontSize: 17 },
  error: { fontSize: 12, marginTop: 3 },
  success: { fontSize: 12, marginTop: 3, fontWeight: '600' },
  title: { fontSize: 21, fontWeight: '800' },
  subtitle: { fontSize: 13, lineHeight: 17, marginTop: 3 },
  formError: { fontSize: 12, marginTop: 6 },
});
