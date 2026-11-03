-- UPDATE 8.0 — โควตาสุ่มรายวัน + การันตีการ์ด Dimension Breaker
create table public.royale_quota (
  user_id uuid primary key,
  quota_date date not null,
  pulls_today integer not null default 0,
  pity_count integer not null default 0,
  updated_at timestamptz not null default now()
);

comment on table public.royale_quota is 'โควตาสุ่ม Lucky Royale รายวัน (quota_date = วันที่แบบ Asia/Bangkok) และตัวนับสะสมเพื่อการันตีการ์ด DB';

grant select, insert, update, delete on public.royale_quota to authenticated;
grant all on public.royale_quota to service_role;

alter table public.royale_quota enable row level security;

create policy "Owners can view their royale quota"
  on public.royale_quota
  for select
  to authenticated
  using (auth.uid() = user_id);

-- ตรวจและบันทึกโควตา + ตัวนับการันตีแบบอะตอมมิก (กันส่งคำขอพร้อมกันหลายครั้ง)
create or replace function public.royale_reserve(_user_id uuid, _today date)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  cfg jsonb;
  v_limit int;
  v_threshold int;
  v_pity_enabled bool;
  r public.royale_quota;
  v_used int;
  v_pity int;
  v_awards int := 0;
begin
  select value into cfg from public.app_settings where key = 'lucky_royale';
  v_limit := greatest(coalesce((cfg->>'daily_limit')::int, 50), 1);
  v_threshold := greatest(coalesce((cfg->>'pity_threshold')::int, 30), 1);
  v_pity_enabled := coalesce((cfg->>'pity_enabled')::bool, true);

  insert into public.royale_quota (user_id, quota_date, pulls_today, pity_count)
  values (_user_id, _today, 0, 0)
  on conflict (user_id) do update set quota_date = public.royale_quota.quota_date;

  select * into r from public.royale_quota where user_id = _user_id for update;

  -- รีเซ็ตโควตารายวัน (ไม่แตะตัวนับการันตี)
  if r.quota_date is distinct from _today then
    update public.royale_quota
      set quota_date = _today, pulls_today = 0
      where user_id = _user_id;
    r.pulls_today := 0;
    r.quota_date := _today;
  end if;

  if r.pulls_today >= v_limit then
    return jsonb_build_object(
      'ok', false,
      'used', r.pulls_today,
      'limit', v_limit,
      'remaining', 0,
      'pity_count', r.pity_count,
      'pity_threshold', v_threshold
    );
  end if;

  v_used := r.pulls_today + 1;
  v_pity := r.pity_count;
  if v_pity_enabled then
    v_pity := v_pity + 1;
    if v_pity >= v_threshold then
      v_awards := 1;
      v_pity := v_pity - v_threshold;
    end if;
  end if;

  update public.royale_quota
    set pulls_today = v_used, pity_count = v_pity, updated_at = now()
    where user_id = _user_id;

  return jsonb_build_object(
    'ok', true,
    'used', v_used,
    'limit', v_limit,
    'remaining', greatest(v_limit - v_used, 0),
    'pity_count', v_pity,
    'pity_threshold', v_threshold,
    'pity_awards', v_awards
  );
end $$;

-- คืนโควตา/ตัวนับ เมื่อการสุ่มล้มเหลว (ไม่นับเป็นครั้งที่สำเร็จ)
create or replace function public.royale_release(_user_id uuid, _today date)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.royale_quota
    set pulls_today = greatest(pulls_today - 1, 0),
        pity_count = greatest(pity_count - 1, 0),
        updated_at = now()
    where user_id = _user_id and quota_date = _today;
end $$;

grant execute on function public.royale_reserve(uuid, date) to service_role;
grant execute on function public.royale_release(uuid, date) to service_role;