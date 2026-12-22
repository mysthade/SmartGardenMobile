import { memo } from 'react';
import {
  ActivityIndicator,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { X } from 'lucide-react-native';
import { ModalKeyboardView } from '@/src/components/ModalKeyboardView';
import { useI18n, type TranslationKey } from '../../../../i18n';
import { useModalSafePadding } from '../../../../hooks/use-responsive';

type Theme = {
  pn: string;
  bd: string;
  tx: string;
  mu: string;
  bg: string;
};

type CareModalProps = {
  plant: { id: string; name: string } | null;
  type: string;
  notes: string;
  loading: boolean;
  theme: Theme;
  onChangeType: (v: string) => void;
  onChangeNotes: (v: string) => void;
  onSubmit: () => void;
  onClose: () => void;
};

const CARE_TYPES: { val: string; key: TranslationKey }[] = [
  { val: 'WATERING', key: 'gardens.modal.care.watering' },
  { val: 'FERTILIZING', key: 'gardens.modal.care.fertilizing' },
  { val: 'WEEDING', key: 'gardens.modal.care.weeding' },
  { val: 'PRUNING', key: 'gardens.modal.care.pruning' },
];

function CareModalInner({
  plant,
  type,
  notes,
  loading,
  theme,
  onChangeType,
  onChangeNotes,
  onSubmit,
  onClose,
}: CareModalProps) {
  const { t } = useI18n();
  const { bottomPadding, topPadding } = useModalSafePadding();
  if (!plant) return null;

  return (
    <Modal visible={Boolean(plant)} transparent animationType="slide" onRequestClose={onClose}>
      <ModalKeyboardView>
        <View style={[styles.modalOverlay, { paddingTop: topPadding }]}>
        <View
          style={[
            styles.modalSheet,
            { backgroundColor: theme.pn, borderColor: theme.bd, paddingBottom: bottomPadding },
          ]}
        >
          <View style={styles.modalHeader}>
            <Text style={[styles.modalTitle, { color: theme.tx }]}>
              {t('gardens.modal.care.title', { name: plant.name })}
            </Text>
            <Pressable hitSlop={10} onPress={onClose}>
              <X size={20} color={theme.mu} />
            </Pressable>
          </View>

          <ScrollView
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            bounces={false}
          >
          <Text style={[styles.fieldLabel, { color: theme.mu }]}>
            {t('gardens.modal.care.typeLabel')}
          </Text>
          <View style={styles.statusChipsRow}>
            {CARE_TYPES.map((c) => (
              <Pressable
                key={c.val}
                style={[
                  styles.statusPill,
                  {
                    backgroundColor: type === c.val ? '#2980B9' : theme.bg,
                    borderColor: type === c.val ? '#2980B9' : theme.bd,
                  },
                ]}
                onPress={() => onChangeType(c.val)}
              >
                <Text
                  style={{
                    color: type === c.val ? '#fff' : theme.tx,
                    fontSize: 12,
                    fontWeight: '600',
                  }}
                >
                  {t(c.key)}
                </Text>
              </Pressable>
            ))}
          </View>

          <Text style={[styles.fieldLabel, { color: theme.mu }]}>
            {t('gardens.modal.care.notesLabel')}
          </Text>
          <TextInput
            style={[styles.input, { color: theme.tx, borderColor: theme.bd, backgroundColor: theme.bg }]}
            value={notes}
            onChangeText={onChangeNotes}
            placeholder={t('gardens.modal.care.notesPlaceholder')}
            placeholderTextColor={theme.mu}
          />

          <Pressable
            style={[styles.submitModalBtn, { backgroundColor: '#2980B9' }]}
            disabled={loading}
            onPress={onSubmit}
          >
            {loading ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.submitModalBtnText}>{t('gardens.modal.care.submit')}</Text>
            )}
          </Pressable>
          </ScrollView>
        </View>
      </View>
      </ModalKeyboardView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.55)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
    maxHeight: '90%',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderWidth: 1,
    padding: 20,
    paddingBottom: Platform.OS === 'ios' ? 36 : 24,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
    marginBottom: 16,
  },
  modalTitle: { flex: 1, minWidth: 0, fontSize: 18, fontWeight: '700' },
  fieldLabel: { fontSize: 13, fontWeight: '600', marginBottom: 6, marginTop: 8 },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
  },
  statusChipsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 8 },
  statusPill: {
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 10,
    borderWidth: 1,
  },
  submitModalBtn: {
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 18,
  },
  submitModalBtnText: { color: '#fff', fontSize: 15, fontWeight: '700' },
});

export const CareModal = memo(CareModalInner);
