// Refills Shop V10 - separate live backend gateway on Supabase Edge Functions.
// No supplier spending, payment capture, wallet credits or order mutations until verified.
const SB = Deno.env.get('SUPABASE_URL') || '';
const SECRET = (()=>{try{return JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS')||'{}').default||Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')||''}catch{return Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')||''}})();
const PUBLISHABLE = (()=>{try{return JSON.parse(Deno.env.get('SUPABASE_PUBLISHABLE_KEYS')||'{}').default||Deno.env.get('SUPABASE_ANON_KEY')||''}catch{return Deno.env.get('SUPABASE_ANON_KEY')||''}})();
const sha256Hex=async(value:string)=>{const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value));return Array.from(new Uint8Array(digest)).map(c=>c.toString(16).padStart(2,'0')).join('')};
const HEADERS = {'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff'};
const ORIGINS = new Set(['https://refillshop.pages.dev','https://refillshop.github.io','https://feature-revendedor-usdt-bep2.refillshop.pages.dev','https://feature-revendedor-usdt-bep2-1hzd.refillshop.pages.dev','https://refills-shop-v10-pruebas.refills-shop-preview.workers.dev','https://refills-shop-v10-activo.refills-shop-preview.workers.dev','https://refills-shop-cuba.onrender.com']);
const respond = (data:unknown,status=200,headers:Record<string,string>={}) => new Response(JSON.stringify(data),{status,headers:{...HEADERS,...headers}});
const reqHeaders = (key:string, token?:string):HeadersInit => ({'apikey':key, 'authorization':'Bearer '+(token||key),'accept':'application/json','content-type':'application/json'});
const errMsg = (value:unknown) => typeof value==='object'&&value!==null&&'message' in value ? String((value as {message:unknown}).message) : 'Error';
async function service<T=unknown>(path:string, method='GET',data?:unknown):Promise<T>{
 const resp=await fetch(SB+path,{method,headers:reqHeaders(SECRET),body:data===undefined?undefined:JSON.stringify(data),signal:AbortSignal.timeout(10000)});
 const json=await resp.json().catch(()=>null);if(!resp.ok)throw Error('Supabase HTTP '+resp.status+' '+errMsg(json));return json as T;
}
async function avatarUrl(path:unknown):Promise<string|null>{
 if(typeof path!=='string'||!/^[-0-9a-f]{36}\/[-0-9a-f]{36}\.(jpg|png|webp)$/.test(path))return null;
 const response=await fetch(SB+'/storage/v1/object/sign/rs36-avatars/'+path,{method:'POST',headers:reqHeaders(SECRET),body:JSON.stringify({expiresIn:3600}),signal:AbortSignal.timeout(10000)});
 if(!response.ok)return null;
 const data=await response.json();
 return typeof data.signedURL==='string'?SB+'/storage/v1'+data.signedURL:null;
}

async function avatarUrls(paths:unknown[]):Promise<Map<string,string>>{
 const valid=[...new Set(paths.filter((p):p is string=>typeof p==='string'&&/^[-0-9a-f]{36}\/[-0-9a-f]{36}\.(jpg|png|webp)$/.test(p)))];
 const result=new Map<string,string>();if(!valid.length)return result;
 try{
  const response=await fetch(SB+'/storage/v1/object/sign/rs36-avatars',{method:'POST',headers:reqHeaders(SECRET),body:JSON.stringify({expiresIn:3600,paths:valid}),signal:AbortSignal.timeout(12000)});
  if(!response.ok)return result;
  const rows=await response.json().catch(()=>[]);
  if(!Array.isArray(rows))return result;
  for(let i=0;i<rows.length;i++){
   const row=rows[i]||{},path=String(row.path||valid[i]||''),signed=String(row.signedURL||row.signedUrl||row.signed_url||'');
   if(!path||!signed)continue;
   result.set(path,signed.startsWith('http')?signed:SB+'/storage/v1'+(signed.startsWith('/')?signed:'/'+signed));
  }
 }catch{}
 return result;
}
function normalizePhone(v:unknown):string|null {
 const raw=String(v||'').trim();if(!/^\+[0-9()\s.\-]+$/.test(raw))return null;
 const s=raw.replace(/[^0-9]/g,'');if(!/^[1-9][0-9]{7,14}$/.test(s))return null;
 if(s.startsWith('53')&&(s.length!==10||!/[56]/.test(s[2])))return null;
 return '+'+s;
}
function phoneAlias(phone:string):string {const s=phone.slice(1);return s.startsWith('53')&&s.length===10?'cu'+s+'@refillshop.pages.dev':'tel'+s+'@refillshop.pages.dev'}
function securePassword(v:unknown):v is string{return typeof v==='string'&&v.length>=10&&v.length<=72&&/[A-Za-zÁÉÍÓÚáéíóúÑñ]/.test(v)&&/[0-9]/.test(v)}
async function userFromRequest(req:Request):Promise<{id:string,is_anonymous?:boolean,app_metadata?:{role?:string}}|null>{
 const value=req.headers.get('authorization')||'';if(!/^Bearer [\w.\-]+$/.test(value))return null;
 const response=await fetch(SB+'/auth/v1/user',{headers:reqHeaders(PUBLISHABLE,value.slice(7)),signal:AbortSignal.timeout(9000)});
 if(!response.ok)return null;const u=await response.json().catch(()=>({}));return typeof u.id==='string'?u:null;
}
const STORE_BSC_TOKEN='0x55d398326f99059ff775485246999027b3197955';
const STORE_BSC_TRANSFER_TOPIC='0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef';
const STORE_BSC_NODES=['https://bsc-dataseed.bnbchain.org','https://bsc-dataseed-public.bnbchain.org'];
const isTxHash=(v:unknown)=>/^0x[0-9a-f]{64}$/i.test(String(v||''));
function usdtBaseUnits(value:unknown):bigint{
 const v=String(value||'');
 if(!/^\d{1,4}(\.\d{1,6})?$/.test(v))throw Error('Importe USDT inválido');
 const [whole,fraction='']=v.split('.');
 return BigInt(whole)*1000000000000000000n+BigInt(fraction.padEnd(18,'0'));
}
async function bscRpc(method:string,params:unknown[]):Promise<any>{
 for(const node of STORE_BSC_NODES){
  try{
   const response=await fetch(node,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',method,params,id:1}),signal:AbortSignal.timeout(9000)});
   if(!response.ok)continue;
   const data=await response.json();
   if(!data.error&&'result' in data)return data.result;
  }catch{}
 }
 throw Error('No responde BNB Smart Chain. Intenta verificar de nuevo.');
}
async function verifyStoreUsdtTx(hash:string,order:any,address:string):Promise<{status:'pending'|'confirming'|'confirmed'|'invalid',message:string,confirmations?:number,block?:number}>{
 if(await bscRpc('eth_chainId',[])!=='0x38')throw Error('El nodo no está conectado a BNB Smart Chain.');
 const receipt=await bscRpc('eth_getTransactionReceipt',[hash]);
 if(!receipt)return {status:'pending',message:'La transacción todavía no aparece en BNB Smart Chain.'};
 if(receipt.status!=='0x1')return {status:'invalid',message:'La transacción fue fallida en la blockchain.'};
 const blockNumber=Number.parseInt(String(receipt.blockNumber||''),16);
 const latest=Number.parseInt(String(await bscRpc('eth_blockNumber',[])),16);
 if(!Number.isSafeInteger(blockNumber)||!Number.isSafeInteger(latest)||latest<blockNumber)return {status:'pending',message:'Esperando confirmación de la blockchain.'};
 const block=await bscRpc('eth_getBlockByNumber',[receipt.blockNumber,false]);
 const timestamp=Number.parseInt(String(block?.timestamp||''),16)*1000,created=Date.parse(order.created_at);
 if(!Number.isFinite(timestamp)||!Number.isFinite(created)||timestamp<created-120000||timestamp>created+30*60*1000)
  return {status:'invalid',message:'La transferencia está fuera del plazo de pago de este pedido.'};
 const expected=usdtBaseUnits(order.amount),destination=address.toLowerCase().replace(/^0x/,'');
 let matched=false;
 for(const log of Array.isArray(receipt.logs)?receipt.logs:[]){
  try{
   if(String(log.address||'').toLowerCase()!==STORE_BSC_TOKEN.toLowerCase())continue;
   if(String(log.topics?.[0]||'').toLowerCase()!==STORE_BSC_TRANSFER_TOPIC)continue;
   if(String(log.topics?.[2]||'').toLowerCase().slice(-40)!==destination)continue;
   if(BigInt(String(log.data||'0'))!==expected)continue;
   matched=true;break;
  }catch{}
 }
 if(!matched)return {status:'invalid',message:'No coincide el USDT BEP-20 auténtico, la dirección receptora o el importe exacto.'};
 const confirmations=latest-blockNumber+1;
 if(confirmations<40)return {status:'confirming',message:'Transferencia encontrada. Esperando 40 confirmaciones para proteger el pago.',confirmations,block:blockNumber};
 return {status:'confirmed',message:'Pago USDT verificado automáticamente en BNB Smart Chain.',confirmations,block:blockNumber};
}
async function storefront(){
 const [g,o,c] = await Promise.all([
  service<any[]>('/rest/v1/rs5_games?select=id,name,category,description,image_url,featured,sort_order,margin_percent&active=eq.true&order=sort_order.asc'),
  service<any[]>('/rest/v1/rs5_offers?select=id,game_id,name,display_name,provider_name,provider_price_usdt,gain_sm,margin_percent,provider_product_key,provider_region,provider_in_stock,provider_target_schema,featured,sort_order,active,delivery_kind'),
  service<any[]>('/rest/v1/rs5_settings?select=cash_usd_cup_rate,buy_sm_per_usdt,cup_per_sm,card_fee_pct,mobile_phone,wallet_phone,card_number,confirm_phone,mobile_enabled,wallet_enabled,card_enabled,reseller_plan_price_usdt,reseller_plan_days,accept_orders,centralone_spending_enabled,max_supplier_order_usdt,crypto_bep20_enabled,reseller_wallet_auto_enabled,store_usdt_wallet_enabled,store_usdt_wallet_address,transfermovil_auto_enabled,mitransfer_auto_enabled,support_email,support_whatsapp,operator_name&id=eq.1')]);
 const cfg=c[0];if(!cfg)throw Error('Settings missing');
 const rate=Number(cfg.buy_sm_per_usdt),cup=Number(cfg.cup_per_sm),fee=Number(cfg.card_fee_pct),maxSupplierOrder=Number(cfg.max_supplier_order_usdt||0);
 if(rate<=0||cup<=0||fee<0||fee>100)throw Error('Invalid prices');
 const availability=await service<any>('/rest/v1/rpc/rs18_store_availability','POST',{});const salesEnabled=availability?.open===true,gameIds=new Set(g.map(x=>x.id)),gameById=new Map(g.map(x=>[x.id,x]));
 const floor2=(x:number)=>Math.floor((Math.max(0,x)+1e-9)*100)/100;
 const offers=o.filter(x=>x.active===true&&gameIds.has(x.game_id)&&Number(x.provider_price_usdt)>0).map(x=>{
  const cost=roundProviderCents(Number(x.provider_price_usdt)),game=gameById.get(x.game_id),margin=Math.min(300,Math.max(0,Number(x.margin_percent??game?.margin_percent??0)));
  const retailUsdt=margin>0?floor2(cost*(1+margin/100)):roundProviderCents((Math.ceil(cost*rate+Number(x.gain_sm||0)))/rate);
  const sm=margin>0?Math.ceil(retailUsdt*rate):Math.ceil(cost*rate+Number(x.gain_sm||0)),cp=Math.ceil(sm*cup);
  return {id:x.id,gameId:x.game_id,name:x.display_name||x.name,providerProductId:x.provider_product_key||null,region:x.provider_region||'',inStock:x.provider_in_stock!==false,kind:x.delivery_kind||'topup',visible:true,isDraft:x.active!==true,purchasable:salesEnabled&&x.active===true&&x.provider_in_stock===true&&x.provider_name==='centralone'&&coUuid(x.provider_product_key)&&(x.delivery_kind==='pin'||(maxSupplierOrder>0&&cost<=maxSupplierOrder)),purchaseDisabledReason:!salesEnabled?'La tienda no está aceptando pedidos en este momento.':x.provider_in_stock!==true?'Esta oferta está agotada en el proveedor.':(x.provider_name!=='centralone'||!coUuid(x.provider_product_key))?'Esta oferta no está configurada para la entrega actual.':(x.delivery_kind!=='pin'&&!(maxSupplierOrder>0&&cost<=maxSupplierOrder))?'Esta recarga supera el límite de compra por pedido. Elige una oferta de menor importe.':'',targetSchema:Array.isArray(x.provider_target_schema)?x.provider_target_schema:[],featured:!!x.featured,sortOrder:x.sort_order||99,marginPercent:margin,sm,cup:cp,usdt:retailUsdt,card:Math.ceil(cp*(1+fee/100)),resellerUsdt:roundProviderCents(cost*1.02)};
 });
 const walletAddress=String(cfg.store_usdt_wallet_address||''),walletReady=cfg.store_usdt_wallet_enabled===true&&/^0x[0-9a-f]{40}$/i.test(walletAddress);
 return {live:true,salesEnabled,availability,cryptoBep20Enabled:cfg.crypto_bep20_enabled===true,usdtWalletEnabled:salesEnabled&&walletReady,catalogUpdatedAt:new Date().toISOString(),
  games:g.map(x=>({id:x.id,name:x.name,tag:x.category,description:x.description||'',imageUrl:x.image_url,featured:x.featured,sortOrder:x.sort_order,marginPercent:Number(x.margin_percent||0)})),
  offers,config:{cashUsdCupRate:cfg.cash_usd_cup_rate==null?null:Number(cfg.cash_usd_cup_rate),buySmPerUsdt:rate,cupPerSm:cup,cardFee:fee,mobilePhone:salesEnabled&&cfg.mobile_enabled!==false?cfg.mobile_phone:'',walletPhone:salesEnabled&&cfg.wallet_enabled!==false?(cfg.wallet_phone||''):'',cardNumber:salesEnabled&&cfg.card_enabled!==false?cfg.card_number:'',confirmPhone:salesEnabled?cfg.confirm_phone:'',mobileEnabled:cfg.mobile_enabled!==false,walletEnabled:cfg.wallet_enabled!==false,cardEnabled:cfg.card_enabled!==false,mitransferEnabled:salesEnabled&&cfg.wallet_enabled!==false,transfermovilEnabled:salesEnabled&&cfg.card_enabled!==false,mitransferAutoEnabled:cfg.mitransfer_auto_enabled===true,transfermovilAutoEnabled:cfg.transfermovil_auto_enabled===true,usdtWalletEnabled:salesEnabled&&walletReady,usdtWalletAddress:salesEnabled&&walletReady?walletAddress:'',usdtWalletNetwork:'BEP-20',planPrice:cfg.reseller_plan_price_usdt,planDays:cfg.reseller_plan_days,resellerWalletAutoEnabled:cfg.reseller_wallet_auto_enabled===true,supportEmail:cfg.support_email||'',supportWhatsapp:cfg.support_whatsapp||'',operatorName:cfg.operator_name||''}};
}
// Central One keys are vaulted at rest in Postgres and can only be read by the Edge service role.
// No secret is returned to the browser or written to a public table.
const roundProviderCents=(x:number)=>Math.ceil((Math.max(0,x)-1e-10)*100)/100;
function isProviderPin(p:any){const type=String(p?.productType||'').toLowerCase(),meta=(String(p?.category||'')+' '+String(p?.name||'')+' '+String(p?.sku||'')).toLowerCase();return ['gift_card','pin_code','pin','giftcard','gift_card_code','voucher','digital_code'].includes(type)||meta.includes(' pin')||meta.startsWith('pin')||meta.includes('gift card')||meta.includes('voucher')}
const CENTRAL_ONE_BASE='https://portal.centraloneglobal.com/api/v1';
interface CentralOneItem{productId:string;sku:string;name:string;familyId:string;familyName:string;category:string;productType:string;region:string;market:string;resellerPrice:number;inStock:boolean;availableStock:number|null;priceUpdatedAt:string|null;targetSchema:Array<{key:string;label:string;type:'text'|'select';options:Array<{value:string;label:string}>|null}>}
let coCache:{at:number,items:CentralOneItem[]}|null=null;
const coUuid=(x:unknown)=>/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(x||''));
const coNumber=(x:unknown)=>{const n=Number(x);return Number.isFinite(n)&&n>0&&n<100000?n:null};
async function centralOneKey(){const key=Deno.env.get('CENTRALONE_CATALOG_API_KEY')||await service<string|null>('/rest/v1/rpc/rs10_read_centralone_catalog_key','POST',{});return typeof key==='string'&&key.startsWith('co_live_')?key:null}
async function centralOneFetch(path:string,key:string){const r=await fetch(CENTRAL_ONE_BASE+path,{headers:{authorization:'Bearer '+key,accept:'application/json'},signal:AbortSignal.timeout(14000)});const json=await r.json().catch(()=>({}));if(!r.ok){if(r.status===401||r.status===403)throw Error('La llave de Central One no tiene permisos o fue revocada.');if(r.status===429)throw Error('Central One alcanzó el límite de solicitudes. Vuelve a intentarlo.');throw Error('Central One no responde: '+r.status)}return json}


const NOWPAYMENTS_API='https://api.nowpayments.io/v1';
async function nowpaymentsCredentials():Promise<{apiKey:string,ipnSecret:string}|null>{
 const keys=await service<any>('/rest/v1/rpc/rs10_read_nowpayments_credentials','POST',{});
 const apiKey=String(keys?.apiKey||''),ipnSecret=String(keys?.ipnSecret||'');
 return apiKey.length>=15&&ipnSecret.length>=16?{apiKey,ipnSecret}:null;
}
async function nowpaymentsCall(path:string,key:string,options:{method?:string,body?:unknown}={}):Promise<any>{
 const headers:Record<string,string>={'x-api-key':key,'accept':'application/json'};
 if(options.body!==undefined)headers['content-type']='application/json';
 const response=await fetch(NOWPAYMENTS_API+path,{method:options.method||'GET',headers,body:options.body===undefined?undefined:JSON.stringify(options.body),signal:AbortSignal.timeout(20000)});
 const result=await response.json().catch(()=>({}));
 if(!response.ok)throw Error('NOWPayments HTTP '+response.status+' '+String(result?.message||result?.code||'Solicitud rechazada').slice(0,100));
 return result;
}
function canonicalNowpayments(value:any):any{
 if(Array.isArray(value))return value.map(canonicalNowpayments);
 if(value&&typeof value==='object')return Object.keys(value).sort().reduce((r:any,k)=>{r[k]=canonicalNowpayments(value[k]);return r},{} as Record<string,unknown>);
 return value;
}
async function verifyNowpaymentsSignature(body:string,signature:string,secret:string):Promise<boolean>{
 if(!/^[0-9a-f]{128}$/i.test(signature)||body.length>16000)return false;
 let parsed:any;try{parsed=JSON.parse(body)}catch{return false}
 const data=new TextEncoder().encode(JSON.stringify(canonicalNowpayments(parsed)));
 const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(secret),{name:'HMAC',hash:'SHA-512'},false,['verify']);
 const bytes=new Uint8Array(64);for(let i=0;i<64;i++)bytes[i]=parseInt(signature.slice(i*2,i*2+2),16);
 return crypto.subtle.verify('HMAC',key,bytes,data);
}

async function centralOneOrderKey():Promise<string|null>{
 const direct=Deno.env.get('CENTRALONE_ORDER_API_KEY');
 const key=direct||await service<string|null>('/rest/v1/rpc/rs10_read_centralone_orders_key','POST',{});
 return typeof key==='string'&&/^co_live_[a-zA-Z0-9_-]{20,180}$/.test(key)?key:null;
}
async function centralOneOrderRequest(path:string,key:string,{method='GET',body,idempotencyKey}:{method?:string,body?:unknown,idempotencyKey?:string}={}):Promise<any>{
 const headers:Record<string,string>={'authorization':'Bearer '+key,'accept':'application/json'};
 if(body!==undefined)headers['content-type']='application/json';
 if(idempotencyKey)headers['Idempotency-Key']=idempotencyKey;
 const res=await fetch(CENTRAL_ONE_BASE+path,{method,headers,body:body===undefined?undefined:JSON.stringify(body),signal:AbortSignal.timeout(20000)});
 const data=await res.json().catch(()=>({}));
 if(!res.ok){
  const code=typeof data?.error?.code==='string'?data.error.code:'provider_http_'+res.status;
  throw Error('Central One '+res.status+' '+code);
 }
 return data;
}
const RS10_VENDOR_SPENDING_ENABLED=()=>Deno.env.get('CENTRALONE_ORDER_ENABLED')==='true';
function centralOnePurchaseState(s:string):{order:string,fulfillment:string}{
 if(s==='completed')return {order:'completed',fulfillment:'completed'};
 if(s==='failed'||s==='cancelled')return {order:'failed',fulfillment:'failed'};
 if(s==='partially_completed')return {order:'partially_completed',fulfillment:'needs_review'};
 return {order:'processing',fulfillment:'submitted'};
}

async function recoverUncertainCentralOne(f:any):Promise<any>{
 if(!f||f.status!=='needs_review'||f.error_code!=='provider_response_uncertain'||!coUuid(f.order_id))throw Error('Este pedido no cumple las condiciones de recuperación segura.');
 const expectedKey='RS10_'+String(f.order_id).replaceAll('-','_');
 if(String(f.idempotency_key||'')!==expectedKey)throw Error('La clave de idempotencia no coincide. No se reintentó la compra.');
 const order=(await service<any[]>('/rest/v1/rs5_orders?select=id,code,game_id,offer_id,player_id,target_payload,status,payment_status,payment_confirmed_at,admin_note&id=eq.'+encodeURIComponent(f.order_id)+'&limit=1'))[0];
 if(!order||order.status!=='pending'||order.payment_status!=='paid'||!order.payment_confirmed_at)throw Error('El pedido ya no está pendiente y pagado. No se reenvió.');
 if(String(order.admin_note||'').includes('ID no verificado automáticamente'))throw Error('El ID requiere revisión manual. No se reenvió.');
 const offer=(await service<any[]>('/rest/v1/rs5_offers?select=provider_name,provider_product_key,provider_target_schema,delivery_kind&id=eq.'+encodeURIComponent(order.offer_id)+'&limit=1'))[0];
 if(!offer||offer.provider_name!=='centralone'||offer.delivery_kind==='pin'||!coUuid(offer.provider_product_key)||offer.provider_product_key!==f.product_key)throw Error('La oferta no coincide con el intento original. No se reenvió.');
 const schema=Array.isArray(offer.provider_target_schema)?offer.provider_target_schema:[];
 const target=(order.target_payload&&typeof order.target_payload==='object'&&!Array.isArray(order.target_payload))?order.target_payload:{};
 const payload:Record<string,string>={};
 if(order.game_id==='roblox-usuario'){
  const username=String(target.player_id||order.player_id||'').trim();
  if(username.length<3||username.length>80)throw Error('Falta el username original de Roblox. No se reenvió.');
  payload.player_id=username;
  if(schema.some((field:any)=>field?.key==='additional_information'))payload.additional_information='si';
 }else if(schema.length){
  for(const field of schema){
   const fieldKey=String(field?.key||'');
   if(!/^[a-z0-9_]{1,50}$/i.test(fieldKey))throw Error('El esquema del destinatario no es válido. No se reenvió.');
   const value=String(target[fieldKey]||'').trim();
   if(!value||value.length>80)throw Error('Falta un dato original del destinatario. No se reenvió.');
   payload[fieldKey]=value;
  }
 }else{
  const playerId=String(order.player_id||'').trim();
  if(!playerId||playerId.length>80)throw Error('Falta el ID original del jugador. No se reenvió.');
  payload.player_id=playerId;
 }
 const key=await centralOneOrderKey();
 if(!key)throw Error('Falta la clave de consulta y pedidos de Central One.');
 // Reuse the exact idempotency key used by the first POST. Central One documents
 // that resending an order with the same key does not charge the balance twice.
 const provider=await centralOneOrderRequest('/orders',key,{method:'POST',idempotencyKey:expectedKey,body:{items:[{catalog_item_id:offer.provider_product_key,quantity:1,target_payload:payload}],note:'Refills Shop '+order.code}});
 const providerOrder=provider.order||provider;
 if(!coUuid(providerOrder.id))throw Error('Central One no devolvió un ID de pedido verificable. El intento permanece en revisión.');
 const state=String(providerOrder.status||'created').toLowerCase();
 if(!['created','confirmed','processing','completed','partially_completed','failed','cancelled'].includes(state))throw Error('Central One devolvió un estado desconocido. El pedido permanece en revisión.');
 const mapped=centralOnePurchaseState(state),now=new Date().toISOString();
 await service('/rest/v1/rs5_fulfillments?order_id=eq.'+encodeURIComponent(order.id),'PATCH',{provider_order_id:providerOrder.id,provider_reference:String(providerOrder.reference_code||'').slice(0,100),status:mapped.fulfillment,provider_status:state,error_code:null,response_excerpt:{id:providerOrder.id,status:state,recovered_by_idempotency:true},updated_at:now});
 await service('/rest/v1/rs5_orders?id=eq.'+encodeURIComponent(order.id),'PATCH',{centralone_order_id:providerOrder.id,centralone_reference:String(providerOrder.reference_code||'').slice(0,100),provider_status:state,provider_submitted_at:now,provider_last_checked_at:now,status:mapped.order,updated_at:now});
 return {ok:true,recovered:true,providerStatus:state,providerOrderId:providerOrder.id,orderStatus:mapped.order};
}

