import React, { useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Check, Square, X } from 'lucide-react-native';
import { ModalKeyboardView } from '@/src/components/ModalKeyboardView';
import { useI18n } from '@/src/i18n';
import { useGardenPlannerStore } from '../../store/use-planner-store';

interface RectanglePlotWizardModalProps {
  visible: boolean;
  onClose: () => void;
  onApplied: () => void;
  isDark: boolean;
}

const PRESETS = [
  { sotki: 3, wM: 15, hM: 20 },
  { sotki: 6, wM: 20, hM: 30 },
  { sotki: 10, wM: 25, hM: 40 },
  { sotki: 15, wM: 30, hM: 50 },
  { sotki: 20, wM: 40, hM: 50 },
];

export const RectanglePlotWizardModal = React.memo(function RectanglePlotWizardModal({
  visible,
  onClose,
  onApplied,
  isDark,
}: RectanglePlotWizardModalProps) {
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  const planWidthCm = useGardenPlannerStore((s) => s.plan.widthCm);
  const planHeightCm = useGardenPlannerStore((s) => s.plan.heightCm);
  const updatePlanDimensions = useGardenPlannerStore((s) => s.updatePlanDimensions);
  const resetBoundaryToRectangle = useGardenPlannerStore((s) => s.resetBoundaryToRectangle);

  const [widthM, setWidthM] = useState<string>((planWidthCm / 100).toFixed(1));
  const [heightM, setHeightM] = useState<string>((planHeightCm / 100).toFixed(1));
  const [error, setError] = useState<string | null>(null);

  const bg = isDark ? '#0f172a' : '#ffffff';
  const cardBg = isDark ? '#1e293b' : '#f8fafc';
  const border = isDark ? 'rgba(255, 255, 255, 0.12)' : 'rgba(0, 0, 0, 0.10)';
  const text = isDark ? '#f8fafc' : '#0f172a';
  const muted = isDark ? '#94a3b8' : '#64748b';

  const handleApplyPreset = (w: number, h: number) => {
    setWidthM(w.toString());
    setHeightM(h.toString());
    setError(null);
  };

  const handleApply = () => {
    const wNum = parseFloat(widthM.replace(',', '.'));
    const hNum = parseFloat(heightM.replace(',', '.'));

    if (isNaN(wNum) || wNum < 2 || wNum > 500) {
      setError(t('planner.rectWizard.widthErr'));
      return;
    }
    if (isNaN(hNum) || hNum < 2 || hNum > 500) {
      setError(t('planner.rectWizard.heightErr'));
      return;
    }

    const wCm = Math.round(wNum * 100);
    const hCm = Math.round(hNum * 100);

    updatePlanDimensions(wCm, hCm);
    resetBoundaryToRectangle();
    onApplied();
    onClose();
  };

  const currentAreaM2 = (parseFloat(widthM.replace(',', '.')) || 0) * (parseFloat(heightM.replace(',', '.')) || 0);
  const currentSotki = (currentAreaM2 / 100).toFixed(2);

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <ModalKeyboardView>
        <View style={styles.overlay}>
        <Pressable style={styles.backdrop} onPress={onClose} />
        <View style={[styles.sheet, { backgroundColor: bg, paddingBottom: Math.max(insets.bottom + 16, 24) }]}>
          {/* Header */}
          <View style={[styles.header, { borderBottomColor: border }]}>
            <View>
              <Text style={[styles.title, { color: text }]}>{t('planner.rectWizard.title')}</Text>
              <Text style={[styles.subtitle, { color: muted }]}>
                {t('planner.rectWizard.subtitle')}
              </Text>
            </View>
            <Pressable style={[styles.closeBtn, { backgroundColor: cardBg }]} onPress={onClose}>
              <X size={18} color={text} />
            </Pressable>
          </View>

          <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
            {/* Quick Presets */}
            <Text style={[styles.sectionTitle, { color: muted }]}>
              {t('planner.rectWizard.popularTitle')}
            </Text>
            <View style={styles.presetsGrid}>
              {PRESETS.map((p) => {
                const presetLabel = t('planner.rectWizard.presetLabel', {
                  sotki: p.sotki,
                  w: p.wM,
                  h: p.hM,
                });
                return (
                  <Pressable
                    key={p.sotki}
                    style={[styles.presetCard, { backgroundColor: cardBg, borderColor: border }]}
                    onPress={() => handleApplyPreset(p.wM, p.hM)}
                  >
                    <Square size={16} color="#0ea5e9" style={{ marginRight: 6 }} />
                    <Text style={[styles.presetText, { color: text }]}>{presetLabel}</Text>
                  </Pressable>
                );
              })}
            </View>

            {/* Custom Inputs */}
            <Text style={[styles.sectionTitle, { color: muted, marginTop: 16 }]}>
              {t('planner.rectWizard.customTitle')}
            </Text>

            <View style={styles.inputsRow}>
              <View style={styles.inputWrap}>
                <Text style={[styles.inputLabel, { color: muted }]}>
                  {t('planner.rectWizard.widthLabel')}
                </Text>
                <View style={[styles.inputContainer, { backgroundColor: cardBg, borderColor: border }]}>
                  <TextInput
                    style={[styles.input, { color: text }]}
                    keyboardType="numeric"
                    value={widthM}
                    onChangeText={(val) => {
                      setWidthM(val);
                      setError(null);
                    }}
                    placeholder="20.0"
                    placeholderTextColor={muted}
                  />
                  <Text style={[styles.inputUnit, { color: muted }]}>{t('planner.unit.m')}</Text>
                </View>
              </View>

              <View style={styles.inputWrap}>
                <Text style={[styles.inputLabel, { color: muted }]}>
                  {t('planner.rectWizard.heightLabel')}
                </Text>
                <View style={[styles.inputContainer, { backgroundColor: cardBg, borderColor: border }]}>
                  <TextInput
                    style={[styles.input, { color: text }]}
                    keyboardType="numeric"
                    value={heightM}
                    onChangeText={(val) => {
                      setHeightM(val);
                      setError(null);
                    }}
                    placeholder="30.0"
                    placeholderTextColor={muted}
                  />
                  <Text style={[styles.inputUnit, { color: muted }]}>{t('planner.unit.m')}</Text>
                </View>
              </View>
            </View>

            {/* Live calculation info */}
            <View style={[styles.infoBanner, { backgroundColor: cardBg, borderColor: border }]}>
              <Text style={[styles.infoText, { color: text }]}>
                {t('planner.rectWizard.calcArea')}
                <Text style={{ fontWeight: '700', color: '#10b981' }}>
                  {currentAreaM2.toFixed(1)} {t('planner.unit.sqM')}
                </Text>{' '}
                {t('planner.areaSummary.sotki', { val: currentSotki })}
              </Text>
            </View>

            {error && <Text style={styles.errorText}>{error}</Text>}

            {/* Action buttons */}
            <Pressable style={styles.submitBtn} onPress={handleApply}>
              <Check size={18} color="#ffffff" style={{ marginRight: 6 }} />
              <Text style={styles.submitBtnText}>{t('planner.rectWizard.submit')}</Text>
            </Pressable>
          </ScrollView>
        </View>
      </View>
      </ModalKeyboardView>
    </Modal>
  );
});

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
    justifyContent: 'flex-end',
  },
  backdrop: {
    ...StyleSheet.absoluteFill,
  },
  sheet: {
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
    maxHeight: '85%',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
  },
  title: {
    fontSize: 18,
    fontWeight: '700',
  },
  subtitle: {
    fontSize: 13,
    marginTop: 2,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    padding: 20,
  },
  sectionTitle: {
    fontSize: 12,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 8,
  },
  presetsGrid: {
    gap: 8,
  },
  presetCard: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
  },
  presetText: {
    fontSize: 14,
    fontWeight: '500',
  },
  inputsRow: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 6,
  },
  inputWrap: {
    flex: 1,
  },
  inputLabel: {
    fontSize: 12,
    marginBottom: 4,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    height: 44,
    borderRadius: 10,
    borderWidth: 1,
  },
  input: {
    flex: 1,
    fontSize: 16,
    fontWeight: '600',
  },
  inputUnit: {
    fontSize: 14,
    fontWeight: '500',
    marginLeft: 4,
  },
  infoBanner: {
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
    marginTop: 14,
  },
  infoText: {
    fontSize: 13,
  },
  errorText: {
    color: '#ef4444',
    fontSize: 13,
    marginTop: 8,
  },
  submitBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#0ea5e9',
    height: 48,
    borderRadius: 12,
    marginTop: 20,
    marginBottom: 10,
  },
  submitBtnText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '700',
  },
});
