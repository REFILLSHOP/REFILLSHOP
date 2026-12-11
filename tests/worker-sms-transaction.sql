-- Integration test: rolls back every fixture and never calls a supplier or sends money.
begin;
set local role service_role;
do $$
declare own uuid; worker uuid; customer uuid; d uuid; other_d uuid; l uuid; oid uuid; cup_oid uuid; cup_l uuid; fp text; ref text; row public.rs5_orders%rowtype; result jsonb; n integer;
begin
 select user_id into own from public.rs40_staff_members where user_id=owner_user_id and active limit 1;
 select user_id into worker from public.rs40_staff_members where user_id<>owner_user_id and active limit 1;
 if own is null or worker is null then raise exception 'Need an owner and an existing authorized worker';end if;
 select o.* into row from public.rs5_orders o join public.rs5_offers f on f.id=o.offer_id where f.delivery_kind='topup' and f.provider_name='centralone' and f.active and f.provider_in_stock and f.provider_price_usdt>0 order by o.created_at desc limit 1;
 if row.id is null then raise exception 'Need an existing eligible offer for test';end if;
 customer:=row.user_id;
 update public.rs5_settings set accept_orders=true,centralone_spending_enabled=true,max_supplier_order_usdt=100,card_enabled=true,transfermovil_auto_enabled=true where id=1;
 insert into public.rs40_payment_devices(user_id,label,token_hash,active) values(worker,'Transactional test',encode(extensions.digest(gen_random_uuid()::text,'sha256'),'hex'),true) returning id into d;
 insert into public.rs40_payment_devices(user_id,label,token_hash,active) values(own,'Transactional other phone',encode(extensions.digest(gen_random_uuid()::text,'sha256'),'hex'),true) returning id into other_d;
 insert into public.rs5_orders(code,user_id,client_request_id,game_id,offer_id,game_name,offer_name,player_id,method,source_phone,amount,currency,status,payment_status,receipt_path,expires_at)
 values('RS-TEST'||upper(replace(gen_random_uuid()::text,'-','')),customer,gen_random_uuid(),row.game_id,row.offer_id,row.game_name,row.offer_name,'TEST','mobile','59999997',89791,'SM','pending','unpaid','transaction-test',now()+interval '30 minutes') returning id into oid;
 insert into public.rs40_payment_leases(customer_user_id,worker_user_id,payment_method,token_hash,recipient_snapshot,expires_at,order_id) values(customer,worker,'mobile',encode(extensions.digest(gen_random_uuid()::text,'sha256'),'hex'),'{"receiverPhone":"50000000"}',now()+interval '30 minutes',oid) returning id into l;
 insert into public.rs40_payment_assignments(order_id,customer_user_id,worker_user_id,payment_method,recipient_snapshot,payment_lease_id) values(oid,customer,worker,'mobile','{"receiverPhone":"50000000"}',l);
 select count(*) into n from public.rs40_device_mobile_candidates(other_d,'59999997',89791,now());if n<>0 then raise exception 'Wrong device matched worker order';end if;
 select count(*) into n from public.rs40_device_mobile_candidates(d,'59999997',89791,now());if n<>1 then raise exception 'Correct worker device did not match';end if;
 fp:=encode(extensions.digest(gen_random_uuid()::text,'sha256'),'hex');
 insert into public.refills_pay_pilot_events(fingerprint,sender_phone,amount,sms_at,candidate_order_id,match_count,auto_eligible,staff_eligible,source_device_id) values(fp,'59999997',89791,now(),oid,1,false,true,d);
 if public.rs_sm_reconcile_next() is distinct from fp then raise exception 'Worker SMS missing from retry queue';end if;
 result:=public.rs_refills_pay_claim_sms(fp);if result->>'status'<>'claimed' then raise exception 'Worker mobile payment not confirmed: %',result;end if;
 if not exists(select 1 from public.rs5_orders where id=oid and payment_status='paid') then raise exception 'Mobile order remained unpaid';end if;
 result:=public.rs_refills_pay_claim_sms(fp);if result->>'status'<>'already_claimed' then raise exception 'Mobile replay not rejected';end if;
 ref:='FLOW'||upper(replace(gen_random_uuid()::text,'-',''));
 insert into public.rs5_orders(code,user_id,client_request_id,game_id,offer_id,game_name,offer_name,player_id,method,amount,currency,status,payment_status,payment_reference,receipt_path,expires_at)
 values('RS-TEST'||upper(replace(gen_random_uuid()::text,'-','')),customer,gen_random_uuid(),row.game_id,row.offer_id,row.game_name,row.offer_name,'TEST','card',89792,'CUP','pending','unpaid',ref,'transaction-test',now()+interval '30 minutes') returning id into cup_oid;
 insert into public.rs40_payment_leases(customer_user_id,worker_user_id,payment_method,token_hash,recipient_snapshot,expires_at,order_id) values(customer,worker,'card',encode(extensions.digest(gen_random_uuid()::text,'sha256'),'hex'),'{"receiverAccount":"9876543210987654"}',now()+interval '30 minutes',cup_oid) returning id into cup_l;
 insert into public.rs40_payment_assignments(order_id,customer_user_id,worker_user_id,payment_method,recipient_snapshot,payment_lease_id) values(cup_oid,customer,worker,'card','{"receiverAccount":"9876543210987654"}',cup_l);
 insert into public.refills_pay_cup_events(method,transaction_ref,amount,sms_at,receiver_account,auto_eligible,staff_eligible,source_device_id) values('card',ref,89792,now(),'1111222233334444',false,true,d);
 select count(*) into n from public.rs_cup_payment_candidates('card',ref);if n<>0 then raise exception 'Wrong receiving card matched';end if;
 update public.refills_pay_cup_events set receiver_account='9876543210987654',source_device_id=other_d where transaction_ref=ref;
 select count(*) into n from public.rs_cup_payment_candidates('card',ref);if n<>0 then raise exception 'Wrong receiving phone matched card order';end if;
 update public.refills_pay_cup_events set source_device_id=d where transaction_ref=ref;
 result:=public.rs_cup_reconcile_next();if result->>'reference' is distinct from ref then raise exception 'Worker card SMS missing from retry queue: %',result;end if;
 result:=public.rs_cup_claim_sms('card',ref);if result->>'status'<>'claimed' then raise exception 'Worker card payment not confirmed: %',result;end if;
 if exists(select 1 from public.refills_pay_pilot_events where fingerprint=fp and auto_eligible) or exists(select 1 from public.refills_pay_cup_events where transaction_ref=ref and auto_eligible) then raise exception 'Worker notice became eligible for legacy deposits';end if;
 update public.rs40_payment_devices set active=false where id=d;
 if public.rs40_device_owns_order(d,oid) then raise exception 'Revoked device accepted';end if;
end $$;
rollback;
