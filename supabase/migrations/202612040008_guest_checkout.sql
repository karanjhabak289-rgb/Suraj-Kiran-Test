-- Guest checkout for the Suraj Kiran testing website.
-- Apply ONLY to the SURAJ KIRAN TEA INDIA testing Supabase project after reviewing its schema.
-- No customer auth account is required to place an order.

ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS customer_email text,
  ADD COLUMN IF NOT EXISTS postal_code text,
  ADD COLUMN IF NOT EXISTS payment_method text NOT NULL DEFAULT 'COD',
  ADD COLUMN IF NOT EXISTS cod_charge numeric(12,2) NOT NULL DEFAULT 40,
  ADD COLUMN IF NOT EXISTS cancellation_message text,
  ADD COLUMN IF NOT EXISTS cancellation_requested_at timestamptz;

-- Basic abuse guard for unauthenticated guest checkout (per email + mobile).
CREATE TABLE IF NOT EXISTS public.guest_order_attempts (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  customer_email text NOT NULL,
  phone text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.guest_order_attempts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.guest_order_attempts FROM anon, authenticated;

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

    SELECT id, name, price, price_basis_grams, grams, weight_grams,
           sizes, is_active, in_stock, stock_quantity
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

    v_unit_price := round(
      v_product.price * v_grams /
      greatest(coalesce(v_product.price_basis_grams,
                        v_product.grams, v_product.weight_grams, 1000), 1),
      2
    );

    INSERT INTO public.order_items
      (order_id, product_id, product_name, quantity, unit_price)
    VALUES
      (v_order_id, v_product.id, v_product.name, v_qty, v_unit_price);

    v_subtotal := v_subtotal + (v_unit_price * v_qty);
  END LOOP;

  UPDATE public.orders
     SET total_amount = v_subtotal + v_cod_charge
   WHERE id = v_order_id;

  RETURN v_order_id;
END;
$function$;

REVOKE ALL ON FUNCTION public.create_guest_customer_order(text,text,text,text,text,jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.create_guest_customer_order(text,text,text,text,text,jsonb) TO anon, authenticated;

-- Verified customers can read their own guest orders after using the existing email sign-in link.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname='public' AND tablename='orders'
      AND policyname='Customers read orders by verified email'
  ) THEN
    CREATE POLICY "Customers read orders by verified email"
      ON public.orders FOR SELECT TO authenticated
      USING (lower(customer_email) = lower(auth.jwt() ->> 'email'));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname='public' AND tablename='order_items'
      AND policyname='Customers read items by verified email'
  ) THEN
    CREATE POLICY "Customers read items by verified email"
      ON public.order_items FOR SELECT TO authenticated
      USING (
        EXISTS (
          SELECT 1 FROM public.orders o
          WHERE o.id = order_items.order_id
            AND lower(o.customer_email) = lower(auth.jwt() ->> 'email')
        )
      );
  END IF;
END
$$;

-- Customers may cancel only Pending orders, or request cancellation while Processing.
CREATE OR REPLACE FUNCTION public.request_guest_order_cancellation(p_order_id uuid)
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
    RAISE EXCEPTION 'Please verify your email to manage your order';
  END IF;

  SELECT order_status INTO v_status
    FROM public.orders
   WHERE id = p_order_id
     AND lower(customer_email) = v_email
   FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Order not found for this verified email';
  END IF;

  IF v_status = 'Pending' THEN
    UPDATE public.orders
       SET order_status = 'Cancelled',
           cancellation_message = 'This order was cancelled by the customer.'
     WHERE id = p_order_id;
    RETURN 'Cancelled';
  ELSIF v_status = 'Processing' THEN
    UPDATE public.orders
       SET cancellation_requested_at = now()
     WHERE id = p_order_id;
    RETURN 'Cancellation requested';
  ELSE
    RAISE EXCEPTION 'This order can no longer be cancelled online. Please contact support.';
  END IF;
END;
$function$;

REVOKE ALL ON FUNCTION public.request_guest_order_cancellation(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.request_guest_order_cancellation(uuid) TO authenticated;
