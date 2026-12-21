alter table public.rs5_orders
 add column if not exists customer_is_guest boolean not null default false;

alter table public.rs22_dls_requests
 add column if not exists customer_is_guest boolean not null default false;

update public.rs5_orders o
 set customer_is_guest=true
 where o.customer_is_guest is not true
  and (
   not exists(select 1 from public.rs5_profiles p where p.user_id=o.user_id)
   or exists(select 1 from auth.users u where u.id=o.user_id and u.is_anonymous is true)
  );

update public.rs22_dls_requests d
 set customer_is_guest=true
 where d.customer_is_guest is not true
  and (
   not exists(select 1 from public.rs5_profiles p where p.user_id=d.user_id)
   or exists(select 1 from auth.users u where u.id=d.user_id and u.is_anonymous is true)
  );

create or replace function public.rs_rewards_spending_rank(p_week date)
returns table(user_id uuid, spent_cup numeric, first_order timestamptz)
language sql
stable
set search_path to ''
as $function$
 with rates as (
  select buy_sm_per_usdt,cup_per_sm from public.rs5_settings where id=1
 ),
 totals as (
  select o.user_id,
   round(sum(case o.currency
    when 'CUP' then o.amount
    when 'SM' then o.amount*r.cup_per_sm
    when 'USDT' then o.amount*r.buy_sm_per_usdt*r.cup_per_sm
   end),2) as spent_cup,
   min(o.created_at) as first_order
  from public.rs5_orders o
  join public.rs5_offers f on f.id=o.offer_id
  join public.rs5_profiles p on p.user_id=o.user_id
  cross join rates r
  where o.status='completed'
   and o.payment_status='paid'
   and f.delivery_kind='topup'
   and o.customer_is_guest is not true
   and o.currency in ('CUP','SM','USDT')
   and o.created_at>=p_week::timestamp at time zone 'America/Havana'
   and o.created_at<(p_week+7)::timestamp at time zone 'America/Havana'
  group by o.user_id
 )
 select t.user_id,t.spent_cup,t.first_order
 from totals t
 where t.spent_cup>0
 order by t.spent_cup desc,t.first_order,t.user_id;
$function$;

create or replace function public.rs_rewards_activity()
returns jsonb
language sql
stable
set search_path to ''
as $function$
 with bounds as (
  select
   date_trunc('day',now() at time zone 'America/Havana') at time zone 'America/Havana' as day_start,
   date_trunc('week',now() at time zone 'America/Havana')::date as week_date
 ),
 eligible as (
  select o.*
  from public.rs5_orders o
  join public.rs5_offers f on f.id=o.offer_id
  where o.status='completed'
   and o.payment_status='paid'
   and f.delivery_kind='topup'
 ),
 recent_all as (
  select
   e.game_name as game,
   e.offer_name as offer,
   e.status,
   e.created_at as "createdAt",
   coalesce(nullif(g.icon_url,''),g.image_url,'') as "imageUrl",
   case when e.customer_is_guest is true or p.user_id is null then 'Cliente sin registro'
        else public.rs_public_customer_alias(p.full_name) end as customer
  from eligible e
  cross join bounds b
  left join public.rs5_games g on g.id=e.game_id
  left join public.rs5_profiles p on p.user_id=e.user_id
  where e.created_at>=b.day_start

  union all

  select
   'Dream League Soccer',
   d.offer_name,
   d.status,
   d.updated_at,
   coalesce(nullif(g.icon_url,''),g.image_url,''),
   case when d.customer_is_guest is true or p.user_id is null then 'Cliente sin registro'
        else public.rs_public_customer_alias(p.full_name) end
  from public.rs22_dls_requests d
  cross join bounds b
  left join public.rs5_games g on g.id='dreamleaguesoccer'
  left join public.rs5_profiles p on p.user_id=d.user_id
  where d.status='completed'
   and d.updated_at>=b.day_start
 ),
 ranked as (
  select
   row_number() over(order by t.spent_cup desc,t.first_order,t.user_id) as rank,
   public.rs_public_customer_alias(p.full_name) as customer,
   p.avatar_path as "avatarPath",
   t.spent_cup as "spentCup"
  from bounds b
  cross join lateral public.rs_rewards_spending_rank(b.week_date) t
  join public.rs5_profiles p on p.user_id=t.user_id
  order by t.spent_cup desc,t.first_order,t.user_id
  limit 10
 )
 select jsonb_build_object(
  'totalToday',(select count(*) from recent_all),
  'topups',coalesce((select jsonb_agg(to_jsonb(r) order by r."createdAt" desc) from recent_all r),'[]'::jsonb),
  'ranking',coalesce((select jsonb_agg(to_jsonb(r) order by r.rank) from ranked r),'[]'::jsonb),
  'weekStart',(select week_date::timestamp at time zone 'America/Havana' from bounds),
  'weekEnd',(select (week_date+7)::timestamp at time zone 'America/Havana' from bounds)
 );
$function$;
