-- =============================================================================
-- QBank: Per-Subject Access Control Migration
-- Date: 2026-12-26
--
-- Design:
--   1. Each subject has `access_mode`: 'restricted' (default, fail-closed) or 'public'.
--   2. `public.subject_access` grants a user access to a restricted subject.
--      Supports both registered users (user_id + user_email) and pre-signup
--      email invites (user_email only; auto-linked when the user signs in).
--   3. Admins (public.is_admin()) always have full access to all subjects.
--   4. Disabled users (status = 'disabled') are blocked even from public subjects.
--   5. RLS enforces `can_access_subject()` across subjects, chapters, subchapters,
--      theory, formulas, and questions.
-- =============================================================================

-- 1. Add access_mode to subjects (default 'restricted' so nothing leaks by default)
ALTER TABLE public.subjects
  ADD COLUMN IF NOT EXISTS access_mode TEXT NOT NULL DEFAULT 'restricted'
    CHECK (access_mode IN ('public', 'restricted'));

-- 2. Create subject_access join table
CREATE TABLE IF NOT EXISTS public.subject_access (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  subject_id UUID NOT NULL REFERENCES public.subjects(id) ON DELETE CASCADE,
  user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  user_email TEXT NOT NULL,
  granted_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT subject_access_email_normalized CHECK (user_email = LOWER(BTRIM(user_email))),
  CONSTRAINT subject_access_unique_subject_email UNIQUE (subject_id, user_email)
);

-- Indexes for fast RLS lookups & admin queries
CREATE INDEX IF NOT EXISTS idx_subject_access_subject_id ON public.subject_access(subject_id);
CREATE INDEX IF NOT EXISTS idx_subject_access_user_id ON public.subject_access(user_id);
CREATE INDEX IF NOT EXISTS idx_subject_access_email_lower ON public.subject_access(LOWER(user_email));
CREATE INDEX IF NOT EXISTS idx_chapters_subject_id ON public.chapters(subject_id);
CREATE INDEX IF NOT EXISTS idx_subchapters_chapter_id ON public.subchapters(chapter_id);
CREATE INDEX IF NOT EXISTS idx_questions_subchapter_id ON public.questions(subchapter_id);

-- 3. Trigger: normalize email and auto-link user_id from profiles if it exists
CREATE OR REPLACE FUNCTION public.handle_subject_access_normalize()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  NEW.user_email := LOWER(BTRIM(NEW.user_email));
  IF NEW.user_id IS NULL THEN
    SELECT id INTO NEW.user_id
    FROM public.profiles
    WHERE LOWER(email) = NEW.user_email
    LIMIT 1;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_subject_access_normalize ON public.subject_access;
CREATE TRIGGER trg_subject_access_normalize
  BEFORE INSERT OR UPDATE ON public.subject_access
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_subject_access_normalize();

-- 4. Auto-link pending email invites when a profile is created/updated
CREATE OR REPLACE FUNCTION public.link_pending_subject_access()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.email IS NOT NULL THEN
    UPDATE public.subject_access
    SET user_id = NEW.id
    WHERE user_id IS NULL
      AND LOWER(user_email) = LOWER(NEW.email);
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_link_pending_subject_access ON public.profiles;
CREATE TRIGGER trg_link_pending_subject_access
  AFTER INSERT OR UPDATE OF email ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.link_pending_subject_access();

-- 5. Backfill helper functions (idempotent in case run standalone)
CREATE OR REPLACE FUNCTION public.is_active_user()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(
    (SELECT status = 'active' FROM public.profiles WHERE id = auth.uid()),
    false
  );
$$;

