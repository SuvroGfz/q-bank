import type { SupabaseClient } from '@supabase/supabase-js';
import type {
  AccountStatus,
  AdminProfileRow,
  SubjectAccessMode,
  SubjectAccessRow,
  SubjectRow,
  SubjectWithAccessMeta,
  UserRole,
} from '../types';

export interface GrantAccessInput {
  user_id?: string | null;
  user_email: string;
}

/**
 * Platform-agnostic admin user & per-subject access control queries
 * shared between QBank Web and QBank Mobile.
 */
export function createAccessQueries(supabase: SupabaseClient) {
  async function listProfiles(): Promise<AdminProfileRow[]> {
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .order('created_at', { ascending: false });
    if (error) throw error;

    const list = (data as AdminProfileRow[]) || [];
    return list.sort((a, b) => {
      if (a.role === 'admin' && b.role !== 'admin') return -1;
      if (a.role !== 'admin' && b.role === 'admin') return 1;
      return 0;
    });
  }

  async function updateUserRole(userId: string, role: UserRole): Promise<void> {
    const { error } = await supabase
      .from('profiles')
      .update({ role })
      .eq('id', userId);
    if (error) throw error;
  }

  async function updateUserStatus(userId: string, status: AccountStatus): Promise<void> {
    const { error } = await supabase
      .from('profiles')
      .update({ status })
      .eq('id', userId);
    if (error) throw error;
  }

  async function listSubjectsWithAccess(): Promise<SubjectWithAccessMeta[]> {
    const [{ data: subjects, error: sErr }, { data: grants, error: gErr }] = await Promise.all([
      supabase.from('subjects').select('*').order('order'),
      supabase.from('subject_access').select('subject_id'),
    ]);
    if (sErr) throw sErr;

    // Gracefully tolerate subject_access not existing yet during rollout
    const countMap = new Map<string, number>();
    if (!gErr && grants) {
      for (const row of grants as Array<{ subject_id: string }>) {
        countMap.set(row.subject_id, (countMap.get(row.subject_id) || 0) + 1);
      }
    }

    return ((subjects as SubjectRow[]) || []).map((s) => ({
      ...s,
      access_mode: s.access_mode || 'restricted',
      accessCount: countMap.get(s.id) || 0,
    }));
  }

  async function setSubjectAccessMode(
    subjectId: string,
    accessMode: SubjectAccessMode
  ): Promise<SubjectRow> {
    const { data, error } = await supabase
      .from('subjects')
      .update({ access_mode: accessMode })
      .eq('id', subjectId)
      .select()
      .single();
    if (error) throw error;
    return data as SubjectRow;
  }

  async function getSubjectAccessList(subjectId: string): Promise<SubjectAccessRow[]> {
    const { data, error } = await supabase
      .from('subject_access')
      .select('*')
      .eq('subject_id', subjectId)
      .order('created_at', { ascending: false });
    if (error) throw error;
    return (data as SubjectAccessRow[]) || [];
  }

  async function getUserSubjectAccess(
    userId: string,
    userEmail?: string | null
  ): Promise<SubjectAccessRow[]> {
    const normalizedEmail = userEmail?.trim().toLowerCase();
    const query = supabase.from('subject_access').select('*');
    const { data, error } = normalizedEmail
      ? await query.or(`user_id.eq.${userId},user_email.eq.${normalizedEmail}`)
      : await query.eq('user_id', userId);
    if (error) throw error;
    return (data as SubjectAccessRow[]) || [];
  }

  async function grantSubjectAccess(
    subjectId: string,
    entries: GrantAccessInput[],
    grantedBy?: string | null
  ): Promise<SubjectAccessRow[]> {
    const normalized = new Map<string, { subject_id: string; user_id: string | null; user_email: string; granted_by: string | null }>();
    for (const entry of entries) {
      const email = entry.user_email.trim().toLowerCase();
      if (!email) continue;
      normalized.set(email, {
        subject_id: subjectId,
        user_id: entry.user_id ?? null,
        user_email: email,
        granted_by: grantedBy ?? null,
      });
    }
    const payload = Array.from(normalized.values());
    if (payload.length === 0) return [];

    const { data, error } = await supabase
      .from('subject_access')
      .upsert(payload, { onConflict: 'subject_id,user_email' })
      .select();
    if (error) throw error;
    return (data as SubjectAccessRow[]) || [];
  }

  async function revokeSubjectAccess(subjectId: string, userEmail: string): Promise<void> {
    const email = userEmail.trim().toLowerCase();
    const { error } = await supabase
      .from('subject_access')
      .delete()
      .eq('subject_id', subjectId)
      .eq('user_email', email);
    if (error) throw error;
  }

  async function revokeAllSubjectAccess(subjectId: string): Promise<void> {
    const { error } = await supabase
      .from('subject_access')
      .delete()
      .eq('subject_id', subjectId);
    if (error) throw error;
  }

  return {
    listProfiles,
    updateUserRole,
    updateUserStatus,
    listSubjectsWithAccess,
    setSubjectAccessMode,
    getSubjectAccessList,
    getUserSubjectAccess,
    grantSubjectAccess,
    revokeSubjectAccess,
    revokeAllSubjectAccess,
  };
}
