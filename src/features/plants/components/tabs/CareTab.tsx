import { memo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import DateTimePicker, { type DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Calendar, Check, Droplets, Plus, Scissors, Sparkles, Trash2, X } from 'lucide-react-native';
import { createCareActivitySchema } from '@smart-garden/validation';
import type { CareActivityDto, CareActivityType } from '@smart-garden/types';
import { ModalKeyboardView } from '@/src/components/ModalKeyboardView';
import type { ThemeTokens } from '@/src/theme/tokens';
import { useManualRefresh } from '@/src/hooks/use-manual-refresh';
import { useModalSafePadding } from '@/src/hooks/use-responsive';
import { localizeValidationMessage, translate, useI18n, type TranslationKey } from '@/src/i18n';
import { api, newIdempotencyKey, ApiClientError } from '@/src/lib/api';
import { formatDateUkrainian } from '../../lib/plant-helpers';

interface CareTabProps {
  plantId: string;
  theme: ThemeTokens;
}

const CARE_TYPE_CONFIG: Record<CareActivityType, { key: TranslationKey; color: string; bg: string }> = {
  WATERING: { key: 'plant.care.type.WATERING', color: '#0284C7', bg: '#E0F2FE' },
  FERTILIZING: { key: 'plant.care.type.FERTILIZING', color: '#16A34A', bg: '#DCFCE7' },
  PRUNING: { key: 'plant.care.type.PRUNING', color: '#D97706', bg: '#FEF3C7' },
  TRANSPLANTING: { key: 'plant.care.type.TRANSPLANTING', color: '#7C3AED', bg: '#EDE9FE' },
  PEST_TREATMENT: { key: 'plant.care.type.PEST_TREATMENT', color: '#DC2626', bg: '#FEE2E2' },
  TYING: { key: 'plant.care.type.TYING', color: '#4B5563', bg: '#F3F4F6' },
  SOIL_TREATMENT: { key: 'plant.care.type.SOIL_TREATMENT', color: '#92400E', bg: '#FEF3C7' },
  OTHER: { key: 'plant.care.type.OTHER', color: '#4B5563', bg: '#F3F4F6' },
};

function getCareTypeMeta(type: CareActivityType) {
  const cfg = CARE_TYPE_CONFIG[type] ?? CARE_TYPE_CONFIG.OTHER;
  return {
    label: translate(cfg.key),
    color: cfg.color,
    bg: cfg.bg,
  };
}

function CareTabInner({ plantId, theme }: CareTabProps) {
  const { t } = useI18n();
  const { bottomPadding, topPadding } = useModalSafePadding();
  const queryClient = useQueryClient();
  const [isModalOpen, setIsModalOpen] = useState(false);

  // Form State
  const [type, setType] = useState<CareActivityType>('WATERING');
  const [performedAt, setPerformedAt] = useState<Date>(new Date());
  const [notes, setNotes] = useState('');
  const [productName, setProductName] = useState('');
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  // Query
  const {
    data: careList,
    isLoading,
    refetch,
  } = useQuery({
    queryKey: ['care', plantId],
    queryFn: () => api.listCareActivities(plantId),
    staleTime: 30_000,
  });

  const { refreshing, onRefresh } = useManualRefresh(() => refetch());

  // Create Care Activity Mutation
  const createMutation = useMutation({
    mutationFn: (payload: { type: CareActivityType; performedAt: string; notes?: string | null; productName?: string | null }) =>
      api.createCareActivity(plantId, payload, newIdempotencyKey('care')),
    onSuccess: () => {
      setIsModalOpen(false);
      resetForm();
      void queryClient.invalidateQueries({ queryKey: ['care', plantId] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
    onError: (err) => {
      setServerError(err instanceof ApiClientError ? err.message : t('plant.care.saveErr'));
    },
  });

  // Quick Action Handler (e.g. 1-tap "Полити" or "Підживити")
  const handleQuickAction = async (quickType: CareActivityType, label: string) => {
    try {
      await createMutation.mutateAsync({
        type: quickType,
        performedAt: new Date().toISOString(),
        notes: t('plant.care.quickNote', { label }),
      });
      Alert.alert(t('plant.care.quickSuccessTitle'), t('plant.care.quickSuccessMsg', { label }));
    } catch {
      Alert.alert(t('common.error'), t('plant.care.quickErrMsg'));
    }
  };

  // Delete Mutation
  const deleteMutation = useMutation({
    mutationFn: (activityId: string) => api.deleteCareActivity(activityId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['care', plantId] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
    onError: (err) => {
      Alert.alert(t('common.error'), err instanceof ApiClientError ? err.message : t('plant.care.deleteErr'));
    },
  });

  const resetForm = () => {
    setType('WATERING');
    setPerformedAt(new Date());
    setNotes('');
    setProductName('');
    setServerError(null);
  };

  const handleDateChange = (_event: DateTimePickerEvent, selectedDate?: Date) => {
    if (Platform.OS === 'android') setShowDatePicker(false);
    if (selectedDate) setPerformedAt(selectedDate);
  };

  const handleSubmit = async () => {
    setServerError(null);

    const payload = {
      type,
      performedAt: performedAt.toISOString(),
      notes: notes.trim() ? notes.trim() : null,
      productName: productName.trim() ? productName.trim() : null,
    };

    const validation = createCareActivitySchema.safeParse(payload);
    if (!validation.success) {
      const msg = validation.error.issues[0]?.message;
      setServerError(msg ? localizeValidationMessage(msg) : t('plant.care.validationErr'));
      return;
    }

    await createMutation.mutateAsync(payload);
  };

  const confirmDelete = (activity: CareActivityDto) => {
    const meta = getCareTypeMeta(activity.type);
    Alert.alert(
      t('plant.care.deleteTitle'),
      t('plant.care.deleteMsg', {
        label: meta.label,
        date: formatDateUkrainian(activity.performedAt),
      }),
      [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: t('common.delete'),
          style: 'destructive',
          onPress: () => {
            deleteMutation.mutate(activity.id);
          },
        },
      ],
    );
  };

  const activities = careList?.data ?? [];

  return (
    <View style={[styles.container, { backgroundColor: theme.bg }]}>
      {/* Quick Care Actions Header */}
      <View style={[styles.quickCard, { backgroundColor: theme.pn, borderColor: theme.bd }]}>
        <Text style={[styles.quickCardTitle, { color: theme.tx }]}>{t('plant.care.quickTitle')}</Text>
        <View style={styles.quickButtonsRow}>
          <Pressable
            disabled={createMutation.isPending}
            onPress={() => void handleQuickAction('WATERING', getCareTypeMeta('WATERING').label)}
            style={[styles.quickBtn, { backgroundColor: theme.infoBg, borderColor: theme.infoBorder }]}
          >
            <Droplets size={18} color={theme.infoText} />
            <Text style={[styles.quickBtnText, { color: theme.infoText }]}>{t('plant.care.quickWater')}</Text>
          </Pressable>

          <Pressable
            disabled={createMutation.isPending}
            onPress={() => void handleQuickAction('FERTILIZING', getCareTypeMeta('FERTILIZING').label)}
            style={[styles.quickBtn, { backgroundColor: theme.ac3, borderColor: theme.ac }]}
          >
            <Sparkles size={18} color={theme.ac} />
            <Text style={[styles.quickBtnText, { color: theme.ac }]}>{t('plant.care.quickFertilize')}</Text>
          </Pressable>

          <Pressable
            disabled={createMutation.isPending}
            onPress={() => void handleQuickAction('PRUNING', getCareTypeMeta('PRUNING').label)}
            style={[styles.quickBtn, { backgroundColor: theme.warnBg, borderColor: theme.warnBorder }]}
          >
            <Scissors size={18} color={theme.warnText} />
            <Text style={[styles.quickBtnText, { color: theme.warnText }]}>{t('plant.care.quickPrune')}</Text>
          </Pressable>

          <Pressable
            onPress={() => {
              resetForm();
              setIsModalOpen(true);
            }}
            style={[styles.quickBtn, { backgroundColor: theme.ac, borderColor: theme.ac }]}
          >
            <Plus size={18} color="#ffffff" />
            <Text style={[styles.quickBtnText, { color: '#ffffff' }]}>{t('plant.care.quickOther')}</Text>
          </Pressable>
        </View>
      </View>

      {/* History List */}
      <View style={styles.listHeaderRow}>
        <Text style={[styles.sectionTitle, { color: theme.tx }]}>{t('plant.care.historyTitle')}</Text>
        <Text style={[styles.sectionSubtitle, { color: theme.mu }]}>
          {activities.length === 1
            ? t('plant.care.countOne')
            : t('plant.care.countMany', { count: activities.length })}
        </Text>
      </View>

      <ScrollView
        contentContainerStyle={styles.listContent}
        contentInsetAdjustmentBehavior="never"
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={[theme.ac]}
            tintColor={theme.ac}
          />
        }
      >
        {isLoading ? (
          <View style={styles.centerBox}>
            <ActivityIndicator size="large" color={theme.ac} />
            <Text style={[styles.mutedText, { color: theme.mu, marginTop: 12 }]}>
              {t('plant.care.loading')}
            </Text>
          </View>
        ) : activities.length === 0 ? (
          <View style={[styles.emptyCard, { backgroundColor: theme.pn, borderColor: theme.bd }]}>
            <Droplets size={40} color={theme.mu} />
            <Text style={[styles.emptyTitle, { color: theme.tx }]}>{t('plant.care.emptyTitle')}</Text>
            <Text style={[styles.emptySubtitle, { color: theme.mu }]}>
              {t('plant.care.emptySubtitle')}
            </Text>
          </View>
        ) : (
          activities.map((item) => {
            const meta = getCareTypeMeta(item.type);
            return (
              <View
                key={item.id}
                style={[styles.activityCard, { backgroundColor: theme.pn, borderColor: theme.bd }]}
              >
                <View style={styles.activityTopRow}>
                  <View style={styles.activityLeft}>
                    <View style={[styles.activityBadge, { backgroundColor: meta.bg }]}>
                      <Text style={[styles.activityBadgeText, { color: meta.color }]}>{meta.label}</Text>
                    </View>
                    <Text style={[styles.activityDate, { color: theme.mu }]}>
                      {formatDateUkrainian(item.performedAt, true)}
                    </Text>
                  </View>

                  <Pressable
                    hitSlop={8}
                    onPress={() => confirmDelete(item)}
                    style={[styles.deleteBtn, { borderColor: theme.bd }]}
                  >
                    <Trash2 size={16} color={theme.danger} />
                  </Pressable>
                </View>

                {item.productName ? (
                  <Text style={[styles.productText, { color: theme.tx }]}>
                    {t('plant.care.productLabel')} <Text style={{ fontWeight: '700' }}>{item.productName}</Text>
                  </Text>
                ) : null}

                {item.notes ? (
                  <Text style={[styles.activityNotes, { color: theme.tx }]}>{item.notes}</Text>
                ) : null}
              </View>
            );
          })
        )}
      </ScrollView>

      {/* Add Custom Care Activity Modal */}
      <Modal visible={isModalOpen} transparent animationType="slide" onRequestClose={() => setIsModalOpen(false)}>
        <ModalKeyboardView>
          <View style={[styles.modalOverlay, { paddingTop: topPadding }]}>
          <View
            style={[
              styles.modalCard,
              { backgroundColor: theme.pn, borderColor: theme.bd, paddingBottom: bottomPadding },
            ]}
          >
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: theme.tx }]}>{t('plant.care.modalTitle')}</Text>
              <Pressable hitSlop={10} onPress={() => setIsModalOpen(false)}>
                <X size={20} color={theme.mu} />
              </Pressable>
            </View>

            {serverError ? (
              <View style={[styles.modalError, { backgroundColor: theme.errorBg, borderColor: theme.danger }]}>
                <Text style={{ color: theme.danger, fontSize: 13, fontWeight: '600' }}>{serverError}</Text>
              </View>
            ) : null}

            <ScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: 420 }}>
              {/* Type Chips */}
              <View style={styles.fieldGroup}>
                <Text style={[styles.fieldLabel, { color: theme.tx }]}>{t('plant.care.modalTypeLabel')}</Text>
                <View style={styles.chipsWrap}>
                  {(Object.keys(CARE_TYPE_CONFIG) as CareActivityType[]).map((cKey) => {
                    const isSelected = type === cKey;
                    const meta = getCareTypeMeta(cKey);
                    return (
                      <Pressable
                        key={cKey}
                        onPress={() => setType(cKey)}
                        style={[
                          styles.typeChip,
                          {
                            backgroundColor: isSelected ? meta.bg : theme.bg,
                            borderColor: isSelected ? meta.color : theme.bd,
                          },
                        ]}
                      >
                        <Text style={[styles.typeChipText, { color: isSelected ? meta.color : theme.tx }]}>
                          {meta.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              {/* Date */}
              <View style={styles.fieldGroup}>
                <Text style={[styles.fieldLabel, { color: theme.tx }]}>{t('plant.care.modalDateLabel')}</Text>
                <Pressable
                  onPress={() => setShowDatePicker(true)}
                  style={[styles.input, styles.dateRowBtn, { backgroundColor: theme.bg, borderColor: theme.bd }]}
                >
                  <Calendar size={18} color={theme.mu} />
                  <Text style={[styles.dateRowBtnText, { color: theme.tx }]}>
                    {formatDateUkrainian(performedAt, true)}
                  </Text>
                </Pressable>
              </View>

              {/* Product Name */}
              <View style={styles.fieldGroup}>
                <Text style={[styles.fieldLabel, { color: theme.tx }]}>
                  {t('plant.care.modalProductLabel')}
                </Text>
                <TextInput
                  value={productName}
                  onChangeText={setProductName}
                  placeholder={t('plant.care.modalProductPlaceholder')}
                  placeholderTextColor={theme.mu}
                  style={[styles.input, { backgroundColor: theme.bg, borderColor: theme.bd, color: theme.tx }]}
                />
              </View>

              {/* Notes */}
              <View style={styles.fieldGroup}>
                <Text style={[styles.fieldLabel, { color: theme.tx }]}>{t('plant.care.modalNotesLabel')}</Text>
                <TextInput
                  value={notes}
                  onChangeText={setNotes}
                  placeholder={t('plant.care.modalNotesPlaceholder')}
                  placeholderTextColor={theme.mu}
                  multiline
                  numberOfLines={3}
                  textAlignVertical="top"
                  style={[
                    styles.input,
                    styles.textarea,
                    { backgroundColor: theme.bg, borderColor: theme.bd, color: theme.tx },
                  ]}
                />
              </View>
            </ScrollView>

            <Pressable
              disabled={createMutation.isPending}
              onPress={handleSubmit}
              style={[styles.submitBtn, { backgroundColor: theme.ac }]}
            >
              {createMutation.isPending ? (
                <ActivityIndicator size="small" color="#ffffff" />
              ) : (
                <>
                  <Check size={18} color="#ffffff" />
                  <Text style={styles.submitBtnText}>{t('plant.care.submit')}</Text>
                </>
              )}
            </Pressable>
          </View>
        </View>
        </ModalKeyboardView>
      </Modal>

      {showDatePicker ? (
        <DateTimePicker
          value={performedAt}
          mode="date"
          display={Platform.OS === 'ios' ? 'spinner' : 'default'}
          onChange={handleDateChange}
        />
      ) : null}
    </View>
  );
}

export const CareTab = memo(CareTabInner);

const styles = StyleSheet.create({
  container: { flex: 1 },
  quickCard: {
    margin: 16,
    marginBottom: 8,
    padding: 14,
    borderRadius: 18,
    borderWidth: 1,
  },
  quickCardTitle: { fontSize: 14, fontWeight: '800', marginBottom: 10 },
  quickButtonsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  quickBtn: {
    flex: 1,
    minWidth: 84,
    minHeight: 44,
    borderRadius: 12,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: 6,
    paddingHorizontal: 6,
  },
  quickBtnText: { fontSize: 11, fontWeight: '700', textAlign: 'center' },
  listHeaderRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  sectionTitle: { fontSize: 16, fontWeight: '800' },
  sectionSubtitle: { fontSize: 12, fontWeight: '500' },
  listContent: { padding: 16, paddingTop: 4, gap: 10, paddingBottom: 32 },
  centerBox: { alignItems: 'center', justifyContent: 'center', paddingVertical: 40 },
  mutedText: { fontSize: 14, fontWeight: '500' },
  emptyCard: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 24,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 10,
  },
  emptyTitle: { fontSize: 16, fontWeight: '800', marginTop: 12 },
  emptySubtitle: { fontSize: 13, textAlign: 'center', marginTop: 4, marginBottom: 16 },
  activityCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    gap: 8,
  },
  activityTopRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  activityLeft: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8, flex: 1, minWidth: 0 },
  activityBadge: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6 },
  activityBadgeText: { fontSize: 11, fontWeight: '700' },
  activityDate: { fontSize: 11, fontWeight: '500' },
  deleteBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  productText: { fontSize: 13 },
  activityNotes: { fontSize: 13, lineHeight: 18 },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  modalCard: {
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
    maxHeight: '90%',
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    borderWidth: 1,
    padding: 18,
    paddingBottom: 32,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
    marginBottom: 14,
  },
  modalTitle: { flex: 1, minWidth: 0, fontSize: 17, fontWeight: '800' },
  modalError: {
    padding: 10,
    borderRadius: 10,
    borderWidth: 1,
    marginBottom: 12,
  },
  fieldGroup: { marginBottom: 14 },
  fieldLabel: { fontSize: 13, fontWeight: '700', marginBottom: 6 },
  input: {
    minHeight: 48,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    fontSize: 14,
  },
  textarea: { minHeight: 70, paddingTop: 10 },
  chipsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  typeChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
    borderWidth: 1,
  },
  typeChipText: { fontSize: 12, fontWeight: '700' },
  dateRowBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  dateRowBtnText: { fontSize: 14, fontWeight: '600' },
  submitBtn: {
    minHeight: 48,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 10,
  },
  submitBtnText: { color: '#ffffff', fontSize: 15, fontWeight: '700' },
});
