import { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { ModalKeyboardView } from '@/src/components/ModalKeyboardView';
import { router } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  ArrowLeft,
  Camera,
  Check,
  Image as ImageIcon,
  KeyRound,
  Mail,
  ShieldCheck,
  Trash2,
  User,
} from 'lucide-react-native';
import { passwordSchema } from '@smart-garden/validation';
import { PasswordStrengthMeter } from '@/src/components/auth';
import { LanguageSegmentControl } from '@/src/components/LanguageSwitcher';
import { useAuth } from '@/src/features/auth/auth-context';
import { normalizeImageMimeType, readUriAsBlob, uploadBlobWithTimeout } from '@/src/features/plants/lib/photo-upload';
import { useSyncedLanguage } from '@/src/hooks/use-synced-language';
import { useResponsiveLayout } from '@/src/hooks/use-responsive';
import { localizeValidationMessage } from '@/src/i18n';
import { api, resolveAssetUrl } from '@/src/lib/api';
import { formatApiError } from '@/src/lib/api-errors';
import { useTheme } from '@/src/theme/theme-context';
import { BotanicalBackdrop, CircleIconButton } from '@/src/components/ui/BotanicalChrome';

export default function ProfileScreen() {
  const { user, setUser, logout } = useAuth();
  const { theme } = useTheme();
  const { language, changeLanguage, t } = useSyncedLanguage();
  const insets = useSafeAreaInsets();
  const { horizontalPadding, narrowContainerStyle } = useResponsiveLayout();

  const [tab, setTab] = useState<'profile' | 'password'>('profile');

  // Profile & Avatar state
  const [name, setName] = useState(user?.name ?? '');
  const [savingProfile, setSavingProfile] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);

  // Password change via email confirmation state
  const [codeSent, setCodeSent] = useState(false);
  const [sendingCode, setSendingCode] = useState(false);
  const [codeNotice, setCodeNotice] = useState<string | null>(null);
  const [emailCode, setEmailCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [changingPassword, setChangingPassword] = useState(false);

  const avatarUri = resolveAssetUrl(user?.avatarUrl);

  const uploadPickedAsset = async (uri: string, assetMime?: string | null) => {
    setUploadingAvatar(true);
    try {
      const blob = await readUriAsBlob(uri);
      if (blob.size > 5 * 1024 * 1024) {
        throw new Error(t('profile.avatarMaxSize'));
      }
      const mimeType = normalizeImageMimeType(blob.type || assetMime, uri);
      const { uploadUrl, storageKey } = await api.createAvatarUploadUrl({
        mimeType,
        size: blob.size,
      });
      const resolvedUrl = resolveAssetUrl(uploadUrl) ?? uploadUrl;
      const putRes = await uploadBlobWithTimeout(resolvedUrl, blob, mimeType);
      if (!putRes.ok) {
        throw new Error(t('profile.avatarUploadFailed'));
      }
      const updatedUser = await api.confirmAvatar(storageKey);
      setUser(updatedUser);
      Alert.alert(t('common.done'), t('profile.avatarUpdated'));
    } catch (error) {
      Alert.alert(t('common.error'), formatApiError(error, t('profile.avatarUpdateFailed')));
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handlePickGallery = async () => {
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        Alert.alert(t('common.accessDenied'), t('profile.galleryPermission'));
        return;
      }
      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
      });
      if (!res.canceled && res.assets[0]?.uri) {
        await uploadPickedAsset(res.assets[0].uri, res.assets[0].mimeType);
      }
    } catch {
      Alert.alert(t('common.error'), t('profile.pickImageFailed'));
    }
  };

  const handleTakePhoto = async () => {
    try {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) {
        Alert.alert(t('common.accessDenied'), t('profile.cameraPermission'));
        return;
      }
      const res = await ImagePicker.launchCameraAsync({
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
      });
      if (!res.canceled && res.assets[0]?.uri) {
        await uploadPickedAsset(res.assets[0].uri, res.assets[0].mimeType);
      }
    } catch {
      Alert.alert(t('common.error'), t('profile.takePhotoFailed'));
    }
  };

  const handleDeleteAvatar = async () => {
    setUploadingAvatar(true);
    try {
      const updated = await api.deleteAvatar();
      setUser(updated);
      Alert.alert(t('common.done'), t('profile.avatarDeleted'));
    } catch (error) {
      Alert.alert(t('common.error'), formatApiError(error, t('profile.avatarDeleteFailed')));
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleSaveProfile = async () => {
    const trimmed = name.trim();
    if (trimmed.length < 2) {
      Alert.alert(t('common.error'), t('profile.nameMinError'));
      return;
    }
    setSavingProfile(true);
    try {
      const updated = await api.updateProfile({ name: trimmed });
      setUser(updated);
      Alert.alert(t('common.saved'), t('profile.updated'));
    } catch (error) {
      Alert.alert(t('common.error'), formatApiError(error, t('profile.updateFailed')));
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSendPasswordCode = async () => {
    if (!user?.email) return;
    setSendingCode(true);
    setCodeNotice(null);
    try {
      const res = await api.forgotPassword(user.email);
      setCodeSent(true);
      setCodeNotice(res.message);
    } catch (error) {
      Alert.alert(t('common.error'), formatApiError(error, t('profile.sendCodeFailed')));
    } finally {
      setSendingCode(false);
    }
  };

  const handleConfirmPasswordChange = async () => {
    const cleanCode = emailCode.trim();
    if (cleanCode.length < 6) {
      Alert.alert(t('common.error'), t('profile.codeRequired'));
      return;
    }
    const parsedPass = passwordSchema.safeParse(newPassword);
    if (!parsedPass.success) {
      Alert.alert(
        t('common.error'),
        localizeValidationMessage(
          parsedPass.error.issues[0]?.message ?? t('profile.invalidPassword'),
          'password',
        ),
      );
      return;
    }
    if (newPassword !== confirmPassword) {
      Alert.alert(t('common.error'), t('profile.passwordsMismatch'));
      return;
    }

    setChangingPassword(true);
    try {
      const res = await api.resetPassword(cleanCode, newPassword, user?.email);
      Alert.alert(t('common.success'), res.message, [
        {
          text: t('profile.loginWithNewPassword'),
          onPress: async () => {
            await logout();
            router.replace('/login');
          },
        },
      ]);
    } catch (error) {
      Alert.alert(t('common.error'), formatApiError(error, t('profile.changePasswordFailed')));
    } finally {
      setChangingPassword(false);
    }
  };

  return (
    <BotanicalBackdrop>
      <ModalKeyboardView style={styles.screen}>
      <ScrollView
        contentContainerStyle={[
          styles.content,
          {
            paddingTop: insets.top + 12,
            paddingHorizontal: horizontalPadding,
            paddingBottom: Math.max(40, insets.bottom + 24),
          },
        ]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <View style={narrowContainerStyle}>
        {/* Top Bar */}
        <View style={styles.topBar}>
          <CircleIconButton onPress={() => router.back()} size={40} accessibilityLabel={t('common.back')}>
            <ArrowLeft size={18} color={theme.tx} />
          </CircleIconButton>
          <Text style={[styles.screenTitle, { color: theme.tx }]} numberOfLines={1}>
            {t('profile.title')}
          </Text>
          <View style={{ width: 40, flexShrink: 0 }} />
        </View>

        {/* Tabs */}
        <View style={[styles.tabsWrap, { backgroundColor: theme.pn, borderColor: theme.bd }]}>
          <Pressable
            onPress={() => setTab('profile')}
            style={[styles.tabBtn, tab === 'profile' && { backgroundColor: theme.ac }]}
          >
            <User size={16} color={tab === 'profile' ? '#fff' : theme.mu} />
            <Text style={[styles.tabText, { color: tab === 'profile' ? '#fff' : theme.tx }]} numberOfLines={1}>
              {t('profile.tabProfile')}
            </Text>
          </Pressable>
          <Pressable
            onPress={() => setTab('password')}
            style={[styles.tabBtn, tab === 'password' && { backgroundColor: theme.ac }]}
          >
            <KeyRound size={16} color={tab === 'password' ? '#fff' : theme.mu} />
            <Text style={[styles.tabText, { color: tab === 'password' ? '#fff' : theme.tx }]} numberOfLines={1}>
              {t('profile.tabPassword')}
            </Text>
          </Pressable>
        </View>

        {tab === 'profile' ? (
          <View style={[styles.card, { backgroundColor: theme.pn, borderColor: theme.bd }]}>
            {/* Avatar Section */}
            <View style={styles.avatarCenter}>
              <View
                style={[
                  styles.avatarCircle,
                  { backgroundColor: theme.name === 'dark' ? '#17251c' : '#eaf6ee', borderColor: theme.ac },
                ]}
              >
                {uploadingAvatar ? (
                  <ActivityIndicator size="large" color={theme.ac} />
                ) : avatarUri ? (
                  <Image source={{ uri: avatarUri }} style={styles.avatarImg} resizeMode="cover" />
                ) : (
                  <User size={40} color={theme.ac} />
                )}
              </View>

              <View style={styles.avatarActions}>
                <Pressable
                  disabled={uploadingAvatar}
                  onPress={handlePickGallery}
                  style={[styles.smallBtn, { borderColor: theme.bd, backgroundColor: theme.bg }]}
                >
                  <ImageIcon size={15} color={theme.ac} />
                  <Text style={[styles.smallBtnText, { color: theme.tx }]}>{t('profile.gallery')}</Text>
                </Pressable>
                <Pressable
                  disabled={uploadingAvatar}
                  onPress={handleTakePhoto}
                  style={[styles.smallBtn, { borderColor: theme.bd, backgroundColor: theme.bg }]}
                >
                  <Camera size={15} color={theme.ac} />
                  <Text style={[styles.smallBtnText, { color: theme.tx }]}>{t('profile.camera')}</Text>
                </Pressable>
                {avatarUri ? (
                  <Pressable
                    disabled={uploadingAvatar}
                    onPress={handleDeleteAvatar}
                    style={[styles.smallBtn, { borderColor: theme.danger, backgroundColor: theme.bg }]}
                  >
                    <Trash2 size={15} color={theme.danger} />
                  </Pressable>
                ) : null}
              </View>
            </View>

            {/* Name */}
            <Text style={[styles.label, { color: theme.tx }]}>{t('profile.nameLabel')}</Text>
            <TextInput
              value={name}
              onChangeText={setName}
              placeholder={t('profile.namePlaceholder')}
              placeholderTextColor={theme.mu}
              keyboardType="default"
              autoCapitalize="words"
              autoCorrect={false}
              style={[styles.input, { color: theme.tx, borderColor: theme.bd, backgroundColor: theme.bg }]}
            />

            {/* Email status */}
            <View style={styles.emailRow}>
              <Mail size={16} color={theme.mu} />
              <Text style={[styles.emailText, { color: theme.mu }]}>{user?.email}</Text>
              {user?.emailVerifiedAt ? (
                <View style={[styles.verifiedBadge, { backgroundColor: theme.ac3 }]}>
                  <ShieldCheck size={13} color={theme.ac} />
                  <Text style={[styles.verifiedText, { color: theme.ac }]}>{t('profile.verified')}</Text>
                </View>
              ) : null}
            </View>

            {/* Language */}
            <Text style={[styles.label, { color: theme.tx }]}>{t('common.language')}</Text>
            <View style={styles.langSection}>
              <LanguageSegmentControl
                value={language}
                onChange={changeLanguage}
                testID="profile-language-control"
              />
            </View>

            <Pressable
              disabled={savingProfile}
              onPress={handleSaveProfile}
              style={[styles.primaryBtn, { backgroundColor: theme.ac }]}
            >
              {savingProfile ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <>
                  <Check size={18} color="#fff" />
                  <Text style={styles.primaryBtnText}>{t('profile.saveChanges')}</Text>
                </>
              )}
            </Pressable>
          </View>
        ) : (
          <View style={[styles.card, { backgroundColor: theme.pn, borderColor: theme.bd }]}>
            <Text style={[styles.cardTitle, { color: theme.tx }]}>
              {t('profile.passwordCardTitle')}
            </Text>
            <Text style={[styles.hintText, { color: theme.mu }]}>
              {t('profile.passwordCardHint', { email: user?.email ?? '' })}
            </Text>

            <Pressable
              disabled={sendingCode}
              onPress={handleSendPasswordCode}
              style={[styles.secondaryBtn, { borderColor: theme.ac, backgroundColor: theme.bg }]}
            >
              {sendingCode ? (
                <ActivityIndicator color={theme.ac} />
              ) : (
                <>
                  <Mail size={17} color={theme.ac} />
                  <Text style={[styles.secondaryBtnText, { color: theme.ac }]}>
                    {codeSent ? t('profile.resendCode') : t('profile.sendCode')}
                  </Text>
                </>
              )}
            </Pressable>

            {codeNotice ? (
              <View style={[styles.noticeBox, { backgroundColor: theme.name === 'dark' ? '#17251c' : '#eaf6ee' }]}>
                <Text style={[styles.noticeText, { color: theme.ac }]}>{codeNotice}</Text>
              </View>
            ) : null}

            <Text style={[styles.label, { color: theme.tx }]}>{t('profile.codeLabel')}</Text>
            <TextInput
              value={emailCode}
              onChangeText={setEmailCode}
              placeholder={t('profile.codePlaceholder')}
              placeholderTextColor={theme.mu}
              keyboardType="default"
              autoCapitalize="characters"
              autoCorrect={false}
              style={[styles.input, { color: theme.tx, borderColor: theme.bd, backgroundColor: theme.bg }]}
            />

            <Text style={[styles.label, { color: theme.tx }]}>{t('profile.newPasswordLabel')}</Text>
            <TextInput
              value={newPassword}
              onChangeText={setNewPassword}
              placeholder={t('profile.newPasswordPlaceholder')}
              placeholderTextColor={theme.mu}
              secureTextEntry
              autoCapitalize="none"
              style={[styles.input, { color: theme.tx, borderColor: theme.bd, backgroundColor: theme.bg }]}
            />
            <PasswordStrengthMeter password={newPassword} />

            <Text style={[styles.label, { color: theme.tx, marginTop: 10 }]}>
              {t('profile.confirmPasswordLabel')}
            </Text>
            <TextInput
              value={confirmPassword}
              onChangeText={setConfirmPassword}
              placeholder={t('profile.confirmPasswordPlaceholder')}
              placeholderTextColor={theme.mu}
              secureTextEntry
              autoCapitalize="none"
              style={[styles.input, { color: theme.tx, borderColor: theme.bd, backgroundColor: theme.bg }]}
            />

            <Pressable
              disabled={changingPassword}
              onPress={handleConfirmPasswordChange}
              style={[styles.primaryBtn, { backgroundColor: theme.ac, marginTop: 16 }]}
            >
              {changingPassword ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <>
                  <KeyRound size={18} color="#fff" />
                  <Text style={styles.primaryBtnText}>{t('profile.changePasswordSubmit')}</Text>
                </>
              )}
            </Pressable>
          </View>
        )}
        </View>
      </ScrollView>
      </ModalKeyboardView>
    </BotanicalBackdrop>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { paddingHorizontal: 18, paddingBottom: 40 },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 16,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  screenTitle: { fontSize: 19, fontWeight: '700', flex: 1, textAlign: 'center' },
  tabsWrap: {
    flexDirection: 'row',
    borderRadius: 14,
    borderWidth: 1,
    padding: 4,
    gap: 4,
    marginBottom: 16,
  },
  tabBtn: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderRadius: 10,
  },
  tabText: { fontSize: 13, fontWeight: '700', flexShrink: 1 },
  card: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 18,
  },
  cardTitle: { fontSize: 16, fontWeight: '700', marginBottom: 6 },
  hintText: { fontSize: 13, lineHeight: 19, marginBottom: 14 },
  avatarCenter: { alignItems: 'center', marginBottom: 18 },
  avatarCircle: {
    width: 104,
    height: 104,
    borderRadius: 52,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    marginBottom: 12,
  },
  avatarImg: { width: '100%', height: '100%' },
  avatarActions: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8 },
  smallBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  smallBtnText: { fontSize: 13, fontWeight: '600' },
  label: { fontSize: 13, fontWeight: '700', marginBottom: 6, marginTop: 6 },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 15,
    marginBottom: 8,
  },
  emailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 4,
    marginBottom: 16,
    flexWrap: 'wrap',
  },
  langSection: {
    marginBottom: 18,
  },
  emailText: { fontSize: 13, fontWeight: '500', flexShrink: 1 },
  verifiedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  verifiedText: { fontSize: 11, fontWeight: '700' },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: 12,
    paddingVertical: 13,
  },
  primaryBtnText: { color: '#fff', fontSize: 15, fontWeight: '700' },
  secondaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderWidth: 1.5,
    borderRadius: 12,
    paddingVertical: 11,
    marginBottom: 12,
  },
  secondaryBtnText: { fontSize: 14, fontWeight: '700' },
  noticeBox: {
    borderRadius: 10,
    padding: 10,
    marginBottom: 12,
  },
  noticeText: { fontSize: 13, fontWeight: '600', lineHeight: 18 },
});

