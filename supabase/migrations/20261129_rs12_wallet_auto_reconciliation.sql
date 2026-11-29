alter table public.rs12_reseller_wallet_deposits
  add column if not exists payment_reference text;

create unique index if not exists rs12_wallet_deposit_reference_unique
  on public.rs12_reseller_wallet_deposits(payment_method,payment_reference)
  where payment_reference is not null and status in ('pending','approved');

create table if not exists public.rs12_wallet_payment_claims (
  event_type text not null check (event_type in ('sm','cup_card','cup_wallet')),
  event_key text not null,
  deposit_id uuid not null unique references public.rs12_reseller_wallet_deposits(id) on delete restrict,
  claimed_at timestamptz not null default now(),
  primary key(event_type,event_key)
);
alter table public.rs12_wallet_payment_claims enable row level security;
revoke all on public.rs12_wallet_payment_claims from public,anon,authenticated;

create or replace function public.rs12_guard_order_payment_claim()
returns trigger language plpgsql security definer set search_path=public,pg_temp as $$
declare v_type text; v_key text;
begin
 if tg_table_name='refills_pay_auto_claims' then
  v_type:='sm';v_key:=new.fingerprint;
  perform 1 from public.refills_pay_pilot_events where fingerprint=v_key for update;
 else
  v_type:=case when new.method='card' then 'cup_card' else 'cup_wallet' end;
  v_key:=new.transaction_ref;
  perform 1 from public.refills_pay_cup_events where method=new.method and transaction_ref=v_key for update;
 end if;
 if exists(select 1 from public.rs12_wallet_payment_claims where event_type=v_type and event_key=v_key)
 then raise exception 'PAYMENT_ALREADY_USED_FOR_WALLET';end if;
 return new;
end $$;
revoke all on function public.rs12_guard_order_payment_claim() from public,anon,authenticated;
drop trigger if exists rs12_guard_order_sm_claim on public.refills_pay_auto_claims;
create trigger rs12_guard_order_sm_claim before insert on public.refills_pay_auto_claims
for each row execute function public.rs12_guard_order_payment_claim();
drop trigger if exists rs12_guard_order_cup_claim on public.refills_pay_cup_auto_claims;
create trigger rs12_guard_order_cup_claim before insert on public.refills_pay_cup_auto_claims
for each row execute function public.rs12_guard_order_payment_claim();

create or replace function public.rs12_try_auto_credit_wallet(p_id uuid)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare d public.rs12_reseller_wallet_deposits%rowtype; cfg public.rs5_settings%rowtype;
        e_sm public.refills_pay_pilot_events%rowtype;e_cup public.refills_pay_cup_events%rowtype;
        v_type text;v_key text;v_method text;v_count int;v_orders int;v_result jsonb;
