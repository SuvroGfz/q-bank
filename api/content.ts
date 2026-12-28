import type { VercelRequest, VercelResponse } from '@vercel/node';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { contentCache } from './_lib/lruCache.js';

const supabaseUrl = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL || '';
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';

const ADMIN_EMAILS = [
  'gazisn870@gmail.com',
  'gfzs.mac.870.1@gmail.com',
  'gfzs.s23u.1@gmail.com',
];

function getSupabase() {
  if (!supabaseUrl || !supabaseServiceKey) {
    throw new Error('Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY');
  }
  return createClient(supabaseUrl, supabaseServiceKey);
}

interface VerifiedUser {
  ok: boolean;
  isAdmin: boolean;
  userId: string;
  email: string;
  status: number;
  error?: string;
}

interface AccessPolicy {
  subjects: Array<{ id: string; slug: string; access_mode: 'public' | 'restricted' }>;
  grants: Array<{ subject_id: string; user_id: string | null; user_email: string }>;
}

interface UserAccessScope {
  isAdmin: boolean;
  allowedIds: Set<string>;
  allowedSlugs: Set<string>;
}

async function verifyUser(req: VercelRequest): Promise<VerifiedUser> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return {
      ok: false,
      isAdmin: false,
      userId: '',
      email: '',
      status: 401,
      error: 'Missing Authorization Bearer token',
    };
  }
  const token = authHeader.slice(7);
  const supabase = getSupabase();

  const { data: { user }, error } = await supabase.auth.getUser(token);
  if (error || !user) {
    return {
      ok: false,
      isAdmin: false,
      userId: '',
      email: '',
      status: 401,
      error: 'Invalid or expired session',
    };
  }

  let isAdmin = !!user.email && ADMIN_EMAILS.includes(user.email);
  const { data: profile } = await supabase
    .from('profiles')
    .select('role, status')
    .eq('id', user.id)
    .single();

  if (profile?.role === 'admin') isAdmin = true;
  if (!isAdmin && profile?.status === 'disabled') {
    return {
      ok: false,
      isAdmin: false,
      userId: user.id,
      email: (user.email || '').toLowerCase(),
      status: 403,
      error: 'Account disabled',
    };
  }

  return {
    ok: true,
    isAdmin,
    userId: user.id,
    email: (user.email || '').trim().toLowerCase(),
    status: 200,
  };
}

const ACCESS_POLICY_TTL_MS = 10 * 1000; // 10s fallback TTL for volatile access grants
const DYNAMIC_TTL_MS = 5 * 60 * 1000; // 5 min fallback TTL for stats & recent pools
const CONTENT_TTL_MS = 30 * 60 * 1000; // 30 min for syllabus/topic payloads

interface CacheVersionState {
  content: number;
  access: number;
}

const globalVersions = globalThis as unknown as {
  __qbankCacheVersions?: CacheVersionState;
};

function getVersionState(): CacheVersionState {
  if (!globalVersions.__qbankCacheVersions) {
    globalVersions.__qbankCacheVersions = { content: 0, access: 0 };
  }
  return globalVersions.__qbankCacheVersions;
}

function evictAccessEntries(): number {
  let removed = 0;
  removed += contentCache.invalidatePrefix('access:');
  removed += contentCache.invalidatePrefix('stats:scope:');
  return removed;
}

function evictContentEntries(): number {
  const prefixes = [
    'subjects:',
    'subject:',
    'chapters:',
    'chapter:',
    'subchapters:',
    'topic:',
    'question:',
    'stats:',
    'recent:',
  ];
  let removed = 0;
  for (const prefix of prefixes) {
    removed += contentCache.invalidatePrefix(prefix);
  }
  return removed;
}

async function syncCacheWithDbVersion(supabase: SupabaseClient): Promise<void> {
  try {
    const { data, error } = await supabase
      .from('cache_invalidation')
      .select('scope, version');
    if (error || !data) return;

    const state = getVersionState();
    for (const row of data as Array<{ scope: string; version: number | string }>) {
      const next = Number(row.version) || 0;
      if (row.scope === 'access') {
        if (state.access !== 0 && next !== state.access) {
          evictAccessEntries();
        }
        state.access = next;
      } else if (row.scope === 'content') {
        if (state.content !== 0 && next !== state.content) {
          evictContentEntries();
        }
        state.content = next;
      }
    }
  } catch {
    // Gracefully fall back to TTL-based eviction if migration hasn't run yet
  }
}

