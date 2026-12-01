-- A short-lived heartbeat for approximate active sessions. No IP or account identity.
alter table public.rs29_public_traffic add column if not exists last_seen_at timestamptz not null default now();
create index if not exists rs29_traffic_presence_idx on public.rs29_public_traffic(last_seen_at desc);
create or replace function public.rs29_traffic_report()
returns jsonb language sql stable security invoker set search_path = public
as $$
 select jsonb_build_object(
  'activeVisitors',(select count(distinct session_id) from public.rs29_public_traffic where last_seen_at >= now()-interval '3 minutes'),
  'todayVisitors',(select count(distinct session_id) from public.rs29_public_traffic where visit_day=(now() at time zone 'America/Havana')::date),
  'todayViews',(select count(*) from public.rs29_public_traffic where visit_day=(now() at time zone 'America/Havana')::date),
  'registeredToday',(select count(*) from public.rs5_profiles where created_at >= date_trunc('day',now() at time zone 'America/Havana') at time zone 'America/Havana' and created_at < (date_trunc('day',now() at time zone 'America/Havana')+interval '1 day') at time zone 'America/Havana'),
  'weekVisitors',(select count(distinct session_id) from public.rs29_public_traffic where visit_day >= (now() at time zone 'America/Havana')::date-6),
  'daily',coalesce((select jsonb_agg(jsonb_build_object('day',visit_day,'visitors',visitors,'views',views) order by visit_day) from (
   select visit_day,count(distinct session_id) visitors,count(*) views from public.rs29_public_traffic
   where visit_day >= (now() at time zone 'America/Havana')::date-13 group by visit_day
  ) d),'[]'::jsonb),
  'hourly',coalesce((select jsonb_agg(jsonb_build_object('hour',bucket_hour,'visitors',visitors) order by bucket_hour) from (
   select extract(hour from created_at at time zone 'America/Havana')::int bucket_hour,count(distinct session_id) visitors
   from public.rs29_public_traffic where visit_day=(now() at time zone 'America/Havana')::date group by 1
  ) h),'[]'::jsonb)
 );
$$;
