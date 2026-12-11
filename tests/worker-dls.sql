-- All changes roll back. No supplier is called and no purchase is made.
begin;
set local role service_role;
do $$
declare w uuid; customer uuid; offer uuid; test_id uuid; r jsonb; stamp timestamptz:=now();
begin
 select user_id into w from public.rs40_staff_members where active and user_id<>owner_user_id limit 1;
 select user_id,offer_id into customer,offer from public.rs5_orders order by created_at desc limit 1;
 if w is null or customer is null then raise exception 'An existing authorized worker and customer are needed';end if;
 update public.rs40_staff_members set permissions='{"orders":true,"fulfill":true,"customers":true}' where user_id=w;
 insert into public.rs22_dls_requests(user_id,offer_id,offer_name,method,amount,currency,status,google_link,google_link_updated_at) values(customer,offer,'TEST transactional DLS','sm',123,'SM','pending','https://play.app.goo.gl/TESTCODE12345',stamp) returning rs22_dls_requests.id into test_id;
 r:=public.rs40_worker_dls_action(w,test_id,'accepted',stamp::text,false,false);if r->>'error'<>'review_link' then raise exception 'Unreviewed link accepted';end if;
 r:=public.rs40_worker_dls_action(w,test_id,'accepted',(stamp-interval '1 hour')::text,true,false);if r->>'error'<>'link_changed' then raise exception 'Changed link accepted';end if;
 r:=public.rs40_worker_dls_action(w,test_id,'accepted',stamp::text,true,false);if r->>'status'<>'accepted' then raise exception 'Reviewed link not accepted: %',r;end if;
 r:=public.rs40_worker_dls_action(w,test_id,'completed','',false,true);if r->>'error'<>'payment_or_delivery_unconfirmed' then raise exception 'Unpaid DLS completed';end if;
 update public.rs22_dls_requests set payment_status='paid',payment_confirmed_at=now() where rs22_dls_requests.id=test_id;
 r:=public.rs40_worker_dls_action(w,test_id,'rejected');if r->>'error'<>'cannot_reject' then raise exception 'Paid DLS rejected';end if;
 r:=public.rs40_worker_dls_action(w,test_id,'completed','',false,false);if r->>'error'<>'payment_or_delivery_unconfirmed' then raise exception 'Delivery confirmation missing';end if;
 r:=public.rs40_worker_dls_action(w,test_id,'completed','',false,true);if r->>'status'<>'completed' then raise exception 'Paid delivery could not complete: %',r;end if;
 if not exists(select 1 from public.rs40_staff_audit where actor_user_id=w and target_id=test_id::text and action='dls_completed') then raise exception 'Missing owner audit';end if;
 r:=public.rs40_worker_dls_action(w,test_id,'completed','',false,true);if r->>'error'<>'payment_or_delivery_unconfirmed' then raise exception 'Repeated completion accepted';end if;
 update public.rs40_staff_members set permissions='{}' where user_id=w;
 r:=public.rs40_worker_dls_page(w);if r->>'error'<>'forbidden' then raise exception 'Missing orders permission bypassed';end if;
 r:=public.rs40_worker_dls_action(w,test_id,'remind');if r->>'error'<>'forbidden' then raise exception 'Missing permissions bypassed';end if;
 update public.rs40_staff_members set permissions='{"orders":true,"fulfill":true}',active=false where user_id=w;
 r:=public.rs40_worker_dls_action(w,test_id,'remind');if r->>'error'<>'forbidden' then raise exception 'Revoked worker allowed';end if;
end $$;
rollback;
