-- Separate worker order eligibility from legacy wallet-deposit eligibility.
alter table public.refills_pay_pilot_events add column if not exists staff_eligible boolean not null default false;
alter table public.refills_pay_cup_events add column if not exists staff_eligible boolean not null default false;
create or replace function public.rs40_device_owns_order(p_device uuid,p_order uuid)
returns boolean language sql stable security invoker set search_path='' as $$
 select case when p_device is null then exists(
  select 1 from public.rs5_orders o left join public.rs40_payment_assignments a on a.order_id=o.id
  where o.id=p_order and (coalesce(a.worker_user_id,o.assigned_worker_id) is null or exists(select 1 from public.rs40_staff_members m where m.user_id=coalesce(a.worker_user_id,o.assigned_worker_id) and m.user_id=m.owner_user_id and m.active))
 ) else exists(
  select 1 from public.rs40_payment_devices d join public.rs40_staff_members m on m.user_id=d.user_id and m.active
  join public.rs5_orders o on o.id=p_order left join public.rs40_payment_assignments a on a.order_id=o.id
  where d.id=p_device and d.active and (coalesce(a.worker_user_id,o.assigned_worker_id)=d.user_id or coalesce(a.worker_user_id,o.assigned_worker_id) is null and m.user_id=m.owner_user_id)
 ) end;
$$;
create or replace function public.rs40_guard_worker_payment_claim()
returns trigger language plpgsql security invoker set search_path='' as $$
declare source uuid; receiver text; expected text; snapshot jsonb;
begin
 if tg_table_name='refills_pay_auto_claims' then select source_device_id into source from public.refills_pay_pilot_events where fingerprint=new.fingerprint;
 else select source_device_id,receiver_account into source,receiver from public.refills_pay_cup_events where method=new.method and transaction_ref=new.transaction_ref;end if;
 if not public.rs40_device_owns_order(source,new.order_id) then raise exception 'PAYMENT_DEVICE_NOT_ASSIGNED_TO_ORDER';end if;
 if tg_table_name='refills_pay_cup_auto_claims' then
 if new.method='card' then
  select recipient_snapshot into snapshot from public.rs40_payment_assignments where order_id=new.order_id;
  if snapshot is not null then expected:=regexp_replace(coalesce(snapshot->>'receiverAccount',''),'[^0-9]','','g');
  else select regexp_replace(coalesce(card_number,''),'[^0-9]','','g') into expected from public.rs5_settings where id=1;end if;
  if expected='' or receiver is distinct from expected then raise exception 'PAYMENT_RECEIVER_DOES_NOT_MATCH_WORKER';end if;
 end if;
 end if;
 return new;
end $$;
create or replace function public.rs_cup_payment_candidates(p_method text,p_ref text)
returns table(order_id uuid) language sql stable security invoker set search_path='' as $$
 select o.id from public.refills_pay_cup_events e join public.rs5_orders o on o.method=e.method and upper(o.payment_reference)=e.transaction_ref and o.currency='CUP' and o.amount=e.amount
 left join public.rs40_payment_assignments a on a.order_id=o.id cross join public.rs5_settings cfg
 where cfg.id=1 and e.method=p_method and e.transaction_ref=p_ref and (e.auto_eligible or e.staff_eligible)
 and public.rs40_device_owns_order(e.source_device_id,o.id)
 and e.received_at>=o.created_at-interval '24 hours' and e.received_at<=coalesce(o.expires_at,o.created_at+interval '30 minutes')+interval '10 minutes'
 and ((e.method='wallet' and cfg.wallet_enabled and cfg.mitransfer_auto_enabled and coalesce(nullif(a.recipient_snapshot->>'receiverPhone',''),case when a.order_id is null then cfg.wallet_phone end,'')<>'')
 or(e.method='card' and cfg.card_enabled and cfg.transfermovil_auto_enabled and e.receiver_account ~ '^[0-9]{8,24}$' and e.receiver_account=regexp_replace(coalesce(nullif(a.recipient_snapshot->>'receiverAccount',''),case when a.order_id is null then cfg.card_number end,''),'[^0-9]','','g')))
 and o.status='pending' and o.payment_status='unpaid' and o.payment_confirmed_at is null and o.receipt_path is not null
 and not exists(select 1 from public.refills_pay_cup_auto_claims c where (c.method=e.method and c.transaction_ref=e.transaction_ref) or c.order_id=o.id)
 and not exists(select 1 from public.rs5_fulfillments f where f.order_id=o.id) limit 2;
