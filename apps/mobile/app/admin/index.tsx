import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  StyleSheet,
  Linking,
} from 'react-native';
import { useRouter } from 'expo-router';
import {
  Users,
  Shield,
  UserCheck,
  UserX,
  Lock,
  Layers,
  ChevronRight,
  ExternalLink,
  AlertCircle,
} from 'lucide-react-native';
import type { AdminProfileRow, SubjectWithAccessMeta } from '@qbank/shared';
import { useAuth } from '../../src/contexts/AuthContext';
import { useTheme } from '../../src/contexts/ThemeContext';
import { accessApi, qbankApi } from '../../src/lib/supabase';
import { Card } from '../../src/components/ui/Card';
import { LoadingView } from '../../src/components/ui/LoadingView';
import { EmptyState } from '../../src/components/ui/EmptyState';

export default function AdminDashboardScreen() {
  const { isAdmin } = useAuth();
  const { colors } = useTheme();
  const router = useRouter();
  const webUrl = process.env.EXPO_PUBLIC_WEB_URL || 'https://qbank-neon.vercel.app';

  const [profiles, setProfiles] = useState<AdminProfileRow[]>([]);
  const [subjects, setSubjects] = useState<SubjectWithAccessMeta[]>([]);
  const [totalQuestions, setTotalQuestions] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    try {
      const [pList, sList, stats] = await Promise.all([
        accessApi.listProfiles(),
        accessApi.listSubjectsWithAccess(),
        qbankApi.getOverallStats(),
      ]);
      setProfiles(pList);
      setSubjects(sList);
      setTotalQuestions(stats.totalQuestions);
    } catch {
      // Non-blocking fallback
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    if (isAdmin) load();
  }, [isAdmin, load]);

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

  return (
    <ScrollView
      style={[styles.screen, { backgroundColor: colors.background }]}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={() => load(true)} tintColor={colors.primary} />
      }
    >
      <Text style={[styles.subtitle, { color: colors.mutedForeground }]}>
        Monitor users, manage roles, and control per-subject access across QBank.
      </Text>

      {/* KPI Grid */}
      <View style={styles.kpiGrid}>
        <Card style={styles.kpiCard}>
          <Users size={18} color={colors.primary} />
          <Text style={[styles.kpiValue, { color: colors.foreground }]}>{profiles.length}</Text>
          <Text style={[styles.kpiLabel, { color: colors.mutedForeground }]}>
            Total Users ({admins} admin{admins !== 1 ? 's' : ''})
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
            Subjects ({restrictedSubjects} restricted)
          </Text>
        </Card>
      </View>

      {/* Quick Actions */}
      <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Management</Text>

      <TouchableOpacity
        activeOpacity={0.8}
        onPress={() => router.push('/admin/users' as never)}
      >
        <Card style={styles.actionCard}>
          <View style={[styles.actionIcon, { backgroundColor: 'rgba(245, 158, 11, 0.14)' }]}>
            <Users size={22} color="#F59E0B" />
          </View>
          <View style={styles.actionInfo}>
            <Text style={[styles.actionTitle, { color: colors.foreground }]}>
              Users &amp; Roles
            </Text>
            <Text style={[styles.actionSub, { color: colors.mutedForeground }]}>
              View all users, toggle Admin/User role, disable accounts, and manage their subjects.
            </Text>
          </View>
          <ChevronRight size={20} color={colors.mutedForeground} />
        </Card>
      </TouchableOpacity>

      <TouchableOpacity
        activeOpacity={0.8}
        onPress={() => router.push('/admin/access' as never)}
      >
        <Card style={styles.actionCard}>
          <View style={[styles.actionIcon, { backgroundColor: 'rgba(13, 148, 136, 0.14)' }]}>
            <Lock size={22} color={colors.primary} />
          </View>
          <View style={styles.actionInfo}>
            <Text style={[styles.actionTitle, { color: colors.foreground }]}>
              Subject Access Control
            </Text>
            <Text style={[styles.actionSub, { color: colors.mutedForeground }]}>
              Switch subjects between Public &amp; Restricted and pick which students have access.
            </Text>
          </View>
          <ChevronRight size={20} color={colors.mutedForeground} />
        </Card>
      </TouchableOpacity>

      <Card style={styles.infoCard}>
        <View style={styles.infoRow}>
          <Shield size={16} color={colors.primary} />
          <Text style={[styles.infoTitle, { color: colors.foreground }]}>
            Question Bank Total: {totalQuestions}
          </Text>
        </View>
        <TouchableOpacity
          activeOpacity={0.8}
          onPress={() => Linking.openURL(`${webUrl}/admin`)}
          style={[styles.webBtn, { borderColor: colors.border }]}
        >
          <ExternalLink size={14} color={colors.mutedForeground} />
          <Text style={[styles.webBtnText, { color: colors.mutedForeground }]}>
            Open Web Admin for Content &amp; MCP Keys
          </Text>
        </TouchableOpacity>
      </Card>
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
  infoCard: { padding: 16, gap: 12 },
  infoRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  infoTitle: { fontSize: 13, fontWeight: '600' },
  webBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
  },
  webBtnText: { fontSize: 12, fontWeight: '600' },
});
