const SB=Deno.env.get('SUPABASE_URL')||'';
const PUB=(()=>{try{return JSON.parse(Deno.env.get('SUPABASE_PUBLISHABLE_KEYS')||'{}').default||Deno.env.get('SUPABASE_ANON_KEY')||''}catch{return Deno.env.get('SUPABASE_ANON_KEY')||''}})();
const KEY=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')||'';
const H={'content-type':'application/json','cache-control':'no-store','x-content-type-options':'nosniff'};
const allowed=new Set(['https://refillshop.github.io','https://refillshop.pages.dev']);
const reply=(status:number,data:unknown,origin='')=>new Response(JSON.stringify(data),{status,headers:{...H,...(allowed.has(origin)?{'access-control-allow-origin':origin,'vary':'Origin'}:{})}});
const headers=(token=KEY)=>({'apikey':KEY,'authorization':'Bearer '+token,'content-type':'application/json'});
async function db(path:string,method='GET',body?:unknown){
 const r=await fetch(SB+'/rest/v1/'+path,{method,headers:{...headers(),Prefer:'resolution=merge-duplicates,return=representation'},body:body===undefined?undefined:JSON.stringify(body),signal:AbortSignal.timeout(10000)});
 const t=await r.text();if(!r.ok)throw Error('db_'+r.status);return t?JSON.parse(t):null;
}
async function user(req:Request){
 const token=(req.headers.get('authorization')||'').replace(/^Bearer /,'');if(!token)return null;
 const r=await fetch(SB+'/auth/v1/user',{headers:{apikey:PUB,authorization:'Bearer '+token},signal:AbortSignal.timeout(9000)});
 if(!r.ok)return null;return await r.json();
}
async function digest(s:string){const b=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s));return [...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('')}
function randomKey(){const b=crypto.getRandomValues(new Uint8Array(32));return 'RSDEV_'+[...b].map(x=>x.toString(16).padStart(2,'0')).join('')}
async function staff(uid:string){const rows=await db('rs40_staff_members?select=active,can_view_transfers&user_id=eq.'+uid+'&limit=1');return rows?.[0]?.active?rows[0]:null}
async function device(req:Request){
 const token=(req.headers.get('authorization')||'').replace(/^Bearer /,'');if(!/^RSDEV_[a-f0-9]{64}$/.test(token))return null;
 const rows=await db('rs40_payment_devices?select=id,user_id&token_hash=eq.'+await digest(token)+'&active=eq.true&limit=1');if(!rows?.[0]||!await staff(rows[0].user_id))return null;return rows[0]
}
Deno.serve(async req=>{
 const respond=(status:number,data:unknown)=>reply(status,data,req.headers.get('origin')||'');
 if(req.method==='OPTIONS')return new Response(null,{status:204,headers:{...H,'access-control-allow-origin':req.headers.get('origin')||'null','access-control-allow-headers':'authorization,content-type','access-control-allow-methods':'GET,POST,PATCH,DELETE,OPTIONS','vary':'Origin'}});
 const origin=req.headers.get('origin')||'',url=new URL(req.url),parts=url.pathname.split('/').filter(Boolean),path=parts.slice(-1)[0]||'session';
 try{
  if(path==='heartbeat'&&req.method==='POST'){
   const d=await device(req);if(!d)return respond(401,{error:'device_not_authorized'});
   await db('rs40_payment_devices?id=eq.'+d.id,'PATCH',{last_seen_at:new Date().toISOString(),online_until:new Date(Date.now()+20*60*1000).toISOString()});
   return respond(200,{ok:true,online:true});
  }
  if(path==='recipient'&&req.method==='GET'){
   const kind=url.searchParams.get('method')||'';
   if(!['mobile','card','wallet'].includes(kind))return respond(400,{error:'invalid_method'});
   const cfg=(await db('rs5_settings?select=mobile_enabled,card_enabled,wallet_enabled&id=eq.1&limit=1'))?.[0];
   if(kind==='mobile'&&!cfg?.mobile_enabled||kind==='card'&&!cfg?.card_enabled||kind==='wallet'&&!cfg?.wallet_enabled)return respond(409,{error:'method_disabled'});
   const now=new Date().toISOString();
   const devices=await db('rs40_payment_devices?select=id,user_id,online_until&active=eq.true&online_until=gt.'+encodeURIComponent(now)+'&order=online_until.desc');
   for(const d of devices||[]){
    if(!await staff(d.user_id))continue;
    const p=(await db('rs40_worker_payment_details?user_id=eq.'+d.user_id+'&limit=1'))?.[0];if(!p)continue;
    const receiver=kind==='card'?p.receiver_account:p.receiver_phone;
    const allowedMethod=kind==='card'?p.payment_method==='transfermovil':kind==='wallet'?p.payment_method==='mitransfer':true;
    if(!receiver||!allowedMethod||(kind==='card'&&!p.receiver_phone))continue;
    const prof=(await db('rs5_profiles?select=full_name&user_id=eq.'+d.user_id+'&limit=1'))?.[0];
    return respond(200,{userId:d.user_id,method:kind,receiverName:p.receiver_name||prof?.full_name||'',receiverPhone:p.receiver_phone,receiverAccount:p.receiver_account,paymentMethod:p.payment_method,onlineUntil:d.online_until});
   }
   return respond(404,{error:'no_worker_online'});
  }
  const u=await user(req);if(!u?.id)return respond(401,{error:'login_required'});
  const owner=u.app_metadata?.role==='refills_admin';
  const member=owner?null:await staff(u.id);
  if(!owner&&!member)return respond(403,{error:'not_authorized'});
  if(path==='session'&&req.method==='GET')return respond(200,{role:owner?'owner':'worker',canViewTransfers:owner||member.can_view_transfers});
  if(owner&&path==='legacy-key'&&req.method==='GET'){
   const rows=await db('rs40_security_settings?select=legacy_master_disabled&id=eq.1&limit=1');
   return respond(200,{legacyMasterDisabled:rows?.[0]?.legacy_master_disabled===true});
  }
  if(owner&&path==='legacy-key'&&req.method==='POST'){
   const b=await req.json();if(typeof b.disabled!=='boolean')return respond(400,{error:'invalid_setting'});
   await db('rs40_security_settings?id=eq.1','PATCH',{legacy_master_disabled:b.disabled,updated_at:new Date().toISOString()});
   return respond(200,{ok:true,legacyMasterDisabled:b.disabled});
  }
  if(owner&&path==='staff'&&req.method==='GET'){
   const rows=await db('rs40_staff_members?select=user_id,active,can_view_transfers,created_at&order=created_at.desc');
   const ids=(rows||[]).map((x:any)=>x.user_id).filter((x:string)=>/^[0-9a-f-]{36}$/i.test(x));
   const profiles=ids.length?await db('rs5_profiles?select=user_id,full_name,phone&user_id=in.('+ids.join(',')+')'):[];
   const devices=await db('rs40_payment_devices?select=id,user_id,label,active,created_at,last_seen_at,online_until&order=created_at.desc');
   return respond(200,{staff:(rows||[]).map((x:any)=>({...x,profile:(profiles||[]).find((p:any)=>p.user_id===x.user_id)||null})),devices:devices||[]});
  }
  if(owner&&path==='staff'&&req.method==='POST'){
   const b=await req.json();let id=String(b.userId||'');
   if(!/^[0-9a-f-]{36}$/i.test(id)){
    const phone=String(b.phone||'').replace(/[^0-9]/g,'');
    if(!/^[1-9][0-9]{7,14}$/.test(phone))return respond(400,{error:'invalid_phone'});
    const profiles=await db('rs5_profiles?select=user_id,phone&phone=eq.'+encodeURIComponent('+'+phone)+'&limit=2');
    if(profiles?.length!==1)return respond(404,{error:profiles?.length?'phone_ambiguous':'profile_not_found'});
    id=profiles[0].user_id;
   }
   await db('rs40_staff_members?on_conflict=user_id','POST',{user_id:id,active:b.active!==false,can_view_transfers:b.canViewTransfers!==false,updated_at:new Date().toISOString()});
   return respond(200,{ok:true});
  }
  if(owner&&path==='device'&&req.method==='POST'){
   const b=await req.json(),id=String(b.userId||''),label=String(b.label||'Teléfono');if(!/^[0-9a-f-]{36}$/i.test(id)||label.length>80)return respond(400,{error:'invalid_device'});
   if(!await staff(id))return respond(403,{error:'staff_required'});
   const token=randomKey(),rows=await db('rs40_payment_devices','POST',{user_id:id,label,token_hash:await digest(token)});
   return respond(201,{device:rows?.[0],token,warning:'Guarda esta clave ahora; no volverá a mostrarse.'});
  }
  if(req.method==='DELETE'&&parts[parts.length-2]==='device'&&owner){
   const id=parts[parts.length-1]||'';if(!/^[0-9a-f-]{36}$/i.test(id))return respond(400,{error:'invalid_device'});
   await db('rs40_payment_devices?id=eq.'+id,'PATCH',{active:false,online_until:null});
   return respond(200,{ok:true});
  }
  if(path==='profile'&&(req.method==='GET'||req.method==='PATCH')){
   if(!member)return respond(403,{error:'staff_only'});
   if(req.method==='GET'){const p=await db('rs40_worker_payment_details?user_id=eq.'+u.id+'&limit=1');return respond(200,{profile:p?.[0]||{}})}
   const b=await req.json(),body={user_id:u.id,receiver_name:String(b.receiverName||'').slice(0,100),receiver_phone:String(b.receiverPhone||'').slice(0,30),receiver_account:String(b.receiverAccount||'').slice(0,40),payment_method:['transfermovil','mitransfer','other'].includes(b.paymentMethod)?b.paymentMethod:'transfermovil',updated_at:new Date().toISOString()};
   await db('rs40_worker_payment_details?on_conflict=user_id','POST',body);return respond(200,{ok:true});
  }
  if(path==='transfers'&&req.method==='GET'){
   if(member&&!member.can_view_transfers)return respond(403,{error:'permission_required'});
   const cup=await db('refills_pay_cup_events?select=method,transaction_ref,amount,sms_at,received_at&order=received_at.desc&limit=50');
   const sm=await db('refills_pay_pilot_events?select=sender_phone,amount,sms_at,received_at&order=received_at.desc&limit=50');
   return respond(200,{cup:cup||[],mobile:sm||[]});
  }
  return respond(404,{error:'not_found'});
 }catch{return respond(503,{error:'service_unavailable'})}
});
