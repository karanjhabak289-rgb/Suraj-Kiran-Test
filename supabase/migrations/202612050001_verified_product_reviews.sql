-- Verified-purchase product reviews for Suraj Kiran Tea.
-- Apply ONLY to the SURAJ KIRAN TEA INDIA testing Supabase project.
-- Reviews are tied to delivered order_items and authenticated customer email.
-- New reviews remain pending until approved by an administrator.

CREATE TABLE IF NOT EXISTS public.product_reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  order_item_id uuid NOT NULL UNIQUE REFERENCES public.order_items(id) ON DELETE CASCADE,
  reviewer_email text NOT NULL,
  reviewer_name text NOT NULL,
  rating integer NOT NULL CHECK (rating BETWEEN 1 AND 5),
  review_text text NOT NULL CHECK (length(btrim(review_text)) BETWEEN 10 AND 1500),
  photo_paths text[] NOT NULL DEFAULT ARRAY[]::text[],
  moderation_status text NOT NULL DEFAULT 'pending'
    CHECK (moderation_status IN ('pending','approved','rejected')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS product_reviews_product_approved_idx
  ON public.product_reviews(product_id, created_at DESC)
  WHERE moderation_status = 'approved';

ALTER TABLE public.product_reviews ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.product_reviews FROM anon, authenticated;
GRANT SELECT ON public.product_reviews TO anon, authenticated;

DROP POLICY IF EXISTS "Anyone can read approved product reviews" ON public.product_reviews;
CREATE POLICY "Anyone can read approved product reviews"
  ON public.product_reviews FOR SELECT TO anon, authenticated
  USING (moderation_status = 'approved');

CREATE OR REPLACE FUNCTION public.get_my_reviewable_items(p_product_id uuid)
RETURNS TABLE (
  order_item_id uuid,
  order_id uuid,
  product_name text,
  quantity integer,
  order_created_at timestamptz
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_email text := lower(coalesce(auth.jwt() ->> 'email',''));
BEGIN
  IF auth.uid() IS NULL OR v_email = '' THEN
    RAISE EXCEPTION 'Please verify your email first' USING ERRCODE = '42501';
  END IF;
  RETURN QUERY
  SELECT oi.id, o.id, oi.product_name, oi.quantity, o.created_at
    FROM public.order_items oi
    JOIN public.orders o ON o.id = oi.order_id
   WHERE oi.product_id = p_product_id
     AND lower(o.customer_email) = v_email
     AND o.order_status = 'Delivered'
     AND NOT EXISTS (SELECT 1 FROM public.product_reviews pr WHERE pr.order_item_id = oi.id)
   ORDER BY o.created_at DESC;
END;
$function$;

REVOKE ALL ON FUNCTION public.get_my_reviewable_items(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_my_reviewable_items(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.submit_verified_product_review(
  p_order_item_id uuid,
  p_rating integer,
  p_review_text text,
  p_photo_paths text[] DEFAULT ARRAY[]::text[]
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_email text := lower(coalesce(auth.jwt() ->> 'email',''));
  v_item record;
  v_review_id uuid;
  v_path text;
BEGIN
  IF auth.uid() IS NULL OR v_email = '' THEN
    RAISE EXCEPTION 'Please verify your email first' USING ERRCODE = '42501';
  END IF;
  IF p_rating IS NULL OR p_rating NOT BETWEEN 1 AND 5 THEN
    RAISE EXCEPTION 'Please choose a rating from 1 to 5 stars';
  END IF;
  IF length(btrim(coalesce(p_review_text,''))) NOT BETWEEN 10 AND 1500 THEN
    RAISE EXCEPTION 'Please write between 10 and 1,500 characters';
  END IF;
  IF coalesce(cardinality(p_photo_paths),0) > 3 THEN
    RAISE EXCEPTION 'You can add up to 3 photos';
  END IF;

  SELECT oi.id AS order_item_id, oi.order_id, oi.product_id,
         oi.product_name, o.customer_name, o.order_status
    INTO v_item
    FROM public.order_items oi
    JOIN public.orders o ON o.id = oi.order_id
   WHERE oi.id = p_order_item_id
     AND lower(o.customer_email) = v_email
     AND o.order_status = 'Delivered'
   FOR SHARE OF o;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'A delivered purchase for this product could not be verified';
  END IF;

  FOREACH v_path IN ARRAY coalesce(p_photo_paths, ARRAY[]::text[])
  LOOP
    IF v_path NOT LIKE p_order_item_id::text || '/%' OR NOT EXISTS (
      SELECT 1 FROM storage.objects so
       WHERE so.bucket_id = 'review-photos' AND so.name = v_path
    ) THEN
      RAISE EXCEPTION 'A review photo could not be verified';
    END IF;
  END LOOP;

  INSERT INTO public.product_reviews
    (product_id, order_id, order_item_id, reviewer_email, reviewer_name,
     rating, review_text, photo_paths, moderation_status)
  VALUES
    (v_item.product_id, v_item.order_id, v_item.order_item_id, v_email,
     v_item.customer_name, p_rating, btrim(p_review_text),
     coalesce(p_photo_paths, ARRAY[]::text[]), 'pending')
  RETURNING id INTO v_review_id;
  RETURN v_review_id;
EXCEPTION WHEN unique_violation THEN
  RAISE EXCEPTION 'You have already submitted a review for this purchased item';
END;
$function$;

REVOKE ALL ON FUNCTION public.submit_verified_product_review(uuid,integer,text,text[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.submit_verified_product_review(uuid,integer,text,text[]) TO authenticated;

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('review-photos','review-photos',TRUE,5242880,ARRAY['image/jpeg','image/png','image/webp'])
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS "Public can view review photos" ON storage.objects;
CREATE POLICY "Public can view review photos"
  ON storage.objects FOR SELECT TO anon, authenticated
  USING (bucket_id = 'review-photos');

DROP POLICY IF EXISTS "Verified buyers upload review photos" ON storage.objects;
CREATE POLICY "Verified buyers upload review photos"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'review-photos'
    AND EXISTS (
      SELECT 1 FROM public.order_items oi
      JOIN public.orders o ON o.id = oi.order_id
      WHERE oi.id::text = split_part(name, '/', 1)
        AND lower(o.customer_email) = lower(auth.jwt() ->> 'email')
        AND o.order_status = 'Delivered'
    )
  );

DROP POLICY IF EXISTS "Verified buyers update their review photos" ON storage.objects;
CREATE POLICY "Verified buyers update their review photos"
  ON storage.objects FOR UPDATE TO authenticated
  USING (
    bucket_id = 'review-photos'
    AND EXISTS (
      SELECT 1 FROM public.order_items oi JOIN public.orders o ON o.id = oi.order_id
      WHERE oi.id::text = split_part(name, '/', 1)
        AND lower(o.customer_email) = lower(auth.jwt() ->> 'email') AND o.order_status = 'Delivered'
    )
  )
  WITH CHECK (
    bucket_id = 'review-photos'
    AND EXISTS (
      SELECT 1 FROM public.order_items oi JOIN public.orders o ON o.id = oi.order_id
      WHERE oi.id::text = split_part(name, '/', 1)
        AND lower(o.customer_email) = lower(auth.jwt() ->> 'email') AND o.order_status = 'Delivered'
    )
  );

DROP POLICY IF EXISTS "Verified buyers delete their review photos" ON storage.objects;
CREATE POLICY "Verified buyers delete their review photos"
  ON storage.objects FOR DELETE TO authenticated
  USING (
    bucket_id = 'review-photos'
    AND EXISTS (
      SELECT 1 FROM public.order_items oi JOIN public.orders o ON o.id = oi.order_id
      WHERE oi.id::text = split_part(name, '/', 1)
        AND lower(o.customer_email) = lower(auth.jwt() ->> 'email') AND o.order_status = 'Delivered'
    )
  );
