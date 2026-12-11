alter table public.rs40_staff_members add column if not exists permissions jsonb not null default '{"orders":true,"support":true,"customers":true,"fulfill":true,"tickets":true}'::jsonb;
create table if not exists public.rs40_staff_audit(
 id bigint generated always as identity primary key,
 actor_user_id uuid not null references auth.users(id),
 action text not null,
 target_id text not null default '',
 details jsonb not null default '{}'::jsonb,
 created_at timestamptz not null default now()
);
alter table public.rs40_staff_audit enable row level security;
revoke all on public.rs40_staff_audit from public,anon,authenticated;
grant select,insert on public.rs40_staff_audit to service_role;
grant usage,select on sequence public.rs40_staff_audit_id_seq to service_role;
create index if not exists rs40_staff_audit_actor_idx on public.rs40_staff_audit(actor_user_id,created_at desc);
create or replace function public.rs40_staff_support_action(p_user uuid,p_thread uuid,p_body text default '',p_close boolean default false)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare t public.rs32_support_threads%rowtype; body text:=btrim(coalesce(p_body,''));
begin
 if not exists(select 1 from public.rs40_staff_members where user_id=p_user and active and (user_id=owner_user_id or permissions->>'support'='true')) then return jsonb_build_object('error','forbidden');end if;
 select * into t from public.rs32_support_threads where id=p_thread for update;
 if not found then return jsonb_build_object('error','not_found');end if;
 if not p_close and (length(body)<1 or length(body)>2000) then return jsonb_build_object('error','invalid_body');end if;
 if exists(select 1 from public.rs40_staff_audit where actor_user_id=p_user and action='support_reply' and created_at>now()-interval '2 seconds') then return jsonb_build_object('error','rate_limited');end if;
 if not p_close then insert into public.rs32_support_messages(thread_id,sender,body) values(t.id,'admin',body);end if;
 update public.rs32_support_threads set status=case when p_close then 'closed' else 'open' end,updated_at=now() where id=t.id;
 insert into public.rs40_staff_audit(actor_user_id,action,target_id,details) values(p_user,case when p_close then 'support_close' else 'support_reply' end,t.id::text,jsonb_build_object('orderId',t.order_id));
 return jsonb_build_object('ok',true);
end $$;
create or replace function public.rs40_staff_ticket_action(p_user uuid,p_ticket uuid,p_reply text,p_status text)
returns jsonb language plpgsql security invoker set search_path='' as $$
begin
 if not exists(select 1 from public.rs40_staff_members where user_id=p_user and active and (user_id=owner_user_id or permissions->>'tickets'='true')) then return jsonb_build_object('error','forbidden');end if;
 if p_status not in ('answered','closed') or length(btrim(coalesce(p_reply,'')))<1 or length(p_reply)>2000 then return jsonb_build_object('error','invalid_reply');end if;
 update public.rs15_tickets set reply=btrim(p_reply),status=p_status,updated_at=now() where id=p_ticket;
 if not found then return jsonb_build_object('error','not_found');end if;
 insert into public.rs40_staff_audit(actor_user_id,action,target_id) values(p_user,'ticket_'||p_status,p_ticket::text);
 return jsonb_build_object('ok',true);
end $$;
revoke all on function public.rs40_staff_support_action(uuid,uuid,text,boolean),public.rs40_staff_ticket_action(uuid,uuid,text,text) from public,anon,authenticated;
grant execute on function public.rs40_staff_support_action(uuid,uuid,text,boolean),public.rs40_staff_ticket_action(uuid,uuid,text,text) to service_role;
