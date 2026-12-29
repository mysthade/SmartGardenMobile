import { memo, useMemo } from 'react';
import { ModalKeyboardView } from '@/src/components/ModalKeyboardView';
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
import type { ZoneType } from '@smart-garden/types';
import { getZoneTypeLimits, validateZoneDimensions } from '@smart-garden/validation';
import { useI18n } from '../../../../i18n';
import { useModalSafePadding } from '../../../../hooks/use-responsive';
import { getZoneTypes } from '../../lib/gardens-helpers';

type Theme = {
  pn: string;
  bd: string;
  tx: string;
  mu: string;
  bg: string;
  ac: string;
  danger: string;
};

type AddZoneModalProps = {
  open: boolean;
  name: string;
  type: string;
  width: string;
  height: string;
  error: string | null;
  loading: boolean;
  theme: Theme;
  onChangeName: (v: string) => void;
  onChangeType: (v: string) => void;
  onChangeWidth: (v: string) => void;
  onChangeHeight: (v: string) => void;
  onSubmit: () => void;
  onClose: () => void;
};

function parseDim(raw: string): number | null {
  const normalized = raw.trim().replace(',', '.');
  if (!normalized) {
    return null;
  }
  const num = Number(normalized);
  return Number.isFinite(num) ? num : Number.NaN;
}

function AddZoneModalInner({
  open,
  name,
  type,
  width,
  height,
  error,
  loading,
  theme,
  onChangeName,
  onChangeType,
  onChangeWidth,
  onChangeHeight,
  onSubmit,
  onClose,
}: AddZoneModalProps) {
  const { t } = useI18n();
  const { bottomPadding, topPadding } = useModalSafePadding();
  const zoneTypes = getZoneTypes();

  const limitsInfo = useMemo(() => {
    const zt = (type as ZoneType) || 'BED';
    const limits = getZoneTypeLimits(zt);
    const typeLabel = zoneTypes.find((item) => item.value === type)?.label ?? type;
    const w = parseDim(width);
    const h = parseDim(height);

    let inlineError: string | null = null;
    let computedArea: number | null = null;

    if (w !== null && Number.isNaN(w)) {
      inlineError = t('gardens.modal.addZone.invalidNumber');
    } else if (h !== null && Number.isNaN(h)) {
      inlineError = t('gardens.modal.addZone.invalidNumber');
    } else if (w !== null && h !== null) {
      const check = validateZoneDimensions(zt, w, h);
      if (!check.ok) {
        inlineError = check.message;
      } else {
        computedArea = check.areaSqM;
      }
    } else if (w !== null && (w < limits.minSideM - 1e-9 || w > limits.maxSideM + 1e-9)) {
      inlineError =
        w < limits.minSideM
          ? `Мінімальна сторона для цього типу зони — ${limits.minSideM} м`
          : `Максимальна сторона для цього типу зони — ${limits.maxSideM} м`;
    } else if (h !== null && (h < limits.minSideM - 1e-9 || h > limits.maxSideM + 1e-9)) {
      inlineError =
        h < limits.minSideM
          ? `Мінімальна сторона для цього типу зони — ${limits.minSideM} м`
          : `Максимальна сторона для цього типу зони — ${limits.maxSideM} м`;
    }

    return { limits, typeLabel, inlineError, computedArea };
  }, [type, width, height, zoneTypes, t]);

  if (!open) return null;

  const displayError = limitsInfo.inlineError ?? error;
  const submitDisabled = !name.trim() || loading || Boolean(limitsInfo.inlineError);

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
              {t('gardens.modal.addZone.title')}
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
            {t('gardens.modal.addZone.nameLabel')}
          </Text>
          <TextInput
            style={[styles.input, { color: theme.tx, borderColor: theme.bd, backgroundColor: theme.bg }]}
            value={name}
            onChangeText={onChangeName}
            placeholder={t('gardens.modal.addZone.namePlaceholder')}
            placeholderTextColor={theme.mu}
          />

          <Text style={[styles.fieldLabel, { color: theme.mu }]}>
            {t('gardens.modal.addZone.typeLabel')}
          </Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12 }}>
            <View style={styles.typesRow}>
              {zoneTypes.map((zt) => {
                const isSel = type === zt.value;
                return (
                  <Pressable
                    key={zt.value}
                    style={[
                      styles.typeChip,
                      {
                        backgroundColor: isSel ? theme.ac : theme.bg,
                        borderColor: isSel ? theme.ac : theme.bd,
                      },
                    ]}
                    onPress={() => onChangeType(zt.value)}
                  >
                    <Text style={[styles.typeChipText, { color: isSel ? '#fff' : theme.tx }]}>
                      {zt.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </ScrollView>

          <View style={{ flexDirection: 'row', gap: 12 }}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.fieldLabel, { color: theme.mu }]}>
                {t('gardens.modal.addZone.widthLabel')}
              </Text>
              <TextInput
                style={[styles.input, { color: theme.tx, borderColor: theme.bd, backgroundColor: theme.bg }]}
                value={width}
                onChangeText={onChangeWidth}
                keyboardType="decimal-pad"
                placeholder="3"
                placeholderTextColor={theme.mu}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.fieldLabel, { color: theme.mu }]}>
                {t('gardens.modal.addZone.lengthLabel')}
              </Text>
              <TextInput
                style={[styles.input, { color: theme.tx, borderColor: theme.bd, backgroundColor: theme.bg }]}
                value={height}
                onChangeText={onChangeHeight}
                keyboardType="decimal-pad"
                placeholder="6"
                placeholderTextColor={theme.mu}
              />
            </View>
          </View>

          <Text style={[styles.limitsHint, { color: theme.mu }]}>
            {t('gardens.modal.addZone.limitsHint', {
              type: limitsInfo.typeLabel,
              min: limitsInfo.limits.minSideM,
              max: limitsInfo.limits.maxSideM,
              area: limitsInfo.limits.maxAreaSqM,
              ratio: limitsInfo.limits.maxAspectRatio,
            })}
          </Text>

          {limitsInfo.computedArea !== null && !limitsInfo.inlineError ? (
            <Text style={[styles.areaBadge, { color: theme.ac }]}>
              {t('gardens.modal.addZone.computedArea', { area: limitsInfo.computedArea })}
            </Text>
          ) : null}

          {displayError ? (
            <Text style={[styles.zoneError, { color: theme.danger }]}>{displayError}</Text>
          ) : null}

          <Pressable
            style={[styles.submitModalBtn, { backgroundColor: theme.ac, opacity: submitDisabled ? 0.6 : 1 }]}
            disabled={submitDisabled}
            onPress={onSubmit}
          >
            {loading ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.submitModalBtnText}>{t('gardens.modal.addZone.submit')}</Text>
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
  limitsHint: { fontSize: 12, marginTop: 8, lineHeight: 16 },
  areaBadge: { fontSize: 12, fontWeight: '700', marginTop: 4 },
  typesRow: { flexDirection: 'row', gap: 8 },
  typeChip: {
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 10,
    borderWidth: 1,
  },
  typeChipText: { fontSize: 13, fontWeight: '600' },
  submitModalBtn: {
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 18,
  },
  submitModalBtnText: { color: '#fff', fontSize: 15, fontWeight: '700' },
  zoneError: { fontSize: 13, marginTop: 10, textAlign: 'center' },
});

export const AddZoneModal = memo(AddZoneModalInner);
