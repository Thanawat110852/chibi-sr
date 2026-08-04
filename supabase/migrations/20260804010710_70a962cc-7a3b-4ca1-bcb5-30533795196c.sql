-- profiles additions
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS last_jigsaw_date date,
  ADD COLUMN IF NOT EXISTS lucky_tickets integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS tsr_tickets integer NOT NULL DEFAULT 0;

-- jigsaw daily random rates
CREATE TABLE IF NOT EXISTS public.jigsaw_rates (
  amount integer PRIMARY KEY,
  weight numeric NOT NULL,
  enabled boolean NOT NULL DEFAULT true
);
GRANT SELECT ON public.jigsaw_rates TO anon;
GRANT SELECT ON public.jigsaw_rates TO authenticated;
GRANT ALL ON public.jigsaw_rates TO service_role;
ALTER TABLE public.jigsaw_rates ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "jigsaw rates public read" ON public.jigsaw_rates;
CREATE POLICY "jigsaw rates public read" ON public.jigsaw_rates FOR SELECT USING (true);

INSERT INTO public.jigsaw_rates (amount, weight) VALUES
  (10, 40), (20, 25), (30, 15), (50, 10), (100, 6), (200, 3), (300, 1)
ON CONFLICT (amount) DO NOTHING;

-- mail additions
ALTER TABLE public.mail_messages
  ADD COLUMN IF NOT EXISTS sender text NOT NULL DEFAULT 'ผู้พัฒนา',
  ADD COLUMN IF NOT EXISTS kind text NOT NULL DEFAULT 'gift',
  ADD COLUMN IF NOT EXISTS expires_at timestamp with time zone;

ALTER TABLE public.mail_claims
  ADD COLUMN IF NOT EXISTS deleted_at timestamp with time zone;

-- shop additions
ALTER TABLE public.shop_items
  ADD COLUMN IF NOT EXISTS limit_per_period integer,
  ADD COLUMN IF NOT EXISTS limit_period text NOT NULL DEFAULT 'none',
  ADD COLUMN IF NOT EXISTS start_at timestamp with time zone,
  ADD COLUMN IF NOT EXISTS end_at timestamp with time zone,
  ADD COLUMN IF NOT EXISTS is_event boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS giftable boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS default_price integer;

UPDATE public.shop_items SET default_price = price WHERE default_price IS NULL;

INSERT INTO public.shop_items (code, name, description, price, default_price, sort_order, giftable) VALUES
  ('normal_pack','Normal Card Pack','เปิดการ์ดปกติ 1 ครั้ง',60,60,1,true),
  ('msr_pack','MSR Pack','ลุ้น LSR 70% / MSR 30%',400,400,2,true),
  ('opens_5','สิทธิ์เปิดการ์ด x5','รับสิทธิ์เปิดการ์ด 5 ครั้ง',280,280,3,true),
  ('opens_10','สิทธิ์เปิดการ์ด x10','รับสิทธิ์เปิดการ์ด 10 ครั้ง',550,550,4,true),
  ('fragment_box_s','Fragment Box S','สุ่ม Fragment 100–300',120,120,5,true),
  ('fragment_box_l','Fragment Box L','สุ่ม Fragment 500–1,000',350,350,6,true),
  ('jigsaw_box','Jigsaw Box','สุ่ม Jigsaw 100–500',250,250,7,true),
  ('lucky_ticket','Lucky Ticket','สุ่มรับสิทธิ์เปิดการ์ด / Fragment / Jigsaw / SR Point',180,180,8,true),
  ('mystery_box','Mystery Gift Box','สุ่มรางวัลใหญ่ มีโอกาส 1% ได้ TSR Pack Ticket',500,500,9,true),
  ('transfer_card','Ticket โอนคะแนน','ใช้โอน SR Point ให้ผู้เล่นอื่นได้ 1 ครั้ง',80,80,10,false)
ON CONFLICT (code) DO UPDATE SET
  name = EXCLUDED.name,
  description = EXCLUDED.description,
  sort_order = EXCLUDED.sort_order,
  default_price = EXCLUDED.default_price,
  giftable = EXCLUDED.giftable;

-- purchase history
CREATE TABLE IF NOT EXISTS public.purchases (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  item_code text NOT NULL,
  item_name text NOT NULL,
  price integer NOT NULL,
  target_user uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  detail jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);
GRANT SELECT ON public.purchases TO authenticated;
GRANT ALL ON public.purchases TO service_role;
ALTER TABLE public.purchases ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "own purchases" ON public.purchases;
CREATE POLICY "own purchases" ON public.purchases FOR SELECT TO authenticated USING (user_id = auth.uid());

-- developer action log
CREATE TABLE IF NOT EXISTS public.dev_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  actor_name text NOT NULL DEFAULT '',
  action text NOT NULL,
  detail jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);
GRANT ALL ON public.dev_logs TO service_role;
ALTER TABLE public.dev_logs ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "dev logs readable by developers" ON public.dev_logs;
CREATE POLICY "dev logs readable by developers" ON public.dev_logs
  FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'developer'));

-- permanent bans
ALTER TABLE public.bans ALTER COLUMN end_at DROP NOT NULL;
ALTER TABLE public.bans ADD COLUMN IF NOT EXISTS permanent boolean NOT NULL DEFAULT false;