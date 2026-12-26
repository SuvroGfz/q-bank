import React, { useState, useEffect, useMemo, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  X,
  Users,
  UserPlus,
  UserCheck,
  Search,
  Lock,
  Globe,
  Check,
  CheckSquare,
  Square,
  Mail,
  Trash2,
  Shield,
} from 'lucide-react';
import type {
  AdminProfileRow,
  SubjectAccessMode,
  SubjectAccessRow,
  SubjectWithAccessMeta,
} from '@qbank/shared';
import {
  getSubjectAccessList,
  grantSubjectAccess,
  listProfiles,
  revokeAllSubjectAccess,
  revokeSubjectAccess,
  setSubjectAccessMode,
} from '../../data/access';
import { useAuth } from '../../contexts/AuthContext';
import { Button } from '../ui/Button';

interface SubjectAccessDrawerProps {
  subject: SubjectWithAccessMeta | null;
  onClose: () => void;
  onUpdated: (subjectId: string, patch: Partial<Pick<SubjectWithAccessMeta, 'access_mode' | 'accessCount'>>) => void;
  onToast: (message: string, type?: 'success' | 'error') => void;
}

/**
 * Quizora-inspired slide-over drawer for managing per-subject student access.
 * Supports:
 * - Public vs Restricted mode toggle
 * - Adding students by email (even before their first sign-in)
 * - Searching & multi-selecting registered users for bulk grant
 * - Viewing & revoking current access grants (single or all)
 */
