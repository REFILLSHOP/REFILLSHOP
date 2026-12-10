
begin;
create table if not exists public.rs40_worker_notes(
 id uuid primary key default gen_random_uuid(),
 order_id uuid not null references public.rs5_orders(id) on delete cascade,
 author_user_id uuid not null references auth.users(id) on delete restrict,
 kind text not null check(kind in ('note','attention')),
 body text not null check(char_length(body) between 3 and 800),
 created_at timestamptz not null default now()
);
create index if not exists rs40_worker_notes_order_idx on public.rs40_worker_notes(order_id,created_at desc);
alter table public.rs40_worker_notes enable row level security;
revoke all on public.rs40_worker_notes from public,anon,authenticated;
grant select,insert on public.rs40_worker_notes to service_role;
create or replace function public.rs40_transfer_page(p_before timestamptz default null,p_key text default null,p_method text default null,p_search text default '',p_limit integer default 26)
returns table(event_key text,received_at timestamptz,event jsonb)
language sql stable security invoker set search_path='' as $$
with all_events as (
 select 'mobile:'||e.fingerprint as event_key,e.received_at,'mobile'::text as method,e.amount,
 e.sender_phone as sender,null::text as ref,null::text as receiver,e.source_device_id,e.sms_at,e.match_count,
 o.code as order_code,o.payment_status,o.status as order_status
 from public.refills_pay_pilot_events e left join public.rs5_orders o on o.id=e.candidate_order_id
 union all
 select 'cup:'||e.method||':'||e.transaction_ref,e.received_at,e.method,e.amount,
 null::text,e.transaction_ref,e.receiver_account,e.source_device_id,e.sms_at,0,null::text,null::text,null::text
 from public.refills_pay_cup_events e
)
select a.event_key,a.received_at,
 jsonb_build_object('id',a.event_key,'method',a.method,'amount',a.amount,
 'senderPhone',a.sender,'reference',a.ref,'receiverAccount',a.receiver,
 'receivedAt',a.received_at,'smsAt',a.sms_at,'device',coalesce(d.label,'Dispositivo'),
 'matchCount',a.match_count,'order',case when a.order_code is null then null else
 jsonb_build_object('code',a.order_code,'payment_status',a.payment_status,'status',a.order_status) end)
from all_events a left join public.rs40_payment_devices d on d.id=a.source_device_id
where (p_before is null or (a.received_at,a.event_key)<(p_before,p_key))
 and (p_method is null or a.method=p_method)
 and (coalesce(p_search,'')='' or concat_ws(' ',a.sender,a.ref,a.receiver,a.amount::text,a.order_code) ilike '%'||p_search||'%')
order by a.received_at desc,a.event_key desc
limit least(greatest(coalesce(p_limit,26),1),101)
$$;
revoke all on function public.rs40_transfer_page(timestamptz,text,text,text,integer) from public,anon,authenticated;
grant execute on function public.rs40_transfer_page(timestamptz,text,text,text,integer) to service_role;
commit;
