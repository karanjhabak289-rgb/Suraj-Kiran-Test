-- Guard Premium Chai dispatch deductions using the product record as well as the
-- order-item SKU snapshot. Older rows may have a NULL/base SKU even when the
-- product is Premium Chai. Never fall back to pack-count deduction for an
-- identifiable Premium Chai item with a missing/invalid pack size.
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
  v_is_premium_chai boolean;
BEGIN
  IF NEW.order_status IN ('Dispatched','Delivered')
     AND OLD.order_status NOT IN ('Dispatched','Delivered') THEN

    IF OLD.order_status IN ('Cancelled','Returned') THEN
      RAISE EXCEPTION 'A cancelled or returned order cannot be dispatched again';
    END IF;

    FOR v_item IN
      SELECT oi.id AS order_item_id, oi.order_id, oi.product_id,
             oi.product_name, oi.quantity, oi.sku, oi.pack_grams,
             p.sku AS product_sku, p.slug AS product_slug
        FROM public.order_items oi
        LEFT JOIN public.products p ON p.id = oi.product_id
       WHERE oi.order_id = NEW.id
       ORDER BY oi.id
    LOOP
      IF v_item.product_id IS NULL OR v_item.quantity IS NULL OR v_item.quantity <= 0 THEN
        RAISE EXCEPTION 'Order item % has invalid product or quantity', v_item.order_item_id;
      END IF;

      v_is_premium_chai :=
        upper(coalesce(v_item.product_sku, '')) = 'SK-CTC-PREMIUM'
        OR lower(coalesce(v_item.product_slug, '')) = 'premium-chai'
        OR upper(coalesce(v_item.sku, '')) LIKE 'SK-CTC-PREMIUM%';

      v_stock_units := v_item.quantity;
      IF v_is_premium_chai THEN
        IF v_item.pack_grams IS NULL OR v_item.pack_grams < 250
           OR v_item.pack_grams % 250 <> 0 THEN
          RAISE EXCEPTION 'Premium Chai order item % has missing or invalid pack size; stock was not changed',
            v_item.order_item_id;
        END IF;
        v_stock_units := (v_item.pack_grams / 250) * v_item.quantity;
      END IF;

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

      IF v_ledger.deducted_at IS NULL THEN
        UPDATE public.products
           SET stock_quantity = stock_quantity - v_ledger.quantity
         WHERE id = v_item.product_id
           AND stock_quantity >= v_ledger.quantity
        RETURNING stock_quantity INTO v_new_stock;

        IF NOT FOUND THEN
          RAISE EXCEPTION 'Insufficient stock for %. Required: % stock units.',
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
