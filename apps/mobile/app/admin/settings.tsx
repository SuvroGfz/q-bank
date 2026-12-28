import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TextInput,
  TouchableOpacity,
  RefreshControl,
  Alert,
  Share,
  StyleSheet,
} from 'react-native';
import * as Clipboard from 'expo-clipboard';
import {
  Key,
  Plus,
  Trash2,
  Copy,
  Check,
  Shield,
  Sparkles,
  BookOpen,
  Share2,
  AlertCircle,
  Eye,
  EyeOff,
} from 'lucide-react-native';
import {
  QBANK_MCP_READ_TOOL_COUNT,
  QBANK_MCP_SKILL_MARKDOWN,
  QBANK_MCP_TOOL_COUNT,
  QBANK_MCP_WRITE_TOOL_COUNT,
} from '@qbank/shared';
import { useAuth } from '../../src/contexts/AuthContext';
import { useTheme } from '../../src/contexts/ThemeContext';
import { mobileAdminApi, type ApiKeyInfo } from '../../src/lib/admin';
import { getWebBaseUrl } from '../../src/lib/links';
import { Card } from '../../src/components/ui/Card';
import { LoadingView } from '../../src/components/ui/LoadingView';
import { EmptyState } from '../../src/components/ui/EmptyState';

export default function AdminSettingsScreen() {
  const { user, isAdmin } = useAuth();
  const { colors } = useTheme();
  const mcpUrl = `${getWebBaseUrl()}/api/mcp`;

  const [keys, setKeys] = useState<ApiKeyInfo[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [showCreate, setShowCreate] = useState(false);
  const [newKeyName, setNewKeyName] = useState('');
  const [allowWrite, setAllowWrite] = useState(true);
  const [creating, setCreating] = useState(false);
  const [newRawKey, setNewRawKey] = useState<string | null>(null);
  const [showRawKey, setShowRawKey] = useState(false);

  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [showSkillPreview, setShowSkillPreview] = useState(false);

  const copyText = async (id: string, value: string) => {
    await Clipboard.setStringAsync(value);
    setCopiedId(id);
    setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 2000);
  };

  const loadKeys = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      const list = await mobileAdminApi.listApiKeys();
      setKeys(list);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load API keys');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    if (isAdmin) void loadKeys();
  }, [isAdmin, loadKeys]);

  const handleCreateKey = async () => {
    if (!user?.id || !newKeyName.trim()) return;
    setCreating(true);
    setError(null);
    try {
      const perms = allowWrite ? ['read', 'write'] : ['read'];
      const rawKey = await mobileAdminApi.createApiKey(user.id, newKeyName.trim(), perms);
      setNewRawKey(rawKey);
      setShowRawKey(false);
      setNewKeyName('');
      setAllowWrite(true);
      setShowCreate(false);
      await loadKeys(true);
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Failed to create API key');
    } finally {
      setCreating(false);
    }
  };

  const handleDeleteKey = (key: ApiKeyInfo) => {
    Alert.alert(
      'Revoke API Key',
      `Revoke "${key.name}"? Integrations using it will stop working immediately.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Revoke',
          style: 'destructive',
          onPress: async () => {
            try {
              await mobileAdminApi.deleteApiKey(key.id);
              setKeys((prev) => prev.filter((k) => k.id !== key.id));
            } catch (err) {
              Alert.alert('Error', err instanceof Error ? err.message : 'Failed to revoke key');
            }
          },
        },
      ]
    );
  };

  const shareSkill = async () => {
    try {
      await Share.share({
        title: 'QBank MCP SKILL.md',
        message: QBANK_MCP_SKILL_MARKDOWN,
      });
    } catch {
      // cancelled
    }
  };

  if (!isAdmin) {
    return (
      <View style={[styles.screen, { backgroundColor: colors.background }]}>
        <EmptyState
          icon={AlertCircle}
          title="Access Denied"
          description="Only administrators can manage MCP settings and API keys."
        />
      </View>
    );
  }

  if (loading) {
    return <LoadingView message="Loading MCP settings..." />;
  }

  return (
    <ScrollView
      style={[styles.screen, { backgroundColor: colors.background }]}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => loadKeys(true)}
          tintColor={colors.primary}
        />
      }
    >
      {/* MCP Endpoint */}
      <Card style={styles.card}>
        <View style={styles.cardHeader}>
          <Shield size={18} color={colors.primary} />
          <Text style={[styles.cardTitle, { color: colors.foreground }]}>MCP Server Endpoint</Text>
        </View>
        <Text style={[styles.helper, { color: colors.mutedForeground }]}>
          Connect Claude, Cursor, or Antigravity using Authorization: Bearer &lt;key&gt; or X-API-Key: &lt;key&gt;.
        </Text>
        <View
          style={[
            styles.codeBox,
            { backgroundColor: colors.background, borderColor: colors.border },
          ]}
        >
          <Text style={[styles.codeText, { color: colors.foreground }]} selectable>
            {mcpUrl}
          </Text>
          <TouchableOpacity onPress={() => copyText('url', mcpUrl)} hitSlop={8}>
            {copiedId === 'url' ? (
              <Check size={16} color="#10B981" />
            ) : (
              <Copy size={16} color={colors.mutedForeground} />
            )}
          </TouchableOpacity>
        </View>
      </Card>

      {/* AI Agent Skill */}
      <Card style={styles.card}>
        <View style={styles.cardHeader}>
          <Sparkles size={18} color={colors.primary} />
          <Text style={[styles.cardTitle, { color: colors.foreground }]}>
            AI Agent Skill ({QBANK_MCP_TOOL_COUNT} Tools)
          </Text>
        </View>
        <Text style={[styles.helper, { color: colors.mutedForeground }]}>
          {QBANK_MCP_READ_TOOL_COUNT} read + {QBANK_MCP_WRITE_TOOL_COUNT} write tools — includes Question, Solution &amp; Theory artboards, access control, LaTeX, Bangla rules, and cache eviction.
        </Text>

        <View style={styles.btnRow}>
          <TouchableOpacity
            onPress={() => copyText('skill', QBANK_MCP_SKILL_MARKDOWN)}
            style={[styles.primaryBtn, { backgroundColor: colors.primary }]}
          >
            {copiedId === 'skill' ? (
              <Check size={14} color="#FFFFFF" />
            ) : (
              <Copy size={14} color="#FFFFFF" />
            )}
            <Text style={styles.primaryBtnText}>
              {copiedId === 'skill' ? 'Copied!' : 'Copy Skill'}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={shareSkill}
            style={[styles.outlineBtn, { borderColor: colors.border }]}
          >
            <Share2 size={14} color={colors.foreground} />
            <Text style={[styles.outlineBtnText, { color: colors.foreground }]}>Share</Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => setShowSkillPreview((v) => !v)}
            style={[styles.outlineBtn, { borderColor: colors.border }]}
          >
            <BookOpen size={14} color={colors.foreground} />
            <Text style={[styles.outlineBtnText, { color: colors.foreground }]}>
              {showSkillPreview ? 'Hide' : 'Preview'}
            </Text>
          </TouchableOpacity>
        </View>

        {showSkillPreview ? (
          <ScrollView
            nestedScrollEnabled
            style={[
              styles.previewBox,
              { backgroundColor: colors.background, borderColor: colors.border },
            ]}
          >
            <Text style={[styles.previewText, { color: colors.foreground }]} selectable>
              {QBANK_MCP_SKILL_MARKDOWN}
            </Text>
          </ScrollView>
        ) : null}
      </Card>

      {/* Newly created key */}
      {newRawKey ? (
        <Card style={[styles.card, { borderColor: '#F59E0B', borderWidth: 1 }]}>
          <Text style={[styles.cardTitle, { color: '#D97706' }]}>Save your API key now!</Text>
          <Text style={[styles.helper, { color: colors.mutedForeground }]}>
            Shown only once. Copy and store it securely.
          </Text>
          <View
            style={[
              styles.codeBox,
              { backgroundColor: colors.background, borderColor: 'rgba(245,158,11,0.4)' },
            ]}
          >
            <Text style={[styles.codeText, { color: colors.foreground }]} numberOfLines={2} selectable>
              {showRawKey ? newRawKey : `${newRawKey.substring(0, 8)}${'•'.repeat(24)}`}
            </Text>
            <TouchableOpacity onPress={() => setShowRawKey((v) => !v)} hitSlop={8}>
              {showRawKey ? (
                <EyeOff size={16} color={colors.mutedForeground} />
              ) : (
                <Eye size={16} color={colors.mutedForeground} />
              )}
            </TouchableOpacity>
            <TouchableOpacity onPress={() => copyText('newkey', newRawKey)} hitSlop={8}>
              {copiedId === 'newkey' ? (
                <Check size={16} color="#10B981" />
              ) : (
                <Copy size={16} color={colors.foreground} />
              )}
            </TouchableOpacity>
          </View>
          <TouchableOpacity onPress={() => setNewRawKey(null)}>
            <Text style={{ fontSize: 12, fontWeight: '600', color: colors.primary }}>
              Dismiss — I&apos;ve saved the key
            </Text>
          </TouchableOpacity>
        </Card>
      ) : null}

      {/* API Keys List */}
      <Card style={styles.card}>
        <View style={styles.cardHeaderBetween}>
          <View style={styles.cardHeader}>
            <Key size={18} color={colors.primary} />
            <Text style={[styles.cardTitle, { color: colors.foreground }]}>API Keys</Text>
          </View>
          <TouchableOpacity
            onPress={() => setShowCreate((v) => !v)}
            style={[styles.primaryBtn, { backgroundColor: colors.primary, paddingVertical: 6 }]}
          >
            <Plus size={14} color="#FFFFFF" />
            <Text style={styles.primaryBtnText}>New Key</Text>
          </TouchableOpacity>
        </View>

        {error ? (
          <Text style={{ fontSize: 12, color: '#F43F5E' }}>{error}</Text>
        ) : null}

        {showCreate ? (
          <View
            style={[
              styles.createBox,
              { backgroundColor: colors.background, borderColor: colors.border },
            ]}
          >
            <TextInput
              value={newKeyName}
              onChangeText={setNewKeyName}
              placeholder="Key name (e.g. Claude Web)"
              placeholderTextColor={colors.mutedForeground}
              style={[
                styles.input,
                { borderColor: colors.border, color: colors.foreground, backgroundColor: colors.card },
              ]}
            />
            <TouchableOpacity
              onPress={() => setAllowWrite((v) => !v)}
              style={styles.permToggle}
            >
              <View
                style={[
                  styles.checkbox,
                  {
                    borderColor: allowWrite ? colors.primary : colors.border,
                    backgroundColor: allowWrite ? colors.primary : 'transparent',
                  },
                ]}
              >
                {allowWrite ? <Check size={12} color="#FFFFFF" /> : null}
              </View>
              <Text style={[styles.helper, { color: colors.foreground }]}>
                Allow Write permission (create/update/delete &amp; access control)
              </Text>
            </TouchableOpacity>
            <View style={styles.btnRow}>
              <TouchableOpacity
                disabled={creating || !newKeyName.trim()}
                onPress={handleCreateKey}
                style={[
                  styles.primaryBtn,
                  { backgroundColor: colors.primary, opacity: creating || !newKeyName.trim() ? 0.5 : 1 },
                ]}
              >
                <Text style={styles.primaryBtnText}>{creating ? 'Creating…' : 'Generate Key'}</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => setShowCreate(false)}
                style={[styles.outlineBtn, { borderColor: colors.border }]}
              >
                <Text style={[styles.outlineBtnText, { color: colors.foreground }]}>Cancel</Text>
              </TouchableOpacity>
            </View>
          </View>
        ) : null}

        {keys.length === 0 ? (
          <Text style={[styles.helper, { color: colors.mutedForeground }]}>
            No API keys yet. Create one to connect AI agents to QBank.
          </Text>
        ) : (
          <View style={{ gap: 8 }}>
            {keys.map((k) => (
              <View
                key={k.id}
                style={[
                  styles.keyRow,
                  { borderColor: colors.border, backgroundColor: colors.background },
                ]}
              >
                <View style={{ flex: 1, gap: 3 }}>
                  <View style={styles.keyTitleRow}>
                    <Text style={[styles.keyName, { color: colors.foreground }]} numberOfLines={1}>
                      {k.name}
                    </Text>
                    {k.permissions.map((p) => (
                      <View
                        key={p}
                        style={[
                          styles.badge,
                          p === 'write'
                            ? { backgroundColor: 'rgba(245,158,11,0.14)' }
                            : { backgroundColor: 'rgba(13,148,136,0.14)' },
                        ]}
                      >
                        <Text
                          style={{
                            fontSize: 10,
                            fontWeight: '700',
                            color: p === 'write' ? '#D97706' : colors.primary,
                          }}
                        >
                          {p}
                        </Text>
                      </View>
                    ))}
                  </View>
                  <Text style={{ fontSize: 11, color: colors.mutedForeground }}>
                    {k.key_prefix}… • Created {new Date(k.created_at).toLocaleDateString()}
                  </Text>
                </View>
                <TouchableOpacity onPress={() => handleDeleteKey(k)} style={{ padding: 6 }}>
                  <Trash2 size={16} color="#F43F5E" />
                </TouchableOpacity>
              </View>
            ))}
          </View>
        )}
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: 16, gap: 14, paddingBottom: 40 },
  card: { padding: 14, gap: 10 },
  cardHeader: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  cardHeaderBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  cardTitle: { fontSize: 15, fontWeight: '700' },
  helper: { fontSize: 12, lineHeight: 17 },
  codeBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 10,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
  },
  codeText: { flex: 1, fontSize: 12, fontFamily: 'Inter_500Medium' },
  btnRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 9,
  },
  primaryBtnText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
  outlineBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 9,
    borderWidth: 1,
  },
  outlineBtnText: { fontSize: 12, fontWeight: '600' },
  previewBox: { maxHeight: 260, borderRadius: 10, borderWidth: 1, padding: 10 },
  previewText: { fontSize: 11, lineHeight: 16 },
  createBox: { borderWidth: 1, borderRadius: 10, padding: 12, gap: 10 },
  input: {
    borderWidth: 1,
    borderRadius: 9,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 13,
  },
  permToggle: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  checkbox: {
    width: 18,
    height: 18,
    borderRadius: 4,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  keyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 10,
    borderRadius: 10,
    borderWidth: 1,
  },
  keyTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
  keyName: { fontSize: 13, fontWeight: '700', flexShrink: 1 },
  badge: { paddingHorizontal: 6, paddingVertical: 1, borderRadius: 999 },
});
