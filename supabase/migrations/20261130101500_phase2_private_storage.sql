INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'studyhub-resources',
  'studyhub-resources',
  false,
  26214400,
  ARRAY[
    'application/pdf',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'text/plain',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation'
  ]
)
ON CONFLICT (id) DO UPDATE
SET
  name = EXCLUDED.name,
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

ALTER TABLE public.resources
  DROP CONSTRAINT IF EXISTS resources_kind_check;
ALTER TABLE public.resources
  ADD CONSTRAINT resources_kind_check
  CHECK (kind IN ('LINK', 'PDF', 'DOC', 'PPT'));

CREATE UNIQUE INDEX IF NOT EXISTS resources_storage_path_unique
  ON public.resources (storage_path)
  WHERE storage_path IS NOT NULL;

DROP POLICY IF EXISTS studyhub_resource_files_insert_own ON storage.objects;
CREATE POLICY studyhub_resource_files_insert_own ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'studyhub-resources'
    AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
    AND EXISTS (
      SELECT 1
      FROM public.courses
      WHERE courses.id::text = (storage.foldername(name))[2]
        AND courses.owner_id = (SELECT auth.uid())
    )
  );

DROP POLICY IF EXISTS studyhub_resource_files_select_own ON storage.objects;
CREATE POLICY studyhub_resource_files_select_own ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'studyhub-resources'
    AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
    AND EXISTS (
      SELECT 1
      FROM public.courses
      WHERE courses.id::text = (storage.foldername(name))[2]
        AND courses.owner_id = (SELECT auth.uid())
    )
  );

DROP POLICY IF EXISTS studyhub_resource_files_delete_own ON storage.objects;
CREATE POLICY studyhub_resource_files_delete_own ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'studyhub-resources'
    AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
    AND EXISTS (
      SELECT 1
      FROM public.courses
      WHERE courses.id::text = (storage.foldername(name))[2]
        AND courses.owner_id = (SELECT auth.uid())
    )
  );
