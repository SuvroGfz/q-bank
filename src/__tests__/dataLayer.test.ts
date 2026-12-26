import { describe, it, expect } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';
import { createQBankQueries } from '@qbank/shared';
import type { ChapterRow, QuestionRow, SubchapterRow, SubjectRow } from '../types';

type TableMap = {
  subjects: SubjectRow[];
  chapters: ChapterRow[];
  subchapters: SubchapterRow[];
  questions: QuestionRow[];
  theory: { id: string; subchapter_id: string }[];
  formulas: { id: string; subchapter_id: string }[];
};

function createMockSupabase(tables: TableMap): SupabaseClient {
  const from = (tableName: keyof TableMap) => {
    let rows: Record<string, unknown>[] = [...(tables[tableName] as unknown as Record<string, unknown>[])];
    let headOnly = false;
    let countMode = false;

    const builder = {
      select(_columns?: string, options?: { count?: string; head?: boolean }) {
        if (options?.count === 'exact') countMode = true;
        if (options?.head) headOnly = true;
        return builder;
      },
      eq(column: string, value: unknown) {
        rows = rows.filter((row) => row[column] === value);
        return builder;
      },
      order(column: string, options?: { ascending?: boolean }) {
        const asc = options?.ascending ?? true;
        rows.sort((a, b) => {
          const av = a[column];
          const bv = b[column];
          if (av === bv) return 0;
          if (typeof av === 'number' && typeof bv === 'number') {
            return asc ? av - bv : bv - av;
          }
          return asc
            ? String(av ?? '').localeCompare(String(bv ?? ''))
            : String(bv ?? '').localeCompare(String(av ?? ''));
        });
        return builder;
      },
      limit(count: number) {
        rows = rows.slice(0, count);
        return builder;
      },
      async single() {
        if (rows.length === 0) {
          return { data: null, error: { code: 'PGRST116', message: 'Row not found' } };
        }
        return { data: rows[0], error: null };
      },
      then<TResult1 = unknown, TResult2 = never>(
        onfulfilled?: ((value: { data: unknown[] | null; count: number | null; error: null }) => TResult1 | PromiseLike<TResult1>) | null,
        onrejected?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null
      ) {
        const payload = {
          data: headOnly ? null : rows,
          count: countMode ? rows.length : null,
          error: null,
        };
        return Promise.resolve(payload).then(onfulfilled, onrejected);
      },
    };

    return builder;
  };

  return { from } as unknown as SupabaseClient;
}

const sampleTables: TableMap = {
  subjects: [
    {
      id: 'sub-math',
      slug: 'hsc-math-first-paper',
      name: 'Higher Mathematics 1st Paper',
      description: 'Algebra, calculus, and matrices',
      icon: '📐',
      order: 1,
      access_mode: 'public',
      created_at: '2026-11-01T00:00:00Z',
    },
    {
      id: 'sub-phys',
      slug: 'hsc-physics-first-paper',
      name: 'HSC Physics First Paper',
      description: 'Vectors, kinematics, and ideal gas',
      icon: '⚡',
      order: 2,
      created_at: '2026-11-02T00:00:00Z',
    },
  ],
  chapters: [
    {
      id: 'ch-vec',
      subject_id: 'sub-phys',
      slug: 'vector',
      name: 'Vector',
      description: 'Vector operations and relative velocity',
      order: 1,
      created_at: '2026-11-03T00:00:00Z',
    },
    {
      id: 'ch-mat',
      subject_id: 'sub-math',
      slug: 'matrices',
      name: 'Matrices',
      description: 'Determinants and matrix algebra',
      order: 1,
      created_at: '2026-11-03T00:00:00Z',
    },
  ],
  subchapters: [
    {
      id: 'sc-boat',
      chapter_id: 'ch-vec',
      slug: 'river-boat',
      name: 'River Boat',
      description: 'Crossing a river with current',
      order: 1,
      created_at: '2026-11-04T00:00:00Z',
    },
  ],
  questions: [
    {
      id: 'q-1',
      subchapter_id: 'sc-boat',
      short_id: 101,
      order: 1,
      difficulty: 'medium',
      question_text: 'Find the resultant velocity of the boat.',
      answer_text: '5 m/s',
      solution_text: 'Use the parallelogram law.',
      tags: ['vector', 'river-boat'],
      artboard_data: null,
      created_at: '2026-11-10T00:00:00Z',
    },
    {
      id: 'q-orphan',
      subchapter_id: 'sc-restricted',
      short_id: 102,
      order: 2,
      difficulty: 'easy',
      question_text: 'Hidden question without accessible subject.',
      answer_text: null,
      solution_text: null,
      tags: [],
      artboard_data: null,
      created_at: '2026-11-11T00:00:00Z',
    },
  ],
  theory: [{ id: 'th-1', subchapter_id: 'sc-boat' }],
  formulas: [{ id: 'fm-1', subchapter_id: 'sc-boat' }],
};

