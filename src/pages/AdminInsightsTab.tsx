import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Users,
  ShieldCheck,
  UserCheck,
  RefreshCw,
  Search,
  BookOpen,
  Layers,
  FileQuestion,
  Image as ImageIcon,
  Calendar,
  LogIn,
} from 'lucide-react';
import { Card, CardContent } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { StatCard } from '../components/ui/StatCard';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../lib/supabase';

export type UserRole = 'admin' | 'user';

export interface ProfileRow {
  id: string;
  email: string | null;
  full_name: string | null;
  avatar_url: string | null;
  role: UserRole;
  last_sign_in_at: string | null;
  created_at: string;
}

interface ContentInsights {
  subjects: number;
  chapters: number;
  subchapters: number;
  questions: number;
  artboards: number;
  easy: number;
  medium: number;
  hard: number;
}

function formatDate(iso: string | null): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

type RoleFilter = 'all' | 'admin' | 'user';

export const AdminInsightsTab: React.FC = () => {
  const { user: currentUser } = useAuth();
  const [profiles, setProfiles] = useState<ProfileRow[]>([]);
  const [content, setContent] = useState<ContentInsights | null>(null);
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<RoleFilter>('all');

  const fetchInsights = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [
        profilesRes,
        subjectsRes,
        chaptersRes,
        subchaptersRes,
        questionsRes,
      ] = await Promise.all([
        supabase
          .from('profiles')
          .select('*')
          .order('created_at', { ascending: false }),
        supabase.from('subjects').select('*', { count: 'exact', head: true }),
        supabase.from('chapters').select('*', { count: 'exact', head: true }),
        supabase.from('subchapters').select('*', { count: 'exact', head: true }),
        supabase.from('questions').select('difficulty, artboard_data'),
      ]);

      if (profilesRes.error) {
        setError(profilesRes.error.message);
        setProfiles([]);
      } else {
        setProfiles((profilesRes.data as ProfileRow[]) || []);
      }

      const qRows =
        (questionsRes.data as Array<{ difficulty: string; artboard_data: unknown }>) || [];
      setContent({
        subjects: subjectsRes.count || 0,
        chapters: chaptersRes.count || 0,
        subchapters: subchaptersRes.count || 0,
        questions: qRows.length,
        artboards: qRows.filter((q) => q.artboard_data !== null).length,
        easy: qRows.filter((q) => q.difficulty === 'easy').length,
        medium: qRows.filter((q) => q.difficulty === 'medium').length,
        hard: qRows.filter((q) => q.difficulty === 'hard').length,
      });
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to load insights');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchInsights();
  }, [fetchInsights]);

  const handleToggleRole = async (profile: ProfileRow) => {
    const nextRole: UserRole = profile.role === 'admin' ? 'user' : 'admin';
    const label = profile.full_name || profile.email || profile.id;
    if (!confirm(`Change role of "${label}" to ${nextRole}?`)) return;

    setUpdatingId(profile.id);
    try {
      const { error: updateErr } = await supabase
        .from('profiles')
        .update({ role: nextRole })
        .eq('id', profile.id);
      if (updateErr) throw updateErr;

      setProfiles((prev) =>
        prev.map((p) => (p.id === profile.id ? { ...p, role: nextRole } : p))
      );
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to update role');
    } finally {
      setUpdatingId(null);
    }
  };

  const counts = useMemo(() => {
    const admins = profiles.filter((p) => p.role === 'admin').length;
    const regular = profiles.filter((p) => p.role !== 'admin').length;
    return { total: profiles.length, admins, regular };
  }, [profiles]);

  const filteredProfiles = useMemo(() => {
    let list = profiles;

    if (roleFilter === 'admin') list = list.filter((p) => p.role === 'admin');
    else if (roleFilter === 'user') list = list.filter((p) => p.role !== 'admin');

    if (search.trim()) {
      const q = search.toLowerCase().trim();
      list = list.filter(
        (p) =>
          (p.email && p.email.toLowerCase().includes(q)) ||
          (p.full_name && p.full_name.toLowerCase().includes(q))
      );
    }

    return list;
  }, [profiles, roleFilter, search]);

  return (
    <div className="space-y-6">
      {/* Top KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Total Users"
          value={counts.total}
          icon={Users}
          subtext="Registered accounts"
          color="primary"
        />
        <StatCard
          label="Admins"
          value={counts.admins}
          icon={ShieldCheck}
          subtext="Full management access"
          color="accent"
        />
        <StatCard
          label="Regular Users"
          value={counts.regular}
          icon={UserCheck}
          subtext="Standard learners"
          color="secondary"
        />
        <StatCard
          label="Total Questions"
          value={content?.questions || 0}
          icon={FileQuestion}
          subtext={`${content?.artboards || 0} with artboards`}
          color="primary"
        />
      </div>

      {/* Content Breakdown Card */}
      {content && (
        <Card>
          <CardContent className="p-5 pt-5 space-y-4">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div className="flex items-center gap-2">
                <Layers className="h-4 w-4 text-primary" />
                <h3 className="text-sm font-bold text-foreground">Content Breakdown</h3>
              </div>
              <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                <span className="flex items-center gap-1">
                  <BookOpen className="h-3.5 w-3.5 text-primary" />
                  <strong className="text-foreground">{content.subjects}</strong> Subjects
                </span>
                <span>·</span>
                <span>
                  <strong className="text-foreground">{content.chapters}</strong> Chapters
                </span>
                <span>·</span>
                <span>
                  <strong className="text-foreground">{content.subchapters}</strong> Topics
                </span>
                <span>·</span>
                <span className="flex items-center gap-1">
                  <ImageIcon className="h-3.5 w-3.5 text-blue-500" />
                  <strong className="text-foreground">{content.artboards}</strong> Artboards
                </span>
              </div>
            </div>

            {content.questions > 0 && (
              <div className="space-y-2">
                <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-muted">
                  <div
                    className="bg-emerald-500 transition-all"
                    style={{ width: `${(content.easy / content.questions) * 100}%` }}
                    title={`Easy: ${content.easy}`}
                  />
                  <div
                    className="bg-amber-500 transition-all"
                    style={{ width: `${(content.medium / content.questions) * 100}%` }}
                    title={`Medium: ${content.medium}`}
                  />
                  <div
                    className="bg-rose-500 transition-all"
                    style={{ width: `${(content.hard / content.questions) * 100}%` }}
                    title={`Hard: ${content.hard}`}
                  />
                </div>
                <div className="flex items-center gap-4 text-xs text-muted-foreground">
                  <span className="flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-emerald-500" />
                    Easy: <strong className="text-foreground">{content.easy}</strong>
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-amber-500" />
                    Medium: <strong className="text-foreground">{content.medium}</strong>
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-rose-500" />
                    Hard: <strong className="text-foreground">{content.hard}</strong>
                  </span>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Users & Roles List */}
      <Card>
        <CardContent className="p-5 pt-5 sm:p-6 sm:pt-6 space-y-4">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-2">
              <Users className="h-5 w-5 text-primary" />
              <h3 className="text-lg font-bold text-foreground">Users &amp; Roles</h3>
            </div>
            <Button
              size="sm"
              variant="outline"
              onClick={fetchInsights}
              disabled={loading}
              className="gap-1.5 text-xs"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </Button>
          </div>

          {error && (
            <div className="rounded-lg border border-amber-500/40 bg-amber-500/5 px-4 py-3 text-xs text-amber-600 dark:text-amber-400 space-y-1">
              <p className="font-semibold">Profiles table not ready yet</p>
              <p className="text-muted-foreground">
                Run the <code>profiles</code> SQL migration in Supabase SQL Editor, then refresh. ({error})
              </p>
            </div>
          )}

          {/* Search + Role Filters */}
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
                  { id: 'admin', label: `Admins (${counts.admins})` },
                  { id: 'user', label: `Users (${counts.regular})` },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setRoleFilter(tab.id)}
                  className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-colors cursor-pointer ${
                    roleFilter === tab.id
                      ? 'bg-primary text-primary-foreground border-primary'
                      : 'bg-transparent text-muted-foreground border-border hover:bg-muted/50'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {/* Users List */}
          {loading ? (
            <div className="space-y-2">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-16 rounded-lg bg-muted/40 animate-pulse" />
              ))}
            </div>
          ) : filteredProfiles.length === 0 ? (
            <p className="text-sm text-muted-foreground py-6 text-center">
              {profiles.length === 0
                ? 'No users recorded yet. Run the SQL migration & backfill to populate existing users.'
                : 'No users match your current filter.'}
            </p>
          ) : (
            <div className="divide-y divide-border rounded-lg border border-border overflow-hidden">
              {filteredProfiles.map((p) => {
                const isAdminRole = p.role === 'admin';
                const isSelf = currentUser?.id === p.id;
                const initials = (p.full_name || p.email || '?')
                  .slice(0, 2)
                  .toUpperCase();

                return (
                  <div
                    key={p.id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 bg-card hover:bg-muted/30 transition-colors"
                  >
                    {/* User Identity */}
                    <div className="flex items-center gap-3 min-w-0">
                      {p.avatar_url ? (
                        <img
                          src={p.avatar_url}
                          alt={p.full_name || p.email || 'User'}
                          className="h-10 w-10 rounded-full object-cover border border-border shrink-0"
                          referrerPolicy="no-referrer"
                        />
                      ) : (
                        <div className="h-10 w-10 rounded-full bg-primary/10 text-primary flex items-center justify-center text-xs font-bold border border-primary/20 shrink-0">
                          {initials}
                        </div>
                      )}

                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-semibold text-sm text-foreground truncate">
                            {p.full_name || 'Unnamed User'}
                          </span>
                          <span
                            className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${
                              isAdminRole
                                ? 'bg-amber-500/10 text-amber-500 border-amber-500/20'
                                : 'bg-muted text-muted-foreground border-border'
                            }`}
                          >
                            {isAdminRole ? 'Admin' : 'User'}
                          </span>
                          {isSelf && (
                            <span className="text-[10px] text-primary font-medium">
                              (You)
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-muted-foreground truncate">
                          {p.email || p.id}
                        </p>
                      </div>
                    </div>

                    {/* Dates + Role Action */}
                    <div className="flex items-center justify-between sm:justify-end gap-4 shrink-0">
                      <div className="flex flex-wrap sm:flex-col sm:items-end gap-x-3 gap-y-0.5 text-[11px] text-muted-foreground">
                        <span className="flex items-center gap-1">
                          <Calendar className="h-3 w-3" />
                          Joined {formatDate(p.created_at)}
                        </span>
                        {p.last_sign_in_at && (
                          <span className="flex items-center gap-1">
                            <LogIn className="h-3 w-3" />
                            Last login {formatDate(p.last_sign_in_at)}
                          </span>
                        )}
                      </div>

                      {!isSelf && (
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={updatingId === p.id}
                          onClick={() => handleToggleRole(p)}
                          className="text-xs shrink-0"
                        >
                          {updatingId === p.id
                            ? 'Saving…'
                            : isAdminRole
                            ? 'Make User'
                            : 'Make Admin'}
                        </Button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};
