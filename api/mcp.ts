import type { VercelRequest, VercelResponse } from '@vercel/node';
import { createClient } from '@supabase/supabase-js';
import { createHash } from 'crypto';
import { contentCache } from './_lib/lruCache.js';

// ---- Supabase admin client (uses service role key to bypass RLS) ----
const supabaseUrl = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL || '';
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';

function getSupabase() {
  if (!supabaseUrl || !supabaseServiceKey) {
    throw new Error('Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY');
  }
  return createClient(supabaseUrl, supabaseServiceKey);
}

// ---- API Key auth ----
function hashKey(key: string): string {
  return createHash('sha256').update(key).digest('hex');
}

interface ApiKeyRecord {
  id: string;
  user_id: string;
  permissions: string[];
  is_active: boolean;
}

async function validateApiKey(
  apiKey: string
): Promise<{ valid: boolean; permissions: string[]; error?: string }> {
  try {
    const supabase = getSupabase();
    const hash = hashKey(apiKey);

    const { data: match, error } = await supabase
      .from('api_keys')
      .select('id, user_id, permissions, is_active')
      .eq('key_hash', hash)
      .eq('is_active', true)
      .single();

    if (error || !match) {
      return { valid: false, permissions: [], error: 'Invalid or revoked API key' };
    }

    const record = match as ApiKeyRecord;

    // Update last_used_at (fire and forget)
    supabase
      .from('api_keys')
      .update({ last_used_at: new Date().toISOString() })
      .eq('id', record.id)
      .then(() => {});

    return { valid: true, permissions: record.permissions };
  } catch (err) {
    return { valid: false, permissions: [], error: 'Authentication error' };
  }
}

// ---- MCP Tool definitions ----
interface McpTool {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
  requiresWrite?: boolean;
}