describe('Data Access Layer (createQBankQueries)', () => {
  it('returns all subjects ordered by order column', async () => {
    const queries = createQBankQueries(createMockSupabase(sampleTables));
    const subjects = await queries.getAllSubjects();
    expect(subjects).toHaveLength(2);
    expect(subjects.map((s) => s.slug)).toEqual([
      'hsc-math-first-paper',
      'hsc-physics-first-paper',
    ]);
  });

  it('calculates subject metadata including chapter counts and default access mode', async () => {
    const tables: TableMap = {
      ...sampleTables,
      subjects: sampleTables.subjects.map((s) =>
        s.id === 'sub-phys' ? { ...s, access_mode: undefined } : s
      ),
    };
    const queries = createQBankQueries(createMockSupabase(tables));
    const metas = await queries.getSubjectMetas();
    const mathMeta = metas.find((m) => m.slug === 'hsc-math-first-paper');
    const physMeta = metas.find((m) => m.slug === 'hsc-physics-first-paper');

    expect(mathMeta?.chapterCount).toBe(1);
    expect(mathMeta?.access_mode).toBe('public');
    expect(mathMeta?.icon).toBe('📐');
    expect(physMeta?.access_mode).toBe('restricted');
  });

  it('finds subject by slug and returns null when missing', async () => {
    const queries = createQBankQueries(createMockSupabase(sampleTables));
    const physics = await queries.getSubjectBySlug('hsc-physics-first-paper');
    expect(physics?.name).toBe('HSC Physics First Paper');

    const missing = await queries.getSubjectBySlug('non-existent-subject');
    expect(missing).toBeNull();
  });

  it('retrieves chapters with subchapter counts for a subject', async () => {
    const queries = createQBankQueries(createMockSupabase(sampleTables));
    const chapters = await queries.getChaptersForSubject('hsc-physics-first-paper');
    expect(chapters).toHaveLength(1);
    expect(chapters[0].name).toBe('Vector');
    expect(chapters[0].subchapterCount).toBe(1);
  });

  it('retrieves specific chapter by subject and chapter slug', async () => {
    const queries = createQBankQueries(createMockSupabase(sampleTables));
    const res = await queries.getChapterBySlug('hsc-physics-first-paper', 'vector');
    expect(res).not.toBeNull();
    expect(res?.subject.slug).toBe('hsc-physics-first-paper');
    expect(res?.chapter.name).toBe('Vector');
  });

  it('computes overall question bank statistics', async () => {
    const queries = createQBankQueries(createMockSupabase(sampleTables));
    const stats = await queries.getOverallStats();
    expect(stats).toEqual({
      totalSubjects: 2,
      totalChapters: 2,
      totalQuestions: 2,
    });
  });

  it('skips recent questions whose parent subject is inaccessible', async () => {
    const queries = createQBankQueries(createMockSupabase(sampleTables));
    const recent = await queries.getRecentQuestions(5);
    expect(recent).toHaveLength(1);
    expect(recent[0].short_id).toBe(101);
    expect(recent[0].subject_slug).toBe('hsc-physics-first-paper');
    expect(recent[0].chapter_slug).toBe('vector');
    expect(recent[0].subchapter_slug).toBe('river-boat');
  });
});
