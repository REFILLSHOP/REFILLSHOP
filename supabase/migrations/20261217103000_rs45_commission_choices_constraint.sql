-- RS45: keep owner commission options aligned between the UI, API and database.
begin;

alter table public.rs40_worker_finance_settings
  drop constraint if exists rs40_worker_finance_settings_commission_pct_check;
alter table public.rs40_worker_finance_settings
  add constraint rs40_worker_finance_settings_commission_pct_check
  check (commission_pct in (2.00,2.50,3.00));

create or replace function public.rs40_worker_finance_adjust(
  p_owner uuid,
  p_worker uuid,
  p_action text,
  p_amount numeric default null,
  p_commission numeric default null,
  p_note text default ''
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  available numeric(18,6);
  due numeric(18,6);
  credit_remaining numeric(18,6);
  credit_assigned numeric(18,6);
  credit_sold numeric(18,6);
  capital_added numeric(18,6);
  capital_removed numeric(18,6);
  clean_note text := left(trim(coalesce(p_note,'')),200);
begin
  if not exists (
    select 1 from auth.users
    where id=p_owner and raw_app_meta_data->>'role'='refills_admin'
  ) then
    return jsonb_build_object('ok',false,'error','owner_only');
  end if;

  perform 1 from public.rs40_staff_members
  where user_id=p_worker and owner_user_id=p_owner and active and p_worker<>p_owner
  for update;
  if not found then return jsonb_build_object('ok',false,'error','worker_invalid'); end if;
  if clean_note='' then return jsonb_build_object('ok',false,'error','note_required'); end if;

  if p_action='commission_set' then
    if p_commission is null or p_commission not in (2.00,2.50,3.00) then
      return jsonb_build_object('ok',false,'error','commission_range');
    end if;
    insert into public.rs40_worker_finance_settings(user_id,owner_user_id,commission_pct,updated_at)
    values(p_worker,p_owner,p_commission,now())
    on conflict(user_id) do update
      set commission_pct=excluded.commission_pct,updated_at=now();
    insert into public.rs40_staff_audit(actor_user_id,action,target_id,details)
    values(p_owner,'finance_commission_changed',p_worker,
      jsonb_build_object('commissionPct',p_commission,'note',clean_note));
    return jsonb_build_object('ok',true);
  end if;

  if p_amount is null or p_amount<=0 or p_amount>100000 then
    return jsonb_build_object('ok',false,'error','amount_invalid');
  end if;

  select
    coalesce(sum(amount_usdt) filter(where entry_type='capital_add'),0),
    coalesce(sum(amount_usdt) filter(where entry_type='capital_remove'),0),
    coalesce(sum(amount_usdt) filter(where entry_type='supplier_cost'),0)
      - coalesce(sum(amount_usdt) filter(where entry_type='supplier_cost_reversal'),0)
  into capital_added,capital_removed,credit_sold
  from public.rs40_worker_finance_ledger
  where owner_user_id=p_owner and worker_user_id=p_worker;

  credit_assigned:=greatest(0,capital_added-capital_removed);
  credit_remaining:=greatest(0,credit_assigned-credit_sold);

  if p_action='capital_add' then
    select greatest(0,
      coalesce(sum(amount_usdt) filter(where entry_type='sale'),0)
      - coalesce(sum(amount_usdt) filter(where entry_type='sale_reversal'),0)
      - coalesce(sum(amount_usdt) filter(where entry_type='supplier_cost'),0)
      + coalesce(sum(amount_usdt) filter(where entry_type='supplier_cost_reversal'),0)
      - coalesce(sum(amount_usdt) filter(where entry_type='owner_commission'),0)
      + coalesce(sum(amount_usdt) filter(where entry_type='commission_reversal'),0)
      - coalesce(sum(amount_usdt) filter(where entry_type='worker_payout'),0))
    into due from public.rs40_worker_finance_ledger
    where owner_user_id=p_owner and worker_user_id=p_worker;
    if credit_remaining<=0 and due>0 then
      return jsonb_build_object('ok',false,'error','worker_payout_pending','available',due);
    end if;
    insert into public.rs40_worker_finance_ledger
      (owner_user_id,worker_user_id,entry_type,amount_usdt,note,created_by)
    values(p_owner,p_worker,'capital_add',round(p_amount,6),clean_note,p_owner);

  elsif p_action='capital_remove' then
    if p_amount>credit_remaining then
      return jsonb_build_object('ok',false,'error','capital_exceeds_unspent_credit','available',credit_remaining);
    end if;
    insert into public.rs40_worker_finance_ledger
      (owner_user_id,worker_user_id,entry_type,amount_usdt,note,created_by)
    values(p_owner,p_worker,'capital_remove',round(p_amount,6),clean_note,p_owner);

  elsif p_action='commission_paid' then
    select coalesce(sum(amount_usdt) filter(where entry_type='owner_commission'),0)
      - coalesce(sum(amount_usdt) filter(where entry_type='commission_reversal'),0)
      - coalesce(sum(amount_usdt) filter(where entry_type='commission_paid'),0)
    into due from public.rs40_worker_finance_ledger
    where owner_user_id=p_owner and worker_user_id=p_worker;
    if p_amount>greatest(0,due) then
      return jsonb_build_object('ok',false,'error','commission_exceeds_due','available',greatest(0,due));
    end if;
    insert into public.rs40_worker_finance_ledger
      (owner_user_id,worker_user_id,entry_type,amount_usdt,note,created_by)
    values(p_owner,p_worker,'commission_paid',round(p_amount,6),clean_note,p_owner);

  elsif p_action='worker_payout' then
    if credit_assigned<=0 or credit_sold<credit_assigned then
      return jsonb_build_object('ok',false,'error','credit_not_exhausted','available',credit_remaining);
    end if;
    select greatest(0,
      coalesce(sum(amount_usdt) filter(where entry_type='sale'),0)
      - coalesce(sum(amount_usdt) filter(where entry_type='sale_reversal'),0)
      - coalesce(sum(amount_usdt) filter(where entry_type='supplier_cost'),0)
      + coalesce(sum(amount_usdt) filter(where entry_type='supplier_cost_reversal'),0)
      - coalesce(sum(amount_usdt) filter(where entry_type='owner_commission'),0)
      + coalesce(sum(amount_usdt) filter(where entry_type='commission_reversal'),0)
      - coalesce(sum(amount_usdt) filter(where entry_type='worker_payout'),0))
    into due from public.rs40_worker_finance_ledger
    where owner_user_id=p_owner and worker_user_id=p_worker;
    if due<=0 or p_amount>due then
      return jsonb_build_object('ok',false,'error','worker_payout_exceeds_due','available',due);
    end if;
    insert into public.rs40_worker_finance_ledger
      (owner_user_id,worker_user_id,entry_type,amount_usdt,note,created_by)
    values(p_owner,p_worker,'worker_payout',round(p_amount,6),clean_note,p_owner);
  else
    return jsonb_build_object('ok',false,'error','action_invalid');
  end if;

  insert into public.rs40_staff_audit(actor_user_id,action,target_id,details)
  values(p_owner,'finance_'||p_action,p_worker,
    jsonb_build_object('amountUsdt',round(coalesce(p_amount,0),6),'note',clean_note));
  return jsonb_build_object('ok',true);
end
$$;

commit;