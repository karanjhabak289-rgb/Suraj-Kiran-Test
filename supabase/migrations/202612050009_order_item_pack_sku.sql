-- Persist the exact Premium Chai pack SKU and pack weight on each order line.
-- Apply only after reviewing on a disposable/test database. Do not run on production yet.
ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS size_skus jsonb NOT NULL DEFAULT '{}'::jsonb;

ALTER TABLE public.order_items
  ADD COLUMN IF NOT EXISTS sku text,
  ADD COLUMN IF NOT EXISTS pack_grams integer;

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
     payment_method, cod_charge)
  VALUES
    (NULL, v_email, btrim(p_customer_name), p_phone, btrim(p_full_address),
     p_postal_code, v_cod_charge, 'Pending', 'Pending', 'COD', v_cod_charge)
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

    v_unit_price := round(
      v_product.price * v_grams /
      greatest(coalesce(v_product.price_basis_grams,
                        v_product.grams, v_product.weight_grams, 1000), 1),
      2
    );

    INSERT INTO public.order_items
      (order_id, product_id, product_name, quantity, unit_price, sku, pack_grams)
    VALUES
      (v_order_id, v_product.id, v_product.name, v_qty, v_unit_price, v_item_sku, v_grams);

    v_subtotal := v_subtotal + (v_unit_price * v_qty);
  END LOOP;

  UPDATE public.orders
     SET total_amount = v_subtotal + v_cod_charge
   WHERE id = v_order_id;

  RETURN v_order_id;
END;
$function$;

CREATE OR REPLACE FUNCTION public.create_customer_order(
  p_customer_name text,
  p_phone text,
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
  v_user_id uuid := auth.uid();
  v_email text := auth.jwt() ->> 'email';
  v_order_id uuid;
  v_item jsonb;
  v_product record;
  v_grams integer;
  v_qty integer;
  v_unit_price numeric(12,2);
  v_item_sku text;
  v_total numeric(12,2) := 0;
BEGIN
  IF v_user_id IS NULL OR v_email IS NULL OR length(btrim(v_email)) = 0 THEN
    RAISE EXCEPTION 'Please verify your email before placing an order'
      USING ERRCODE = '42501';
  END IF;

  IF length(btrim(coalesce(p_customer_name,''))) NOT BETWEEN 2 AND 100
     OR p_phone !~ '^[0-9]{10}$'
     OR length(btrim(coalesce(p_full_address,''))) < 8
     OR p_postal_code !~ '^[0-9]{6}$' THEN
    RAISE EXCEPTION 'Please provide valid customer and delivery details';
  END IF;

  IF jsonb_typeof(p_items) <> 'array'
     OR jsonb_array_length(p_items) = 0
     OR jsonb_array_length(p_items) > 30 THEN
    RAISE EXCEPTION 'Your shopping bag is empty or contains too many lines';
  END IF;

  INSERT INTO public.customer_profiles
    (id, email, customer_name, phone, full_address, postal_code, updated_at)
  VALUES
    (v_user_id, lower(btrim(v_email)), btrim(p_customer_name), p_phone,
     btrim(p_full_address), p_postal_code, now())
  ON CONFLICT (id) DO UPDATE SET
    email = EXCLUDED.email,
    customer_name = EXCLUDED.customer_name,
    phone = EXCLUDED.phone,
    full_address = EXCLUDED.full_address,
    postal_code = EXCLUDED.postal_code,
    updated_at = now();

  INSERT INTO public.orders
    (customer_id, customer_email, customer_name, phone, full_address,
     postal_code, total_amount, order_status, payment_status, payment_method, cod_charge)
  VALUES
    (v_user_id, lower(btrim(v_email)), btrim(p_customer_name), p_phone,
     btrim(p_full_address), p_postal_code, 0, 'Pending', 'Pending', 'COD', 40)
  RETURNING id INTO v_order_id;

  FOR v_item IN SELECT value FROM jsonb_array_elements(p_items)
  LOOP
    IF coalesce(v_item->>'slug','') = '' THEN
      RAISE EXCEPTION 'An item in your shopping bag is invalid';
    END IF;

    v_grams := (v_item->>'grams')::integer;
    v_qty := (v_item->>'quantity')::integer;

    IF v_grams < 1 OR v_grams > 10000 OR v_qty < 1 OR v_qty > 100 THEN
      RAISE EXCEPTION 'Invalid pack size or quantity';
    END IF;

    SELECT id, name, sku, slug, price, price_basis_grams, grams, weight_grams,
           sizes, is_active, in_stock, stock_quantity
      INTO v_product
      FROM public.products
      WHERE slug = v_item->>'slug'
      LIMIT 1;

    IF NOT FOUND OR v_product.is_active IS DISTINCT FROM TRUE
       OR v_product.in_stock IS DISTINCT FROM TRUE
       OR coalesce(v_product.stock_quantity, 0) < v_qty THEN
      RAISE EXCEPTION 'A selected product is unavailable. Please refresh your bag.';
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

    v_unit_price := round(
      v_product.price * v_grams /
      greatest(coalesce(v_product.price_basis_grams,
                        v_product.grams, v_product.weight_grams, 1000), 1),
      2
    );

    INSERT INTO public.order_items
      (order_id, product_id, product_name, quantity, unit_price, sku, pack_grams)
    VALUES
      (v_order_id, v_product.id, v_product.name, v_qty, v_unit_price, v_item_sku, v_grams);

    v_total := v_total + (v_unit_price * v_qty);
  END LOOP;

  UPDATE public.orders SET total_amount = v_total + 40 WHERE id = v_order_id;
  RETURN v_order_id;
END;
$function$;

