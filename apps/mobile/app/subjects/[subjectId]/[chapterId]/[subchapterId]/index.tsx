import React, { useState, useMemo, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  TextInput,
  TouchableOpacity,
  RefreshControl,
  StyleSheet,
} from 'react-native';
import { useLocalSearchParams, useNavigation, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Lightbulb,
  Calculator,
  Search,
  X,
  HelpCircle,
  BookOpen,
  ChevronDown,
  ChevronUp,
  FileDown,
  RefreshCw,
} from 'lucide-react-native';
import type { Difficulty } from '@qbank/shared';
import { useTheme } from '../../../../../src/contexts/ThemeContext';
import { useAsync } from '../../../../../src/hooks/useAsync';
import { qbankApi } from '../../../../../src/lib/supabase';
import { Card } from '../../../../../src/components/ui/Card';
import { LoadingView } from '../../../../../src/components/ui/LoadingView';
import { EmptyState } from '../../../../../src/components/ui/EmptyState';
import { MathText } from '../../../../../src/components/common/MathText';
import { ExportPdfModal } from '../../../../../src/components/common/ExportPdfModal';
import { ShareLinkActions } from '../../../../../src/components/common/ShareLinkActions';
import { ArtboardThumbnail } from '../../../../../src/components/artboard/ArtboardThumbnail';
import { ArtboardModal } from '../../../../../src/components/artboard/ArtboardModal';
import { QuestionItem } from '../../../../../src/components/question/QuestionItem';

const DIFFICULTIES: { value: Difficulty | 'all'; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'easy', label: 'Easy' },
  { value: 'medium', label: 'Medium' },
  { value: 'hard', label: 'Hard' },
];

