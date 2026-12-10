const {test}=require('node:test');const assert=require('node:assert/strict');const vm=require('node:vm');const fs=require('node:fs');const {stripTypeScriptTypes}=require('node:module');
const source=stripTypeScriptTypes(fs.readFileSync('supabase/functions/rs40-staff/index.ts','utf8'));
const owner='11111111-1111-4111-8111-111111111111',worker='22222222-2222-4222-8222-222222222222',other='33333333-3333-4333-8333-333333333333';
function app(role='worker',targetActive=true){let handler;const writes=[];const caller=role==='owner'?owner:worker;
 const ctx=vm.createContext({console,URL,Response,Request,AbortSignal,TextEncoder,crypto:require('node:crypto').webcrypto,Deno:{env:{get:k=>({SUPABASE_URL:'https://test.invalid',SUPABASE_SERVICE_ROLE_KEY:'private',SUPABASE_ANON_KEY:'public'}[k])},serve:f=>handler=f},fetch:async(url,opts={})=>{const u=new URL(url);let data=[];
 if(u.pathname==='/auth/v1/user')data={id:caller,app_metadata:{role:role==='owner'?'refills_admin':'worker'}};
 else if(u.pathname.endsWith('/rs40_staff_members')){const id=u.searchParams.get('user_id').slice(3);data=[{user_id:id,owner_user_id:id===other?other:owner,active:id===worker?targetActive:true}];}
 else if(opts.method==='POST'||opts.method==='PATCH')writes.push({path:u.pathname,query:u.search,method:opts.method,body:JSON.parse(opts.body)});
 return new Response(JSON.stringify(data),{status:200,headers:{'content-type':'application/json'}})}});vm.runInContext(source,ctx);
 return {writes,call:(path,body)=>handler(new Request('https://test.invalid/rs40-staff'+path,{method:'POST',headers:{authorization:'Bearer user-token','content-type':'application/json'},body:JSON.stringify(body)}))};}
const details={userId:worker,method:'mobile',receiverName:'Trabajador',receiverPhone:'50000000',active:true};
test('worker cannot modify another account through owner route',async()=>{const a=app();const r=await a.call('/admin/staff/payment-methods',details);assert.equal(r.status,403);assert.equal(a.writes.length,0)});
test('owner can update an active worker from their team',async()=>{const a=app('owner');assert.equal((await a.call('/admin/staff/payment-methods',details)).status,200);assert.equal(a.writes[0].body.user_id,worker)});
test('owner cannot edit a worker outside their team',async()=>{const a=app('owner');assert.equal((await a.call('/admin/staff/payment-methods',{...details,userId:other})).status,403);assert.equal(a.writes.length,0)});
test('self-service ignores supplied account id',async()=>{const a=app();assert.equal((await a.call('/staff/payment-methods',{...details,userId:other})).status,200);assert.equal(a.writes[0].body.user_id,worker)});
test('pause only updates callers methods, not assigned orders',async()=>{const a=app();assert.equal((await a.call('/staff/pause-payments',{})).status,200);assert.equal(a.writes.length,1);assert.match(a.writes[0].query,new RegExp(worker));assert.equal(a.writes[0].body.active,false);assert.equal(a.writes[0].path,'/rest/v1/rs40_worker_payment_methods')});
test('revoked worker cannot pause or save methods',async()=>{const a=app('worker',false);assert.equal((await a.call('/staff/pause-payments',{})).status,403);assert.equal((await a.call('/staff/payment-methods',details)).status,403);assert.equal(a.writes.length,0)});
