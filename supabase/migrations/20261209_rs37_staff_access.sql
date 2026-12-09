-- Additive staging migration: does not change current payment routing.
begin;
create table public.rs37_staff_access (
 user_id uuid primary key references auth.users(id) on delete cascade,
 active boolean not null default false,
 can_receive boolean not null default false,
 can_view_transfers boolean not null default false,
 created_at timestamptz not null default now()
);
create table public.rs37_staff_destinations (
 user_id uuid primary key references public.rs37_staff_access(user_id) on delete cascade,
 mobile_phone text not null default '' check (mobile_phone='' or mobile_phone ~ '^[56][0-9]{7}$'),
 wallet_phone text not null default '' check (wallet_phone='' or wallet_phone ~ '^[56][0-9]{7}$'),
 card_number text not null default '' check (card_number='' or card_number ~ '^[0-9]{16}$'),
 confirm_phone text not null default '' check (confirm_phone='' or confirm_phone ~ '^[56][0-9]{7}$')
);
alter table public.rs37_staff_access enable row level security;
alter table public.rs37_staff_destinations enable row level security;
revoke all on public.rs37_staff_access,public.rs37_staff_destinations from public,anon,authenticated;
grant select,insert,update,delete on public.rs37_staff_access,public.rs37_staff_destinations to authenticated;
grant all on public.rs37_staff_access,public.rs37_staff_destinations to service_role;
create policy owner_access on public.rs37_staff_access for all to authenticated
 using ((select auth.jwt()->'app_metadata'->>'role')='refills_admin')
 with check ((select auth.jwt()->'app_metadata'->>'role')='refills_admin');
create policy self_access on public.rs37_staff_access for select to authenticated
 using (user_id=(select auth.uid()) and active);
create policy owner_destinations on public.rs37_staff_destinations for all to authenticated
 using ((select auth.jwt()->'app_metadata'->>'role')='refills_admin')
 with check ((select auth.jwt()->'app_metadata'->>'role')='refills_admin');
create policy own_destinations on public.rs37_staff_destinations for all to authenticated
 using (user_id=(select auth.uid()) and exists(select 1 from public.rs37_staff_access a where a.user_id=(select auth.uid()) and a.active and a.can_receive))
 with check (user_id=(select auth.uid()) and exists(select 1 from public.rs37_staff_access a where a.user_id=(select auth.uid()) and a.active and a.can_receive));
-- A deliberately limited read-only view; guard applied before exposing rows.
create view public.rs37_transfer_feed with (security_barrier=true) as
select 'sm'::text as method, right(fingerprint,6) as reference_suffix, amount, sms_at, received_at
from public.refills_pay_pilot_events
where (select auth.uid()) is not null and ((select auth.jwt()->'app_metadata'->>'role')='refills_admin' or exists(select 1 from public.rs37_staff_access a where a.user_id=(select auth.uid()) and a.active and a.can_view_transfers))
union all
select method,right(transaction_ref,6),amount,sms_at,received_at
from public.refills_pay_cup_events
where (select auth.uid()) is not null and ((select auth.jwt()->'app_metadata'->>'role')='refills_admin' or exists(select 1 from public.rs37_staff_access a where a.user_id=(select auth.uid()) and a.active and a.can_view_transfers));
revoke all on public.rs37_transfer_feed from public,anon,authenticated;
grant select on public.rs37_transfer_feed to authenticated;
commit;
