-- Admin moderation tools for verified product reviews.
-- Apply after 202612050001_verified_product_reviews.sql in the testing project.

DROP POLICY IF EXISTS "Admins can read all product reviews" ON public.product_reviews;
CREATE POLICY "Admins can read all product reviews"
  ON public.product_reviews FOR SELECT TO authenticated
  USING (public.is_admin());

CREATE OR REPLACE FUNCTION public.admin_set_product_review_status(
  p_review_id uuid,
  p_status text
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  IF NOT coalesce(public.is_admin(), false) THEN
    RAISE EXCEPTION 'Administrator access required' USING ERRCODE = '42501';
  END IF;
  IF p_status NOT IN ('approved','rejected') THEN
    RAISE EXCEPTION 'Invalid review status';
  END IF;
  UPDATE public.product_reviews
     SET moderation_status = p_status
   WHERE id = p_review_id;
  RETURN FOUND;
END;
$function$;

REVOKE ALL ON FUNCTION public.admin_set_product_review_status(uuid,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_set_product_review_status(uuid,text) TO authenticated;

CREATE OR REPLACE FUNCTION public.admin_remove_review_photo(
  p_review_id uuid,
  p_photo_path text
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  IF NOT coalesce(public.is_admin(), false) THEN
    RAISE EXCEPTION 'Administrator access required' USING ERRCODE = '42501';
  END IF;
  UPDATE public.product_reviews
     SET photo_paths = array_remove(photo_paths, p_photo_path)
   WHERE id = p_review_id
     AND p_photo_path = ANY(photo_paths);
  RETURN FOUND;
END;
$function$;

REVOKE ALL ON FUNCTION public.admin_remove_review_photo(uuid,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_remove_review_photo(uuid,text) TO authenticated;

CREATE OR REPLACE FUNCTION public.admin_delete_product_review(p_review_id uuid)
RETURNS text[]
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_paths text[];
BEGIN
  IF NOT coalesce(public.is_admin(), false) THEN
    RAISE EXCEPTION 'Administrator access required' USING ERRCODE = '42501';
  END IF;
  DELETE FROM public.product_reviews
   WHERE id = p_review_id
  RETURNING photo_paths INTO v_paths;
  RETURN coalesce(v_paths, ARRAY[]::text[]);
END;
$function$;

REVOKE ALL ON FUNCTION public.admin_delete_product_review(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_delete_product_review(uuid) TO authenticated;

-- Only administrators may remove objects from the customer review photo bucket.
DROP POLICY IF EXISTS "Admins can delete review photos" ON storage.objects;
CREATE POLICY "Admins can delete review photos"
  ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'review-photos' AND public.is_admin());
