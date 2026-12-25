-- Customer account profiles and saved delivery addresses for isolated website testing.
-- No existing coupon tables or production data are modified.

CREATE TABLE IF NOT EXISTS public.customer_profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text NOT NULL,
  customer_name text NOT NULL CHECK (length(btrim(customer_name)) BETWEEN 2 AND 100),
  phone text NOT NULL CHECK (phone ~ '^[0-9]{10}$'),
  full_address text NOT NULL CHECK (length(btrim(full_address)) BETWEEN 8 AND 500),
  postal_code text NOT NULL CHECK (postal_code ~ '^[0-9]{6}$'),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.customer_profiles ENABLE ROW LEVEL SECURITY;
GRANT USAGE ON SCHEMA public TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.customer_profiles TO authenticated;
DROP POLICY IF EXISTS "Customers read own profile" ON public.customer_profiles;
CREATE POLICY "Customers read own profile" ON public.customer_profiles
  FOR SELECT TO authenticated USING (id = (select auth.uid()));
DROP POLICY IF EXISTS "Customers insert own profile" ON public.customer_profiles;
CREATE POLICY "Customers insert own profile" ON public.customer_profiles
  FOR INSERT TO authenticated WITH CHECK (id = (select auth.uid()));
DROP POLICY IF EXISTS "Customers update own profile" ON public.customer_profiles;
CREATE POLICY "Customers update own profile" ON public.customer_profiles
  FOR UPDATE TO authenticated USING (id = (select auth.uid()))
  WITH CHECK (id = (select auth.uid()));

CREATE TABLE IF NOT EXISTS public.customer_addresses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  label text NOT NULL CHECK (length(btrim(label)) BETWEEN 2 AND 40),
  full_address text NOT NULL CHECK (length(btrim(full_address)) BETWEEN 8 AND 500),
  postal_code text NOT NULL CHECK (postal_code ~ '^[0-9]{6}$'),
  is_default boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS customer_addresses_customer_id_idx
  ON public.customer_addresses(customer_id);
CREATE UNIQUE INDEX IF NOT EXISTS customer_addresses_one_default_per_customer_idx
  ON public.customer_addresses(customer_id) WHERE is_default;
ALTER TABLE public.customer_addresses ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.customer_addresses TO authenticated;
DROP POLICY IF EXISTS "Customers manage own addresses" ON public.customer_addresses;
CREATE POLICY "Customers manage own addresses" ON public.customer_addresses
  FOR ALL TO authenticated
  USING ((select auth.uid()) = customer_id)
  WITH CHECK ((select auth.uid()) = customer_id);
