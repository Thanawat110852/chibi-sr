ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS summoning_emblems integer NOT NULL DEFAULT 1;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'profiles_summoning_emblems_nonnegative'
      AND conrelid = 'public.profiles'::regclass
  ) THEN
    ALTER TABLE public.profiles
      ADD CONSTRAINT profiles_summoning_emblems_nonnegative
      CHECK (summoning_emblems >= 0);
  END IF;
END;
$$;

CREATE TABLE IF NOT EXISTS public.summoning_emblem_daily_purchases (
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  purchase_date date NOT NULL,
  purchase_count integer NOT NULL DEFAULT 0 CHECK (purchase_count >= 0),
  PRIMARY KEY (user_id, purchase_date)
);

ALTER TABLE public.summoning_emblem_daily_purchases ENABLE ROW LEVEL SECURITY;
GRANT ALL ON public.summoning_emblem_daily_purchases TO service_role;

CREATE TABLE IF NOT EXISTS public.summoning_emblem_choices (
  user_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  card_ids uuid[] NOT NULL CHECK (cardinality(card_ids) = 3),
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.summoning_emblem_choices ENABLE ROW LEVEL SECURITY;
GRANT ALL ON public.summoning_emblem_choices TO service_role;

CREATE OR REPLACE FUNCTION public.purchase_summoning_emblem(_user_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_points integer;
  v_emblems integer;
  v_purchase_count integer;
  v_purchase_date date := (now() AT TIME ZONE 'Asia/Bangkok')::date;
BEGIN
  SELECT sr_points, summoning_emblems
  INTO v_points, v_emblems
  FROM public.profiles
  WHERE id = _user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'ไม่พบโปรไฟล์ผู้เล่น';
  END IF;
  IF v_points < 500 THEN
    RAISE EXCEPTION 'SR Point ไม่เพียงพอ (ต้องการ 500 แต้ม)';
  END IF;

  INSERT INTO public.summoning_emblem_daily_purchases (user_id, purchase_date, purchase_count)
  VALUES (_user_id, v_purchase_date, 1)
  ON CONFLICT (user_id, purchase_date)
  DO UPDATE SET purchase_count = public.summoning_emblem_daily_purchases.purchase_count + 1
  WHERE public.summoning_emblem_daily_purchases.purchase_count < 10
  RETURNING purchase_count INTO v_purchase_count;

  IF v_purchase_count IS NULL THEN
    RAISE EXCEPTION 'ซื้อตราอัญเชิญครบ 10 ครั้งแล้วในวันนี้';
  END IF;

  UPDATE public.profiles
  SET sr_points = sr_points - 500,
      summoning_emblems = summoning_emblems + 1
  WHERE id = _user_id
  RETURNING summoning_emblems INTO v_emblems;

  INSERT INTO public.activity_log (user_id, kind, detail)
  VALUES (_user_id, 'buy_emblem', jsonb_build_object('price', 500));

  RETURN jsonb_build_object(
    'ok', true,
    'remainingPoints', v_points - 500,
    'emblems', v_emblems,
    'purchasesToday', v_purchase_count
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.get_summoning_emblem_choices(_user_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_card_ids uuid[];
  v_cards jsonb;
BEGIN
  SELECT card_ids
  INTO v_card_ids
  FROM public.summoning_emblem_choices
  WHERE user_id = _user_id;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('choices', NULL);
  END IF;

  SELECT jsonb_agg(
    jsonb_build_object(
      'id', c.id,
      'card_no', c.card_no,
      'name', c.name,
      'rarity', c.rarity,
      'image_url', c.image_url
    )
    ORDER BY selected.ordinality
  )
  INTO v_cards
  FROM unnest(v_card_ids) WITH ORDINALITY AS selected(card_id, ordinality)
  JOIN public.cards AS c ON c.id = selected.card_id;

  RETURN jsonb_build_object('choices', COALESCE(v_cards, '[]'::jsonb));
END;
$$;

CREATE OR REPLACE FUNCTION public.roll_summoning_emblem(_user_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_emblems integer;
  v_card_ids uuid[];
  v_cards jsonb;
BEGIN
  SELECT summoning_emblems
  INTO v_emblems
  FROM public.profiles
  WHERE id = _user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'ไม่พบโปรไฟล์ผู้เล่น';
  END IF;

  SELECT card_ids
  INTO v_card_ids
  FROM public.summoning_emblem_choices
  WHERE user_id = _user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    IF v_emblems <= 0 THEN
      RAISE EXCEPTION 'คุณไม่มีตราอัญเชิญ กรุณาไปซื้อที่ร้านค้า';
    END IF;

    SELECT array_agg(cards.id)
    INTO v_card_ids
    FROM (
      SELECT id
      FROM public.cards
      WHERE active = true AND rarity::text <> 'SSR'
      ORDER BY random()
      LIMIT 3
    ) AS cards;

    IF COALESCE(cardinality(v_card_ids), 0) <> 3 THEN
      RAISE EXCEPTION 'การ์ดที่ใช้กับตราอัญเชิญมีไม่เพียงพอ';
    END IF;

    UPDATE public.profiles
    SET summoning_emblems = summoning_emblems - 1
    WHERE id = _user_id
    RETURNING summoning_emblems INTO v_emblems;

    INSERT INTO public.summoning_emblem_choices (user_id, card_ids)
    VALUES (_user_id, v_card_ids);
  END IF;

  SELECT jsonb_agg(
    jsonb_build_object(
      'id', c.id,
      'card_no', c.card_no,
      'name', c.name,
      'rarity', c.rarity,
      'image_url', c.image_url
    )
    ORDER BY selected.ordinality
  )
  INTO v_cards
  FROM unnest(v_card_ids) WITH ORDINALITY AS selected(card_id, ordinality)
  JOIN public.cards AS c ON c.id = selected.card_id;

  RETURN jsonb_build_object('choices', COALESCE(v_cards, '[]'::jsonb), 'remaining', v_emblems);
END;
$$;

CREATE OR REPLACE FUNCTION public.claim_summoning_emblem(_user_id uuid, _card_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_card_ids uuid[];
  v_card public.cards;
  v_display_name text;
  v_copies integer;
  v_is_new boolean;
  v_points_gained integer := 0;
  v_fragments_gained integer := 0;
  v_first_finder uuid;
BEGIN
  PERFORM 1
  FROM public.profiles
  WHERE id = _user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'ไม่พบโปรไฟล์ผู้เล่น';
  END IF;

  SELECT card_ids
  INTO v_card_ids
  FROM public.summoning_emblem_choices
  WHERE user_id = _user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'ไม่มีชุดการ์ดอัญเชิญที่รอเลือก';
  END IF;
  IF _card_id IS NULL OR NOT (_card_id = ANY(v_card_ids)) THEN
    RAISE EXCEPTION 'การ์ดที่เลือกไม่อยู่ในชุดอัญเชิญนี้';
  END IF;

  SELECT *
  INTO v_card
  FROM public.cards
  WHERE id = _card_id
    AND active = true
    AND rarity::text <> 'SSR';

  IF NOT FOUND THEN
    RAISE EXCEPTION 'การ์ดไม่ถูกต้อง หรือเป็น SSR Limited';
  END IF;

  INSERT INTO public.user_cards (user_id, card_id)
  VALUES (_user_id, v_card.id)
  ON CONFLICT (user_id, card_id)
  DO UPDATE SET copies = public.user_cards.copies + 1
  RETURNING copies INTO v_copies;

  v_is_new := v_copies = 1;
  IF v_is_new THEN
    v_points_gained := v_card.points;
    UPDATE public.cards
    SET first_finder = _user_id,
        first_found_at = now()
    WHERE id = v_card.id
      AND first_finder IS NULL
    RETURNING first_finder INTO v_first_finder;

    IF FOUND AND v_card.rarity::text IN ('LSR', 'MSR', 'TSR', 'OSR') THEN
      SELECT display_name INTO v_display_name
      FROM public.profiles
      WHERE id = _user_id;

      INSERT INTO public.discoveries (card_id, user_id, display_name, rarity, card_name)
      VALUES (v_card.id, _user_id, v_display_name, v_card.rarity, v_card.name);
    END IF;
  ELSE
    SELECT COALESCE(fragment_value, 1)
    INTO v_fragments_gained
    FROM public.drop_rates
    WHERE rarity = v_card.rarity;
    v_fragments_gained := COALESCE(v_fragments_gained, 1);
  END IF;

  UPDATE public.profiles
  SET sr_points = sr_points + v_points_gained,
      fragments = fragments + v_fragments_gained
  WHERE id = _user_id;

  DELETE FROM public.summoning_emblem_choices
  WHERE user_id = _user_id;

  INSERT INTO public.activity_log (user_id, kind, detail)
  VALUES (
    _user_id,
    'emblem_claim',
    jsonb_build_object(
      'card_id', v_card.id,
      'name', v_card.name,
      'rarity', v_card.rarity,
      'isNew', v_is_new
    )
  );

  RETURN jsonb_build_object(
    'ok', true,
    'card', jsonb_build_object(
      'id', v_card.id,
      'card_no', v_card.card_no,
      'name', v_card.name,
      'rarity', v_card.rarity,
      'image_url', v_card.image_url
    ),
    'isNew', v_is_new,
    'pointsGained', v_points_gained,
    'fragmentsGained', v_fragments_gained
  );
END;
$$;

REVOKE ALL ON FUNCTION public.purchase_summoning_emblem(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.get_summoning_emblem_choices(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.roll_summoning_emblem(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.claim_summoning_emblem(uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.purchase_summoning_emblem(uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.get_summoning_emblem_choices(uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.roll_summoning_emblem(uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.claim_summoning_emblem(uuid, uuid) TO service_role;
