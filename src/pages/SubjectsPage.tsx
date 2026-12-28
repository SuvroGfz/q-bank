import React from 'react';
import { Layers, Lock, RefreshCw } from 'lucide-react';
import { PageShell, PageHeader } from '../components/ui/PageShell';
import { SubjectGrid } from '../components/subject/SubjectGrid';
import { EmptyState } from '../components/ui/EmptyState';
import { Button } from '../components/ui/Button';
import { PageSkeleton } from '../components/ui/LoadingSkeleton';
import { useAsync } from '../hooks/useAsync';
import { useAuth } from '../contexts/AuthContext';
import { getSubjectMetas } from '../data';

export const SubjectsPage: React.FC = () => {
  const { isAdmin } = useAuth();
  const { data: subjectMetas, loading, refreshing, refetch } = useAsync(
    (opts) => getSubjectMetas(opts),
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
      >
        <Button
          variant="outline"
          size="sm"
          onClick={() => void refetch()}
          disabled={refreshing}
          className="gap-1.5 text-xs"
          title="Refresh subjects from server"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
          <span>{refreshing ? 'Refreshing…' : 'Refresh'}</span>
        </Button>
      </PageHeader>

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