async function cached<T>(
  key: string,
  loader: () => Promise<T>,
  options: { ttlMs?: number; bypass?: boolean } = {}
): Promise<{ data: T; hit: boolean }> {
  if (!options.bypass) {
    const hitValue = contentCache.get(key) as T | undefined;
    if (hitValue !== undefined) {
      return { data: hitValue, hit: true };
    }
  }
  const data = await loader();
  contentCache.set(key, data, options.ttlMs);
  return { data, hit: false };
}

async function getAccessPolicy(
  supabase: SupabaseClient,
  bypass = false
): Promise<AccessPolicy> {
  const { data } = await cached<AccessPolicy>(
    'access:policy',
    async () => {
      const [{ data: subjects, error: sErr }, { data: grants, error: gErr }] = await Promise.all([
        supabase.from('subjects').select('id, slug, access_mode'),
        supabase.from('subject_access').select('subject_id, user_id, user_email'),
      ]);
      if (sErr) throw sErr;

      const normalizedSubjects = (
        (subjects || []) as Array<{ id: string; slug: string; access_mode?: string }>
      ).map((s) => ({
        id: s.id,
        slug: s.slug,
        access_mode: (s.access_mode === 'public' ? 'public' : 'restricted') as
          | 'public'
          | 'restricted',
      }));

      // If subject_access table hasn't been created yet, keep fail-closed for restricted subjects
      const normalizedGrants = gErr
        ? []
        : (
            (grants || []) as Array<{
              subject_id: string;
              user_id: string | null;
              user_email: string;
            }>
          ).map((g) => ({
            subject_id: g.subject_id,
            user_id: g.user_id,
            user_email: (g.user_email || '').trim().toLowerCase(),
          }));

      return { subjects: normalizedSubjects, grants: normalizedGrants };
    },
    { ttlMs: ACCESS_POLICY_TTL_MS, bypass }
  );
  return data;
}

async function getUserAccessScope(
  supabase: SupabaseClient,
  auth: VerifiedUser,
  bypass = false
): Promise<UserAccessScope> {
  if (auth.isAdmin) {
    return { isAdmin: true, allowedIds: new Set(), allowedSlugs: new Set() };
  }

  const policy = await getAccessPolicy(supabase, bypass);
  const grantedSubjectIds = new Set<string>();
  for (const grant of policy.grants) {
    if (
      (grant.user_id && grant.user_id === auth.userId) ||
      (auth.email && grant.user_email === auth.email)
    ) {
      grantedSubjectIds.add(grant.subject_id);
    }
  }

  const allowedIds = new Set<string>();
  const allowedSlugs = new Set<string>();
  for (const s of policy.subjects) {
    if (s.access_mode === 'public' || grantedSubjectIds.has(s.id)) {
      allowedIds.add(s.id);
      allowedSlugs.add(s.slug);
    }
  }

  return { isAdmin: false, allowedIds, allowedSlugs };
}

function canAccessSlug(scope: UserAccessScope, subjectSlug: string): boolean {
  return scope.isAdmin || scope.allowedSlugs.has(subjectSlug);
}

