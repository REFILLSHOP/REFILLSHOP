-- Service-only workspace. The Edge Function supplies the authenticated account id.
create or replace function public.rs40_worker_workspace(p_user uuid,p_section text default 'summary',p_offset integer default 0,p_search text default '',p_days integer default 30)
returns jsonb language plpgsql stable security invoker set search_path='' as $$
declare own boolean; result jsonb; off integer:=greatest(0,least(coalesce(p_offset,0),100000)); since timestamptz:=now()-make_interval(days=>greatest(1,least(coalesce(p_days,30),365)));
begin
 if not exists(select 1 from public.rs40_staff_members where user_id=p_user and active) then return jsonb_build_object('error','not_staff');end if;
 select exists(select 1 from public.rs40_staff_members m where m.user_id=p_user and m.active and (m.owner_user_id=p_user or m.permissions->>case when p_section='customers' then 'customers' else 'orders' end='true')) into own;
 if p_section='summary' then
 with scoped as(select o.* from public.rs5_orders o left join public.rs40_payment_assignments a on a.order_id=o.id where own or a.worker_user_id=p_user),period as(select * from scoped where created_at>=since),totals as(select currency,sum(amount) as amount,count(*) as payments from period where payment_status='paid' group by currency),games as(select game_name,count(*) as orders from period group by game_name order by count(*) desc,game_name limit 5)
 select jsonb_build_object('periodDays',greatest(1,least(coalesce(p_days,30),365)),'total',(select count(*) from period),'customers',(select count(distinct user_id) from period),'completed',(select count(*) from period where status='completed'),'pending',(select count(*) from scoped where status in ('pending','uploading','processing','partially_completed')),'awaitingPayment',(select count(*) from scoped where status in ('pending','uploading') and payment_status<>'paid'),'processing',(select count(*) from scoped where status in ('processing','partially_completed')),'paidAwaiting',(select count(*) from scoped where payment_status='paid' and status in ('pending','uploading','processing','partially_completed')),'incidents',(select count(*) from scoped where status='partially_completed' or payment_status='paid' and status in ('failed','rejected')),'received',coalesce((select jsonb_agg(jsonb_build_object('currency',currency,'amount',amount,'payments',payments)) from totals),'[]'::jsonb),'games',coalesce((select jsonb_agg(jsonb_build_object('name',game_name,'orders',orders)) from games),'[]'::jsonb)) into result;
 elsif p_section='customers' then
 with customers as(select o.user_id,count(*) as orders,max(o.created_at) as last_order,count(*) filter(where o.status in ('pending','uploading','processing','partially_completed')) as pending from public.rs5_orders o left join public.rs40_payment_assignments a on a.order_id=o.id where own or a.worker_user_id=p_user group by o.user_id),matched as(select c.*,p.full_name,p.phone from customers c left join public.rs5_profiles p on p.user_id=c.user_id where coalesce(p_search,'')='' or concat_ws(' ',p.full_name,p.phone) ilike '%'||left(p_search,80)||'%'),page as(select * from matched order by last_order desc,user_id limit 25 offset off)
 select jsonb_build_object('total',(select count(*) from matched),'nextOffset',case when (select count(*) from matched)>off+25 then off+25 else null end,'customers',coalesce((select jsonb_agg(jsonb_build_object('name',coalesce(full_name,'Cliente'),'phone',phone,'orders',orders,'pending',pending,'lastOrder',last_order) order by last_order desc,user_id) from page),'[]'::jsonb)) into result;
 elsif p_section='activity' then
 with scoped as(select e.id,e.category,e.title,e.created_at,o.code from public.rs40_work_events e left join public.rs5_orders o on o.id=e.order_id where own or e.audience='staff' or exists(select 1 from public.rs40_payment_assignments a where a.order_id=e.order_id and a.worker_user_id=p_user)),page as(select * from scoped order by id desc limit 25 offset off)
 select jsonb_build_object('nextOffset',case when (select count(*) from scoped)>off+25 then off+25 else null end,'events',coalesce((select jsonb_agg(jsonb_build_object('id',id,'category',category,'title',title,'createdAt',created_at,'orderCode',code) order by id desc) from page),'[]'::jsonb)) into result;
 else return jsonb_build_object('error','invalid_section'); end if;
 return result;
end $$;
revoke all on function public.rs40_worker_workspace(uuid,text,integer,text,integer) from public,anon,authenticated;
grant execute on function public.rs40_worker_workspace(uuid,text,integer,text,integer) to service_role;

create or replace function public.rs40_worker_reply(p_user uuid,p_order uuid,p_body text)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare own boolean; thread public.rs32_support_threads%rowtype; body text:=btrim(coalesce(p_body,''));
begin
 select exists(select 1 from public.rs40_staff_members m where m.user_id=p_user and m.active and (m.owner_user_id=p_user or m.permissions->>'support'='true')) into own;
 if not own or not exists(select 1 from public.rs5_orders where id=p_order) then return jsonb_build_object('error','forbidden');end if;
 if char_length(body)<1 or char_length(body)>2000 then return jsonb_build_object('error','invalid_body');end if;
 select * into thread from public.rs32_support_threads where order_id=p_order order by updated_at desc,id desc limit 1 for update;
 if not found then return jsonb_build_object('error','no_conversation');end if;
 if exists(select 1 from public.rs40_worker_notes where order_id=p_order and author_user_id=p_user and created_at>now()-interval '2 seconds') then return jsonb_build_object('error','rate_limited');end if;
 insert into public.rs32_support_messages(thread_id,sender,body) values(thread.id,'admin',body);
 update public.rs32_support_threads set status='open',updated_at=now() where id=thread.id;
 insert into public.rs40_worker_notes(order_id,author_user_id,kind,body) values(p_order,p_user,'note',left('Respuesta al cliente: '||body,800));
 return jsonb_build_object('ok',true);
end $$;
revoke all on function public.rs40_worker_reply(uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.rs40_worker_reply(uuid,uuid,text) to service_role;
