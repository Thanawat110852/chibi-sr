CREATE OR REPLACE FUNCTION public.consume_open(_user_id uuid)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_profile public.profiles;
BEGIN
  SELECT * INTO v_profile
  FROM public.profiles
  WHERE id = _user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'ไม่พบโปรไฟล์ผู้เล่น';
  END IF;
  IF v_profile.free_opens > 0 THEN
    UPDATE public.profiles
    SET free_opens = free_opens - 1
    WHERE id = _user_id;
    RETURN 'free';
  END IF;
  IF v_profile.bonus_opens > 0 THEN
    UPDATE public.profiles
    SET bonus_opens = bonus_opens - 1
    WHERE id = _user_id;
    RETURN 'bonus';
  END IF;
  RAISE EXCEPTION 'สิทธิ์เปิดการ์ดหมดแล้ว ซื้อเพิ่มได้ที่ร้านค้า';
END;
$$;
REVOKE ALL ON FUNCTION public.consume_open(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.consume_open(uuid) TO service_role;

CREATE OR REPLACE FUNCTION public.exchange_jigsaw(_user_id uuid, _pieces integer)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_profile public.profiles;
  v_usable integer;
  v_gained integer;
BEGIN
  IF _pieces IS NULL OR _pieces < 2 OR _pieces % 2 <> 0 THEN
    RAISE EXCEPTION 'ต้องใช้ Jigsaw อย่างน้อย 2 ชิ้น';
  END IF;

  SELECT * INTO v_profile
  FROM public.profiles
  WHERE id = _user_id
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'ไม่พบโปรไฟล์ผู้เล่น';
  END IF;
  IF v_profile.jigsaw < _pieces THEN
    RAISE EXCEPTION 'Jigsaw ไม่เพียงพอ';
  END IF;

  v_usable := _pieces - (_pieces % 2);
  v_gained := v_usable / 2;
  UPDATE public.profiles
  SET jigsaw = jigsaw - v_usable,
      sr_points = sr_points + v_gained
  WHERE id = _user_id;
  INSERT INTO public.activity_log (user_id, kind, detail)
  VALUES (_user_id, 'jigsaw_exchange', jsonb_build_object('pieces', v_usable, 'gained', v_gained));
  RETURN jsonb_build_object('used', v_usable, 'gained', v_gained);
END;
$$;
REVOKE ALL ON FUNCTION public.exchange_jigsaw(uuid, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.exchange_jigsaw(uuid, integer) TO service_role;

CREATE OR REPLACE FUNCTION public.claim_daily_jigsaw(_user_id uuid, _date date, _amount integer)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_profile public.profiles;
BEGIN
  IF _amount IS NULL OR _amount < 1 OR _amount > 10000 THEN
    RAISE EXCEPTION 'จำนวน Jigsaw ไม่ถูกต้อง';
  END IF;
  SELECT * INTO v_profile
  FROM public.profiles
  WHERE id = _user_id
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'ไม่พบโปรไฟล์ผู้เล่น';
  END IF;
  IF v_profile.last_jigsaw_date = _date THEN
    RAISE EXCEPTION 'วันนี้รับ Jigsaw ไปแล้ว กลับมาใหม่พรุ่งนี้';
  END IF;

  UPDATE public.profiles
  SET jigsaw = jigsaw + _amount,
      last_jigsaw_date = _date
  WHERE id = _user_id;
  INSERT INTO public.activity_log (user_id, kind, detail)
  VALUES (_user_id, 'jigsaw_daily', jsonb_build_object('amount', _amount));
  RETURN jsonb_build_object('amount', _amount);
END;
$$;
REVOKE ALL ON FUNCTION public.claim_daily_jigsaw(uuid, date, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_daily_jigsaw(uuid, date, integer) TO service_role;

CREATE OR REPLACE FUNCTION public.apply_profile_reward(_user_id uuid, _reward jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_profile public.profiles;
BEGIN
  SELECT * INTO v_profile
  FROM public.profiles
  WHERE id = _user_id
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'ไม่พบโปรไฟล์ผู้เล่น';
  END IF;

  UPDATE public.profiles
  SET sr_points = sr_points + COALESCE((_reward->>'points')::integer, 0),
      fragments = fragments + COALESCE((_reward->>'fragments')::integer, 0),
      jigsaw = jigsaw + COALESCE((_reward->>'jigsaw')::integer, 0),
      bonus_opens = bonus_opens + COALESCE((_reward->>'opens')::integer, 0),
      msr_tickets = msr_tickets + COALESCE((_reward->>'msr_packs')::integer, 0),
      transfer_tickets = transfer_tickets + COALESCE((_reward->>'transfers')::integer, 0),
      lucky_tickets = lucky_tickets + COALESCE((_reward->>'lucky')::integer, 0),
      tsr_tickets = tsr_tickets + COALESCE((_reward->>'tsr')::integer, 0),
      master_badge = master_badge OR COALESCE((_reward->>'badge')::boolean, false)
  WHERE id = _user_id;
  RETURN _reward;
END;
$$;
REVOKE ALL ON FUNCTION public.apply_profile_reward(uuid, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.apply_profile_reward(uuid, jsonb) TO service_role;

CREATE OR REPLACE FUNCTION public.open_card_atomic(_user_id uuid, _card_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_card public.cards;
  v_copies integer;
  v_is_new boolean;
  v_points integer := 0;
  v_fragments integer := 0;
  v_fragment_value integer := 1;
  v_profile public.profiles;
  v_first_finder uuid;
  v_first_discovery boolean := false;
BEGIN
  SELECT * INTO v_card
  FROM public.cards
  WHERE id = _card_id AND active = true
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'ยังไม่มีการ์ดในระดับนี้';
  END IF;

  SELECT * INTO v_profile
  FROM public.profiles
  WHERE id = _user_id
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'ไม่พบโปรไฟล์ผู้เล่น';
  END IF;

  INSERT INTO public.user_cards (user_id, card_id)
  VALUES (_user_id, v_card.id)
  ON CONFLICT (user_id, card_id)
  DO UPDATE SET copies = public.user_cards.copies + 1
  RETURNING copies INTO v_copies;

  v_is_new := v_copies = 1;
  IF v_is_new THEN
    v_points := v_card.points;
  ELSE
    SELECT COALESCE(fragment_value, 1)
    INTO v_fragment_value
    FROM public.drop_rates
    WHERE rarity = v_card.rarity;
    v_fragments := COALESCE(v_fragment_value, 1);
  END IF;

  UPDATE public.profiles
  SET sr_points = sr_points + v_points,
      fragments = fragments + v_fragments
  WHERE id = _user_id;

  IF v_is_new THEN
    UPDATE public.cards
    SET first_finder = _user_id,
        first_found_at = now()
    WHERE id = v_card.id AND first_finder IS NULL
    RETURNING first_finder INTO v_first_finder;
    v_first_discovery := FOUND;
    IF FOUND AND v_card.rarity::text IN ('LSR', 'MSR', 'TSR', 'OSR') THEN
      INSERT INTO public.discoveries (card_id, user_id, display_name, rarity, card_name)
      VALUES (v_card.id, _user_id, v_profile.display_name, v_card.rarity, v_card.name);
    END IF;
  END IF;

  RETURN jsonb_build_object(
    'isNew', v_is_new,
    'pointsGained', v_points,
    'fragmentsGained', v_fragments,
    'firstDiscovery', v_first_discovery
  );
END;
$$;
REVOKE ALL ON FUNCTION public.open_card_atomic(uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.open_card_atomic(uuid, uuid) TO service_role;

CREATE OR REPLACE FUNCTION public.purchase_shop_item(
  _user_id uuid,
  _item_code text,
  _friend_id integer,
  _reward jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_item public.shop_items;
  v_profile public.profiles;
  v_target public.profiles;
  v_price integer;
  v_since timestamptz;
  v_count integer;
  v_now timestamptz := now();
BEGIN
  SELECT * INTO v_item
  FROM public.shop_items
  WHERE code = _item_code
  FOR UPDATE;
  IF NOT FOUND OR NOT v_item.enabled THEN
    RAISE EXCEPTION 'สินค้านี้ไม่พร้อมจำหน่าย';
  END IF;
  IF v_item.start_at IS NOT NULL AND v_item.start_at > v_now THEN
    RAISE EXCEPTION 'สินค้ายังไม่เปิดจำหน่าย';
  END IF;
  IF v_item.end_at IS NOT NULL AND v_item.end_at < v_now THEN
    RAISE EXCEPTION 'สินค้าปิดจำหน่ายแล้ว';
  END IF;

  SELECT * INTO v_profile
  FROM public.profiles
  WHERE id = _user_id
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'ไม่พบโปรไฟล์ผู้เล่น';
  END IF;

  IF _friend_id IS NOT NULL THEN
    IF NOT v_item.giftable THEN
      RAISE EXCEPTION 'สินค้านี้ส่งเป็นของขวัญไม่ได้';
    END IF;
    SELECT * INTO v_target
    FROM public.profiles
    WHERE friend_id = _friend_id
    FOR UPDATE;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'ไม่พบผู้เล่นที่มี Friend ID นี้';
    END IF;
    IF v_target.id = _user_id THEN
      RAISE EXCEPTION 'ไม่สามารถส่งของขวัญให้ตัวเองได้';
    END IF;
  END IF;

  v_price := CASE
    WHEN _friend_id IS NOT NULL THEN CEIL(v_item.price * 1.15)::integer
    ELSE v_item.price
  END;

  IF v_profile.sr_points < v_price THEN
    RAISE EXCEPTION 'SR Point ไม่เพียงพอ';
  END IF;

  IF v_item.limit_per_period IS NOT NULL
     AND v_item.limit_per_period > 0
     AND v_item.limit_period <> 'none' THEN
    v_since := CASE v_item.limit_period
      WHEN 'day' THEN v_now - interval '24 hours'
      WHEN 'week' THEN v_now - interval '7 days'
      WHEN 'month' THEN v_now - interval '30 days'
      ELSE NULL
    END;
    IF v_since IS NULL THEN
      SELECT count(*)::integer INTO v_count
      FROM public.purchases
      WHERE user_id = _user_id AND item_code = _item_code;
    ELSE
      SELECT count(*)::integer INTO v_count
      FROM public.purchases
      WHERE user_id = _user_id
        AND item_code = _item_code
        AND created_at >= v_since;
    END IF;
    IF v_count >= v_item.limit_per_period THEN
      RAISE EXCEPTION 'ซื้อครบจำนวนที่จำกัดแล้ว';
    END IF;
  END IF;

  UPDATE public.profiles
  SET sr_points = sr_points - v_price
  WHERE id = _user_id;

  IF _friend_id IS NOT NULL THEN
    INSERT INTO public.mail_messages (
      title, body, reward, target_user, sender, kind, expires_at
    ) VALUES (
      '🎁 ของขวัญจาก ' || v_profile.display_name,
      v_profile.display_name || ' (ID ' || v_profile.friend_id || ') ส่ง ' || v_item.name || ' มาให้คุณ',
      _reward,
      v_target.id,
      v_profile.display_name,
      'gift',
      NULL
    );
  ELSE
    UPDATE public.profiles
    SET sr_points = sr_points + COALESCE((_reward->>'points')::integer, 0),
        fragments = fragments + COALESCE((_reward->>'fragments')::integer, 0),
        jigsaw = jigsaw + COALESCE((_reward->>'jigsaw')::integer, 0),
        bonus_opens = bonus_opens + COALESCE((_reward->>'opens')::integer, 0),
        msr_tickets = msr_tickets + COALESCE((_reward->>'msr_packs')::integer, 0),
        transfer_tickets = transfer_tickets + COALESCE((_reward->>'transfers')::integer, 0),
        lucky_tickets = lucky_tickets + COALESCE((_reward->>'lucky')::integer, 0),
        tsr_tickets = tsr_tickets + COALESCE((_reward->>'tsr')::integer, 0),
        master_badge = master_badge OR COALESCE((_reward->>'badge')::boolean, false)
    WHERE id = _user_id;
  END IF;

  INSERT INTO public.purchases (
    user_id, item_code, item_name, price, target_user, detail
  ) VALUES (
    _user_id,
    v_item.code,
    v_item.name,
    v_price,
    CASE WHEN _friend_id IS NOT NULL THEN v_target.id ELSE NULL END,
    jsonb_build_object('reward', _reward, 'gift', _friend_id IS NOT NULL)
  );
  INSERT INTO public.activity_log (user_id, kind, detail)
  VALUES (
    _user_id,
    'shop',
    jsonb_build_object(
      'item', v_item.code,
      'price', v_price,
      'gift', CASE WHEN _friend_id IS NOT NULL THEN v_target.display_name ELSE NULL END
    )
  );

  RETURN jsonb_build_object(
    'ok', true,
    'name', v_item.name,
    'price', v_price,
    'gifted', CASE WHEN _friend_id IS NOT NULL THEN v_target.display_name ELSE NULL END
  );
END;
$$;
REVOKE ALL ON FUNCTION public.purchase_shop_item(uuid, text, integer, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.purchase_shop_item(uuid, text, integer, jsonb) TO service_role;

CREATE OR REPLACE FUNCTION public.send_world_chat(
  _user_id uuid,
  _message_id text,
  _message text,
  _created_at timestamptz
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_messages jsonb;
  v_new jsonb;
  v_profile public.profiles;
BEGIN
  IF btrim(COALESCE(_message, '')) = '' THEN
    RAISE EXCEPTION 'กรุณากรอกข้อความ';
  END IF;
  IF char_length(_message) > 200 THEN
    RAISE EXCEPTION 'ข้อความยาวเกิน 200 ตัวอักษร';
  END IF;

  SELECT * INTO v_profile
  FROM public.profiles
  WHERE id = _user_id
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'ไม่พบโปรไฟล์ผู้เล่น';
  END IF;

  SELECT value INTO v_messages
  FROM public.app_settings
  WHERE key = 'world_chat'
  FOR UPDATE;
  IF NOT FOUND OR jsonb_typeof(v_messages) <> 'array' THEN
    v_messages := '[]'::jsonb;
  END IF;

  v_new := jsonb_build_object(
    'id', _message_id,
    'userId', _user_id,
    'displayName', COALESCE(NULLIF(v_profile.display_name, ''), 'นักสะสม'),
    'avatarUrl', v_profile.avatar_url,
    'masterBadge', COALESCE(v_profile.master_badge, false),
    'firstFinisher', COALESCE(v_profile.first_finisher, false),
    'message', btrim(_message),
    'createdAt', _created_at
  );
  v_messages := COALESCE(v_messages, '[]'::jsonb) || v_new;
  IF jsonb_array_length(v_messages) > 100 THEN
    v_messages := (
      SELECT jsonb_agg(item ORDER BY ord)
      FROM jsonb_array_elements(v_messages) WITH ORDINALITY AS e(item, ord)
      WHERE ord > jsonb_array_length(v_messages) - 100
    );
  END IF;

  INSERT INTO public.app_settings (key, value, updated_at)
  VALUES ('world_chat', v_messages, _created_at)
  ON CONFLICT (key) DO UPDATE
  SET value = EXCLUDED.value,
      updated_at = EXCLUDED.updated_at;
  RETURN v_new;
END;
$$;
REVOKE ALL ON FUNCTION public.send_world_chat(uuid, text, text, timestamptz) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.send_world_chat(uuid, text, text, timestamptz) TO service_role;
