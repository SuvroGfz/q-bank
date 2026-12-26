import React, { createContext, useContext, useEffect, useState } from 'react';
import type { User, Session } from '@supabase/supabase-js';
import { isAdminEmail } from '@qbank/shared';
import { supabase } from '../lib/supabase';
import { clearCache } from '../hooks/useAsync';
import { clearRecentVisits } from '../lib/recentlyVisited';

export type AccountStatus = 'active' | 'disabled';
interface AuthContextType {
  user: User | null;
  session: Session | null;
  isAuthenticated: boolean;
  isAdmin: boolean;
  isDisabled: boolean;
  userStatus: AccountStatus;
  loading: boolean;
  signInWithGoogleToken: (credential: string) => Promise<void>;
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
  signInWithGoogleToken: async () => {},
  signOut: async () => {},
});

export const useAuth = () => useContext(AuthContext);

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

    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (event, session) => {
        setSession(session);
        setUser(session?.user ?? null);
        setLoading(false);
        if (session?.user) {
          syncUserProfile(session.user, event === 'SIGNED_IN');
        } else {
          setDbRole(null);
          setUserStatus('active');
        }
      }
    );

    return () => subscription.unsubscribe();
  }, []);

  const signInWithGoogleToken = async (credential: string) => {
    const { error } = await supabase.auth.signInWithIdToken({
      provider: 'google',
      token: credential,
    });
    if (error) {
      console.error('Google sign-in error:', error.message);
      throw error;
    }
  };

  const signOut = async () => {
    clearCache();
    clearRecentVisits();
    const { error } = await supabase.auth.signOut();
    if (error) {
      console.error('Sign-out error:', error.message);
      throw error;
    }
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
        signInWithGoogleToken,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};
