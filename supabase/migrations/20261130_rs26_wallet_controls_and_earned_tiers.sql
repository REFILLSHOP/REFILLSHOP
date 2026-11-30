-- All monetary adjustments are audited, idempotent, and callable only by service_role.
create table if not exists public.rs26_wallet_adjustments (
 id uuid primary key, user_id uuid not null references auth.users(id) on delete restrict,
 admin_id uuid not null references auth.users(id) on delete restrict,
 currency text not null check (currency in ('USDT','CUP','SM')),
 amount_delta numeric(14,2) not null check (amount_delta <> 0 and abs(amount_delta) <= 10000),
 balance_after numeric(14,2) not null check (balance_after >= 0),
 reason text not null check (char_length(reason) between 5 and 200),
 created_at timestamptz not null default now()
);
alter table public.rs26_wallet_adjustments enable row level security;
revoke all on public.rs26_wallet_adjustments from public,anon,authenticated;

create or replace function public.rs26_admin_adjust_wallet(p_user_id uuid,p_admin_id uuid,p_currency text,p_delta numeric,p_reason text,p_request_id uuid)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare w public.rs5_wallets%rowtype; v_after numeric(14,2); v_prior public.rs26_wallet_adjustments%rowtype;
begin
 if p_user_id is null or p_admin_id is null or p_request_id is null or p_currency not in ('USDT','CUP','SM')
  or p_delta is null or p_delta=0 or abs(p_delta)>10000 or p_delta<>round(p_delta,2)
  or length(trim(coalesce(p_reason,''))) not between 5 and 200 then raise exception 'INVALID_WALLET_ADJUSTMENT'; end if;
 -- Serialize operations on the same idempotency key without locking unrelated accounts.
 perform pg_advisory_xact_lock(hashtextextended(p_request_id::text,0));
 select * into v_prior from public.rs26_wallet_adjustments where id=p_request_id;
 if found then
  if v_prior.user_id<>p_user_id or v_prior.admin_id<>p_admin_id or v_prior.currency<>p_currency or v_prior.amount_delta<>p_delta or v_prior.reason<>trim(p_reason) then raise exception 'ADJUSTMENT_KEY_REUSED'; end if;
  return jsonb_build_object('ok',true,'reused',true,'balanceAfter',v_prior.balance_after,'currency',v_prior.currency);
 end if;
 if not exists(select 1 from auth.users where id=p_user_id) then raise exception 'CUSTOMER_NOT_FOUND'; end if;
 insert into public.rs5_wallets(user_id) values(p_user_id) on conflict(user_id) do nothing;
 select * into w from public.rs5_wallets where user_id=p_user_id for update;
 v_after:=case p_currency when 'USDT' then w.balance_usdt when 'CUP' then w.balance_cup else w.balance_sm end+p_delta;
 if v_after<0 then raise exception 'INSUFFICIENT_BALANCE'; end if;
 if p_currency='USDT' then update public.rs5_wallets set balance_usdt=v_after,updated_at=now() where user_id=p_user_id;
 elsif p_currency='CUP' then update public.rs5_wallets set balance_cup=v_after,updated_at=now() where user_id=p_user_id;
 else update public.rs5_wallets set balance_sm=v_after,updated_at=now() where user_id=p_user_id; end if;
 insert into public.rs26_wallet_adjustments(id,user_id,admin_id,currency,amount_delta,balance_after,reason)
 values(p_request_id,p_user_id,p_admin_id,p_currency,p_delta,v_after,trim(p_reason));
 insert into public.rs5_wallet_ledger(user_id,amount_delta,balance_after,reason,currency)
 values(p_user_id,p_delta,v_after,'Ajuste ADM · '||trim(p_reason)||' · '||p_request_id,p_currency);
 return jsonb_build_object('ok',true,'reused',false,'balanceAfter',v_after,'currency',p_currency);
end; $$;
revoke all on function public.rs26_admin_adjust_wallet(uuid,uuid,text,numeric,text,uuid) from public,anon,authenticated;
grant execute on function public.rs26_admin_adjust_wallet(uuid,uuid,text,numeric,text,uuid) to service_role;

