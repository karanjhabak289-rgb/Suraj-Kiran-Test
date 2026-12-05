-- Reserve stock atomically when each order item is inserted.
-- This migration is intentionally code-only until it has been tested against a disposable
-- Supabase copy. Do NOT run it on the production project yet.

CREATE OR REPLACE FUNCTION public.reserve_order_item_stock()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_product_name text;
  v_new_stock integer;
BEGIN
  IF NEW.product_id IS NULL OR NEW.quantity IS NULL OR NEW.quantity <= 0 THEN
    RAISE EXCEPTION 'Order item % has an invalid product or quantity', NEW.id;
  END IF;

  SELECT name INTO v_product_name
    FROM public.products
   WHERE id = NEW.product_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'The selected product no longer exists';
  END IF;

  -- Conditional UPDATE is the concurrency-safe stock check. Concurrent orders
  -- cannot both reserve the same remaining units.
  UPDATE public.products
     SET stock_quantity = stock_quantity - NEW.quantity
   WHERE id = NEW.product_id
     AND is_active IS TRUE
     AND in_stock IS TRUE
     AND stock_quantity >= NEW.quantity
  RETURNING stock_quantity INTO v_new_stock;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Insufficient stock for %. Please refresh your bag.', v_product_name;
  END IF;

  INSERT INTO public.order_item_stock_ledger
    (order_item_id, order_id, product_id, quantity, deducted_at)
  VALUES
    (NEW.id, NEW.order_id, NEW.product_id, NEW.quantity, now());

  INSERT INTO public.stock_movements (product_id, quantity_change, reason)
  VALUES (NEW.product_id, -NEW.quantity,
          'Order ' || NEW.order_id::text || ' reserved: ' || v_product_name);

  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS order_items_reserve_inventory ON public.order_items;
CREATE TRIGGER order_items_reserve_inventory
AFTER INSERT ON public.order_items
FOR EACH ROW
EXECUTE FUNCTION public.reserve_order_item_stock();

-- Stock is already reserved at checkout. Dispatch/delivery must never deduct it
-- again. Cancellation restores the reservation once. A Returned status alone
-- does not prove that returned goods are resalable, so it does not restock.
CREATE OR REPLACE FUNCTION public.apply_order_inventory_transition()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_ledger public.order_item_stock_ledger%ROWTYPE;
  v_new_stock integer;
BEGIN
  IF NEW.order_status IN ('Dispatched','Delivered')
     AND OLD.order_status NOT IN ('Dispatched','Delivered') THEN
    IF OLD.order_status IN ('Cancelled','Returned') THEN
      RAISE EXCEPTION 'A cancelled or returned order cannot be dispatched again';
    END IF;
    -- Reservation already happened when order_items were inserted.
    RETURN NEW;
  END IF;

  IF NEW.order_status = 'Cancelled'
     AND OLD.order_status IS DISTINCT FROM 'Cancelled' THEN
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
        RAISE EXCEPTION 'Product % for cancelled order item was not found', v_ledger.product_id;
      END IF;

      INSERT INTO public.stock_movements (product_id, quantity_change, reason)
      VALUES (v_ledger.product_id, v_ledger.quantity,
              'Order ' || NEW.id::text || ' cancelled: reservation restored');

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
