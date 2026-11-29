import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const SB = Deno.env.get("SUPABASE_URL") || "";
const SECRET = (() => { try { return JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") || "{}").default || Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || ""; } catch { return Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || ""; } })();
const PUBLIC = (() => { try { return JSON.parse(Deno.env.get("SUPABASE_PUBLISHABLE_KEYS") || "{}").default || Deno.env.get("SUPABASE_ANON_KEY") || ""; } catch { return Deno.env.get("SUPABASE_ANON_KEY") || ""; } })();
const CENTRAL_ONE_BASE = "https://portal.centraloneglobal.com/api/v1";
const BSC_RECEIVER = "0x08c57e6ccEa68388Cc906d45C33e0A332b3ca59a";
const ORIGINS = new Set([
 "https://refillshop.pages.dev",
 "https://reseller-preview.refillshop.pages.dev",
 "https://reseller-v1.refillshop.pages.dev",
 "https://refillshop.github.io",
 "https://feature-revendedor-usdt-bep2.refillshop.pages.dev",
 "https://feature-revendedor-usdt-bep2-1hzd.refillshop.pages.dev"
]);
const HEADERS = { "content-type":"application/json; charset=utf-8", "cache-control":"no-store", "x-content-type-options":"nosniff" };
const respond = (v:unknown,status=200,cors:Record<string,string>={}) => new Response(JSON.stringify(v),{status,headers:{...HEADERS,...cors}});
const reqHeaders = (key:string,token?:string):HeadersInit => ({ apikey:key, authorization:"Bearer "+(token||key), accept:"application/json", "content-type":"application/json" });
async function service<T=any>(path:string,method="GET",body?:unknown):Promise<T>{
 const r=await fetch(SB+path,{method,headers:reqHeaders(SECRET),body:body===undefined?undefined:JSON.stringify(body),signal:AbortSignal.timeout(15000)});
 const j=await r.json().catch(()=>null);
 if(!r.ok)throw new Error("Supabase "+r.status+": "+String(j?.message||j?.error||"operación no disponible").slice(0,180));
 return j as T;
}
async function currentUser(req:Request):Promise<any|null>{
 const bearer=req.headers.get("authorization")||"";
 if(!/^Bearer [\w.-]{20,}$/.test(bearer))return null;
 const r=await fetch(SB+"/auth/v1/user",{headers:reqHeaders(PUBLIC,bearer.slice(7)),signal:AbortSignal.timeout(10000)});
 if(!r.ok)return null;
 const u=await r.json().catch(()=>null);
 return typeof u?.id==="string"?u:null;
}
function isAdmin(u:any){return u?.app_metadata?.role==="refills_admin";}
function safeNumber(x:any,min=0,max=100000000){const n=Number(x);return Number.isFinite(n)&&n>=min&&n<=max?n:null;}
function roundUp2(x:number){return Math.ceil((Math.max(0,x)-1e-10)*100)/100;}
function mimeExt(m:string){return m==="image/jpeg"?"jpg":m==="image/png"?"png":m==="image/webp"?"webp":null;}
async function uploadProof(userId:string,depositId:string,dataUrl:string):Promise<string>{
 const m=/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
 if(!m)throw new Error("Adjunta una imagen JPG, PNG o WEBP.");
 const mime=m[1],raw=m[2],ext=mimeExt(mime);
 if(!ext||raw.length>Math.ceil(5*1024*1024*4/3)+8)throw new Error("El comprobante supera 5 MB.");
 const binary=Uint8Array.from(atob(raw),c=>c.charCodeAt(0));
 if(!binary.length||binary.length>5*1024*1024)throw new Error("El comprobante supera 5 MB.");
 const path="reseller-wallet/"+userId+"/"+depositId+"."+ext;
 const r=await fetch(SB+"/storage/v1/object/rs5-receipts/"+path,{method:"POST",headers:{apikey:SECRET,authorization:"Bearer "+SECRET,"content-type":mime,"x-upsert":"false"},body:binary,signal:AbortSignal.timeout(20000)});
 if(!r.ok){const j=await r.json().catch(()=>({}));throw new Error("No se pudo guardar el comprobante: "+String(j.message||r.status).slice(0,120));}
 return path;
}
async function signedProof(path:string):Promise<string|null>{
 if(!path)return null;
 const r=await fetch(SB+"/storage/v1/object/sign/rs5-receipts/"+path,{method:"POST",headers:reqHeaders(SECRET),body:JSON.stringify({expiresIn:3600}),signal:AbortSignal.timeout(10000)});
 const j=await r.json().catch(()=>({}));
 return r.ok&&j.signedURL?SB+"/storage/v1"+j.signedURL:null;
}
const BSC_TOKEN="0x55d398326f99059ff775485246999027b3197955";
const TRANSFER_TOPIC="0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef";
const BSC_RPCS=["https://bsc-dataseed.bnbchain.org","https://bsc-dataseed-public.bnbchain.org"];
async function bsc(method:string,params:any[]){for(const endpoint of BSC_RPCS){try{const r=await fetch(endpoint,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({jsonrpc:"2.0",method,params,id:1}),signal:AbortSignal.timeout(9000)});const j=await r.json();if(!j.error&&j.result!==undefined)return j.result;}catch{}}throw new Error("No se pudo consultar BNB Smart Chain.");}
function usdtUnits(v:any){const s=String(v);if(!/^\\d{1,4}(\\.\\d{1,6})?$/.test(s))throw new Error("Importe USDT inválido.");const [a,b=""]=s.split(".");return (BigInt(a)*1000000000000000000n+BigInt(b.padEnd(18,"0"))).toString();}
async function verifyResellerTx(hash:string,d:any){if(await bsc("eth_chainId",[])!=="0x38")throw new Error("Red BNB incorrecta.");const receipt=await bsc("eth_getTransactionReceipt",[hash]);if(!receipt||receipt.status!=="0x1")return {ok:false,message:"Transferencia aún no confirmada."};const blockNo=Number.parseInt(receipt.blockNumber,16),latest=Number.parseInt(await bsc("eth_blockNumber",[]),16);if(!Number.isSafeInteger(blockNo)||latest-blockNo<40)return {ok:false,message:"Esperando 40 confirmaciones de la red."};const block=await bsc("eth_getBlockByNumber",[receipt.blockNumber,false]);const timestamp=Number.parseInt(String(block?.timestamp||""),16)*1000;if(timestamp<Date.parse(d.created_at)-120000||timestamp>Date.parse(d.created_at)+24*60*60*1000)return {ok:false,message:"Transferencia fuera del período permitido."};const match=(receipt.logs||[]).some((l:any)=>String(l.address).toLowerCase()===BSC_TOKEN.toLowerCase()&&String(l.topics?.[0]).toLowerCase()===TRANSFER_TOPIC&&String(l.topics?.[2]||"").toLowerCase().slice(-40)===BSC_RECEIVER.toLowerCase().slice(2)&&BigInt(l.data||"0")===BigInt(usdtUnits(d.amount)));if(!match)return {ok:false,message:"No coincide el importe exacto, el token USDT o la wallet receptora."};return {ok:true,block:blockNo};}
async function resellerSettings(){
 const a=await service<any[]>("/rest/v1/rs5_settings?select=buy_sm_per_usdt,cup_per_sm,mobile_phone,wallet_phone,card_number,confirm_phone,reseller_usdt_address,reseller_usdt_network,reseller_prices_updated_at&id=eq.1");
 if(!a[0])throw new Error("Falta configurar las tasas y los datos de pago.");
 return a[0];
}
async function refreshProviderPrices(){
 const key=await service<string|null>("/rest/v1/rpc/rs10_read_centralone_catalog_key","POST",{});
 if(typeof key!=="string"||!key.startsWith("co_live_"))throw new Error("No hay una llave válida de catálogo Central One.");
 const r=await fetch(CENTRAL_ONE_BASE+"/catalog",{headers:{authorization:"Bearer "+key,accept:"application/json"},signal:AbortSignal.timeout(25000)});
 const data=await r.json().catch(()=>({}));
 if(!r.ok||!Array.isArray(data?.items))throw new Error("Central One no entregó un catálogo válido (HTTP "+r.status+").");
 const remote=new Map<string,any>();
 for(const x of data.items){const id=String(x?.product_id||"");const price=Number(x?.reseller_price);if(/^[0-9a-f-]{36}$/i.test(id)&&Number.isFinite(price)&&price>0)remote.set(id,x);}
 const offers=await service<any[]>("/rest/v1/rs5_offers?select=id,provider_product_key,provider_price_usdt,provider_in_stock,provider_name,provider_region,provider_family&provider_name=eq.centralone&limit=1000");
 let updated=0,missing=0;
 for(const o of offers){
  const x=remote.get(String(o.provider_product_key||""));
  if(!x){missing++;continue;}
  const price=Number(x.reseller_price),stock=x.in_stock===true&&String(x.status||"").toLowerCase()==="active";
  const patch:any={provider_price_usdt:price,provider_in_stock:stock,provider_price_updated_at:x.price_updated_at||new Date().toISOString(),updated_at:new Date().toISOString()};
  if(Array.isArray(x.target_schema))patch.provider_target_schema=x.target_schema;
  patch.provider_region=String(x.region||"GLOBAL").slice(0,50);patch.provider_family=String(x.family_id||"").slice(0,100);
  if(Number(o.provider_price_usdt)!==price||o.provider_in_stock!==stock||o.provider_region!==patch.provider_region||o.provider_family!==patch.provider_family){await service("/rest/v1/rs5_offers?id=eq."+encodeURIComponent(o.id),"PATCH",patch);updated++;}
 }
 await service("/rest/v1/rs5_settings?id=eq.1","PATCH",{reseller_prices_updated_at:new Date().toISOString(),updated_at:new Date().toISOString()});
 await service("/rest/v1/rs12_price_refresh_runs","POST",{provider:"centralone",checked_count:offers.length,updated_count:updated,missing_count:missing,status:"completed",note:"Actualización diaria desde el catálogo de Central One."});
 return {ok:true,checked:offers.length,updated,missing,updatedAt:new Date().toISOString()};
}

async function centralOneOrdersKey():Promise<string|null>{
 const key=await service<string|null>("/rest/v1/rpc/rs10_read_centralone_orders_key","POST",{});
 return typeof key==="string"&&/^co_live_[a-zA-Z0-9_-]{20,180}$/.test(key)?key:null;
}
async function centralOneOrderRequest(path:string,key:string,method="GET",body?:unknown,idempotencyKey?:string):Promise<any>{
 const headers:Record<string,string>={authorization:"Bearer "+key,accept:"application/json"};
 if(body!==undefined)headers["content-type"]="application/json";
 if(idempotencyKey)headers["Idempotency-Key"]=idempotencyKey;
 const r=await fetch(CENTRAL_ONE_BASE+path,{method,headers,body:body===undefined?undefined:JSON.stringify(body),signal:AbortSignal.timeout(20000)});
 const data=await r.json().catch(()=>({}));
 if(!r.ok)throw new Error("Central One HTTP "+r.status+" "+String(data?.error?.code||data?.message||"order request failed").slice(0,120));
 return data;
}
async function centralOneLiveCatalog():Promise<any[]>{
 const key=await service<string|null>("/rest/v1/rpc/rs10_read_centralone_catalog_key","POST",{});
 if(typeof key!=="string"||!key.startsWith("co_live_"))throw new Error("Central One catalog key missing");
 const r=await fetch(CENTRAL_ONE_BASE+"/catalog",{headers:{authorization:"Bearer "+key,accept:"application/json"},signal:AbortSignal.timeout(25000)});
 const data=await r.json().catch(()=>({}));
 if(!r.ok||!Array.isArray(data?.items))throw new Error("Central One catalog unavailable");
 return data.items;
}
function resellerProviderState(state:string):{order:string,fulfillment:string}{
 if(state==="completed")return {order:"completed",fulfillment:"completed"};
 if(state==="failed"||state==="cancelled")return {order:"rejected",fulfillment:"failed"};
 return {order:"processing",fulfillment:"submitted"};
}
async function refundFailedResellerOrder(order:any,adminId:string,note:string){
 await service("/rest/v1/rs12_reseller_fulfillments?reseller_order_id=eq."+encodeURIComponent(order.id),"PATCH",{status:"failed",provider_status:"failed",error_code:"provider_failed",updated_at:new Date().toISOString()});
 await service("/rest/v1/rs12_reseller_orders?id=eq."+encodeURIComponent(order.id),"PATCH",{provider_status:"failed",admin_note:note.slice(0,300),updated_at:new Date().toISOString()});
 return await service("/rest/v1/rpc/rs12_set_reseller_order_status","POST",{p_order_id:order.id,p_admin_id:adminId,p_status:"rejected",p_note:note.slice(0,300)});
}
async function fulfillReseller(id:string,actorId:string,ownerId:string|null,cors:Record<string,string>){
    const settings=(await resellerSettings()),safety=(await service<any[]>("/rest/v1/rs5_settings?select=centralone_spending_enabled,max_supplier_order_usdt&id=eq.1"))[0];
    if(safety?.centralone_spending_enabled!==true)return respond({error:"Las compras reales de Central One están desactivadas. No se gastó saldo."},409,cors);
    const order=(await service<any[]>("/rest/v1/rs12_reseller_orders?select=*&id=eq."+encodeURIComponent(id)+"&limit=1"))[0];
    if(!order||(ownerId&&order.user_id!==ownerId)||!["pending","processing"].includes(order.status))return respond({error:"El pedido no está pendiente de envío."},409,cors);
    if(order.centralone_order_id)return respond({error:"Este pedido ya tiene un ID de Central One. Usa Consultar estado; no repitas el envío."},409,cors);
    const offer=(await service<any[]>("/rest/v1/rs5_offers?select=id,provider_name,provider_product_key,provider_price_usdt,provider_target_schema,provider_in_stock,active&id=eq."+encodeURIComponent(order.offer_id)+"&limit=1"))[0];
    if(!offer||offer.provider_name!=="centralone"||!offer.active||!offer.provider_in_stock||!offer.provider_product_key)return respond({error:"La oferta no está disponible para compras Central One."},409,cors);
    const kindRow=(await service<any[]>("/rest/v1/rs5_offers?select=delivery_kind&id=eq."+encodeURIComponent(order.offer_id)+"&limit=1"))[0];
    if(kindRow?.delivery_kind==="pin")return respond({error:"Este producto es un PIN. Usa Entregar PIN y no una recarga directa."},409,cors);
    const live=(await centralOneLiveCatalog()).find(x=>String(x.product_id||"")===String(offer.provider_product_key));
    if(!live||live.in_stock!==true||String(live.status||"").toLowerCase()!=="active"||["gift_card","pin_code"].includes(String(live.product_type||"").toLowerCase()))return respond({error:"Central One no confirma disponibilidad para esta recarga directa."},409,cors);
    const liveCost=Number(live.reseller_price),savedCost=Number(order.provider_cost_usdt),maxCost=Number(safety.max_supplier_order_usdt||0);
    if(!Number.isFinite(liveCost)||liveCost<=0)return respond({error:"Central One devolvió un precio inválido."},502,cors);
    if(liveCost>savedCost+0.0001)return respond({error:"El costo del proveedor aumentó desde que se creó el pedido. Sincroniza precios y revisa el margen antes de enviar."},409,cors);
    if(liveCost>maxCost)return respond({error:"El costo supera el límite de "+maxCost+" USDT por pedido."},409,cors);
    const schema=Array.isArray(live.target_schema)?live.target_schema:[],target=order.target_payload&&typeof order.target_payload==="object"&&!Array.isArray(order.target_payload)?order.target_payload:{},payload:Record<string,string>={};
    if(schema.length){for(const f of schema){const value=String(target[String(f.key)]||"").trim();if(!value||value.length>80)return respond({error:"Falta el dato requerido: "+String(f.label||f.key).slice(0,70)},409,cors);payload[String(f.key)]=value;}}
    else{if(!String(order.player_id||"").trim())return respond({error:"Falta el ID del jugador."},409,cors);payload.player_id=String(order.player_id).trim();}
    const key=await centralOneOrdersKey();if(!key)return respond({error:"No existe una clave válida para realizar pedidos en Central One."},409,cors);
    const idempotency="RS12_"+String(order.id).replaceAll("-","_");
    const existing=await service<any[]>("/rest/v1/rs12_reseller_fulfillments?select=id,status,provider_order_id&reseller_order_id=eq."+encodeURIComponent(order.id)+"&limit=1");
    if(existing.length)return respond({error:"Este pedido ya tiene un intento de envío. Consulta su estado; no repitas la compra."},409,cors);
    const inserted=await fetch(SB+"/rest/v1/rs12_reseller_fulfillments",{method:"POST",headers:{...reqHeaders(SECRET),Prefer:"return=representation"},body:JSON.stringify({reseller_order_id:order.id,provider:"centralone",idempotency_key:idempotency,product_key:offer.provider_product_key,status:"prepared"}),signal:AbortSignal.timeout(10000)});
    if(!inserted.ok)return respond({error:"No se pudo reservar el envío; revisa si otro administrador lo inició."},409,cors);
    const claim=await fetch(SB+"/rest/v1/rs12_reseller_fulfillments?reseller_order_id=eq."+encodeURIComponent(order.id)+"&status=eq.prepared",{method:"PATCH",headers:{...reqHeaders(SECRET),Prefer:"return=representation"},body:JSON.stringify({status:"submitted",updated_at:new Date().toISOString()}),signal:AbortSignal.timeout(10000)});
    const claimed=await claim.json().catch(()=>[]);
    if(!claim.ok||!Array.isArray(claimed)||claimed.length!==1)return respond({error:"No se pudo bloquear el envío; no se llamó al proveedor."},409,cors);
    let provider:any;
    try{provider=await centralOneOrderRequest("/orders",key,"POST",{items:[{catalog_item_id:offer.provider_product_key,quantity:1,target_payload:payload}],note:"Refills Shop reseller "+order.code},idempotency);}
    catch(err){const message=String(err),definitive=/Central One HTTP (400|401|403|422)/.test(message);if(definitive){await service("/rest/v1/rs12_reseller_fulfillments?reseller_order_id=eq."+encodeURIComponent(order.id),"PATCH",{status:"failed",error_code:"provider_rejected_request",provider_status:"failed",updated_at:new Date().toISOString()});await refundFailedResellerOrder(order,actorId,"Central One rechazó la solicitud. El saldo se reembolsó: "+message.slice(0,130));return respond({error:"Central One rechazó la solicitud y el saldo fue reembolsado. "+message.slice(0,120)},409,cors);}const note="Central One no confirmó el envío. No repitas la compra; revisa el panel del proveedor. "+message.slice(0,120);await service("/rest/v1/rs12_reseller_fulfillments?reseller_order_id=eq."+encodeURIComponent(order.id),"PATCH",{status:"needs_review",error_code:"provider_response_uncertain",updated_at:new Date().toISOString()});await service("/rest/v1/rs12_reseller_orders?id=eq."+encodeURIComponent(order.id),"PATCH",{admin_note:note,updated_at:new Date().toISOString()});return respond({error:note},502,cors);}
    const providerOrder=provider.order||provider,providerId=String(providerOrder.id||"");
    if(!/^[0-9a-f-]{36}$/i.test(providerId)){await service("/rest/v1/rs12_reseller_fulfillments?reseller_order_id=eq."+encodeURIComponent(order.id),"PATCH",{status:"needs_review",error_code:"provider_order_id_missing",updated_at:new Date().toISOString()});return respond({error:"Central One respondió sin un ID verificable. No repitas el envío; revisa el proveedor."},502,cors);}
    const providerStatus=String(providerOrder.status||"created"),mapped=resellerProviderState(providerStatus);
    await service("/rest/v1/rs12_reseller_fulfillments?reseller_order_id=eq."+encodeURIComponent(order.id),"PATCH",{provider_order_id:providerId,provider_reference:String(providerOrder.reference_code||"").slice(0,100),provider_status:providerStatus,status:mapped.fulfillment,updated_at:new Date().toISOString()});
    await service("/rest/v1/rs12_reseller_orders?id=eq."+encodeURIComponent(order.id),"PATCH",{centralone_order_id:providerId,centralone_reference:String(providerOrder.reference_code||"").slice(0,100),provider_status:providerStatus,provider_submitted_at:new Date().toISOString(),updated_at:new Date().toISOString()});
    if(mapped.order==="rejected")await refundFailedResellerOrder(order,actorId,"Central One rechazó la recarga; wallet reembolsada.");
    else await service("/rest/v1/rs12_reseller_orders?id=eq."+encodeURIComponent(order.id),"PATCH",{status:mapped.order,updated_at:new Date().toISOString()});
    return respond({ok:true,providerStatus,providerOrderId:providerId,status:mapped.order},200,cors);

}
Deno.serve(async(req:Request)=>{
 const origin=req.headers.get("origin")||"";
 const cors=ORIGINS.has(origin)?{"access-control-allow-origin":origin,"vary":"Origin","access-control-allow-methods":"GET, POST, OPTIONS","access-control-allow-headers":"authorization,content-type,apikey,x-rs12-cron-key"}:{};
 if(req.method==="OPTIONS")return new Response(null,{status:204,headers:cors});
 if(origin&&!ORIGINS.has(origin))return respond({error:"Origen no permitido"},403,cors);
 if(!SB||!SECRET||!PUBLIC)return respond({error:"Configuración interna incompleta"},503,cors);
 const url=new URL(req.url);let action=url.pathname.replace(/^\/rs12-reseller\/?/,"/");const partner=action.startsWith("/partner/v1/");if(partner){if(origin)return respond({error:"Usa la API desde tu servidor, no desde el navegador."},403,cors);const routes:Record<string,string>={"GET /partner/v1/catalog":"/storefront","GET /partner/v1/orders":"/orders","POST /partner/v1/orders":"/orders","GET /partner/v1/pin":"/pin/reveal"};const mapped=routes[req.method+" "+action];if(!mapped)return respond({error:"Ruta no disponible"},404,cors);action=mapped;}
 try{
  if(action==="/health")return respond({ok:true,tiers:true,multiCurrencyWallet:true,automaticDepositReconciliation:true},200,cors);
  if(action==="/prices/refresh"&&req.method==="POST"){
   const secret=req.headers.get("x-rs12-cron-key")||"";
   const valid=secret.length>=32?await service<boolean>("/rest/v1/rpc/rs12_validate_price_refresh_secret","POST",{p_secret:secret}).catch(()=>false):false;
   if(!valid)return respond({error:"No autorizado"},401,cors);
   return respond(await refreshProviderPrices(),200,cors);
  }
  if(action==="/internal/wallet/reconcile"&&req.method==="POST"){
   const internal=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")||"";
   if(origin||!internal||req.headers.get("authorization")!=="Bearer "+internal)return respond({error:"No autorizado"},401,cors);
   const b=await req.json(),kind=String(b.kind||""),key=String(b.key||"");
   if(!["sm","card","wallet"].includes(kind)||!(/^[0-9a-f]{64}$/.test(key)||/^[A-Z0-9]{6,40}$/.test(key)))return respond({error:"Aviso inválido"},400,cors);
   let rows:any[]=[];
   if(kind==="sm"){
    const events=await service<any[]>("/rest/v1/refills_pay_pilot_events?select=sender_phone,amount&fingerprint=eq."+key+"&limit=1");
    if(events.length)rows=await service<any[]>("/rest/v1/rs12_reseller_wallet_deposits?select=id&status=eq.pending&payment_method=eq.saldo_movil&sender_phone=eq."+events[0].sender_phone+"&amount=eq."+events[0].amount+"&limit=10");
   }else rows=await service<any[]>("/rest/v1/rs12_reseller_wallet_deposits?select=id&status=eq.pending&payment_method=eq."+(kind==="card"?"transfermovil_card":"mitransfer")+"&payment_reference=eq."+key+"&limit=10");
   const results=[];for(const row of rows)results.push(await service<any>("/rest/v1/rpc/rs12_try_auto_credit_wallet","POST",{p_id:row.id}));
   return respond({ok:true,checked:rows.length,confirmed:results.filter(x=>x?.status==="approved").length},200,cors);
  }
  let u:any;
  if(partner){
   const key=(req.headers.get("authorization")||"").replace(/^Bearer /,"");if(!/^rs_live_[0-9a-f]{64}$/.test(key))return respond({error:"API key required"},401,cors);
   const hash=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(key))),x=>x.toString(16).padStart(2,"0")).join("");
   const result=await service<any>("/rest/v1/rpc/rs_partner_reseller_auth","POST",{p_hash:hash});
   if(result?.status==="limited")return respond({error:"Límite de 30 solicitudes por minuto"},429,cors);
   if(result?.status!=="ok"||! /^[0-9a-f-]{36}$/i.test(String(result.ownerId||"")))return respond({error:"Clave inválida o sin permiso de compra"},401,cors);
   u={id:result.ownerId};
  }else u=await currentUser(req);
  if(!u)return respond({error:"Inicia sesión para continuar."},401,cors);
  if(action==="/portal"&&req.method==="GET"){
   const membership=await service<any>("/rest/v1/rpc/rs12_ensure_free_reseller","POST",{p_user_id:u.id});
   const [profiles,wallets,tiers,settings,deposits]=await Promise.all([
    service<any[]>("/rest/v1/rs5_profiles?select=full_name,phone&user_id=eq."+u.id+"&limit=1"),
    service<any[]>("/rest/v1/rs5_wallets?select=balance_usdt,balance_cup,balance_sm&user_id=eq."+u.id+"&limit=1"),
    service<any[]>("/rest/v1/rs12_reseller_tiers?select=tier,display_name,markup_percent,price_usdt,duration_days,price_refresh,enabled&enabled=eq.true&order=sort_order.asc"),
    resellerSettings(),
    service<any[]>("/rest/v1/rs12_reseller_wallet_deposits?select=id,currency,amount,credited_usdt,exchange_rate,payment_method,status,created_at,admin_note&user_id=eq."+u.id+"&order=created_at.desc&limit=12")
   ]);
   const m=membership||{},w=wallets[0]||{},availability=await service<any>("/rest/v1/rpc/rs18_store_availability","POST",{});
   return respond({availability,profile:profiles[0]?{fullName:profiles[0].full_name,phone:profiles[0].phone}:null,
    membership:{planTier:m.planTier||null,markupPercent:Number(m.markupPercent||7),expiresAt:m.expiresAt||null,
     activationRequired:m.activationRequired===true,qualifyingDeposit:m.qualifyingDeposit===true,minimumDepositUsdt:5},
    wallet:{USDT:Number(w.balance_usdt||0),CUP:Number(w.balance_cup||0),SM:Number(w.balance_sm||0)},
    tiers:tiers.map(t=>({tier:t.tier,name:t.display_name,markupPercent:Number(t.markup_percent),priceUsdt:Number(t.price_usdt),days:Number(t.duration_days),refresh:t.price_refresh})),
    rates:{buySmPerUsdt:Number(settings.buy_sm_per_usdt),cupPerSm:Number(settings.cup_per_sm),pricesUpdatedAt:settings.reseller_prices_updated_at||null},
    paymentInstructions:availability?.open!==true?{}:{USDT:{network:settings.reseller_usdt_network||"BEP-20",address:settings.reseller_usdt_address||BSC_RECEIVER},
     CUP:{method:"Transfermóvil",destination:settings.card_number||"",confirmPhone:settings.confirm_phone||"",network:null},
     SM:{method:"Saldo móvil ETECSA",destination:settings.mobile_phone||"",network:null},CARD:{method:"Tarjeta",destination:settings.card_number||"",confirmPhone:settings.confirm_phone||""},MITRANSFER:{method:"MiTransfer",destination:settings.wallet_phone||""}},
    deposits:deposits.map(d=>({id:d.id,currency:d.currency,amount:Number(d.amount),creditedUsdt:Number(d.credited_usdt||0),exchangeRate:Number(d.exchange_rate||0),method:d.payment_method,status:d.status,createdAt:d.created_at,note:d.admin_note||""}))
   },200,cors);
  }
  if(action==="/offers/preview"&&req.method==="GET"){
   // Authenticated, read-only preview for comparing plan prices.
   // Never return the provider's private cost or enable a purchase.
   const tier=String(url.searchParams.get("tier")||"free");
   if(!["free","level2","level3"].includes(tier))return respond({error:"Plan de vista previa inválido."},400,cors);
   const [tiers,settings,games,offers]=await Promise.all([
    service<any[]>("/rest/v1/rs12_reseller_tiers?select=tier,markup_percent,enabled&tier=eq."+tier+"&enabled=eq.true&limit=1"),
    resellerSettings(),
    service<any[]>("/rest/v1/rs5_games?select=id,name&active=eq.true&limit=200"),
    service<any[]>("/rest/v1/rs5_offers?select=id,game_id,name,display_name,provider_price_usdt,provider_region,provider_in_stock,delivery_kind&active=eq.true&provider_name=eq.centralone&provider_product_key=not.is.null&order=sort_order.asc&limit=400")
   ]);
   if(!tiers[0])return respond({error:"Plan no disponible."},404,cors);
   const markup=Number(tiers[0].markup_percent||0),rate=Number(settings.buy_sm_per_usdt||0),cup=Number(settings.cup_per_sm||0);
   const names=new Map(games.map(g=>[g.id,g.name]));
   const result=offers.filter(o=>names.has(o.game_id)&&Number(o.provider_price_usdt)>0).map(o=>{
    const price=roundUp2(Number(o.provider_price_usdt)*(1+markup/100));
    return {id:o.id,gameId:o.game_id,game:String(names.get(o.game_id)),name:o.display_name||o.name,
      region:o.provider_region||"GLOBAL",kind:o.delivery_kind||"topup",inStock:o.provider_in_stock===true,
      usdt:price,sm:Math.ceil(price*rate),cup:Math.ceil(price*rate*cup)};
   });
   return respond({previewOnly:true,purchasesAllowed:false,tier,offers:result,updatedAt:new Date().toISOString()},200,cors);
  }
  if(action==="/storefront"&&req.method==="GET"){
   const member=await service<any[]>("/rest/v1/rs5_reseller_memberships?select=plan_tier,markup_percent,expires_at&user_id=eq."+u.id+"&limit=1");
   if(!member[0]||Date.parse(member[0].expires_at)<=Date.now())return respond({error:"Tu plan no está activo."},403,cors);
   const settings=await resellerSettings(),markup=Number(member[0].markup_percent||7),rate=Number(settings.buy_sm_per_usdt),cup=Number(settings.cup_per_sm);
   const [games,rows]=await Promise.all([
    service<any[]>("/rest/v1/rs5_games?select=id,name,category,image_url,featured,sort_order&active=eq.true&order=sort_order.asc"),
    service<any[]>("/rest/v1/rs5_offers?select=id,game_id,name,display_name,provider_price_usdt,provider_product_key,provider_name,provider_region,provider_in_stock,provider_target_schema,active,sort_order,provider_price_updated_at,delivery_kind&active=eq.true&provider_name=eq.centralone&provider_product_key=not.is.null&order=sort_order.asc&limit=1500")
   ]);
   const gameIds=new Set(games.map(g=>g.id));
   const offers=rows.filter(o=>gameIds.has(o.game_id)&&Number(o.provider_price_usdt)>0).map(o=>{
    const price=roundUp2(Number(o.provider_price_usdt)*(1+markup/100));
    return {id:o.id,gameId:o.game_id,name:o.display_name||o.name,region:o.provider_region||"GLOBAL",inStock:o.provider_in_stock===true,kind:o.delivery_kind||'topup',
     providerProductId:o.provider_product_key||null,targetSchema:o.delivery_kind==='pin'?[]:(Array.isArray(o.provider_target_schema)?o.provider_target_schema:[]),
     providerPriceUpdatedAt:o.provider_price_updated_at||null,providerCostUsdt:Number(o.provider_price_usdt),
     markupPercent:markup,resellerUsdt:price,resellerSm:Math.ceil(price*rate),resellerCup:Math.ceil(price*rate*cup)};
   });
   return respond({live:true,planTier:member[0].plan_tier,...(!partner?{markupPercent:markup}:{}),games:games.map(g=>({id:g.id,name:g.name,tag:g.category,imageUrl:g.image_url,featured:g.featured,sortOrder:g.sort_order})),offers:partner?offers.map(({providerProductId,providerCostUsdt,markupPercent,...safe})=>safe):offers},200,cors);
  }
  if(action==="/subscribe"&&req.method==="POST"){
   const availability=await service<any>("/rest/v1/rpc/rs18_store_availability","POST",{});if(availability?.open!==true)return respond({error:"Tienda cerrada temporalmente. Horario: 10 AM a 10 PM (Cuba). No realices pagos."},409,cors);
   const raw=await req.text();if(raw.length>1000)return respond({error:"Solicitud demasiado grande."},413,cors);
   const b=JSON.parse(raw||"{}"),tier=String(b.tier||""),currency=String(b.currency||"USDT").toUpperCase();if(!["level2","level3"].includes(tier))return respond({error:"Selecciona Level 2 o Level 3."},400,cors);
   const settings=await resellerSettings();
   const requestId=String(b.clientRequestId||"");if(!/^[0-9a-f-]{36}$/i.test(requestId))return respond({error:"Referencia de suscripción inválida."},400,cors);
   const result=await service<any>("/rest/v1/rpc/rs12_activate_reseller_plan_v2","POST",{p_user_id:u.id,p_request_id:requestId,p_tier:tier,p_currency:currency,p_buy_sm_per_usdt:Number(settings.buy_sm_per_usdt),p_cup_per_sm:Number(settings.cup_per_sm)});
   return respond(result,200,cors);
  }
  if(action==="/wallet/crypto/create"&&req.method==="POST"){
   const availability=await service<any>("/rest/v1/rpc/rs18_store_availability","POST",{});if(availability?.open!==true)return respond({error:"Tienda cerrada temporalmente. Horario: 10 AM a 10 PM (Cuba). No realices pagos."},409,cors);
   const b=JSON.parse(await req.text()||"{}"),amount=safeNumber(b.amount,1,1000);if(amount===null||Math.round(amount*100)!==amount*100)return respond({error:"Introduce entre 1 y 1000 USDT, con dos decimales como máximo."},400,cors);
   const settings=(await service<any[]>("/rest/v1/rs5_settings?select=reseller_wallet_auto_enabled&id=eq.1"))[0];if(!settings?.reseller_wallet_auto_enabled)return respond({error:"Recargas automáticas temporalmente desactivadas."},409,cors);
   const membership=(await service<any[]>("/rest/v1/rs5_reseller_memberships?select=expires_at&user_id=eq."+u.id+"&limit=1"))[0];if(!membership||Date.parse(membership.expires_at)<=Date.now())return respond({error:"Necesitas un plan de revendedor activo."},403,cors);
   const id=crypto.randomUUID();const rows=await service<any[]>("/rest/v1/rs12_reseller_wallet_deposits","POST",{id,user_id:u.id,currency:"USDT",amount,credited_usdt:amount,exchange_rate:1,payment_method:"usdt_bep20",status:"pending"});return respond({ok:true,deposit:{id,amount,address:BSC_RECEIVER,network:"BEP-20",token:BSC_TOKEN,createdAt:rows[0]?.created_at}},201,cors);
  }
  if(action==="/wallet/crypto/verify"&&req.method==="POST"){
   const b=JSON.parse(await req.text()||"{}"),id=String(b.id||""),hash=String(b.txHash||"").toLowerCase();if(!/^[0-9a-f-]{36}$/i.test(id)||!/^0x[0-9a-f]{64}$/.test(hash))return respond({error:"Solicitud o hash inválido."},400,cors);
   const d=(await service<any[]>("/rest/v1/rs12_reseller_wallet_deposits?select=*&id=eq."+encodeURIComponent(id)+"&user_id=eq."+encodeURIComponent(u.id)+"&limit=1"))[0];if(!d)return respond({error:"Recarga no encontrada."},404,cors);if(d.status==="approved")return respond({status:"confirmed",credited:true},200,cors);if(d.status!=="pending")return respond({error:"Esta recarga ya no está pendiente."},409,cors);
   const checked=await verifyResellerTx(hash,d);if(!checked.ok)return respond({status:"pending",message:checked.message},202,cors);
   const credited=await service<any>("/rest/v1/rpc/rs12_credit_reseller_wallet_crypto","POST",{p_id:id,p_uid:u.id,p_tx_hash:hash,p_block_number:checked.block});return respond({status:"confirmed",...credited},200,cors);
  }
  if(action==="/wallet/deposits"&&req.method==="GET"){
   const rows=await service<any[]>("/rest/v1/rs12_reseller_wallet_deposits?select=id,currency,amount,credited_usdt,exchange_rate,payment_method,sender_phone,tx_hash,status,admin_note,created_at,reviewed_at&user_id=eq."+u.id+"&order=created_at.desc&limit=30");
   return respond({deposits:rows},200,cors);
  }
  if(action==="/wallet/deposits"&&req.method==="POST"){
   const availability=await service<any>("/rest/v1/rpc/rs18_store_availability","POST",{});if(availability?.open!==true)return respond({error:"Tienda cerrada temporalmente. Horario: 10 AM a 10 PM (Cuba). No realices pagos."},409,cors);
   const raw=await req.text();if(raw.length>7200000)return respond({error:"El comprobante supera el límite permitido."},413,cors);
   const b=JSON.parse(raw||"{}"),currency=String(b.currency||"").toUpperCase(),paymentMethod=String(b.paymentMethod||"").toUpperCase(),amount=safeNumber(b.amount,0.01,100000);
   if(!["USDT","CUP","SM"].includes(currency)||!["USDT","CARD","MITRANSFER","SM"].includes(paymentMethod)||amount===null)return respond({error:"Método o importe inválido."},400,cors);
   if((paymentMethod==="USDT"&&currency!=="USDT")||(paymentMethod==="SM"&&currency!=="SM")||(["CARD","MITRANSFER"].includes(paymentMethod)&&currency!=="CUP"))return respond({error:"El método y la moneda no coinciden."},400,cors);
   if(currency!=="USDT"&&!Number.isInteger(amount))return respond({error:"Los importes en CUP y SM deben ser números enteros."},400,cors);
   const settings=await resellerSettings();
   const smRate=Number(settings.buy_sm_per_usdt||0),cupRate=Number(settings.cup_per_sm||0);
   if(smRate<=0||cupRate<=0)return respond({error:"Las tasas de conversión de la wallet no están configuradas."},503,cors);
   const activationEquivalent=currency==="USDT"?amount:currency==="SM"?amount/smRate:amount/(smRate*cupRate);
   const creditedUsdt=Math.floor((activationEquivalent+1e-10)*100)/100;
   const exchangeRate=currency==="USDT"?1:currency==="SM"?smRate:smRate*cupRate;
   const activationUsdtEquivalent=Math.floor((activationEquivalent+1e-10)*10000)/10000;
   const currentMembership=await service<any>("/rest/v1/rpc/rs12_ensure_free_reseller","POST",{p_user_id:u.id});
   if(!currentMembership?.planTier&&activationUsdtEquivalent<5)
    return respond({error:"Para activar el plan Gratis necesitas un solo depósito mínimo equivalente a 5.00 USDT. El saldo se acreditará en tu wallet después de que administración verifique el pago."},400,cors);
   const sender=String(b.senderPhone||"").replace(/\D/g,"").replace(/^53(?=[56]\d{7}$)/,"").slice(0,8),tx=String(b.txHash||"").trim().toLowerCase(),reference=String(b.paymentReference||"").trim().toUpperCase();
   if(currency==="SM"&&!/^[56]\d{7}$/.test(sender))return respond({error:"Indica los ocho dígitos de la línea desde la que transferiste."},400,cors);if(currency==="SM"&&sender===String(settings.mobile_phone||"").replace(/\D/g,"").slice(-8))return respond({error:"La línea emisora no puede ser la misma que recibe el saldo."},400,cors);if(currency==="CUP"&&!/^[A-Z0-9]{6,40}$/.test(reference))return respond({error:"Escribe el número de transacción de Transfermóvil o MiTransfer."},400,cors);
   if(tx&&!/^0x[0-9a-f]{64}$/.test(tx))return respond({error:"El hash USDT BEP-20 no tiene un formato válido."},400,cors);
   const id=crypto.randomUUID();
   let proofPath:string|null=null;
   if(b.proofData){proofPath=await uploadProof(u.id,id,String(b.proofData));}
   if(currency==="USDT"&&!tx)return respond({error:"Indica el hash USDT para verificar el pago."},400,cors);
   const method=paymentMethod==="USDT"?"usdt_bep20":paymentMethod==="CARD"?"transfermovil_card":paymentMethod==="MITRANSFER"?"mitransfer":"saldo_movil";
   const rows=await service<any[]>("/rest/v1/rs12_reseller_wallet_deposits","POST",{id,user_id:u.id,currency,amount,credited_usdt:creditedUsdt,exchange_rate:exchangeRate,activation_usdt_equivalent:activationUsdtEquivalent,payment_method:method,sender_phone:sender||null,tx_hash:tx||null,payment_reference:reference||null,proof_path:proofPath,status:"pending"}).catch(async()=>{throw new Error("No se pudo registrar la solicitud de recarga.");});
   const matching=currency!=="USDT"?await service<any>("/rest/v1/rpc/rs12_try_auto_credit_wallet","POST",{p_id:id}).catch(()=>({status:"pending"})):{status:"pending"};return respond({ok:true,deposit:{...(rows?.[0]||{id,currency,amount,payment_method:method}),status:matching?.status==="approved"?"approved":"pending"},creditedUsdt:matching?.creditedUsdt||null},201,cors);
  }
  if(action==="/orders"&&req.method==="GET"){
   const rows=await service<any[]>("/rest/v1/rs12_reseller_orders?select=id,code,game_name,offer_name,player_id,zone_id,provider_cost_usdt,markup_percent,total_usdt,wallet_currency,wallet_amount,status,admin_note,created_at,updated_at,offer_id&user_id=eq."+u.id+"&order=created_at.desc&limit=100");
   const pinIds=new Set((await service<any[]>('/rest/v1/rs5_offers?select=id&delivery_kind=eq.pin&limit=2000')).map(x=>x.id));
   const filtered=partner&&url.searchParams.get("code")?rows.filter(o=>o.code===url.searchParams.get("code")):rows;
   return respond({orders:filtered.map(o=>{const {provider_cost_usdt,markup_percent,admin_note,...safe}=o;return {...(partner?safe:o),kind:pinIds.has(o.offer_id)?'pin':'topup'};})},200,cors);
  }
  if(action==="/orders"&&req.method==="POST"){
   const availability=await service<any>("/rest/v1/rpc/rs18_store_availability","POST",{});if(availability?.open!==true)return respond({error:"Tienda cerrada temporalmente. Horario: 10 AM a 10 PM (Cuba). No realices pagos."},409,cors);
   const raw=await req.text();if(raw.length>8000)return respond({error:"Formulario demasiado grande."},413,cors);
   const b=JSON.parse(raw||"{}"),offerId=String(b.offerId||""),requestId=String(b.clientRequestId||"");
   if(!/^[0-9a-f-]{36}$/i.test(offerId)||!/^[0-9a-f-]{36}$/i.test(requestId))return respond({error:"Oferta o referencia inválida."},400,cors);
   const schemaRows=await service<any[]>("/rest/v1/rs5_offers?select=provider_target_schema,active,provider_in_stock,provider_name,provider_product_key,delivery_kind&id=eq."+encodeURIComponent(offerId)+"&limit=1");
   if(!schemaRows[0]||schemaRows[0].active!==true||schemaRows[0].provider_in_stock!==true||schemaRows[0].provider_name!=="centralone"||!schemaRows[0].provider_product_key)return respond({error:"La oferta no está disponible para compras Central One."},409,cors);
   const schema=schemaRows[0].delivery_kind==='pin'?[]:(Array.isArray(schemaRows[0].provider_target_schema)?schemaRows[0].provider_target_schema:[]);
   const target=b.targetPayload&&typeof b.targetPayload==="object"&&!Array.isArray(b.targetPayload)?b.targetPayload:{};
   if(schema.length){
    for(const field of schema){const value=String(target[String(field.key)]||"").trim();if(!value||value.length>64)return respond({error:"Completa el dato requerido: "+String(field.label||field.key).slice(0,70)},400,cors);}
   }else if(schemaRows[0].delivery_kind!=='pin'&&String(b.playerId||"").trim().length<3)return respond({error:"Introduce un ID de jugador válido."},400,cors);
   const settings=await resellerSettings();
   const result=await service<any>("/rest/v1/rpc/rs12_create_reseller_order","POST",{p_user_id:u.id,p_offer_id:offerId,p_client_request_id:requestId,p_player_id:(schemaRows[0].delivery_kind==='pin'?'PIN':String(b.playerId||'').slice(0,80)),p_zone_id:String(b.zoneId||"").slice(0,50),p_target_payload:target,p_currency:"USDT",p_buy_sm_per_usdt:Number(settings.buy_sm_per_usdt),p_cup_per_sm:Number(settings.cup_per_sm)});
   if(result?.ok&&result.orderId&&!result.reused&&schemaRows[0].delivery_kind!=="pin"){try{const delivery=await fulfillReseller(result.orderId,u.id,u.id,cors);const d=await delivery.json();if(delivery.ok)result.status=d.status||result.status;else {const latest=(await service<any[]>("/rest/v1/rs12_reseller_orders?select=status&id=eq."+encodeURIComponent(result.orderId)+"&limit=1"))[0];result.status=latest?.status||result.status;}}catch(e){console.warn("Automatic fulfillment needs review",String(e).slice(0,120));}}
   return respond({ok:result.ok,orderId:result.orderId,code:result.code,status:result.status,totalUsdt:result.totalUsdt,charged:result.charged,currency:result.currency,reused:result.reused},201,cors);
  }
  if(action==="/pin/reveal"&&req.method==="GET"){
   const code=String(url.searchParams.get("code")||"").trim();
   if(!/^RSR-[A-Z0-9-]{4,36}$/.test(code))return respond({error:"Código de pedido inválido."},400,cors);
   const rows=await service<any[]>("/rest/v1/rs12_reseller_orders?select=id&user_id=eq."+encodeURIComponent(u.id)+"&code=eq."+encodeURIComponent(code)+"&limit=1");
   if(!rows.length)return respond({error:"El pedido no corresponde a tu cuenta."},404,cors);
   const pin=await service<string|null>("/rest/v1/rpc/rs13_reveal_pin","POST",{p_market:"reseller",p_order_id:rows[0].id,p_user_id:u.id});
   if(typeof pin!=="string"||!pin)return respond({error:"El PIN todavía no está entregado. Consulta el estado del pedido."},409,cors);
   return respond({ok:true,code,pin},200,cors);
  }
  if(action.startsWith("/admin/")){
   if(!isAdmin(u))return respond({error:"No autorizado."},403,cors);
   if(action==="/admin/pin/assign"&&req.method==="POST"){
    const raw=await req.text();if(raw.length>1500)return respond({error:"Datos demasiado largos."},413,cors);
    const b=JSON.parse(raw||"{}"),id=String(b.id||""),pin=String(b.pin||"").trim();
    if(!/^[0-9a-f-]{36}$/i.test(id)||pin.length<4||pin.length>500)return respond({error:"Pedido o PIN inválido."},400,cors);
    await service<boolean>("/rest/v1/rpc/rs13_assign_pin","POST",{p_market:"reseller",p_order_id:id,p_code:pin,p_admin_id:u.id});
    return respond({ok:true,delivered:true,message:"PIN cifrado y entregado al revendedor titular."},200,cors);
   }
   if(action==="/admin/summary"&&req.method==="GET"){
    const [deposits,orders,profiles,members,wallets,tiers]=await Promise.all([
     service<any[]>("/rest/v1/rs12_reseller_wallet_deposits?select=*&status=eq.pending&order=created_at.asc&limit=200"),
     service<any[]>("/rest/v1/rs12_reseller_orders?select=*&status=in.(pending,processing)&order=created_at.asc&limit=200"),
     service<any[]>("/rest/v1/rs5_profiles?select=user_id,full_name,phone&limit=1000"),
     service<any[]>("/rest/v1/rs5_reseller_memberships?select=user_id,plan_tier,markup_percent,expires_at,plan_activated_at&expires_at=gt."+encodeURIComponent(new Date().toISOString())+"&order=plan_activated_at.desc&limit=1000"),
     service<any[]>("/rest/v1/rs5_wallets?select=user_id,balance_usdt,balance_cup,balance_sm&limit=1000"),
     service<any[]>("/rest/v1/rs12_reseller_tiers?select=tier,display_name,markup_percent,price_usdt,duration_days,price_refresh&order=sort_order.asc")
    ]);
    const byUser=new Map(profiles.map(p=>[p.user_id,p])),byWallet=new Map(wallets.map(w=>[w.user_id,w]));
    const withProof=await Promise.all(deposits.map(async d=>({id:d.id,userId:d.user_id,customerName:byUser.get(d.user_id)?.full_name||"Sin nombre",customerPhone:byUser.get(d.user_id)?.phone||"Sin teléfono",currency:d.currency,amount:Number(d.amount),creditedUsdt:Number(d.credited_usdt||0),exchangeRate:Number(d.exchange_rate||0),method:d.payment_method,senderPhone:d.sender_phone||"",paymentReference:d.payment_reference||"",txHash:d.tx_hash||"",proofUrl:await signedProof(d.proof_path),createdAt:d.created_at,status:d.status})));
    const pinIds=new Set((await service<any[]>("/rest/v1/rs5_offers?select=id&delivery_kind=eq.pin&limit=2000")).map(x=>x.id));
    const resellerOrders=orders.map(o=>({kind:pinIds.has(o.offer_id)?"pin":"topup",id:o.id,code:o.code,userId:o.user_id,customerName:byUser.get(o.user_id)?.full_name||"Sin nombre",customerPhone:byUser.get(o.user_id)?.phone||"Sin teléfono",game:o.game_name,offer:o.offer_name,playerId:o.player_id,zoneId:o.zone_id||"",totalUsdt:Number(o.total_usdt),walletCurrency:o.wallet_currency,walletAmount:Number(o.wallet_amount),markupPercent:Number(o.markup_percent),status:o.status,createdAt:o.created_at,note:o.admin_note||"",providerOrderId:o.centralone_order_id||null,providerStatus:o.provider_status||null,providerReference:o.centralone_reference||null}));
    const memberships=members.map(m=>{const w=byWallet.get(m.user_id)||{};return {userId:m.user_id,customerName:byUser.get(m.user_id)?.full_name||"Sin nombre",customerPhone:byUser.get(m.user_id)?.phone||"Sin teléfono",tier:m.plan_tier,markupPercent:Number(m.markup_percent),expiresAt:m.plan_tier==="free"?null:m.expires_at,wallet:{USDT:Number(w.balance_usdt||0),CUP:Number(w.balance_cup||0),SM:Number(w.balance_sm||0)}}});
    return respond({deposits:withProof,orders:resellerOrders,memberships,tiers,profileCount:profiles.length},200,cors);
   }
   if(action==="/admin/wallet-deposit/approve"&&req.method==="POST"||action==="/admin/wallet-deposit/reject"&&req.method==="POST"){
    const raw=await req.text();if(raw.length>1200)return respond({error:"Solicitud demasiado grande."},413,cors);
    const b=JSON.parse(raw||"{}"),id=String(b.id||"");
    if(!/^[0-9a-f-]{36}$/i.test(id))return respond({error:"Solicitud inválida."},400,cors);
    const result=action.endsWith("/approve")
     ?await service<any>("/rest/v1/rpc/rs12_credit_reseller_wallet_deposit","POST",{p_id:id,p_admin_id:u.id,p_note:String(b.note||"").slice(0,300)})
     :await service<any>("/rest/v1/rpc/rs12_reject_reseller_wallet_deposit","POST",{p_id:id,p_admin_id:u.id,p_note:String(b.note||"").slice(0,300)});
    return respond({ok:true,result},200,cors);
   }
   if(action==="/admin/order/status"&&req.method==="POST"){
    const raw=await req.text();if(raw.length>1200)return respond({error:"Solicitud demasiado grande."},413,cors);
    const b=JSON.parse(raw||"{}"),id=String(b.id||""),status=String(b.status||"");
    if(!/^[0-9a-f-]{36}$/i.test(id)||!["processing","completed","rejected"].includes(status))return respond({error:"Estado u orden inválidos."},400,cors);
    const current=(await service<any[]>("/rest/v1/rs12_reseller_orders?select=id,status,centralone_order_id,provider_status&id=eq."+encodeURIComponent(id)+"&limit=1"))[0];
    if(!current)return respond({error:"Pedido no encontrado."},404,cors);
    if(status==="completed"){
     const orderInfo=(await service<any[]>("/rest/v1/rs12_reseller_orders?select=offer_id&id=eq."+encodeURIComponent(id)+"&limit=1"))[0];
     const offerInfo=(await service<any[]>("/rest/v1/rs5_offers?select=delivery_kind&id=eq."+encodeURIComponent(orderInfo?.offer_id||"")+"&limit=1"))[0];
     if(offerInfo?.delivery_kind==="pin")return respond({error:"Para completar un PIN usa Entregar PIN e introduce el código real."},409,cors);
    }
    if(status==="completed"&&current.centralone_order_id&&current.provider_status!=="completed")return respond({error:"Central One todavía no confirma la entrega. Consulta el estado del proveedor."},409,cors);
    if(status==="completed"&&!current.centralone_order_id&&b.manualCompleted!==true)return respond({error:"Confirma que realizaste la entrega manual antes de completar."},409,cors);
    const result=await service<any>("/rest/v1/rpc/rs12_set_reseller_order_status","POST",{p_order_id:id,p_admin_id:u.id,p_status:status,p_note:String(b.note||"").slice(0,300)});
    return respond(result,200,cors);
   }

   if(action==="/admin/order/fulfill"&&req.method==="POST"){
 const b=JSON.parse(await req.text()||"{}"),id=String(b.id||"");if(!/^[0-9a-f-]{36}$/i.test(id))return respond({error:"Pedido inválido."},400,cors);return await fulfillReseller(id,u.id,null,cors);
 }
   if(action==="/admin/order/reconcile"&&req.method==="POST"){
    const raw=await req.text();if(raw.length>1000)return respond({error:"Solicitud demasiado grande."},413,cors);
    const b=JSON.parse(raw||"{}"),id=String(b.id||"");if(!/^[0-9a-f-]{36}$/i.test(id))return respond({error:"Pedido inválido."},400,cors);
    const order=(await service<any[]>("/rest/v1/rs12_reseller_orders?select=id,code,user_id,status,centralone_order_id,provider_status&id=eq."+encodeURIComponent(id)+"&limit=1"))[0];
    if(!order||!order.centralone_order_id)return respond({error:"Este pedido todavía no tiene un ID confirmado de Central One."},409,cors);
    const key=await centralOneOrdersKey();if(!key)return respond({error:"No hay una clave de consulta de pedidos Central One."},409,cors);
    const data=await centralOneOrderRequest("/orders/"+encodeURIComponent(order.centralone_order_id),key),providerOrder=data.order||data;
    const providerStatus=String(providerOrder.status||"");
    if(!["created","confirmed","processing","completed","partially_completed","failed","cancelled"].includes(providerStatus))return respond({error:"Central One devolvió un estado desconocido."},502,cors);
    const mapped=resellerProviderState(providerStatus);
    await service("/rest/v1/rs12_reseller_fulfillments?reseller_order_id=eq."+encodeURIComponent(order.id),"PATCH",{provider_status:providerStatus,status:mapped.fulfillment,updated_at:new Date().toISOString()});
    if(mapped.order==="rejected")await refundFailedResellerOrder(order,u.id,"Central One marcó la recarga como fallida; wallet reembolsada.");
    else await service("/rest/v1/rs12_reseller_orders?id=eq."+encodeURIComponent(order.id),"PATCH",{provider_status:providerStatus,status:mapped.order,provider_last_checked_at:new Date().toISOString(),updated_at:new Date().toISOString()});
    return respond({ok:true,providerStatus,status:mapped.order},200,cors);
   }
   if(action==="/admin/prices/refresh"&&req.method==="POST")return respond(await refreshProviderPrices(),200,cors);
   return respond({error:"Acción administrativa desconocida."},404,cors);
  }
  return respond({error:"Ruta no encontrada."},404,cors);
 }catch(e){
  const msg=String((e as Error)?.message||"Error interno");
  const known:Record<string,string>={INSUFFICIENT_BALANCE:"No tienes saldo suficiente en esa moneda. Recarga tu wallet y vuelve a intentarlo.",ACTIVE_HIGHER_TIER:"Ya tienes un plan de nivel superior activo.",RESELLER_PLAN_INACTIVE:"Tu plan no está activo. Actualiza tu membresía.",OFFER_UNAVAILABLE:"La oferta está agotada o ya no disponible.",GAME_UNAVAILABLE:"El juego ya no está disponible.",DEPOSIT_ALREADY_REVIEWED:"Esta solicitud ya fue revisada.",PLAN_NOT_AVAILABLE:"Ese plan no está disponible."};
  const key=Object.keys(known).find(k=>msg.includes(k));
  const safe=msg.includes("rs12_reseller_wallet_deposits_tx_hash_uidx")?"Este hash de transferencia ya fue presentado.":key?known[key]:msg.slice(0,220);
  return respond({error:safe},400,cors);
 }
});
