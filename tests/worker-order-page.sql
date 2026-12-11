begin;
set local role service_role;
do $$
declare w uuid;x jsonb;y jsonb;expected bigint;code text;day date;
begin
 select user_id into w from public.rs40_staff_members where active and user_id<>owner_user_id limit 1;
 if w is null then raise exception 'Need an authorized worker for integration test';end if;
 select o.code,(o.created_at at time zone 'America/Havana')::date into code,day from public.rs5_orders o order by o.created_at asc limit 1;
 x:=public.rs40_worker_order_page(w,code,'all',day,day,'recent',0);
 if (x->>'total')::integer<>1 then raise exception 'Full history search or inclusive date filtering failed';end if;
 x:=public.rs40_worker_order_page(w,'','all',null,null,'recent',0);y:=public.rs40_worker_order_page(w,'','all',null,null,'recent',25);
 if exists(select 1 from jsonb_array_elements(x->'orders') a join jsonb_array_elements(y->'orders') b on a->>'id'=b->>'id') then raise exception 'Pagination repeated orders';end if;
 x:=public.rs40_worker_order_page(w,'','pending');select count(*) into expected from public.rs5_orders where status in ('pending','uploading') and payment_status<>'paid';if (x->>'total')::bigint<>expected then raise exception 'Waiting payment queue mismatch';end if;
 x:=public.rs40_worker_order_page(w,'','failed');select count(*) into expected from public.rs5_orders where status='partially_completed' or payment_status='paid' and status in ('failed','rejected');if (x->>'total')::bigint<>expected then raise exception 'Incident queue mismatch';end if;
 update public.rs40_staff_members set permissions=permissions||'{"orders":false}'::jsonb where user_id=w;
 x:=public.rs40_worker_order_page(w);select count(*) into expected from public.rs40_payment_assignments where worker_user_id=w;if (x->>'total')::bigint<>expected then raise exception 'Restricted scope mismatch';end if;
end $$;
rollback;
