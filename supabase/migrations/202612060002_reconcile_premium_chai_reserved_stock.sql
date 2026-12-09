-- Reconcile Premium Chai stock already reserved using the old pack-count logic.
-- Premium Chai physical stock is counted in 250 g units.
-- Only ledger rows with known pack_grams and an actual prior deduction are eligible.
-- Active reservations receive the missing stock delta; already-restored orders stay net-zero.
-- Run after 202612050010_stock_movement_pack_sku.sql and
-- 202612060001_premium_chai_base_unit_stock.sql.
-- Code-only: test on a disposable Supabase project before applying to production.

DO $reconcile$
DECLARE
  r record;
  v_delta integer;
  v_new_stock integer;
BEGIN
  FOR r IN
    SELECT l.order_item_id,
           l.order_id,
           l.product_id,
           l.quantity AS ledger_quantity,
           l.deducted_at,
           l.restored_at,
           oi.quantity AS ordered_quantity,
           oi.sku AS item_sku,
           oi.pack_grams,
           p.name AS product_name,
           ((oi.pack_grams / 250) * oi.quantity)::integer AS correct_stock_units
      FROM public.order_item_stock_ledger l
      JOIN public.order_items oi ON oi.id = l.order_item_id
      JOIN public.products p ON p.id = l.product_id
     WHERE l.deducted_at IS NOT NULL
       AND oi.pack_grams IS NOT NULL
       AND oi.pack_grams >= 250
       AND oi.pack_grams % 250 = 0
       AND (
         upper(coalesce(p.sku, '')) = 'SK-CTC-PREMIUM'
         OR lower(coalesce(p.slug, '')) = 'premium-chai'
       )
       AND l.quantity <> ((oi.pack_grams / 250) * oi.quantity)
     ORDER BY l.order_item_id
     FOR UPDATE OF l
  LOOP
    v_delta := r.correct_stock_units - r.ledger_quantity;

    -- A still-active reservation already reduced stock by ledger_quantity.
    -- Apply only the difference, never deduct the full order a second time.
    IF r.restored_at IS NULL AND v_delta <> 0 THEN
      UPDATE public.products
         SET stock_quantity = stock_quantity - v_delta
       WHERE id = r.product_id
      RETURNING stock_quantity INTO v_new_stock;

      IF NOT FOUND THEN
        RAISE EXCEPTION 'Premium Chai product % was not found during stock reconciliation', r.product_id;
      END IF;

      INSERT INTO public.stock_movements
        (product_id, quantity_change, reason, sku, pack_grams)
      VALUES
        (r.product_id, -v_delta,
         'Premium Chai 250 g base-unit reconciliation for order '
           || r.order_id::text || ': ' || r.pack_grams::text
           || ' g × ' || r.ordered_quantity::text,
         r.item_sku, r.pack_grams);
    END IF;

    -- Future cancellation/restoration must use the corrected base-unit amount.
    UPDATE public.order_item_stock_ledger
       SET quantity = r.correct_stock_units
     WHERE order_item_id = r.order_item_id;
  END LOOP;
END;
$reconcile$;
