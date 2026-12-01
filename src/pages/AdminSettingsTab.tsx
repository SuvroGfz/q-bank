import React, { useState, useEffect, useCallback } from 'react';
import {
  Key,
  Plus,
  Trash2,
  Copy,
  Check,
  Eye,
  EyeOff,
  Shield,
  AlertTriangle,
  ExternalLink,
  BookOpen,
  Sparkles,
} from 'lucide-react';
import { Card, CardContent } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../lib/supabase';

// Inline skill text — used as clipboard fallback when the file can't be fetched
const SKILL_TEXT = `# QBank MCP Skill — AI Agent Instructions

You are connected to **QBank**, an academic Question Bank for HSC students in Bangladesh.

## Data Model
Subject → Chapter → Subchapter/Topic → (Theory, Formulas, Questions, Artboard)

## 32 MCP Tools
Read: list_subjects, get_subject, list_chapters, get_chapter, list_subchapters, get_subchapter_detail, get_stats, search_content, get_artboard, get_theory_artboard
Write: create/update/delete for subjects, chapters, subchapters, questions, formulas, theory + bulk_create_questions, set_artboard, remove_artboard, set_theory_artboard, remove_theory_artboard

## LaTeX Rules
- Inline: $...$  Display: $$...$$
- Use \\dfrac not \\frac. Vectors: $\\vec{v}_{AB}$. Greek: $\\alpha$, $\\theta$
- Units: $30\\ \\text{km/h}$. Degrees: $90^\\circ$
- EVERY LaTeX expression must be wrapped in $ delimiters

## Language: Bangla (বাংলা) for all content and tags

## Questions: question_text + answer_text + solution_text (step-by-step with LaTeX) + difficulty (easy/medium/hard) + tags

## Formulas: name (Bangla), latex (pure, no $ wrapper), description

## Artboards (Excalidraw JSON via set_artboard)
Elements: rectangle, ellipse, diamond, arrow, line, text
Props: id, x, y, width, height, strokeColor, fontSize, fontFamily (2=normal)
Arrows: width=horizontal, height=vertical (negative=up/left)

Full docs: see docs/QBANK_MCP_SKILL.md in the repo.`;


interface ApiKeyInfo {
  id: string;
  name: string;
  key_prefix: string;
  permissions: string[];
  is_active: boolean;
  created_at: string;
  last_used_at: string | null;
}

// ---- Browser-compatible crypto helpers ----

async function hashKeyBrowser(key: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(key);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
}

function generateApiKey(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  // Base64url encode
  const base64 = btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
  return 'qbk_' + base64;
}

