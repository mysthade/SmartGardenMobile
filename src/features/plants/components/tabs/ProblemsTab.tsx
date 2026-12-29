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
import { AlertCircle, AlertTriangle, Calendar, Check, CheckCircle2, Plus, Trash2, X } from 'lucide-react-native';
import { createProblemSchema } from '@smart-garden/validation';
import type { PlantDto, ProblemDto, ProblemSeverity, ProblemStatus } from '@smart-garden/types';
import { ModalKeyboardView } from '@/src/components/ModalKeyboardView';
import type { ThemeTokens } from '@/src/theme/tokens';
import { useManualRefresh } from '@/src/hooks/use-manual-refresh';
import { useModalSafePadding } from '@/src/hooks/use-responsive';
import { localizeValidationMessage, translate, useI18n, type TranslationKey } from '@/src/i18n';
import { api, newIdempotencyKey, ApiClientError } from '@/src/lib/api';
import { formatApiError } from '@/src/lib/api-errors';
import { formatDateUkrainian } from '../../lib/plant-helpers';

interface ProblemsTabProps {
  plant: PlantDto;
  theme: ThemeTokens;
}

const SEVERITY_CONFIG: Record<ProblemSeverity, { key: TranslationKey; color: string; bg: string }> = {
  LOW: { key: 'plant.problems.severity.LOW', color: '#2563EB', bg: '#DBEAFE' },
  MEDIUM: { key: 'plant.problems.severity.MEDIUM', color: '#D97706', bg: '#FEF3C7' },
  HIGH: { key: 'plant.problems.severity.HIGH', color: '#EA580C', bg: '#FFEDD5' },
  CRITICAL: { key: 'plant.problems.severity.CRITICAL', color: '#DC2626', bg: '#FEE2E2' },
};

const STATUS_CONFIG: Record<ProblemStatus, { key: TranslationKey; color: string }> = {
  DETECTED: { key: 'plant.problems.status.DETECTED', color: '#DC2626' },
  MONITORING: { key: 'plant.problems.status.MONITORING', color: '#D97706' },
  TREATING: { key: 'plant.problems.status.TREATING', color: '#2563EB' },
  RESOLVED: { key: 'plant.problems.status.RESOLVED', color: '#16A34A' },
};

function getSeverityMeta(sev: ProblemSeverity) {
  const cfg = SEVERITY_CONFIG[sev] ?? SEVERITY_CONFIG.MEDIUM;
  return { label: translate(cfg.key), color: cfg.color, bg: cfg.bg };
}

function getProblemStatusMeta(st: ProblemStatus) {
  const cfg = STATUS_CONFIG[st] ?? STATUS_CONFIG.DETECTED;
  return { label: translate(cfg.key), color: cfg.color };
}

