import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Users,
  Shield,
  UserCheck,
  UserX,
  RefreshCw,
  Search,
  Calendar,
  LogIn,
  Mail,
  ChevronRight,
  X,
  Lock,
  CheckCircle2,
  Ban,
} from 'lucide-react';
import { Card, CardContent } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { StatCard } from '../components/ui/StatCard';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../lib/supabase';

export type UserRole = 'admin' | 'user';
export type UserStatus = 'active' | 'disabled';

export interface UserProfileRow {
  id: string;
  email: string | null;
  full_name: string | null;
  avatar_url: string | null;
  role: UserRole;
  status?: UserStatus;
  last_sign_in_at: string | null;
  created_at: string;
}

const ROLES: { value: UserRole; label: string; icon: typeof Shield; activeClass: string }[] = [
  {
    value: 'admin',
    label: 'Admin',
    icon: Shield,
    activeClass: 'bg-amber-500/15 text-amber-500 border-amber-500/30',
  },
  {
    value: 'user',
    label: 'User',
    icon: UserCheck,
    activeClass: 'bg-secondary/15 text-foreground border-border',
  },
];

function formatDate(iso: string | null): string {
  if (!iso) return 'N/A';
  try {
    return new Date(iso).toLocaleDateString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  } catch {
    return 'N/A';
  }
}

function getAvatarUrl(profile: UserProfileRow): string {
  if (profile.avatar_url) return profile.avatar_url;
  const name = profile.full_name || profile.email || 'U';
  return `https://ui-avatars.com/api/?name=${encodeURIComponent(name)}&background=random`;
}

