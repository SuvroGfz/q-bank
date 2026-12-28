import { createQBankQueries } from '@qbank/shared';
import { supabase } from '../lib/supabase';

const directQueries = createQBankQueries(supabase);

// Disable backend API proxy automatically if we're on raw Vite localhost where /api/*.ts isn't served
let apiAvailable =
  typeof window !== 'undefined' &&
  !['localhost', '127.0.0.1'].includes(window.location.hostname);

export interface ReadOptions {
  refresh?: boolean;
}

async function fetchFromBackendCache<T>(
  action: string,
  params: Record<string, string | number> = {},
  fallback: () => Promise<T>,
  options: ReadOptions = {}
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
    if (options.refresh) {
      search.set('refresh', '1');
    }

    const headers: Record<string, string> = {
      Authorization: `Bearer ${session.access_token}`,
    };
    if (options.refresh) {
      headers['X-QBank-Refresh'] = '1';
    }

    const res = await fetch(`/api/content?${search.toString()}`, { headers });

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

export const getAllSubjects = (opts?: ReadOptions) =>
  fetchFromBackendCache('subjects', {}, () => directQueries.getAllSubjects(), opts);

export const getSubjectBySlug = (slug: string, opts?: ReadOptions) =>
  fetchFromBackendCache('subject', { slug }, () => directQueries.getSubjectBySlug(slug), opts);

export const getSubjectMetas = (opts?: ReadOptions) =>
  fetchFromBackendCache('subject-metas', {}, () => directQueries.getSubjectMetas(), opts);

export const getChaptersForSubject = (subjectSlug: string, opts?: ReadOptions) =>
  fetchFromBackendCache('chapters', { subjectSlug }, () =>
    directQueries.getChaptersForSubject(subjectSlug), opts
  );

export const getChapterBySlug = (subjectSlug: string, chapterSlug: string, opts?: ReadOptions) =>
  fetchFromBackendCache('chapter', { subjectSlug, chapterSlug }, () =>
    directQueries.getChapterBySlug(subjectSlug, chapterSlug), opts
  );

export const getSubchaptersForChapter = (
  subjectSlug: string,
  chapterSlug: string,
  opts?: ReadOptions
) =>
  fetchFromBackendCache('subchapters', { subjectSlug, chapterSlug }, () =>
    directQueries.getSubchaptersForChapter(subjectSlug, chapterSlug), opts
  );

export const getSubchapterDetail = (
  subjectSlug: string,
  chapterSlug: string,
  subchapterSlug: string,
  opts?: ReadOptions
) =>
  fetchFromBackendCache(
    'subchapter-detail',
    { subjectSlug, chapterSlug, subchapterSlug },
    () => directQueries.getSubchapterDetail(subjectSlug, chapterSlug, subchapterSlug),
    opts
  );

export const getQuestionByShortId = (shortId: number, opts?: ReadOptions) =>
  fetchFromBackendCache('question', { shortId }, () =>
    directQueries.getQuestionByShortId(shortId), opts
  );

export const getOverallStats = (opts?: ReadOptions) =>
  fetchFromBackendCache('stats', {}, () => directQueries.getOverallStats(), opts);

export const getRecentSubjects = (limit = 4, opts?: ReadOptions) =>
  fetchFromBackendCache('recent-subjects', { limit }, () =>
    directQueries.getRecentSubjects(limit), opts
  );

export const getRecentQuestions = (limit = 5, opts?: ReadOptions) =>
  fetchFromBackendCache('recent-questions', { limit }, () =>
    directQueries.getRecentQuestions(limit), opts
  );
