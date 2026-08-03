ALTER TYPE public.rarity ADD VALUE IF NOT EXISTS 'TSR';
ALTER TYPE public.rarity ADD VALUE IF NOT EXISTS 'OSR';

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS friend_id integer,
  ADD COLUMN IF NOT EXISTS jigsaw integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS title text NOT NULL DEFAULT 'Card Hunter',
  ADD COLUMN IF NOT EXISTS badges text[] NOT NULL DEFAULT '{}';

CREATE UNIQUE INDEX IF NOT EXISTS profiles_friend_id_key ON public.profiles(friend_id);

ALTER TABLE public.cards
  ADD COLUMN IF NOT EXISTS description text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS first_finder uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS first_found_at timestamptz;

CREATE OR REPLACE FUNCTION public.gen_friend_id()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  candidate integer;
BEGIN
  LOOP
    candidate := 1000 + floor(random() * 9000)::int;
    EXIT WHEN NOT EXISTS (SELECT 1 FROM public.profiles WHERE friend_id = candidate);
  END LOOP;
  RETURN candidate;
END; $$;

UPDATE public.profiles SET friend_id = public.gen_friend_id() WHERE friend_id IS NULL;

CREATE OR REPLACE FUNCTION public.set_friend_id()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.friend_id IS NULL THEN
    NEW.friend_id := public.gen_friend_id();
  END IF;
  RETURN NEW;
END; $$;

DROP TRIGGER IF EXISTS profiles_friend_id ON public.profiles;
CREATE TRIGGER profiles_friend_id BEFORE INSERT ON public.profiles
FOR EACH ROW EXECUTE FUNCTION public.set_friend_id();

CREATE TABLE IF NOT EXISTS public.discoveries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  card_id uuid NOT NULL REFERENCES public.cards(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name text NOT NULL DEFAULT 'Collector',
  rarity public.rarity NOT NULL,
  card_name text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT ON public.discoveries TO authenticated;
GRANT ALL ON public.discoveries TO service_role;
ALTER TABLE public.discoveries ENABLE ROW LEVEL SECURITY;
CREATE POLICY "discoveries readable by signed in users" ON public.discoveries
FOR SELECT TO authenticated USING (true);