begin
 select * into d from public.rs12_reseller_wallet_deposits where id=p_id for update;
 if not found then return jsonb_build_object('status','not_found');end if;
 if d.status<>'pending' then return jsonb_build_object('status',d.status);end if;
 select * into cfg from public.rs5_settings where id=1;
 if not coalesce(cfg.reseller_wallet_auto_enabled,false) then return jsonb_build_object('status','pending');end if;
 if d.payment_method='saldo_movil' then
  if d.sender_phone !~ '^[56][0-9]{7}$' then return jsonb_build_object('status','pending');end if;
  select count(*) into v_count from public.refills_pay_pilot_events e
   where e.auto_eligible and e.sender_phone=d.sender_phone and e.amount=d.amount
   and e.received_at between d.created_at-interval '24 hours' and d.created_at+interval '30 minutes'
   and not exists(select 1 from public.refills_pay_auto_claims c where c.fingerprint=e.fingerprint)
   and not exists(select 1 from public.rs12_wallet_payment_claims c where c.event_type='sm' and c.event_key=e.fingerprint);
  if v_count<>1 then return jsonb_build_object('status','pending','reason',case when v_count>1 then 'ambiguous' else 'not_found' end);end if;
  select * into e_sm from public.refills_pay_pilot_events e where e.auto_eligible and e.sender_phone=d.sender_phone and e.amount=d.amount
   and e.received_at between d.created_at-interval '24 hours' and d.created_at+interval '30 minutes'
   and not exists(select 1 from public.refills_pay_auto_claims c where c.fingerprint=e.fingerprint)
   and not exists(select 1 from public.rs12_wallet_payment_claims c where c.event_type='sm' and c.event_key=e.fingerprint) for update;
  v_type:='sm';v_key:=e_sm.fingerprint;
  select count(*) into v_orders from public.rs_refills_pay_match_candidates(d.sender_phone,d.amount,e_sm.received_at);
  if v_orders<>0 then return jsonb_build_object('status','pending','reason','order_candidate');end if;
  select count(*) into v_count from public.rs12_reseller_wallet_deposits x where x.status='pending' and x.payment_method='saldo_movil'
   and x.sender_phone=d.sender_phone and x.amount=d.amount and e_sm.received_at between x.created_at-interval '24 hours' and x.created_at+interval '30 minutes';
 else
  if d.payment_method not in ('transfermovil_card','mitransfer') or d.payment_reference is null then return jsonb_build_object('status','pending');end if;
  v_method:=case when d.payment_method='transfermovil_card' then 'card' else 'wallet' end;
  if (v_method='card' and not coalesce(cfg.transfermovil_auto_enabled,false)) or (v_method='wallet' and not coalesce(cfg.mitransfer_auto_enabled,false))
   then return jsonb_build_object('status','pending');end if;
  select * into e_cup from public.refills_pay_cup_events e where e.method=v_method and e.transaction_ref=d.payment_reference
   and e.auto_eligible and e.amount=d.amount and e.received_at between d.created_at-interval '24 hours' and d.created_at+interval '30 minutes'
   and (v_method='wallet' or e.receiver_account=regexp_replace(coalesce(cfg.card_number,''),'[^0-9]','','g')) for update;
  if not found then return jsonb_build_object('status','pending','reason','not_found');end if;
  v_type:=case when v_method='card' then 'cup_card' else 'cup_wallet' end;v_key:=e_cup.transaction_ref;
  if exists(select 1 from public.refills_pay_cup_auto_claims c where c.method=v_method and c.transaction_ref=v_key)
   then return jsonb_build_object('status','pending','reason','already_used');end if;
  select count(*) into v_orders from public.rs_cup_payment_candidates(v_method,v_key);
  if v_orders<>0 or exists(select 1 from public.rs5_orders o where o.currency='CUP' and o.method=v_method and upper(o.payment_reference)=v_key and o.amount=d.amount and o.payment_status='unpaid')
   then return jsonb_build_object('status','pending','reason','order_candidate');end if;
  select count(*) into v_count from public.rs12_reseller_wallet_deposits x where x.status='pending' and x.payment_method=d.payment_method and x.payment_reference=v_key and x.amount=d.amount;
 end if;
 if v_count<>1 then return jsonb_build_object('status','pending','reason','ambiguous');end if;
 if exists(select 1 from public.rs12_wallet_payment_claims c where c.event_type=v_type and c.event_key=v_key)
 then return jsonb_build_object('status','pending','reason','already_used');end if;
 insert into public.rs12_wallet_payment_claims(event_type,event_key,deposit_id) values(v_type,v_key,d.id);
 v_result:=public.rs12_credit_reseller_wallet_deposit(d.id,null,'Refills Pay · coincidencia única · '||v_type||' · '||v_key);
 return jsonb_build_object('status','approved','creditedUsdt',v_result->'creditedUsdt');
end $$;
revoke all on function public.rs12_try_auto_credit_wallet(uuid) from public,anon,authenticated;
grant execute on function public.rs12_try_auto_credit_wallet(uuid) to service_role;
