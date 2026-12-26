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
  void invalidateAllCaches();
}

export async function updateUserStatus(userId: string, status: AccountStatus) {
  await rawAccess.updateUserStatus(userId, status);
  void invalidateAllCaches();
}

export async function setSubjectAccessMode(
  subjectId: string,
  accessMode: SubjectAccessMode
) {
  const result = await rawAccess.setSubjectAccessMode(subjectId, accessMode);
  void invalidateAllCaches();
  return result;
}

export async function grantSubjectAccess(
  subjectId: string,
  entries: GrantAccessInput[],
  grantedBy?: string | null
) {
  const result = await rawAccess.grantSubjectAccess(subjectId, entries, grantedBy);
  void invalidateAllCaches();
  return result;
}

export async function revokeSubjectAccess(subjectId: string, userEmail: string) {
  await rawAccess.revokeSubjectAccess(subjectId, userEmail);
  void invalidateAllCaches();
}

export async function revokeAllSubjectAccess(subjectId: string) {
  await rawAccess.revokeAllSubjectAccess(subjectId);
  void invalidateAllCaches();
}
