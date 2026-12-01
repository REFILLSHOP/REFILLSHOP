import 'jsr:@supabase/functions-js/edge-runtime.d.ts';
const SB=Deno.env.get('SUPABASE_URL')||'';
const SECRET=(()=>{try{return JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS')||'{}').default||Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')||''}catch{return Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')||''}})();
const PUBLIC=(()=>{try{return JSON.parse(Deno.env.get('SUPABASE_PUBLISHABLE_KEYS')||'{}').default||Deno.env.get('SUPABASE_ANON_KEY')||''}catch{return Deno.env.get('SUPABASE_ANON_KEY')||''}})();
const allowed=new Set(['https://refillshop.github.io']);
const uuid=(v:unknown)=>typeof v==='string'&&/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(v);
const json=(data:unknown,status:number,cors:Record<string,string>)=>new Response(JSON.stringify(data),{status,headers:{...cors,'content-type':'application/json; charset=utf-8','cache-control':'no-store'}});
async function db(path:string,method='GET',body?:unknown,prefer?:string){const h:Record<string,string>={apikey:SECRET,authorization:'Bearer '+SECRET,'content-type':'application/json'};if(prefer)h.prefer=prefer;const r=await fetch(SB+'/rest/v1/'+path,{method,headers:h,body:body===undefined?undefined:JSON.stringify(body),signal:AbortSignal.timeout(10000)});const value=await r.json().catch(()=>null);if(!r.ok)throw Error('No se pudo guardar o consultar la conversación');return value;}
async function auth(req:Request){const bearer=req.headers.get('authorization')||'';if(!/^Bearer [\w.\-]+$/.test(bearer))return null;const r=await fetch(SB+'/auth/v1/user',{headers:{apikey:PUBLIC,authorization:bearer},signal:AbortSignal.timeout(8000)});if(!r.ok)return null;const user=await r.json().catch(()=>null);return uuid(user?.id)?user:null;}
async function availability(){try{const [a,settings]=await Promise.all([db('rpc/rs18_store_availability','POST',{}),db('rs5_settings?select=rs18_admin_seen_at&id=eq.1&limit=1')]);const seen=Date.parse(settings?.[0]?.rs18_admin_seen_at||'');return {online:a?.withinHours===true&&a?.open!==false&&Number.isFinite(seen)&&Date.now()-seen<120000,withinHours:a?.withinHours===true}}catch{return {online:false,withinHours:false}}}
async function messages(id:string){return await db('rs32_support_messages?select=id,sender,body,created_at,read_at&thread_id=eq.'+id+'&order=created_at.asc&limit=100')||[];}
Deno.serve(async req=>{
 const origin=req.headers.get('origin')||'';
 const cors:Record<string,string>=allowed.has(origin)?{'access-control-allow-origin':origin,'access-control-allow-methods':'GET,POST,OPTIONS','access-control-allow-headers':'authorization,apikey,content-type','vary':'Origin'}:{};
 if(req.method==='OPTIONS')return new Response(null,{status:allowed.has(origin)?204:403,headers:cors});
 if(origin&&!allowed.has(origin))return json({error:'Origen no permitido'},403,cors);
 if(!SB||!SECRET||!PUBLIC)return json({error:'Servicio no configurado'},503,cors);
 const u=await auth(req);if(!u)return json({error:'Inicia sesión para usar el soporte'},401,cors);
 const url=new URL(req.url),path=url.pathname.replace(/^\/rs32-support/,'');
 try{
  if(path==='/me'&&req.method==='GET'){
   const thread=(await db('rs32_support_threads?select=id,status,order_id,updated_at&user_id=eq.'+u.id+'&limit=1'))?.[0]||null;
   if(thread)await db('rs32_support_messages?thread_id=eq.'+thread.id+'&sender=eq.admin&read_at=is.null','PATCH',{read_at:new Date().toISOString()});
   return json({thread,messages:thread?await messages(thread.id):[],availability:await availability()},200,cors);
  }
  if(path==='/send'&&req.method==='POST'){
   const raw=await req.text();if(raw.length>4500)return json({error:'Mensaje demasiado largo'},413,cors);
   const b=JSON.parse(raw),body=String(b.body||'').trim(),code=String(b.orderCode||'').trim();
   if(body.length<1||body.length>2000||/[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(body)||code.length>40)return json({error:'Revisa el mensaje'},400,cors);
   let thread=(await db('rs32_support_threads?select=id,status,order_id&user_id=eq.'+u.id+'&limit=1'))?.[0];
   let orderId=null;
   if(code){const order=(await db('rs5_orders?select=id&user_id=eq.'+u.id+'&code=eq.'+encodeURIComponent(code)+'&limit=1'))?.[0];if(!order)return json({error:'Ese pedido no pertenece a tu cuenta'},400,cors);orderId=order.id;}
   if(!thread){await db('rs32_support_threads?on_conflict=user_id','POST',{user_id:u.id,order_id:orderId},'resolution=ignore-duplicates');thread=(await db('rs32_support_threads?select=id,status,order_id&user_id=eq.'+u.id+'&limit=1'))?.[0];}
   if(!thread)return json({error:'No se pudo abrir la conversación'},503,cors);
   const recent=(await db('rs32_support_messages?select=created_at&thread_id=eq.'+thread.id+'&sender=eq.customer&order=created_at.desc&limit=1'))?.[0];
   if(recent&&Date.now()-Date.parse(recent.created_at)<1500)return json({error:'Espera un momento antes de enviar otro mensaje'},429,cors);
   await db('rs32_support_messages','POST',{thread_id:thread.id,sender:'customer',body});
   if(!recent||thread.status==='closed'){
    const a=await availability();
    const auto=a.online?'Hola, recibimos tu mensaje. La atención está disponible y te responderemos por este chat.':a.withinHours?'Hola, recibimos tu mensaje. Ahora no estamos en línea; te responderemos aquí cuando volvamos.':'Hola, recibimos tu mensaje fuera del horario de atención (10:00 a 22:00, hora de Cuba). Te responderemos aquí durante el próximo horario disponible.';
    await db('rs32_support_messages','POST',{thread_id:thread.id,sender:'admin',body:'Atención automática: '+auto});
   }
   await db('rs32_support_threads?id=eq.'+thread.id,'PATCH',{status:'open',updated_at:new Date().toISOString(),...(orderId?{order_id:orderId}:{})});
   return json({ok:true},201,cors);
  }
  if(u.app_metadata?.role!=='refills_admin')return json({error:'Acceso restringido'},403,cors);
  if(path==='/admin'&&req.method==='GET'){
   const threads=await db('rs32_support_threads?select=id,user_id,order_id,status,updated_at&order=updated_at.desc&limit=80')||[];
   const ids=threads.map((t:{user_id:string})=>t.user_id).filter(uuid);
   const profiles=ids.length?await db('rs5_profiles?select=user_id,full_name&user_id=in.('+ids.join(',')+')'):[];
   return json({threads:threads.map((t:{user_id:string})=>({...t,name:profiles.find((p:{user_id:string})=>p.user_id===t.user_id)?.full_name||'Cliente'}))},200,cors);
  }
  const id=url.searchParams.get('id')||'';
  if(path==='/admin/thread'&&req.method==='GET'){
   if(!uuid(id))return json({error:'Conversación inválida'},400,cors);
   const thread=(await db('rs32_support_threads?select=id,user_id,order_id,status&id=eq.'+id+'&limit=1'))?.[0];if(!thread)return json({error:'Conversación no encontrada'},404,cors);
   await db('rs32_support_messages?thread_id=eq.'+id+'&sender=eq.customer&read_at=is.null','PATCH',{read_at:new Date().toISOString()});
   const order=thread.order_id?(await db('rs5_orders?select=code,game_name,status&user_id=eq.'+thread.user_id+'&id=eq.'+thread.order_id+'&limit=1'))?.[0]||null:null;
   return json({thread,order,messages:await messages(id)},200,cors);
  }
  if((path==='/admin/send'||path==='/admin/close')&&req.method==='POST'){
   const b=await req.json(),threadId=String(b.id||'');if(!uuid(threadId))return json({error:'Conversación inválida'},400,cors);
   const thread=(await db('rs32_support_threads?select=id&id=eq.'+threadId+'&limit=1'))?.[0];if(!thread)return json({error:'Conversación no encontrada'},404,cors);
   if(path==='/admin/close'){await db('rs32_support_threads?id=eq.'+threadId,'PATCH',{status:'closed',updated_at:new Date().toISOString()});return json({ok:true},200,cors);}
   const body=String(b.body||'').trim();if(!body||body.length>2000)return json({error:'Escribe un mensaje de hasta 2000 caracteres'},400,cors);
   await db('rs32_support_messages','POST',{thread_id:threadId,sender:'admin',body});await db('rs32_support_threads?id=eq.'+threadId,'PATCH',{status:'open',updated_at:new Date().toISOString()});
   return json({ok:true},201,cors);
  }
  return json({error:'Ruta no disponible'},404,cors);
 }catch{return json({error:'El soporte no está disponible ahora. Inténtalo de nuevo.'},503,cors)}
});
