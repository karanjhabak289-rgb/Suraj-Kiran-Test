# Automatic cancellation of stale Pending orders

This feature automatically cancels only orders whose status is exactly `Pending` and whose `created_at` is at least five full days old. It runs every 15 minutes. Orders moved to Processing, Dispatched, Delivered, Returned, or already Cancelled are not auto-cancelled.

When an order is cancelled, the existing `orders_apply_inventory_transition` trigger restores only stock recorded as deducted in the order-item stock ledger. The Edge Function emails the customer through the existing Resend integration. A unique event record prevents duplicate cancellation emails; if delivery fails, the next scheduler run retries the email.

## TEST Supabase setup

1. Deploy `supabase/functions/auto-cancel-pending-orders`.
2. Ensure the project Edge Function secrets include `RESEND_API_KEY` and `ORDER_EMAIL_FROM`. These are the same mail settings used by the existing order notification function.
3. Run `202612110001_auto_cancel_stale_pending_orders.sql` on the TEST project only. It:
   - Enables `pg_cron` and `pg_net`.
   - Creates a private scheduler-token verifier.
   - Stores the project URL and a random scheduler token in Supabase Vault.
   - Schedules the Edge Function every 15 minutes.
4. Verify the job in `cron.job` and inspect invocation results in `net._http_response`.
5. Test with a disposable Pending order older than five days, confirming status changes to Cancelled, stock is restored once, and the cancellation email arrives.

The scheduler token is distinct from the service-role key and is never placed in browser code. Do not apply this migration to production until the test succeeds and production is explicitly approved.
