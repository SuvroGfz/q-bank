import React from 'react';
import { Layers } from 'lucide-react';
import { PageShell, PageHeader } from '../components/ui/PageShell';
import { SubjectGrid } from '../components/subject/SubjectGrid';
import { PageSkeleton } from '../components/ui/LoadingSkeleton';
import { useAsync } from '../hooks/useAsync';
import { getSubjectMetas } from '../data';

export const SubjectsPage: React.FC = () => {
  const { data: subjectMetas, loading } = useAsync(
    () => getSubjectMetas(),
    [],
    'subjects:all'
  );

  if (loading) {
    return (
      <PageShell>
        <PageSkeleton />
      </PageShell>
    );
  }

  return (
    <PageShell>
      <PageHeader
        title="All Subjects"
        subtitle="Browse all academic subjects and explore curated chapters and questions."
        icon={<Layers className="h-6 w-6 text-primary" />}
      />

      <SubjectGrid subjects={subjectMetas || []} />
    </PageShell>
  );
};
