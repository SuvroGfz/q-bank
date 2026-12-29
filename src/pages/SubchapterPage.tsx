import React, { useState, useMemo, useEffect } from 'react';
import { useParams, useLocation, Link } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  HelpCircle,
  Lightbulb,
  Calculator,
  Eye,
  EyeOff,
  BookOpen,
  Copy,
  Check,
  Search,
  Filter,
  X,
  ExternalLink,
  FileDown,
  RefreshCw,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { PageShell, PageHeader } from '../components/ui/PageShell';
import { Breadcrumb } from '../components/common/Breadcrumb';
import { ShareLinkButton } from '../components/common/ShareLinkButton';
import { EmptyState } from '../components/ui/EmptyState';
import { Button } from '../components/ui/Button';
import { Card, CardContent } from '../components/ui/Card';
import { PageSkeleton } from '../components/ui/LoadingSkeleton';
import { MathText } from '../components/common/MathText';
import { DifficultyBadge } from '../components/common/DifficultyBadge';
import { ExportPdfModal, type ExportPdfOptions } from '../components/common/ExportPdfModal';
import { ArtboardThumbnail, ArtboardModal } from '../components/artboard';
import { useAsync } from '../hooks/useAsync';
import { getSubchapterDetail } from '../data';
import { recordRecentVisit } from '../lib/recentlyVisited';
import type { QuestionRow, Difficulty } from '../types';

