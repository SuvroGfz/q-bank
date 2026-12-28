-- =============================================================================
-- QBank: Solution Artboard Support & Cross-Instance Cache Invalidation
-- Date: 2026-12-28
--
-- Changes:
--   1. Adds `solution_artboard_data JSONB` column to `public.questions` so
--      step-by-step solutions can include Excalidraw diagrams.
--   2. Creates `public.cache_invalidation` version table (`content`, `access`)
--      with Postgres triggers that atomically bump versions on any write
--      (Web Admin, Mobile Admin, MCP server, or SQL Editor).
--      This lets multi-instance Vercel serverless caches AND web/mobile
--      client caches evict stale entries immediately without paid Redis infra.
-- =============================================================================

-- 1. Solution artboard column on questions
ALTER TABLE public.questions
  ADD COLUMN IF NOT EXISTS solution_artboard_data JSONB DEFAULT NULL;

-- 2. Cache invalidation version table
CREATE TABLE IF NOT EXISTS public.cache_invalidation (
  scope TEXT PRIMARY KEY CHECK (scope IN ('content', 'access')),
  version BIGINT NOT NULL DEFAULT 1,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

INSERT INTO public.cache_invalidation (scope, version)
VALUES ('content', 1), ('access', 1)
ON CONFLICT (scope) DO NOTHING;

ALTER TABLE public.cache_invalidation ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Authenticated users can read cache_invalidation" ON public.cache_invalidation;
CREATE POLICY "Authenticated users can read cache_invalidation"
  ON public.cache_invalidation
  FOR SELECT
  TO authenticated
  USING (true);

-- Atomic version bump helper (runs with definer rights so triggers work for admins & service role)
CREATE OR REPLACE FUNCTION public.bump_cache_version(p_scope TEXT)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.cache_invalidation (scope, version, updated_at)
  VALUES (p_scope, 2, now())
  ON CONFLICT (scope)
  DO UPDATE SET
    version = public.cache_invalidation.version + 1,
    updated_at = now();
END;
$$;

-- Trigger functions
CREATE OR REPLACE FUNCTION public.trg_bump_content_cache()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  PERFORM public.bump_cache_version('content');
  RETURN COALESCE(NEW, OLD);
END;
$$;

CREATE OR REPLACE FUNCTION public.trg_bump_access_cache()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  PERFORM public.bump_cache_version('access');
  RETURN COALESCE(NEW, OLD);
END;
$$;

CREATE OR REPLACE FUNCTION public.trg_bump_subject_access_on_mode_change()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'UPDATE' AND NEW.access_mode IS DISTINCT FROM OLD.access_mode THEN
    PERFORM public.bump_cache_version('access');
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.trg_bump_access_on_profile_change()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'INSERT' OR TG_OP = 'DELETE' THEN
    PERFORM public.bump_cache_version('access');
  ELSIF NEW.role IS DISTINCT FROM OLD.role OR NEW.status IS DISTINCT FROM OLD.status THEN
    PERFORM public.bump_cache_version('access');
  END IF;
  RETURN COALESCE(NEW, OLD);
END;
$$;

-- Attach triggers on content tables (statement-level to avoid N bumps during bulk inserts)
DO $$
DECLARE
  t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY['subjects', 'chapters', 'subchapters', 'theory', 'formulas', 'questions']
  LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS trg_cache_invalidate_%I ON public.%I;', t, t);
    EXECUTE format(
      'CREATE TRIGGER trg_cache_invalidate_%I AFTER INSERT OR UPDATE OR DELETE ON public.%I FOR EACH STATEMENT EXECUTE FUNCTION public.trg_bump_content_cache();',
      t, t
    );
  END LOOP;
END $$;

-- Attach access triggers
DROP TRIGGER IF EXISTS trg_cache_invalidate_subject_access ON public.subject_access;
CREATE TRIGGER trg_cache_invalidate_subject_access
  AFTER INSERT OR UPDATE OR DELETE ON public.subject_access
  FOR EACH STATEMENT
  EXECUTE FUNCTION public.trg_bump_access_cache();

DROP TRIGGER IF EXISTS trg_cache_invalidate_subject_mode ON public.subjects;
CREATE TRIGGER trg_cache_invalidate_subject_mode
  AFTER UPDATE OF access_mode ON public.subjects
  FOR EACH ROW
  EXECUTE FUNCTION public.trg_bump_subject_access_on_mode_change();

DROP TRIGGER IF EXISTS trg_cache_invalidate_profiles_auth ON public.profiles;
CREATE TRIGGER trg_cache_invalidate_profiles_auth
  AFTER INSERT OR UPDATE OF role, status OR DELETE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.trg_bump_access_on_profile_change();

-- =============================================================================
-- Done! After running this migration:
--   - Questions support both `artboard_data` (question diagram) and
--     `solution_artboard_data` (solution diagram).
--   - Cache versions increment automatically across Web, Mobile, and MCP writes.
-- =============================================================================
