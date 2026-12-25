-- Atomic signed-in checkout with partial reward-wallet spending.
-- Wallet use is account-only; COD charge remains payable in full.
CREATE OR REPLACE FUNCTION public.create_customer_order_with_wallet(
 p_customer_name text,p_phone text,p_full_address text,p_postal_code text,p_items jsonb,
 p_wallet_amount numeric DEFAULT 0
) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $function$
DECLARE
 v_user_id uuid:=auth.uid();
 v_email text:=lower(btrim(coalesce(auth.jwt()->>'email','')));
 v_confirmed_at timestamptz;
 v_order_id uuid;
 v_item jsonb;
 v_product record;
 v_grams integer;
 v_qty integer;
 v_unit_price numeric(12,2);
 v_item_sku text;
 v_subtotal numeric(12,2):=0;
 v_wallet_available numeric(12,2):=0;
 v_wallet_to_spend numeric(12,2):=0;
 v_remaining numeric(12,2):=0;
 v_row record;
 v_use numeric(12,2);
 v_cod_charge constant numeric(12,2):=40;
BEGIN
 IF v_user_id IS NULL OR v_email='' THEN RAISE EXCEPTION 'Please verify your email before placing an order' USING ERRCODE='42501'; END IF;
 SELECT email_confirmed_at INTO v_confirmed_at FROM auth.users WHERE id=v_user_id;
 IF v_confirmed_at IS NULL THEN RAISE EXCEPTION 'Please verify your email before placing an order' USING ERRCODE='42501'; END IF;
 IF length(btrim(coalesce(p_customer_name,''))) NOT BETWEEN 2 AND 100
  OR coalesce(p_phone,'') !~ '^[0-9]{10}$'
  OR length(btrim(coalesce(p_full_address,'')))<8
  OR coalesce(p_postal_code,'') !~ '^[0-9]{6}$'
 THEN RAISE EXCEPTION 'Please provide valid customer and delivery details'; END IF;
 IF jsonb_typeof(p_items) IS DISTINCT FROM 'array' OR jsonb_array_length(p_items)=0 OR jsonb_array_length(p_items)>30
 THEN RAISE EXCEPTION 'Your shopping bag is empty or contains too many lines'; END IF;
 IF coalesce(p_wallet_amount,0)<0 THEN RAISE EXCEPTION 'Wallet amount cannot be negative'; END IF;

 INSERT INTO public.customer_profiles(id,email,customer_name,phone,full_address,postal_code,updated_at)
 VALUES(v_user_id,v_email,btrim(p_customer_name),p_phone,btrim(p_full_address),p_postal_code,now())
 ON CONFLICT(id) DO UPDATE SET email=EXCLUDED.email,customer_name=EXCLUDED.customer_name,
 phone=EXCLUDED.phone,full_address=EXCLUDED.full_address,postal_code=EXCLUDED.postal_code,updated_at=now();

 INSERT INTO public.orders(customer_id,customer_email,customer_name,phone,full_address,postal_code,
 total_amount,order_status,payment_status,payment_method,cod_charge,discount_total,wallet_discount)
 VALUES(v_user_id,v_email,btrim(p_customer_name),p_phone,btrim(p_full_address),p_postal_code,
 0,'Pending','Pending','COD',v_cod_charge,0,0) RETURNING id INTO v_order_id;

 FOR v_item IN SELECT value FROM jsonb_array_elements(p_items) LOOP
  IF coalesce(v_item->>'slug','')='' THEN RAISE EXCEPTION 'An item in your shopping bag is invalid'; END IF;
  BEGIN v_grams:=(v_item->>'grams')::integer; v_qty:=(v_item->>'quantity')::integer;
  EXCEPTION WHEN others THEN RAISE EXCEPTION 'Invalid pack size or quantity'; END;
  IF v_grams<1 OR v_grams>10000 OR v_qty<1 OR v_qty>100 THEN RAISE EXCEPTION 'Invalid pack size or quantity'; END IF;
  SELECT id,name,sku,slug,price,price_basis_grams,grams,weight_grams,sizes,size_skus,is_active,in_stock,stock_quantity
  INTO v_product FROM public.products WHERE slug=v_item->>'slug' FOR UPDATE;
  IF NOT FOUND OR v_product.is_active IS DISTINCT FROM TRUE OR v_product.in_stock IS DISTINCT FROM TRUE
   OR coalesce(v_product.stock_quantity,0)<v_qty
  THEN RAISE EXCEPTION 'A selected product is unavailable or has insufficient stock'; END IF;
  IF jsonb_typeof(v_product.sizes)='array' AND jsonb_array_length(v_product.sizes)>0 THEN
   IF NOT EXISTS(SELECT 1 FROM jsonb_array_elements_text(v_product.sizes) s(value) WHERE s.value::integer=v_grams)
   THEN RAISE EXCEPTION 'A selected pack size is no longer available'; END IF;
  ELSIF coalesce(v_product.grams,v_product.weight_grams)<>v_grams THEN
   RAISE EXCEPTION 'A selected pack size is no longer available';
  END IF;
  v_item_sku:=coalesce(nullif(btrim(coalesce(v_product.size_skus->>v_grams::text,'')),''),
   CASE WHEN nullif(btrim(coalesce(v_product.sku,'')),'') IS NULL THEN NULL
    ELSE regexp_replace(btrim(v_product.sku),'-([0-9]+G|[0-9]+KG)$','','i')||'-'||
     CASE WHEN v_grams%1000=0 THEN (v_grams/1000)::text||'KG' ELSE v_grams::text||'G' END END);
  v_unit_price:=round(v_product.price*v_grams/greatest(coalesce(v_product.price_basis_grams,v_product.grams,v_product.weight_grams,1000),1),2);
  INSERT INTO public.order_items(order_id,product_id,product_name,quantity,unit_price,sku,pack_grams,original_unit_price)
  VALUES(v_order_id,v_product.id,v_product.name,v_qty,v_unit_price,v_item_sku,v_grams,v_unit_price);
  v_subtotal:=v_subtotal+v_unit_price*v_qty;
 END LOOP;

 -- Lock all unclaimed reward rows before computing the spendable balance.
 FOR v_row IN SELECT id,reward_amount,wallet_spent_amount FROM public.coupon_redemptions
  WHERE user_id=v_user_id AND reward_claim_id IS NULL AND wallet_spent_amount<reward_amount
  ORDER BY redeemed_at,id FOR UPDATE
 LOOP v_wallet_available:=v_wallet_available+greatest(v_row.reward_amount-v_row.wallet_spent_amount,0); END LOOP;

 v_wallet_to_spend:=least(round(coalesce(p_wallet_amount,0),2),v_subtotal,v_wallet_available);
 v_remaining:=v_wallet_to_spend;
 IF v_remaining>0 THEN
  FOR v_row IN SELECT id,reward_amount,wallet_spent_amount FROM public.coupon_redemptions
   WHERE user_id=v_user_id AND reward_claim_id IS NULL AND wallet_spent_amount<reward_amount
   ORDER BY redeemed_at,id FOR UPDATE
  LOOP
   EXIT WHEN v_remaining<=0;
   v_use:=least(v_remaining,greatest(v_row.reward_amount-v_row.wallet_spent_amount,0));
   IF v_use>0 THEN
    UPDATE public.coupon_redemptions SET wallet_spent_amount=wallet_spent_amount+v_use
    WHERE id=v_row.id AND user_id=v_user_id AND reward_claim_id IS NULL;
    v_remaining:=v_remaining-v_use;
   END IF;
  END LOOP;
 END IF;

 UPDATE public.orders SET total_amount=v_subtotal-v_wallet_to_spend+v_cod_charge,wallet_discount=v_wallet_to_spend
 WHERE id=v_order_id;
 RETURN v_order_id;
END;
$function$;
REVOKE ALL ON FUNCTION public.create_customer_order_with_wallet(text,text,text,text,jsonb,numeric) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.create_customer_order_with_wallet(text,text,text,text,jsonb,numeric) TO authenticated;
NOTIFY pgrst,'reload schema';