import React, { useState, useEffect } from 'react';
import { Navigate } from 'react-router-dom';
import {
  Plus,
  Trash2,
  ChevronRight,
  ChevronDown,
  Layers,
  FileText,
  Save,
  X,
  Shield,
  Settings,
  BookOpen,
  BarChart3,
  Users,
  Lock,
  Globe,
} from 'lucide-react';
import type { SubjectWithAccessMeta } from '@qbank/shared';
import { PageShell, PageHeader } from '../components/ui/PageShell';
import { Card, CardContent } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../lib/supabase';
import {
  createSubject, deleteSubject,
  createChapter, deleteChapter,
  createSubchapter, deleteSubchapter,
  createQuestion, deleteQuestion,
  createFormula, deleteFormula,
  upsertTheory,
} from '../data/admin';
import { listSubjectsWithAccess } from '../data/access';
import { SubjectAccessDrawer } from '../components/admin/SubjectAccessDrawer';
import { AdminSettingsTab } from './AdminSettingsTab';
import { AdminInsightsTab } from './AdminInsightsTab';
import { AdminUsersTab } from './AdminUsersTab';

// ---- Reusable form field ----
const Field: React.FC<{
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  multiline?: boolean;
  required?: boolean;
}> = ({ label, value, onChange, placeholder, multiline, required }) => (
  <div className="space-y-1">
    <label className="text-xs font-medium text-muted-foreground">{label}</label>
    {multiline ? (
      <textarea
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        rows={5}
        required={required}
        className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 resize-y"
      />
    ) : (
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        required={required}
        className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50"
      />
    )}
  </div>
);

// ---- Toast ----
const Toast: React.FC<{ message: string; type: 'success' | 'error'; onClose: () => void }> = ({
  message, type, onClose,
}) => (
  <div className={`fixed bottom-4 right-4 z-50 max-w-[calc(100vw-2rem)] break-words px-4 py-3 rounded-lg shadow-lg text-sm font-medium flex items-center gap-2
    ${type === 'success' ? 'bg-emerald-500 text-white' : 'bg-red-500 text-white'}`}>
    {message}
    <button onClick={onClose} className="ml-2 hover:opacity-80 cursor-pointer"><X className="h-4 w-4" /></button>
  </div>
);

