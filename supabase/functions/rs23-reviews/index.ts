import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const SB=Deno.env.get('SUPABASE_URL')||'';
const SECRET=(()=>{try{return JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS')||'{}').default||Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')||''}catch{return Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')||''}})();
const PUBLIC=(()=>{try{return JSON.parse(Deno.env.get('SUPABASE_PUBLISHABLE_KEYS')||'{}').default||Deno.env.get('SUPABASE_ANON_KEY')||''}catch{return Deno.env.get('SUPABASE_ANON_KEY')||''}})();
const origins=new Set(['https://refillshop.github.io','https://refillshop.pages.dev','https://reseller-preview.refillshop.pages.dev']);
const uuid=(x:unknown)=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(x);
const reply=(data:unknown,status:number,cors:Record<string,string>)=>new Response(JSON.stringify(data),{status,headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store',...cors}});
async function db(path:string,method='GET',body?:unknown,prefer?:string){const h:Record<string,string>={apikey:SECRET,authorization:'Bearer '+SECRET,accept:'application/json','content-type':'application/json'};if(prefer)h.prefer=prefer;const r=await fetch(SB+'/rest/v1/'+path,{method,headers:h,body:body===undefined?undefined:JSON.stringify(body),signal:AbortSignal.timeout(12000)});const data=await r.json().catch(()=>null);if(!r.ok)throw Error('No se pudo consultar o guardar el registro');return data;}
async function user(req:Request){const auth=req.headers.get('authorization')||'';if(!/^Bearer [\w.\-]+$/.test(auth))return null;const r=await fetch(SB+'/auth/v1/user',{headers:{apikey:PUBLIC,authorization:auth},signal:AbortSignal.timeout(10000)});if(!r.ok)return null;const x=await r.json().catch(()=>null);return uuid(x?.id)?x:null;}
async function photoUrl(path:string){const r=await fetch(SB+'/storage/v1/object/sign/rs35-reviews/'+path,{method:'POST',headers:{apikey:SECRET,authorization:'Bearer '+SECRET,'content-type':'application/json'},body:'{"expiresIn":600}'});if(!r.ok)return '';const x=await r.json();return x.signedURL?SB+'/storage/v1'+x.signedURL:'';}
async function withPhotos(rows:Array<{photo_path?:string}>){return await Promise.all(rows.map(async row=>({...row,photo_url:row.photo_path?await photoUrl(row.photo_path):null})));}
Deno.serve(async req=>{
 const origin=req.headers.get('origin')||'';
 const cors:Record<string,string>=origins.has(origin)?{'access-control-allow-origin':origin,'vary':'Origin','access-control-allow-methods':'GET, POST, OPTIONS','access-control-allow-headers':'authorization,content-type,apikey'}:{};
 if(req.method==='OPTIONS')return new Response(null,{status:204,headers:cors});
 if(origin&&!origins.has(origin))return reply({error:'Origen no permitido'},403,cors);
 if(!SB||!SECRET||!PUBLIC)return reply({error:'Servicio no configurado'},503,cors);
 const path=new URL(req.url).pathname.replace(/^\/rs23-reviews\/?/,'/');
 try{
  if(path==='/public'&&req.method==='GET'){
   const rows=await db('rs23_reviews?select=rating,comment,game_name,display_name,created_at,admin_reply,photo_path&status=eq.approved&order=created_at.desc&limit=8');
   return reply({reviews:await withPhotos(rows||[])},200,cors);
  }
  const u=await user(req);if(!u)return reply({error:'Inicia sesión para continuar'},401,cors);
  if(path==='/mine'&&req.method==='GET'){
   const rows=await db('rs23_reviews?select=order_id,rating,comment,status,created_at&user_id=eq.'+u.id+'&order=created_at.desc&limit=100');
   return reply({reviews:rows||[]},200,cors);
  }
  if(path==='/submit'&&req.method==='POST'){
   const raw=await req.text();if(raw.length>1200)return reply({error:'Reseña demasiado larga'},413,cors);
   const b=JSON.parse(raw||'{}'),orderId=String(b.orderId||''),rating=Number(b.rating),comment=String(b.comment||'').trim().replace(/\s+/g,' ');
   if(!uuid(orderId)||!Number.isInteger(rating)||rating<1||rating>5||comment.length<10||comment.length>400||/[\x00-\x1f]/.test(comment)||/https?:\/\/|www\./i.test(comment))return reply({error:'Escribe una reseña de 10 a 400 caracteres, sin enlaces'},400,cors);
   const orders=await db('rs5_orders?select=id,game_name,status,payment_status&user_id=eq.'+u.id+'&id=eq.'+orderId+'&limit=1');
   const o=orders?.[0];if(!o||o.status!=='completed'||o.payment_status!=='paid')return reply({error:'Solo puedes reseñar una recarga completada y pagada'},403,cors);
   const profile=(await db('rs5_profiles?select=full_name&user_id=eq.'+u.id+'&limit=1'))?.[0];
   const words=String(profile?.full_name||'Cliente').trim().split(/\s+/).filter(Boolean);
   const display=(words[0]||'Cliente').slice(0,22)+(words[1]?' '+words[1].slice(0,1).toUpperCase()+'.':'');
   try{await db('rs23_reviews','POST',{order_id:orderId,user_id:u.id,rating,comment,game_name:String(o.game_name||'Recarga').slice(0,80),display_name:display,status:'pending'},'return=representation');}
   catch{return reply({error:'Esta compra ya tiene una reseña o no se pudo registrarla'},409,cors);}
   return reply({ok:true,status:'pending'},201,cors);
  }
  if(path==='/photo'&&req.method==='POST'){
   const orderId=new URL(req.url).searchParams.get('orderId')||'';if(!uuid(orderId))return reply({error:'Pedido inválido'},400,cors);
   const review=(await db('rs23_reviews?select=id,photo_path&user_id=eq.'+u.id+'&order_id=eq.'+orderId+'&status=eq.pending&limit=1'))?.[0];
   if(!review||review.photo_path)return reply({error:'La reseña no admite otra foto'},409,cors);
   const type=req.headers.get('content-type')||'';if(!['image/jpeg','image/png','image/webp'].includes(type))return reply({error:'Solo se admiten imágenes JPG, PNG o WebP'},415,cors);
   const bytes=await req.arrayBuffer();if(!bytes.byteLength||bytes.byteLength>3145728)return reply({error:'La foto debe tener hasta 3 MB'},413,cors);
   const sig=new Uint8Array(bytes.slice(0,12)),head=String.fromCharCode(...sig),valid=type==='image/jpeg'?sig[0]===255&&sig[1]===216:type==='image/png'?head.startsWith('\x89PNG'):head.startsWith('RIFF')&&head.slice(8,12)==='WEBP';
   if(!valid)return reply({error:'Imagen inválida'},415,cors);
   const path=u.id+'/'+crypto.randomUUID()+'.'+(type==='image/jpeg'?'jpg':type==='image/png'?'png':'webp');
   const r=await fetch(SB+'/storage/v1/object/rs35-reviews/'+path,{method:'POST',headers:{apikey:SECRET,authorization:'Bearer '+SECRET,'content-type':type,'x-upsert':'false'},body:bytes});
   if(!r.ok)return reply({error:'No se pudo guardar la foto'},503,cors);
   await db('rs23_reviews?id=eq.'+review.id,'PATCH',{photo_path:path});return reply({ok:true},201,cors);
  }
  if(u.app_metadata?.role!=='refills_admin')return reply({error:'Acceso restringido'},403,cors);
  if(path==='/admin'&&req.method==='GET'){
   const rows=await db('rs23_reviews?select=id,rating,comment,game_name,display_name,status,created_at,admin_reply,replied_at,photo_path&order=created_at.desc&limit=100');
   return reply({reviews:await withPhotos(rows||[])},200,cors);
  }
  if(path==='/admin/reply'&&req.method==='POST'){
   const b=await req.json(),id=String(b.id||''),answer=String(b.reply||'').trim();
   if(!uuid(id)||answer.length<2||answer.length>500||/[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(answer))return reply({error:'Respuesta inválida (2 a 500 caracteres)'},400,cors);
   const rows=await db('rs23_reviews?id=eq.'+id+'&status=eq.approved','PATCH',{admin_reply:answer,replied_at:new Date().toISOString()},'return=representation');
   if(!rows?.length)return reply({error:'Publica primero la reseña para responder'},409,cors);
   return reply({ok:true},200,cors);
  }
  if(path==='/admin/moderate'&&req.method==='POST'){
   const b=await req.json(),id=String(b.id||''),status=String(b.status||'');
   if(!uuid(id)||status!=='approved')return reply({error:'Decisión inválida'},400,cors);
   const rows=await db('rs23_reviews?id=eq.'+id+'&status=eq.pending','PATCH',{status,moderated_at:new Date().toISOString()},'return=representation');
   if(!rows?.length)return reply({error:'La reseña ya fue gestionada'},409,cors);
   return reply({ok:true},200,cors);
  }
  return reply({error:'Ruta no disponible'},404,cors);
 }catch(error){return reply({error:error instanceof Error?error.message:'Servicio no disponible'},503,cors);}
});
