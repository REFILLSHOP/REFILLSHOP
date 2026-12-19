begin;

alter table public.rs5_settings
  add column if not exists store_finance_started_at timestamptz not null default now();

create table if not exists public.rs5_store_cash_ledger (
  id bigint generated always as identity primary key,
  currency text not null check (currency in ('SM','CUP','USDT','USD')),
  amount_delta numeric(18,6) not null check (amount_delta <> 0),
  entry_type text not null check (entry_type in (
    'opening_balance','sale_income','refund_outflow',
    'manual_income','manual_expense','adjustment'
  )),
  category text not null default 'general'
    check (char_length(category) between 1 and 40),
  note text not null check (char_length(note) between 3 and 180),
  order_id uuid references public.rs5_orders(id) on delete restrict,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create unique index if not exists rs5_store_cash_order_entry_unique
  on public.rs5_store_cash_ledger(order_id, entry_type)
  where order_id is not null;

create index if not exists rs5_store_cash_created_idx
  on public.rs5_store_cash_ledger(created_at desc);

create index if not exists rs5_store_cash_currency_idx
  on public.rs5_store_cash_ledger(currency, created_at desc);

alter table public.rs5_store_cash_ledger enable row level security;
revoke all on public.rs5_store_cash_ledger from public, anon, authenticated;
grant select, insert on public.rs5_store_cash_ledger to service_role;
grant usage, select on sequence public.rs5_store_cash_ledger_id_seq to service_role;

create or replace function public.rs5_capture_store_cash_order()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  tracking_started_at timestamptz;
begin
  select s.store_finance_started_at
    into tracking_started_at
  from public.rs5_settings s
  where s.id = 1;

  if tracking_started_at is null or new.created_at < tracking_started_at then
    return new;
  end if;

  if new.payment_status = 'paid'
     and (tg_op = 'INSERT' or old.payment_status is distinct from new.payment_status) then
    insert into public.rs5_store_cash_ledger
      (currency, amount_delta, entry_type, category, note, order_id, created_by)
    values
      (new.currency, new.amount, 'sale_income', 'venta',
       left('Cobro confirmado · ' || new.code, 180), new.id, auth.uid())
    on conflict do nothing;
  end if;

  if new.payment_status = 'paid'
     and new.status = 'refunded'
     and (tg_op = 'INSERT' or old.status is distinct from new.status) then
    insert into public.rs5_store_cash_ledger
      (currency, amount_delta, entry_type, category, note, order_id, created_by)
    values
      (new.currency, -new.amount, 'refund_outflow', 'reembolso',
       left('Reembolso registrado · ' || new.code, 180), new.id, auth.uid())
    on conflict do nothing;
  end if;

  return new;
end;
$$;

revoke all on function public.rs5_capture_store_cash_order() from public, anon, authenticated;
grant execute on function public.rs5_capture_store_cash_order() to service_role;

drop trigger if exists rs5_store_cash_order_trigger on public.rs5_orders;
create trigger rs5_store_cash_order_trigger
after insert or update of payment_status, status
on public.rs5_orders
for each row
execute function public.rs5_capture_store_cash_order();

comment on table public.rs5_store_cash_ledger is
  'Owner-only store cash ledger. Starts at store_finance_started_at; historical orders are not backfilled.';

commit;