// ---- Main Admin Page ----
export const AdminPage: React.FC = () => {
  const { isAdmin } = useAuth();

  const [activeTab, setActiveTab] = useState<'insights' | 'users' | 'content' | 'settings'>('insights');

  const [subjects, setSubjects] = useState<SubjectWithAccessMeta[]>([]);
  const [chapters, setChapters] = useState<any[]>([]);
  const [subchapters, setSubchapters] = useState<any[]>([]);
  const [expandedSubject, setExpandedSubject] = useState<string | null>(null);
  const [expandedChapter, setExpandedChapter] = useState<string | null>(null);
  const [expandedSubchapter, setExpandedSubchapter] = useState<string | null>(null);
  const [accessSubject, setAccessSubject] = useState<SubjectWithAccessMeta | null>(null);

  // Forms
  const [showForm, setShowForm] = useState<string | null>(null);
  const [formParentId, setFormParentId] = useState<string>('');
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  // Form fields
  const [formData, setFormData] = useState<Record<string, string>>({});

  if (!isAdmin) return <Navigate to="/" replace />;

  const showToast = React.useCallback((message: string, type: 'success' | 'error' = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3000);
  }, []);

  const handleCloseAccessDrawer = React.useCallback(() => {
    setAccessSubject(null);
  }, []);

  const loadSubjects = async () => {
    try {
      const list = await listSubjectsWithAccess();
      setSubjects(list);
    } catch {
      const { data } = await supabase.from('subjects').select('*').order('order');
      setSubjects(
        ((data || []) as any[]).map((s) => ({
          ...s,
          access_mode: s.access_mode || 'restricted',
          accessCount: 0,
        }))
      );
    }
  };

  const handleAccessUpdated = React.useCallback(
    (subjectId: string, patch: Partial<Pick<SubjectWithAccessMeta, 'access_mode' | 'accessCount'>>) => {
      setSubjects((prev) =>
        prev.map((s) => (s.id === subjectId ? { ...s, ...patch } : s))
      );
      setAccessSubject((prev) =>
        prev && prev.id === subjectId ? { ...prev, ...patch } : prev
      );
    },
    []
  );

  const loadChapters = async (subjectId: string) => {
    const { data } = await supabase.from('chapters').select('*').eq('subject_id', subjectId).order('order');
    setChapters(data || []);
  };

  const loadSubchapters = async (chapterId: string) => {
    const { data } = await supabase.from('subchapters').select('*').eq('chapter_id', chapterId).order('order');
    setSubchapters(data || []);
  };

  // Load on mount
  useEffect(() => { loadSubjects(); }, []);

  const resetForm = () => {
    setShowForm(null);
    setFormData({});
    setFormParentId('');
  };

  const handleCreateSubject = async () => {
    try {
      await createSubject({
        slug: formData.slug || formData.name?.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '') || '',
        name: formData.name || '',
        description: formData.description || '',
        icon: formData.icon || '📚',
        order: parseInt(formData.order || '0'),
      });
      showToast('Subject created!');
      resetForm();
      loadSubjects();
    } catch (err: any) {
      showToast(err.message || 'Failed to create subject', 'error');
    }
  };

  const handleCreateChapter = async () => {
    try {
      await createChapter({
        subject_id: formParentId,
        slug: formData.slug || formData.name?.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '') || '',
        name: formData.name || '',
        description: formData.description || '',
        order: parseInt(formData.order || '0'),
      });
      showToast('Chapter created!');
      resetForm();
      loadChapters(formParentId);
    } catch (err: any) {
      showToast(err.message || 'Failed to create chapter', 'error');
    }
  };

  const handleCreateSubchapter = async () => {
    try {
      await createSubchapter({
        chapter_id: formParentId,
        slug: formData.slug || formData.name?.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '') || '',
        name: formData.name || '',
        description: formData.description || '',
        order: parseInt(formData.order || '0'),
      });
      showToast('Subchapter created!');
      resetForm();
      loadSubchapters(formParentId);
    } catch (err: any) {
      showToast(err.message || 'Failed to create subchapter', 'error');
    }
  };

  const handleCreateQuestion = async () => {
    try {
      await createQuestion({
        subchapter_id: formParentId,
        order: parseInt(formData.order || '1'),
        difficulty: (formData.difficulty as 'easy' | 'medium' | 'hard') || 'medium',
        question_text: formData.question_text || '',
        answer_text: formData.answer_text || '',
        solution_text: formData.solution_text || '',
        tags: formData.tags ? formData.tags.split(',').map((t) => t.trim()) : [],
      });
      showToast('Question created!');
      resetForm();
    } catch (err: any) {
      showToast(err.message || 'Failed to create question', 'error');
    }
  };

  const handleCreateFormula = async () => {
    try {
      await createFormula({
        subchapter_id: formParentId,
        name: formData.name || '',
        latex: formData.latex || '',
        description: formData.description || '',
        order: parseInt(formData.order || '0'),
      });
      showToast('Formula created!');
      resetForm();
    } catch (err: any) {
      showToast(err.message || 'Failed to create formula', 'error');
    }
  };

  const handleSaveTheory = async () => {
    try {
      await upsertTheory(formParentId, formData.content || '');
      showToast('Theory saved!');
      resetForm();
    } catch (err: any) {
      showToast(err.message || 'Failed to save theory', 'error');
    }
  };

  const handleDelete = async (table: string, id: string, label: string) => {
    if (!confirm(`Delete "${label}"? This will also delete all nested content.`)) return;
    try {
      if (table === 'subjects') { await deleteSubject(id); loadSubjects(); }
      else if (table === 'chapters') { await deleteChapter(id); if (expandedSubject) loadChapters(expandedSubject); }
      else if (table === 'subchapters') { await deleteSubchapter(id); if (expandedChapter) loadSubchapters(expandedChapter); }
      else if (table === 'questions') { await deleteQuestion(id); }
      else if (table === 'formulas') { await deleteFormula(id); }
      showToast(`Deleted "${label}"`);
    } catch (err: any) {
      showToast(err.message || 'Delete failed', 'error');
    }
  };

  const openForm = (type: string, parentId: string = '') => {
    setShowForm(type);
    setFormParentId(parentId);
    setFormData({});
  };

  const setField = (key: string, value: string) =>
    setFormData((prev) => ({ ...prev, [key]: value }));

  return (
    <PageShell>
      <PageHeader
        title="Admin Panel"
        subtitle="Manage content and MCP server settings"
        icon={<Shield className="h-6 w-6 text-amber-500" />}
      />

      {/* Tabs */}
      <div className="flex gap-1 p-1 rounded-lg bg-muted/50 border border-border mb-6 overflow-x-auto">
        <button
          onClick={() => setActiveTab('insights')}
          className={`flex items-center gap-2 px-4 py-2 rounded-md text-sm font-medium transition-all cursor-pointer shrink-0 ${
            activeTab === 'insights'
              ? 'bg-background text-foreground shadow-sm'
              : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          <BarChart3 className="h-4 w-4" />
          Insights
        </button>
        <button
          onClick={() => setActiveTab('users')}
          className={`flex items-center gap-2 px-4 py-2 rounded-md text-sm font-medium transition-all cursor-pointer shrink-0 ${
            activeTab === 'users'
              ? 'bg-background text-foreground shadow-sm'
              : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          <Users className="h-4 w-4" />
          Users
        </button>
        <button
          onClick={() => setActiveTab('content')}
          className={`flex items-center gap-2 px-4 py-2 rounded-md text-sm font-medium transition-all cursor-pointer shrink-0 ${
            activeTab === 'content'
              ? 'bg-background text-foreground shadow-sm'
              : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          <BookOpen className="h-4 w-4" />
          Content
        </button>
        <button
          onClick={() => setActiveTab('settings')}
          className={`flex items-center gap-2 px-4 py-2 rounded-md text-sm font-medium transition-all cursor-pointer shrink-0 ${
            activeTab === 'settings'
              ? 'bg-background text-foreground shadow-sm'
              : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          <Settings className="h-4 w-4" />
          MCP Settings
        </button>
      </div>

      {/* Insights Tab */}
      {activeTab === 'insights' && <AdminInsightsTab />}

      {/* Users Tab */}
      {activeTab === 'users' && <AdminUsersTab />}

      {/* Settings Tab */}
      {activeTab === 'settings' && <AdminSettingsTab />}

      {/* Content Tab */}
      {activeTab === 'content' && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-foreground">Subjects</h2>
            <Button size="sm" variant="primary" onClick={() => openForm('subject')} className="gap-1.5 text-xs">
              <Plus className="h-3.5 w-3.5" /> New Subject
            </Button>
          </div>

          {subjects.map((s) => (
            <Card key={s.id}>
              <CardContent className="p-4 pt-4 space-y-3">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <button
                    onClick={() => {
                      const next = expandedSubject === s.id ? null : s.id;
                      setExpandedSubject(next);
                      if (next) loadChapters(next);
                    }}
                    className="flex items-center gap-2 text-left cursor-pointer min-w-0"
                  >
                    {expandedSubject === s.id ? <ChevronDown className="h-4 w-4 shrink-0" /> : <ChevronRight className="h-4 w-4 shrink-0" />}
                    <span className="text-lg select-none">{s.icon}</span>
                    <span className="font-semibold text-foreground truncate">{s.name}</span>
                    <span className="text-xs text-muted-foreground hidden sm:inline">/{s.slug}</span>
                  </button>
                  <div className="flex items-center gap-2 shrink-0">
                    <span
                      className={`inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full border ${
                        s.access_mode === 'public'
                          ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/25'
                          : 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/25'
                      }`}
                    >
                      {s.access_mode === 'public' ? (
                        <Globe className="h-3 w-3" />
                      ) : (
                        <Lock className="h-3 w-3" />
                      )}
                      {s.access_mode === 'public' ? 'Public' : `Restricted · ${s.accessCount}`}
                    </span>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setAccessSubject(s)}
                      className="gap-1.5 text-xs h-8"
                      title="Manage student access for this subject"
                    >
                      <Users className="h-3.5 w-3.5 text-primary" />
                      Access
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => handleDelete('subjects', s.id, s.name)}
                      className="text-rose-500 hover:text-rose-600 hover:bg-rose-500/10">
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>

                {/* Chapters under this subject */}
                {expandedSubject === s.id && (
                  <div className="ml-6 space-y-2 border-l-2 border-primary/20 pl-4">
                    <Button size="sm" variant="outline" onClick={() => openForm('chapter', s.id)} className="gap-1.5 text-xs">
                      <Plus className="h-3 w-3" /> New Chapter
                    </Button>

                    {chapters.map((ch) => (
                      <div key={ch.id} className="space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <button
                            onClick={() => {
                              const next = expandedChapter === ch.id ? null : ch.id;
                              setExpandedChapter(next);
                              if (next) loadSubchapters(next);
                            }}
                            className="flex min-w-0 items-center gap-2 text-left cursor-pointer"
                          >
                            {expandedChapter === ch.id ? <ChevronDown className="h-3.5 w-3.5 shrink-0" /> : <ChevronRight className="h-3.5 w-3.5 shrink-0" />}
                            <Layers className="h-3.5 w-3.5 shrink-0 text-primary" />
                            <span className="min-w-0 break-words text-sm font-medium text-foreground">{ch.name}</span>
                            <span className="hidden sm:inline max-w-40 truncate text-xs text-muted-foreground">/{ch.slug}</span>
                          </button>
                          <Button size="sm" variant="ghost" onClick={() => handleDelete('chapters', ch.id, ch.name)}
                            className="text-red-500 hover:text-red-600 hover:bg-red-500/10 h-7 w-7 shrink-0 p-0">
                            <Trash2 className="h-3 w-3" />
                          </Button>
                        </div>

                        {/* Subchapters under this chapter */}
                        {expandedChapter === ch.id && (
                          <div className="ml-5 space-y-2 border-l-2 border-amber-500/20 pl-4">
                            <div className="flex gap-1.5">
                              <Button size="sm" variant="outline" onClick={() => openForm('subchapter', ch.id)} className="gap-1 text-[11px]">
                                <Plus className="h-3 w-3" /> Topic
                              </Button>
                            </div>

                            {subchapters.map((sc) => (
                              <div key={sc.id} className="space-y-1">
                                <div className="flex items-center justify-between gap-2">
                                  <button
                                    onClick={() => setExpandedSubchapter(expandedSubchapter === sc.id ? null : sc.id)}
                                    className="flex min-w-0 items-center gap-2 text-left cursor-pointer"
                                  >
                                    {expandedSubchapter === sc.id ? <ChevronDown className="h-3 w-3 shrink-0" /> : <ChevronRight className="h-3 w-3 shrink-0" />}
                                    <FileText className="h-3.5 w-3.5 shrink-0 text-amber-500" />
                                    <span className="min-w-0 break-words text-sm text-foreground">{sc.name}</span>
                                  </button>
                                  <Button size="sm" variant="ghost" onClick={() => handleDelete('subchapters', sc.id, sc.name)}
                                    className="text-red-500 hover:text-red-600 hover:bg-red-500/10 h-7 w-7 shrink-0 p-0">
                                    <Trash2 className="h-3 w-3" />
                                  </Button>
                                </div>

                                {expandedSubchapter === sc.id && (
                                  <div className="ml-5 flex gap-1.5 flex-wrap">
                                    <Button size="sm" variant="outline" onClick={() => openForm('question', sc.id)} className="gap-1 text-[11px]">
                                      <Plus className="h-3 w-3" /> Question
                                    </Button>
                                    <Button size="sm" variant="outline" onClick={() => openForm('formula', sc.id)} className="gap-1 text-[11px]">
                                      <Plus className="h-3 w-3" /> Formula
                                    </Button>
                                    <Button size="sm" variant="outline" onClick={() => openForm('theory', sc.id)} className="gap-1 text-[11px]">
                                      <Plus className="h-3 w-3" /> Theory
                                    </Button>
                                  </div>
                                )}
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* ---- Modal Form ---- */}
      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <Card className="w-full max-w-lg max-h-[85vh] overflow-y-auto">
            <CardContent className="p-6 pt-6 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-bold text-foreground capitalize">
                  New {showForm}
                </h3>
                <Button variant="ghost" size="icon" onClick={resetForm}>
                  <X className="h-4 w-4" />
                </Button>
              </div>

              {/* Subject form */}
              {showForm === 'subject' && (
                <>
                  <Field label="Name" value={formData.name || ''} onChange={(v) => setField('name', v)} placeholder="e.g. Mathematics" required />
                  <Field label="Slug (URL-safe)" value={formData.slug || ''} onChange={(v) => setField('slug', v)} placeholder="e.g. mathematics (auto-generated if empty)" />
                  <Field label="Description" value={formData.description || ''} onChange={(v) => setField('description', v)} placeholder="Short description" multiline />
                  <Field label="Icon (emoji)" value={formData.icon || ''} onChange={(v) => setField('icon', v)} placeholder="📐" />
                  <Field label="Order" value={formData.order || ''} onChange={(v) => setField('order', v)} placeholder="1" />
                  <Button variant="primary" onClick={handleCreateSubject} className="w-full gap-2">
                    <Save className="h-4 w-4" /> Create Subject
                  </Button>
                </>
              )}

              {/* Chapter form */}
              {showForm === 'chapter' && (
                <>
                  <Field label="Name" value={formData.name || ''} onChange={(v) => setField('name', v)} placeholder="e.g. Algebra & Polynomials" required />
                  <Field label="Slug" value={formData.slug || ''} onChange={(v) => setField('slug', v)} placeholder="e.g. algebra (auto-generated if empty)" />
                  <Field label="Description" value={formData.description || ''} onChange={(v) => setField('description', v)} placeholder="Short description" multiline />
                  <Field label="Order" value={formData.order || ''} onChange={(v) => setField('order', v)} placeholder="1" />
                  <Button variant="primary" onClick={handleCreateChapter} className="w-full gap-2">
                    <Save className="h-4 w-4" /> Create Chapter
                  </Button>
                </>
              )}

              {/* Subchapter form */}
              {showForm === 'subchapter' && (
                <>
                  <Field label="Name" value={formData.name || ''} onChange={(v) => setField('name', v)} placeholder="e.g. Quadratic Equations" required />
                  <Field label="Slug" value={formData.slug || ''} onChange={(v) => setField('slug', v)} placeholder="e.g. quadratic-equations" />
                  <Field label="Description" value={formData.description || ''} onChange={(v) => setField('description', v)} placeholder="Short description" multiline />
                  <Field label="Order" value={formData.order || ''} onChange={(v) => setField('order', v)} placeholder="1" />
                  <Button variant="primary" onClick={handleCreateSubchapter} className="w-full gap-2">
                    <Save className="h-4 w-4" /> Create Topic
                  </Button>
                </>
              )}

              {/* Question form */}
              {showForm === 'question' && (
                <>
                  <Field label="Question (Markdown + LaTeX)" value={formData.question_text || ''} onChange={(v) => setField('question_text', v)}
                    placeholder="Solve: $$2x^2 - 7x + 3 = 0$$" multiline required />
                  <div className="space-y-1">
                    <label className="text-xs font-medium text-muted-foreground">Difficulty</label>
                    <select
                      value={formData.difficulty || 'medium'}
                      onChange={(e) => setField('difficulty', e.target.value)}
                      className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/50"
                    >
                      <option value="easy">Easy</option>
                      <option value="medium">Medium</option>
                      <option value="hard">Hard</option>
                    </select>
                  </div>
                  <Field label="Answer (short)" value={formData.answer_text || ''} onChange={(v) => setField('answer_text', v)}
                    placeholder="$x = 3$ or $x = 1/2$" multiline />
                  <Field label="Solution (step-by-step, Markdown + LaTeX)" value={formData.solution_text || ''} onChange={(v) => setField('solution_text', v)}
                    placeholder="**Step 1:** ..." multiline />
                  <Field label="Tags (comma-separated)" value={formData.tags || ''} onChange={(v) => setField('tags', v)}
                    placeholder="quadratic, algebra, factoring" />
                  <Field label="Order" value={formData.order || ''} onChange={(v) => setField('order', v)} placeholder="1" />
                  <Button variant="primary" onClick={handleCreateQuestion} className="w-full gap-2">
                    <Save className="h-4 w-4" /> Create Question
                  </Button>
                </>
              )}

              {/* Formula form */}
              {showForm === 'formula' && (
                <>
                  <Field label="Name" value={formData.name || ''} onChange={(v) => setField('name', v)} placeholder="e.g. Quadratic Formula" required />
                  <Field label="LaTeX" value={formData.latex || ''} onChange={(v) => setField('latex', v)}
                    placeholder="x = \dfrac{-b \pm \sqrt{b^2 - 4ac}}{2a}" required />
                  <Field label="Description" value={formData.description || ''} onChange={(v) => setField('description', v)} placeholder="General solution for ax² + bx + c = 0" />
                  <Field label="Order" value={formData.order || ''} onChange={(v) => setField('order', v)} placeholder="1" />
                  <Button variant="primary" onClick={handleCreateFormula} className="w-full gap-2">
                    <Save className="h-4 w-4" /> Create Formula
                  </Button>
                </>
              )}

              {/* Theory form */}
              {showForm === 'theory' && (
                <>
                  <Field label="Content (Markdown + LaTeX)" value={formData.content || ''} onChange={(v) => setField('content', v)}
                    placeholder={"## Quadratic Equations\n\nA **quadratic equation** is..."} multiline required />
                  <p className="text-xs text-muted-foreground">
                    Supports full Markdown with LaTeX math. Use $...$ for inline and $$...$$ for display math.
                  </p>
                  <Button variant="primary" onClick={handleSaveTheory} className="w-full gap-2">
                    <Save className="h-4 w-4" /> Save Theory
                  </Button>
                </>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      <SubjectAccessDrawer
        subject={accessSubject}
        onClose={handleCloseAccessDrawer}
        onUpdated={handleAccessUpdated}
        onToast={showToast}
      />

      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}
    </PageShell>
  );
};