const MCP_TOOLS: McpTool[] = [
  // READ tools
  {
    name: 'list_subjects',
    description: 'List all subjects with their chapter and question counts',
    inputSchema: { type: 'object', properties: {}, required: [] },
  },
  {
    name: 'get_subject',
    description: 'Get a subject by its slug',
    inputSchema: {
      type: 'object',
      properties: { slug: { type: 'string', description: 'Subject slug (e.g. "mathematics")' } },
      required: ['slug'],
    },
  },
  {
    name: 'list_chapters',
    description: 'List all chapters for a given subject',
    inputSchema: {
      type: 'object',
      properties: { subject_slug: { type: 'string', description: 'Subject slug' } },
      required: ['subject_slug'],
    },
  },
  {
    name: 'get_chapter',
    description: 'Get a chapter by subject slug and chapter slug',
    inputSchema: {
      type: 'object',
      properties: {
        subject_slug: { type: 'string' },
        chapter_slug: { type: 'string' },
      },
      required: ['subject_slug', 'chapter_slug'],
    },
  },
  {
    name: 'list_subchapters',
    description: 'List all subchapters (topics) for a given chapter',
    inputSchema: {
      type: 'object',
      properties: {
        subject_slug: { type: 'string' },
        chapter_slug: { type: 'string' },
      },
      required: ['subject_slug', 'chapter_slug'],
    },
  },
  {
    name: 'get_subchapter_detail',
    description: 'Get full subchapter detail including theory, formulas, and questions',
    inputSchema: {
      type: 'object',
      properties: {
        subject_slug: { type: 'string' },
        chapter_slug: { type: 'string' },
        subchapter_slug: { type: 'string' },
      },
      required: ['subject_slug', 'chapter_slug', 'subchapter_slug'],
    },
  },
  {
    name: 'get_stats',
    description: 'Get overall statistics: total subjects, chapters, and questions',
    inputSchema: { type: 'object', properties: {}, required: [] },
  },
  {
    name: 'search_content',
    description: 'Search questions, theory, and formulas by keyword',
    inputSchema: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'Search keyword' },
        type: { type: 'string', enum: ['questions', 'theory', 'formulas', 'all'], description: 'Content type to search (default: all)' },
      },
      required: ['query'],
    },
  },

  // WRITE tools
  {
    name: 'create_subject',
    description: 'Create a new subject',
    inputSchema: {
      type: 'object',
      properties: {
        name: { type: 'string', description: 'Subject name' },
        slug: { type: 'string', description: 'URL-safe slug (auto-generated from name if omitted)' },
        description: { type: 'string', description: 'Short description' },
        icon: { type: 'string', description: 'Emoji icon (default: 📚)' },
        order: { type: 'number', description: 'Display order (default: 0)' },
      },
      required: ['name'],
    },
    requiresWrite: true,
  },
  {
    name: 'update_subject',
    description: 'Update an existing subject',
    inputSchema: {
      type: 'object',
      properties: {
        id: { type: 'string', description: 'Subject UUID' },
        name: { type: 'string' },
        slug: { type: 'string' },
        description: { type: 'string' },
        icon: { type: 'string' },
        order: { type: 'number' },
      },
      required: ['id'],
    },
    requiresWrite: true,
  },
  {
    name: 'delete_subject',
    description: 'Delete a subject and all its nested content (chapters, subchapters, questions, etc.)',
    inputSchema: {
      type: 'object',
      properties: { id: { type: 'string', description: 'Subject UUID' } },
      required: ['id'],
    },
    requiresWrite: true,
  },
  {
    name: 'create_chapter',
    description: 'Create a new chapter under a subject',
    inputSchema: {
      type: 'object',
      properties: {
        subject_id: { type: 'string', description: 'Parent subject UUID' },
        name: { type: 'string' },
        slug: { type: 'string', description: 'URL-safe slug (auto-generated if omitted)' },
        description: { type: 'string' },
        order: { type: 'number', description: 'Display order (default: 0)' },
      },
      required: ['subject_id', 'name'],
    },
    requiresWrite: true,
  },
  {
    name: 'update_chapter',
    description: 'Update an existing chapter',
    inputSchema: {
      type: 'object',
      properties: {
        id: { type: 'string', description: 'Chapter UUID' },
        name: { type: 'string' },
        slug: { type: 'string' },
        description: { type: 'string' },
        order: { type: 'number' },
      },
      required: ['id'],
    },
    requiresWrite: true,
  },
  {
    name: 'delete_chapter',
    description: 'Delete a chapter and all its nested content',
    inputSchema: {
      type: 'object',
      properties: { id: { type: 'string', description: 'Chapter UUID' } },
      required: ['id'],
    },
    requiresWrite: true,
  },
  {
    name: 'create_subchapter',
    description: 'Create a new subchapter (topic) under a chapter',
    inputSchema: {
      type: 'object',
      properties: {
        chapter_id: { type: 'string', description: 'Parent chapter UUID' },
        name: { type: 'string' },
        slug: { type: 'string', description: 'URL-safe slug (auto-generated if omitted)' },
        description: { type: 'string' },
        order: { type: 'number', description: 'Display order (default: 0)' },
      },
      required: ['chapter_id', 'name'],
    },
    requiresWrite: true,
  },
  {
    name: 'update_subchapter',
    description: 'Update an existing subchapter',
    inputSchema: {
      type: 'object',
      properties: {
        id: { type: 'string', description: 'Subchapter UUID' },
        name: { type: 'string' },
        slug: { type: 'string' },
        description: { type: 'string' },
        order: { type: 'number' },
      },
      required: ['id'],
    },
    requiresWrite: true,
  },
  {
    name: 'delete_subchapter',
    description: 'Delete a subchapter and all its content (theory, formulas, questions)',
    inputSchema: {
      type: 'object',
      properties: { id: { type: 'string', description: 'Subchapter UUID' } },
      required: ['id'],
    },
    requiresWrite: true,
  },
  {
    name: 'create_question',
    description: 'Create a new question under a subchapter. Supports Markdown and LaTeX (use $...$ for inline math, $$...$$ for display math).',
    inputSchema: {
      type: 'object',
      properties: {
        subchapter_id: { type: 'string', description: 'Parent subchapter UUID' },
        question_text: { type: 'string', description: 'Question text (Markdown + LaTeX)' },
        answer_text: { type: 'string', description: 'Short answer' },
        solution_text: { type: 'string', description: 'Step-by-step solution (Markdown + LaTeX)' },
        difficulty: { type: 'string', enum: ['easy', 'medium', 'hard'], description: 'Difficulty level (default: medium)' },
        tags: { type: 'array', items: { type: 'string' }, description: 'Tags for categorization' },
        order: { type: 'number', description: 'Display order (default: 1)' },
      },
      required: ['subchapter_id', 'question_text'],
    },
    requiresWrite: true,
  },
  {
    name: 'update_question',
    description: 'Update an existing question',
    inputSchema: {
      type: 'object',
      properties: {
        id: { type: 'string', description: 'Question UUID' },
        question_text: { type: 'string' },
        answer_text: { type: 'string' },
        solution_text: { type: 'string' },
        difficulty: { type: 'string', enum: ['easy', 'medium', 'hard'] },
        tags: { type: 'array', items: { type: 'string' } },
        order: { type: 'number' },
      },
      required: ['id'],
    },
    requiresWrite: true,
  },
  {
    name: 'delete_question',
    description: 'Delete a question',
    inputSchema: {
      type: 'object',
      properties: { id: { type: 'string', description: 'Question UUID' } },
      required: ['id'],
    },
    requiresWrite: true,
  },
  {
    name: 'create_formula',
    description: 'Create a new formula under a subchapter',
    inputSchema: {
      type: 'object',
      properties: {
        subchapter_id: { type: 'string', description: 'Parent subchapter UUID' },
        name: { type: 'string', description: 'Formula name (e.g. "Quadratic Formula")' },
        latex: { type: 'string', description: 'LaTeX expression (e.g. "x = \\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}")' },
        description: { type: 'string', description: 'Description of the formula' },
        order: { type: 'number', description: 'Display order (default: 0)' },
      },
      required: ['subchapter_id', 'name', 'latex'],
    },
    requiresWrite: true,
  },
  {
    name: 'update_formula',
    description: 'Update an existing formula',
    inputSchema: {
      type: 'object',
      properties: {
        id: { type: 'string', description: 'Formula UUID' },
        name: { type: 'string' },
        latex: { type: 'string' },
        description: { type: 'string' },
        order: { type: 'number' },
      },
      required: ['id'],
    },
    requiresWrite: true,
  },
  {
    name: 'delete_formula',
    description: 'Delete a formula',
    inputSchema: {
      type: 'object',
      properties: { id: { type: 'string', description: 'Formula UUID' } },
      required: ['id'],
    },
    requiresWrite: true,
  },
  {
    name: 'save_theory',
    description: 'Create or update theory content for a subchapter. Supports full Markdown with LaTeX.',
    inputSchema: {
      type: 'object',
      properties: {
        subchapter_id: { type: 'string', description: 'Subchapter UUID' },
        content: { type: 'string', description: 'Theory content (Markdown + LaTeX)' },
      },
      required: ['subchapter_id', 'content'],
    },
    requiresWrite: true,
  },
  {
    name: 'delete_theory',
    description: 'Delete theory content for a subchapter',
    inputSchema: {
      type: 'object',
      properties: { subchapter_id: { type: 'string', description: 'Subchapter UUID' } },
      required: ['subchapter_id'],
    },
    requiresWrite: true,
  },
  {
    name: 'bulk_create_questions',
    description: 'Create multiple questions at once under a subchapter',
    inputSchema: {
      type: 'object',
      properties: {
        subchapter_id: { type: 'string', description: 'Parent subchapter UUID' },
        questions: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              question_text: { type: 'string' },
              answer_text: { type: 'string' },
              solution_text: { type: 'string' },
              difficulty: { type: 'string', enum: ['easy', 'medium', 'hard'] },
              tags: { type: 'array', items: { type: 'string' } },
              order: { type: 'number' },
            },
            required: ['question_text'],
          },
          description: 'Array of questions to create',
        },
      },
      required: ['subchapter_id', 'questions'],
    },
    requiresWrite: true,
  },
  // ---- Artboard tools ----
  {
    name: 'set_artboard',
    description: 'Attach an Excalidraw artboard diagram to a question. Provide Excalidraw elements (shapes, arrows, text, etc.) as JSON. Overwrites any existing artboard.',
    inputSchema: {
      type: 'object',
      properties: {
        question_id: { type: 'string', description: 'Question UUID to attach the artboard to' },
        elements: {
          type: 'array',
          items: { type: 'object' },
          description: 'Array of Excalidraw elements (rectangle, ellipse, arrow, text, line, diamond, freedraw). Each needs at least: type, x, y. Text elements need: type:"text", x, y, text. Arrows need: type:"arrow", x, y, width, height.',
        },
        appState: {
          type: 'object',
          description: 'Optional Excalidraw app state (e.g. viewBackgroundColor). Defaults to transparent.',
        },
      },
      required: ['question_id', 'elements'],
    },
    requiresWrite: true,
  },
  {
    name: 'get_artboard',
    description: 'Get the artboard data for a question (returns null if none attached)',
    inputSchema: {
      type: 'object',
      properties: {
        question_id: { type: 'string', description: 'Question UUID' },
      },
      required: ['question_id'],
    },
  },
  {
    name: 'remove_artboard',
    description: 'Remove the artboard from a question',
    inputSchema: {
      type: 'object',
      properties: {
        question_id: { type: 'string', description: 'Question UUID' },
      },
      required: ['question_id'],
    },
    requiresWrite: true,
  },
  {
    name: 'set_solution_artboard',
    description: 'Attach an Excalidraw artboard diagram to a question\'s step-by-step Solution section. Overwrites any existing solution artboard.',
    inputSchema: {
      type: 'object',
      properties: {
        question_id: { type: 'string', description: 'Question UUID whose solution gets the diagram' },
        elements: {
          type: 'array',
          items: { type: 'object' },
          description: 'Array of Excalidraw elements (rectangle, ellipse, arrow, text, line, diamond, freedraw).',
        },
        appState: {
          type: 'object',
          description: 'Optional Excalidraw app state (e.g. viewBackgroundColor). Defaults to transparent.',
        },
      },
      required: ['question_id', 'elements'],
    },
    requiresWrite: true,
  },
  {
    name: 'get_solution_artboard',
    description: 'Get the solution artboard data attached to a question (returns null if none attached)',
    inputSchema: {
      type: 'object',
      properties: {
        question_id: { type: 'string', description: 'Question UUID' },
      },
      required: ['question_id'],
    },
  },
  {
    name: 'remove_solution_artboard',
    description: 'Remove the solution artboard from a question',
    inputSchema: {
      type: 'object',
      properties: {
        question_id: { type: 'string', description: 'Question UUID' },
      },
      required: ['question_id'],
    },
    requiresWrite: true,
  },
  {
    name: 'set_theory_artboard',
    description: 'Attach an Excalidraw artboard diagram to a subchapter\'s Theory & Concepts section. Overwrites any existing theory artboard.',
    inputSchema: {
      type: 'object',
      properties: {
        subchapter_id: { type: 'string', description: 'Subchapter UUID whose theory gets the diagram' },
        elements: {
          type: 'array',
          items: { type: 'object' },
          description: 'Array of Excalidraw elements (rectangle, ellipse, arrow, text, line, diamond, freedraw).',
        },
        appState: {
          type: 'object',
          description: 'Optional Excalidraw app state (e.g. viewBackgroundColor). Defaults to transparent.',
        },
      },
      required: ['subchapter_id', 'elements'],
    },
    requiresWrite: true,
  },
  {
    name: 'get_theory_artboard',
    description: 'Get the artboard data attached to a subchapter\'s theory (returns null if none attached)',
    inputSchema: {
      type: 'object',
      properties: {
        subchapter_id: { type: 'string', description: 'Subchapter UUID' },
      },
      required: ['subchapter_id'],
    },
  },
  {
    name: 'remove_theory_artboard',
    description: 'Remove the artboard from a subchapter\'s theory',
    inputSchema: {
      type: 'object',
      properties: {
        subchapter_id: { type: 'string', description: 'Subchapter UUID' },
      },
      required: ['subchapter_id'],
    },
    requiresWrite: true,
  },
  // ---- Subject Access Control tools ----
  {
    name: 'list_subject_access',
    description: 'List access mode (public/restricted) and granted student emails for a subject',
    inputSchema: {
      type: 'object',
      properties: {
        subject_id: { type: 'string', description: 'Subject UUID' },
      },
      required: ['subject_id'],
    },
  },
  {
    name: 'set_subject_access_mode',
    description: 'Set a subject access mode to "public" (all active users) or "restricted" (only explicitly granted students + admins)',
    inputSchema: {
      type: 'object',
      properties: {
        subject_id: { type: 'string', description: 'Subject UUID' },
        access_mode: { type: 'string', enum: ['public', 'restricted'] },
      },
      required: ['subject_id', 'access_mode'],
    },
    requiresWrite: true,
  },
  {
    name: 'grant_subject_access',
    description: 'Grant one or more student emails access to a restricted subject',
    inputSchema: {
      type: 'object',
      properties: {
        subject_id: { type: 'string', description: 'Subject UUID' },
        emails: { type: 'array', items: { type: 'string' }, description: 'Student email addresses' },
      },
      required: ['subject_id', 'emails'],
    },
    requiresWrite: true,
  },
  {
    name: 'revoke_subject_access',
    description: 'Revoke a student email\'s access to a subject',
    inputSchema: {
      type: 'object',
      properties: {
        subject_id: { type: 'string', description: 'Subject UUID' },
        email: { type: 'string', description: 'Student email address' },
      },
      required: ['subject_id', 'email'],
    },
    requiresWrite: true,
  },
];

