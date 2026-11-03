-- หัก/คืน SR Point แบบอะตอมมิกสำหรับ Lucky Royale (กันส่งคำขอพร้อมกัน)
create or replace function public.royale_spend(_user_id uuid, _price integer)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_left integer;
begin
  update public.profiles
    set sr_points = sr_points - _price
    where id = _user_id and sr_points >= _price
    returning sr_points into v_left;
  if v_left is null then
    return null;
  end if;
  return v_left;
end $$;

create or replace function public.royale_refund(_user_id uuid, _amount integer)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.profiles set sr_points = sr_points + _amount where id = _user_id;
end $$;

grant execute on function public.royale_spend(uuid, integer) to service_role;
grant execute on function public.royale_refund(uuid, integer) to service_role;