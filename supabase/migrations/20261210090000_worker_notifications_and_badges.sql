
begin;
create table if not exists public.rs40_work_events(
 id bigint generated always as identity primary key,
 category text not null, title text not null,
 order_id uuid, worker_user_id uuid, actor_user_id uuid,
 audience text not null default 'owner' check(audience in ('owner','assigned','staff')),
 created_at timestamptz not null default now()
);
create index if not exists rs40_work_events_worker_idx on public.rs40_work_events(worker_user_id,id desc);
create index if not exists rs40_work_events_category_idx on public.rs40_work_events(category,id desc);
create table if not exists public.rs40_work_reads(
 user_id uuid not null references auth.users(id) on delete cascade,
 category text not null, last_event_id bigint not null default 0,
 primary key(user_id,category)
);
alter table public.rs40_work_events enable row level security;
alter table public.rs40_work_reads enable row level security;
revoke all on public.rs40_work_events,public.rs40_work_reads from public,anon,authenticated;
grant select,insert on public.rs40_work_events to service_role;
grant usage,select on sequence public.rs40_work_events_id_seq to service_role;
grant select,insert,update on public.rs40_work_reads to service_role;
create or replace function public.rs40_record_work_event() returns trigger language plpgsql security invoker set search_path='' as $$
declare n jsonb:=to_jsonb(new);o jsonb;cat text;heading text;worker uuid;oid uuid;actor uuid;aud text:='owner';
begin
 if TG_OP='UPDATE' then
  o:=to_jsonb(old);
  if (n->>'status') is not distinct from (o->>'status') and (n->>'payment_status') is not distinct from (o->>'payment_status') then return new;end if;
 end if;
 case TG_TABLE_NAME
 when 'rs5_orders' then cat:='orders';heading:='Pedido actualizado';oid:=(n->>'id')::uuid;aud:='assigned';
 when 'rs40_payment_assignments' then cat:='orders';heading:='Nuevo pedido asignado';oid:=(n->>'order_id')::uuid;worker:=(n->>'worker_user_id')::uuid;aud:='assigned';
 when 'refills_pay_pilot_events','refills_pay_cup_events' then cat:='messages';heading:='Nueva transferencia o SMS recibido';aud:='staff';
 when 'rs40_worker_notes' then cat:='notes';heading:=case when n->>'kind'='attention' then 'Nueva incidencia del equipo' else 'Nueva nota de seguimiento' end;oid:=(n->>'order_id')::uuid;actor:=(n->>'author_user_id')::uuid;aud:='assigned';
 when 'rs32_support_messages' then if n->>'sender'<>'customer' then return new;end if;cat:='support';heading:='Nuevo mensaje de soporte';
 when 'rs15_tickets' then cat:='tickets';heading:='Solicitud de soporte actualizada';
 when 'rs22_dls_requests' then cat:='dls';heading:='Solicitud DLS actualizada';
 when 'rs11_wallet_deposits','rs12_reseller_wallet_deposits' then cat:='deposits';heading:='Depósito actualizado';
 else return new;
 end case;
 if oid is not null and worker is null then select worker_user_id into worker from public.rs40_payment_assignments where order_id=oid;end if;
 insert into public.rs40_work_events(category,title,order_id,worker_user_id,actor_user_id,audience) values(cat,heading,oid,worker,actor,aud);
 return new;
end $$;
do $$
declare t text;
begin
 foreach t in array array['rs5_orders','rs15_tickets','rs22_dls_requests','rs11_wallet_deposits','rs12_reseller_wallet_deposits'] loop
 execute format('create trigger rs40_work_event after insert or update of status on public.%I for each row execute function public.rs40_record_work_event()',t);
 end loop;
 foreach t in array array['rs40_payment_assignments','refills_pay_pilot_events','refills_pay_cup_events','rs40_worker_notes','rs32_support_messages'] loop
 execute format('create trigger rs40_work_event after insert on public.%I for each row execute function public.rs40_record_work_event()',t);
 end loop;
