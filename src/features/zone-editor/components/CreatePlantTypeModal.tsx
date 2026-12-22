import { useState } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { X } from 'lucide-react-native';
import { createPlantTypeSchema } from '@smart-garden/validation';
import { ModalKeyboardView } from '@/src/components/ModalKeyboardView';
import { api, newIdempotencyKey } from '@/src/lib/api';
import { PLANT_CATEGORY_LABEL, plantCategoryLabel } from '@/src/lib/zone-labels';
import { useModalSafePadding } from '@/src/hooks/use-responsive';
import { localizeValidationMessage, useI18n } from '@/src/i18n';
import type { CatalogTheme } from './PlantCatalogSheet';
import { formatApiError } from '@/src/lib/api-errors';

type Props = {
  open: boolean;
  onClose: () => void;
  theme: CatalogTheme;
};

export function CreatePlantTypeModal({ open, onClose, theme }: Props) {
  const { t } = useI18n();
  const { bottomPadding, topPadding } = useModalSafePadding();
  const queryClient = useQueryClient();
  const [name, setName] = useState('');
  const [category, setCategory] = useState('OTHER');
  const [error, setError] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: () => api.createPlantType({ name: name.trim(), category }, newIdempotencyKey('plant-type')),
    onSuccess: () => {
      setName('');
      setCategory('OTHER');
      setError(null);
      onClose();
      void queryClient.invalidateQueries({ queryKey: ['plant-types'] });
    },
    onError: (err) => setError(formatApiError(err, t('zoneEditor.createType.err'))),
  });

  const categories = Object.keys(PLANT_CATEGORY_LABEL);

  return (
    <Modal visible={open} transparent animationType="slide" onRequestClose={onClose}>
      <ModalKeyboardView>
        <View style={[styles.overlay, { paddingTop: topPadding }]}>
          <Pressable style={styles.backdrop} onPress={onClose} />
          <View
            style={[
              styles.sheet,
              { backgroundColor: theme.pn, borderColor: theme.bd, paddingBottom: bottomPadding },
            ]}
          >
            <View style={styles.header}>
              <Text style={[styles.title, { color: theme.tx }]}>{t('zoneEditor.createType.title')}</Text>
              <Pressable hitSlop={10} onPress={onClose}>
                <X size={20} color={theme.mu} />
              </Pressable>
            </View>

            <ScrollView
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
              bounces={false}
            >

        <Text style={[styles.label, { color: theme.mu }]}>{t('zoneEditor.createType.nameLabel')}</Text>
        <TextInput
          style={[styles.input, { color: theme.tx, borderColor: theme.bd, backgroundColor: theme.bg }]}
          value={name}
          onChangeText={(v) => {
            setName(v);
            setError(null);
          }}
          placeholder={t('zoneEditor.createType.namePlaceholder')}
          placeholderTextColor={theme.mu}
        />

        <Text style={[styles.label, { color: theme.mu }]}>
          {t('zoneEditor.createType.categoryLabel')}
        </Text>
        <View style={styles.chips}>
          {categories.map((value) => (
            <Pressable
              key={value}
              onPress={() => setCategory(value)}
              style={[
                styles.chip,
                {
                  backgroundColor: category === value ? theme.ac : theme.bg,
                  borderColor: theme.bd,
                },
              ]}
            >
              <Text style={[styles.chipText, { color: category === value ? '#fff' : theme.tx }]}>
                {plantCategoryLabel(value)}
              </Text>
            </Pressable>
          ))}
        </View>

        {error ? <Text style={[styles.err, { color: theme.danger }]}>{error}</Text> : null}

        <Pressable
          disabled={!name.trim() || mutation.isPending}
          onPress={() => {
            const parsed = createPlantTypeSchema.safeParse({ name: name.trim(), category });
            if (!parsed.success) {
              setError(parsed.error.issues.map((i) => localizeValidationMessage(i.message)).join('\n'));
              return;
            }
            mutation.mutate();
          }}
          style={[styles.submit, { backgroundColor: theme.ac, opacity: !name.trim() ? 0.6 : 1 }]}
        >
          {mutation.isPending ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.submitText}>{t('zoneEditor.createType.submit')}</Text>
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
  overlay: { flex: 1, justifyContent: 'flex-end' },
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(0,0,0,0.5)' },
  sheet: {
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
    maxHeight: '90%',
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    borderWidth: 1,
    padding: 16,
  },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 12 },
  title: { flex: 1, minWidth: 0, fontSize: 17, fontWeight: '800' },
  label: { fontSize: 13, marginBottom: 6, marginTop: 10 },
  input: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, fontSize: 14 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { borderWidth: 1, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 6 },
  chipText: { fontSize: 12, fontWeight: '600' },
  err: { fontSize: 13, marginTop: 10, textAlign: 'center' },
  submit: { borderRadius: 12, paddingVertical: 13, alignItems: 'center', marginTop: 16 },
  submitText: { color: '#fff', fontSize: 15, fontWeight: '700' },
});
