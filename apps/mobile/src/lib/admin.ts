import * as Crypto from 'expo-crypto';
import type {
  ChapterRow,
  Difficulty,
  FormulaRow,
  QuestionRow,
  SubchapterRow,
  SubjectRow,
  TheoryRow,
} from '@qbank/shared';
import { supabase } from './supabase';
import { clearMobileCache } from '../hooks/useAsync';
import { getWebBaseUrl } from './links';

export type CacheInvalidationScope = 'all' | 'access' | 'content';

export interface ApiKeyInfo {
  id: string;
  name: string;
  key_prefix: string;
  permissions: string[];
  is_active: boolean;
  created_at: string;
  last_used_at: string | null;
}

export interface MobileContentInsights {
  subjects: number;
  chapters: number;
  subchapters: number;
  questions: number;
  questionArtboards: number;
  solutionArtboards: number;
  easy: number;
  medium: number;
  hard: number;
}

export async function invalidateMobileAndServerCaches(
  scope: CacheInvalidationScope = 'all',
  prefix?: string
): Promise<boolean> {
  clearMobileCache();
  try {
    const {
      data: { session },
    } = await supabase.auth.getSession();
    if (!session?.access_token) return false;
    const res = await fetch(`${getWebBaseUrl()}/api/content?action=invalidate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${session.access_token}`,
      },
      body: JSON.stringify({ scope, prefix }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export const mobileAdminApi = {
  // ---- Insights ----
  async getContentInsights(): Promise<MobileContentInsights> {
    const [sRes, cRes, scRes] = await Promise.all([
      supabase.from('subjects').select('*', { count: 'exact', head: true }),
      supabase.from('chapters').select('*', { count: 'exact', head: true }),
      supabase.from('subchapters').select('*', { count: 'exact', head: true }),
    ]);

    const qWithSol = await supabase
      .from('questions')
      .select('difficulty, artboard_data, solution_artboard_data');

    const rows = (qWithSol.error
      ? ((await supabase.from('questions').select('difficulty, artboard_data')).data || [])
      : qWithSol.data || []) as Array<{
      difficulty: string;
      artboard_data: unknown;
      solution_artboard_data?: unknown;
    }>;

    return {
      subjects: sRes.count || 0,
      chapters: cRes.count || 0,
      subchapters: scRes.count || 0,
      questions: rows.length,
      questionArtboards: rows.filter((q) => q.artboard_data !== null).length,
      solutionArtboards: rows.filter((q) => (q.solution_artboard_data ?? null) !== null).length,
      easy: rows.filter((q) => q.difficulty === 'easy').length,
      medium: rows.filter((q) => q.difficulty === 'medium').length,
      hard: rows.filter((q) => q.difficulty === 'hard').length,
    };
  },

  // ---- Tree listing ----
  async listSubjects(): Promise<SubjectRow[]> {
    const { data, error } = await supabase.from('subjects').select('*').order('order');
    if (error) throw error;
    return (data as SubjectRow[]) || [];
  },

  async listChapters(subjectId: string): Promise<ChapterRow[]> {
    const { data, error } = await supabase
      .from('chapters')
      .select('*')
      .eq('subject_id', subjectId)
      .order('order');
    if (error) throw error;
    return (data as ChapterRow[]) || [];
  },

  async listSubchapters(chapterId: string): Promise<SubchapterRow[]> {
    const { data, error } = await supabase
      .from('subchapters')
      .select('*')
      .eq('chapter_id', chapterId)
      .order('order');
    if (error) throw error;
    return (data as SubchapterRow[]) || [];
  },

  async getSubchapterContent(subchapterId: string): Promise<{
    theory: TheoryRow | null;
    formulas: FormulaRow[];
    questions: QuestionRow[];
  }> {
    const [tRes, fRes, qRes] = await Promise.all([
      supabase.from('theory').select('*').eq('subchapter_id', subchapterId).single(),
      supabase.from('formulas').select('*').eq('subchapter_id', subchapterId).order('order'),
      supabase.from('questions').select('*').eq('subchapter_id', subchapterId).order('order'),
    ]);
    return {
      theory: (tRes.data as TheoryRow) || null,
      formulas: (fRes.data as FormulaRow[]) || [],
      questions: (qRes.data as QuestionRow[]) || [],
    };
  },

  // ---- Subjects ----
  async createSubject(data: {
    slug: string;
    name: string;
    description: string;
    icon: string;
    order: number;
  }) {
    const { data: res, error } = await supabase.from('subjects').insert(data).select().single();
    if (error) throw error;
    await invalidateMobileAndServerCaches('content');
    return res as SubjectRow;
  },

  async updateSubject(
    id: string,
    data: Partial<{ slug: string; name: string; description: string; icon: string; order: number }>
  ) {
    const { data: res, error } = await supabase
      .from('subjects')
      .update(data)
      .eq('id', id)
      .select()
      .single();
    if (error) throw error;
    await invalidateMobileAndServerCaches('content');
    return res as SubjectRow;
  },

  async deleteSubject(id: string) {
    const { error } = await supabase.from('subjects').delete().eq('id', id);
    if (error) throw error;
    await invalidateMobileAndServerCaches('content');
  },

  // ---- Chapters ----
  async createChapter(data: {
    subject_id: string;
    slug: string;
    name: string;
    description: string;
    order: number;
  }) {
    const { data: res, error } = await supabase.from('chapters').insert(data).select().single();
    if (error) throw error;
    await invalidateMobileAndServerCaches('content');
    return res as ChapterRow;
  },

  async updateChapter(
    id: string,
    data: Partial<{ slug: string; name: string; description: string; order: number }>
  ) {
    const { data: res, error } = await supabase
      .from('chapters')
      .update(data)
      .eq('id', id)
      .select()
      .single();
    if (error) throw error;
    await invalidateMobileAndServerCaches('content');
    return res as ChapterRow;
  },

  async deleteChapter(id: string) {
    const { error } = await supabase.from('chapters').delete().eq('id', id);
    if (error) throw error;
    await invalidateMobileAndServerCaches('content');
  },

  // ---- Subchapters ----
  async createSubchapter(data: {
    chapter_id: string;
    slug: string;
    name: string;
    description: string;
    order: number;
  }) {
    const { data: res, error } = await supabase.from('subchapters').insert(data).select().single();
    if (error) throw error;
    await invalidateMobileAndServerCaches('content');
    return res as SubchapterRow;
  },

  async updateSubchapter(
    id: string,
    data: Partial<{ slug: string; name: string; description: string; order: number }>
  ) {
    const { data: res, error } = await supabase
      .from('subchapters')
      .update(data)
      .eq('id', id)
      .select()
      .single();
    if (error) throw error;
    await invalidateMobileAndServerCaches('content');
    return res as SubchapterRow;
  },

  async deleteSubchapter(id: string) {
    const { error } = await supabase.from('subchapters').delete().eq('id', id);
    if (error) throw error;
    await invalidateMobileAndServerCaches('content');
  },

  // ---- Theory ----
  async upsertTheory(subchapterId: string, content: string) {
    const { data: existing } = await supabase
      .from('theory')
      .select('id')
      .eq('subchapter_id', subchapterId)
      .single();

    if (existing) {
      const { data: res, error } = await supabase
        .from('theory')
        .update({ content, updated_at: new Date().toISOString() })
        .eq('id', existing.id)
        .select()
        .single();
      if (error) throw error;
      await invalidateMobileAndServerCaches('content');
      return res as TheoryRow;
    }

    const { data: res, error } = await supabase
      .from('theory')
      .insert({ subchapter_id: subchapterId, content })
      .select()
      .single();
    if (error) throw error;
    await invalidateMobileAndServerCaches('content');
    return res as TheoryRow;
  },

  // ---- Formulas ----
  async createFormula(data: {
    subchapter_id: string;
    name: string;
    latex: string;
    description: string;
    order: number;
  }) {
    const { data: res, error } = await supabase.from('formulas').insert(data).select().single();
    if (error) throw error;
    await invalidateMobileAndServerCaches('content');
    return res as FormulaRow;
  },

  async updateFormula(
    id: string,
    data: Partial<{ name: string; latex: string; description: string; order: number }>
  ) {
    const { data: res, error } = await supabase
      .from('formulas')
      .update(data)
      .eq('id', id)
      .select()
      .single();
    if (error) throw error;
    await invalidateMobileAndServerCaches('content');
    return res as FormulaRow;
  },

  async deleteFormula(id: string) {
    const { error } = await supabase.from('formulas').delete().eq('id', id);
    if (error) throw error;
    await invalidateMobileAndServerCaches('content');
  },

  // ---- Questions ----
  async createQuestion(data: {
    subchapter_id: string;
    order: number;
    difficulty: Difficulty;
    question_text: string;
    answer_text: string;
    solution_text: string;
    tags: string[];
  }) {
    const { data: res, error } = await supabase.from('questions').insert(data).select().single();
    if (error) throw error;
    await invalidateMobileAndServerCaches('content');
    return res as QuestionRow;
  },

  async updateQuestion(
    id: string,
    data: Partial<{
      order: number;
      difficulty: Difficulty;
      question_text: string;
      answer_text: string;
      solution_text: string;
      tags: string[];
    }>
  ) {
    const { data: res, error } = await supabase
      .from('questions')
      .update(data)
      .eq('id', id)
      .select()
      .single();
    if (error) throw error;
    await invalidateMobileAndServerCaches('content');
    return res as QuestionRow;
  },

  async deleteQuestion(id: string) {
    const { error } = await supabase.from('questions').delete().eq('id', id);
    if (error) throw error;
    await invalidateMobileAndServerCaches('content');
  },

  // ---- API Keys (MCP) ----
  async listApiKeys(): Promise<ApiKeyInfo[]> {
    const { data, error } = await supabase
      .from('api_keys')
      .select('id, name, key_prefix, permissions, is_active, created_at, last_used_at')
      .order('created_at', { ascending: false });
    if (error) throw error;
    return (data as ApiKeyInfo[]) || [];
  },

  async createApiKey(userId: string, name: string, permissions: string[]): Promise<string> {
    const bytes = Crypto.getRandomBytes(24);
    const hex = Array.from(bytes)
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
    const rawKey = `qbk_${hex}`;
    const prefix = rawKey.substring(0, 8);
    const hash = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, rawKey);

    const { error } = await supabase.from('api_keys').insert({
      user_id: userId,
      name: name.trim(),
      key_hash: hash,
      key_prefix: prefix,
      permissions,
    });
    if (error) throw error;
    return rawKey;
  },

  async deleteApiKey(id: string): Promise<void> {
    const { error } = await supabase.from('api_keys').delete().eq('id', id);
    if (error) throw error;
  },
};
