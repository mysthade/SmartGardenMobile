import { registerSchema } from '@smart-garden/validation';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, type TextInputInstance, View } from 'react-native';
import { Check, MailCheck, X } from 'lucide-react-native';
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
  const [focusedField, setFocusedField] = useState<'name' | 'email' | 'password' | 'confirmPassword' | null>(null);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [resendError, setResendError] = useState<string | null>(null);
  const [resendSuccess, setResendSuccess] = useState<string | null>(null);
  const [resending, setResending] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setInterval(() => {
      setResendCooldown((prev) => (prev > 1 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [resendCooldown]);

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
      const normalizedEmail = email.trim().toLowerCase();
      const message = await register(name.trim(), normalizedEmail, password);
      setEmail(normalizedEmail);
      setResendError(null);
      setResendSuccess(null);
      setResendCooldown(60);
      setNotice(message);
    } catch (error) {
      setFormError(formatApiError(error, t('auth.register.failed')));
    } finally {
      setSubmitting(false);
    }
  };

  const onResendLink = async () => {
    if (resending || resendCooldown > 0) return;
    setResendError(null);
    setResendSuccess(null);
    setResending(true);
    try {
      await api.resendVerification(email.trim().toLowerCase());
      setResendSuccess(t('auth.verify.resendSuccess'));
      setResendCooldown(60);
    } catch (error) {
      setResendError(formatApiError(error, t('auth.verify.resendFailed')));
    } finally {
      setResending(false);
    }
  };

  if (notice) {
    const displayEmail = email.trim().toLowerCase();
    return (
      <AuthScreenLayout onBack={() => router.replace('/login')} testID="register-notice-screen">
        <View style={styles.noticeContainer}>
          <View style={[styles.noticeIconCircle, { backgroundColor: theme.ac3 }]}>
            <MailCheck size={34} color={theme.ac} />
          </View>
          <AuthSheetHeader
            title={t('auth.verify.title')}
            subtitle={t('auth.verify.linkInstructions')}
          />
        </View>

        <View
          style={[
            styles.emailBanner,
            { backgroundColor: theme.ac3, borderColor: theme.ac },
          ]}
          testID="register-verify-email-banner"
        >
          <Text style={[styles.emailBannerText, { color: theme.ac2 }]}>
            {t('auth.verify.linkSentTo', { email: displayEmail })}
          </Text>
          <Text style={[styles.spamHint, { color: theme.mu }]}>
            {t('auth.recovery.checkSpamHint')}
          </Text>
        </View>

        {resendError ? <AuthFormError message={resendError} /> : null}
        {resendSuccess ? (
          <Text style={[styles.resendSuccessText, { color: theme.ac2 }]}>
            {resendSuccess}
          </Text>
        ) : null}

        <SubmitButton
          title={t('auth.verify.goToLogin')}
          onPress={() => router.replace('/login')}
          testID="register-go-login"
        />

        <View style={styles.noticeButtonWrap}>
          <Pressable
            accessibilityRole="button"
            disabled={resending || resendCooldown > 0}
            onPress={() => void onResendLink()}
            style={styles.resendPress}
            testID="register-resend-link"
          >
            <Text style={[styles.resendLabel, { color: theme.mu }]}>
              {t('auth.verify.noEmail')}{' '}
              <Text
                style={[
                  styles.resendAction,
                  { color: resending || resendCooldown > 0 ? theme.mu : theme.ac2 },
                ]}
              >
                {resending
                  ? t('auth.verify.sending')
                  : resendCooldown > 0
                    ? t('auth.recovery.resendIn', { seconds: resendCooldown })
                    : t('auth.verify.resendLink')}
              </Text>
            </Text>
          </Pressable>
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
    paddingTop: 8,
    paddingBottom: 6,
  },
  noticeIconCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  emailBanner: {
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 6,
    marginTop: 6,
    marginBottom: 10,
  },
  emailBannerText: {
    fontSize: 13.5,
    fontWeight: '700',
    lineHeight: 19,
  },
  spamHint: {
    fontSize: 12,
    lineHeight: 17,
  },
  resendSuccessText: {
    fontSize: 13,
    fontWeight: '700',
    textAlign: 'center',
    marginVertical: 4,
  },
  noticeButtonWrap: {
    width: '100%',
    marginTop: 14,
    alignItems: 'center',
  },
  resendPress: {
    paddingVertical: 8,
  },
  resendLabel: {
    fontSize: 13.5,
  },
  resendAction: {
    fontWeight: '700',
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

