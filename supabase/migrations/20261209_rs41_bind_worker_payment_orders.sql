-- Bind worker-routed payments to the staff phone that received the SMS.
alter table public.rs5_orders
  add column if not exists assigned_worker_id uuid references auth.users(id) on delete set null;
create index if not exists rs5_orders_worker_assignment_idx
  on public.rs5_orders(assigned_worker_id,created_at desc) where assigned_worker_id is not null;

create or replace function public.rs40_guard_worker_payment_claim()
returns trigger language plpgsql security definer set search_path=public,pg_temp as $$
declare v_worker uuid; v_device uuid; v_receiver text; v_event_receiver text;
begin
 select assigned_worker_id into v_worker from public.rs5_orders where id=new.order_id for update;
 if v_worker is null then return new; end if;
 if tg_table_name='refills_pay_auto_claims' then
  select source_device_id into v_device from public.refills_pay_pilot_events where fingerprint=new.fingerprint;
 else
  select source_device_id,receiver_account into v_device,v_event_receiver
   from public.refills_pay_cup_events where method=new.method and transaction_ref=new.transaction_ref;
 end if;
 if v_device is null or not exists(select 1 from public.rs40_payment_devices d
    where d.id=v_device and d.user_id=v_worker and d.active)
 then raise exception 'PAYMENT_DEVICE_NOT_ASSIGNED_TO_ORDER'; end if;
 if tg_table_name='refills_pay_cup_auto_claims' and new.method='card' then
  select regexp_replace(coalesce(receiver_account,''),'[^0-9]','','g') into v_receiver
   from public.rs40_worker_payment_details where user_id=v_worker;
  if v_receiver is null or v_receiver='' or v_event_receiver is distinct from v_receiver
  then raise exception 'PAYMENT_RECEIVER_DOES_NOT_MATCH_WORKER'; end if;
 end if;
 return new;
end $$;
revoke all on function public.rs40_guard_worker_payment_claim() from public,anon,authenticated;
drop trigger if exists rs40_guard_worker_sm_claim on public.refills_pay_auto_claims;
create trigger rs40_guard_worker_sm_claim before insert on public.refills_pay_auto_claims
for each row execute function public.rs40_guard_worker_payment_claim();
drop trigger if exists rs40_guard_worker_cup_claim on public.refills_pay_cup_auto_claims;
create trigger rs40_guard_worker_cup_claim before insert on public.refills_pay_cup_auto_claims
for each row execute function public.rs40_guard_worker_payment_claim();
