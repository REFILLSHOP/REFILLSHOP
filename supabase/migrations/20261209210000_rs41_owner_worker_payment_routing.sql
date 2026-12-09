-- Owner-controlled worker access and worker-routed local payments.
-- The existing rs40 foundation tables are locked behind the authenticated staff API.
begin;

do $$
declare owner_id uuid; owner_count integer;
begin
  select count(*)::integer, (array_agg(id))[1]
    into owner_count, owner_id
    from auth.users
   where raw_app_meta_data->>'role' = 'refills_admin';
  if owner_count <> 1 then
    raise exception 'Expected exactly one Refills Shop owner account; found %', owner_count;
  end if;
  alter table public.rs40_staff_members add column if not exists owner_user_id uuid;
  update public.rs40_staff_members set owner_user_id = owner_id where owner_user_id is null;
  alter table public.rs40_staff_members alter column owner_user_id set not null;
  if not exists (select 1 from pg_constraint where conname='rs40_staff_members_owner_user_id_fkey') then
    alter table public.rs40_staff_members add constraint rs40_staff_members_owner_user_id_fkey
      foreign key (owner_user_id) references auth.users(id) on delete cascade;
  end if;
  insert into public.rs40_staff_members(user_id, owner_user_id, active, can_view_transfers)
  values(owner_id, owner_id, true, true)
  on conflict (user_id) do update set owner_user_id=excluded.owner_user_id, active=true, can_view_transfers=true, updated_at=now();
end $$;

create table if not exists public.rs40_staff_invites (
  id uuid primary key default gen_random_uuid(),
  owner_user_id uuid not null references auth.users(id) on delete cascade,
  code_hash text not null unique check (code_hash ~ '^[0-9a-f]{64}$'),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  claimed_by uuid references auth.users(id) on delete set null,
  claimed_at timestamptz
);
create index if not exists rs40_staff_invites_owner_idx on public.rs40_staff_invites(owner_user_id, created_at desc);

create table if not exists public.rs40_worker_payment_methods (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  payment_method text not null check (payment_method in ('mobile','wallet','card')),
  receiver_name text not null check (char_length(receiver_name) between 2 and 100),
  receiver_phone text not null default '' check (char_length(receiver_phone) <= 40),
  receiver_account text not null default '' check (char_length(receiver_account) <= 40),
  confirmation_phone text not null default '' check (char_length(confirmation_phone) <= 40),
  active boolean not null default true,
  updated_at timestamptz not null default now(),
  unique(user_id, payment_method)
);
create index if not exists rs40_worker_payment_methods_active_idx on public.rs40_worker_payment_methods(payment_method, active, user_id);

create table if not exists public.rs40_payment_leases (
  id uuid primary key default gen_random_uuid(),
  customer_user_id uuid not null references auth.users(id) on delete cascade,
  worker_user_id uuid not null references auth.users(id) on delete restrict,
  payment_method text not null check (payment_method in ('mobile','wallet','card')),
  token_hash text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
  recipient_snapshot jsonb not null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  order_id uuid unique references public.rs5_orders(id) on delete cascade
);
create index if not exists rs40_payment_leases_customer_idx on public.rs40_payment_leases(customer_user_id, created_at desc);
create index if not exists rs40_payment_leases_expiry_idx on public.rs40_payment_leases(expires_at) where order_id is null;

create table if not exists public.rs40_payment_assignments (
  order_id uuid primary key references public.rs5_orders(id) on delete cascade,
  customer_user_id uuid not null references auth.users(id) on delete cascade,
  worker_user_id uuid not null references auth.users(id) on delete restrict,
  payment_method text not null check (payment_method in ('mobile','wallet','card')),
  recipient_snapshot jsonb not null,
  payment_lease_id uuid not null unique references public.rs40_payment_leases(id) on delete restrict,
  created_at timestamptz not null default now()
);
create index if not exists rs40_payment_assignments_worker_idx on public.rs40_payment_assignments(worker_user_id, created_at desc);

create table if not exists public.rs40_device_pairing_codes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  code_hash text not null unique check (code_hash ~ '^[0-9a-f]{64}$'),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  used_at timestamptz
);
create index if not exists rs40_device_pairing_codes_expiry_idx on public.rs40_device_pairing_codes(expires_at) where used_at is null;

alter table public.rs40_staff_members enable row level security;
alter table public.rs40_worker_payment_details enable row level security;
alter table public.rs40_payment_devices enable row level security;
alter table public.rs40_staff_invites enable row level security;
alter table public.rs40_worker_payment_methods enable row level security;
alter table public.rs40_payment_leases enable row level security;
alter table public.rs40_payment_assignments enable row level security;
alter table public.rs40_device_pairing_codes enable row level security;
revoke all on public.rs40_staff_members, public.rs40_worker_payment_details, public.rs40_payment_devices,
  public.rs40_staff_invites, public.rs40_worker_payment_methods, public.rs40_payment_leases,
  public.rs40_payment_assignments, public.rs40_device_pairing_codes from anon, authenticated;
grant all on public.rs40_staff_members, public.rs40_worker_payment_details, public.rs40_payment_devices,
  public.rs40_staff_invites, public.rs40_worker_payment_methods, public.rs40_payment_leases,
  public.rs40_payment_assignments, public.rs40_device_pairing_codes to service_role;

