import { supabase } from '../lib/supabase';
import { clearCache } from '../hooks/useAsync';

export type CacheInvalidationScope = 'all' | 'access' | 'content';

export async function invalidateAllCaches(
  options: { scope?: CacheInvalidationScope; prefix?: string } = {}
) {
  const scope = options.scope ?? 'all';
  clearCache();
  if (typeof window === 'undefined' || ['localhost', '127.0.0.1'].includes(window.location.hostname)) {
    return;
  }
  try {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session?.access_token) return;
    await fetch('/api/content?action=invalidate', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${session.access_token}`,
      },
      body: JSON.stringify({ scope, prefix: options.prefix }),
    });
  } catch {
    // Non-blocking
  }
}

// ---- Subjects ----

export async function createSubject(data: {
  slug: string;
  name: string;
  description: string;
  icon: string;
  order: number;
}) {
  const { data: result, error } = await supabase
    .from('subjects')
    .insert(data)
    .select()
    .single();
  if (error) throw error;
  await invalidateAllCaches({ scope: 'content' });
  return result;
}

export async function updateSubject(id: string, data: Partial<{
  slug: string;
  name: string;
  description: string;
  icon: string;
  order: number;
}>) {
  const { data: result, error } = await supabase
    .from('subjects')
    .update(data)
    .eq('id', id)
    .select()
    .single();
  if (error) throw error;
  await invalidateAllCaches({ scope: 'content' });
  return result;
}

export async function deleteSubject(id: string) {
  const { error } = await supabase.from('subjects').delete().eq('id', id);
  if (error) throw error;
  await invalidateAllCaches({ scope: 'content' });
}

// ---- Chapters ----

export async function createChapter(data: {
  subject_id: string;
  slug: string;
  name: string;
  description: string;
  order: number;
}) {
  const { data: result, error } = await supabase
    .from('chapters')
    .insert(data)
    .select()
    .single();
  if (error) throw error;
  await invalidateAllCaches({ scope: 'content' });
  return result;
}

export async function updateChapter(id: string, data: Partial<{
  slug: string;
  name: string;
  description: string;
  order: number;
}>) {
  const { data: result, error } = await supabase
    .from('chapters')
    .update(data)
    .eq('id', id)
    .select()
    .single();
  if (error) throw error;
  await invalidateAllCaches({ scope: 'content' });
  return result;
}

export async function deleteChapter(id: string) {
  const { error } = await supabase.from('chapters').delete().eq('id', id);
  if (error) throw error;
  await invalidateAllCaches({ scope: 'content' });
}

// ---- Subchapters ----

export async function createSubchapter(data: {
  chapter_id: string;
  slug: string;
  name: string;
  description: string;
  order: number;
}) {
  const { data: result, error } = await supabase
    .from('subchapters')
    .insert(data)
    .select()
    .single();
  if (error) throw error;
  await invalidateAllCaches({ scope: 'content' });
  return result;
}

export async function updateSubchapter(id: string, data: Partial<{
  slug: string;
  name: string;
  description: string;
  order: number;
}>) {
  const { data: result, error } = await supabase
    .from('subchapters')
    .update(data)
    .eq('id', id)
    .select()
    .single();
  if (error) throw error;
  await invalidateAllCaches({ scope: 'content' });
  return result;
}

export async function deleteSubchapter(id: string) {
  const { error } = await supabase.from('subchapters').delete().eq('id', id);
  if (error) throw error;
  await invalidateAllCaches({ scope: 'content' });
}

// ---- Theory ----

export async function upsertTheory(subchapterId: string, content: string) {
  const { data: existing } = await supabase
    .from('theory')
    .select('id')
    .eq('subchapter_id', subchapterId)
    .single();

  if (existing) {
    const { data: result, error } = await supabase
      .from('theory')
      .update({ content, updated_at: new Date().toISOString() })
      .eq('id', existing.id)
      .select()
      .single();
    if (error) throw error;
    await invalidateAllCaches({ scope: 'content' });
    return result;
  } else {
    const { data: result, error } = await supabase
      .from('theory')
      .insert({ subchapter_id: subchapterId, content })
      .select()
      .single();
    if (error) throw error;
    await invalidateAllCaches({ scope: 'content' });
    return result;
  }
}

// ---- Formulas ----

export async function createFormula(data: {
  subchapter_id: string;
  name: string;
  latex: string;
  description: string;
  order: number;
}) {
  const { data: result, error } = await supabase
    .from('formulas')
    .insert(data)
    .select()
    .single();
  if (error) throw error;
  await invalidateAllCaches({ scope: 'content' });
  return result;
}

export async function deleteFormula(id: string) {
  const { error } = await supabase.from('formulas').delete().eq('id', id);
  if (error) throw error;
  await invalidateAllCaches({ scope: 'content' });
}

// ---- Questions ----

export async function createQuestion(data: {
  subchapter_id: string;
  order: number;
  difficulty: 'easy' | 'medium' | 'hard';
  question_text: string;
  answer_text: string;
  solution_text: string;
  tags: string[];
}) {
  const { data: result, error } = await supabase
    .from('questions')
    .insert(data)
    .select()
    .single();
  if (error) throw error;
  await invalidateAllCaches({ scope: 'content' });
  return result;
}

export async function updateQuestion(id: string, data: Partial<{
  order: number;
  difficulty: 'easy' | 'medium' | 'hard';
  question_text: string;
  answer_text: string;
  solution_text: string;
  tags: string[];
}>) {
  const { data: result, error } = await supabase
    .from('questions')
    .update(data)
    .eq('id', id)
    .select()
    .single();
  if (error) throw error;
  await invalidateAllCaches({ scope: 'content' });
  return result;
}

export async function deleteQuestion(id: string) {
  const { error } = await supabase.from('questions').delete().eq('id', id);
  if (error) throw error;
  await invalidateAllCaches({ scope: 'content' });
}
