import { supabase } from '../lib/supabase';
import type {
  SubjectRow,
  ChapterRow,
  SubchapterRow,
  TheoryRow,
  FormulaRow,
  QuestionRow,
  SubjectMeta,
  ChapterMeta,
  SubchapterMeta,
  SubchapterDetail,
} from '../types';

// ---- Subjects ----

export async function getAllSubjects(): Promise<SubjectRow[]> {
  const { data, error } = await supabase
    .from('subjects')
    .select('*')
    .order('order');
  if (error) throw error;
  return data;
}

export async function getSubjectBySlug(slug: string): Promise<SubjectRow | null> {
  const { data, error } = await supabase
    .from('subjects')
    .select('*')
    .eq('slug', slug)
    .single();
  if (error && error.code !== 'PGRST116') throw error; // PGRST116 = no rows
  return data;
}

export async function getSubjectMetas(): Promise<SubjectMeta[]> {
  const subjects = await getAllSubjects();
  const metas: SubjectMeta[] = [];

  for (const subject of subjects) {
    const { count: chapterCount } = await supabase
      .from('chapters')
      .select('*', { count: 'exact', head: true })
      .eq('subject_id', subject.id);

    // Count questions across all chapters of this subject
    const { data: chapters } = await supabase
      .from('chapters')
      .select('id')
      .eq('subject_id', subject.id);

    let questionCount = 0;
    if (chapters && chapters.length > 0) {
      const chapterIds = chapters.map((c) => c.id);
      const { data: subchapters } = await supabase
        .from('subchapters')
        .select('id')
        .in('chapter_id', chapterIds);

      if (subchapters && subchapters.length > 0) {
        const subchapterIds = subchapters.map((s) => s.id);
        const { count } = await supabase
          .from('questions')
          .select('*', { count: 'exact', head: true })
          .in('subchapter_id', subchapterIds);
        questionCount = count || 0;
      }
    }

    metas.push({
      id: subject.id,
      slug: subject.slug,
      name: subject.name,
      description: subject.description || '',
      icon: subject.icon || '📚',
      chapterCount: chapterCount || 0,
      questionCount,
    });
  }

  return metas;
}

// ---- Chapters ----

export async function getChaptersForSubject(subjectSlug: string): Promise<ChapterMeta[]> {
  const subject = await getSubjectBySlug(subjectSlug);
  if (!subject) return [];

  const { data: chapters, error } = await supabase
    .from('chapters')
    .select('*')
    .eq('subject_id', subject.id)
    .order('order');
  if (error) throw error;
  if (!chapters) return [];

  const metas: ChapterMeta[] = [];
  for (const ch of chapters) {
    const { data: subchapters } = await supabase
      .from('subchapters')
      .select('id')
      .eq('chapter_id', ch.id);

    let questionCount = 0;
    if (subchapters && subchapters.length > 0) {
      const subchapterIds = subchapters.map((s) => s.id);
      const { count } = await supabase
        .from('questions')
        .select('*', { count: 'exact', head: true })
        .in('subchapter_id', subchapterIds);
      questionCount = count || 0;
    }

    metas.push({
      id: ch.id,
      slug: ch.slug,
      subjectSlug: subject.slug,
      name: ch.name,
      description: ch.description || '',
      questionCount,
      subchapterCount: subchapters?.length || 0,
    });
  }

  return metas;
}

export async function getChapterBySlug(
  subjectSlug: string,
  chapterSlug: string
): Promise<{ subject: SubjectRow; chapter: ChapterRow } | null> {
  const subject = await getSubjectBySlug(subjectSlug);
  if (!subject) return null;

  const { data: chapter, error } = await supabase
    .from('chapters')
    .select('*')
    .eq('subject_id', subject.id)
    .eq('slug', chapterSlug)
    .single();
  if (error && error.code !== 'PGRST116') throw error;
  if (!chapter) return null;

  return { subject, chapter };
}

// ---- Subchapters ----

