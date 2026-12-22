import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { Globe, Moon, Smartphone, Sun, X } from 'lucide-react-native';
import { useModalSafePadding } from '@/src/hooks/use-responsive';
import { useI18n, type Language } from '@/src/i18n';
import { useTheme, type ThemeMode } from '@/src/theme/theme-context';

export interface LanguageSegmentControlProps {
  value: Language;
  onChange: (lang: Language) => void;
  compact?: boolean;
  testID?: string;
}

/**
 * Двопозиційний перемикач мови (Українська / English).
 */
export function LanguageSegmentControl({
  value,
  onChange,
  compact = false,
  testID = 'language-segment-control',
}: LanguageSegmentControlProps) {
  const { theme } = useTheme();
  const { t } = useI18n();

  const options: Array<{ code: Language; label: string }> = [
    { code: 'uk', label: compact ? t('common.languageShortUk') : t('common.languageNameUk') },
    { code: 'en', label: compact ? t('common.languageShortEn') : t('common.languageNameEn') },
  ];

  return (
    <View
      testID={testID}
      style={[
        styles.segmentWrap,
        {
          backgroundColor: theme.bg,
          borderColor: theme.bd,
        },
      ]}
    >
      {options.map((opt) => {
        const active = value === opt.code;
        return (
          <Pressable
            key={opt.code}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            accessibilityLabel={opt.label}
            testID={`${testID}-${opt.code}`}
            onPress={() => onChange(opt.code)}
            style={[
              styles.segmentBtn,
              compact && styles.segmentBtnCompact,
              active && { backgroundColor: theme.ac },
            ]}
          >
            <Text
              style={[
                styles.segmentText,
                compact && styles.segmentTextCompact,
                { color: active ? '#ffffff' : theme.tx },
              ]}
              maxFontSizeMultiplier={1.3}
            >
              {opt.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/**
 * Компактна кнопка-пігулка перемикання мови (УКР ↔ EN) для верхньої панелі Welcome-екрана.
 */
export function LanguageTogglePill({
  testID = 'topbar-language',
}: {
  testID?: string;
}) {
  const { theme } = useTheme();
  const { language, toggleLanguage, t } = useI18n();
  const dark = theme.name === 'dark';
  const label = language === 'uk' ? t('common.languageShortUk') : t('common.languageShortEn');

  return (
    <Pressable
      onPress={toggleLanguage}
      accessibilityRole="button"
      accessibilityLabel={t('common.language')}
      testID={testID}
      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
      style={[
        styles.pillBtn,
        {
          backgroundColor: theme.pn,
          borderColor: theme.bd,
          shadowColor: '#000',
          shadowOffset: { width: 0, height: 2 },
          shadowOpacity: dark ? 0.4 : 0.06,
          shadowRadius: dark ? 6 : 8,
          elevation: 2,
        },
      ]}
    >
      <Globe size={14} color={theme.ac} />
      <Text style={[styles.pillText, { color: theme.tx }]} maxFontSizeMultiplier={1.2}>
        {label}
      </Text>
    </Pressable>
  );
}

/**
 * Модальне вікно швидких налаштувань (Мова + Тема) для екранів входу/реєстрації.
 */
export function AuthSettingsModal({
  visible,
  onClose,
}: {
  visible: boolean;
  onClose: () => void;
}) {
  const { theme, mode, setMode } = useTheme();
  const { language, setLanguage, t } = useI18n();
  const { insets, topPadding } = useModalSafePadding();

  if (!visible) {
    return null;
  }

  const themeOptions: Array<{ value: ThemeMode; label: string; icon: React.ReactNode }> = [
    { value: 'light', label: t('common.themeLight'), icon: <Sun size={14} color={mode === 'light' ? '#fff' : theme.tx} /> },
    { value: 'dark', label: t('common.themeDark'), icon: <Moon size={14} color={mode === 'dark' ? '#fff' : theme.tx} /> },
    { value: 'system', label: t('common.themeSystem'), icon: <Smartphone size={14} color={mode === 'system' ? '#fff' : theme.tx} /> },
  ];

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <View
        style={[
          styles.modalBackdrop,
          { paddingTop: topPadding, paddingBottom: Math.max(insets.bottom, 16) },
        ]}
      >
        <View style={[styles.modalCard, { backgroundColor: theme.pn, borderColor: theme.bd }]}>
          <View style={styles.modalHeader}>
            <Text style={[styles.modalTitle, { color: theme.tx }]}>{t('auth.settings.title')}</Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('common.close')}
              onPress={onClose}
              style={[styles.closeIconBtn, { borderColor: theme.bd, backgroundColor: theme.bg }]}
            >
              <X size={16} color={theme.tx} />
            </Pressable>
          </View>

          <Text style={[styles.sectionLabel, { color: theme.mu }]}>{t('auth.settings.languageLabel')}</Text>
          <LanguageSegmentControl value={language} onChange={setLanguage} testID="auth-settings-language" />

          <Text style={[styles.sectionLabel, { color: theme.mu, marginTop: 14 }]}>
            {t('auth.settings.themeLabel')}
          </Text>
          <View style={styles.themeRow}>
            {themeOptions.map((opt) => {
              const active = mode === opt.value;
              return (
                <Pressable
                  key={opt.value}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  onPress={() => setMode(opt.value)}
                  style={[
                    styles.themeChip,
                    {
                      backgroundColor: active ? theme.ac : theme.bg,
                      borderColor: active ? theme.ac : theme.bd,
                    },
                  ]}
                >
                  {opt.icon}
                  <Text style={[styles.themeChipText, { color: active ? '#ffffff' : theme.tx }]}>
                    {opt.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <Pressable
            accessibilityRole="button"
            onPress={onClose}
            style={[styles.doneBtn, { backgroundColor: theme.ac }]}
          >
            <Text style={styles.doneBtnText}>{t('common.done')}</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  segmentWrap: {
    flexDirection: 'row',
    borderRadius: 12,
    borderWidth: 1,
    padding: 3,
    gap: 4,
  },
  segmentBtn: {
    flex: 1,
    paddingVertical: 9,
    paddingHorizontal: 12,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentBtnCompact: {
    paddingVertical: 5,
    paddingHorizontal: 10,
  },
  segmentText: {
    fontSize: 13,
    fontWeight: '700',
  },
  segmentTextCompact: {
    fontSize: 12,
  },
  pillBtn: {
    height: 40,
    paddingHorizontal: 12,
    borderRadius: 20,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  pillText: {
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.55)',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 18,
    maxWidth: 420,
    width: '100%',
    alignSelf: 'center',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '800',
  },
  closeIconBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionLabel: {
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 8,
  },
  themeRow: {
    flexDirection: 'row',
    gap: 8,
  },
  themeChip: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
  },
  themeChipText: {
    fontSize: 12,
    fontWeight: '700',
  },
  doneBtn: {
    marginTop: 18,
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
  },
  doneBtnText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '700',
  },
});

