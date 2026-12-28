import { registerSchema } from '@smart-garden/validation';
import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { StyleSheet, Text, type TextInputInstance, View } from 'react-native';
import { Check, X } from 'lucide-react-native';
import {
  AuthField,
  AuthFormError,
  AuthScreenLayout,
  AuthSheetHeader,
  AuthSwitchRow,
  PasswordStrengthMeter,
  PasswordVisibilityToggle,
  SubmitButton,
} from '@/src/components/auth';
import { useAuth } from '@/src/features/auth/auth-context';
import { localizeValidationMessage, useI18n } from '@/src/i18n';
import { api } from '@/src/lib/api';
import { useTheme } from '@/src/theme/theme-context';
import { formatApiError } from '@/src/lib/api-errors';

type FieldErrors = Partial<Record<'name' | 'email' | 'password' | 'confirmPassword', string>>;

export default function RegisterScreen() {
  const { register } = useAuth();
  const { theme } = useTheme();
  const { t } = useI18n();
  const isDark = theme.name === 'dark';

  const emailRef = useRef<TextInputInstance>(null);
  const passwordRef = useRef<TextInputInstance>(null);
  const confirmPasswordRef = useRef<TextInputInstance>(null);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [focusedField, setFocusedField] = useState<'name' | 'email' | 'password' | 'confirmPassword' | 'verifyCode' | null>(null);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [verifyCode, setVerifyCode] = useState('');
  const [verifyError, setVerifyError] = useState<string | null>(null);
  const [verifying, setVerifying] = useState(false);
  const [resending, setResending] = useState(false);

  const hasConfirm = confirmPassword.length > 0;
  const isConfirmMatch = hasConfirm && confirmPassword === password;
  const isConfirmMismatch = hasConfirm && confirmPassword !== password;

  const confirmError = isConfirmMismatch
    ? t('auth.register.passwordsMismatch')
    : errors.confirmPassword;
  const confirmSuccessMessage = isConfirmMatch
    ? t('auth.register.passwordsMatch')
    : undefined;

  const handleNameChange = (text: string) => {
    setName(text);
    if (errors.name) {
      setErrors((prev) => ({ ...prev, name: undefined }));
    }
  };

  const handleEmailChange = (text: string) => {
    setEmail(text);
    if (errors.email) {
      setErrors((prev) => ({ ...prev, email: undefined }));
    }
  };

  const handlePasswordChange = (text: string) => {
    setPassword(text);
    if (errors.password) {
      setErrors((prev) => ({ ...prev, password: undefined }));
    }
    if (errors.confirmPassword) {
      setErrors((prev) => ({ ...prev, confirmPassword: undefined }));
    }
  };

  const handleConfirmPasswordChange = (text: string) => {
    setConfirmPassword(text);
    if (errors.confirmPassword) {
      setErrors((prev) => ({ ...prev, confirmPassword: undefined }));
    }
  };

  const onSubmit = async () => {
    if (submitting) {
      return;
    }
    setFormError(null);
    setNotice(null);

    const fieldErrors: FieldErrors = {};

    const parsed = registerSchema.safeParse({ name, email, password });
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        const key = issue.path[0];
        if (key === 'name' || key === 'email' || key === 'password') {
          fieldErrors[key] = localizeValidationMessage(issue.message, key);
        }
      }
    }

    if (!confirmPassword) {
      fieldErrors.confirmPassword = t('auth.register.confirmRequired');
    } else if (confirmPassword !== password) {
      fieldErrors.confirmPassword = t('auth.register.passwordsMismatch');
    }

    if (Object.keys(fieldErrors).length > 0) {
      setErrors(fieldErrors);
      return;
    }

    setErrors({});
    setSubmitting(true);
    try {
      const message = await register(name.trim(), email.trim().toLowerCase(), password);
      setNotice(message);
    } catch (error) {
      setFormError(formatApiError(error, t('auth.register.failed')));
    } finally {
      setSubmitting(false);
    }
  };

  const onVerifyEmail = async () => {
    const clean = verifyCode.trim();
    if (clean.length < 6) {
      setVerifyError(t('auth.recovery.enterCode'));
      return;
    }
    setVerifyError(null);
    setVerifying(true);
    try {
      const normalizedEmail = email.trim().toLowerCase() || undefined;
      await api.verifyEmail(clean, normalizedEmail);
      router.replace('/login');
    } catch (error) {
      setVerifyError(formatApiError(error, t('auth.recovery.invalidCode')));
    } finally {
      setVerifying(false);
    }
  };

  const onResendCode = async () => {
    setVerifyError(null);
    setResending(true);
    try {
      const res = await api.resendVerification(email.trim().toLowerCase());
      setNotice(res.message);
    } catch (error) {
      setVerifyError(formatApiError(error, t('auth.verify.resendFailed')));
    } finally {
      setResending(false);
    }
  };

  if (notice) {
    return (
      <AuthScreenLayout onBack={() => router.replace('/login')} testID="register-notice-screen">
        <View style={styles.noticeContainer}>
          <Text style={styles.noticeIcon}>📧</Text>
          <AuthSheetHeader title={t('auth.verify.title')} subtitle={notice} />
        </View>
        <AuthField
          label={t('auth.verify.codeLabel')}
          value={verifyCode}
          onChangeText={(text) => {
            setVerifyCode(text);
            if (verifyError) setVerifyError(null);
          }}
          placeholder={t('auth.verify.codePlaceholder')}
          leadingIcon="🔑"
          error={verifyError ?? undefined}
          focused={focusedField === 'verifyCode'}
          onFocus={() => setFocusedField('verifyCode')}
          onBlur={() => setFocusedField((f) => (f === 'verifyCode' ? null : f))}
          autoCapitalize="characters"
          testID="register-verify-code"
        />
        <SubmitButton
          title={t('auth.verify.submit')}
          loading={verifying}
          onPress={onVerifyEmail}
          testID="register-verify-submit"
        />
        <View style={styles.noticeButtonWrap}>
          <AuthSwitchRow
            prefix={t('auth.verify.noCode')}
            action={resending ? t('auth.verify.sending') : t('auth.verify.resend')}
            onPress={() => {
              if (!resending) void onResendCode();
            }}
          />
          <AuthSwitchRow
            prefix={t('auth.verify.alreadyVerified')}
            action={t('auth.verify.toLogin')}
            onPress={() => router.replace('/login')}
          />
        </View>
      </AuthScreenLayout>
    );
  }

  return (
    <AuthScreenLayout onBack={() => router.replace('/welcome')} testID="register-screen">
      <AuthSheetHeader
        title={t('auth.register.title')}
        subtitle={t('auth.register.subtitle')}
      />

      <AuthField
        label={t('auth.register.nameLabel')}
        value={name}
        onChangeText={handleNameChange}
        placeholder={t('auth.register.namePlaceholder')}
        leadingIcon="👤"
        error={errors.name}
        focused={focusedField === 'name'}
        onFocus={() => setFocusedField('name')}
        onBlur={() => setFocusedField((f) => (f === 'name' ? null : f))}
        autoCapitalize="words"
        keyboardType="default"
        returnKeyType="next"
        onSubmitEditing={() => emailRef.current?.focus()}
        testID="register-name"
      />

      <AuthField
        ref={emailRef}
        label={t('auth.login.emailLabel')}
        value={email}
        onChangeText={handleEmailChange}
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
        testID="register-email"
      />

      <AuthField
        ref={passwordRef}
        label={t('auth.login.passwordLabel')}
        value={password}
        onChangeText={handlePasswordChange}
        placeholder={t('auth.login.passwordPlaceholder')}
        leadingIcon="🔒"
        error={errors.password}
        focused={focusedField === 'password'}
        onFocus={() => setFocusedField('password')}
        onBlur={() => setFocusedField((f) => (f === 'password' ? null : f))}
        secureTextEntry={!showPassword}
        autoComplete="new-password"
        textContentType="newPassword"
        returnKeyType="next"
        onSubmitEditing={() => confirmPasswordRef.current?.focus()}
        testID="register-password"
        trailing={
          <PasswordVisibilityToggle
            visible={showPassword}
            onToggle={() => setShowPassword((v) => !v)}
          />
        }
      />

      <PasswordStrengthMeter
        password={password}
        hasError={Boolean(errors.password)}
        errorMessage={errors.password}
        testID="register-password-strength"
      />

      <AuthField
        ref={confirmPasswordRef}
        label={t('auth.register.confirmPasswordLabel')}
        value={confirmPassword}
        onChangeText={handleConfirmPasswordChange}
        placeholder={t('auth.login.passwordPlaceholder')}
        leadingIcon="🔒"
        error={confirmError}
        success={isConfirmMatch}
        successMessage={confirmSuccessMessage}
        focused={focusedField === 'confirmPassword'}
        onFocus={() => setFocusedField('confirmPassword')}
        onBlur={() => setFocusedField((f) => (f === 'confirmPassword' ? null : f))}
        secureTextEntry={!showConfirmPassword}
        autoComplete="new-password"
        textContentType="newPassword"
        returnKeyType="done"
        onSubmitEditing={() => void onSubmit()}
        testID="register-confirm-password"
        trailing={
          <View style={styles.trailingGroup}>
            {isConfirmMatch ? (
              <View
                style={[styles.matchBadge, { backgroundColor: theme.ac3 }]}
                testID="register-confirm-match-badge"
                accessibilityLabel={t('auth.register.passwordsMatchLabel')}
              >
                <Check size={14} color={theme.ac} strokeWidth={3} />
              </View>
            ) : isConfirmMismatch ? (
              <View
                style={[
                  styles.matchBadge,
                  { backgroundColor: isDark ? '#2e1919' : '#fdeeed' },
                ]}
                testID="register-confirm-mismatch-badge"
                accessibilityLabel={t('auth.register.passwordsMismatch')}
              >
                <X size={14} color={theme.danger} strokeWidth={3} />
              </View>
            ) : null}
            <PasswordVisibilityToggle
              visible={showConfirmPassword}
              onToggle={() => setShowConfirmPassword((v) => !v)}
            />
          </View>
        }
      />

      {formError ? <AuthFormError message={formError} /> : null}

      <SubmitButton
        title={t('auth.register.submit')}
        onPress={() => void onSubmit()}
        loading={submitting}
        testID="register-submit"
      />

      <AuthSwitchRow
        prefix={t('auth.register.haveAccount')}
        action={t('auth.register.loginAction')}
        onPress={() => router.push('/login')}
      />
    </AuthScreenLayout>
  );
}

const styles = StyleSheet.create({
  noticeContainer: {
    alignItems: 'center',
    paddingVertical: 12,
  },
  noticeIcon: {
    fontSize: 48,
    marginBottom: 16,
    textAlign: 'center',
  },
  noticeButtonWrap: {
    width: '100%',
    marginTop: 24,
  },
  trailingGroup: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  matchBadge: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 4,
  },
});