-- Central access control predicate used by all content RLS policies
CREATE OR REPLACE FUNCTION public.can_access_subject(p_subject_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    public.is_admin()
    OR (
      public.is_active_user()
      AND EXISTS (
        SELECT 1
        FROM public.subjects s
        WHERE s.id = p_subject_id
          AND (
            s.access_mode = 'public'
            OR EXISTS (
              SELECT 1
              FROM public.subject_access sa
              WHERE sa.subject_id = s.id
                AND (
                  sa.user_id = auth.uid()
                  OR LOWER(sa.user_email) = LOWER(COALESCE(auth.jwt() ->> 'email', ''))
                )
            )
          )
      )
    );
$$;

-- 6. RLS on subject_access
ALTER TABLE public.subject_access ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins manage subject_access" ON public.subject_access;
DROP POLICY IF EXISTS "Users view own subject_access" ON public.subject_access;

CREATE POLICY "Users view own subject_access"
  ON public.subject_access
  FOR SELECT
  TO authenticated
  USING (
    public.is_admin()
    OR user_id = auth.uid()
    OR LOWER(user_email) = LOWER(COALESCE(auth.jwt() ->> 'email', ''))
  );

CREATE POLICY "Admins insert subject_access"
  ON public.subject_access
  FOR INSERT
  TO authenticated
  WITH CHECK (public.is_admin());

CREATE POLICY "Admins update subject_access"
  ON public.subject_access
  FOR UPDATE
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY "Admins delete subject_access"
  ON public.subject_access
  FOR DELETE
  TO authenticated
  USING (public.is_admin());

-- 7. Ensure RLS SELECT policies enforce per-subject access across the whole tree
--    Remove the previous blanket active-user policies first.
DO $$
DECLARE
  t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY['subjects', 'chapters', 'subchapters', 'theory', 'formulas', 'questions']
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS "Active users can read %I" ON public.%I;', t, t);
    EXECUTE format('DROP POLICY IF EXISTS "Authenticated users can read %I" ON public.%I;', t, t);
    EXECUTE format('DROP POLICY IF EXISTS "Allow read for authenticated" ON public.%I;', t);
    EXECUTE format('DROP POLICY IF EXISTS "Allow authenticated read" ON public.%I;', t);
    EXECUTE format('DROP POLICY IF EXISTS "Enable read access for all users" ON public.%I;', t);
    EXECUTE format('DROP POLICY IF EXISTS "Authorized users can read %I" ON public.%I;', t, t);
  END LOOP;
END $$;

CREATE POLICY "Authorized users can read subjects"
  ON public.subjects FOR SELECT TO authenticated
  USING (public.can_access_subject(id));

CREATE POLICY "Authorized users can read chapters"
  ON public.chapters FOR SELECT TO authenticated
  USING (public.can_access_subject(subject_id));

CREATE POLICY "Authorized users can read subchapters"
  ON public.subchapters FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.chapters c
      WHERE c.id = chapter_id
        AND public.can_access_subject(c.subject_id)
    )
  );

CREATE POLICY "Authorized users can read theory"
  ON public.theory FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.subchapters sc
      JOIN public.chapters c ON c.id = sc.chapter_id
      WHERE sc.id = subchapter_id
        AND public.can_access_subject(c.subject_id)
    )
  );

CREATE POLICY "Authorized users can read formulas"
  ON public.formulas FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.subchapters sc
      JOIN public.chapters c ON c.id = sc.chapter_id
      WHERE sc.id = subchapter_id
        AND public.can_access_subject(c.subject_id)
    )
  );

CREATE POLICY "Authorized users can read questions"
  ON public.questions FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.subchapters sc
      JOIN public.chapters c ON c.id = sc.chapter_id
      WHERE sc.id = subchapter_id
        AND public.can_access_subject(c.subject_id)
    )
  );

-- 8. Ensure admins can update subjects (e.g. toggling access_mode)
DROP POLICY IF EXISTS "Admins can update subjects" ON public.subjects;
CREATE POLICY "Admins can update subjects"
  ON public.subjects FOR UPDATE TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- =============================================================================
-- NOTE: If you want a specific existing subject to remain open to everyone, run:
--   UPDATE public.subjects SET access_mode = 'public' WHERE slug = '<slug>';
--
-- Also double-check Supabase Dashboard -> Authentication -> Policies to make sure
-- no other permissive SELECT policy (e.g. USING (true)) remains on subjects,
-- chapters, subchapters, theory, formulas, or questions.
-- =============================================================================
