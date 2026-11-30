do $$
declare source text;
begin
 source:=pg_get_functiondef('public.rs24_reconcile_dls(uuid)'::regprocedure);
 source:=replace(source,
  $old$from public.rs12_reseller_wallet_deposits x where x.status='pending' and x.payment_method='saldo_movil' and x.sender_phone=d.source_phone and x.amount=d.amount and v_arrival between x.created_at-interval '24 hours' and greatest(x.created_at,x.google_link_reviewed_at)+interval '30 minutes'$old$,
  $new$from public.rs12_reseller_wallet_deposits x where x.status='pending' and x.payment_method='saldo_movil' and x.sender_phone=d.source_phone and x.amount=d.amount and v_arrival between x.created_at-interval '24 hours' and x.created_at+interval '30 minutes'$new$);
 execute source;
end $$;
