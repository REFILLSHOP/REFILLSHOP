alter table public.rs22_dls_requests
 add column if not exists google_link text,
 add column if not exists google_link_updated_at timestamptz,
 add column if not exists google_link_reviewed_at timestamptz,
 add column if not exists source_phone text,
 add column if not exists payment_reference text,
 add column if not exists payment_status text not null default 'unpaid',
 add column if not exists payment_confirmed_at timestamptz;

alter table public.rs22_dls_requests add constraint rs24_dls_link_format check (
 google_link is null or google_link ~ '^https://play[.]app[.]goo[.]gl/[A-Za-z0-9_-]{8,128}$'
);
alter table public.rs22_dls_requests add constraint rs24_dls_payment_status check (payment_status in ('unpaid','paid','refunded'));
alter table public.rs22_dls_requests add constraint rs24_dls_source_phone check (source_phone is null or source_phone ~ '^[56][0-9]{7}$');
alter table public.rs22_dls_requests add constraint rs24_dls_reference check (payment_reference is null or payment_reference ~ '^[A-Z0-9]{6,40}$');

create table public.rs24_dls_payment_claims (
 event_type text not null check (event_type in ('sm','cup_card','cup_wallet')),
 event_key text not null,
 request_id uuid not null unique references public.rs22_dls_requests(id) on delete restrict,
 claimed_at timestamptz not null default now(),
 primary key(event_type,event_key)
);
alter table public.rs24_dls_payment_claims enable row level security;
revoke all on public.rs24_dls_payment_claims from public,anon,authenticated;

create or replace function public.rs24_guard_dls_status() returns trigger language plpgsql
set search_path=public,pg_temp as $$
begin
 if new.google_link is not null then
  if new.status='accepted' and (new.google_link_reviewed_at is null or new.google_link_updated_at>new.google_link_reviewed_at) then
   raise exception 'GOOGLE_LINK_NOT_REVIEWED';
  end if;
  if new.status='completed' and (new.payment_status<>'paid' or new.google_link_reviewed_at is null or new.google_link_updated_at>new.google_link_reviewed_at) then
   raise exception 'PAYMENT_OR_LINK_UNVERIFIED';
  end if;
  if tg_op='UPDATE' and old.payment_status='paid' and new.status='rejected' then raise exception 'PAID_ORDER_REQUIRES_REFUND_REVIEW';end if;
  if tg_op='UPDATE' and old.payment_status='paid' and new.payment_status='unpaid' then raise exception 'PAID_ORDER_CANNOT_BE_RESET';end if;
 end if;
 return new;
end $$;
drop trigger if exists rs24_guard_dls_status on public.rs22_dls_requests;
create trigger rs24_guard_dls_status before insert or update on public.rs22_dls_requests
for each row execute function public.rs24_guard_dls_status();

create or replace function public.rs24_guard_claim() returns trigger language plpgsql security definer set search_path=public,pg_temp as $$
declare v_type text;v_key text;
begin
 if tg_table_name='refills_pay_auto_claims' then v_type:='sm';v_key:=new.fingerprint;
 elsif tg_table_name='refills_pay_cup_auto_claims' then v_type:=case when new.method='card' then 'cup_card' else 'cup_wallet' end;v_key:=new.transaction_ref;
 else v_type:=new.event_type;v_key:=new.event_key;end if;
 if v_type='sm' then perform 1 from public.refills_pay_pilot_events where fingerprint=v_key for update;
 else perform 1 from public.refills_pay_cup_events where method=case when v_type='cup_card' then 'card' else 'wallet' end and transaction_ref=v_key for update;end if;
 if tg_table_name<>'rs24_dls_payment_claims' and exists(select 1 from public.rs24_dls_payment_claims where event_type=v_type and event_key=v_key)
 then raise exception 'PAYMENT_ALREADY_USED_FOR_DLS';end if;
 if tg_table_name='rs24_dls_payment_claims' and (
  exists(select 1 from public.rs12_wallet_payment_claims where event_type=v_type and event_key=v_key) or
  (v_type='sm' and exists(select 1 from public.refills_pay_auto_claims where fingerprint=v_key)) or
  (v_type<>'sm' and exists(select 1 from public.refills_pay_cup_auto_claims where method=case when v_type='cup_card' then 'card' else 'wallet' end and transaction_ref=v_key))
 ) then raise exception 'PAYMENT_ALREADY_USED';end if;
 return new;
