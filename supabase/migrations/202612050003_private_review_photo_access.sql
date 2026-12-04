-- Corrective hardening for installations that already ran the first review migration.
-- Review photos must remain private until the corresponding review is approved.

UPDATE storage.buckets
   SET public = FALSE,
       file_size_limit = 5242880,
       allowed_mime_types = ARRAY['image/jpeg','image/png','image/webp']
 WHERE id = 'review-photos';

DROP POLICY IF EXISTS "Public can view review photos" ON storage.objects;
DROP POLICY IF EXISTS "Approved review photos are visible" ON storage.objects;
CREATE POLICY "Approved review photos are visible"
  ON storage.objects FOR SELECT TO anon, authenticated
  USING (
    bucket_id = 'review-photos'
    AND (
      EXISTS (
        SELECT 1
          FROM public.product_reviews pr
         WHERE pr.moderation_status = 'approved'
           AND name = ANY(pr.photo_paths)
      )
      OR (auth.role() = 'authenticated' AND public.is_admin())
    )
  );
