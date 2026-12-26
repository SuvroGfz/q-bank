import React, { useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { Layers, HelpCircle, ArrowLeft } from 'lucide-react';
import { PageShell, PageHeader } from '../components/ui/PageShell';
import { Breadcrumb } from '../components/common/Breadcrumb';
import { ChapterList } from '../components/chapter/ChapterList';
import { EmptyState } from '../components/ui/EmptyState';
import { Button } from '../components/ui/Button';
import { PageSkeleton } from '../components/ui/LoadingSkeleton';
import { useAsync } from '../hooks/useAsync';
import { getSubjectBySlug, getChaptersForSubject } from '../data';
import { recordRecentVisit } from '../lib/recentlyVisited';

export const SubjectPage: React.FC = () => {
  const { subjectId } = useParams<{ subjectId: string }>();

  const { data: subject, loading: loadingSubject } = useAsync(
    () => (subjectId ? getSubjectBySlug(subjectId) : Promise.resolve(null)),
    [subjectId],
    subjectId ? `subject:${subjectId}` : null
  );

  const { data: chapters, loading: loadingChapters } = useAsync(
    () => (subjectId ? getChaptersForSubject(subjectId) : Promise.resolve([])),
    [subjectId],
    subjectId ? `chapters:${subjectId}` : null
  );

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
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-primary/10 text-primary border border-primary/20 flex items-center gap-1.5">
            <Layers className="h-3 w-3" />
            {(chapters || []).length} Chapters
          </span>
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