async function centralOneCatalog(force=false):Promise<CentralOneItem[]>{const key=await centralOneKey();if(!key)throw Error('Conecta tu llave de Central One en ADM → Conexiones.');if(!force&&coCache&&Date.now()-coCache.at<15*60_000)return coCache.items;const data=await centralOneFetch('/catalog',key);if(!Array.isArray(data?.items))throw Error('Central One devolvió un catálogo inesperado');const items:CentralOneItem[]=data.items.filter((o:any)=>coUuid(o.product_id)&&coNumber(o.reseller_price)!==null).slice(0,12000).map((o:any)=>({productId:String(o.product_id),sku:String(o.sku||'').slice(0,120),name:String(o.name||'Producto').slice(0,160),familyId:String(o.product_family_id||'').slice(0,100),familyName:String(o.product_family_name||'Juego').slice(0,120),category:String(o.category||'').slice(0,45),productType:String(o.product_type||'').slice(0,40),region:String(o.region||'GLOBAL').slice(0,50),market:String(o.market||'').slice(0,50),resellerPrice:Number(o.reseller_price),inStock:o.in_stock===true&&String(o.status).toLowerCase()==='active',availableStock:o.available_stock===null?null:Math.max(0,Number(o.available_stock)||0),priceUpdatedAt:o.price_updated_at||null,targetSchema:Array.isArray(o.target_schema)?o.target_schema.filter((f:any)=>/^[a-z0-9_]{1,50}$/i.test(String(f?.key||''))).slice(0,15).map((f:any)=>({key:String(f.key),label:String(f.label||f.key).slice(0,100),type:f.type==='select'?'select':'text',options:Array.isArray(f.options)?f.options.slice(0,200).map((v:any)=>({value:String(v.value||'').slice(0,70),label:String(v.label||v.value||'').slice(0,100)})):null})):[]}));coCache={at:Date.now(),items};return items}

