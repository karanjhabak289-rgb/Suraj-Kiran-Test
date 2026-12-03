-- Suraj Kiran: atomic stock adjustment with an audit record.
-- Run this migration in Supabase SQL Editor before using stock adjustment in Admin.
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
  IF NOT public.is_admin() THEN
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

REVOKE ALL ON FUNCTION public.adjust_product_stock(uuid, integer, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.adjust_product_stock(uuid, integer, text) FROM anon;
GRANT EXECUTE ON FUNCTION public.adjust_product_stock(uuid, integer, text) TO authenticated;
