-- enums
CREATE TYPE public.app_role AS ENUM ('developer');
CREATE TYPE public.rarity AS ENUM ('R','SR','SSR','UR','LSR','MSR');

-- profiles
CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name text NOT NULL DEFAULT 'Collector',
  avatar_url text,
  sr_points integer NOT NULL DEFAULT 0,
  fragments integer NOT NULL DEFAULT 0,
  free_opens integer NOT NULL DEFAULT 3,
  bonus_opens integer NOT NULL DEFAULT 0,
  msr_tickets integer NOT NULL DEFAULT 0,
  transfer_tickets integer NOT NULL DEFAULT 0,
  last_reset_date date NOT NULL DEFAULT (now() AT TIME ZONE 'Asia/Bangkok')::date,
  claimed_noon boolean NOT NULL DEFAULT false,
  claimed_evening boolean NOT NULL DEFAULT false,
  master_badge boolean NOT NULL DEFAULT false,
  first_finisher boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "profiles readable by signed in users" ON public.profiles FOR SELECT TO authenticated USING (true);

-- roles
CREATE TABLE public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.app_role NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, role)
);
GRANT SELECT ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own roles" ON public.user_roles FOR SELECT TO authenticated USING (user_id = auth.uid());

CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role)
$$;

-- cards
CREATE TABLE public.cards (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  card_no integer NOT NULL UNIQUE,
  name text NOT NULL,
  rarity public.rarity NOT NULL,
  points integer NOT NULL,
  image_url text NOT NULL,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.cards TO authenticated, anon;
GRANT ALL ON public.cards TO service_role;
ALTER TABLE public.cards ENABLE ROW LEVEL SECURITY;
CREATE POLICY "cards public read" ON public.cards FOR SELECT USING (true);

-- drop rates
CREATE TABLE public.drop_rates (
  rarity public.rarity PRIMARY KEY,
  rate numeric NOT NULL,
  fragment_value integer NOT NULL,
  exchange_cost integer NOT NULL,
  enabled boolean NOT NULL DEFAULT true
);
GRANT SELECT ON public.drop_rates TO authenticated, anon;
GRANT ALL ON public.drop_rates TO service_role;
ALTER TABLE public.drop_rates ENABLE ROW LEVEL SECURITY;
CREATE POLICY "rates public read" ON public.drop_rates FOR SELECT USING (true);
INSERT INTO public.drop_rates (rarity, rate, fragment_value, exchange_cost) VALUES
 ('R',45,2,150),('SR',25,4,300),('SSR',15,8,600),('UR',9,15,1200),('LSR',5,25,2500),('MSR',1,50,5000);

-- user cards
CREATE TABLE public.user_cards (
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  card_id uuid NOT NULL REFERENCES public.cards(id) ON DELETE CASCADE,
  copies integer NOT NULL DEFAULT 1,
  discovered_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, card_id)
);
GRANT SELECT ON public.user_cards TO authenticated;
GRANT ALL ON public.user_cards TO service_role;
ALTER TABLE public.user_cards ENABLE ROW LEVEL SECURITY;
CREATE POLICY "user_cards readable" ON public.user_cards FOR SELECT TO authenticated USING (true);

-- shop
CREATE TABLE public.shop_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  name text NOT NULL,
  description text,
  price integer NOT NULL,
  enabled boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 0
);
GRANT SELECT ON public.shop_items TO authenticated, anon;
GRANT ALL ON public.shop_items TO service_role;
ALTER TABLE public.shop_items ENABLE ROW LEVEL SECURITY;
CREATE POLICY "shop public read" ON public.shop_items FOR SELECT USING (true);
INSERT INTO public.shop_items (code,name,description,price,sort_order) VALUES
 ('normal_pack','Normal Card Pack','เปิดการ์ด 1 ครั้ง',60,1),
 ('msr_pack','MSR Special Pack','LSR 70% / MSR 30%',400,2),
 ('transfer_card','Transfer Card','สิทธิ์สร้างรหัสโอนคะแนน',100,3);

-- missions
CREATE TABLE public.mission_claims (
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  mission_key text NOT NULL,
  claimed_at timestamptz NOT NULL DEFAULT now(),
  reward_text text,
  PRIMARY KEY (user_id, mission_key)
);
GRANT SELECT ON public.mission_claims TO authenticated;
GRANT ALL ON public.mission_claims TO service_role;
ALTER TABLE public.mission_claims ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own mission claims" ON public.mission_claims FOR SELECT TO authenticated USING (user_id = auth.uid());

-- redeem codes
CREATE TABLE public.redeem_codes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  reward jsonb NOT NULL DEFAULT '{}'::jsonb,
  max_uses integer NOT NULL DEFAULT 1,
  used_count integer NOT NULL DEFAULT 0,
  expires_at timestamptz,
  enabled boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.redeem_codes TO service_role;
