import { loginSchema } from '@smart-garden/validation';
import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, type TextInputInstance } from 'react-native';
import {
  AuthField,
  AuthFormError,
  AuthScreenLayout,
  AuthSheetHeader,
  AuthSwitchRow,
  PasswordRecoveryModal,
  PasswordVisibilityToggle,
} from '@/src/components/auth';
import { SubmitButton } from '@/src/components/auth/submit-button';
import { useAuth } from '@/src/features/auth/auth-context';
import { localizeValidationMessage, useI18n } from '@/src/i18n';
import { api } from '@/src/lib/api';
import { formatApiError } from '@/src/lib/api-errors';
import { useTheme } from '@/src/theme/theme-context';

type FieldErrors = Partial<Record<'email' | 'password', string>>;

export default function LoginScreen() {
  const { login } = useAuth();
  const { theme } = useTheme();
  const { t } = useI18n();
  const passwordRef = useRef<TextInputInstance>(null);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [focusedField, setFocusedField] = useState<'email' | 'password' | null>(null);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Forgot password modal (6-char code only) + one-tap resend verification link
  const [recoveryOpen, setRecoveryOpen] = useState(false);
  const [resendingVerify, setResendingVerify] = useState(false);
  const [verifyResentMsg, setVerifyResentMsg] = useState<string | null>(null);

  const onSubmit = async () => {
    if (submitting) {
      return;
    }
    setFormError(null);
    setVerifyResentMsg(null);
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
      {verifyResentMsg ? (
        <Text style={[styles.resentMsg, { color: theme.ac2 }]} maxFontSizeMultiplier={1.3}>
          {verifyResentMsg}
        </Text>
      ) : null}
      {formError && formError.toLowerCase().includes('email') ? (
        <Pressable
          disabled={resendingVerify}
          onPress={async () => {
            const target = email.trim().toLowerCase();
            if (!target) {
              setFormError(t('auth.recovery.enterEmail'));
              return;
            }
            setResendingVerify(true);
            setVerifyResentMsg(null);
            try {
              await api.resendVerification(target);
              setFormError(null);
              setVerifyResentMsg(t('auth.login.verificationResent', { email: target }));
            } catch (err) {
              setFormError(formatApiError(err, t('auth.verify.resendFailed')));
            } finally {
              setResendingVerify(false);
            }
          }}
          style={styles.forgotWrap}
        >
          <Text style={[styles.forgot, { color: theme.ac2 }]} maxFontSizeMultiplier={1.3}>
            {resendingVerify ? t('auth.verify.sending') : t('auth.login.resendVerificationLink')}
          </Text>
        </Pressable>
      ) : null}

      <Pressable
        onPress={() => setRecoveryOpen(true)}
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

      {recoveryOpen ? (
        <PasswordRecoveryModal
          mode="forgot"
          initialEmail={email.trim()}
          onClose={() => setRecoveryOpen(false)}
          onSuccess={(_completedMode, completedEmail) => {
            if (completedEmail) {
              setEmail(completedEmail);
            }
            setFormError(null);
            setVerifyResentMsg(null);
            Alert.alert(t('common.success'), t('auth.recovery.passwordUpdated'));
            setRecoveryOpen(false);
          }}
        />
      ) : null}
    </AuthScreenLayout>
  );
}

const styles = StyleSheet.create({
  forgotWrap: { alignItems: 'flex-end', marginTop: 8 },
  forgot: { fontSize: 13, fontWeight: '700' },
  resentMsg: { fontSize: 13, fontWeight: '700', marginTop: 8, textAlign: 'center' },
});

