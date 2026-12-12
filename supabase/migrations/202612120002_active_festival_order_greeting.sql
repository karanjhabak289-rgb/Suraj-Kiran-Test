-- Public-safe read-only greeting for the order confirmation screen.
-- Greeting display follows campaign dates and is_enabled only; discounts remain independent.
CREATE OR REPLACE FUNCTION public.get_active_festival_greeting()
RETURNS TABLE (
  festival_name text,
  greeting_message text
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT c.festival_name, c.greeting_message
    FROM public.festival_campaigns c
   WHERE c.is_enabled IS TRUE
     AND (c.starts_at IS NULL OR c.starts_at <= now())
     AND (c.ends_at IS NULL OR c.ends_at >= now())
     AND nullif(btrim(coalesce(c.greeting_message, '')), '') IS NOT NULL
   ORDER BY c.starts_at DESC NULLS LAST, c.updated_at DESC
   LIMIT 1;
$function$;

REVOKE ALL ON FUNCTION public.get_active_festival_greeting() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_active_festival_greeting() TO anon, authenticated;

NOTIFY pgrst, 'reload schema';