// ---- Tool execution ----

function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .trim();
}

async function executeTool(
  toolName: string,
  args: Record<string, unknown>,
  permissions: string[]
): Promise<{ content: Array<{ type: string; text: string }>; isError?: boolean }> {
  const tool = MCP_TOOLS.find((t) => t.name === toolName);
  if (!tool) {
    return { content: [{ type: 'text', text: `Unknown tool: ${toolName}` }], isError: true };
  }

  if (tool.requiresWrite && !permissions.includes('write')) {
    return {
      content: [{ type: 'text', text: 'Permission denied: this API key does not have write access' }],
      isError: true,
    };
  }

  const supabase = getSupabase();

  try {
    switch (toolName) {
      // ---- READ tools ----
      case 'list_subjects': {
        const { data, error } = await supabase.from('subjects').select('*').order('order');
        if (error) throw error;

        // Enrich with counts
        const enriched = [];
        for (const s of data || []) {
          const { count: chapterCount } = await supabase
            .from('chapters').select('*', { count: 'exact', head: true }).eq('subject_id', s.id);
          const { data: chapters } = await supabase.from('chapters').select('id').eq('subject_id', s.id);
          let questionCount = 0;
          if (chapters && chapters.length > 0) {
            const { data: scs } = await supabase.from('subchapters').select('id').in('chapter_id', chapters.map(c => c.id));
            if (scs && scs.length > 0) {
              const { count } = await supabase.from('questions').select('*', { count: 'exact', head: true }).in('subchapter_id', scs.map(s => s.id));
              questionCount = count || 0;
            }
          }
          enriched.push({ ...s, chapterCount: chapterCount || 0, questionCount });
        }
        return { content: [{ type: 'text', text: JSON.stringify(enriched, null, 2) }] };
      }

      case 'get_subject': {
        const { data, error } = await supabase.from('subjects').select('*').eq('slug', args.slug as string).single();
        if (error) throw error;
        return { content: [{ type: 'text', text: JSON.stringify(data, null, 2) }] };
      }

      case 'list_chapters': {
        const { data: subject } = await supabase.from('subjects').select('id').eq('slug', args.subject_slug as string).single();
        if (!subject) return { content: [{ type: 'text', text: 'Subject not found' }], isError: true };

        const { data, error } = await supabase.from('chapters').select('*').eq('subject_id', subject.id).order('order');
        if (error) throw error;
        return { content: [{ type: 'text', text: JSON.stringify(data, null, 2) }] };
      }

      case 'get_chapter': {
        const { data: subject } = await supabase.from('subjects').select('id').eq('slug', args.subject_slug as string).single();
        if (!subject) return { content: [{ type: 'text', text: 'Subject not found' }], isError: true };

        const { data, error } = await supabase.from('chapters').select('*').eq('subject_id', subject.id).eq('slug', args.chapter_slug as string).single();
        if (error) throw error;
        return { content: [{ type: 'text', text: JSON.stringify(data, null, 2) }] };
      }

      case 'list_subchapters': {
        const { data: subject } = await supabase.from('subjects').select('id').eq('slug', args.subject_slug as string).single();
        if (!subject) return { content: [{ type: 'text', text: 'Subject not found' }], isError: true };

        const { data: chapter } = await supabase.from('chapters').select('id').eq('subject_id', subject.id).eq('slug', args.chapter_slug as string).single();
        if (!chapter) return { content: [{ type: 'text', text: 'Chapter not found' }], isError: true };

        const { data, error } = await supabase.from('subchapters').select('*').eq('chapter_id', chapter.id).order('order');
        if (error) throw error;
        return { content: [{ type: 'text', text: JSON.stringify(data, null, 2) }] };
      }

      case 'get_subchapter_detail': {
        const { data: subject } = await supabase.from('subjects').select('*').eq('slug', args.subject_slug as string).single();
        if (!subject) return { content: [{ type: 'text', text: 'Subject not found' }], isError: true };

        const { data: chapter } = await supabase.from('chapters').select('*').eq('subject_id', subject.id).eq('slug', args.chapter_slug as string).single();
        if (!chapter) return { content: [{ type: 'text', text: 'Chapter not found' }], isError: true };

        const { data: subchapter } = await supabase.from('subchapters').select('*').eq('chapter_id', chapter.id).eq('slug', args.subchapter_slug as string).single();
        if (!subchapter) return { content: [{ type: 'text', text: 'Subchapter not found' }], isError: true };

        const [theoryRes, formulasRes, questionsRes] = await Promise.all([
          supabase.from('theory').select('*').eq('subchapter_id', subchapter.id).single(),
          supabase.from('formulas').select('*').eq('subchapter_id', subchapter.id).order('order'),
          supabase.from('questions').select('*').eq('subchapter_id', subchapter.id).order('order'),
        ]);

        return {
          content: [{
            type: 'text',
            text: JSON.stringify({
              subject: { id: subject.id, slug: subject.slug, name: subject.name },
              chapter: { id: chapter.id, slug: chapter.slug, name: chapter.name },
              subchapter,
              theory: theoryRes.data,
              formulas: formulasRes.data || [],
              questions: questionsRes.data || [],
            }, null, 2),
          }],
        };
      }

      case 'get_stats': {
        const [sRes, cRes, qRes] = await Promise.all([
          supabase.from('subjects').select('*', { count: 'exact', head: true }),
          supabase.from('chapters').select('*', { count: 'exact', head: true }),
          supabase.from('questions').select('*', { count: 'exact', head: true }),
        ]);
        return {
          content: [{
            type: 'text',
            text: JSON.stringify({
              totalSubjects: sRes.count || 0,
              totalChapters: cRes.count || 0,
              totalQuestions: qRes.count || 0,
            }, null, 2),
          }],
        };
      }

      case 'search_content': {
        const query = args.query as string;
        const type = (args.type as string) || 'all';
        const results: Record<string, unknown[]> = {};

        if (type === 'all' || type === 'questions') {
          const { data } = await supabase.from('questions').select('*').or(`question_text.ilike.%${query}%,answer_text.ilike.%${query}%,solution_text.ilike.%${query}%`);
          results.questions = data || [];
        }
        if (type === 'all' || type === 'theory') {
          const { data } = await supabase.from('theory').select('*').ilike('content', `%${query}%`);
          results.theory = data || [];
        }
        if (type === 'all' || type === 'formulas') {
          const { data } = await supabase.from('formulas').select('*').or(`name.ilike.%${query}%,description.ilike.%${query}%,latex.ilike.%${query}%`);
          results.formulas = data || [];
        }
        return { content: [{ type: 'text', text: JSON.stringify(results, null, 2) }] };
      }

      // ---- WRITE tools ----
      case 'create_subject': {
        const slug = (args.slug as string) || slugify(args.name as string);
        const { data, error } = await supabase.from('subjects').insert({
          name: args.name, slug, description: args.description || '', icon: args.icon || '📚', order: args.order || 0,
        }).select().single();
        if (error) throw error;
        return { content: [{ type: 'text', text: `Subject created:\n${JSON.stringify(data, null, 2)}` }] };
      }

      case 'update_subject': {
        const { id, ...updates } = args as Record<string, unknown>;
        const { data, error } = await supabase.from('subjects').update(updates).eq('id', id as string).select().single();
        if (error) throw error;
        return { content: [{ type: 'text', text: `Subject updated:\n${JSON.stringify(data, null, 2)}` }] };
      }

      case 'delete_subject': {
        const { error } = await supabase.from('subjects').delete().eq('id', args.id as string);
        if (error) throw error;
        return { content: [{ type: 'text', text: `Subject ${args.id} deleted (cascade includes chapters, subchapters, etc.)` }] };
      }

      case 'create_chapter': {
        const slug = (args.slug as string) || slugify(args.name as string);
        const { data, error } = await supabase.from('chapters').insert({
          subject_id: args.subject_id, name: args.name, slug, description: args.description || '', order: args.order || 0,
        }).select().single();
        if (error) throw error;
        return { content: [{ type: 'text', text: `Chapter created:\n${JSON.stringify(data, null, 2)}` }] };
      }

      case 'update_chapter': {
        const { id, ...updates } = args as Record<string, unknown>;
        const { data, error } = await supabase.from('chapters').update(updates).eq('id', id as string).select().single();
        if (error) throw error;
        return { content: [{ type: 'text', text: `Chapter updated:\n${JSON.stringify(data, null, 2)}` }] };
      }

      case 'delete_chapter': {
        const { error } = await supabase.from('chapters').delete().eq('id', args.id as string);
        if (error) throw error;
        return { content: [{ type: 'text', text: `Chapter ${args.id} deleted` }] };
      }

      case 'create_subchapter': {
        const slug = (args.slug as string) || slugify(args.name as string);
        const { data, error } = await supabase.from('subchapters').insert({
          chapter_id: args.chapter_id, name: args.name, slug, description: args.description || '', order: args.order || 0,
        }).select().single();
        if (error) throw error;
        return { content: [{ type: 'text', text: `Subchapter created:\n${JSON.stringify(data, null, 2)}` }] };
      }

      case 'update_subchapter': {
        const { id, ...updates } = args as Record<string, unknown>;
        const { data, error } = await supabase.from('subchapters').update(updates).eq('id', id as string).select().single();
        if (error) throw error;
        return { content: [{ type: 'text', text: `Subchapter updated:\n${JSON.stringify(data, null, 2)}` }] };
      }

      case 'delete_subchapter': {
        const { error } = await supabase.from('subchapters').delete().eq('id', args.id as string);
        if (error) throw error;
        return { content: [{ type: 'text', text: `Subchapter ${args.id} deleted` }] };
      }

      case 'create_question': {
        const { data, error } = await supabase.from('questions').insert({
          subchapter_id: args.subchapter_id,
          question_text: args.question_text,
          answer_text: args.answer_text || '',
          solution_text: args.solution_text || '',
          difficulty: args.difficulty || 'medium',
          tags: (args.tags as string[]) || [],
          order: args.order || 1,
        }).select().single();
        if (error) throw error;
        return { content: [{ type: 'text', text: `Question created:\n${JSON.stringify(data, null, 2)}` }] };
      }

      case 'update_question': {
        const { id, ...updates } = args as Record<string, unknown>;
        const { data, error } = await supabase.from('questions').update(updates).eq('id', id as string).select().single();
        if (error) throw error;
        return { content: [{ type: 'text', text: `Question updated:\n${JSON.stringify(data, null, 2)}` }] };
      }

      case 'delete_question': {
        const { error } = await supabase.from('questions').delete().eq('id', args.id as string);
        if (error) throw error;
        return { content: [{ type: 'text', text: `Question ${args.id} deleted` }] };
      }

      case 'create_formula': {
        const { data, error } = await supabase.from('formulas').insert({
          subchapter_id: args.subchapter_id,
          name: args.name,
          latex: args.latex,
          description: args.description || '',
          order: args.order || 0,
        }).select().single();
        if (error) throw error;
        return { content: [{ type: 'text', text: `Formula created:\n${JSON.stringify(data, null, 2)}` }] };
      }

      case 'update_formula': {
        const { id, ...updates } = args as Record<string, unknown>;
        const { data, error } = await supabase.from('formulas').update(updates).eq('id', id as string).select().single();
        if (error) throw error;
        return { content: [{ type: 'text', text: `Formula updated:\n${JSON.stringify(data, null, 2)}` }] };
      }

      case 'delete_formula': {
        const { error } = await supabase.from('formulas').delete().eq('id', args.id as string);
        if (error) throw error;
        return { content: [{ type: 'text', text: `Formula ${args.id} deleted` }] };
      }

      case 'save_theory': {
        // Upsert: check if theory exists for this subchapter
        const { data: existing } = await supabase.from('theory').select('id').eq('subchapter_id', args.subchapter_id as string).single();

        let result;
        if (existing) {
          const { data, error } = await supabase.from('theory')
            .update({ content: args.content, updated_at: new Date().toISOString() })
            .eq('id', existing.id).select().single();
          if (error) throw error;
          result = data;
        } else {
          const { data, error } = await supabase.from('theory')
            .insert({ subchapter_id: args.subchapter_id, content: args.content })
            .select().single();
          if (error) throw error;
          result = data;
        }
        return { content: [{ type: 'text', text: `Theory saved:\n${JSON.stringify(result, null, 2)}` }] };
      }

      case 'delete_theory': {
        const { error } = await supabase.from('theory').delete().eq('subchapter_id', args.subchapter_id as string);
        if (error) throw error;
        return { content: [{ type: 'text', text: `Theory for subchapter ${args.subchapter_id} deleted` }] };
      }

      case 'bulk_create_questions': {
        const questions = (args.questions as Array<Record<string, unknown>>).map((q, i) => ({
          subchapter_id: args.subchapter_id,
          question_text: q.question_text || '',
          answer_text: q.answer_text || '',
          solution_text: q.solution_text || '',
          difficulty: q.difficulty || 'medium',
          tags: (q.tags as string[]) || [],
          order: q.order || i + 1,
        }));
        const { data, error } = await supabase.from('questions').insert(questions).select();
        if (error) throw error;
        return { content: [{ type: 'text', text: `${data?.length || 0} questions created:\n${JSON.stringify(data, null, 2)}` }] };
      }

      // ---- Artboard tools ----
      case 'set_artboard': {
        const artboardData = {
          elements: args.elements,
          appState: args.appState || { viewBackgroundColor: 'transparent' },
          files: {},
        };
        const { data, error } = await supabase
          .from('questions')
          .update({ artboard_data: artboardData })
          .eq('id', args.question_id as string)
          .select('id, short_id, artboard_data')
          .single();
        if (error) throw error;
        const elCount = (args.elements as unknown[])?.length || 0;
        return {
          content: [{
            type: 'text',
            text: `Artboard set on question ${data.short_id} (${elCount} elements).\nQuestion ID: ${data.id}`,
          }],
        };
      }

      case 'get_artboard': {
        const { data, error } = await supabase
          .from('questions')
          .select('id, short_id, artboard_data')
          .eq('id', args.question_id as string)
          .single();
        if (error) throw error;
        if (!data.artboard_data) {
          return { content: [{ type: 'text', text: `No artboard attached to question ${data.short_id}.` }] };
        }
        return { content: [{ type: 'text', text: JSON.stringify(data.artboard_data, null, 2) }] };
      }

      case 'remove_artboard': {
        const { data, error } = await supabase
          .from('questions')
          .update({ artboard_data: null })
          .eq('id', args.question_id as string)
          .select('id, short_id')
          .single();
        if (error) throw error;
        return { content: [{ type: 'text', text: `Artboard removed from question ${data.short_id}.` }] };
      }

      case 'set_solution_artboard': {
        const artboardData = {
          elements: args.elements,
          appState: args.appState || { viewBackgroundColor: 'transparent' },
          files: {},
        };
        const { data, error } = await supabase
          .from('questions')
          .update({ solution_artboard_data: artboardData })
          .eq('id', args.question_id as string)
          .select('id, short_id')
          .single();
        if (error) throw error;
        const elCount = (args.elements as unknown[])?.length || 0;
        return {
          content: [{
            type: 'text',
            text: `Solution artboard set on question ${data.short_id} (${elCount} elements).\nQuestion ID: ${data.id}`,
          }],
        };
      }

      case 'get_solution_artboard': {
        const { data, error } = await supabase
          .from('questions')
          .select('id, short_id, solution_artboard_data')
          .eq('id', args.question_id as string)
          .single();
        if (error) throw error;
        if (!data.solution_artboard_data) {
          return { content: [{ type: 'text', text: `No solution artboard attached to question ${data.short_id}.` }] };
        }
        return { content: [{ type: 'text', text: JSON.stringify(data.solution_artboard_data, null, 2) }] };
      }

      case 'remove_solution_artboard': {
        const { data, error } = await supabase
          .from('questions')
          .update({ solution_artboard_data: null })
          .eq('id', args.question_id as string)
          .select('id, short_id')
          .single();
        if (error) throw error;
        return { content: [{ type: 'text', text: `Solution artboard removed from question ${data.short_id}.` }] };
      }

      case 'set_theory_artboard': {
        const artboardData = {
          elements: args.elements,
          appState: args.appState || { viewBackgroundColor: 'transparent' },
          files: {},
        };
        const { data: existing } = await supabase
          .from('theory')
          .select('id')
          .eq('subchapter_id', args.subchapter_id as string)
          .single();

        let result;
        if (existing) {
          const { data, error } = await supabase
            .from('theory')
            .update({ artboard_data: artboardData, updated_at: new Date().toISOString() })
            .eq('id', existing.id)
            .select('id, subchapter_id')
            .single();
          if (error) throw error;
          result = data;
        } else {
          const { data, error } = await supabase
            .from('theory')
            .insert({ subchapter_id: args.subchapter_id, content: '', artboard_data: artboardData })
            .select('id, subchapter_id')
            .single();
          if (error) throw error;
          result = data;
        }
        const elCount = (args.elements as unknown[])?.length || 0;
        return {
          content: [{
            type: 'text',
            text: `Theory artboard set for subchapter ${result.subchapter_id} (${elCount} elements).`,
          }],
        };
      }

      case 'get_theory_artboard': {
        const { data, error } = await supabase
          .from('theory')
          .select('id, subchapter_id, artboard_data')
          .eq('subchapter_id', args.subchapter_id as string)
          .single();
        if (error) throw error;
        if (!data.artboard_data) {
          return { content: [{ type: 'text', text: `No artboard attached to theory for subchapter ${data.subchapter_id}.` }] };
        }
        return { content: [{ type: 'text', text: JSON.stringify(data.artboard_data, null, 2) }] };
      }

      case 'remove_theory_artboard': {
        const { data, error } = await supabase
          .from('theory')
          .update({ artboard_data: null, updated_at: new Date().toISOString() })
          .eq('subchapter_id', args.subchapter_id as string)
          .select('id, subchapter_id')
          .single();
        if (error) throw error;
        return { content: [{ type: 'text', text: `Theory artboard removed for subchapter ${data.subchapter_id}.` }] };
      }

      // ---- Subject Access Control tools ----
      case 'list_subject_access': {
        const [{ data: subject, error: sErr }, { data: grants, error: gErr }] = await Promise.all([
          supabase.from('subjects').select('id, slug, name, access_mode').eq('id', args.subject_id as string).single(),
          supabase.from('subject_access').select('id, user_id, user_email, created_at').eq('subject_id', args.subject_id as string).order('created_at', { ascending: false }),
        ]);
        if (sErr) throw sErr;
        if (gErr) throw gErr;
        return {
          content: [{
            type: 'text',
            text: JSON.stringify({ subject, grants: grants || [] }, null, 2),
          }],
        };
      }

      case 'set_subject_access_mode': {
        const mode = args.access_mode === 'public' ? 'public' : 'restricted';
        const { data, error } = await supabase
          .from('subjects')
          .update({ access_mode: mode })
          .eq('id', args.subject_id as string)
          .select('id, slug, name, access_mode')
          .single();
        if (error) throw error;
        return { content: [{ type: 'text', text: `Subject access mode updated:\n${JSON.stringify(data, null, 2)}` }] };
      }

      case 'grant_subject_access': {
        const emails = Array.from(
          new Set(
            ((args.emails as string[]) || [])
              .map((e) => e.trim().toLowerCase())
              .filter(Boolean)
          )
        );
        if (emails.length === 0) {
          return { content: [{ type: 'text', text: 'No valid emails provided.' }], isError: true };
        }
        const payload = emails.map((user_email) => ({
          subject_id: args.subject_id as string,
          user_email,
        }));
        const { data, error } = await supabase
          .from('subject_access')
          .upsert(payload, { onConflict: 'subject_id,user_email' })
          .select();
        if (error) throw error;
        return {
          content: [{
            type: 'text',
            text: `Granted access to ${data?.length || 0} email(s):\n${JSON.stringify(data, null, 2)}`,
          }],
        };
      }

      case 'revoke_subject_access': {
        const email = String(args.email || '').trim().toLowerCase();
        const { error } = await supabase
          .from('subject_access')
          .delete()
          .eq('subject_id', args.subject_id as string)
          .eq('user_email', email);
        if (error) throw error;
        return { content: [{ type: 'text', text: `Revoked access for ${email}.` }] };
      }

      default:
        return { content: [{ type: 'text', text: `Tool not implemented: ${toolName}` }], isError: true };
    }
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    return { content: [{ type: 'text', text: `Error: ${message}` }], isError: true };
  }
}

