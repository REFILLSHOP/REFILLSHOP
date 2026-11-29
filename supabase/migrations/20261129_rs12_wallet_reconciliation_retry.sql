-- Recover eligible deposits when the immediate Refills Pay callback was interrupted.
create or replace function public.rs12_reconcile_pending_wallet()
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare v_id uuid; v_result jsonb; v_checked integer:=0; v_approved integer:=0;
begin
 for v_id in
  select d.id from public.rs12_reseller_wallet_deposits d
  where d.status='pending'
    and d.payment_method in ('saldo_movil','transfermovil_card','mitransfer')
    and d.created_at > now()-interval '48 hours'
  order by d.created_at desc limit 100 for update skip locked
 loop
  v_checked:=v_checked+1;
  v_result:=public.rs12_try_auto_credit_wallet(v_id);
  if v_result->>'status'='approved' then v_approved:=v_approved+1; end if;
 end loop;
 return jsonb_build_object('checked',v_checked,'approved',v_approved);
end $$;
revoke all on function public.rs12_reconcile_pending_wallet() from public,anon,authenticated;
grant execute on function public.rs12_reconcile_pending_wallet() to service_role;

select cron.schedule('rs12-wallet-reconcile-minute','* * * * *',
 'select public.rs12_reconcile_pending_wallet();');
