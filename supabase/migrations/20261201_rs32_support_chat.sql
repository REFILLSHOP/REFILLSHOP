create table public.rs32_support_threads (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null unique references auth.users(id) on delete cascade,
 order_id uuid references public.rs5_orders(id) on delete set null,
 status text not null default 'open' check (status in ('open','closed')),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create index rs32_support_threads_updated_idx on public.rs32_support_threads(updated_at desc);
create table public.rs32_support_messages (
 id uuid primary key default gen_random_uuid(),
 thread_id uuid not null references public.rs32_support_threads(id) on delete cascade,
 sender text not null check (sender in ('customer','admin')),
 body text not null check (char_length(body) between 1 and 2000),
 created_at timestamptz not null default now(),
 read_at timestamptz
);
create index rs32_support_messages_thread_idx on public.rs32_support_messages(thread_id,created_at);
alter table public.rs32_support_threads enable row level security;
alter table public.rs32_support_messages enable row level security;
revoke all on public.rs32_support_threads,public.rs32_support_messages from public,anon,authenticated;
grant select,insert,update on public.rs32_support_threads,public.rs32_support_messages to service_role;