export async function getSubchaptersForChapter(
  subjectSlug: string,
  chapterSlug: string
): Promise<SubchapterMeta[]> {
  const result = await getChapterBySlug(subjectSlug, chapterSlug);
  if (!result) return [];

  const { subject, chapter } = result;
  const { data: subchapters, error } = await supabase
    .from('subchapters')
    .select('*')
    .eq('chapter_id', chapter.id)
    .order('order');
  if (error) throw error;
  if (!subchapters) return [];

  const metas: SubchapterMeta[] = [];
  for (const sc of subchapters) {
    const { count: questionCount } = await supabase
      .from('questions')
      .select('*', { count: 'exact', head: true })
      .eq('subchapter_id', sc.id);

    const { count: theoryCount } = await supabase
      .from('theory')
      .select('*', { count: 'exact', head: true })
      .eq('subchapter_id', sc.id);

    const { count: formulaCount } = await supabase
      .from('formulas')
      .select('*', { count: 'exact', head: true })
      .eq('subchapter_id', sc.id);

    metas.push({
      id: sc.id,
      slug: sc.slug,
      chapterSlug: chapter.slug,
      subjectSlug: subject.slug,
      name: sc.name,
      description: sc.description || '',
      questionCount: questionCount || 0,
      hasTheory: (theoryCount || 0) > 0,
      formulaCount: formulaCount || 0,
    });
  }

  return metas;
}

export async function getSubchapterDetail(
  subjectSlug: string,
  chapterSlug: string,
  subchapterSlug: string
): Promise<SubchapterDetail | null> {
  const chapterResult = await getChapterBySlug(subjectSlug, chapterSlug);
  if (!chapterResult) return null;

  const { subject, chapter } = chapterResult;

  const { data: subchapter, error: scError } = await supabase
    .from('subchapters')
    .select('*')
    .eq('chapter_id', chapter.id)
    .eq('slug', subchapterSlug)
    .single();
  if (scError && scError.code !== 'PGRST116') throw scError;
  if (!subchapter) return null;

  // Fetch theory, formulas, and questions in parallel
  const [theoryResult, formulasResult, questionsResult] = await Promise.all([
    supabase
      .from('theory')
      .select('*')
      .eq('subchapter_id', subchapter.id)
      .single(),
    supabase
      .from('formulas')
      .select('*')
      .eq('subchapter_id', subchapter.id)
      .order('order'),
    supabase
      .from('questions')
      .select('*')
      .eq('subchapter_id', subchapter.id)
      .order('order'),
  ]);

  return {
    subchapter,
    theory: theoryResult.data,
    formulas: formulasResult.data || [],
    questions: questionsResult.data || [],
    chapterSlug: chapter.slug,
    chapterName: chapter.name,
    subjectSlug: subject.slug,
    subjectName: subject.name,
  };
}

// ---- Single question (for /q/:shortId) ----

export async function getQuestionByShortId(shortId: number): Promise<{
  question: QuestionRow;
  subchapterSlug: string;
  chapterSlug: string;
  subjectSlug: string;
} | null> {
  const { data: question, error } = await supabase
    .from('questions')
    .select('*')
    .eq('short_id', shortId)
    .single();
  if (error || !question) return null;

  const { data: subchapter } = await supabase
    .from('subchapters')
    .select('*, chapters(*)')
    .eq('id', question.subchapter_id)
    .single();
  if (!subchapter) return null;

  const chapter = (subchapter as Record<string, unknown>).chapters as ChapterRow;
  const { data: subject } = await supabase
    .from('subjects')
    .select('*')
    .eq('id', chapter.subject_id)
    .single();
  if (!subject) return null;

  return {
    question,
    subchapterSlug: subchapter.slug,
    chapterSlug: chapter.slug,
    subjectSlug: subject.slug,
  };
}

// ---- Overall stats ----

export async function getOverallStats(): Promise<{
  totalSubjects: number;
  totalChapters: number;
  totalQuestions: number;
}> {
  const [subjectsResult, chaptersResult, questionsResult] = await Promise.all([
    supabase.from('subjects').select('*', { count: 'exact', head: true }),
    supabase.from('chapters').select('*', { count: 'exact', head: true }),
    supabase.from('questions').select('*', { count: 'exact', head: true }),
  ]);

  return {
    totalSubjects: subjectsResult.count || 0,
    totalChapters: chaptersResult.count || 0,
    totalQuestions: questionsResult.count || 0,
  };
}
