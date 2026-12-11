CREATE OR REPLACE FUNCTION public.rs40_work_alerts(p_user uuid, p_owner boolean DEFAULT false)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SET search_path TO ''
AS $function$
declare result jsonb;pending jsonb;own boolean;cutoff timestamptz;base bigint;caps jsonb;
begin
 select p_owner and exists(select 1 from public.rs40_staff_members where user_id=p_user and owner_user_id=p_user and active) into own;
 if not exists(select 1 from public.rs40_staff_members where user_id=p_user and active) then return jsonb_build_object('error','not_staff');end if;
 select permissions into caps from public.rs40_staff_members where user_id=p_user;
 select starts_at,baseline_event_id into cutoff,base from public.rs40_alert_policy where id;
 if own then
 pending:=jsonb_build_object(
 'orders',(select count(*) from public.rs5_orders o where (o.status in ('pending','uploading','processing','partially_completed') or (o.payment_status='paid' and o.status in ('failed','rejected'))) and (o.created_at>=cutoff or exists(select 1 from public.rs40_work_events e where e.order_id=o.id and e.category='orders' and e.id>base))),
 'dls',(select count(*) from public.rs22_dls_requests where created_at>=cutoff and status not in ('completed','cancelled','rejected','failed')),
 'tickets',(select count(*) from public.rs15_tickets where created_at>=cutoff and status not in ('closed','resolved')),
 'support',(select count(*) from public.rs32_support_messages where created_at>=cutoff and sender='customer' and read_at is null),
 'deposits',(select count(*) from public.rs11_wallet_deposits where created_at>=cutoff and status not in ('completed','confirmed','rejected','cancelled','expired'))+(select count(*) from public.rs12_reseller_wallet_deposits where created_at>=cutoff and status not in ('completed','rejected','cancelled','expired')),
 'devices',0,'methods',0);
 else
 pending:=jsonb_build_object('orders',(select count(*) from public.rs5_orders o left join public.rs40_payment_assignments a on a.order_id=o.id where (caps->>'orders'='true' or a.worker_user_id=p_user) and (o.status in ('pending','uploading','processing','partially_completed') or (o.payment_status='paid' and o.status in ('failed','rejected'))) and (a.created_at>=cutoff or exists(select 1 from public.rs40_work_events e where e.order_id=o.id and e.category='orders' and e.id>base))), 'support',case when caps->>'support'='true' then (select count(*) from public.rs32_support_messages where created_at>=cutoff and sender='customer' and read_at is null) else 0 end,'tickets',case when caps->>'tickets'='true' then (select count(*) from public.rs15_tickets where created_at>=cutoff and status='open') else 0 end,'devices',0,'methods',0);
 end if;
 with accessible as (
 select e.* from public.rs40_work_events e where e.id>base and
 (own or e.audience='staff' or e.audience='assigned' and e.worker_user_id=p_user or caps->>'orders'='true' and e.category='orders' or caps->>'support'='true' and e.category='support' or caps->>'tickets'='true' and e.category='tickets')
 and e.actor_user_id is distinct from p_user
 ),unread as (
 select e.category,count(*) as n from accessible e left join public.rs40_work_reads r on r.user_id=p_user and r.category=e.category where e.id>greatest(coalesce(r.last_event_id,0),base) group by e.category
 ),latest as (select * from accessible order by id desc limit 15)
 select jsonb_build_object('maxId',greatest(base,coalesce((select max(id) from accessible),0)),
 'unread',coalesce((select jsonb_object_agg(category,n) from unread),'{}'::jsonb),
 'events',coalesce((select jsonb_agg(jsonb_build_object('id',id,'category',category,'title',title,'createdAt',created_at) order by id desc) from latest),'[]'::jsonb))
 into result;
 return result||jsonb_build_object('pending',pending,'isOwner',own,'startsAt',cutoff,'baselineId',base);
end $function$;

revoke all on function public.rs40_work_alerts(uuid,boolean) from public,anon,authenticated;
grant execute on function public.rs40_work_alerts(uuid,boolean) to service_role;
