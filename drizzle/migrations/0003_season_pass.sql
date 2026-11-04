-- ===== Season Pass (10-day seasons, FREE/SPECIAL 30 tiers each, 30 EXP per tier) =====
CREATE TABLE public.seasons (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  description text NOT NULL DEFAULT '',
  starts_at timestamptz NOT NULL,
  ends_at timestamptz NOT NULL,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','active','ended')),
  pass_price integer NOT NULL DEFAULT 399,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.season_limited_cards (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  season_id uuid NOT NULL REFERENCES public.seasons(id) ON DELETE CASCADE,
  slot integer NOT NULL CHECK (slot BETWEEN 1 AND 3),
  character_name text NOT NULL DEFAULT '',
  card_name text NOT NULL DEFAULT '',
  description text NOT NULL DEFAULT '',
  image_url text NOT NULL DEFAULT '',
  hologram_style text NOT NULL DEFAULT 'holo-anime',
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (season_id, slot)
);

CREATE TABLE public.season_pass_rewards (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  season_id uuid NOT NULL REFERENCES public.seasons(id) ON DELETE CASCADE,
  track text NOT NULL CHECK (track IN ('free','special')),
  tier integer NOT NULL CHECK (tier BETWEEN 1 AND 30),
  reward_type text NOT NULL DEFAULT 'points' CHECK (reward_type IN ('points','jigsaw','fragments','opens','ssr_card')),
  reward_amount integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (season_id, track, tier)
);

CREATE TABLE public.user_season_progress (
  user_id uuid NOT NULL,
  season_id uuid NOT NULL REFERENCES public.seasons(id) ON DELETE CASCADE,
  exp integer NOT NULL DEFAULT 0,
  has_special_pass boolean NOT NULL DEFAULT false,
  purchased_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, season_id)
);

CREATE TABLE public.user_season_claims (
  user_id uuid NOT NULL,
  season_id uuid NOT NULL REFERENCES public.seasons(id) ON DELETE CASCADE,
  track text NOT NULL,
  tier integer NOT NULL,
  claimed_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, season_id, track, tier)
);

CREATE TABLE public.user_season_cards (
  user_id uuid NOT NULL,
  card_id uuid NOT NULL REFERENCES public.season_limited_cards(id) ON DELETE CASCADE,
  claimed_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, card_id)
);

CREATE TABLE public.user_season_mission_claims (
  user_id uuid NOT NULL,
  mission_date date NOT NULL,
  mission_key text NOT NULL,
  claimed_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, mission_date, mission_key)
);

-- ===== GRANTS (Data API requires explicit grants on public) =====
GRANT SELECT ON public.seasons TO authenticated;
GRANT SELECT ON public.season_limited_cards TO authenticated;
GRANT SELECT ON public.season_pass_rewards TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.user_season_progress TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.user_season_claims TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.user_season_cards TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.user_season_mission_claims TO authenticated;
GRANT ALL ON public.seasons TO service_role;
GRANT ALL ON public.season_limited_cards TO service_role;
GRANT ALL ON public.season_pass_rewards TO service_role;
GRANT ALL ON public.user_season_progress TO service_role;
GRANT ALL ON public.user_season_claims TO service_role;
GRANT ALL ON public.user_season_cards TO service_role;
GRANT ALL ON public.user_season_mission_claims TO service_role;

-- ===== RLS =====
ALTER TABLE public.seasons ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.season_limited_cards ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.season_pass_rewards ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_season_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_season_claims ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_season_cards ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_season_mission_claims ENABLE ROW LEVEL SECURITY;

CREATE POLICY "seasons readable" ON public.seasons FOR SELECT TO authenticated USING (true);
CREATE POLICY "season cards readable" ON public.season_limited_cards FOR SELECT TO authenticated USING (true);
CREATE POLICY "season rewards readable" ON public.season_pass_rewards FOR SELECT TO authenticated USING (true);
CREATE POLICY "own season progress" ON public.user_season_progress FOR ALL TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY "own season claims" ON public.user_season_claims FOR ALL TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY "own season cards" ON public.user_season_cards FOR ALL TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY "own season mission claims" ON public.user_season_mission_claims FOR ALL TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

COMMENT ON TABLE public.seasons IS 'Season Pass: one season lasts ~10 days, status draft/active/ended, pass_price in Fragment';