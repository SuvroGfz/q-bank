import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  Image,
  TextInput,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  Modal,
  Switch,
  Alert,
  StyleSheet,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  Search,
  Shield,
  UserCheck,
  UserX,
  Lock,
  Globe,
  X,
  ChevronRight,
  AlertCircle,
  Calendar,
  LogIn,
} from 'lucide-react-native';
import type {
  AccountStatus,
  AdminProfileRow,
  SubjectWithAccessMeta,
  UserRole,
} from '@qbank/shared';
import { useAuth } from '../../src/contexts/AuthContext';
import { useTheme } from '../../src/contexts/ThemeContext';
import { accessApi } from '../../src/lib/supabase';
import { Card } from '../../src/components/ui/Card';
import { LoadingView } from '../../src/components/ui/LoadingView';
import { EmptyState } from '../../src/components/ui/EmptyState';

type UserFilter = 'all' | 'active' | 'disabled' | 'admin';

function formatDate(iso: string | null): string {
  if (!iso) return 'N/A';
  try {
    return new Date(iso).toLocaleDateString();
  } catch {
    return 'N/A';
  }
}

export default function AdminUsersScreen() {
  const { user: currentUser, isAdmin } = useAuth();
  const { colors } = useTheme();

  const [profiles, setProfiles] = useState<AdminProfileRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<UserFilter>('all');

  // Detail Modal state
  const [selectedUser, setSelectedUser] = useState<AdminProfileRow | null>(null);
  const [modalBusy, setModalBusy] = useState(false);
  const [allSubjects, setAllSubjects] = useState<SubjectWithAccessMeta[]>([]);
  const [grantedSubjectIds, setGrantedSubjectIds] = useState<Set<string>>(new Set());
  const [loadingAccess, setLoadingAccess] = useState(false);
  const [togglingSubjectId, setTogglingSubjectId] = useState<string | null>(null);

  const loadUsers = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      const list = await accessApi.listProfiles();
      setProfiles(list);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load users');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    if (isAdmin) loadUsers();
  }, [isAdmin, loadUsers]);

  const openUserDetail = async (profile: AdminProfileRow) => {
    setSelectedUser(profile);
    setLoadingAccess(true);
    try {
      const [subjects, grants] = await Promise.all([
        accessApi.listSubjectsWithAccess(),
        accessApi.getUserSubjectAccess(profile.id, profile.email),
      ]);
      setAllSubjects(subjects);
      setGrantedSubjectIds(new Set(grants.map((g) => g.subject_id)));
    } catch {
      setAllSubjects([]);
      setGrantedSubjectIds(new Set());
    } finally {
      setLoadingAccess(false);
    }
  };

  const handleRoleChange = async (target: AdminProfileRow, nextRole: UserRole) => {
    if (target.id === currentUser?.id || target.role === nextRole) return;
    setModalBusy(true);
    try {
      await accessApi.updateUserRole(target.id, nextRole);
      setProfiles((prev) =>
        prev.map((p) => (p.id === target.id ? { ...p, role: nextRole } : p))
      );
      setSelectedUser((prev) =>
        prev && prev.id === target.id ? { ...prev, role: nextRole } : prev
      );
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Failed to change role');
    } finally {
      setModalBusy(false);
    }
  };

  const handleToggleStatus = async (target: AdminProfileRow) => {
    if (target.id === currentUser?.id) return;
    const currentStatus: AccountStatus = target.status || 'active';
    const nextStatus: AccountStatus = currentStatus === 'disabled' ? 'active' : 'disabled';
    const label = target.full_name || target.email || 'this user';

    const applyUpdate = async () => {
      setModalBusy(true);
      try {
        await accessApi.updateUserStatus(target.id, nextStatus);
        setProfiles((prev) =>
          prev.map((p) => (p.id === target.id ? { ...p, status: nextStatus } : p))
        );
        setSelectedUser((prev) =>
          prev && prev.id === target.id ? { ...prev, status: nextStatus } : prev
        );
      } catch (err) {
        Alert.alert('Error', err instanceof Error ? err.message : 'Failed to update status');
      } finally {
        setModalBusy(false);
      }
    };

    if (nextStatus === 'disabled') {
      Alert.alert(
        'Disable Account',
        `Disable "${label}"? They will lose access to QBank until re-enabled.`,
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Disable', style: 'destructive', onPress: applyUpdate },
        ]
      );
    } else {
      await applyUpdate();
    }
  };

  const handleToggleSubjectAccess = async (subject: SubjectWithAccessMeta) => {
    if (!selectedUser?.email) return;
    const hasGrant = grantedSubjectIds.has(subject.id);
    setTogglingSubjectId(subject.id);
    try {
      if (hasGrant) {
        await accessApi.revokeSubjectAccess(subject.id, selectedUser.email);
        setGrantedSubjectIds((prev) => {
          const next = new Set(prev);
          next.delete(subject.id);
          return next;
        });
      } else {
        await accessApi.grantSubjectAccess(
          subject.id,
          [{ user_id: selectedUser.id, user_email: selectedUser.email }],
          currentUser?.id ?? null
        );
        setGrantedSubjectIds((prev) => new Set(prev).add(subject.id));
      }
    } catch (err) {
      Alert.alert(
        'Error',
        err instanceof Error ? err.message : 'Failed to update subject access'
      );
    } finally {
      setTogglingSubjectId(null);
    }
  };

  const counts = useMemo(() => {
    return {
      all: profiles.length,
      active: profiles.filter((p) => (p.status || 'active') === 'active').length,
      disabled: profiles.filter((p) => p.status === 'disabled').length,
      admin: profiles.filter((p) => p.role === 'admin').length,
    };
  }, [profiles]);

  const filtered = useMemo(() => {
    let list = profiles;
    if (filter === 'active') list = list.filter((p) => (p.status || 'active') === 'active');
    else if (filter === 'disabled') list = list.filter((p) => p.status === 'disabled');
    else if (filter === 'admin') list = list.filter((p) => p.role === 'admin');

    if (search.trim()) {
      const q = search.trim().toLowerCase();
      list = list.filter(
        (p) =>
          (p.email || '').toLowerCase().includes(q) ||
          (p.full_name || '').toLowerCase().includes(q)
      );
    }
    return list;
  }, [profiles, filter, search]);

  if (!isAdmin) {
    return (
      <View style={[styles.screen, { backgroundColor: colors.background }]}>
        <EmptyState
          icon={AlertCircle}
          title="Access Denied"
          description="Only administrators can view or manage users."
        />
      </View>
    );
  }

  if (loading) {
    return <LoadingView message="Loading users..." />;
  }

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => loadUsers(true)}
            tintColor={colors.primary}
          />
        }
      >
        {error ? (
          <Card style={[styles.errorCard, { borderColor: colors.destructive }]}>
            <Text style={[styles.errorText, { color: colors.destructiveText }]}>{error}</Text>
          </Card>
        ) : null}

        {/* Search */}
        <View
          style={[
            styles.searchBox,
            { backgroundColor: colors.card, borderColor: colors.border },
          ]}
        >
          <Search size={16} color={colors.mutedForeground} />
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Search by name or email..."
            placeholderTextColor={colors.mutedForeground}
            style={[styles.searchInput, { color: colors.foreground }]}
          />
          {search ? (
            <TouchableOpacity onPress={() => setSearch('')}>
              <X size={16} color={colors.mutedForeground} />
            </TouchableOpacity>
          ) : null}
        </View>

        {/* Filter Pills */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.pillRow}>
          {(
            [
              { id: 'all', label: `All (${counts.all})` },
              { id: 'active', label: `Active (${counts.active})` },
              { id: 'disabled', label: `Disabled (${counts.disabled})` },
              { id: 'admin', label: `Admins (${counts.admin})` },
            ] as const
          ).map((item) => {
            const active = filter === item.id;
            return (
              <TouchableOpacity
                key={item.id}
                onPress={() => setFilter(item.id)}
                style={[
                  styles.filterPill,
                  {
                    backgroundColor: active ? colors.primary : colors.card,
                    borderColor: active ? colors.primary : colors.border,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.filterPillText,
                    { color: active ? '#FFFFFF' : colors.mutedForeground },
                  ]}
                >
                  {item.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* User Cards */}
        {filtered.length === 0 ? (
          <EmptyState
            icon={UserCheck}
            title="No Users Found"
            description="No users match your current search or filter."
          />
        ) : (
          <View style={styles.list}>
            {filtered.map((u) => {
              const isSelf = u.id === currentUser?.id;
              const isDisabled = u.status === 'disabled';
              const initials = (u.full_name || u.email || 'U').slice(0, 2).toUpperCase();

              return (
                <TouchableOpacity
                  key={u.id}
                  activeOpacity={0.8}
                  onPress={() => openUserDetail(u)}
                >
                  <Card
                    style={[
                      styles.userCard,
                      isSelf ? { borderColor: colors.primary } : undefined,
                      isDisabled ? { borderColor: 'rgba(244,63,94,0.35)' } : undefined,
                    ]}
                  >
                    {u.avatar_url ? (
                      <Image
                        source={{ uri: u.avatar_url }}
                        style={[styles.avatar, isDisabled ? { opacity: 0.45 } : undefined]}
                      />
                    ) : (
                      <View
                        style={[
                          styles.avatarFallback,
                          { backgroundColor: 'rgba(13, 148, 136, 0.14)' },
                        ]}
                      >
                        <Text style={[styles.avatarInitial, { color: colors.primary }]}>
                          {initials}
                        </Text>
                      </View>
                    )}

                    <View style={styles.userInfo}>
                      <View style={styles.nameRow}>
                        <Text
                          style={[styles.userName, { color: colors.foreground }]}
                          numberOfLines={1}
                        >
                          {u.full_name || 'Unnamed User'}
                        </Text>
                        {isSelf ? (
                          <View style={[styles.badge, { backgroundColor: 'rgba(13,148,136,0.16)' }]}>
                            <Text style={[styles.badgeText, { color: colors.primary }]}>YOU</Text>
                          </View>
                        ) : null}
                      </View>
                      <Text
                        style={[styles.userEmail, { color: colors.mutedForeground }]}
                        numberOfLines={1}
                      >
                        {u.email || u.id}
                      </Text>
                      <View style={styles.metaRow}>
                        <View
                          style={[
                            styles.badge,
                            u.role === 'admin'
                              ? { backgroundColor: 'rgba(245,158,11,0.14)' }
                              : { backgroundColor: colors.muted },
                          ]}
                        >
                          <Text
                            style={[
                              styles.badgeText,
                              { color: u.role === 'admin' ? '#D97706' : colors.mutedForeground },
                            ]}
                          >
                            {u.role.toUpperCase()}
                          </Text>
                        </View>
                        <View
                          style={[
                            styles.badge,
                            isDisabled
                              ? { backgroundColor: 'rgba(244,63,94,0.14)' }
                              : { backgroundColor: 'rgba(16,185,129,0.14)' },
                          ]}
                        >
                          <Text
                            style={[
                              styles.badgeText,
                              { color: isDisabled ? '#F43F5E' : '#10B981' },
                            ]}
                          >
                            {isDisabled ? 'DISABLED' : 'ACTIVE'}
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
        )}
      </ScrollView>

      {/* User Detail Modal */}
      <Modal
        visible={!!selectedUser}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setSelectedUser(null)}
      >
        {selectedUser ? (
          <SafeAreaView
            edges={['top', 'bottom', 'left', 'right']}
            style={[styles.modalScreen, { backgroundColor: colors.background }]}
          >
            {/* Modal Header */}
            <View
              style={[
                styles.modalHeader,
                { borderBottomColor: colors.border, backgroundColor: colors.card },
              ]}
            >
              <Text style={[styles.modalTitle, { color: colors.foreground }]}>User Details</Text>
              <TouchableOpacity
                onPress={() => setSelectedUser(null)}
                style={styles.closeBtn}
              >
                <X size={20} color={colors.foreground} />
              </TouchableOpacity>
            </View>

            <ScrollView contentContainerStyle={styles.modalBody}>
              {/* Identity */}
              <Card style={styles.modalCard}>
                <View style={styles.modalIdentity}>
                  {selectedUser.avatar_url ? (
                    <Image source={{ uri: selectedUser.avatar_url }} style={styles.modalAvatar} />
                  ) : (
                    <View
                      style={[
                        styles.modalAvatarFallback,
                        { backgroundColor: 'rgba(13,148,136,0.14)' },
                      ]}
                    >
                      <Text style={{ fontSize: 22, fontWeight: '700', color: colors.primary }}>
                        {(selectedUser.full_name || selectedUser.email || 'U')
                          .slice(0, 2)
                          .toUpperCase()}
                      </Text>
                    </View>
                  )}
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.modalName, { color: colors.foreground }]}>
                      {selectedUser.full_name || 'Unnamed User'}
                    </Text>
                    <Text style={[styles.modalEmail, { color: colors.mutedForeground }]}>
                      {selectedUser.email || selectedUser.id}
                    </Text>
                  </View>
                </View>

                <View style={[styles.datesRow, { borderTopColor: colors.border }]}>
                  <View style={styles.dateItem}>
                    <Calendar size={13} color={colors.mutedForeground} />
                    <Text style={[styles.dateText, { color: colors.mutedForeground }]}>
                      Joined {formatDate(selectedUser.created_at)}
                    </Text>
                  </View>
                  <View style={styles.dateItem}>
                    <LogIn size={13} color={colors.mutedForeground} />
                    <Text style={[styles.dateText, { color: colors.mutedForeground }]}>
                      Last {formatDate(selectedUser.last_sign_in_at)}
                    </Text>
                  </View>
                </View>
              </Card>

              {/* Role & Status Controls */}
              {selectedUser.id !== currentUser?.id ? (
                <Card style={styles.modalCard}>
                  <Text style={[styles.sectionLabel, { color: colors.foreground }]}>Role</Text>
                  <View style={[styles.segmented, { borderColor: colors.border }]}>
                    {(['admin', 'user'] as const).map((r) => {
                      const active = selectedUser.role === r;
                      return (
                        <TouchableOpacity
                          key={r}
                          disabled={modalBusy}
                          onPress={() => handleRoleChange(selectedUser, r)}
                          style={[
                            styles.segmentBtn,
                            active
                              ? {
                                  backgroundColor:
                                    r === 'admin'
                                      ? 'rgba(245,158,11,0.16)'
                                      : 'rgba(13,148,136,0.14)',
                                }
                              : undefined,
                          ]}
                        >
                          {r === 'admin' ? (
                            <Shield size={14} color={active ? '#D97706' : colors.mutedForeground} />
                          ) : (
                            <UserCheck
                              size={14}
                              color={active ? colors.primary : colors.mutedForeground}
                            />
                          )}
                          <Text
                            style={[
                              styles.segmentText,
                              {
                                color: active
                                  ? r === 'admin'
                                    ? '#D97706'
                                    : colors.primary
                                  : colors.mutedForeground,
                              },
                            ]}
                          >
                            {r === 'admin' ? 'Admin' : 'User'}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>

                  <View style={[styles.statusRow, { borderTopColor: colors.border }]}>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.sectionLabel, { color: colors.foreground }]}>
                        Account Status
                      </Text>
                      <Text style={[styles.helperText, { color: colors.mutedForeground }]}>
                        {selectedUser.status === 'disabled'
                          ? 'Blocked from accessing QBank.'
                          : 'Allowed to access assigned subjects.'}
                      </Text>
                    </View>
                    <TouchableOpacity
                      disabled={modalBusy}
                      onPress={() => handleToggleStatus(selectedUser)}
                      style={[
                        styles.statusBtn,
                        selectedUser.status === 'disabled'
                          ? { backgroundColor: colors.primary }
                          : { borderColor: '#F43F5E', borderWidth: 1 },
                      ]}
                    >
                      {selectedUser.status === 'disabled' ? (
                        <UserCheck size={14} color="#FFFFFF" />
                      ) : (
                        <UserX size={14} color="#F43F5E" />
                      )}
                      <Text
                        style={{
                          fontSize: 12,
                          fontWeight: '700',
                          color: selectedUser.status === 'disabled' ? '#FFFFFF' : '#F43F5E',
                        }}
                      >
                        {selectedUser.status === 'disabled' ? 'Enable' : 'Disable'}
                      </Text>
                    </TouchableOpacity>
                  </View>
                </Card>
              ) : (
                <Text style={[styles.helperText, { color: colors.mutedForeground }]}>
                  You cannot disable or demote your own admin account.
                </Text>
              )}

              {/* Per-Subject Access */}
              <Card style={styles.modalCard}>
                <View style={styles.accessHeader}>
                  <Lock size={15} color={colors.primary} />
                  <Text style={[styles.sectionLabel, { color: colors.foreground }]}>
                    Subject Access
                  </Text>
                </View>

                {selectedUser.role === 'admin' ? (
                  <Text style={[styles.helperText, { color: colors.mutedForeground }]}>
                    Admins automatically have full access to every subject.
                  </Text>
                ) : loadingAccess ? (
                  <Text style={[styles.helperText, { color: colors.mutedForeground }]}>
                    Loading subjects...
                  </Text>
                ) : allSubjects.length === 0 ? (
                  <Text style={[styles.helperText, { color: colors.mutedForeground }]}>
                    No subjects found (or subject_access migration not run yet).
                  </Text>
                ) : (
                  <View style={{ gap: 8 }}>
                    {allSubjects.map((s) => {
                      const isPublic = s.access_mode === 'public';
                      const hasGrant = grantedSubjectIds.has(s.id);
                      return (
                        <View
                          key={s.id}
                          style={[
                            styles.subjectRow,
                            { borderColor: colors.border, backgroundColor: colors.background },
                          ]}
                        >
                          <Text style={{ fontSize: 18 }}>{s.icon || '📚'}</Text>
                          <View style={{ flex: 1 }}>
                            <Text
                              style={[styles.subjectName, { color: colors.foreground }]}
                              numberOfLines={1}
                            >
                              {s.name}
                            </Text>
                            <View style={styles.metaRow}>
                              {isPublic ? (
                                <Globe size={11} color="#10B981" />
                              ) : (
                                <Lock size={11} color="#F59E0B" />
                              )}
                              <Text
                                style={{
                                  fontSize: 11,
                                  color: isPublic ? '#10B981' : '#F59E0B',
                                }}
                              >
                                {isPublic ? 'Public (Open)' : 'Restricted'}
                              </Text>
                            </View>
                          </View>
                          {isPublic ? (
                            <Text style={{ fontSize: 11, color: colors.mutedForeground }}>
                              Allowed
                            </Text>
                          ) : (
                            <Switch
                              value={hasGrant}
                              disabled={togglingSubjectId === s.id || !selectedUser.email}
                              onValueChange={() => handleToggleSubjectAccess(s)}
                              trackColor={{ false: colors.muted, true: colors.primary }}
                              thumbColor="#FFFFFF"
                            />
                          )}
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
  errorCard: { padding: 12, borderWidth: 1 },
  errorText: { fontSize: 12 },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
  },
  searchInput: { flex: 1, fontSize: 14, padding: 0 },
  pillRow: { gap: 8, paddingVertical: 2 },
  filterPill: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
  },
  filterPillText: { fontSize: 12, fontWeight: '600' },
  list: { gap: 10 },
  userCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    gap: 12,
  },
  avatar: { width: 44, height: 44, borderRadius: 22 },
  avatarFallback: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitial: { fontSize: 15, fontWeight: '700' },
  userInfo: { flex: 1, gap: 3 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  userName: { fontSize: 15, fontWeight: '700', flexShrink: 1 },
  userEmail: { fontSize: 12 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 },
  badge: { paddingHorizontal: 7, paddingVertical: 2, borderRadius: 999 },
  badgeText: { fontSize: 10, fontWeight: '700' },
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
  closeBtn: { padding: 6 },
  modalBody: { padding: 16, gap: 14, paddingBottom: 40 },
  modalCard: { padding: 16, gap: 12 },
  modalIdentity: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  modalAvatar: { width: 56, height: 56, borderRadius: 28 },
  modalAvatarFallback: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalName: { fontSize: 18, fontWeight: '700' },
  modalEmail: { fontSize: 13, marginTop: 2 },
  datesRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    paddingTop: 10,
  },
  dateItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  dateText: { fontSize: 12 },
  sectionLabel: { fontSize: 14, fontWeight: '700' },
  helperText: { fontSize: 12, lineHeight: 17 },
  segmented: { flexDirection: 'row', borderWidth: 1, borderRadius: 10, overflow: 'hidden' },
  segmentBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
  },
  segmentText: { fontSize: 13, fontWeight: '700' },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderTopWidth: 1,
    paddingTop: 12,
  },
  statusBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 10,
  },
  accessHeader: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  subjectRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 10,
    borderRadius: 10,
    borderWidth: 1,
  },
  subjectName: { fontSize: 13, fontWeight: '600' },
});
