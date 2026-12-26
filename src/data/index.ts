import { createQBankQueries } from '@qbank/shared';
import { supabase } from '../lib/supabase';

const directQueries = createQBankQueries(supabase);

// Disable backend API proxy automatically if we're on raw Vite localhost where /api/*.ts isn't served
let apiAvailable =
  typeof window !== 'undefined' &&
  !['localhost', '127.0.0.1'].includes(window.location.hostname);

async function fetchFromBackendCache<T>(
  action: string,
  params: Record<string, string | number> = {},
  fallback: () => Promise<T>
): Promise<T> {
  if (!apiAvailable) {
    return fallback();
  }

  try {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session?.access_token) {
      return fallback();
    }

    const search = new URLSearchParams({ action });
    for (const [k, v] of Object.entries(params)) {
      search.set(k, String(v));
    }

    const res = await fetch(`/api/content?${search.toString()}`, {
      headers: { Authorization: `Bearer ${session.access_token}` },
    });

    if (res.status === 403) {
      // Do not fall back when access is explicitly denied by the server
      return fallbackValueFor(action) as T;
    }

    const contentType = res.headers.get('content-type') || '';
    if (!res.ok || !contentType.includes('application/json')) {
      if (res.status === 404 || !contentType.includes('application/json')) {
        apiAvailable = false;
      }
      return fallback();
    }

    return (await res.json()) as T;
  } catch {
    return fallback();
  }
}

function fallbackValueFor(action: string): unknown {
  if (action === 'stats') {
    return { totalSubjects: 0, totalChapters: 0, totalQuestions: 0 };
  }
  if (
    action === 'chapters' ||
    action === 'subchapters' ||
    action === 'subjects' ||
    action === 'subject-metas' ||
    action === 'recent-subjects' ||
    action === 'recent-questions'
  ) {
    return [];
  }
  return null;
}

export const getAllSubjects = () =>
  fetchFromBackendCache('subjects', {}, () => directQueries.getAllSubjects());

export const getSubjectBySlug = (slug: string) =>
  fetchFromBackendCache('subject', { slug }, () => directQueries.getSubjectBySlug(slug));

export const getSubjectMetas = () =>
  fetchFromBackendCache('subject-metas', {}, () => directQueries.getSubjectMetas());

export const getChaptersForSubject = (subjectSlug: string) =>
  fetchFromBackendCache('chapters', { subjectSlug }, () =>
    directQueries.getChaptersForSubject(subjectSlug)
  );

export const getChapterBySlug = (subjectSlug: string, chapterSlug: string) =>
  fetchFromBackendCache('chapter', { subjectSlug, chapterSlug }, () =>
    directQueries.getChapterBySlug(subjectSlug, chapterSlug)
  );

export const getSubchaptersForChapter = (subjectSlug: string, chapterSlug: string) =>
  fetchFromBackendCache('subchapters', { subjectSlug, chapterSlug }, () =>
    directQueries.getSubchaptersForChapter(subjectSlug, chapterSlug)
  );

export const getSubchapterDetail = (
  subjectSlug: string,
  chapterSlug: string,
  subchapterSlug: string
) =>
  fetchFromBackendCache(
    'subchapter-detail',
    { subjectSlug, chapterSlug, subchapterSlug },
    () => directQueries.getSubchapterDetail(subjectSlug, chapterSlug, subchapterSlug)
  );

export const getQuestionByShortId = (shortId: number) =>
  fetchFromBackendCache('question', { shortId }, () =>
    directQueries.getQuestionByShortId(shortId)
  );

export const getOverallStats = () =>
  fetchFromBackendCache('stats', {}, () => directQueries.getOverallStats());

export const getRecentSubjects = (limit = 4) =>
  fetchFromBackendCache('recent-subjects', { limit }, () =>
    directQueries.getRecentSubjects(limit)
  );

export const getRecentQuestions = (limit = 5) =>
  fetchFromBackendCache('recent-questions', { limit }, () =>
    directQueries.getRecentQuestions(limit)
  );
