import { Pressable, StyleSheet, Text, View } from 'react-native';
import { AlertTriangle, RotateCw, WifiOff } from 'lucide-react-native';
import { useI18n } from '@/src/i18n';
import { formatApiError, isNetworkError } from '@/src/lib/api-errors';
import { useTheme } from '@/src/theme/theme-context';

interface QueryErrorCardProps {
  error: unknown;
  title?: string;
  fallbackMessage?: string;
  onRetry?: () => void;
}

/**
 * Компактна картка помилки завантаження для списків та екранів,
 * щоб не показувати оманливий порожній стан при збої мережі або сервера.
 */
export function QueryErrorCard({
  error,
  title,
  fallbackMessage,
  onRetry,
}: QueryErrorCardProps) {
  const { theme } = useTheme();
  const { t } = useI18n();
  const network = isNetworkError(error);
  const resolvedFallback = fallbackMessage ?? t('errors.loadFailed');
  const message = formatApiError(error, resolvedFallback);

  return (
    <View style={[styles.card, { backgroundColor: theme.pn, borderColor: theme.bd }]}>
      <View style={[styles.iconWrap, { backgroundColor: theme.errorBg }]}>
        {network ? (
          <WifiOff size={24} color={theme.danger} />
        ) : (
          <AlertTriangle size={24} color={theme.danger} />
        )}
      </View>
      <Text style={[styles.title, { color: theme.tx, fontSize: theme.fontSize.lg }]} maxFontSizeMultiplier={1.3}>
        {title ?? (network ? t('errors.noServerConnection') : t('errors.loadingErrorTitle'))}
      </Text>
      <Text style={[styles.message, { color: theme.mu, fontSize: theme.fontSize.sm }]} maxFontSizeMultiplier={1.3}>
        {message}
      </Text>
      {onRetry ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('errors.retryAccessibility')}
          onPress={onRetry}
          style={[styles.retryBtn, { backgroundColor: theme.ac }]}
        >
          <RotateCw size={15} color="#ffffff" />
          <Text style={[styles.retryText, { fontSize: theme.fontSize.md }]} maxFontSizeMultiplier={1.3}>
            {t('common.retry')}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: 24,
    borderRadius: 18,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 12,
    gap: 8,
  },
  iconWrap: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  title: {
    fontSize: 16,
    fontWeight: '700',
    textAlign: 'center',
  },
  message: {
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 19,
    maxWidth: 300,
  },
  retryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 10,
    paddingHorizontal: 18,
    borderRadius: 12,
    marginTop: 8,
  },
  retryText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '700',
  },
});

