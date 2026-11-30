create table if not exists public.rs28_assistant_quota (
  user_id uuid not null,
  usage_day date not null,
  calls integer not null default 0,
  primary key (user_id, usage_day)
);
alter table public.rs28_assistant_quota enable row level security;
revoke all on public.rs28_assistant_quota from anon, authenticated;

create or replace function public.rs28_take_assistant_quota(p_user_id uuid, p_max integer default 20)
returns boolean language plpgsql security invoker set search_path = public as $$
declare n integer;
begin
  if p_user_id is null or p_max < 1 or p_max > 50 then return false; end if;
  insert into public.rs28_assistant_quota(user_id,usage_day,calls)
  values(p_user_id,(now() at time zone 'America/Havana')::date,1)
  on conflict(user_id,usage_day) do update set calls=rs28_assistant_quota.calls+1
  where rs28_assistant_quota.calls < p_max
  returning calls into n;
  return n is not null;
end; $$;
revoke all on function public.rs28_take_assistant_quota(uuid,integer) from public, anon, authenticated;
grant execute on function public.rs28_take_assistant_quota(uuid,integer) to service_role;
