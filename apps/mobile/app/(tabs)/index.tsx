import React from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  StyleSheet,
} from 'react-native';
import { useRouter } from 'expo-router';
import {
  BookOpen,
  Layers,
  CheckCircle2,
  ArrowRight,
  Sparkles,
  Clock,
  FileQuestion,
  Shield,
  RefreshCw,
} from 'lucide-react-native';
import { useTheme } from '../../src/contexts/ThemeContext';
import { useAuth } from '../../src/contexts/AuthContext';
import { useAsync } from '../../src/hooks/useAsync';
import { qbankApi } from '../../src/lib/supabase';
import { StatCard } from '../../src/components/ui/StatCard';
import { Card } from '../../src/components/ui/Card';
import { LoadingView } from '../../src/components/ui/LoadingView';
import { DifficultyBadge } from '../../src/components/common/DifficultyBadge';
import { MathText } from '../../src/components/common/MathText';

export default function HomeScreen() {
  const { colors } = useTheme();
  const { isAdmin } = useAuth();
  const router = useRouter();

  const {
    data: stats,
    loading: loadingStats,
    refreshing: refreshingStats,
    refetch: refetchStats,
  } = useAsync(() => qbankApi.getOverallStats(), [], 'home:stats');

  const {
    data: recentSubjects,
    loading: loadingSubjects,
    refreshing: refreshingSubjects,
    refetch: refetchSubjects,
  } = useAsync(() => qbankApi.getRecentSubjects(4), [], 'home:recentSubjects');

  const {
    data: recentQuestions,
    refreshing: refreshingQuestions,
    refetch: refetchQuestions,
  } = useAsync(() => qbankApi.getRecentQuestions(5), [], 'home:recentQuestions');

  const onRefresh = async () => {
    await Promise.all([refetchStats(), refetchSubjects(), refetchQuestions()]);
  };

  if (loadingStats && loadingSubjects) {
    return <LoadingView message="Loading dashboard..." />;
  }

  return (
    <ScrollView
      style={[styles.screen, { backgroundColor: colors.background }]}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={refreshingStats || refreshingSubjects || refreshingQuestions}
          onRefresh={onRefresh}
          tintColor={colors.primary}
        />
      }
    >
      {/* Header */}
      <View style={styles.headerRow}>
        <View style={styles.headerLeft}>
          <Text style={[styles.title, { color: colors.foreground }]}>QBank Dashboard</Text>
          <Text style={[styles.subtitle, { color: colors.mutedForeground }]}>
            Recently added subjects, chapters & questions
          </Text>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <TouchableOpacity
            onPress={onRefresh}
            disabled={refreshingStats || refreshingSubjects || refreshingQuestions}
            hitSlop={8}
            style={{
              padding: 7,
              borderRadius: 10,
              borderWidth: 1,
              borderColor: colors.border,
              backgroundColor: colors.card,
            }}
            accessibilityLabel="Refresh dashboard"
          >
            <RefreshCw size={15} color={colors.primary} />
          </TouchableOpacity>
          {isAdmin ? (
            <TouchableOpacity
              onPress={() => router.push('/(tabs)/profile')}
              style={styles.adminPill}
            >
              <Shield size={12} color="#D97706" />
              <Text style={styles.adminPillText}>Admin</Text>
            </TouchableOpacity>
          ) : null}
        </View>
      </View>

      {/* Stats */}
      <View style={styles.statsStack}>
        <StatCard
          label="Total Subjects"
          value={stats?.totalSubjects || 0}
          subtext="Academic subjects"
          icon={Layers}
          tone="primary"
          loading={loadingStats || refreshingStats}
        />
        <StatCard
          label="Curated Chapters"
          value={stats?.totalChapters || 0}
          subtext="Covering core syllabus topics"
          icon={BookOpen}
          tone="accent"
          loading={loadingStats || refreshingStats}
        />
        <StatCard
          label="Step-by-Step Questions"
          value={stats?.totalQuestions || 0}
          subtext="With KaTeX LaTeX equations"
          icon={CheckCircle2}
          tone="secondary"
          loading={loadingStats || refreshingStats}
        />
      </View>

      {/* Recent Subjects */}
      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <View style={styles.sectionTitleRow}>
            <Sparkles size={18} color={colors.primary} />
            <Text style={[styles.sectionTitle, { color: colors.foreground }]}>
              Recent Subjects
            </Text>
          </View>
          <TouchableOpacity
            onPress={() => router.push('/(tabs)/subjects')}
            style={styles.viewAllBtn}
          >
            <Text style={[styles.viewAllText, { color: colors.primary }]}>View All</Text>
            <ArrowRight size={14} color={colors.primary} />
          </TouchableOpacity>
        </View>

        {(recentSubjects || []).length > 0 ? (
          <View style={styles.listStack}>
            {(recentSubjects || []).map((s) => (
              <TouchableOpacity
                key={s.id}
                activeOpacity={0.8}
                onPress={() => router.push(`/subjects/${s.slug}` as never)}
              >
                <Card style={styles.subjectCard}>
                  <View style={[styles.subjectIcon, { backgroundColor: 'rgba(13, 148, 136, 0.12)' }]}>
                    <Text style={styles.emoji}>{s.icon || '📚'}</Text>
                  </View>
                  <View style={styles.subjectInfo}>
                    <Text style={[styles.subjectName, { color: colors.foreground }]} numberOfLines={1}>
                      {s.name}
                    </Text>
                    {s.description ? (
                      <Text
                        style={[styles.subjectDesc, { color: colors.mutedForeground }]}
                        numberOfLines={1}
                      >
                        {s.description}
                      </Text>
                    ) : null}
                  </View>
                  <ArrowRight size={16} color={colors.mutedForeground} />
                </Card>
              </TouchableOpacity>
            ))}
          </View>
        ) : (
          <Card>
            <Text style={[styles.emptyText, { color: colors.mutedForeground }]}>
              No subjects yet. Create one from the Web Admin Panel.
            </Text>
          </Card>
        )}
      </View>

      {/* Recent Questions */}
      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <View style={styles.sectionTitleRow}>
            <Clock size={18} color={colors.secondary} />
            <Text style={[styles.sectionTitle, { color: colors.foreground }]}>
              Recent Questions
            </Text>
          </View>
        </View>

        {(recentQuestions || []).length > 0 ? (
          <View style={styles.listStack}>
            {(recentQuestions || []).map((q) => {
              const target =
                q.subject_slug && q.chapter_slug && q.subchapter_slug
                  ? `/subjects/${q.subject_slug}/${q.chapter_slug}/${q.subchapter_slug}/q/${q.order}`
                  : `/q/${q.short_id}`;

              return (
                <TouchableOpacity
                  key={q.id}
                  activeOpacity={0.85}
                  onPress={() => router.push(target as never)}
                >
                  <Card style={styles.questionCard}>
                    <View style={styles.qTop}>
                      <View style={styles.qTopLeft}>
                        <FileQuestion size={15} color={colors.primary} />
                        <Text style={[styles.qNum, { color: colors.primary }]}>Q{q.order}</Text>
                        <DifficultyBadge difficulty={q.difficulty} />
                      </View>
                      <ArrowRight size={15} color={colors.mutedForeground} />
                    </View>
                    {q.subject_name ? (
                      <Text style={[styles.qBread, { color: colors.mutedForeground }]} numberOfLines={1}>
                        {q.subject_name} • {q.chapter_name} • {q.subchapter_name}
                      </Text>
                    ) : null}
                    <View pointerEvents="none">
                      <MathText fontSize={14}>{q.question_text}</MathText>
                    </View>
                  </Card>
                </TouchableOpacity>
              );
            })}
          </View>
        ) : (
          <Card>
            <Text style={[styles.emptyText, { color: colors.mutedForeground }]}>
              No questions added yet.
            </Text>
          </Card>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: 16, gap: 20, paddingBottom: 32 },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  headerLeft: { flex: 1 },
  title: { fontSize: 22, fontWeight: '800' },
  subtitle: { fontSize: 13, marginTop: 2 },
  adminPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: 'rgba(245, 158, 11, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.35)',
  },
  adminPillText: { fontSize: 11, fontWeight: '700', color: '#D97706' },
  statsStack: { gap: 10 },
  section: { gap: 10 },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  sectionTitle: { fontSize: 17, fontWeight: '700' },
  viewAllBtn: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  viewAllText: { fontSize: 13, fontWeight: '600' },
  listStack: { gap: 10 },
  subjectCard: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14 },
  subjectIcon: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emoji: { fontSize: 22 },
  subjectInfo: { flex: 1 },
  subjectName: { fontSize: 15, fontWeight: '700' },
  subjectDesc: { fontSize: 12, marginTop: 2 },
  questionCard: { gap: 8, padding: 14 },
  qTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  qTopLeft: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  qNum: { fontSize: 13, fontWeight: '700' },
  qBread: { fontSize: 11, fontWeight: '500' },
  emptyText: { fontSize: 13, textAlign: 'center', paddingVertical: 8 },
});
