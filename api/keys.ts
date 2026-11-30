import type { VercelRequest, VercelResponse } from '@vercel/node';
import { createClient } from '@supabase/supabase-js';
import { createHash, randomBytes } from 'crypto';

const ADMIN_EMAILS = [
  'gazisn870@gmail.com',
  'gfzs.mac.870.1@gmail.com',
  'gfzs.s23u.1@gmail.com',
];

const supabaseUrl = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL || '';
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';

function getSupabase() {
  if (!supabaseUrl || !supabaseServiceKey) {
    throw new Error('Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY');
  }
  return createClient(supabaseUrl, supabaseServiceKey);
}

function hashKey(key: string): string {
  return createHash('sha256').update(key).digest('hex');
}

function generateApiKey(): string {
  const bytes = randomBytes(32);
  return 'qbk_' + bytes.toString('base64url');
}

async function authenticateAdmin(req: VercelRequest): Promise<{ userId: string; email: string } | null> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;

  const token = authHeader.slice(7);
  const supabase = getSupabase();

  // Verify the Supabase JWT token
  const { data: { user }, error } = await supabase.auth.getUser(token);
  if (error || !user || !user.email) return null;

  // Check admin
  if (!ADMIN_EMAILS.includes(user.email)) return null;

  return { userId: user.id, email: user.email };
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  // CORS
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  const admin = await authenticateAdmin(req);
  if (!admin) {
    return res.status(401).json({ error: 'Unauthorized: admin access required' });
  }

  const supabase = getSupabase();

  // GET — list keys for this admin
  if (req.method === 'GET') {
    const { data, error } = await supabase
      .from('api_keys')
      .select('id, name, key_prefix, permissions, is_active, created_at, last_used_at')
      .eq('user_id', admin.userId)
      .order('created_at', { ascending: false });

    if (error) return res.status(500).json({ error: error.message });
    return res.status(200).json({ keys: data });
  }

  // POST — create a new key
  if (req.method === 'POST') {
    const { name, permissions } = req.body as { name?: string; permissions?: string[] };
    const keyName = name || 'Untitled Key';
    const keyPerms = permissions || ['read', 'write'];

    // Validate permissions
    const validPerms = keyPerms.filter((p: string) => ['read', 'write'].includes(p));
    if (validPerms.length === 0) {
      return res.status(400).json({ error: 'At least one valid permission required (read, write)' });
    }

    const rawKey = generateApiKey();
    const prefix = rawKey.substring(0, 8);
    const hash = hashKey(rawKey);

    const { data, error } = await supabase
      .from('api_keys')
      .insert({
        user_id: admin.userId,
        name: keyName,
        key_hash: hash,
        key_prefix: prefix,
        permissions: validPerms,
      })
      .select('id, name, key_prefix, permissions, is_active, created_at')
      .single();

    if (error) return res.status(500).json({ error: error.message });

    // Return the raw key ONCE — it can never be retrieved again
    return res.status(201).json({
      key: data,
      rawKey,
      message: 'Save this key now — it cannot be retrieved again.',
    });
  }

  // DELETE — revoke a key
  if (req.method === 'DELETE') {
    const { id } = req.body as { id?: string };
    if (!id) return res.status(400).json({ error: 'Missing key id' });

    // Verify ownership
    const { data: existing } = await supabase
      .from('api_keys')
      .select('id')
      .eq('id', id)
      .eq('user_id', admin.userId)
      .single();

    if (!existing) return res.status(404).json({ error: 'Key not found' });

    const { error } = await supabase.from('api_keys').delete().eq('id', id);
    if (error) return res.status(500).json({ error: error.message });

    return res.status(200).json({ deleted: true });
  }

  return res.status(405).json({ error: 'Method not allowed' });
}