Deno.serve(async req=>{
 const url=new URL(req.url);const action=url.pathname.replace(/^\/rs10-api\/?/,'/').replace(/^\/+/,'/');
 const origin=req.headers.get('origin')||'';
 const cors:Record<string,string>=ORIGINS.has(origin)?{'access-control-allow-origin':origin,'vary':'Origin','access-control-allow-methods':'GET, POST, PUT, PATCH, DELETE, OPTIONS','access-control-allow-headers':'authorization,content-type,apikey'}:{};
 if(req.method==='OPTIONS')return new Response(null,{status:204,headers:cors});
 // Requests sent directly from arbitrary browsers to this API are not authorized to create accounts.
 // Same-origin Cloudflare proxy strips Origin after host validation and adds a required server-side key in the future.
 if(origin&&!ORIGINS.has(origin))return respond({error:'Origen no permitido'},403,cors);
 if(!SB||!SECRET||!PUBLISHABLE)return respond({error:'El servidor necesita las claves de Supabase'},503,cors);
 try{
   async function deliverVerifiedTopup(code:string):Promise<Response>{
    const safety=(await service<any[]>('/rest/v1/rs5_settings?select=centralone_spending_enabled,max_supplier_order_usdt&id=eq.1'))[0];
    if(!safety?.centralone_spending_enabled)return respond({error:'La compra real sigue desactivada por el administrador. No se gastó saldo.'},409,cors);
    const orders=await service<any[]>('/rest/v1/rs5_orders?select=id,code,game_id,offer_id,player_id,target_payload,receipt_path,status,amount,method,currency,payment_status,payment_confirmed_at,admin_note&code=eq.'+encodeURIComponent(code)+'&limit=1');
    const order=orders[0];
    if(!order||order.status!=='pending'||order.payment_status!=='paid'||!order.payment_confirmed_at)return respond({error:'El pago debe estar verificado antes de enviar la recarga'},409,cors);
     if(String(order.admin_note||'').includes('ID no verificado automáticamente'))return respond({error:'Pago recibido. El ID necesita revisión manual antes de enviar la recarga.'},409,cors);
    const paymentConfirmedAt=order.payment_confirmed_at;
    const offer=(await service<any[]>('/rest/v1/rs5_offers?select=id,provider_name,provider_product_key,provider_price_usdt,provider_target_schema,provider_in_stock,active&id=eq.'+encodeURIComponent(order.offer_id)+'&limit=1'))[0];
    if(!offer||offer.provider_name!=='centralone'||!coUuid(offer.provider_product_key)||!offer.active)return respond({error:'La oferta no está disponible para Central One'},409,cors);
    const catalogProduct=(await centralOneCatalog(true)).find(p=>p.productId===offer.provider_product_key);
    if(!catalogProduct||!catalogProduct.inStock||isProviderPin(catalogProduct))return respond({error:'Este pedido es un PIN. Usa Entregar PIN para asignar el código, no la recarga directa.'},409,cors);
    if(centralOnePurchaseState('processing').order==='')throw Error('Estado de proveedor inválido');
    if(roundProviderCents(catalogProduct.resellerPrice)>roundProviderCents(Number(offer.provider_price_usdt)))return respond({error:'El costo del proveedor aumentó. Revisa el margen y sincroniza precios antes de gastar saldo.'},409,cors);
    if(roundProviderCents(catalogProduct.resellerPrice)>Number(safety.max_supplier_order_usdt||0))return respond({error:'El costo supera el máximo configurado por pedido. No se gastó saldo.'},409,cors);
    const target=(order.target_payload&&typeof order.target_payload==='object'&&!Array.isArray(order.target_payload))?order.target_payload:{};
    const schema=Array.isArray(catalogProduct.targetSchema)?catalogProduct.targetSchema:[];
    const payload:Record<string,string>={};
    if(order.game_id==='roblox-usuario'){
     const username=String(target.player_id||order.player_id||'').trim();
     if(username.length<3||username.length>80)return respond({error:'Falta el username de Roblox'},409,cors);
     payload.player_id=username;
     if(schema.some((field:any)=>field?.key==='additional_information'))payload.additional_information='si';
    }else if(schema.length){
     for(const field of schema){const value=String(target[field.key]||'').trim();if(!value||value.length>80)return respond({error:'Falta un dato del destinatario: '+String(field.label||field.key).slice(0,70)},409,cors);payload[field.key]=value}
    }else{if(!String(order.player_id||'').trim())return respond({error:'Falta el ID del jugador'},409,cors);payload.player_id=String(order.player_id).trim()}
    const key=await centralOneOrderKey();
    if(!key)return respond({error:'No existe una clave separada de Central One para realizar pedidos'},409,cors);
    const idempotency='RS10_'+String(order.id).replaceAll('-','_');
    const existing=await service<any[]>('/rest/v1/rs5_fulfillments?select=order_id,status,provider_order_id&order_id=eq.'+encodeURIComponent(order.id)+'&limit=1');
    if(existing.length)return respond({error:'Este pedido ya tiene un intento registrado. Revisa o concilia el estado antes de repetir.'},409,cors);
    const inserted=await fetch(SB+'/rest/v1/rs5_fulfillments',{method:'POST',headers:{...reqHeaders(SECRET),Prefer:'return=representation'},body:JSON.stringify({order_id:order.id,provider:'centralone',idempotency_key:idempotency,product_key:offer.provider_product_key,status:'prepared',payment_confirmed_at:paymentConfirmedAt}),signal:AbortSignal.timeout(10000)});
    if(!inserted.ok)return respond({error:'No se pudo reservar el intento. Comprueba si otro administrador ya inició la operación.'},409,cors);
    const claim=await fetch(SB+'/rest/v1/rs5_fulfillments?order_id=eq.'+encodeURIComponent(order.id)+'&status=eq.prepared',{method:'PATCH',headers:{...reqHeaders(SECRET),Prefer:'return=representation'},body:JSON.stringify({status:'submitted',updated_at:new Date().toISOString()}),signal:AbortSignal.timeout(10000)});
    const claimed=await claim.json().catch(()=>[]);
    if(!claim.ok||!Array.isArray(claimed)||claimed.length!==1)return respond({error:'No se pudo adquirir el bloqueo de este pedido; no se ha llamado al proveedor'},409,cors);
    let provider:any;
    try{
     provider=await centralOneOrderRequest('/orders',key,{method:'POST',idempotencyKey:idempotency,body:{items:[{catalog_item_id:offer.provider_product_key,quantity:1,target_payload:payload}],note:'Refills Shop '+order.code}});
    }catch(err){
     await service('/rest/v1/rs5_fulfillments?order_id=eq.'+encodeURIComponent(order.id),'PATCH',{status:'needs_review',error_code:'provider_response_uncertain',updated_at:new Date().toISOString()});
     return respond({error:'Central One no confirmó el pedido: '+String(err).slice(0,130)+'. No repitas la compra sin consultar Central One; se conservó la misma clave de idempotencia.'},502,cors);
    }
    const providerOrder=provider.order||provider;
    if(!coUuid(providerOrder.id))return respond({error:'Central One respondió sin un ID de pedido verificable. Revisa manualmente; no repitas el pago.'},502,cors);
    const providerStatus=String(providerOrder.status||'created');
    const mapped=centralOnePurchaseState(providerStatus);
    await service('/rest/v1/rs5_fulfillments?order_id=eq.'+encodeURIComponent(order.id),'PATCH',{provider_order_id:providerOrder.id,provider_reference:String(providerOrder.reference_code||'').slice(0,100),status:mapped.fulfillment,provider_status:providerStatus,updated_at:new Date().toISOString()});
    await service('/rest/v1/rs5_orders?id=eq.'+encodeURIComponent(order.id),'PATCH',{centralone_order_id:providerOrder.id,centralone_reference:String(providerOrder.reference_code||'').slice(0,100),provider_status:providerStatus,provider_submitted_at:new Date().toISOString(),status:mapped.order,updated_at:new Date().toISOString()});
    return respond({ok:true,providerStatus,providerOrderId:providerOrder.id,orderStatus:mapped.order},200,cors);
   }


  if(action==='/internal/refills-pay/reconcile'&&req.method==='POST'){
   const token=req.headers.get('x-sm-reconcile-key')||'';
   if(origin||! /^[0-9a-f]{64}$/.test(token)||await service<boolean>('/rest/v1/rpc/rs_sm_reconcile_auth','POST',{p_token:token})!==true)return respond({error:'No autorizado'},403,cors);
   const fingerprint=await service<string|null>('/rest/v1/rpc/rs_sm_reconcile_next','POST',{});
   let claim:any=null;
   if(fingerprint)claim=await service<any>('/rest/v1/rpc/rs_refills_pay_claim_sms','POST',{p_fingerprint:fingerprint});
   if(claim?.status!=='claimed'){
    const next=await service<any>('/rest/v1/rpc/rs_cup_reconcile_next','POST',{});
    if(next?.method&&next?.reference)claim=await service<any>('/rest/v1/rpc/rs_cup_claim_sms','POST',{p_method:next.method,p_ref:next.reference});
   }
   if(!claim)return respond({ok:true,mode:'empty'},200,cors);
   if(claim?.status!=='claimed')return respond({ok:true,mode:'review_only',reason:claim?.status},200,cors);
   try{const result=await deliverVerifiedTopup(claim.code);const detail=await result.json().catch(()=>({}));return respond({ok:result.ok,mode:result.ok?'sms_auto_delivery':'sms_paid_delivery_review',orderStatus:detail.orderStatus||null},200,cors);}catch{return respond({ok:false,mode:'sms_paid_delivery_review'},200,cors);}
  }
  if(action==='/internal/refills-pay/cup-auto-deliver'&&req.method==='POST'){
   const privateKey=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')||'';
   if(!privateKey||origin)return respond({error:'No autorizado'},403,cors);
   const expected=new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode('Bearer '+privateKey)));
   const got=new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(req.headers.get('authorization')||'')));
   let diff=0;for(let i=0;i<expected.length;i++)diff|=expected[i]^got[i];if(diff!==0)return respond({error:'No autorizado'},403,cors);
   const raw=await req.text();if(raw.length>180)return respond({error:'Invalid event'},400,cors);
   const b=JSON.parse(raw),method=String(b.method||''),reference=String(b.reference||'');
   if(!['card','wallet'].includes(method)||! /^[A-Z0-9]{6,40}$/.test(reference))return respond({error:'Invalid event'},400,cors);
   const claim=await service<any>('/rest/v1/rpc/rs_cup_claim_sms','POST',{p_method:method,p_ref:reference});
   if(claim?.status!=='claimed')return respond({ok:true,mode:'review_only',reason:claim?.status||'not_claimed'},200,cors);
   try{const result=await deliverVerifiedTopup(claim.code);const detail=await result.json().catch(()=>({}));return respond({ok:true,mode:result.ok?'cup_auto_delivery':'cup_paid_delivery_review',orderStatus:detail.orderStatus||null},200,cors);}catch{return respond({ok:true,mode:'cup_paid_delivery_review'},200,cors);}
  }
  if(action==='/internal/refills-pay/auto-deliver'&&req.method==='POST'){
   const privateKey=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')||'';
   if(!privateKey||origin)return respond({error:'No autorizado'},403,cors);
   const expected=new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode('Bearer '+privateKey)));
   const got=new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(req.headers.get('authorization')||'')));
   let diff=0;for(let i=0;i<expected.length;i++)diff|=expected[i]^got[i];if(diff!==0)return respond({error:'No autorizado'},403,cors);
   const raw=await req.text();if(raw.length>200)return respond({error:'Invalid event'},400,cors);
   const body=JSON.parse(raw);const fingerprint=String(body.fingerprint||'');
   if(!/^[0-9a-f]{64}$/.test(fingerprint))return respond({error:'Invalid event'},400,cors);
   const claim=await service<any>('/rest/v1/rpc/rs_refills_pay_claim_sms','POST',{p_fingerprint:fingerprint});
   if(claim?.status!=='claimed')return respond({ok:true,mode:'review_only',reason:claim?.status||'not_claimed'},200,cors);
   try{
    const result=await deliverVerifiedTopup(claim.code);
    const detail=await result.json().catch(()=>({}));
    return respond({ok:true,mode:result.ok?'sms_auto_delivery':'sms_paid_delivery_review',orderStatus:detail.orderStatus||null,reason:result.ok?null:'provider_review'},200,cors);
   }catch{return respond({ok:true,mode:'sms_paid_delivery_review',reason:'provider_uncertain'},200,cors);}
  }
  if(req.method==='GET'&&action==='/health'){const cfg=(await service<any[]>('/rest/v1/rs5_settings?select=accept_orders,centralone_spending_enabled&id=eq.1'))[0];const ordersOpen=cfg?.accept_orders===true,providerPurchases=cfg?.centralone_spending_enabled===true;return respond({ok:true,database:true,auth:true,payments:ordersOpen,orders:ordersOpen,admin:true,providerPurchases,paymentVerification:'manual',environment:ordersOpen?(providerPurchases?'live-controlled':'manual-verification'):'preproduction'},200,cors)};
  if(req.method==='GET'&&action==='/client-config')return respond({supabaseUrl:SB,publishableKey:PUBLISHABLE,googleLoginEnabled:false},200,cors);
  if(req.method==='GET'&&action==='/recent-topups'){
   const activity=await service<any>('/rest/v1/rpc/rs_rewards_activity','POST',{});
   const ranking=await Promise.all((Array.isArray(activity.ranking)?activity.ranking:[]).slice(0,3).map(async(x:any)=>{const {avatarPath,...publicRank}=x;return {...publicRank,avatarUrl:await avatarUrl(avatarPath)}}));
   return respond({...activity,ranking},200,cors);
  }
  if(req.method==='GET'&&action==='/rewards/rank/me'){
   const u=await userFromRequest(req);if(!u)return respond({error:'Inicia sesión'},401,cors);
   const rank=await service<any>('/rest/v1/rpc/rs_rewards_my_rank','POST',{p_user:u.id});return respond(rank,200,cors);
  }
  if(req.method==='GET'&&action==='/rewards/me'){
   const u=await userFromRequest(req);if(!u)return respond({error:'Inicia sesión'},401,cors);
   const rows=await service<any[]>('/rest/v1/rs_rewards_coupons?select=code,percent,expires_at,reward_week&owner_id=eq.'+encodeURIComponent(u.id)+'&active=eq.true&expires_at=gt.'+encodeURIComponent(new Date().toISOString())+'&order=created_at.desc&limit=20');
   const coupons=(await Promise.all(rows.map(async row=>({code:row.code,percent:Number(row.percent),expiresAt:row.expires_at,rewardWeek:row.reward_week,available:!!(await service<number|null>('/rest/v1/rpc/rs_rewards_coupon_percent','POST',{p_code:row.code,p_user:u.id}))})))).filter(x=>x.available);
   return respond({coupons},200,cors);
  }
  if(req.method==='GET'&&action==='/partner/v1/catalog'){
   const key=(req.headers.get('authorization')||'').replace(/^Bearer /,'');
   if(!/^rs_live_[0-9a-f]{64}$/.test(key))return respond({error:'API key required'},401,cors);
   const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(key))),x=>x.toString(16).padStart(2,'0')).join('');
   const allowed=await service<any[]>('/rest/v1/rs_partner_keys?select=id&active=eq.true&key_hash=eq.'+digest+'&limit=1');
   if(!allowed.length)return respond({error:'Invalid API key'},401,cors);
   const data=await storefront();
   return respond({version:'v1',salesEnabled:data.salesEnabled,updatedAt:data.catalogUpdatedAt,games:data.games.map(g=>({id:g.id,name:g.name,category:g.tag,imageUrl:g.imageUrl})),offers:data.offers.map(o=>({id:o.id,gameId:o.gameId,name:o.name,region:o.region,inStock:o.inStock,purchasable:o.purchasable,kind:o.kind,targetSchema:o.targetSchema,prices:{SM:o.sm,CUP:o.cup,USDT:o.usdt}}))},200,cors);
  }
  if(req.method==='GET'&&action==='/usdt-wallet/status'){
   const cfg=(await service<any[]>('/rest/v1/rs5_settings?select=accept_orders,store_usdt_wallet_enabled,store_usdt_wallet_address&id=eq.1'))[0];
   const address=String(cfg?.store_usdt_wallet_address||''),configured=cfg?.store_usdt_wallet_enabled===true&&/^0x[0-9a-f]{40}$/i.test(address);
   let chainReady=false;try{chainReady=await bscRpc('eth_chainId',[])==='0x38'}catch{}
   return respond({enabled:configured&&cfg?.accept_orders===true,configured,chainReady,network:'BEP-20',address:configured?address:''},200,cors);
  }
  if(req.method==='GET'&&(action==='/bootstrap'||action==='/storefront')){
   const data=await storefront();
   const publicData={...data,games:data.games.map((g:any)=>{const {marginPercent,...safe}=g;return safe}),offers:data.offers.map((offer:any)=>{const {resellerUsdt,providerProductId,marginPercent,...safe}=offer;return safe})};
   return respond(action==='/bootstrap'?{storefront:publicData,storefrontError:null,adminConfigured:true,databaseConfigured:true,googleLoginEnabled:false,supabaseUrl:SB,publishableKey:PUBLISHABLE}:publicData,200,cors);
  }
  if(req.method==='POST'&&action==='/auth/phone-register'){
   if(Number(req.headers.get('content-length')||0)>3000)return respond({error:'Formulario demasiado grande'},413,cors);
   const raw=await req.text();if(raw.length>3000)return respond({error:'Formulario demasiado grande'},413,cors);
   const b=JSON.parse(raw);if(b.website)return respond({ok:true},200,cors);
   const phone=normalizePhone(b.phone),name=String(b.fullName||'').trim().replace(/\s+/g,' '),password=b.password;
   if(!phone||name.length<2||name.length>90||!securePassword(password))return respond({error:'Introduce tu nombre, el teléfono con prefijo internacional y una contraseña de 10 caracteres con letras y números.'},400,cors);
   const ip=String(req.headers.get('cf-connecting-ip')||req.headers.get('x-forwarded-for')?.split(',')[0]||'').trim();
   const sha=async(value:string)=>{const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value));return Array.from(new Uint8Array(digest)).map(c=>c.toString(16).padStart(2,'0')).join('')};
   const buckets=['phone:'+await sha('rs11:phone:'+phone)];
   if(ip&&ip!=='unknown')buckets.push('ip:'+await sha('rs11:ip:'+ip));
   const allowed=await Promise.all(buckets.map(p_bucket=>service<boolean>('/rest/v1/rpc/rs10_check_signup_rate','POST',{p_bucket})));
   if(allowed.some(result=>!result))return respond({error:'Hay demasiadas solicitudes desde esta red o para este número. Intenta más tarde o contacta soporte.'},429,cors);
   const email=phoneAlias(phone);
   const createdResponse=await fetch(SB+'/auth/v1/admin/users',{method:'POST',headers:reqHeaders(SECRET),body:JSON.stringify({email,password,email_confirm:true,user_metadata:{signup_source:'phone_password',phone_verification:'unverified'}}),signal:AbortSignal.timeout(10000)});
   const created=await createdResponse.json().catch(()=>({}));
   if(!createdResponse.ok)return respond({error:createdResponse.status===422||createdResponse.status===409?'Ese teléfono ya está registrado':'No se pudo registrar'},createdResponse.status===422||createdResponse.status===409?409:503,cors);
   const uid=created?.user?.id||created?.id;
   if(!/^[a-f0-9-]{36}$/i.test(String(uid)))return respond({error:'No se pudo completar el registro'},503,cors);
   try{await service('/rest/v1/rs5_profiles?on_conflict=user_id','POST',{user_id:uid,full_name:name,phone,updated_at:new Date().toISOString()})}
   catch(e){await service('/auth/v1/admin/users/'+encodeURIComponent(uid),'DELETE').catch(()=>{});console.error('registration profile failed',String(e));return respond({error:'No se pudo guardar el perfil'},503,cors)}
   return respond({ok:true,phone,phoneVerified:false,message:'Cuenta creada; número pendiente de confirmación manual.'},201,cors);
  }
  if(req.method==='GET'&&action==='/profile'){
   const user=await userFromRequest(req);if(!user)return respond({error:'Inicia sesión'},401,cors);
   const [p,w,m]=await Promise.all([
    service<any[]>('/rest/v1/rs5_profiles?select=full_name,phone,avatar_path&user_id=eq.'+encodeURIComponent(user.id)),
    service<any[]>('/rest/v1/rs5_wallets?select=balance_usdt&user_id=eq.'+encodeURIComponent(user.id)),
    service<any[]>('/rest/v1/rs5_reseller_memberships?select=expires_at&user_id=eq.'+encodeURIComponent(user.id))]);
   const active=!!m[0]&&Date.parse(m[0].expires_at)>Date.now();return respond({profile:p[0]?{fullName:p[0].full_name,phone:p[0].phone,avatarUrl:await avatarUrl(p[0].avatar_path)}:null,resellerActive:active,expiresAt:active?m[0].expires_at:null,walletUsdt:active?(w[0]?Number(w[0].balance_usdt):0):null},200,cors);
  }
  if(req.method==='POST'&&action==='/profile/avatar'){
   const user=await userFromRequest(req);if(!user)return respond({error:'Inicia sesión para cambiar tu foto.'},401,cors);
   const type=req.headers.get('content-type')||'';
   if(!['image/jpeg','image/png','image/webp'].includes(type))return respond({error:'Usa una imagen JPG, PNG o WebP.'},415,cors);
   const bytes=await req.arrayBuffer();if(!bytes.byteLength||bytes.byteLength>1572864)return respond({error:'La foto debe pesar menos de 1,5 MB.'},413,cors);
   const sig=new Uint8Array(bytes.slice(0,12)),head=String.fromCharCode(...sig);
   const valid=type==='image/jpeg'?sig[0]===255&&sig[1]===216:type==='image/png'?head.startsWith('\x89PNG'):head.startsWith('RIFF')&&head.slice(8,12)==='WEBP';
   if(!valid)return respond({error:'El archivo no es una imagen válida.'},415,cors);
   const previous=await service<any[]>('/rest/v1/rs5_profiles?select=avatar_path&user_id=eq.'+encodeURIComponent(user.id)+'&limit=1');
   if(!previous.length)return respond({error:'No se encontró tu perfil.'},404,cors);
   const path=user.id+'/'+crypto.randomUUID()+'.'+(type==='image/jpeg'?'jpg':type==='image/png'?'png':'webp');
   const uploaded=await fetch(SB+'/storage/v1/object/rs36-avatars/'+path,{method:'POST',headers:{apikey:SECRET,authorization:'Bearer '+SECRET,'content-type':type,'x-upsert':'false'},body:bytes,signal:AbortSignal.timeout(15000)});
   if(!uploaded.ok)return respond({error:'No se pudo subir la foto.'},503,cors);
   await service('/rest/v1/rs5_profiles?user_id=eq.'+encodeURIComponent(user.id),'PATCH',{avatar_path:path,updated_at:new Date().toISOString()});
   const old=String(previous[0].avatar_path||'');
   if(old.startsWith(user.id+'/'))void fetch(SB+'/storage/v1/object/rs36-avatars',{method:'DELETE',headers:reqHeaders(SECRET),body:JSON.stringify({prefixes:[old]})}).catch(()=>{});
   return respond({ok:true,avatarUrl:await avatarUrl(path)},201,cors);
  }
  if(req.method==='GET'&&action==='/reseller/storefront'){
   const user=await userFromRequest(req);if(!user)return respond({error:'Inicia sesión'},401,cors);
   const memberships=await service<any[]>('/rest/v1/rs5_reseller_memberships?select=expires_at&user_id=eq.'+encodeURIComponent(user.id)+'&limit=1');
   if(!memberships[0]||Date.parse(memberships[0].expires_at)<=Date.now())return respond({error:'Solo para revendedores con un plan activo'},403,cors);
   const data=await storefront();
   const offers=data.offers.map((offer:any)=>({id:offer.id,gameId:offer.gameId,name:offer.name,inStock:offer.inStock,visible:offer.visible,featured:offer.featured,sortOrder:offer.sortOrder,resellerUsdt:offer.resellerUsdt}));
   return respond({live:data.live,games:data.games,offers},200,cors);
  }
  async function dlsQuotes(){
   const g=(await service<any[]>('/rest/v1/rs5_games?select=id,active,margin_percent&id=eq.dreamleaguesoccer&limit=1'))[0];
   if(!g?.active)return {offers:[],cashUsdCupRate:0};
   const cfg=(await service<any[]>('/rest/v1/rs5_settings?select=buy_sm_per_usdt,cup_per_sm,card_fee_pct,cash_usd_cup_rate&id=eq.1'))[0];
   const rate=Number(cfg?.buy_sm_per_usdt),cupRate=Number(cfg?.cup_per_sm),fee=Number(cfg?.card_fee_pct),cashUsdCupRate=Number(cfg?.cash_usd_cup_rate||0);
   if(!(rate>0&&cupRate>0&&fee>=0&&fee<=100))throw Error('Tasas no configuradas');
   const rows=await service<any[]>('/rest/v1/rs5_offers?select=id,name,display_name,provider_price_usdt,gain_sm,margin_percent&game_id=eq.dreamleaguesoccer&active=eq.false&provider_product_key=is.null&order=provider_price_usdt.asc&limit=100');
   const offers=rows.filter(o=>Number(o.provider_price_usdt)>0).map(o=>{
    const cost=roundProviderCents(Number(o.provider_price_usdt)),margin=Math.min(300,Math.max(0,Number(o.margin_percent??g.margin_percent??0)));
    const usdt=margin>0?Math.floor((cost*(1+margin/100)+1e-9)*100)/100:roundProviderCents(Math.ceil(cost*rate+Number(o.gain_sm||0))/rate);
    const sm=margin>0?Math.ceil(usdt*rate):Math.ceil(cost*rate+Number(o.gain_sm||0)),cup=Math.ceil(sm*cupRate),card=Math.ceil(cup*(1+fee/100));
    return {id:o.id,name:o.display_name||o.name,sm,cup,card,usdt};
   });
   return {offers,cashUsdCupRate};
  }
  if(req.method==='GET'&&action==='/dls/requests/catalog')return respond(await dlsQuotes(),200,cors);
  if(req.method==='POST'&&action==='/dls/requests'){
   const user=await userFromRequest(req);if(!user)return respond({error:'Inicia sesión'},401,cors);
   const b=await req.json(),offerId=String(b.offerId||''),method=String(b.method||''),link=String(b.googleLink||'').trim(),phone=String(b.contactPhone||'').trim();
   if(!coUuid(offerId)||!['sm','cup','mitransfer'].includes(method)||!/^https:\/\/play[.]app[.]goo[.]gl\/[A-Za-z0-9_-]{8,128}$/.test(link)||!/^\\+?[0-9]{8,15}$/.test(phone))return respond({error:'Comprueba el enlace de Google Play, la oferta, el teléfono y el método de pago.'},400,cors);
   const offer=(await dlsQuotes()).offers.find((o:any)=>o.id===offerId);
   if(!offer)return respond({error:'Oferta DLS no disponible'},409,cors);
   const amount=method==='sm'?offer.sm:method==='cup'?offer.card:offer.cup,currency=method==='sm'?'SM':'CUP';
   if(!(Number(amount)>0))return respond({error:'Precio no disponible'},409,cors);
   const avail=await service<any>('/rest/v1/rpc/rs18_store_availability','POST',{});if(avail?.open!==true)return respond({error:'La tienda está cerrada temporalmente.'},409,cors);
   const duplicate=await service<any[]>('/rest/v1/rs22_dls_requests?select=id&google_link=eq.'+encodeURIComponent(link)+'&limit=1');
   if(duplicate.length)return respond({error:'Este enlace ya está registrado. Consulta Mis pedidos.'},409,cors);
   const id=crypto.randomUUID();await service('/rest/v1/rs22_dls_requests','POST',{id,user_id:user.id,customer_is_guest:user.is_anonymous===true,offer_id:offerId,offer_name:offer.name,method,amount,currency,status:'pending',contact_phone:phone,google_link:link,google_link_updated_at:new Date().toISOString()});
   return respond({id,status:'pending',amount,currency},201,cors);
  }
  if(req.method==='POST'&&action==='/dls/link'){
   const user=await userFromRequest(req);if(!user)return respond({error:'Inicia sesión'},401,cors);
   const b=await req.json(),id=String(b.id||''),link=String(b.googleLink||'').trim();
   if(!coUuid(id)||!/^https:\/\/play[.]app[.]goo[.]gl\/[A-Za-z0-9_-]{8,128}$/.test(link))return respond({error:'Enlace inválido'},400,cors);
   const current=(await service<any[]>('/rest/v1/rs22_dls_requests?select=id,status,google_link&user_id=eq.'+user.id+'&id=eq.'+id+'&limit=1'))[0];
   if(!current||!['pending','accepted'].includes(current.status)||!current.google_link)return respond({error:'Pedido no disponible'},409,cors);
   await service('/rest/v1/rs22_dls_requests?user_id=eq.'+user.id+'&id=eq.'+id,'PATCH',{google_link:link,google_link_updated_at:new Date().toISOString(),google_link_reviewed_at:null,status:'pending',updated_at:new Date().toISOString()});
   return respond({ok:true,status:'pending'},200,cors);
  }
  if(req.method==='POST'&&action==='/dls/payment-source'){
   const user=await userFromRequest(req);if(!user)return respond({error:'Inicia sesión'},401,cors);
   const b=await req.json(),id=String(b.id||''),value=String(b.value||'').trim().toUpperCase();
   if(!coUuid(id))return respond({error:'Pedido inválido'},400,cors);
   const o=(await service<any[]>('/rest/v1/rs22_dls_requests?select=id,method,status,payment_status,google_link&user_id=eq.'+user.id+'&id=eq.'+id+'&limit=1'))[0];
   if(!o||!o.google_link||o.status!=='accepted'||o.payment_status!=='unpaid')return respond({error:'Espera la autorización del administrador.'},409,cors);
   if(o.method==='sm'?!/^[56][0-9]{7}$/.test(value):!/^[A-Z0-9]{6,40}$/.test(value))return respond({error:o.method==='sm'?'El número de origen debe tener ocho dígitos y comenzar por 5 o 6.':'Número de transacción inválido.'},400,cors);
   const cfg=(await service<any[]>('/rest/v1/rs5_settings?select=mobile_phone&id=eq.1'))[0];
   if(o.method==='sm'&&value===String(cfg?.mobile_phone||'').replace(/\\D/g,'').slice(-8))return respond({error:'El número de origen no puede ser el receptor.'},400,cors);
   await service('/rest/v1/rs22_dls_requests?user_id=eq.'+user.id+'&id=eq.'+id,'PATCH',o.method==='sm'?{source_phone:value,updated_at:new Date().toISOString()}:{payment_reference:value,updated_at:new Date().toISOString()});
   const state=await service<any>('/rest/v1/rpc/rs24_reconcile_dls','POST',{p_id:id});
   return respond({ok:true,paymentStatus:state?.status==='paid'?'paid':'unpaid'},200,cors);
  }
  if(req.method==='GET'&&action==='/dls/payment'){
   const user=await userFromRequest(req);if(!user)return respond({error:'Inicia sesión'},401,cors);
   const id=String(url.searchParams.get('id')||'');if(!coUuid(id))return respond({error:'Solicitud inválida'},400,cors);
   const o=(await service<any[]>('/rest/v1/rs22_dls_requests?select=id,method,amount,currency,status,contact_phone,google_link,google_link_updated_at,google_link_reviewed_at,created_at,payment_status,source_phone,payment_reference&user_id=eq.'+encodeURIComponent(user.id)+'&id=eq.'+id+'&limit=1'))[0];
   if(!o||!o.contact_phone||(o.google_link?o.status!=='accepted':!['pending','accepted'].includes(o.status)))return respond({error:'Solicitud pendiente de revisión. Todavía no envíes dinero.'},409,cors);
   if(o.google_link&&o.payment_status!=='paid'&&Date.now()-Date.parse(o.google_link_updated_at)>24*60*60*1000)return respond({error:'El enlace caducó. Reemplázalo en Mis pedidos antes de transferir.'},409,cors);
   const avail=await service<any>('/rest/v1/rpc/rs18_store_availability','POST',{});if(avail?.open!==true&&o.payment_status!=='paid')return respond({error:'Tienda cerrada. No transfieras hasta que esté disponible.'},409,cors);
   const cfg=(await service<any[]>('/rest/v1/rs5_settings?select=accept_orders,mobile_enabled,mobile_phone,wallet_enabled,wallet_phone,card_enabled,card_number,confirm_phone,store_usdt_wallet_enabled,store_usdt_wallet_address&id=eq.1'))[0];
   const m=o.method;let recipient='',confirmation='';
   if(cfg?.accept_orders){if(m==='sm'&&cfg.mobile_enabled)recipient=cfg.mobile_phone||'';if(m==='mitransfer'&&cfg.wallet_enabled)recipient=cfg.wallet_phone||'';if(m==='cup'&&cfg.card_enabled&&cfg.confirm_phone){recipient=cfg.card_number||'';confirmation=cfg.confirm_phone;}if(m==='usdt'&&cfg.store_usdt_wallet_enabled&&/^0x[0-9a-f]{40}$/i.test(cfg.store_usdt_wallet_address||''))recipient=cfg.store_usdt_wallet_address;}
   if(!recipient&&o.payment_status!=='paid')return respond({error:'Método no disponible para esta recarga manual. No transfieras.'},409,cors);
   return respond({amount:o.amount,currency:o.currency,method:m,recipient,confirmation,paymentStatus:o.payment_status,sourcePhone:o.source_phone||'',paymentReference:o.payment_reference||'',expiresAt:o.google_link?new Date(Math.max(Date.parse(o.created_at),Date.parse(o.google_link_reviewed_at))+30*60*1000).toISOString():null},200,cors);
  }
  if(req.method==='GET'&&action==='/orders/clock'){
   const user=await userFromRequest(req);if(!user)return respond({error:'Inicia sesión'},401,cors);
   const code=String(url.searchParams.get('code')||'').trim();
   if(!/^RS-[A-Z0-9-]{4,36}$/.test(code))return respond({error:'Pedido inválido'},400,cors);
   const order=(await service<any[]>('/rest/v1/rs5_orders?select=code,expires_at,status,payment_status,payment_tx_hash&user_id=eq.'+encodeURIComponent(user.id)+'&code=eq.'+encodeURIComponent(code)+'&limit=1'))[0];
   if(!order)return respond({error:'Pedido no encontrado'},404,cors);
   return respond({code:order.code,expiresAt:order.expires_at,serverNow:new Date().toISOString(),status:order.status,paymentStatus:order.payment_status,hashRegistered:!!order.payment_tx_hash},200,cors);
  }
  if(req.method==='POST'&&action==='/orders/cancel'){
   const user=await userFromRequest(req);if(!user)return respond({error:'Inicia sesión'},401,cors);
   const b=await req.json();const code=String(b.code||'');if(!/^RS-[A-Z0-9-]{4,36}$/.test(code)||b.confirmNoPayment!==true)return respond({error:'Confirma que no realizaste el pago'},400,cors);
   const result=await service<any>('/rest/v1/rpc/rs_cancel_unpaid_reservation','POST',{p_user:user.id,p_code:code});return respond(result,result.ok?200:409,cors);
  }
  if(req.method==='GET'&&action==='/orders'){
   const user=await userFromRequest(req);if(!user)return respond({error:'Inicia sesión'},401,cors);
   await service('/rest/v1/rs5_orders?user_id=eq.'+encodeURIComponent(user.id)+'&status=eq.uploading&method=in.(mobile,card,wallet)&payment_status=eq.unpaid&receipt_path=is.null&payment_reference=is.null&source_phone=is.null&expires_at=lte.'+encodeURIComponent(new Date().toISOString()),'PATCH',{status:'failed',admin_note:'Reserva vencida sin confirmación de envío. Si ya pagó, contactar soporte.',updated_at:new Date().toISOString()});
   const rows=await service<any[]>('/rest/v1/rs5_orders?select=id,code,game_id,client_request_id,coupon_code,game_name,offer_name,player_id,zone_id,target_payload,method,source_phone,payment_reference,payment_tx_hash,refund_reference,amount,currency,status,payment_status,payment_confirmed_at,admin_note,created_at,updated_at,expires_at,receipt_path,offer_id&user_id=eq.'+encodeURIComponent(user.id)+'&order=created_at.desc&limit=100');
   const pinIds=new Set((await service<any[]>('/rest/v1/rs5_offers?select=id&delivery_kind=eq.pin&limit=2000')).map(x=>x.id));
   const dlsRequests=await service<any[]>('/rest/v1/rs22_dls_requests?select=id,offer_name,method,amount,currency,status,created_at,updated_at,payment_status,payment_confirmed_at,source_phone,payment_reference,google_link_updated_at&user_id=eq.'+encodeURIComponent(user.id)+'&order=created_at.desc&limit=100');
   const assignedRows=await service<any[]>('/rest/v1/rs40_payment_assignments?select=order_id,recipient_snapshot&customer_user_id=eq.'+encodeURIComponent(user.id)+'&order=created_at.desc&limit=100');
   const assignedById=new Map(assignedRows.map(x=>[x.order_id,x.recipient_snapshot]));
   // Internal notes can contain supplier names, IDs or URLs. Keep them in administration only.
   return respond({dlsRequests,orders:rows.map(o=>({gameId:o.game_id,offerId:o.offer_id,requestId:o.client_request_id,couponCode:o.coupon_code||null,kind:pinIds.has(o.offer_id)?'pin':'topup',id:o.id,code:o.code,paymentRecipient:assignedById.get(o.id)||null,game:o.game_name,offer:o.offer_name,playerId:o.player_id,zoneId:o.zone_id||'',targetPayload:o.target_payload||{},method:o.method,sourcePhone:o.source_phone||'',paymentReference:o.payment_reference||'',paymentTxHash:o.payment_tx_hash||'',refundReference:o.refund_reference||'',amount:Number(o.amount),currency:o.currency,status:o.status,paymentStatus:o.payment_status||'unpaid',paymentConfirmedAt:o.payment_confirmed_at||null,deliverySeconds:o.status==='completed'&&o.created_at&&o.updated_at?Math.max(0,Math.round((Date.parse(o.updated_at)-Date.parse(o.created_at))/1000)):null,note:'',created:o.created_at,expiresAt:o.expires_at,receiptAvailable:!!o.receipt_path})),serverNow:new Date().toISOString()},200,cors);
  }

  if(req.method==='GET'&&action==='/changes'){
   const cutoff=encodeURIComponent(new Date(Date.now()-24*60*60*1000).toISOString());
   const events=await service<any[]>('/rest/v1/rs_public_events?select=id,kind,title,detail,created_at&created_at=gte.'+cutoff+'&order=id.desc&limit=40');
   return respond({events:events.map(x=>({id:Number(x.id),kind:String(x.kind),title:String(x.title).slice(0,140),detail:String(x.detail).slice(0,250),createdAt:x.created_at}))},200,cors);
  }
  if(req.method==='POST'&&action==='/player/validate'){
   const user=await userFromRequest(req);if(!user)return respond({error:'Inicia sesión para verificar el ID del juego'},401,cors);
   const raw=await req.text();if(raw.length>5000)return respond({error:'Datos demasiado largos'},413,cors);
   const b=JSON.parse(raw||'{}'),offerId=String(b.offerId||''),supplied=b.targetPayload;
   if(!coUuid(offerId)||!supplied||typeof supplied!=='object'||Array.isArray(supplied))return respond({error:'Producto o datos del jugador inválidos'},400,cors);
   const offers=await service<any[]>('/rest/v1/rs5_offers?select=game_id,provider_product_key,provider_target_schema,active,provider_in_stock&id=eq.'+encodeURIComponent(offerId)+'&active=eq.true&limit=1');
   if(!offers.length||!offers[0].provider_in_stock)return respond({error:'La oferta no está disponible'},409,cors);
   const productId=String(offers[0].provider_product_key||'');if(!coUuid(productId))return respond({error:'No se puede verificar esta oferta.'},409,cors);
   const product=(await centralOneCatalog()).find(x=>x.productId===productId);
   if(!product||!product.inStock)return respond({error:'No se pudo comprobar la disponibilidad de este juego'},409,cors);
   const schema=Array.isArray(product.targetSchema)?product.targetSchema:[];
   if(offers[0].game_id==='roblox-usuario')return respond({status:'unverified',success:true,message:'El username de Roblox se envía directamente al proveedor sin validación de cuenta.'},200,cors);
   const payload:Record<string,string>={};
   if(!schema.length)return respond({status:'unverified',success:true,message:'Este producto no ofrece validación automática del ID.'},200,cors);
   for(const field of schema){
    const value=String(supplied[field.key]||'').trim();
    if(!value||value.length>80)return respond({error:'Completa el dato: '+String(field.label||field.key).slice(0,70)},400,cors);
    if(field.type==='select'&&Array.isArray(field.options)&&field.options.length&&!field.options.some((v:any)=>v.value===value))return respond({error:'Opción de cuenta inválida'},400,cors);
    payload[field.key]=value;
   }
   const key=await centralOneKey();if(!key)return respond({error:'El servicio de verificación de jugadores no está disponible'},503,cors);
   const result=await centralOneOrderRequest('/player/validate',key,{method:'POST',body:{product_id:productId,target_payload:payload}});
   const status=String(result.status||'unverified');
   if(!['valid','invalid','unverified'].includes(status))return respond({error:'No se pudo confirmar el ID de este jugador'},502,cors);
   return respond({success:result.success===true,status,playerName:status==='valid'?String(result.player?.name||'').slice(0,65):''},200,cors);
  }


  if(action==='/crypto/webhook/nowpayments'&&req.method==='POST'){
   const keys=await nowpaymentsCredentials();
   if(!keys)return respond({error:'Webhook no configurado'},503,cors);
   const raw=await req.text(),signature=String(req.headers.get('x-nowpayments-sig')||'');
   if(!(await verifyNowpaymentsSignature(raw,signature,keys.ipnSecret)))return respond({error:'Firma del proveedor inválida'},401,cors);
   let event:any;try{event=JSON.parse(raw)}catch{return respond({error:'Notificación inválida'},400,cors)}
   const paymentId=String(event.payment_id||''),providerOrder=String(event.order_id||''),currency=String(event.pay_currency||'').toLowerCase(),status=String(event.payment_status||'').toLowerCase();
   if(!/^[0-9]{1,30}$/.test(paymentId)||!/^RS10_[0-9a-f-]{36}$/i.test(providerOrder)||currency!=='usdtbsc')return respond({error:'Datos de pago inválidos'},400,cors);
   const existing=(await service<any[]>('/rest/v1/rs10_crypto_payments?select=id,order_id,user_id,provider_payment_id,gateway_order_id,price_usdt,quoted_pay_amount,state&provider_payment_id=eq.'+encodeURIComponent(paymentId)+'&limit=1'))[0];
   if(!existing||existing.gateway_order_id!==providerOrder)return respond({error:'Pago no identificado'},404,cors);
   const validStatuses=['waiting','confirming','confirmed','finished','failed','expired','partially_paid','refunded'];
   if(!validStatuses.includes(status))return respond({ok:true,ignored:true},200,cors);
   if(existing.state==='finished')return respond({ok:true,alreadyProcessed:true},200,cors);
   const expected=Number(existing.price_usdt),reported=Number(event.price_amount),expectedToken=Number(existing.quoted_pay_amount),received=Number(event.actually_paid||0);
   if(!Number.isFinite(reported)||Math.abs(reported-expected)>0.010001)return respond({error:'Precio de factura incorrecto'},409,cors);
   const receivedEnough=Number.isFinite(received)&&received>0&&(!Number.isFinite(expectedToken)||expectedToken===0||received+0.00000001>=expectedToken);
   const next=status==='finished'&&!receivedEnough?'needs_review':status;
   await service('/rest/v1/rs10_crypto_payments?id=eq.'+encodeURIComponent(existing.id),'PATCH',{state:next,paid_amount:Math.max(0,received),tx_hash:String(event.payin_hash||event.txid||'').slice(0,140)||null,updated_at:new Date().toISOString()});
   if(next==='finished'){
    await service('/rest/v1/rs5_orders?id=eq.'+encodeURIComponent(existing.order_id)+'&method=eq.usdt_bep20&payment_status=eq.unpaid','PATCH',{payment_status:'paid',payment_confirmed_at:new Date().toISOString(),status:'pending',updated_at:new Date().toISOString()});
   }else if(['failed','expired'].includes(next)){
    await service('/rest/v1/rs5_orders?id=eq.'+encodeURIComponent(existing.order_id)+'&method=eq.usdt_bep20&payment_status=eq.unpaid','PATCH',{payment_status:next,status:'failed',updated_at:new Date().toISOString()});
   }
   return respond({ok:true},200,cors);
  }
  if(action==='/crypto/status'&&req.method==='GET'){
   const cfg=(await service<any[]>('/rest/v1/rs5_settings?select=crypto_bep20_enabled&id=eq.1'))[0];
   const keys=cfg?.crypto_bep20_enabled?await nowpaymentsCredentials():null;
   return respond({currency:'USDT',network:'BEP-20',gateway:'nowpayments',enabled:cfg?.crypto_bep20_enabled===true&&!!keys},200,cors);
  }
  if(action==='/crypto/create'&&req.method==='POST'){
   const user=await userFromRequest(req);if(!user)return respond({error:'Inicia sesión para crear una factura de USDT'},401,cors);
   const raw=await req.text();if(raw.length>6500)return respond({error:'Solicitud demasiado larga'},413,cors);
   const b=JSON.parse(raw||'{}'),gameId=String(b.gameId||''),offerId=String(b.offerId||''),requestId=String(b.clientRequestId||''),playerId=String(b.playerId||'').trim();
   if(!/^[a-z0-9-]{2,60}$/.test(gameId)||!coUuid(offerId)||!coUuid(requestId)||playerId.length<3||playerId.length>80)return respond({error:'Datos del pedido inválidos'},400,cors);
   const old=(await service<any[]>('/rest/v1/rs5_orders?select=id,code,game_id,offer_id,method,amount,status&client_request_id=eq.'+encodeURIComponent(requestId)+'&user_id=eq.'+encodeURIComponent(user.id)+'&limit=1'))[0];
   if(old){
    if(old.method!=='usdt_bep20'||old.offer_id!==offerId||old.game_id!==gameId)return respond({error:'Este identificador ya corresponde a otro pedido'},409,cors);
    const invoice=(await service<any[]>('/rest/v1/rs10_crypto_payments?select=provider_payment_id,pay_address,quoted_pay_amount,price_usdt,state,expires_at&order_id=eq.'+encodeURIComponent(old.id)+'&limit=1'))[0];
    if(!invoice||!invoice.provider_payment_id)return respond({error:'Factura en preparación. No repitas el pago; consulta el panel de pedidos.'},409,cors);
    return respond({ok:true,duplicate:true,order:{id:old.id,code:old.code},invoice:{address:invoice.pay_address,amount:invoice.quoted_pay_amount,network:'BEP-20',status:invoice.state,expiresAt:invoice.expires_at}},200,cors);
   }
   const availability=await service<any>('/rest/v1/rpc/rs18_store_availability','POST',{});if(availability?.open!==true)return respond({error:'Tienda cerrada. No transfieras dinero.'},409,cors);
   const cfg=(await service<any[]>('/rest/v1/rs5_settings?select=buy_sm_per_usdt,crypto_bep20_enabled,crypto_gateway,max_supplier_order_usdt&id=eq.1'))[0];
   if(!cfg?.crypto_bep20_enabled||cfg.crypto_gateway!=='nowpayments')return respond({error:'El pago USDT BEP-20 todavía no está activado. No envíes dinero.'},409,cors);
   const keys=await nowpaymentsCredentials();if(!keys)return respond({error:'Faltan las credenciales de la pasarela de pago'},409,cors);
   const offer=(await service<any[]>('/rest/v1/rs5_offers?select=id,game_id,name,display_name,provider_name,provider_product_key,delivery_kind,provider_price_usdt,gain_sm,active,provider_in_stock&game_id=eq.'+encodeURIComponent(gameId)+'&id=eq.'+encodeURIComponent(offerId)+'&limit=1'))[0];
   const game=(await service<any[]>('/rest/v1/rs5_games?select=id,name,active,margin_percent&id=eq.'+encodeURIComponent(gameId)+'&limit=1'))[0];
   if(!game?.active||!offer?.active||!offer.provider_in_stock||offer.provider_name!=='centralone'||!coUuid(offer.provider_product_key))return respond({error:'Esta recarga no está disponible'},409,cors);
   const supplier=(await centralOneCatalog()).find(p=>p.productId===offer.provider_product_key);
   if(!supplier?.inStock)return respond({error:'Esta recarga está agotada en el proveedor'},409,cors);
   if(roundProviderCents(supplier.resellerPrice)>roundProviderCents(Number(offer.provider_price_usdt)))return respond({error:'El precio cambió. Regresa a la oferta y revisa el importe.'},409,cors);
   if(offer.delivery_kind!=='pin'&&roundProviderCents(supplier.resellerPrice)>Number(cfg.max_supplier_order_usdt||0))return respond({error:'Esta recarga supera el límite de compra del proveedor. Elige otra oferta antes de pagar.'},409,cors);
   const rate=Number(cfg.buy_sm_per_usdt);if(!Number.isFinite(rate)||rate<=0)return respond({error:'La tasa USDT no está configurada'},503,cors);
   const sm=Math.ceil(roundProviderCents(Number(offer.provider_price_usdt))*rate+Number(offer.gain_sm||0));
   const amount=roundProviderCents(sm/rate);
   if(!Number.isFinite(amount)||amount<=0||amount>1000)return respond({error:'Importe USDT no válido'},400,cors);
   if(Number(b.quotedAmount)!==amount)return respond({error:'El precio cambió. Regresa a la oferta y revisa el importe.'},409,cors);
   const target=b.targetPayload&&typeof b.targetPayload==='object'&&!Array.isArray(b.targetPayload)?b.targetPayload:{};
   if(Object.keys(target).length>15||JSON.stringify(target).length>3000)return respond({error:'Datos del jugador demasiado largos'},413,cors);
   const recent=await service<any[]>('/rest/v1/rs5_orders?select=id&user_id=eq.'+encodeURIComponent(user.id)+'&created_at=gte.'+encodeURIComponent(new Date(Date.now()-3600000).toISOString())+'&limit=11');
   if(recent.length>=10)return respond({error:'Demasiados intentos de pago recientes'},429,cors);
   const min=await nowpaymentsCall('/min-amount?currency_from=usd&currency_to=usdtbsc&fiat_equivalent=usd',keys.apiKey);
   if(!Number.isFinite(Number(min.min_amount))||amount+0.000001<Number(min.min_amount))return respond({error:'El pago mínimo actual de la pasarela es '+String(min.min_amount||'no disponible')+' USD. Este producto cuesta '+amount+' USDT; escoge otro método de pago.'},409,cors);
   const orderId=crypto.randomUUID(),code='RS-'+crypto.randomUUID().replaceAll('-','').slice(0,12).toUpperCase(),gatewayOrderId='RS10_'+requestId;
   const order={id:orderId,code,user_id:user.id,customer_is_guest:user.is_anonymous===true,client_request_id:requestId,game_id:gameId,offer_id:offerId,game_name:game.name,offer_name:offer.display_name||offer.name,player_id:playerId,zone_id:String(b.zoneId||'').slice(0,30)||null,target_payload:target,method:'usdt_bep20',amount,currency:'USDT',status:'uploading',payment_status:'unpaid'};
   const saved=await fetch(SB+'/rest/v1/rs5_orders',{method:'POST',headers:{...reqHeaders(SECRET),Prefer:'return=representation'},body:JSON.stringify(order),signal:AbortSignal.timeout(10000)});
   if(!saved.ok)return respond({error:'No se pudo reservar el pedido. Comprueba Mis pedidos antes de reintentar.'},409,cors);
   await service('/rest/v1/rs10_crypto_payments','POST',{order_id:orderId,user_id:user.id,provider:'nowpayments',currency:'USDT',network:'bsc',price_usdt:amount,gateway_order_id:gatewayOrderId,state:'reserved'});
   let payment:any;
   try{
    payment=await nowpaymentsCall('/payment',keys.apiKey,{method:'POST',body:{price_amount:amount,price_currency:'usd',pay_currency:'usdtbsc',order_id:gatewayOrderId,order_description:'Refills Shop '+code,ipn_callback_url:'https://refills-shop-v10-activo.refills-shop-preview.workers.dev/api/crypto/webhook/nowpayments'}});
   }catch(error){
    await service('/rest/v1/rs10_crypto_payments?order_id=eq.'+orderId,'PATCH',{state:'needs_review'});
    return respond({error:'La pasarela no creó una factura confirmada: '+String(error).slice(0,130)+'. No envíes dinero. Si reintentas, consulta primero Mis pedidos.'},503,cors);
   }
   const paymentId=String(payment.payment_id||''),address=String(payment.pay_address||''),tokenAmount=Number(payment.pay_amount);
   if(!/^[0-9]{1,30}$/.test(paymentId)||!/^0x[0-9a-fA-F]{40}$/.test(address)||!Number.isFinite(tokenAmount)||tokenAmount<=0)return respond({error:'La pasarela no confirmó una dirección BEP-20 válida. No transfieras fondos.'},502,cors);
   await service('/rest/v1/rs10_crypto_payments?order_id=eq.'+orderId,'PATCH',{provider_payment_id:paymentId,pay_address:address,quoted_pay_amount:tokenAmount,state:'waiting',expires_at:payment.expiration_estimate_date||null,updated_at:new Date().toISOString()});
   return respond({ok:true,order:{id:orderId,code,status:'uploading'},invoice:{address,amount:tokenAmount,network:'BEP-20',status:'waiting',expiresAt:payment.expiration_estimate_date||null}},201,cors);
  }
  if(action==='/crypto/payment'&&req.method==='GET'){
   const user=await userFromRequest(req);if(!user)return respond({error:'Inicia sesión para consultar tu pago'},401,cors);
   const code=String(url.searchParams.get('code')||'');
   if(!/^RS-[A-Z0-9-]{4,36}$/.test(code))return respond({error:'Código inválido'},400,cors);
   const order=(await service<any[]>('/rest/v1/rs5_orders?select=id,code,user_id,status,payment_status&user_id=eq.'+encodeURIComponent(user.id)+'&code=eq.'+encodeURIComponent(code)+'&method=eq.usdt_bep20&limit=1'))[0];
   if(!order)return respond({error:'Pago no encontrado'},404,cors);
   const inv=(await service<any[]>('/rest/v1/rs10_crypto_payments?select=id,pay_address,quoted_pay_amount,price_usdt,state,expires_at,provider_payment_id,gateway_order_id,updated_at&order_id=eq.'+encodeURIComponent(order.id)+'&limit=1'))[0];
   if(inv?.provider_payment_id&&!['finished','failed','expired','refunded'].includes(inv.state)&&Date.now()-Date.parse(inv.updated_at||0)>15000){
    try{
     const creds=await nowpaymentsCredentials();
     if(creds){
      const current=await nowpaymentsCall('/payment/'+encodeURIComponent(inv.provider_payment_id),creds.apiKey);
      if(String(current.payment_id||'')===inv.provider_payment_id&&String(current.order_id||'')===inv.gateway_order_id&&String(current.pay_currency||'').toLowerCase()==='usdtbsc'&&Math.abs(Number(current.price_amount)-Number(inv.price_usdt))<=0.010001){
       const status=String(current.payment_status||'').toLowerCase();
       const received=Number(current.actually_paid||0);
       const valid=Number.isFinite(received)&&received>0&&received+0.00000001>=Number(inv.quoted_pay_amount||0);
       if(['waiting','confirming','confirmed','finished','failed','expired'].includes(status)){
        inv.state=status==='finished'&&!valid?'needs_review':status;
        await service('/rest/v1/rs10_crypto_payments?id=eq.'+encodeURIComponent(inv.id),'PATCH',{state:inv.state,paid_amount:Math.max(0,received),updated_at:new Date().toISOString()});
        if(inv.state==='finished'){
         await service('/rest/v1/rs5_orders?id=eq.'+encodeURIComponent(order.id)+'&payment_status=eq.unpaid','PATCH',{payment_status:'paid',payment_confirmed_at:new Date().toISOString(),status:'pending',updated_at:new Date().toISOString()});
         order.payment_status='paid';order.status='pending';
        }
       }
      }
     }
    }catch(e){console.warn('NOWPayments status check failed (safe fallback)',String(e).slice(0,130))}
   }
   return respond({order:{code:order.code,status:order.status,paymentStatus:order.payment_status},invoice:inv?{address:inv.pay_address,amount:inv.quoted_pay_amount,priceUsdt:inv.price_usdt,network:'BEP-20',status:inv.state,expiresAt:inv.expires_at}:null},200,cors);
  }

  if(action==='/usdt-wallet/verify'&&req.method==='POST'){
   const user=await userFromRequest(req);if(!user)return respond({error:'Inicia sesión para verificar tu pago USDT.'},401,cors);
   const raw=await req.text();if(raw.length>1200)return respond({error:'Solicitud demasiado larga'},413,cors);
   const body=JSON.parse(raw||'{}'),code=String(body.code||'').trim(),hash=String(body.txHash||'').trim().toLowerCase();
   if(!/^RS-[A-Z0-9-]{4,36}$/.test(code)||!isTxHash(hash))return respond({error:'Código de pedido o hash de transacción inválido.'},400,cors);
   const order=(await service<any[]>('/rest/v1/rs5_orders?select=id,code,user_id,amount,currency,method,status,payment_status,payment_tx_hash,created_at,expires_at&code=eq.'+encodeURIComponent(code)+'&user_id=eq.'+encodeURIComponent(user.id)+'&method=eq.usdt_wallet&limit=1'))[0];
   if(!order)return respond({error:'No se encontró un pedido USDT de tu cuenta.'},404,cors);
   if(order.payment_status==='paid')return respond({status:'confirmed',paymentStatus:'paid',message:'Este pago ya estaba confirmado.'},200,cors);
   if(order.status!=='pending'||order.currency!=='USDT')return respond({error:'Este pedido ya no acepta pagos.'},409,cors);
   if(order.expires_at&&Date.parse(order.expires_at)<=Date.now()&&!order.payment_tx_hash)return respond({error:'Terminó el plazo de 30 minutos para registrar el hash. Contacta soporte si ya transferiste.'},409,cors);
   if(order.payment_tx_hash&&String(order.payment_tx_hash).toLowerCase()!==hash)return respond({error:'Este pedido ya tiene otro hash registrado. Contacta soporte antes de enviar otro pago.'},409,cors);
   const cfg=(await service<any[]>('/rest/v1/rs5_settings?select=store_usdt_wallet_enabled,store_usdt_wallet_address&id=eq.1'))[0],address=String(cfg?.store_usdt_wallet_address||'');
   if(cfg?.store_usdt_wallet_enabled!==true||!/^0x[0-9a-f]{40}$/i.test(address))return respond({error:'La wallet USDT de la tienda no está habilitada. No envíes fondos.'},409,cors);
   const usedOrders=await service<any[]>('/rest/v1/rs5_orders?select=id&payment_tx_hash=eq.'+encodeURIComponent(hash)+'&id=neq.'+encodeURIComponent(order.id)+'&limit=1');
   if(usedOrders.length)return respond({error:'Este hash ya fue utilizado en otro pedido.'},409,cors);
   const usedDeposits=await service<any[]>('/rest/v1/rs11_wallet_deposits?select=id&tx_hash=eq.'+encodeURIComponent(hash)+'&limit=1').catch(()=>[]);
   if(usedDeposits.length)return respond({error:'Este hash ya fue utilizado para una recarga de wallet de revendedor.'},409,cors);
   const result=await verifyStoreUsdtTx(hash,order,address);
   if(result.status==='invalid')return respond({status:'invalid',paymentStatus:'unpaid',message:result.message},409,cors);
   if(result.status==='pending')return respond({status:'pending',paymentStatus:'unpaid',message:result.message},200,cors);
   if(result.status==='confirming'){
    await service('/rest/v1/rs5_orders?id=eq.'+encodeURIComponent(order.id),'PATCH',{payment_tx_hash:hash,payment_reference:hash,updated_at:new Date().toISOString()});
    return respond({status:'confirming',paymentStatus:'unpaid',confirmations:result.confirmations,message:result.message},200,cors);
   }
   const confirmedAt=new Date().toISOString();
   await service('/rest/v1/rs5_orders?id=eq.'+encodeURIComponent(order.id),'PATCH',{payment_tx_hash:hash,payment_reference:hash,payment_status:'paid',payment_confirmed_at:confirmedAt,status:'pending',updated_at:confirmedAt});
   return respond({status:'confirmed',paymentStatus:'paid',confirmations:result.confirmations,message:result.message},200,cors);
  }

  if((action==='/orders'||action==='/orders/start')&&req.method==='POST'){
   const prepareOnly=action==='/orders/start';
   const user=await userFromRequest(req);
   if(!user)return respond({error:'Inicia sesión antes de enviar un pedido'},401,cors);
   const contentLength=Number(req.headers.get('content-length')||0);
   if(contentLength>7350000)return respond({error:'El comprobante supera el tamaño permitido'},413,cors);
   const raw=await req.text();if(raw.length>7350000)return respond({error:'El comprobante supera el tamaño permitido'},413,cors);
   const b=JSON.parse(raw||'{}'),gameId=String(b.gameId||''),offerId=String(b.offerId||''),requestId=String(b.clientRequestId||''),method=String(b.method||'');
   if(!/^[a-z0-9-]{2,60}$/.test(gameId)||!coUuid(offerId)||!coUuid(requestId)||!['mobile','wallet','card','usdt_wallet','cash_cup','cash_usd'].includes(method))return respond({error:'Datos de pedido inválidos'},400,cors);
   const localPayment=['mobile','wallet','card'].includes(method);
   const paymentLeaseToken=String(b.paymentLeaseToken||'');
   if(localPayment&&paymentLeaseToken&&!/^[a-f0-9]{64}$/.test(paymentLeaseToken))return respond({error:'Clave de reserva inválida.'},400,cors);
   let paymentLeaseHash=localPayment&&paymentLeaseToken?await sha256Hex(paymentLeaseToken):'';
   const previous=await service<any[]>('/rest/v1/rs5_orders?select=id,code,game_id,offer_id,method,player_id,status,amount,currency,expires_at,payment_status,coupon_code,original_amount,source_phone&user_id=eq.'+encodeURIComponent(user.id)+'&client_request_id=eq.'+encodeURIComponent(requestId)+'&limit=1');
   const priorOrder=previous[0]||null,cash=['cash_cup','cash_usd'].includes(method);
   let leasedRecipient:any=null;
   if(localPayment&&!paymentLeaseHash&&priorOrder){const stored=await service<any[]>('/rest/v1/rs40_payment_leases?select=token_hash&customer_user_id=eq.'+encodeURIComponent(user.id)+'&order_id=eq.'+encodeURIComponent(priorOrder.id)+'&payment_method=eq.'+encodeURIComponent(method)+'&limit=1');paymentLeaseHash=stored[0]?.token_hash||'';}
   if(localPayment&&!paymentLeaseHash)return respond({error:'Selecciona el método de pago para reservar tu destinatario.'},409,cors);
   if(localPayment){const leases=await service<any[]>('/rest/v1/rs40_payment_leases?select=recipient_snapshot,worker_user_id,expires_at,order_id&customer_user_id=eq.'+encodeURIComponent(user.id)+'&payment_method=eq.'+encodeURIComponent(method)+'&token_hash=eq.'+paymentLeaseHash+'&expires_at=gt.'+encodeURIComponent(new Date().toISOString())+'&limit=1');leasedRecipient=leases[0]?.recipient_snapshot||null;if(!leasedRecipient)return respond({error:'La reserva del destinatario venció. Vuelve a seleccionar el método de pago.'},409,cors);}
   if(cash&&priorOrder)return respond({ok:true,order:{id:priorOrder.id,code:priorOrder.code,status:priorOrder.status},amount:Number(priorOrder.amount),currency:priorOrder.currency,duplicate:true},200,cors);
   if(cash&&prepareOnly)return respond({error:'Registra el pedido en efectivo directamente.'},400,cors);
   if(!priorOrder){const availability=await service<any>('/rest/v1/rpc/rs18_store_availability','POST',{});if(availability?.open!==true)return respond({error:'Tienda cerrada temporalmente. Horario: 10 AM a 10 PM (Cuba). No transfieras dinero.'},409,cors);}
   if(prepareOnly&&!priorOrder){await service('/rest/v1/rs5_orders?user_id=eq.'+encodeURIComponent(user.id)+'&status=eq.uploading&method=in.(mobile,card,wallet)&payment_status=eq.unpaid&receipt_path=is.null&payment_reference=is.null&source_phone=is.null&expires_at=lte.'+encodeURIComponent(new Date().toISOString()),'PATCH',{status:'failed',admin_note:'Reserva vencida sin confirmación de envío. Si ya pagó, contactar soporte.',updated_at:new Date().toISOString()});}
   if(priorOrder){
    if(priorOrder.game_id!==gameId||priorOrder.offer_id!==offerId||priorOrder.method!==method)return respond({error:'Esa referencia pertenece a otro pedido.'},409,cors);
    if(prepareOnly){if(!priorOrder.expires_at||Date.parse(priorOrder.expires_at)<=Date.now()||!['uploading','pending'].includes(priorOrder.status))return respond({error:'Reserva vencida. Inicia un nuevo pedido.'},409,cors);return respond({ok:true,order:{id:priorOrder.id,code:priorOrder.code,status:priorOrder.status},expiresAt:priorOrder.expires_at,serverNow:new Date().toISOString(),amount:Number(priorOrder.amount),currency:priorOrder.currency,couponCode:priorOrder.coupon_code||null,duplicate:true},200,cors);}
    if(!prepareOnly&&priorOrder.payment_status==='paid')return respond({ok:true,order:{id:priorOrder.id,code:priorOrder.code,status:priorOrder.status},message:'El pago ya fue confirmado. No vuelvas a transferir.'},200,cors);
    if(priorOrder.status!=='uploading'||!priorOrder.expires_at||Date.parse(priorOrder.expires_at)<=Date.now())return respond({error:'El pedido ya no acepta pagos. Si expiró inicia uno nuevo.'},409,cors);
   }
   const cfg=(await service<any[]>('/rest/v1/rs5_settings?select=cash_usd_cup_rate,buy_sm_per_usdt,cup_per_sm,card_fee_pct,mobile_phone,wallet_phone,card_number,confirm_phone,mobile_enabled,wallet_enabled,card_enabled,store_usdt_wallet_enabled,store_usdt_wallet_address,accept_orders,centralone_spending_enabled,max_supplier_order_usdt&id=eq.1'))[0];
   if(!cfg?.accept_orders)return respond({error:'La tienda aún no acepta solicitudes de pago. No transfieras dinero.'},409,cors);
   const orderLimit=await service<any[]>('/rest/v1/rs5_orders?select=id&user_id=eq.'+encodeURIComponent(user.id)+'&created_at=gte.'+encodeURIComponent(new Date(Date.now()-3600000).toISOString())+'&limit=11');
   if(orderLimit.length>=10)return respond({error:'Demasiadas solicitudes recientes. Inténtalo más tarde.'},429,cors);
   const offer=(await service<any[]>('/rest/v1/rs5_offers?select=id,game_id,name,display_name,provider_name,provider_product_key,provider_price_usdt,gain_sm,margin_percent,provider_target_schema,provider_in_stock,delivery_kind,active&id=eq.'+encodeURIComponent(offerId)+'&game_id=eq.'+encodeURIComponent(gameId)+'&limit=1'))[0];
   const game=(await service<any[]>('/rest/v1/rs5_games?select=id,name,active,margin_percent&id=eq.'+encodeURIComponent(gameId)+'&limit=1'))[0];
   if(!game?.active||!offer?.active||!offer.provider_in_stock||offer.provider_name!=='centralone'||!coUuid(offer.provider_product_key))return respond({error:'Este producto ya no está disponible para pedidos'},409,cors);
   const supplier=(await centralOneCatalog()).find(p=>p.productId===offer.provider_product_key);
   if(!supplier?.inStock)return respond({error:'Este producto está agotado en este momento'},409,cors);
   if(offer.delivery_kind!=='pin'&&roundProviderCents(supplier.resellerPrice)>Number(cfg.max_supplier_order_usdt||0))return respond({error:'Esta recarga supera el límite de compra del proveedor. Elige otra oferta de menor importe antes de pagar.'},409,cors);
   if(roundProviderCents(supplier.resellerPrice)>roundProviderCents(Number(offer.provider_price_usdt)))return respond({error:'El precio cambió. Vuelve a comprobar el importe antes de pagar.'},409,cors);
   const rate=Number(cfg.buy_sm_per_usdt),cupRate=Number(cfg.cup_per_sm),fee=Number(cfg.card_fee_pct);
   if(rate<=0||cupRate<=0||fee<0||fee>100)return respond({error:'Las tasas de pago no están correctamente configuradas'},503,cors);
   const cost=roundProviderCents(Number(offer.provider_price_usdt)),margin=Math.min(300,Math.max(0,Number(offer.margin_percent??game.margin_percent??0))),retailUsdt=margin>0?Math.floor((cost*(1+margin/100)+1e-9)*100)/100:roundProviderCents((Math.ceil(cost*rate+Number(offer.gain_sm||0)))/rate);
   const sm=margin>0?Math.ceil(retailUsdt*rate):Math.ceil(cost*rate+Number(offer.gain_sm||0));
   const cup=Math.ceil(sm*cupRate),card=Math.ceil(cup*(1+fee/100));
   const cashUsdRate=Number(cfg.cash_usd_cup_rate||0);
   if(method==='cash_usd'&&(!Number.isFinite(cashUsdRate)||cashUsdRate<=0))return respond({error:'La tasa del USD efectivo todavía no está configurada.'},409,cors);
   if(method==='cash_usd'&&Math.ceil(card*100/Math.round(cashUsdRate*100))<10)return respond({error:'El precio final en USD efectivo debe ser de al menos 10 USD.'},400,cors);
   const baseAmount=method==='cash_usd'?Math.ceil(card*100/Math.round(cashUsdRate*100)):method==='cash_cup'?Math.ceil(card/50)*50:method==='mobile'?sm:method==='usdt_wallet'?retailUsdt:method==='card'?card:cup,currency=method==='cash_usd'?'USD':method==='mobile'?'SM':method==='usdt_wallet'?'USDT':'CUP';
   const couponCode=priorOrder?String(priorOrder.coupon_code||''):String(b.couponCode||'').trim().toUpperCase();
   const originalAmount=priorOrder?Number(priorOrder.original_amount??priorOrder.amount):baseAmount;
   let amount=priorOrder?Number(priorOrder.amount):baseAmount;
   if(String(b.quotedCurrency||'')!==currency||Number(b.quotedAmount)!==(priorOrder?amount:baseAmount))return respond({error:'El precio cambió. Regresa a la oferta y comprueba el importe antes de pagar.'},409,cors);
   if(cash&&couponCode)return respond({error:'Los pedidos en efectivo no admiten cupones por ahora.'},400,cors);
   if(couponCode&&!priorOrder){
    if(!prepareOnly||!(/^[A-Z0-9_-]{4,40}$/.test(couponCode)))return respond({error:'Introduce el cupón antes de iniciar el pago.'},400,cors);
    const pct=Number(await service<number|null>('/rest/v1/rpc/rs_rewards_coupon_percent','POST',{p_code:couponCode,p_user:user.id}));
    if(!(pct>0&&pct<=20))return respond({error:'Cupón inválido, vencido o agotado.'},409,cors);
    amount=currency==='USDT'?Math.round(baseAmount*(100-pct)+1e-8)/100:Math.ceil(baseAmount*(100-pct)/100-1e-8);
    if(amount<=0)return respond({error:'El cupón no es válido para este importe.'},409,cors);
   }
   if(method==='mobile'&&cfg.mobile_enabled===false)return respond({error:'El saldo móvil está desactivado en la tienda.'},409,cors);
   if(method==='wallet'&&cfg.wallet_enabled===false)return respond({error:'MiTransfer está desactivado en la tienda.'},409,cors);
   if(method==='card'&&cfg.card_enabled===false)return respond({error:'Transfermóvil está desactivado en la tienda.'},409,cors);
   if(localPayment&&(!leasedRecipient.receiverName||(['mobile','wallet'].includes(method)&&!leasedRecipient.receiverPhone)||(method==='card'&&(!leasedRecipient.receiverAccount||!leasedRecipient.confirmationPhone))))return respond({error:'Los datos del destinatario conectado están incompletos. Elige otro método.'},409,cors);
   if(method==='usdt_wallet'&&(cfg.store_usdt_wallet_enabled!==true||!/^0x[0-9a-f]{40}$/i.test(String(cfg.store_usdt_wallet_address||''))))return respond({error:'La wallet USDT propia todavía no está habilitada. No envíes fondos.'},409,cors);
   const sourcePhone=method==='mobile'?String(b.sourcePhone||priorOrder?.source_phone||'').trim():'';
   if(method==='mobile'&&(!prepareOnly||sourcePhone)&&!/^[56][0-9]{7}$/.test(sourcePhone))return respond({error:'El número emisor debe tener ocho dígitos y comenzar por 5 o 6'},400,cors);
   if(method==='mobile'&&sourcePhone&&sourcePhone===String(leasedRecipient?.receiverPhone||'').replace(/\D/g,'').slice(-8))return respond({error:'Ese es el número receptor. Escribe la línea desde la cual enviarás el saldo.'},400,cors);
   if(method==='mobile'&&priorOrder?.source_phone&&sourcePhone!==priorOrder.source_phone)return respond({error:'El número de origen no coincide con el reservado. Contacta soporte si ya transferiste.'},409,cors);
   const paymentReference=String(b.paymentReference||'').trim().toUpperCase().slice(0,80);
   if(!prepareOnly&&['card','wallet'].includes(method)&&!paymentReference)return respond({error:'Escribe el número de transacción que aparece en el comprobante.'},400,cors);
   if(paymentReference&&!/^[A-Za-z0-9][A-Za-z0-9._/-]{3,79}$/.test(paymentReference))return respond({error:'La referencia contiene caracteres no válidos.'},400,cors);
   const supplied=b.targetPayload&&typeof b.targetPayload==='object'&&!Array.isArray(b.targetPayload)?b.targetPayload:{};
   const schema=isProviderPin(supplier)?[]:(Array.isArray(supplier.targetSchema)?supplier.targetSchema:[]);
   const target:Record<string,string>={};
   if(isProviderPin(supplier)){target.product_type='pin';}
   else if(gameId==='roblox-usuario'){
    const username=String(supplied.player_id||b.playerId||'').trim();
    if(username.length<3||username.length>80)return respond({error:'Escribe un username Roblox válido'},400,cors);
    target.player_id=username;
    // Central One marks 2FA as a fixed yes-only field for this catalogue item.
    // Customers no longer need to select or verify this field in the storefront.
    if(schema.some((field:any)=>field?.key==='additional_information'))target.additional_information='si';
   }
   else if(schema.length){
    for(const field of schema){
     const value=String(supplied[field.key]||'').trim();
     if(!value||value.length>80)return respond({error:'Falta el dato del jugador: '+String(field.label||field.key).slice(0,80)},400,cors);
     if(field.type==='select'&&Array.isArray(field.options)&&field.options.length&&!field.options.some((v:any)=>v.value===value))return respond({error:'Región o servidor inválidos'},400,cors);
     target[field.key]=value;
    }
   }else{
    const player=String(b.playerId||'').trim();
    if(player.length<3||player.length>80)return respond({error:'ID de jugador inválido'},400,cors);
    target.player_id=player;
   }
   const playerId=isProviderPin(supplier)?'PIN':String(target.player_id||target.user_id||target.service_user_id||b.playerId||'').trim().slice(0,80);
   if(playerId.length<3)return respond({error:'Completa el ID de la cuenta'},400,cors);
   // If the provider validator is unavailable, accept the order for manual review.
   // A response explicitly marked invalid is still rejected.
   let playerNeedsReview=false;
   if(!isProviderPin(supplier)&&gameId!=='roblox-usuario'){
    if(!schema.length)playerNeedsReview=true;
    else{
     const key=await centralOneKey();
     if(!key)playerNeedsReview=true;
     else{
      let check:any=null;
      try{check=await centralOneOrderRequest('/player/validate',key,{method:'POST',body:{product_id:offer.provider_product_key,target_payload:target}})}catch{playerNeedsReview=true;}
      if(check?.status==='invalid')return respond({error:'El proveedor indicó que el ID no es válido. Revísalo antes de pagar.'},409,cors);
      if(check&&!(check.status==='valid'&&check.success===true))playerNeedsReview=true;
     }
    }
   }
   let path:string|null=null;
   if(!prepareOnly&&method==='card'&&b.receipt){
    const receipt=String(b.receipt||''),match=/^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/.exec(receipt);
    if(!match)return respond({error:'Adjunta una captura JPG, PNG o WEBP del pago bancario.'},400,cors);
    let binary:string;try{binary=atob(match[2])}catch{return respond({error:'No se pudo leer el comprobante'},400,cors)}
    if(binary.length===0||binary.length>5242880)return respond({error:'La captura debe pesar como máximo 5 MB'},400,cors);
    const mime='image/'+match[1],bytes=Uint8Array.from(binary,c=>c.charCodeAt(0));
    const valid=mime==='image/png'?bytes[0]===137&&bytes[1]===80&&bytes[2]===78&&bytes[3]===71:
     mime==='image/jpeg'?bytes[0]===255&&bytes[1]===216&&bytes[2]===255:
     bytes.length>12&&String.fromCharCode(...bytes.slice(0,4))==='RIFF'&&String.fromCharCode(...bytes.slice(8,12))==='WEBP';
    if(!valid)return respond({error:'El archivo no parece una imagen válida'},400,cors);
    const ext=match[1]==='jpeg'?'jpg':match[1];path='orders/'+user.id+'/'+requestId+'.'+ext;
    const upload=await fetch(SB+'/storage/v1/object/rs5-receipts/'+path,{method:'POST',headers:{'apikey':SECRET,'authorization':'Bearer '+SECRET,'content-type':mime,'x-upsert':'false'},body:bytes,signal:AbortSignal.timeout(15000)});
    if(!upload.ok)return respond({error:'No se pudo guardar el comprobante privado; reintenta sin volver a pagar.'},503,cors);
   }
   const expiresAt=cash?null:priorOrder?.expires_at||new Date(Date.now()+30*60*1000).toISOString();
   const id=priorOrder?.id||crypto.randomUUID(),code=priorOrder?.code||'RS-'+crypto.randomUUID().replaceAll('-','').slice(0,12).toUpperCase();
   const data={id,code,user_id:user.id,customer_is_guest:user.is_anonymous===true,client_request_id:requestId,game_id:gameId,offer_id:offerId,game_name:game.name,offer_name:offer.display_name||offer.name,player_id:playerId,zone_id:String(target.zone_id||target.server||b.zoneId||'').slice(0,30)||null,target_payload:target,method,source_phone:sourcePhone||null,payment_reference:paymentReference||null,amount,currency,coupon_code:couponCode||null,original_amount:couponCode?originalAmount:null,receipt_path:path,status:prepareOnly&&method!=='usdt_wallet'?'uploading':'pending',payment_status:'unpaid',expires_at:expiresAt,admin_note:playerNeedsReview?'ID no verificado automáticamente; revisar manualmente antes de entregar.':null};
   if(priorOrder&&!prepareOnly){
    const changed=await fetch(SB+'/rest/v1/rs5_orders?id=eq.'+encodeURIComponent(id)+'&user_id=eq.'+encodeURIComponent(user.id)+'&status=eq.uploading&expires_at=gt.'+encodeURIComponent(new Date().toISOString()),{
     method:'PATCH',headers:{...reqHeaders(SECRET),Prefer:'return=representation'},
     body:JSON.stringify({source_phone:sourcePhone||null,payment_reference:paymentReference||null,receipt_path:path,status:'pending',updated_at:new Date().toISOString()}),signal:AbortSignal.timeout(12000)
    });
    const rows=await changed.json().catch(()=>[]);
    if(!changed.ok||!Array.isArray(rows)||!rows.length){
     if(path)await fetch(SB+'/storage/v1/object/rs5-receipts/'+path,{method:'DELETE',headers:reqHeaders(SECRET),signal:AbortSignal.timeout(5000)}).catch(()=>{});
     return respond({error:'Los 30 minutos de pago terminaron. Inicia un pedido nuevo.'},409,cors);
    }
    if(localPayment){
     const assigned=await service<any>('/rest/v1/rpc/rs40_attach_payment_lease','POST',{p_customer:user.id,p_order:id,p_method:method,p_token_hash:paymentLeaseHash}).catch(()=>({ok:false}));
     if(!assigned?.ok){
      await service('/rest/v1/rs5_orders?id=eq.'+encodeURIComponent(id),'PATCH',{admin_note:'No se pudo confirmar la asignación del destinatario; revisar manualmente antes de entregar.',updated_at:new Date().toISOString()}).catch(()=>{});
      return respond({ok:true,order:{id,code,status:'pending'},expiresAt,manualReview:true,message:'Pedido guardado para revisión. No envíes otro pago; contacta soporte y facilita el código.'},200,cors);
     }
    }
    if(method==='mobile'&&priorOrder.source_phone){
     try{
      const fingerprint=await service<string|null>('/rest/v1/rpc/rs_refills_pay_waiting_event','POST',{p_order:id});
      if(typeof fingerprint==='string'&&/^[0-9a-f]{64}$/.test(fingerprint)){
       const claim=await service<any>('/rest/v1/rpc/rs_refills_pay_claim_sms','POST',{p_fingerprint:fingerprint});
       if(claim?.status==='claimed'&&claim.code===code){const result=await deliverVerifiedTopup(code);const detail=await result.json().catch(()=>({}));if(result.ok)return respond({ok:true,order:{id,code,status:detail.orderStatus||'processing'},expiresAt,message:'Pago recibido. Recarga enviada al proveedor.'},200,cors);}
      }
     }catch(err){console.warn('SM post-submit reconciliation',String(err).slice(0,200));}
    }
    if(['card','wallet'].includes(method)&&/^[A-Z0-9]{6,40}$/.test(paymentReference)){
     try{
      const claim=await service<any>('/rest/v1/rpc/rs_cup_claim_sms','POST',{p_method:method,p_ref:paymentReference});
      if(claim?.status==='claimed'&&claim.code===code){const result=await deliverVerifiedTopup(code);const detail=await result.json().catch(()=>({}));if(result.ok)return respond({ok:true,order:{id,code,status:detail.orderStatus||'processing'},expiresAt,message:'Pago recibido. Recarga enviada al proveedor.'},200,cors);}
     }catch(err){console.warn('CUP post-submit reconciliation',String(err).slice(0,120));}
    }
    return respond({ok:true,order:{id,code,status:'pending'},expiresAt,message:method==='mobile'?'Envío de saldo notificado, pendiente de comprobar el ingreso.':method==='wallet'?'Número de transacción recibido. Refills Pay comprobará el ingreso.':'Número de operación recibido. Verificaremos el ingreso antes de entregar.'},200,cors);
   }
   const saved=await fetch(SB+'/rest/v1/rs5_orders',{method:'POST',headers:{...reqHeaders(SECRET),Prefer:'return=representation'},body:JSON.stringify({...data,admin_note:localPayment?'Destinatario asignado desde la pasarela de trabajadores.':null}),signal:AbortSignal.timeout(12000)});
   const inserted=await saved.json().catch(()=>[]);
   if(!saved.ok||!Array.isArray(inserted)||!inserted.length){
    if(method==='mobile'&&prepareOnly&&JSON.stringify(inserted).includes('REFILLS_SM_OVERLAP'))return respond({error:'Ya hay otro pedido activo de esa línea con un importe similar. Espera a que se resuelva antes de transferir de nuevo.'},409,cors);
    const existing=await service<any[]>('/rest/v1/rs5_orders?select=id,code,status&user_id=eq.'+encodeURIComponent(user.id)+'&client_request_id=eq.'+encodeURIComponent(requestId)+'&limit=1');
    if(existing.length)return respond({ok:true,order:{id:existing[0].id,code:existing[0].code,status:existing[0].status},duplicate:true},200,cors);
    if(path)await fetch(SB+'/storage/v1/object/rs5-receipts/'+path,{method:'DELETE',headers:reqHeaders(SECRET),signal:AbortSignal.timeout(5000)}).catch(()=>{});
    return respond({error:'No se pudo registrar el pedido. Revisa tus solicitudes antes de volver a enviarlo.'},503,cors);
   }
   let assignedPayment:any=null;
   if(localPayment){
    assignedPayment=await service<any>('/rest/v1/rpc/rs40_attach_payment_lease','POST',{p_customer:user.id,p_order:id,p_method:method,p_token_hash:paymentLeaseHash}).catch(()=>({ok:false}));
    if(!assignedPayment?.ok){
     await service('/rest/v1/rs5_orders?id=eq.'+encodeURIComponent(id),'PATCH',{admin_note:'No se pudo confirmar la asignación del destinatario; revisar manualmente antes de entregar.',updated_at:new Date().toISOString()}).catch(()=>{});
     return respond({ok:true,order:{id,code,status:data.status},expiresAt,serverNow:new Date().toISOString(),amount,currency,couponCode:couponCode||null,manualReview:true,message:'Pedido guardado para revisión. No envíes otro pago; contacta soporte y facilita el código.'},201,cors);
    }
   }
   return respond({ok:true,order:{id,code,status:data.status},expiresAt,serverNow:new Date().toISOString(),amount,currency,couponCode:couponCode||null,payment:method==='usdt_wallet'?{address:cfg.store_usdt_wallet_address,network:'BEP-20',amount}:null,paymentRecipient:assignedPayment?.recipient||null,message:cash?'Pedido en efectivo registrado. Conserva tu código y espera el contacto del administrador.':prepareOnly?(method==='mobile'?'Pedido reservado durante 30 minutos. Confirma el envío del saldo a tiempo.':'Pedido reservado durante 30 minutos. Registra la operación a tiempo.'):'Pago registrado en revisión.'},201,cors);
  }

  if(action==='/pin/reveal'&&req.method==='GET'){
   const user=await userFromRequest(req);if(!user)return respond({error:'Inicia sesión para consultar tu PIN.'},401,cors);
   const code=String(url.searchParams.get('code')||'').trim();
   if(!/^RS-[A-Z0-9-]{4,36}$/.test(code))return respond({error:'Pedido inválido'},400,cors);
   const rows=await service<any[]>('/rest/v1/rs5_orders?select=id&user_id=eq.'+encodeURIComponent(user.id)+'&code=eq.'+encodeURIComponent(code)+'&limit=1');
   if(!rows.length)return respond({error:'Este pedido no pertenece a tu cuenta.'},404,cors);
   const pin=await service<string|null>('/rest/v1/rpc/rs13_reveal_pin','POST',{p_market:'customer',p_order_id:rows[0].id,p_user_id:user.id});
   if(typeof pin!=='string'||!pin)return respond({error:'El PIN todavía no está disponible. Espera a que administración confirme el pago y la entrega.'},409,cors);
   return respond({ok:true,code,pin},200,cors);
  }
  if(action.startsWith('/admin/')){
   const adminUser=await userFromRequest(req);
   if(!adminUser)return respond({error:'Inicia sesión con una cuenta autorizada.'},403,cors);
   const delegatedWorker=adminUser.app_metadata?.role!=='refills_admin';
   if(delegatedWorker){
    const allowed=new Set(['/admin/fulfill-order','/admin/reconcile-order','/admin/pin/assign','/admin/order-status']);
    if(req.method!=='POST'||!allowed.has(action))return respond({error:'Esta función es exclusiva del dueño.'},403,cors);
    const m=(await service<any[]>('/rest/v1/rs40_staff_members?select=active,permissions&user_id=eq.'+adminUser.id+'&limit=1'))[0];
    if(!m?.active||m.permissions?.fulfill!==true)return respond({error:'El dueño no ha habilitado entregas para esta cuenta.'},403,cors);
    const raw=await req.clone().text();if(raw.length>1800)return respond({error:'Solicitud demasiado larga.'},413,cors);const b=JSON.parse(raw||'{}');
    const filter=action==='/admin/reconcile-order'?'id=eq.'+encodeURIComponent(String(b.orderId||'')):'code=eq.'+encodeURIComponent(String(b.code||''));
    const order=(await service<any[]>('/rest/v1/rs5_orders?select=id,code,status,payment_status,payment_confirmed_at&'+filter+'&limit=1'))[0];
    if(!order)return respond({error:'Pedido no encontrado.'},404,cors);
    if(action==='/admin/order-status'){
     if(!['completed','rejected'].includes(b.status))return respond({error:'Este cambio está reservado al dueño.'},403,cors);
     if(b.status==='rejected'&&(order.status!=='pending'||order.payment_status==='paid'))return respond({error:'Solo puedes rechazar un pedido pendiente sin pago confirmado.'},409,cors);
    }
    if(!(action==='/admin/order-status'&&b.status==='rejected')&&(order.payment_status!=='paid'||!order.payment_confirmed_at))return respond({error:'El sistema debe confirmar el pago antes de la entrega.'},409,cors);
    await service('/rest/v1/rs40_staff_audit','POST',{actor_user_id:adminUser.id,action:action.replace('/admin/',''),target_id:order.id,details:{code:order.code,requestedStatus:b.status||null}});
   }
   if(action==='/admin/finance-cash'&&req.method==='GET'){
    const [rows,settings]=await Promise.all([
     service<any[]>('/rest/v1/rs5_store_cash_ledger?select=id,currency,amount_delta,entry_type,category,note,order_id,created_at&order=created_at.desc&limit=5000'),
     service<any[]>('/rest/v1/rs5_settings?select=store_finance_started_at&id=eq.1')
    ]);
    const currencies=['SM','CUP','USDT','USD'],balances:Record<string,number>={},income:Record<string,number>={},expenses:Record<string,number>={};
    for(const currency of currencies){balances[currency]=0;income[currency]=0;expenses[currency]=0}
    for(const row of rows){
     const currency=String(row.currency||'');if(!(currency in balances))continue;
     const delta=Number(row.amount_delta)||0;balances[currency]+=delta;
     if(delta>0)income[currency]+=delta;else expenses[currency]+=Math.abs(delta);
    }
    return respond({balances,income,expenses,entries:rows.slice(0,100),trackingStartedAt:settings[0]?.store_finance_started_at||null},200,cors);
   }
   if(action==='/admin/finance-cash'&&req.method==='POST'){
    const raw=await req.text();if(raw.length>1200)return respond({error:'Formulario demasiado largo.'},413,cors);
    const b=JSON.parse(raw||'{}'),currency=String(b.currency||'').toUpperCase(),entryType=String(b.entryType||''),category=String(b.category||'general').trim().slice(0,40),note=String(b.note||'').trim().slice(0,180),amount=Number(b.amount);
    if(!['SM','CUP','USDT','USD'].includes(currency)||!['opening_balance','manual_income','manual_expense','adjustment'].includes(entryType)||!Number.isFinite(amount)||amount<=0||amount>1000000000||Math.abs(amount*1000000-Math.round(amount*1000000))>1e-5||category.length<1||note.length<3)return respond({error:'Revisa moneda, tipo, importe y descripción.'},400,cors);
    if(entryType==='opening_balance'){
     const exists=await service<any[]>('/rest/v1/rs5_store_cash_ledger?select=id&currency=eq.'+currency+'&entry_type=eq.opening_balance&limit=1');
     if(exists.length)return respond({error:'Ya existe un saldo inicial para '+currency+'. Usa Corrección de saldo para ajustarlo.'},409,cors);
    }
    const delta=entryType==='manual_expense'||(entryType==='adjustment'&&b.direction==='out')?-amount:amount;
    await service('/rest/v1/rs5_store_cash_ledger','POST',{currency,amount_delta:delta,entry_type:entryType,category,note,created_by:adminUser.id});
    return respond({ok:true,currency,amountDelta:delta,message:'Movimiento financiero guardado.'},201,cors);
   }
   if(action==='/admin/rewards'&&req.method==='GET'){
    const coupons=await service<any[]>('/rest/v1/rs_rewards_coupons?select=code,percent,active,max_uses,expires_at,reward_week,owner_id&order=created_at.desc&limit=100');
    const owners=[...new Set(coupons.map(x=>String(x.owner_id||'')).filter(coUuid))];
    const profiles=owners.length?await service<any[]>('/rest/v1/rs5_profiles?select=user_id,full_name,phone&user_id=in.('+owners.join(',')+')'):[];
    const names=new Map(profiles.map(x=>[x.user_id,{name:x.full_name,phone:x.phone}]));
    const keys=await service<any[]>('/rest/v1/rs_partner_keys?select=id,label,active,created_at,scope,owner_id&order=created_at.desc&limit=100');
    return respond({coupons:coupons.map(x=>({...x,owner:names.get(x.owner_id)||null})),keys},200,cors);
   }
   if(action==='/admin/announcement'&&req.method==='POST'){
    const raw=await req.text();if(raw.length>1000)return respond({error:'Aviso demasiado largo'},413,cors);
    const b=JSON.parse(raw||'{}'),title=String(b.title||'').trim(),detail=String(b.detail||'').trim();
    if(title.length<5||title.length>100||detail.length<10||detail.length>240)return respond({error:'Escribe un título de 5–100 caracteres y un mensaje de 10–240.'},400,cors);
    const rows=await service<any[]>('/rest/v1/rs_public_events?select=id,kind,title,detail,created_at','POST',{kind:'announcement',title,detail});
    return respond({ok:true,event:rows?.[0]||null},201,cors);
   }
   if(action==='/admin/rewards/coupon'&&req.method==='POST'){
    const b=await req.json(),code=String(b.code||'').trim().toUpperCase(),pct=Number(b.percent),maxUses=Number(b.maxUses),days=Number(b.days);
    if(!/^[A-Z0-9_-]{4,40}$/.test(code)||!Number.isFinite(pct)||pct<=0||pct>20||!Number.isInteger(maxUses)||maxUses<1||maxUses>10000||!Number.isInteger(days)||days<1||days>365)return respond({error:'Código, descuento (0–20%), usos o vigencia inválidos'},400,cors);
    await service('/rest/v1/rs_rewards_coupons','POST',{code,percent:pct,max_uses:maxUses,expires_at:new Date(Date.now()+days*86400000).toISOString()});
    return respond({ok:true},201,cors);
   }
   if(action==='/admin/rewards/coupon/disable'&&req.method==='POST'){
    const b=await req.json(),code=String(b.code||'').trim();if(!/^[A-Z0-9_-]{4,40}$/.test(code))return respond({error:'Código inválido'},400,cors);
    await service('/rest/v1/rs_rewards_coupons?code=eq.'+encodeURIComponent(code),'PATCH',{active:false});return respond({ok:true},200,cors);
   }
   if(action==='/admin/rewards/api-key'&&req.method==='POST'){
    const b=await req.json(),label=String(b.label||'').trim();if(!label||label.length>80)return respond({error:'Nombre inválido'},400,cors);
    const key='rs_live_'+Array.from(crypto.getRandomValues(new Uint8Array(32)),x=>x.toString(16).padStart(2,'0')).join('');
    const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(key))),x=>x.toString(16).padStart(2,'0')).join('');
    const owner=String(b.ownerId||'').trim();let ownerId:string|null=null;
    if(owner){if(!coUuid(owner))return respond({error:'ID de usuario inválido'},400,cors);
     const member=await service<any[]>('/rest/v1/rs5_reseller_memberships?select=user_id,expires_at&user_id=eq.'+owner+'&limit=1');
     if(!member.length||Date.parse(member[0].expires_at)<=Date.now())return respond({error:'El usuario debe tener un plan de revendedor activo'},409,cors);
     ownerId=owner;
    }
    await service('/rest/v1/rs_partner_keys','POST',{label,key_hash:digest,owner_id:ownerId,scope:ownerId?'reseller':'catalog'});return respond({ok:true,key,scope:ownerId?'reseller':'catalog'},201,cors);
   }
   if(action==='/admin/rewards/api-key/revoke'&&req.method==='POST'){
    const b=await req.json(),id=String(b.id||'');if(!coUuid(id))return respond({error:'ID inválido'},400,cors);
    await service('/rest/v1/rs_partner_keys?id=eq.'+encodeURIComponent(id),'PATCH',{active:false});return respond({ok:true},200,cors);
   }
   if(action==='/admin/login'&&req.method==='POST')return respond({ok:true,admin:true},200,cors);
   if(action==='/admin/session'&&req.method==='GET')return respond({admin:true},200,cors);
   if(action==='/admin/refills-pay/events'&&req.method==='GET'){
    const events=await service<any[]>('/rest/v1/rpc/rs_refills_pay_admin_events','POST',{});
    return respond({mode:'sms_auto_delivery',tolerance:10,events},200,cors);
   }
   if(action==='/admin/refills-pay/cup-events'&&req.method==='GET'){
    const events=await service<any[]>('/rest/v1/refills_pay_cup_events?select=method,transaction_ref,amount,sms_at,received_at&order=received_at.desc&limit=50');
    const refs=[...new Set(events.map(e=>String(e.transaction_ref||'')).filter(ref=>/^[A-Z0-9]{6,40}$/.test(ref)))];
    const orders=refs.length?await service<any[]>('/rest/v1/rs5_orders?select=id,code,method,currency,amount,payment_reference,payment_status,status,created_at,expires_at&currency=eq.CUP&method=in.(card,wallet)&payment_reference=in.('+refs.join(',')+')&limit=1000'):[];
    return respond({mode:'verified_sms_exact_reference',events:events.map(e=>{
     const matches=orders.filter(o=>o.method===e.method&&String(o.payment_reference||'').toUpperCase()===e.transaction_ref&&Math.round(Number(o.amount)*100)===Math.round(Number(e.amount)*100));
     const unique=orders.length<1000&&matches.length===1?matches[0]:null;
     return {method:e.method,reference:e.transaction_ref,amount:Number(e.amount),smsAt:e.sms_at,receivedAt:e.received_at,matchCount:orders.length>=1000?2:matches.length,orderCode:unique?.code||null,expectedAmount:unique?Number(unique.amount):null,amountDifference:unique?Math.round((Number(e.amount)-Number(unique.amount))*100)/100:null,paymentStatus:unique?.payment_status||null};
    })},200,cors);
   }
   if(action==='/admin/logout'&&req.method==='POST')return respond({ok:true},200,cors);
   if(action==='/admin/pin/assign'&&req.method==='POST'){
    const raw=await req.text();if(raw.length>1500)return respond({error:'Datos demasiado largos'},413,cors);
    const body=JSON.parse(raw||'{}'),code=String(body.code||'').trim(),pin=String(body.pin||'').trim();
    if(!/^RS-[A-Z0-9-]{4,36}$/.test(code)||pin.length<4||pin.length>500)return respond({error:'Introduce el código del pedido y un PIN real válido.'},400,cors);
    const rows=await service<any[]>('/rest/v1/rs5_orders?select=id&code=eq.'+encodeURIComponent(code)+'&limit=1');
    if(!rows.length)return respond({error:'Pedido no encontrado.'},404,cors);
    await service<boolean>('/rest/v1/rpc/rs13_assign_pin','POST',{p_market:'customer',p_order_id:rows[0].id,p_code:pin,p_admin_id:adminUser.id});
    return respond({ok:true,delivered:true,message:'PIN entregado al cliente. El código se guarda cifrado y solo puede consultarlo el titular.'},200,cors);
   }

   if(action==='/admin/order-alerts'&&req.method==='GET'){
    const [newest,pending]=await Promise.all([
     service<any[]>('/rest/v1/rs5_orders?select=id,code,game_name,offer_name,status,created_at&status=neq.uploading&order=created_at.desc&limit=80'),
     service<any[]>('/rest/v1/rs5_orders?select=id&status=eq.pending&limit=1000')
    ]);
    return respond({pendingCount:pending.length,orders:newest.map(x=>({
      id:String(x.id),code:String(x.code||''),game:String(x.game_name||'Recarga'),
      offer:String(x.offer_name||''),status:String(x.status||'pending'),createdAt:x.created_at
    }))},200,cors);
   }
   if(action==='/admin/overview'&&req.method==='GET'){
    const [g,o,p,orders,reviews]=await Promise.all([
     service<any[]>('/rest/v1/rs5_games?select=id&active=eq.true'),
     service<any[]>('/rest/v1/rs5_offers?select=id&active=eq.true'),
     service<any[]>('/rest/v1/rs5_profiles?select=user_id&limit=1000'),
     service<any[]>('/rest/v1/rs5_orders?select=id,status&limit=1000'),
     service<any[]>('/rest/v1/rs5_registration_reviews?select=user_id,status&limit=1000')]);
    return respond({counts:{games:g.length,offers:o.length,orders:orders.length,pending:orders.filter(x=>x.status==='pending').length,profiles:p.length,newRegistrations:reviews.filter(x=>x.status==='pending').length},integration:{supabase:true,centralCatalog:false,centralPurchases:false,googleConfigured:false}},200,cors);
   }
   if(action==='/admin/wallet-adjust'&&req.method==='POST'){
    const raw=await req.text();if(raw.length>900)return respond({error:'Solicitud demasiado larga'},413,cors);
    let b:any;try{b=JSON.parse(raw||'{}')}catch{return respond({error:'Solicitud inválida'},400,cors)}
    const uid=String(b.userId||''),requestId=String(b.requestId||''),currency=String(b.currency||'').toUpperCase(),delta=Number(b.delta),reason=String(b.reason||'').trim();
    if(!coUuid(uid)||!coUuid(requestId)||!['USDT','CUP','SM'].includes(currency)||!Number.isFinite(delta)||delta===0||Math.abs(delta)>10000||Math.round(delta*100)!==delta*100||reason.length<5||reason.length>200)
     return respond({error:'Indica cuenta, moneda, importe de hasta 10.000 y motivo de 5 a 200 caracteres.'},400,cors);
    const result=await service<any>('/rest/v1/rpc/rs26_admin_adjust_wallet','POST',{p_user_id:uid,p_admin_id:adminUser.id,p_currency:currency,p_delta:delta,p_reason:reason,p_request_id:requestId});
    return respond(result,200,cors);
   }
   if(action==='/admin/customers'&&req.method==='GET'){
    const [profiles,reviews,wallets,plans,orders]=await Promise.all([
     service<any[]>('/rest/v1/rs5_profiles?select=user_id,full_name,phone,created_at,avatar_path&order=created_at.desc&limit=1000'),
     service<any[]>('/rest/v1/rs5_registration_reviews?select=user_id,status,channel,created_at&limit=1000'),
     service<any[]>('/rest/v1/rs5_wallets?select=user_id,balance_usdt,balance_cup,balance_sm&limit=1000'),
     service<any[]>('/rest/v1/rs5_reseller_memberships?select=user_id,expires_at&limit=1000'),
     service<any[]>('/rest/v1/rs5_orders?select=user_id,id&limit=1000')]);
    const avatars=await avatarUrls(profiles.map(p=>p.avatar_path));const rm=new Map(reviews.map(x=>[x.user_id,x]));const wm=new Map(wallets.map(x=>[x.user_id,x]));const mm=new Map(plans.map(x=>[x.user_id,x]));const counts=new Map<string,number>();
    for(const x of orders)counts.set(x.user_id,(counts.get(x.user_id)||0)+1);
    const clients=profiles.map(p=>({id:p.user_id,name:p.full_name,phone:p.phone,email:null,avatarUrl:avatars.get(p.avatar_path)||null,createdAt:p.created_at,provider:'phone_password',balanceUsdt:Number(wm.get(p.user_id)?.balance_usdt||0),balanceCup:Number(wm.get(p.user_id)?.balance_cup||0),balanceSm:Number(wm.get(p.user_id)?.balance_sm||0),resellerUntil:mm.get(p.user_id)?.expires_at||null,orders:counts.get(p.user_id)||0,reviewStatus:rm.get(p.user_id)?.status||'pending',reviewChannel:rm.get(p.user_id)?.channel||null,phoneVerified:false}));
    return respond({clients,limited:clients.length>=1000},200,cors);
   }

   // Contraseña de un cliente: operación privada, nunca disponible sin sesión ADM.
   if(action==='/admin/customer-password'&&req.method==='POST'){
    const raw=await req.text();
    if(raw.length>500)return respond({error:'Solicitud demasiado larga'},413,cors);
    let b:any;try{b=JSON.parse(raw||'{}')}catch{return respond({error:'Solicitud inválida'},400,cors)}
    const uid=String(b.userId||''),password=b.password;
    if(!/^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(uid))return respond({error:'Cliente inválido'},400,cors);
    if(!securePassword(password))return respond({error:'La nueva contraseña necesita entre 10 y 72 caracteres, letras y números.'},400,cors);
    if(b.identityConfirmed!==true)return respond({error:'Debes confirmar que verificaste la identidad del cliente.'},400,cors);
    if(uid===adminUser.id)return respond({error:'No puedes cambiar la contraseña de administración desde esta herramienta.'},403,cors);
    const profiles=await service<any[]>('/rest/v1/rs5_profiles?select=user_id,phone&user_id=eq.'+encodeURIComponent(uid)+'&limit=1');
    if(!profiles.length)return respond({error:'Cliente no encontrado'},404,cors);
    const lookup=await fetch(SB+'/auth/v1/admin/users/'+encodeURIComponent(uid),{method:'GET',headers:reqHeaders(SECRET),signal:AbortSignal.timeout(10000)});
    if(!lookup.ok)return respond({error:'No se pudo verificar la cuenta del cliente.'},502,cors);
    const account=await lookup.json().catch(()=>null);
    const target=account?.user||account;
    if(!target||target.id!==uid)return respond({error:'La cuenta no coincide con el registro.'},409,cors);
    if(target.app_metadata?.role==='refills_admin')return respond({error:'Esta función no admite cuentas administradoras.'},403,cors);
    if(target.user_metadata?.signup_source!=='phone_password')return respond({error:'Esta cuenta se gestiona con otro proveedor de acceso.'},409,cors);
    const updated=await fetch(SB+'/auth/v1/admin/users/'+encodeURIComponent(uid),{method:'PUT',headers:reqHeaders(SECRET),body:JSON.stringify({password}),signal:AbortSignal.timeout(12000)});
    if(!updated.ok){
      const status=updated.status;
      return respond({error:status===422?'La contraseña fue rechazada por el sistema de autenticación. Elige otra.':'No se pudo cambiar la contraseña en Supabase.'},status===422?422:502,cors);
    }
    try{await service('/rest/v1/rs5_admin_audit','POST',{operation:'customer_password_reset',target_type:'user',target_id:uid,details:{actor:adminUser.id,identityVerified:true,source:'admin_panel'}})}
    catch(auditError){console.error('Customer password reset audit failed',String(auditError))}
    return respond({ok:true,message:'Contraseña actualizada. Informa al cliente por un canal privado.'},200,cors);
   }
   if(action==='/admin/registration-review'&&req.method==='POST'){
    const input=await req.text();if(input.length>1200)return respond({error:'Formulario demasiado grande'},413,cors);
    const b=JSON.parse(input),uid=String(b.userId||''),status=String(b.status||'');
    if(!/^[a-f0-9-]{36}$/i.test(uid)||!['pending','contacted','confirmed'].includes(status))return respond({error:'Revisión inválida'},400,cors);
    const customer=await service<any[]>('/rest/v1/rs5_profiles?select=user_id&user_id=eq.'+encodeURIComponent(uid));
    if(!customer.length)return respond({error:'Cliente no encontrado'},404,cors);
    const channel=['whatsapp','sms','other'].includes(String(b.channel||''))?String(b.channel):null;
    await service('/rest/v1/rs5_registration_reviews?user_id=eq.'+encodeURIComponent(uid),'PATCH',{status,channel,updated_at:new Date().toISOString()});
    return respond({ok:true,status,phoneVerified:false},200,cors);
   }
   if(action==='/admin/dls-request'&&req.method==='POST'){
    const b=await req.json(),id=String(b.id||''),status=String(b.status||'');
    if(!coUuid(id)||!['accepted','rejected','remind','completed'].includes(status))return respond({error:'Solicitud inválida.'},400,cors);
    const current=(await service<any[]>('/rest/v1/rs22_dls_requests?select=id,status,google_link,google_link_updated_at,payment_status&'+'id=eq.'+id+'&limit=1'))[0];
    if(!current)return respond({error:'Solicitud no encontrada'},404,cors);
    if(current.google_link){
     if(status==='accepted'&&(b.confirmMatch!==true||String(b.linkUpdatedAt||'')!==String(current.google_link_updated_at||'')))return respond({error:'El enlace cambió o falta revisar oferta, precio y región. Actualiza pedidos y revísalo otra vez.'},409,cors);
     if(status==='accepted'&&Date.now()-Date.parse(current.google_link_updated_at)>24*60*60*1000)return respond({error:'El enlace de Google Play caducó. Solicita al cliente que lo reemplace.'},409,cors);
     if(status==='completed'&&current.payment_status!=='paid')return respond({error:'El pago no está confirmado. No completes la entrega.'},409,cors);
     if(status==='rejected'&&current.payment_status==='paid')return respond({error:'Pedido pagado: gestiona primero la devolución.'},409,cors);
    }
    const patch={status:status==='remind'?'accepted':status,updated_at:new Date().toISOString(),...(status==='accepted'&&current.google_link?{google_link_reviewed_at:new Date().toISOString()}:{})};
    const res=await fetch(SB+'/rest/v1/rs22_dls_requests?id=eq.'+id+'&status='+(status==='remind'?'eq.accepted':status==='accepted'?'eq.pending':'in.(pending,accepted)'),{method:'PATCH',headers:{...reqHeaders(SECRET),Prefer:'return=representation'},body:JSON.stringify(patch),signal:AbortSignal.timeout(12000)});
    const rows=await res.json().catch(()=>[]);
    if(!res.ok||!Array.isArray(rows)||rows.length!==1)return respond({error:'Solicitud ya atendida o no disponible.'},409,cors);
    return respond({ok:true,status},200,cors);
   }
   if(action==='/admin/orders'&&req.method==='GET'){
    const query=String(url.searchParams.get('q')||'').slice(0,80),status=String(url.searchParams.get('status')||''),game=String(url.searchParams.get('game')||'').slice(0,150),method=String(url.searchParams.get('method')||'');
    const dateFrom=url.searchParams.get('from')||null,dateTo=url.searchParams.get('to')||null;
    if([dateFrom,dateTo].some(d=>d&&!/^\d{4}-\d{2}-\d{2}$/.test(d)))return respond({error:'Fecha inválida'},400,cors);
    const offset=Math.max(0,Math.min(1000000,Number(url.searchParams.get('offset'))||0)),limit=Math.max(1,Math.min(50,Number(url.searchParams.get('limit'))||20));
    const history=await service<any>('/rest/v1/rpc/rs_admin_order_history','POST',{p_query:query,p_status:status,p_game:game,p_method:method,p_from:dateFrom,p_to:dateTo,p_offset:offset,p_limit:limit});
    const orderIds=(history.rows||[]).filter(r=>r.kind==='order').map(r=>r.id),dlsIds=(history.rows||[]).filter(r=>r.kind==='dls').map(r=>r.id);
    const orders=orderIds.length?await service<any[]>('/rest/v1/rs5_orders?select=id,user_id,code,game_name,offer_name,player_id,zone_id,target_payload,method,source_phone,payment_reference,payment_tx_hash,refund_reference,amount,currency,status,payment_status,payment_confirmed_at,admin_note,created_at,receipt_path,offer_id&id=in.('+orderIds.join(',')+')&order=created_at.desc'):[];
    const pinIds=new Set((await service<any[]>('/rest/v1/rs5_offers?select=id&delivery_kind=eq.pin&limit=2000')).map(x=>x.id));
    const dlsRequests=dlsIds.length?await service<any[]>('/rest/v1/rs22_dls_requests?select=id,user_id,offer_name,method,amount,currency,status,contact_phone,created_at,updated_at,google_link,google_link_updated_at,google_link_reviewed_at,payment_status,payment_confirmed_at,source_phone,payment_reference&id=in.('+dlsIds.join(',')+')&order=created_at.desc'):[];
    const ids=[...new Set([...orders,...dlsRequests].map(o=>String(o.user_id||'')).filter(id=>/^[a-f0-9-]{36}$/i.test(id)))];
    const profiles=ids.length?await service<any[]>('/rest/v1/rs5_profiles?select=user_id,full_name,phone&user_id=in.('+ids.join(',')+')'):[];
    const byUser=new Map(profiles.map(p=>[p.user_id,p]));
    return respond({history:{total:history.total,attention:history.attention,games:history.games,offset,limit,rows:history.rows},dlsRequests:dlsRequests.map(o=>({...o,customerName:byUser.get(o.user_id)?.full_name||'',customerPhone:byUser.get(o.user_id)?.phone||''})),orders:orders.map(o=>{
     const profile=byUser.get(o.user_id);
     return {kind:pinIds.has(o.offer_id)?'pin':'topup',id:o.id,code:o.code,game:o.game_name,offer:o.offer_name,customerName:profile?.full_name||'',customerPhone:profile?.phone||'',playerId:o.player_id,zoneId:o.zone_id||'',targetPayload:o.target_payload||{},method:o.method,sourcePhone:o.source_phone||'',paymentReference:o.payment_reference||'',paymentTxHash:o.payment_tx_hash||'',refundReference:o.refund_reference||'',amount:Number(o.amount),currency:o.currency,status:o.status,paymentStatus:o.payment_status||'unpaid',paymentConfirmedAt:o.payment_confirmed_at||null,note:o.admin_note||'',created:o.created_at,receiptAvailable:!!o.receipt_path};
    })},200,cors);
   }


   if(action==='/admin/crypto/status'&&req.method==='GET'){
    const cfg=(await service<any[]>('/rest/v1/rs5_settings?select=crypto_bep20_enabled&id=eq.1'))[0],keys=await nowpaymentsCredentials();
    return respond({gateway:'NOWPayments',network:'USDT BEP-20',configured:!!keys,enabled:!!cfg?.crypto_bep20_enabled,complianceNote:'Confirma con el proveedor que tu negocio y sus clientes pueden utilizar el servicio legalmente.'},200,cors);
   }
   if(action==='/admin/crypto/configure'&&req.method==='POST'){
    const raw=await req.text();if(raw.length>1500)return respond({error:'Solicitud demasiado larga'},413,cors);
    const b=JSON.parse(raw||'{}'),apiKey=String(b.apiKey||'').trim(),ipnSecret=String(b.ipnSecret||'').trim();
    if(apiKey.length<15||apiKey.length>400||ipnSecret.length<16||ipnSecret.length>400)return respond({error:'API Key o IPN Secret inválidos'},400,cors);
    try{
      const currencies=await nowpaymentsCall('/currencies',apiKey);
      if(!Array.isArray(currencies.currencies)||!currencies.currencies.some((c:any)=>String(c).toLowerCase()==='usdtbsc'))return respond({error:'Tu cuenta no muestra USDTBSC entre las monedas disponibles'},409,cors);
    }catch(e){return respond({error:'No se pudieron verificar las credenciales: '+String(e).slice(0,150)},409,cors)}
    await service('/rest/v1/rpc/rs10_store_nowpayments_credentials','POST',{p_key:apiKey,p_ipn:ipnSecret});
    return respond({ok:true,configured:true,enabled:false,message:'Credenciales cifradas. Pagos desactivados hasta que verifiques la elegibilidad y habilites el servicio.'},200,cors);
   }
   if(action==='/admin/crypto/toggle'&&req.method==='POST'){
    const raw=await req.text();if(raw.length>500)return respond({error:'Solicitud demasiado larga'},413,cors);
    const b=JSON.parse(raw||'{}'),enabled=b.enabled===true;
    if(enabled){
      if(b.confirmEligibility!==true||b.confirmRealFunds!==true)return respond({error:'Confirma la elegibilidad comercial y el uso de fondos reales'},400,cors);
      const keys=await nowpaymentsCredentials();if(!keys)return respond({error:'Conecta primero la API Key y el secreto IPN'},409,cors);
      const list=await nowpaymentsCall('/currencies',keys.apiKey);
      if(!Array.isArray(list.currencies)||!list.currencies.some((x:any)=>String(x).toLowerCase()==='usdtbsc'))return respond({error:'USDT BEP-20 no está habilitado en esta pasarela'},409,cors);
    }
    await service('/rest/v1/rs5_settings?id=eq.1','PATCH',{crypto_bep20_enabled:enabled,updated_at:new Date().toISOString()});
    return respond({ok:true,enabled,message:enabled?'Facturas USDT BEP-20 habilitadas. Su verificación será automática por firma IPN.':'Creación de facturas USDT detenida.'},200,cors);
   }

   if(action==='/admin/store-availability'&&req.method==='POST'){
    const raw=await req.text();if(raw.length>1000)return respond({error:'Solicitud demasiado larga'},413,cors);const b=JSON.parse(raw||'{}');const patch:any={rs18_admin_seen_at:new Date().toISOString()};
    if(typeof b.paused==='boolean')patch.rs18_sales_paused=b.paused;
    await service('/rest/v1/rs5_settings?id=eq.1','PATCH',patch);
    return respond(await service<any>('/rest/v1/rpc/rs18_store_availability','POST',{}),200,cors);
   }
   if(action==='/admin/commerce/settings'&&req.method==='GET'){
    const cfg=(await service<any[]>('/rest/v1/rs5_settings?select=accept_orders,centralone_spending_enabled,max_supplier_order_usdt&id=eq.1'))[0];
    return respond({availability:await service<any>('/rest/v1/rpc/rs18_store_availability','POST',{}),acceptOrders:cfg?.accept_orders===true,spendingEnabled:cfg?.centralone_spending_enabled===true,maxSupplierOrderUsdt:Number(cfg?.max_supplier_order_usdt||10)},200,cors);
   }
   if(action==='/admin/commerce/settings'&&req.method==='POST'){
    const raw=await req.text();if(raw.length>1000)return respond({error:'Solicitud demasiado larga'},413,cors);
    const b=JSON.parse(raw||'{}'),enabled=b.enabled===true,limit=Number(b.maxSupplierOrderUsdt||10);
    if(!Number.isFinite(limit)||limit<0.01||limit>1000)return respond({error:'El límite por pedido debe ser entre 0,01 y 1.000 USDT'},400,cors);
    if(enabled){
     if(b.confirmRealFunds!==true)return respond({error:'Debes confirmar expresamente que estás habilitando cobros y recargas con dinero real.'},400,cors);
     const key=await centralOneOrderKey(),catalog=await centralOneKey();
     if(!key||!catalog)return respond({error:'Conecta primero una clave del catálogo y otra de pedidos'},409,cors);
     try{await centralOneOrderRequest('/orders?limit=1',key)}catch{return respond({error:'La clave de pedidos no tiene acceso a orders:read'},409,cors)}
     const recipients=(await service<any[]>('/rest/v1/rs5_settings?select=mobile_phone,card_number,buy_sm_per_usdt,cup_per_sm&id=eq.1'))[0];
     if(!recipients||String(recipients.mobile_phone||'').length!==8||!recipients.card_number||Number(recipients.buy_sm_per_usdt)<=0||Number(recipients.cup_per_sm)<=0)return respond({error:'Completa las cuentas receptoras y las tasas antes de activar ventas'},409,cors);
    }
    await service('/rest/v1/rs5_settings?id=eq.1','PATCH',{accept_orders:enabled,centralone_spending_enabled:enabled,max_supplier_order_usdt:Math.ceil(limit*100)/100,updated_at:new Date().toISOString()});
    return respond({ok:true,acceptOrders:enabled,spendingEnabled:enabled,maxSupplierOrderUsdt:Math.ceil(limit*100)/100,message:enabled?'Se habilitaron pedidos reales. Las recargas elegibles se envían tras confirmar el ingreso real.':'Se detuvieron los pedidos y entregas nuevos.'},200,cors);
   }
   if(action==='/admin/receipt'&&req.method==='GET'){
    const code=String(url.searchParams.get('code')||'').trim();
    if(!/^RS-[A-Z0-9-]{4,36}$/.test(code))return respond({error:'Código de pedido inválido'},400,cors);
    const found=(await service<any[]>('/rest/v1/rs5_orders?select=receipt_path&code=eq.'+encodeURIComponent(code)+'&limit=1'))[0];
    const path=String(found?.receipt_path||'');
    if(!/^orders\/[0-9a-f-]{36}\/[0-9a-f-]{36}\.(jpg|png|webp)$/.test(path))return respond({error:'No hay comprobante privado'},404,cors);
    const receipt=await fetch(SB+'/storage/v1/object/rs5-receipts/'+path,{headers:reqHeaders(SECRET),signal:AbortSignal.timeout(10000)});
    if(!receipt.ok)return respond({error:'No se pudo abrir el comprobante'},404,cors);
    const ct=path.endsWith('.png')?'image/png':path.endsWith('.webp')?'image/webp':'image/jpeg';
    return new Response(await receipt.arrayBuffer(),{status:200,headers:{...HEADERS,...cors,'content-type':ct,'content-disposition':'inline; filename="comprobante"'}});
   }
   if(action==='/admin/verify-payment'&&req.method==='POST'){
    const raw=await req.text();if(raw.length>700)return respond({error:'Solicitud demasiado larga'},413,cors);
    const b=JSON.parse(raw||'{}'),code=String(b.code||'').trim();
    if(b.confirmedPayment!==true||!/^RS-[A-Z0-9-]{4,36}$/.test(code))return respond({error:'Confirma la recepción real del pago y proporciona un código RS válido'},400,cors);
    const order=(await service<any[]>('/rest/v1/rs5_orders?select=id,code,status,method,receipt_path,source_phone,payment_reference,payment_status,payment_confirmed_at&code=eq.'+encodeURIComponent(code)+'&limit=1'))[0];
    if(!order)return respond({error:'Pedido no encontrado'},404,cors);
    if(order.status!=='pending')return respond({error:'Solo puedes verificar pagos de pedidos pendientes'},409,cors);
    if(['usdt_bep20','usdt_wallet'].includes(order.method))return respond({error:'Los pagos USDT se verifican automáticamente. No los marques manualmente.'},409,cors);
    if(order.method==='mobile'&&!/^[0-9]{8}$/.test(String(order.source_phone||'')))return respond({error:'El pedido no tiene un número emisor válido.'},409,cors);
    if(['card','wallet'].includes(order.method)&&!order.payment_reference)return respond({error:'Este pedido no tiene número de operación. Verifica el ingreso con el cliente antes de continuar.'},409,cors);
    if(order.payment_status==='paid'&&order.payment_confirmed_at)return respond({ok:true,alreadyVerified:true,message:'Este pago ya estaba verificado.'},200,cors);
    const confirmedAt=new Date().toISOString();
    const confirmation=await fetch(SB+'/rest/v1/rs5_orders?id=eq.'+encodeURIComponent(order.id)+'&status=eq.pending&payment_status=eq.unpaid',{method:'PATCH',headers:{...reqHeaders(SECRET),Prefer:'return=representation'},body:JSON.stringify({payment_status:'paid',payment_confirmed_at:confirmedAt,updated_at:confirmedAt}),signal:AbortSignal.timeout(10000)});
    const confirmed=await confirmation.json().catch(()=>[]);
    if(!confirmation.ok||!Array.isArray(confirmed)||confirmed.length!==1)return respond({error:'No se confirmó el cambio de pago; actualiza el pedido antes de continuar.'},409,cors);
    const result={ok:true,verified:true,code:order.code,paymentConfirmedAt:confirmedAt};
    try{
     const offer=(await service<any[]>('/rest/v1/rs5_offers?select=delivery_kind&id=eq.'+encodeURIComponent(confirmed[0].offer_id)+'&limit=1'))[0];
     if(offer?.delivery_kind!=='topup')return respond({...result,autoDelivery:false,message:'Pago verificado. Los PIN y productos sin tipo confirmado requieren entrega individual.'},200,cors);
     const delivery=await deliverVerifiedTopup(order.code);
     const detail=await delivery.json().catch(()=>({}));
     if(!delivery.ok)return respond({...result,autoDelivery:false,message:'Pago verificado. Entrega pendiente de revisión: '+String(detail.error||'Consulta el proveedor.').slice(0,250)},200,cors);
     return respond({...result,autoDelivery:true,orderStatus:detail.orderStatus,message:detail.orderStatus==='completed'?'Pago confirmado y recarga completada.':'Pago confirmado y recarga enviada a Central One.'},200,cors);
    }catch{return respond({...result,autoDelivery:false,message:'Pago confirmado. Estado de entrega incierto; revisa Central One y no repitas la compra.'},200,cors);}
   }
   if(action==='/admin/order-status'&&req.method==='POST'){
    const raw=await req.text();if(raw.length>1200)return respond({error:'Solicitud demasiado larga'},413,cors);const b=JSON.parse(raw||'{}'),code=String(b.code||''),status=String(b.status||'');
    if(!/^RS-[A-Z0-9-]{4,36}$/.test(code)||!['completed','rejected','failed','refunded'].includes(status))return respond({error:'Datos de estado inválidos'},400,cors);
    const old=(await service<any[]>('/rest/v1/rs5_orders?select=id,status,provider_status,centralone_order_id,payment_status&code=eq.'+encodeURIComponent(code)+'&limit=1'))[0];
    if(!old)return respond({error:'Pedido no encontrado'},404,cors);
    if(status==='completed'){
     const kind=(await service<any[]>('/rest/v1/rs5_orders?select=offer_id&id=eq.'+encodeURIComponent(old.id)+'&limit=1'))[0];
     const offer=(await service<any[]>('/rest/v1/rs5_offers?select=delivery_kind&id=eq.'+encodeURIComponent(kind?.offer_id||'')+'&limit=1'))[0];
     if(offer?.delivery_kind==='pin')return respond({error:'Para completar este PIN introduce el código real desde Entregar PIN. Nunca marques como entregado sin código.'},409,cors);
    }
    if(status==='completed'&&old.centralone_order_id&&old.provider_status!=='completed')return respond({error:'Central One todavía no confirma la entrega. Consulta el estado del proveedor.'},409,cors);
    if(status==='completed'&&!old.centralone_order_id&&(old.payment_status!=='paid'||b.manualCompleted!==true))return respond({error:'Verifica el pago y confirma que realizaste la entrega antes de completar este pedido.'},409,cors);
    if(status==='rejected'&&old.payment_status!=='unpaid')return respond({error:'El pago ya fue confirmado. No rechaces este pedido; registra el reembolso con su referencia real.'},409,cors);
    if(status==='rejected'&&(old.status!=='pending'||!!old.centralone_order_id))return respond({error:'Solo se rechazan pedidos pendientes que aún no se han enviado al proveedor.'},409,cors);
    if(status==='refunded'&&(old.payment_status!=='paid'||!String(b.refundReference||'').trim()))return respond({error:'Para marcar un reembolso debes haber devuelto el dinero y registrar su referencia real.'},409,cors);
    if(status==='refunded'){
     const ref=String(b.refundReference||'').trim().slice(0,100),now=new Date().toISOString();
     await service('/rest/v1/rs5_orders?id=eq.'+encodeURIComponent(old.id),'PATCH',{status:'refunded',payment_status:'refunded',refund_reference:ref,refunded_at:now,admin_note:String(b.note||'Reembolso realizado').slice(0,500),updated_at:now});
     return respond({ok:true,status:'refunded',message:'Reembolso registrado. No se envió dinero automáticamente.'},200,cors);
    }
    await service('/rest/v1/rs5_orders?id=eq.'+encodeURIComponent(old.id),'PATCH',{status,admin_note:String(b.note||'').slice(0,500),updated_at:new Date().toISOString()});
    return respond({ok:true,status},200,cors);
   }

   if(action==='/admin/centralone/orders/status'&&req.method==='GET'){
    const key=await centralOneOrderKey();
    if(!key)return respond({connected:false,ordersRead:false,ordersWriteVerified:false,livePurchasesEnabled:false,reason:'Añade una clave API con permisos orders:read y orders:write.'},200,cors);
    try{
     await centralOneOrderRequest('/orders?limit=1',key);
     return respond({connected:true,ordersRead:true,ordersWriteVerified:false,livePurchasesEnabled:((await service<any[]>('/rest/v1/rs5_settings?select=centralone_spending_enabled&id=eq.1'))[0]?.centralone_spending_enabled===true),reason:'La escritura no puede probarse sin consumir saldo real. No se ejecutó ningún pedido.'},200,cors);
    }catch(err){
     return respond({connected:true,ordersRead:false,ordersWriteVerified:false,livePurchasesEnabled:false,reason:String(err).slice(0,180)},200,cors);
    }
   }
   if(action==='/admin/centralone/orders/connect'&&req.method==='POST'){
    const raw=await req.text();if(raw.length>750)return respond({error:'Clave demasiado larga'},413,cors);
    const b=JSON.parse(raw||'{}'),key=String(b.apiKey||'').trim();
    if(!/^co_live_[a-zA-Z0-9_-]{20,180}$/.test(key))return respond({error:'Introduce una clave co_live_ válida'},400,cors);
    // Read-only permission check; never use POST /orders to test a credential.
    try{await centralOneOrderRequest('/orders?limit=1',key)}catch(err){return respond({error:'La clave necesita orders:read. '+String(err).slice(0,100)},409,cors)}
    await service('/rest/v1/rpc/rs10_store_centralone_orders_key','POST',{p_key:key});
    return respond({ok:true,connected:true,ordersRead:true,ordersWriteVerified:false,livePurchasesEnabled:((await service<any[]>('/rest/v1/rs5_settings?select=centralone_spending_enabled&id=eq.1'))[0]?.centralone_spending_enabled===true),message:'Clave de pedidos almacenada de forma cifrada. No se ha enviado ninguna recarga.'},200,cors);
   }
   if(action==='/admin/fulfillments'&&req.method==='GET'){
    const rows=await service<any[]>('/rest/v1/rs5_fulfillments?select=order_id,provider,status,provider_order_id,provider_reference,provider_status,error_code,payment_confirmed_at,created_at,updated_at&order=updated_at.desc&limit=200');
    return respond({fulfillments:rows},200,cors);
   }
   if(action==='/admin/reconcile-order'&&req.method==='POST'){
    const raw=await req.text();if(raw.length>400)return respond({error:'Solicitud muy larga'},413,cors);
    const b=JSON.parse(raw||'{}'),id=String(b.orderId||'');
    if(!coUuid(id))return respond({error:'Pedido inválido'},400,cors);
    const fulfillment=(await service<any[]>('/rest/v1/rs5_fulfillments?select=order_id,provider_order_id,status,idempotency_key,error_code,product_key&order_id=eq.'+encodeURIComponent(id)+'&limit=1'))[0];
    if(!fulfillment)return respond({error:'No existe un intento de entrega para este pedido.'},404,cors);
    if(!coUuid(fulfillment.provider_order_id)){
     if(fulfillment.status==='needs_review'&&fulfillment.error_code==='provider_response_uncertain'){
      try{return respond(await recoverUncertainCentralOne(fulfillment),200,cors)}catch(err){return respond({error:String(err).slice(0,220)},409,cors)}
     }
     return respond({error:'Este intento no puede recuperarse automáticamente. No repitas la compra.'},409,cors);
    }
    const key=await centralOneOrderKey();if(!key)return respond({error:'Falta la clave de consulta de pedidos Central One'},409,cors);
    const data=await centralOneOrderRequest('/orders/'+encodeURIComponent(fulfillment.provider_order_id),key);
    const providerOrder=data.order||data;
    const state=String(providerOrder.status||'');
    if(!['created','confirmed','processing','completed','partially_completed','failed','cancelled'].includes(state))return respond({error:'Central One devolvió un estado desconocido'},502,cors);
    const mapped=centralOnePurchaseState(state);
    await service('/rest/v1/rs5_fulfillments?order_id=eq.'+encodeURIComponent(id),'PATCH',{status:mapped.fulfillment,provider_status:state,updated_at:new Date().toISOString()});
    await service('/rest/v1/rs5_orders?id=eq.'+encodeURIComponent(id),'PATCH',{status:mapped.order,provider_status:state,provider_last_checked_at:new Date().toISOString(),updated_at:new Date().toISOString()});
    return respond({ok:true,providerStatus:state,orderStatus:mapped.order},200,cors);
   }
   if(action==='/admin/reconcile-provider-orders'&&req.method==='POST'){
    const key=await centralOneOrderKey();
    if(!key)return respond({ok:true,checked:0,updated:0,reason:'Central One no está conectado'},200,cors);
    const candidates=await service<any[]>('/rest/v1/rs5_fulfillments?select=order_id,provider_order_id,status,provider_status,idempotency_key,error_code,product_key&provider=eq.centralone&status=in.(submitted,needs_review)&order=updated_at.asc&limit=25');
    let checked=0,updated=0,skipped=0;
    for(const fulfillment of candidates){
     if(!coUuid(fulfillment.order_id)){skipped++;continue;}
     try{
      if(!coUuid(fulfillment.provider_order_id)){
       if(fulfillment.status==='needs_review'&&fulfillment.error_code==='provider_response_uncertain'){
        const recovered=await recoverUncertainCentralOne(fulfillment);
        checked++;if(recovered.orderStatus==='completed'||recovered.orderStatus==='failed'||recovered.orderStatus==='partially_completed')updated++;
       }else skipped++;
       continue;
      }
      const data=await centralOneOrderRequest('/orders/'+encodeURIComponent(fulfillment.provider_order_id),key);
      const providerOrder=data.order||data,state=String(providerOrder.status||'').toLowerCase();
      if(!['created','confirmed','processing','completed','partially_completed','failed','cancelled'].includes(state)){skipped++;continue;}
      const current=(await service<any[]>('/rest/v1/rs5_orders?select=id,status,payment_status&id=eq.'+encodeURIComponent(fulfillment.order_id)+'&limit=1'))[0];
      if(!current||['refunded','rejected'].includes(String(current.status||''))){skipped++;continue;}
      const mapped=centralOnePurchaseState(state),now=new Date().toISOString();
      await service('/rest/v1/rs5_fulfillments?order_id=eq.'+encodeURIComponent(fulfillment.order_id),'PATCH',{status:mapped.fulfillment,provider_status:state,updated_at:now});
      await service('/rest/v1/rs5_orders?id=eq.'+encodeURIComponent(fulfillment.order_id),'PATCH',{status:mapped.order,provider_status:state,provider_last_checked_at:now,updated_at:now});
      checked++;if(mapped.order!==current.status||state!==fulfillment.provider_status)updated++;
     }catch{skipped++}
    }
    return respond({ok:true,checked,updated,skipped},200,cors);
   }
   if(action==='/admin/fulfill-order'&&req.method==='POST'){
    const raw=await req.text();if(raw.length>700)return respond({error:'Solicitud demasiado larga'},413,cors);
    const b=JSON.parse(raw||'{}'),code=String(b.code||'').trim();
    if(b.paymentVerified!==true||!/^RS-[A-Z0-9-]{4,36}$/.test(code))return respond({error:'Confirma la recepción real del pago y proporciona un código RS válido'},400,cors);
    return await deliverVerifiedTopup(code);
   }

   if(action==='/admin/centralone/status'&&req.method==='GET'){
    const connected=!!(await centralOneKey());return respond({connected,catalogCached:!!coCache,cachedProducts:coCache?.items?.length||0,updatedAt:coCache?.at||null,ordersEnabled:((await service<any[]>('/rest/v1/rs5_settings?select=centralone_spending_enabled&id=eq.1'))[0]?.centralone_spending_enabled===true)},200,cors);
   }
   if(action==='/admin/centralone/connect'&&req.method==='POST'){
    const raw=await req.text();if(raw.length>750)return respond({error:'Llave demasiado larga'},413,cors);
    const input=JSON.parse(raw||'{}'),key=String(input.apiKey||'').trim();
    if(!/^co_live_[a-zA-Z0-9_-]{20,180}$/.test(key))return respond({error:'Introduce una llave de Central One válida (co_live_...)'},400,cors);
    const test=await centralOneFetch('/ping',key);if(test.ok!==true)return respond({error:'Central One no confirmó la llave'},409,cors);
    await service('/rest/v1/rpc/rs10_store_centralone_catalog_key','POST',{p_key:key});
    coCache=null;
    return respond({ok:true,connected:true,message:'Central One conectado. La llave queda cifrada en Supabase Vault.'},200,cors);
   }
   if(action==='/admin/centralone/catalog'&&req.method==='GET'){
    const query=String(url.searchParams.get('q')||'').trim().slice(0,110).toLowerCase(),family=String(url.searchParams.get('family')||'').slice(0,100),region=String(url.searchParams.get('region')||'').trim().slice(0,50),category=String(url.searchParams.get('category')||'').trim().slice(0,60),requestedKind=String(url.searchParams.get('kind')||'topup').toLowerCase(),kind=['all','pin','topup'].includes(requestedKind)?requestedKind:'topup',offset=Math.min(5000,Math.max(0,Number(url.searchParams.get('offset')||0)||0));
    const all=await centralOneCatalog(url.searchParams.get('refresh')==='1');
    const families=Array.from(new Map(all.map(p=>[p.familyId,{id:p.familyId,name:p.familyName}])).values()).filter(f=>f.id).sort((a,b)=>a.name.localeCompare(b.name)).slice(0,250);
    const pins=(p:CentralOneItem)=>{const type=String(p.productType||'').toLowerCase(),meta=(String(p.category||'')+' '+String(p.name||'')+' '+String(p.sku||'')).toLowerCase();return ['gift_card','pin_code','pin','giftcard','gift_card_code','voucher','digital_code'].includes(type)||meta.includes(' pin')||meta.startsWith('pin')||meta.includes('gift card')||meta.includes('voucher')};
    const typed=all.filter(p=>kind==='all'||(kind==='pin'?pins(p):!pins(p)));
    const regions=Array.from(new Set(typed.filter(p=>!family||p.familyId===family).map(p=>String(p.region||'GLOBAL').trim()||'GLOBAL'))).sort((a,b)=>a.localeCompare(b));
    const categories=Array.from(new Set(typed.map(p=>String(p.category||'').trim()||'Otros'))).sort((a,b)=>a.localeCompare(b));
    const filtered=typed.filter(p=>(!family||p.familyId===family)&&(!region||String(p.region||'GLOBAL')===region)&&(!category||(String(p.category||'').trim()||'Otros')===category)&&(!query||(p.name+' '+p.sku+' '+p.familyName+' '+p.region+' '+p.category+' '+p.productType).toLowerCase().includes(query))).sort((a,b)=>a.resellerPrice-b.resellerPrice||a.name.localeCompare(b.name));
    return respond({connected:true,total:filtered.length,products:filtered.slice(offset,offset+60),families,regions,categories,nextOffset:offset+60<filtered.length?offset+60:null,cachedAt:coCache?.at||0,sort:'reseller_price_asc',kind,region,category},200,cors);
   }
   if(action==='/admin/centralone/offer'&&req.method==='POST'){
    const raw=await req.text();if(raw.length>2500)return respond({error:'Formulario demasiado largo'},413,cors);
    const b=JSON.parse(raw||'{}'),gameId=String(b.gameId||'').trim(),productId=String(b.productId||''),profit=Number(b.gainSm);
    if(!/^[a-z0-9-]{2,60}$/.test(gameId)||!coUuid(productId)||!Number.isFinite(profit)||profit<0||profit>1000000)return respond({error:'Selecciona el juego, el producto de Central One y tu ganancia en SM'},400,cors);
    const games=await service<any[]>('/rest/v1/rs5_games?select=id&id=eq.'+encodeURIComponent(gameId)+'&active=eq.true');if(!games.length)return respond({error:'Primero crea o activa el juego'},404,cors);
    const product=(await centralOneCatalog()).find(p=>p.productId===productId);
    if(!product)return respond({error:'Producto no disponible en tu catálogo Central One; actualiza la búsqueda'},409,cors);
    const pin=isProviderPin(product);
    const label=String(b.displayName||'').trim().slice(0,120)||product.name;
    const payload={game_id:gameId,name:product.name,display_name:label,provider_name:'centralone',provider_product_key:product.productId,provider_family:product.familyId,provider_region:product.region,provider_price_usdt:product.resellerPrice,gain_sm:profit,provider_target_schema:pin?[]:product.targetSchema,delivery_kind:pin?'pin':'topup',provider_in_stock:product.inStock,provider_price_updated_at:product.priceUpdatedAt,active:product.inStock===true,featured:b.featured===true,updated_at:new Date().toISOString()};
    const existing=await service<any[]>('/rest/v1/rs5_offers?select=id&provider_name=eq.centralone&provider_product_key=eq.'+encodeURIComponent(productId)+'&limit=1');
    let result:any;
    if(existing.length){result=await fetch(SB+'/rest/v1/rs5_offers?id=eq.'+encodeURIComponent(existing[0].id),{method:'PATCH',headers:{...reqHeaders(SECRET),Prefer:'return=representation'},body:JSON.stringify(payload),signal:AbortSignal.timeout(10000)});}
    else result=await fetch(SB+'/rest/v1/rs5_offers',{method:'POST',headers:{...reqHeaders(SECRET),Prefer:'return=representation'},body:JSON.stringify(payload),signal:AbortSignal.timeout(10000)});
    const saved=await result.json().catch(()=>null);if(!result.ok||!saved?.[0])throw Error('No se pudo vincular el producto: '+result.status);
    const cfg=(await service<any[]>('/rest/v1/rs5_settings?select=buy_sm_per_usdt,cup_per_sm&id=eq.1'))[0];
    const supplierCost=roundProviderCents(product.resellerPrice),sm=Math.ceil(supplierCost*Number(cfg.buy_sm_per_usdt)+profit);
    return respond({ok:true,offer:saved[0],created:existing.length===0,prices:{sm,cup:Math.ceil(sm*Number(cfg.cup_per_sm)),usdt:roundProviderCents(sm/Number(cfg.buy_sm_per_usdt)),resellerUsdt:roundProviderCents(supplierCost*1.02)},message:product.inStock?(pin?'PIN publicado con entrega manual segura desde pedidos. Requiere verificar pago y registrar un código real antes de completar.':'Oferta publicada en el catálogo.'): 'Oferta guardada sin publicar por falta de existencias.'},201,cors);
   }
   if(action==='/admin/centralone/sync'&&req.method==='POST'){
    const all=await centralOneCatalog(true),map=new Map<string,CentralOneItem>(all.map(x=>[x.productId,x]));
    const existing=await service<any[]>('/rest/v1/rs5_offers?select=id,provider_product_key,provider_price_usdt,provider_in_stock,provider_region,provider_family&provider_name=eq.centralone&limit=300');
    let updated=0,notFound=0;for(const row of existing){const x=map.get(row.provider_product_key);if(!x){notFound++;continue}if(Number(row.provider_price_usdt)===x.resellerPrice&&row.provider_in_stock===x.inStock&&row.provider_region===x.region&&row.provider_family===x.familyId)continue;
     await service('/rest/v1/rs5_offers?id=eq.'+encodeURIComponent(row.id),'PATCH',{provider_price_usdt:x.resellerPrice,provider_in_stock:x.inStock,provider_region:x.region,provider_family:x.familyId,provider_target_schema:x.targetSchema,provider_price_updated_at:x.priceUpdatedAt,updated_at:new Date().toISOString()});updated++;
    }
    return respond({ok:true,updated,notFound,checked:existing.length,message:'Precios y existencias sincronizados. Las ofertas siguen sin aceptar pedidos hasta publicar la tienda.'},200,cors);
   }
   if(action==='/admin/games'&&req.method==='GET'){
    const games=await service<any[]>('/rest/v1/rs5_games?select=id,name,category,image_url,featured,sort_order,margin_percent,active,updated_at&order=name.asc&limit=500');
    return respond({games:games.map(g=>({id:g.id,name:g.name,tag:g.category,imageUrl:g.image_url,featured:g.featured,sortOrder:g.sort_order,marginPercent:Number(g.margin_percent||0),active:g.active,updatedAt:g.updated_at}))},200,cors);
   }
   if(action==='/admin/restore-game'&&req.method==='POST'){
    const text=await req.text();if(text.length>300)return respond({error:'Solicitud demasiado grande'},413,cors);
    const b=JSON.parse(text||'{}'),id=String(b.id||'').trim();
    if(!/^[a-z0-9-]{2,60}$/.test(id))return respond({error:'Juego inválido'},400,cors);
    const res=await fetch(SB+'/rest/v1/rs5_games?id=eq.'+encodeURIComponent(id),{method:'PATCH',headers:{...reqHeaders(SECRET),Prefer:'return=representation'},body:JSON.stringify({active:true,updated_at:new Date().toISOString()}),signal:AbortSignal.timeout(10000)});
    const updated=await res.json().catch(()=>[]);
    if(!res.ok)return respond({error:'No se pudo restaurar el juego'},503,cors);
    if(!updated.length)return respond({error:'Juego no encontrado'},404,cors);
    // Existing offers remain draft/inactive until payment and fulfillment have been verified.
    return respond({ok:true,restored:true,offersRemainDraft:true},200,cors);
   }
   if(action==='/admin/offers'&&req.method==='GET')return respond({offers:await service<any[]>('/rest/v1/rs5_offers?select=id,game_id,name,display_name,provider_name,provider_product_key,provider_price_usdt,gain_sm,margin_percent,provider_family,provider_region,active,provider_in_stock&order=updated_at.desc&limit=1000')},200,cors);
   // Administrative catalog controls. All routes above require a valid Supabase
   // user JWT with app_metadata.role=refills_admin; never trust client metadata.
   const readBody=async()=>{const text=await req.text();if(text.length>4000)throw Error('Formulario demasiado largo');return JSON.parse(text||'{}')};
   const safeText=(x:unknown,max:number)=>String(x||'').trim().slice(0,max);
   const positive=(x:unknown,min:number,max:number)=>Number.isFinite(Number(x))&&Number(x)>=min&&Number(x)<=max?Number(x):null;
   if(action==='/admin/region-margin'&&req.method==='POST'){
    // Update only the exact game + region; it does not change stock, publication or provider cost.
    const b=await readBody(),gameId=safeText(b.gameId,60),region=safeText(b.region,70);
    const margin=positive(b.marginPercent,0,300);
    if(!/^[a-z0-9-]{2,60}$/.test(gameId)||!region||margin===null||!Number.isFinite(margin))
     return respond({error:'Selecciona un juego, región válida y un porcentaje entre 0 y 300.'},400,cors);
    const game=await service<any[]>('/rest/v1/rs5_games?select=id,name&id=eq.'+encodeURIComponent(gameId)+'&limit=1');
    if(game.length!==1)return respond({error:'El juego indicado no existe.'},404,cors);
    const clause='&game_id=eq.'+encodeURIComponent(gameId)+'&provider_region=eq.'+encodeURIComponent(region);
    const offers=await service<any[]>('/rest/v1/rs5_offers?select=id,margin_percent'+clause+'&limit=1000');
    if(!offers.length)return respond({error:'No hay ofertas de esa región en el juego seleccionado. No se modificó nada.'},404,cors);
    if(offers.length>=1000)return respond({error:'La región tiene demasiadas ofertas para esta actualización. Contacta soporte.'},409,cors);
    const applied=await fetch(SB+'/rest/v1/rs5_offers?game_id=eq.'+encodeURIComponent(gameId)+'&provider_region=eq.'+encodeURIComponent(region),{
      method:'PATCH',headers:{...reqHeaders(SECRET),Prefer:'return=representation'},
      body:JSON.stringify({margin_percent:margin,gain_sm:0,updated_at:new Date().toISOString()}),
      signal:AbortSignal.timeout(16000)
    });
    const rows=await applied.json().catch(()=>[]);
    if(!applied.ok||!Array.isArray(rows)||rows.length!==offers.length)
     return respond({error:'No se pudo confirmar la actualización de todos los precios. Revisa la región antes de continuar.'},502,cors);
    return respond({ok:true,gameId,region,marginPercent:margin,updated:rows.length,message:'Ganancia aplicada únicamente a '+region+' · '+rows.length+' ofertas. Los precios se recalculan al abrir el catálogo.'},200,cors);
   }
   if(action==='/admin/game-offers-bulk'&&req.method==='POST'){
    // Scope modifications to the exact family and region. Other regions stay untouched.
    const b=await readBody(),gameId=safeText(b.gameId,60),familyId=safeText(b.familyId,100),region=safeText(b.region,50),margin=positive(b.marginPercent,0,300),publish=b.publish===true;
    if(!/^[a-z0-9-]{2,60}$/.test(gameId)||!familyId||!region||margin===null)return respond({error:'Elige juego, familia, región exacta y margen entre 0 y 300 %.'},400,cors);
    const games=await service<any[]>('/rest/v1/rs5_games?select=id&id=eq.'+encodeURIComponent(gameId)+'&active=eq.true&limit=1');
    if(!games.length)return respond({error:'El juego no está activo.'},404,cors);
    const store=(await service<any[]>('/rest/v1/rs5_settings?select=accept_orders&id=eq.1'))[0];
    if(store?.accept_orders===true)return respond({error:'Pausa primero las ventas para modificar muchos precios simultáneamente.'},409,cors);
    const catalogue=await centralOneCatalog(true);
    const scoped=catalogue.filter(p=>p.familyId===familyId&&p.region===region);
    if(!scoped.length)return respond({error:'La familia y región seleccionadas no tienen productos en Central One.'},404,cors);
    const byId=new Map(scoped.map(p=>[p.productId,p]));
    const linked=await service<any[]>('/rest/v1/rs5_offers?select=id,provider_name,provider_product_key&game_id=eq.'+encodeURIComponent(gameId)+'&limit=700');
    const target=linked.filter(o=>o.provider_name==='centralone'&&byId.has(String(o.provider_product_key)));
    if(!target.length)return respond({error:'No hay ofertas vinculadas para esa familia y región. Primero importa sus productos.'},409,cors);
    let next=0,published=0,outOfStock=0;
    async function worker(){
     while(next<target.length){
      const o=target[next++],p=byId.get(String(o.provider_product_key))!;
      const visible=publish&&p.inStock;
      await service('/rest/v1/rs5_offers?id=eq.'+encodeURIComponent(o.id),'PATCH',{
       provider_price_usdt:p.resellerPrice,gain_sm:0,margin_percent:margin,
       provider_in_stock:p.inStock,provider_target_schema:isProviderPin(p)?[]:p.targetSchema,
       delivery_kind:isProviderPin(p)?'pin':'topup',provider_region:p.region,provider_family:p.familyId,
       provider_price_updated_at:p.priceUpdatedAt||new Date().toISOString(),active:visible,updated_at:new Date().toISOString()
      });
      if(visible)published++;else outOfStock++;
     }
    }
    await Promise.all([worker(),worker(),worker(),worker()]);
    return respond({ok:true,gameId,familyId,region,marginPercent:margin,updated:target.length,published,outOfStock,missing:0,skipped:linked.length-target.length,message:'Margen regional aplicado. No se alteraron las ofertas de otras regiones.'},200,cors);
   }
   if(action==='/admin/game-edit'&&req.method==='POST'){
    // Edit an existing game's presentation without changing its ID, publication state,
    // sort order, or linked provider offers. All rights are checked by the admin gateway.
    const b=await readBody(),id=safeText(b.id,60),name=safeText(b.name,90),category=safeText(b.category,70),imageUrl=safeText(b.imageUrl,500);
    if(!/^[a-z0-9-]{2,60}$/.test(id)||name.length<2||category.length<2)return respond({error:'Completa un nombre y una categoría válidos.'},400,cors);
    if(imageUrl&&!/^https:\/\/[^\s<>"']{5,500}$/i.test(imageUrl))return respond({error:'La imagen debe ser una URL HTTPS válida.'},400,cors);
    const margin=b.marginPercent===undefined?null:positive(b.marginPercent,0,300);
    if(b.marginPercent!==undefined&&(margin===null||b.marginPercent===null||b.marginPercent===''))return respond({error:'Introduce una ganancia entre 0 y 300 %.'},400,cors);
    const existing=await service<any[]>('/rest/v1/rs5_games?select=id,margin_percent&id=eq.'+encodeURIComponent(id)+'&limit=1');
    if(!existing.length)return respond({error:'Juego no encontrado'},404,cors);
    const applyAll=margin!==null&&(b.applyAllMargins===true||Number(existing[0].margin_percent||0)!==margin);
    const result=await service<any>('/rest/v1/rpc/rs21_game_edit','POST',{p_id:id,p_name:name,p_category:category,p_image:imageUrl,p_featured:b.featured===true,p_margin:margin,p_apply_all:applyAll});
    return respond({ok:true,...result,message:applyAll?'Ganancia general actualizada en '+result.updatedOffers+' ofertas.':'Juego actualizado.'},200,cors);
   }
   if(action==='/admin/game'&&req.method==='POST'){
    const b=await readBody(),id=safeText(b.id,60),name=safeText(b.name,90),category=safeText(b.category,70)||'Juegos',imageUrl=safeText(b.imageUrl,500);
    if(!/^[a-z0-9-]{2,60}$/.test(id)||name.length<2||name.length>90||category.length<2)return respond({error:'Revisa ID, nombre y categoría del juego'},400,cors);
    if(imageUrl&&!/^https:\/\/[^\s<>"']{5,500}$/i.test(imageUrl))return respond({error:'La imagen debe ser una URL HTTPS válida'},400,cors);
    const data={id,name,category,image_url:imageUrl||null,featured:b.featured===true,sort_order:b.featured===true?1:99,active:true,updated_at:new Date().toISOString()};
    const res=await fetch(SB+'/rest/v1/rs5_games?on_conflict=id',{method:'POST',headers:{...reqHeaders(SECRET),Prefer:'resolution=merge-duplicates,return=representation'},body:JSON.stringify(data)});
    if(!res.ok)throw Error('No se pudo guardar juego '+res.status);
    return respond({ok:true,game:(await res.json())[0]},200,cors);
   }
   if(action==='/admin/offer-manual'&&req.method==='POST'){
    const b=await readBody(),gameId=safeText(b.gameId,60),name=safeText(b.name,120),provider=safeText(b.provider,30)||'centralone',cost=positive(b.providerPriceUsdt,0.0001,100000),gain=positive(b.gainSm,0,1000000),productKey=safeText(b.productKey,100);
    if(!/^[a-z0-9-]{2,60}$/.test(gameId)||name.length<2||!['centralone','recargasamerica'].includes(provider)||cost===null||gain===null)return respond({error:'Completa juego, nombre, proveedor, costo USDT y ganancia SM'},400,cors);
    const games=await service<any[]>('/rest/v1/rs5_games?select=id&id=eq.'+encodeURIComponent(gameId)+'&active=eq.true');
    if(!games.length)return respond({error:'Primero crea o activa el juego'},404,cors);
    if(productKey&&provider==='centralone'&&!/^[0-9a-f]{8}-[0-9a-f-]{27,36}$/i.test(productKey))return respond({error:'El ID de Central One debe ser un UUID del catálogo'},400,cors);
    const data={game_id:gameId,name,display_name:name,provider_name:provider,provider_product_key:productKey||null,provider_price_usdt:cost,gain_sm:gain,active:false,provider_in_stock:false,provider_target_schema:[],updated_at:new Date().toISOString()};
    const res=await fetch(SB+'/rest/v1/rs5_offers',{method:'POST',headers:{...reqHeaders(SECRET),Prefer:'return=representation'},body:JSON.stringify(data)});
    if(!res.ok)throw Error('No se pudo guardar la oferta '+res.status);
    return respond({ok:true,offer:(await res.json())[0],published:false,message:'Oferta guardada como borrador hasta verificar proveedor y cobros'},201,cors);
   }
   if(action==='/admin/offer-edit'&&req.method==='POST'){
    const b=await readBody(),id=safeText(b.id,50),gain=positive(b.gainSm,0,1000000);
    if(!/^[0-9a-f-]{36}$/i.test(id)||gain===null)return respond({error:'Oferta inválida'},400,cors);
    await service('/rest/v1/rs5_offers?id=eq.'+encodeURIComponent(id),'PATCH',{gain_sm:gain,updated_at:new Date().toISOString()});
    return respond({ok:true,updated:true},200,cors);
   }
   if(action==='/admin/offer-visibility'&&req.method==='POST'){
    const body=await readBody(),id=safeText(body.id,50),visible=body.visible;
    if(!/^[0-9a-f-]{36}$/i.test(id)||typeof visible!=='boolean')return respond({error:'Datos de publicación inválidos'},400,cors);
    const existing=await service<any[]>('/rest/v1/rs5_offers?select=id,game_id,provider_name,provider_product_key,provider_in_stock,active&id=eq.'+encodeURIComponent(id)+'&limit=1');
    if(!existing.length)return respond({error:'Oferta no encontrada'},404,cors);
    const offer=existing[0];
    if(visible){
      if(offer.provider_name!=='centralone'||!coUuid(offer.provider_product_key))return respond({error:'La oferta debe estar vinculada a un producto real de Central One'},409,cors);
      const games=await service<any[]>('/rest/v1/rs5_games?select=id&id=eq.'+encodeURIComponent(offer.game_id)+'&active=eq.true&limit=1');
      if(!games.length)return respond({error:'Activa primero el juego correspondiente'},409,cors);
      const providerProduct=(await centralOneCatalog(true)).find(p=>p.productId===offer.provider_product_key);
      if(!providerProduct||!providerProduct.inStock)return respond({error:'El proveedor no confirma existencias. No se puede publicar ahora.'},409,cors);
      // Los PIN se publican como productos de codigo, nunca como recargas directas.
      await service('/rest/v1/rs5_offers?id=eq.'+encodeURIComponent(id),'PATCH',{active:true,provider_in_stock:true,provider_price_usdt:providerProduct.resellerPrice,provider_target_schema:isProviderPin(providerProduct)?[]:providerProduct.targetSchema,delivery_kind:isProviderPin(providerProduct)?'pin':'topup',provider_price_updated_at:providerProduct.priceUpdatedAt,updated_at:new Date().toISOString()});
    }else{
      await service('/rest/v1/rs5_offers?id=eq.'+encodeURIComponent(id),'PATCH',{active:false,updated_at:new Date().toISOString()});
    }
    return respond({ok:true,catalogVisible:visible,salesEnabled:false,message:visible?'Oferta visible en el catálogo. Los cobros y las recargas reales siguen desactivados.':'Oferta retirada del catálogo.'},200,cors);
   }
   if(action==='/admin/delete-game'&&req.method==='POST'){
    const b=await readBody(),id=safeText(b.id,60);if(!/^[a-z0-9-]{2,60}$/.test(id)||b.permanent!==true)return respond({error:'Solicitud de eliminación permanente inválida'},400,cors);
    const orders=await service<any[]>('/rest/v1/rs5_orders?select=id&game_id=eq.'+encodeURIComponent(id)+'&limit=1');
    if(orders.length)return respond({error:'No se puede eliminar: este juego tiene pedidos asociados. Deben conservarse los registros de transacciones.'},409,cors);
    const offered=await service<any[]>('/rest/v1/rs5_offers?select=id&game_id=eq.'+encodeURIComponent(id)+'&limit=500');
    for(const offer of offered){const linked=await service<any[]>('/rest/v1/rs5_orders?select=id&offer_id=eq.'+encodeURIComponent(offer.id)+'&limit=1');if(linked.length)return respond({error:'Hay pedidos vinculados a una oferta de este juego'},409,cors)}
    // Foreign keys also prevent deletion if an order is created between the check and delete.
    await service('/rest/v1/rs5_offers?game_id=eq.'+encodeURIComponent(id),'DELETE');
    await service('/rest/v1/rs5_games?id=eq.'+encodeURIComponent(id),'DELETE');
    return respond({ok:true,deleted:true,deletedOffers:offered.length},200,cors);
   }
   if(action==='/admin/delete-offer'&&req.method==='POST'){
    const b=await readBody(),id=safeText(b.id,50);if(!/^[0-9a-f-]{36}$/i.test(id)||b.permanent!==true)return respond({error:'Solicitud de eliminación permanente inválida'},400,cors);
    const orders=await service<any[]>('/rest/v1/rs5_orders?select=id&offer_id=eq.'+encodeURIComponent(id)+'&limit=1');
    if(orders.length)return respond({error:'No se puede eliminar: la oferta tiene pedidos registrados.'},409,cors);
    await service('/rest/v1/rs5_offers?id=eq.'+encodeURIComponent(id),'DELETE');
    return respond({ok:true,deleted:true},200,cors);
   }
   if(action==='/admin/cash-usd-rate'&&req.method==='POST'){
    const raw=await req.text();if(raw.length>1000)return respond({error:'Solicitud demasiado larga'},413,cors);
    const b=JSON.parse(raw||'{}'),rate=Number(b.cashUsdCupRate);
    if(!Number.isFinite(rate)||rate<0.01||rate>1000000||Math.abs(rate*100-Math.round(rate*100))>1e-6)return respond({error:'Introduce una tasa positiva con un máximo de dos decimales.'},400,cors);
    await service('/rest/v1/rs5_settings?id=eq.1','PATCH',{cash_usd_cup_rate:Math.round(rate*100)/100,updated_at:new Date().toISOString()});
    return respond({ok:true,cashUsdCupRate:Math.round(rate*100)/100,message:'Tasa USD efectivo guardada.'},200,cors);
   }
   if(action==='/admin/settings'&&req.method==='GET'){
    const data=(await service<any[]>('/rest/v1/rs5_settings?select=mobile_phone,wallet_phone,card_number,confirm_phone,store_usdt_wallet_enabled,store_usdt_wallet_address,transfermovil_auto_enabled,mitransfer_auto_enabled,support_email,support_whatsapp,operator_name&id=eq.1'))[0];
    if(!data)return respond({error:'Configuración de la tienda no encontrada'},404,cors);
    return respond({config:{mobilePhone:data.mobile_phone||'',walletPhone:data.wallet_phone||'',cardNumber:data.card_number||'',confirmPhone:data.confirm_phone||'',storeUsdtWalletEnabled:data.store_usdt_wallet_enabled===true,storeUsdtWalletAddress:data.store_usdt_wallet_address||'',transfermovilAutoEnabled:data.transfermovil_auto_enabled===true,mitransferAutoEnabled:data.mitransfer_auto_enabled===true,supportEmail:data.support_email||'',supportWhatsapp:data.support_whatsapp||'',operatorName:data.operator_name||''}},200,cors);
   }
   if(action==='/admin/settings'&&req.method==='POST'){
    const b=await readBody(),rate=positive(b.buySmPerUsdt,0.01,1000000),cup=positive(b.cupPerSm,0.01,1000000),fee=positive(b.cardFee,0,100),planDays=positive(b.planDays,1,365);
    if(rate===null||cup===null||fee===null||planDays===null||!Number.isInteger(planDays))return respond({error:'Revisa las tasas y duración del plan'},400,cors);
    const p=String(b.mobilePhone||''),w=String(b.walletPhone||''),c=String(b.cardNumber||''),confirm=String(b.confirmPhone||''),storeWallet=String(b.storeUsdtWalletAddress||'').trim(),storeWalletEnabled=b.storeUsdtWalletEnabled===true;
    if(!/^[0-9]{8}$/.test(p)||w&&!/^[0-9]{8}$/.test(w)||c.length<8||c.length>40||!/^[0-9]{8}$/.test(confirm)||storeWallet&&!/^0x[0-9a-f]{40}$/i.test(storeWallet))return respond({error:'Revisa teléfono, monedero, tarjeta y dirección USDT BEP-20'},400,cors);
    if(storeWalletEnabled&&!/^0x[0-9a-f]{40}$/i.test(storeWallet))return respond({error:'Para activar USDT wallet propia debes introducir una dirección BEP-20 válida.'},400,cors);
    const email=String(b.supportEmail||'').trim().toLowerCase(),whatsapp=String(b.supportWhatsapp||'').replace(/[+\s()-]/g,''),operator=String(b.operatorName||'').trim();if((email&&(!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)||email.length>150))||(whatsapp&&!/^[1-9]\d{7,14}$/.test(whatsapp))||operator.length>130)return respond({error:'Revisa el correo, WhatsApp internacional y nombre del operador'},400,cors);
    const plan=b.planPrice===null||b.planPrice===''?null:positive(b.planPrice,0.01,10000);if(b.planPrice!==null&&b.planPrice!==''&&plan===null)return respond({error:'Precio del plan inválido'},400,cors);
    await service('/rest/v1/rs5_settings?id=eq.1','PATCH',{buy_sm_per_usdt:rate,cup_per_sm:cup,card_fee_pct:fee,mobile_phone:p,wallet_phone:w||null,card_number:c,confirm_phone:confirm,store_usdt_wallet_address:storeWallet||null,store_usdt_wallet_enabled:storeWalletEnabled,reseller_plan_price_usdt:plan,reseller_plan_days:planDays,support_email:email||null,support_whatsapp:whatsapp||null,operator_name:operator||null,updated_at:new Date().toISOString()});
    return respond({ok:true,message:'Tasas guardadas. Los pagos siguen bloqueados hasta su verificación.'},200,cors);
   }

   return respond({error:'Acción administrativa no disponible hasta verificar el proceso de compras y pagos.'},503,cors);
  }
  if(req.method!=='GET')return respond({error:'Operación de compra o pago no habilitada. No envíes dinero hasta la activación verificada.'},503,cors);
  return respond({error:'Ruta no encontrada'},404,cors);
 }catch(e){console.error('rs10 edge failure',String(e));return respond({error:'Servicio temporalmente no disponible'},503,cors)}
});
