import React, { useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { PageShell } from '../components/ui/PageShell';
import { PageSkeleton } from '../components/ui/LoadingSkeleton';
import { getQuestionByShortId } from '../data';

export const QuestionRedirect: React.FC = () => {
  const { shortId } = useParams<{ shortId: string }>();
  const navigate = useNavigate();

  useEffect(() => {
    if (!shortId) {
      navigate('/404', { replace: true });
      return;
    }

    const id = parseInt(shortId, 10);
    if (isNaN(id)) {
      navigate('/404', { replace: true });
      return;
    }

    getQuestionByShortId(id)
      .then((result) => {
        if (result) {
          navigate(
            `/subjects/${result.subjectSlug}/${result.chapterSlug}/${result.subchapterSlug}/q/${id}`,
            { replace: true }
          );
        } else {
          navigate('/404', { replace: true });
        }
      })
      .catch(() => {
        navigate('/404', { replace: true });
      });
  }, [shortId, navigate]);

  return (
    <PageShell>
      <PageSkeleton />
    </PageShell>
  );
};
