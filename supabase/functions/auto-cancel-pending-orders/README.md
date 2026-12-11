# Automatic cancellation of stale Pending orders

Only orders whose status is exactly `Pending` and whose `created_at` is at least five full days old are automatically cancelled. The scheduler runs every 15 minutes. Orders moved to Processing, Dispatched, Delivered, Returned, or already Cancelled are not newly cancelled.

The existing `orders_apply_inventory_transition` trigger restores only stock recorded as deducted in the order-item ledger. A cancellation email is sent via the project's existing Resend Edge Function secret. A unique event row prevents duplicate emails; failed email sends are retried by the next scheduler run.

## TEST Supabase setup

1. Deploy `supabase/functions/auto-cancel-pending-orders`.
2. Confirm the project Edge Function secrets already include `RESEND_API_KEY` and `ORDER_EMAIL_FROM`; these are shared by the existing order email function.
3. Run `202612110001_auto_cancel_stale_pending_orders.sql` against the TEST project only. It creates a private scheduler token in Vault and schedules the function every 15 minutes. It uses a publishable key only for the Edge Function gateway; the dedicated token is sent separately in `x-scheduler-token`.
4. Verify the scheduler in `cron.job`, invocation status in `net._http_response`, and function logs.
5. Validate the endpoint using a no-op dry run when there are no stale Pending orders. Use a disposable old Pending order only for a full stock-restoration and email test.

No service-role key is stored in Vault or exposed to the scheduler. Do not apply this migration to production until testing succeeds and production is explicitly approved.
