import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';
import {
  createQBankQueries,
  createAccessQueries,
  type AccountStatus,
  type GrantAccessInput,
  type SubjectAccessMode,
  type UserRole,
} from '@qbank/shared';
import { clearMobileCache } from '../hooks/useAsync';
import { getWebBaseUrl } from './links';

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error(
    'Missing Supabase environment variables. Set EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY in apps/mobile/.env'
  );
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    storage: AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});

async function notifyAccessCacheInvalidation(scope: 'access' | 'all' = 'access') {
  clearMobileCache();
  try {
    const {
      data: { session },
    } = await supabase.auth.getSession();
    if (!session?.access_token) return;
    await fetch(`${getWebBaseUrl()}/api/content?action=invalidate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${session.access_token}`,
      },
      body: JSON.stringify({ scope }),
    });
  } catch {
    // Non-blocking
  }
}

export const qbankApi = createQBankQueries(supabase);

const rawAccessApi = createAccessQueries(supabase);
export const accessApi = {
  ...rawAccessApi,
  async updateUserRole(userId: string, role: UserRole) {
    await rawAccessApi.updateUserRole(userId, role);
    await notifyAccessCacheInvalidation('access');
  },
  async updateUserStatus(userId: string, status: AccountStatus) {
    await rawAccessApi.updateUserStatus(userId, status);
    await notifyAccessCacheInvalidation('access');
  },
  async setSubjectAccessMode(subjectId: string, accessMode: SubjectAccessMode) {
    const res = await rawAccessApi.setSubjectAccessMode(subjectId, accessMode);
    await notifyAccessCacheInvalidation('all');
    return res;
  },
  async grantSubjectAccess(
    subjectId: string,
    entries: GrantAccessInput[],
    grantedBy?: string | null
  ) {
    const res = await rawAccessApi.grantSubjectAccess(subjectId, entries, grantedBy);
    await notifyAccessCacheInvalidation('access');
    return res;
  },
  async revokeSubjectAccess(subjectId: string, userEmail: string) {
    await rawAccessApi.revokeSubjectAccess(subjectId, userEmail);
    await notifyAccessCacheInvalidation('access');
  },
  async revokeAllSubjectAccess(subjectId: string) {
    await rawAccessApi.revokeAllSubjectAccess(subjectId);
    await notifyAccessCacheInvalidation('access');
  },
};
