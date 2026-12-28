import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TextInput,
  TouchableOpacity,
  RefreshControl,
  Modal,
  Alert,
  StyleSheet,
} from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  ChevronDown,
  ChevronRight,
  Plus,
  Pencil,
  Trash2,
  X,
  Save,
  Layers,
  FileText,
  Lightbulb,
  Calculator,
  FileQuestion,
  Lock,
  AlertCircle,
} from 'lucide-react-native';
import type {
  ChapterRow,
  Difficulty,
  FormulaRow,
  QuestionRow,
  SubchapterRow,
  SubjectRow,
  TheoryRow,
} from '@qbank/shared';
import { useAuth } from '../../src/contexts/AuthContext';
import { useTheme } from '../../src/contexts/ThemeContext';
import { mobileAdminApi } from '../../src/lib/admin';
import { Card } from '../../src/components/ui/Card';
import { LoadingView } from '../../src/components/ui/LoadingView';
import { EmptyState } from '../../src/components/ui/EmptyState';

type FormKind =
  | 'subject'
  | 'chapter'
  | 'subchapter'
  | 'theory'
  | 'formula'
  | 'question';

interface ActiveForm {
  kind: FormKind;
  parentId: string;
  editId?: string;
}

function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/\s+/g, '-')
    .replace(/[^a-z0-9-]/g, '')
    .replace(/-+/g, '-')
    .trim();
}

