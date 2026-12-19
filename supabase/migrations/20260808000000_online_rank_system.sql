ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS app_theme text NOT NULL DEFAULT 'classic',
  ADD COLUMN IF NOT EXISTS diamonds integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS online_reward_at timestamptz,
  ADD COLUMN IF NOT EXISTS online_seconds integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS online_seconds_today integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS online_today_date date,
  ADD COLUMN IF NOT EXISTS online_last_heartbeat timestamptz,
  ADD COLUMN IF NOT EXISTS online_rewarded_stars integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS online_rewarded_ranks integer NOT NULL DEFAULT 0;

CREATE OR REPLACE FUNCTION public.heartbeat_online(_user_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _now timestamptz := now();
  _bkk_date date := (_now AT TIME ZONE 'Asia/Bangkok')::date;
  _today_date date;
  _last timestamptz;
  _seconds_today integer;
  _total integer;
  _elapsed integer := 0;
  _points integer;
  _earned_stars integer;
  _earned_ranks integer;
  _previous_stars integer;
  _previous_ranks integer;
  _rank integer;
  _diamond_reward integer;
  _lucky_reward integer;
BEGIN
  IF _user_id IS NULL OR (
    auth.uid() IS NOT NULL AND auth.uid() <> _user_id
  ) THEN
    RAISE EXCEPTION 'authentication required';
  END IF;

  SELECT online_last_heartbeat,
         online_seconds_today,
         online_today_date,
         online_seconds,
         online_rewarded_stars,
         online_rewarded_ranks
  INTO _last, _seconds_today, _today_date, _total, _previous_stars, _previous_ranks
  FROM public.profiles
  WHERE id = _user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'profile not found';
  END IF;

  IF _last IS NULL OR _now - _last > interval '75 seconds' THEN
    _seconds_today := CASE WHEN _today_date = _bkk_date THEN COALESCE(_seconds_today, 0) ELSE 0 END;
    _today_date := _bkk_date;
  ELSE
    _elapsed := LEAST(30, GREATEST(0, FLOOR(EXTRACT(EPOCH FROM (_now - _last)))::integer));
    _total := COALESCE(_total, 0) + _elapsed;
    _seconds_today := CASE
      WHEN _today_date = _bkk_date THEN COALESCE(_seconds_today, 0) + _elapsed
      ELSE _elapsed
    END;
    _today_date := _bkk_date;
  END IF;

  UPDATE public.profiles
  SET online_seconds = COALESCE(_total, 0),
      online_seconds_today = COALESCE(_seconds_today, 0),
      online_today_date = _today_date,
      online_last_heartbeat = _now
  WHERE id = _user_id;

  _points := LEAST(3000, COALESCE(_total, 0) / 60);
  _rank := LEAST(10, GREATEST(1, (_points / 300) + 1));

  SELECT COUNT(*)::integer INTO _earned_stars
  FROM generate_series(100, LEAST(3000, _points), 100);
  SELECT COUNT(*)::integer INTO _earned_ranks
  FROM generate_series(300, LEAST(3000, _points), 300);

  _diamond_reward := GREATEST(0, _earned_stars - COALESCE(_previous_stars, 0)) * 100;
  _lucky_reward := GREATEST(0, _earned_ranks - COALESCE(_previous_ranks, 0));

  UPDATE public.profiles
  SET diamonds = diamonds + _diamond_reward,
      lucky_tickets = lucky_tickets + _lucky_reward,
      online_rewarded_stars = _earned_stars,
      online_rewarded_ranks = _earned_ranks
  WHERE id = _user_id;

  SELECT online_seconds, online_seconds_today
  INTO _total, _seconds_today
  FROM public.profiles
  WHERE id = _user_id;

  _points := LEAST(3000, COALESCE(_total, 0) / 60);
  _rank := LEAST(10, GREATEST(1, (_points / 300) + 1));

  RETURN jsonb_build_object(
    'points', _points,
    'rank', _rank,
    'online_seconds', COALESCE(_total, 0),
    'online_seconds_today', COALESCE(_seconds_today, 0),
    'diamond_reward', COALESCE(_diamond_reward, 0),
    'lucky_reward', COALESCE(_lucky_reward, 0)
  );
END;
$$;

REVOKE ALL ON FUNCTION public.heartbeat_online(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.heartbeat_online(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.heartbeat_online(uuid) TO service_role;