ALTER TABLE public.redeem_codes ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.code_redemptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code_id uuid NOT NULL REFERENCES public.redeem_codes(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (code_id, user_id)
);
GRANT SELECT ON public.code_redemptions TO authenticated;
GRANT ALL ON public.code_redemptions TO service_role;
ALTER TABLE public.code_redemptions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own redemptions" ON public.code_redemptions FOR SELECT TO authenticated USING (user_id = auth.uid());

-- transfers
CREATE TABLE public.transfer_codes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  from_user uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  amount integer NOT NULL,
  used_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  used_at timestamptz,
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '7 days'),
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.transfer_codes TO authenticated;
GRANT ALL ON public.transfer_codes TO service_role;
ALTER TABLE public.transfer_codes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own transfer codes" ON public.transfer_codes FOR SELECT TO authenticated
  USING (from_user = auth.uid() OR used_by = auth.uid());

-- mailbox
CREATE TABLE public.mail_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  body text NOT NULL,
  reward jsonb NOT NULL DEFAULT '{}'::jsonb,
  target_user uuid REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.mail_messages TO authenticated;
GRANT ALL ON public.mail_messages TO service_role;
ALTER TABLE public.mail_messages ENABLE ROW LEVEL SECURITY;
CREATE POLICY "mail visible to recipient" ON public.mail_messages FOR SELECT TO authenticated
  USING (target_user IS NULL OR target_user = auth.uid());

CREATE TABLE public.mail_claims (
  mail_id uuid NOT NULL REFERENCES public.mail_messages(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  read_at timestamptz,
  claimed_at timestamptz,
  PRIMARY KEY (mail_id, user_id)
);
GRANT SELECT ON public.mail_claims TO authenticated;
GRANT ALL ON public.mail_claims TO service_role;
ALTER TABLE public.mail_claims ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own mail claims" ON public.mail_claims FOR SELECT TO authenticated USING (user_id = auth.uid());

-- bans
CREATE TABLE public.bans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  reason text NOT NULL DEFAULT '',
  start_at timestamptz NOT NULL DEFAULT now(),
  end_at timestamptz NOT NULL,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.bans TO authenticated;
GRANT ALL ON public.bans TO service_role;
ALTER TABLE public.bans ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own bans" ON public.bans FOR SELECT TO authenticated USING (user_id = auth.uid());

-- history
CREATE TABLE public.activity_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  kind text NOT NULL,
  detail jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX activity_log_user_idx ON public.activity_log (user_id, created_at DESC);
GRANT SELECT ON public.activity_log TO authenticated;
GRANT ALL ON public.activity_log TO service_role;
ALTER TABLE public.activity_log ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own activity" ON public.activity_log FOR SELECT TO authenticated USING (user_id = auth.uid());

-- global game state
CREATE TABLE public.game_state (
  id boolean PRIMARY KEY DEFAULT true CHECK (id),
  first_finisher uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  first_finished_at timestamptz
);
GRANT SELECT ON public.game_state TO authenticated;
GRANT ALL ON public.game_state TO service_role;
ALTER TABLE public.game_state ENABLE ROW LEVEL SECURITY;
CREATE POLICY "state readable" ON public.game_state FOR SELECT TO authenticated USING (true);
INSERT INTO public.game_state (id) VALUES (true);

-- auto profile on signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.profiles (id, display_name, avatar_url)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.raw_user_meta_data->>'name', split_part(NEW.email,'@',1), 'Collector'),
    NEW.raw_user_meta_data->>'avatar_url'
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END; $$;

CREATE TRIGGER on_auth_user_created
AFTER INSERT ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

