import 'jsr:@supabase/functions-js/edge-runtime.d.ts';
const SB=Deno.env.get('SUPABASE_URL')||'';
const SECRET=(()=>{try{return JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS')||'{}').default||Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')||''}catch{return Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')||''}})();
const PUBLIC=(()=>{try{return JSON.parse(Deno.env.get('SUPABASE_PUBLISHABLE_KEYS')||'{}').default||Deno.env.get('SUPABASE_ANON_KEY')||''}catch{return Deno.env.get('SUPABASE_ANON_KEY')||''}})();
const allowed=new Set(['https://refillshop.github.io']);
const uuid=(v:unknown)=>typeof v==='string'&&/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(v);
const json=(data:unknown,status:number,cors:Record<string,string>)=>new Response(JSON.stringify(data),{status,headers:{...cors,'content-type':'application/json; charset=utf-8','cache-control':'no-store'}});
async function db(path:string,method='GET',body?:unknown,prefer?:string){const h:Record<string,string>={apikey:SECRET,authorization:'Bearer '+SECRET,'content-type':'application/json'};if(prefer)h.prefer=prefer;const r=await fetch(SB+'/rest/v1/'+path,{method,headers:h,body:body===undefined?undefined:JSON.stringify(body),signal:AbortSignal.timeout(10000)});const value=await r.json().catch(()=>null);if(!r.ok)throw Error('No se pudo guardar o consultar la conversación');return value;}
async function auth(req:Request){const bearer=req.headers.get('authorization')||'';if(!/^Bearer [\w.\-]+$/.test(bearer))return null;const r=await fetch(SB+'/auth/v1/user',{headers:{apikey:PUBLIC,authorization:bearer},signal:AbortSignal.timeout(8000)});if(!r.ok)return null;const user=await r.json().catch(()=>null);return uuid(user?.id)?user:null;}
async function availability(){const clock=new Intl.DateTimeFormat('en-US',{timeZone:'America/Havana',hour:'2-digit',minute:'2-digit',hour12:false}).formatToParts(new Date());const hour=Number(clock.find(x=>x.type==='hour')?.value||0),minute=Number(clock.find(x=>x.type==='minute')?.value||0);const nextOpeningMinutes=hour<10?600-hour*60-minute:hour>=22?2040-hour*60-minute:0;try{const [a,settings]=await Promise.all([db('rpc/rs18_store_availability','POST',{}),db('rs5_settings?select=rs18_admin_seen_at&id=eq.1&limit=1')]);const seen=Date.parse(settings?.[0]?.rs18_admin_seen_at||'');return {online:a?.withinHours===true&&a?.open!==false&&Number.isFinite(seen)&&Date.now()-seen<120000,withinHours:a?.withinHours===true,nextOpeningMinutes}}catch{return {online:false,withinHours:false,nextOpeningMinutes}}}
async function signedMedia(path:string){const r=await fetch(SB+'/storage/v1/object/sign/rs33-support/'+path,{method:'POST',headers:{apikey:SECRET,authorization:'Bearer '+SECRET,'content-type':'application/json'},body:JSON.stringify({expiresIn:600})});if(!r.ok)return '';const data=await r.json();return data.signedURL?SB+'/storage/v1'+data.signedURL:'';}
async function messages(id:string){const rows=await db('rs32_support_messages?select=id,sender,body,created_at,read_at,media_path,media_type&thread_id=eq.'+id+'&order=created_at.asc&limit=100')||[];return await Promise.all(rows.map(async(m:{media_path?:string})=>({...m,media_url:m.media_path?await signedMedia(m.media_path):null})));}
async function ensureThread(uid:string){let thread=(await db('rs32_support_threads?select=id,status,order_id&user_id=eq.'+uid+'&limit=1'))?.[0];if(!thread){await db('rs32_support_threads?on_conflict=user_id','POST',{user_id:uid},'resolution=ignore-duplicates');thread=(await db('rs32_support_threads?select=id,status,order_id&user_id=eq.'+uid+'&limit=1'))?.[0];}return thread;}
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
   const thread=(await db('rs32_support_threads?select=id,status,order_id,updated_at,admin_typing_at&user_id=eq.'+u.id+'&limit=1'))?.[0]||null;
   if(thread)await db('rs32_support_messages?thread_id=eq.'+thread.id+'&sender=eq.admin&read_at=is.null','PATCH',{read_at:new Date().toISOString()});
   return json({thread,messages:thread?await messages(thread.id):[],availability:await availability()},200,cors);
  }
  if(path==='/unread'&&req.method==='GET'){
   const thread=(await db('rs32_support_threads?select=id&user_id=eq.'+u.id+'&limit=1'))?.[0];
   const rows=thread?await db('rs32_support_messages?select=id&thread_id=eq.'+thread.id+'&sender=eq.admin&read_at=is.null&limit=99'):[];
   return json({count:rows.length},200,cors);
  }
  if(path==='/typing'&&req.method==='POST'){
   const thread=await ensureThread(u.id);if(!thread)return json({error:'Conversación no disponible'},503,cors);
   await db('rs32_support_threads?id=eq.'+thread.id,'PATCH',{customer_typing_at:new Date().toISOString()});return json({ok:true},200,cors);
  }
  if(path==='/upload'&&req.method==='POST'){
   const content=req.headers.get('content-type')||'',kind=content.startsWith('image/')?'image':content.startsWith('audio/')?'audio':'';
   if(!kind||!['image/jpeg','image/png','image/webp','audio/webm','audio/ogg','audio/mp4'].includes(content))return json({error:'Formato de archivo no admitido'},415,cors);
   const size=Number(req.headers.get('content-length')||0);if(size>3145728)return json({error:'El archivo supera los 3 MB'},413,cors);
   const bytes=await req.arrayBuffer();if(!bytes.byteLength||bytes.byteLength>3145728)return json({error:'El archivo debe tener hasta 3 MB'},413,cors);
   const signature=new Uint8Array(bytes.slice(0,16));const ascii=String.fromCharCode(...signature);
   const valid=content==='image/jpeg'?signature[0]===255&&signature[1]===216:content==='image/png'?ascii.startsWith('\x89PNG'):content==='image/webp'?ascii.startsWith('RIFF')&&ascii.slice(8,12)==='WEBP':content==='audio/ogg'?ascii.startsWith('OggS'):content==='audio/webm'?ascii.startsWith('\x1aE\xdf\xa3'):content==='audio/mp4'?ascii.includes('ftyp'):false;
   if(!valid)return json({error:'Archivo inválido'},415,cors);
   const thread=await ensureThread(u.id);if(!thread)return json({error:'Conversación no disponible'},503,cors);
   const ext=content==='image/jpeg'?'jpg':content==='image/png'?'png':content==='image/webp'?'webp':content==='audio/ogg'?'ogg':content==='audio/mp4'?'m4a':'webm';
   const storagePath=u.id+'/'+crypto.randomUUID()+'.'+ext;
   const upload=await fetch(SB+'/storage/v1/object/rs33-support/'+storagePath,{method:'POST',headers:{apikey:SECRET,authorization:'Bearer '+SECRET,'content-type':content,'x-upsert':'false'},body:bytes});
   if(!upload.ok)return json({error:'No se pudo adjuntar el archivo'},503,cors);
   await db('rs32_support_messages','POST',{thread_id:thread.id,sender:'customer',body:kind==='image'?'Imagen adjunta':'Nota de voz',media_path:storagePath,media_type:kind});
   await db('rs32_support_threads?id=eq.'+thread.id,'PATCH',{status:'open',updated_at:new Date().toISOString()});return json({ok:true},201,cors);
  }
  if(path==='/send'&&req.method==='POST'){
   const raw=await req.text();if(raw.length>4500)return json({error:'Mensaje demasiado largo'},413,cors);
   const b=JSON.parse(raw),body=String(b.body||'').trim(),code=String(b.orderCode||'').trim();
   if(body.length<1||body.length>2000||/[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(body)||code.length>40)return json({error:'Revisa el mensaje'},400,cors);
   let thread=(await db('rs32_support_threads?select=id,status,order_id&user_id=eq.'+u.id+'&limit=1'))?.[0];
   let orderId=null;
   if(code){const order=(await db('rs5_orders?select=id&user_id=eq.'+u.id+'&code=eq.'+encodeURIComponent(code)+'&limit=1'))?.[0];if(!order)return json({error:'Ese pedido no pertenece a tu cuenta'},400,cors);orderId=order.id;}
   if(!thread){thread=await ensureThread(u.id);}
   if(!thread)return json({error:'No se pudo abrir la conversación'},503,cors);
   const recent=(await db('rs32_support_messages?select=created_at&thread_id=eq.'+thread.id+'&sender=eq.customer&order=created_at.desc&limit=1'))?.[0];
   if(recent&&Date.now()-Date.parse(recent.created_at)<1500)return json({error:'Espera un momento antes de enviar otro mensaje'},429,cors);
   await db('rs32_support_messages','POST',{thread_id:thread.id,sender:'customer',body});
   if(!recent||thread.status==='closed'){
    const a=await availability();
    const auto=a.online?'Hola, recibimos tu mensaje. La atención está disponible y te responderemos por este chat.':a.withinHours?'Hola, recibimos tu mensaje. Ahora no estamos en línea; te responderemos aquí cuando volvamos.':'Hola, recibimos tu mensaje fuera del horario de atención (10:00 a 22:00, hora de Cuba). La próxima jornada comienza en aproximadamente '+Math.max(1,Math.ceil(a.nextOpeningMinutes/60))+' horas; te responderemos aquí cuando haya atención disponible.';
    await db('rs32_support_messages','POST',{thread_id:thread.id,sender:'admin',body:'Atención automática: '+auto});
   }
   await db('rs32_support_threads?id=eq.'+thread.id,'PATCH',{status:'open',updated_at:new Date().toISOString(),...(orderId?{order_id:orderId}:{})});
   return json({ok:true},201,cors);
  }
  if(u.app_metadata?.role!=='refills_admin')return json({error:'Acceso restringido'},403,cors);
  if(path==='/admin'&&req.method==='GET'){
   const threads=await db('rs32_support_threads?select=id,user_id,order_id,status,updated_at,customer_typing_at&order=updated_at.desc&limit=80')||[];
   const ids=threads.map((t:{user_id:string})=>t.user_id).filter(uuid);
   const profiles=ids.length?await db('rs5_profiles?select=user_id,full_name&user_id=in.('+ids.join(',')+')'):[];
   const [unread,lastMessages]=await Promise.all([
    db('rs32_support_messages?select=thread_id&sender=eq.customer&read_at=is.null&limit=500'),
    db('rs32_support_messages?select=thread_id,sender,body,created_at&order=created_at.desc&limit=500')
   ]);
   const unreadRows=unread||[],recentRows=lastMessages||[];
   return json({threads:threads.map((t:{user_id:string,id:string})=>{
    const latest=recentRows.find((m:{thread_id:string})=>m.thread_id===t.id);
    return {...t,
     unread:unreadRows.filter((m:{thread_id:string})=>m.thread_id===t.id).length,
     name:profiles.find((p:{user_id:string})=>p.user_id===t.user_id)?.full_name||'Cliente',
     last_message:latest?.body||'',
     last_sender:latest?.sender||'',
     last_message_at:latest?.created_at||null
    };
   })},200,cors);
  }
  if(path==='/admin/templates'&&req.method==='GET')return json({templates:await db('rs33_support_templates?select=id,title,body,sort_order&order=sort_order.asc&limit=30')},200,cors);
  if(path==='/admin/templates'&&req.method==='POST'){
   const b=await req.json(),title=String(b.title||'').trim(),body=String(b.body||'').trim(),id=String(b.id||'');
   if(!title||title.length>50||!body||body.length>1000)return json({error:'Completa el título y la respuesta'},400,cors);
   if(id&&uuid(id))await db('rs33_support_templates?id=eq.'+id,'PATCH',{title,body});
   else await db('rs33_support_templates','POST',{title,body,sort_order:Date.now()%1000000});
   return json({ok:true},200,cors);
  }
  const id=url.searchParams.get('id')||'';
  if(path==='/admin/thread'&&req.method==='GET'){
   if(!uuid(id))return json({error:'Conversación inválida'},400,cors);
   const thread=(await db('rs32_support_threads?select=id,user_id,order_id,status,customer_typing_at&id=eq.'+id+'&limit=1'))?.[0];if(!thread)return json({error:'Conversación no encontrada'},404,cors);
   await db('rs32_support_messages?thread_id=eq.'+id+'&sender=eq.customer&read_at=is.null','PATCH',{read_at:new Date().toISOString()});
   const order=thread.order_id?(await db('rs5_orders?select=code,game_name,status&user_id=eq.'+thread.user_id+'&id=eq.'+thread.order_id+'&limit=1'))?.[0]||null:null;
   const orders=await db('rs5_orders?select=id,code,game_name,status,created_at&user_id=eq.'+thread.user_id+'&order=created_at.desc&limit=8')||[];
   return json({thread,order,orders,messages:await messages(id)},200,cors);
  }
  if(path==='/admin/typing'&&req.method==='POST'){
   const b=await req.json();if(!uuid(b.id))return json({error:'Conversación inválida'},400,cors);
   await db('rs32_support_threads?id=eq.'+b.id,'PATCH',{admin_typing_at:new Date().toISOString()});return json({ok:true},200,cors);
  }
  if(path==='/admin/upload'&&req.method==='POST'){
   const id=url.searchParams.get('id')||'';if(!uuid(id))return json({error:'Conversación inválida'},400,cors);
   const thread=(await db('rs32_support_threads?select=id&id=eq.'+id+'&limit=1'))?.[0];if(!thread)return json({error:'Conversación no encontrada'},404,cors);
   const content=req.headers.get('content-type')||'',kind=content.startsWith('image/')?'image':content.startsWith('audio/')?'audio':'';
   if(!kind||!['image/jpeg','image/png','image/webp','audio/webm','audio/ogg','audio/mp4'].includes(content))return json({error:'Formato no admitido'},415,cors);
   const bytes=await req.arrayBuffer();if(!bytes.byteLength||bytes.byteLength>3145728)return json({error:'El archivo debe tener hasta 3 MB'},413,cors);
   const signature=new Uint8Array(bytes.slice(0,16)),ascii=String.fromCharCode(...signature);
   const valid=content==='image/jpeg'?signature[0]===255&&signature[1]===216:content==='image/png'?ascii.startsWith('\x89PNG'):content==='image/webp'?ascii.startsWith('RIFF')&&ascii.slice(8,12)==='WEBP':content==='audio/ogg'?ascii.startsWith('OggS'):content==='audio/webm'?ascii.startsWith('\x1aE\xdf\xa3'):ascii.includes('ftyp');
   if(!valid)return json({error:'Archivo inválido'},415,cors);
   const ext=content==='image/jpeg'?'jpg':content==='image/png'?'png':content==='image/webp'?'webp':content==='audio/ogg'?'ogg':content==='audio/mp4'?'m4a':'webm',storagePath='admin/'+crypto.randomUUID()+'.'+ext;
   const upload=await fetch(SB+'/storage/v1/object/rs33-support/'+storagePath,{method:'POST',headers:{apikey:SECRET,authorization:'Bearer '+SECRET,'content-type':content,'x-upsert':'false'},body:bytes});
   if(!upload.ok)return json({error:'No se pudo adjuntar'},503,cors);
   await db('rs32_support_messages','POST',{thread_id:id,sender:'admin',body:kind==='image'?'Imagen adjunta':'Nota de voz',media_path:storagePath,media_type:kind});
   await db('rs32_support_threads?id=eq.'+id,'PATCH',{status:'open',updated_at:new Date().toISOString()});return json({ok:true},201,cors);
  }
  if(path==='/admin/link-order'&&req.method==='POST'){
   const b=await req.json();if(!uuid(b.id)||!uuid(b.orderId))return json({error:'Pedido inválido'},400,cors);
   const thread=(await db('rs32_support_threads?select=user_id&id=eq.'+b.id+'&limit=1'))?.[0];if(!thread)return json({error:'Conversación no encontrada'},404,cors);
   const order=(await db('rs5_orders?select=id&user_id=eq.'+thread.user_id+'&id=eq.'+b.orderId+'&limit=1'))?.[0];if(!order)return json({error:'Pedido de otro cliente'},400,cors);
   await db('rs32_support_threads?id=eq.'+b.id,'PATCH',{order_id:order.id});return json({ok:true},200,cors);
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
