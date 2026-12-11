CREATE EXTENSION IF NOT EXISTS pg_cron WITH SCHEMA pg_catalog;
CREATE EXTENSION IF NOT EXISTS pg_net;

-- Automatic cancellation for orders left Pending for at least five full days.
-- Run on TEST first. No historical orders are changed unless they are still Pending at run time.
-- Existing orders_apply_inventory_transition trigger restores only stock actually deducted.

CREATE OR REPLACE FUNCTION public.verify_auto_cancel_scheduler_token(p_token text)
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT EXISTS (
    SELECT 1
      FROM vault.decrypted_secrets
     WHERE name = 'auto_cancel_scheduler_token'
       AND decrypted_secret = p_token
  );
$function$;

REVOKE ALL ON FUNCTION public.verify_auto_cancel_scheduler_token(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.verify_auto_cancel_scheduler_token(text) TO service_role;

DO $block$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM vault.decrypted_secrets WHERE name = 'supabase_url') THEN
    PERFORM vault.create_secret(
      'https://lnnpyrwehapizzwkaeyk.supabase.co',
      'supabase_url',
      'Project URL used by the pending-order scheduler'
    );
  END IF;

  IF NOT EXISTS (SELECT 1 FROM vault.decrypted_secrets WHERE name = 'publishable_key') THEN
    PERFORM vault.create_secret(
      'sb_publishable_rSgm0RphmSvvSNggPjQX0A_qmDZfjYM',
      'publishable_key',
      'Publishable API key used by the scheduled function invocation'
    );
  END IF;

  IF NOT EXISTS (SELECT 1 FROM vault.decrypted_secrets WHERE name = 'auto_cancel_scheduler_token') THEN
    PERFORM vault.create_secret(
      encode(extensions.gen_random_bytes(32), 'hex'),
      'auto_cancel_scheduler_token',
      'Private token used only by the pending-order cron job'
    );
  END IF;
END;
$block$;

SELECT cron.unschedule(jobid)
  FROM cron.job
 WHERE jobname = 'suraj-auto-cancel-pending-orders';

SELECT cron.schedule(
  'suraj-auto-cancel-pending-orders',
  '*/15 * * * *',
  $job$
    SELECT net.http_post(
      url := (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'supabase_url')
             || '/functions/v1/auto-cancel-pending-orders',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'apikey', (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'publishable_key'),
        'Authorization', 'Bearer ' || (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'publishable_key'),
        'x-scheduler-token', (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'auto_cancel_scheduler_token')
      ),
      body := '{"action":"run"}'::jsonb,
      timeout_milliseconds := 10000
    );
  $job$
);