export const SubjectAccessDrawer: React.FC<SubjectAccessDrawerProps> = ({
  subject,
  onClose,
  onUpdated,
  onToast,
}) => {
  const { user: currentUser } = useAuth();
  const [accessMode, setAccessMode] = useState<SubjectAccessMode>('restricted');
  const [grants, setGrants] = useState<SubjectAccessRow[]>([]);
  const [profiles, setProfiles] = useState<AdminProfileRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);

  const [emailInput, setEmailInput] = useState('');
  const [studentFilter, setStudentFilter] = useState('');
  const [selectedEmails, setSelectedEmails] = useState<Set<string>>(new Set());

  const onUpdatedRef = useRef(onUpdated);
  const onToastRef = useRef(onToast);
  const onCloseRef = useRef(onClose);
  const subjectRef = useRef(subject);

  useEffect(() => {
    onUpdatedRef.current = onUpdated;
    onToastRef.current = onToast;
    onCloseRef.current = onClose;
    subjectRef.current = subject;
  });

  const subjectId = subject?.id ?? null;

  // Fetch grants + profiles once per opened subject ID (never re-trigger on callback or patch updates)
  useEffect(() => {
    if (!subjectId) return;
    const subj = subjectRef.current;
    if (!subj) return;

    let active = true;
    setLoading(true);
    setAccessMode(subj.access_mode || 'restricted');
    setSelectedEmails(new Set());
    setEmailInput('');
    setStudentFilter('');

    Promise.all([getSubjectAccessList(subjectId), listProfiles()])
      .then(([grantRows, profileRows]) => {
        if (!active) return;
        setGrants(grantRows);
        setProfiles(profileRows);
        onUpdatedRef.current(subjectId, { accessCount: grantRows.length });
      })
      .catch((err: unknown) => {
        if (!active) return;
        onToastRef.current(
          err instanceof Error
            ? err.message
            : 'Failed to load access list. Did you run the subject_access SQL migration?',
          'error'
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [subjectId]);

  useEffect(() => {
    if (!subjectId) return;

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseRef.current();
    };
    document.addEventListener('keydown', onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [subjectId]);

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

  const availableUsers = useMemo(() => {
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

  const handleModeChange = async (mode: SubjectAccessMode) => {
    if (!subject || mode === accessMode) return;
    setBusy(true);
    try {
      await setSubjectAccessMode(subject.id, mode);
      setAccessMode(mode);
      onUpdated(subject.id, { access_mode: mode });
      onToast(
        mode === 'public'
          ? `"${subject.name}" is now public to all active users`
          : `"${subject.name}" is now restricted to selected students`
      );
    } catch (err: unknown) {
      onToast(err instanceof Error ? err.message : 'Failed to update access mode', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleAddEmail = async () => {
    if (!subject) return;
    const email = emailInput.trim().toLowerCase();
    if (!email || !email.includes('@')) {
      onToast('Enter a valid email address', 'error');
      return;
    }
    if (grantedEmails.has(email)) {
      onToast('This user already has access');
      setEmailInput('');
      return;
    }

    setBusy(true);
    try {
      const matched = profileByEmail.get(email);
      await grantSubjectAccess(
        subject.id,
        [{ user_id: matched?.id ?? null, user_email: email }],
        currentUser?.id ?? null
      );
      const updated = await getSubjectAccessList(subject.id);
      setGrants(updated);
      setEmailInput('');
      onUpdated(subject.id, { accessCount: updated.length });
      onToast(`Granted access to ${email}`);
    } catch (err: unknown) {
      onToast(err instanceof Error ? err.message : 'Failed to grant access', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleBulkGrant = async () => {
    if (!subject || addableSelected.length === 0) return;
    setBusy(true);
    try {
      const entries = addableSelected.map((email) => ({
        user_id: profileByEmail.get(email)?.id ?? null,
        user_email: email,
      }));
      await grantSubjectAccess(subject.id, entries, currentUser?.id ?? null);
      const updated = await getSubjectAccessList(subject.id);
      setGrants(updated);
      setSelectedEmails(new Set());
      onUpdated(subject.id, { accessCount: updated.length });
      onToast(`Granted access to ${entries.length} student${entries.length !== 1 ? 's' : ''}`);
    } catch (err: unknown) {
      onToast(err instanceof Error ? err.message : 'Failed to grant access', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleSingleGrant = async (profile: AdminProfileRow) => {
    if (!subject || !profile.email) return;
    const email = profile.email.toLowerCase();
    if (grantedEmails.has(email)) return;
    setBusy(true);
    try {
      await grantSubjectAccess(
        subject.id,
        [{ user_id: profile.id, user_email: email }],
        currentUser?.id ?? null
      );
      const updated = await getSubjectAccessList(subject.id);
      setGrants(updated);
      onUpdated(subject.id, { accessCount: updated.length });
      onToast(`Granted access to ${profile.full_name || email}`);
    } catch (err: unknown) {
      onToast(err instanceof Error ? err.message : 'Failed to grant access', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleRevoke = async (email: string) => {
    if (!subject) return;
    setBusy(true);
    try {
      await revokeSubjectAccess(subject.id, email);
      const updated = grants.filter((g) => g.user_email.toLowerCase() !== email.toLowerCase());
      setGrants(updated);
      onUpdated(subject.id, { accessCount: updated.length });
      onToast(`Revoked access for ${email}`);
    } catch (err: unknown) {
      onToast(err instanceof Error ? err.message : 'Failed to revoke access', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleRevokeAll = async () => {
    if (!subject || grants.length === 0) return;
    if (!confirm(`Remove access for all ${grants.length} student(s) from "${subject.name}"?`)) {
      return;
    }
    setBusy(true);
    try {
      await revokeAllSubjectAccess(subject.id);
      setGrants([]);
      onUpdated(subject.id, { accessCount: 0 });
      onToast('Removed all student access grants');
    } catch (err: unknown) {
      onToast(err instanceof Error ? err.message : 'Failed to revoke all', 'error');
    } finally {
      setBusy(false);
    }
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

  const toggleSelectAllFiltered = () => {
    const addable = availableUsers
      .map((u) => (u.email || '').toLowerCase())
      .filter((e) => e && !grantedEmails.has(e));
    if (addable.length === 0) return;
    const allSelected = addable.every((e) => selectedEmails.has(e));
    setSelectedEmails((prev) => {
      const next = new Set(prev);
      if (allSelected) {
        addable.forEach((e) => next.delete(e));
      } else {
        addable.forEach((e) => next.add(e));
      }
      return next;
    });
  };

  return (
    <AnimatePresence>
      {subject && (
        <>
          <motion.div
            key="access-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/45 backdrop-blur-sm z-40"
          />

          <motion.div
            key="access-drawer"
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', damping: 30, stiffness: 300 }}
            className="fixed right-0 top-0 h-full w-full max-w-md bg-card border-l border-border shadow-2xl z-50 flex flex-col"
          >
            {/* Header */}
            <div className="flex items-center justify-between p-5 border-b border-border shrink-0">
              <div className="min-w-0">
                <h3 className="font-bold text-base text-foreground flex items-center gap-2">
                  <Users className="h-4 w-4 text-primary shrink-0" />
                  Subject Access
                </h3>
                <p className="text-xs text-muted-foreground mt-0.5 truncate">
                  {subject.icon} {subject.name}
                </p>
              </div>
              <button
                onClick={onClose}
                className="p-2 rounded-lg hover:bg-muted transition-colors text-muted-foreground hover:text-foreground cursor-pointer"
                aria-label="Close access drawer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Visibility Mode Switch */}
            <div className="p-5 border-b border-border space-y-2.5 shrink-0">
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                Visibility Mode
              </p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleModeChange('restricted')}
                  className={`flex items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold transition-all cursor-pointer disabled:opacity-50 ${
                    accessMode === 'restricted'
                      ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/40 ring-1 ring-amber-500/20'
                      : 'bg-background text-muted-foreground border-border hover:bg-muted/50'
                  }`}
                >
                  <Lock className="h-3.5 w-3.5" />
                  Restricted
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleModeChange('public')}
                  className={`flex items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold transition-all cursor-pointer disabled:opacity-50 ${
                    accessMode === 'public'
                      ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/40 ring-1 ring-emerald-500/20'
                      : 'bg-background text-muted-foreground border-border hover:bg-muted/50'
                  }`}
                >
                  <Globe className="h-3.5 w-3.5" />
                  Public
                </button>
              </div>
              <p className="text-[11px] text-muted-foreground leading-relaxed">
                {accessMode === 'public'
                  ? 'All active signed-in users can view this subject. Admins always have access.'
                  : 'Only explicitly selected students below (and admins) can access this subject, its chapters, topics, and questions.'}
              </p>
            </div>

            {/* Add student by email */}
            <div className="p-5 border-b border-border shrink-0">
              <label className="text-xs font-medium text-muted-foreground mb-2 block">
                Add student email (works even before first sign-in)
              </label>
              <div className="flex gap-2">
                <input
                  type="email"
                  placeholder="student@email.com"
                  value={emailInput}
                  onChange={(e) => setEmailInput(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleAddEmail()}
                  className="flex-1 min-w-0 text-sm border border-border rounded-lg px-3 py-2 bg-background text-foreground focus:ring-2 focus:ring-primary/50 focus:outline-none"
                />
                <Button
                  size="sm"
                  variant="primary"
                  disabled={busy}
                  onClick={handleAddEmail}
                  className="shrink-0 gap-1.5"
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  Add
                </Button>
              </div>
            </div>

            {/* Scrollable Body */}
            <div className="flex-1 overflow-y-auto">
              {/* Quick Add: Registered Students */}
              <div className="border-b border-border">
                <div className="px-5 pt-4 pb-2 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-medium text-muted-foreground flex items-center gap-1.5">
                      <UserCheck className="h-3.5 w-3.5" />
                      Select Students
                    </p>
                    <div className="flex items-center gap-2">
                      {availableUsers.length > 0 && (
                        <button
                          type="button"
                          onClick={toggleSelectAllFiltered}
                          className="text-[11px] font-medium text-primary hover:underline cursor-pointer"
                        >
                          Select all
                        </button>
                      )}
                      {addableSelected.length > 0 && (
                        <Button
                          size="sm"
                          variant="primary"
                          disabled={busy}
                          onClick={handleBulkGrant}
                          className="h-7 px-2.5 text-[11px] gap-1"
                        >
                          <UserPlus className="h-3 w-3" />
                          Add {addableSelected.length}
                        </Button>
                      )}
                    </div>
                  </div>

                  <div className="relative">
                    <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                    <input
                      type="text"
                      placeholder="Filter students by name or email..."
                      value={studentFilter}
                      onChange={(e) => setStudentFilter(e.target.value)}
                      className="w-full text-xs border border-border rounded-lg pl-8 pr-3 py-2 bg-background text-foreground focus:ring-2 focus:ring-primary/50 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="max-h-52 overflow-y-auto px-5 pb-3 space-y-0.5">
                  {loading ? (
                    <p className="text-xs text-muted-foreground text-center py-4 animate-pulse">
                      Loading users…
                    </p>
                  ) : availableUsers.length === 0 ? (
                    <p className="text-xs text-muted-foreground text-center py-4">
                      No matching students found
                    </p>
                  ) : (
                    availableUsers.map((p) => {
                      const email = (p.email || '').toLowerCase();
                      const alreadyAdded = grantedEmails.has(email);
                      const isSelected = selectedEmails.has(email);
                      const isDisabled = p.status === 'disabled';

                      return (
                        <div
                          key={p.id}
                          onClick={() => {
                            if (alreadyAdded) return;
                            toggleSelect(email);
                          }}
                          className={`flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs transition-all ${
                            alreadyAdded
                              ? 'opacity-55 cursor-default bg-muted/30'
                              : 'cursor-pointer hover:bg-muted/60'
                          }`}
                        >
                          {alreadyAdded ? (
                            <Check className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
                          ) : isSelected ? (
                            <CheckSquare className="h-3.5 w-3.5 text-primary shrink-0" />
                          ) : (
                            <Square className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                          )}
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5">
                              <span className="font-medium text-foreground truncate">
                                {p.full_name || p.email}
                              </span>
                              {isDisabled && (
                                <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-rose-500/10 text-rose-500 border border-rose-500/20 font-semibold">
                                  Disabled
                                </span>
                              )}
                            </div>
                            {p.full_name && (
                              <p className="text-[11px] text-muted-foreground truncate">
                                {p.email}
                              </p>
                            )}
                          </div>
                          {!alreadyAdded && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={(e) => {
                                e.stopPropagation();
                                handleSingleGrant(p);
                              }}
                              className="shrink-0 text-primary hover:text-primary/80 p-1 rounded hover:bg-primary/10 cursor-pointer"
                              title="Grant access"
                            >
                              <UserPlus className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
                <p className="px-5 pb-3 text-[11px] text-muted-foreground flex items-center gap-1">
                  <Shield className="h-3 w-3 text-amber-500 shrink-0" />
                  Admins always have access to every subject.
                </p>
              </div>

              {/* Current Access List */}
              <div className="p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-medium text-muted-foreground">
                    {grants.length} student{grants.length !== 1 ? 's' : ''} with access
                  </p>
                  {grants.length > 0 && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={handleRevokeAll}
                      className="text-[11px] font-medium text-rose-500 hover:underline flex items-center gap-1 cursor-pointer disabled:opacity-50"
                    >
                      <Trash2 className="h-3 w-3" />
                      Revoke all
                    </button>
                  )}
                </div>

                {grants.length === 0 ? (
                  <div className="text-center py-8 rounded-xl border border-dashed border-border">
                    <UserPlus className="h-8 w-8 text-muted-foreground/30 mx-auto mb-2" />
                    <p className="text-sm text-muted-foreground">No students added yet</p>
                    <p className="text-xs text-muted-foreground mt-1">
                      {accessMode === 'restricted'
                        ? 'Only admins can see this subject until you grant access.'
                        : 'Subject is currently public to all active users.'}
                    </p>
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    {grants.map((g) => {
                      const profile = profileByEmail.get(g.user_email.toLowerCase());
                      return (
                        <div
                          key={g.id}
                          className="flex items-center justify-between gap-2 bg-muted/40 border border-border/60 rounded-lg px-3 py-2.5 group"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <Mail className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span className="text-xs font-medium text-foreground truncate">
                                  {profile?.full_name || g.user_email}
                                </span>
                                {!profile && (
                                  <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 font-medium shrink-0">
                                    Pending
                                  </span>
                                )}
                              </div>
                              {profile?.full_name && (
                                <p className="text-[11px] text-muted-foreground truncate">
                                  {g.user_email}
                                </p>
                              )}
                            </div>
                          </div>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleRevoke(g.user_email)}
                            className="text-muted-foreground hover:text-rose-500 transition-colors p-1 rounded hover:bg-rose-500/10 shrink-0 cursor-pointer"
                            title="Revoke access"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
};
