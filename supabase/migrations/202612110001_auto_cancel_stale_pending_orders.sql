-- Automatically cancel orders that remain Pending for more than five full days.
-- Code-only: deploy the Edge Function and configure Vault secrets before enabling the cron job.
-- The existing orders_apply_inventory_transition trigger restores reserved stock on cancellation.

CREATE EXTENSION IF NOT EXISTS pg_cron;
CREATE EXTENSION IF NOT EXISTS pg_net;

-- Store these three values in Supabase Vault before this schedule is enabled:
-- supabase_url       = https://<your-project-ref>.supabase.co
-- service_role_key   = the project's service-role key (never expose in browser code)
-- The function itself also uses RESEND_API_KEY and ORDER_EMAIL_FROM Edge Function secrets.

SELECT cron.schedule(
  'suraj-auto-cancel-pending-orders',
  '*/15 * * * *',
  $job$
    SELECT net.http_post(
      url := (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'supabase_url')
             || '/functions/v1/auto-cancel-pending-orders',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'Authorization', 'Bearer ' || (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'service_role_key')
      ),
      body := '{"action":"run"}'::jsonb
    );
  $job$
);
