# Order tracking and email notifications

This feature is code-only until the migration and Edge Function are deployed to a disposable/test database.

## Required Edge Function secrets

- `RESEND_API_KEY`: API key from Resend.
- `ORDER_EMAIL_FROM`: verified sender, e.g. `Suraj Kiran Tea <info@surajkiran.in>`.
- `ORDER_TRACKING_BASE_URL`: absolute URL to `track-order.html`. For GitHub Pages preview, use the exact published page URL; for production use `https://surajkiran.in/track-order.html`.

Supabase provides `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` to Edge Functions. Never put the service-role key or Resend API key in browser code.

## Deployment sequence

1. Apply `202612060004_secure_order_tracking_notifications.sql` to a disposable/test database first.
2. Verify the migration and access policies.
3. Deploy `supabase/functions/order-notifications`.
4. Configure the secrets above and verify the sender domain in Resend.
5. Test guest checkout confirmation, invalid/expired tokens, status update emails, cancellation emails, and courier tracking links.
6. Only after approval, plan production migration/deployment separately.

The function uses random 256-bit URL tokens, stores only SHA-256 hashes, expires links after 45 days, and returns only order progress and line items. It does not return customer phone or delivery address. Email failure does not cancel or roll back an order.