$$;
revoke all on function public.rs40_device_owns_order(uuid,uuid),public.rs40_guard_worker_payment_claim(),public.rs_cup_payment_candidates(text,text) from public,anon,authenticated;
grant execute on function public.rs40_device_owns_order(uuid,uuid),public.rs40_guard_worker_payment_claim(),public.rs_cup_payment_candidates(text,text) to service_role;
CREATE OR REPLACE FUNCTION public.rs40_device_mobile_candidates(p_device uuid, p_phone text, p_amount numeric, p_arrival timestamp with time zone)
 RETURNS TABLE(order_id uuid)
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
 select o.id from public.rs5_orders o where o.method='mobile' and o.currency='SM' and o.source_phone=p_phone and ((o.created_at<=p_arrival and abs(o.amount-p_amount)<=10) or (o.created_at>p_arrival and o.created_at<=p_arrival+interval '30 minutes' and o.amount=p_amount))
 and ((o.status='pending' and o.payment_status='unpaid' and o.payment_confirmed_at is null)
 or (o.status='uploading' and o.payment_status='unpaid' and o.expires_at>=p_arrival and o.payment_confirmed_at is null)
 or (o.payment_status='paid' and o.payment_confirmed_at>=p_arrival and o.status not in ('failed','rejected','refunded')))
 and not exists(select 1 from public.refills_pay_auto_claims c where c.order_id=o.id)
 and public.rs40_device_owns_order(p_device,o.id)
 order by o.created_at,o.id limit 2;
$function$;

