CREATE OR REPLACE FUNCTION public.rs_cup_reconcile_next()
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare e public.refills_pay_cup_events%rowtype;
begin
 select x.* into e from public.refills_pay_cup_events x where (x.auto_eligible or x.staff_eligible) and (select count(*) from public.rs_cup_payment_candidates(x.method,x.transaction_ref))=1 order by x.reconcile_checked_at asc nulls first,x.received_at asc limit 1 for update of x skip locked;
 if not found then return null; end if;
 update public.refills_pay_cup_events set reconcile_checked_at=now() where method=e.method and transaction_ref=e.transaction_ref;
 return jsonb_build_object('method',e.method,'reference',e.transaction_ref);
end; $function$;

CREATE OR REPLACE FUNCTION public.rs_sm_reconcile_next()
 RETURNS text
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare chosen text;
begin
 select e.fingerprint into chosen from public.refills_pay_pilot_events e
 cross join lateral (select count(*) n,(array_agg(c.order_id))[1] oid from public.rs40_device_mobile_candidates(e.source_device_id,e.sender_phone,e.amount,e.received_at) c) m
 join public.rs5_orders o on o.id=m.oid
 where (e.auto_eligible or e.staff_eligible) and e.received_at>=timestamptz '2026-11-27 19:19:00+00' and e.match_count<=1 and (e.candidate_order_id is null or e.candidate_order_id=o.id)
 and m.n=1 and o.payment_status='unpaid' and o.payment_confirmed_at is null and o.status in ('pending','uploading')
 and not exists(select 1 from public.refills_pay_auto_claims cl where cl.fingerprint=e.fingerprint or cl.order_id=o.id)
 and not exists(select 1 from public.rs5_fulfillments f where f.order_id=o.id)
 order by e.reconcile_checked_at asc nulls first,e.received_at asc limit 1 for update of e skip locked;
 if chosen is not null then update public.refills_pay_pilot_events set reconcile_checked_at=now() where fingerprint=chosen; end if;
 return chosen;
end; $function$;
