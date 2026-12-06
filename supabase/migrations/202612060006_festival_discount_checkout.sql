-- Festival discounts: public-safe active discount feed and server-authoritative guest checkout.
-- Apply this migration after 202612060005_festival_marketing_campaigns.sql.

ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS size_skus jsonb NOT NULL DEFAULT '{}'::jsonb;

ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS discount_total numeric(12,2) NOT NULL DEFAULT 0;

ALTER TABLE public.order_items
  ADD COLUMN IF NOT EXISTS original_unit_price numeric(12,2),
  ADD COLUMN IF NOT EXISTS discount_percent numeric(5,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS discount_amount numeric(12,2) NOT NULL DEFAULT 0;

-- Customers can read only active campaign discount rules, never admin greetings or animation settings.
CREATE OR REPLACE FUNCTION public.get_active_festival_discounts()
RETURNS TABLE (
  festival_name text,
  product_id uuid,
  pack_grams integer,
  discount_percent numeric
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT DISTINCT ON (r.product_id, r.pack_grams)
         c.festival_name,
         r.product_id,
         r.pack_grams,
         r.discount_percent
    FROM public.festival_campaigns c
    CROSS JOIN LATERAL jsonb_to_recordset(c.discount_rules)
      AS r(product_id uuid, pack_grams integer, discount_percent numeric)
   WHERE c.is_enabled IS TRUE
     AND c.discount_enabled IS TRUE
     AND (c.starts_at IS NULL OR c.starts_at <= now())
     AND (c.ends_at IS NULL OR c.ends_at >= now())
     AND r.product_id IS NOT NULL
     AND r.pack_grams > 0
     AND r.discount_percent > 0
     AND r.discount_percent <= 100
   ORDER BY r.product_id, r.pack_grams, r.discount_percent DESC, c.starts_at DESC NULLS LAST;
$function$;

REVOKE ALL ON FUNCTION public.get_active_festival_discounts() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_active_festival_discounts() TO anon, authenticated;

-- Server-side price calculation is authoritative; browser-submitted prices are never trusted.
CREATE OR REPLACE FUNCTION public.create_guest_customer_order(
  p_customer_name text,
  p_phone text,
  p_customer_email text,
  p_full_address text,
  p_postal_code text,
  p_items jsonb
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_email text := lower(btrim(coalesce(p_customer_email,'')));
  v_order_id uuid;
  v_item jsonb;
  v_product record;
  v_grams integer;
  v_qty integer;
  v_unit_price numeric(12,2);
  v_original_unit_price numeric(12,2);
  v_discount_percent numeric(5,2) := 0;
  v_line_discount numeric(12,2) := 0;
  v_discount_total numeric(12,2) := 0;
  v_item_sku text;
  v_subtotal numeric(12,2) := 0;
  v_cod_charge constant numeric(12,2) := 40;
  v_recent_count integer;
BEGIN
  IF length(btrim(coalesce(p_customer_name,''))) NOT BETWEEN 2 AND 100
     OR p_phone !~ '^[0-9]{10}$'
     OR v_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
     OR length(btrim(coalesce(p_full_address,''))) < 8
     OR p_postal_code !~ '^[0-9]{6}$' THEN
    RAISE EXCEPTION 'Please provide a valid name, mobile, email and delivery address';
  END IF;

  IF jsonb_typeof(p_items) IS DISTINCT FROM 'array'
     OR jsonb_array_length(p_items) = 0
     OR jsonb_array_length(p_items) > 30 THEN
    RAISE EXCEPTION 'Your shopping bag is empty or contains too many lines';
  END IF;

  SELECT count(*) INTO v_recent_count
    FROM public.guest_order_attempts
   WHERE customer_email = v_email
     AND phone = p_phone
     AND created_at > now() - interval '1 hour';
  IF v_recent_count >= 5 THEN
    RAISE EXCEPTION 'Too many orders were submitted recently. Please try again later.';
  END IF;

  INSERT INTO public.guest_order_attempts (customer_email, phone)
  VALUES (v_email, p_phone);

  INSERT INTO public.orders
    (customer_id, customer_email, customer_name, phone, full_address,
     postal_code, total_amount, order_status, payment_status,
     payment_method, cod_charge, discount_total)
  VALUES
    (NULL, v_email, btrim(p_customer_name), p_phone, btrim(p_full_address),
     p_postal_code, v_cod_charge, 'Pending', 'Pending', 'COD', v_cod_charge, 0)
  RETURNING id INTO v_order_id;

  FOR v_item IN SELECT value FROM jsonb_array_elements(p_items)
  LOOP
    IF coalesce(v_item->>'slug','') = '' THEN
      RAISE EXCEPTION 'An item in your shopping bag is invalid';
    END IF;

    BEGIN
      v_grams := (v_item->>'grams')::integer;
      v_qty := (v_item->>'quantity')::integer;
    EXCEPTION WHEN others THEN
      RAISE EXCEPTION 'Invalid pack size or quantity';
    END;

    IF v_grams < 1 OR v_grams > 10000 OR v_qty < 1 OR v_qty > 100 THEN
      RAISE EXCEPTION 'Invalid pack size or quantity';
    END IF;

    SELECT id, name, sku, slug, price, price_basis_grams, grams, weight_grams,
           sizes, size_skus, is_active, in_stock, stock_quantity
      INTO v_product
      FROM public.products
      WHERE slug = v_item->>'slug'
      LIMIT 1
      FOR UPDATE;

    IF NOT FOUND OR v_product.is_active IS DISTINCT FROM TRUE
       OR v_product.in_stock IS DISTINCT FROM TRUE
       OR coalesce(v_product.stock_quantity, 0) < v_qty THEN
      RAISE EXCEPTION 'A selected product is unavailable or has insufficient stock';
    END IF;

    IF jsonb_typeof(v_product.sizes) = 'array'
       AND jsonb_array_length(v_product.sizes) > 0 THEN
      IF NOT EXISTS (
        SELECT 1 FROM jsonb_array_elements_text(v_product.sizes) s(value)
        WHERE s.value::integer = v_grams
      ) THEN
        RAISE EXCEPTION 'A selected pack size is no longer available';
      END IF;
    ELSE
      IF coalesce(v_product.grams, v_product.weight_grams) <> v_grams THEN
        RAISE EXCEPTION 'A selected pack size is no longer available';
      END IF;
    END IF;

    v_item_sku := coalesce(
      nullif(btrim(coalesce(v_product.size_skus ->> v_grams::text, '')), ''),
      CASE WHEN nullif(btrim(coalesce(v_product.sku, '')), '') IS NULL THEN NULL
           ELSE regexp_replace(btrim(v_product.sku), '-([0-9]+G|[0-9]+KG)$', '', 'i')
                || '-' || CASE WHEN v_grams % 1000 = 0
                               THEN (v_grams / 1000)::text || 'KG'
                               ELSE v_grams::text || 'G' END
      END
    );

    v_original_unit_price := round(
      v_product.price * v_grams /
      greatest(coalesce(v_product.price_basis_grams,
                        v_product.grams, v_product.weight_grams, 1000), 1),
      2
    );

    SELECT coalesce(max(r.discount_percent), 0)
      INTO v_discount_percent
      FROM public.festival_campaigns c
      CROSS JOIN LATERAL jsonb_to_recordset(c.discount_rules)
        AS r(product_id uuid, pack_grams integer, discount_percent numeric)
     WHERE c.is_enabled IS TRUE
       AND c.discount_enabled IS TRUE
       AND (c.starts_at IS NULL OR c.starts_at <= now())
       AND (c.ends_at IS NULL OR c.ends_at >= now())
       AND r.product_id = v_product.id
       AND r.pack_grams = v_grams
       AND r.discount_percent > 0
       AND r.discount_percent <= 100;

    v_discount_percent := coalesce(v_discount_percent, 0);
    v_unit_price := round(v_original_unit_price * (1 - v_discount_percent / 100), 2);
    v_line_discount := round((v_original_unit_price - v_unit_price) * v_qty, 2);

    INSERT INTO public.order_items
      (order_id, product_id, product_name, quantity, unit_price, sku, pack_grams,
       original_unit_price, discount_percent, discount_amount)
    VALUES
      (v_order_id, v_product.id, v_product.name, v_qty, v_unit_price, v_item_sku, v_grams,
       v_original_unit_price, v_discount_percent, v_line_discount);

    v_subtotal := v_subtotal + (v_unit_price * v_qty);
    v_discount_total := v_discount_total + v_line_discount;
  END LOOP;

  UPDATE public.orders
     SET total_amount = v_subtotal + v_cod_charge,
         discount_total = v_discount_total
   WHERE id = v_order_id;

  RETURN v_order_id;
END;
$function$;

REVOKE ALL ON FUNCTION public.create_guest_customer_order(text,text,text,text,text,jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.create_guest_customer_order(text,text,text,text,text,jsonb) TO anon, authenticated;

NOTIFY pgrst, 'reload schema';
