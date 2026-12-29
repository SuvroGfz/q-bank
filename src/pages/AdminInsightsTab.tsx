import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Users,
  UserCheck,
  UserX,
  RefreshCw,
  BookOpen,
  Layers,
  FileQuestion,
  Image as ImageIcon,
} from 'lucide-react';
import { Card, CardContent } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { StatCard } from '../components/ui/StatCard';
import { supabase } from '../lib/supabase';

interface ProfileSummary {
  id: string;
  role: string;
  status?: string;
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

export const AdminInsightsTab: React.FC = () => {
  const [profiles, setProfiles] = useState<ProfileSummary[]>([]);
  const [content, setContent] = useState<ContentInsights | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchInsights = useCallback(async () => {
    setLoading(true);
    try {
      const [
        profilesRes,
        subjectsRes,
        chaptersRes,
        subchaptersRes,
      ] = await Promise.all([
        supabase.from('profiles').select('id, role, status'),
        supabase.from('subjects').select('*', { count: 'exact', head: true }),
        supabase.from('chapters').select('*', { count: 'exact', head: true }),
        supabase.from('subchapters').select('*', { count: 'exact', head: true }),
      ]);

      setProfiles((profilesRes.data as ProfileSummary[]) || []);

      const qWithSolRes = await supabase
        .from('questions')
        .select('difficulty, artboard_data, solution_artboard_data');

      const qRows = (qWithSolRes.error
        ? ((await supabase.from('questions').select('difficulty, artboard_data')).data || [])
        : qWithSolRes.data || []) as Array<{
        difficulty: string;
        artboard_data: unknown;
        solution_artboard_data?: unknown;
      }>;

      setContent({
        subjects: subjectsRes.count || 0,
        chapters: chaptersRes.count || 0,
        subchapters: subchaptersRes.count || 0,
        questions: qRows.length,
        artboards: qRows.filter(
          (q) => q.artboard_data !== null || (q.solution_artboard_data ?? null) !== null
        ).length,
        easy: qRows.filter((q) => q.difficulty === 'easy').length,
        medium: qRows.filter((q) => q.difficulty === 'medium').length,
        hard: qRows.filter((q) => q.difficulty === 'hard').length,
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchInsights();
  }, [fetchInsights]);

  const userCounts = useMemo(() => {
    const active = profiles.filter((p) => (p.status || 'active') === 'active').length;
    const disabled = profiles.filter((p) => p.status === 'disabled').length;
    const admins = profiles.filter((p) => p.role === 'admin').length;
    return { total: profiles.length, active, disabled, admins };
  }, [profiles]);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">
          Overview of users, roles, and question bank content.
        </p>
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

      {/* Top KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Total Users"
          value={userCounts.total}
          icon={Users}
          subtext={`${userCounts.admins} admin${userCounts.admins !== 1 ? 's' : ''}`}
          color="primary"
          loading={loading}
        />
        <StatCard
          label="Active Users"
          value={userCounts.active}
          icon={UserCheck}
          subtext="With active access"
          color="accent"
          loading={loading}
        />
        <StatCard
          label="Disabled Users"
          value={userCounts.disabled}
          icon={UserX}
          subtext="Blocked accounts"
          color="secondary"
          loading={loading}
        />
        <StatCard
          label="Total Questions"
          value={content?.questions || 0}
          icon={FileQuestion}
          subtext={`${content?.artboards || 0} with artboards`}
          color="primary"
          loading={loading}
        />
      </div>

      {/* Content Breakdown Card */}
      {loading ? (
        <Card aria-busy="true">
          <CardContent className="p-5 pt-5 space-y-4 animate-pulse">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div className="h-4 w-36 rounded bg-muted" />
              <div className="flex items-center gap-3">
                <div className="h-3.5 w-16 rounded bg-muted/70" />
                <div className="h-3.5 w-16 rounded bg-muted/70" />
                <div className="h-3.5 w-14 rounded bg-muted/70" />
                <div className="h-3.5 w-18 rounded bg-muted/70" />
              </div>
            </div>
            <div className="space-y-2">
              <div className="h-2.5 w-full rounded-full bg-muted" />
              <div className="flex items-center gap-4">
                <div className="h-3 w-16 rounded bg-muted/70" />
                <div className="h-3 w-20 rounded bg-muted/70" />
                <div className="h-3 w-16 rounded bg-muted/70" />
              </div>
            </div>
            <span className="sr-only">Loading content breakdown</span>
          </CardContent>
        </Card>
      ) : content && (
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
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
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
    </div>
  );
};
