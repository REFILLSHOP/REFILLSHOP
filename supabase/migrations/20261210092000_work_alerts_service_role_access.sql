create or replace function public.rs40_work_alerts(p_user uuid,p_owner boolean default false)
returns jsonb language plpgsql stable security invoker set search_path='' as $$
declare result jsonb;pending jsonb;own boolean;devices bigint;methods bigint;
begin
 select p_owner and exists(select 1 from public.rs40_staff_members where user_id=p_user and owner_user_id=p_user and active) into own;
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

create or replace function public.rs40_create_payment_lease(p_customer uuid, p_method text, p_token_hash text)
returns jsonb language plpgsql security invoker set search_path = ''
as $$
declare chosen record; lease_id uuid; delayed boolean := false;
begin
  if p_method not in ('mobile','wallet','card') then return jsonb_build_object('ok',false,'reason','invalid_method'); end if;
  select m.user_id, pm.payment_method, pm.receiver_name, pm.receiver_phone, pm.receiver_account, pm.confirmation_phone
    into chosen
    from public.rs40_staff_members m
    join public.rs40_worker_payment_methods pm on pm.user_id=m.user_id and pm.payment_method=p_method and pm.active
   where m.active and exists (
     select 1 from public.rs40_payment_devices d
      where d.user_id=m.user_id and d.active and d.online_until>now() and d.last_seen_at>now()-interval '90 seconds'
   )
   order by (select count(*) from public.rs40_payment_assignments a
              where a.worker_user_id=m.user_id and a.created_at>now()-interval '1 day'),
            m.user_id
   limit 1 for update of m skip locked;
  if not found then
    delayed := true;
    select m.user_id, p_method as payment_method,
      coalesce(pm.receiver_name,'Refills Shop') as receiver_name,
      coalesce(nullif(pm.receiver_phone,''),case when p_method='mobile' then s.mobile_phone else s.wallet_phone end) as receiver_phone,
      coalesce(nullif(pm.receiver_account,''),s.card_number) as receiver_account,
      coalesce(nullif(pm.confirmation_phone,''),s.confirm_phone) as confirmation_phone
    into chosen from public.rs40_staff_members m
    cross join public.rs5_settings s
    left join public.rs40_worker_payment_methods pm on pm.user_id=m.user_id and pm.payment_method=p_method and pm.active
    where m.active and m.user_id=m.owner_user_id
      and case when p_method='mobile' then coalesce(nullif(pm.receiver_phone,''),s.mobile_phone,'')<>''
               when p_method='wallet' then coalesce(nullif(pm.receiver_phone,''),s.wallet_phone,'')<>''
               else coalesce(nullif(pm.receiver_account,''),s.card_number,'')<>'' and coalesce(nullif(pm.confirmation_phone,''),s.confirm_phone,'')<>'' end
    order by m.user_id limit 1 for update of m;
    if not found then return jsonb_build_object('ok',false,'reason','owner_recipient_missing'); end if;
  end if;
  insert into public.rs40_payment_leases(customer_user_id,worker_user_id,payment_method,token_hash,recipient_snapshot,expires_at)
  values(p_customer,chosen.user_id,p_method,p_token_hash,
    jsonb_build_object('receiverName',chosen.receiver_name,'receiverPhone',chosen.receiver_phone,
      'receiverAccount',chosen.receiver_account,'confirmationPhone',chosen.confirmation_phone,'delayedOwner',delayed),
    now()+interval '30 minutes')
  returning id into lease_id;
  return jsonb_build_object('ok',true,'lease_id',lease_id,'worker_user_id',chosen.user_id,
    'payment_method',p_method,'recipient',jsonb_build_object('receiverName',chosen.receiver_name,
      'receiverPhone',chosen.receiver_phone,'receiverAccount',chosen.receiver_account,
      'confirmationPhone',chosen.confirmation_phone,'delayedOwner',delayed),'expires_at',now()+interval '30 minutes');
end $$;


revoke all on function public.rs40_create_payment_lease(uuid,text,text) from public,anon,authenticated;
grant execute on function public.rs40_create_payment_lease(uuid,text,text) to service_role;