-- Earned tiers use one verified deposit or completed orders in the rolling month.
update public.rs12_reseller_tiers set price_usdt=0,duration_days=30 where tier in ('level2','level3');
create or replace function public.rs26_refresh_reseller_tier(p_user_id uuid)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare v_spent numeric;v_deposit numeric;v_tier text;v_rank int;v_current public.rs5_reseller_memberships%rowtype;v_markup numeric;v_expiry timestamptz;
begin
 if p_user_id is null then raise exception 'INVALID_USER';end if;
 perform pg_advisory_xact_lock(hashtextextended('reseller-tier-'||p_user_id::text,0));
 select coalesce(sum(total_usdt),0) into v_spent from public.rs12_reseller_orders
 where user_id=p_user_id and status='completed' and created_at>=now()-interval '1 month';
 select coalesce(max(credited_usdt),0) into v_deposit from public.rs12_reseller_wallet_deposits
 where user_id=p_user_id and status='approved' and reviewed_at>=now()-interval '1 month';
 v_tier:=case when v_spent>=100 or v_deposit>=90 then 'level3' when v_spent>=35 or v_deposit>=30 then 'level2' else null end;
 if v_tier is null then return jsonb_build_object('tier',null,'spent',v_spent,'largestDeposit',v_deposit);end if;
 select * into v_current from public.rs5_reseller_memberships where user_id=p_user_id for update;
 v_rank:=case v_current.plan_tier when 'level3' then 3 when 'level2' then 2 else 1 end;
 if v_current.expires_at>now() and v_current.plan_tier='level3' and v_tier='level2' then return jsonb_build_object('tier',v_current.plan_tier,'spent',v_spent,'largestDeposit',v_deposit);end if;
 select markup_percent into v_markup from public.rs12_reseller_tiers where tier=v_tier and enabled=true;
 if not found then raise exception 'TIER_NOT_AVAILABLE';end if;
 -- A qualified level lasts one month. Further qualifying purchases or deposits renew it.
 v_expiry:=now()+interval '1 month';
 insert into public.rs5_reseller_memberships(user_id,expires_at,plan_tier,markup_percent,activated_at,plan_activated_at)
 values(p_user_id,v_expiry,v_tier,v_markup,now(),now())
 on conflict(user_id) do update set expires_at=excluded.expires_at,plan_tier=excluded.plan_tier,markup_percent=excluded.markup_percent,plan_activated_at=now();
 return jsonb_build_object('tier',v_tier,'spent',v_spent,'largestDeposit',v_deposit,'expiresAt',v_expiry);
end; $$;
revoke all on function public.rs26_refresh_reseller_tier(uuid) from public,anon,authenticated;
grant execute on function public.rs26_refresh_reseller_tier(uuid) to service_role;

create or replace function public.rs26_earned_tier_trigger()
returns trigger language plpgsql security definer set search_path=public,pg_temp as $$
begin
 if tg_table_name='rs12_reseller_wallet_deposits' and new.status='approved' and old.status is distinct from 'approved' then
  perform public.rs26_refresh_reseller_tier(new.user_id);
 elsif tg_table_name='rs12_reseller_orders' and new.status='completed' and old.status is distinct from 'completed' then
  perform public.rs26_refresh_reseller_tier(new.user_id);
 end if;
 return new;
end; $$;
revoke all on function public.rs26_earned_tier_trigger() from public,anon,authenticated;
drop trigger if exists rs26_earned_deposit on public.rs12_reseller_wallet_deposits;
create trigger rs26_earned_deposit after update of status on public.rs12_reseller_wallet_deposits
for each row execute function public.rs26_earned_tier_trigger();
drop trigger if exists rs26_earned_order on public.rs12_reseller_orders;
create trigger rs26_earned_order after update of status on public.rs12_reseller_orders
for each row execute function public.rs26_earned_tier_trigger();
