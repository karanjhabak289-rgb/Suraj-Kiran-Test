-- Festival marketing configuration for the Suraj Kiran admin panel.
-- This stores admin settings only. It does not alter checkout prices, send emails,
-- or activate customer-facing animations.

CREATE TABLE IF NOT EXISTS public.festival_campaigns (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  festival_key text NOT NULL UNIQUE,
  festival_name text NOT NULL,
  starts_at timestamptz,
  ends_at timestamptz,
  is_enabled boolean NOT NULL DEFAULT false,
  greeting_message text,
  discount_enabled boolean NOT NULL DEFAULT false,
  discount_rules jsonb NOT NULL DEFAULT '[]'::jsonb,
  animation_type text NOT NULL DEFAULT 'none',
  animation_enabled boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT festival_campaign_dates_valid CHECK (
    starts_at IS NULL OR ends_at IS NULL OR ends_at > starts_at
  ),
  CONSTRAINT festival_discount_rules_array CHECK (jsonb_typeof(discount_rules) = 'array'),
  CONSTRAINT festival_animation_type_valid CHECK (
    animation_type IN ('none','diwali-fireworks','holi-colour-splash','christmas-snow',
      'janmashtami-peacock','eid-moon-stars','navratri-lights','generic-confetti')
  )
);

ALTER TABLE public.festival_campaigns ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.festival_campaigns FROM PUBLIC, anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.festival_campaigns TO authenticated;

DROP POLICY IF EXISTS "Admins manage festival campaigns" ON public.festival_campaigns;
CREATE POLICY "Admins manage festival campaigns"
  ON public.festival_campaigns
  FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE INDEX IF NOT EXISTS festival_campaigns_enabled_dates_idx
  ON public.festival_campaigns (is_enabled, starts_at, ends_at);

CREATE OR REPLACE FUNCTION public.set_festival_campaign_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS festival_campaigns_updated_at ON public.festival_campaigns;
CREATE TRIGGER festival_campaigns_updated_at
  BEFORE UPDATE ON public.festival_campaigns
  FOR EACH ROW EXECUTE FUNCTION public.set_festival_campaign_updated_at();
