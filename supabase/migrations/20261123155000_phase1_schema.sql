CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL DEFAULT 'Student',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE OR REPLACE FUNCTION public.handle_new_auth_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name)
  VALUES (
    NEW.id,
    COALESCE(NULLIF(NEW.raw_user_meta_data ->> 'full_name', ''), 'Student')
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_auth_user();

CREATE TABLE IF NOT EXISTS public.courses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  catalog_course_id TEXT,
  title VARCHAR(150) NOT NULL,
  code VARCHAR(50) NOT NULL,
  color TEXT NOT NULL DEFAULT '#76bba9',
  level INTEGER,
  semester INTEGER,
  prerequisite TEXT,
  ltp TEXT,
  units INTEGER,
  status TEXT CHECK (status IN ('C', 'E')),
  sort_order INTEGER,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (id, owner_id)
);

CREATE UNIQUE INDEX IF NOT EXISTS courses_owner_catalog_unique
  ON public.courses (owner_id, catalog_course_id)
  WHERE catalog_course_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS courses_owner_sort_idx
  ON public.courses (owner_id, level, semester, sort_order);

CREATE TABLE IF NOT EXISTS public.resources (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  course_id UUID NOT NULL,
  title VARCHAR(255) NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('LINK', 'PDF', 'DOC')),
  detail TEXT NOT NULL DEFAULT '',
  external_url VARCHAR(2048),
  storage_path TEXT,
  tags TEXT[] NOT NULL DEFAULT '{}',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (id, owner_id),
  FOREIGN KEY (course_id, owner_id)
    REFERENCES public.courses (id, owner_id) ON DELETE NO ACTION,
  CHECK (
    (kind = 'LINK' AND external_url IS NOT NULL AND external_url ~* '^https?://[^/?#@]+([/?#]|$)' AND storage_path IS NULL)
    OR (kind <> 'LINK' AND external_url IS NULL AND storage_path IS NOT NULL)
  )
);

CREATE INDEX IF NOT EXISTS resources_owner_course_updated_idx
  ON public.resources (owner_id, course_id, updated_at DESC);
CREATE INDEX IF NOT EXISTS resources_tags_idx
  ON public.resources USING GIN (tags);

CREATE TABLE IF NOT EXISTS public.saved_resources (
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  resource_id UUID NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, resource_id),
  FOREIGN KEY (resource_id, user_id)
    REFERENCES public.resources (id, owner_id) ON DELETE CASCADE
);

CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS profiles_set_updated_at ON public.profiles;
CREATE TRIGGER profiles_set_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS courses_set_updated_at ON public.courses;
CREATE TRIGGER courses_set_updated_at
  BEFORE UPDATE ON public.courses
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS resources_set_updated_at ON public.resources;
CREATE TRIGGER resources_set_updated_at
  BEFORE UPDATE ON public.resources
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.courses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.resources ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.saved_resources ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS profiles_select_own ON public.profiles;
CREATE POLICY profiles_select_own ON public.profiles
  FOR SELECT TO authenticated USING (id = (SELECT auth.uid()));
DROP POLICY IF EXISTS profiles_update_own ON public.profiles;
CREATE POLICY profiles_update_own ON public.profiles
  FOR UPDATE TO authenticated
  USING (id = (SELECT auth.uid()))
  WITH CHECK (id = (SELECT auth.uid()));

DROP POLICY IF EXISTS courses_select_own ON public.courses;
CREATE POLICY courses_select_own ON public.courses
  FOR SELECT TO authenticated USING (owner_id = (SELECT auth.uid()));
DROP POLICY IF EXISTS courses_insert_own ON public.courses;
CREATE POLICY courses_insert_own ON public.courses
  FOR INSERT TO authenticated WITH CHECK (owner_id = (SELECT auth.uid()));
DROP POLICY IF EXISTS courses_update_own ON public.courses;
CREATE POLICY courses_update_own ON public.courses
  FOR UPDATE TO authenticated
  USING (owner_id = (SELECT auth.uid()))
  WITH CHECK (owner_id = (SELECT auth.uid()));
DROP POLICY IF EXISTS courses_delete_own ON public.courses;
CREATE POLICY courses_delete_own ON public.courses
  FOR DELETE TO authenticated USING (owner_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS resources_select_own ON public.resources;
CREATE POLICY resources_select_own ON public.resources
  FOR SELECT TO authenticated USING (owner_id = (SELECT auth.uid()));
DROP POLICY IF EXISTS resources_insert_own ON public.resources;
CREATE POLICY resources_insert_own ON public.resources
  FOR INSERT TO authenticated
  WITH CHECK (
    owner_id = (SELECT auth.uid())
    AND EXISTS (
      SELECT 1 FROM public.courses
      WHERE courses.id = resources.course_id
        AND courses.owner_id = (SELECT auth.uid())
    )
  );
DROP POLICY IF EXISTS resources_update_own ON public.resources;
CREATE POLICY resources_update_own ON public.resources
  FOR UPDATE TO authenticated
  USING (owner_id = (SELECT auth.uid()))
  WITH CHECK (
    owner_id = (SELECT auth.uid())
    AND EXISTS (
      SELECT 1 FROM public.courses
      WHERE courses.id = resources.course_id
        AND courses.owner_id = (SELECT auth.uid())
    )
  );
DROP POLICY IF EXISTS resources_delete_own ON public.resources;
CREATE POLICY resources_delete_own ON public.resources
  FOR DELETE TO authenticated USING (owner_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS saved_resources_select_own ON public.saved_resources;
CREATE POLICY saved_resources_select_own ON public.saved_resources
  FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()));
DROP POLICY IF EXISTS saved_resources_insert_own ON public.saved_resources;
CREATE POLICY saved_resources_insert_own ON public.saved_resources
  FOR INSERT TO authenticated WITH CHECK (user_id = (SELECT auth.uid()));
DROP POLICY IF EXISTS saved_resources_delete_own ON public.saved_resources;
CREATE POLICY saved_resources_delete_own ON public.saved_resources
  FOR DELETE TO authenticated USING (user_id = (SELECT auth.uid()));

GRANT SELECT, UPDATE ON public.profiles TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.courses TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.resources TO authenticated;
GRANT SELECT, INSERT, DELETE ON public.saved_resources TO authenticated;
