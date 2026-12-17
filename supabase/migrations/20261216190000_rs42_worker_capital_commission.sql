-- RS42: worker working capital, per-sale owner commission and audited settlement ledger.
begin;

alter table public.rs5_orders
  add column if not exists finance_processed_at timestamptz,
  add column if not exists finance_reversed_at timestamptz;

create table if not exists public.rs40_worker_finance_settings (
  user_id uuid primary key references public.rs40_staff_members(user_id) on delete cascade,
  owner_user_id uuid not null references auth.users(id) on delete cascade,
  commission_pct numeric(5,2) not null default 2.00 check (commission_pct between 2.00 and 3.00),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists rs40_worker_finance_owner_idx
  on public.rs40_worker_finance_settings(owner_user_id, user_id);

create table if not exists public.rs40_worker_finance_ledger (
  id bigint generated always as identity primary key,
  owner_user_id uuid not null references auth.users(id) on delete cascade,
  worker_user_id uuid not null references auth.users(id) on delete restrict,
  order_id uuid references public.rs5_orders(id) on delete set null,
  entry_type text not null check (entry_type in (
    'capital_add','capital_remove','sale','supplier_cost','owner_commission','commission_paid',
    'sale_reversal','supplier_cost_reversal','commission_reversal'
  )),
  amount_usdt numeric(18,6) not null check (amount_usdt > 0),
  note text not null default '',
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists rs40_worker_finance_ledger_worker_idx
  on public.rs40_worker_finance_ledger(worker_user_id, created_at desc, id desc);
create index if not exists rs40_worker_finance_ledger_owner_idx
  on public.rs40_worker_finance_ledger(owner_user_id, created_at desc);
create unique index if not exists rs40_worker_finance_order_entry_uidx
  on public.rs40_worker_finance_ledger(order_id, worker_user_id, entry_type)
  where order_id is not null;

insert into public.rs40_worker_finance_settings(user_id, owner_user_id, commission_pct)
select user_id, owner_user_id, 2.00
from public.rs40_staff_members
on conflict(user_id) do nothing;

alter table public.rs40_worker_finance_settings enable row level security;
alter table public.rs40_worker_finance_ledger enable row level security;
revoke all on public.rs40_worker_finance_settings, public.rs40_worker_finance_ledger from anon, authenticated;
grant all on public.rs40_worker_finance_settings, public.rs40_worker_finance_ledger to service_role;
grant usage, select on sequence public.rs40_worker_finance_ledger_id_seq to service_role;

-- Route new local payments only to an online worker with positive working balance.
-- If no eligible worker exists, preserve the existing owner fallback.
create or replace function public.rs40_create_payment_lease(p_customer uuid, p_method text, p_token_hash text)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $route$
declare chosen record; lease_id uuid; delayed boolean:=false;
begin
  if p_method not in ('mobile','wallet','card') then
    return jsonb_build_object('ok',false,'reason','invalid_method');
  end if;

  select m.user_id, pm.payment_method, pm.receiver_name, pm.receiver_phone,
         pm.receiver_account, pm.confirmation_phone
    into chosen
    from public.rs40_staff_members m
    join public.rs40_worker_payment_methods pm
      on pm.user_id=m.user_id and pm.payment_method=p_method and pm.active
   where m.active
     and (m.user_id=m.owner_user_id or coalesce((
       select sum(case
         when l.entry_type='capital_add' then l.amount_usdt
         when l.entry_type='capital_remove' then -l.amount_usdt
         when l.entry_type='sale' then l.amount_usdt
         when l.entry_type='sale_reversal' then -l.amount_usdt
         when l.entry_type='supplier_cost' then -l.amount_usdt
         when l.entry_type='supplier_cost_reversal' then l.amount_usdt
         when l.entry_type='owner_commission' then -l.amount_usdt
         when l.entry_type='commission_reversal' then l.amount_usdt
         else 0 end),0)
       from public.rs40_worker_finance_ledger l
       where l.worker_user_id=m.user_id and l.owner_user_id=m.owner_user_id
     )>0)
     and exists (
       select 1 from public.rs40_payment_devices d
       where d.user_id=m.user_id and d.active
         and d.online_until>now() and d.last_seen_at>now()-interval '90 seconds'
     )
   order by (m.user_id=m.owner_user_id),(
     select count(*) from public.rs40_payment_assignments a
     where a.worker_user_id=m.user_id and a.created_at>now()-interval '1 day'
   ),m.user_id
   limit 1 for update of m skip locked;

  if not found then
    delayed:=true;
    select m.user_id,p_method as payment_method,
      coalesce(pm.receiver_name,'Refills Shop') as receiver_name,
      coalesce(nullif(pm.receiver_phone,''),case when p_method='mobile' then s.mobile_phone else s.wallet_phone end) as receiver_phone,
      coalesce(nullif(pm.receiver_account,''),s.card_number) as receiver_account,
      coalesce(nullif(pm.confirmation_phone,''),s.confirm_phone) as confirmation_phone
    into chosen
    from public.rs40_staff_members m
    cross join public.rs5_settings s
    left join public.rs40_worker_payment_methods pm
      on pm.user_id=m.user_id and pm.payment_method=p_method and pm.active
    where m.active and m.user_id=m.owner_user_id
      and case
        when p_method='mobile' then coalesce(nullif(pm.receiver_phone,''),s.mobile_phone,'')<>''
        when p_method='wallet' then coalesce(nullif(pm.receiver_phone,''),s.wallet_phone,'')<>''
        else coalesce(nullif(pm.receiver_account,''),s.card_number,'')<>''
          and coalesce(nullif(pm.confirmation_phone,''),s.confirm_phone,'')<>''
      end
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
end
$route$;

create or replace function public.rs40_worker_finance_report(p_owner uuid, p_worker uuid default null)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare result jsonb;
begin
  if not exists (
    select 1 from public.rs40_staff_members
    where user_id=p_owner and owner_user_id=p_owner and active
  ) then
    return jsonb_build_object('error','owner_not_found');
  end if;
  if p_worker is not null and not exists (
    select 1 from public.rs40_staff_members
    where user_id=p_worker and owner_user_id=p_owner
  ) then
    return jsonb_build_object('error','worker_not_found');
  end if;

  with team as (
    select m.user_id, m.active, m.owner_user_id,
           coalesce(f.commission_pct,2.00) as commission_pct
    from public.rs40_staff_members m
    left join public.rs40_worker_finance_settings f on f.user_id=m.user_id
    where m.owner_user_id=p_owner and (p_worker is null or m.user_id=p_worker)
  ), sums as (
    select l.worker_user_id,
      coalesce(sum(l.amount_usdt) filter(where l.entry_type='capital_add'),0) as capital_added,
      coalesce(sum(l.amount_usdt) filter(where l.entry_type='capital_remove'),0) as capital_removed,
      coalesce(sum(l.amount_usdt) filter(where l.entry_type in ('sale','sale_reversal') and l.entry_type='sale'),0)
        - coalesce(sum(l.amount_usdt) filter(where l.entry_type='sale_reversal'),0) as sales,
      coalesce(sum(l.amount_usdt) filter(where l.entry_type='supplier_cost'),0)
        - coalesce(sum(l.amount_usdt) filter(where l.entry_type='supplier_cost_reversal'),0) as costs,
      coalesce(sum(l.amount_usdt) filter(where l.entry_type='owner_commission'),0)
        - coalesce(sum(l.amount_usdt) filter(where l.entry_type='commission_reversal'),0) as commission,
      coalesce(sum(l.amount_usdt) filter(where l.entry_type='commission_paid'),0) as commission_paid
    from public.rs40_worker_finance_ledger l
    where l.owner_user_id=p_owner and (p_worker is null or l.worker_user_id=p_worker)
    group by l.worker_user_id
  )
  select coalesce(jsonb_agg(jsonb_build_object(
    'userId',t.user_id,
    'active',t.active,
    'isOwner',t.user_id=p_owner,
    'commissionPct',t.commission_pct,
    'capitalAddedUsdt',round(coalesce(s.capital_added,0),6),
    'capitalRemovedUsdt',round(coalesce(s.capital_removed,0),6),
    'salesUsdt',round(coalesce(s.sales,0),6),
    'costsUsdt',round(coalesce(s.costs,0),6),
    'capitalBalanceUsdt',round(coalesce(s.capital_added,0)-coalesce(s.capital_removed,0)+coalesce(s.sales,0)-coalesce(s.costs,0)-coalesce(s.commission,0),6),
    'ownerCommissionUsdt',round(coalesce(s.commission,0),6),
    'commissionPaidUsdt',round(coalesce(s.commission_paid,0),6),
    'commissionDueUsdt',round(coalesce(s.commission,0)-coalesce(s.commission_paid,0),6),
    'workerProfitUsdt',round(coalesce(s.sales,0)-coalesce(s.costs,0)-coalesce(s.commission,0),6)
  ) order by (t.user_id=p_owner) desc, t.user_id), '[]'::jsonb)
  into result
  from team t left join sums s on s.worker_user_id=t.user_id;

  return jsonb_build_object('workers',result);
end
$$;

create or replace function public.rs40_worker_finance_adjust(
  p_owner uuid, p_worker uuid, p_action text, p_amount numeric default null,
  p_commission numeric default null, p_note text default ''
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare available numeric(18,6); due numeric(18,6); clean_note text:=left(trim(coalesce(p_note,'')),200);
begin
  if not exists(select 1 from auth.users where id=p_owner and raw_app_meta_data->>'role'='refills_admin') then
    return jsonb_build_object('ok',false,'error','owner_only');
  end if;
  if not exists(select 1 from public.rs40_staff_members where user_id=p_worker and owner_user_id=p_owner and active) or p_worker=p_owner then
    return jsonb_build_object('ok',false,'error','worker_invalid');
  end if;
  if clean_note='' then return jsonb_build_object('ok',false,'error','note_required'); end if;

  if p_action='commission_set' then
    if p_commission is null or p_commission not between 2.00 and 3.00 then
      return jsonb_build_object('ok',false,'error','commission_range');
    end if;
    insert into public.rs40_worker_finance_settings(user_id,owner_user_id,commission_pct,updated_at)
    values(p_worker,p_owner,p_commission,now())
    on conflict(user_id) do update set commission_pct=excluded.commission_pct,updated_at=now();
    insert into public.rs40_staff_audit(actor_user_id,action,target_id,details)
    values(p_owner,'finance_commission_changed',p_worker,jsonb_build_object('commissionPct',p_commission,'note',clean_note));
    return jsonb_build_object('ok',true);
  end if;

  if p_amount is null or p_amount<=0 or p_amount>100000 then
    return jsonb_build_object('ok',false,'error','amount_invalid');
  end if;

  if p_action='capital_add' then
    insert into public.rs40_worker_finance_ledger(owner_user_id,worker_user_id,entry_type,amount_usdt,note,created_by)
    values(p_owner,p_worker,'capital_add',round(p_amount,6),clean_note,p_owner);
  elsif p_action='capital_remove' then
    select coalesce(sum(amount_usdt) filter(where entry_type='capital_add'),0)
      - coalesce(sum(amount_usdt) filter(where entry_type='capital_remove'),0)
      + coalesce(sum(amount_usdt) filter(where entry_type='sale'),0)
      - coalesce(sum(amount_usdt) filter(where entry_type='sale_reversal'),0)
      - coalesce(sum(amount_usdt) filter(where entry_type='supplier_cost'),0)
      + coalesce(sum(amount_usdt) filter(where entry_type='supplier_cost_reversal'),0)
      - coalesce(sum(amount_usdt) filter(where entry_type='owner_commission'),0)
      + coalesce(sum(amount_usdt) filter(where entry_type='commission_reversal'),0)
      into available
    from public.rs40_worker_finance_ledger
    where owner_user_id=p_owner and worker_user_id=p_worker;
    if p_amount>greatest(0,available) then return jsonb_build_object('ok',false,'error','capital_exceeds_available','available',greatest(0,available)); end if;
    insert into public.rs40_worker_finance_ledger(owner_user_id,worker_user_id,entry_type,amount_usdt,note,created_by)
    values(p_owner,p_worker,'capital_remove',round(p_amount,6),clean_note,p_owner);
  elsif p_action='commission_paid' then
    select coalesce(sum(amount_usdt) filter(where entry_type='owner_commission'),0)
      - coalesce(sum(amount_usdt) filter(where entry_type='commission_reversal'),0)
      - coalesce(sum(amount_usdt) filter(where entry_type='commission_paid'),0)
      into due
    from public.rs40_worker_finance_ledger
    where owner_user_id=p_owner and worker_user_id=p_worker;
    if p_amount>greatest(0,due) then return jsonb_build_object('ok',false,'error','commission_exceeds_due','available',greatest(0,due)); end if;
    insert into public.rs40_worker_finance_ledger(owner_user_id,worker_user_id,entry_type,amount_usdt,note,created_by)
    values(p_owner,p_worker,'commission_paid',round(p_amount,6),clean_note,p_owner);
  else
    return jsonb_build_object('ok',false,'error','action_invalid');
  end if;

  insert into public.rs40_staff_audit(actor_user_id,action,target_id,details)
  values(p_owner,'finance_'||p_action,p_worker,jsonb_build_object('amountUsdt',round(p_amount,6),'note',clean_note));
  return jsonb_build_object('ok',true);
end
$$;

create or replace function public.rs40_worker_finance_order_trigger()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  worker uuid;
  owner_id uuid;
  commission_pct numeric(5,2);
  sale_usdt numeric(18,6);
  cost_usdt numeric(18,6);
  commission_usdt numeric(18,6);
  sm_rate numeric;
  cup_rate numeric;
begin
  if new.finance_processed_at is null
     and new.payment_status='paid'
     and new.status='completed'
     and new.refunded_at is null then
    select a.worker_user_id, m.owner_user_id
      into worker,owner_id
    from public.rs40_payment_assignments a
    join public.rs40_staff_members m on m.user_id=a.worker_user_id
    where a.order_id=new.id
    limit 1;
    if worker is null then return new; end if;

    select coalesce(f.commission_pct,2.00) into commission_pct
    from public.rs40_worker_finance_settings f where f.user_id=worker;
    commission_pct:=coalesce(commission_pct,2.00);

    select s.buy_sm_per_usdt, s.cup_per_sm
      into sm_rate,cup_rate from public.rs5_settings s where s.id=1;
    if new.currency='SM' and sm_rate>0 then sale_usdt:=new.amount/sm_rate;
    elsif new.currency='CUP' and sm_rate>0 and cup_rate>0 then sale_usdt:=new.amount/(sm_rate*cup_rate);
    elsif new.currency in ('USD','USDT') then sale_usdt:=new.amount;
    else return new;
    end if;

    select coalesce(o.provider_price_usdt,0) into cost_usdt
    from public.rs5_offers o where o.id=new.offer_id;
    cost_usdt:=coalesce(cost_usdt,0);
    commission_usdt:=case when worker=owner_id then 0 else round(sale_usdt*commission_pct/100,6) end;

    insert into public.rs40_worker_finance_ledger(owner_user_id,worker_user_id,order_id,entry_type,amount_usdt,note)
    values(owner_id,worker,new.id,'sale',round(sale_usdt,6),'Venta cobrada y completada · '||coalesce(new.code,new.id::text))
    on conflict do nothing;
    if cost_usdt>0 then
      insert into public.rs40_worker_finance_ledger(owner_user_id,worker_user_id,order_id,entry_type,amount_usdt,note)
      values(owner_id,worker,new.id,'supplier_cost',round(cost_usdt,6),'Costo proveedor · '||coalesce(new.code,new.id::text))
      on conflict do nothing;
    end if;
    if commission_usdt>0 then
      insert into public.rs40_worker_finance_ledger(owner_user_id,worker_user_id,order_id,entry_type,amount_usdt,note)
      values(owner_id,worker,new.id,'owner_commission',commission_usdt,'Comisión del dueño ('||commission_pct||' %) · '||coalesce(new.code,new.id::text))
      on conflict do nothing;
    end if;
    update public.rs5_orders set finance_processed_at=now() where id=new.id;
    new.finance_processed_at:=now();
    return new;
  end if;

  if new.finance_processed_at is not null
     and new.finance_reversed_at is null
     and (new.payment_status<>'paid' or new.status<>'completed' or new.refunded_at is not null) then
    select a.worker_user_id,m.owner_user_id into worker,owner_id
    from public.rs40_payment_assignments a
    join public.rs40_staff_members m on m.user_id=a.worker_user_id
    where a.order_id=new.id limit 1;
    if worker is null then return new; end if;

    insert into public.rs40_worker_finance_ledger(owner_user_id,worker_user_id,order_id,entry_type,amount_usdt,note)
    select owner_id,worker,new.id,'sale_reversal',amount_usdt,'Reverso de venta · '||coalesce(new.code,new.id::text)
    from public.rs40_worker_finance_ledger
    where order_id=new.id and worker_user_id=worker and entry_type='sale'
    on conflict do nothing;
    insert into public.rs40_worker_finance_ledger(owner_user_id,worker_user_id,order_id,entry_type,amount_usdt,note)
    select owner_id,worker,new.id,'supplier_cost_reversal',amount_usdt,'Reverso de costo · '||coalesce(new.code,new.id::text)
    from public.rs40_worker_finance_ledger
    where order_id=new.id and worker_user_id=worker and entry_type='supplier_cost'
    on conflict do nothing;
    insert into public.rs40_worker_finance_ledger(owner_user_id,worker_user_id,order_id,entry_type,amount_usdt,note)
    select owner_id,worker,new.id,'commission_reversal',amount_usdt,'Reverso de comisión · '||coalesce(new.code,new.id::text)
    from public.rs40_worker_finance_ledger
    where order_id=new.id and worker_user_id=worker and entry_type='owner_commission'
    on conflict do nothing;
    update public.rs5_orders set finance_reversed_at=now() where id=new.id;
    new.finance_reversed_at:=now();
  end if;
  return new;
end
$$;

drop trigger if exists rs40_worker_finance_order_trigger on public.rs5_orders;
create trigger rs40_worker_finance_order_trigger
after insert or update of status,payment_status,refunded_at
on public.rs5_orders
for each row execute function public.rs40_worker_finance_order_trigger();

revoke all on function public.rs40_worker_finance_report(uuid,uuid) from public, anon, authenticated;
revoke all on function public.rs40_worker_finance_adjust(uuid,uuid,text,numeric,numeric,text) from public, anon, authenticated;
revoke all on function public.rs40_worker_finance_order_trigger() from public, anon, authenticated;
grant execute on function public.rs40_worker_finance_report(uuid,uuid) to service_role;
grant execute on function public.rs40_worker_finance_adjust(uuid,uuid,text,numeric,numeric,text) to service_role;

commit;
