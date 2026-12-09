-- Allow verified customers to submit a star rating without writing a comment.
-- Rating remains mandatory; review text and photos are optional.

ALTER TABLE public.product_reviews
  DROP CONSTRAINT IF EXISTS product_reviews_review_text_check;

ALTER TABLE public.product_reviews
  ADD CONSTRAINT product_reviews_review_text_check
  CHECK (length(btrim(review_text)) = 0 OR length(btrim(review_text)) BETWEEN 10 AND 1500);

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
  v_review_text text := btrim(coalesce(p_review_text,''));
BEGIN
  IF auth.uid() IS NULL OR v_email = '' THEN
    RAISE EXCEPTION 'Please verify your email first' USING ERRCODE = '42501';
  END IF;
  IF p_rating IS NULL OR p_rating NOT BETWEEN 1 AND 5 THEN
    RAISE EXCEPTION 'Please choose a rating from 1 to 5 stars';
  END IF;
  IF length(v_review_text) NOT IN (0) AND length(v_review_text) NOT BETWEEN 10 AND 1500 THEN
    RAISE EXCEPTION 'If you add a comment, please write between 10 and 1,500 characters';
  END IF;
  IF coalesce(cardinality(p_photo_paths),0) > 3 THEN
    RAISE EXCEPTION 'You can add up to 3 photos';
  END IF;

  SELECT oi.id AS order_item_id, oi.order_id, oi.product_id,
         oi.product_name, o.customer_name, o.order_status, o.payment_status
    INTO v_item
    FROM public.order_items oi
    JOIN public.orders o ON o.id = oi.order_id
   WHERE oi.id = p_order_item_id
     AND lower(o.customer_email) = v_email
     AND o.order_status = 'Delivered'
     AND o.payment_status = 'Paid'
   FOR SHARE OF o;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'A delivered and paid purchase for this product could not be verified';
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
     v_item.customer_name, p_rating, v_review_text,
     coalesce(p_photo_paths, ARRAY[]::text[]), 'pending')
  RETURNING id INTO v_review_id;
  RETURN v_review_id;
EXCEPTION WHEN unique_violation THEN
  RAISE EXCEPTION 'You have already submitted a review for this purchased item';
END;
$function$;

REVOKE ALL ON FUNCTION public.submit_verified_product_review(uuid,integer,text,text[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.submit_verified_product_review(uuid,integer,text,text[]) TO authenticated;
