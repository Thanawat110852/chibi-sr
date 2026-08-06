CREATE TABLE public.db_cards (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  card_no integer NOT NULL UNIQUE,
  name text NOT NULL,
  tier integer NOT NULL CHECK (tier BETWEEN 1 AND 5),
  anime text NOT NULL DEFAULT '',
  image_url text NOT NULL DEFAULT '',
  active boolean NOT NULL DEFAULT true,
  fragment_value integer NOT NULL DEFAULT 100,
  season integer NOT NULL DEFAULT 1,
  first_finder uuid REFERENCES auth.users(id),
  first_found_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.db_cards TO anon;
GRANT SELECT ON public.db_cards TO authenticated;
GRANT ALL ON public.db_cards TO service_role;
ALTER TABLE public.db_cards ENABLE ROW LEVEL SECURITY;
CREATE POLICY "db cards public read" ON public.db_cards FOR SELECT USING (true);
CREATE TRIGGER db_cards_updated_at BEFORE UPDATE ON public.db_cards FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TABLE public.user_db_cards (
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  db_card_id uuid NOT NULL REFERENCES public.db_cards(id) ON DELETE CASCADE,
  copies integer NOT NULL DEFAULT 1,
  discovered_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, db_card_id)
);
GRANT SELECT ON public.user_db_cards TO authenticated;
GRANT ALL ON public.user_db_cards TO service_role;
ALTER TABLE public.user_db_cards ENABLE ROW LEVEL SECURITY;
CREATE POLICY "user db cards readable" ON public.user_db_cards FOR SELECT TO authenticated USING (true);

CREATE TABLE public.lucky_royale_rates (
  key text PRIMARY KEY,
  label text NOT NULL,
  weight numeric NOT NULL DEFAULT 0,
  enabled boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 0
);
GRANT SELECT ON public.lucky_royale_rates TO anon;
GRANT SELECT ON public.lucky_royale_rates TO authenticated;
GRANT ALL ON public.lucky_royale_rates TO service_role;
ALTER TABLE public.lucky_royale_rates ENABLE ROW LEVEL SECURITY;
CREATE POLICY "royale rates public read" ON public.lucky_royale_rates FOR SELECT USING (true);

CREATE TABLE public.lucky_royale_pulls (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name text NOT NULL DEFAULT 'Collector',
  prize_key text NOT NULL,
  prize_text text NOT NULL DEFAULT '',
  detail jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.lucky_royale_pulls TO authenticated;
GRANT ALL ON public.lucky_royale_pulls TO service_role;
ALTER TABLE public.lucky_royale_pulls ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own royale pulls" ON public.lucky_royale_pulls FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE INDEX lucky_royale_pulls_user_idx ON public.lucky_royale_pulls (user_id, created_at DESC);