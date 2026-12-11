create or replace function public.rs40_worker_order_page(p_user uuid,p_query text default '',p_filter text default 'all',p_from date default null,p_to date default null,p_sort text default 'recent',p_offset integer default 0)
returns jsonb language plpgsql stable security invoker set search_path='' as $$
declare wide boolean; result jsonb; off integer:=greatest(0,least(coalesce(p_offset,0),100000));
begin
 if not exists(select 1 from public.rs40_staff_members where user_id=p_user and active) then return jsonb_build_object('error','not_staff');end if;
 select user_id=owner_user_id or permissions->>'orders'='true' into wide from public.rs40_staff_members where user_id=p_user and active;
 with scoped as(select o.*,a.recipient_snapshot from public.rs5_orders o left join public.rs40_payment_assignments a on a.order_id=o.id where wide or a.worker_user_id=p_user),filtered as(
 select * from scoped o where
 (coalesce(p_query,'')='' or concat_ws(' ',o.code,o.game_name,o.offer_name,o.player_id,o.source_phone) ilike '%'||left(p_query,80)||'%')
 and (p_from is null or (o.created_at at time zone 'America/Havana')::date>=p_from)
 and (p_to is null or (o.created_at at time zone 'America/Havana')::date<=p_to)
 and (p_filter='all' or p_filter='pending' and o.status in ('pending','uploading') and o.payment_status<>'paid'
 or p_filter='paid' and o.payment_status='paid' and o.status in ('pending','uploading','processing','partially_completed')
 or p_filter='processing' and o.status in ('processing','partially_completed')
 or p_filter='completed' and o.status='completed'
 or p_filter='failed' and (o.status='partially_completed' or o.payment_status='paid' and o.status in ('failed','rejected')))
 ),page as(select * from filtered order by case when p_sort='amount' then amount end desc nulls last,case when p_sort='oldest' then created_at end asc nulls last,case when p_sort<>'oldest' then created_at end desc nulls last,id desc limit 25 offset off)
 select jsonb_build_object('total',(select count(*) from filtered),'nextOffset',case when (select count(*) from filtered)>off+25 then off+25 else null end,'orders',coalesce((select jsonb_agg(jsonb_build_object('id',id,'code',code,'game_name',game_name,'offer_name',offer_name,'player_id',player_id,'source_phone',source_phone,'method',method,'amount',amount,'currency',currency,'status',status,'payment_status',payment_status,'created_at',created_at,'updated_at',updated_at,'recipient',recipient_snapshot)) from page),'[]'::jsonb)) into result;
 return result;
end $$;
revoke all on function public.rs40_worker_order_page(uuid,text,text,date,date,text,integer) from public,anon,authenticated;
grant execute on function public.rs40_worker_order_page(uuid,text,text,date,date,text,integer) to service_role;
