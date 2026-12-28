import React, { useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { Layers, HelpCircle, ArrowLeft, RefreshCw } from 'lucide-react';
import { PageShell, PageHeader } from '../components/ui/PageShell';
import { Breadcrumb } from '../components/common/Breadcrumb';
import { ShareLinkButton } from '../components/common/ShareLinkButton';
import { ChapterList } from '../components/chapter/ChapterList';
import { EmptyState } from '../components/ui/EmptyState';
import { Button } from '../components/ui/Button';
import { PageSkeleton } from '../components/ui/LoadingSkeleton';
import { useAsync } from '../hooks/useAsync';
import { getSubjectBySlug, getChaptersForSubject } from '../data';
import { recordRecentVisit } from '../lib/recentlyVisited';

export const SubjectPage: React.FC = () => {
  const { subjectId } = useParams<{ subjectId: string }>();

  const { data: subject, loading: loadingSubject, refreshing: refreshingSubject, refetch: refetchSubject } = useAsync(
    (opts) => (subjectId ? getSubjectBySlug(subjectId, opts) : Promise.resolve(null)),
    [subjectId],
    subjectId ? `subject:${subjectId}` : null
  );

  const { data: chapters, loading: loadingChapters, refreshing: refreshingChapters, refetch: refetchChapters } = useAsync(
    (opts) => (subjectId ? getChaptersForSubject(subjectId, opts) : Promise.resolve([])),
    [subjectId],
    subjectId ? `chapters:${subjectId}` : null
  );

  const isRefreshing = refreshingSubject || refreshingChapters;
  const handleRefresh = () => {
    void Promise.all([refetchSubject(), refetchChapters()]);
  };

  useEffect(() => {
    if (subject) {
      recordRecentVisit({
        path: `/subjects/${subject.slug}`,
        title: subject.name,
        subtitle: 'Subject',
        type: 'subject',
      });
    }
  }, [subject]);

  if (loadingSubject || loadingChapters) {
    return (
      <PageShell>
        <PageSkeleton />
      </PageShell>
    );
  }

  if (!subject) {
    return (
      <PageShell>
        <Breadcrumb items={[{ label: 'Subject Not Found' }]} />
        <EmptyState
          icon={HelpCircle}
          title="Subject Unavailable"
          description={`We could not load "${subjectId}". It may not exist or you may not have access to this subject.`}
          actions={[
            {
              label: 'Return to All Subjects',
              icon: ArrowLeft,
              onClick: () => window.location.assign('/subjects'),
              variant: 'primary',
            },
          ]}
        />
      </PageShell>
    );
  }

  return (
    <PageShell>
      <Breadcrumb items={[
        { label: 'Subjects', to: '/subjects' },
        { label: subject.name },
      ]} />

      <PageHeader
        title={subject.name}
        subtitle={subject.description || ''}
        icon={<span className="text-2xl select-none">{subject.icon}</span>}
      >
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-primary/10 text-primary border border-primary/20 flex items-center gap-1.5">
            <Layers className="h-3 w-3" />
            {(chapters || []).length} Chapters
          </span>
          <ShareLinkButton
            path={`/subjects/${subject.slug}`}
            title={subject.name}
            showLabel
            showShare
          />
          <Button
            variant="outline"
            size="sm"
            onClick={handleRefresh}
            disabled={isRefreshing}
            className="gap-1.5 text-xs"
            title="Refresh subject from server"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">{isRefreshing ? 'Refreshing…' : 'Refresh'}</span>
          </Button>
          <Link to="/subjects">
            <Button variant="outline" size="sm" className="gap-1.5">
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>All Subjects</span>
            </Button>
          </Link>
        </div>
      </PageHeader>

      <ChapterList chapters={chapters || []} subjectName={subject.name} />
    </PageShell>
  );
};