// ---- User Detail Modal (Quizora-inspired) ----
const UserDetailModal: React.FC<{
  profile: UserProfileRow;
  isSelf: boolean;
  actionLoading: boolean;
  onClose: () => void;
  onRoleChange: (profile: UserProfileRow, role: UserRole) => void;
  onToggleStatus: (profile: UserProfileRow) => void;
}> = ({ profile, isSelf, actionLoading, onClose, onRoleChange, onToggleStatus }) => {
  const effectiveStatus: UserStatus = profile.status || 'active';
  const isDisabled = effectiveStatus === 'disabled';

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <AnimatePresence>
      <motion.div
        className="fixed inset-0 z-50 flex items-start justify-center pt-[10vh] px-4"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
      >
        <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={onClose} />

        <motion.div
          className="relative bg-background border border-border rounded-2xl shadow-2xl w-full max-w-xl max-h-[80vh] overflow-hidden flex flex-col z-10"
          initial={{ opacity: 0, y: 30, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 30, scale: 0.96 }}
          transition={{ type: 'spring', damping: 25, stiffness: 300 }}
        >
          {/* Header */}
          <div className="p-6 pb-4 border-b border-border flex items-start justify-between gap-4">
            <div className="flex items-center gap-4 min-w-0">
              <img
                src={getAvatarUrl(profile)}
                alt={profile.full_name || 'User'}
                referrerPolicy="no-referrer"
                className="w-14 h-14 rounded-full border-2 border-primary/20 object-cover shrink-0"
              />
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="text-lg font-bold text-foreground truncate">
                    {profile.full_name || 'Unnamed User'}
                  </h2>
                  {isSelf && (
                    <span className="text-[10px] bg-primary/20 text-primary px-1.5 py-0.5 rounded-full font-bold">
                      YOU
                    </span>
                  )}
                </div>
                <p className="text-sm text-muted-foreground flex items-center gap-1.5 truncate mt-0.5">
                  <Mail className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">{profile.email || profile.id}</span>
                </p>
                <div className="flex items-center gap-2 mt-2 flex-wrap">
                  <span
                    className={`inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full border ${
                      profile.role === 'admin'
                        ? 'bg-amber-500/10 text-amber-500 border-amber-500/30'
                        : 'bg-muted text-muted-foreground border-border'
                    }`}
                  >
                    <Shield size={10} />
                    {profile.role}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full border ${
                      isDisabled
                        ? 'bg-rose-500/10 text-rose-500 border-rose-500/30'
                        : 'bg-emerald-500/10 text-emerald-500 border-emerald-500/30'
                    }`}
                  >
                    {isDisabled ? <Ban size={10} /> : <CheckCircle2 size={10} />}
                    {isDisabled ? 'Disabled' : 'Active'}
                  </span>
                </div>
              </div>
            </div>
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg hover:bg-muted transition-colors text-muted-foreground hover:text-foreground shrink-0 cursor-pointer"
              aria-label="Close user detail"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* Body */}
          <div className="p-6 space-y-5 overflow-y-auto">
            {/* Dates */}
            <div className="grid grid-cols-2 gap-3 rounded-xl border border-border bg-muted/30 p-4">
              <div>
                <p className="text-xs text-muted-foreground flex items-center gap-1.5">
                  <Calendar className="h-3.5 w-3.5" />
                  Joined
                </p>
                <p className="text-sm font-semibold text-foreground mt-0.5">
                  {formatDate(profile.created_at)}
                </p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground flex items-center gap-1.5">
                  <LogIn className="h-3.5 w-3.5" />
                  Last Login
                </p>
                <p className="text-sm font-semibold text-foreground mt-0.5">
                  {formatDate(profile.last_sign_in_at)}
                </p>
              </div>
            </div>

            {/* Role & Status Controls */}
            {!isSelf ? (
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-foreground">Role</p>
                    <p className="text-xs text-muted-foreground">
                      Admins can manage content, users, and MCP keys.
                    </p>
                  </div>
                  <div className="flex rounded-lg border border-border overflow-hidden shrink-0">
                    {ROLES.map((r) => {
                      const Icon = r.icon;
                      const isActive = profile.role === r.value;
                      return (
                        <button
                          key={r.value}
                          disabled={actionLoading}
                          onClick={() => onRoleChange(profile, r.value)}
                          className={`flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider px-3 py-2 transition-all cursor-pointer disabled:opacity-50 ${
                            isActive
                              ? r.activeClass
                              : 'bg-transparent text-muted-foreground/60 hover:text-foreground hover:bg-muted/50'
                          }`}
                        >
                          <Icon size={12} />
                          {r.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="flex items-center justify-between gap-3 pt-3 border-t border-border">
                  <div>
                    <p className="text-sm font-semibold text-foreground">Account Status</p>
                    <p className="text-xs text-muted-foreground">
                      {isDisabled
                        ? 'Disabled users are blocked from accessing QBank content.'
                        : 'Active users can browse subjects, questions, and export PDFs.'}
                    </p>
                  </div>
                  <Button
                    size="sm"
                    variant={isDisabled ? 'primary' : 'outline'}
                    disabled={actionLoading}
                    onClick={() => onToggleStatus(profile)}
                    className={`shrink-0 gap-1.5 text-xs ${
                      !isDisabled
                        ? 'border-rose-500/30 text-rose-500 hover:bg-rose-500/10'
                        : ''
                    }`}
                  >
                    {isDisabled ? (
                      <>
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Enable User
                      </>
                    ) : (
                      <>
                        <UserX className="h-3.5 w-3.5" />
                        Disable User
                      </>
                    )}
                  </Button>
                </div>
              </div>
            ) : (
              <p className="text-xs text-muted-foreground italic">
                You cannot disable or demote your own admin account.
              </p>
            )}

            {/* Exclusive Access Foundation */}
            <div className="rounded-xl border border-dashed border-border bg-muted/20 p-4 space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-semibold text-foreground">
                <Lock className="h-3.5 w-3.5 text-primary" />
                Exclusive Access &amp; Permissions (Coming Soon)
              </div>
              <p className="text-xs text-muted-foreground">
                Per-subject, premium batch, and feature-level access flags will appear here
                without changing the user&apos;s active/disabled status.
              </p>
            </div>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
};

// ---- Main Admin Users Tab ----
type UserFilter = 'all' | 'active' | 'disabled' | 'admin';

export const AdminUsersTab: React.FC = () => {
  const { user: currentUser } = useAuth();
  const [profiles, setProfiles] = useState<UserProfileRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<UserFilter>('all');
  const [selectedUser, setSelectedUser] = useState<UserProfileRow | null>(null);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  const showToast = (message: string, type: 'success' | 'error' = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3000);
  };

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const { data, error: fetchErr } = await supabase
        .from('profiles')
        .select('*')
        .order('created_at', { ascending: false });

      if (fetchErr) throw fetchErr;
      const list = ((data as UserProfileRow[]) || []).sort((a, b) => {
        if (a.role === 'admin' && b.role !== 'admin') return -1;
        if (a.role !== 'admin' && b.role === 'admin') return 1;
        return 0;
      });
      setProfiles(list);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to load users');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  const handleRoleChange = async (target: UserProfileRow, newRole: UserRole) => {
    if (target.id === currentUser?.id || target.role === newRole) return;
    setActionLoadingId(target.id);
    try {
      const { error: updateErr } = await supabase
        .from('profiles')
        .update({ role: newRole })
        .eq('id', target.id);
      if (updateErr) throw updateErr;

      setProfiles((prev) =>
        prev.map((p) => (p.id === target.id ? { ...p, role: newRole } : p))
      );
      setSelectedUser((prev) =>
        prev && prev.id === target.id ? { ...prev, role: newRole } : prev
      );
      showToast(`Role changed to ${newRole}`);
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to change role', 'error');
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleToggleStatus = async (target: UserProfileRow) => {
    if (target.id === currentUser?.id) return;
    const currentStatus: UserStatus = target.status || 'active';
    const nextStatus: UserStatus = currentStatus === 'disabled' ? 'active' : 'disabled';
    const label = target.full_name || target.email || target.id;

    if (
      nextStatus === 'disabled' &&
      !confirm(`Disable "${label}"? They will lose access to QBank until re-enabled.`)
    ) {
      return;
    }

    setActionLoadingId(target.id);
    try {
      const { error: updateErr } = await supabase
        .from('profiles')
        .update({ status: nextStatus })
        .eq('id', target.id);
      if (updateErr) throw updateErr;

      setProfiles((prev) =>
        prev.map((p) => (p.id === target.id ? { ...p, status: nextStatus } : p))
      );
      setSelectedUser((prev) =>
        prev && prev.id === target.id ? { ...prev, status: nextStatus } : prev
      );
      showToast(nextStatus === 'disabled' ? `Disabled ${label}` : `Enabled ${label}`);
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to update status', 'error');
    } finally {
      setActionLoadingId(null);
    }
  };

  const counts = useMemo(() => {
    const active = profiles.filter((p) => (p.status || 'active') === 'active').length;
    const disabled = profiles.filter((p) => p.status === 'disabled').length;
    const admins = profiles.filter((p) => p.role === 'admin').length;
    return { total: profiles.length, active, disabled, admins };
  }, [profiles]);

  const filteredProfiles = useMemo(() => {
    let list = profiles;
    if (filter === 'active') list = list.filter((p) => (p.status || 'active') === 'active');
    else if (filter === 'disabled') list = list.filter((p) => p.status === 'disabled');
    else if (filter === 'admin') list = list.filter((p) => p.role === 'admin');

    if (search.trim()) {
      const q = search.toLowerCase().trim();
      list = list.filter(
        (p) =>
          (p.email && p.email.toLowerCase().includes(q)) ||
          (p.full_name && p.full_name.toLowerCase().includes(q))
      );
    }
    return list;
  }, [profiles, filter, search]);

  return (
    <div className="space-y-6">
      {/* Toast */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className={`fixed top-20 right-4 z-50 px-4 py-3 rounded-lg shadow-lg text-sm font-medium text-white ${
              toast.type === 'success' ? 'bg-emerald-500' : 'bg-rose-500'
            }`}
          >
            {toast.message}
          </motion.div>
        )}
      </AnimatePresence>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Total Users"
          value={counts.total}
          icon={Users}
          subtext="Registered accounts"
          color="primary"
        />
        <StatCard
          label="Active Users"
          value={counts.active}
          icon={UserCheck}
          subtext="Allowed access"
          color="accent"
        />
        <StatCard
          label="Disabled Users"
          value={counts.disabled}
          icon={UserX}
          subtext="Blocked from access"
          color="secondary"
        />
        <StatCard
          label="Admins"
          value={counts.admins}
          icon={Shield}
          subtext="Full management"
          color="primary"
        />
      </div>

      {/* Controls */}
      <Card>
        <CardContent className="p-5 pt-5 space-y-4">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-2">
              <Users className="h-5 w-5 text-primary" />
              <h3 className="text-lg font-bold text-foreground">User Management</h3>
            </div>
            <Button
              size="sm"
              variant="outline"
              onClick={fetchUsers}
              disabled={loading}
              className="gap-1.5 text-xs"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </Button>
          </div>

          {error && (
            <div className="rounded-lg border border-amber-500/40 bg-amber-500/5 px-4 py-3 text-xs text-amber-600 dark:text-amber-400">
              <p className="font-semibold">Unable to load users</p>
              <p className="text-muted-foreground mt-0.5">
                Ensure the <code>profiles</code> table and <code>status</code> SQL migration have been run. ({error})
              </p>
            </div>
          )}

          {/* Search + Filter pills */}
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by name or email..."
                className="w-full h-9 pl-9 pr-3 rounded-lg border border-border bg-background text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50"
              />
            </div>

            <div className="flex items-center gap-1.5 flex-wrap">
              {(
                [
                  { id: 'all', label: `All (${counts.total})` },
                  { id: 'active', label: `Active (${counts.active})` },
                  { id: 'disabled', label: `Disabled (${counts.disabled})` },
                  { id: 'admin', label: `Admins (${counts.admins})` },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setFilter(tab.id)}
                  className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-colors cursor-pointer ${
                    filter === tab.id
                      ? 'bg-primary text-primary-foreground border-primary'
                      : 'bg-transparent text-muted-foreground border-border hover:bg-muted/50'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {/* Quizora-style User Card List */}
          {loading ? (
            <div className="space-y-2">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-16 rounded-xl bg-muted/40 animate-pulse" />
              ))}
            </div>
          ) : filteredProfiles.length === 0 ? (
            <p className="text-sm text-muted-foreground py-8 text-center">
              No users match your current filter.
            </p>
          ) : (
            <div className="grid gap-2">
              {filteredProfiles.map((u) => {
                const isSelf = u.id === currentUser?.id;
                const isDisabled = (u.status || 'active') === 'disabled';
                const busy = actionLoadingId === u.id;

                return (
                  <Card
                    key={u.id}
                    className={`group transition-all hover:shadow-md ${
                      isSelf
                        ? 'border-primary/40'
                        : isDisabled
                        ? 'border-rose-500/25 bg-rose-500/[0.02]'
                        : 'hover:border-primary/25'
                    }`}
                  >
                    <CardContent className="p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                      {/* Left: clickable avatar + info */}
                      <div
                        className="flex items-center gap-3.5 min-w-0 flex-1 cursor-pointer"
                        onClick={() => setSelectedUser(u)}
                      >
                        <img
                          src={getAvatarUrl(u)}
                          alt={u.full_name || 'User'}
                          referrerPolicy="no-referrer"
                          className={`w-11 h-11 rounded-full border ring-2 ring-primary/10 object-cover shrink-0 transition-all ${
                            isDisabled ? 'opacity-50 grayscale' : 'group-hover:ring-primary/30'
                          }`}
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <h4 className="font-semibold text-sm text-foreground truncate group-hover:text-primary transition-colors">
                              {u.full_name || 'Unnamed User'}
                            </h4>
                            {isSelf && (
                              <span className="text-[10px] bg-primary/20 text-primary px-1.5 py-0.5 rounded-full font-bold shrink-0">
                                YOU
                              </span>
                            )}
                            <span
                              className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border shrink-0 ${
                                isDisabled
                                  ? 'bg-rose-500/10 text-rose-500 border-rose-500/25'
                                  : 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/25'
                              }`}
                            >
                              {isDisabled ? 'Disabled' : 'Active'}
                            </span>
                          </div>
                          <p className="text-xs text-muted-foreground truncate mt-0.5">
                            {u.email || u.id}
                          </p>
                        </div>
                        <ChevronRight className="h-4 w-4 text-muted-foreground/40 group-hover:text-primary/60 hidden sm:block shrink-0 transition-colors" />
                      </div>

                      {/* Right: date + segmented role + status toggle */}
                      <div
                        className="flex items-center gap-2.5 flex-wrap shrink-0"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <span className="text-xs text-muted-foreground hidden md:block">
                          Joined {formatDate(u.created_at)}
                        </span>

                        {isSelf ? (
                          <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider px-3 py-1.5 rounded-lg border bg-amber-500/10 text-amber-500 border-amber-500/30">
                            <Shield size={13} />
                            Admin
                          </div>
                        ) : (
                          <>
                            {/* Segmented role toggle (Quizora-style) */}
                            <div className="flex rounded-lg border border-border overflow-hidden">
                              {ROLES.map((r) => {
                                const Icon = r.icon;
                                const isActive = u.role === r.value;
                                return (
                                  <button
                                    key={r.value}
                                    disabled={busy}
                                    onClick={() => handleRoleChange(u, r.value)}
                                    className={`flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider px-2.5 py-1.5 transition-all cursor-pointer disabled:opacity-50 ${
                                      isActive
                                        ? r.activeClass
                                        : 'bg-transparent text-muted-foreground/50 hover:text-muted-foreground hover:bg-muted/50'
                                    }`}
                                  >
                                    <Icon size={12} />
                                    {r.label}
                                  </button>
                                );
                              })}
                            </div>

                            {/* Enable / Disable button */}
                            <Button
                              size="sm"
                              variant={isDisabled ? 'primary' : 'outline'}
                              disabled={busy}
                              onClick={() => handleToggleStatus(u)}
                              className={`text-xs gap-1 h-8 ${
                                !isDisabled
                                  ? 'border-rose-500/30 text-rose-500 hover:bg-rose-500/10'
                                  : ''
                              }`}
                            >
                              {isDisabled ? (
                                <>
                                  <CheckCircle2 className="h-3.5 w-3.5" />
                                  Enable
                                </>
                              ) : (
                                <>
                                  <UserX className="h-3.5 w-3.5" />
                                  Disable
                                </>
                              )}
                            </Button>
                          </>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* User Detail Modal */}
      {selectedUser && (
        <UserDetailModal
          profile={selectedUser}
          isSelf={selectedUser.id === currentUser?.id}
          actionLoading={actionLoadingId === selectedUser.id}
          onClose={() => setSelectedUser(null)}
          onRoleChange={handleRoleChange}
          onToggleStatus={handleToggleStatus}
        />
      )}
    </div>
  );
};
