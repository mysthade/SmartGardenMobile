import { useEffect, useState } from 'react';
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
import DateTimePicker, { type DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { GardenDto, TaskPriority } from '@smart-garden/types';
import { Calendar, Check, X } from 'lucide-react-native';
import { ModalKeyboardView } from '@/src/components/ModalKeyboardView';
import { useModalSafePadding } from '@/src/hooks/use-responsive';
import { useI18n } from '@/src/i18n';
import { api, newIdempotencyKey } from '@/src/lib/api';
import { formatApiError } from '@/src/lib/api-errors';
import type { ThemeTokens } from '@/src/theme/tokens';
import { formatTaskDueDate } from '../lib/task-helpers';

const PRIORITIES: TaskPriority[] = ['LOW', 'MEDIUM', 'HIGH', 'URGENT'];

interface AddTaskModalProps {
  visible: boolean;
  onClose: () => void;
  gardens?: Array<Pick<GardenDto, 'id' | 'name'>>;
  initialTitle?: string;
  theme: ThemeTokens;
}

export function AddTaskModal({
  visible,
  onClose,
  gardens = [],
  initialTitle,
  theme,
}: AddTaskModalProps) {
  const { t, locale } = useI18n();
  const { topPadding, bottomPadding } = useModalSafePadding();
  const queryClient = useQueryClient();

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState<TaskPriority>('MEDIUM');
  const [gardenId, setGardenId] = useState<string | null>(null);
  const [dueAt, setDueAt] = useState<Date | null>(null);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (visible && initialTitle) {
      setTitle(initialTitle);
      setFormError(null);
    }
  }, [visible, initialTitle]);

  const resetForm = () => {
    setTitle('');
    setDescription('');
    setPriority('MEDIUM');
    setGardenId(null);
    setDueAt(null);
    setShowDatePicker(false);
    setFormError(null);
  };

  const handleClose = () => {
    resetForm();
    onClose();
  };

  const createMutation = useMutation({
    mutationFn: (payload: {
      title: string;
      description: string | null;
      priority: TaskPriority;
      gardenId: string | null;
      dueAt: string | null;
    }) => api.createTask(payload, newIdempotencyKey('task')),
    onSuccess: () => {
      void Promise.all([
        queryClient.invalidateQueries({ queryKey: ['tasks'] }),
        queryClient.invalidateQueries({ queryKey: ['dashboard'] }),
      ]);
      handleClose();
    },
    onError: (err) => {
      setFormError(formatApiError(err, t('tasks.createError')));
    },
  });

  const handleDateChange = (_event: DateTimePickerEvent, selectedDate?: Date) => {
    if (Platform.OS === 'android') {
      setShowDatePicker(false);
    }
    if (selectedDate) {
      setDueAt(selectedDate);
    }
  };

  const handleSubmit = () => {
    const trimmed = title.trim();
    if (trimmed.length < 2) {
      setFormError(t('tasks.titleMinError'));
      return;
    }
    setFormError(null);
    createMutation.mutate({
      title: trimmed,
      description: description.trim() ? description.trim() : null,
      priority,
      gardenId,
      dueAt: dueAt ? dueAt.toISOString() : null,
    });
  };

  const presets = [
    t('tasks.presetWatering'),
    t('tasks.presetPruning'),
    t('tasks.presetFertilizing'),
    t('tasks.presetHarvest'),
  ];

  const priorityLabel = (value: TaskPriority) => {
    switch (value) {
      case 'LOW':
        return t('tasks.priority.LOW');
      case 'HIGH':
        return t('tasks.priority.HIGH');
      case 'URGENT':
        return t('tasks.priority.URGENT');
      default:
        return t('tasks.priority.MEDIUM');
    }
  };

  const formattedDue = dueAt ? formatTaskDueDate(dueAt.toISOString(), locale) : null;

  return (
    <>
      <Modal
        visible={visible}
        transparent
        animationType="slide"
        onRequestClose={handleClose}
      >
        <ModalKeyboardView>
          <View style={[styles.overlay, { paddingTop: topPadding }]}>
            <View
              style={[
                styles.card,
                { backgroundColor: theme.pn, borderColor: theme.bd, paddingBottom: bottomPadding },
              ]}
            >
              <View style={styles.header}>
                <Text style={[styles.modalTitle, { color: theme.tx }]}>
                  {t('tasks.modalTitle')}
                </Text>
                <Pressable hitSlop={10} onPress={handleClose} accessibilityLabel={t('common.cancel')}>
                  <X size={20} color={theme.mu} />
                </Pressable>
              </View>

              <ScrollView
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
                contentContainerStyle={styles.scrollContent}
              >
                {formError ? (
                  <View
                    style={[
                      styles.errorBanner,
                      { backgroundColor: theme.errorBg, borderColor: theme.danger },
                    ]}
                  >
                    <Text style={{ color: theme.danger, fontSize: 13, fontWeight: '600' }}>
                      {formError}
                    </Text>
                  </View>
                ) : null}

                {/* Quick presets */}
                <View style={styles.fieldGroup}>
                  <Text style={[styles.label, { color: theme.mu }]}>
                    {t('tasks.quickPresets')}
                  </Text>
                  <View style={styles.chipsWrap}>
                    {presets.map((preset) => {
                      const active = title.trim() === preset;
                      return (
                        <Pressable
                          key={preset}
                          onPress={() => {
                            setTitle(preset);
                            setFormError(null);
                          }}
                          style={[
                            styles.chip,
                            {
                              backgroundColor: active ? theme.ac : theme.bg,
                              borderColor: active ? theme.ac : theme.bd,
                            },
                          ]}
                        >
                          <Text
                            style={[
                              styles.chipText,
                              { color: active ? '#ffffff' : theme.tx },
                            ]}
                          >
                            {preset}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>

                {/* Title */}
                <View style={styles.fieldGroup}>
                  <Text style={[styles.label, { color: theme.tx }]}>
                    {t('tasks.titleLabel')} <Text style={{ color: theme.danger }}>*</Text>
                  </Text>
                  <TextInput
                    value={title}
                    onChangeText={(value) => {
                      setTitle(value);
                      if (formError) setFormError(null);
                    }}
                    placeholder={t('tasks.titlePlaceholder')}
                    placeholderTextColor={theme.mu}
                    maxLength={200}
                    style={[
                      styles.input,
                      { backgroundColor: theme.bg, borderColor: theme.bd, color: theme.tx },
                    ]}
                  />
                </View>

                {/* Priority */}
                <View style={styles.fieldGroup}>
                  <Text style={[styles.label, { color: theme.tx }]}>
                    {t('tasks.priorityLabel')}
                  </Text>
                  <View style={styles.chipsWrap}>
                    {PRIORITIES.map((item) => {
                      const active = priority === item;
                      return (
                        <Pressable
                          key={item}
                          onPress={() => setPriority(item)}
                          style={[
                            styles.chip,
                            {
                              backgroundColor: active ? theme.ac : theme.bg,
                              borderColor: active ? theme.ac : theme.bd,
                            },
                          ]}
                        >
                          <Text
                            style={[
                              styles.chipText,
                              { color: active ? '#ffffff' : theme.tx },
                            ]}
                          >
                            {priorityLabel(item)}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>

                {/* Optional garden */}
                {gardens.length > 0 ? (
                  <View style={styles.fieldGroup}>
                    <Text style={[styles.label, { color: theme.tx }]}>
                      {t('tasks.gardenLabel')}
                    </Text>
                    <View style={styles.chipsWrap}>
                      <Pressable
                        onPress={() => setGardenId(null)}
                        style={[
                          styles.chip,
                          {
                            backgroundColor: gardenId === null ? theme.ac : theme.bg,
                            borderColor: gardenId === null ? theme.ac : theme.bd,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.chipText,
                            { color: gardenId === null ? '#ffffff' : theme.tx },
                          ]}
                        >
                          {t('tasks.gardenNone')}
                        </Text>
                      </Pressable>
                      {gardens.map((garden) => {
                        const active = gardenId === garden.id;
                        return (
                          <Pressable
                            key={garden.id}
                            onPress={() => setGardenId(garden.id)}
                            style={[
                              styles.chip,
                              {
                                backgroundColor: active ? theme.ac : theme.bg,
                                borderColor: active ? theme.ac : theme.bd,
                              },
                            ]}
                          >
                            <Text
                              numberOfLines={1}
                              style={[
                                styles.chipText,
                                { color: active ? '#ffffff' : theme.tx },
                              ]}
                            >
                              {garden.name}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </View>
                  </View>
                ) : null}

                {/* Due date */}
                <View style={styles.fieldGroup}>
                  <Text style={[styles.label, { color: theme.tx }]}>
                    {t('tasks.dueLabel')}
                  </Text>
                  <View style={styles.dateRow}>
                    <Pressable
                      onPress={() => setShowDatePicker(true)}
                      style={[
                        styles.input,
                        styles.dateBtn,
                        { backgroundColor: theme.bg, borderColor: theme.bd },
                      ]}
                    >
                      <Calendar size={18} color={theme.mu} />
                      <Text
                        style={[
                          styles.dateBtnText,
                          { color: formattedDue ? theme.tx : theme.mu },
                        ]}
                      >
                        {formattedDue ?? t('tasks.pickDate')}
                      </Text>
                    </Pressable>
                    {dueAt ? (
                      <Pressable
                        onPress={() => setDueAt(null)}
                        accessibilityLabel={t('tasks.clearDate')}
                        hitSlop={6}
                        style={[
                          styles.clearDateBtn,
                          { backgroundColor: theme.bg, borderColor: theme.bd },
                        ]}
                      >
                        <X size={18} color={theme.mu} />
                      </Pressable>
                    ) : null}
                  </View>
                </View>

                {/* Description */}
                <View style={styles.fieldGroup}>
                  <Text style={[styles.label, { color: theme.tx }]}>
                    {t('tasks.descLabel')}
                  </Text>
                  <TextInput
                    value={description}
                    onChangeText={setDescription}
                    placeholder={t('tasks.descPlaceholder')}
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
                      <Text style={styles.submitBtnText}>{t('tasks.submit')}</Text>
                    </>
                  )}
                </Pressable>
              </ScrollView>
            </View>
          </View>
        </ModalKeyboardView>
      </Modal>

      {showDatePicker ? (
        <DateTimePicker
          value={dueAt ?? new Date()}
          mode="date"
          display={Platform.OS === 'ios' ? 'spinner' : 'default'}
          onChange={handleDateChange}
        />
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  card: {
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
    maxHeight: '90%',
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    borderWidth: 1,
    paddingHorizontal: 18,
    paddingTop: 18,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 12,
  },
  modalTitle: { flex: 1, minWidth: 0, fontSize: 18, fontWeight: '800' },
  scrollContent: { paddingBottom: 8 },
  errorBanner: {
    padding: 10,
    borderRadius: 10,
    borderWidth: 1,
    marginBottom: 12,
  },
  fieldGroup: { marginBottom: 14 },
  label: { fontSize: 13, fontWeight: '700', marginBottom: 6 },
  chipsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    paddingVertical: 7,
    paddingHorizontal: 12,
    borderRadius: 10,
    borderWidth: 1,
    maxWidth: '100%',
  },
  chipText: { fontSize: 13, fontWeight: '600' },
  input: {
    minHeight: 48,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    fontSize: 14,
  },
  textarea: { minHeight: 74, paddingTop: 10 },
  dateRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  dateBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 },
  dateBtnText: { fontSize: 14, fontWeight: '600' },
  clearDateBtn: {
    width: 48,
    height: 48,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  submitBtn: {
    minHeight: 48,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 4,
  },
  submitBtnText: { color: '#ffffff', fontSize: 15, fontWeight: '700' },
});