export default function SubchapterScreen() {
  const { subjectId, chapterId, subchapterId } = useLocalSearchParams<{
    subjectId: string;
    chapterId: string;
    subchapterId: string;
  }>();
  const { colors, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const router = useRouter();

  const [difficultyFilter, setDifficultyFilter] = useState<Difficulty | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [theoryExpanded, setTheoryExpanded] = useState(true);
  const [formulasExpanded, setFormulasExpanded] = useState(true);
  const [theoryArtboardOpen, setTheoryArtboardOpen] = useState(false);
  const [pdfModalOpen, setPdfModalOpen] = useState(false);

  const { data, loading, refreshing, refetch } = useAsync(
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
    if (data?.subchapter?.name) {
      navigation.setOptions({ title: data.subchapter.name });
    }
  }, [data?.subchapter?.name, navigation]);

  const filteredQuestions = useMemo(() => {
    if (!data) return [];
    let qs = data.questions;

    if (difficultyFilter !== 'all') {
      qs = qs.filter((q) => q.difficulty === difficultyFilter);
    }

    if (searchQuery.trim()) {
      const qLower = searchQuery.toLowerCase().trim();
      qs = qs.filter(
        (q) =>
          q.question_text.toLowerCase().includes(qLower) ||
          (q.answer_text && q.answer_text.toLowerCase().includes(qLower)) ||
          q.tags.some((t) => t.toLowerCase().includes(qLower))
      );
    }

    return qs;
  }, [data, difficultyFilter, searchQuery]);

  const difficultyCounts = useMemo(() => {
    if (!data) return { all: 0, easy: 0, medium: 0, hard: 0 };
    const qs = data.questions;
    return {
      all: qs.length,
      easy: qs.filter((q) => q.difficulty === 'easy').length,
      medium: qs.filter((q) => q.difficulty === 'medium').length,
      hard: qs.filter((q) => q.difficulty === 'hard').length,
    };
  }, [data]);

  const hasActiveFilters = difficultyFilter !== 'all' || searchQuery.trim() !== '';

  if (loading) {
    return <LoadingView message="Loading topic..." />;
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

  const { subchapter, theory, formulas, questions, chapterSlug, chapterName, subjectSlug, subjectName } =
    data;

  return (
    <ScrollView
      style={[styles.screen, { backgroundColor: colors.background }]}
      contentContainerStyle={[styles.content, { paddingBottom: 40 + insets.bottom }]}
      keyboardShouldPersistTaps="handled"
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={refetch} tintColor={colors.primary} />
      }
    >
      {/* Header Card */}
      <Card>
        <View style={styles.headerTopRow}>
          <View style={styles.headerTextWrap}>
            <Text style={[styles.breadcrumb, { color: colors.action }]}>
              {subjectName} • {chapterName}
            </Text>
            <Text style={[styles.title, { color: colors.foreground }]}>{subchapter.name}</Text>
          </View>
          <View style={{ alignItems: 'flex-end', gap: 8 }}>
            <TouchableOpacity
              onPress={() => setPdfModalOpen(true)}
              activeOpacity={0.85}
              style={[styles.pdfBtn, { backgroundColor: colors.action }]}
            >
              <FileDown size={15} color={colors.actionForeground} />
              <Text style={[styles.pdfBtnText, { color: colors.actionForeground }]}>PDF</Text>
            </TouchableOpacity>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <ShareLinkActions
                path={`/subjects/${subjectSlug}/${chapterSlug}/${subchapter.slug}`}
                label={subchapter.name}
                size={15}
              />
              <TouchableOpacity
                onPress={refetch}
                disabled={refreshing}
                hitSlop={8}
                style={{ padding: 4 }}
                accessibilityLabel="Refresh topic"
              >
                <RefreshCw size={15} color={colors.primary} />
              </TouchableOpacity>
            </View>
          </View>
        </View>
        {subchapter.description ? (
          <Text style={[styles.desc, { color: colors.mutedForeground }]}>
            {subchapter.description}
          </Text>
        ) : null}
      </Card>

      <ExportPdfModal
        visible={pdfModalOpen}
        onClose={() => setPdfModalOpen(false)}
        detail={data}
      />

      {/* Theory Section */}
      {theory ? (
        <View style={styles.section}>
          <TouchableOpacity
            onPress={() => setTheoryExpanded((v) => !v)}
            style={styles.sectionHeaderBtn}
            activeOpacity={0.75}
          >
            <View style={styles.sectionHeaderLeft}>
              <Lightbulb size={18} color="#F59E0B" />
              <Text style={[styles.sectionTitle, { color: colors.foreground }]}>
                Theory & Concepts
              </Text>
            </View>
            {theoryExpanded ? (
              <ChevronUp size={18} color={colors.mutedForeground} />
            ) : (
              <ChevronDown size={18} color={colors.mutedForeground} />
            )}
          </TouchableOpacity>

          {theoryExpanded ? (
            <Card style={styles.theoryCard}>
              <MathText>{theory.content}</MathText>
              {theory.artboard_data ? (
                <View style={styles.artboardWrap}>
                  <ArtboardThumbnail
                    data={theory.artboard_data}
                    onPress={() => setTheoryArtboardOpen(true)}
                  />
                  <ArtboardModal
                    visible={theoryArtboardOpen}
                    onClose={() => setTheoryArtboardOpen(false)}
                    data={theory.artboard_data}
                    title={`${subchapter.name} — Theory Diagram`}
                  />
                </View>
              ) : null}
            </Card>
          ) : null}
        </View>
      ) : null}

      {/* Key Formulas */}
      {formulas.length > 0 ? (
        <View style={styles.section}>
          <TouchableOpacity
            onPress={() => setFormulasExpanded((v) => !v)}
            style={styles.sectionHeaderBtn}
            activeOpacity={0.75}
          >
            <View style={styles.sectionHeaderLeft}>
              <Calculator size={18} color={isDark ? '#60A5FA' : '#2563EB'} />
              <Text style={[styles.sectionTitle, { color: colors.foreground }]}>
                Key Formulas ({formulas.length})
              </Text>
            </View>
            {formulasExpanded ? (
              <ChevronUp size={18} color={colors.mutedForeground} />
            ) : (
              <ChevronDown size={18} color={colors.mutedForeground} />
            )}
          </TouchableOpacity>

          {formulasExpanded ? (
            <View style={styles.formulaList}>
              {formulas.map((f) => (
                <Card key={f.id} style={styles.formulaCard}>
                  <Text style={[styles.formulaName, { color: colors.foreground }]}>{f.name}</Text>
                  <MathText centered>{`$$${f.latex}$$`}</MathText>
                  {f.description ? (
                    <Text style={[styles.formulaDesc, { color: colors.mutedForeground }]}>
                      {f.description}
                    </Text>
                  ) : null}
                </Card>
              ))}
            </View>
          ) : null}
        </View>
      ) : null}

      {/* Practice Questions */}
      <View style={styles.section}>
        <Text style={[styles.sectionTitle, { color: colors.foreground }]}>
          Practice Questions ({questions.length})
        </Text>

        {questions.length > 0 ? (
          <View style={styles.filtersBlock}>
            {/* Search Input */}
            <View
              style={[
                styles.searchBox,
                { backgroundColor: colors.card, borderColor: colors.border },
              ]}
            >
              <Search size={16} color={colors.mutedForeground} />
              <TextInput
                value={searchQuery}
                onChangeText={setSearchQuery}
                placeholder="Search questions..."
                placeholderTextColor={colors.mutedForeground}
                style={[styles.searchInput, { color: colors.foreground }]}
              />
              {searchQuery ? (
                <TouchableOpacity onPress={() => setSearchQuery('')} hitSlop={8}>
                  <X size={16} color={colors.mutedForeground} />
                </TouchableOpacity>
              ) : null}
            </View>

            {/* Difficulty Filter Pills */}
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <View style={styles.pillsRow}>
                {DIFFICULTIES.map((d) => {
                  const active = difficultyFilter === d.value;
                  const count = difficultyCounts[d.value];
                  return (
                    <TouchableOpacity
                      key={d.value}
                      onPress={() => setDifficultyFilter(d.value)}
                      activeOpacity={0.8}
                      style={[
                        styles.filterPill,
                        {
                          backgroundColor: active ? colors.primary : colors.card,
                          borderColor: active ? colors.primary : colors.border,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.filterPillText,
                          { color: active ? '#FFFFFF' : colors.foreground },
                        ]}
                      >
                        {d.label} ({count})
                      </Text>
                    </TouchableOpacity>
                  );
                })}
                {hasActiveFilters ? (
                  <TouchableOpacity
                    onPress={() => {
                      setDifficultyFilter('all');
                      setSearchQuery('');
                    }}
                    style={[styles.filterPill, { borderColor: colors.border }]}
                  >
                    <X size={13} color={colors.mutedForeground} />
                    <Text style={[styles.filterPillText, { color: colors.mutedForeground }]}>
                      Clear
                    </Text>
                  </TouchableOpacity>
                ) : null}
              </View>
            </ScrollView>
          </View>
        ) : null}

        {/* Questions List */}
        {questions.length > 0 ? (
          filteredQuestions.length > 0 ? (
            <View style={styles.questionList}>
              {filteredQuestions.map((q) => (
                <QuestionItem
                  key={q.id}
                  question={q}
                  subjectSlug={subjectSlug}
                  chapterSlug={chapterSlug}
                  subchapterSlug={subchapter.slug}
                />
              ))}
            </View>
          ) : (
            <EmptyState
              icon={Search}
              title="No Matching Questions"
              description="Try adjusting your search or difficulty filter."
              actionLabel="Clear Filters"
              onAction={() => {
                setDifficultyFilter('all');
                setSearchQuery('');
              }}
            />
          )
        ) : (
          <EmptyState
            icon={BookOpen}
            title="No Questions Yet"
            description="This topic doesn't have practice questions yet."
          />
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: 16, gap: 18, paddingBottom: 40 },
  headerTopRow: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 },
  headerTextWrap: { flex: 1 },
  pdfBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 9,
  },
  pdfBtnText: { fontSize: 12, fontWeight: '700' },
  breadcrumb: { fontSize: 11, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.4 },
  title: { fontSize: 20, fontWeight: '800', marginTop: 4 },
  desc: { fontSize: 13, lineHeight: 19, marginTop: 4 },
  section: { gap: 10 },
  sectionHeaderBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 2,
  },
  sectionHeaderLeft: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  sectionTitle: { fontSize: 17, fontWeight: '700' },
  theoryCard: { gap: 10 },
  artboardWrap: { marginTop: 8 },
  formulaList: { gap: 10 },
  formulaCard: { gap: 6 },
  formulaName: { fontSize: 14, fontWeight: '700' },
  formulaDesc: { fontSize: 12, lineHeight: 17 },
  filtersBlock: { gap: 10 },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 44,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  searchInput: { flex: 1, fontSize: 14 },
  pillsRow: { flexDirection: 'row', gap: 8, paddingVertical: 2 },
  filterPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
  },
  filterPillText: { fontSize: 12, fontWeight: '600' },
  questionList: { gap: 14 },
});
