const SB=Deno.env.get('SUPABASE_URL')||'';
const SECRET=(()=>{try{return JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS')||'{}').default||Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')||''}catch{return Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')||''}})();
const PUBLISHABLE=(()=>{try{return JSON.parse(Deno.env.get('SUPABASE_PUBLISHABLE_KEYS')||'{}').default||Deno.env.get('SUPABASE_ANON_KEY')||''}catch{return Deno.env.get('SUPABASE_ANON_KEY')||''}})();
const HEADERS={'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff'};
const ORIGINS=new Set(['https://refillshop.pages.dev','https://refillshop.github.io','https://feature-revendedor-usdt-bep2.refillshop.pages.dev','https://feature-revendedor-usdt-bep2-1hzd.refillshop.pages.dev','https://refills-shop-v10-pruebas.refills-shop-preview.workers.dev','https://refills-shop-v10-activo.refills-shop-preview.workers.dev','https://refills-shop-cuba.onrender.com']);
const reply=(data:unknown,status=200,cors:Record<string,string>={})=>new Response(JSON.stringify(data),{status,headers:{...HEADERS,...cors}});
const headers=(token=SECRET)=>({'apikey':token,'authorization':'Bearer '+token,'content-type':'application/json','accept':'application/json'});
async function db<T=any>(path:string,method='GET',body?:unknown,prefer?:string):Promise<T>{
 const h:Record<string,string>=headers();if(prefer)h.Prefer=prefer;
 const r=await fetch(SB+path,{method,headers:h,body:body===undefined?undefined:JSON.stringify(body),signal:AbortSignal.timeout(12000)});
 const data=await r.json().catch(()=>null);if(!r.ok)throw new Error('database_'+r.status);return data as T;
}
async function sha(value:string){const b=new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value)));return [...b].map(x=>x.toString(16).padStart(2,'0')).join('');}
function randomHex(bytes=24){const a=crypto.getRandomValues(new Uint8Array(bytes));return [...a].map(x=>x.toString(16).padStart(2,'0')).join('');}
async function userFrom(req:Request){
 const bearer=req.headers.get('authorization')||'';if(!/^Bearer [\w.\-]+$/.test(bearer))return null;
 const r=await fetch(SB+'/auth/v1/user',{headers:{apikey:PUBLISHABLE,authorization:bearer},signal:AbortSignal.timeout(9000)});
 if(!r.ok)return null;const u=await r.json().catch(()=>null);return typeof u?.id==='string'?u:null;
}
async function member(userId:string){
 const rows=await db<any[]>('/rest/v1/rs40_staff_members?select=user_id,owner_user_id,active,can_view_transfers,permissions&user_id=eq.'+encodeURIComponent(userId)+'&limit=1');
 return rows[0]||null;
}
const hasCap=(m:any,key:string)=>!!m?.active&&(m.user_id===m.owner_user_id||m.permissions?.[key]===true);
async function profileRows(ids:string[]){
 if(!ids.length)return [];
 return await db<any[]>('/rest/v1/rs5_profiles?select=user_id,full_name,phone&user_id=in.('+ids.map(encodeURIComponent).join(',')+')');
}
function methodValid(v:unknown):v is 'mobile'|'wallet'|'card'{return v==='mobile'||v==='wallet'||v==='card';}
async function transfers(params:URLSearchParams=new URLSearchParams()){
 const limit=Math.min(100,Math.max(1,Math.trunc(Number(params.get('limit')||5)||5))),raw=params.get('cursor');let before=null,key=null;
 if(raw){try{const x=JSON.parse(raw);if(!Number.isFinite(Date.parse(x.at))||typeof x.key!=='string'||x.key.length>250)throw Error();before=x.at;key=x.key}catch{throw Error('invalid_cursor')}}
 const method=params.get('method')||null;if(method&&!methodValid(method))throw Error('invalid_method');
 const rows=await db<any[]>('/rest/v1/rpc/rs40_transfer_page','POST',{p_before:before,p_key:key,p_method:method,p_search:(params.get('search')||'').trim().slice(0,80),p_limit:limit+1});
 const page=rows.slice(0,limit),last=page.at(-1);
 return {events:page.map(x=>x.event),nextCursor:rows.length>limit&&last?JSON.stringify({at:last.received_at,key:last.event_key}):null};
}
async function assignedOrder(userId:string,orderId:string,isOwner:boolean){
 if(!/^[0-9a-f-]{36}$/i.test(orderId))return false;
 const m=await member(userId);if(hasCap(m,'orders')){const found=await db<any[]>('/rest/v1/rs5_orders?select=id&id=eq.'+orderId+'&limit=1');return found.length>0}
 const rows=await db<any[]>('/rest/v1/rs40_payment_assignments?select=order_id&order_id=eq.'+orderId+(isOwner?'':'&worker_user_id=eq.'+userId)+'&limit=1');return rows.length>0;
}
Deno.serve(async req=>{
 const u=new URL(req.url),action=u.pathname.replace(/^\/rs40-staff\/?/,'/');const origin=req.headers.get('origin')||'';
 const cors:Record<string,string>=ORIGINS.has(origin)?{'access-control-allow-origin':origin,'vary':'Origin','access-control-allow-methods':'GET,POST,OPTIONS','access-control-allow-headers':'authorization,content-type,apikey'}:{};
 if(req.method==='OPTIONS')return new Response(null,{status:204,headers:cors});
 if(origin&&!ORIGINS.has(origin))return reply({error:'Origen no permitido'},403,cors);
 if(!SB||!SECRET||!PUBLISHABLE)return reply({error:'Servicio no configurado'},503,cors);
 try{
  if(action==='/device/pair'&&req.method==='POST'){
   const b=await req.json().catch(()=>null),code=String(b?.code||'').trim().toUpperCase();
   if(!/^[A-F0-9]{24}$/.test(code))return reply({error:'Código de vinculación inválido'},400,cors);
   const digest=await sha(code),now=new Date().toISOString();
   const matches=await db<any[]>('/rest/v1/rs40_device_pairing_codes?code_hash=eq.'+digest+'&used_at=is.null&expires_at=gt.'+encodeURIComponent(now)+'&select=id,user_id&limit=1','PATCH',{used_at:now},'return=representation');
   if(!matches?.length)return reply({error:'El código venció o ya fue utilizado. Genera otro desde tu panel.'},409,cors);
   const pair=matches[0];const permission=await member(pair.user_id);if(!permission?.active)return reply({error:'El acceso de trabajador fue revocado.'},403,cors);const token=randomHex(32),label=String(b.label||'Teléfono Refills Shop').trim().slice(0,70)||'Teléfono Refills Shop';
   await db('/rest/v1/rs40_payment_devices','POST',{user_id:pair.user_id,label,token_hash:await sha(token),active:true,last_seen_at:null,online_until:null},'return=minimal');
   return reply({ok:true,deviceToken:token},200,cors);
  }
  if(action==='/device/heartbeat'&&req.method==='POST'){
   const token=(req.headers.get('authorization')||'').replace(/^Bearer /,'');if(!/^[a-f0-9]{64}$/.test(token))return reply({error:'Dispositivo no vinculado'},401,cors);
   const rows=await db<any[]>('/rest/v1/rs40_payment_devices?select=id,user_id&token_hash=eq.'+await sha(token)+'&active=eq.true&limit=1');
   if(!rows.length||!(await member(rows[0].user_id))?.active)return reply({error:'Dispositivo revocado o no reconocido'},401,cors);
   const payload=await req.json().catch(()=>({})),online=payload?.online!==false;
   const now=new Date().toISOString(),until=online?new Date(Date.now()+90000).toISOString():now;await db('/rest/v1/rs40_payment_devices?id=eq.'+encodeURIComponent(rows[0].id),'PATCH',{last_seen_at:now,online_until:until},'return=minimal');
   return reply({ok:true,serverTime:now,onlineUntil:until},200,cors);
  }
  const user=action==='/device/alerts'?null:await userFrom(req);
  if(action==='/payments/lease'&&req.method==='POST'){
   if(!user)return reply({error:'Inicia sesión para continuar.'},401,cors);
   const b=await req.json().catch(()=>null),method=String(b?.method||'');
   if(!methodValid(method))return reply({error:'Método de pago no válido.'},400,cors);
   const token=randomHex(32),lease=await db<any>('/rest/v1/rpc/rs40_create_payment_lease','POST',{p_customer:user.id,p_method:method,p_token_hash:await sha(token)});
   if(!lease?.ok)return reply({error:lease?.reason==='no_worker_online'?'No hay destinatario disponible para este método. Contacta con soporte.':'No se pudo asignar un destinatario.'},409,cors);
   return reply({ok:true,leaseToken:token,method:lease.payment_method,recipient:lease.recipient,delayedOwner:!!lease.recipient?.delayedOwner,message:lease.recipient?.delayedOwner?'Ahora no hay un administrador conectado. Tu recarga se enviará al dueño y puede tardar más de lo habitual. Por favor, espera la confirmación del pago.':'',expiresAt:lease.expires_at},200,cors);
  }
  if(action==='/staff/finance'&&req.method==='GET'){
   if(!user)return reply({error:'Inicia sesión.'},401,cors);
   const m=await member(user.id);if(!m?.active)return reply({error:'Acceso de trabajador requerido.'},403,cors);
   const report=await db<any>('/rest/v1/rpc/rs40_worker_finance_report','POST',{p_owner:m.owner_user_id,p_worker:user.id});
   if(report?.error)return reply({error:'No se pudo consultar tu resumen financiero.'},409,cors);
   const internal=(report.workers||[])[0]||null;
   const summary=internal?{
    capitalAddedUsdt:internal.capitalAddedUsdt,creditAssignedUsdt:Math.max(0,Number(internal.capitalAddedUsdt||0)-Number(internal.capitalRemovedUsdt||0)),creditSoldUsdt:internal.creditSoldUsdt,creditRemainingUsdt:internal.creditRemainingUsdt,
    creditExhausted:internal.creditExhausted,salesUsdt:internal.salesUsdt,
    workerEarningsDueUsdt:internal.workerEarningsDueUsdt
   }:null;
   const ledger=await db<any[]>('/rest/v1/rs40_worker_finance_ledger?select=id,order_id,entry_type,amount_usdt,note,created_at&owner_user_id=eq.'+m.owner_user_id+'&worker_user_id=eq.'+user.id+'&entry_type=not.in.(owner_commission,commission_reversal,commission_paid)&order=created_at.desc,id.desc&limit=30');
   return reply({summary,ledger},200,cors);
  }
  if(action==='/staff/me'&&req.method==='GET'){
   if(!user)return reply({error:'Inicia sesión.'},401,cors);
   const m=await member(user.id);if(!m?.active)return reply({active:false},200,cors);
   const [methods,devices,profile]=await Promise.all([
    db<any[]>('/rest/v1/rs40_worker_payment_methods?select=payment_method,receiver_name,receiver_phone,receiver_account,confirmation_phone,active&user_id=eq.'+user.id+'&order=payment_method'),
    db<any[]>('/rest/v1/rs40_payment_devices?select=id,label,active,last_seen_at,online_until&user_id=eq.'+user.id+'&order=created_at.desc'),
    profileRows([user.id])
   ]);
   return reply({active:true,isOwner:m.user_id===m.owner_user_id,canViewTransfers:!!m.can_view_transfers,permissions:m.permissions||{},name:profile[0]?.full_name||'',paymentMethods:methods,devices:devices.map(d=>({...d,online:!!d.active&&Date.parse(d.online_until||'')>Date.now()}))},200,cors);
  }
  if(action==='/staff/claim-invite')return reply({error:'El dueño debe conceder el permiso de trabajador desde su administración.'},403,cors);
  if((action==='/staff/payment-methods'||action==='/admin/staff/payment-methods')&&req.method==='POST'){
   if(!user)return reply({error:'Inicia sesión.'},401,cors);
   const m=await member(user.id);if(!m?.active)return reply({error:'Esta cuenta no tiene acceso de trabajador.'},403,cors);
   const b=await req.json().catch(()=>null);
   let targetUserId=user.id;
   if(action==='/admin/staff/payment-methods'){
    if(user.app_metadata?.role!=='refills_admin')return reply({error:'Solo el dueño puede modificar datos de otros trabajadores.'},403,cors);
    targetUserId=String(b?.userId||'');
    if(!/^[0-9a-f-]{36}$/i.test(targetUserId))return reply({error:'Trabajador inválido.'},400,cors);
    const target=await member(targetUserId);
    if(!target?.active||target.owner_user_id!==user.id)return reply({error:'Trabajador no autorizado por tu cuenta.'},403,cors);
   }
   const method=String(b?.method||''),name=String(b?.receiverName||'').trim(),phone=String(b?.receiverPhone||'').replace(/\D/g,''),account=String(b?.receiverAccount||'').replace(/\D/g,''),confirm=String(b?.confirmationPhone||'').replace(/\D/g,''),active=b?.active!==false;
   if(!methodValid(method)||name.length<2||name.length>100)return reply({error:'Completa un nombre de titular válido.'},400,cors);
   if(method==='mobile'&&!/^[0-9]{8}$/.test(phone))return reply({error:'El número de saldo móvil debe tener 8 dígitos.'},400,cors);
   if(method==='wallet'&&!/^[0-9]{8,12}$/.test(phone))return reply({error:'El número MiTransfer debe tener entre 8 y 12 dígitos.'},400,cors);
   if(method==='card'&&(!/^[0-9]{8,24}$/.test(account)||!/^[0-9]{8}$/.test(confirm)))return reply({error:'La tarjeta y el número de confirmación deben tener 8 y 8–24 dígitos.'},400,cors);
   const row={user_id:targetUserId,payment_method:method,receiver_name:name,receiver_phone:phone,receiver_account:account,confirmation_phone:confirm,active,updated_at:new Date().toISOString()};
   await db('/rest/v1/rs40_worker_payment_methods?on_conflict=user_id,payment_method','POST',row,'resolution=merge-duplicates,return=minimal');
   return reply({ok:true},200,cors);
  }
  if(action==='/staff/pause-payments'&&req.method==='POST'){
   if(!user||!(await member(user.id))?.active)return reply({error:'Solo trabajadores autorizados.'},403,cors);
   await db('/rest/v1/rs40_worker_payment_methods?user_id=eq.'+user.id,'PATCH',{active:false,updated_at:new Date().toISOString()},'return=minimal');
   return reply({ok:true},200,cors);
  }
  if(action==='/staff/device/code'&&req.method==='POST'){
   if(!user)return reply({error:'Inicia sesión.'},401,cors);
   const m=await member(user.id);if(!m?.active)return reply({error:'Esta cuenta no tiene acceso de trabajador.'},403,cors);
   const code=randomHex(12).toUpperCase(),now=Date.now(),expiresAt=new Date(now+10*60*1000).toISOString();
   await db('/rest/v1/rs40_device_pairing_codes','POST',{user_id:user.id,code_hash:await sha(code),expires_at:expiresAt},'return=minimal');
   return reply({ok:true,code,expiresAt},200,cors);
  }
  if(action==='/staff/transfers'&&req.method==='GET'){
   if(!user)return reply({error:'Inicia sesión.'},401,cors);
   const m=await member(user.id);if(!m?.active||!m.can_view_transfers)return reply({error:'No tienes permiso para ver transferencias.'},403,cors);
   return reply(await transfers(u.searchParams),200,cors);
  }


  if((action==='/staff/alerts'||action==='/device/alerts')&&req.method==='GET'){
   let staffUser=user,staffId=user?.id||'';
   if(action==='/device/alerts'){
    const token=(req.headers.get('authorization')||'').replace(/^Bearer /,'');
    if(!/^[a-f0-9]{64}$/.test(token))return reply({error:'Teléfono no vinculado.'},401,cors);
    const ds=await db<any[]>('/rest/v1/rs40_payment_devices?select=user_id&token_hash=eq.'+await sha(token)+'&active=eq.true&limit=1');
    if(!ds.length)return reply({error:'Teléfono revocado.'},401,cors);
    staffId=ds[0].user_id;
    const owners=await db<any[]>('/rest/v1/rs40_staff_members?select=user_id,owner_user_id&user_id=eq.'+staffId+'&active=eq.true&limit=1');
    if(!owners.length)return reply({error:'Acceso retirado.'},403,cors);
    // The RPC independently checks the owner role against auth.users.
    staffUser={app_metadata:{role:owners[0].user_id===owners[0].owner_user_id?'refills_admin':'worker'}};
   }
   if(!staffId||!(await member(staffId))?.active)return reply({error:'Solo trabajadores autorizados.'},403,cors);
   return reply(await db('/rest/v1/rpc/rs40_work_alerts','POST',{p_user:staffId,p_owner:staffUser?.app_metadata?.role==='refills_admin'&&!(action==='/staff/alerts'&&u.searchParams.get('scope')==='worker')}),200,cors);
  }
  if(action==='/staff/alerts/read'&&req.method==='POST'){
   if(!user||!(await member(user.id))?.active)return reply({error:'Acceso no autorizado.'},403,cors);
   const b=await req.json().catch(()=>null),category=String(b?.category||''),maxId=Number(b?.maxId);
   if(!['orders','messages','notes','dls','support','tickets','deposits'].includes(category)||!Number.isSafeInteger(maxId)||maxId<0)return reply({error:'Aviso inválido.'},400,cors);
   const before=await db<any[]>('/rest/v1/rs40_work_reads?select=last_event_id&user_id=eq.'+user.id+'&category=eq.'+category+'&limit=1');
   await db('/rest/v1/rs40_work_reads?on_conflict=user_id,category','POST',{user_id:user.id,category,last_event_id:Math.max(maxId,Number(before[0]?.last_event_id||0))},'resolution=merge-duplicates,return=minimal');
   return reply({ok:true},200,cors);
  }
  if(action==='/admin/staff/candidates'&&req.method==='GET'){
   if(!user||user.app_metadata?.role!=='refills_admin')return reply({error:'Solo el dueño.'},403,cors);
   const search=(u.searchParams.get('search')||'').replace(/[^\p{L}\p{N} +@._-]/gu,'').trim().slice(0,60);
   const filter=search?'&or=(full_name.ilike.'+encodeURIComponent('*'+search+'*')+',phone.ilike.'+encodeURIComponent('*'+search+'*')+')':'';
   const people=await db<any[]>('/rest/v1/rs5_profiles?select=user_id,full_name,phone&order=full_name&limit=30'+filter);
   const team=await db<any[]>('/rest/v1/rs40_staff_members?select=user_id,active&owner_user_id=eq.'+user.id);
   const byId=new Map(team.map(m=>[m.user_id,m.active]));
   return reply({people:people.filter(p=>p.user_id!==user.id).map(p=>({userId:p.user_id,name:p.full_name||'Cliente',phone:p.phone||'',active:byId.get(p.user_id)===true}))},200,cors);
  }
  if(action==='/admin/staff/grant'&&req.method==='POST'){
   if(!user||user.app_metadata?.role!=='refills_admin')return reply({error:'Solo el dueño puede dar permiso.'},403,cors);
   const b=await req.json().catch(()=>null),id=String(b?.userId||'');
   if(!/^[0-9a-f-]{36}$/i.test(id)||id===user.id)return reply({error:'Cuenta inválida.'},400,cors);
   const people=await profileRows([id]);if(!people.length)return reply({error:'La persona debe registrarse en la web primero.'},404,cors);
   await db('/rest/v1/rs40_staff_members?on_conflict=user_id','POST',{user_id:id,owner_user_id:user.id,active:true,can_view_transfers:true,updated_at:new Date().toISOString()},'resolution=merge-duplicates,return=minimal');
   return reply({ok:true},200,cors);
  }

  const workspace=action.match(/^\/staff\/(summary|customers|activity)$/);
  if(workspace&&req.method==='GET'){
   if(!user||!(await member(user.id))?.active)return reply({error:'Acceso de trabajador requerido.'},403,cors);
   if(workspace[1]==='customers'&&!hasCap(await member(user.id),'customers'))return reply({error:'El dueño no ha habilitado clientes para esta cuenta.'},403,cors);
   return reply(await db('/rest/v1/rpc/rs40_worker_workspace','POST',{p_user:user.id,p_section:workspace[1],p_offset:Math.max(0,Math.min(100000,Math.trunc(Number(u.searchParams.get('offset'))||0))),p_search:(u.searchParams.get('search')||'').trim().slice(0,80),p_days:Math.max(1,Math.min(365,Math.trunc(Number(u.searchParams.get('days'))||30)))}),200,cors);
  }
  if(action==='/staff/console/orders'&&req.method==='GET'){
   if(!user||!hasCap(await member(user.id),'orders'))return reply({error:'El dueño no ha habilitado la bandeja de pedidos para esta cuenta.'},403,cors);
   const q=u.searchParams,from=q.get('from')||null,to=q.get('to')||null;
   if([from,to].some(x=>x&&!/^\d{4}-\d{2}-\d{2}$/.test(x)))return reply({error:'Fecha inválida.'},400,cors);
   const offset=Math.max(0,Math.min(100000,Math.trunc(Number(q.get('offset'))||0))),limit=Math.max(1,Math.min(50,Math.trunc(Number(q.get('limit'))||20)));
   const history=await db<any>('/rest/v1/rpc/rs_admin_order_history','POST',{p_query:(q.get('q')||'').slice(0,80),p_status:(q.get('status')||'all').slice(0,30),p_game:(q.get('game')||'').slice(0,150),p_method:(q.get('method')||'').slice(0,30),p_from:from,p_to:to,p_offset:offset,p_limit:limit});
   const ids=(history.rows||[]).filter((x:any)=>x.kind==='order').map((x:any)=>x.id).filter((x:any)=>/^[a-f0-9-]{36}$/i.test(x)),dlsIds=(history.rows||[]).filter((x:any)=>x.kind==='dls').map((x:any)=>x.id).filter((x:any)=>/^[a-f0-9-]{36}$/i.test(x));
   const m=await member(user.id),canCustomers=hasCap(m,'customers'),canFulfill=hasCap(m,'fulfill');
   const orders=ids.length?await db<any[]>('/rest/v1/rs5_orders?select=id,code,user_id,game_name,offer_name,offer_id,player_id,zone_id,method,source_phone,payment_reference,payment_tx_hash,amount,currency,status,payment_status,payment_confirmed_at,created_at,receipt_path,centralone_order_id&id=in.('+ids.join(',')+')'):[];
   const dls=dlsIds.length?await db<any[]>('/rest/v1/rs22_dls_requests?select=id,user_id,offer_name,method,amount,currency,status,contact_phone,created_at,google_link,google_link_updated_at,payment_status,payment_confirmed_at,source_phone,payment_reference&id=in.('+dlsIds.join(',')+')'):[];
   const people=canCustomers?await profileRows([...new Set([...orders,...dls].map(x=>x.user_id))]):[],names=new Map(people.map(x=>[x.user_id,x]));
   const offerIds=[...new Set(orders.map(x=>x.offer_id))],offers=offerIds.length?await db<any[]>('/rest/v1/rs5_offers?select=id,delivery_kind,provider_name&id=in.('+offerIds.join(',')+')'):[],byOffer=new Map(offers.map(x=>[x.id,x]));
   const attempts=ids.length?await db<any[]>('/rest/v1/rs5_fulfillments?select=order_id&order_id=in.('+ids.join(',')+')'):[],attempted=new Set(attempts.map(x=>x.order_id));
   return reply({history:{...history,offset,limit},dlsRequests:dls.map(({user_id,google_link,contact_phone,...x})=>({...x,google_link:canFulfill?google_link:null,contact_phone:canCustomers?contact_phone:'',customerName:names.get(user_id)?.full_name||'Cliente',customerPhone:names.get(user_id)?.phone||''})),orders:orders.map(o=>{const f=byOffer.get(o.offer_id);return {id:o.id,code:o.code,game:o.game_name,offer:o.offer_name,kind:f?.delivery_kind==='pin'?'pin':'topup',automaticDelivery:f?.provider_name==='centralone'&&f?.delivery_kind!=='pin',deliverySubmitted:!!o.centralone_order_id||attempted.has(o.id),providerConfirmed:!!o.centralone_order_id,customerName:names.get(o.user_id)?.full_name||'Cliente',customerPhone:names.get(o.user_id)?.phone||'',playerId:o.player_id,zoneId:o.zone_id,method:o.method,sourcePhone:o.source_phone,paymentReference:o.payment_reference,paymentTxHash:o.payment_tx_hash,amount:o.amount,currency:o.currency,status:o.status,paymentStatus:o.payment_status,paymentConfirmedAt:o.payment_confirmed_at,created:o.created_at,receiptAvailable:/^orders\/[a-f0-9-]{36}\/[a-f0-9-]{36}\.(jpg|png|webp)$/.test(o.receipt_path||'')};})},200,cors);
  }
  if(action==='/staff/dls'&&req.method==='GET'){
   if(!user||!hasCap(await member(user.id),'orders'))return reply({error:'Pedidos no habilitados para esta cuenta.'},403,cors);
   const status=u.searchParams.get('status')||'active';if(!['active','all','pending','accepted','completed','rejected'].includes(status))return reply({error:'Estado inválido.'},400,cors);
   return reply(await db('/rest/v1/rpc/rs40_worker_dls_page','POST',{p_user:user.id,p_query:(u.searchParams.get('search')||'').trim().slice(0,80),p_status:status,p_offset:Math.max(0,Math.min(100000,Math.trunc(Number(u.searchParams.get('offset'))||0)))}),200,cors);
  }
  const dlsAction=action.match(/^\/staff\/dls\/([0-9a-f-]{36})$/i);
  if(dlsAction&&req.method==='POST'){
   if(!user)return reply({error:'Inicia sesión.'},401,cors);
   const m=await member(user.id);if(!hasCap(m,'orders')||!hasCap(m,'fulfill'))return reply({error:'El dueño no ha habilitado entregas y pedidos para esta cuenta.'},403,cors);
   const raw=await req.text();if(raw.length>1000)return reply({error:'Solicitud demasiado larga.'},413,cors);const b=JSON.parse(raw||'{}');
   if(!['accepted','rejected','remind','completed'].includes(b.status)||typeof b.linkUpdatedAt!=='undefined'&&(typeof b.linkUpdatedAt!=='string'||b.linkUpdatedAt.length>40||b.linkUpdatedAt&&!Number.isFinite(Date.parse(b.linkUpdatedAt))))return reply({error:'Solicitud inválida.'},400,cors);
   const r=await db<any>('/rest/v1/rpc/rs40_worker_dls_action','POST',{p_user:user.id,p_id:dlsAction[1],p_action:b.status,p_link_updated:b.linkUpdatedAt||'',p_confirm_match:b.confirmMatch===true,p_confirm_delivered:b.confirmDelivered===true});
   const errors:Record<string,string>={forbidden:'Acceso retirado.',review_link:'Abre y revisa la oferta, el precio y la región del enlace.',link_changed:'El enlace cambió o venció. Actualiza la solicitud.',already_handled:'La solicitud ya fue atendida.',cannot_reject:'No puedes rechazar una solicitud pagada o finalizada.',payment_or_delivery_unconfirmed:'El pago debe estar confirmado y la compra manual realizada.',not_found:'Solicitud no encontrada.'};
   return reply(r.ok?r:{error:errors[r.error]||'No se pudo actualizar la solicitud.'},r.ok?200:r.error==='forbidden'?403:409,cors);
  }
  const orderDetail=action.match(/^\/staff\/orders\/([0-9a-f-]{36})\/(detail|conversation|receipt)$/i);
  if(orderDetail&&(req.method==='GET'||req.method==='POST')){
   if(!user||!(await member(user.id))?.active||!await assignedOrder(user.id,orderDetail[1],user.app_metadata?.role==='refills_admin'))return reply({error:'No tienes acceso a este pedido.'},403,cors);
   if(orderDetail[2]==='conversation'&&!hasCap(await member(user.id),'support'))return reply({error:'El dueño no ha habilitado soporte para esta cuenta.'},403,cors);
   if(orderDetail[2]==='receipt'){
    if(req.method!=='GET')return reply({error:'Método no permitido.'},405,cors);
    const order=(await db<any[]>('/rest/v1/rs5_orders?select=receipt_path&id=eq.'+orderDetail[1]+'&limit=1'))[0],path=String(order?.receipt_path||'');
    if(!/^orders\/[0-9a-f-]{36}\/[0-9a-f-]{36}\.(jpg|png|webp)$/.test(path))return reply({error:'Este pedido no tiene comprobante privado.'},404,cors);
    const r=await fetch(SB+'/storage/v1/object/rs5-receipts/'+path,{headers:headers(),signal:AbortSignal.timeout(10000)});if(!r.ok)return reply({error:'No se pudo cargar el comprobante.'},404,cors);
    return new Response(await r.arrayBuffer(),{headers:{...HEADERS,...cors,'content-type':path.endsWith('.png')?'image/png':path.endsWith('.webp')?'image/webp':'image/jpeg'}});
   }
   if(orderDetail[2]==='detail'){
    if(req.method!=='GET')return reply({error:'Método no permitido.'},405,cors);
    const rows=await db<any[]>('/rest/v1/rs5_orders?select=id,code,user_id,game_name,offer_name,offer_id,player_id,zone_id,source_phone,method,amount,currency,status,payment_status,payment_reference,payment_tx_hash,payment_confirmed_at,receipt_path,centralone_order_id,provider_status,created_at,updated_at,expires_at&id=eq.'+orderDetail[1]+'&limit=1');
    if(!rows.length)return reply({error:'Pedido no encontrado.'},404,cors);
    const profiles=hasCap(await member(user.id),'customers')?await profileRows([rows[0].user_id]):[];const {user_id,offer_id,receipt_path,centralone_order_id,provider_status,...order}=rows[0];const offer=(await db<any[]>('/rest/v1/rs5_offers?select=delivery_kind,provider_name&id=eq.'+encodeURIComponent(offer_id)+'&limit=1'))[0];order.receiptAvailable=/^orders\/[0-9a-f-]{36}\/[0-9a-f-]{36}\.(jpg|png|webp)$/.test(receipt_path||'');order.deliveryKind=offer?.delivery_kind||'topup';order.automaticDelivery=offer?.provider_name==='centralone'&&order.deliveryKind==='topup';order.providerConfirmed=!!centralone_order_id;order.deliverySubmitted=!!centralone_order_id||(await db<any[]>('/rest/v1/rs5_fulfillments?select=order_id&order_id=eq.'+order.id+'&limit=1')).length>0;
    return reply({order,customer:{name:profiles[0]?.full_name||'Cliente',phone:profiles[0]?.phone||''}},200,cors);
   }
   const threads=await db<any[]>('/rest/v1/rs32_support_threads?select=id,status&order_id=eq.'+orderDetail[1]+'&order=updated_at.desc&limit=1');
   if(!threads.length)return reply({thread:null,messages:[],message:'El cliente todavía no tiene una conversación vinculada a este pedido.'},200,cors);
   const thread=threads[0];
   if(req.method==='POST'){
    const b=await req.json().catch(()=>null),body=String(b?.body||'').trim();
    if(!body||body.length>2000)return reply({error:'Escribe un mensaje de hasta 2000 caracteres.'},400,cors);
    const saved=await db<any>('/rest/v1/rpc/rs40_worker_reply','POST',{p_user:user.id,p_order:orderDetail[1],p_body:body});
    if(!saved?.ok)return reply({error:saved?.error==='rate_limited'?'Espera unos segundos antes de responder otra vez.':'No se pudo enviar la respuesta.'},saved?.error==='rate_limited'?429:403,cors);
   }
   const messages=await db<any[]>('/rest/v1/rs32_support_messages?select=id,sender,body,created_at,media_type&thread_id=eq.'+thread.id+'&order=created_at.desc,id.desc&limit=50');
   return reply({thread,messages:messages.reverse()},200,cors);
  }
  if(action==='/staff/orders'&&req.method==='GET'){
   if(!user)return reply({error:'Inicia sesión.'},401,cors);
   const m=await member(user.id);if(!m?.active)return reply({error:'Acceso de trabajador requerido.'},403,cors);
   const q=u.searchParams,filter=q.get('filter')||'all',sort=q.get('sort')||'recent',from=q.get('from')||null,to=q.get('to')||null;
   if(!['all','pending','paid','processing','completed','failed'].includes(filter)||!['recent','oldest','amount'].includes(sort)||[from,to].some(d=>d&&!/^\d{4}-\d{2}-\d{2}$/.test(d))||(from&&to&&from>to))return reply({error:'Revisa los filtros y las fechas del pedido.'},400,cors);
   return reply(await db('/rest/v1/rpc/rs40_worker_order_page','POST',{p_user:user.id,p_query:(q.get('search')||'').trim().slice(0,80),p_filter:filter,p_from:from,p_to:to,p_sort:sort,p_offset:Math.max(0,Math.min(100000,Math.trunc(Number(q.get('offset'))||0)))}),200,cors);
  }
  const noteRoute=action.match(/^\/staff\/orders\/([0-9a-f-]{36})\/notes$/i);
  if(noteRoute&&(req.method==='GET'||req.method==='POST')){
   if(!user)return reply({error:'Inicia sesión.'},401,cors);
   const m=await member(user.id);if(!m?.active||!await assignedOrder(user.id,noteRoute[1],user.app_metadata?.role==='refills_admin'))return reply({error:'No tienes acceso a este pedido.'},403,cors);
   if(req.method==='POST'){
    const b=await req.json().catch(()=>null),body=String(b?.body||'').trim(),kind=String(b?.kind||'note');
    if(body.length<3||body.length>800||!['note','attention'].includes(kind))return reply({error:'Escribe una nota entre 3 y 800 caracteres.'},400,cors);
    const recent=await db<any[]>('/rest/v1/rs40_worker_notes?select=id&author_user_id=eq.'+user.id+'&created_at=gt.'+encodeURIComponent(new Date(Date.now()-2000).toISOString())+'&limit=1');
    if(recent.length)return reply({error:'Espera unos segundos antes de enviar otra nota.'},429,cors);
    await db('/rest/v1/rs40_worker_notes','POST',{order_id:noteRoute[1],author_user_id:user.id,kind,body},'return=minimal');
   }
   const notes=await db<any[]>('/rest/v1/rs40_worker_notes?select=id,kind,body,created_at&order_id=eq.'+noteRoute[1]+'&order=created_at.desc&limit=30');
   return reply({notes},200,cors);
  }
  if(action==='/staff/method-status'&&req.method==='POST'){
   if(!user)return reply({error:'Inicia sesión.'},401,cors);
   const m=await member(user.id);if(!m?.active)return reply({error:'No tienes acceso.'},403,cors);
   const b=await req.json().catch(()=>null);if(!methodValid(b?.method)||typeof b.active!=='boolean')return reply({error:'Método inválido.'},400,cors);
   await db('/rest/v1/rs40_worker_payment_methods?user_id=eq.'+user.id+'&payment_method=eq.'+b.method,'PATCH',{active:b.active,updated_at:new Date().toISOString()},'return=minimal');
   return reply({ok:true},200,cors);
  }
  if(action==='/staff/device/revoke'&&req.method==='POST'){
   if(!user)return reply({error:'Inicia sesión.'},401,cors);
   const m=await member(user.id);if(!m?.active)return reply({error:'No tienes acceso.'},403,cors);
   const b=await req.json().catch(()=>null),id=String(b?.deviceId||'');if(!/^[0-9a-f-]{36}$/i.test(id))return reply({error:'Teléfono inválido.'},400,cors);
   await db('/rest/v1/rs40_payment_devices?id=eq.'+id+'&user_id=eq.'+user.id,'PATCH',{active:false,online_until:null},'return=minimal');
   return reply({ok:true},200,cors);
  }


  if(action==='/admin/work-notes'&&req.method==='GET'){
   if(!user||user.app_metadata?.role!=='refills_admin')return reply({error:'Acceso exclusivo del dueño.'},403,cors);
   const notes=await db<any[]>('/rest/v1/rs40_worker_notes?select=id,order_id,author_user_id,kind,body,created_at&order=created_at.desc&limit=30');
   const ids=[...new Set(notes.map(n=>n.order_id))],authors=[...new Set(notes.map(n=>n.author_user_id))];
   const [orders,people]=await Promise.all([ids.length?db<any[]>('/rest/v1/rs5_orders?select=id,code,status&id=in.('+ids.join(',')+')'):Promise.resolve([]),profileRows(authors)]);
   const byOrder=new Map(orders.map(o=>[o.id,o])),byUser=new Map(people.map(p=>[p.user_id,p.full_name]));
   return reply({notes:notes.map(n=>({id:n.id,kind:n.kind,body:n.body,createdAt:n.created_at,order:byOrder.get(n.order_id)||null,author:byUser.get(n.author_user_id)||'Trabajador'}))},200,cors);
  }

  if(action==='/admin/staff/invite')return reply({error:'Los accesos se conceden manualmente desde ADM GENERAL.'},410,cors);
  if(action==='/admin/staff/finance'&&req.method==='GET'){
   if(!user||user.app_metadata?.role!=='refills_admin')return reply({error:'Solo el dueño puede consultar las cuentas del equipo.'},403,cors);
   const workerId=u.searchParams.get('workerId')||null;
   if(workerId&&!/^[0-9a-f-]{36}$/i.test(workerId))return reply({error:'Trabajador inválido.'},400,cors);
   const report=await db<any>('/rest/v1/rpc/rs40_worker_finance_report','POST',{p_owner:user.id,p_worker:workerId});
   if(report?.error)return reply({error:'No se pudo consultar el resumen financiero.'},409,cors);
   const workers=report.workers||[],ids=workers.map((x:any)=>x.userId),profiles=await profileRows(ids),names=new Map(profiles.map((x:any)=>[x.user_id,x]));
   const ledger=workerId?await db<any[]>('/rest/v1/rs40_worker_finance_ledger?select=id,order_id,entry_type,amount_usdt,note,created_at&owner_user_id=eq.'+user.id+'&worker_user_id=eq.'+workerId+'&order=created_at.desc,id.desc&limit=40'):[];
   return reply({workers:workers.map((x:any)=>({...x,name:names.get(x.userId)?.full_name||'Trabajador',phone:names.get(x.userId)?.phone||''})),ledger},200,cors);
  }
  if(action==='/admin/staff/finance'&&req.method==='POST'){
   if(!user||user.app_metadata?.role!=='refills_admin')return reply({error:'Solo el dueño puede modificar las cuentas del equipo.'},403,cors);
   const b=await req.json().catch(()=>null),workerId=String(b?.workerId||''),actionName=String(b?.action||''),note=String(b?.note||'').trim().slice(0,200);
   if(!/^[0-9a-f-]{36}$/i.test(workerId)||!note)return reply({error:'Selecciona un trabajador y escribe el motivo.'},400,cors);
   const amount=Number(b?.amount),commission=Number(b?.commissionPct);
   const result=await db<any>('/rest/v1/rpc/rs40_worker_finance_adjust','POST',{
    p_owner:user.id,p_worker:workerId,p_action:actionName,
    p_amount:Number.isFinite(amount)?amount:null,
    p_commission:Number.isFinite(commission)?commission:null,
    p_note:note
   });
   if(!result?.ok){
    const messages:Record<string,string>={owner_only:'Solo el dueño puede realizar este cambio.',worker_invalid:'Trabajador no válido o inactivo.',note_required:'Escribe el motivo del movimiento.',commission_range:'La comisión debe estar entre 2 % y 3 %.',amount_invalid:'El importe debe ser mayor que cero.',capital_exceeds_available:'No puedes retirar más capital del disponible.',capital_exceeds_unspent_credit:'Solo puedes retirar el capital que todavía no se ha utilizado.',commission_exceeds_due:'El importe supera la comisión pendiente.',action_invalid:'Operación no válida.',worker_payout_pending:'Liquida la ganancia pendiente antes de asignar nuevo crédito.',credit_not_exhausted:'Todavía queda crédito por vender.',worker_payout_exceeds_due:'El pago supera la ganancia disponible.'};
    return reply({error:messages[result?.error]||'No se pudo guardar el movimiento.'},409,cors);
   }
   return reply({ok:true},200,cors);
  }
  if(action==='/admin/staff'&&req.method==='GET'){
   if(!user||user.app_metadata?.role!=='refills_admin')return reply({error:'Solo el dueño puede gestionar trabajadores.'},403,cors);
   const members=await db<any[]>('/rest/v1/rs40_staff_members?select=user_id,owner_user_id,active,can_view_transfers,permissions,created_at,updated_at&owner_user_id=eq.'+user.id+'&order=created_at');
   const ids=members.map(x=>x.user_id),[profiles,methods,devices]=await Promise.all([
    profileRows(ids),
    ids.length?db<any[]>('/rest/v1/rs40_worker_payment_methods?select=user_id,payment_method,receiver_name,receiver_phone,receiver_account,confirmation_phone,active,updated_at&user_id=in.('+ids.join(',')+')'):Promise.resolve([]),
    ids.length?db<any[]>('/rest/v1/rs40_payment_devices?select=id,user_id,label,active,last_seen_at,online_until,created_at&user_id=in.('+ids.join(',')+')&order=created_at.desc'):Promise.resolve([])
   ]);
   const p=new Map(profiles.map(x=>[x.user_id,x])),ms=new Map<string,any[]>(),ds=new Map<string,any[]>();
   for(const x of methods){const a=ms.get(x.user_id)||[];a.push(x);ms.set(x.user_id,a)}
   for(const x of devices){const a=ds.get(x.user_id)||[];a.push({...x,online:!!x.active&&Date.parse(x.online_until||'')>Date.now()});ds.set(x.user_id,a)}
   return reply({staff:members.map(x=>({userId:x.user_id,isOwner:x.user_id===x.owner_user_id,active:x.active,canViewTransfers:x.can_view_transfers,permissions:x.permissions||{},createdAt:x.created_at,name:p.get(x.user_id)?.full_name||'Trabajador',phone:p.get(x.user_id)?.phone||'',paymentMethods:ms.get(x.user_id)||[],devices:ds.get(x.user_id)||[]}))},200,cors);
  }
  if(action==='/admin/staff/permissions'&&req.method==='POST'){
   if(!user||user.app_metadata?.role!=='refills_admin')return reply({error:'Solo el dueño puede conceder funciones.'},403,cors);
   const b=await req.json().catch(()=>null),id=String(b?.userId||''),target=await member(id);
   if(!/^[0-9a-f-]{36}$/i.test(id)||id===user.id||target?.owner_user_id!==user.id)return reply({error:'Trabajador inválido.'},400,cors);
   const permissions:Record<string,boolean>={};for(const key of ['orders','support','customers','fulfill','tickets']){if(typeof b?.permissions?.[key]!=='boolean')return reply({error:'Permisos inválidos.'},400,cors);permissions[key]=b.permissions[key]}
   await db('/rest/v1/rs40_staff_members?user_id=eq.'+id,'PATCH',{permissions,updated_at:new Date().toISOString()},'return=minimal');
   await db('/rest/v1/rs40_staff_audit','POST',{actor_user_id:user.id,action:'permissions_changed',target_id:id,details:permissions},'return=minimal');return reply({ok:true},200,cors);
  }
  if(action==='/admin/staff/audit'&&req.method==='GET'){
   if(!user||user.app_metadata?.role!=='refills_admin')return reply({error:'Solo el dueño.'},403,cors);
   const rows=await db<any[]>('/rest/v1/rs40_staff_audit?select=id,actor_user_id,action,target_id,details,created_at&order=id.desc&limit=50'),people=await profileRows([...new Set(rows.map(x=>x.actor_user_id))]);const names=new Map(people.map(x=>[x.user_id,x.full_name]));
   return reply({events:rows.map(x=>({...x,actor:names.get(x.actor_user_id)||'Cuenta autorizada'}))},200,cors);
  }
  if(action==='/staff/support'&&req.method==='GET'){
   if(!user||!hasCap(await member(user.id),'support'))return reply({error:'Soporte no habilitado para esta cuenta.'},403,cors);
   const offset=Math.max(0,Math.min(100000,Math.trunc(Number(u.searchParams.get('offset'))||0))),status=u.searchParams.get('status');
   const rows=await db<any[]>('/rest/v1/rs32_support_threads?select=id,user_id,order_id,status,updated_at'+(status==='open'||status==='closed'?'&status=eq.'+status:'')+'&order=updated_at.desc,id.desc&limit=26&offset='+offset),people=await profileRows([...new Set(rows.map(x=>x.user_id))]),names=new Map(people.map(x=>[x.user_id,x.full_name]));
   const threadIds=rows.slice(0,25).map(x=>x.id),unread=threadIds.length?await db<any[]>('/rest/v1/rs32_support_messages?select=thread_id&sender=eq.customer&read_at=is.null&thread_id=in.('+threadIds.join(',')+')&limit=5000'):[];const counts=new Map<string,number>();for(const x of unread)counts.set(x.thread_id,(counts.get(x.thread_id)||0)+1);
   return reply({threads:rows.slice(0,25).map(({user_id,...x})=>({...x,unread:counts.get(x.id)||0,name:names.get(user_id)||'Cliente'})),nextOffset:rows.length>25?offset+25:null},200,cors);
  }
  const support=action.match(/^\/staff\/support\/([0-9a-f-]{36})$/i);
  if(support&&(req.method==='GET'||req.method==='POST')){
   if(!user||!hasCap(await member(user.id),'support'))return reply({error:'Soporte no habilitado para esta cuenta.'},403,cors);
   const rows=await db<any[]>('/rest/v1/rs32_support_threads?select=id,status,order_id&id=eq.'+support[1]+'&limit=1');if(!rows.length)return reply({error:'Conversación no encontrada.'},404,cors);
   if(req.method==='POST'){const b=await req.json().catch(()=>null),result=await db<any>('/rest/v1/rpc/rs40_staff_support_action','POST',{p_user:user.id,p_thread:support[1],p_body:String(b?.body||''),p_close:b?.close===true});if(!result?.ok)return reply({error:result?.error==='rate_limited'?'Espera unos segundos antes de responder.':'No se pudo completar la conversación.'},409,cors);return reply({ok:true},200,cors)}
   await db('/rest/v1/rs32_support_messages?thread_id=eq.'+support[1]+'&sender=eq.customer&read_at=is.null','PATCH',{read_at:new Date().toISOString()},'return=minimal');
   const messages=await db<any[]>('/rest/v1/rs32_support_messages?select=id,sender,body,created_at,read_at,media_type,media_path&thread_id=eq.'+support[1]+'&order=created_at.desc,id.desc&limit=50');
   const prepared=await Promise.all(messages.reverse().map(async x=>{let mediaUrl='';if(x.media_path){const r=await fetch(SB+'/storage/v1/object/sign/rs33-support/'+x.media_path,{method:'POST',headers:headers(),body:JSON.stringify({expiresIn:600})});if(r.ok){const d=await r.json();if(d.signedURL)mediaUrl=SB+'/storage/v1'+d.signedURL}}const {media_path,...msg}=x;return {...msg,mediaUrl}}));
   const linked=rows[0].order_id&&hasCap(await member(user.id),'orders')?(await db<any[]>('/rest/v1/rs5_orders?select=id,code,game_name,status&id=eq.'+rows[0].order_id+'&limit=1'))[0]:null;
   return reply({thread:rows[0],messages:prepared,order:linked||null},200,cors);
  }
  if(action==='/staff/tickets'&&req.method==='GET'){
   if(!user||!hasCap(await member(user.id),'tickets'))return reply({error:'Tickets no habilitados para esta cuenta.'},403,cors);
   const offset=Math.max(0,Math.min(100000,Math.trunc(Number(u.searchParams.get('offset'))||0))),rows=await db<any[]>('/rest/v1/rs15_tickets?select=id,user_id,subject,message,status,reply,created_at,updated_at&order=updated_at.desc,id.desc&limit=26&offset='+offset),people=await profileRows([...new Set(rows.map(x=>x.user_id))]),names=new Map(people.map(x=>[x.user_id,x.full_name]));
   return reply({tickets:rows.slice(0,25).map(({user_id,...x})=>({...x,name:names.get(user_id)||'Cliente'})),nextOffset:rows.length>25?offset+25:null},200,cors);
  }
  const ticket=action.match(/^\/staff\/tickets\/([0-9a-f-]{36})$/i);
  if(ticket&&req.method==='POST'){
   if(!user||!hasCap(await member(user.id),'tickets'))return reply({error:'Tickets no habilitados para esta cuenta.'},403,cors);
   const b=await req.json().catch(()=>null),result=await db<any>('/rest/v1/rpc/rs40_staff_ticket_action','POST',{p_user:user.id,p_ticket:ticket[1],p_reply:String(b?.reply||''),p_status:b?.close===true?'closed':'answered'});return reply(result,result?.ok?200:409,cors);
  }
  if(action==='/admin/staff/revoke'&&req.method==='POST'){
   if(!user||user.app_metadata?.role!=='refills_admin')return reply({error:'Solo el dueño puede gestionar trabajadores.'},403,cors);
   const b=await req.json().catch(()=>null),id=String(b?.userId||'');
   if(!/^[0-9a-f-]{36}$/i.test(id)||id===user.id)return reply({error:'Trabajador inválido.'},400,cors);
   await db('/rest/v1/rs40_staff_members?user_id=eq.'+encodeURIComponent(id)+'&owner_user_id=eq.'+encodeURIComponent(user.id),'PATCH',{active:false,updated_at:new Date().toISOString()},'return=minimal');
   await db('/rest/v1/rs40_payment_devices?user_id=eq.'+encodeURIComponent(id),'PATCH',{active:false,online_until:null},'return=minimal');
   return reply({ok:true},200,cors);
  }
  if(action==='/admin/transfers'&&req.method==='GET'){
   if(!user||user.app_metadata?.role!=='refills_admin')return reply({error:'Solo el dueño puede consultar la pasarela.'},403,cors);
   return reply(await transfers(u.searchParams),200,cors);
  }
  return reply({error:'Ruta de trabajadores no encontrada.'},404,cors);
 }catch(e){console.error('rs40-staff',String(e).slice(0,180));return reply({error:'No se pudo completar la operación. Intenta de nuevo.'},503,cors);}
});
