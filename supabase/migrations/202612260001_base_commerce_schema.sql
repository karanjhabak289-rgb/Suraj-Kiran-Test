-- Base commerce schema for the isolated Suraj Kiran test project.
-- Empty tables only: no catalogue data or production records are seeded here.
CREATE TABLE IF NOT EXISTS public.products (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), name text NOT NULL, sku text UNIQUE,
 weight_grams integer NOT NULL CHECK(weight_grams>0), price numeric(12,2) NOT NULL CHECK(price>=0),
 description text, image_url text, stock_quantity integer NOT NULL DEFAULT 0 CHECK(stock_quantity>=0),
 is_active boolean NOT NULL DEFAULT true, created_at timestamptz NOT NULL DEFAULT now(),
 slug text UNIQUE, category text, unit text, grams integer, sizes jsonb NOT NULL DEFAULT '[]',
 images jsonb NOT NULL DEFAULT '[]', short_description text, highlights jsonb NOT NULL DEFAULT '[]',
 in_stock boolean NOT NULL DEFAULT false, size_images jsonb NOT NULL DEFAULT '{}',
 price_basis_grams integer, size_skus jsonb NOT NULL DEFAULT '{}'
);
CREATE TABLE IF NOT EXISTS public.orders (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), customer_name text NOT NULL, phone text NOT NULL,
 full_address text NOT NULL, total_amount numeric(12,2) NOT NULL DEFAULT 0 CHECK(total_amount>=0),
 order_status text NOT NULL DEFAULT 'Pending' CHECK(order_status IN('Pending','Processing','Dispatched','Delivered','Cancelled','Returned')),
 payment_status text NOT NULL DEFAULT 'Pending' CHECK(payment_status IN('Pending','Paid','Failed','Refunded')),
 created_at timestamptz NOT NULL DEFAULT now(), customer_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
 customer_email text, postal_code text, payment_method text NOT NULL DEFAULT 'COD',
 cod_charge numeric(12,2) NOT NULL DEFAULT 40 CHECK(cod_charge>=0), cancellation_message text,
 cancellation_requested_at timestamptz, discount_total numeric(12,2) NOT NULL DEFAULT 0 CHECK(discount_total>=0),
 courier_name text, courier_tracking_number text, courier_tracking_url text, delivery_method text,
 delivery_person_name text, delivery_person_phone text, payment_marked_at timestamptz,
 wallet_coupon_code text, wallet_discount numeric(12,2) NOT NULL DEFAULT 0 CHECK(wallet_discount>=0)
);
CREATE TABLE IF NOT EXISTS public.order_items (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
 product_id uuid REFERENCES public.products(id) ON DELETE SET NULL, product_name text NOT NULL,
 quantity integer NOT NULL CHECK(quantity>0), unit_price numeric(12,2) NOT NULL CHECK(unit_price>=0),
 created_at timestamptz NOT NULL DEFAULT now(), sku text, pack_grams integer,
 original_unit_price numeric(12,2), discount_percent numeric(5,2) NOT NULL DEFAULT 0,
 discount_amount numeric(12,2) NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS public.stock_movements (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE RESTRICT,
 quantity_change integer NOT NULL CHECK(quantity_change<>0), reason text NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(), sku text, pack_grams integer
);
CREATE TABLE IF NOT EXISTS public.order_item_stock_ledger (
 order_item_id uuid PRIMARY KEY REFERENCES public.order_items(id) ON DELETE RESTRICT,
 order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE RESTRICT,
 product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE RESTRICT,
 quantity integer NOT NULL CHECK(quantity>0), deducted_at timestamptz, restored_at timestamptz,
 CHECK(restored_at IS NULL OR deducted_at IS NOT NULL)
);
CREATE TABLE IF NOT EXISTS public.guest_order_attempts (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, customer_email text NOT NULL,
 phone text NOT NULL, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS orders_customer_id_created_at_idx ON public.orders(customer_id,created_at DESC);
CREATE INDEX IF NOT EXISTS orders_customer_email_created_at_idx ON public.orders(lower(customer_email),created_at DESC);
CREATE INDEX IF NOT EXISTS order_items_order_id_idx ON public.order_items(order_id);
CREATE INDEX IF NOT EXISTS stock_movements_product_created_at_idx ON public.stock_movements(product_id,created_at DESC);
CREATE INDEX IF NOT EXISTS order_item_stock_ledger_order_idx ON public.order_item_stock_ledger(order_id);
CREATE INDEX IF NOT EXISTS guest_order_attempts_lookup_idx ON public.guest_order_attempts(customer_email,phone,created_at DESC);
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stock_movements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_item_stock_ledger ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.guest_order_attempts ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.products TO anon,authenticated;
GRANT SELECT,INSERT,UPDATE ON public.products TO authenticated;
GRANT SELECT,UPDATE ON public.orders TO authenticated;
GRANT SELECT ON public.orders,public.order_items,public.stock_movements TO authenticated;
REVOKE ALL ON public.order_item_stock_ledger,public.guest_order_attempts FROM PUBLIC,anon,authenticated;
DO $$
BEGIN
 IF NOT EXISTS(SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='products' AND policyname='Public can read active products') THEN
  CREATE POLICY "Public can read active products" ON public.products FOR SELECT TO anon,authenticated USING(is_active IS TRUE);
 END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='products' AND policyname='Admins can read all products') THEN
  CREATE POLICY "Admins can read all products" ON public.products FOR SELECT TO authenticated USING(public.is_admin());
 END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='products' AND policyname='Admins can insert products') THEN
  CREATE POLICY "Admins can insert products" ON public.products FOR INSERT TO authenticated WITH CHECK(public.is_admin());
 END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='products' AND policyname='Admins can update products') THEN
  CREATE POLICY "Admins can update products" ON public.products FOR UPDATE TO authenticated USING(public.is_admin()) WITH CHECK(public.is_admin());
 END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='orders' AND policyname='Admins can read orders') THEN
  CREATE POLICY "Admins can read orders" ON public.orders FOR SELECT TO authenticated USING(public.is_admin());
 END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='orders' AND policyname='Admins can update orders') THEN
  CREATE POLICY "Admins can update orders" ON public.orders FOR UPDATE TO authenticated USING(public.is_admin()) WITH CHECK(public.is_admin());
 END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='orders' AND policyname='Customers read own orders') THEN
  CREATE POLICY "Customers read own orders" ON public.orders FOR SELECT TO authenticated USING(customer_id=auth.uid());
 END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='orders' AND policyname='Customers read orders by verified email') THEN
  CREATE POLICY "Customers read orders by verified email" ON public.orders FOR SELECT TO authenticated USING(lower(customer_email)=lower(auth.jwt()->>'email'));
 END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='order_items' AND policyname='Admins can read order items') THEN
  CREATE POLICY "Admins can read order items" ON public.order_items FOR SELECT TO authenticated USING(public.is_admin());
 END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='order_items' AND policyname='Customers read own order items') THEN
  CREATE POLICY "Customers read own order items" ON public.order_items FOR SELECT TO authenticated USING(EXISTS(SELECT 1 FROM public.orders o WHERE o.id=order_items.order_id AND o.customer_id=auth.uid()));
 END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='order_items' AND policyname='Customers read items by verified email') THEN
  CREATE POLICY "Customers read items by verified email" ON public.order_items FOR SELECT TO authenticated USING(EXISTS(SELECT 1 FROM public.orders o WHERE o.id=order_items.order_id AND lower(o.customer_email)=lower(auth.jwt()->>'email')));
 END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='stock_movements' AND policyname='Admins can read stock movements') THEN
  CREATE POLICY "Admins can read stock movements" ON public.stock_movements FOR SELECT TO authenticated USING(public.is_admin());
 END IF;
END $$;
NOTIFY pgrst,'reload schema';