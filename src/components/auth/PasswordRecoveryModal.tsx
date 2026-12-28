import { emailSchema, passwordSchema } from '@smart-garden/validation';
import { KeyRound, Lock, Mail, MailCheck, ShieldCheck, X } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { ModalKeyboardView } from '@/src/components/ModalKeyboardView';
import { useModalSafePadding } from '@/src/hooks/use-responsive';
import { localizeValidationMessage, useI18n } from '@/src/i18n';
import { api } from '@/src/lib/api';
import { formatApiError } from '@/src/lib/api-errors';
import { useTheme } from '@/src/theme/theme-context';
import {
  AuthField,
  AuthFormError,
  PasswordVisibilityToggle,
} from './auth-fields';
import { PasswordStrengthMeter } from './password-strength';
import { sheetShadow } from './shadows';
import { SubmitButton } from './submit-button';

const RESEND_COOLDOWN_SECONDS = 60;

export type PasswordRecoveryMode = 'forgot' | 'verify';

export interface PasswordRecoveryModalProps {
  mode: PasswordRecoveryMode;
  initialEmail?: string;
  initialStep?: 'email' | 'confirm';
  onClose: () => void;
  onSuccess: (mode: PasswordRecoveryMode, email: string) => void;
}

export function PasswordRecoveryModal({
  mode,
  initialEmail = '',
  initialStep = 'email',
  onClose,
  onSuccess,
}: PasswordRecoveryModalProps) {
  const { theme } = useTheme();
  const { t } = useI18n();
  const { insets, topPadding } = useModalSafePadding();
  const isForgot = mode === 'forgot';

  const [step, setStep] = useState<'email' | 'confirm'>(initialStep);
  const [email, setEmail] = useState(initialEmail);
  const [code, setCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [focusedField, setFocusedField] = useState<'email' | 'code' | 'password' | null>(null);
  const [emailError, setEmailError] = useState<string | undefined>(undefined);
  const [codeError, setCodeError] = useState<string | undefined>(undefined);
  const [passwordError, setPasswordError] = useState<string | undefined>(undefined);
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setInterval(() => {
      setResendCooldown((prev) => (prev > 1 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [resendCooldown]);

  const sendCode = async () => {
    const target = email.trim().toLowerCase();
    setFormError(null);
    setEmailError(undefined);

    if (!target) {
      setEmailError(t('auth.recovery.enterEmail'));
      return;
    }
    const parsedEmail = emailSchema.safeParse(target);
    if (!parsedEmail.success) {
      setEmailError(
        localizeValidationMessage(parsedEmail.error.issues[0]?.message ?? t('validation.invalidEmail'), 'email'),
      );
      return;
    }

    setBusy(true);
    try {
      if (isForgot) {
        await api.forgotPassword(target);
      } else {
        await api.resendVerification(target);
      }
      setEmail(target);
      setCodeError(undefined);
      setPasswordError(undefined);
      setFormError(null);
      setStep('confirm');
      setResendCooldown(RESEND_COOLDOWN_SECONDS);
    } catch (err) {
      setFormError(formatApiError(err, t('auth.recovery.sendCodeFailed')));
    } finally {
      setBusy(false);
    }
  };

  const confirmCode = async () => {
    const cleanCode = code.trim().toUpperCase();
    setFormError(null);
    setCodeError(undefined);
    setPasswordError(undefined);

    if (cleanCode.length < 6) {
      setCodeError(t('auth.recovery.enterCode'));
      return;
    }

    if (isForgot) {
      const parsedPwd = passwordSchema.safeParse(newPassword);
      if (!parsedPwd.success) {
        setPasswordError(
          localizeValidationMessage(
            parsedPwd.error.issues[0]?.message ?? t('auth.recovery.invalidPassword'),
            'password',
          ),
        );
        return;
      }
    }

    setBusy(true);
    try {
      const scopedEmail = email.trim().toLowerCase() || undefined;
      if (isForgot) {
        await api.resetPassword(cleanCode, newPassword, scopedEmail);
      } else {
        await api.verifyEmail(cleanCode, scopedEmail);
      }
      onSuccess(mode, email.trim().toLowerCase());
    } catch (err) {
      setFormError(formatApiError(err, t('auth.recovery.invalidCode')));
    } finally {
      setBusy(false);
    }
  };

  const headerTitle = isForgot ? t('auth.recovery.forgotTitle') : t('auth.recovery.verifyTitle');
  const headerSubtitle =
    step === 'email'
      ? isForgot
        ? t('auth.recovery.forgotSubtitle')
        : t('auth.recovery.verifySubtitle')
      : isForgot
        ? t('auth.recovery.step2ForgotSubtitle')
        : t('auth.recovery.step2VerifySubtitle');

  const isDark = theme.name === 'dark';

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <ModalKeyboardView>
        <View
          style={[
            styles.overlay,
            {
              backgroundColor: isDark ? 'rgba(4,10,6,0.72)' : 'rgba(16,26,19,0.48)',
              paddingTop: topPadding,
              paddingBottom: Math.max(insets.bottom, 16),
            },
          ]}
        >
          <View
            style={[
              styles.card,
              {
                backgroundColor: theme.pn,
                borderColor: theme.bd,
                ...sheetShadow(theme),
              },
            ]}
            testID="password-recovery-modal"
          >
            <ScrollView
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
              bounces={false}
              contentContainerStyle={styles.scrollContent}
            >
              {/* Header */}
              <View style={styles.headerRow}>
                <View style={[styles.badgeCircle, { backgroundColor: theme.ac3 }]}>
                  {isForgot ? (
                    <KeyRound size={22} color={theme.ac} />
                  ) : (
                    <MailCheck size={22} color={theme.ac} />
                  )}
                </View>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t('auth.recovery.closeA11y')}
                  onPress={onClose}
                  hitSlop={8}
                  style={({ pressed }) => [
                    styles.closeBtn,
                    {
                      backgroundColor: theme.bg,
                      borderColor: theme.bd,
                      opacity: pressed ? 0.7 : 1,
                    },
                  ]}
                  testID="recovery-close"
                >
                  <X size={18} color={theme.mu} />
                </Pressable>
              </View>

              <View style={styles.titleBlock}>
                <Text style={[styles.title, { color: theme.tx }]} maxFontSizeMultiplier={1.2}>
                  {headerTitle}
                </Text>
                <Text style={[styles.subtitle, { color: theme.mu }]} maxFontSizeMultiplier={1.3}>
                  {headerSubtitle}
                </Text>
              </View>

              {/* 2-step indicator */}
              <View style={styles.stepsRow}>
                <View style={styles.stepItem}>
                  <View style={[styles.stepBar, { backgroundColor: theme.ac }]} />
                  <Text
                    style={[
                      styles.stepLabel,
                      { color: step === 'email' ? theme.tx : theme.ac },
                    ]}
                    numberOfLines={1}
                  >
                    {t('auth.recovery.stepEmail')}
                  </Text>
                </View>
                <View style={styles.stepItem}>
                  <View
                    style={[
                      styles.stepBar,
                      { backgroundColor: step === 'confirm' ? theme.ac : theme.bd },
                    ]}
                  />
                  <Text
                    style={[
                      styles.stepLabel,
                      { color: step === 'confirm' ? theme.tx : theme.mu },
                    ]}
                    numberOfLines={1}
                  >
                    {isForgot ? t('auth.recovery.stepConfirm') : t('auth.recovery.stepConfirmVerify')}
                  </Text>
                </View>
              </View>

              {step === 'email' ? (
                <View style={styles.formSection}>
                  <AuthField
                    label={t('auth.login.emailLabel')}
                    value={email}
                    onChangeText={(val) => {
                      setEmail(val);
                      if (emailError) setEmailError(undefined);
                      if (formError) setFormError(null);
                    }}
                    placeholder={t('auth.login.emailPlaceholder')}
                    leadingIcon={<Mail size={18} color={focusedField === 'email' ? theme.ac : theme.mu} />}
                    error={emailError}
                    focused={focusedField === 'email'}
                    onFocus={() => setFocusedField('email')}
                    onBlur={() => setFocusedField((f) => (f === 'email' ? null : f))}
                    keyboardType="email-address"
                    autoCapitalize="none"
                    autoComplete="email"
                    textContentType="emailAddress"
                    returnKeyType="send"
                    onSubmitEditing={() => void sendCode()}
                    testID="recovery-email-input"
                  />

                  {formError ? <AuthFormError message={formError} /> : null}

                  <SubmitButton
                    title={t('auth.recovery.sendCode')}
                    onPress={() => void sendCode()}
                    loading={busy}
                    testID="recovery-send-code"
                  />

                  <Pressable
                    accessibilityRole="button"
                    onPress={onClose}
                    style={({ pressed }) => [styles.secondaryLink, { opacity: pressed ? 0.65 : 1 }]}
                  >
                    <Text style={[styles.secondaryLinkText, { color: theme.mu }]}>
                      {t('common.cancel')}
                    </Text>
                  </Pressable>
                </View>
              ) : (
                <View style={styles.formSection}>
                  <View
                    style={[
                      styles.sentBanner,
                      { backgroundColor: theme.ac3, borderColor: theme.ac },
                    ]}
                    testID="recovery-sent-banner"
                  >
                    <View style={styles.sentBannerTop}>
                      <View style={styles.sentBannerTextWrap}>
                        <MailCheck size={16} color={theme.ac} />
                        <Text
                          style={[styles.sentBannerTitle, { color: theme.ac2 }]}
                          numberOfLines={2}
                        >
                          {t('auth.recovery.codeSentTo', { email: email.trim().toLowerCase() })}
                        </Text>
                      </View>
                      <Pressable
                        accessibilityRole="button"
                        onPress={() => {
                          setStep('email');
                          setFormError(null);
                        }}
                        hitSlop={6}
                      >
                        <Text style={[styles.changeEmailText, { color: theme.ac }]}>
                          {t('auth.recovery.changeEmail')}
                        </Text>
                      </Pressable>
                    </View>
                    <Text style={[styles.spamHint, { color: theme.mu }]}>
                      {t('auth.recovery.checkSpamHint')}
                    </Text>
                  </View>

                  <AuthField
                    label={t('auth.recovery.codeLabel')}
                    value={code}
                    onChangeText={(val) => {
                      setCode(val.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 6));
                      if (codeError) setCodeError(undefined);
                      if (formError) setFormError(null);
                    }}
                    placeholder="A7K9M2"
                    leadingIcon={<ShieldCheck size={18} color={focusedField === 'code' ? theme.ac : theme.mu} />}
                    error={codeError}
                    focused={focusedField === 'code'}
                    onFocus={() => setFocusedField('code')}
                    onBlur={() => setFocusedField((f) => (f === 'code' ? null : f))}
                    autoCapitalize="characters"
                    autoCorrect={false}
                    maxLength={6}
                    returnKeyType={isForgot ? 'next' : 'done'}
                    onSubmitEditing={isForgot ? undefined : () => void confirmCode()}
                    testID="recovery-code-input"
                  />

                  {isForgot ? (
                    <>
                      <AuthField
                        label={t('auth.recovery.newPassLabel')}
                        value={newPassword}
                        onChangeText={(val) => {
                          setNewPassword(val);
                          if (passwordError) setPasswordError(undefined);
                          if (formError) setFormError(null);
                        }}
                        placeholder={t('auth.recovery.newPassPlaceholder')}
                        leadingIcon={<Lock size={18} color={focusedField === 'password' ? theme.ac : theme.mu} />}
                        error={passwordError}
                        focused={focusedField === 'password'}
                        onFocus={() => setFocusedField('password')}
                        onBlur={() => setFocusedField((f) => (f === 'password' ? null : f))}
                        secureTextEntry={!showPassword}
                        autoCapitalize="none"
                        autoComplete="new-password"
                        textContentType="newPassword"
                        returnKeyType="done"
                        onSubmitEditing={() => void confirmCode()}
                        trailing={
                          <PasswordVisibilityToggle
                            visible={showPassword}
                            onToggle={() => setShowPassword((v) => !v)}
                          />
                        }
                        testID="recovery-password-input"
                      />
                      <PasswordStrengthMeter
                        password={newPassword}
                        hasError={Boolean(passwordError)}
                        errorMessage={passwordError}
                        testID="recovery-password-strength"
                      />
                    </>
                  ) : null}

                  {formError ? <AuthFormError message={formError} /> : null}

                  <SubmitButton
                    title={isForgot ? t('auth.recovery.resetSubmit') : t('auth.recovery.verifySubmit')}
                    onPress={() => void confirmCode()}
                    loading={busy}
                    testID="recovery-confirm-submit"
                  />

                  <View style={styles.resendRow}>
                    <Pressable
                      accessibilityRole="button"
                      disabled={busy || resendCooldown > 0}
                      onPress={() => void sendCode()}
                      hitSlop={8}
                    >
                      <Text
                        style={[
                          styles.resendText,
                          { color: resendCooldown > 0 ? theme.mu : theme.ac2 },
                        ]}
                      >
                        {resendCooldown > 0
                          ? t('auth.recovery.resendIn', { seconds: resendCooldown })
                          : t('auth.recovery.resendNow')}
                      </Text>
                    </Pressable>
                  </View>
                </View>
              )}
            </ScrollView>
          </View>
        </View>
      </ModalKeyboardView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 18,
  },
  card: {
    width: '100%',
    maxWidth: 440,
    maxHeight: '90%',
    borderRadius: 24,
    borderWidth: 1,
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 20,
  },
  scrollContent: {
    paddingBottom: 2,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  badgeCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleBlock: {
    gap: 4,
    marginBottom: 14,
  },
  title: {
    fontSize: 21,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  subtitle: {
    fontSize: 13.5,
    lineHeight: 19,
  },
  stepsRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 12,
  },
  stepItem: {
    flex: 1,
    gap: 5,
  },
  stepBar: {
    height: 4,
    borderRadius: 2,
  },
  stepLabel: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  formSection: {
    gap: 2,
  },
  sentBanner: {
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 6,
    marginTop: 6,
    marginBottom: 4,
  },
  sentBannerTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  sentBannerTextWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  sentBannerTitle: {
    flex: 1,
    fontSize: 13,
    fontWeight: '700',
    lineHeight: 17,
  },
  changeEmailText: {
    fontSize: 12.5,
    fontWeight: '700',
    textDecorationLine: 'underline',
  },
  spamHint: {
    fontSize: 11.5,
    lineHeight: 16,
  },
  secondaryLink: {
    alignItems: 'center',
    paddingVertical: 12,
    marginTop: 2,
  },
  secondaryLinkText: {
    fontSize: 14,
    fontWeight: '600',
  },
  resendRow: {
    alignItems: 'center',
    paddingVertical: 10,
    marginTop: 4,
  },
  resendText: {
    fontSize: 13.5,
    fontWeight: '700',
  },
});

