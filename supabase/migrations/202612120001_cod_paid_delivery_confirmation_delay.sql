-- Record the exact time an order is marked Paid.
-- Used only for the customer-facing COD Delivered confirmation indicator.
ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS payment_marked_at timestamptz;

CREATE OR REPLACE FUNCTION public.set_order_payment_marked_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $function$
BEGIN
  IF NEW.payment_status IS DISTINCT FROM OLD.payment_status THEN
    IF NEW.payment_status = 'Paid' THEN
      NEW.payment_marked_at := now();
    ELSE
      NEW.payment_marked_at := NULL;
    END IF;
  END IF;
  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS orders_set_payment_marked_at ON public.orders;
CREATE TRIGGER orders_set_payment_marked_at
BEFORE UPDATE OF payment_status ON public.orders
FOR EACH ROW
EXECUTE FUNCTION public.set_order_payment_marked_at();
