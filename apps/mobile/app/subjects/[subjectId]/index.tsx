import React, { useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  StyleSheet,
} from 'react-native';
import { useLocalSearchParams, useNavigation, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChevronRight, HelpCircle, BookOpen, RefreshCw } from 'lucide-react-native';
import { useTheme } from '../../../src/contexts/ThemeContext';
import { useAsync } from '../../../src/hooks/useAsync';
import { qbankApi } from '../../../src/lib/supabase';
import { Card } from '../../../src/components/ui/Card';
import { LoadingView } from '../../../src/components/ui/LoadingView';
import { EmptyState } from '../../../src/components/ui/EmptyState';
import { ShareLinkActions } from '../../../src/components/common/ShareLinkActions';

export default function SubjectDetailScreen() {
  const { subjectId } = useLocalSearchParams<{ subjectId: string }>();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const router = useRouter();

  const {
    data: subject,
    loading: loadingSubject,
    refetch: refetchSubject,
  } = useAsync(
    () => (subjectId ? qbankApi.getSubjectBySlug(subjectId) : Promise.resolve(null)),
    [subjectId],
    subjectId ? `subject:${subjectId}` : null
  );

  const {
    data: chapters,
    loading: loadingChapters,
    refreshing,
    refetch: refetchChapters,
  } = useAsync(
    () => (subjectId ? qbankApi.getChaptersForSubject(subjectId) : Promise.resolve([])),
    [subjectId],
    subjectId ? `chapters:${subjectId}` : null
  );

  useEffect(() => {
    if (subject?.name) {
      navigation.setOptions({ title: subject.name });
    }
  }, [subject?.name, navigation]);

  if (loadingSubject || loadingChapters) {
    return <LoadingView message="Loading chapters..." />;
  }

  if (!subject) {
    return (
      <View style={[styles.screen, { backgroundColor: colors.background, padding: 16 }]}>
        <EmptyState
          icon={HelpCircle}
          title="Subject Not Found"
          description={`We could not locate "${subjectId}".`}
          actionLabel="Back to Subjects"
          onAction={() => router.replace('/(tabs)/subjects')}
        />
      </View>
    );
  }

  return (
    <ScrollView
      style={[styles.screen, { backgroundColor: colors.background }]}
      contentContainerStyle={[styles.content, { paddingBottom: 32 + insets.bottom }]}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={async () => {
            await Promise.all([refetchSubject(), refetchChapters()]);
          }}
          tintColor={colors.primary}
        />
      }
    >
      {/* Subject Banner */}
      <Card style={styles.banner}>
        <Text style={styles.emoji}>{subject.icon || '📚'}</Text>
        <View style={styles.bannerText}>
          <Text style={[styles.bannerTitle, { color: colors.foreground }]}>{subject.name}</Text>
          {subject.description ? (
            <Text style={[styles.bannerDesc, { color: colors.mutedForeground }]}>
              {subject.description}
            </Text>
          ) : null}
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 6 }}>
            <ShareLinkActions path={`/subjects/${subject.slug}`} label={subject.name} size={15} />
            <TouchableOpacity
              onPress={async () => {
                await Promise.all([refetchSubject(), refetchChapters()]);
              }}
              disabled={refreshing}
              hitSlop={8}
              style={{ padding: 4 }}
              accessibilityLabel="Refresh subject"
            >
              <RefreshCw size={15} color={colors.primary} />
            </TouchableOpacity>
          </View>
        </View>
      </Card>

      <Text style={[styles.sectionHeading, { color: colors.foreground }]}>
        Chapters ({(chapters || []).length})
      </Text>

      {(chapters || []).length > 0 ? (
        <View style={styles.list}>
          {(chapters || []).map((ch, idx) => (
            <TouchableOpacity
              key={ch.id}
              activeOpacity={0.8}
              onPress={() => router.push(`/subjects/${subject.slug}/${ch.slug}` as never)}
            >
              <Card style={styles.card}>
                <View style={styles.row}>
                  <View style={[styles.numBox, { backgroundColor: 'rgba(13, 148, 136, 0.12)' }]}>
                    <Text style={[styles.numText, { color: colors.primary }]}>{idx + 1}</Text>
                  </View>
                  <View style={styles.info}>
                    <Text style={[styles.name, { color: colors.foreground }]}>{ch.name}</Text>
                    {ch.description ? (
                      <Text
                        style={[styles.desc, { color: colors.mutedForeground }]}
                        numberOfLines={2}
                      >
                        {ch.description}
                      </Text>
                    ) : null}
                    <Text style={[styles.meta, { color: colors.primary }]}>
                      {ch.subchapterCount} {ch.subchapterCount === 1 ? 'Topic' : 'Topics'}
                    </Text>
                  </View>
                  <View style={{ alignItems: 'flex-end', gap: 4 }}>
                    <ShareLinkActions
                      path={`/subjects/${subject.slug}/${ch.slug}`}
                      label={ch.name}
                      size={14}
                    />
                    <ChevronRight size={18} color={colors.mutedForeground} />
                  </View>
                </View>
              </Card>
            </TouchableOpacity>
          ))}
        </View>
      ) : (
        <EmptyState
          icon={BookOpen}
          title="No Chapters Yet"
          description="Chapters for this subject will appear here."
        />
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: 16, gap: 14, paddingBottom: 32 },
  banner: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  emoji: { fontSize: 32 },
  bannerText: { flex: 1, gap: 2 },
  bannerTitle: { fontSize: 20, fontWeight: '800' },
  bannerDesc: { fontSize: 13, lineHeight: 18 },
  sectionHeading: { fontSize: 16, fontWeight: '700', marginTop: 4 },
  list: { gap: 10 },
  card: { padding: 14 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  numBox: {
    width: 40,
    height: 40,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  numText: { fontSize: 15, fontWeight: '700' },
  info: { flex: 1, gap: 3 },
  name: { fontSize: 15, fontWeight: '700' },
  desc: { fontSize: 12, lineHeight: 17 },
  meta: { fontSize: 12, fontWeight: '600', marginTop: 2 },
});
