import 'jsr:@supabase/functions-js/edge-runtime.d.ts';
const SB=Deno.env.get('SUPABASE_URL')||'';
const SERVICE=(()=>{try{return JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS')||'{}').default||Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')||''}catch{return Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')||''}})();
const PUBLIC=(()=>{try{return JSON.parse(Deno.env.get('SUPABASE_PUBLISHABLE_KEYS')||'{}').default||Deno.env.get('SUPABASE_ANON_KEY')||''}catch{return Deno.env.get('SUPABASE_ANON_KEY')||''}})();
const ORIGIN='https://refillshop.github.io';
const cubaDay=(date:Date)=>{const parts=new Intl.DateTimeFormat('en-US',{timeZone:'America/Havana',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(date);const get=(type:string)=>parts.find(x=>x.type===type)?.value||'';return get('year')+'-'+get('month')+'-'+get('day')};
const json=(data:unknown,status:number,headers:Record<string,string>)=>new Response(JSON.stringify(data),{status,headers:{...headers,'content-type':'application/json; charset=utf-8','cache-control':'no-store'}});
Deno.serve(async req=>{
 const origin=req.headers.get('origin')||'';
 const cors:Record<string,string>=origin===ORIGIN?{'access-control-allow-origin':ORIGIN,'access-control-allow-methods':'GET,POST,OPTIONS','access-control-allow-headers':'apikey,authorization,content-type','vary':'Origin'}:{};
 if(req.method==='OPTIONS')return new Response(null,{status:origin===ORIGIN?204:403,headers:cors});
 if(origin&&origin!==ORIGIN)return json({error:'Origen no permitido'},403,cors);
 if(!SB||!SERVICE||!PUBLIC)return json({error:'Servicio no disponible'},503,cors);
 const path=new URL(req.url).pathname;
 if(path==='/rs29-traffic/visit'&&req.method==='POST'){
  if(origin!==ORIGIN||req.headers.get('apikey')!==PUBLIC)return json({error:'Solicitud no autorizada'},403,cors);
  try{
   const raw=await req.text();if(raw.length>250)return json({error:'Datos inválidos'},400,cors);
   const body=JSON.parse(raw);if(!/^[0-9a-f-]{36}$/i.test(body.sessionId)||!['inicio','recargas','detalle','gift','revendedores'].includes(body.page))return json({error:'Datos inválidos'},400,cors);
   const parts=new Intl.DateTimeFormat('en-US',{timeZone:'America/Havana',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());const part=(type:string)=>parts.find(x=>x.type===type)?.value||'';const day=part('year')+'-'+part('month')+'-'+part('day');
   const r=await fetch(SB+'/rest/v1/rs29_public_traffic?on_conflict=visit_day,session_id,page',{method:'POST',headers:{apikey:SERVICE,authorization:'Bearer '+SERVICE,'content-type':'application/json',Prefer:'resolution=merge-duplicates'},body:JSON.stringify({visit_day:day,session_id:body.sessionId,page:body.page,last_seen_at:new Date().toISOString()})});
   return r.ok?new Response(null,{status:204,headers:cors}):json({error:'No se pudo registrar'},503,cors);
  }catch{return json({error:'Datos inválidos'},400,cors)}
 }
 if(path==='/rs29-traffic/step'&&req.method==='POST'){
  if(origin!==ORIGIN||req.headers.get('apikey')!==PUBLIC)return json({error:'Solicitud no autorizada'},403,cors);
  try{const raw=await req.text();if(raw.length>180)return json({error:'Datos inválidos'},400,cors);
   const body=JSON.parse(raw);if(!/^[0-9a-f-]{36}$/i.test(body.sessionId)||!['offer','account','payment','order'].includes(body.step))return json({error:'Datos inválidos'},400,cors);
   const day=cubaDay(new Date());
   const r=await fetch(SB+'/rest/v1/rs34_checkout_steps?on_conflict=visit_day,session_id,step',{method:'POST',headers:{apikey:SERVICE,authorization:'Bearer '+SERVICE,'content-type':'application/json',Prefer:'resolution=ignore-duplicates'},body:JSON.stringify({visit_day:day,session_id:body.sessionId,step:body.step})});
   return r.ok?new Response(null,{status:204,headers:cors}):json({error:'No se pudo registrar'},503,cors);
  }catch{return json({error:'Datos inválidos'},400,cors)}
 }
 if(path==='/rs29-traffic/admin'&&req.method==='GET'){
  const authorization=req.headers.get('authorization')||'';
  if(!/^Bearer [\w.\-]+$/.test(authorization))return json({error:'Inicia sesión'},401,cors);
  const verified=await fetch(SB+'/functions/v1/rs10-api/admin/session',{headers:{apikey:PUBLIC,authorization},signal:AbortSignal.timeout(8000)}).catch(()=>null);
  if(!verified?.ok)return json({error:'Sin permisos de administrador'},403,cors);
  const headers={apikey:SERVICE,authorization:'Bearer '+SERVICE,'content-type':'application/json'};
  const [r,f]=await Promise.all([fetch(SB+'/rest/v1/rpc/rs29_traffic_report',{method:'POST',headers,body:'{}'}),fetch(SB+'/rest/v1/rs34_checkout_steps?select=step,session_id&visit_day=gte.'+cubaDay(new Date(Date.now()-6*86400000))+'&limit=10000',{headers})]);
  if(!r.ok)return json({error:'No se pudieron consultar las visitas'},503,cors);
  const report=await r.json(),events=f.ok?await f.json():[];
  report.funnel=Object.fromEntries(['offer','account','payment','order'].map(step=>[step,new Set(events.filter((x:{step:string})=>x.step===step).map((x:{session_id:string})=>x.session_id)).size]));
  return json(report,200,cors);
 }
 return json({error:'Ruta no disponible'},404,cors);
});
