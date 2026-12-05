-- Atomic inventory movements for order dispatch, cancellation and returns.
-- Apply only to SURAJ KIRAN TEA INDIA testing project.

CREATE TABLE IF NOT EXISTS public.order_item_stock_ledger (
  order_item_id uuid PRIMARY KEY REFERENCES public.order_items(id) ON DELETE RESTRICT,
  order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE RESTRICT,
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE RESTRICT,
  quantity integer NOT NULL CHECK (quantity > 0),
  deducted_at timestamptz,
  restored_at timestamptz,
  CHECK (restored_at IS NULL OR deducted_at IS NOT NULL)
);

CREATE INDEX IF NOT EXISTS order_item_stock_ledger_order_idx
  ON public.order_item_stock_ledger(order_id);

ALTER TABLE public.order_item_stock_ledger ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.order_item_stock_ledger FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.apply_order_inventory_transition()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_item record;
  v_ledger public.order_item_stock_ledger%ROWTYPE;
  v_new_stock integer;
BEGIN
  -- A shipment is deducted once, when an order first enters Dispatched or
  -- is marked Delivered directly (to protect against skipped admin steps).
  IF NEW.order_status IN ('Dispatched','Delivered')
     AND OLD.order_status NOT IN ('Dispatched','Delivered') THEN

    IF OLD.order_status IN ('Cancelled','Returned') THEN
      RAISE EXCEPTION 'A cancelled or returned order cannot be dispatched again';
    END IF;

    FOR v_item IN
      SELECT oi.id AS order_item_id, oi.order_id, oi.product_id,
             oi.product_name, oi.quantity
        FROM public.order_items oi
       WHERE oi.order_id = NEW.id
       ORDER BY oi.id
    LOOP
      IF v_item.product_id IS NULL OR v_item.quantity IS NULL OR v_item.quantity <= 0 THEN
        RAISE EXCEPTION 'Order item % has invalid product or quantity', v_item.order_item_id;
      END IF;

      INSERT INTO public.order_item_stock_ledger
        (order_item_id, order_id, product_id, quantity)
      VALUES
        (v_item.order_item_id, NEW.id, v_item.product_id, v_item.quantity)
      ON CONFLICT (order_item_id) DO NOTHING;

      SELECT * INTO v_ledger
        FROM public.order_item_stock_ledger
       WHERE order_item_id = v_item.order_item_id
       FOR UPDATE;

      IF v_ledger.restored_at IS NOT NULL THEN
        RAISE EXCEPTION 'Stock for order item % was already restored; it cannot be dispatched again', v_item.order_item_id;
      END IF;

      IF v_ledger.deducted_at IS NULL THEN
        UPDATE public.products
           SET stock_quantity = stock_quantity - v_item.quantity
         WHERE id = v_item.product_id
           AND stock_quantity >= v_item.quantity
        RETURNING stock_quantity INTO v_new_stock;

        IF NOT FOUND THEN
          RAISE EXCEPTION 'Insufficient stock for %. Required: %, available stock is too low.',
            v_item.product_name, v_item.quantity;
        END IF;

        INSERT INTO public.stock_movements (product_id, quantity_change, reason)
        VALUES (v_item.product_id, -v_item.quantity,
                'Order ' || NEW.id::text || ' dispatched: ' || v_item.product_name);

        UPDATE public.order_item_stock_ledger
           SET deducted_at = now()
         WHERE order_item_id = v_item.order_item_id;
      END IF;
    END LOOP;

  -- Cancel/return restores only quantities that this ledger actually deducted.
  ELSIF NEW.order_status IN ('Cancelled','Returned')
        AND OLD.order_status NOT IN ('Cancelled','Returned') THEN

    FOR v_ledger IN
      SELECT *
        FROM public.order_item_stock_ledger
       WHERE order_id = NEW.id
         AND deducted_at IS NOT NULL
         AND restored_at IS NULL
       ORDER BY order_item_id
       FOR UPDATE
    LOOP
      UPDATE public.products
         SET stock_quantity = stock_quantity + v_ledger.quantity
       WHERE id = v_ledger.product_id
      RETURNING stock_quantity INTO v_new_stock;

      IF NOT FOUND THEN
        RAISE EXCEPTION 'Product % for returned order item was not found', v_ledger.product_id;
      END IF;

      INSERT INTO public.stock_movements (product_id, quantity_change, reason)
      VALUES (v_ledger.product_id, v_ledger.quantity,
              'Order ' || NEW.id::text || ' ' || lower(NEW.order_status) || ': stock restored');

      UPDATE public.order_item_stock_ledger
         SET restored_at = now()
       WHERE order_item_id = v_ledger.order_item_id;
    END LOOP;
  END IF;

  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS orders_apply_inventory_transition ON public.orders;
CREATE TRIGGER orders_apply_inventory_transition
AFTER UPDATE OF order_status ON public.orders
FOR EACH ROW
WHEN (OLD.order_status IS DISTINCT FROM NEW.order_status)
EXECUTE FUNCTION public.apply_order_inventory_transition();

-- Admin and customer order status changes now share the same atomic stock rules.

-- Ensure stock additions/removals are always additive and audited atomically.
CREATE OR REPLACE FUNCTION public.adjust_product_stock(
  p_product_id uuid,
  p_quantity_change integer,
  p_reason text
)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_new_stock integer;
BEGIN
  IF NOT coalesce(public.is_admin(), false) THEN
    RAISE EXCEPTION 'Administrator access required' USING ERRCODE = '42501';
  END IF;
  IF p_quantity_change IS NULL OR p_quantity_change = 0 THEN
    RAISE EXCEPTION 'Quantity change must be a non-zero whole number';
  END IF;
  IF p_reason IS NULL OR length(btrim(p_reason)) = 0 THEN
    RAISE EXCEPTION 'A reason is required';
  END IF;

  UPDATE public.products
     SET stock_quantity = stock_quantity + p_quantity_change
   WHERE id = p_product_id
     AND stock_quantity + p_quantity_change >= 0
  RETURNING stock_quantity INTO v_new_stock;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Product not found or adjustment would make stock negative';
  END IF;

  INSERT INTO public.stock_movements (product_id, quantity_change, reason)
  VALUES (p_product_id, p_quantity_change, btrim(p_reason));

  RETURN v_new_stock;
END;
$function$;

REVOKE ALL ON FUNCTION public.adjust_product_stock(uuid, integer, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.adjust_product_stock(uuid, integer, text) TO authenticated;
