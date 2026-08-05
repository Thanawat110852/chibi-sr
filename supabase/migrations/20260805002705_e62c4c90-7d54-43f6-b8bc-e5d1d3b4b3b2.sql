ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS background_key text NOT NULL DEFAULT 'rainbow',
  ADD COLUMN IF NOT EXISTS friend_id_changes integer NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS public.profile_backgrounds (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  key text NOT NULL UNIQUE,
  name text NOT NULL,
  css text NOT NULL,
  price integer NOT NULL DEFAULT 0,
  enabled boolean NOT NULL DEFAULT true,
  is_default boolean NOT NULL DEFAULT false,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.profile_backgrounds TO authenticated;
GRANT ALL ON public.profile_backgrounds TO service_role;
ALTER TABLE public.profile_backgrounds ENABLE ROW LEVEL SECURITY;
CREATE POLICY "backgrounds readable" ON public.profile_backgrounds FOR SELECT TO authenticated USING (true);

CREATE TABLE IF NOT EXISTS public.user_backgrounds (
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  background_key text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, background_key)
);
GRANT SELECT ON public.user_backgrounds TO authenticated;
GRANT ALL ON public.user_backgrounds TO service_role;
ALTER TABLE public.user_backgrounds ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own backgrounds" ON public.user_backgrounds FOR SELECT TO authenticated USING (user_id = auth.uid());

CREATE TABLE IF NOT EXISTS public.friend_id_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  old_friend_id integer,
  new_friend_id integer,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.friend_id_history TO authenticated;
GRANT ALL ON public.friend_id_history TO service_role;
ALTER TABLE public.friend_id_history ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own friend id history" ON public.friend_id_history FOR SELECT TO authenticated USING (user_id = auth.uid());

CREATE TABLE IF NOT EXISTS public.app_settings (
  key text PRIMARY KEY,
  value jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.app_settings TO authenticated;
GRANT ALL ON public.app_settings TO service_role;
ALTER TABLE public.app_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "settings readable" ON public.app_settings FOR SELECT TO authenticated USING (true);

INSERT INTO public.app_settings (key, value) VALUES
  ('profile', '{"friend_id_change_enabled": true, "friend_id_change_price": 0, "friend_id_change_limit": 3, "avatar_change_enabled": true}'::jsonb)
ON CONFLICT (key) DO NOTHING;

INSERT INTO public.profile_backgrounds (key, name, css, price, is_default, sort_order) VALUES
  ('rainbow','สีรุ้ง','linear-gradient(135deg,#ff9aa2,#ffdac1,#e2f0cb,#b5ead7,#c7ceea)',0,true,1),
  ('white','สีขาว','linear-gradient(135deg,#ffffff,#f2f2f7)',0,true,2),
  ('gold-cream','สีทองครีม','linear-gradient(135deg,#f7e7b4,#fff8e1,#e8c98a)',0,true,3),
  ('purple-white','สีม่วง-ขาว','linear-gradient(135deg,#d8b4fe,#ffffff)',0,true,4),
  ('blue-white','สีฟ้า-ขาว','linear-gradient(135deg,#a5d8ff,#ffffff)',0,true,5),
  ('pastel-pink','ชมพูพาสเทล','linear-gradient(135deg,#ffd1dc,#ffe9f0)',120,false,10),
  ('pastel-sky','ฟ้าพาสเทล','linear-gradient(135deg,#cfefff,#eaf9ff)',120,false,11),
  ('pastel-purple','ม่วงพาสเทล','linear-gradient(135deg,#e3d0ff,#f5eeff)',120,false,12),
  ('pastel-mint','เขียวมิ้นท์','linear-gradient(135deg,#c9f7e5,#eefff8)',120,false,13),
  ('pastel-cream','เหลืองครีม','linear-gradient(135deg,#fff3c4,#fffdf0)',120,false,14),
  ('pastel-peach','ส้มพีช','linear-gradient(135deg,#ffdcc4,#fff2e8)',150,false,15),
  ('pastel-lightblue','น้ำเงินอ่อน','linear-gradient(135deg,#c3d4ff,#edf2ff)',150,false,16),
  ('pastel-gray','เทาพาสเทล','linear-gradient(135deg,#e2e4ea,#f6f7fa)',150,false,17),
  ('pastel-pink-purple','ชมพู-ม่วง','linear-gradient(135deg,#ffd1dc,#e3d0ff)',200,false,18),
  ('pastel-sky-purple','ฟ้า-ม่วง','linear-gradient(135deg,#cfefff,#e3d0ff)',200,false,19),
  ('pastel-gold','ครีมทอง','linear-gradient(135deg,#fff1c9,#f0d79a,#fffaf0)',200,false,20),
  ('pastel-mint-sky','มิ้นท์-ฟ้า','linear-gradient(135deg,#c9f7e5,#cfefff)',200,false,21),
  ('pastel-lavender','ม่วงลาเวนเดอร์','linear-gradient(135deg,#dcd6ff,#f3f0ff)',250,false,22),
  ('pastel-sparkle','ขาวประกาย','linear-gradient(135deg,#ffffff,#f3f0ff,#e8f7ff)',250,false,23),
  ('pastel-rainbow','รุ้งพาสเทล','linear-gradient(120deg,#ffd1dc,#fff3c4,#c9f7e5,#cfefff,#e3d0ff)',300,false,24)
ON CONFLICT (key) DO NOTHING;

CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path = public AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END; $$;

CREATE TRIGGER profile_backgrounds_updated_at
  BEFORE UPDATE ON public.profile_backgrounds
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();