export default function AdminContentScreen() {
  const { isAdmin } = useAuth();
  const { colors } = useTheme();
  const router = useRouter();

  const [subjects, setSubjects] = useState<SubjectRow[]>([]);
  const [chaptersBySubject, setChaptersBySubject] = useState<Record<string, ChapterRow[]>>({});
  const [subchaptersByChapter, setSubchaptersByChapter] = useState<Record<string, SubchapterRow[]>>({});
  const [topicContent, setTopicContent] = useState<
    Record<string, { theory: TheoryRow | null; formulas: FormulaRow[]; questions: QuestionRow[] }>
  >({});

  const [expandedSubject, setExpandedSubject] = useState<string | null>(null);
  const [expandedChapter, setExpandedChapter] = useState<string | null>(null);
  const [expandedTopic, setExpandedTopic] = useState<string | null>(null);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [saving, setSaving] = useState(false);

  const [activeForm, setActiveForm] = useState<ActiveForm | null>(null);
  const [formData, setFormData] = useState<Record<string, string>>({});

  const setField = (key: string, val: string) =>
    setFormData((prev) => ({ ...prev, [key]: val }));

  const loadSubjects = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    try {
      const list = await mobileAdminApi.listSubjects();
      setSubjects(list);
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Failed to load subjects');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    if (isAdmin) void loadSubjects();
  }, [isAdmin, loadSubjects]);

  const loadChapters = async (subjectId: string) => {
    const data = await mobileAdminApi.listChapters(subjectId);
    setChaptersBySubject((prev) => ({ ...prev, [subjectId]: data }));
  };

  const loadSubchapters = async (chapterId: string) => {
    const data = await mobileAdminApi.listSubchapters(chapterId);
    setSubchaptersByChapter((prev) => ({ ...prev, [chapterId]: data }));
  };

  const loadTopicContent = async (subchapterId: string) => {
    const data = await mobileAdminApi.getSubchapterContent(subchapterId);
    setTopicContent((prev) => ({ ...prev, [subchapterId]: data }));
  };

  const openCreate = (kind: FormKind, parentId = '') => {
    setFormData(kind === 'question' ? { difficulty: 'medium', order: '1' } : {});
    setActiveForm({ kind, parentId });
  };

  const openEdit = (kind: FormKind, parentId: string, editId: string, initial: Record<string, string>) => {
    setFormData(initial);
    setActiveForm({ kind, parentId, editId });
  };

  const closeForm = () => {
    setActiveForm(null);
    setFormData({});
  };

  const handleSave = async () => {
    if (!activeForm) return;
    setSaving(true);
    try {
      const { kind, parentId, editId } = activeForm;
      if (kind === 'subject') {
        const payload = {
          name: (formData.name || '').trim(),
          slug: (formData.slug || '').trim() || slugify(formData.name || ''),
          description: formData.description || '',
          icon: formData.icon || '📚',
          order: parseInt(formData.order || '0', 10) || 0,
        };
        if (!payload.name) throw new Error('Subject name is required');
        if (editId) await mobileAdminApi.updateSubject(editId, payload);
        else await mobileAdminApi.createSubject(payload);
        await loadSubjects(true);
      } else if (kind === 'chapter') {
        const payload = {
          name: (formData.name || '').trim(),
          slug: (formData.slug || '').trim() || slugify(formData.name || ''),
          description: formData.description || '',
          order: parseInt(formData.order || '0', 10) || 0,
        };
        if (!payload.name) throw new Error('Chapter name is required');
        if (editId) await mobileAdminApi.updateChapter(editId, payload);
        else await mobileAdminApi.createChapter({ ...payload, subject_id: parentId });
        await loadChapters(parentId);
      } else if (kind === 'subchapter') {
        const payload = {
          name: (formData.name || '').trim(),
          slug: (formData.slug || '').trim() || slugify(formData.name || ''),
          description: formData.description || '',
          order: parseInt(formData.order || '0', 10) || 0,
        };
        if (!payload.name) throw new Error('Topic name is required');
        if (editId) await mobileAdminApi.updateSubchapter(editId, payload);
        else await mobileAdminApi.createSubchapter({ ...payload, chapter_id: parentId });
        await loadSubchapters(parentId);
      } else if (kind === 'theory') {
        await mobileAdminApi.upsertTheory(parentId, formData.content || '');
        await loadTopicContent(parentId);
      } else if (kind === 'formula') {
        const payload = {
          name: (formData.name || '').trim(),
          latex: (formData.latex || '').trim(),
          description: formData.description || '',
          order: parseInt(formData.order || '0', 10) || 0,
        };
        if (!payload.name || !payload.latex) throw new Error('Name and LaTeX are required');
        if (editId) await mobileAdminApi.updateFormula(editId, payload);
        else await mobileAdminApi.createFormula({ ...payload, subchapter_id: parentId });
        await loadTopicContent(parentId);
      } else if (kind === 'question') {
        const payload = {
          order: parseInt(formData.order || '1', 10) || 1,
          difficulty: ((formData.difficulty as Difficulty) || 'medium'),
          question_text: formData.question_text || '',
          answer_text: formData.answer_text || '',
          solution_text: formData.solution_text || '',
          tags: (formData.tags || '')
            .split(',')
            .map((t) => t.trim())
            .filter(Boolean),
        };
        if (!payload.question_text.trim()) throw new Error('Question text is required');
        if (editId) await mobileAdminApi.updateQuestion(editId, payload);
        else await mobileAdminApi.createQuestion({ ...payload, subchapter_id: parentId });
        await loadTopicContent(parentId);
      }
      closeForm();
    } catch (err) {
      Alert.alert('Save Failed', err instanceof Error ? err.message : 'Unable to save');
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = (kind: Exclude<FormKind, 'theory'>, id: string, label: string, parentId = '') => {
    Alert.alert('Confirm Delete', `Delete "${label}"? Nested items may also be removed.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            if (kind === 'subject') {
              await mobileAdminApi.deleteSubject(id);
              await loadSubjects(true);
            } else if (kind === 'chapter') {
              await mobileAdminApi.deleteChapter(id);
              await loadChapters(parentId);
            } else if (kind === 'subchapter') {
              await mobileAdminApi.deleteSubchapter(id);
              await loadSubchapters(parentId);
            } else if (kind === 'formula') {
              await mobileAdminApi.deleteFormula(id);
              await loadTopicContent(parentId);
            } else if (kind === 'question') {
              await mobileAdminApi.deleteQuestion(id);
              await loadTopicContent(parentId);
            }
          } catch (err) {
            Alert.alert('Delete Failed', err instanceof Error ? err.message : 'Unable to delete');
          }
        },
      },
    ]);
  };

  if (!isAdmin) {
    return (
      <View style={[styles.screen, { backgroundColor: colors.background }]}>
        <EmptyState
          icon={AlertCircle}
          title="Access Denied"
          description="Only administrators can manage content."
        />
      </View>
    );
  }

  if (loading) {
    return <LoadingView message="Loading content manager..." />;
  }

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => loadSubjects(true)}
            tintColor={colors.primary}
          />
        }
      >
        <View style={styles.topBar}>
          <Text style={[styles.heading, { color: colors.foreground }]}>
            Subjects ({subjects.length})
          </Text>
          <TouchableOpacity
            onPress={() => openCreate('subject')}
            style={[styles.primaryBtn, { backgroundColor: colors.primary }]}
          >
            <Plus size={14} color="#FFFFFF" />
            <Text style={styles.primaryBtnText}>New Subject</Text>
          </TouchableOpacity>
        </View>

        {subjects.map((s) => {
          const isOpen = expandedSubject === s.id;
          const chapters = chaptersBySubject[s.id] || [];
          return (
            <Card key={s.id} style={styles.subjectCard}>
              <View style={styles.rowBetween}>
                <TouchableOpacity
                  style={styles.expandLeft}
                  onPress={() => {
                    const next = isOpen ? null : s.id;
                    setExpandedSubject(next);
                    if (next) void loadChapters(next);
                  }}
                >
                  {isOpen ? (
                    <ChevronDown size={16} color={colors.foreground} />
                  ) : (
                    <ChevronRight size={16} color={colors.foreground} />
                  )}
                  <Text style={{ fontSize: 18 }}>{s.icon || '📚'}</Text>
                  <Text style={[styles.itemTitle, { color: colors.foreground }]} numberOfLines={1}>
                    {s.name}
                  </Text>
                </TouchableOpacity>
                <View style={styles.actions}>
                  <TouchableOpacity
                    onPress={() => router.push('/admin/access' as never)}
                    hitSlop={8}
                    style={{ padding: 4 }}
                  >
                    <Lock size={15} color={colors.primary} />
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() =>
                      openEdit('subject', '', s.id, {
                        name: s.name,
                        slug: s.slug,
                        description: s.description || '',
                        icon: s.icon || '📚',
                        order: String(s.order),
                      })
                    }
                    hitSlop={8}
                    style={{ padding: 4 }}
                  >
                    <Pencil size={15} color={colors.mutedForeground} />
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => confirmDelete('subject', s.id, s.name)}
                    hitSlop={8}
                    style={{ padding: 4 }}
                  >
                    <Trash2 size={15} color="#F43F5E" />
                  </TouchableOpacity>
                </View>
              </View>

              {isOpen ? (
                <View style={[styles.nested, { borderLeftColor: 'rgba(13,148,136,0.3)' }]}>
                  <TouchableOpacity
                    onPress={() => openCreate('chapter', s.id)}
                    style={[styles.outlineBtn, { borderColor: colors.border }]}
                  >
                    <Plus size={13} color={colors.primary} />
                    <Text style={[styles.outlineBtnText, { color: colors.foreground }]}>
                      New Chapter
                    </Text>
                  </TouchableOpacity>

                  {chapters.map((ch) => {
                    const chOpen = expandedChapter === ch.id;
                    const topics = subchaptersByChapter[ch.id] || [];
                    return (
                      <View key={ch.id} style={styles.chapterBlock}>
                        <View style={styles.rowBetween}>
                          <TouchableOpacity
                            style={styles.expandLeft}
                            onPress={() => {
                              const next = chOpen ? null : ch.id;
                              setExpandedChapter(next);
                              if (next) void loadSubchapters(next);
                            }}
                          >
                            {chOpen ? (
                              <ChevronDown size={15} color={colors.foreground} />
                            ) : (
                              <ChevronRight size={15} color={colors.foreground} />
                            )}
                            <Layers size={14} color={colors.primary} />
                            <Text style={[styles.subTitle, { color: colors.foreground }]} numberOfLines={1}>
                              {ch.name}
                            </Text>
                          </TouchableOpacity>
                          <View style={styles.actions}>
                            <TouchableOpacity
                              onPress={() =>
                                openEdit('chapter', s.id, ch.id, {
                                  name: ch.name,
                                  slug: ch.slug,
                                  description: ch.description || '',
                                  order: String(ch.order),
                                })
                              }
                              hitSlop={8}
                              style={{ padding: 4 }}
                            >
                              <Pencil size={14} color={colors.mutedForeground} />
                            </TouchableOpacity>
                            <TouchableOpacity
                              onPress={() => confirmDelete('chapter', ch.id, ch.name, s.id)}
                              hitSlop={8}
                              style={{ padding: 4 }}
                            >
                              <Trash2 size={14} color="#F43F5E" />
                            </TouchableOpacity>
                          </View>
                        </View>

                        {chOpen ? (
                          <View style={[styles.nested, { borderLeftColor: 'rgba(245,158,11,0.35)' }]}>
                            <TouchableOpacity
                              onPress={() => openCreate('subchapter', ch.id)}
                              style={[styles.outlineBtn, { borderColor: colors.border }]}
                            >
                              <Plus size={13} color="#D97706" />
                              <Text style={[styles.outlineBtnText, { color: colors.foreground }]}>
                                New Topic
                              </Text>
                            </TouchableOpacity>

                            {topics.map((sc) => {
                              const scOpen = expandedTopic === sc.id;
                              const content = topicContent[sc.id];
                              return (
                                <View key={sc.id} style={styles.chapterBlock}>
                                  <View style={styles.rowBetween}>
                                    <TouchableOpacity
                                      style={styles.expandLeft}
                                      onPress={() => {
                                        const next = scOpen ? null : sc.id;
                                        setExpandedTopic(next);
                                        if (next) void loadTopicContent(next);
                                      }}
                                    >
                                      {scOpen ? (
                                        <ChevronDown size={14} color={colors.foreground} />
                                      ) : (
                                        <ChevronRight size={14} color={colors.foreground} />
                                      )}
                                      <FileText size={14} color="#F59E0B" />
                                      <Text style={[styles.subTitle, { color: colors.foreground }]} numberOfLines={1}>
                                        {sc.name}
                                      </Text>
                                    </TouchableOpacity>
                                    <View style={styles.actions}>
                                      <TouchableOpacity
                                        onPress={() =>
                                          openEdit('subchapter', ch.id, sc.id, {
                                            name: sc.name,
                                            slug: sc.slug,
                                            description: sc.description || '',
                                            order: String(sc.order),
                                          })
                                        }
                                        hitSlop={8}
                                        style={{ padding: 4 }}
                                      >
                                        <Pencil size={13} color={colors.mutedForeground} />
                                      </TouchableOpacity>
                                      <TouchableOpacity
                                        onPress={() => confirmDelete('subchapter', sc.id, sc.name, ch.id)}
                                        hitSlop={8}
                                        style={{ padding: 4 }}
                                      >
                                        <Trash2 size={13} color="#F43F5E" />
                                      </TouchableOpacity>
                                    </View>
                                  </View>

                                  {scOpen ? (
                                    <View style={styles.topicActionsWrap}>
                                      <View style={styles.chipBtnRow}>
                                        <TouchableOpacity
                                          onPress={() =>
                                            openEdit('theory', sc.id, content?.theory?.id || '', {
                                              content: content?.theory?.content || '',
                                            })
                                          }
                                          style={[styles.miniBtn, { borderColor: colors.border }]}
                                        >
                                          <Lightbulb size={12} color="#F59E0B" />
                                          <Text style={{ fontSize: 11, fontWeight: '600', color: colors.foreground }}>
                                            {content?.theory ? 'Edit Theory' : 'Add Theory'}
                                          </Text>
                                        </TouchableOpacity>
                                        <TouchableOpacity
                                          onPress={() => openCreate('formula', sc.id)}
                                          style={[styles.miniBtn, { borderColor: colors.border }]}
                                        >
                                          <Calculator size={12} color="#3B82F6" />
                                          <Text style={{ fontSize: 11, fontWeight: '600', color: colors.foreground }}>
                                            + Formula
                                          </Text>
                                        </TouchableOpacity>
                                        <TouchableOpacity
                                          onPress={() => openCreate('question', sc.id)}
                                          style={[styles.miniBtn, { borderColor: colors.border }]}
                                        >
                                          <FileQuestion size={12} color={colors.primary} />
                                          <Text style={{ fontSize: 11, fontWeight: '600', color: colors.foreground }}>
                                            + Question
                                          </Text>
                                        </TouchableOpacity>
                                      </View>

                                      {(content?.formulas || []).map((f) => (
                                        <View
                                          key={f.id}
                                          style={[styles.leafRow, { borderColor: colors.border, backgroundColor: colors.background }]}
                                        >
                                          <Text style={[styles.leafText, { color: colors.foreground }]} numberOfLines={1}>
                                            ∑ {f.name}
                                          </Text>
                                          <View style={styles.actions}>
                                            <TouchableOpacity
                                              onPress={() =>
                                                openEdit('formula', sc.id, f.id, {
                                                  name: f.name,
                                                  latex: f.latex,
                                                  description: f.description || '',
                                                  order: String(f.order),
                                                })
                                              }
                                              hitSlop={6}
                                            >
                                              <Pencil size={13} color={colors.mutedForeground} />
                                            </TouchableOpacity>
                                            <TouchableOpacity
                                              onPress={() => confirmDelete('formula', f.id, f.name, sc.id)}
                                              hitSlop={6}
                                            >
                                              <Trash2 size={13} color="#F43F5E" />
                                            </TouchableOpacity>
                                          </View>
                                        </View>
                                      ))}

                                      {(content?.questions || []).map((q) => (
                                        <View
                                          key={q.id}
                                          style={[styles.leafRow, { borderColor: colors.border, backgroundColor: colors.background }]}
                                        >
                                          <Text style={[styles.leafText, { color: colors.foreground }]} numberOfLines={1}>
                                            Q{q.order} ({q.difficulty}) — {q.question_text}
                                          </Text>
                                          <View style={styles.actions}>
                                            <TouchableOpacity
                                              onPress={() =>
                                                openEdit('question', sc.id, q.id, {
                                                  order: String(q.order),
                                                  difficulty: q.difficulty,
                                                  question_text: q.question_text,
                                                  answer_text: q.answer_text || '',
                                                  solution_text: q.solution_text || '',
                                                  tags: (q.tags || []).join(', '),
                                                })
                                              }
                                              hitSlop={6}
                                            >
                                              <Pencil size={13} color={colors.mutedForeground} />
                                            </TouchableOpacity>
                                            <TouchableOpacity
                                              onPress={() => confirmDelete('question', q.id, `Q${q.order}`, sc.id)}
                                              hitSlop={6}
                                            >
                                              <Trash2 size={13} color="#F43F5E" />
                                            </TouchableOpacity>
                                          </View>
                                        </View>
                                      ))}
                                    </View>
                                  ) : null}
                                </View>
                              );
                            })}
                          </View>
                        ) : null}
                      </View>
                    );
                  })}
                </View>
              ) : null}
            </Card>
          );
        })}
      </ScrollView>

      {/* Create / Edit Modal */}
      <Modal
        visible={!!activeForm}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={closeForm}
      >
        {activeForm ? (
          <SafeAreaView
            edges={['top', 'bottom', 'left', 'right']}
            style={[styles.modalScreen, { backgroundColor: colors.background }]}
          >
            <View
              style={[
                styles.modalHeader,
                { borderBottomColor: colors.border, backgroundColor: colors.card },
              ]}
            >
              <Text style={[styles.modalTitle, { color: colors.foreground }]}>
                {activeForm.editId ? 'Edit' : 'New'} {activeForm.kind}
              </Text>
              <TouchableOpacity onPress={closeForm} style={{ padding: 6 }}>
                <X size={20} color={colors.foreground} />
              </TouchableOpacity>
            </View>

            <ScrollView contentContainerStyle={styles.modalBody} keyboardShouldPersistTaps="handled">
              {(activeForm.kind === 'subject' ||
                activeForm.kind === 'chapter' ||
                activeForm.kind === 'subchapter') && (
                <>
                  <TextInputField label="Name *" value={formData.name || ''} onChange={(v) => setField('name', v)} colors={colors} />
                  <TextInputField label="Slug (optional)" value={formData.slug || ''} onChange={(v) => setField('slug', v)} colors={colors} />
                  <TextInputField label="Description" value={formData.description || ''} onChange={(v) => setField('description', v)} colors={colors} multiline />
                  {activeForm.kind === 'subject' && (
                    <TextInputField label="Icon (emoji)" value={formData.icon || ''} onChange={(v) => setField('icon', v)} colors={colors} />
                  )}
                  <TextInputField label="Order" value={formData.order || ''} onChange={(v) => setField('order', v)} colors={colors} />
                </>
              )}

              {activeForm.kind === 'theory' && (
                <TextInputField
                  label="Theory Content (Markdown + LaTeX)"
                  value={formData.content || ''}
                  onChange={(v) => setField('content', v)}
                  colors={colors}
                  multiline
                  rows={12}
                />
              )}

              {activeForm.kind === 'formula' && (
                <>
                  <TextInputField label="Name *" value={formData.name || ''} onChange={(v) => setField('name', v)} colors={colors} />
                  <TextInputField label="LaTeX (no $ wrapper) *" value={formData.latex || ''} onChange={(v) => setField('latex', v)} colors={colors} multiline />
                  <TextInputField label="Description" value={formData.description || ''} onChange={(v) => setField('description', v)} colors={colors} />
                  <TextInputField label="Order" value={formData.order || ''} onChange={(v) => setField('order', v)} colors={colors} />
                </>
              )}

              {activeForm.kind === 'question' && (
                <>
                  <TextInputField label="Question (Markdown + LaTeX) *" value={formData.question_text || ''} onChange={(v) => setField('question_text', v)} colors={colors} multiline />
                  <View style={{ gap: 6 }}>
                    <Text style={{ fontSize: 12, fontWeight: '600', color: colors.mutedForeground }}>
                      Difficulty
                    </Text>
                    <View style={{ flexDirection: 'row', gap: 8 }}>
                      {(['easy', 'medium', 'hard'] as const).map((d) => {
                        const active = (formData.difficulty || 'medium') === d;
                        return (
                          <TouchableOpacity
                            key={d}
                            onPress={() => setField('difficulty', d)}
                            style={[
                              styles.diffPill,
                              {
                                backgroundColor: active ? colors.primary : colors.card,
                                borderColor: active ? colors.primary : colors.border,
                              },
                            ]}
                          >
                            <Text style={{ fontSize: 12, fontWeight: '700', color: active ? '#FFFFFF' : colors.foreground }}>
                              {d.toUpperCase()}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  </View>
                  <TextInputField label="Answer" value={formData.answer_text || ''} onChange={(v) => setField('answer_text', v)} colors={colors} multiline />
                  <TextInputField label="Solution (step-by-step)" value={formData.solution_text || ''} onChange={(v) => setField('solution_text', v)} colors={colors} multiline />
                  <TextInputField label="Tags (comma-separated)" value={formData.tags || ''} onChange={(v) => setField('tags', v)} colors={colors} />
                  <TextInputField label="Order" value={formData.order || ''} onChange={(v) => setField('order', v)} colors={colors} />
                </>
              )}

              <TouchableOpacity
                disabled={saving}
                onPress={handleSave}
                style={[styles.saveBtn, { backgroundColor: colors.primary, opacity: saving ? 0.6 : 1 }]}
              >
                <Save size={16} color="#FFFFFF" />
                <Text style={styles.saveBtnText}>{saving ? 'Saving…' : 'Save'}</Text>
              </TouchableOpacity>
            </ScrollView>
          </SafeAreaView>
        ) : null}
      </Modal>
    </View>
  );
}

const TextInputField: React.FC<{
  label: string;
  value: string;
  onChange: (v: string) => void;
  colors: { card: string; border: string; foreground: string; mutedForeground: string };
  multiline?: boolean;
  rows?: number;
}> = ({ label, value, onChange, colors, multiline, rows = 4 }) => (
  <View style={{ gap: 5 }}>
    <Text style={{ fontSize: 12, fontWeight: '600', color: colors.mutedForeground }}>{label}</Text>
    <TextInput
      value={value}
      onChangeText={onChange}
      multiline={multiline}
      textAlignVertical={multiline ? 'top' : 'center'}
      style={[
        styles.input,
        {
          borderColor: colors.border,
          backgroundColor: colors.card,
          color: colors.foreground,
          minHeight: multiline ? rows * 22 : 42,
        },
      ]}
    />
  </View>
);

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: 16, gap: 12, paddingBottom: 40 },
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  heading: { fontSize: 16, fontWeight: '700' },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 9,
  },
  primaryBtnText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
  outlineBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
  },
  outlineBtnText: { fontSize: 12, fontWeight: '600' },
  subjectCard: { padding: 12, gap: 10 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  expandLeft: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, minWidth: 0 },
  itemTitle: { fontSize: 15, fontWeight: '700', flexShrink: 1 },
  subTitle: { fontSize: 13, fontWeight: '600', flexShrink: 1 },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  nested: { marginLeft: 12, paddingLeft: 10, borderLeftWidth: 2, gap: 8 },
  chapterBlock: { gap: 6 },
  topicActionsWrap: { gap: 6, paddingLeft: 8 },
  chipBtnRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  miniBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
  },
  leafRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
  },
  leafText: { flex: 1, fontSize: 12 },
  modalScreen: { flex: 1 },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
  },
  modalTitle: { fontSize: 17, fontWeight: '700', textTransform: 'capitalize' },
  modalBody: { padding: 16, gap: 14, paddingBottom: 40 },
  input: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: 13 },
  diffPill: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 999, borderWidth: 1 },
  saveBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 46,
    borderRadius: 10,
    marginTop: 6,
  },
  saveBtnText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
});
