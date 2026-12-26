import React from 'react';
import { Layers, Lock } from 'lucide-react';
import { PageShell, PageHeader } from '../components/ui/PageShell';
import { SubjectGrid } from '../components/subject/SubjectGrid';
import { EmptyState } from '../components/ui/EmptyState';
import { PageSkeleton } from '../components/ui/LoadingSkeleton';
import { useAsync } from '../hooks/useAsync';
import { useAuth } from '../contexts/AuthContext';
import { getSubjectMetas } from '../data';

export const SubjectsPage: React.FC = () => {
  const { isAdmin } = useAuth();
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

  const list = subjectMetas || [];

  return (
    <PageShell>
      <PageHeader
        title="All Subjects"
        subtitle="Browse all academic subjects and explore curated chapters and questions."
        icon={<Layers className="h-6 w-6 text-primary" />}
      />

      {list.length > 0 ? (
        <SubjectGrid subjects={list} />
      ) : (
        <EmptyState
          icon={Lock}
          title={isAdmin ? 'No subjects yet' : 'No subjects assigned yet'}
          description={
            isAdmin
              ? 'Create your first subject from the Admin Panel.'
              : 'Your account does not have access to any subjects yet. Please ask an administrator to grant you access.'
          }
        />
      )}
    </PageShell>
  );
};