INSERT INTO public.cards (card_no,name,rarity,points,image_url) VALUES
(1,'Aoi ผู้ฝึกดาบ','R',10,'/cards/001.png'),
(2,'Riku เด็กส่งของ','R',10,'/cards/002.png'),
(3,'Mio นักเรียนเวทย์','R',10,'/cards/003.png'),
(4,'Kenta นักธนู','R',10,'/cards/004.png'),
(5,'Yuna แม่ครัวโรงเตี๊ยม','R',10,'/cards/005.png'),
(6,'Sora เด็กเลี้ยงแกะ','R',10,'/cards/006.png'),
(7,'Hina คนสวนดอกไม้','R',10,'/cards/007.png'),
(8,'Taro ช่างตีเหล็ก','R',10,'/cards/008.png'),
(9,'Nana นักดนตรีข้างถนน','R',10,'/cards/009.png'),
(10,'Jiro เด็กตกปลา','R',10,'/cards/010.png'),
(11,'Emi พ่อมดฝึกหัด','R',10,'/cards/011.png'),
(12,'Kai ยามกลางคืน','R',10,'/cards/012.png'),
(13,'Rina คนส่งจดหมาย','R',10,'/cards/013.png'),
(14,'Shin เด็กวัด','R',10,'/cards/014.png'),
(15,'Momo คนขายขนม','R',10,'/cards/015.png'),
(16,'Akira นักดาบสายฟ้า','SR',15,'/cards/016.png'),
(17,'Sakura นักรำกลีบซากุระ','SR',15,'/cards/017.png'),
(18,'Hayato โจรเงา','SR',15,'/cards/018.png'),
(19,'Yuki เจ้าหญิงหิมะ','SR',15,'/cards/019.png'),
(20,'Ren นักหมัดเพลิง','SR',15,'/cards/020.png'),
(21,'Kaede นักธนูป่า','SR',15,'/cards/021.png'),
(22,'Daichi อัศวินโล่หิน','SR',15,'/cards/022.png'),
(23,'Asuka นักเวทย์สายลม','SR',15,'/cards/023.png'),
(24,'Tatsu ผู้เลี้ยงมังกรน้อย','SR',15,'/cards/024.png'),
(25,'Miku นักร้องไอดอล','SR',15,'/cards/025.png'),
(26,'Souta นักล่าปีศาจ','SR',15,'/cards/026.png'),
(27,'Nozomi หมอสมุนไพร','SR',15,'/cards/027.png'),
(28,'Kuro แมวจำแลง','SR',15,'/cards/028.png'),
(29,'Raiden จอมดาบอสูรฟ้า','SSR',18,'/cards/029.png'),
(30,'Amaterasu สาวสุริยเทพ','SSR',18,'/cards/030.png'),
(31,'Kurogane อัศวินเกราะดำ','SSR',18,'/cards/031.png'),
(32,'Suzuran จอมเวทย์ดอกไม้','SSR',18,'/cards/032.png'),
(33,'Shirayuki หมาป่าเงิน','SSR',18,'/cards/033.png'),
(34,'Zephyr นักบินท้องฟ้า','SSR',18,'/cards/034.png'),
(35,'Kagura นักรำหน้ากากปีศาจ','SSR',18,'/cards/035.png'),
(36,'Ryuunosuke ผู้สืบทอดมังกร','SSR',18,'/cards/036.png'),
(37,'Hoshimi สาวดวงดาว','SSR',18,'/cards/037.png'),
(38,'Enju นักธนูเพลิงแดง','SSR',18,'/cards/038.png'),
(39,'Genji จอมยุทธ์เร่ร่อน','SSR',18,'/cards/039.png'),
(40,'Mizuki จอมเวทย์วารี','SSR',18,'/cards/040.png'),
(41,'Susano จ้าวพายุ','UR',22,'/cards/041.png'),
(42,'Byakko เสือขาวศักดิ์สิทธิ์','UR',22,'/cards/042.png'),
(43,'Seiryuu มังกรน้ำเงิน','UR',22,'/cards/043.png'),
(44,'Suzaku หงส์เพลิง','UR',22,'/cards/044.png'),
(45,'Genbu เต่าดำผู้พิทักษ์','UR',22,'/cards/045.png'),
(46,'Tsukuyomi เจ้าแห่งจันทรา','UR',22,'/cards/046.png'),
(47,'Inari สาวจิ้งจอกเก้าหาง','UR',22,'/cards/047.png'),
(48,'Yamato จอมดาบอมตะ','UR',22,'/cards/048.png'),
(49,'Kanna ราชินีน้ำแข็ง','UR',22,'/cards/049.png'),
(50,'Orochi งูแปดเศียร','UR',22,'/cards/050.png'),
(51,'Ragnarok อัศวินวันสิ้นโลก','LSR',28,'/cards/051.png'),
(52,'Aurora เทพธิดาแสงเหนือ','LSR',28,'/cards/052.png'),
(53,'Chronos ผู้คุมกาลเวลา','LSR',28,'/cards/053.png'),
(54,'Nyx ราชินีรัตติกาล','LSR',28,'/cards/054.png'),
(55,'Solarion จ้าวตะวันทอง','LSR',28,'/cards/055.png'),
(56,'Leviathan จ้าวมหาสมุทร','LSR',28,'/cards/056.png'),
(57,'Fenrir หมาป่าอสูร','LSR',28,'/cards/057.png'),
(58,'Seraphina เทพธิดาหกปีก','LSR',28,'/cards/058.png'),
(59,'Bahamut ราชามังกร','LSR',28,'/cards/059.png'),
(60,'Yggdra ต้นไม้แห่งชีวิต','LSR',28,'/cards/060.png'),
(61,'Amatsu จ้าวเทวะสูงสุด','MSR',35,'/cards/061.png'),
(62,'Kaguya จันทราศักดิ์สิทธิ์','MSR',35,'/cards/062.png'),
(63,'Ouroboros จ้าวอนันต์','MSR',35,'/cards/063.png'),
(64,'Celestia ราชินีจักรวาล','MSR',35,'/cards/064.png'),
(65,'Ryuujin จ้าวมังกรนิรันดร์','MSR',35,'/cards/065.png');