create or replace function public.rs40_claim_staff_invite(p_user uuid, p_code_hash text)
returns jsonb language plpgsql security invoker set search_path = ''
as $$
declare invitation public.rs40_staff_invites%rowtype;
begin
  update public.rs40_staff_invites
     set claimed_by=p_user, claimed_at=now()
   where code_hash=p_code_hash and claimed_by is null and expires_at>now()
   returning * into invitation;
  if not found then return jsonb_build_object('ok',false); end if;
  insert into public.rs40_staff_members(user_id, owner_user_id, active, can_view_transfers)
  values(p_user, invitation.owner_user_id, true, true)
  on conflict(user_id) do update set owner_user_id=excluded.owner_user_id, active=true, can_view_transfers=true, updated_at=now();
  return jsonb_build_object('ok',true,'owner_user_id',invitation.owner_user_id);
end $$;

create or replace function public.rs40_create_payment_lease(p_customer uuid, p_method text, p_token_hash text)
returns jsonb language plpgsql security invoker set search_path = ''
as $$
declare chosen record; lease_id uuid;
begin
  if p_method not in ('mobile','wallet','card') then return jsonb_build_object('ok',false,'reason','invalid_method'); end if;
  select m.user_id, pm.payment_method, pm.receiver_name, pm.receiver_phone, pm.receiver_account, pm.confirmation_phone
    into chosen
    from public.rs40_staff_members m
    join public.rs40_worker_payment_methods pm on pm.user_id=m.user_id and pm.payment_method=p_method and pm.active
   where m.active and exists (
     select 1 from public.rs40_payment_devices d
      where d.user_id=m.user_id and d.active and d.online_until>now()
   )
   order by (select count(*) from public.rs40_payment_assignments a
              where a.worker_user_id=m.user_id and a.created_at>now()-interval '1 day'),
            m.user_id
   limit 1 for update of m skip locked;
  if not found then return jsonb_build_object('ok',false,'reason','no_worker_online'); end if;
  insert into public.rs40_payment_leases(customer_user_id,worker_user_id,payment_method,token_hash,recipient_snapshot,expires_at)
  values(p_customer,chosen.user_id,p_method,p_token_hash,
    jsonb_build_object('receiverName',chosen.receiver_name,'receiverPhone',chosen.receiver_phone,
      'receiverAccount',chosen.receiver_account,'confirmationPhone',chosen.confirmation_phone),
    now()+interval '30 minutes')
  returning id into lease_id;
  return jsonb_build_object('ok',true,'lease_id',lease_id,'worker_user_id',chosen.user_id,
    'payment_method',p_method,'recipient',jsonb_build_object('receiverName',chosen.receiver_name,
      'receiverPhone',chosen.receiver_phone,'receiverAccount',chosen.receiver_account,
      'confirmationPhone',chosen.confirmation_phone),'expires_at',now()+interval '30 minutes');
end $$;

create or replace function public.rs40_attach_payment_lease(p_customer uuid, p_order uuid, p_method text, p_token_hash text)
returns jsonb language plpgsql security invoker set search_path = ''
as $$
declare lease public.rs40_payment_leases%rowtype; order_row public.rs5_orders%rowtype;
begin
  select * into order_row from public.rs5_orders where id=p_order for update;
  if not found or order_row.user_id<>p_customer or order_row.method<>p_method then
    return jsonb_build_object('ok',false,'reason','order_mismatch');
  end if;
  select * into lease from public.rs40_payment_leases
   where customer_user_id=p_customer and payment_method=p_method and token_hash=p_token_hash
     and (expires_at>now() or order_id=p_order)
   for update;
  if not found or (lease.order_id is not null and lease.order_id<>p_order) then
    return jsonb_build_object('ok',false,'reason','lease_expired_or_used');
  end if;
  update public.rs40_payment_leases set order_id=p_order where id=lease.id and (order_id is null or order_id=p_order);
  insert into public.rs40_payment_assignments(order_id,customer_user_id,worker_user_id,payment_method,recipient_snapshot,payment_lease_id)
  values(p_order,p_customer,lease.worker_user_id,p_method,lease.recipient_snapshot,lease.id)
  on conflict(order_id) do nothing;
  if not found then
    if not exists(select 1 from public.rs40_payment_assignments a where a.order_id=p_order and a.worker_user_id=lease.worker_user_id and a.payment_method=p_method) then
      return jsonb_build_object('ok',false,'reason','assignment_conflict');
    end if;
  end if;
  return jsonb_build_object('ok',true,'recipient',lease.recipient_snapshot);
end $$;

revoke all on function public.rs40_claim_staff_invite(uuid,text) from public, anon, authenticated;
revoke all on function public.rs40_create_payment_lease(uuid,text,text) from public, anon, authenticated;
revoke all on function public.rs40_attach_payment_lease(uuid,uuid,text,text) from public, anon, authenticated;
grant execute on function public.rs40_claim_staff_invite(uuid,text) to service_role;
grant execute on function public.rs40_create_payment_lease(uuid,text,text) to service_role;
grant execute on function public.rs40_attach_payment_lease(uuid,uuid,text,text) to service_role;

commit;
