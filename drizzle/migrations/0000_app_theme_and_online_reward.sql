ALTER TABLE public.profiles
  ADD COLUMN app_theme text NOT NULL DEFAULT 'classic',
  ADD COLUMN online_reward_at timestamptz;
COMMENT ON COLUMN public.profiles.app_theme IS 'App background theme key: classic | pink | mint | blue';
COMMENT ON COLUMN public.profiles.online_reward_at IS 'Last online reward claim time (UTC); award 30 SR Point per 260s online';