CREATE OR REPLACE FUNCTION public.rs_refills_pay_claim_sms(p_fingerprint text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare e public.refills_pay_pilot_events%rowtype; o public.rs5_orders%rowtype; cfg public.rs5_settings%rowtype; offer public.rs5_offers%rowtype; candidate_ids uuid[]; used numeric; prior_candidate uuid;
begin
 perform pg_catalog.pg_advisory_xact_lock(710391825);
 select * into e from public.refills_pay_pilot_events where fingerprint=p_fingerprint for update;
 if not found or not (e.auto_eligible or e.staff_eligible) then return jsonb_build_object('status','review_only'); end if;
 if exists(select 1 from public.refills_pay_auto_claims where fingerprint=e.fingerprint) then return jsonb_build_object('status','already_claimed'); end if;
 select * into cfg from public.rs5_settings where id=1;
 if not found or not cfg.accept_orders or not cfg.centralone_spending_enabled or coalesce(cfg.max_supplier_order_usdt,0)<=0 then return jsonb_build_object('status','paused'); end if;
 prior_candidate:=e.candidate_order_id;
 if e.match_count>1 then return jsonb_build_object('status','ambiguous_original'); end if;
 select array_agg(m.order_id) into candidate_ids from public.rs40_device_mobile_candidates(e.source_device_id,e.sender_phone,e.amount,e.received_at) m;
 -- Recover only the specifically reported expired reservation, with its original unique exact notice.
 if coalesce(cardinality(candidate_ids),0)=0 and e.match_count=1 and e.candidate_order_id is not null then
  select array_agg(r.id) into candidate_ids from public.rs5_orders r where r.id=e.candidate_order_id and r.code='RS-867EE3971DC4' and r.status='failed' and r.payment_status='unpaid' and r.admin_note='Tiempo de pago vencido: no se recibió comprobante en 20 minutos' and r.source_phone=e.sender_phone and r.amount=e.amount and e.received_at between r.created_at and r.expires_at;
 end if;
 if prior_candidate is not null and (coalesce(cardinality(candidate_ids),0)<>1 or candidate_ids[1]<>prior_candidate) then return jsonb_build_object('status','candidate_changed'); end if;
 update public.refills_pay_pilot_events set match_count=coalesce(cardinality(candidate_ids),0),candidate_order_id=case when cardinality(candidate_ids)=1 then candidate_ids[1] else null end where fingerprint=e.fingerprint;
 if coalesce(cardinality(candidate_ids),0)<>1 then return jsonb_build_object('status','ambiguous_or_unmatched'); end if;
 select * into o from public.rs5_orders where id=candidate_ids[1] for update;
 if not found or not (o.status='pending' or (o.status='uploading' and e.received_at<=o.expires_at) or (o.code='RS-867EE3971DC4' and o.status='failed' and o.admin_note='Tiempo de pago vencido: no se recibió comprobante en 20 minutos' and e.amount=o.amount and e.received_at<=o.expires_at)) or o.payment_status<>'unpaid' or o.payment_confirmed_at is not null or o.method<>'mobile' or o.currency<>'SM' or o.source_phone<>e.sender_phone or abs(o.amount-e.amount)>10 or (o.created_at>e.received_at and (o.created_at>e.received_at+interval '30 minutes' or o.amount<>e.amount)) then return jsonb_build_object('status','not_pending'); end if;
 if exists(select 1 from public.rs5_fulfillments where order_id=o.id) or exists(select 1 from public.refills_pay_auto_claims where order_id=o.id) then return jsonb_build_object('status','already_claimed'); end if;
 if exists(select 1 from public.refills_pay_pilot_events old where old.fingerprint<>e.fingerprint and public.rs40_device_owns_order(old.source_device_id,o.id) and old.sender_phone=e.sender_phone and abs(old.amount-o.amount)<=10 and old.received_at>=o.created_at-interval '30 minutes' and not exists(select 1 from public.refills_pay_auto_claims claimed where claimed.fingerprint=old.fingerprint)) then return jsonb_build_object('status','multiple_notices'); end if;
 select * into offer from public.rs5_offers where id=o.offer_id;
 if not found or offer.delivery_kind<>'topup' or offer.provider_name<>'centralone' or not offer.active or not offer.provider_in_stock or offer.provider_price_usdt<=0 or offer.provider_price_usdt>cfg.max_supplier_order_usdt then return jsonb_build_object('status','offer_review'); end if;
 select coalesce(sum(supplier_budget_usdt),0) into used from (select supplier_budget_usdt,claimed_at from public.refills_pay_auto_claims union all select supplier_budget_usdt,claimed_at from public.refills_pay_cup_auto_claims) claims where claimed_at>=date_trunc('day',now() at time zone 'America/Havana') at time zone 'America/Havana';
 if used+offer.provider_price_usdt>30 then return jsonb_build_object('status','daily_limit'); end if;
 insert into public.refills_pay_auto_claims(fingerprint,order_id,received_amount,expected_amount,supplier_budget_usdt) values(e.fingerprint,o.id,e.amount,o.amount,offer.provider_price_usdt);
 update public.rs5_orders set status='pending',payment_status='paid',payment_confirmed_at=now(),updated_at=now(),admin_note=concat_ws(' · ',nullif(admin_note,''),'Refills Pay: aviso SMS autenticado por dispositivo; recibido '||e.amount||' SM; pedido '||o.amount||' SM') where id=o.id and status=o.status and payment_status='unpaid';
 if not found then raise exception 'Order no longer payable'; end if;
 return jsonb_build_object('status','claimed','code',o.code);
end; $function$;

CREATE OR REPLACE FUNCTION public.rs_cup_claim_sms(p_method text, p_ref text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare e public.refills_pay_cup_events%rowtype; o public.rs5_orders%rowtype; cfg public.rs5_settings%rowtype; offer public.rs5_offers%rowtype; ids uuid[]; used numeric;
begin
 perform pg_advisory_xact_lock(710391825);
 select * into e from public.refills_pay_cup_events where method=p_method and transaction_ref=p_ref for update;
 if not found or not (e.auto_eligible or e.staff_eligible) then return jsonb_build_object('status','review_only'); end if;
 select * into cfg from public.rs5_settings where id=1;
 if not found or not cfg.accept_orders or not cfg.centralone_spending_enabled or coalesce(cfg.max_supplier_order_usdt,0)<=0 then return jsonb_build_object('status','paused'); end if;
 select array_agg(c.order_id) into ids from public.rs_cup_payment_candidates(p_method,p_ref) c;
 if coalesce(cardinality(ids),0)<>1 then return jsonb_build_object('status','review_only'); end if;
 select * into o from public.rs5_orders where id=ids[1] for update;
 if not found or o.status<>'pending' or o.payment_status<>'unpaid' or o.payment_confirmed_at is not null or o.currency<>'CUP' or o.method<>e.method or upper(o.payment_reference) is distinct from e.transaction_ref or o.amount<>e.amount or o.receipt_path is null then return jsonb_build_object('status','not_pending'); end if;
 if exists(select 1 from public.rs5_fulfillments where order_id=o.id) or exists(select 1 from public.refills_pay_cup_auto_claims where order_id=o.id or (method=e.method and transaction_ref=e.transaction_ref)) then return jsonb_build_object('status','already_claimed'); end if;
 select * into offer from public.rs5_offers where id=o.offer_id;
 if not found or offer.delivery_kind<>'topup' or offer.provider_name<>'centralone' or not offer.active or not offer.provider_in_stock or offer.provider_price_usdt<=0 or offer.provider_price_usdt>cfg.max_supplier_order_usdt then return jsonb_build_object('status','offer_review'); end if;
 select coalesce(sum(supplier_budget_usdt),0) into used from (select supplier_budget_usdt,claimed_at from public.refills_pay_auto_claims union all select supplier_budget_usdt,claimed_at from public.refills_pay_cup_auto_claims) claims where claimed_at>=date_trunc('day',now() at time zone 'America/Havana') at time zone 'America/Havana';
 if used+offer.provider_price_usdt>30 then return jsonb_build_object('status','daily_limit'); end if;
 insert into public.refills_pay_cup_auto_claims(method,transaction_ref,order_id,received_amount,supplier_budget_usdt) values(e.method,e.transaction_ref,o.id,e.amount,offer.provider_price_usdt);
 update public.rs5_orders set payment_status='paid',payment_confirmed_at=now(),updated_at=now(),admin_note=concat_ws(' · ',nullif(admin_note,''),'Refills Pay: aviso CUP autenticado; referencia e importe exactos') where id=o.id and status='pending' and payment_status='unpaid';
 if not found then raise exception 'Order no longer payable'; end if;
 return jsonb_build_object('status','claimed','code',o.code);
end; $function$;
revoke all on function public.rs40_device_mobile_candidates(uuid,text,numeric,timestamptz),public.rs_refills_pay_claim_sms(text),public.rs_cup_claim_sms(text,text) from public,anon,authenticated;
grant execute on function public.rs40_device_mobile_candidates(uuid,text,numeric,timestamptz),public.rs_refills_pay_claim_sms(text),public.rs_cup_claim_sms(text,text) to service_role;
