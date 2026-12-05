-- Enforce Delivered + Paid eligibility for each individual order item review.
-- Apply ONLY to the SURAJ KIRAN TEA INDIA testing project.

CREATE OR REPLACE FUNCTION public.get_my_order_item_review_state(p_order_item_id uuid)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_email text := lower(coalesce(auth.jwt() ->> 'email',''));
  v_status text;
BEGIN
  IF auth.uid() IS NULL OR v_email = '' THEN
    RAISE EXCEPTION 'Please verify your email first' USING ERRCODE = '42501';
  END IF;

  SELECT CASE
    WHEN o.order_status <> 'Delivered' OR o.payment_status <> 'Paid' THEN 'not_eligible'
    WHEN EXISTS (SELECT 1 FROM public.product_reviews pr WHERE pr.order_item_id = oi.id) THEN 'submitted'
    ELSE 'eligible'
  END
  INTO v_status
  FROM public.order_items oi
  JOIN public.orders o ON o.id = oi.order_id
  WHERE oi.id = p_order_item_id
    AND lower(o.customer_email) = v_email;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'This purchase could not be verified for your account' USING ERRCODE = '42501';
  END IF;
  RETURN v_status;
END;
$function$;

REVOKE ALL ON FUNCTION public.get_my_order_item_review_state(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_my_order_item_review_state(uuid) TO authenticated;

-- Keep the product-detail review entry point subject to the same paid-order gate.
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
     AND o.payment_status = 'Paid'
     AND NOT EXISTS (SELECT 1 FROM public.product_reviews pr WHERE pr.order_item_id = oi.id)
   ORDER BY o.created_at DESC;
END;
$function$;

REVOKE ALL ON FUNCTION public.get_my_reviewable_items(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_my_reviewable_items(uuid) TO authenticated;

-- Replace the submit RPC so eligibility is enforced in the database, not just the page UI.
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