// ---- MCP JSON-RPC handler ----

interface JsonRpcRequest {
  jsonrpc: '2.0';
  id?: string | number;
  method: string;
  params?: Record<string, unknown>;
}

interface JsonRpcResponse {
  jsonrpc: '2.0';
  id?: string | number;
  result?: unknown;
  error?: { code: number; message: string; data?: unknown };
}

function jsonRpcError(id: string | number | undefined, code: number, message: string): JsonRpcResponse {
  return { jsonrpc: '2.0', id, error: { code, message } };
}

const ACCESS_WRITE_TOOLS = new Set([
  'set_subject_access_mode',
  'grant_subject_access',
  'revoke_subject_access',
]);

function invalidateCacheForTool(toolName: string): void {
  if (ACCESS_WRITE_TOOLS.has(toolName)) {
    contentCache.invalidatePrefix('access:');
    contentCache.invalidatePrefix('stats:scope:');
    if (toolName === 'set_subject_access_mode') {
      contentCache.invalidatePrefix('subjects:');
      contentCache.invalidatePrefix('subject:');
    }
    return;
  }
  contentCache.clear();
}

async function handleMcpRequest(
  request: JsonRpcRequest,
  permissions: string[]
): Promise<JsonRpcResponse> {
  const { id, method, params } = request;

  switch (method) {
    case 'initialize':
      return {
        jsonrpc: '2.0',
        id,
        result: {
          protocolVersion: '2024-11-05',
          capabilities: { tools: {} },
          serverInfo: {
            name: 'qbank-mcp',
            version: '1.0.0',
          },
        },
      };

    case 'notifications/initialized':
      // No response needed for notifications
      return { jsonrpc: '2.0', id, result: {} };

    case 'tools/list': {
      // Filter tools based on permissions
      const availableTools = MCP_TOOLS.filter(
        (t) => !t.requiresWrite || permissions.includes('write')
      ).map((t) => ({
        name: t.name,
        description: t.description,
        inputSchema: t.inputSchema,
      }));

      return {
        jsonrpc: '2.0',
        id,
        result: { tools: availableTools },
      };
    }

    case 'tools/call': {
      const toolName = params?.name as string;
      const toolArgs = (params?.arguments as Record<string, unknown>) || {};

      if (!toolName) {
        return jsonRpcError(id, -32602, 'Missing tool name');
      }

      const result = await executeTool(toolName, toolArgs, permissions);
      const calledTool = MCP_TOOLS.find((t) => t.name === toolName);
      if (calledTool?.requiresWrite && !result.isError) {
        invalidateCacheForTool(toolName);
      }
      return { jsonrpc: '2.0', id, result };
    }

    case 'ping':
      return { jsonrpc: '2.0', id, result: {} };

    default:
      return jsonRpcError(id, -32601, `Method not found: ${method}`);
  }
}

