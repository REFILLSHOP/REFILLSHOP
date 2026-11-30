-- Recuento mínimo de visitas. No se almacenan IP, agente, ID de cuenta ni datos de pago.
create table if not exists public.rs29_public_traffic (
 visit_day date not null,
 session_id uuid not null,
 page text not null check (page in ('inicio','recargas','detalle','gift','revendedores')),
 created_at timestamptz not null default now(),
 primary key (visit_day, session_id, page)
);
create index if not exists rs29_public_traffic_day_idx on public.rs29_public_traffic (visit_day desc);
alter table public.rs29_public_traffic enable row level security;
revoke all on public.rs29_public_traffic from public, anon, authenticated;
grant select, insert on public.rs29_public_traffic to service_role;
create or replace function public.rs29_traffic_report()
returns jsonb language sql stable security invoker set search_path = public
as $$
 select jsonb_build_object(
  'todayVisitors',(select count(distinct session_id) from public.rs29_public_traffic where visit_day=(now() at time zone 'America/Havana')::date),
  'todayViews',(select count(*) from public.rs29_public_traffic where visit_day=(now() at time zone 'America/Havana')::date),
  'weekVisitors',(select count(distinct session_id) from public.rs29_public_traffic where visit_day >= (now() at time zone 'America/Havana')::date-6),
  'daily',coalesce((select jsonb_agg(jsonb_build_object('day',visit_day,'visitors',visitors,'views',views) order by visit_day) from (
   select visit_day,count(distinct session_id) visitors,count(*) views from public.rs29_public_traffic
   where visit_day >= (now() at time zone 'America/Havana')::date-13 group by visit_day
  ) d),'[]'::jsonb)
 );
$$;
revoke all on function public.rs29_traffic_report() from public, anon, authenticated;
grant execute on function public.rs29_traffic_report() to service_role;
