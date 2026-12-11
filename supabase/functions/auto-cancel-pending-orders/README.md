# Automatic cancellation of stale Pending orders

This feature cancels only orders whose status is exactly `Pending` and whose `created_at` is at least 5 x 24 hours old. It checks every 15 minutes. Orders moved to Processing, Dispatched, Delivered, Returned, or already Cancelled are not selected.

When an order is cancelled, the existing `orders_apply_inventory_transition` trigger restores stock recorded in the order-item stock ledger. The Edge Function sends a cancellation email through the existing Resend account and records the event as `auto_cancel_after_5_days`.

## Required setup on the TEST Supabase project

1. Deploy `supabase/functions/auto-cancel-pending-orders`.
2. Ensure Edge Function secrets already include `RESEND_API_KEY` and `ORDER_EMAIL_FROM`.
3. In Supabase SQL Editor, add the project URL and service-role key to Vault (never put the service-role key in browser code):
   ```sql
   select vault.create_secret('https://YOUR_PROJECT_REF.supabase.co', 'supabase_url');
   select vault.create_secret('YOUR_SERVICE_ROLE_KEY', 'service_role_key');
   ```
4. Review and run `202612110001_auto_cancel_stale_pending_orders.sql` on the TEST project only. It enables pg_cron/pg_net and schedules the Edge Function every 15 minutes.
5. Test with a disposable Pending order whose `created_at` is older than 5 days. Confirm status becomes Cancelled, reserved stock is restored once, and the customer email is received.

Do not run this migration on production until the test succeeds and production deployment is explicitly approved.
