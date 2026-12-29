import { memo } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { X } from 'lucide-react-native';
import { ModalKeyboardView } from '@/src/components/ModalKeyboardView';
import { useI18n } from '../../../../i18n';
import { useModalSafePadding } from '../../../../hooks/use-responsive';

type Theme = {
  name?: string;
  glow?: string;
  pn: string;
  bd: string;
  tx: string;
  mu: string;
  bg: string;
  ac: string;
};

type RenamePlantModalProps = {
  plant: { id: string; name: string; version: number } | null;
  value: string;
  loading: boolean;
  theme: Theme;
  onChangeValue: (v: string) => void;
  onSubmit: () => void;
  onClose: () => void;
};

function RenamePlantModalInner({
  plant,
  value,
  loading,
  theme,
  onChangeValue,
  onSubmit,
  onClose,
}: RenamePlantModalProps) {
  const { t } = useI18n();
  const { bottomPadding, topPadding } = useModalSafePadding();
  const isDark = theme.name === 'dark';
  const trimmed = value.trim();
  const canSubmit = trimmed.length >= 2 && !loading;

  if (!plant) return null;

  return (
    <Modal visible={Boolean(plant)} transparent animationType="slide" onRequestClose={onClose}>
      <ModalKeyboardView>
        <View style={[styles.modalOverlay, { paddingTop: topPadding }]}>
          <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
          <View
            style={[
              styles.modalSheet,
              {
                borderColor: isDark ? '#243c2e' : theme.bd,
                backgroundColor: isDark ? '#0e1712' : theme.pn,
                paddingBottom: bottomPadding,
              },
            ]}
          >
            <LinearGradient
              colors={isDark ? ['#14241c', '#0b120e'] : ['#ffffff', '#f5faf7']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={StyleSheet.absoluteFill}
              pointerEvents="none"
            />
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: theme.tx }]}>
                {t('gardens.modal.renamePlant.title')}
              </Text>
              <Pressable
                hitSlop={10}
                onPress={onClose}
                style={[
                  styles.closeBtn,
                  { backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.04)' },
                ]}
              >
                <X size={18} color={theme.mu} />
              </Pressable>
            </View>

            <Text style={[styles.fieldLabel, { color: theme.mu }]}>
              {t('gardens.modal.renamePlant.label')}
            </Text>
            <TextInput
              style={[
                styles.input,
                {
                  color: theme.tx,
                  borderColor: isDark ? '#26392e' : theme.bd,
                  backgroundColor: isDark ? '#0b140f' : theme.bg,
                },
              ]}
              value={value}
              onChangeText={onChangeValue}
              placeholder={t('gardens.modal.renamePlant.placeholder')}
              placeholderTextColor={theme.mu}
              autoFocus
              selectTextOnFocus
              maxLength={120}
              returnKeyType="done"
              onSubmitEditing={() => {
                if (canSubmit) onSubmit();
              }}
            />

            {trimmed.length === 1 ? (
              <Text style={[styles.hintText, { color: theme.mu }]}>
                {t('gardens.modal.renamePlant.minHint')}
              </Text>
            ) : null}

            <Pressable
              style={[
                styles.submitModalBtn,
                {
                  borderColor: isDark ? 'rgba(126,248,176,0.5)' : '#2f8f57',
                  opacity: canSubmit ? 1 : 0.55,
                },
              ]}
              disabled={!canSubmit}
              onPress={onSubmit}
            >
              <LinearGradient
                colors={isDark ? ['#34a862', '#1d6f3d'] : ['#3fae6d', '#247344']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={StyleSheet.absoluteFill}
                pointerEvents="none"
              />
              {loading ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.submitModalBtnText}>
                  {t('gardens.modal.renamePlant.submit')}
                </Text>
              )}
            </Pressable>
          </View>
        </View>
      </ModalKeyboardView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.58)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderWidth: 1,
    padding: 20,
    overflow: 'hidden',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
    marginBottom: 14,
  },
  modalTitle: { flex: 1, minWidth: 0, fontSize: 18, fontWeight: '800' },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fieldLabel: { fontSize: 13, fontWeight: '600', marginBottom: 6 },
  input: {
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    fontWeight: '600',
  },
  hintText: {
    fontSize: 12,
    marginTop: 6,
  },
  submitModalBtn: {
    borderRadius: 999,
    borderWidth: 1,
    paddingVertical: 13,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    marginTop: 18,
  },
  submitModalBtnText: { color: '#fff', fontSize: 15, fontWeight: '700' },
});

export const RenamePlantModal = memo(RenamePlantModalInner);

