import {
  createAccessQueries,
  type AccountStatus,
  type GrantAccessInput,
  type SubjectAccessMode,
  type UserRole,
} from '@qbank/shared';
import { supabase } from '../lib/supabase';
import { invalidateAllCaches } from './admin';

const rawAccess = createAccessQueries(supabase);

export const listProfiles = () => rawAccess.listProfiles();
export const listSubjectsWithAccess = () => rawAccess.listSubjectsWithAccess();
export const getSubjectAccessList = (subjectId: string) =>
  rawAccess.getSubjectAccessList(subjectId);
export const getUserSubjectAccess = (userId: string, userEmail?: string | null) =>
  rawAccess.getUserSubjectAccess(userId, userEmail);

export async function updateUserRole(userId: string, role: UserRole) {
  await rawAccess.updateUserRole(userId, role);
  await invalidateAllCaches({ scope: 'access' });
}

export async function updateUserStatus(userId: string, status: AccountStatus) {
  await rawAccess.updateUserStatus(userId, status);
  await invalidateAllCaches({ scope: 'access' });
}

export async function setSubjectAccessMode(
  subjectId: string,
  accessMode: SubjectAccessMode
) {
  const result = await rawAccess.setSubjectAccessMode(subjectId, accessMode);
  await invalidateAllCaches({ scope: 'all' });
  return result;
}

export async function grantSubjectAccess(
  subjectId: string,
  entries: GrantAccessInput[],
  grantedBy?: string | null
) {
  const result = await rawAccess.grantSubjectAccess(subjectId, entries, grantedBy);
  await invalidateAllCaches({ scope: 'access' });
  return result;
}

export async function revokeSubjectAccess(subjectId: string, userEmail: string) {
  await rawAccess.revokeSubjectAccess(subjectId, userEmail);
  await invalidateAllCaches({ scope: 'access' });
}

export async function revokeAllSubjectAccess(subjectId: string) {
  await rawAccess.revokeAllSubjectAccess(subjectId);
  await invalidateAllCaches({ scope: 'access' });
}
