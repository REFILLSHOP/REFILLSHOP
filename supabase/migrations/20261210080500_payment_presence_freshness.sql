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
    join auth.users u on u.id=m.user_id and u.raw_app_meta_data->>'role'='refills_admin'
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