end $$;
revoke all on function public.rs24_guard_claim() from public,anon,authenticated;
drop trigger if exists rs24_guard_retail_sm on public.refills_pay_auto_claims;
create trigger rs24_guard_retail_sm before insert on public.refills_pay_auto_claims for each row execute function public.rs24_guard_claim();
drop trigger if exists rs24_guard_retail_cup on public.refills_pay_cup_auto_claims;
create trigger rs24_guard_retail_cup before insert on public.refills_pay_cup_auto_claims for each row execute function public.rs24_guard_claim();
drop trigger if exists rs24_guard_wallet on public.rs12_wallet_payment_claims;
create trigger rs24_guard_wallet before insert on public.rs12_wallet_payment_claims for each row execute function public.rs24_guard_claim();
create trigger rs24_guard_dls_claim before insert on public.rs24_dls_payment_claims for each row execute function public.rs24_guard_claim();

create or replace function public.rs24_reconcile_dls(p_id uuid) returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare d public.rs22_dls_requests%rowtype;cfg public.rs5_settings%rowtype;
 v_type text;v_key text;v_count integer;v_competing integer;v_arrival timestamptz;
begin
 select * into d from public.rs22_dls_requests where id=p_id for update;
 if not found then return jsonb_build_object('status','not_found');end if;
 if d.google_link is null or d.status<>'accepted' or d.payment_status<>'unpaid' or d.google_link_reviewed_at is null or d.google_link_updated_at>d.google_link_reviewed_at
 then return jsonb_build_object('status','pending');end if;
 select * into cfg from public.rs5_settings where id=1;
 if d.method='sm' then
  if d.source_phone is null then return jsonb_build_object('status','pending','reason','source_required');end if;
  select count(*),min(e.fingerprint),min(e.received_at) into v_count,v_key,v_arrival from public.refills_pay_pilot_events e
   where e.auto_eligible and e.sender_phone=d.source_phone and e.amount=d.amount
   and e.received_at between d.created_at-interval '24 hours' and d.created_at+interval '30 minutes'
   and not exists(select 1 from public.refills_pay_auto_claims c where c.fingerprint=e.fingerprint)
   and not exists(select 1 from public.rs12_wallet_payment_claims c where c.event_type='sm' and c.event_key=e.fingerprint)
   and not exists(select 1 from public.rs24_dls_payment_claims c where c.event_type='sm' and c.event_key=e.fingerprint);
  v_type:='sm';
  if v_count<>1 then return jsonb_build_object('status','pending','reason',case when v_count>1 then 'ambiguous' else 'not_found' end);end if;
  perform 1 from public.refills_pay_pilot_events where fingerprint=v_key for update;
  select count(*) into v_competing from public.rs_refills_pay_match_candidates(d.source_phone,d.amount,v_arrival);
  if v_competing>0 then return jsonb_build_object('status','pending','reason','retail_candidate');end if;
  select count(*) into v_competing from public.rs22_dls_requests x where x.status='accepted' and x.payment_status='unpaid'
    and x.method='sm' and x.source_phone=d.source_phone and x.amount=d.amount and x.google_link_reviewed_at is not null
    and v_arrival between x.created_at-interval '24 hours' and x.created_at+interval '30 minutes';
  if v_competing<>1 then return jsonb_build_object('status','pending','reason','ambiguous');end if;
  if exists(select 1 from public.rs12_reseller_wallet_deposits x where x.status='pending' and x.payment_method='saldo_movil' and x.sender_phone=d.source_phone and x.amount=d.amount and v_arrival between x.created_at-interval '24 hours' and x.created_at+interval '30 minutes')
  then return jsonb_build_object('status','pending','reason','wallet_candidate');end if;
 else
  if d.method not in ('cup','mitransfer') or d.payment_reference is null then return jsonb_build_object('status','pending','reason','reference_required');end if;
  v_type:=case when d.method='cup' then 'cup_card' else 'cup_wallet' end;
  if (d.method='cup' and not coalesce(cfg.transfermovil_auto_enabled,false)) or (d.method='mitransfer' and not coalesce(cfg.mitransfer_auto_enabled,false)) then return jsonb_build_object('status','pending','reason','method_disabled');end if;
  select count(*),min(e.received_at) into v_count,v_arrival from public.refills_pay_cup_events e where e.method=case when d.method='cup' then 'card' else 'wallet' end
   and e.transaction_ref=d.payment_reference and e.auto_eligible and e.amount=d.amount
   and e.received_at between d.created_at-interval '24 hours' and d.created_at+interval '30 minutes'
   and (d.method='mitransfer' or e.receiver_account=regexp_replace(coalesce(cfg.card_number,''),'[^0-9]','','g'));
  if v_count<>1 then return jsonb_build_object('status','pending','reason','not_found');end if;
  v_key:=d.payment_reference;
  perform 1 from public.refills_pay_cup_events where method=case when d.method='cup' then 'card' else 'wallet' end and transaction_ref=v_key for update;
  select count(*) into v_competing from public.rs_cup_payment_candidates(case when d.method='cup' then 'card' else 'wallet' end,v_key);
  if v_competing>0 or exists(select 1 from public.rs5_orders o where o.currency='CUP' and o.method=case when d.method='cup' then 'card' else 'wallet' end and upper(o.payment_reference)=v_key and o.amount=d.amount and o.payment_status='unpaid')
  then return jsonb_build_object('status','pending','reason','retail_candidate');end if;
  select count(*) into v_competing from public.rs22_dls_requests x where x.status='accepted' and x.payment_status='unpaid' and x.method=d.method and x.payment_reference=v_key and x.amount=d.amount;
  if v_competing<>1 or exists(select 1 from public.rs12_reseller_wallet_deposits x where x.status='pending' and x.payment_reference=v_key and x.amount=d.amount) then return jsonb_build_object('status','pending','reason','ambiguous');end if;
 end if;
 if exists(select 1 from public.rs24_dls_payment_claims where event_type=v_type and event_key=v_key) then return jsonb_build_object('status','pending','reason','already_used');end if;
 insert into public.rs24_dls_payment_claims(event_type,event_key,request_id) values(v_type,v_key,d.id);
 update public.rs22_dls_requests set payment_status='paid',payment_confirmed_at=now(),updated_at=now() where id=d.id;
 return jsonb_build_object('status','paid');
end $$;
revoke all on function public.rs24_reconcile_dls(uuid) from public,anon,authenticated;
grant execute on function public.rs24_reconcile_dls(uuid) to service_role;

create or replace function public.rs24_reconcile_pending_dls() returns integer language plpgsql security definer set search_path=public,pg_temp as $$
declare x record;n integer:=0;result jsonb;
begin
 for x in select id from public.rs22_dls_requests where google_link is not null and status='accepted' and payment_status='unpaid' and created_at>now()-interval '25 hours' order by created_at limit 100 loop
  begin result:=public.rs24_reconcile_dls(x.id);if result->>'status'='paid' then n:=n+1;end if;
  exception when others then null;end;
 end loop;
 return n;
end $$;
revoke all on function public.rs24_reconcile_pending_dls() from public,anon,authenticated;
grant execute on function public.rs24_reconcile_pending_dls() to service_role;
select cron.schedule('rs24-dls-reconcile-minute','* * * * *','select public.rs24_reconcile_pending_dls();');
