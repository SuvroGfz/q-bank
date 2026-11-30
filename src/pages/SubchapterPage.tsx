import React, { useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  ArrowLeft,
  HelpCircle,
  Lightbulb,
  Calculator,
  Eye,
  EyeOff,
  BookOpen,
  Copy,
  Check,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { PageShell, PageHeader } from '../components/ui/PageShell';
import { Breadcrumb } from '../components/common/Breadcrumb';
import { EmptyState } from '../components/ui/EmptyState';
import { Button } from '../components/ui/Button';
import { Card, CardContent } from '../components/ui/Card';
import { PageSkeleton } from '../components/ui/LoadingSkeleton';
import { MathText } from '../components/common/MathText';
import { DifficultyBadge } from '../components/common/DifficultyBadge';
import { useAsync } from '../hooks/useAsync';
import { getSubchapterDetail } from '../data';
import type { QuestionRow } from '../types';

// ---- Question Card for this page ----
const QuestionItem: React.FC<{
  question: QuestionRow;
  subjectSlug: string;
  chapterSlug: string;
  subchapterSlug: string;
}> = ({ question, subjectSlug, chapterSlug, subchapterSlug }) => {
  const [showAnswer, setShowAnswer] = useState(false);
  const [showSolution, setShowSolution] = useState(false);
  const [copied, setCopied] = useState(false);

  const questionUrl = `${window.location.origin}/subjects/${subjectSlug}/${chapterSlug}/${subchapterSlug}/q/${question.order}`;

  const handleCopy = () => {
    navigator.clipboard.writeText(questionUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <Card>
      <CardContent className="p-5 pt-5 sm:p-6 sm:pt-6 space-y-4">
        {/* Header: Q number + difficulty + copy */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground text-xs font-bold">
              Q{question.order}
            </span>
            <DifficultyBadge difficulty={question.difficulty} />
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={handleCopy}
            className="text-xs text-muted-foreground gap-1"
            aria-label="Copy link to this question"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
            {copied ? 'Copied!' : 'Copy Link'}
          </Button>
        </div>

        {/* Question text */}
        <div className="text-sm sm:text-base text-foreground leading-relaxed">
          <MathText>{question.question_text}</MathText>
        </div>

        {/* Tags */}
        {question.tags.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {question.tags.map((tag) => (
              <span
                key={tag}
                className="text-[10px] sm:text-xs font-medium px-2 py-0.5 rounded-full bg-muted text-muted-foreground border border-border"
              >
                # {tag}
              </span>
            ))}
          </div>
        )}

        {/* Toggle buttons */}
        <div className="flex flex-wrap gap-2">
          {question.answer_text && (
            <Button
              variant={showAnswer ? 'primary' : 'outline'}
              size="sm"
              onClick={() => setShowAnswer(!showAnswer)}
              className="gap-1.5 text-xs"
            >
              {showAnswer ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              {showAnswer ? 'Hide Answer' : 'Show Answer'}
            </Button>
          )}
          {question.solution_text && (
            <Button
              variant={showSolution ? 'secondary' : 'outline'}
              size="sm"
              onClick={() => setShowSolution(!showSolution)}
              className="gap-1.5 text-xs"
            >
              {showSolution ? <EyeOff className="h-3.5 w-3.5" /> : <Lightbulb className="h-3.5 w-3.5" />}
              {showSolution ? 'Hide Solution' : 'Show Solution'}
            </Button>
          )}
        </div>

        {/* Answer */}
        <AnimatePresence>
          {showAnswer && question.answer_text && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="overflow-hidden"
            >
              <div className="p-4 rounded-lg bg-emerald-500/5 border border-emerald-500/20">
                <p className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 mb-2 uppercase tracking-wide">
                  ✅ Answer
                </p>
                <div className="text-sm text-foreground">
                  <MathText>{question.answer_text}</MathText>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Solution */}
        <AnimatePresence>
          {showSolution && question.solution_text && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="overflow-hidden"
            >
              <div className="p-4 rounded-lg bg-amber-500/5 border border-amber-500/20">
                <p className="text-xs font-semibold text-amber-600 dark:text-amber-400 mb-2 uppercase tracking-wide">
                  💡 Step-by-Step Solution
                </p>
                <div className="text-sm text-foreground leading-relaxed">
                  <MathText>{question.solution_text}</MathText>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </CardContent>
    </Card>
  );
};

// ---- Main page ----
export const SubchapterPage: React.FC = () => {
  const { subjectId, chapterId, subchapterId } = useParams<{
    subjectId: string;
    chapterId: string;
    subchapterId: string;
  }>();

  const { data, loading } = useAsync(
    () =>
      subjectId && chapterId && subchapterId
        ? getSubchapterDetail(subjectId, chapterId, subchapterId)
        : Promise.resolve(null),
    [subjectId, chapterId, subchapterId]
  );

  if (loading) {
    return (
      <PageShell>
        <PageSkeleton />
      </PageShell>
    );
  }

  if (!data) {
    return (
      <PageShell>
        <Breadcrumb items={[{ label: 'Topic Not Found' }]} />
        <EmptyState
          icon={HelpCircle}
          title="Topic Not Found"
          description={`We could not locate this topic.`}
          actions={[
            {
              label: 'Go Back',
              icon: ArrowLeft,
              onClick: () => window.history.back(),
              variant: 'primary',
            },
          ]}
        />
      </PageShell>
    );
  }

  const {
    subchapter,
    theory,
    formulas,
    questions,
    chapterSlug,
    chapterName,
    subjectSlug,
    subjectName,
  } = data;

  return (
    <PageShell>
      {/* Breadcrumb */}
      <Breadcrumb
        items={[
          { label: subjectName, to: `/subjects/${subjectSlug}` },
          {
            label: chapterName,
            to: `/subjects/${subjectSlug}/${chapterSlug}`,
          },
          { label: subchapter.name },
        ]}
      />

      {/* Header */}
      <PageHeader
        title={subchapter.name}
        subtitle={subchapter.description || ''}
        icon={<BookOpen className="h-6 w-6 text-primary" />}
      >
        <Link to={`/subjects/${subjectSlug}/${chapterSlug}`}>
          <Button variant="outline" size="sm" className="gap-1.5 text-xs">
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to {chapterName}</span>
          </Button>
        </Link>
      </PageHeader>

      {/* Theory Section */}
      {theory && (
        <section className="space-y-3">
          <h2 className="text-lg font-bold text-foreground flex items-center gap-2">
            <Lightbulb className="h-5 w-5 text-amber-500" />
            Theory & Concepts
          </h2>
          <Card>
            <CardContent className="p-5 pt-5 sm:p-6 sm:pt-6">
              <div className="prose-sm text-foreground leading-relaxed">
                <MathText>{theory.content}</MathText>
              </div>
            </CardContent>
          </Card>
        </section>
      )}

      {/* Key Formulas */}
      {formulas.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-lg font-bold text-foreground flex items-center gap-2">
            <Calculator className="h-5 w-5 text-blue-500" />
            Key Formulas
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {formulas.map((f) => (
              <Card key={f.id}>
                <CardContent className="p-4 pt-4 space-y-2">
                  <h4 className="text-sm font-semibold text-foreground">
                    {f.name}
                  </h4>
                  <div className="text-center py-2">
                    <MathText>{`$$${f.latex}$$`}</MathText>
                  </div>
                  {f.description && (
                    <p className="text-xs text-muted-foreground">
                      {f.description}
                    </p>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        </section>
      )}

      {/* Questions */}
      <section className="space-y-4">
        <h2 className="text-lg font-bold text-foreground">
          Practice Questions ({questions.length})
        </h2>
        {questions.length > 0 ? (
          <div className="space-y-4">
            {questions.map((q) => (
              <QuestionItem
                key={q.id}
                question={q}
                subjectSlug={subjectSlug}
                chapterSlug={chapterSlug}
                subchapterSlug={subchapter.slug}
              />
            ))}
          </div>
        ) : (
          <EmptyState
            icon={BookOpen}
            title="No questions yet"
            description="This topic doesn't have practice questions yet."
          />
        )}
      </section>
    </PageShell>
  );
};