function ProblemsTabInner({ plant, theme }: ProblemsTabProps) {
  const { t } = useI18n();
  const { bottomPadding, topPadding } = useModalSafePadding();
  const plantId = plant.id;
  const queryClient = useQueryClient();
  const [isModalOpen, setIsModalOpen] = useState(false);

  // Form State
  const [title, setTitle] = useState('');
  const [severity, setSeverity] = useState<ProblemSeverity>('MEDIUM');
  const [description, setDescription] = useState('');
  const [detectedAt, setDetectedAt] = useState<Date>(new Date());
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState<string | null>(null);

  // Query
  const {
    data: problemsList,
    isLoading,
    refetch,
  } = useQuery({
    queryKey: ['problems', plantId],
    queryFn: () => api.listProblems(plantId),
    staleTime: 30_000,
  });

  const { refreshing, onRefresh } = useManualRefresh(() => refetch());

  // Create Problem Mutation
  const createMutation = useMutation({
    mutationFn: (payload: { title: string; severity: ProblemSeverity; description?: string | null; detectedAt: string }) =>
      api.createProblem(plantId, payload, newIdempotencyKey('problem')),
    onSuccess: () => {
      setIsModalOpen(false);
      resetForm();
      void queryClient.invalidateQueries({ queryKey: ['problems', plantId] });
      void queryClient.invalidateQueries({ queryKey: ['plants', plantId] });
      void queryClient.invalidateQueries({ queryKey: ['plants'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      void queryClient.invalidateQueries({ queryKey: ['analytics'] });
    },
    onError: (err) => {
      setServerError(err instanceof ApiClientError ? err.message : t('plant.problems.createErr'));
    },
  });

  // Resolve Problem Mutation
  const resolveMutation = useMutation({
    mutationFn: (problemId: string) =>
      api.updateProblem(problemId, {
        status: 'RESOLVED',
        solution: translate('plant.problems.resolvedSolution'),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['problems', plantId] });
      void queryClient.invalidateQueries({ queryKey: ['plants', plantId] });
      void queryClient.invalidateQueries({ queryKey: ['plants'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
    onError: (err) => {
      Alert.alert(t('common.error'), err instanceof ApiClientError ? err.message : t('plant.problems.updateErr'));
    },
  });

  // Delete Problem Mutation
  const deleteMutation = useMutation({
    mutationFn: (problemId: string) => api.deleteProblem(problemId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['problems', plantId] });
      void queryClient.invalidateQueries({ queryKey: ['plants', plantId] });
      void queryClient.invalidateQueries({ queryKey: ['plants'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
    onError: (err) => {
      Alert.alert(t('common.error'), err instanceof ApiClientError ? err.message : t('plant.problems.deleteErr'));
    },
  });

  // Fast Update Plant Status to HAS_PROBLEM
  const setPlantHasProblemMutation = useMutation({
    mutationFn: () =>
      api.updatePlant(plantId, { status: 'HAS_PROBLEM', version: plant.version }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['plants', plantId] });
      void queryClient.invalidateQueries({ queryKey: ['plants'] });
      if (plant.zoneId) {
        void queryClient.invalidateQueries({ queryKey: ['bed-layout', plant.zoneId] });
      }
      Alert.alert(t('plant.problems.statusUpdatedTitle'), t('plant.problems.statusUpdatedMsg'));
    },
    onError: (err) => {
      Alert.alert(t('common.error'), formatApiError(err, t('plant.problems.updateErr')));
    },
  });

  const resetForm = () => {
    setTitle('');
    setSeverity('MEDIUM');
    setDescription('');
    setDetectedAt(new Date());
    setFormErrors({});
    setServerError(null);
  };

  const handleDateChange = (_event: DateTimePickerEvent, selectedDate?: Date) => {
    if (Platform.OS === 'android') setShowDatePicker(false);
    if (selectedDate) setDetectedAt(selectedDate);
  };

  const handleSubmit = async () => {
    setFormErrors({});
    setServerError(null);

    const payload = {
      title: title.trim(),
      severity,
      description: description.trim() ? description.trim() : null,
      detectedAt: detectedAt.toISOString(),
    };

    const validation = createProblemSchema.safeParse(payload);
    if (!validation.success) {
      const errs: Record<string, string> = {};
      for (const issue of validation.error.issues) {
        const field = String(issue.path[0] ?? 'title');
        errs[field] = localizeValidationMessage(issue.message);
      }
      setFormErrors(errs);
      return;
    }

    await createMutation.mutateAsync(payload);
  };

  const confirmDelete = (problem: ProblemDto) => {
    Alert.alert(
      t('plant.problems.deleteTitle'),
      t('plant.problems.deleteMsg', { title: problem.title }),
      [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: t('common.delete'),
          style: 'destructive',
          onPress: () => {
            deleteMutation.mutate(problem.id);
          },
        },
      ],
    );
  };

  const problems = problemsList?.data ?? [];
  const activeProblemsCount = problems.filter((p) => p.status !== 'RESOLVED').length;
  const showStatusSuggestion = activeProblemsCount > 0 && plant.status !== 'HAS_PROBLEM';

  return (
    <View style={[styles.container, { backgroundColor: theme.bg }]}>
      {/* Active Problems Suggestion Banner */}
      {showStatusSuggestion ? (
        <View
          style={[
            styles.suggestionBanner,
            { backgroundColor: theme.warnBg, borderColor: theme.warnBorder },
          ]}
        >
          <AlertTriangle size={20} color={theme.warnText} style={{ marginTop: 2 }} />
          <View style={styles.suggestionContent}>
            <Text style={[styles.suggestionTitle, { color: theme.tx }]}>
              {t('plant.problems.activeTitle', { count: activeProblemsCount })}
            </Text>
            <Text style={[styles.suggestionDesc, { color: theme.warnText }]}>
              {t('plant.problems.activeDesc')}
            </Text>
            <Pressable
              disabled={setPlantHasProblemMutation.isPending}
              onPress={() => setPlantHasProblemMutation.mutate()}
              style={[styles.suggestActionBtn, { backgroundColor: '#D97706' }]}
            >
              {setPlantHasProblemMutation.isPending ? (
                <ActivityIndicator size="small" color="#ffffff" />
              ) : (
                <Text style={styles.suggestActionText}>{t('plant.problems.setHasProblemBtn')}</Text>
              )}
            </Pressable>
          </View>
        </View>
      ) : null}

      {/* Top action bar */}
      <View style={styles.topBar}>
        <View style={styles.topBarTextWrap}>
          <Text maxFontSizeMultiplier={1.3} style={[styles.sectionTitle, { color: theme.tx }]}>
            {t('plant.problems.sectionTitle')}
          </Text>
          <Text maxFontSizeMultiplier={1.3} style={[styles.sectionSubtitle, { color: theme.mu }]}>
            {activeProblemsCount > 0
              ? t('plant.problems.activeCount', { count: activeProblemsCount })
              : t('plant.problems.allResolved')}
          </Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('plant.problems.addA11y')}
          onPress={() => {
            resetForm();
            setIsModalOpen(true);
          }}
          style={[styles.addBtn, { backgroundColor: theme.danger }]}
        >
          <Plus size={16} color="#ffffff" />
          <Text style={styles.addBtnText}>{t('plant.problems.addBtn')}</Text>
        </Pressable>
      </View>

      {/* List */}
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
            <ActivityIndicator size="large" color={theme.danger} />
            <Text style={[styles.mutedText, { color: theme.mu, marginTop: 12 }]}>
              {t('plant.problems.loading')}
            </Text>
          </View>
        ) : problems.length === 0 ? (
          <View style={[styles.emptyCard, { backgroundColor: theme.pn, borderColor: theme.bd }]}>
            <CheckCircle2 size={40} color={theme.ac} />
            <Text style={[styles.emptyTitle, { color: theme.tx }]}>{t('plant.problems.emptyTitle')}</Text>
            <Text style={[styles.emptySubtitle, { color: theme.mu }]}>
              {t('plant.problems.emptySubtitle')}
            </Text>
            <Pressable
              onPress={() => {
                resetForm();
                setIsModalOpen(true);
              }}
              style={[styles.emptyActionBtn, { backgroundColor: theme.danger }]}
            >
              <Plus size={16} color="#ffffff" />
              <Text style={styles.addBtnText}>{t('plant.problems.emptyAction')}</Text>
            </Pressable>
          </View>
        ) : (
          problems.map((item) => {
            const sev = getSeverityMeta(item.severity);
            const st = getProblemStatusMeta(item.status);
            const isResolved = item.status === 'RESOLVED';

            return (
              <View
                key={item.id}
                style={[
                  styles.problemCard,
                  {
                    backgroundColor: theme.pn,
                    borderColor: isResolved ? theme.bd : sev.color,
                    borderWidth: isResolved ? 1 : 1.5,
                  },
                ]}
              >
                <View style={styles.problemTopRow}>
                  <View style={styles.problemTitleWrap}>
                    <Text style={[styles.problemTitle, { color: theme.tx }]}>{item.title}</Text>
                    <View style={styles.badgeRow}>
                      <View style={[styles.sevBadge, { backgroundColor: sev.bg }]}>
                        <Text style={[styles.sevBadgeText, { color: sev.color }]}>{sev.label}</Text>
                      </View>
                      <Text style={[styles.statusText, { color: st.color }]}>• {st.label}</Text>
                      <Text style={[styles.dateText, { color: theme.mu }]}>
                        • {formatDateUkrainian(item.detectedAt)}
                      </Text>
                    </View>
                  </View>

                  <Pressable
                    hitSlop={8}
                    onPress={() => confirmDelete(item)}
                    style={[styles.deleteBtn, { borderColor: theme.bd }]}
                  >
                    <Trash2 size={16} color={theme.danger} />
                  </Pressable>
                </View>

                {item.description ? (
                  <Text style={[styles.problemDesc, { color: theme.tx }]}>{item.description}</Text>
                ) : null}

                {/* Resolve action */}
                {!isResolved ? (
                  <Pressable
                    onPress={() => resolveMutation.mutate(item.id)}
                    disabled={resolveMutation.isPending}
                    style={[styles.resolveBtn, { backgroundColor: theme.ac3, borderColor: theme.ac }]}
                  >
                    <Check size={16} color={theme.ac} />
                    <Text style={[styles.resolveBtnText, { color: theme.ac }]}>
                      {t('plant.problems.resolveBtn')}
                    </Text>
                  </Pressable>
                ) : (
                  <View style={styles.resolvedInfoRow}>
                    <CheckCircle2 size={14} color="#16A34A" />
                    <Text style={styles.resolvedInfoText}>{t('plant.problems.resolvedBadge')}</Text>
                  </View>
                )}
              </View>
            );
          })
        )}
      </ScrollView>

      {/* Add Problem Modal */}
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
              <Text style={[styles.modalTitle, { color: theme.tx }]}>{t('plant.problems.modalTitle')}</Text>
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
              {/* Title */}
              <View style={styles.fieldGroup}>
                <Text style={[styles.fieldLabel, { color: theme.tx }]}>
                  {t('plant.problems.titleLabel')} <Text style={{ color: theme.danger }}>*</Text>
                </Text>
                <TextInput
                  value={title}
                  onChangeText={setTitle}
                  placeholder={t('plant.problems.titlePlaceholder')}
                  placeholderTextColor={theme.mu}
                  style={[
                    styles.input,
                    { backgroundColor: theme.bg, borderColor: formErrors.title ? theme.danger : theme.bd, color: theme.tx },
                  ]}
                />
                {formErrors.title ? (
                  <Text style={[styles.fieldError, { color: theme.danger }]}>{formErrors.title}</Text>
                ) : null}
              </View>

              {/* Severity Chips */}
              <View style={styles.fieldGroup}>
                <Text style={[styles.fieldLabel, { color: theme.tx }]}>
                  {t('plant.problems.severityLabel')}
                </Text>
                <View style={styles.chipsWrap}>
                  {(Object.keys(SEVERITY_CONFIG) as ProblemSeverity[]).map((sKey) => {
                    const isSelected = severity === sKey;
                    const meta = getSeverityMeta(sKey);
                    return (
                      <Pressable
                        key={sKey}
                        onPress={() => setSeverity(sKey)}
                        style={[
                          styles.sevChip,
                          {
                            backgroundColor: isSelected ? meta.bg : theme.bg,
                            borderColor: isSelected ? meta.color : theme.bd,
                          },
                        ]}
                      >
                        <Text style={[styles.sevChipText, { color: isSelected ? meta.color : theme.tx }]}>
                          {meta.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              {/* Date */}
              <View style={styles.fieldGroup}>
                <Text style={[styles.fieldLabel, { color: theme.tx }]}>{t('plant.problems.dateLabel')}</Text>
                <Pressable
                  onPress={() => setShowDatePicker(true)}
                  style={[styles.input, styles.dateRowBtn, { backgroundColor: theme.bg, borderColor: theme.bd }]}
                >
                  <Calendar size={18} color={theme.mu} />
                  <Text style={[styles.dateRowBtnText, { color: theme.tx }]}>
                    {formatDateUkrainian(detectedAt)}
                  </Text>
                </Pressable>
              </View>

              {/* Description */}
              <View style={styles.fieldGroup}>
                <Text style={[styles.fieldLabel, { color: theme.tx }]}>{t('plant.problems.descLabel')}</Text>
                <TextInput
                  value={description}
                  onChangeText={setDescription}
                  placeholder={t('plant.problems.descPlaceholder')}
                  placeholderTextColor={theme.mu}
                  multiline
                  numberOfLines={4}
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
              style={[styles.submitBtn, { backgroundColor: theme.danger }]}
            >
              {createMutation.isPending ? (
                <ActivityIndicator size="small" color="#ffffff" />
              ) : (
                <>
                  <AlertCircle size={18} color="#ffffff" />
                  <Text style={styles.submitBtnText}>{t('plant.problems.submit')}</Text>
                </>
              )}
            </Pressable>
          </View>
        </View>
        </ModalKeyboardView>
      </Modal>

      {showDatePicker ? (
        <DateTimePicker
          value={detectedAt}
          mode="date"
          display={Platform.OS === 'ios' ? 'spinner' : 'default'}
          onChange={handleDateChange}
        />
      ) : null}
    </View>
  );
}

export const ProblemsTab = memo(ProblemsTabInner);

const styles = StyleSheet.create({
  container: { flex: 1 },
  suggestionBanner: {
    flexDirection: 'row',
    gap: 12,
    margin: 16,
    marginBottom: 4,
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
  },
  suggestionContent: { flex: 1 },
  suggestionTitle: { fontSize: 14, fontWeight: '800' },
  suggestionDesc: { fontSize: 12, lineHeight: 17, marginTop: 4, marginBottom: 10 },
  suggestActionBtn: {
    alignSelf: 'flex-start',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
  },
  suggestActionText: { color: '#ffffff', fontSize: 12, fontWeight: '700' },
  topBar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  topBarTextWrap: { flex: 1, minWidth: 140 },
  sectionTitle: { fontSize: 16, fontWeight: '800' },
  sectionSubtitle: { fontSize: 12, marginTop: 2 },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    flexShrink: 0,
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 12,
  },
  addBtnText: { color: '#ffffff', fontSize: 13, fontWeight: '700' },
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
  emptyActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 12,
  },
  problemCard: {
    borderRadius: 16,
    padding: 14,
    gap: 10,
  },
  problemTopRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 },
  problemTitleWrap: { flex: 1, minWidth: 0 },
  problemTitle: { fontSize: 16, fontWeight: '700' },
  badgeRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4, flexWrap: 'wrap' },
  sevBadge: { paddingHorizontal: 7, paddingVertical: 3, borderRadius: 6 },
  sevBadgeText: { fontSize: 11, fontWeight: '700' },
  statusText: { fontSize: 12, fontWeight: '700' },
  dateText: { fontSize: 11, fontWeight: '500' },
  deleteBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  problemDesc: { fontSize: 13, lineHeight: 18 },
  resolveBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
  },
  resolveBtnText: { fontSize: 13, fontWeight: '700' },
  resolvedInfoRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  resolvedInfoText: { fontSize: 12, fontWeight: '600', color: '#16A34A' },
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
  fieldError: { fontSize: 11, fontWeight: '600', marginTop: 4 },
  chipsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  sevChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
  },
  sevChipText: { fontSize: 12, fontWeight: '700' },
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
