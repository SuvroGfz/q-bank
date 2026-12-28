import type { VercelRequest, VercelResponse } from '@vercel/node';
import { createClient } from '@supabase/supabase-js';
import { contentCache } from './_lib/lruCache.js';

const supabaseUrl = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL || '';
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';

function getSupabaseAdmin() {
  if (!supabaseUrl || !supabaseServiceKey) {
    throw new Error('Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY');
  }
  return createClient(supabaseUrl, supabaseServiceKey);
}

/**
 * Self-service account deletion endpoint required for Google Play compliance.
 * Always derives the target account strictly from the verified Bearer JWT.
 */
export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  res.setHeader('Cache-Control', 'private, no-store');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'DELETE') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'Missing Authorization Bearer token' });
    }

    const token = authHeader.slice(7);
    const supabase = getSupabaseAdmin();

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser(token);

    if (authError || !user) {
      return res.status(401).json({ error: 'Invalid or expired session' });
    }

    const normalizedEmail = (user.email || '').trim().toLowerCase();

    // Clean up user-owned records before deleting the auth user
    await Promise.allSettled([
      supabase.from('api_keys').delete().eq('user_id', user.id),
      normalizedEmail
        ? supabase
            .from('subject_access')
            .delete()
            .or(`user_id.eq.${user.id},user_email.eq.${normalizedEmail}`)
        : supabase.from('subject_access').delete().eq('user_id', user.id),
      supabase.from('profiles').delete().eq('id', user.id),
    ]);

    const { error: deleteError } = await supabase.auth.admin.deleteUser(user.id);
    if (deleteError) {
      throw deleteError;
    }

    contentCache.invalidatePrefix('access:');
    contentCache.invalidatePrefix('stats:scope:');

    return res.status(200).json({ ok: true, deleted: true });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to delete account';
    return res.status(500).json({ error: message });
  }
}
