-- Admin dashboard permissions for Suraj Kiran.
-- Safe to run in Supabase SQL Editor. Does not expose orders or stock history to anon users.

GRANT USAGE ON SCHEMA public TO authenticated;

-- Table privileges required by PostgREST before row-level security policies are evaluated.
GRANT SELECT, INSERT, UPDATE ON TABLE public.products TO authenticated;
GRANT SELECT, UPDATE ON TABLE public.orders TO authenticated;
GRANT SELECT ON TABLE public.stock_movements TO authenticated;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'products'
      AND policyname = 'Admins can read all products'
  ) THEN
    CREATE POLICY "Admins can read all products"
      ON public.products FOR SELECT TO authenticated
      USING (public.is_admin());
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'products'
      AND policyname = 'Admins can insert products'
  ) THEN
    CREATE POLICY "Admins can insert products"
      ON public.products FOR INSERT TO authenticated
      WITH CHECK (public.is_admin());
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'products'
      AND policyname = 'Admins can update products'
  ) THEN
    CREATE POLICY "Admins can update products"
      ON public.products FOR UPDATE TO authenticated
      USING (public.is_admin())
      WITH CHECK (public.is_admin());
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'orders'
      AND policyname = 'Admins can read orders'
  ) THEN
    CREATE POLICY "Admins can read orders"
      ON public.orders FOR SELECT TO authenticated
      USING (public.is_admin());
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'orders'
      AND policyname = 'Admins can update orders'
  ) THEN
    CREATE POLICY "Admins can update orders"
      ON public.orders FOR UPDATE TO authenticated
      USING (public.is_admin())
      WITH CHECK (public.is_admin());
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'stock_movements'
      AND policyname = 'Admins can read stock movements'
  ) THEN
    CREATE POLICY "Admins can read stock movements"
      ON public.stock_movements FOR SELECT TO authenticated
      USING (public.is_admin());
  END IF;
END
$$;
