CREATE TABLE public.trades (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  seller_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  buyer_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  card_id uuid NOT NULL REFERENCES public.cards(id) ON DELETE CASCADE,
  card_no integer NOT NULL DEFAULT 0,
  card_name text NOT NULL DEFAULT '',
  rarity rarity NOT NULL,
  price integer NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'pending',
  seller_name text NOT NULL DEFAULT '',
  buyer_name text NOT NULL DEFAULT '',
  seller_friend_id integer,
  buyer_friend_id integer,
  expires_at timestamptz NOT NULL DEFAULT now() + interval '24 hours',
  resolved_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT ON public.trades TO authenticated;
GRANT ALL ON public.trades TO service_role;
ALTER TABLE public.trades ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can view their own trades" ON public.trades FOR SELECT TO authenticated
  USING (auth.uid() = seller_id OR auth.uid() = buyer_id);

CREATE TRIGGER trades_updated_at BEFORE UPDATE ON public.trades
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE INDEX trades_seller_idx ON public.trades (seller_id, status);
CREATE INDEX trades_buyer_idx ON public.trades (buyer_id, status);

ALTER TABLE public.mail_messages ADD COLUMN trade_id uuid REFERENCES public.trades(id) ON DELETE SET NULL;

CREATE OR REPLACE FUNCTION public.execute_trade(_trade_id uuid, _actor uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  t public.trades;
  bp integer;
  scopies integer;
BEGIN
  SELECT * INTO t FROM public.trades WHERE id = _trade_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'ไม่พบคำขอซื้อขาย'; END IF;
  IF t.buyer_id <> _actor THEN RAISE EXCEPTION 'คำขอนี้ไม่ใช่ของคุณ'; END IF;
  IF t.status <> 'pending' THEN RAISE EXCEPTION 'คำขอนี้สิ้นสุดแล้ว'; END IF;

  IF t.expires_at < now() THEN
    UPDATE public.trades SET status = 'expired', resolved_at = now() WHERE id = _trade_id;
    RAISE EXCEPTION 'คำขอซื้อขายหมดอายุแล้ว';
  END IF;

  IF EXISTS (SELECT 1 FROM public.bans WHERE user_id = _actor AND active AND (permanent OR end_at > now())) THEN
    RAISE EXCEPTION 'บัญชีของคุณถูกระงับ ไม่สามารถซื้อขายได้';
  END IF;

  SELECT copies INTO scopies FROM public.user_cards
    WHERE user_id = t.seller_id AND card_id = t.card_id FOR UPDATE;
  IF scopies IS NULL OR scopies < 2 THEN
    UPDATE public.trades SET status = 'cancelled', resolved_at = now() WHERE id = _trade_id;
    RAISE EXCEPTION 'ผู้ขายไม่มีการ์ดใบนี้แล้ว คำขอถูกยกเลิก';
  END IF;

  SELECT sr_points INTO bp FROM public.profiles WHERE id = _actor FOR UPDATE;
  IF bp IS NULL OR bp < t.price THEN RAISE EXCEPTION 'SR Point ไม่เพียงพอ ไม่สามารถซื้อได้'; END IF;

  UPDATE public.profiles SET sr_points = sr_points - t.price WHERE id = _actor;
  UPDATE public.profiles SET sr_points = sr_points + t.price WHERE id = t.seller_id;
  UPDATE public.user_cards SET copies = copies - 1
    WHERE user_id = t.seller_id AND card_id = t.card_id;
  INSERT INTO public.user_cards (user_id, card_id) VALUES (_actor, t.card_id)
    ON CONFLICT (user_id, card_id) DO UPDATE SET copies = public.user_cards.copies + 1;
  UPDATE public.trades SET status = 'completed', resolved_at = now() WHERE id = _trade_id;

  RETURN jsonb_build_object('ok', true, 'price', t.price, 'card_name', t.card_name,
    'seller_id', t.seller_id, 'seller_name', t.seller_name, 'buyer_name', t.buyer_name);
END;
$$;

CREATE OR REPLACE FUNCTION public.revert_trade(_trade_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  t public.trades;
  bcopies integer;
BEGIN
  SELECT * INTO t FROM public.trades WHERE id = _trade_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'ไม่พบธุรกรรม'; END IF;
  IF t.status <> 'completed' THEN RAISE EXCEPTION 'ยกเลิกได้เฉพาะธุรกรรมที่สำเร็จแล้ว'; END IF;

  SELECT copies INTO bcopies FROM public.user_cards
    WHERE user_id = t.buyer_id AND card_id = t.card_id FOR UPDATE;
  IF bcopies IS NULL OR bcopies < 1 THEN RAISE EXCEPTION 'ผู้ซื้อไม่มีการ์ดใบนี้แล้ว'; END IF;

  IF bcopies = 1 THEN
    DELETE FROM public.user_cards WHERE user_id = t.buyer_id AND card_id = t.card_id;
  ELSE
    UPDATE public.user_cards SET copies = copies - 1
      WHERE user_id = t.buyer_id AND card_id = t.card_id;
  END IF;

  INSERT INTO public.user_cards (user_id, card_id) VALUES (t.seller_id, t.card_id)
    ON CONFLICT (user_id, card_id) DO UPDATE SET copies = public.user_cards.copies + 1;

  UPDATE public.profiles SET sr_points = sr_points + t.price WHERE id = t.buyer_id;
  UPDATE public.profiles SET sr_points = GREATEST(0, sr_points - t.price) WHERE id = t.seller_id;
  UPDATE public.trades SET status = 'reverted', resolved_at = now() WHERE id = _trade_id;

  RETURN jsonb_build_object('ok', true);
END;
$$;

CREATE OR REPLACE FUNCTION public.expire_trades()
RETURNS SETOF public.trades
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RETURN QUERY
  UPDATE public.trades SET status = 'expired', resolved_at = now()
  WHERE status = 'pending' AND expires_at < now()
  RETURNING *;
END;
$$;

CREATE OR REPLACE FUNCTION public.cancel_banned_seller_trades()
RETURNS SETOF public.trades
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RETURN QUERY
  UPDATE public.trades SET status = 'cancelled', resolved_at = now()
  WHERE status = 'pending'
    AND EXISTS (
      SELECT 1 FROM public.bans b
      WHERE b.user_id = public.trades.seller_id AND b.active AND (b.permanent OR b.end_at > now())
    )
  RETURNING *;
END;
$$;

REVOKE ALL ON FUNCTION public.execute_trade(uuid, uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.revert_trade(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.expire_trades() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.cancel_banned_seller_trades() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.execute_trade(uuid, uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.revert_trade(uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.expire_trades() TO service_role;
GRANT EXECUTE ON FUNCTION public.cancel_banned_seller_trades() TO service_role;

INSERT INTO public.app_settings (key, value) VALUES
  ('trading', '{"enabled": true, "daily_sell_limit": 5, "daily_buy_limit": 5, "expire_hours": 24, "notify": true, "prices": {"R": 20, "SR": 40, "SSR": 70, "UR": 100, "LSR": 140, "MSR": 220, "TSR": 400, "OSR": 700}}'::jsonb),
  ('db_bonus', '{"enabled": true, "discovery": {"1": 50, "2": 100, "3": 150, "4": 200, "5": 250}, "dup_fragments": 30, "dup_jigsaw": 20}'::jsonb)
ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now();