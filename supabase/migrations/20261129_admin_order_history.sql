create or replace function public.rs_admin_order_history(p_query text default '',p_status text default '',p_game text default '',p_method text default '',p_from date default null,p_to date default null,p_offset integer default 0,p_limit integer default 20)
returns jsonb language sql stable set search_path='' as $$
with all_orders as (
 select 'order' as kind,o.id,o.created_at,o.status,o.payment_status,o.game_name as game,o.method,concat_ws(' ',o.code,o.game_name,o.offer_name,o.player_id,p.full_name,p.phone) as search
 from public.rs5_orders o left join public.rs5_profiles p on p.user_id=o.user_id
 where o.status<>'uploading' or (o.method='mobile' and o.source_phone is not null)
 union all
 select 'dls',d.id,d.created_at,d.status,case when d.status='completed' then 'paid' else 'unpaid' end,'Dream League Soccer',d.method,concat_ws(' ',d.id::text,'DLS Dream League Soccer',d.offer_name,p.full_name,p.phone,d.contact_phone)
 from public.rs22_dls_requests d left join public.rs5_profiles p on p.user_id=d.user_id
), filtered as (
 select * from all_orders where (coalesce(p_query,'')='' or strpos(lower(search),lower(left(p_query,80)))>0)
 and (coalesce(p_status,'') in ('','all') or (p_status='active' and status in ('pending','processing','partially_completed','uploading','accepted')) or (p_status='paid' and payment_status='paid') or (p_status='failed' and status in ('failed','rejected')) or status=p_status)
 and (coalesce(p_game,'')='' or game=p_game) and (coalesce(p_method,'')='' or method=p_method)
 and (p_from is null or (created_at at time zone 'America/Havana')::date>=p_from)
 and (p_to is null or (created_at at time zone 'America/Havana')::date<=p_to)
), page as (select kind,id,created_at from filtered order by created_at desc,id desc offset greatest(0,p_offset) limit least(50,greatest(1,p_limit)))
select jsonb_build_object('rows',coalesce((select jsonb_agg(page order by created_at desc,id desc) from page),'[]'::jsonb),'total',(select count(*) from filtered),'attention',(select count(*) from all_orders where status in ('pending','processing','partially_completed','uploading','accepted') or (status in ('failed','rejected') and payment_status='paid')),'games',coalesce((select jsonb_agg(game order by game) from (select distinct game from all_orders) g),'[]'::jsonb));
$$;
revoke all on function public.rs_admin_order_history(text,text,text,text,date,date,integer,integer) from public,anon,authenticated;
grant execute on function public.rs_admin_order_history(text,text,text,text,date,date,integer,integer) to service_role;
