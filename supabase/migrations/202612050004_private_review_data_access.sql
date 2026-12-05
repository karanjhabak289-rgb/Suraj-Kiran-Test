-- Keep customer email and order identifiers out of public review reads.
-- Admins retrieve private moderation details through a guarded SECURITY DEFINER RPC.

REVOKE SELECT ON public.product_reviews FROM anon, authenticated;
GRANT SELECT (id, product_id, reviewer_name, rating, review_text, photo_paths, created_at)
  ON public.product_reviews TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.admin_list_product_reviews()
RETURNS TABLE (
  id uuid,
  product_id uuid,
  order_id uuid,
  reviewer_name text,
  reviewer_email text,
  rating integer,
  review_text text,
  photo_paths text[],
  moderation_status text,
  created_at timestamptz
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  IF NOT coalesce(public.is_admin(), false) THEN
    RAISE EXCEPTION 'Administrator access required' USING ERRCODE = '42501';
  END IF;
  RETURN QUERY
  SELECT pr.id, pr.product_id, pr.order_id, pr.reviewer_name,
         pr.reviewer_email, pr.rating, pr.review_text, pr.photo_paths,
         pr.moderation_status, pr.created_at
    FROM public.product_reviews pr
   ORDER BY pr.created_at DESC
   LIMIT 200;
END;
$function$;

REVOKE ALL ON FUNCTION public.admin_list_product_reviews() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_list_product_reviews() TO authenticated;