// ---- Question Card for this page ----
const QuestionItem: React.FC<{
  question: QuestionRow;
  subjectSlug: string;
  chapterSlug: string;
  subchapterSlug: string;
  isFocused?: boolean;
  printConfig?: ExportPdfOptions | null;
}> = ({ question, subjectSlug, chapterSlug, subchapterSlug, isFocused = false, printConfig = null }) => {
  const [showAnswer, setShowAnswer] = useState(false);
  const [showSolution, setShowSolution] = useState(false);
  const [copied, setCopied] = useState(false);
  const [artboardOpen, setArtboardOpen] = useState(false);
  const [solutionArtboardOpen, setSolutionArtboardOpen] = useState(false);

  const hasSolution = Boolean(question.solution_text || question.solution_artboard_data);
  const effectiveShowAnswer = printConfig ? printConfig.includeAnswers : showAnswer;
  const effectiveShowSolution = printConfig ? printConfig.includeSolutions : showSolution;
  const showArtboard = !printConfig || printConfig.includeArtboards;

  const questionPath = `/subjects/${subjectSlug}/${chapterSlug}/${subchapterSlug}/q/${question.order}`;
  const questionUrl = `${window.location.origin}${questionPath}`;

  const handleCopy = () => {
    navigator.clipboard.writeText(questionUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <Card
      id={`q-${question.order}`}
      className={`print-card ${isFocused ? 'border-primary/40 shadow-md' : ''}`}
    >
      <CardContent className="p-5 pt-5 sm:p-6 sm:pt-6 space-y-4">
        {/* Header: Q number + difficulty + actions */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground text-xs font-bold">
              Q{question.order}
            </span>
            <DifficultyBadge difficulty={question.difficulty} />
          </div>
          <div className="ml-auto flex items-center gap-1 no-print">
            {!isFocused && (
              <Link to={questionPath} title="Open question in full view">
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-xs text-muted-foreground gap-1"
                  aria-label="Open question"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Open</span>
                </Button>
              </Link>
            )}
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
        </div>

        {/* Question text */}
        <div className="text-sm sm:text-base text-foreground leading-relaxed">
          <MathText>{question.question_text}</MathText>
        </div>

        {/* Artboard diagram (if attached) */}
        {question.artboard_data && showArtboard && (
          <div className="print-avoid-break">
            <ArtboardThumbnail
              data={question.artboard_data}
              onClick={() => setArtboardOpen(true)}
            />
            <ArtboardModal
              open={artboardOpen}
              onClose={() => setArtboardOpen(false)}
              data={question.artboard_data}
              title={`Q${question.order} — Diagram`}
            />
          </div>
        )}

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
        <div className="flex flex-wrap gap-2 no-print">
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
          {hasSolution && (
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
        {printConfig ? (
          effectiveShowAnswer && question.answer_text && (
            <div className="p-4 rounded-lg bg-emerald-500/5 border border-emerald-500/20">
              <p className="text-xs font-semibold text-emerald-600 mb-2 uppercase tracking-wide">
                ✅ Answer
              </p>
              <div className="text-sm text-foreground">
                <MathText>{question.answer_text}</MathText>
              </div>
            </div>
          )
        ) : (
          <AnimatePresence>
            {effectiveShowAnswer && question.answer_text && (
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
        )}

        {/* Solution */}
        {printConfig ? (
          effectiveShowSolution && (question.solution_text || (question.solution_artboard_data && showArtboard)) && (
            <div className="p-4 rounded-lg bg-amber-500/5 border border-amber-500/20 space-y-3">
              <p className="text-xs font-semibold text-amber-600 mb-1 uppercase tracking-wide">
                💡 Step-by-Step Solution
              </p>
              {question.solution_text && (
                <div className="text-sm text-foreground leading-relaxed">
                  <MathText>{question.solution_text}</MathText>
                </div>
              )}
              {question.solution_artboard_data && showArtboard && (
                <div className="print-avoid-break">
                  <ArtboardThumbnail
                    data={question.solution_artboard_data}
                    onClick={() => setSolutionArtboardOpen(true)}
                  />
                </div>
              )}
            </div>
          )
        ) : (
          <AnimatePresence>
            {effectiveShowSolution && hasSolution && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                className="overflow-hidden"
              >
                <div className="p-4 rounded-lg bg-amber-500/5 border border-amber-500/20 space-y-3">
                  <p className="text-xs font-semibold text-amber-600 dark:text-amber-400 mb-1 uppercase tracking-wide">
                    💡 Step-by-Step Solution
                  </p>
                  {question.solution_text && (
                    <div className="text-sm text-foreground leading-relaxed">
                      <MathText>{question.solution_text}</MathText>
                    </div>
                  )}
                  {question.solution_artboard_data && (
                    <div className="print-avoid-break">
                      <ArtboardThumbnail
                        data={question.solution_artboard_data}
                        onClick={() => setSolutionArtboardOpen(true)}
                      />
                      <ArtboardModal
                        open={solutionArtboardOpen}
                        onClose={() => setSolutionArtboardOpen(false)}
                        data={question.solution_artboard_data}
                        title={`Q${question.order} — Solution Diagram`}
                      />
                    </div>
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        )}
      </CardContent>
    </Card>
  );
};

// ---- Difficulty filter pill ----
const DIFFICULTIES: { value: Difficulty | 'all'; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'easy', label: 'Easy' },
  { value: 'medium', label: 'Medium' },
  { value: 'hard', label: 'Hard' },
];

const difficultyColors: Record<string, string> = {
  all: 'bg-muted text-foreground border-border',
  easy: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30',
  medium: 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/30',
  hard: 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/30',
};

// ---- Main page ----
export const SubchapterPage: React.FC = () => {
  const { subjectId, chapterId, subchapterId, questionOrder } = useParams<{
    subjectId: string;
    chapterId: string;
    subchapterId: string;
    questionOrder?: string;
  }>();
  const location = useLocation();

  const [difficultyFilter, setDifficultyFilter] = useState<Difficulty | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [theoryArtboardOpen, setTheoryArtboardOpen] = useState(false);
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [printConfig, setPrintConfig] = useState<ExportPdfOptions | null>(null);

  const handleStartExport = (options: ExportPdfOptions) => {
    setExportModalOpen(false);
    const wasDark = document.documentElement.classList.contains('dark');
    if (wasDark) {
      document.documentElement.classList.remove('dark');
    }
    setPrintConfig(options);

    const cleanup = () => {
      setPrintConfig(null);
      if (wasDark) {
        document.documentElement.classList.add('dark');
      }
      window.removeEventListener('afterprint', cleanup);
    };
    window.addEventListener('afterprint', cleanup);

    // Wait for React commit + all ArtboardThumbnail SVGs to finish rendering before printing
    const start = Date.now();
    const waitAndPrint = () => {
      const stillLoading = document.querySelectorAll('[data-artboard-loading="true"]').length > 0;
      if (!stillLoading || Date.now() - start > 2500) {
        window.print();
      } else {
        setTimeout(waitAndPrint, 60);
      }
    };
    setTimeout(waitAndPrint, 200);
  };

  const { data, loading, refreshing, refetch } = useAsync(
    (opts) =>
      subjectId && chapterId && subchapterId
        ? getSubchapterDetail(subjectId, chapterId, subchapterId, opts)
        : Promise.resolve(null),
    [subjectId, chapterId, subchapterId],
    subjectId && chapterId && subchapterId
      ? `subchapter:${subjectId}/${chapterId}/${subchapterId}`
      : null
  );

  // Support #q-N hash scrolling when viewing the full topic page
  useEffect(() => {
    if (!loading && data && location.hash) {
      const targetId = location.hash.slice(1);
      const timer = setTimeout(() => {
        const el = document.getElementById(targetId);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      }, 100);
      return () => clearTimeout(timer);
    }
  }, [loading, data, location.hash]);

  // Record visit in sessionStorage for Dashboard "Recently Visited"
  useEffect(() => {
    if (!data) return;
    const basePath = `/subjects/${data.subjectSlug}/${data.chapterSlug}/${data.subchapter.slug}`;
    if (questionOrder) {
      recordRecentVisit({
        path: `${basePath}/q/${questionOrder}`,
        title: `${data.subchapter.name} — Q${questionOrder}`,
        subtitle: `${data.subjectName} › ${data.chapterName}`,
        type: 'question',
      });
    } else {
      recordRecentVisit({
        path: basePath,
        title: data.subchapter.name,
        subtitle: `${data.subjectName} › ${data.chapterName}`,
        type: 'topic',
      });
    }
  }, [data, questionOrder]);

  // Filtered questions
  const filteredQuestions = useMemo(() => {
    if (!data) return [];
    let qs = data.questions;

    // Filter by difficulty
    if (difficultyFilter !== 'all') {
      qs = qs.filter((q) => q.difficulty === difficultyFilter);
    }

    // Filter by search query (searches question text, answer, tags)
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase().trim();
      qs = qs.filter(
        (q) =>
          q.question_text.toLowerCase().includes(query) ||
          (q.answer_text && q.answer_text.toLowerCase().includes(query)) ||
          q.tags.some((t) => t.toLowerCase().includes(query))
      );
    }

    return qs;
  }, [data, difficultyFilter, searchQuery]);

  // Difficulty counts for badges
  const difficultyCounts = useMemo(() => {
    if (!data) return { all: 0, easy: 0, medium: 0, hard: 0 };
    const qs = data.questions;
    return {
      all: qs.length,
      easy: qs.filter((q) => q.difficulty === 'easy').length,
      medium: qs.filter((q) => q.difficulty === 'medium').length,
      hard: qs.filter((q) => q.difficulty === 'hard').length,
    };
  }, [data]);

  const hasActiveFilters = difficultyFilter !== 'all' || searchQuery.trim() !== '';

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

  // Focused single-question mode when /q/:questionOrder is in the URL
  if (questionOrder) {
    const orderNum = Number(questionOrder);
    const currentIndex = questions.findIndex((q) => q.order === orderNum);
    const focusedQuestion = currentIndex >= 0 ? questions[currentIndex] : null;
    const prevQuestion = currentIndex > 0 ? questions[currentIndex - 1] : null;
    const nextQuestion =
      currentIndex >= 0 && currentIndex < questions.length - 1
        ? questions[currentIndex + 1]
        : null;
    const topicUrl = `/subjects/${subjectSlug}/${chapterSlug}/${subchapter.slug}`;

    return (
      <PageShell>
        <div className="no-print">
          <Breadcrumb
            items={[
              { label: subjectName, to: `/subjects/${subjectSlug}` },
              { label: chapterName, to: `/subjects/${subjectSlug}/${chapterSlug}` },
              { label: subchapter.name, to: topicUrl },
              { label: `Q${questionOrder}` },
            ]}
          />
        </div>

        <PageHeader
          title={`${subchapter.name} — Q${questionOrder}`}
          subtitle={subchapter.description || ''}
          icon={<BookOpen className="h-6 w-6 text-primary" />}
        >
          <div className="flex flex-wrap items-center gap-2 no-print">
            {focusedQuestion && (
              <>
                <ShareLinkButton
                  path={`${topicUrl}/q/${questionOrder}`}
                  title={`${subchapter.name} — Q${questionOrder}`}
                  showLabel
                  showShare
                />
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setExportModalOpen(true)}
                  className="gap-1.5 text-xs"
                >
                  <FileDown className="h-3.5 w-3.5" />
                  <span>Export PDF</span>
                </Button>
              </>
            )}
            <Button
              variant="outline"
              size="sm"
              onClick={() => void refetch()}
              disabled={refreshing}
              className="gap-1.5 text-xs"
              title="Refresh topic from server"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">{refreshing ? 'Refreshing…' : 'Refresh'}</span>
            </Button>
            <Link to={topicUrl}>
              <Button variant="outline" size="sm" className="gap-1.5 text-xs">
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>View all {questions.length} questions</span>
              </Button>
            </Link>
          </div>
        </PageHeader>

        {focusedQuestion ? (
          <div className="space-y-4">
            {/* Print-only handout header with embedded link */}
            <div className="hidden print:flex items-center justify-between gap-4 border-b border-slate-300 pb-2 mb-3">
              <div className="min-w-0">
                <div className="text-xs text-slate-600 font-medium">
                  {subjectName} › {chapterName} › {subchapter.name} › Q{questionOrder}
                </div>
                <a
                  href={`${window.location.origin}${topicUrl}/q/${questionOrder}`}
                  className="inline-block mt-0.5 text-[11px] font-medium text-teal-700 underline"
                >
                  View question online on QBank ↗
                </a>
              </div>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 shrink-0">
                {printConfig && (printConfig.includeAnswers || printConfig.includeSolutions)
                  ? 'Study Guide'
                  : 'Practice Worksheet'}
              </div>
            </div>

            <QuestionItem
              question={focusedQuestion}
              subjectSlug={subjectSlug}
              chapterSlug={chapterSlug}
              subchapterSlug={subchapter.slug}
              isFocused
              printConfig={printConfig}
            />

            {/* Prev / Next question navigation */}
            <div className="flex items-center justify-between pt-2 no-print">
              {prevQuestion ? (
                <Link to={`${topicUrl}/q/${prevQuestion.order}`}>
                  <Button variant="outline" size="sm" className="gap-1.5 text-xs">
                    <ArrowLeft className="h-3.5 w-3.5" />
                    <span>Previous (Q{prevQuestion.order})</span>
                  </Button>
                </Link>
              ) : (
                <div />
              )}

              {nextQuestion && (
                <Link to={`${topicUrl}/q/${nextQuestion.order}`}>
                  <Button variant="outline" size="sm" className="gap-1.5 text-xs">
                    <span>Next (Q{nextQuestion.order})</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Button>
                </Link>
              )}
            </div>
          </div>
        ) : (
          <EmptyState
            icon={HelpCircle}
            title="Question Not Found"
            description={`Question Q${questionOrder} was not found in "${subchapter.name}".`}
            actions={[
              {
                label: 'View All Questions in Topic',
                icon: ArrowLeft,
                onClick: () => window.location.assign(topicUrl),
                variant: 'primary',
              },
            ]}
          />
        )}

        <ExportPdfModal
          open={exportModalOpen}
          onClose={() => setExportModalOpen(false)}
          onExport={handleStartExport}
          topicName={`${subchapter.name} — Q${questionOrder}`}
          isSingleQuestion
          hasTheory={false}
          hasFormulas={false}
          questionCount={focusedQuestion ? 1 : 0}
        />
      </PageShell>
    );
  }

  const showTheorySection = !!theory && (!printConfig || printConfig.includeTheory);
  const showFormulasSection = formulas.length > 0 && (!printConfig || printConfig.includeFormulas);

  return (
    <PageShell>
      {/* Print-only branded handout header with embedded link */}
      <div className="hidden print:flex items-center justify-between gap-4 border-b border-slate-300 pb-2 mb-3">
        <div className="min-w-0">
          <div className="text-xs text-slate-600 font-medium">
            {subjectName} › {chapterName} › {subchapter.name}
          </div>
          <a
            href={`${window.location.origin}/subjects/${subjectSlug}/${chapterSlug}/${subchapter.slug}`}
            className="inline-block mt-0.5 text-[11px] font-medium text-teal-700 underline"
          >
            View interactive topic online on QBank ↗
          </a>
        </div>
        <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 shrink-0">
          {printConfig && (printConfig.includeAnswers || printConfig.includeSolutions)
            ? 'Study Guide'
            : 'Practice Worksheet'}
        </div>
      </div>

      {/* Breadcrumb */}
      <div className="no-print">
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
      </div>

      {/* Header */}
      <PageHeader
        title={subchapter.name}
        subtitle={subchapter.description || ''}
        icon={<BookOpen className="h-6 w-6 text-primary" />}
      >
        <div className="flex flex-wrap items-center gap-2 no-print">
          <ShareLinkButton
            path={`/subjects/${subjectSlug}/${chapterSlug}/${subchapter.slug}`}
            title={subchapter.name}
            showLabel
            showShare
          />
          <Button
            variant="outline"
            size="sm"
            onClick={() => void refetch()}
            disabled={refreshing}
            className="gap-1.5 text-xs"
            title="Refresh topic from server"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">{refreshing ? 'Refreshing…' : 'Refresh'}</span>
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setExportModalOpen(true)}
            className="gap-1.5 text-xs"
          >
            <FileDown className="h-3.5 w-3.5" />
            <span>Export PDF</span>
          </Button>
          <Link to={`/subjects/${subjectSlug}/${chapterSlug}`} className="min-w-0 max-w-full" title={`Back to ${chapterName}`}>
            <Button variant="outline" size="sm" className="max-w-full gap-1.5 text-xs">
              <ArrowLeft className="h-3.5 w-3.5 shrink-0" />
              <span className="max-w-64 truncate">Back to {chapterName}</span>
            </Button>
          </Link>
        </div>
      </PageHeader>

      {/* Theory Section */}
      {showTheorySection && theory && (
        <section className="space-y-3">
          <h2 className="text-lg font-bold text-foreground flex items-center gap-2">
            <Lightbulb className="h-5 w-5 text-amber-500" />
            Theory & Concepts
          </h2>
          <Card className="print-card">
            <CardContent className="p-5 pt-5 sm:p-6 sm:pt-6 space-y-4">
              <div className="prose-sm text-foreground leading-relaxed">
                <MathText>{theory.content}</MathText>
              </div>
              {theory.artboard_data && (!printConfig || printConfig.includeArtboards) && (
                <div className="print-avoid-break">
                  <ArtboardThumbnail
                    data={theory.artboard_data}
                    onClick={() => setTheoryArtboardOpen(true)}
                  />
                  <ArtboardModal
                    open={theoryArtboardOpen}
                    onClose={() => setTheoryArtboardOpen(false)}
                    data={theory.artboard_data}
                    title={`${subchapter.name} — Theory Diagram`}
                  />
                </div>
              )}
            </CardContent>
          </Card>
        </section>
      )}

      {/* Key Formulas */}
      {showFormulasSection && (
        <section className="space-y-3">
          <h2 className="text-lg font-bold text-foreground flex items-center gap-2">
            <Calculator className="h-5 w-5 text-blue-500" />
            Key Formulas
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {formulas.map((f) => (
              <Card key={f.id} className="print-card print-avoid-break">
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
          Practice Questions ({filteredQuestions.length})
        </h2>

        {/* Filters Bar */}
        {questions.length > 0 && (
          <div className="space-y-3 no-print">
            {/* Search bar */}
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search questions..."
                className="w-full h-10 pl-10 pr-10 rounded-lg border border-border bg-card text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary transition-colors"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                  aria-label="Clear search"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>

            {/* Difficulty filter pills */}
            <div className="flex items-center gap-2 flex-wrap">
              <Filter className="h-4 w-4 text-muted-foreground shrink-0" />
              {DIFFICULTIES.map((d) => {
                const count = difficultyCounts[d.value];
                const isActive = difficultyFilter === d.value;
                return (
                  <button
                    key={d.value}
                    onClick={() => setDifficultyFilter(d.value)}
                    className={`
                      inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border
                      transition-all duration-150
                      ${isActive
                        ? difficultyColors[d.value] + ' ring-2 ring-primary/30 shadow-sm'
                        : 'bg-transparent text-muted-foreground border-border hover:bg-muted/50'
                      }
                    `}
                  >
                    {d.label}
                    {count > 0 && (
                      <span className={`text-[10px] px-1.5 py-0.5 rounded-full ${
                        isActive ? 'bg-background/30' : 'bg-muted'
                      }`}>
                        {count}
                      </span>
                    )}
                  </button>
                );
              })}

              {/* Clear all filters */}
              {hasActiveFilters && (
                <button
                  onClick={() => {
                    setDifficultyFilter('all');
                    setSearchQuery('');
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
                >
                  <X className="h-3 w-3" />
                  Clear
                </button>
              )}
            </div>

            {/* Filter results summary */}
            {hasActiveFilters && (
              <p className="text-xs text-muted-foreground">
                Showing {filteredQuestions.length} of {questions.length} questions
                {difficultyFilter !== 'all' && ` · ${difficultyFilter}`}
                {searchQuery.trim() && ` · matching "${searchQuery.trim()}"`}
              </p>
            )}
          </div>
        )}

        {/* Question list */}
        {questions.length > 0 ? (
          filteredQuestions.length > 0 ? (
            <div className="space-y-4">
              {filteredQuestions.map((q) => (
                <QuestionItem
                  key={q.id}
                  question={q}
                  subjectSlug={subjectSlug}
                  chapterSlug={chapterSlug}
                  subchapterSlug={subchapter.slug}
                  printConfig={printConfig}
                />
              ))}
            </div>
          ) : (
            <EmptyState
              icon={Search}
              title="No matching questions"
              description="Try adjusting your search or difficulty filter."
              actions={[
                {
                  label: 'Clear Filters',
                  icon: X,
                  onClick: () => {
                    setDifficultyFilter('all');
                    setSearchQuery('');
                  },
                  variant: 'primary',
                },
              ]}
            />
          )
        ) : (
          <EmptyState
            icon={BookOpen}
            title="No questions yet"
            description="This topic doesn't have practice questions yet."
          />
        )}
      </section>

      <ExportPdfModal
        open={exportModalOpen}
        onClose={() => setExportModalOpen(false)}
        onExport={handleStartExport}
        topicName={subchapter.name}
        hasTheory={!!theory}
        hasFormulas={formulas.length > 0}
        questionCount={filteredQuestions.length}
      />
    </PageShell>
  );
};
