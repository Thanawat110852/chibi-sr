CREATE OR REPLACE FUNCTION public.premium_gacha_claim(
  _user_id uuid,
  _cost integer,
  _reward_type text,
  _amount integer,
  _rarity text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_profile public.profiles;
  v_card public.cards;
  v_copies integer;
  v_first_finder uuid;
  v_balance integer;
BEGIN
  IF _cost IS NULL OR _cost < 1 OR _cost > 1000 THEN
    RAISE EXCEPTION 'ราคาสุ่มไม่ถูกต้อง';
  END IF;
  IF _amount IS NULL OR _amount < 1 OR _amount > 100000 THEN
    RAISE EXCEPTION 'จำนวนรางวัลไม่ถูกต้อง';
  END IF;
  IF _reward_type NOT IN ('diamonds', 'points', 'fragments', 'jigsaw', 'opens', 'msr_tickets', 'card') THEN
    RAISE EXCEPTION 'ประเภทรางวัลไม่ถูกต้อง';
  END IF;
  IF _reward_type = 'card' AND COALESCE(_rarity, '') NOT IN ('SSR', 'UR', 'LSR', 'MSR', 'TSR', 'OSR') THEN
    RAISE EXCEPTION 'ระดับการ์ดไม่ถูกต้อง';
  END IF;

  SELECT * INTO v_profile FROM public.profiles WHERE id = _user_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'ไม่พบโปรไฟล์ผู้เล่น';
  END IF;
  IF v_profile.diamonds < _cost THEN
    RAISE EXCEPTION 'เพชรไม่เพียงพอ';
  END IF;

  IF _reward_type = 'card' THEN
    SELECT * INTO v_card
    FROM public.cards
    WHERE active = true AND rarity = _rarity::public.rarity
    ORDER BY random()
    LIMIT 1;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'ยังไม่มีการ์ดระดับนี้ให้สุ่ม';
    END IF;
  END IF;

  UPDATE public.profiles
  SET diamonds = diamonds - _cost + CASE WHEN _reward_type = 'diamonds' THEN _amount ELSE 0 END,
      sr_points = sr_points + CASE WHEN _reward_type = 'points' THEN _amount ELSE 0 END,
      fragments = fragments + CASE WHEN _reward_type = 'fragments' THEN _amount ELSE 0 END,
      jigsaw = jigsaw + CASE WHEN _reward_type = 'jigsaw' THEN _amount ELSE 0 END,
      bonus_opens = bonus_opens + CASE WHEN _reward_type = 'opens' THEN _amount ELSE 0 END,
      msr_tickets = msr_tickets + CASE WHEN _reward_type = 'msr_tickets' THEN _amount ELSE 0 END
  WHERE id = _user_id
  RETURNING diamonds INTO v_balance;

  IF _reward_type = 'card' THEN
    INSERT INTO public.user_cards (user_id, card_id)
    VALUES (_user_id, v_card.id)
    ON CONFLICT (user_id, card_id)
    DO UPDATE SET copies = public.user_cards.copies + 1
    RETURNING copies INTO v_copies;

    IF v_copies = 1 THEN
      UPDATE public.cards
      SET first_finder = _user_id, first_found_at = now()
      WHERE id = v_card.id AND first_finder IS NULL
      RETURNING first_finder INTO v_first_finder;

      IF FOUND AND v_card.rarity::text IN ('LSR', 'MSR', 'TSR', 'OSR') THEN
        INSERT INTO public.discoveries (card_id, user_id, display_name, rarity, card_name)
        VALUES (v_card.id, _user_id, v_profile.display_name, v_card.rarity, v_card.name);
      END IF;
    END IF;
  END IF;

  RETURN jsonb_build_object(
    'ok', true,
    'diamonds', v_balance,
    'reward_type', _reward_type,
    'amount', _amount,
    'card', CASE WHEN _reward_type = 'card' THEN jsonb_build_object(
      'id', v_card.id,
      'card_no', v_card.card_no,
      'name', v_card.name,
      'rarity', v_card.rarity,
      'image_url', v_card.image_url,
      'copies', v_copies
    ) ELSE NULL END
  );
END;
$$;