-- Saved delivery addresses for customer accounts.
CREATE TABLE IF NOT EXISTS public.customer_addresses (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 customer_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
 label text NOT NULL CHECK(length(btrim(label)) BETWEEN 2 AND 40),
 full_address text NOT NULL CHECK(length(btrim(full_address)) BETWEEN 8 AND 500),
 postal_code text NOT NULL CHECK(postal_code ~ '^[0-9]{6}$'),
 is_default boolean NOT NULL DEFAULT false,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS customer_addresses_customer_id_idx ON public.customer_addresses(customer_id);
ALTER TABLE public.customer_addresses ENABLE ROW LEVEL SECURITY;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.customer_addresses TO authenticated;
DROP POLICY IF EXISTS "Customers manage own addresses" ON public.customer_addresses;
CREATE POLICY "Customers manage own addresses" ON public.customer_addresses FOR ALL TO authenticated USING(customer_id=auth.uid()) WITH CHECK(customer_id=auth.uid());
