import { loginSchema, passwordSchema } from '@smart-garden/validation';
import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { Alert, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import {
  AuthField,
  AuthFormError,
  AuthScreenLayout,
  AuthSheetHeader,
  AuthSwitchRow,
  PasswordVisibilityToggle,
} from '@/src/components/auth';
import { ModalKeyboardView } from '@/src/components/ModalKeyboardView';
import { SubmitButton } from '@/src/components/auth/submit-button';
import { useAuth } from '@/src/features/auth/auth-context';
import { useModalSafePadding } from '@/src/hooks/use-responsive';
import { localizeValidationMessage, useI18n } from '@/src/i18n';
import { api } from '@/src/lib/api';
import { formatApiError } from '@/src/lib/api-errors';
import { useTheme } from '@/src/theme/theme-context';

type FieldErrors = Partial<Record<'email' | 'password', string>>;

export default function LoginScreen() {
  const { login } = useAuth();
  const { theme } = useTheme();
  const { t } = useI18n();
  const { insets, topPadding } = useModalSafePadding();
  const passwordRef = useRef<TextInput>(null);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [focusedField, setFocusedField] = useState<'email' | 'password' | null>(null);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Forgot password & email verification recovery modal
  const [recoveryMode, setRecoveryMode] = useState<'forgot' | 'verify' | null>(null);
  const [recoveryEmail, setRecoveryEmail] = useState('');
  const [recoveryCode, setRecoveryCode] = useState('');
  const [recoveryNewPass, setRecoveryNewPass] = useState('');
  const [recoveryBusy, setRecoveryBusy] = useState(false);
  const [recoveryMsg, setRecoveryMsg] = useState<string | null>(null);

  const onSubmit = async () => {
    if (submitting) {
      return;
    }
    setFormError(null);
    const parsed = loginSchema.safeParse({ email, password });
    if (!parsed.success) {
      const fieldErrors: FieldErrors = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0];
        if (key === 'email' || key === 'password') {
          fieldErrors[key] = localizeValidationMessage(issue.message, key);
        }
      }
      setErrors(fieldErrors);
      return;
    }
    setErrors({});
    setSubmitting(true);
    try {
      await login(parsed.data.email, parsed.data.password);
      router.replace('/dashboard');
    } catch (error) {
      setFormError(formatApiError(error, t('auth.login.failed')));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthScreenLayout onBack={() => router.replace('/welcome')} testID="login-screen">
      <AuthSheetHeader title={t('auth.login.title')} subtitle={t('auth.login.subtitle')} />

      <AuthField
        label={t('auth.login.emailLabel')}
        value={email}
        onChangeText={setEmail}
        placeholder={t('auth.login.emailPlaceholder')}
        leadingIcon="✉️"
        error={errors.email}
        focused={focusedField === 'email'}
        onFocus={() => setFocusedField('email')}
        onBlur={() => setFocusedField((f) => (f === 'email' ? null : f))}
        keyboardType="email-address"
        autoCapitalize="none"
        autoComplete="email"
        textContentType="emailAddress"
        returnKeyType="next"
        onSubmitEditing={() => passwordRef.current?.focus()}
        testID="login-email"
      />

      <AuthField
        ref={passwordRef}
        label={t('auth.login.passwordLabel')}
        value={password}
        onChangeText={setPassword}
        placeholder={t('auth.login.passwordPlaceholder')}
        leadingIcon="🔒"
        error={errors.password}
        focused={focusedField === 'password'}
        onFocus={() => setFocusedField('password')}
        onBlur={() => setFocusedField((f) => (f === 'password' ? null : f))}
        secureTextEntry={!showPassword}
        autoComplete="password"
        textContentType="password"
        returnKeyType="done"
        onSubmitEditing={() => void onSubmit()}
        testID="login-password"
        trailing={
          <PasswordVisibilityToggle
            visible={showPassword}
            onToggle={() => setShowPassword((v) => !v)}
          />
        }
      />

      {formError ? <AuthFormError message={formError} /> : null}
      {formError && formError.toLowerCase().includes('email') ? (
        <Pressable
          onPress={() => {
            setRecoveryEmail(email.trim());
            setRecoveryCode('');
            setRecoveryMsg(null);
            setRecoveryMode('verify');
          }}
          style={styles.forgotWrap}
        >
          <Text style={[styles.forgot, { color: theme.ac2 }]} maxFontSizeMultiplier={1.3}>
            {t('auth.login.verifyEmailLink')}
          </Text>
        </Pressable>
      ) : null}

      <Pressable
        onPress={() => {
          setRecoveryEmail(email.trim());
          setRecoveryCode('');
          setRecoveryNewPass('');
          setRecoveryMsg(null);
          setRecoveryMode('forgot');
        }}
        style={styles.forgotWrap}
      >
        <Text style={[styles.forgot, { color: theme.ac2 }]} maxFontSizeMultiplier={1.3}>
          {t('auth.login.forgotPasswordLink')}
        </Text>
      </Pressable>

      <SubmitButton
        title={t('auth.login.submit')}
        onPress={() => void onSubmit()}
        loading={submitting}
        testID="login-submit"
      />

      <AuthSwitchRow
        prefix={t('auth.login.noAccount')}
        action={t('auth.login.registerAction')}
        onPress={() => router.push('/register')}
      />

      {recoveryMode ? (
        <Modal
          visible
          transparent
          animationType="fade"
          onRequestClose={() => setRecoveryMode(null)}
        >
          <ModalKeyboardView>
            <View
              style={[
                styles.modalOverlay,
                { paddingTop: topPadding, paddingBottom: Math.max(insets.bottom, 16) },
              ]}
            >
            <View style={[styles.modalCard, { backgroundColor: theme.pn, borderColor: theme.bd }]}>
              <ScrollView
                keyboardShouldPersistTaps="handled"
                showsVerticalScrollIndicator={false}
                bounces={false}
                contentContainerStyle={{ gap: 10 }}
              >
              <Text style={[styles.modalTitle, { color: theme.tx }]}>
                {recoveryMode === 'forgot'
                  ? t('auth.recovery.forgotTitle')
                  : t('auth.recovery.verifyTitle')}
              </Text>
              <TextInput
                value={recoveryEmail}
                onChangeText={setRecoveryEmail}
                placeholder={t('auth.recovery.emailPlaceholder')}
                placeholderTextColor={theme.mu}
                keyboardType="email-address"
                autoCapitalize="none"
                style={[styles.modalInput, { color: theme.tx, borderColor: theme.bd, backgroundColor: theme.bg }]}
              />
              <Pressable
                disabled={recoveryBusy}
                onPress={async () => {
                  const target = recoveryEmail.trim().toLowerCase();
                  if (!target) {
                    Alert.alert(t('common.error'), t('auth.recovery.enterEmail'));
                    return;
                  }
                  setRecoveryBusy(true);
                  try {
                    const res =
                      recoveryMode === 'forgot'
                        ? await api.forgotPassword(target)
                        : await api.resendVerification(target);
                    setRecoveryMsg(res.message);
                  } catch (err) {
                    Alert.alert(t('common.error'), formatApiError(err, t('auth.recovery.sendCodeFailed')));
                  } finally {
                    setRecoveryBusy(false);
                  }
                }}
                style={[styles.modalOutlineBtn, { borderColor: theme.ac }]}
              >
                <Text style={[styles.modalOutlineText, { color: theme.ac }]}>
                  {t('auth.recovery.sendCode')}
                </Text>
              </Pressable>

              {recoveryMsg ? (
                <Text style={[styles.modalHint, { color: theme.ac }]}>{recoveryMsg}</Text>
              ) : null}

              <TextInput
                value={recoveryCode}
                onChangeText={setRecoveryCode}
                placeholder={t('auth.recovery.codePlaceholder')}
                placeholderTextColor={theme.mu}
                autoCapitalize="characters"
                autoCorrect={false}
                style={[styles.modalInput, { color: theme.tx, borderColor: theme.bd, backgroundColor: theme.bg }]}
              />

              {recoveryMode === 'forgot' ? (
                <TextInput
                  value={recoveryNewPass}
                  onChangeText={setRecoveryNewPass}
                  placeholder={t('auth.recovery.newPassPlaceholder')}
                  placeholderTextColor={theme.mu}
                  secureTextEntry
                  autoCapitalize="none"
                  style={[styles.modalInput, { color: theme.tx, borderColor: theme.bd, backgroundColor: theme.bg }]}
                />
              ) : null}

              <View style={styles.modalActions}>
                <Pressable
                  onPress={() => setRecoveryMode(null)}
                  style={[styles.modalCancelBtn, { borderColor: theme.bd }]}
                >
                  <Text style={{ color: theme.mu, fontWeight: '600' }}>{t('common.cancel')}</Text>
                </Pressable>
                <Pressable
                  disabled={recoveryBusy}
                  onPress={async () => {
                    const code = recoveryCode.trim();
                    if (code.length < 6) {
                      Alert.alert(t('common.error'), t('auth.recovery.enterCode'));
                      return;
                    }
                    if (recoveryMode === 'forgot') {
                      const p = passwordSchema.safeParse(recoveryNewPass);
                      if (!p.success) {
                        Alert.alert(
                          t('common.error'),
                          localizeValidationMessage(
                            p.error.issues[0]?.message ?? t('auth.recovery.invalidPassword'),
                            'password',
                          ),
                        );
                        return;
                      }
                    }
                    setRecoveryBusy(true);
                    try {
                      const scopedEmail = recoveryEmail.trim().toLowerCase() || undefined;
                      if (recoveryMode === 'forgot') {
                        await api.resetPassword(code, recoveryNewPass, scopedEmail);
                        Alert.alert(t('common.success'), t('auth.recovery.passwordUpdated'));
                      } else {
                        await api.verifyEmail(code, scopedEmail);
                        Alert.alert(t('common.success'), t('auth.recovery.emailVerified'));
                        setFormError(null);
                      }
                      setRecoveryMode(null);
                    } catch (err) {
                      Alert.alert(t('common.error'), formatApiError(err, t('auth.recovery.invalidCode')));
                    } finally {
                      setRecoveryBusy(false);
                    }
                  }}
                  style={[styles.modalSaveBtn, { backgroundColor: theme.ac }]}
                >
                  <Text style={{ color: '#fff', fontWeight: '700' }}>{t('common.confirm')}</Text>
                </Pressable>
              </View>
              </ScrollView>
            </View>
          </View>
          </ModalKeyboardView>
        </Modal>
      ) : null}
    </AuthScreenLayout>
  );
}

const styles = StyleSheet.create({
  forgotWrap: { alignItems: 'flex-end', marginTop: 8 },
  forgot: { fontSize: 13, fontWeight: '700' },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.55)',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    maxHeight: '90%',
    borderRadius: 18,
    borderWidth: 1,
    padding: 18,
  },
  modalTitle: { fontSize: 18, fontWeight: '700', marginBottom: 4 },
  modalInput: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 15,
  },
  modalOutlineBtn: {
    borderWidth: 1.5,
    borderRadius: 12,
    paddingVertical: 10,
    alignItems: 'center',
  },
  modalOutlineText: { fontSize: 14, fontWeight: '700' },
  modalHint: { fontSize: 13, fontWeight: '600' },
  modalActions: { flexDirection: 'row', gap: 10, marginTop: 6 },
  modalCancelBtn: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
  },
  modalSaveBtn: {
    flex: 1,
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
  },
});

