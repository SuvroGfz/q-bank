import type { SupabaseClient } from '@supabase/supabase-js';
import type {
  SubjectRow,
  ChapterRow,
  QuestionRow,
  SubjectMeta,
  ChapterMeta,
  SubchapterMeta,
  SubchapterDetail,
  RecentQuestionRow,
} from '../types';

/**
 * Creates the platform-agnostic QBank read-only data access layer
 * bound to a specific SupabaseClient instance (web or mobile).
 */
export function createQBankQueries(supabase: SupabaseClient) {
  async function getAllSubjects(): Promise<SubjectRow[]> {
    const { data, error } = await supabase
      .from('subjects')
      .select('*')
      .order('order');
    if (error) throw error;
    return data;
  }

  async function getSubjectBySlug(slug: string): Promise<SubjectRow | null> {
    const { data, error } = await supabase
      .from('subjects')
      .select('*')
      .eq('slug', slug)
      .single();
    if (error && error.code !== 'PGRST116') throw error;
    return data;
  }

  async function getSubjectMetas(): Promise<SubjectMeta[]> {
    const subjects = await getAllSubjects();
    const metas: SubjectMeta[] = [];

    for (const subject of subjects) {
      const { count: chapterCount } = await supabase
        .from('chapters')
        .select('*', { count: 'exact', head: true })
        .eq('subject_id', subject.id);

      metas.push({
        id: subject.id,
        slug: subject.slug,
        name: subject.name,
        description: subject.description || '',
        icon: subject.icon || '📚',
        chapterCount: chapterCount || 0,
        access_mode: subject.access_mode || 'restricted',
      });
    }

    return metas;
  }

  async function getChaptersForSubject(subjectSlug: string): Promise<ChapterMeta[]> {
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
      const { count: subchapterCount } = await supabase
        .from('subchapters')
        .select('*', { count: 'exact', head: true })
        .eq('chapter_id', ch.id);

      metas.push({
        id: ch.id,
        slug: ch.slug,
        subjectSlug: subject.slug,
        name: ch.name,
        description: ch.description || '',
        subchapterCount: subchapterCount || 0,
      });
    }

    return metas;
  }

  async function getChapterBySlug(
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

  async function getSubchaptersForChapter(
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
      const [{ count: questionCount }, { count: theoryCount }, { count: formulaCount }] =
        await Promise.all([
          supabase
            .from('questions')
            .select('*', { count: 'exact', head: true })
            .eq('subchapter_id', sc.id),
          supabase
            .from('theory')
            .select('*', { count: 'exact', head: true })
            .eq('subchapter_id', sc.id),
          supabase
            .from('formulas')
            .select('*', { count: 'exact', head: true })
            .eq('subchapter_id', sc.id),
        ]);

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

  async function getSubchapterDetail(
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

  async function getQuestionByShortId(shortId: number): Promise<{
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

  async function getOverallStats(): Promise<{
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

  async function getRecentSubjects(limit = 4): Promise<SubjectRow[]> {
    const { data, error } = await supabase
      .from('subjects')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(limit);
    if (error) throw error;
    return data || [];
  }

  async function getRecentQuestions(limit = 5): Promise<RecentQuestionRow[]> {
    const { data, error } = await supabase
      .from('questions')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(limit);
    if (error) throw error;
    if (!data || data.length === 0) return [];

    const enriched: RecentQuestionRow[] = [];
    for (const q of data) {
      const { data: sc } = await supabase
        .from('subchapters')
        .select('name, slug, chapter_id')
        .eq('id', q.subchapter_id)
        .single();

      let chapterName = '';
      let chapterSlug = '';
      let subjectName = '';
      let subjectSlug = '';
      if (sc) {
        const { data: ch } = await supabase
          .from('chapters')
          .select('name, slug, subject_id')
          .eq('id', sc.chapter_id)
          .single();
        if (ch) {
          chapterName = ch.name;
          chapterSlug = ch.slug;
          const { data: s } = await supabase
            .from('subjects')
            .select('name, slug')
            .eq('id', ch.subject_id)
            .single();
          subjectName = s?.name || '';
          subjectSlug = s?.slug || '';
        }
      }

      if (!subjectSlug) continue;

      enriched.push({
        ...q,
        subchapter_name: sc?.name || '',
        subchapter_slug: sc?.slug || '',
        chapter_name: chapterName,
        chapter_slug: chapterSlug,
        subject_name: subjectName,
        subject_slug: subjectSlug,
      });
    }

    return enriched;
  }

  return {
    getAllSubjects,
    getSubjectBySlug,
    getSubjectMetas,
    getChaptersForSubject,
    getChapterBySlug,
    getSubchaptersForChapter,
    getSubchapterDetail,
    getQuestionByShortId,
    getOverallStats,
    getRecentSubjects,
    getRecentQuestions,
  };
}
