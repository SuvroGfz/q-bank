import { createQBankQueries } from '@qbank/shared';
import { supabase } from '../lib/supabase';

const queries = createQBankQueries(supabase);

export const {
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
} = queries;
