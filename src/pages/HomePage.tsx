import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BookOpen,
  Layers,
  CheckCircle2,
  ArrowRight,
  FileQuestion,
  Clock,
  Sparkles,
  History,
  Trash2,
  RefreshCw,
} from 'lucide-react';
import { PageShell, PageHeader } from '../components/ui/PageShell';
import { StatCard } from '../components/ui/StatCard';
import { Card, CardContent } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { PageSkeleton } from '../components/ui/LoadingSkeleton';
import { MathText } from '../components/common/MathText';
import LoaderGrid from '../components/ui/LoaderGrid';
import { useAsync } from '../hooks/useAsync';
import { getOverallStats, getRecentSubjects, getRecentQuestions } from '../data';
import {
  getRecentVisits,
  clearRecentVisits,
  type RecentVisitItem,
} from '../lib/recentlyVisited';
import type { SubjectRow, QuestionRow } from '../types';

const DASHBOARD_CACHE_TTL_MS = 30 * 60 * 1000; // 30 minutes

const VISIT_BADGE_STYLES: Record<RecentVisitItem['type'], string> = {
  subject: 'bg-primary/10 text-primary border-primary/20',
  chapter: 'bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20',
  topic: 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20',
  question: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20',
};

export const HomePage: React.FC = () => {
  const [recentVisits, setRecentVisits] = useState<RecentVisitItem[]>(() => getRecentVisits());

  const { data: stats, loading: loadingStats, refreshing: refreshingStats, refetch: refetchStats } = useAsync(
    (opts) => getOverallStats(opts),
    [],
    'home:stats',
    DASHBOARD_CACHE_TTL_MS
  );
  const { data: recentSubjects, loading: loadingSubjects, refreshing: refreshingSubjects, refetch: refetchSubjects } = useAsync(
    (opts) => getRecentSubjects(4, opts),
    [],
    'home:recentSubjects',
    DASHBOARD_CACHE_TTL_MS
  );
  const { data: recentQuestions, loading: loadingQuestions, refreshing: refreshingQuestions, refetch: refetchQuestions } = useAsync(
    (opts) => getRecentQuestions(5, opts),
    [],
    'home:recentQuestions',
    DASHBOARD_CACHE_TTL_MS
  );

  const isRefreshing = refreshingStats || refreshingSubjects || refreshingQuestions;
  const handleRefresh = () => {
    void Promise.all([refetchStats(), refetchSubjects(), refetchQuestions()]);
  };

  const handleClearVisits = () => {
    clearRecentVisits();
    setRecentVisits([]);
  };

  if (loadingStats && loadingSubjects) {
    return (
      <PageShell>
        <PageSkeleton />
      </PageShell>
    );
  }

  return (
    <PageShell>
      {/* Hero / Page Header */}
      <PageHeader
        title="Dashboard"
        subtitle="Overview of your Question Bank — recently added content and stats at a glance."
        icon={<BookOpen className="h-6 w-6 text-primary" />}
      >
        <Button
          variant="outline"
          size="sm"
          onClick={handleRefresh}
          disabled={isRefreshing}
          className="gap-1.5 text-xs"
          title="Refresh dashboard from server"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
          <span>{isRefreshing ? 'Refreshing…' : 'Refresh'}</span>
        </Button>
      </PageHeader>

      {/* Stats Cards Overview */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-5">
        <StatCard
          label="Total Subjects"
          value={stats?.totalSubjects || 0}
          icon={Layers}
          subtext="Academic subjects"
          color="primary"
          loading={loadingStats || refreshingStats}
        />
        <StatCard
          label="Curated Chapters"
          value={stats?.totalChapters || 0}
          icon={BookOpen}
          subtext="Covering core syllabus topics"
          color="accent"
          loading={loadingStats || refreshingStats}
        />
        <StatCard
          label="Step-by-Step Questions"
          value={stats?.totalQuestions || 0}
          icon={CheckCircle2}
          subtext="With KaTeX LaTeX equations"
          color="secondary"
          loading={loadingStats || refreshingStats}
        />
      </div>

      {/* Recently Visited (from sessionStorage) */}
      {recentVisits.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <History className="h-5 w-5 text-primary" />
              <h2 className="text-lg font-bold text-foreground">Recently Visited</h2>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={handleClearVisits}
              className="gap-1.5 text-xs text-muted-foreground hover:text-foreground"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Clear
            </Button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {recentVisits.map((item) => (
              <Link key={item.path} to={item.path} className="block group">
                <Card className="h-full hover:shadow-md hover:border-primary/50 transition-all duration-200">
                  <CardContent className="p-4 pt-4 flex items-center justify-between gap-3">
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center gap-2">
                        <span
                          className={`text-[10px] font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded-full border shrink-0 ${
                            VISIT_BADGE_STYLES[item.type]
                          }`}
                        >
                          {item.type}
                        </span>
                        {item.subtitle && (
                          <span className="text-[11px] text-muted-foreground truncate">
                            {item.subtitle}
                          </span>
                        )}
                      </div>
                      <p className="text-sm font-semibold text-foreground group-hover:text-primary transition-colors truncate">
                        {item.title}
                      </p>
                    </div>
                    <ArrowRight className="h-4 w-4 text-muted-foreground group-hover:text-primary group-hover:translate-x-0.5 transition-all shrink-0" />
                  </CardContent>
                </Card>
              </Link>
            ))}
          </div>
        </div>
      )}

      {/* Recent Subjects */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-primary" />
            <h2 className="text-lg font-bold text-foreground">Recent Subjects</h2>
          </div>
          <Link to="/subjects">
            <Button variant="ghost" size="sm" className="gap-1.5 text-xs">
              View All <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </Link>
        </div>

        {loadingSubjects ? (
          <LoaderGrid />
        ) : (recentSubjects || []).length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {(recentSubjects || []).map((s: SubjectRow) => (
              <Link key={s.id} to={`/subjects/${s.slug}`} className="block group">
                <Card className="h-full hover:shadow-md hover:border-primary/50 transition-all duration-200">
                  <CardContent className="p-5 pt-5 flex items-center gap-4">
                    <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-primary/15 to-secondary/15 text-2xl ring-1 ring-primary/20 shadow-sm group-hover:scale-105 transition-transform shrink-0">
                      {s.icon || '📚'}
                    </div>
                    <div className="min-w-0 flex-1">
                      <h3 className="font-semibold text-foreground group-hover:text-primary transition-colors truncate">
                        {s.name}
                      </h3>
                      <p className="text-xs text-muted-foreground line-clamp-1 mt-0.5">
                        {s.description}
                      </p>
                    </div>
                    <ArrowRight className="h-4 w-4 text-muted-foreground group-hover:text-primary group-hover:translate-x-0.5 transition-all shrink-0" />
                  </CardContent>
                </Card>
              </Link>
            ))}
          </div>
        ) : (
          <Card>
            <CardContent className="p-8 pt-8 text-center text-sm text-muted-foreground">
              No subjects yet. Create one from the Admin Panel.
            </CardContent>
          </Card>
        )}
      </div>

      {/* Recent Questions */}
      <div className="space-y-4">
        <div className="flex items-center gap-2">
          <Clock className="h-5 w-5 text-secondary" />
          <h2 className="text-lg font-bold text-foreground">Recently Added Questions</h2>
        </div>

        {loadingQuestions ? (
          <LoaderGrid />
        ) : (recentQuestions || []).length > 0 ? (
          <div className="space-y-2">
            {(recentQuestions || []).map((q: QuestionRow & {
              subchapter_name?: string;
              subchapter_slug?: string;
              chapter_name?: string;
              chapter_slug?: string;
              subject_name?: string;
              subject_slug?: string;
            }) => {
              const questionLink =
                q.subject_slug && q.chapter_slug && q.subchapter_slug
                  ? `/subjects/${q.subject_slug}/${q.chapter_slug}/${q.subchapter_slug}/q/${q.order}`
                  : `/q/${q.short_id}`;

              return (
                <Link key={q.id} to={questionLink} className="block group">
                  <Card className="hover:shadow-md hover:border-primary/50 transition-all duration-200">
                    <CardContent className="p-4 pt-4 flex items-start gap-3">
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground group-hover:bg-primary/10 group-hover:text-primary transition-colors">
                        <FileQuestion className="h-4 w-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-sm text-foreground line-clamp-2 group-hover:text-primary/90 transition-colors">
                          <MathText asInline className="inline prose-p:my-0">
                            {q.question_text}
                          </MathText>
                        </div>
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 mt-1.5 text-[11px] text-muted-foreground">
                          {q.subject_name && <span>{q.subject_name}</span>}
                          {q.chapter_name && (
                            <>
                              <span className="text-border">›</span>
                              <span>{q.chapter_name}</span>
                            </>
                          )}
                          {q.subchapter_name && (
                            <>
                              <span className="text-border">›</span>
                              <span>{q.subchapter_name}</span>
                            </>
                          )}
                          <span className={`ml-auto px-1.5 py-0.5 rounded-full text-[10px] font-medium ${
                            q.difficulty === 'hard' ? 'bg-red-500/10 text-red-500' :
                            q.difficulty === 'easy' ? 'bg-emerald-500/10 text-emerald-500' :
                            'bg-amber-500/10 text-amber-500'
                          }`}>
                            {q.difficulty}
                          </span>
                        </div>
                      </div>
                      <ArrowRight className="h-4 w-4 mt-1 text-muted-foreground group-hover:text-primary group-hover:translate-x-0.5 transition-all shrink-0" />
                    </CardContent>
                  </Card>
                </Link>
              );
            })}
          </div>
        ) : (
          <Card>
            <CardContent className="p-8 pt-8 text-center text-sm text-muted-foreground">
              No questions yet. Add some from the Admin Panel or via the MCP server.
            </CardContent>
          </Card>
        )}
      </div>
    </PageShell>
  );
};
