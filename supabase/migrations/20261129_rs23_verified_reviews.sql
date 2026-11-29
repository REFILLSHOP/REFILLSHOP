create table if not exists public.rs23_reviews (
 id uuid primary key default gen_random_uuid(),
 order_id uuid not null unique references public.rs5_orders(id) on delete restrict,
 user_id uuid not null references auth.users(id) on delete cascade,
 rating smallint not null check (rating between 1 and 5),
 comment text not null check (char_length(comment) between 10 and 400),
 game_name text not null,
 display_name text not null,
 status text not null default 'pending' check (status in ('pending','approved','rejected')),
 created_at timestamptz not null default now(),
 moderated_at timestamptz
);
create index if not exists rs23_reviews_public_idx on public.rs23_reviews(created_at desc) where status='approved';
create index if not exists rs23_reviews_pending_idx on public.rs23_reviews(created_at desc) where status='pending';
alter table public.rs23_reviews enable row level security;
revoke all on public.rs23_reviews from public,anon,authenticated;
