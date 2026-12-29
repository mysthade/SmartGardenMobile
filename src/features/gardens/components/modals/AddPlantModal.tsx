import { memo, useMemo, useState } from 'react';
import { ModalKeyboardView } from '@/src/components/ModalKeyboardView';
import { PlantPhotoAvatar } from '@/src/components/ui/PlantPhotoAvatar';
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
import { Search, X } from 'lucide-react-native';
import type { PlantTypeDto } from '@smart-garden/types';
import { useI18n } from '../../../../i18n';
import { useModalSafePadding } from '../../../../hooks/use-responsive';
import { getPlantStatusInfo } from '../../lib/gardens-helpers';

type Theme = {
  name?: string;
  pn: string;
  bd: string;
  tx: string;
  mu: string;
  bg: string;
  ac: string;
};

type AddPlantModalProps = {
  open: boolean;
  plantTypeId: string;
  plantName: string;
  plantVariety: string;
  plantQuantity: string;
  plantStatus: string;
  plantTypes: PlantTypeDto[];
  loading: boolean;
  theme: Theme;
  onChangePlantTypeId: (id: string, defaultName?: string) => void;
  onChangePlantName: (v: string) => void;
  onChangePlantVariety: (v: string) => void;
  onChangePlantQuantity: (v: string) => void;
  onChangePlantStatus: (v: string) => void;
  onSubmit: () => void;
  onClose: () => void;
};

function AddPlantModalInner({
  open,
  plantTypeId,
  plantName,
  plantVariety,
  plantQuantity,
  plantStatus,
  plantTypes,
  loading,
  theme,
  onChangePlantTypeId,
  onChangePlantName,
  onChangePlantVariety,
  onChangePlantQuantity,
  onChangePlantStatus,
  onSubmit,
  onClose,
}: AddPlantModalProps) {
  const { t } = useI18n();
  const { bottomPadding, topPadding } = useModalSafePadding();
  const [cropSearch, setCropSearch] = useState('');
  const isDark = theme.name === 'dark';

  const filteredPlantTypes = useMemo(() => {
    const q = cropSearch.trim().toLowerCase();
    if (!q) return plantTypes;
    return plantTypes.filter(
      (pt) =>
        pt.name.toLowerCase().includes(q) ||
        (pt.scientificName?.toLowerCase().includes(q) ?? false),
    );
  }, [cropSearch, plantTypes]);

  if (!open) return null;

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
              {t('gardens.modal.addPlant.title')}
            </Text>
            <Pressable hitSlop={10} onPress={onClose}>
              <X size={20} color={theme.mu} />
            </Pressable>
          </View>

          <ScrollView
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            bounces={false}
            style={{ maxHeight: 420 }}
          >
            <Text style={[styles.fieldLabel, { color: theme.mu }]}>
              {t('gardens.modal.addPlant.cropLabel')}
            </Text>
            <View
              style={[
                styles.cropSearchRow,
                { borderColor: theme.bd, backgroundColor: theme.bg },
              ]}
            >
              <Search size={14} color={theme.mu} />
              <TextInput
                style={[styles.cropSearchInput, { color: theme.tx }]}
                value={cropSearch}
                onChangeText={setCropSearch}
                placeholder={t('zoneEditor.catalog.searchPlaceholder')}
                placeholderTextColor={theme.mu}
              />
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12 }}>
              <View style={styles.typesRow}>
                {filteredPlantTypes.map((pt) => {
                  const isSelected = plantTypeId === pt.id;
                  return (
                    <Pressable
                      key={pt.id}
                      style={[
                        styles.typeChip,
                        {
                          backgroundColor: isSelected ? theme.ac : theme.bg,
                          borderColor: isSelected ? theme.ac : theme.bd,
                        },
                      ]}
                      onPress={() => onChangePlantTypeId(pt.id, pt.name)}
                    >
                      <PlantPhotoAvatar
                        name={pt.name}
                        scientificName={pt.scientificName}
                        category={pt.category}
                        size={28}
                        borderWidth={1}
                        borderColor={isSelected ? 'rgba(255,255,255,0.6)' : undefined}
                        isDark={isDark}
                      />
                      <Text style={[styles.typeChipText, { color: isSelected ? '#fff' : theme.tx }]}>
                        {pt.name}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </ScrollView>

            <Text style={[styles.fieldLabel, { color: theme.mu }]}>
              {t('gardens.modal.addPlant.nameLabel')}
            </Text>
            <TextInput
              style={[styles.input, { color: theme.tx, borderColor: theme.bd, backgroundColor: theme.bg }]}
              value={plantName}
              onChangeText={onChangePlantName}
              placeholder={t('gardens.modal.addPlant.namePlaceholder')}
              placeholderTextColor={theme.mu}
            />

            <Text style={[styles.fieldLabel, { color: theme.mu }]}>
              {t('gardens.modal.addPlant.varietyLabel')}
            </Text>
            <TextInput
              style={[styles.input, { color: theme.tx, borderColor: theme.bd, backgroundColor: theme.bg }]}
              value={plantVariety}
              onChangeText={onChangePlantVariety}
              placeholder={t('gardens.modal.addPlant.varietyPlaceholder')}
              placeholderTextColor={theme.mu}
            />

            <Text style={[styles.fieldLabel, { color: theme.mu }]}>
              {t('gardens.modal.addPlant.qtyLabel')}
            </Text>
            <TextInput
              style={[styles.input, { color: theme.tx, borderColor: theme.bd, backgroundColor: theme.bg }]}
              value={plantQuantity}
              onChangeText={onChangePlantQuantity}
              keyboardType="numeric"
              placeholder="1"
              placeholderTextColor={theme.mu}
            />

            <Text style={[styles.fieldLabel, { color: theme.mu }]}>
              {t('gardens.modal.addPlant.statusLabel')}
            </Text>
            <View style={styles.statusChipsRow}>
              {['PLANTED', 'GROWING', 'FRUITING'].map((st) => (
                <Pressable
                  key={st}
                  style={[
                    styles.statusPill,
                    {
                      backgroundColor: plantStatus === st ? theme.ac : theme.bg,
                      borderColor: plantStatus === st ? theme.ac : theme.bd,
                    },
                  ]}
                  onPress={() => onChangePlantStatus(st)}
                >
                  <Text style={{ color: plantStatus === st ? '#fff' : theme.tx, fontSize: 12, fontWeight: '600' }}>
                    {getPlantStatusInfo(st).label}
                  </Text>
                </Pressable>
              ))}
            </View>
          </ScrollView>

          <Pressable
            style={[styles.submitModalBtn, { backgroundColor: theme.ac, opacity: !plantName.trim() ? 0.6 : 1 }]}
            disabled={!plantName.trim() || loading}
            onPress={onSubmit}
          >
            {loading ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.submitModalBtnText}>{t('gardens.modal.addPlant.submit')}</Text>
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
  cropSearchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 7,
    marginBottom: 8,
  },
  cropSearchInput: {
    flex: 1,
    fontSize: 13,
    padding: 0,
  },
  typesRow: { flexDirection: 'row', gap: 8 },
  typeChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingVertical: 5,
    paddingLeft: 5,
    paddingRight: 12,
    borderRadius: 999,
    borderWidth: 1,
  },
  typeChipText: { fontSize: 13, fontWeight: '600' },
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

export const AddPlantModal = memo(AddPlantModalInner);
