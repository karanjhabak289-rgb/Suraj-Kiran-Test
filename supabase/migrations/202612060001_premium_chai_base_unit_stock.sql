-- Premium Chai is stocked in 250 g base units only.
-- Convert 500 g and 1 kg order lines into 2 and 4 base units per ordered pack.
-- All other products keep their existing quantity-based stock behaviour.
-- Code-only: validate on a disposable Supabase project before applying anywhere.

CREATE OR REPLACE FUNCTION public.reserve_order_item_stock()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_product_name text;
  v_product_sku text;
  v_product_slug text;
  v_new_stock integer;
  v_stock_units integer;
BEGIN
  IF NEW.product_id IS NULL OR NEW.quantity IS NULL OR NEW.quantity <= 0 THEN
    RAISE EXCEPTION 'Order item % has an invalid product or quantity', NEW.id;
  END IF;

  SELECT name, sku, slug
    INTO v_product_name, v_product_sku, v_product_slug
    FROM public.products
   WHERE id = NEW.product_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'The selected product no longer exists';
  END IF;

  v_stock_units := NEW.quantity;
  IF upper(coalesce(v_product_sku, '')) = 'SK-CTC-PREMIUM'
     OR lower(coalesce(v_product_slug, '')) = 'premium-chai' THEN
    IF NEW.pack_grams IS NULL OR NEW.pack_grams < 250 OR NEW.pack_grams % 250 <> 0 THEN
      RAISE EXCEPTION 'Premium Chai pack size must be a multiple of 250 g';
    END IF;
    v_stock_units := (NEW.pack_grams / 250) * NEW.quantity;
  END IF;

  -- Conditional UPDATE keeps concurrent orders from reserving the same units.
  UPDATE public.products
     SET stock_quantity = stock_quantity - v_stock_units
   WHERE id = NEW.product_id
     AND is_active IS TRUE
     AND in_stock IS TRUE
     AND stock_quantity >= v_stock_units
  RETURNING stock_quantity INTO v_new_stock;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Insufficient stock for %. Required: % (250 g base units).', v_product_name, v_stock_units;
  END IF;

  -- Ledger stores the actual base-stock units deducted, so cancellation restores
  -- exactly the same quantity without recalculating or double-multiplying.
  INSERT INTO public.order_item_stock_ledger
    (order_item_id, order_id, product_id, quantity, deducted_at)
  VALUES
    (NEW.id, NEW.order_id, NEW.product_id, v_stock_units, now());

  INSERT INTO public.stock_movements (product_id, quantity_change, reason, sku, pack_grams)
  VALUES (NEW.product_id, -v_stock_units,
          'Order ' || NEW.order_id::text || ' reserved: ' || v_product_name
            || ' (' || NEW.pack_grams::text || ' g × ' || NEW.quantity::text || ')',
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
  v_stock_units integer;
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

      v_stock_units := v_item.quantity;
      IF upper(coalesce(v_item.sku, '')) LIKE 'SK-CTC-PREMIUM%'
         AND v_item.pack_grams IS NOT NULL
         AND v_item.pack_grams >= 250
         AND v_item.pack_grams % 250 = 0 THEN
        v_stock_units := (v_item.pack_grams / 250) * v_item.quantity;
      END IF;

      -- Backfill ledger rows for legacy orders with the correct base-stock units.
      INSERT INTO public.order_item_stock_ledger
        (order_item_id, order_id, product_id, quantity)
      VALUES
        (v_item.order_item_id, NEW.id, v_item.product_id, v_stock_units)
      ON CONFLICT (order_item_id) DO NOTHING;

      SELECT * INTO v_ledger
        FROM public.order_item_stock_ledger
       WHERE order_item_id = v_item.order_item_id
       FOR UPDATE;

      IF v_ledger.restored_at IS NOT NULL THEN
        RAISE EXCEPTION 'Stock for order item % was already restored; it cannot be dispatched again', v_item.order_item_id;
      END IF;

      -- New orders were reserved at checkout. Legacy items are deducted here.
      IF v_ledger.deducted_at IS NULL THEN
        UPDATE public.products
           SET stock_quantity = stock_quantity - v_ledger.quantity
         WHERE id = v_item.product_id
           AND stock_quantity >= v_ledger.quantity
        RETURNING stock_quantity INTO v_new_stock;

        IF NOT FOUND THEN
          RAISE EXCEPTION 'Insufficient stock for %. Required: % (250 g base units).',
            v_item.product_name, v_ledger.quantity;
        END IF;

        INSERT INTO public.stock_movements (product_id, quantity_change, reason, sku, pack_grams)
        VALUES (v_item.product_id, -v_ledger.quantity,
                'Order ' || NEW.id::text || ' dispatched (legacy reservation): '
                  || v_item.product_name || ' (' || coalesce(v_item.pack_grams::text,'?')
                  || ' g × ' || v_item.quantity::text || ')',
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
