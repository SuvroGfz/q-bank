import React, { useEffect } from 'react';
import { View, Text, ScrollView, TouchableOpacity, StyleSheet } from 'react-native';
import { useLocalSearchParams, useNavigation, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ArrowLeft, ArrowRight, HelpCircle, List } from 'lucide-react-native';
import { useTheme } from '../../../../../../src/contexts/ThemeContext';
import { useAsync } from '../../../../../../src/hooks/useAsync';
import { qbankApi } from '../../../../../../src/lib/supabase';
import { LoadingView } from '../../../../../../src/components/ui/LoadingView';
import { EmptyState } from '../../../../../../src/components/ui/EmptyState';
import { QuestionItem } from '../../../../../../src/components/question/QuestionItem';

export default function FocusedQuestionScreen() {
  const { subjectId, chapterId, subchapterId, questionOrder } = useLocalSearchParams<{
    subjectId: string;
    chapterId: string;
    subchapterId: string;
    questionOrder: string;
  }>();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const router = useRouter();

  const { data, loading } = useAsync(
    () =>
      subjectId && chapterId && subchapterId
        ? qbankApi.getSubchapterDetail(subjectId, chapterId, subchapterId)
        : Promise.resolve(null),
    [subjectId, chapterId, subchapterId],
    subjectId && chapterId && subchapterId
      ? `subchapter:${subjectId}/${chapterId}/${subchapterId}`
      : null
  );

  useEffect(() => {
    if (data?.subchapter?.name && questionOrder) {
      navigation.setOptions({ title: `${data.subchapter.name} — Q${questionOrder}` });
    }
  }, [data?.subchapter?.name, questionOrder, navigation]);

  if (loading) {
    return <LoadingView message="Loading question..." />;
  }

  if (!data) {
    return (
      <View style={[styles.screen, { backgroundColor: colors.background, padding: 16 }]}>
        <EmptyState
          icon={HelpCircle}
          title="Topic Not Found"
          description="We could not locate this topic."
          actionLabel="Go Back"
          onAction={() => router.back()}
        />
      </View>
    );
  }

  const { subchapter, questions, chapterSlug, subjectSlug } = data;
  const orderNum = Number(questionOrder);
  const currentIndex = questions.findIndex((q) => q.order === orderNum);
  const focusedQuestion = currentIndex >= 0 ? questions[currentIndex] : null;
  const prevQuestion = currentIndex > 0 ? questions[currentIndex - 1] : null;
  const nextQuestion =
    currentIndex >= 0 && currentIndex < questions.length - 1
      ? questions[currentIndex + 1]
      : null;

  const topicPath = `/subjects/${subjectSlug}/${chapterSlug}/${subchapter.slug}`;

  return (
    <ScrollView
      style={[styles.screen, { backgroundColor: colors.background }]}
      contentContainerStyle={[styles.content, { paddingBottom: 40 + insets.bottom }]}
    >
      <TouchableOpacity
        onPress={() => router.replace(topicPath as never)}
        style={[styles.allBtn, { borderColor: colors.border, backgroundColor: colors.card }]}
      >
        <List size={15} color={colors.primary} />
        <Text style={[styles.allBtnText, { color: colors.foreground }]}>
          View all {questions.length} questions in {subchapter.name}
        </Text>
      </TouchableOpacity>

      {focusedQuestion ? (
        <>
          <QuestionItem
            question={focusedQuestion}
            subjectSlug={subjectSlug}
            chapterSlug={chapterSlug}
            subchapterSlug={subchapter.slug}
            isFocused
          />

          <View style={styles.navRow}>
            {prevQuestion ? (
              <TouchableOpacity
                onPress={() =>
                  router.replace(`${topicPath}/q/${prevQuestion.order}` as never)
                }
                style={[
                  styles.navBtn,
                  { borderColor: colors.border, backgroundColor: colors.card },
                ]}
              >
                <ArrowLeft size={15} color={colors.foreground} />
                <Text style={[styles.navBtnText, { color: colors.foreground }]}>
                  Prev (Q{prevQuestion.order})
                </Text>
              </TouchableOpacity>
            ) : (
              <View />
            )}

            {nextQuestion ? (
              <TouchableOpacity
                onPress={() =>
                  router.replace(`${topicPath}/q/${nextQuestion.order}` as never)
                }
                style={[
                  styles.navBtn,
                  { borderColor: colors.primary, backgroundColor: colors.primary },
                ]}
              >
                <Text style={[styles.navBtnText, { color: '#FFFFFF' }]}>
                  Next (Q{nextQuestion.order})
                </Text>
                <ArrowRight size={15} color="#FFFFFF" />
              </TouchableOpacity>
            ) : null}
          </View>
        </>
      ) : (
        <EmptyState
          icon={HelpCircle}
          title="Question Not Found"
          description={`Question Q${questionOrder} was not found in "${subchapter.name}".`}
          actionLabel="View All Questions"
          onAction={() => router.replace(topicPath as never)}
        />
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: 16, gap: 14, paddingBottom: 40 },
  allBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
  },
  allBtnText: { fontSize: 13, fontWeight: '600', flex: 1 },
  navRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    marginTop: 4,
  },
  navBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
  },
  navBtnText: { fontSize: 13, fontWeight: '600' },
});
