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
 const rows=await db<any[]>('/rest/v1/rs40_staff_members?select=user_id,owner_user_id,active,can_view_transfers&user_id=eq.'+encodeURIComponent(userId)+'&limit=1');
 return rows[0]||null;
}
async function profileRows(ids:string[]){
 if(!ids.length)return [];
 return await db<any[]>('/rest/v1/rs5_profiles?select=user_id,full_name,phone&user_id=in.('+ids.map(encodeURIComponent).join(',')+')');
}
function methodValid(v:unknown):v is 'mobile'|'wallet'|'card'{return v==='mobile'||v==='wallet'||v==='card';}
async function transfers(){
 const [sm,cup]=await Promise.all([
  db<any[]>('/rest/v1/refills_pay_pilot_events?select=fingerprint,amount,sender_phone,sms_at,received_at,source_device_id,candidate_order_id,match_count&order=received_at.desc&limit=50'),
  db<any[]>('/rest/v1/refills_pay_cup_events?select=method,transaction_ref,amount,sms_at,received_at,receiver_account,source_device_id&order=received_at.desc&limit=50')
 ]);
 const devices=[...new Set([...sm,...cup].map(x=>String(x.source_device_id||'')).filter(x=>/^[0-9a-f-]{36}$/i.test(x)))];
 const d=devices.length?await db<any[]>('/rest/v1/rs40_payment_devices?select=id,user_id,label,last_seen_at,online_until&id=in.('+devices.map(encodeURIComponent).join(',')+')'):[];
 const ids=[...new Set([...sm,...cup].map(x=>String(x.candidate_order_id||'')).filter(x=>/^[0-9a-f-]{36}$/i.test(x)))];
 const orders=ids.length?await db<any[]>('/rest/v1/rs5_orders?select=id,code,payment_status,status&id=in.('+ids.map(encodeURIComponent).join(',')+')'):[];
 const byDevice=new Map(d.map(x=>[x.id,x])),byOrder=new Map(orders.map(x=>[x.id,x]));
 const sms=sm.map(x=>({kind:'mobile',method:'mobile',amount:Number(x.amount),senderPhone:x.sender_phone,reference:null,smsAt:x.sms_at,receivedAt:x.received_at,device:byDevice.get(x.source_device_id)?.label||'Dispositivo',order:byOrder.get(x.candidate_order_id)||null,matchCount:Number(x.match_count||0)}));
 const bank=cup.map(x=>({kind:'cup',method:x.method,amount:Number(x.amount),senderPhone:null,reference:x.transaction_ref,smsAt:x.sms_at,receivedAt:x.received_at,receiverAccount:x.receiver_account||null,device:byDevice.get(x.source_device_id)?.label||'Dispositivo',order:null,matchCount:0}));
 return [...sms,...bank].sort((a,b)=>Date.parse(b.receivedAt)-Date.parse(a.receivedAt)).slice(0,50);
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
   const pair=matches[0],token=randomHex(32),label=String(b.label||'Teléfono Refills Shop').trim().slice(0,70)||'Teléfono Refills Shop';
   await db('/rest/v1/rs40_payment_devices','POST',{user_id:pair.user_id,label,token_hash:await sha(token),active:true,last_seen_at:null,online_until:null},'return=minimal');
   return reply({ok:true,deviceToken:token},200,cors);
  }
  if(action==='/device/heartbeat'&&req.method==='POST'){
   const token=(req.headers.get('authorization')||'').replace(/^Bearer /,'');if(!/^[a-f0-9]{64}$/.test(token))return reply({error:'Dispositivo no vinculado'},401,cors);
   const rows=await db<any[]>('/rest/v1/rs40_payment_devices?select=id,user_id&token_hash=eq.'+await sha(token)+'&active=eq.true&limit=1');
   if(!rows.length)return reply({error:'Dispositivo revocado o no reconocido'},401,cors);
   const payload=await req.json().catch(()=>({})),online=payload?.online!==false;
   const now=new Date().toISOString(),until=online?new Date(Date.now()+90000).toISOString():now;await db('/rest/v1/rs40_payment_devices?id=eq.'+encodeURIComponent(rows[0].id),'PATCH',{last_seen_at:now,online_until:until},'return=minimal');
   return reply({ok:true,serverTime:now,onlineUntil:until},200,cors);
  }
  const user=await userFrom(req);
  if(action==='/payments/lease'&&req.method==='POST'){
   if(!user)return reply({error:'Inicia sesión para continuar.'},401,cors);
   const b=await req.json().catch(()=>null),method=String(b?.method||'');
   if(!methodValid(method))return reply({error:'Método de pago no válido.'},400,cors);
   const token=randomHex(32),lease=await db<any>('/rest/v1/rpc/rs40_create_payment_lease','POST',{p_customer:user.id,p_method:method,p_token_hash:await sha(token)});
   if(!lease?.ok)return reply({error:lease?.reason==='no_worker_online'?'No hay destinatario disponible para este método. Contacta con soporte.':'No se pudo asignar un destinatario.'},409,cors);
   return reply({ok:true,leaseToken:token,method:lease.payment_method,recipient:lease.recipient,delayedOwner:!!lease.recipient?.delayedOwner,message:lease.recipient?.delayedOwner?'Ahora no hay un administrador conectado. Tu recarga se enviará al dueño y puede tardar más de lo habitual. Por favor, espera la confirmación del pago.':'',expiresAt:lease.expires_at},200,cors);
  }
  if(action==='/staff/me'&&req.method==='GET'){
   if(!user)return reply({error:'Inicia sesión.'},401,cors);
   const m=await member(user.id);if(!m?.active)return reply({active:false},200,cors);
   const [methods,devices,profile]=await Promise.all([
    db<any[]>('/rest/v1/rs40_worker_payment_methods?select=payment_method,receiver_name,receiver_phone,receiver_account,confirmation_phone,active&user_id=eq.'+user.id+'&order=payment_method'),
    db<any[]>('/rest/v1/rs40_payment_devices?select=id,label,active,last_seen_at,online_until&user_id=eq.'+user.id+'&order=created_at.desc'),
    profileRows([user.id])
   ]);
   return reply({active:true,isOwner:m.user_id===m.owner_user_id,canViewTransfers:!!m.can_view_transfers,name:profile[0]?.full_name||'',paymentMethods:methods,devices:devices.map(d=>({...d,online:!!d.active&&Date.parse(d.online_until||'')>Date.now()}))},200,cors);
  }
  if(action==='/staff/claim-invite'&&req.method==='POST'){
   if(!user)return reply({error:'Inicia sesión para aceptar la invitación.'},401,cors);
   const b=await req.json().catch(()=>null),code=String(b?.code||'').trim().toUpperCase();
   if(!/^[A-F0-9]{24}$/.test(code))return reply({error:'Código inválido.'},400,cors);
   const result=await db<any>('/rest/v1/rpc/rs40_claim_staff_invite','POST',{p_user:user.id,p_code_hash:await sha(code)});
   if(!result?.ok)return reply({error:'El código venció o ya fue usado.'},409,cors);
   return reply({ok:true},200,cors);
  }
  if(action==='/staff/payment-methods'&&req.method==='POST'){
   if(!user)return reply({error:'Inicia sesión.'},401,cors);
   const m=await member(user.id);if(!m?.active)return reply({error:'Esta cuenta no tiene acceso de trabajador.'},403,cors);
   const b=await req.json().catch(()=>null),method=String(b?.method||''),name=String(b?.receiverName||'').trim(),phone=String(b?.receiverPhone||'').replace(/\D/g,''),account=String(b?.receiverAccount||'').replace(/\D/g,''),confirm=String(b?.confirmationPhone||'').replace(/\D/g,''),active=b?.active!==false;
   if(!methodValid(method)||name.length<2||name.length>100)return reply({error:'Completa un nombre de titular válido.'},400,cors);
   if(method==='mobile'&&!/^[0-9]{8}$/.test(phone))return reply({error:'El número de saldo móvil debe tener 8 dígitos.'},400,cors);
   if(method==='wallet'&&!/^[0-9]{8,12}$/.test(phone))return reply({error:'El número MiTransfer debe tener entre 8 y 12 dígitos.'},400,cors);
   if(method==='card'&&(!/^[0-9]{8,24}$/.test(account)||!/^[0-9]{8}$/.test(confirm)))return reply({error:'La tarjeta y el número de confirmación deben tener 8 y 8–24 dígitos.'},400,cors);
   const row={user_id:user.id,payment_method:method,receiver_name:name,receiver_phone:phone,receiver_account:account,confirmation_phone:confirm,active,updated_at:new Date().toISOString()};
   await db('/rest/v1/rs40_worker_payment_methods?on_conflict=user_id,payment_method','POST',row,'resolution=merge-duplicates,return=minimal');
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
   return reply({events:await transfers()},200,cors);
  }
  if(action==='/admin/staff/invite'&&req.method==='POST'){
   if(!user||user.app_metadata?.role!=='refills_admin')return reply({error:'Solo el dueño puede invitar trabajadores.'},403,cors);
   const code=randomHex(12).toUpperCase(),expiresAt=new Date(Date.now()+24*60*60*1000).toISOString();
   await db('/rest/v1/rs40_staff_invites','POST',{owner_user_id:user.id,code_hash:await sha(code),expires_at:expiresAt},'return=minimal');
   return reply({ok:true,code,expiresAt},201,cors);
  }
  if(action==='/admin/staff'&&req.method==='GET'){
   if(!user||user.app_metadata?.role!=='refills_admin')return reply({error:'Solo el dueño puede gestionar trabajadores.'},403,cors);
   const members=await db<any[]>('/rest/v1/rs40_staff_members?select=user_id,owner_user_id,active,can_view_transfers,created_at,updated_at&owner_user_id=eq.'+user.id+'&order=created_at');
   const ids=members.map(x=>x.user_id),[profiles,methods,devices]=await Promise.all([
    profileRows(ids),
    ids.length?db<any[]>('/rest/v1/rs40_worker_payment_methods?select=user_id,payment_method,receiver_name,receiver_phone,receiver_account,confirmation_phone,active,updated_at&user_id=in.('+ids.join(',')+')'):Promise.resolve([]),
    ids.length?db<any[]>('/rest/v1/rs40_payment_devices?select=id,user_id,label,active,last_seen_at,online_until,created_at&user_id=in.('+ids.join(',')+')&order=created_at.desc'):Promise.resolve([])
   ]);
   const p=new Map(profiles.map(x=>[x.user_id,x])),ms=new Map<string,any[]>(),ds=new Map<string,any[]>();
   for(const x of methods){const a=ms.get(x.user_id)||[];a.push(x);ms.set(x.user_id,a)}
   for(const x of devices){const a=ds.get(x.user_id)||[];a.push({...x,online:!!x.active&&Date.parse(x.online_until||'')>Date.now()});ds.set(x.user_id,a)}
   return reply({staff:members.map(x=>({userId:x.user_id,isOwner:x.user_id===x.owner_user_id,active:x.active,canViewTransfers:x.can_view_transfers,createdAt:x.created_at,name:p.get(x.user_id)?.full_name||'Trabajador',phone:p.get(x.user_id)?.phone||'',paymentMethods:ms.get(x.user_id)||[],devices:ds.get(x.user_id)||[]}))},200,cors);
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
   return reply({events:await transfers()},200,cors);
  }
  return reply({error:'Ruta de trabajadores no encontrada.'},404,cors);
 }catch(e){console.error('rs40-staff',String(e).slice(0,180));return reply({error:'No se pudo completar la operación. Intenta de nuevo.'},503,cors);}
});
