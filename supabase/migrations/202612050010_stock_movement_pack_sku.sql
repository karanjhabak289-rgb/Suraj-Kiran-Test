-- Snapshot the exact order-line SKU on each inventory movement.
-- Code-only until tested on an isolated Supabase project; never run on production without approval.
ALTER TABLE public.stock_movements
  ADD COLUMN IF NOT EXISTS sku text,
  ADD COLUMN IF NOT EXISTS pack_grams integer;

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

  INSERT INTO public.stock_movements (product_id, quantity_change, reason, sku, pack_grams)
  VALUES (NEW.product_id, -NEW.quantity,
          'Order ' || NEW.order_id::text || ' reserved: ' || v_product_name,
          NEW.sku, NEW.pack_grams);

  RETURN NEW;
END;
$function$;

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
  IF NEW.order_status IN ('Dispatched','Delivered')
     AND OLD.order_status NOT IN ('Dispatched','Delivered') THEN

    IF OLD.order_status IN ('Cancelled','Returned') THEN
      RAISE EXCEPTION 'A cancelled or returned order cannot be dispatched again';
    END IF;

    FOR v_item IN
      SELECT oi.id AS order_item_id, oi.order_id, oi.product_id,
             oi.product_name, oi.quantity, oi.sku, oi.pack_grams
        FROM public.order_items oi
       WHERE oi.order_id = NEW.id
       ORDER BY oi.id
    LOOP
      IF v_item.product_id IS NULL OR v_item.quantity IS NULL OR v_item.quantity <= 0 THEN
        RAISE EXCEPTION 'Order item % has invalid product or quantity', v_item.order_item_id;
      END IF;

      -- Backfill a ledger row for pre-migration orders only.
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

      -- Checkout-reserved items already have deducted_at; legacy items do not.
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

        INSERT INTO public.stock_movements (product_id, quantity_change, reason, sku, pack_grams)
        VALUES (v_item.product_id, -v_item.quantity,
                'Order ' || NEW.id::text || ' dispatched (legacy reservation): ' || v_item.product_name,
                v_item.sku, v_item.pack_grams);

        UPDATE public.order_item_stock_ledger
           SET deducted_at = now()
         WHERE order_item_id = v_item.order_item_id;
      END IF;
    END LOOP;

  ELSIF NEW.order_status = 'Cancelled'
        AND OLD.order_status IS DISTINCT FROM 'Cancelled' THEN

    IF OLD.order_status = 'Returned' THEN
      RAISE EXCEPTION 'A returned order cannot be changed to Cancelled';
    END IF;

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

      INSERT INTO public.stock_movements (product_id, quantity_change, reason, sku, pack_grams)
      SELECT v_ledger.product_id, v_ledger.quantity,
             'Order ' || NEW.id::text || ' cancelled: reservation restored',
             oi.sku, oi.pack_grams
        FROM public.order_items oi
       WHERE oi.id = v_ledger.order_item_id;

      UPDATE public.order_item_stock_ledger
         SET restored_at = now()
       WHERE order_item_id = v_ledger.order_item_id;
    END LOOP;
  END IF;

  RETURN NEW;
END;
$function$;

-- Backfill only movements that match exactly one order item, avoiding ambiguous SKU guesses.
WITH matches AS (
  SELECT sm.ctid AS movement_ctid, oi.sku, oi.pack_grams,
         count(*) OVER (PARTITION BY sm.ctid) AS match_count
    FROM public.stock_movements sm
    JOIN public.order_items oi
      ON sm.product_id = oi.product_id
     AND sm.reason LIKE 'Order ' || oi.order_id::text || '%'
   WHERE sm.sku IS NULL
)
UPDATE public.stock_movements sm
   SET sku = matches.sku, pack_grams = matches.pack_grams
  FROM matches
 WHERE sm.ctid = matches.movement_ctid
   AND matches.match_count = 1;
