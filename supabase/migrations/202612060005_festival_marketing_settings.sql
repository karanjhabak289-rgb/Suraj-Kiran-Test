-- Festival marketing configuration. Campaign/animation effects remain disabled by default.
CREATE TABLE IF NOT EXISTS public.festival_marketing_settings (
  id boolean PRIMARY KEY DEFAULT true CHECK (id = true),
  settings jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.festival_marketing_settings ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE ON public.festival_marketing_settings TO authenticated;
DROP POLICY IF EXISTS "Admins can manage festival marketing settings" ON public.festival_marketing_settings;
CREATE POLICY "Admins can manage festival marketing settings"
  ON public.festival_marketing_settings
  FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());
