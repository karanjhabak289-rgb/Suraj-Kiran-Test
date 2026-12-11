-- Restrict trigger-only functions from being invoked as public RPC endpoints.
-- PostgreSQL triggers continue to execute these functions as configured.
REVOKE ALL ON FUNCTION public.apply_order_inventory_transition() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.reserve_order_item_stock() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.sync_product_size_stock() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.rls_auto_enable() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.set_festival_campaign_updated_at() FROM PUBLIC, anon, authenticated;

-- Pin the trigger function's search_path to prevent object-shadowing attacks.
ALTER FUNCTION public.set_festival_campaign_updated_at()
  SET search_path = pg_catalog, public;
