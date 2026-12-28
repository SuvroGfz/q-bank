export type Difficulty = 'easy' | 'medium' | 'hard';
export type AccountStatus = 'active' | 'disabled';
export type UserRole = 'admin' | 'user';
export type SubjectAccessMode = 'public' | 'restricted';

// ---- Database row types (match Supabase tables) ----

export interface SubjectRow {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  icon: string | null;
  order: number;
  access_mode?: SubjectAccessMode;
  created_at: string;
}

export interface SubjectAccessRow {
  id: string;
  subject_id: string;
  user_id: string | null;
  user_email: string;
  granted_by: string | null;
  created_at: string;
}

export interface AdminProfileRow {
  id: string;
  email: string | null;
  full_name: string | null;
  avatar_url: string | null;
  role: UserRole;
  status?: AccountStatus;
  last_sign_in_at: string | null;
  created_at: string;
}

export interface SubjectWithAccessMeta extends SubjectRow {
  access_mode: SubjectAccessMode;
  accessCount: number;
}

export interface ChapterRow {
  id: string;
  subject_id: string;
  slug: string;
  name: string;
  description: string | null;
  order: number;
  created_at: string;
}

export interface SubchapterRow {
  id: string;
  chapter_id: string;
  slug: string;
  name: string;
  description: string | null;
  order: number;
  created_at: string;
}

export interface ArtboardData {
  elements: unknown[];
  appState?: Record<string, unknown>;
  files?: Record<string, unknown>;
}

export interface TheoryRow {
  id: string;
  subchapter_id: string;
  content: string;
  artboard_data: ArtboardData | null;
  created_at: string;
  updated_at: string;
}

export interface FormulaRow {
  id: string;
  subchapter_id: string;
  name: string;
  latex: string;
  description: string | null;
  order: number;
}

export interface QuestionRow {
  id: string;
  subchapter_id: string;
  short_id: number;
  order: number;
  difficulty: Difficulty;
  question_text: string;
  answer_text: string | null;
  solution_text: string | null;
  tags: string[];
  artboard_data: ArtboardData | null;
  solution_artboard_data?: ArtboardData | null;
  created_at: string;
}

export interface RecentQuestionRow extends QuestionRow {
  subchapter_name?: string;
  subchapter_slug?: string;
  chapter_name?: string;
  chapter_slug?: string;
  subject_name?: string;
  subject_slug?: string;
}

// ---- App-level types (used by components) ----

export interface SubjectMeta {
  id: string;
  slug: string;
  name: string;
  description: string;
  icon: string;
  chapterCount: number;
  access_mode?: SubjectAccessMode;
}

export interface ChapterMeta {
  id: string;
  slug: string;
  subjectSlug: string;
  name: string;
  description: string;
  subchapterCount: number;
}

export interface SubchapterMeta {
  id: string;
  slug: string;
  chapterSlug: string;
  subjectSlug: string;
  name: string;
  description: string;
  questionCount: number;
  hasTheory: boolean;
  formulaCount: number;
}

export interface SubchapterDetail {
  subchapter: SubchapterRow;
  theory: TheoryRow | null;
  formulas: FormulaRow[];
  questions: QuestionRow[];
  chapterSlug: string;
  chapterName: string;
  subjectSlug: string;
  subjectName: string;
}

export interface User {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
}

export interface AuthContextType {
  user: User | null;
  isAuthenticated: boolean;
  login: () => Promise<void>;
  logout: () => Promise<void>;
}

export type Theme = 'light' | 'dark';

// ---- Backward-compat aliases for old components (QuestionCard, MathTypeSection, etc.) ----

export interface MathTypeCategory {
  id: string;
  name: string;
  description: string;
  formula?: string;
  icon?: string;
}

/** @deprecated Use QuestionRow instead */
export interface Question {
  id: string;
  serial: number;
  question: string;
  answer: string;
  solution: string;
  difficulty: Difficulty;
  typeId?: string;
  tags: string[];
}

/** @deprecated Use ChapterRow instead */
export interface Chapter {
  id: string;
  name: string;
  description: string;
  mathTypes?: MathTypeCategory[];
  questions: Question[];
}

/** @deprecated Use SubjectRow instead */
export interface Subject {
  id: string;
  name: string;
  description: string;
  icon: string;
  chapters: Chapter[];
}
