alter table public.rs5_profiles add column if not exists avatar_path text;
insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types) values ('rs36-avatars','rs36-avatars',false,1572864,array['image/jpeg','image/png','image/webp']) on conflict (id) do nothing;
CREATE OR REPLACE FUNCTION public.rs_rewards_activity()
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
 with bounds as (select date_trunc('day',now() at time zone 'America/Havana') at time zone 'America/Havana' as day_start,date_trunc('week',now() at time zone 'America/Havana')::date as week_date),
 eligible as (select o.* from public.rs5_orders o join public.rs5_offers f on f.id=o.offer_id where o.status='completed' and o.payment_status='paid' and f.delivery_kind='topup'),
 recent_all as (select e.game_name as game,e.offer_name as offer,e.status,e.created_at as "createdAt",coalesce(nullif(g.icon_url,''),g.image_url,'') as "imageUrl",public.rs_public_customer_alias(p.full_name) as customer from eligible e cross join bounds b left join public.rs5_games g on g.id=e.game_id left join public.rs5_profiles p on p.user_id=e.user_id where e.created_at>=b.day_start union all select 'Dream League Soccer',d.offer_name,d.status,d.updated_at,coalesce(nullif(g.icon_url,''),g.image_url,''),public.rs_public_customer_alias(p.full_name) from public.rs22_dls_requests d cross join bounds b left join public.rs5_games g on g.id='dreamleaguesoccer' left join public.rs5_profiles p on p.user_id=d.user_id where d.status='completed' and d.updated_at>=b.day_start), recent as (select * from recent_all order by "createdAt" desc limit 3),
 ranked as (select row_number() over(order by t.spent_cup desc,t.first_order,t.user_id) as rank,public.rs_public_customer_alias(p.full_name) as customer,p.avatar_path as "avatarPath",t.spent_cup as "spentCup" from bounds b cross join lateral public.rs_rewards_spending_rank(b.week_date) t left join public.rs5_profiles p on p.user_id=t.user_id order by t.spent_cup desc,t.first_order,t.user_id limit 10)
 select jsonb_build_object('totalToday',(select count(*) from recent_all),'topups',coalesce((select jsonb_agg(to_jsonb(r) order by r."createdAt" desc) from recent r),'[]'::jsonb),'ranking',coalesce((select jsonb_agg(to_jsonb(r) order by r.rank) from ranked r),'[]'::jsonb),'weekStart',(select week_date::timestamp at time zone 'America/Havana' from bounds),'weekEnd',(select (week_date+7)::timestamp at time zone 'America/Havana' from bounds));
$function$
