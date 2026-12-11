-- Service-only DLS operations; the authenticated account is supplied by rs40-staff.
create or replace function public.rs40_worker_dls_page(p_user uuid,p_query text default '',p_status text default 'active',p_offset integer default 0)
returns jsonb language plpgsql stable security invoker set search_path='' as $$
declare m public.rs40_staff_members%rowtype; result jsonb; off integer:=greatest(0,least(coalesce(p_offset,0),100000));
begin
 select * into m from public.rs40_staff_members where user_id=p_user and active;
 if not found or not (m.user_id=m.owner_user_id or coalesce(m.permissions->>'orders','false')='true') then return jsonb_build_object('error','forbidden');end if;
 with filtered as(select d.*,p.full_name,p.phone from public.rs22_dls_requests d left join public.rs5_profiles p on p.user_id=d.user_id where
 (p_status='all' or p_status='active' and d.status in ('pending','accepted') or d.status=p_status)
 and (coalesce(p_query,'')='' or concat_ws(' ',d.id,d.offer_name,d.source_phone,d.payment_reference,case when m.user_id=m.owner_user_id or coalesce(m.permissions->>'customers','false')='true' then concat_ws(' ',p.full_name,p.phone,d.contact_phone) else '' end) ilike '%'||left(p_query,80)||'%')),
 page as(select * from filtered order by created_at desc,id desc limit 25 offset off)
 select jsonb_build_object('total',(select count(*) from filtered),'nextOffset',case when (select count(*) from filtered)>off+25 then off+25 else null end,'requests',coalesce((select jsonb_agg(jsonb_build_object('id',id,'offer_name',offer_name,'method',method,'amount',amount,'currency',currency,'status',status,'payment_status',payment_status,'payment_confirmed_at',payment_confirmed_at,'created_at',created_at,'updated_at',updated_at,'source_phone',source_phone,'payment_reference',payment_reference,'google_link_updated_at',google_link_updated_at,'google_link',case when m.user_id=m.owner_user_id or coalesce(m.permissions->>'fulfill','false')='true' then google_link else null end,'customerName',case when m.user_id=m.owner_user_id or coalesce(m.permissions->>'customers','false')='true' then coalesce(full_name,'Cliente') else 'Cliente' end,'contactPhone',case when m.user_id=m.owner_user_id or coalesce(m.permissions->>'customers','false')='true' then coalesce(contact_phone,phone) else null end) order by created_at desc,id desc) from page),'[]'::jsonb)) into result;
 return result;
end $$;

create or replace function public.rs40_worker_dls_action(p_user uuid,p_id uuid,p_action text,p_link_updated text default '',p_confirm_match boolean default false,p_confirm_delivered boolean default false)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare m public.rs40_staff_members%rowtype; d public.rs22_dls_requests%rowtype; next_status text;
begin
 select * into m from public.rs40_staff_members where user_id=p_user for update;
 if not found or not m.active or not (m.user_id=m.owner_user_id or coalesce(m.permissions->>'orders','false')='true' and coalesce(m.permissions->>'fulfill','false')='true') then return jsonb_build_object('error','forbidden');end if;
 if p_action is null or p_action not in ('accepted','rejected','remind','completed') then return jsonb_build_object('error','invalid_action');end if;
 select * into d from public.rs22_dls_requests where id=p_id for update;
 if not found then return jsonb_build_object('error','not_found');end if;
 if p_action='accepted' then
  if d.status<>'pending' then return jsonb_build_object('error','already_handled');end if;
  if not coalesce(p_confirm_match,false) or coalesce(d.google_link,'')!~'^https://play[.]app[.]goo[.]gl/[A-Za-z0-9_-]{8,128}$' then return jsonb_build_object('error','review_link');end if;
  if d.google_link_updated_at is null or p_link_updated='' or d.google_link_updated_at<>p_link_updated::timestamptz or d.google_link_updated_at<now()-interval '24 hours' then return jsonb_build_object('error','link_changed');end if;
 elsif p_action='rejected' then
  if d.status not in ('pending','accepted') or d.payment_status='paid' then return jsonb_build_object('error','cannot_reject');end if;
 elsif p_action='completed' then
  if d.status<>'accepted' or d.payment_status<>'paid' or d.payment_confirmed_at is null or not coalesce(p_confirm_delivered,false) then return jsonb_build_object('error','payment_or_delivery_unconfirmed');end if;
 else
  if d.status<>'accepted' then return jsonb_build_object('error','already_handled');end if;
 end if;
 next_status:=case when p_action='remind' then 'accepted' else p_action end;
 update public.rs22_dls_requests set status=next_status,updated_at=now(),google_link_reviewed_at=case when p_action='accepted' then now() else google_link_reviewed_at end where id=d.id;
 insert into public.rs40_staff_audit(actor_user_id,action,target_id,details) values(p_user,'dls_'||p_action,d.id,jsonb_build_object('previousStatus',d.status,'status',next_status,'offer',d.offer_name));
 return jsonb_build_object('ok',true,'status',next_status);
end $$;
revoke all on function public.rs40_worker_dls_page(uuid,text,text,integer),public.rs40_worker_dls_action(uuid,uuid,text,text,boolean,boolean) from public,anon,authenticated;
grant execute on function public.rs40_worker_dls_page(uuid,text,text,integer),public.rs40_worker_dls_action(uuid,uuid,text,text,boolean,boolean) to service_role;
