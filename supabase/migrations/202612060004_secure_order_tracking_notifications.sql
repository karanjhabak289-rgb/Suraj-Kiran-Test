-- Secure, one-click order tracking and customer email notifications.
-- Tokens are stored only as SHA-256 hashes and never exposed through table access.
ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS courier_name text,
  ADD COLUMN IF NOT EXISTS courier_tracking_number text,
  ADD COLUMN IF NOT EXISTS courier_tracking_url text;

CREATE TABLE IF NOT EXISTS public.order_tracking_tokens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  token_hash text NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  revoked_at timestamptz
);
ALTER TABLE public.order_tracking_tokens ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.order_tracking_tokens FROM PUBLIC, anon, authenticated;

CREATE TABLE IF NOT EXISTS public.order_notification_events (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  event_key text NOT NULL,
  sent_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(order_id, event_key)
);
ALTER TABLE public.order_notification_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.order_notification_events FROM PUBLIC, anon, authenticated;

CREATE INDEX IF NOT EXISTS order_tracking_tokens_order_id_idx
  ON public.order_tracking_tokens(order_id, created_at DESC);
CREATE INDEX IF NOT EXISTS order_notification_events_order_id_idx
  ON public.order_notification_events(order_id, sent_at DESC);
