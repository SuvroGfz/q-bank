import React, { useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  BookOpen,
  ArrowLeft,
  HelpCircle,
  ChevronRight,
  FileQuestion,
  Lightbulb,
  Calculator,
  RefreshCw,
} from 'lucide-react';
import { motion } from 'motion/react';
import { PageShell, PageHeader } from '../components/ui/PageShell';
import { Breadcrumb } from '../components/common/Breadcrumb';
import { ShareLinkButton } from '../components/common/ShareLinkButton';
import { EmptyState } from '../components/ui/EmptyState';
import { Button } from '../components/ui/Button';
import { Card, CardContent } from '../components/ui/Card';
import { PageSkeleton } from '../components/ui/LoadingSkeleton';
import { useAsync } from '../hooks/useAsync';
import { getChapterBySlug, getSubchaptersForChapter } from '../data';
import { recordRecentVisit } from '../lib/recentlyVisited';
import type { SubchapterMeta } from '../types';

const SubchapterCard: React.FC<{ sc: SubchapterMeta; index: number }> = ({ sc, index }) => (
  <Link
    to={`/subjects/${sc.subjectSlug}/${sc.chapterSlug}/${sc.slug}`}
    className="block group"
  >
    <Card className="hover:border-primary/50 hover:shadow-md transition-all duration-200">
      <CardContent className="p-5 pt-5 flex items-center justify-between gap-4">
        <div className="flex items-center gap-4 min-w-0">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary font-bold text-sm ring-1 ring-primary/20 group-hover:bg-primary group-hover:text-primary-foreground transition-colors">
            {index + 1}
          </div>

          <div className="min-w-0">
            <h3 className="text-base font-semibold text-foreground group-hover:text-primary transition-colors truncate">
              {sc.name}
            </h3>
            <p className="text-xs sm:text-sm text-muted-foreground mt-0.5 line-clamp-1">
              {sc.description}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {sc.hasTheory && (
            <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20">
              <Lightbulb className="h-3 w-3" />
              Theory
            </span>
          )}
          {sc.formulaCount > 0 && (
            <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20">
              <Calculator className="h-3 w-3" />
              {sc.formulaCount}
            </span>
          )}
          <span className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-muted text-foreground border border-border">
            <FileQuestion className="h-3.5 w-3.5 text-primary" />
            {sc.questionCount} {sc.questionCount === 1 ? 'Q' : 'Qs'}
          </span>

          <ShareLinkButton
            path={`/subjects/${sc.subjectSlug}/${sc.chapterSlug}/${sc.slug}`}
            title={sc.name}
          />

          <div className="h-9 w-9 rounded-lg flex items-center justify-center text-muted-foreground group-hover:text-primary group-hover:bg-primary/10 transition-colors">
            <ChevronRight className="h-5 w-5 group-hover:translate-x-0.5 transition-transform" />
          </div>
        </div>
      </CardContent>
    </Card>
  </Link>
);

export const ChapterPage: React.FC = () => {
  const { subjectId, chapterId } = useParams<{
    subjectId: string;
    chapterId: string;
  }>();

  const { data: chapterData, loading: loadingChapter, refreshing: refreshingChapter, refetch: refetchChapter } = useAsync(
    (opts) =>
      subjectId && chapterId
        ? getChapterBySlug(subjectId, chapterId, opts)
        : Promise.resolve(null),
    [subjectId, chapterId],
    subjectId && chapterId ? `chapter:${subjectId}/${chapterId}` : null
  );

  const { data: subchapters, loading: loadingSubs, refreshing: refreshingSubs, refetch: refetchSubs } = useAsync(
    (opts) =>
      subjectId && chapterId
        ? getSubchaptersForChapter(subjectId, chapterId, opts)
        : Promise.resolve([]),
    [subjectId, chapterId],
    subjectId && chapterId ? `subchapters:${subjectId}/${chapterId}` : null
  );

  const isRefreshing = refreshingChapter || refreshingSubs;
  const handleRefresh = () => {
    void Promise.all([refetchChapter(), refetchSubs()]);
  };

  useEffect(() => {
    if (chapterData) {
      recordRecentVisit({
        path: `/subjects/${chapterData.subject.slug}/${chapterData.chapter.slug}`,
        title: chapterData.chapter.name,
        subtitle: chapterData.subject.name,
        type: 'chapter',
      });
    }
  }, [chapterData]);

  if (loadingChapter || loadingSubs) {
    return (
      <PageShell>
        <PageSkeleton />
      </PageShell>
    );
  }

  if (!chapterData) {
    return (
      <PageShell>
        <Breadcrumb
          items={[
            { label: 'Subject', to: `/subjects/${subjectId || ''}` },
            { label: 'Chapter Not Found' },
          ]}
        />
        <EmptyState
          icon={HelpCircle}
          title="Chapter Not Found"
          description={`We could not locate chapter "${chapterId}" in subject "${subjectId}".`}
          actions={[
            {
              label: 'Return to Subject',
              icon: ArrowLeft,
              onClick: () =>
                window.location.assign(`/subjects/${subjectId || ''}`),
              variant: 'primary',
            },
          ]}
        />
      </PageShell>
    );
  }

  const { subject, chapter } = chapterData;

  const containerVariants = {
    hidden: { opacity: 0 },
    show: { opacity: 1, transition: { staggerChildren: 0.05 } },
  };
  const itemVariants = {
    hidden: { opacity: 0, y: 10 },
    show: { opacity: 1, y: 0, transition: { duration: 0.25 } },
  };

  return (
    <PageShell>
      <Breadcrumb
        items={[
          { label: 'Subjects', to: '/subjects' },
          { label: subject.name, to: `/subjects/${subject.slug}` },
          { label: chapter.name },
        ]}
      />

      <PageHeader
        title={chapter.name}
        subtitle={chapter.description || ''}
        icon={<span className="text-2xl select-none">{subject.icon}</span>}
      >
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-primary/10 text-primary border border-primary/20 flex items-center gap-1.5">
            <BookOpen className="h-3 w-3" />
            {(subchapters || []).length} Topics
          </span>
          <ShareLinkButton
            path={`/subjects/${subject.slug}/${chapter.slug}`}
            title={chapter.name}
            showLabel
            showShare
          />
          <Button
            variant="outline"
            size="sm"
            onClick={handleRefresh}
            disabled={isRefreshing}
            className="gap-1.5 text-xs"
            title="Refresh chapter from server"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">{isRefreshing ? 'Refreshing…' : 'Refresh'}</span>
          </Button>
          <Link to={`/subjects/${subject.slug}`} className="min-w-0 max-w-full" title={`Back to ${subject.name}`}>
            <Button variant="outline" size="sm" className="max-w-full gap-1.5 text-xs">
              <ArrowLeft className="h-3.5 w-3.5 shrink-0" />
              <span className="max-w-64 truncate">Back to {subject.name}</span>
            </Button>
          </Link>
        </div>
      </PageHeader>

      {/* Subchapter List */}
      <div className="space-y-4">
        <h2 className="text-lg font-bold text-foreground">Topics</h2>
        {(subchapters || []).length > 0 ? (
          <motion.div
            variants={containerVariants}
            initial="hidden"
            animate="show"
            className="space-y-3"
          >
            {(subchapters || []).map((sc, index) => (
              <motion.div key={sc.id} variants={itemVariants}>
                <SubchapterCard sc={sc} index={index} />
              </motion.div>
            ))}
          </motion.div>
        ) : (
          <EmptyState
            icon={BookOpen}
            title="No topics yet"
            description="This chapter doesn't have any topics yet."
          />
        )}
      </div>
    </PageShell>
  );
};
