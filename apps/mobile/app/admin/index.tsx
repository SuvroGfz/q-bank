import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  StyleSheet,
  Alert,
} from 'react-native';
import { useRouter } from 'expo-router';
import {
  Users,
  UserCheck,
  UserX,
  Lock,
  Layers,
  ChevronRight,
  AlertCircle,
  BookOpen,
  Settings,
  RefreshCw,
  Image as ImageIcon,
} from 'lucide-react-native';
import type { AdminProfileRow, SubjectWithAccessMeta } from '@qbank/shared';
import { useAuth } from '../../src/contexts/AuthContext';
import { useTheme } from '../../src/contexts/ThemeContext';
import { accessApi } from '../../src/lib/supabase';
import {
  invalidateMobileAndServerCaches,
  mobileAdminApi,
  type MobileContentInsights,
} from '../../src/lib/admin';
import { Card } from '../../src/components/ui/Card';
import { LoadingView } from '../../src/components/ui/LoadingView';
import { EmptyState } from '../../src/components/ui/EmptyState';

export default function AdminDashboardScreen() {
  const { isAdmin } = useAuth();
  const { colors } = useTheme();
  const router = useRouter();

  const [profiles, setProfiles] = useState<AdminProfileRow[]>([]);
  const [subjects, setSubjects] = useState<SubjectWithAccessMeta[]>([]);
  const [insights, setInsights] = useState<MobileContentInsights | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [flushing, setFlushing] = useState(false);

  const load = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    try {
      const [pList, sList, contentStats] = await Promise.all([
        accessApi.listProfiles(),
        accessApi.listSubjectsWithAccess(),
        mobileAdminApi.getContentInsights(),
      ]);
      setProfiles(pList);
      setSubjects(sList);
      setInsights(contentStats);
    } catch {
      // Non-blocking fallback
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    if (isAdmin) void load();
  }, [isAdmin, load]);

  const handleFlushCache = async () => {
    setFlushing(true);
    try {
      const serverCleared = await invalidateMobileAndServerCaches('all');
      Alert.alert(
        'Cache Cleared',
        serverCleared
          ? 'Both mobile app cache and backend server cache have been evicted.'
          : 'Mobile app cache cleared (server invalidation skipped or offline).'
      );
    } finally {
      setFlushing(false);
    }
  };

  if (!isAdmin) {
    return (
      <View style={[styles.screen, { backgroundColor: colors.background }]}>
        <EmptyState
          icon={AlertCircle}
          title="Access Denied"
          description="Only administrators can access the Admin Console."
        />
      </View>
    );
  }

  if (loading) {
    return <LoadingView message="Loading admin insights..." />;
  }

  const activeUsers = profiles.filter((p) => (p.status || 'active') === 'active').length;
  const disabledUsers = profiles.filter((p) => p.status === 'disabled').length;
  const admins = profiles.filter((p) => p.role === 'admin').length;
  const restrictedSubjects = subjects.filter((s) => s.access_mode === 'restricted').length;
  const totalArtboards =
    (insights?.questionArtboards || 0) + (insights?.solutionArtboards || 0);

  return (
    <ScrollView
      style={[styles.screen, { backgroundColor: colors.background }]}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={() => load(true)} tintColor={colors.primary} />
      }
    >
      <Text style={[styles.subtitle, { color: colors.mutedForeground }]}>
        Full mobile control over users, roles, subject access, syllabus content, MCP keys, and cache eviction.
      </Text>

      {/* KPI Grid */}
      <View style={styles.kpiGrid}>
        <Card style={styles.kpiCard}>
          <Users size={18} color={colors.primary} />
          <Text style={[styles.kpiValue, { color: colors.foreground }]}>{profiles.length}</Text>
          <Text style={[styles.kpiLabel, { color: colors.mutedForeground }]}>
            Users ({admins} admin{admins !== 1 ? 's' : ''})
          </Text>
        </Card>
        <Card style={styles.kpiCard}>
          <UserCheck size={18} color="#10B981" />
          <Text style={[styles.kpiValue, { color: colors.foreground }]}>{activeUsers}</Text>
          <Text style={[styles.kpiLabel, { color: colors.mutedForeground }]}>Active Users</Text>
        </Card>
        <Card style={styles.kpiCard}>
          <UserX size={18} color="#F43F5E" />
          <Text style={[styles.kpiValue, { color: colors.foreground }]}>{disabledUsers}</Text>
          <Text style={[styles.kpiLabel, { color: colors.mutedForeground }]}>Disabled Users</Text>
        </Card>
        <Card style={styles.kpiCard}>
          <Layers size={18} color="#3B82F6" />
          <Text style={[styles.kpiValue, { color: colors.foreground }]}>{subjects.length}</Text>
          <Text style={[styles.kpiLabel, { color: colors.mutedForeground }]}>
            Subjects ({restrictedSubjects} locked)
          </Text>
        </Card>
      </View>

      {/* Content Insights */}
      {insights ? (
        <Card style={styles.infoCard}>
          <View style={styles.infoRow}>
            <ImageIcon size={16} color={colors.primary} />
            <Text style={[styles.infoTitle, { color: colors.foreground }]}>
              Content Breakdown
            </Text>
          </View>
          <Text style={{ fontSize: 12, color: colors.mutedForeground }}>
            {insights.subjects} Subjects • {insights.chapters} Chapters • {insights.subchapters} Topics • {insights.questions} Questions • {totalArtboards} Diagrams ({insights.questionArtboards} Q / {insights.solutionArtboards} Sol)
          </Text>
          {insights.questions > 0 ? (
            <>
              <View style={[styles.diffBar, { backgroundColor: colors.muted }]}>
                <View style={{ flex: insights.easy, backgroundColor: '#10B981' }} />
                <View style={{ flex: insights.medium, backgroundColor: '#F59E0B' }} />
                <View style={{ flex: insights.hard, backgroundColor: '#F43F5E' }} />
              </View>
              <Text style={{ fontSize: 11, color: colors.mutedForeground }}>
                Easy: {insights.easy} • Medium: {insights.medium} • Hard: {insights.hard}
              </Text>
            </>
          ) : null}
        </Card>
      ) : null}

      {/* Management Actions */}
      <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Admin Controls</Text>

      <TouchableOpacity activeOpacity={0.8} onPress={() => router.push('/admin/users' as never)}>
        <Card style={styles.actionCard}>
          <View style={[styles.actionIcon, { backgroundColor: 'rgba(245, 158, 11, 0.14)' }]}>
            <Users size={22} color="#F59E0B" />
          </View>
          <View style={styles.actionInfo}>
            <Text style={[styles.actionTitle, { color: colors.foreground }]}>Users &amp; Roles</Text>
            <Text style={[styles.actionSub, { color: colors.mutedForeground }]}>
              Toggle Admin/User role, disable accounts, and manage each user&apos;s subjects.
            </Text>
          </View>
          <ChevronRight size={20} color={colors.mutedForeground} />
        </Card>
      </TouchableOpacity>

      <TouchableOpacity activeOpacity={0.8} onPress={() => router.push('/admin/access' as never)}>
        <Card style={styles.actionCard}>
          <View style={[styles.actionIcon, { backgroundColor: 'rgba(13, 148, 136, 0.14)' }]}>
            <Lock size={22} color={colors.primary} />
          </View>
          <View style={styles.actionInfo}>
            <Text style={[styles.actionTitle, { color: colors.foreground }]}>Subject Access Control</Text>
            <Text style={[styles.actionSub, { color: colors.mutedForeground }]}>
              Switch subjects between Public &amp; Restricted and grant/revoke student access.
            </Text>
          </View>
          <ChevronRight size={20} color={colors.mutedForeground} />
        </Card>
      </TouchableOpacity>

      <TouchableOpacity activeOpacity={0.8} onPress={() => router.push('/admin/content' as never)}>
        <Card style={styles.actionCard}>
          <View style={[styles.actionIcon, { backgroundColor: 'rgba(59, 130, 246, 0.14)' }]}>
            <BookOpen size={22} color="#3B82F6" />
          </View>
          <View style={styles.actionInfo}>
            <Text style={[styles.actionTitle, { color: colors.foreground }]}>Content Management</Text>
            <Text style={[styles.actionSub, { color: colors.mutedForeground }]}>
              Create, edit, or delete subjects, chapters, topics, theory, formulas, and questions.
            </Text>
          </View>
          <ChevronRight size={20} color={colors.mutedForeground} />
        </Card>
      </TouchableOpacity>

      <TouchableOpacity activeOpacity={0.8} onPress={() => router.push('/admin/settings' as never)}>
        <Card style={styles.actionCard}>
          <View style={[styles.actionIcon, { backgroundColor: 'rgba(16, 185, 129, 0.14)' }]}>
            <Settings size={22} color="#10B981" />
          </View>
          <View style={styles.actionInfo}>
            <Text style={[styles.actionTitle, { color: colors.foreground }]}>MCP Settings &amp; API Keys</Text>
            <Text style={[styles.actionSub, { color: colors.mutedForeground }]}>
              Generate/revoke MCP API keys and copy/share the updated AI Agent skill.
            </Text>
          </View>
          <ChevronRight size={20} color={colors.mutedForeground} />
        </Card>
      </TouchableOpacity>

      {/* Cache Flush */}
      <TouchableOpacity
        disabled={flushing}
        activeOpacity={0.85}
        onPress={handleFlushCache}
        style={[
          styles.flushBtn,
          { borderColor: colors.border, backgroundColor: colors.card, opacity: flushing ? 0.6 : 1 },
        ]}
      >
        <RefreshCw size={15} color={colors.primary} />
        <Text style={[styles.flushBtnText, { color: colors.foreground }]}>
          {flushing ? 'Flushing Caches…' : 'Flush App & Server Cache'}
        </Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: 16, gap: 14, paddingBottom: 32 },
  subtitle: { fontSize: 13, lineHeight: 19 },
  kpiGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  kpiCard: { width: '48.3%', padding: 14, gap: 6 },
  kpiValue: { fontSize: 24, fontWeight: '700' },
  kpiLabel: { fontSize: 12 },
  sectionTitle: { fontSize: 15, fontWeight: '700', marginTop: 4 },
  actionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    gap: 14,
  },
  actionIcon: {
    width: 46,
    height: 46,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionInfo: { flex: 1, gap: 3 },
  actionTitle: { fontSize: 15, fontWeight: '700' },
  actionSub: { fontSize: 12, lineHeight: 17 },
  infoCard: { padding: 14, gap: 8 },
  infoRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  infoTitle: { fontSize: 14, fontWeight: '700' },
  diffBar: { flexDirection: 'row', height: 8, borderRadius: 999, overflow: 'hidden' },
  flushBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
    marginTop: 4,
  },
  flushBtnText: { fontSize: 13, fontWeight: '700' },
});
