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
import { Layers, ChevronRight, Lock, Globe, RefreshCw } from 'lucide-react-native';
import { getSubjectColor } from '@qbank/shared';
import { useAuth } from '../../src/contexts/AuthContext';
import { useTheme } from '../../src/contexts/ThemeContext';
import { useAsync } from '../../src/hooks/useAsync';
import { qbankApi } from '../../src/lib/supabase';
import { Card } from '../../src/components/ui/Card';
import { LoadingView } from '../../src/components/ui/LoadingView';
import { EmptyState } from '../../src/components/ui/EmptyState';
import { ShareLinkActions } from '../../src/components/common/ShareLinkActions';

export default function SubjectsScreen() {
  const { isAdmin } = useAuth();
  const { colors, isDark } = useTheme();
  const router = useRouter();

  const {
    data: subjects,
    loading,
    refreshing,
    refetch,
  } = useAsync(() => qbankApi.getSubjectMetas(), [], 'subjects:all');

  if (loading) {
    return <LoadingView message="Loading subjects..." />;
  }

  return (
    <ScrollView
      style={[styles.screen, { backgroundColor: colors.background }]}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={refetch} tintColor={colors.primary} />
      }
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
        <Text style={[styles.subtitle, { color: colors.mutedForeground, flex: 1 }]}>
          Browse all academic subjects and explore curated chapters and questions.
        </Text>
        <TouchableOpacity
          onPress={refetch}
          disabled={refreshing}
          hitSlop={8}
          style={{
            padding: 8,
            borderRadius: 10,
            borderWidth: 1,
            borderColor: colors.border,
            backgroundColor: colors.card,
          }}
          accessibilityLabel="Refresh subjects"
        >
          <RefreshCw size={15} color={colors.primary} />
        </TouchableOpacity>
      </View>

      {(subjects || []).length > 0 ? (
        <View style={styles.list}>
          {(subjects || []).map((subject) => {
            const subjectTint = getSubjectColor(subject.slug, isDark);
            return (
              <TouchableOpacity
                key={subject.id}
                activeOpacity={0.8}
                onPress={() => router.push(`/subjects/${subject.slug}` as never)}
              >
                <Card style={styles.card}>
                  <View style={styles.row}>
                    <View
                      style={[
                        styles.iconBox,
                        { backgroundColor: `${subjectTint}1F` },
                      ]}
                    >
                      <Text style={styles.emoji}>{subject.icon || '📚'}</Text>
                    </View>
                    <View style={styles.info}>
                      <Text style={[styles.name, { color: colors.foreground }]}>
                        {subject.name}
                      </Text>
                      {subject.description ? (
                        <Text
                          style={[styles.desc, { color: colors.mutedForeground }]}
                          numberOfLines={2}
                        >
                          {subject.description}
                        </Text>
                      ) : null}
                      <View style={styles.badgeRow}>
                        <View
                          style={[
                            styles.countPill,
                            { backgroundColor: `${subjectTint}18`, borderColor: `${subjectTint}40` },
                          ]}
                        >
                          <Layers size={12} color={subjectTint} />
                          <Text style={[styles.countText, { color: subjectTint }]}>
                            {subject.chapterCount}{' '}
                            {subject.chapterCount === 1 ? 'Chapter' : 'Chapters'}
                          </Text>
                        </View>
                        {isAdmin && subject.access_mode ? (
                          <View
                            style={[
                              styles.countPill,
                              subject.access_mode === 'public'
                                ? { backgroundColor: 'rgba(16,185,129,0.12)', borderColor: 'rgba(16,185,129,0.35)' }
                                : { backgroundColor: 'rgba(245,158,11,0.12)', borderColor: 'rgba(245,158,11,0.35)' },
                            ]}
                          >
                            {subject.access_mode === 'public' ? (
                              <Globe size={11} color="#10B981" />
                            ) : (
                              <Lock size={11} color="#F59E0B" />
                            )}
                            <Text
                              style={[
                                styles.countText,
                                { color: subject.access_mode === 'public' ? '#10B981' : '#F59E0B' },
                              ]}
                            >
                              {subject.access_mode === 'public' ? 'Public' : 'Restricted'}
                            </Text>
                          </View>
                        ) : null}
                      </View>
                    </View>
                    <View style={{ alignItems: 'flex-end', gap: 6 }}>
                      <ShareLinkActions
                        path={`/subjects/${subject.slug}`}
                        label={subject.name}
                        size={15}
                      />
                      <ChevronRight size={18} color={colors.mutedForeground} />
                    </View>
                  </View>
                </Card>
              </TouchableOpacity>
            );
          })}
        </View>
      ) : (
        <EmptyState
          icon={Lock}
          title={isAdmin ? 'No Subjects Yet' : 'No Subjects Assigned Yet'}
          description={
            isAdmin
              ? 'Subjects will appear here once added from the Web Admin Panel.'
              : 'Your account does not have access to any subjects yet. Ask an admin to grant you access.'
          }
        />
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: 16, gap: 14, paddingBottom: 32 },
  subtitle: { fontSize: 13, lineHeight: 19 },
  list: { gap: 12 },
  card: { padding: 16 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  iconBox: {
    width: 52,
    height: 52,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emoji: { fontSize: 26 },
  info: { flex: 1, gap: 4 },
  name: { fontSize: 17, fontWeight: '700' },
  desc: { fontSize: 13, lineHeight: 18 },
  badgeRow: { flexDirection: 'row', marginTop: 4 },
  countPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
  },
  countText: { fontSize: 11, fontWeight: '600' },
});