export const AdminSettingsTab: React.FC = () => {
  const { session, user } = useAuth();
  const [keys, setKeys] = useState<ApiKeyInfo[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Create form
  const [showCreate, setShowCreate] = useState(false);
  const [newKeyName, setNewKeyName] = useState('');
  const [newKeyPerms, setNewKeyPerms] = useState<string[]>(['read', 'write']);
  const [creating, setCreating] = useState(false);

  // Newly created key (shown once)
  const [newRawKey, setNewRawKey] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [showKey, setShowKey] = useState(false);
  const [skillCopied, setSkillCopied] = useState(false);
  const [showSkill, setShowSkill] = useState(false);

  const baseUrl = typeof window !== 'undefined' ? window.location.origin : '';

  const fetchKeys = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const { data, error: fetchErr } = await supabase
        .from('api_keys')
        .select('id, name, key_prefix, permissions, is_active, created_at, last_used_at')
        .order('created_at', { ascending: false });

      if (fetchErr) throw fetchErr;
      setKeys(data || []);
      setError(null);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to load keys');
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    fetchKeys();
  }, [fetchKeys]);

  const handleCreate = async () => {
    if (!user || !newKeyName.trim()) return;
    setCreating(true);
    try {
      const rawKey = generateApiKey();
      const prefix = rawKey.substring(0, 8);
      const hash = await hashKeyBrowser(rawKey);

      const { error: insertErr } = await supabase
        .from('api_keys')
        .insert({
          user_id: user.id,
          name: newKeyName.trim(),
          key_hash: hash,
          key_prefix: prefix,
          permissions: newKeyPerms,
        });

      if (insertErr) throw insertErr;

      setNewRawKey(rawKey);
      setShowCreate(false);
      setNewKeyName('');
      setNewKeyPerms(['read', 'write']);
      fetchKeys();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to create key');
    } finally {
      setCreating(false);
    }
  };

  const handleDelete = async (id: string, name: string) => {
    if (!confirm(`Revoke API key "${name}"? Any integrations using it will stop working.`)) return;
    try {
      const { error: delErr } = await supabase.from('api_keys').delete().eq('id', id);
      if (delErr) throw delErr;
      fetchKeys();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to delete key');
    }
  };

  const copyToClipboard = async (text: string) => {
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const mcpConfig = `{
  "mcpServers": {
    "qbank": {
      "url": "${baseUrl}/api/mcp",
      "headers": {
        "Authorization": "Bearer YOUR_API_KEY_HERE"
      }
    }
  }
}`;

  const copySkill = async () => {
    await navigator.clipboard.writeText(SKILL_TEXT);
    setSkillCopied(true);
    setTimeout(() => setSkillCopied(false), 2000);
  };

  return (
    <div className="space-y-6">
      {/* MCP Server Info */}
      <Card>
        <CardContent className="p-6 pt-6 space-y-4">
          <div className="flex items-center gap-2">
            <Shield className="h-5 w-5 text-primary" />
            <h3 className="text-lg font-bold text-foreground">MCP Server</h3>
          </div>

          <p className="text-sm text-muted-foreground">
            Connect Claude, Antigravity, or any MCP-compatible AI to your QBank.
            The AI can read and write subjects, chapters, questions, formulas, and theory.
          </p>

          <div className="space-y-2">
            <label className="text-xs font-medium text-muted-foreground">Server URL</label>
            <div className="flex items-center gap-2">
              <code className="flex-1 rounded-lg border border-border bg-background px-3 py-2 text-sm font-mono text-foreground break-all">
                {baseUrl}/api/mcp
              </code>
              <Button
                size="sm"
                variant="outline"
                onClick={() => copyToClipboard(`${baseUrl}/api/mcp`)}
                className="shrink-0"
              >
                <Copy className="h-3.5 w-3.5" />
              </Button>
            </div>
            {baseUrl.includes('localhost') && (
              <p className="text-xs text-amber-500">
                ⚠ The MCP endpoint only works on the deployed Vercel URL, not localhost.
                Use your production URL when configuring Claude.
              </p>
            )}
          </div>

          <details className="text-sm">
            <summary className="cursor-pointer text-primary hover:underline flex items-center gap-1">
              <ExternalLink className="h-3.5 w-3.5" />
              Claude Web / Claude Desktop configuration
            </summary>
            <div className="mt-3 space-y-2">
              <p className="text-muted-foreground">
                Add this to your Claude settings (Settings → MCP Servers → Add):
              </p>
              <pre className="rounded-lg border border-border bg-background p-3 text-xs font-mono overflow-x-auto whitespace-pre">
                {mcpConfig}
              </pre>
              <p className="text-xs text-muted-foreground">
                Replace <code className="text-amber-500">YOUR_API_KEY_HERE</code> with an API key generated below.
              </p>
            </div>
          </details>
        </CardContent>
      </Card>

      {/* AI Agent Skill */}
      <Card>
        <CardContent className="p-6 pt-6 space-y-4">
          <div className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-primary" />
            <h3 className="text-lg font-bold text-foreground">AI Agent Skill</h3>
          </div>

          <p className="text-sm text-muted-foreground">
            Install this skill in your AI agent so it knows how to use QBank properly —
            data model, 32 tools, LaTeX formatting, Bangla content rules, artboard diagrams.
          </p>

          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              variant="primary"
              onClick={copySkill}
              className="gap-1.5 text-xs"
            >
              {skillCopied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {skillCopied ? 'Copied!' : 'Copy Skill to Clipboard'}
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => setShowSkill(!showSkill)}
              className="gap-1.5 text-xs"
            >
              <BookOpen className="h-3.5 w-3.5" />
              {showSkill ? 'Hide Preview' : 'Preview'}
            </Button>
          </div>

          {showSkill && (
            <div className="rounded-lg border border-border bg-background p-4 max-h-96 overflow-y-auto">
              <div className="prose prose-sm dark:prose-invert max-w-none text-xs">
                <h4 className="text-sm font-bold">QBank MCP Skill — AI Agent Instructions</h4>
                <p className="text-muted-foreground">
                  This skill teaches AI agents the QBank data model (Subjects → Chapters → Topics → Questions/Theory/Formulas/Artboards),
                  all 32 MCP tools, LaTeX formatting rules (vectors, subscripts, Greek letters, units),
                  Bangla content guidelines, and Excalidraw artboard diagram creation.
                </p>
                <h5 className="text-xs font-semibold mt-3">Key topics covered:</h5>
                <ul className="text-xs text-muted-foreground space-y-0.5">
                  <li>✅ Data model &amp; relationships</li>
                  <li>✅ 9 read tools + 20 write tools</li>
                  <li>✅ LaTeX formatting: <code>{'$\\vec{v}_{BA}$'}</code>, <code>{'$\\dfrac{}{}$'}</code>, <code>{'$\\alpha$'}</code></li>
                  <li>✅ Bangla content &amp; tag rules</li>
                  <li>✅ Step-by-step solution formatting</li>
                  <li>✅ Excalidraw artboard JSON (shapes, arrows, text labels)</li>
                  <li>✅ Workflow examples</li>
                </ul>
                <p className="text-xs text-muted-foreground mt-3 italic">
                  Copy the full skill and paste it as a system prompt or custom instruction for your AI agent.
                </p>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Newly created key banner */}
      {newRawKey && (
        <Card className="border-amber-500/50 bg-amber-500/5">
          <CardContent className="p-6 pt-6 space-y-3">
            <div className="flex items-center gap-2 text-amber-500">
              <AlertTriangle className="h-5 w-5" />
              <h3 className="font-bold">Save your API key now!</h3>
            </div>
            <p className="text-sm text-muted-foreground">
              This key will only be shown once. Copy it and store it safely.
            </p>
            <div className="flex items-center gap-2">
              <code className="flex-1 rounded-lg border border-amber-500/30 bg-background px-3 py-2 text-sm font-mono break-all">
                {showKey ? newRawKey : newRawKey.substring(0, 8) + '•'.repeat(36)}
              </code>
              <Button size="sm" variant="outline" onClick={() => setShowKey(!showKey)}>
                {showKey ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              </Button>
              <Button size="sm" variant="amber" onClick={() => copyToClipboard(newRawKey)}>
                {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              </Button>
            </div>
            <Button size="sm" variant="ghost" onClick={() => setNewRawKey(null)} className="text-xs">
              Dismiss — I've saved the key
            </Button>
          </CardContent>
        </Card>
      )}

      {/* API Keys */}
      <Card>
        <CardContent className="p-6 pt-6 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Key className="h-5 w-5 text-primary" />
              <h3 className="text-lg font-bold text-foreground">API Keys</h3>
            </div>
            <Button size="sm" variant="primary" onClick={() => setShowCreate(true)} className="gap-1.5 text-xs">
              <Plus className="h-3.5 w-3.5" /> New Key
            </Button>
          </div>

          {error && (
            <div className="rounded-lg border border-red-500/30 bg-red-500/5 px-4 py-3 text-sm text-red-500">
              {error}
            </div>
          )}

          {/* Create form */}
          {showCreate && (
            <div className="rounded-lg border border-border bg-card p-4 space-y-3">
              <div className="space-y-1">
                <label className="text-xs font-medium text-muted-foreground">Key Name</label>
                <input
                  type="text"
                  value={newKeyName}
                  onChange={(e) => setNewKeyName(e.target.value)}
                  placeholder="e.g. Claude Web, My Laptop"
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-muted-foreground">Permissions</label>
                <div className="flex gap-3">
                  <label className="flex items-center gap-2 text-sm">
                    <input type="checkbox" checked disabled className="rounded" />
                    <span className="text-foreground">Read</span>
                  </label>
                  <label className="flex items-center gap-2 text-sm cursor-pointer">
                    <input
                      type="checkbox"
                      checked={newKeyPerms.includes('write')}
                      onChange={(e) =>
                        setNewKeyPerms(e.target.checked ? ['read', 'write'] : ['read'])
                      }
                      className="rounded"
                    />
                    <span className="text-foreground">Write</span>
                  </label>
                </div>
              </div>
              <div className="flex gap-2">
                <Button size="sm" variant="primary" onClick={handleCreate} disabled={creating || !newKeyName.trim()}>
                  {creating ? 'Creating…' : 'Generate Key'}
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setShowCreate(false)}>
                  Cancel
                </Button>
              </div>
            </div>
          )}

          {/* Keys list */}
          {loading ? (
            <div className="text-sm text-muted-foreground animate-pulse">Loading keys…</div>
          ) : keys.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No API keys yet. Create one to connect AI tools to your QBank.
            </p>
          ) : (
            <div className="space-y-2">
              {keys.map((k) => (
                <div
                  key={k.id}
                  className="flex items-center justify-between rounded-lg border border-border p-3 hover:bg-accent/50 transition-colors"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <Key className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                      <span className="font-medium text-sm text-foreground truncate">{k.name}</span>
                      <div className="flex gap-1">
                        {k.permissions.map((p) => (
                          <span
                            key={p}
                            className={`text-[10px] px-1.5 py-0.5 rounded-full font-medium ${
                              p === 'write'
                                ? 'bg-amber-500/10 text-amber-500'
                                : 'bg-primary/10 text-primary'
                            }`}
                          >
                            {p}
                          </span>
                        ))}
                      </div>
                    </div>
                    <div className="text-xs text-muted-foreground flex items-center gap-3">
                      <code>{k.key_prefix}…</code>
                      <span>Created {new Date(k.created_at).toLocaleDateString()}</span>
                      {k.last_used_at && (
                        <span>Last used {new Date(k.last_used_at).toLocaleDateString()}</span>
                      )}
                    </div>
                  </div>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => handleDelete(k.id, k.name)}
                    className="text-red-500 hover:text-red-600 hover:bg-red-500/10 shrink-0"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};
