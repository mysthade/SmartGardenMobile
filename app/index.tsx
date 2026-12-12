import { Redirect } from 'expo-router';
import { AppLoadingSkeleton } from '@/src/components/skeleton';
import { useAuth } from '@/src/features/auth/auth-context';
import { useNetwork } from '@/src/features/network/network-context';

/**
 * Auth gate:
 * loading / pending offline restore → app skeleton, anonymous → /welcome, authenticated → /dashboard.
 */
export default function Index() {
  const { status, pendingOfflineRestore } = useAuth();
  const { isOffline, isInitialized } = useNetwork();

  if (!isInitialized || status === 'loading' || (isOffline && pendingOfflineRestore)) {
    return <AppLoadingSkeleton testID="index-loading-skeleton" />;
  }

  return <Redirect href={status === 'authenticated' ? '/dashboard' : '/welcome'} />;
}
