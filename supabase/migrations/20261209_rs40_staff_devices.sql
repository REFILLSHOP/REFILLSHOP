-- Staff access and per-phone payment receiver credentials for Refills Shop.
-- Secrets are stored as SHA-256 hashes; plaintext device keys are returned only once.
create table if not exists public.rs40_staff_members (
  user_id uuid primary key references auth.users(id) on delete cascade,
  active boolean not null default true,
  can_view_transfers boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.rs40_payment_devices (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  label text not null check (char_length(label) between 1 and 80),
  token_hash text not null unique check (token_hash ~ '^[a-f0-9]{64}$'),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  last_seen_at timestamptz,
  online_until timestamptz
);
create index if not exists rs40_payment_devices_user_idx on public.rs40_payment_devices(user_id, active);
create table if not exists public.rs40_worker_payment_details (
  user_id uuid primary key references auth.users(id) on delete cascade,
  receiver_name text not null default '' check (char_length(receiver_name)<=100),
  receiver_phone text not null default '' check (char_length(receiver_phone)<=30),
  receiver_account text not null default '' check (char_length(receiver_account)<=40),
  payment_method text not null default 'transfermovil' check (payment_method in ('transfermovil','mitransfer','other')),
  updated_at timestamptz not null default now()
);
alter table public.rs40_staff_members enable row level security;
alter table public.rs40_payment_devices enable row level security;
alter table public.rs40_worker_payment_details enable row level security;
revoke all on public.rs40_staff_members,public.rs40_payment_devices,public.rs40_worker_payment_details from public,anon,authenticated;
grant all on public.rs40_staff_members,public.rs40_payment_devices,public.rs40_worker_payment_details to service_role;
alter table public.refills_pay_cup_events add column if not exists source_device_id uuid references public.rs40_payment_devices(id) on delete set null;
alter table public.refills_pay_pilot_events add column if not exists source_device_id uuid references public.rs40_payment_devices(id) on delete set null;

-- Owner-controlled legacy shared-key cutoff. Individual device keys remain usable.
create table if not exists public.rs40_security_settings(
 id integer primary key check(id=1),
 legacy_master_disabled boolean not null default false,
 updated_at timestamptz not null default now()
);
insert into public.rs40_security_settings(id) values(1) on conflict(id) do nothing;
alter table public.rs40_security_settings enable row level security;
revoke all on public.rs40_security_settings from public,anon,authenticated;
grant all on public.rs40_security_settings to service_role;
