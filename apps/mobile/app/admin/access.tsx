import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  Modal,
  Alert,
  StyleSheet,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  Lock,
  Globe,
  Users,
  UserPlus,
  Search,
  Check,
  CheckSquare,
  Square,
  X,
  Mail,
  ChevronRight,
  AlertCircle,
  Trash2,
} from 'lucide-react-native';
import type {
  AdminProfileRow,
  SubjectAccessMode,
  SubjectAccessRow,
  SubjectWithAccessMeta,
} from '@qbank/shared';
import { useAuth } from '../../src/contexts/AuthContext';
import { useTheme } from '../../src/contexts/ThemeContext';
import { accessApi } from '../../src/lib/supabase';
import { Card } from '../../src/components/ui/Card';
import { LoadingView } from '../../src/components/ui/LoadingView';
import { EmptyState } from '../../src/components/ui/EmptyState';

export default function AdminSubjectAccessScreen() {
  const { user: currentUser, isAdmin } = useAuth();
  const { colors } = useTheme();

  const [subjects, setSubjects] = useState<SubjectWithAccessMeta[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Modal state
  const [activeSubject, setActiveSubject] = useState<SubjectWithAccessMeta | null>(null);
  const [accessMode, setAccessMode] = useState<SubjectAccessMode>('restricted');
  const [grants, setGrants] = useState<SubjectAccessRow[]>([]);
  const [profiles, setProfiles] = useState<AdminProfileRow[]>([]);
  const [modalLoading, setModalLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [emailInput, setEmailInput] = useState('');
  const [studentFilter, setStudentFilter] = useState('');
  const [selectedEmails, setSelectedEmails] = useState<Set<string>>(new Set());

  const loadSubjects = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      const list = await accessApi.listSubjectsWithAccess();
      setSubjects(list);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load subjects');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    if (isAdmin) loadSubjects();
  }, [isAdmin, loadSubjects]);

  const openSubjectModal = async (subject: SubjectWithAccessMeta) => {
    setActiveSubject(subject);
    setAccessMode(subject.access_mode || 'restricted');
    setSelectedEmails(new Set());
    setEmailInput('');
    setStudentFilter('');
    setModalLoading(true);
    try {
      const [gList, pList] = await Promise.all([
        accessApi.getSubjectAccessList(subject.id),
        accessApi.listProfiles(),
      ]);
      setGrants(gList);
      setProfiles(pList);
    } catch (err) {
      Alert.alert(
        'Error',
        err instanceof Error
          ? err.message
          : 'Run the subject_access SQL migration first.'
      );
      setGrants([]);
    } finally {
      setModalLoading(false);
    }
  };

  const syncSubjectPatch = (
    subjectId: string,
    patch: Partial<Pick<SubjectWithAccessMeta, 'access_mode' | 'accessCount'>>
  ) => {
    setSubjects((prev) => prev.map((s) => (s.id === subjectId ? { ...s, ...patch } : s)));
    setActiveSubject((prev) =>
      prev && prev.id === subjectId ? { ...prev, ...patch } : prev
    );
  };

  const handleModeChange = async (mode: SubjectAccessMode) => {
    if (!activeSubject || mode === accessMode) return;
    setBusy(true);
    try {
      await accessApi.setSubjectAccessMode(activeSubject.id, mode);
      setAccessMode(mode);
      syncSubjectPatch(activeSubject.id, { access_mode: mode });
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Failed to update mode');
    } finally {
      setBusy(false);
    }
  };

  const grantedEmails = useMemo(
    () => new Set(grants.map((g) => g.user_email.toLowerCase())),
    [grants]
  );

  const profileByEmail = useMemo(() => {
    const map = new Map<string, AdminProfileRow>();
    for (const p of profiles) {
      if (p.email) map.set(p.email.toLowerCase(), p);
    }
    return map;
  }, [profiles]);

  const availableStudents = useMemo(() => {
    const q = studentFilter.trim().toLowerCase();
    return profiles
      .filter((p) => !!p.email && p.role !== 'admin')
      .filter((p) => {
        if (!q) return true;
        return (
          (p.email || '').toLowerCase().includes(q) ||
          (p.full_name || '').toLowerCase().includes(q)
        );
      });
  }, [profiles, studentFilter]);

  const addableSelected = useMemo(
    () => Array.from(selectedEmails).filter((e) => !grantedEmails.has(e)),
    [selectedEmails, grantedEmails]
  );

  const handleAddEmail = async () => {
    if (!activeSubject) return;
    const email = emailInput.trim().toLowerCase();
    if (!email || !email.includes('@')) {
      Alert.alert('Invalid Email', 'Please enter a valid student email address.');
      return;
    }
    if (grantedEmails.has(email)) {
      setEmailInput('');
      return;
    }
    setBusy(true);
    try {
      const matched = profileByEmail.get(email);
      await accessApi.grantSubjectAccess(
        activeSubject.id,
        [{ user_id: matched?.id ?? null, user_email: email }],
        currentUser?.id ?? null
      );
      const updated = await accessApi.getSubjectAccessList(activeSubject.id);
      setGrants(updated);
      setEmailInput('');
      syncSubjectPatch(activeSubject.id, { accessCount: updated.length });
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Failed to add student');
    } finally {
      setBusy(false);
    }
  };

  const handleBulkGrant = async () => {
    if (!activeSubject || addableSelected.length === 0) return;
    setBusy(true);
    try {
      const entries = addableSelected.map((email) => ({
        user_id: profileByEmail.get(email)?.id ?? null,
        user_email: email,
      }));
      await accessApi.grantSubjectAccess(activeSubject.id, entries, currentUser?.id ?? null);
      const updated = await accessApi.getSubjectAccessList(activeSubject.id);
      setGrants(updated);
      setSelectedEmails(new Set());
      syncSubjectPatch(activeSubject.id, { accessCount: updated.length });
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Failed to grant access');
    } finally {
      setBusy(false);
    }
  };

  const handleRevoke = async (email: string) => {
    if (!activeSubject) return;
    setBusy(true);
    try {
      await accessApi.revokeSubjectAccess(activeSubject.id, email);
      const updated = grants.filter((g) => g.user_email.toLowerCase() !== email.toLowerCase());
      setGrants(updated);
      syncSubjectPatch(activeSubject.id, { accessCount: updated.length });
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Failed to revoke access');
    } finally {
      setBusy(false);
    }
  };

  const handleRevokeAll = () => {
    if (!activeSubject || grants.length === 0) return;
    Alert.alert(
      'Revoke All',
      `Remove all ${grants.length} student access grants from "${activeSubject.name}"?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Revoke All',
          style: 'destructive',
          onPress: async () => {
            setBusy(true);
            try {
              await accessApi.revokeAllSubjectAccess(activeSubject.id);
              setGrants([]);
              syncSubjectPatch(activeSubject.id, { accessCount: 0 });
            } catch (err) {
              Alert.alert('Error', err instanceof Error ? err.message : 'Failed to revoke all');
            } finally {
              setBusy(false);
            }
          },
        },
      ]
    );
  };

  const toggleSelect = (email: string) => {
    const key = email.toLowerCase();
    setSelectedEmails((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  if (!isAdmin) {
    return (
      <View style={[styles.screen, { backgroundColor: colors.background }]}>
        <EmptyState
          icon={AlertCircle}
          title="Access Denied"
          description="Only administrators can manage subject access."
        />
      </View>
    );
  }

  if (loading) {
    return <LoadingView message="Loading subjects..." />;
  }

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => loadSubjects(true)}
            tintColor={colors.primary}
          />
        }
      >
        <Text style={[styles.subtitle, { color: colors.mutedForeground }]}>
          Tap any subject to switch between Public &amp; Restricted and choose which students can access it.
        </Text>

        {error ? (
          <Card style={[styles.errorCard, { borderColor: colors.destructive }]}>
            <Text style={[styles.errorText, { color: colors.destructiveText }]}>{error}</Text>
          </Card>
        ) : null}

        <View style={styles.list}>
          {subjects.map((s) => {
            const isPublic = s.access_mode === 'public';
            return (
              <TouchableOpacity
                key={s.id}
                activeOpacity={0.8}
                onPress={() => openSubjectModal(s)}
              >
                <Card style={styles.subjectCard}>
                  <View style={styles.subjectIconBox}>
                    <Text style={{ fontSize: 22 }}>{s.icon || '📚'}</Text>
                  </View>
                  <View style={{ flex: 1, gap: 4 }}>
                    <Text style={[styles.subjectName, { color: colors.foreground }]}>
                      {s.name}
                    </Text>
                    <View style={styles.badgeRow}>
                      <View
                        style={[
                          styles.badge,
                          isPublic
                            ? { backgroundColor: 'rgba(16,185,129,0.14)' }
                            : { backgroundColor: 'rgba(245,158,11,0.14)' },
                        ]}
                      >
                        {isPublic ? (
                          <Globe size={11} color="#10B981" />
                        ) : (
                          <Lock size={11} color="#D97706" />
                        )}
                        <Text
                          style={[
                            styles.badgeText,
                            { color: isPublic ? '#10B981' : '#D97706' },
                          ]}
                        >
                          {isPublic ? 'Public' : 'Restricted'}
                        </Text>
                      </View>

                      <View style={[styles.badge, { backgroundColor: colors.muted }]}>
                        <Users size={11} color={colors.mutedForeground} />
                        <Text style={[styles.badgeText, { color: colors.mutedForeground }]}>
                          {s.accessCount} student{s.accessCount !== 1 ? 's' : ''}
                        </Text>
                      </View>
                    </View>
                  </View>
                  <ChevronRight size={18} color={colors.mutedForeground} />
                </Card>
              </TouchableOpacity>
            );
          })}
        </View>
      </ScrollView>

      {/* Quizora-style Subject Access Modal */}
      <Modal
        visible={!!activeSubject}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setActiveSubject(null)}
      >
        {activeSubject ? (
          <SafeAreaView
            edges={['top', 'bottom', 'left', 'right']}
            style={[styles.modalScreen, { backgroundColor: colors.background }]}
          >
            <View
              style={[
                styles.modalHeader,
                { borderBottomColor: colors.border, backgroundColor: colors.card },
              ]}
            >
              <View style={{ flex: 1 }}>
                <Text style={[styles.modalTitle, { color: colors.foreground }]}>
                  Subject Access
                </Text>
                <Text
                  style={[styles.modalSub, { color: colors.mutedForeground }]}
                  numberOfLines={1}
                >
                  {activeSubject.icon} {activeSubject.name}
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => setActiveSubject(null)}
                style={styles.closeBtn}
              >
                <X size={20} color={colors.foreground} />
              </TouchableOpacity>
            </View>

            <ScrollView contentContainerStyle={styles.modalBody}>
              {/* Visibility Mode */}
              <Card style={styles.modalCard}>
                <Text style={[styles.sectionLabel, { color: colors.foreground }]}>
                  Visibility Mode
                </Text>
                <View style={styles.modeRow}>
                  <TouchableOpacity
                    disabled={busy}
                    onPress={() => handleModeChange('restricted')}
                    style={[
                      styles.modeBtn,
                      {
                        borderColor:
                          accessMode === 'restricted' ? '#F59E0B' : colors.border,
                        backgroundColor:
                          accessMode === 'restricted'
                            ? 'rgba(245,158,11,0.14)'
                            : colors.background,
                      },
                    ]}
                  >
                    <Lock
                      size={14}
                      color={accessMode === 'restricted' ? '#D97706' : colors.mutedForeground}
                    />
                    <Text
                      style={{
                        fontSize: 13,
                        fontWeight: '700',
                        color:
                          accessMode === 'restricted' ? '#D97706' : colors.mutedForeground,
                      }}
                    >
                      Restricted
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    disabled={busy}
                    onPress={() => handleModeChange('public')}
                    style={[
                      styles.modeBtn,
                      {
                        borderColor:
                          accessMode === 'public' ? '#10B981' : colors.border,
                        backgroundColor:
                          accessMode === 'public'
                            ? 'rgba(16,185,129,0.14)'
                            : colors.background,
                      },
                    ]}
                  >
                    <Globe
                      size={14}
                      color={accessMode === 'public' ? '#10B981' : colors.mutedForeground}
                    />
                    <Text
                      style={{
                        fontSize: 13,
                        fontWeight: '700',
                        color:
                          accessMode === 'public' ? '#10B981' : colors.mutedForeground,
                      }}
                    >
                      Public
                    </Text>
                  </TouchableOpacity>
                </View>
                <Text style={[styles.helperText, { color: colors.mutedForeground }]}>
                  {accessMode === 'public'
                    ? 'Open to all active signed-in users.'
                    : 'Only selected students below (and admins) can access this subject.'}
                </Text>
              </Card>

              {/* Add by email */}
              <Card style={styles.modalCard}>
                <Text style={[styles.sectionLabel, { color: colors.foreground }]}>
                  Add Student Email
                </Text>
                <View style={styles.addRow}>
                  <TextInput
                    value={emailInput}
                    onChangeText={setEmailInput}
                    placeholder="student@email.com"
                    placeholderTextColor={colors.mutedForeground}
                    keyboardType="email-address"
                    autoCapitalize="none"
                    style={[
                      styles.emailInput,
                      {
                        borderColor: colors.border,
                        backgroundColor: colors.background,
                        color: colors.foreground,
                      },
                    ]}
                  />
                  <TouchableOpacity
                    disabled={busy}
                    onPress={handleAddEmail}
                    style={[styles.addBtn, { backgroundColor: colors.primary }]}
                  >
                    <UserPlus size={15} color="#FFFFFF" />
                    <Text style={styles.addBtnText}>Add</Text>
                  </TouchableOpacity>
                </View>
              </Card>

              {/* Select Students Checklist */}
              <Card style={styles.modalCard}>
                <View style={styles.listHeader}>
                  <Text style={[styles.sectionLabel, { color: colors.foreground }]}>
                    Select Students
                  </Text>
                  {addableSelected.length > 0 ? (
                    <TouchableOpacity
                      disabled={busy}
                      onPress={handleBulkGrant}
                      style={[styles.bulkBtn, { backgroundColor: colors.primary }]}
                    >
                      <UserPlus size={13} color="#FFFFFF" />
                      <Text style={styles.bulkBtnText}>
                        Grant {addableSelected.length}
                      </Text>
                    </TouchableOpacity>
                  ) : null}
                </View>

                <View
                  style={[
                    styles.searchBox,
                    { borderColor: colors.border, backgroundColor: colors.background },
                  ]}
                >
                  <Search size={14} color={colors.mutedForeground} />
                  <TextInput
                    value={studentFilter}
                    onChangeText={setStudentFilter}
                    placeholder="Filter students..."
                    placeholderTextColor={colors.mutedForeground}
                    style={[styles.searchInput, { color: colors.foreground }]}
                  />
                </View>

                {modalLoading ? (
                  <Text style={[styles.helperText, { color: colors.mutedForeground }]}>
                    Loading students...
                  </Text>
                ) : availableStudents.length === 0 ? (
                  <Text style={[styles.helperText, { color: colors.mutedForeground }]}>
                    No matching students found.
                  </Text>
                ) : (
                  <View style={{ gap: 4 }}>
                    {availableStudents.map((p) => {
                      const email = (p.email || '').toLowerCase();
                      const alreadyAdded = grantedEmails.has(email);
                      const isSelected = selectedEmails.has(email);
                      return (
                        <TouchableOpacity
                          key={p.id}
                          disabled={alreadyAdded}
                          onPress={() => toggleSelect(email)}
                          style={[
                            styles.studentRow,
                            alreadyAdded ? { opacity: 0.55 } : undefined,
                          ]}
                        >
                          {alreadyAdded ? (
                            <Check size={16} color="#10B981" />
                          ) : isSelected ? (
                            <CheckSquare size={16} color={colors.primary} />
                          ) : (
                            <Square size={16} color={colors.mutedForeground} />
                          )}
                          <View style={{ flex: 1 }}>
                            <Text
                              style={[styles.studentName, { color: colors.foreground }]}
                              numberOfLines={1}
                            >
                              {p.full_name || p.email}
                            </Text>
                            {p.full_name ? (
                              <Text
                                style={[styles.studentEmail, { color: colors.mutedForeground }]}
                                numberOfLines={1}
                              >
                                {p.email}
                              </Text>
                            ) : null}
                          </View>
                          {alreadyAdded ? (
                            <Text style={{ fontSize: 10, color: '#10B981', fontWeight: '700' }}>
                              Granted
                            </Text>
                          ) : null}
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                )}
              </Card>

              {/* Current Access List */}
              <Card style={styles.modalCard}>
                <View style={styles.listHeader}>
                  <Text style={[styles.sectionLabel, { color: colors.foreground }]}>
                    {grants.length} Student{grants.length !== 1 ? 's' : ''} with Access
                  </Text>
                  {grants.length > 0 ? (
                    <TouchableOpacity onPress={handleRevokeAll} style={styles.revokeAllBtn}>
                      <Trash2 size={13} color="#F43F5E" />
                      <Text style={{ fontSize: 11, fontWeight: '700', color: '#F43F5E' }}>
                        Revoke all
                      </Text>
                    </TouchableOpacity>
                  ) : null}
                </View>

                {grants.length === 0 ? (
                  <Text style={[styles.helperText, { color: colors.mutedForeground }]}>
                    No students added yet.
                  </Text>
                ) : (
                  <View style={{ gap: 6 }}>
                    {grants.map((g) => {
                      const p = profileByEmail.get(g.user_email.toLowerCase());
                      return (
                        <View
                          key={g.id}
                          style={[
                            styles.grantRow,
                            { borderColor: colors.border, backgroundColor: colors.background },
                          ]}
                        >
                          <Mail size={14} color={colors.mutedForeground} />
                          <View style={{ flex: 1 }}>
                            <Text
                              style={[styles.studentName, { color: colors.foreground }]}
                              numberOfLines={1}
                            >
                              {p?.full_name || g.user_email}
                            </Text>
                            {p?.full_name ? (
                              <Text
                                style={[styles.studentEmail, { color: colors.mutedForeground }]}
                                numberOfLines={1}
                              >
                                {g.user_email}
                              </Text>
                            ) : (
                              <Text style={{ fontSize: 10, color: '#D97706' }}>
                                Pending sign-in
                              </Text>
                            )}
                          </View>
                          <TouchableOpacity
                            disabled={busy}
                            onPress={() => handleRevoke(g.user_email)}
                            style={{ padding: 6 }}
                          >
                            <X size={16} color="#F43F5E" />
                          </TouchableOpacity>
                        </View>
                      );
                    })}
                  </View>
                )}
              </Card>
            </ScrollView>
          </SafeAreaView>
        ) : null}
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: 16, gap: 12, paddingBottom: 32 },
  subtitle: { fontSize: 13, lineHeight: 19 },
  errorCard: { padding: 12, borderWidth: 1 },
  errorText: { fontSize: 12 },
  list: { gap: 10 },
  subjectCard: { flexDirection: 'row', alignItems: 'center', padding: 14, gap: 12 },
  subjectIconBox: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: 'rgba(13,148,136,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  subjectName: { fontSize: 15, fontWeight: '700' },
  badgeRow: { flexDirection: 'row', gap: 6, flexWrap: 'wrap' },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  badgeText: { fontSize: 11, fontWeight: '600' },
  modalScreen: { flex: 1 },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
  },
  modalTitle: { fontSize: 17, fontWeight: '700' },
  modalSub: { fontSize: 12, marginTop: 2 },
  closeBtn: { padding: 6 },
  modalBody: { padding: 16, gap: 14, paddingBottom: 40 },
  modalCard: { padding: 14, gap: 10 },
  sectionLabel: { fontSize: 14, fontWeight: '700' },
  helperText: { fontSize: 12, lineHeight: 17 },
  modeRow: { flexDirection: 'row', gap: 8 },
  modeBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
  },
  addRow: { flexDirection: 'row', gap: 8 },
  emailInput: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 14,
  },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    borderRadius: 10,
  },
  addBtnText: { color: '#FFFFFF', fontSize: 13, fontWeight: '700' },
  listHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  bulkBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  bulkBtnText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
  },
  searchInput: { flex: 1, fontSize: 13, padding: 0 },
  studentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 8,
    paddingHorizontal: 4,
  },
  studentName: { fontSize: 13, fontWeight: '600' },
  studentEmail: { fontSize: 11 },
  grantRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 10,
    paddingVertical: 9,
    borderRadius: 10,
    borderWidth: 1,
  },
  revokeAllBtn: { flexDirection: 'row', alignItems: 'center', gap: 4 },
});
