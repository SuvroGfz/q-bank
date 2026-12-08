import React, { useEffect } from 'react';
import { useRouter } from 'expo-router';
import { LoadingView } from '../../src/components/ui/LoadingView';
import { useAuth } from '../../src/contexts/AuthContext';

/**
 * Handles OAuth callback deep links (exp://.../auth/callback or qbank://auth/callback)
 * if Expo Router navigates here directly on Android/iOS.
 */
export default function AuthCallbackScreen() {
  const { isAuthenticated } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (isAuthenticated) {
      router.replace('/(tabs)');
    }
  }, [isAuthenticated, router]);

  return <LoadingView message="Completing sign-in..." />;
}
