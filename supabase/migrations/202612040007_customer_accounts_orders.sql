-- Customer accounts, saved delivery details, and secure order placement for Suraj Kiran.
-- Apply this migration in the Supabase SQL Editor before enabling the customer checkout UI.

ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS customer_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS customer_email text,
  ADD COLUMN IF NOT EXISTS postal_code text,
  ADD COLUMN IF NOT EXISTS payment_method text NOT NULL DEFAULT 'COD',
  ADD COLUMN IF NOT EXISTS cod_charge numeric(12,2) NOT NULL DEFAULT 0;

-- Keep product availability synchronized with inventory. Zero stock always means out of stock.
CREATE OR REPLACE FUNCTION public.sync_product_availability_from_stock()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $function$
BEGIN
  IF coalesce(NEW.stock_quantity, 0) <= 0 THEN
    NEW.in_stock := false;
  ELSIF TG_OP = 'INSERT' OR coalesce(OLD.stock_quantity, 0) <= 0 THEN
    NEW.in_stock := true;
  END IF;
  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS products_sync_availability_from_stock ON public.products;
CREATE TRIGGER products_sync_availability_from_stock
BEFORE INSERT OR UPDATE OF stock_quantity ON public.products
FOR EACH ROW EXECUTE FUNCTION public.sync_product_availability_from_stock();

UPDATE public.products SET in_stock = false WHERE coalesce(stock_quantity, 0) <= 0;

CREATE TABLE IF NOT EXISTS public.customer_profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text NOT NULL,
  customer_name text NOT NULL,
  phone text NOT NULL,
  full_address text NOT NULL,
  postal_code text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.customer_profiles ENABLE ROW LEVEL SECURITY;

GRANT USAGE ON SCHEMA public TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.customer_profiles TO authenticated;
GRANT SELECT ON public.orders, public.order_items TO authenticated;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname='public' AND tablename='customer_profiles'
      AND policyname='Customers read own profile'
  ) THEN
    CREATE POLICY "Customers read own profile"
      ON public.customer_profiles FOR SELECT TO authenticated
      USING (id = auth.uid() OR public.is_admin());
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname='public' AND tablename='customer_profiles'
      AND policyname='Customers insert own profile'
  ) THEN
    CREATE POLICY "Customers insert own profile"
      ON public.customer_profiles FOR INSERT TO authenticated
      WITH CHECK (id = auth.uid());
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname='public' AND tablename='customer_profiles'
      AND policyname='Customers update own profile'
  ) THEN
    CREATE POLICY "Customers update own profile"
      ON public.customer_profiles FOR UPDATE TO authenticated
      USING (id = auth.uid() OR public.is_admin())
      WITH CHECK (id = auth.uid() OR public.is_admin());
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname='public' AND tablename='orders'
      AND policyname='Customers read own orders'
  ) THEN
    CREATE POLICY "Customers read own orders"
      ON public.orders FOR SELECT TO authenticated
      USING (customer_id = auth.uid());
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname='public' AND tablename='order_items'
      AND policyname='Customers read own order items'
  ) THEN
    CREATE POLICY "Customers read own order items"
      ON public.order_items FOR SELECT TO authenticated
      USING (
        EXISTS (
          SELECT 1 FROM public.orders o
          WHERE o.id = order_items.order_id
            AND o.customer_id = auth.uid()
        )
      );
  END IF;
END
$$;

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

    SELECT id, name, price, price_basis_grams, grams, weight_grams,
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

    v_total := v_total + (v_unit_price * v_qty);
  END LOOP;

  UPDATE public.orders SET total_amount = v_total + 40 WHERE id = v_order_id;
  RETURN v_order_id;
END;
$function$;

REVOKE ALL ON FUNCTION public.create_customer_order(text,text,text,text,jsonb) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.create_customer_order(text,text,text,text,jsonb) FROM anon;
GRANT EXECUTE ON FUNCTION public.create_customer_order(text,text,text,text,jsonb) TO authenticated;


-- Store the customer-facing explanation when an order is cancelled.
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS cancellation_message text;