end $$;
create or replace function public.rs40_work_alerts(p_user uuid,p_owner boolean default false)
returns jsonb language plpgsql stable security invoker set search_path='' as $$
declare result jsonb;pending jsonb;own boolean;devices bigint;methods bigint;
begin
 select exists(select 1 from auth.users where id=p_user and raw_app_meta_data->>'role'='refills_admin') and p_owner into own;
 if not exists(select 1 from public.rs40_staff_members where user_id=p_user and active) then return jsonb_build_object('error','not_staff');end if;
 select count(*) into devices from public.rs40_payment_devices where user_id=p_user and active and online_until>now() and last_seen_at>now()-interval '90 seconds';
 select count(*) into methods from public.rs40_worker_payment_methods where user_id=p_user and active;
 if own then
 pending:=jsonb_build_object(
 'orders',(select count(*) from public.rs5_orders where status in ('pending','uploading','processing','partially_completed') or (payment_status='paid' and status in ('failed','rejected'))),
 'dls',(select count(*) from public.rs22_dls_requests where status not in ('completed','cancelled','rejected','failed')),
 'tickets',(select count(*) from public.rs15_tickets where status not in ('closed','resolved')),
 'support',(select count(*) from public.rs32_support_threads where status not in ('closed','resolved')),
 'deposits',(select count(*) from public.rs11_wallet_deposits where status not in ('completed','confirmed','rejected','cancelled','expired'))+(select count(*) from public.rs12_reseller_wallet_deposits where status not in ('completed','rejected','cancelled','expired')),
 'devices',case when devices=0 then 1 else 0 end,'methods',case when methods=0 then 1 else 0 end);
 else
 pending:=jsonb_build_object('orders',(select count(*) from public.rs40_payment_assignments a join public.rs5_orders o on o.id=a.order_id where a.worker_user_id=p_user and (o.status in ('pending','uploading','processing','partially_completed') or (o.payment_status='paid' and o.status in ('failed','rejected')))),
 'devices',case when devices=0 then 1 else 0 end,'methods',case when methods=0 then 1 else 0 end);
 end if;
 with accessible as (
 select e.* from public.rs40_work_events e where
 (own or e.audience='staff' or e.audience='assigned' and e.worker_user_id=p_user)
 and e.actor_user_id is distinct from p_user
 ),unread as (
 select e.category,count(*) as n from accessible e left join public.rs40_work_reads r on r.user_id=p_user and r.category=e.category where e.id>coalesce(r.last_event_id,0) group by e.category
 ),latest as (select * from accessible order by id desc limit 15)
 select jsonb_build_object('maxId',coalesce((select max(id) from accessible),0),
 'unread',coalesce((select jsonb_object_agg(category,n) from unread),'{}'::jsonb),
 'events',coalesce((select jsonb_agg(jsonb_build_object('id',id,'category',category,'title',title,'createdAt',created_at) order by id desc) from latest),'[]'::jsonb))
 into result;
 return result||jsonb_build_object('pending',pending);
end $$;
revoke all on function public.rs40_work_alerts(uuid,boolean),public.rs40_record_work_event() from public,anon,authenticated;
grant execute on function public.rs40_work_alerts(uuid,boolean),public.rs40_record_work_event() to service_role;
commit;


begin;
drop trigger rs40_work_event on public.rs5_orders;
create trigger rs40_work_event after insert or update of status,payment_status on public.rs5_orders for each row execute function public.rs40_record_work_event();
drop trigger rs40_work_event on public.rs22_dls_requests;
create trigger rs40_work_event after insert or update of status,payment_status on public.rs22_dls_requests for each row execute function public.rs40_record_work_event();
commit;
create or replace function public.rs40_work_alerts(p_user uuid,p_owner boolean default false)
returns jsonb language plpgsql stable security invoker set search_path='' as $$
declare result jsonb;pending jsonb;own boolean;devices bigint;methods bigint;
begin
 select exists(select 1 from auth.users where id=p_user and raw_app_meta_data->>'role'='refills_admin') and p_owner into own;
 if not exists(select 1 from public.rs40_staff_members where user_id=p_user and active) then return jsonb_build_object('error','not_staff');end if;
 select count(*) into devices from public.rs40_payment_devices where user_id=p_user and active and online_until>now() and last_seen_at>now()-interval '90 seconds';
 select count(*) into methods from public.rs40_worker_payment_methods where user_id=p_user and active;
 if own then
 pending:=jsonb_build_object(
 'orders',(select count(*) from public.rs5_orders where status in ('pending','uploading','processing','partially_completed') or (payment_status='paid' and status in ('failed','rejected'))),
 'dls',(select count(*) from public.rs22_dls_requests where status not in ('completed','cancelled','rejected','failed')),
 'tickets',(select count(*) from public.rs15_tickets where status not in ('closed','resolved')),
 'support',(select count(*) from public.rs32_support_threads where status not in ('closed','resolved')),
 'deposits',(select count(*) from public.rs11_wallet_deposits where status not in ('completed','confirmed','rejected','cancelled','expired'))+(select count(*) from public.rs12_reseller_wallet_deposits where status not in ('completed','rejected','cancelled','expired')),
 'devices',case when devices=0 then 1 else 0 end,'methods',case when methods=0 then 1 else 0 end);
 else
 pending:=jsonb_build_object('orders',(select count(*) from public.rs40_payment_assignments a join public.rs5_orders o on o.id=a.order_id where a.worker_user_id=p_user and (o.status in ('pending','uploading','processing','partially_completed') or (o.payment_status='paid' and o.status in ('failed','rejected')))),
 'devices',case when devices=0 then 1 else 0 end,'methods',case when methods=0 then 1 else 0 end);
 end if;
 with accessible as (
 select e.* from public.rs40_work_events e where
 (own or e.audience='staff' or e.audience='assigned' and e.worker_user_id=p_user)
 and e.actor_user_id is distinct from p_user
 ),unread as (
 select e.category,count(*) as n from accessible e left join public.rs40_work_reads r on r.user_id=p_user and r.category=e.category where e.id>coalesce(r.last_event_id,0) group by e.category
 ),latest as (select * from accessible order by id desc limit 15)
 select jsonb_build_object('maxId',coalesce((select max(id) from accessible),0),
 'unread',coalesce((select jsonb_object_agg(category,n) from unread),'{}'::jsonb),
 'events',coalesce((select jsonb_agg(jsonb_build_object('id',id,'category',category,'title',title,'createdAt',created_at) order by id desc) from latest),'[]'::jsonb))
 into result;
 return result||jsonb_build_object('pending',pending,'isOwner',own);
end $$;
