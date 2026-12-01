-- Conteos agregados por sesión; sin IP, teléfono, ID de jugador ni importes.
create table if not exists public.rs34_checkout_steps (
 visit_day date not null,
 session_id uuid not null,
 step text not null check (step in ('offer','account','payment','order')),
 created_at timestamptz not null default now(),
 primary key (visit_day,session_id,step)
);
create index if not exists rs34_checkout_steps_day_idx on public.rs34_checkout_steps(visit_day desc,step);
alter table public.rs34_checkout_steps enable row level security;
revoke all on public.rs34_checkout_steps from public,anon,authenticated;
grant select,insert on public.rs34_checkout_steps to service_role;