function canAccessId(scope: UserAccessScope, subjectId: string): boolean {
  return scope.isAdmin || scope.allowedIds.has(subjectId);
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-QBank-Refresh');
  res.setHeader('Cache-Control', 'private, no-store');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  try {
    const auth = await verifyUser(req);
    if (!auth.ok) {
      return res.status(auth.status).json({ error: auth.error });
    }

    const action = String(req.query.action || '');

    // POST /api/content?action=invalidate — targeted or full cache eviction after admin edits
    if (req.method === 'POST') {
      if (action !== 'invalidate') {
        return res.status(400).json({ error: 'Unknown POST action' });
      }
      if (!auth.isAdmin) {
        return res.status(403).json({ error: 'Admin access required' });
      }
      const prefix = typeof req.body?.prefix === 'string' ? req.body.prefix : '';
      const scope = typeof req.body?.scope === 'string' ? req.body.scope : '';
      if (prefix) {
        const removed = contentCache.invalidatePrefix(prefix);
        return res.status(200).json({ ok: true, removed, stats: contentCache.getStats() });
      }
      if (scope === 'access') {
        const removed = evictAccessEntries();
        return res.status(200).json({ ok: true, scope, removed, stats: contentCache.getStats() });
      }
      if (scope === 'content') {
        const removed = evictContentEntries();
        return res.status(200).json({ ok: true, scope, removed, stats: contentCache.getStats() });
      }
      contentCache.clear();
      return res.status(200).json({ ok: true, cleared: true, stats: contentCache.getStats() });
    }

    if (req.method !== 'GET') {
      return res.status(405).json({ error: 'Method not allowed' });
    }

    const supabase = getSupabase();
    const forceRefresh =
      req.query.refresh === '1' ||
      req.query.refresh === 'true' ||
      req.headers['x-qbank-refresh'] === '1';

    await syncCacheWithDbVersion(supabase);
    const scope = await getUserAccessScope(supabase, auth, forceRefresh);
    const contentCacheOpts = { ttlMs: CONTENT_TTL_MS, bypass: forceRefresh };
    const dynamicCacheOpts = { ttlMs: DYNAMIC_TTL_MS, bypass: forceRefresh };
    let result: { data: unknown; hit: boolean };

    switch (action) {
      case 'cache-stats': {
        if (!auth.isAdmin) return res.status(403).json({ error: 'Admin access required' });
        return res.status(200).json(contentCache.getStats());
      }

      case 'subjects': {
        const raw = await cached('subjects:all', async () => {
          const { data, error } = await supabase.from('subjects').select('*').order('order');
          if (error) throw error;
          return (data || []) as Array<{ id: string } & Record<string, unknown>>;
        }, dynamicCacheOpts);
        result = {
          data: scope.isAdmin ? raw.data : raw.data.filter((s) => canAccessId(scope, s.id)),
          hit: raw.hit,
        };
        break;
      }

      case 'subject': {
        const slug = String(req.query.slug || '');
        if (!slug) return res.status(400).json({ error: 'Missing slug' });
        if (!canAccessSlug(scope, slug)) {
          return res.status(403).json({ error: 'You do not have access to this subject' });
        }
        result = await cached(`subject:${slug}`, async () => {
          const { data, error } = await supabase
            .from('subjects')
            .select('*')
            .eq('slug', slug)
            .single();
          if (error && error.code !== 'PGRST116') throw error;
          return data ?? null;
        }, contentCacheOpts);
        break;
      }

      case 'subject-metas': {
        const raw = await cached('subjects:metas', async () => {
          const { data: subjects, error } = await supabase
            .from('subjects')
            .select('*')
            .order('order');
          if (error) throw error;
          const metas = await Promise.all(
            (subjects || []).map(async (subject) => {
              const { count: chapterCount } = await supabase
                .from('chapters')
                .select('*', { count: 'exact', head: true })
                .eq('subject_id', subject.id);
              return {
                id: subject.id,
                slug: subject.slug,
                name: subject.name,
                description: subject.description || '',
                icon: subject.icon || '📚',
                chapterCount: chapterCount || 0,
                access_mode: (subject.access_mode === 'public' ? 'public' : 'restricted') as
                  | 'public'
                  | 'restricted',
              };
            })
          );
          return metas;
        }, dynamicCacheOpts);
        result = {
          data: scope.isAdmin ? raw.data : raw.data.filter((s) => canAccessId(scope, s.id)),
          hit: raw.hit,
        };
        break;
      }

      case 'chapters': {
        const subjectSlug = String(req.query.subjectSlug || '');
        if (!subjectSlug) return res.status(400).json({ error: 'Missing subjectSlug' });
        if (!canAccessSlug(scope, subjectSlug)) {
          return res.status(403).json({ error: 'You do not have access to this subject' });
        }
        result = await cached(`chapters:${subjectSlug}`, async () => {
          const { data: subject } = await supabase
            .from('subjects')
            .select('*')
            .eq('slug', subjectSlug)
            .single();
          if (!subject) return [];

          const { data: chapters, error } = await supabase
            .from('chapters')
            .select('*')
            .eq('subject_id', subject.id)
            .order('order');
          if (error) throw error;

          return Promise.all(
            (chapters || []).map(async (ch) => {
              const { count: subchapterCount } = await supabase
                .from('subchapters')
                .select('*', { count: 'exact', head: true })
                .eq('chapter_id', ch.id);
              return {
                id: ch.id,
                slug: ch.slug,
                subjectSlug: subject.slug,
                name: ch.name,
                description: ch.description || '',
                subchapterCount: subchapterCount || 0,
              };
            })
          );
        }, contentCacheOpts);
        break;
      }

      case 'chapter': {
        const subjectSlug = String(req.query.subjectSlug || '');
        const chapterSlug = String(req.query.chapterSlug || '');
        if (!subjectSlug || !chapterSlug) {
          return res.status(400).json({ error: 'Missing subjectSlug or chapterSlug' });
        }
        if (!canAccessSlug(scope, subjectSlug)) {
          return res.status(403).json({ error: 'You do not have access to this subject' });
        }
        result = await cached(`chapter:${subjectSlug}/${chapterSlug}`, async () => {
          const { data: subject } = await supabase
            .from('subjects')
            .select('*')
            .eq('slug', subjectSlug)
            .single();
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
        }, contentCacheOpts);
        break;
      }

      case 'subchapters': {
        const subjectSlug = String(req.query.subjectSlug || '');
        const chapterSlug = String(req.query.chapterSlug || '');
        if (!subjectSlug || !chapterSlug) {
          return res.status(400).json({ error: 'Missing subjectSlug or chapterSlug' });
        }
        if (!canAccessSlug(scope, subjectSlug)) {
          return res.status(403).json({ error: 'You do not have access to this subject' });
        }
        result = await cached(`subchapters:${subjectSlug}/${chapterSlug}`, async () => {
          const { data: subject } = await supabase
            .from('subjects')
            .select('*')
            .eq('slug', subjectSlug)
            .single();
          if (!subject) return [];
          const { data: chapter } = await supabase
            .from('chapters')
            .select('*')
            .eq('subject_id', subject.id)
            .eq('slug', chapterSlug)
            .single();
          if (!chapter) return [];

          const { data: subchapters, error } = await supabase
            .from('subchapters')
            .select('*')
            .eq('chapter_id', chapter.id)
            .order('order');
          if (error) throw error;

          return Promise.all(
            (subchapters || []).map(async (sc) => {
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
              return {
                id: sc.id,
                slug: sc.slug,
                chapterSlug: chapter.slug,
                subjectSlug: subject.slug,
                name: sc.name,
                description: sc.description || '',
                questionCount: questionCount || 0,
                hasTheory: (theoryCount || 0) > 0,
                formulaCount: formulaCount || 0,
              };
            })
          );
        }, contentCacheOpts);
        break;
      }

      // Topic-by-topic caching (theory, formulas, questions)
      case 'subchapter-detail': {
        const subjectSlug = String(req.query.subjectSlug || '');
        const chapterSlug = String(req.query.chapterSlug || '');
        const subchapterSlug = String(req.query.subchapterSlug || '');
        if (!subjectSlug || !chapterSlug || !subchapterSlug) {
          return res.status(400).json({ error: 'Missing slug parameters' });
        }
        if (!canAccessSlug(scope, subjectSlug)) {
          return res.status(403).json({ error: 'You do not have access to this subject' });
        }
        result = await cached(
          `topic:${subjectSlug}/${chapterSlug}/${subchapterSlug}`,
          async () => {
            const { data: subject } = await supabase
              .from('subjects')
              .select('*')
              .eq('slug', subjectSlug)
              .single();
            if (!subject) return null;
            const { data: chapter } = await supabase
              .from('chapters')
              .select('*')
              .eq('subject_id', subject.id)
              .eq('slug', chapterSlug)
              .single();
            if (!chapter) return null;
            const { data: subchapter, error: scError } = await supabase
              .from('subchapters')
              .select('*')
              .eq('chapter_id', chapter.id)
              .eq('slug', subchapterSlug)
              .single();
            if (scError && scError.code !== 'PGRST116') throw scError;
            if (!subchapter) return null;

            const [theoryRes, formulasRes, questionsRes] = await Promise.all([
              supabase.from('theory').select('*').eq('subchapter_id', subchapter.id).single(),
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
              theory: theoryRes.data,
              formulas: formulasRes.data || [],
              questions: questionsRes.data || [],
              chapterSlug: chapter.slug,
              chapterName: chapter.name,
              subjectSlug: subject.slug,
              subjectName: subject.name,
            };
          },
          contentCacheOpts
        );
        break;
      }

      case 'question': {
        const shortId = Number(req.query.shortId);
        if (!shortId) return res.status(400).json({ error: 'Missing shortId' });
        const raw = await cached<{
          question: Record<string, unknown>;
          subchapterSlug: string;
          chapterSlug: string;
          subjectSlug: string;
        } | null>(`question:short:${shortId}`, async () => {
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

          const chapter = (subchapter as Record<string, unknown>).chapters as {
            slug: string;
            subject_id: string;
          };
          const { data: subject } = await supabase
            .from('subjects')
            .select('slug')
            .eq('id', chapter.subject_id)
            .single();
          if (!subject) return null;

          return {
            question,
            subchapterSlug: subchapter.slug,
            chapterSlug: chapter.slug,
            subjectSlug: subject.slug,
          };
        }, contentCacheOpts);
        if (raw.data && !canAccessSlug(scope, raw.data.subjectSlug)) {
          return res.status(403).json({ error: 'You do not have access to this subject' });
        }
        result = raw;
        break;
      }

      case 'stats': {
        if (scope.isAdmin) {
          result = await cached('stats:overall', async () => {
            const [sRes, cRes, qRes] = await Promise.all([
              supabase.from('subjects').select('*', { count: 'exact', head: true }),
              supabase.from('chapters').select('*', { count: 'exact', head: true }),
              supabase.from('questions').select('*', { count: 'exact', head: true }),
            ]);
            return {
              totalSubjects: sRes.count || 0,
              totalChapters: cRes.count || 0,
              totalQuestions: qRes.count || 0,
            };
          }, dynamicCacheOpts);
        } else {
          const allowedArray = Array.from(scope.allowedIds);
          if (allowedArray.length === 0) {
            result = {
              data: { totalSubjects: 0, totalChapters: 0, totalQuestions: 0 },
              hit: !forceRefresh,
            };
          } else {
            const cacheKey = `stats:scope:${allowedArray.sort().join(',')}`;
            result = await cached(cacheKey, async () => {
              const { data: chRows } = await supabase
                .from('chapters')
                .select('id')
                .in('subject_id', allowedArray);
              const chIds = (chRows || []).map((c) => c.id);
              let totalQuestions = 0;
              if (chIds.length > 0) {
                const { data: scRows } = await supabase
                  .from('subchapters')
                  .select('id')
                  .in('chapter_id', chIds);
                const scIds = (scRows || []).map((sc) => sc.id);
                if (scIds.length > 0) {
                  const { count } = await supabase
                    .from('questions')
                    .select('*', { count: 'exact', head: true })
                    .in('subchapter_id', scIds);
                  totalQuestions = count || 0;
                }
              }
              return {
                totalSubjects: allowedArray.length,
                totalChapters: chIds.length,
                totalQuestions,
              };
            }, dynamicCacheOpts);
          }
        }
        break;
      }

      case 'recent-subjects': {
        const limit = Math.min(20, Math.max(1, Number(req.query.limit) || 4));
        const raw = await cached('subjects:recent:pool', async () => {
          const { data, error } = await supabase
            .from('subjects')
            .select('*')
            .order('created_at', { ascending: false })
            .limit(40);
          if (error) throw error;
          return (data || []) as Array<{ id: string } & Record<string, unknown>>;
        }, dynamicCacheOpts);
        const filtered = scope.isAdmin
          ? raw.data
          : raw.data.filter((s) => canAccessId(scope, s.id));
        result = { data: filtered.slice(0, limit), hit: raw.hit };
        break;
      }

      case 'recent-questions': {
        const limit = Math.min(20, Math.max(1, Number(req.query.limit) || 5));
        const raw = await cached('recent:questions:pool', async () => {
          const { data, error } = await supabase
            .from('questions')
            .select('*')
            .order('created_at', { ascending: false })
            .limit(50);
          if (error) throw error;
          if (!data || data.length === 0) return [];

          const enriched = await Promise.all(
            data.map(async (q) => {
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
              return {
                ...q,
                subchapter_name: sc?.name || '',
                subchapter_slug: sc?.slug || '',
                chapter_name: chapterName,
                chapter_slug: chapterSlug,
                subject_name: subjectName,
                subject_slug: subjectSlug,
              };
            })
          );
          return enriched.filter((q) => !!q.subject_slug);
        }, dynamicCacheOpts);
        const filtered = scope.isAdmin
          ? raw.data
          : raw.data.filter((q) => canAccessSlug(scope, q.subject_slug));
        result = { data: filtered.slice(0, limit), hit: raw.hit };
        break;
      }

      default:
        return res.status(400).json({ error: `Unknown action: ${action}` });
    }

    res.setHeader('X-Cache', result.hit ? 'HIT' : 'MISS');
    return res.status(200).json(result.data);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Internal server error';
    return res.status(500).json({ error: message });
  }
}
