import React, { createContext, useContext, useEffect, useState } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import * as WebBrowser from 'expo-web-browser';
import * as Linking from 'expo-linking';
import Constants, { ExecutionEnvironment } from 'expo-constants';
import { isAdminEmail, type AccountStatus } from '@qbank/shared';
import { supabase } from '../lib/supabase';
import { clearMobileCache } from '../hooks/useAsync';

function getOAuthRedirectUri(): string {
  const isExpoGo =
    Constants.executionEnvironment === ExecutionEnvironment.StoreClient ||
    Constants.appOwnership === 'expo';

  if (isExpoGo && Constants.expoConfig?.hostUri) {
    return `exp://${Constants.expoConfig.hostUri}/--/auth/callback`;
  }

  return Linking.createURL('auth/callback', { scheme: 'qbank' });
}

WebBrowser.maybeCompleteAuthSession();

interface AuthContextType {
  user: User | null;
  session: Session | null;
  isAuthenticated: boolean;
  isAdmin: boolean;
  isDisabled: boolean;
  userStatus: AccountStatus;
  loading: boolean;
  signInWithGoogle: () => Promise<void>;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  session: null,
  isAuthenticated: false,
  isAdmin: false,
  isDisabled: false,
  userStatus: 'active',
  loading: true,
  signInWithGoogle: async () => {},
  signInWithEmail: async () => {},
  signOut: async () => {},
});

export const useAuth = () => useContext(AuthContext);

function extractAuthParams(url: string): Record<string, string> {
  const params: Record<string, string> = {};
  const queryIndex = url.indexOf('?');
  const hashIndex = url.indexOf('#');

  const parseSegment = (segment: string) => {
    if (!segment) return;
    for (const pair of segment.split('&')) {
      const [rawKey, rawValue] = pair.split('=');
      if (rawKey && rawValue !== undefined) {
        params[decodeURIComponent(rawKey)] = decodeURIComponent(rawValue);
      }
    }
  };

  if (queryIndex !== -1) {
    const end = hashIndex > queryIndex ? hashIndex : url.length;
    parseSegment(url.slice(queryIndex + 1, end));
  }
  if (hashIndex !== -1) {
    parseSegment(url.slice(hashIndex + 1));
  }
  return params;
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [dbRole, setDbRole] = useState<string | null>(null);
  const [userStatus, setUserStatus] = useState<AccountStatus>('active');
  const [loading, setLoading] = useState(true);

  const syncUserProfile = async (currentUser: User, isNewSignIn = false) => {
    try {
      const meta = currentUser.user_metadata || {};
      const payload: Record<string, unknown> = {
        id: currentUser.id,
        email: currentUser.email ?? null,
        full_name: meta.full_name || meta.name || null,
        avatar_url: meta.avatar_url || meta.picture || null,
      };
      if (isNewSignIn || currentUser.last_sign_in_at) {
        payload.last_sign_in_at = isNewSignIn
          ? new Date().toISOString()
          : currentUser.last_sign_in_at;
      }

      const { data } = await supabase
        .from('profiles')
        .upsert(payload, { onConflict: 'id' })
        .select('role, status')
        .single();

      if (data?.role) {
        setDbRole(data.role);
      }
      if (data?.status === 'disabled' || data?.status === 'active') {
        setUserStatus(data.status);
      }
    } catch {
      // Non-blocking: ignore if profiles table or status column is not created yet
    }
  };

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setUser(session?.user ?? null);
      setLoading(false);
      if (session?.user) {
        syncUserProfile(session.user, false);
      }
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, nextSession) => {
      setSession(nextSession);
      setUser(nextSession?.user ?? null);
      setLoading(false);
      if (nextSession?.user) {
        syncUserProfile(nextSession.user, event === 'SIGNED_IN');
      } else {
        setDbRole(null);
        setUserStatus('active');
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  const completeAuthFromUrl = async (url: string) => {
    const params = extractAuthParams(url);
    if (params.error_description || params.error) {
      throw new Error(params.error_description || params.error);
    }

    if (params.code) {
      console.log('[QBank Auth] Exchanging PKCE code for session...');
      const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(params.code);
      if (exchangeError) throw exchangeError;
      return;
    }

    if (params.access_token && params.refresh_token) {
      console.log('[QBank Auth] Setting session from tokens...');
      const { error: sessionError } = await supabase.auth.setSession({
        access_token: params.access_token,
        refresh_token: params.refresh_token,
      });
      if (sessionError) throw sessionError;
      return;
    }

    throw new Error('No auth code or session tokens found in redirect URL');
  };

  const signInWithGoogle = async () => {
    const redirectTo = getOAuthRedirectUri();
    console.log('[QBank Auth] 1. redirectTo =', redirectTo);

    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo,
        skipBrowserRedirect: true,
      },
    });

    if (error) throw error;
    if (!data?.url) throw new Error('No OAuth URL returned by Supabase');

    let handledByLinking = false;
    const linkingSub = Linking.addEventListener('url', async ({ url }) => {
      if (url.includes('auth/callback') || url.includes('code=') || url.includes('access_token=')) {
        console.log('[QBank Auth] Deep link received:', url);
        handledByLinking = true;
        try {
          WebBrowser.dismissBrowser();
        } catch {
          // ignore
        }
        try {
          await completeAuthFromUrl(url);
        } catch (err) {
          console.error('[QBank Auth] Deep link auth error:', err);
        }
      }
    });

    try {
      console.log('[QBank Auth] 2. Opening auth session browser...');
      const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
      console.log('[QBank Auth] 3. Browser result type =', result.type);

      if (handledByLinking) return;

      if (result.type !== 'success' || !result.url) {
        if (result.type === 'cancel' || result.type === 'dismiss') {
          return;
        }
        throw new Error(
          `Google sign-in did not complete (${result.type}). Ensure "${redirectTo}" is in Supabase Redirect URLs.`
        );
      }

      await completeAuthFromUrl(result.url);
    } finally {
      linkingSub.remove();
    }
  };

  const signInWithEmail = async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    if (error) throw error;
  };

  const signOut = async () => {
    clearMobileCache();
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
  };

  const isAuthenticated = !!session;
  const isAdmin = dbRole === 'admin' || isAdminEmail(user?.email);
  const isDisabled = !isAdmin && userStatus === 'disabled';

  return (
    <AuthContext.Provider
      value={{
        user,
        session,
        isAuthenticated,
        isAdmin,
        isDisabled,
        userStatus,
        loading,
        signInWithGoogle,
        signInWithEmail,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};
