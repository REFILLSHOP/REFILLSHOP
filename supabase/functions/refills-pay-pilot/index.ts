const headers={'content-type':'application/json','cache-control':'no-store'};
const reply=(status:number,data:unknown)=>new Response(JSON.stringify(data),{status,headers});
async function equal(a:string,b:string){
 const x=new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(a)));
 const y=new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(b)));
 let diff=0;for(let i=0;i<x.length;i++)diff|=x[i]^y[i];return diff===0;
}
async function reconcileWallet(sb:string,key:string,kind:string,eventKey:string){
 try{await fetch(sb+'/functions/v1/rs12-reseller/internal/wallet/reconcile',{method:'POST',headers:{apikey:key,authorization:'Bearer '+key,'content-type':'application/json'},body:JSON.stringify({kind,key:eventKey}),signal:AbortSignal.timeout(12000)});}catch{}
}
Deno.serve(async req=>{
 if(req.method!=='POST')return reply(405,{error:'method'});
 const master=Deno.env.get('REFILLS_PAY_DEVICE_TOKEN')||'',authorization=req.headers.get('authorization')||'';
 let deviceId:string|null=null,isOwner=false,authorized=false;
 if(master&&/^[A-Za-z0-9_-]{32,128}$/.test(master)&&await equal(authorization,'Bearer '+master)){
  try{const sb=Deno.env.get('SUPABASE_URL')!,key=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
   const r=await fetch(sb+'/rest/v1/rs40_security_settings?select=legacy_master_disabled&id=eq.1&limit=1',{headers:{apikey:key,authorization:'Bearer '+key},signal:AbortSignal.timeout(5000)});
   const rows=r.ok?await r.json().catch(()=>[]):[];authorized=Array.isArray(rows)&&rows.length===1&&rows[0].legacy_master_disabled!==true;isOwner=authorized;
  }catch{authorized=false}
 }
 if(!authorized){
  const token=authorization.replace(/^Bearer /,'');if(!/^(?:RSDEV_)?[a-f0-9]{64}$/.test(token))return reply(401,{error:'unauthorized'});
  const sb=Deno.env.get('SUPABASE_URL')!,key=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,auth={apikey:key,authorization:'Bearer '+key,'content-type':'application/json'};
  const digest=new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token))),hash=[...digest].map(x=>x.toString(16).padStart(2,'0')).join('');
  const found=await fetch(sb+'/rest/v1/rs40_payment_devices?select=id,user_id&token_hash=eq.'+hash+'&active=eq.true&limit=1',{headers:auth,signal:AbortSignal.timeout(8000)}),rows=found.ok?await found.json().catch(()=>[]):[];
  if(!Array.isArray(rows)||rows.length!==1)return reply(401,{error:'unauthorized'});
  const r=await fetch(sb+'/rest/v1/rs40_staff_members?select=user_id,owner_user_id&user_id=eq.'+encodeURIComponent(rows[0].user_id)+'&active=eq.true&limit=1',{headers:auth,signal:AbortSignal.timeout(8000)}),members=r.ok?await r.json().catch(()=>[]):[];
  if(!Array.isArray(members)||members.length!==1)return reply(401,{error:'unauthorized'});
  deviceId=String(rows[0].id);isOwner=members[0].user_id===members[0].owner_user_id;
 }

 try{
  const raw=await req.text();if(raw.length>1024)return reply(413,{error:'too_large'});
  const b=JSON.parse(raw);
  if(b&&typeof b==='object'&&['card','wallet'].includes(b.method)){
   const fields=Object.keys(b).sort().join(','),hasReceiver=b.method==='card'&&fields==='amount,method,receiverAccount,reference,timestamp';
   if(hasReceiver&&(typeof b.receiverAccount!=='string'||!/^[0-9]{8,24}$/.test(b.receiverAccount)))return reply(400,{error:'invalid_receiver'});
   if((fields!=='amount,method,reference,timestamp'&&!hasReceiver)||typeof b.reference!=='string'||!/^[A-Z0-9]{6,40}$/.test(b.reference)||typeof b.amount!=='string'||!/^\d{1,7}(\.\d{1,2})?$/.test(b.amount)||Number(b.amount)<=0||Number(b.amount)>1000000||!Number.isSafeInteger(b.timestamp))return reply(400,{error:'invalid_cup_event'});
   if(b.timestamp<946684800000||b.timestamp>=4102444800000)return reply(400,{error:'invalid_timestamp'});
   const sb=Deno.env.get('SUPABASE_URL')!,key=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
   const saved=await fetch(sb+'/rest/v1/refills_pay_cup_events?on_conflict=method,transaction_ref',{method:'POST',headers:{apikey:key,authorization:'Bearer '+key,'content-type':'application/json',Prefer:'resolution=ignore-duplicates,return=minimal'},body:JSON.stringify({method:b.method,transaction_ref:b.reference,amount:b.amount,sms_at:new Date(b.timestamp).toISOString(),receiver_account:hasReceiver?b.receiverAccount:null,staff_eligible:!isOwner&&!!deviceId,auto_eligible:isOwner&&(b.method==='wallet'||hasReceiver),source_device_id:deviceId}),signal:AbortSignal.timeout(8000)});
   if(!saved.ok)return reply(503,{error:'cup_event_not_saved'});
   if((isOwner||!!deviceId)&&(b.method==='wallet'||hasReceiver)){try{const result=await fetch(sb+'/functions/v1/rs10-api/internal/refills-pay/cup-auto-deliver',{method:'POST',headers:{apikey:key,authorization:'Bearer '+key,'content-type':'application/json'},body:JSON.stringify({method:b.method,reference:b.reference}),signal:AbortSignal.timeout(35000)});const data=await result.json().catch(()=>({}));if(result.ok){await reconcileWallet(sb,key,b.method,b.reference);return reply(200,{ok:true,mode:data.mode||'review_only'});}}catch{}}
   await reconcileWallet(sb,key,b.method,b.reference);return reply(200,{ok:true,mode:'review_only'});
  }
if(!b||typeof b!=='object'||Object.keys(b).sort().join(',')!=='amount,id,phone,timestamp')return reply(400,{error:'invalid_fields'});
  if(typeof b.id!=='string'||!/^[0-9a-f]{64}$/.test(b.id)||typeof b.phone!=='string'||!/^[56][0-9]{7}$/.test(b.phone)||typeof b.amount!=='string'||!/^\d{1,6}(\.\d{1,2})?$/.test(b.amount)||Number(b.amount)<=0||Number(b.amount)>100000||!Number.isSafeInteger(b.timestamp))return reply(400,{error:'invalid_event'});
  if(b.timestamp<946684800000||b.timestamp>=4102444800000)return reply(400,{error:'invalid_timestamp'});
  const sb=Deno.env.get('SUPABASE_URL')!,key=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  const serviceHeaders={'apikey':key,'authorization':`Bearer ${key}`,'content-type':'application/json'};
  const smsAt=new Date(b.timestamp).toISOString();
  const found=await fetch(sb+'/rest/v1/rpc/rs40_device_mobile_candidates',{method:'POST',headers:serviceHeaders,body:JSON.stringify({p_device:deviceId,p_phone:b.phone,p_amount:b.amount,p_arrival:new Date().toISOString()}),signal:AbortSignal.timeout(8000)});
  if(!found.ok)return reply(503,{error:'lookup_unavailable'});
  const candidates=await found.json();if(!Array.isArray(candidates))return reply(503,{error:'lookup_unavailable'});
  const event={fingerprint:b.id,sender_phone:b.phone,amount:b.amount,sms_at:smsAt,candidate_order_id:candidates.length===1?candidates[0].order_id:null,match_count:candidates.length,auto_eligible:isOwner,staff_eligible:!isOwner&&!!deviceId,source_device_id:deviceId};
  const saved=await fetch(`${sb}/rest/v1/refills_pay_pilot_events?on_conflict=fingerprint`,{method:'POST',headers:{...serviceHeaders,Prefer:'resolution=ignore-duplicates,return=representation'},body:JSON.stringify(event),signal:AbortSignal.timeout(8000)});
  if(!saved.ok)return reply(503,{error:'event_not_saved'});
  const inserted=await saved.json().catch(()=>[]);
  if(!Array.isArray(inserted)||inserted.length!==1)return reply(200,{ok:true,mode:'duplicate'});
  try{
   const delivery=await fetch(sb+'/functions/v1/rs10-api/internal/refills-pay/auto-deliver',{method:'POST',headers:serviceHeaders,body:JSON.stringify({fingerprint:b.id}),signal:AbortSignal.timeout(35000)});
   const result=await delivery.json().catch(()=>({}));
   if(delivery.ok){await reconcileWallet(sb,key,'sm',b.id);return reply(200,{ok:true,mode:result.mode||'review_only',reason:result.reason||null});}
  }catch{}
  await reconcileWallet(sb,key,'sm',b.id);return reply(200,{ok:true,mode:'review_only',reason:'auto_delivery_status_uncertain'});
 }catch{return reply(503,{error:'invalid_or_unavailable'});}
});
