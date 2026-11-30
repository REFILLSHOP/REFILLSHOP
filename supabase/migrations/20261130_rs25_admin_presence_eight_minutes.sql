-- La presencia mide la última conexión comprobada del panel ADM.
-- No detiene los pagos automáticos ni cambia el horario de ventas.
create or replace function public.rs18_store_availability()
returns jsonb language sql stable set search_path to 'public'
as $function$
select jsonb_build_object(
 'open',accept_orders is true and not rs18_sales_paused,
 'paused',rs18_sales_paused,
 'adminOnline',coalesce(rs18_admin_seen_at > now()-interval '8 minutes',false),
 'withinHours',(now() at time zone 'America/Havana')::time >= time '10:00' and (now() at time zone 'America/Havana')::time < time '22:00',
 'baseEnabled',accept_orders is true
) from public.rs5_settings where id=1
$function$;
