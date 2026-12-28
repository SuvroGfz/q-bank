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
import {
  ChevronRight,
  HelpCircle,
  BookOpen,
  Lightbulb,
  Calculator,
  FileQuestion,
  RefreshCw,
} from 'lucide-react-native';
import { useTheme } from '../../../../src/contexts/ThemeContext';
import { useAsync } from '../../../../src/hooks/useAsync';
import { qbankApi } from '../../../../src/lib/supabase';
import { Card } from '../../../../src/components/ui/Card';
import { LoadingView } from '../../../../src/components/ui/LoadingView';
import { EmptyState } from '../../../../src/components/ui/EmptyState';
import { ShareLinkActions } from '../../../../src/components/common/ShareLinkActions';

export default function ChapterDetailScreen() {
  const { subjectId, chapterId } = useLocalSearchParams<{
    subjectId: string;
    chapterId: string;
  }>();
  const { colors, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const router = useRouter();

  const {
    data: chapterData,
    loading: loadingChapter,
    refetch: refetchChapter,
  } = useAsync(
    () =>
      subjectId && chapterId
        ? qbankApi.getChapterBySlug(subjectId, chapterId)
        : Promise.resolve(null),
    [subjectId, chapterId],
    subjectId && chapterId ? `chapter:${subjectId}/${chapterId}` : null
  );

  const {
    data: subchapters,
    loading: loadingSubs,
    refreshing,
    refetch: refetchSubs,
  } = useAsync(
    () =>
      subjectId && chapterId
        ? qbankApi.getSubchaptersForChapter(subjectId, chapterId)
        : Promise.resolve([]),
    [subjectId, chapterId],
    subjectId && chapterId ? `subchapters:${subjectId}/${chapterId}` : null
  );

  useEffect(() => {
    if (chapterData?.chapter?.name) {
      navigation.setOptions({ title: chapterData.chapter.name });
    }
  }, [chapterData?.chapter?.name, navigation]);

  if (loadingChapter || loadingSubs) {
    return <LoadingView message="Loading topics..." />;
  }

  if (!chapterData) {
    return (
      <View style={[styles.screen, { backgroundColor: colors.background, padding: 16 }]}>
        <EmptyState
          icon={HelpCircle}
          title="Chapter Not Found"
          description="We could not locate this chapter."
          actionLabel="Go Back"
          onAction={() => router.back()}
        />
      </View>
    );
  }

  const { subject, chapter } = chapterData;

  return (
    <ScrollView
      style={[styles.screen, { backgroundColor: colors.background }]}
      contentContainerStyle={[styles.content, { paddingBottom: 32 + insets.bottom }]}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={async () => {
            await Promise.all([refetchChapter(), refetchSubs()]);
          }}
          tintColor={colors.primary}
        />
      }
    >
      <Card>
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 }}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.breadcrumb, { color: colors.primary }]}>{subject.name}</Text>
            <Text style={[styles.title, { color: colors.foreground }]}>{chapter.name}</Text>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <ShareLinkActions
              path={`/subjects/${subject.slug}/${chapter.slug}`}
              label={chapter.name}
              size={15}
            />
            <TouchableOpacity
              onPress={async () => {
                await Promise.all([refetchChapter(), refetchSubs()]);
              }}
              disabled={refreshing}
              hitSlop={8}
              style={{ padding: 4 }}
              accessibilityLabel="Refresh chapter"
            >
              <RefreshCw size={15} color={colors.primary} />
            </TouchableOpacity>
          </View>
        </View>
        {chapter.description ? (
          <Text style={[styles.desc, { color: colors.mutedForeground }]}>
            {chapter.description}
          </Text>
        ) : null}
      </Card>

      <Text style={[styles.sectionHeading, { color: colors.foreground }]}>
        Topics ({(subchapters || []).length})
      </Text>

      {(subchapters || []).length > 0 ? (
        <View style={styles.list}>
          {(subchapters || []).map((sc, idx) => (
            <TouchableOpacity
              key={sc.id}
              activeOpacity={0.8}
              onPress={() =>
                router.push(
                  `/subjects/${sc.subjectSlug}/${sc.chapterSlug}/${sc.slug}` as never
                )
              }
            >
              <Card style={styles.card}>
                <View style={styles.row}>
                  <View style={[styles.numBox, { backgroundColor: 'rgba(13, 148, 136, 0.12)' }]}>
                    <Text style={[styles.numText, { color: colors.primary }]}>{idx + 1}</Text>
                  </View>
                  <View style={styles.info}>
                    <Text style={[styles.name, { color: colors.foreground }]}>{sc.name}</Text>
                    {sc.description ? (
                      <Text
                        style={[styles.descSmall, { color: colors.mutedForeground }]}
                        numberOfLines={2}
                      >
                        {sc.description}
                      </Text>
                    ) : null}
                    <View style={styles.badges}>
                      {sc.hasTheory ? (
                        <View
                          style={[
                            styles.pill,
                            {
                              backgroundColor: 'rgba(245, 158, 11, 0.12)',
                              borderColor: 'rgba(245, 158, 11, 0.28)',
                            },
                          ]}
                        >
                          <Lightbulb size={11} color={isDark ? '#FBBF24' : '#D97706'} />
                          <Text
                            style={[
                              styles.pillText,
                              { color: isDark ? '#FBBF24' : '#D97706' },
                            ]}
                          >
                            Theory
                          </Text>
                        </View>
                      ) : null}
                      {sc.formulaCount > 0 ? (
                        <View
                          style={[
                            styles.pill,
                            {
                              backgroundColor: 'rgba(59, 130, 246, 0.12)',
                              borderColor: 'rgba(59, 130, 246, 0.28)',
                            },
                          ]}
                        >
                          <Calculator size={11} color={isDark ? '#60A5FA' : '#2563EB'} />
                          <Text
                            style={[
                              styles.pillText,
                              { color: isDark ? '#60A5FA' : '#2563EB' },
                            ]}
                          >
                            {sc.formulaCount}
                          </Text>
                        </View>
                      ) : null}
                      <View
                        style={[
                          styles.pill,
                          { backgroundColor: colors.muted, borderColor: colors.border },
                        ]}
                      >
                        <FileQuestion size={11} color={colors.primary} />
                        <Text style={[styles.pillText, { color: colors.foreground }]}>
                          {sc.questionCount} {sc.questionCount === 1 ? 'Q' : 'Qs'}
                        </Text>
                      </View>
                    </View>
                  </View>
                  <View style={{ alignItems: 'flex-end', gap: 4 }}>
                    <ShareLinkActions
                      path={`/subjects/${sc.subjectSlug}/${sc.chapterSlug}/${sc.slug}`}
                      label={sc.name}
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
          title="No Topics Yet"
          description="Subchapters and topics will appear here."
        />
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: 16, gap: 14, paddingBottom: 32 },
  breadcrumb: { fontSize: 12, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.4 },
  title: { fontSize: 20, fontWeight: '800', marginTop: 4 },
  desc: { fontSize: 13, lineHeight: 19, marginTop: 4 },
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
  info: { flex: 1, gap: 4 },
  name: { fontSize: 15, fontWeight: '700' },
  descSmall: { fontSize: 12, lineHeight: 17 },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 4 },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    borderWidth: 1,
  },
  pillText: { fontSize: 11, fontWeight: '600' },
});