// ---- Vercel handler ----

export default async function handler(req: VercelRequest, res: VercelResponse) {
  try {
    // CORS headers
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'POST, GET, DELETE, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-API-Key');

    if (req.method === 'OPTIONS') {
      return res.status(200).end();
    }

    // GET = SSE session initialization (not needed for stateless, but required by spec)
    if (req.method === 'GET') {
      return res.status(405).json({ error: 'This MCP server uses stateless HTTP transport. Send POST requests.' });
    }

    if (req.method === 'DELETE') {
      // Session termination — no-op for stateless
      return res.status(200).json({ ok: true });
    }

    if (req.method !== 'POST') {
      return res.status(405).json({ error: 'Method not allowed' });
    }

    // Authenticate: Authorization: Bearer <key> takes precedence, then X-API-Key header
    const authHeader = req.headers.authorization;
    const xApiKey = req.headers['x-api-key'] as string | undefined;

    let apiKey: string | undefined;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      apiKey = authHeader.slice(7);
    } else if (xApiKey) {
      apiKey = xApiKey;
    }

    if (!apiKey) {
      return res.status(401).json(
        jsonRpcError(undefined, -32000, 'Missing API key. Use Authorization: Bearer <key> or X-API-Key: <key>')
      );
    }
    const { valid, permissions, error: authError } = await validateApiKey(apiKey);

    if (!valid) {
      return res.status(401).json(
        jsonRpcError(undefined, -32000, authError || 'Authentication failed')
      );
    }

    // Parse JSON-RPC request(s)
    const body = req.body;
    if (!body) {
      return res.status(400).json(jsonRpcError(undefined, -32700, 'Parse error: empty body'));
    }

    // Handle batch requests
    if (Array.isArray(body)) {
      const results = await Promise.all(
        body.map((request: JsonRpcRequest) => handleMcpRequest(request, permissions))
      );
      return res.status(200).json(results);
    }

    // Single request
    const result = await handleMcpRequest(body as JsonRpcRequest, permissions);
    return res.status(200).json(result);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Internal server error';
    console.error('MCP handler error:', err);
    return res.status(500).json(jsonRpcError(undefined, -32603, message));
  }
}
