CREATE TABLE public.shorts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  creator_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title text NOT NULL,
  caption text NOT NULL DEFAULT '',
  video_path text NOT NULL UNIQUE,
  status text NOT NULL DEFAULT 'pending',
  views integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT shorts_title_length CHECK (char_length(trim(title)) BETWEEN 3 AND 120),
  CONSTRAINT shorts_caption_length CHECK (char_length(caption) <= 500),
  CONSTRAINT shorts_status_valid CHECK (status IN ('pending', 'approved', 'rejected')),
  CONSTRAINT shorts_views_valid CHECK (views >= 0)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.shorts TO authenticated;
GRANT SELECT ON public.shorts TO anon;
GRANT ALL ON public.shorts TO service_role;

ALTER TABLE public.shorts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "read_published_shorts" ON public.shorts
  FOR SELECT TO anon, authenticated
  USING (status = 'approved');

CREATE POLICY "read_own_shorts" ON public.shorts
  FOR SELECT TO authenticated
  USING (creator_id = auth.uid() OR public.is_editor());

CREATE POLICY "submit_shorts" ON public.shorts
  FOR INSERT TO authenticated
  WITH CHECK (
    creator_id = auth.uid()
    AND public.account_enabled(auth.uid())
    AND (public.has_role(auth.uid(), 'journalist') OR public.is_editor())
    AND (status = 'pending' OR (status = 'approved' AND public.is_editor()))
    AND video_path LIKE (auth.uid()::text || '/%')
  );

CREATE POLICY "moderate_shorts" ON public.shorts
  FOR UPDATE TO authenticated
  USING (public.is_editor())
  WITH CHECK (public.is_editor());

CREATE POLICY "delete_shorts" ON public.shorts
  FOR DELETE TO authenticated
  USING (public.is_editor() OR (creator_id = auth.uid() AND status = 'pending'));

CREATE POLICY "read_own_short_files" ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'news-shorts'
    AND ((storage.foldername(name))[1] = auth.uid()::text OR public.is_editor())
  );

CREATE POLICY "upload_own_short_files" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'news-shorts'
    AND (storage.foldername(name))[1] = auth.uid()::text
    AND public.account_enabled(auth.uid())
    AND (public.has_role(auth.uid(), 'journalist') OR public.is_editor())
  );

CREATE POLICY "manage_short_files" ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id = 'news-shorts' AND public.is_editor());