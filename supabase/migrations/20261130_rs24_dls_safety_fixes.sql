create unique index if not exists rs24_dls_unique_google_link
 on public.rs22_dls_requests(google_link) where google_link is not null;

do $$
declare source text;
begin
 source:=pg_get_functiondef('public.rs24_reconcile_dls(uuid)'::regprocedure);
 source:=replace(source,$old$d.created_at+interval '30 minutes'$old$,$new$greatest(d.created_at,d.google_link_reviewed_at)+interval '30 minutes'$new$);
 source:=replace(source,$old$x.created_at+interval '30 minutes'$old$,$new$greatest(x.created_at,x.google_link_reviewed_at)+interval '30 minutes'$new$);
 execute source;
end $$;

do $$
declare source text;
begin
 source:=pg_get_functiondef('public.rs_admin_order_history(text,text,text,text,date,date,integer,integer)'::regprocedure);
 source:=replace(source,$old$case when d.status='completed' then 'paid' else 'unpaid' end$old$,$new$d.payment_status$new$);
 execute source;
end $$;

do $$
declare source text;
begin
 source:=pg_get_functiondef('public.rs12_try_auto_credit_wallet(uuid)'::regprocedure);
 source:=replace(source,
  $old$if v_orders<>0 then return jsonb_build_object('status','pending','reason','order_candidate');end if;$old$,
  $new$if v_orders<>0 or exists(select 1 from public.rs22_dls_requests x where x.status='accepted' and x.payment_status='unpaid' and x.method='sm' and x.source_phone=d.sender_phone and x.amount=d.amount and e_sm.received_at between x.created_at-interval '24 hours' and greatest(x.created_at,x.google_link_reviewed_at)+interval '30 minutes') then return jsonb_build_object('status','pending','reason','order_candidate');end if;$new$);
 source:=replace(source,
  $old$if v_orders<>0 or exists(select 1 from public.rs5_orders o where o.currency='CUP' and o.method=v_method and upper(o.payment_reference)=v_key and o.amount=d.amount and o.payment_status='unpaid')$old$,
  $new$if v_orders<>0 or exists(select 1 from public.rs22_dls_requests x where x.status='accepted' and x.payment_status='unpaid' and x.method=case when v_method='card' then 'cup' else 'mitransfer' end and x.payment_reference=v_key and x.amount=d.amount) or exists(select 1 from public.rs5_orders o where o.currency='CUP' and o.method=v_method and upper(o.payment_reference)=v_key and o.amount=d.amount and o.payment_status='unpaid')$new$);
 execute source;
end $$;
