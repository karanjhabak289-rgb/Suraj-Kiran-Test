-- Add the customer-facing delivery-method details used at dispatch.
-- Apply this migration only after validating it on a disposable Supabase project.

ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS delivery_method text,
  ADD COLUMN IF NOT EXISTS delivery_person_name text,
  ADD COLUMN IF NOT EXISTS delivery_person_phone text;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
      FROM pg_constraint
     WHERE conrelid = 'public.orders'::regclass
       AND conname = 'orders_delivery_method_valid'
  ) THEN
    ALTER TABLE public.orders
      ADD CONSTRAINT orders_delivery_method_valid
      CHECK (delivery_method IS NULL OR delivery_method IN ('courier','self'));
  END IF;
END
$$;

COMMENT ON COLUMN public.orders.delivery_method IS
  'Delivery fulfilment selected by an administrator at dispatch: courier or self.';
COMMENT ON COLUMN public.orders.delivery_person_name IS
  'Name of the Suraj Kiran delivery person for self-delivery orders.';
COMMENT ON COLUMN public.orders.delivery_person_phone IS
  'Mobile number of the Suraj Kiran delivery person for self-delivery orders.';
