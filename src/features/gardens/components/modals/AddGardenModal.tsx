import { memo, useMemo } from 'react';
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
import { ENTITY_LIMITS } from '@smart-garden/validation';
import { ModalKeyboardView } from '@/src/components/ModalKeyboardView';
import { useI18n } from '../../../../i18n';
import { useModalSafePadding } from '../../../../hooks/use-responsive';

type Theme = {
  pn: string;
  bd: string;
  tx: string;
  mu: string;
  bg: string;
  ac: string;
  danger?: string;
};

type AddGardenModalProps = {
  open: boolean;
  name: string;
  location: string;
  area: string;
  error?: string | null;
  loading: boolean;
  theme: Theme;
  onChangeName: (v: string) => void;
  onChangeLocation: (v: string) => void;
  onChangeArea: (v: string) => void;
  onSubmit: () => void;
  onClose: () => void;
};

function AddGardenModalInner({
  open,
  name,
  location,
  area,
  error,
  loading,
  theme,
  onChangeName,
  onChangeLocation,
  onChangeArea,
  onSubmit,
  onClose,
}: AddGardenModalProps) {
  const { t } = useI18n();
  const { bottomPadding, topPadding } = useModalSafePadding();

  const areaError = useMemo(() => {
    const trimmed = area.trim().replace(',', '.');
    if (!trimmed) {
      return null;
    }
    const num = Number(trimmed);
    if (
      !Number.isFinite(num) ||
      num < ENTITY_LIMITS.minGardenAreaSqM ||
      num > ENTITY_LIMITS.maxGardenAreaSqM
    ) {
      return t('gardens.modal.addGarden.areaInvalid', {
        min: ENTITY_LIMITS.minGardenAreaSqM,
        max: ENTITY_LIMITS.maxGardenAreaSqM.toLocaleString('uk-UA'),
      });
    }
    return null;
  }, [area, t]);

  if (!open) return null;

  const displayError = areaError ?? error;
  const submitDisabled = !name.trim() || loading || Boolean(areaError);

  return (
    <Modal visible={open} transparent animationType="slide" onRequestClose={onClose}>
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
              {t('gardens.modal.addGarden.title')}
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
            {t('gardens.modal.addGarden.nameLabel')}
          </Text>
          <TextInput
            style={[styles.input, { color: theme.tx, borderColor: theme.bd, backgroundColor: theme.bg }]}
            value={name}
            onChangeText={onChangeName}
            placeholder={t('gardens.modal.addGarden.namePlaceholder')}
            placeholderTextColor={theme.mu}
          />

          <Text style={[styles.fieldLabel, { color: theme.mu }]}>
            {t('gardens.modal.addGarden.locationLabel')}
          </Text>
          <TextInput
            style={[styles.input, { color: theme.tx, borderColor: theme.bd, backgroundColor: theme.bg }]}
            value={location}
            onChangeText={onChangeLocation}
            placeholder={t('gardens.modal.addGarden.locationPlaceholder')}
            placeholderTextColor={theme.mu}
          />

          <Text style={[styles.fieldLabel, { color: theme.mu }]}>
            {t('gardens.modal.addGarden.areaLabel')}
          </Text>
          <TextInput
            style={[styles.input, { color: theme.tx, borderColor: theme.bd, backgroundColor: theme.bg }]}
            value={area}
            onChangeText={onChangeArea}
            keyboardType="decimal-pad"
            placeholder={t('gardens.modal.addGarden.areaPlaceholder')}
            placeholderTextColor={theme.mu}
          />
          <Text style={[styles.hintText, { color: theme.mu }]}>
            {t('gardens.modal.addGarden.areaHint', {
              min: ENTITY_LIMITS.minGardenAreaSqM,
              max: ENTITY_LIMITS.maxGardenAreaSqM.toLocaleString('uk-UA'),
            })}
          </Text>

          {displayError ? (
            <Text style={[styles.errorText, { color: theme.danger ?? '#d64545' }]}>
              {displayError}
            </Text>
          ) : null}

          <Pressable
            style={[styles.submitModalBtn, { backgroundColor: theme.ac, opacity: submitDisabled ? 0.6 : 1 }]}
            disabled={submitDisabled}
            onPress={onSubmit}
          >
            {loading ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.submitModalBtnText}>{t('gardens.modal.addGarden.submit')}</Text>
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
  hintText: { fontSize: 12, marginTop: 6 },
  errorText: { fontSize: 13, marginTop: 10, textAlign: 'center' },
  submitModalBtn: {
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 18,
  },
  submitModalBtnText: { color: '#fff', fontSize: 15, fontWeight: '700' },
});

export const AddGardenModal = memo(AddGardenModalInner);
