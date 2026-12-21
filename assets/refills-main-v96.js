/* Refills Shop v50 — frontend, pedidos y catálogo sin datos de demostración */


(()=>{'use strict';
const pictures=Object.freeze({}); // El catálogo en producción utiliza imágenes remotas; se retiraron las fotos demo incrustadas.
const I=(name,cls='')=>`<svg class="svg ${cls}" aria-hidden="true"><use href="#i-${name}"></use></svg>`;
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money=n=>Math.round(n).toLocaleString('es-ES');
const entry=(id,name,category,photo,offers,desc='',region='Global')=>({id,name,category,photo,offers:offers.map(([title,cup,bonus=''])=>({title,cup,bonus})),desc,region});
const ITEMS=[];
const labels={inicio:'Inicio',recargas:'Recargas',gift:'Gift Cards',pedidos:'Pedidos',perfil:'Perfil',revendedores:'Mayoristas',admin:'Administración',login:'Entrar'};
const icons={inicio:'home',recargas:'game',gift:'gift',pedidos:'file',perfil:'user',revendedores:'wallet',admin:'shield',login:'user'};
/* Los productos publicados provienen exclusivamente de Supabase; no cargar precios ni artículos de ejemplo. */
const getStored=(key,fallback)=>{try{return JSON.parse(localStorage.getItem('refills_shop_'+key)??localStorage.getItem('refills_mock_'+key))??fallback}catch{return fallback}};
const save=(key,data)=>{try{localStorage.setItem('refills_shop_'+key,JSON.stringify(data))}catch{}};
const RS_NOTICE_TTL=86400000;
(function pruneLocalNoticeState(){
 try{
  const last=Number(localStorage.getItem('refills_shop_changes_seen_at')||0);
  if(!last||Date.now()-last>=RS_NOTICE_TTL){
   localStorage.removeItem('refills_shop_changesSeen');
   localStorage.removeItem('refills_mock_changesSeen');
   localStorage.removeItem('refills_shop_changes_seen_at');
  }
 }catch{}
})();
/* El catálogo antiguo guardado en localStorage no se reintroduce. */
const s={page:'inicio',authMode:'login',guestMode:false,authCountry:getStored('authCountry','+53'),authBusy:false,authError:'',rememberSession:(()=>{try{return localStorage.getItem('refills_shop_remember_session')!=='false'}catch{return true}})(),afterAuthPage:'inicio',authSession:null,profile:null,member:false,resellerPortal:null,resellerLoading:false,wholesalePrices:{},resellerOrders:[],resellerDeposits:[],resellerCurrency:'USDT',resellerDepositCurrency:'USDT',resellerDepositMethod:'USDT',resellerDepositStage:'methods',detailId:null,search:'',filter:'todos',offerGroup:'recargas',regionChoice:null,playerTargets:{},playerCheck:null,resellerPreview:null,resellerPreviewTier:'free',sort:'name',payment:'sm',selected:0,player:'',checkoutSession:null,qty:1,modal:null,usdtPayment:null,recentTopups:[],recentTopupsLoaded:false,recentTopupsExpanded:false,changes:[],changesLoaded:false,changesLastSeen:getStored('changesSeen',0),changesLastToast:0, nickname:getStored('nickname','Invitado'),favorites:getStored('favs',[]),orders:[],showFavs:false,selectedOrder:null, role:(window.REFILLS_SESSION&&window.REFILLS_SESSION.role)||'guest', user:(window.REFILLS_SESSION&&window.REFILLS_SESSION.user)||null,
rates:getStored('rates',{usdtSm:300,smCup:3,gainSM:0}), adminTab:'resumen',
adminOrders:getStored('adminOrders',[]), reseller:getStored('reseller',{plan:null,wallet:{USDT:0,CUP:0,SM:0},ledger:[]}),
paymentConfig:getStored('paymentConfig',{smReceiver:'',cupCard:'',cupConfirmPhone:'',usdtAddress:'',usdtEnabled:false,whatsappNumber:''}),
checkoutStep:1,checkoutProof:'',checkoutSource:'',checkoutMethod:'CUP',paymentReturnModal:null,
adminUsers:getStored('adminUsers',[]), resellerPlans:getStored('resellerPlans',[
{name:'Gratis',margin:7,price:0,days:0},{name:'Level 2',margin:4,price:.8,days:15},{name:'Level 3',margin:2,price:1.5,days:15}])};

/* REFILLS SHOP v51 · Avisos verificados para pedidos, catálogo y cuenta. */
const rsNotice={
 uid:null,items:[],seenAt:0,orderState:{},orderReady:false,resellerState:{},resellerReady:false,
 soundEnabled:getStored('notice_sound',true)===true,
 smoothMode:getStored('smooth_mode',true)!==false,
 audio:null,audioUnlocked:false,lastSoundAt:0,sequence:0,
 publicSeenId:(()=>{try{return Number(localStorage.getItem('refills_shop_public_event_last_v51')||0)}catch{return 0}})(),
 publicReady:false,pollOrders:null,pollReseller:null,pollChanges:null
};
const rsNoticeStoreKey=uid=>'refills_shop_account_notices_v51_'+uid;
function rsNoticeAccount(){
 const uid=String(s.user?.id||'');
 if(!uid){rsNotice.uid=null;rsNotice.items=[];rsNotice.orderState={};rsNotice.orderReady=false;rsNotice.resellerState={};rsNotice.resellerReady=false;return}
 if(rsNotice.uid===uid)return;
 rsNotice.uid=uid;
 let data={};
 try{data=JSON.parse(localStorage.getItem(rsNoticeStoreKey(uid))||'{}')||{}}catch{}
 rsNotice.items=Array.isArray(data.items)?data.items.filter(x=>x&&['completed','warning','payment','wallet'].includes(x.kind)&&typeof x.title==='string'&&Number.isFinite(Number(x.ts))).slice(0,55):[];
 rsNotice.seenAt=Number(data.seenAt||0);
 rsNotice.orderState=data.orderState&&typeof data.orderState==='object'?data.orderState:{};
 rsNotice.orderReady=Object.keys(rsNotice.orderState).length>0;
 rsNotice.resellerState=data.resellerState&&typeof data.resellerState==='object'?data.resellerState:{};
 rsNotice.resellerReady=Object.keys(rsNotice.resellerState).length>0;
}
function rsSaveNotices(){
 if(!rsNotice.uid)return;
 try{localStorage.setItem(rsNoticeStoreKey(rsNotice.uid),JSON.stringify({
  items:rsNotice.items.slice(0,50),seenAt:rsNotice.seenAt,
  orderState:rsNotice.orderState,resellerState:rsNotice.resellerState
 }))}catch{}
}
function rsUnreadNotices(){
 return rsNotice.items.filter(x=>Number(x.ts)>rsNotice.seenAt).length;
}
function rsMarkNoticesRead(){
 const now=Date.now();rsNotice.seenAt=now;
 s.changesLastSeen=Math.max(Number(s.changesLastSeen||0),Number(s.changes?.[0]?.id||0));
 save('changesSeen',s.changesLastSeen);
 try{localStorage.setItem('refills_shop_changes_seen_at',String(now))}catch{}
 rsSaveNotices();updateChangeBadge();
}
function rsUnlockNoticeSound(){
 if(!rsNotice.soundEnabled)return;
 const Context=window.AudioContext||window.webkitAudioContext;
 if(!Context)return;
 try{
  if(!rsNotice.audio)rsNotice.audio=new Context();
  if(rsNotice.audio.state==='suspended')void rsNotice.audio.resume().then(()=>{rsNotice.audioUnlocked=true}).catch(()=>{});
  else rsNotice.audioUnlocked=true;
 }catch{}
}
function rsPlayNoticeSound(kind='message'){
 if(!rsNotice.soundEnabled||!rsNotice.audio||rsNotice.audio.state!=='running')return;
 const now=Date.now();
 if(now-rsNotice.lastSoundAt<900)return;
 rsNotice.lastSoundAt=now;
 try{
  const ctx=rsNotice.audio;
  const sequence=kind==='completed'?[660,830,1046]:kind==='warning'?[500,350]:[670,790];
  const start=ctx.currentTime+.018;
  sequence.forEach((freq,i)=>{
   const osc=ctx.createOscillator(),gain=ctx.createGain(),t=start+i*.135;
   osc.type='sine';osc.frequency.value=freq;
   gain.gain.setValueAtTime(.0001,t);
   gain.gain.exponentialRampToValueAtTime(.095,t+.018);
   gain.gain.exponentialRampToValueAtTime(.0001,t+.115);
   osc.connect(gain);gain.connect(ctx.destination);
   osc.start(t);osc.stop(t+.128);
  });
 }catch(error){console.warn('Sonido Refills:',error?.message||error)}
}
function rsSystemNotice(title,detail,id,kind='order'){
 if(typeof Notification==='undefined'||Notification.permission!=='granted')return;
 const options={body:String(detail||'').slice(0,160),icon:'/REFILLSHOP/assets/refills-app-192.png',
  badge:'/REFILLSHOP/assets/refills-app-192.png',tag:'refills-'+String(id).slice(0,65),renotify:false,
  data:{url:kind==='support'?'/REFILLSHOP/#cuenta':kind==='wallet'||kind==='membership'?'/REFILLSHOP/#revendedores':kind==='store'?'/REFILLSHOP/#recargas':'/REFILLSHOP/#pedidos'}};
 if('serviceWorker' in navigator){
  void navigator.serviceWorker.getRegistration('/REFILLSHOP/').then(reg=>{
   if(reg?.showNotification)return reg.showNotification(title,options);
   if(!/Android/i.test(navigator.userAgent))new Notification(title,options);
  }).catch(()=>{});
 }else if(!/Android/i.test(navigator.userAgent)){
  try{new Notification(title,options)}catch{}
 }
}
function rsAddNotice(kind,title,detail,sound='message'){
 if(!s.user)return;
 // La campana y los sonidos se reservan para pagos, entregas e incidencias.
 if(!['completed','warning','payment','wallet'].includes(kind))return;
 rsNoticeAccount();
 const ts=Date.now(),id=String(ts)+'-'+(++rsNotice.sequence);
 const notice={id,kind:String(kind||'store').slice(0,30),title:String(title||'Refills Shop').slice(0,120),
  detail:String(detail||'').slice(0,230),ts};
 rsNotice.items.unshift(notice);
 rsNotice.items=rsNotice.items.slice(0,50);
 rsSaveNotices();
 updateChangeBadge();
 if(s.modal==='alerts'&&document.activeElement?.tagName!=='BUTTON')modal();
 if(sound!=='silent')rsPlayNoticeSound(sound);
 if(sound!=='silent')rsSystemNotice(notice.title,notice.detail,id,kind);
 if(kind==='completed')toast(notice.title+' · '+notice.detail);
}
function rsTrackOrders(list){
 if(!s.user)return;
 rsNoticeAccount();
 const next={...rsNotice.orderState},wasReady=rsNotice.orderReady;
 let shown=0;
 for(const o of list.slice(0,100)){
  const key=String(o.id||o.ref||'');if(!key)continue;
  const current={status:String(o.status||''),payment:String(o.paymentStatus||'')};
  const previous=next[key];
  next[key]=current;
  if(!wasReady||!previous||shown>=4)continue;
  const code=String(o.ref||'').slice(0,32);
  const game=String(o.gameName||'Producto digital').slice(0,70);
  if(previous.status!==current.status){
   if(current.status==='completed'){
    try{window.RefillsAndroid?.orderEvent('completed')}catch{}rsAddNotice('completed','Recarga completada',game+' · Pedido '+code,'completed');shown++;if(s.page==='pedidos'&&!s.modal){s.selectedOrder=code;s.modal='order';}
   }else if(['failed','rejected','cancelled','refunded'].includes(current.status)){
    rsAddNotice('warning','Revisa tu pedido',game+' · Pedido '+code+' · '+clientOrderStatus(current.status).label,'warning');shown++;
   }
  }
  if(previous.payment!==current.payment&&current.payment==='paid'&&current.status!=='completed'&&shown<4){
   try{window.RefillsAndroid?.orderEvent('payment')}catch{}rsAddNotice('payment','Pago confirmado',game+' · Pedido '+code,'message');shown++;
  }
 }
 rsNotice.orderState=Object.fromEntries(Object.entries(next).slice(-150));
 rsNotice.orderReady=true;rsSaveNotices();
}
function rsTrackReseller(orders=[],deposits=[],wallet=null,plan=''){
 if(!s.user)return;
 rsNoticeAccount();
 const next={orders:{},deposits:{},wallet:wallet&&typeof wallet==='object'?wallet:{},plan:String(plan||'')};
 for(const o of orders.slice(0,90)){const id=String(o.id||o.code||'');if(id)next.orders[id]=String(o.status||'')}
 for(const d of deposits.slice(0,90)){const id=String(d.id||d.code||'');if(id)next.deposits[id]=String(d.status||'')}
 const last=rsNotice.resellerState;
 if(rsNotice.resellerReady){
  let shown=0;
  for(const o of orders.slice(0,90)){
   const id=String(o.id||o.code||'');const a=last.orders?.[id],b=next.orders[id];
   if(a&&a!==b&&shown<3){
    if(b==='completed'){rsAddNotice('completed','Pedido mayorista completado','Tu pedido de revendedor fue entregado.','completed');shown++}
    else if(['failed','rejected','cancelled'].includes(b)){rsAddNotice('warning','Pedido mayorista con incidencia','Consulta el historial mayorista.','warning');shown++}
   }
  }
  for(const d of deposits.slice(0,90)){
   const id=String(d.id||d.code||'');const a=last.deposits?.[id],b=next.deposits[id];
   if(a&&a!==b&&shown<4){
    if(['approved','completed','credited'].includes(b)){rsAddNotice('wallet','Depósito acreditado','Tu monedero de revendedor se ha actualizado.','completed');shown++}
    else if(['rejected','failed'].includes(b)){rsAddNotice('warning','Depósito no aprobado','Revisa tu solicitud de depósito.','warning');shown++}
   }
  }
  // Los depósitos confirmados ya generan su propio aviso; no duplicar por saldo.
 }
 rsNotice.resellerState=next;rsNotice.resellerReady=true;rsSaveNotices();
}
async function rsPollResellerEvents(){
 if(!s.user||!s.member||rsNotice.pollReseller)return;
 const uid=s.user.id;
 rsNotice.pollReseller=(async()=>{
  try{
   const [orders,deposits,portal]=await Promise.all([
    edgeRequest('rs12-reseller','/orders',{auth:true}),
    edgeRequest('rs12-reseller','/wallet/deposits',{auth:true}),
    edgeRequest('rs12-reseller','/portal',{auth:true})
   ]);
   if(s.user?.id!==uid)return;
   const items=Array.isArray(orders?.orders)?orders.orders:[];
   const funds=Array.isArray(deposits?.deposits)?deposits.deposits:[];
   const tier=String(portal?.membership?.planTier||'free');
   const plan=tier==='level2'?'Level 2':tier==='level3'?'Level 3':'Gratis';
   const wallet=portal?.wallet||s.reseller?.wallet||{};
   s.reseller={...s.reseller,plan,wallet:{USDT:Number(wallet.USDT||0),CUP:Number(wallet.CUP||0),SM:Number(wallet.SM||0)}};
   s.resellerOrders=items;s.resellerDeposits=funds;
   rsTrackReseller(items,funds,s.reseller.wallet,plan);
   if(s.page==='revendedores'&&!s.modal)render();
  }catch(error){console.warn('Avisos mayoristas:',error?.message||error)}
 })().finally(()=>{rsNotice.pollReseller=null});
 return rsNotice.pollReseller;
}
async function rsRequestSystemNotices(){
 if(window.RefillsAndroid?.enable){try{window.RefillsAndroid.enable();toast('Activa las notificaciones en los permisos de la APK.');}catch{}if(s.modal==='alerts')modal();return}
 if(typeof Notification==='undefined'){toast('Tu navegador no admite avisos de sistema. La campana seguirá funcionando.');return}
 if(!window.isSecureContext){toast('Los avisos necesitan conexión HTTPS.');return}
 try{
  const permission=await Notification.requestPermission();
  if(permission==='granted')toast('Avisos del teléfono activados mientras Refills Shop esté abierta.');
  else toast('El permiso no está activo. Puedes consultar los avisos en la campana.');
 }catch{toast('No se pudo activar el permiso de avisos en este navegador.')}
 if(s.modal==='alerts')modal();
}
function rsNotificationModal(){
 const personal=rsNotice.items.map(n=>({...n,category:['completed','order','payment'].includes(n.kind)?'Mis pedidos':['wallet','membership'].includes(n.kind)?'Mi cuenta':'Aviso'}));
 const items=personal.sort((a,b)=>b.ts-a.ts).slice(0,45);
 const nativeNotices=!!window.RefillsAndroid?.enable;
 const permission=nativeNotices?'native':typeof Notification==='undefined'?'unsupported':Notification.permission;
 return modalTitle('Notificaciones','Solo pagos, entregas e incidencias importantes')+
  '<section class="rs-notify-center">'+
   '<div class="rs-notify-controls">'+
    '<button type="button" class="btn secondary small" data-action="rs-notice-sound">'+I(rsNotice.soundEnabled?'bell':'settings','tiny')+' Sonidos: '+(rsNotice.soundEnabled?'Sí':'No')+'</button>'+
    '<button type="button" class="btn secondary small" data-action="rs-notice-system" '+(permission==='unsupported'||permission==='denied'?'disabled':'')+'>'+I('bell','tiny')+' '+(permission==='granted'?'Avisos permitidos':'Activar avisos del móvil')+'</button>'+
    '<button type="button" class="btn ghost small" data-action="rs-notice-refresh">Actualizar</button>'+
    '<button type="button" class="btn ghost small" data-action="rs-notice-smooth">'+(rsNotice.smoothMode?'Modo fluido: Sí':'Modo fluido: No')+'</button>'+
   '</div>'+
   '<p class="rs-notify-caption">Las ofertas y novedades siguen en Inicio. Estos avisos se actualizan con la web abierta; los sonidos requieren que hayas tocado la pantalla.</p>'+
   (permission==='denied'?'<p class="rs-notify-denied">Android/Chrome bloqueó los avisos de sistema. Puedes cambiarlo desde los permisos del sitio.</p>':'')+
   (items.length?'<div class="rs-notify-items">'+items.map(n=>{
    const isNew=Number(n.ts)>rsNotice.seenAt;
    const link=n.category==='Mis pedidos'?'pedidos':n.category==='Mi cuenta'?'revendedores':null;
    return '<article class="rs-notify-item '+(isNew?'unread':'')+'"><div class="rs-notify-symbol">'+I(n.kind==='completed'?'check':n.kind==='warning'?'info':n.kind==='wallet'?'wallet':n.kind==='payment'?'credit':n.kind==='offer_new'?'plus':'bell','tiny')+'</div><div class="rs-notify-item-copy"><div class="rs-notify-item-top"><span>'+esc(n.category)+'</span><small>'+esc(formatShopDateTime(n.ts))+'</small></div><strong>'+esc(n.title)+'</strong><p>'+esc(n.detail)+'</p>'+(link?'<button type="button" data-action="rs-notice-open" data-page="'+link+'">Ver '+(link==='pedidos'?'pedido':'cuenta')+' '+I('arrow','tiny')+'</button>':'')+'</div></article>';
   }).join('')+'</div>':'<div class="rs-notify-empty">'+I('bell')+'<h3>No hay avisos importantes</h3><p>Los pagos y el estado de tus pedidos aparecerán aquí.</p></div>')+
  '</section>';
}
function rsMeasureFPS(){
 const el=document.getElementById('rs-fps-result');
 if(!el)return;
 if(document.visibilityState!=='visible'){el.textContent='Abre la app en primer plano para medir la fluidez.';return}
 el.textContent='Midiendo durante 2 segundos…';
 const start=performance.now();let count=0,prev=0,missed=0;
 const frame=t=>{
  if(document.visibilityState!=='visible')return;
  if(prev>0&&t-prev>34)missed++;
  prev=t;count++;
  if(t-start<2000){requestAnimationFrame(frame);return}
  const rate=Math.round((count-1)*1000/Math.max(1,t-start));
  const target=document.getElementById('rs-fps-result');
  if(target)target.textContent='Pantalla: ~'+rate+' FPS observados · '+missed+' pausas de más de 34 ms. No se pueden forzar 90 Hz en pantallas de 60 Hz.';
 };
 requestAnimationFrame(frame);
}
function rsApplyPerformancePreference(){
 document.body.classList.toggle('rs-lite-motion',rsNotice.smoothMode);
 document.body.classList.toggle('rs-mobile-fast',matchMedia('(max-width: 900px), (pointer: coarse), (prefers-reduced-motion: reduce)').matches);
}

const itemBy=id=>ITEMS.find(g=>g.id===id),isRobloxUsernameGame=game=>!!game&&(/roblox/i.test(String(game.id||''))||/roblox/i.test(String(game.name||''))),photo=g=>(g?.imageUrl&&/^https:\/\//i.test(g.imageUrl)?g.imageUrl:pictures[g?.photo]||REFILLS_WALLET_MARK),minPrice=g=>Math.min(...(g.offers||[]).map(o=>Number(o.cup)||Infinity));
/* Autenticación de Refills Shop: reutiliza los alias telefónicos de la web anterior. */
const RS_SUPABASE_URL='https://kcgjlnymhmxylrjchcvl.supabase.co';
const RS_SUPABASE_KEY='sb_publishable_sGK_1a5Tp8gY83KI8wiSZg_LP5uxGdc';
const RS_AUTH_STORE='refills_shop_supabase_session_v1';
const RS10_BASE=RS_SUPABASE_URL+'/functions/v1/rs10-api';
const RS12_BASE=RS_SUPABASE_URL+'/functions/v1/rs12-reseller';
const RS_COUNTRIES=[
 ['+53','Cuba +53'],['+1','Estados Unidos / Canadá +1'],['+52','México +52'],['+57','Colombia +57'],
 ['+58','Venezuela +58'],['+34','España +34'],['+54','Argentina +54'],['+55','Brasil +55'],
 ['+56','Chile +56'],['+51','Perú +51'],['+593','Ecuador +593'],['+507','Panamá +507'],
 ['+44','Reino Unido +44'],['+33','Francia +33'],['+49','Alemania +49'],['+39','Italia +39'],
 ['+351','Portugal +351'],['+598','Uruguay +598'],['+595','Paraguay +595'],['+591','Bolivia +591'],
 ['+506','Costa Rica +506'],['+503','El Salvador +503'],['+502','Guatemala +502'],['+504','Honduras +504'],
 ['+505','Nicaragua +505'],['+509','Haití +509'],['+31','Países Bajos +31'],['+32','Bélgica +32'],
 ['+353','Irlanda +353'],['+61','Australia +61'],['+64','Nueva Zelanda +64'],['+971','Emiratos Árabes +971']
];
function authStoredSession(){
 try{
  const own=JSON.parse(localStorage.getItem(RS_AUTH_STORE)||'null');
  if(own?.access_token&&own?.refresh_token){s.rememberSession=true;return own}
  const old=JSON.parse(localStorage.getItem('sb-kcgjlnymhmxylrjchcvl-auth-token')||'null');
  const legacy=old?.currentSession||old?.session||old;
  if(legacy?.access_token&&legacy?.refresh_token){s.rememberSession=true;return legacy}
  const tab=JSON.parse(sessionStorage.getItem(RS_AUTH_STORE)||'null');
  if(tab?.access_token&&tab?.refresh_token){s.rememberSession=false;return tab}
  return null;
 }catch{return null}
}
function saveAuthSession(data,remember=s.rememberSession!==false){
 const expiresAt=Number(data.expires_at||0)||Math.floor(Date.now()/1000)+Number(data.expires_in||3600);
 s.authSession={...data,expires_at:expiresAt};s.rememberSession=!!remember;
 try{
  localStorage.setItem('refills_shop_remember_session',String(s.rememberSession));
  if(s.rememberSession){
   localStorage.setItem(RS_AUTH_STORE,JSON.stringify(s.authSession));
   localStorage.setItem('sb-kcgjlnymhmxylrjchcvl-auth-token',JSON.stringify(s.authSession));
   sessionStorage.removeItem(RS_AUTH_STORE);
  }else{
   localStorage.removeItem(RS_AUTH_STORE);localStorage.removeItem('sb-kcgjlnymhmxylrjchcvl-auth-token');
   sessionStorage.setItem(RS_AUTH_STORE,JSON.stringify(s.authSession));
  }
 }catch{}
 return s.authSession;
}
function clearAuthSession(){window.RSWorkAlerts?.stop();
 s.authSession=null;
 try{localStorage.removeItem(RS_AUTH_STORE);localStorage.removeItem('sb-kcgjlnymhmxylrjchcvl-auth-token');sessionStorage.removeItem(RS_AUTH_STORE);sessionStorage.removeItem('sb-kcgjlnymhmxylrjchcvl-auth-token')}catch{}
}
async function rsTimedFetch(url,options={},timeout=20000){
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),timeout);
 try{return await fetch(url,{...options,signal:controller.signal});}finally{clearTimeout(timer);}
}
async function authRequest(path,{method='GET',body,token}={}){
 const headers={apikey:RS_SUPABASE_KEY,Accept:'application/json'};
 if(body!==undefined)headers['Content-Type']='application/json';
 if(token)headers.Authorization='Bearer '+token;
 let response;
 try{response=await rsTimedFetch(RS_SUPABASE_URL+path,{method,headers,body:body===undefined?undefined:JSON.stringify(body),credentials:'omit',cache:'no-store'})}
 catch{if(method==='GET'){try{response=await rsTimedFetch(RS_SUPABASE_URL+path,{method,headers,credentials:'omit',cache:'no-store'});}catch{throw Error('No se pudo conectar con el servicio de cuentas. Revisa la VPN o intenta otra red.');}}else throw Error('No se confirmó la conexión con el servicio de cuentas. Inténtalo de nuevo.');}
 const data=await response.json().catch(()=>({}));
 if(!response.ok){const err=new Error(data.msg||data.message||data.error_description||data.error||'No se pudo completar la autenticación.');err.status=response.status;throw err}
 return data;
}
let rsSessionRefresh=null;
async function validAuthSession(){
 if(!s.authSession)s.authSession=authStoredSession();
 let session=s.authSession;
 if(!session?.access_token||!session?.refresh_token)return null;
 if(Number(session.expires_at||0)<Math.floor(Date.now()/1000)+90){
  if(!rsSessionRefresh)rsSessionRefresh=(async()=>{try{const refreshed=await authRequest('/auth/v1/token?grant_type=refresh_token',{method:'POST',body:{refresh_token:session.refresh_token}});return saveAuthSession(refreshed);}catch(error){if([400,401,403].includes(error?.status)){clearAuthSession();return null;}if(Number(session.expires_at||0)>Math.floor(Date.now()/1000)+5)return session;throw Error('No se pudo renovar la sesión. Comprueba tu conexión y vuelve a iniciar sesión.');}})().finally(()=>{rsSessionRefresh=null;});
  session=await rsSessionRefresh;
 }
 return session;
}
async function edgeRequest(service,path,{method='GET',body,auth=true}={}){
 const base=({'rs10-api':RS10_BASE,'rs12-reseller':RS12_BASE,'rs15-engagement':RS_SUPABASE_URL+'/functions/v1/rs15-engagement','rs23-reviews':RS_SUPABASE_URL+'/functions/v1/rs23-reviews','rs32-support':RS_SUPABASE_URL+'/functions/v1/rs32-support','rs40-staff':RS_SUPABASE_URL+'/functions/v1/rs40-staff','rs28-assistant':RS_SUPABASE_URL+'/functions/v1/rs28-assistant'})[service];
 if(!base)throw Error('Servicio de Refills Shop no reconocido.');
 const headers={apikey:RS_SUPABASE_KEY,Accept:'application/json'};
 if(body!==undefined)headers['Content-Type']='application/json';
 if(auth){
  const session=await validAuthSession();
  if(!session?.access_token)throw Error('Tu sesión expiró. Inicia sesión otra vez.');
  headers.Authorization='Bearer '+session.access_token;
 }
 let response;
 try{response=await rsTimedFetch(base+path,{method,headers,body:body===undefined?undefined:JSON.stringify(body),credentials:'omit',cache:'no-store'},method==='GET'?20000:60000)}
 catch{if(method==='GET'){try{response=await rsTimedFetch(base+path,{method,headers,credentials:'omit',cache:'no-store'},15000);}catch{throw Error('No se pudo contactar con el servidor. Comprueba la VPN o cambia de red.');}}else throw Error('No se confirmó la respuesta del servidor. Consulta Mis pedidos antes de repetir el pago.');}
 const data=await response.json().catch(()=>({}));
 if(!response.ok){const err=new Error(data.error||data.message||'Servicio temporalmente no disponible.');err.status=response.status;throw err}
 return data;
}
function phoneFromAuthForm(form){
 const code=String(form.elements.countryCode?.value||'').trim();
 const local=String(form.elements.phone?.value||'').replace(/[^0-9]/g,'');
 if(!/^\+[1-9][0-9]{0,2}$/.test(code)||local.length<5||local.length>12)throw Error('Selecciona tu país e introduce un número válido.');
 if(code==='+53'&&!/^[56][0-9]{7}$/.test(local))throw Error('Para Cuba, introduce 8 dígitos y comienza por 5 o 6.');
 if(code==='+1'&&local.length!==10)throw Error('Para +1, introduce un número de 10 dígitos.');
 const digits=code.slice(1)+local;
 if(digits.length<8||digits.length>15)throw Error('Revisa el prefijo y el número de teléfono.');
 return code+local;
}
function phoneEmailAlias(phone){
 const digits=String(phone).replace(/[^0-9]/g,'');
 return (digits.startsWith('53')&&digits.length===10?'cu':'tel')+digits+'@refillshop.pages.dev';
}
function newRequestId(){
 try{if(crypto.randomUUID)return crypto.randomUUID()}catch{}
 return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g,c=>{const r=Math.random()*16|0;return(c==='x'?r:(r&3|8)).toString(16)});
}
async function signInWithPhone(phone,password,remember=s.rememberSession){
 const data=await authRequest('/auth/v1/token?grant_type=password',{method:'POST',body:{email:phoneEmailAlias(phone),password}});
 saveAuthSession(data,remember);
 const user=await authRequest('/auth/v1/user',{token:data.access_token});
 s.authSession.user=user;
 await loadAccountProfile(user);
 return user;
}
function activateGuestSession(authUser,session=s.authSession){
 if(!authUser?.id||authUser.is_anonymous!==true)throw Error('Supabase no devolvió una sesión de invitado válida.');
 s.authSession=session||s.authSession;
 if(s.authSession)s.authSession.user=authUser;
 s.guestMode=true;s.profile=null;s.member=false;s.role='guest';s.staffAccess=null;
 s.user={id:authUser.id,name:'Invitado',phone:'',email:'',app_metadata:authUser.app_metadata||{},is_anonymous:true};
 s.nickname='Invitado';rsNoticeAccount();
 void loadCustomerOrders();
 return s.user;
}
async function signInAsGuest(){
 const data=await authRequest('/auth/v1/signup',{method:'POST',body:{data:{refills_guest:true}}});
 if(!data?.access_token||!data?.refresh_token)throw Error('Supabase no creó la sesión de invitado. Activa los inicios de sesión anónimos.');
 const session=saveAuthSession(data,true);
 const authUser=await authRequest('/auth/v1/user',{token:session.access_token});
 return activateGuestSession(authUser,session);
}
async function ensureGuestSession(){
 if(s.user)return s.user;
 const existing=await validAuthSession();
 if(existing?.access_token){
  const authUser=await authRequest('/auth/v1/user',{token:existing.access_token});
  if(authUser.is_anonymous===true)return activateGuestSession(authUser,existing);
  s.authSession.user=authUser;await loadAccountProfile(authUser);return s.user;
 }
 return signInAsGuest();
}
async function loadAccountProfile(authUser=s.authSession?.user){
 if(!authUser)return null;
 s.guestMode=false;
 const data=await edgeRequest('rs10-api','/profile',{auth:true});
 s.profile=data.profile||null;s.rewardCoupons=[];s.rewardsLoaded=false;s.myWeekRank=null;s.recentTopupsLoaded=false;
 s.member=!!data.resellerActive;
 const name=data.profile?.fullName||authUser.user_metadata?.full_name||'Cliente';
 s.nickname=name;
 s.user={id:authUser.id,name,phone:data.profile?.phone||'',email:'',app_metadata:authUser.app_metadata||{}};
 rsNoticeAccount();
 s.role=authUser.app_metadata?.role==='refills_admin'?'admin':(s.member?'reseller':'customer');
 s.staffAccess=null;try{s.staffAccess=await edgeRequest('rs40-staff','/staff/me',{auth:true})}catch{}
 if(s.role==='admin'||s.staffAccess?.active)window.RSWorkAlerts?.start({userId:s.user.id,token:async()=>(await validAuthSession())?.access_token,onNotify:t=>toast(t)});
 if(s.role==='admin')void rsAdminStorefrontPresence();
 void loadCustomerOrders();void loadMyRewards();void rsLoadMyReviews();
 if(s.member)await loadResellerPortal(true,false);
 else{s.resellerPortal=null;s.wholesalePrices={};s.reseller={...s.reseller,plan:null,wallet:{USDT:0,CUP:0,SM:0}}}
 return data;
}
async function loadResellerPortal(silent=false,rerender=true){
 if(!s.user){s.afterAuthPage='revendedores';s.page='login';s.authMode='login';if(rerender)render(true);return null}
 s.resellerLoading=true;
 if(rerender&&s.page==='revendedores')render();
 try{
  const portal=await edgeRequest('rs12-reseller','/portal',{auth:true});
  s.resellerPortal=portal;
  const tier=String(portal.membership?.planTier||'free');
  const planName=tier==='level2'?'Level 2':tier==='level3'?'Level 3':'Gratis';
  s.reseller={...s.reseller,plan:planName,wallet:{USDT:Number(portal.wallet?.USDT||0),CUP:Number(portal.wallet?.CUP||0),SM:Number(portal.wallet?.SM||0)}};
  s.member=true;
  if(s.role!=='admin')s.role='reseller';
  s.resellerPlans=(portal.tiers||[]).map(t=>({tier:t.tier,name:t.tier==='free'?'Gratis':t.name,margin:Number(t.markupPercent||0),price:Number(t.priceUsdt||0),days:Number(t.days||0),refresh:t.refresh}));
  const [orders,deposits]=await Promise.all([
   edgeRequest('rs12-reseller','/orders',{auth:true}).catch(()=>({orders:[]})),
   edgeRequest('rs12-reseller','/wallet/deposits',{auth:true}).catch(()=>({deposits:portal.deposits||[]}))
  ]);
  s.resellerOrders=orders.orders||[];
  try{const wholesale=await edgeRequest('rs12-reseller','/storefront',{auth:true});s.wholesalePrices=Object.fromEntries((wholesale.offers||[]).filter(x=>x.id&&x.inStock).map(x=>[x.id,x]));}
  catch(error){s.wholesalePrices={};console.warn('Mayorista no disponible:',error?.message||error);}
  s.resellerDeposits=deposits.deposits||portal.deposits||[];
  rsTrackReseller(s.resellerOrders,s.resellerDeposits,s.reseller?.wallet,s.reseller?.plan);
  return portal;
 }catch(error){
  if(!silent)toast(error.message||'No se pudo cargar el portal de revendedores.');
  return null;
 }finally{
  s.resellerLoading=false;
  if(rerender&&s.page==='revendedores')render();
 }
}
async function uploadProfileAvatar(file){
 if(!file||!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>1572864)throw Error('Elige una foto JPG, PNG o WebP de menos de 1,5 MB.');
 const session=await validAuthSession();if(!session?.access_token)throw Error('Inicia sesión de nuevo para guardar la foto.');
 const response=await rsTimedFetch(RS_SUPABASE_URL+'/functions/v1/rs10-api/profile/avatar',{method:'POST',headers:{apikey:RS_SUPABASE_KEY,Authorization:'Bearer '+session.access_token,'Content-Type':file.type},body:file},30000);
 const data=await response.json();if(!response.ok)throw Error(data.error||'No se pudo guardar la foto.');
 return data.avatarUrl;
}
async function handleAuthSubmit(form){
 if(s.authBusy)return;
 const registering=s.authMode==='register';
 const button=form.querySelector('[type="submit"]');
 s.authBusy=true;s.authError='';
 if(button){button.disabled=true;button.textContent=registering?'Creando cuenta…':'Comprobando cuenta…'}
 try{
  const phone=phoneFromAuthForm(form),password=String(form.elements.password?.value||'');
  s.authCountry=String(form.elements.countryCode?.value||'+53');save('authCountry',s.authCountry);
  if(registering){
   const fullName=String(form.elements.fullName?.value||'').trim().replace(/\s+/g,' ');
   if(fullName.length<2||fullName.length>90)throw Error('Escribe tu nombre completo.');
   if(password.length<10||password.length>72||!/[A-Za-zÁÉÍÓÚáéíóúÑñ]/.test(password)||!/[0-9]/.test(password))throw Error('La contraseña debe tener al menos 10 caracteres, letras y números.');
   if(String(form.elements.website?.value||''))return;
   await edgeRequest('rs10-api','/auth/phone-register',{method:'POST',auth:false,body:{fullName,phone,password,website:''}});
  }
  const remember=registering?s.rememberSession:form.elements.rememberSession?.checked!==false;
  await signInWithPhone(phone,password,remember);
  let photoError='';
  if(registering&&s.pendingAvatarFile){try{s.profile={...s.profile,avatarUrl:await uploadProfileAvatar(s.pendingAvatarFile)};void loadRecentTopups(true)}catch(error){photoError=error.message||'No se pudo guardar la foto.'}finally{s.pendingAvatarFile=null;if(s.pendingAvatarPreview)URL.revokeObjectURL(s.pendingAvatarPreview);s.pendingAvatarPreview=null}}
  const referralMessage=await rsApplyReferral();
  const destination=s.afterAuthPage&&s.afterAuthPage!=='login'?s.afterAuthPage:'inicio';
  s.page=destination;
  if(destination==='revendedores'&&!s.resellerPortal)await loadResellerPortal(true,false);
  if(destination==='admin'&&s.role!=='admin')s.page='inicio';
  s.authMode='login';s.authError='';
  render(true);
  toast(referralMessage||(registering?'Cuenta creada. Ya puedes usar Refills Shop.':'Bienvenido de nuevo a Refills Shop.'));
  if(photoError)toast('Cuenta creada. '+photoError+' Puedes añadir la foto desde Mi cuenta.');
 }catch(error){
  const msg=String(error.message||'');
  s.authError=registering&&(/ya está registrado|already.registered|already exists|Ese teléfono ya está registrado/i.test(msg)||error.status===409)
   ?'Este número ya tiene una cuenta. Selecciona «Iniciar sesión».'
   :(!registering&&[400,401].includes(error.status)?'Número o contraseña incorrectos.':msg);
  if(error.status===429)s.authError='Se alcanzó el límite de registros. Espera un momento antes de intentarlo otra vez.';
  render();
 }finally{
  s.authBusy=false;
  const current=document.querySelector('#auth-form [type="submit"]');
  if(current){current.disabled=false;current.textContent=s.authMode==='register'?'Crear cuenta':'Entrar a mi cuenta'}
 }
}
async function signOutRefills(){
 try{const session=await validAuthSession();if(session?.access_token)await authRequest('/auth/v1/logout',{method:'POST',token:session.access_token})}catch{}
 clearAuthSession();s.guestMode=false;s.profileTab='activity';s.rsProTab='summary';s.engageData=null;s.ticketData=null;s.promoData=null;s.user=null;s.myWeekRank=null;s.recentTopupsLoaded=false;s.rewardCoupons=[];s.rewardsLoaded=false;s.orders=[];rsNoticeAccount();s.profile=null;s.member=false;s.role='guest';s.resellerPortal=null;s.reseller={...s.reseller,plan:null,wallet:{USDT:0,CUP:0,SM:0}};s.page='login';s.authMode='login';s.afterAuthPage='inicio';s.modal=null;render(true);toast('Has cerrado tu sesión.');
}
async function activateResellerPlan(tier){
 if(!s.user){s.afterAuthPage='revendedores';navigate('login');return}
 const currency=document.getElementById('reseller-currency')?.value||s.resellerCurrency||'USDT';
 const btn=document.querySelector(`[data-action="reseller-subscribe"][data-tier="${tier}"]`);
 if(btn){btn.disabled=true;btn.textContent='Activando…'}
 try{
  const result=await edgeRequest('rs12-reseller','/subscribe',{method:'POST',auth:true,body:{tier,currency,clientRequestId:newRequestId()}});
  if(result.ok!==true)throw Error(result.error||'No se pudo activar el plan.');
  await loadResellerPortal(true,false);
  render();
  toast(`Plan ${tier==='level2'?'Level 2':'Level 3'} activado. Se descontó ${Number(result.charged||0).toLocaleString('es-ES')} ${result.currency||currency} de tu wallet.`);
 }catch(error){toast(error.message||'No se pudo activar el plan.')}
 finally{const current=document.querySelector(`[data-action="reseller-subscribe"][data-tier="${tier}"]`);if(current)current.disabled=false}
}
function readFileAsDataUrl(file){
 return new Promise((resolve,reject)=>{
  if(!file)return resolve(null);
  if(file.size>5*1024*1024)return reject(Error('El comprobante no puede superar 5 MB.'));
  const reader=new FileReader();reader.onload=()=>resolve(String(reader.result||''));reader.onerror=()=>reject(Error('No se pudo leer el comprobante.'));reader.readAsDataURL(file);
 });
}
async function submitResellerDeposit(){
 const currency=document.getElementById('wallet-currency')?.value||'USDT';
 const paymentMethod=document.getElementById('wallet-payment-method')?.value||'USDT';
 const amount=Number(document.getElementById('wallet-amount')?.value||0);
 const senderPhone=String(document.getElementById('wallet-sender')?.value||'').trim();
 const txHash=String(document.getElementById('wallet-txhash')?.value||'').trim();
 const paymentReference=String(document.getElementById('wallet-reference')?.value||'').trim().toUpperCase();
 const button=document.querySelector('[data-action="reseller-deposit-submit"]');
 if(!Number.isFinite(amount)||amount<=0){toast('Introduce un importe válido.');return}
 if(s.resellerPortal?.membership?.activationRequired){const sm=Number(s.resellerPortal.rates?.buySmPerUsdt||0)*1.03,cup=Number(s.resellerPortal.rates?.cupPerSm||0),equiv=currency==='USDT'?amount:currency==='SM'?amount/sm:amount/(sm*cup);if(!Number.isFinite(equiv)||equiv<5){toast('El primer depósito debe ser equivalente a 5.00 USDT o más.');return}}
 if(currency!=='USDT'&&!Number.isInteger(amount)){toast('Los importes en CUP y saldo móvil deben ser números enteros.');return}
 if(paymentMethod==='USDT'&&!txHash){toast('Pega el hash de la transferencia BEP-20 para verificarla automáticamente.');return}
 if(currency==='CUP'&&!/^[A-Z0-9]{6,40}$/.test(paymentReference)){toast('Escribe el número de transacción de la transferencia.');return}
 if(paymentMethod==='SM'&&!/^[56][0-9]{7}$/.test(senderPhone)){toast('La línea emisora debe tener ocho dígitos y comenzar por 5 o 6.');return}
 if(paymentMethod==='SM'&&senderPhone===String(s.resellerPortal?.paymentInstructions?.SM?.destination||'').replace(/\D/g,'').slice(-8)){toast('La línea emisora no puede ser la receptora.');return}
 if(button){button.disabled=true;button.textContent='Enviando solicitud…'}
 try{
  let result;if(paymentMethod==='USDT'){let depositId=s.resellerPendingCryptoDeposit;if(!depositId){const created=await edgeRequest('rs12-reseller','/wallet/crypto/create',{method:'POST',auth:true,body:{amount}});depositId=created.deposit.id;s.resellerPendingCryptoDeposit=depositId;}result=await edgeRequest('rs12-reseller','/wallet/crypto/verify',{method:'POST',auth:true,body:{id:depositId,txHash}});if(result?.status==='confirmed')s.resellerPendingCryptoDeposit=null;if(result?.status==='confirmed')rsAddNotice('wallet','Wallet recargada','Se acreditaron '+amount.toFixed(2)+' USDT automáticamente.','silent');else if(result?.status==='pending')throw Error(result.message||'El pago todavía no tiene las confirmaciones necesarias. Vuelve a comprobarlo en unos segundos.');}else{result=await edgeRequest('rs12-reseller','/wallet/deposits',{method:'POST',auth:true,body:{currency,amount,paymentMethod,senderPhone,paymentReference}});if(result?.ok)rsAddNotice('wallet',result.deposit?.status==='approved'?'Wallet recargada':'Pago en verificación',result.deposit?.status==='approved'?'El ingreso se acreditó en tu wallet.':'Refills Pay está buscando una coincidencia única. Consulta Movimientos.','silent');}
  await loadResellerPortal(true,false);
  s.modal=null;modal();if(s.page==='revendedores')render();
  toast(paymentMethod==='USDT'&&result?.status==='confirmed'||result?.deposit?.status==='approved'?'¡Wallet recargada automáticamente!':'Pago registrado; esperando verificación.');
 }catch(error){toast(error.message||'No se pudo enviar la solicitud.')}
 finally{const current=document.querySelector('[data-action="reseller-deposit-submit"]');if(current)current.disabled=false}
}


const REFILLS_WALLET_MARK='/REFILLSHOP/assets/refills-brand.webp';
const PAYMENT_METHODS={
 cash_cup:{name:'CUP efectivo',short:'CUP efectivo',currency:'CUP',icon:'wallet'},
 cash_usd:{name:'USD efectivo',short:'USD efectivo',currency:'USD',icon:'wallet'},
 sm:{name:'Saldo móvil ETECSA',short:'Saldo móvil',currency:'SM',icon:'wallet'},
 cup:{name:'Transfermóvil',short:'CUP',currency:'CUP',icon:'credit'},
 mitransfer:{name:'MiTransfer · envío por teléfono',short:'MiTransfer',currency:'CUP',icon:'wallet'},
 balance:{name:'Saldo de la web',short:'Mi saldo',currency:'USDT',icon:'wallet'},
 usdt:{name:'USDT · Wallet propia BEP-20',short:'USDT',currency:'USDT',icon:'shield'}
};

function rsRecipientConfig(){
 const cfg=s.paymentConfig,lease=s.checkoutSession?.recipient?s.checkoutSession:s.paymentLease;
 const r=lease?.recipient;if(!r)return cfg;
 const method=lease.method,selected=({sm:'mobile',cup:'card',mitransfer:'wallet'})[s.payment];
 if(method!==selected)return cfg;
 return {...cfg,...(method==='mobile'?{smReceiver:r.receiverPhone}:method==='wallet'?{mitransferPhone:r.receiverPhone}:{cupCard:r.receiverAccount,cupConfirmPhone:r.confirmationPhone})};
}

function paymentName(id=s.payment){return PAYMENT_METHODS[id]?.name||'Transfermóvil'}
const TRANSFERMOVIL_MARK='/REFILLSHOP/assets/transfermovil-brand.png';const ETECSA_MARK='/REFILLSHOP/assets/saldo-movil-etecsa.webp';
function resellerHasPlan(){
 return !!s.user&&!!s.resellerPortal?.membership?.planTier&&!!s.reseller?.plan&&s.resellerPlans.some(p=>p.name===s.reseller.plan);
}
function paymentVisual(id){
 if(id==='cash_cup'||id==='cash_usd')return `<img class="payment-method-logo" src="/REFILLSHOP/assets/cash-${id==='cash_cup'?'cup':'usd'}-v81.svg" alt="${id==='cash_cup'?'Billetes CUP':'Billetes USD'}" style="width:48px;height:34px;object-fit:contain">`;
 if(id==='cup')return `<img class="payment-method-logo transfermovil-mark" src="${TRANSFERMOVIL_MARK}" alt="Transfermóvil">`;
 if(id==='sm')return `<img class="payment-method-logo etecsa-mark" src="${ETECSA_MARK}" alt="ETECSA">`;
 if(id==='mitransfer')return `<img class="payment-method-logo mitransfer-mark" src="/REFILLSHOP/assets/mitransfer-wallet.webp" alt="MiTransfer">`;
 if(id==='balance')return `<span class="payment-method-symbol balance" aria-label="Saldo Refills Shop">${I('wallet')}</span>`;
 return `<span class="payment-method-symbol usdt" aria-label="USDT">₮</span>`;
}
function paymentChoiceList(){
 const selectedOffer=itemBy(s.detailId)?.offers?.[s.selected];
 const balancePrice=selectedOffer?currentPrice(selectedOffer,'balance'):null;
 const balanceAvailable=Number(s.reseller?.wallet?.USDT||0);
 const methods=resellerHasPlan()?[['balance',PAYMENT_METHODS.balance]]:Object.entries(PAYMENT_METHODS).filter(([id])=>id!=='balance'||s.role==='reseller');
 return `<div class="payment-choice-list">${methods.map(([id,m])=>{
  const noPlan=id==='balance'&&!resellerHasPlan(),noCost=id==='balance'&&!!selectedOffer&&!balancePrice;
  const missing=(id==='sm'&&!rsRecipientConfig().smReceiver)||(id==='cup'&&(!rsRecipientConfig().cupCard||!rsRecipientConfig().cupConfirmPhone))||(id==='mitransfer'&&!rsRecipientConfig().mitransferPhone)||(id==='usdt'&&(!s.paymentConfig.usdtEnabled||!s.paymentConfig.usdtAddress));
  const cash=id==='cash_cup'||id==='cash_usd';const disabled=!s.salesEnabled||missing||noPlan||noCost||(id==='cash_usd'&&cashUsdRateCents()<=0),active=s.payment===id;
  const description=id==='cash_usd'?'Consulta los precios en USD · pedidos desde 10 USD':cash?'Redondeo a múltiplos de 50 CUP · pago presencial en Vía Blanca':id==='sm'?'Detección automática · confirma el número emisor':
   id==='cup'?'Transfermóvil · detección de avisos y revisión del ingreso':
   id==='mitransfer'?'MiTransfer · detección de avisos y revisión del ingreso':
   id==='balance'?(noPlan?'Disponible al activar Gratis, Level 2 o Level 3':noCost?'Esta oferta no tiene precio disponible':`Wallet de revendedor · ${balanceAvailable.toFixed(2)} USDT disponibles`):
   'Verificación automática BEP-20 después de enviar el hash';
  const modeText=cash?'PAGO PRESENCIAL':id==='balance'?'WALLET AUTOMÁTICA':id==='usdt'?'BLOCKCHAIN AUTOMÁTICA':'DETECCIÓN AUTOMÁTICA';
  const modeClass=id==='balance'||id==='usdt'?'auto':'review';
  return `<button type="button" class="payment-choice ${active?'active':''} ${id==='balance'?'payment-choice-balance':''}" data-action="choose-payment" data-value="${id}" ${disabled?'disabled':''} ${active?'aria-pressed="true"':'aria-pressed="false"'}>
   <span class="payment-choice-icon">${paymentVisual(id)}</span>
   <span class="payment-choice-copy"><strong>${esc(m.name)}</strong><small>${disabled?(!s.salesEnabled?'Pagos pausados':noPlan?'Activa un plan de revendedor':noCost?'Precio no disponible':id==='cash_usd'&&cashUsdRateCents()<=0?'Tasa USD pendiente de configurar':'No habilitado o sin datos de cobro'):description}</small><em class="payment-mode-label ${modeClass}">${modeText}</em></span>
   <span class="payment-choice-state">${active?'✓':''}</span>
  </button>`;
 }).join('')}</div><p class="payment-choice-note">Refills Pay detecta avisos de SM y CUP automáticamente. La tienda comprueba el ingreso real antes de entregar. USDT se verifica en BEP-20.</p>`;
}
function cashUsdRateCents(){return Math.round(Number(s.rates?.cashUsdCupRate||0)*100)}
function cashUsdBaseCup(o){return Number(o?.card||o?.cup||0)}
function cashUsdEligible(o){return cashUsdRateCents()>0&&Math.ceil(cashUsdBaseCup(o)*100/cashUsdRateCents())>=10}
function priceFor(o,method=s.payment){
 if(!o)return null;
 if(method==='cash_cup')return {amount:Math.ceil(Number(o.card||o.cup||0)/50)*50,currency:'CUP',method:PAYMENT_METHODS.cash_cup};
 if(method==='cash_usd')return cashUsdRateCents()>0?{amount:Math.ceil(cashUsdBaseCup(o)*100/cashUsdRateCents()),currency:'USD',method:PAYMENT_METHODS.cash_usd}:null;
 if(method==='sm')return {amount:Number(o.sm||0),currency:'SM',method:PAYMENT_METHODS.sm};
 if(method==='usdt'||method==='balance')return {amount:Number(o.usdt||0),currency:'USDT',method:PAYMENT_METHODS[method]};
 if(method==='mitransfer')return {amount:Number(o.cup||0),currency:'CUP',method:PAYMENT_METHODS.mitransfer};
 return {amount:Number(o.card||o.cup||0),currency:'CUP',method:PAYMENT_METHODS.cup};
}
function formatPriceValue(amount,currency){
 const value=currency==='USDT'?Number(amount).toFixed(2):Number(amount).toLocaleString('es-ES',{maximumFractionDigits:2});
 return value+' '+currency;
}
function priceText(o,method=s.payment){
 const p=priceFor(o,method);
 return p?formatPriceValue(p.amount,p.currency):'Costo pendiente';
}
function resellerPrice(o,method=s.payment){
 const plan=s.resellerPlans.find(x=>x.name===s.reseller.plan)||s.resellerPlans[0];
 if(!Number(o?.providerUsdt))return null;
 const base=Number(o.providerUsdt)*(1+Number(plan?.margin||0)/100);
 const usdtRate=Math.max(.000001,Number(s.rates.usdtSm)||300);
 const cupRate=Math.max(.000001,Number(s.rates.smCup)||3);
 const sm=base*usdtRate, cup=sm*cupRate;
 if(method==='sm')return {amount:sm,currency:'SM'};
 if(method==='cup')return {amount:cup,currency:'CUP'};
 return {amount:base,currency:'USDT'};
}
function currentPrice(o,method=s.payment){
 if(method==='balance'){
  const quote=s.wholesalePrices?.[o?.id];
  return quote&&Number(quote.resellerUsdt)>0?{amount:Number(quote.resellerUsdt),currency:'USDT',method:PAYMENT_METHODS.balance}:null;
 }
 return priceFor(o,method);
}

function offerAmountForSorting(o,method=s.payment){
 const quote=currentPrice(o,method);
 const amount=Number(quote?.amount);
 return Number.isFinite(amount)&&amount>0?amount:Number.POSITIVE_INFINITY;
}
function sortedOffersForDisplay(g,group=s.offerGroup){
 return (g?.offers||[]).map((offer,index)=>({offer,index}))
  .filter(({offer})=>offerGroup(offer)===group&&(!s.regionChoice||String(offer.region||'Global')===s.regionChoice))
  .sort((a,b)=>offerAmountForSorting(a.offer)-offerAmountForSorting(b.offer)||
   String(a.offer.title||'').localeCompare(String(b.offer.title||''),'es'));
}
function displayPrice(o,method=s.payment){
 const p=currentPrice(o,method);
 if(!p)return 'Costo pendiente';
 return (p.currency==='USDT'?Number(p.amount).toFixed(2):Number(p.amount).toLocaleString('es-ES',{maximumFractionDigits:2}))+' '+p.currency;
}
function paymentConfigText(){
 if(s.payment==='cup')return rsRecipientConfig().cupCard?`Transfermóvil · tarjeta receptora: ${esc(rsRecipientConfig().cupCard)}${rsRecipientConfig().cupConfirmPhone?' · Número de confirmación: '+esc(rsRecipientConfig().cupConfirmPhone):''}`:'Transfermóvil no está configurado todavía.';
 if(s.payment==='mitransfer')return rsRecipientConfig().mitransferPhone?`MiTransfer · envía al teléfono ${esc(rsRecipientConfig().mitransferPhone)}`:'MiTransfer no tiene teléfono receptor configurado.';
 if(s.payment==='sm')return rsRecipientConfig().smReceiver?`Saldo móvil · ${esc(rsRecipientConfig().smReceiver)}`:'El número receptor de saldo móvil no está configurado todavía.';
 if(s.payment==='balance')return resellerHasPlan()?'Saldo de tu wallet Refills Shop en USDT. El servidor comprobará los fondos y autorizará el débito.':'Necesitas un plan de revendedor activo para utilizar el saldo de la web.';
 return s.paymentConfig.usdtEnabled&&s.paymentConfig.usdtAddress?`USDT BEP-20 · ${esc(s.paymentConfig.usdtAddress)}`:'USDT wallet propia no está habilitada todavía.';
}
function saveCatalog(){/* No se permiten catálogos locales: toda publicación pasa por Supabase. */}

const main=document.getElementById('app'),modalRoot=document.getElementById('modal-root');
function workBadgeMarkup(){return '<b class="work-badge" data-work-badge="orders,messages,notes,support,tickets,deposits,dls,devices,methods" hidden></b>'}
function headerNav(){
 const top=document.getElementById('topnav'),bottom=document.getElementById('bottomnav');
 if(!s.user||s.guestMode){
  const publicPages=[['inicio','Inicio'],['recargas','Recargas'],['gift','Gift Cards'],['pedidos','Pedidos'],['login','Acceso']];
  if(top){top.style.display='';top.innerHTML=publicPages.map(([id,label])=>`<button class="top-link ${s.page===id?'active':''}" data-action="nav" data-page="${id}">${I(icons[id],'tiny')}${label}</button>`).join('')}
  if(bottom){bottom.style.display='';bottom.innerHTML=publicPages.map(([id,label])=>`<button class="bottom-item ${s.page===id?'active':''}" data-action="nav" data-page="${id}">${I(icons[id])}<span>${label}</span></button>`).join('')}
  const actions=document.querySelector('.top-actions');if(actions){actions.style.display='';const profile=actions.querySelector('[data-page="perfil"]');if(profile)profile.hidden=true;}
  const access=document.getElementById('admin-mobile-access');if(access)access.classList.remove('is-visible');
  updateChangeBadge();
  return;
 }
 const actions=document.querySelector('.top-actions');if(actions){actions.style.display='';const profile=actions.querySelector('[data-page="perfil"]');if(profile)profile.hidden=false;}
 const publicLabels={inicio:labels.inicio,recargas:labels.recargas,gift:labels.gift,pedidos:labels.pedidos,perfil:labels.perfil};
 if(top){top.style.display='';top.innerHTML=Object.entries(publicLabels).map(([id,label])=>`<button class="top-link ${s.page===id||(s.page==='detalle'&&id==='recargas')?'active':''}" data-action="nav" data-page="${id}">${I(icons[id],'tiny')}${label}</button>`).join('')+
  `<button class="top-link ${s.page==='revendedores'?'active':''}" data-action="nav" data-page="revendedores">${I('wallet','tiny')} Mayoristas</button>`+
  (s.role==='admin'?`<button class="top-link ${s.page==='admin'?'active':''}" data-action="nav" data-page="admin">${I('shield','tiny')} ADM</button>`:'');}
 if(bottom){const pending=s.orders.filter(o=>['pending','processing'].includes(clientOrderStatus(o.status).key)).length;bottom.style.display='';bottom.innerHTML=Object.entries(publicLabels).map(([id,label])=>`<button class="bottom-item ${s.page===id||(s.page==='detalle'&&id==='recargas')?'active':''}" data-action="nav" data-page="${id}">${I(icons[id])}<span>${label}</span>${id==='perfil'&&(s.role==='admin'||s.staffAccess?.active)?workBadgeMarkup():''}${id==='pedidos'&&pending?`<b class="rs-nav-count">${pending>9?'9+':pending}</b>`:''}</button>`).join('');}
 const access=document.getElementById('admin-mobile-access');
 if(access){
  const isAdmin=s.role==='admin';access.classList.toggle('is-visible',isAdmin);
  access.dataset.page=s.page==='admin'?'inicio':'admin';
  access.innerHTML=s.page==='admin'?`${I('shop')}<span>Volver a tienda</span>`:`${I('shield')}<span>Panel ADM</span>`;
  access.setAttribute('aria-label',s.page==='admin'?'Volver a la tienda':'Abrir panel de administración');
 }
 updateChangeBadge();
}
function card(g){
 const o=[...(g.offers||[])].sort((a,b)=>offerAmountForSorting(a)-offerAmountForSorting(b))[0],count=g.offers?.length||0,price=o?displayPrice(o):'Sin ofertas';
 return `<article class="product product-horizontal product-clickable" data-action="open-item" data-id="${g.id}" role="button" tabindex="0" aria-label="Abrir ${esc(g.name)}">
  <div class="product-cover"><img loading="lazy" decoding="async" src="${photo(g)}" alt="${esc(g.name)}"></div>
  <div class="product-info"><strong class="product-name">${esc(g.name)}</strong><div class="product-kind">${count?count+' '+(count===1?'oferta':'ofertas'):'Próximamente'}${o?' · '+esc(o.title):''}</div><div class="product-desc">${esc(g.desc||'')}</div></div>
  <div class="product-payment"><small>${o?esc(paymentName()):'Catálogo'}</small><strong>${price}</strong><span class="product-tap-hint">Toca para abrir ${I('arrow','tiny')}</span></div>
 </article>`;
}
function minitile(g){return `<button class="tile" data-action="open-item" data-id="${g.id}"><div class="tile-image"><img loading="lazy" decoding="async" src="${photo(g)}" alt=""></div><span class="tile-name">${esc(g.name)}</span></button>`}
function homeGameTile(g){
 if(!g)return '';
 const count=g.offers?.length||0;
 return `<button class="home-game-card-v4" data-action="open-item" data-id="${g.id}" aria-label="Abrir ${esc(g.name)}">
  <span class="home-game-art-v4"><img loading="lazy" decoding="async" src="${photo(g)}" alt="${esc(g.name)}"><i>${count?count+' '+(count===1?'oferta':'ofertas'):'Próximamente'}</i></span>
  <span class="home-game-meta-v4"><strong>${esc(gameFamilyName(g))}</strong></span>
  <span class="home-game-arrow-v4">${I('arrow','tiny')}</span>
 </button>`;
}
function sectionMini(title,ids,navpage){
 const dedupe=new Set();const items=(ids||[]).map(itemBy).filter(g=>{if(!g)return false;const k=g.category==='juegos'?gameFamilyKey(g):g.id;if(dedupe.has(k))return false;dedupe.add(k);return true}).slice(0,4);
 if(!items.length)return '';
 return `<section class="home-mini-section"><div class="section-head"><h2>${title}</h2><button class="text-link" data-action="nav" data-page="${navpage}">Ver catálogo ${I('arrow','tiny')}</button></div><div class="home-game-grid-v4">${items.map(homeGameTile).join('')}</div></section>`;
}

function updateChangeBadge(){
 const unread=rsUnreadNotices();
 const el=document.getElementById('change-unread');
 if(el){el.textContent=unread>9?'9+':String(unread);el.style.display=unread?'grid':'none';el.setAttribute('aria-label',unread+' notificaciones sin leer');}
 const help=document.querySelector('.rs-support-launch');let dot=help?.querySelector('.rs-help-count');
 if(help&&!dot){dot=document.createElement('span');dot.className='rs-help-count';help.append(dot)}
 if(dot){const n=Number(s.supportUnread||0);dot.textContent=n>9?'9+':String(n);dot.hidden=!n}
}
async function loadPublicChanges(force=false){
 if(s.changesLoaded&&!force)return;
 try{
  const data=await edgeRequest('rs10-api','/changes',{auth:false});
  const cutoff=Date.now()-RS_NOTICE_TTL;
  const changes=Array.isArray(data.events)?data.events.filter(e=>{const stamp=Date.parse(e.createdAt||'');return Number.isFinite(stamp)&&stamp>=cutoff}):[];
  s.changes=changes.slice(0,40);s.changesLoaded=true;
  const newest=Number(s.changes[0]?.id||0);
  if(!rsNotice.publicReady){
   rsNotice.publicReady=true;
   if(rsNotice.publicSeenId<=0){
    rsNotice.publicSeenId=newest;
    if(!s.changesLastSeen){s.changesLastSeen=newest;save('changesSeen',newest);}
   }
  }
  if(newest>rsNotice.publicSeenId){
   for(const event of s.changes.filter(e=>Number(e.id)>rsNotice.publicSeenId&&e.kind==='announcement').slice(0,3))rsSystemNotice(event.title,event.detail,'announcement-'+event.id,'store');
   const fresh=s.changes.filter(e=>Number(e.id)>rsNotice.publicSeenId&&e.kind==='price_down');
   for(const event of fresh.slice(0,5)){
    const game=s.favorites.map(itemBy).find(g=>g&&String(event.detail||'').includes('de '+gameFamilyName(g)+' ·'));
    if(game&&s.user)rsAddNotice('warning','Bajó el precio de '+gameFamilyName(game),event.detail,'message');
   }
   rsNotice.publicSeenId=newest;
   try{localStorage.setItem('refills_shop_public_event_last_v51',String(newest))}catch{}
  }
  updateChangeBadge();
  if(s.modal==='alerts')modal();
  if(s.page==='inicio'&&!s.modal)render();
 }catch(err){console.warn('Refills updates:',err?.message||err)}
}

function formatShopTime(value){
 const d=new Date(value);
 return Number.isFinite(d.getTime())?d.toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit',hour12:true}):'—';
}
function formatShopDateTime(value){
 const d=new Date(value);
 return Number.isFinite(d.getTime())?d.toLocaleDateString('es-ES',{day:'2-digit',month:'2-digit',year:'numeric'})+' · '+formatShopTime(value):'—';
}
function clientOrderStatus(raw){
 const v=String(raw||'pending').toLowerCase().trim();
 if(v==='completed'||v==='entregado'||v==='completado')return {key:'complete',label:'Completado'};
 if(v==='refunded'||v==='reembolsado')return {key:'refunded',label:'Reembolsado'};
 if(['failed','rejected','cancelled','expired','fallido','rechazado'].includes(v))return {key:'rejected',label:'Fallido'};
 if(['processing','partially_completed','procesando','en proceso'].includes(v))return {key:'processing',label:'En proceso'};
 return {key:'pending',label:'Pendiente'};
}

function recentTopupStatus(value){
 const s=String(value||'pending').toLowerCase();
 if(s==='completed')return {label:'Completada',className:'complete'};
 if(s==='failed'||s==='rejected')return {label:'Fallida',className:'failed'};
 if(s==='refunded')return {label:'Reembolsada',className:'refunded'};
 if(s==='processing'||s==='partially_completed')return {label:'En proceso',className:'processing'};
 return {label:'Pendiente',className:'pending'};
}
function recentTopupsMarkup(){
 const rows=s.recentTopups||[],visibleRows=s.recentTopupsExpanded?rows:rows.slice(0,3),ranking=(s.weekRanking||[]).slice(0,3),mine=s.myWeekRank;
 const medal=n=>'<img src="/REFILLSHOP/assets/rank-'+({1:'gold',2:'silver',3:'bronze'}[Number(n)]||'bronze')+'-v77.svg" alt="Puesto '+esc(n)+'" width="96" height="66">';
 const rankAvatar=name=>esc(Array.from(String(name||'Cliente').trim())[0]?.toLocaleUpperCase('es')||'C');
 const rankTitle=n=>Number(n)===1?'Campeón':Number(n)===2?'Plata':'Bronce';
 const fmt=n=>Number(n||0).toLocaleString('es-CU',{maximumFractionDigits:2});
 const iconFor=x=>/^https?:\/\//i.test(String(x.imageUrl||''))||String(x.imageUrl||'').startsWith('/REFILLSHOP/')?'<img src="'+esc(x.imageUrl)+'" alt="" loading="lazy">':I('game');
 return '<div class="rs-community-v56" id="recent-topups"><section class="card recent-topups-v1 rs-activity-v55"><div class="recent-topups-head"><div><span class="eyebrow">RECARGAS RECIENTES</span><h2>Últimas recargas</h2><p>Pedidos pagados y entregados.</p></div><div class="rs-day-total"><strong>'+esc(s.dayTotal??'—')+'</strong><small>Recargas hoy</small></div></div>'
 + (rows.length?'<div class="recent-topups-list">'+visibleRows.map(x=>'<article class="recent-topup-row"><span class="recent-topup-icon">'+iconFor(x)+'</span><span class="recent-topup-copy"><strong>'+esc(x.game||'Recarga')+'</strong><small>'+esc(x.offer||'Producto digital')+'</small><small>'+esc(x.customer||'Cliente sin registro')+' · '+esc(x.createdAt?formatShopTime(x.createdAt):'Hoy')+'</small></span><span class="recent-topup-status completed">Entregada</span></article>').join('')+'</div>'+(rows.length>3?'<div class="recent-topups-more"><button class="btn ghost small" data-action="toggle-all-topups" aria-expanded="'+String(!!s.recentTopupsExpanded)+'">'+(s.recentTopupsExpanded?'Mostrar menos':'Mostrar todas')+'</button></div>':''):'<div class="recent-topups-empty">'+(s.recentTopupsLoaded?'Todavía no hay recargas entregadas hoy.':'Consultando actividad…')+'</div>')
 + '</section><section class="card recent-topups-v1 rs-activity-v55 rs-customer-ranking"><div class="recent-topups-head"><div><span class="eyebrow">CLASIFICACIÓN SEMANAL</span><h2>Ranking semanal</h2><p>Clientes con mayor gasto durante la semana.</p></div><button class="btn ghost small" data-action="refresh-recent-topups" aria-label="Actualizar ranking">'+I('refresh')+'</button></div>'
 + (ranking.length?'<div class="rs-podium-v74" aria-label="Tres mejores clientes de la semana">'+ranking.map(x=>{const rank=Number(x.rank);return '<article class="rs-podium-card rs-podium-'+rank+'"><div class="rs-podium-medal">'+medal(rank)+'</div><span class="rs-podium-label">'+rankTitle(rank)+'</span><span class="rs-podium-avatar" aria-hidden="true">'+(x.avatarUrl?'<img src="'+esc(x.avatarUrl)+'" alt="">':rankAvatar(x.customer))+'</span><strong class="rs-podium-name">'+esc(x.customer||'Cliente')+'</strong><span class="rs-podium-amount">'+esc(fmt(x.spentCup))+' <small>CUP</small></span></article>'}).join('')+'</div>':'<div class="recent-topups-empty">'+(s.recentTopupsLoaded?'Todavía no hay participantes.':'Consultando clasificación…')+'</div>')
 + '<div class="rs-rank-self"><article class="recent-topup-row"><span class="recent-topup-icon rs-rank-position">'+(mine?.rank?'#'+esc(mine.rank):'—')+'</span><span class="recent-topup-copy"><strong>Tu posición</strong><small>'+(!s.user?'Inicia sesión para ver tu posición':!mine?'Consultando tu clasificación…':mine.rank?'De '+esc(mine.participants)+' participantes':'Aún no tienes recargas completadas esta semana')+'</small></span><span class="rs-customer-spent">'+(mine?fmt(mine.spentCup)+' <small>CUP</small>':'—')+'</span></article></div><p class="rs-rank-note">Lunes a domingo · horario del negocio. Importes equivalentes en CUP de recargas pagadas y completadas.</p></section></div>';
}
async function loadRecentTopups(force=false){
 if(s.recentTopupsLoaded&&!force)return;
 try{
  const response=await fetch(RS10_BASE+'/recent-topups',{headers:{apikey:RS_SUPABASE_KEY,accept:'application/json'},cache:'no-store'});
  if(!response.ok)throw Error('No se pudo consultar la actividad.');
  const data=await response.json();s.recentTopups=Array.isArray(data.topups)?data.topups.filter(x=>String(x.status||'')==='completed'):[];s.dayTotal=Number.isFinite(Number(data.totalToday))?Number(data.totalToday):null;s.weekRanking=Array.isArray(data.ranking)?data.ranking.slice(0,3):[];s.recentTopupsLoaded=true;
  const uid=s.user?.id;if(uid){try{const mine=await edgeRequest('rs10-api','/rewards/rank/me',{auth:true});if(s.user?.id===uid)s.myWeekRank=mine;}catch{if(s.user?.id===uid)s.myWeekRank=null;}}else s.myWeekRank=null;
 }catch(error){console.warn('Recent topups:',error?.message||error)}
 const node=document.getElementById('recent-topups');
 if(node){const temp=document.createElement('div');temp.innerHTML=recentTopupsMarkup();node.replaceWith(temp.firstElementChild)}
}
function rsSocialChannels(){if(!document.getElementById('rs-social-style')){const st=document.createElement('style');st.id='rs-social-style';st.textContent=".rs-social-channels{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:13px 16px;border:1px solid #294361;border-radius:14px;background:#0c1b30;color:#e8f4ff;margin:12px 0;min-width:0}.rs-social-copy{display:grid;gap:3px;min-width:0}.rs-social-copy strong{font-size:13px}.rs-social-copy small{font-size:11px;color:#a4bad3}.rs-social-icons{display:flex;gap:10px;flex-shrink:0}.rs-social-icons a{display:grid;place-items:center;width:42px;height:42px;border-radius:12px;color:white;text-decoration:none;transition:transform .15s}.rs-social-icons a:hover{transform:translateY(-2px)}.rs-social-icons a:focus-visible{outline:2px solid #a1dcff;outline-offset:3px}.rs-social-icons svg{width:25px;height:25px;fill:currentColor}.rs-social-wa{background:#25d366}.rs-social-fb{background:#1877f2}body[data-rs-page=\"inicio\"] #app>.rs-social-channels{grid-column:1/-1;margin:16px 0 10px}.rs-account-v64>.rs-social-channels{margin:0}@media(max-width:360px){.rs-social-channels{padding:11px;gap:8px}.rs-social-icons{gap:7px}.rs-social-icons a{width:37px;height:37px}.rs-social-icons svg{width:23px;height:23px}}";document.head.appendChild(st)}return "<section class=\"rs-social-channels\" aria-label=\"Canales oficiales de Refills Shop\"><div class=\"rs-social-copy\"><strong>Síguenos en nuestras redes</strong><small>Ofertas, novedades y avisos oficiales</small></div><div class=\"rs-social-icons\"><a class=\"rs-social-wa\" href=\"https://whatsapp.com/channel/0029VbB57JqLdQecafUu1j3x\" target=\"_blank\" rel=\"noopener noreferrer\" aria-label=\"Abrir canal de WhatsApp\" title=\"WhatsApp\"><svg viewBox=\"0 0 24 24\" aria-hidden=\"true\"><path d=\"M12.04 2a9.9 9.9 0 0 0-8.56 14.88L2 22l5.25-1.38A9.96 9.96 0 1 0 12.04 2Zm0 18.15a8.25 8.25 0 0 1-4.2-1.15l-.3-.18-3.11.82.83-3.03-.2-.31a8.28 8.28 0 1 1 6.98 3.85Zm4.55-6.19c-.25-.13-1.47-.73-1.7-.81-.23-.08-.4-.13-.56.12-.17.25-.64.81-.79.98-.14.17-.29.19-.54.06-.25-.12-1.05-.38-2-1.23-.74-.66-1.24-1.47-1.38-1.72-.15-.25-.02-.38.11-.5.11-.11.25-.29.37-.44.13-.14.17-.25.25-.41.08-.17.04-.31-.02-.44-.06-.12-.56-1.35-.77-1.85-.2-.48-.41-.42-.56-.43h-.48c-.16 0-.43.06-.66.31-.23.25-.87.85-.87 2.08s.89 2.41 1.02 2.58c.12.17 1.75 2.67 4.24 3.74.59.26 1.05.41 1.41.52.59.19 1.13.16 1.56.1.48-.07 1.47-.6 1.68-1.18.2-.58.2-1.08.14-1.19-.06-.1-.23-.16-.48-.29Z\"/></svg></a><a class=\"rs-social-fb\" href=\"https://www.facebook.com/profile.php?id=61581054623690\" target=\"_blank\" rel=\"noopener noreferrer\" aria-label=\"Abrir Facebook de Refills Shop\" title=\"Facebook\"><svg viewBox=\"0 0 24 24\" aria-hidden=\"true\"><path d=\"M14 22v-9h3l.5-3.5H14V7.3c0-1 .3-1.8 1.8-1.8H18V2.4c-.4-.1-1.7-.4-3.2-.4C11.5 2 10 4 10 7v2.5H7V13h3v9Z\"/></svg></a></div></section>"}
function rsReferralLink(code){return 'https://refillshop.github.io/REFILLSHOP/?ref='+encodeURIComponent(code)+'#login'}
function rsReadReferral(){try{const u=new URL(location.href),code=u.searchParams.get('ref');if(code&&/^(?:[A-Z0-9]{10}|[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12})$/i.test(code)){s.pendingReferral=code.length===10?code.toUpperCase():code.toLowerCase();try{sessionStorage.setItem('rs_pending_referral',s.pendingReferral)}catch{}u.searchParams.delete('ref');history.replaceState(null,'',u.href);return true}const saved=sessionStorage.getItem('rs_pending_referral');if(saved&&/^(?:[A-Z0-9]{10}|[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12})$/i.test(saved)){s.pendingReferral=saved;return true}}catch{}return false}
function rsClearReferral(){s.pendingReferral=null;try{sessionStorage.removeItem('rs_pending_referral')}catch{}}
async function rsApplyReferral(){const code=s.pendingReferral;if(!code||!s.user)return '';try{await edgeRequest('rs15-engagement','/referral',{method:'POST',body:{code}});rsClearReferral();return 'Invitación registrada correctamente.'}catch(err){if([400,409].includes(err.status))rsClearReferral();return err.message||'No se pudo registrar la invitación. Puedes introducir el código desde tu perfil.'}}
function rsStoreStatusBanner(){const a=s.storeAvailability||{};if(typeof a.open!=='boolean')return '<div id="rs-store-hours" hidden></div>';const open=a.open===true,outside=a.withinHours===false;
 const heading=!open?'Pagos pausados':outside?'Recargas activas · fuera de horario':'Tienda abierta';
 const description=!open?'No transfieras dinero hasta que se activen los pagos.':outside?'Puedes comprar ahora. La atención manual puede tardar más fuera del horario.':'Puedes realizar tu pedido.';
 const color=!open||outside?'#d6a348':'#257762';return '<div id="rs-store-hours" class="rs-store-hours" role="status" style="grid-column:1/-1;display:flex;align-items:center;gap:10px;padding:12px 15px;border:1px solid '+color+';border-radius:12px;background:#0b1a30;color:#e0edff;margin:12px 0"><span style="width:9px;height:9px;border-radius:50%;flex:none;background:'+(!open||outside?'#ffcc62':'#42d6a0')+'"></span><div><strong style="font-size:13px">'+heading+'</strong><small style="display:block;color:#a9c0dd;font-size:12px;margin-top:3px">'+description+'</small></div></div>'}
let rsStorefrontLastInteraction=Date.now();
for(const event of ['pointerdown','keydown','touchstart'])document.addEventListener(event,()=>{rsStorefrontLastInteraction=Date.now()},{passive:true});
async function rsAdminStorefrontPresence(){
 if(s.role!=='admin'||!s.user||document.visibilityState!=='visible'||!navigator.onLine||Date.now()-rsStorefrontLastInteraction>60000)return;
 try{
  const status=await edgeRequest('rs10-api','/admin/store-availability',{method:'POST',auth:true,body:{}});
  if(s.role!=='admin')return;
  s.storeAvailability=status;
  const banner=document.getElementById('rs-store-hours');if(banner)banner.outerHTML=rsStoreStatusBanner();
 }catch(error){console.warn('Presencia ADM:',error?.message||error)}
}
let rsPublicReviews=null,rsReviewsLoading=false,rsMyReviews=[],rsMyReviewsLoadedUid='';
async function rsLoadReviews(){if(rsReviewsLoading)return;rsReviewsLoading=true;try{const data=await edgeRequest('rs23-reviews','/public',{auth:false});rsPublicReviews=Array.isArray(data.reviews)?data.reviews:[];if(s.page==='inicio'&&!s.modal)render()}catch{rsPublicReviews=[]}finally{rsReviewsLoading=false}}
async function rsLoadMyReviews(){if(!s.user)return;const uid=s.user.id;try{const data=await edgeRequest('rs23-reviews','/mine',{auth:true});if(s.user?.id===uid){rsMyReviews=Array.isArray(data.reviews)?data.reviews:[];rsMyReviewsLoadedUid=uid;if(['pedidos','inicio'].includes(s.page)&&!s.modal)render()}}catch{}}
async function rsOpenSupportChat(){
 if(!s.user){toast('Inicia sesión en Mi cuenta para escribir a soporte.');return;}
 s.modal='support-chat';s.supportData=null;modal();await rsRefreshSupport(true);
}
let rsSupportNoticeUid='';
async function rsSupportUnread(){if(!s.user)return;const uid=s.user.id;try{const data=await edgeRequest('rs32-support','/unread',{auth:true});if(s.user?.id!==uid)return;const count=Math.max(0,Number(data.count)||0),previous=rsSupportNoticeUid===uid?s.supportUnread:undefined;rsSupportNoticeUid=uid;s.supportUnread=count;updateChangeBadge();if(typeof previous==='number'&&count>previous){toast('Tienes un mensaje nuevo en el chat.');try{if(window.RefillsAndroid?.messageEvent)window.RefillsAndroid.messageEvent();else rsSystemNotice('Nuevo mensaje de Refills Shop','Tienes '+count+' mensaje'+(count===1?'':'s')+' sin leer.','support-'+count+'-'+Date.now(),'support')}catch{}}}catch{}}
async function rsSupportUpload(file){
 if(!file||!s.user)return;
 if(file.size>3145728){toast('El archivo debe tener hasta 3 MB.');return}
 const session=await validAuthSession();if(!session?.access_token)throw Error('Inicia sesión de nuevo.');
 const response=await rsTimedFetch(RS_SUPABASE_URL+'/functions/v1/rs32-support/upload',{method:'POST',headers:{apikey:RS_SUPABASE_KEY,Authorization:'Bearer '+session.access_token,'Content-Type':file.type},body:file},60000);
 const data=await response.json().catch(()=>({}));if(!response.ok)throw Error(data.error||'No se pudo enviar el archivo');
 await rsRefreshSupport(true);
}
let rsVoiceRecorder=null,rsVoiceParts=[];
async function rsToggleVoice(){
 if(rsVoiceRecorder?.state==='recording'){rsVoiceRecorder.stop();return}
 if(!navigator.mediaDevices?.getUserMedia||!window.MediaRecorder){toast('Este dispositivo no admite notas de voz.');return}
 const stream=await navigator.mediaDevices.getUserMedia({audio:true});
 const mime=['audio/webm','audio/ogg','audio/mp4'].find(type=>MediaRecorder.isTypeSupported(type));
 if(!mime){stream.getTracks().forEach(t=>t.stop());toast('No se admite grabación de voz aquí.');return}
 rsVoiceParts=[];rsVoiceRecorder=new MediaRecorder(stream,{mimeType:mime});
 rsVoiceRecorder.ondataavailable=e=>{if(e.data.size)rsVoiceParts.push(e.data)};
 rsVoiceRecorder.onstop=()=>{stream.getTracks().forEach(t=>t.stop());const blob=new Blob(rsVoiceParts,{type:mime});rsVoiceRecorder=null;document.querySelector('[data-action="support-voice"]')?.classList.remove('recording');void rsSupportUpload(blob).catch(e=>toast(e.message))};
 rsVoiceRecorder.start();document.querySelector('[data-action="support-voice"]')?.classList.add('recording');
}
async function rsRefreshSupport(force=false){
 if(s.modal!=='support-chat'||!s.user||document.visibilityState!=='visible')return;
 try{const data=await edgeRequest('rs32-support','/me',{auth:true});if(s.modal!=='support-chat')return;
  if(force||JSON.stringify({messages:data.messages,availability:data.availability})!==JSON.stringify({messages:s.supportData?.messages,availability:s.supportData?.availability})){
   const input=document.getElementById('rs-support-message'),draft=input?.value||'',focused=document.activeElement===input;
   s.supportData=data;modal();const next=document.getElementById('rs-support-message');if(next&&draft){next.value=draft;if(focused)next.focus({preventScroll:true})}
   const list=document.querySelector('.rs-live-messages');if(list)list.scrollTop=list.scrollHeight;
  }
  s.supportUnread=0;updateChangeBadge();
 }catch(e){if(s.modal==='support-chat'&&(!s.supportData||force)){s.supportData={error:e.message};modal()}}
}
setInterval(()=>{if(s.modal==='support-chat')void rsRefreshSupport()},10000);
setInterval(()=>{if(s.user&&s.modal!=='support-chat'&&document.visibilityState==='visible')void rsSupportUnread()},12000);
function rsReviewsMarkup(){if(rsPublicReviews===null&&!rsReviewsLoading)void rsLoadReviews();const rows=rsPublicReviews||[];return '<section class="rs-review-section"><div class="section-head"><h2>Reseñas de clientes</h2><small>Compras completadas y verificadas</small></div>'+(rows.length?'<div class="rs-review-list">'+rows.slice(0,5).map(x=>'<article class="card rs-review"><div><strong>'+esc(x.display_name)+'</strong><span aria-label="'+esc(x.rating)+' de 5 estrellas">'+ '★'.repeat(Math.max(0,Math.min(5,Number(x.rating)||0)))+'</span></div><small>'+esc(x.game_name)+' · '+esc(formatShopDateTime(x.created_at))+'</small><p>'+esc(x.comment)+'</p>'+(x.admin_reply?'<p class="rs-review-reply"><strong>Respuesta de Refills Shop:</strong> '+esc(x.admin_reply)+'</p>':'')+'</article>').join('')+'</div>':'<p class="helper">Las reseñas de compras verificadas aparecerán aquí cuando se publiquen.</p>')+'</section>'}
function home(){
 const greeting=s.user?.name||s.nickname||'Invitado';
 const hasPlan=resellerHasPlan();
 const wallet=s.reseller?.wallet||{};
 const usdtBalance=hasPlan?Number(wallet.USDT||0):0;
 const firstPaid=(s.orders||[]).filter(o=>o.status==='completed'&&o.paymentStatus==='paid').sort((a,b)=>Date.parse(a.createdAt||0)-Date.parse(b.createdAt||0))[0];
 const announcement=(s.changes||[]).find(e=>e.kind==='announcement');
 const announcementCard=announcement?'<button class="rs-news-home card" data-action="open-promos"><small>AVISO DE REFILLS SHOP</small><strong>'+esc(announcement.title)+'</strong><span>'+esc(announcement.detail)+'</span></button>':'';
 const reviewPrompt=s.user&&rsMyReviewsLoadedUid===s.user.id&&firstPaid&&!rsMyReviews.length&&!getStored('first_review_dismissed_'+s.user.id,false)?'<section class="rs-first-review card"><div><strong>Tu recarga está lista</strong><p>¿Cómo fue tu experiencia? Deja una reseña para otros clientes.</p></div><div><button class="btn primary" data-action="review-order" data-id="'+esc(firstPaid.id)+'">Escribir reseña</button><button class="btn ghost" data-action="dismiss-first-review">Ahora no</button></div></section>':'';
 const walletHero=!s.user?`<section class="card home-balance-v6 rs-guest-hero"><span class="eyebrow">REFILLS SHOP · RECARGAS DIGITALES</span><h1>Tu próximo juego empieza aquí</h1><p>Explora las ofertas y comprueba el precio. Crearás tu cuenta antes de confirmar una compra.</p><div class="home-balance-actions"><button class="btn primary" data-action="nav" data-page="recargas">Explorar recargas</button><button class="btn secondary" data-action="nav" data-page="login">Entrar o crear cuenta</button></div></section>`:`<section class="card home-balance-v6">
  <div class="home-balance-heading">
   <span class="home-balance-title">${I('wallet')} Hola, ${esc(greeting)}. Tu saldo</span>
   ${hasPlan?`<span class="home-balance-plan">${esc(s.reseller.plan)}</span>`:''}
  </div>
  <div class="home-balance-amount">${usdtBalance.toFixed(2)} <small>USDT</small></div>
  <div class="home-balance-actions">
   <button class="btn primary" data-action="home-wallet-deposit">${I('plus')} <span>Depositar</span></button>
   <button class="btn secondary" data-action="home-wallet-movements">${I('file')} <span>Movimientos</span></button>
   <button class="btn secondary" data-action="nav" data-page="revendedores">${I('wallet')} <span>Cuenta revendedor</span></button>
  </div>
  ${!hasPlan?`<p class="home-wallet-hint">Para activar tu plan revendedor, deposita al menos 5 USDT o su equivalente en CUP o saldo móvil.</p>`:''}
 </section>`;
 return `${rsStoreStatusBanner()}${walletHero}${announcementCard}${reviewPrompt}
 <button type="button" class="rs-install-entry" data-action="install-refills" aria-label="Instalar Refills Shop en este dispositivo"><svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4"/></svg><span>Instalar app</span></button>
 <div class="notice-grid"><button class="notice" data-action="open-promos"><span class="notice-icon">${I('spark')}</span><span><strong>Ofertas y novedades</strong><small>Descubre recargas y productos</small></span>${I('arrow','tiny arrow')}</button><button class="notice" data-action="nav" data-page="pedidos"><span class="notice-icon">${I('file')}</span><span><strong>Mis pedidos</strong><small>Consulta tus recargas</small></span>${I('arrow','tiny arrow')}</button></div>
 ${sectionMini('Móvil, internet y más',['nauta','cubacel','vpn','sms'],'recargas')}
 ${sectionMini('Juegos disponibles',ITEMS.filter(g=>g.category==='juegos').sort((a,b)=>Number(b.featured)-Number(a.featured)||a.sortOrder-b.sortOrder||a.name.localeCompare(b.name)).slice(0,4).map(g=>g.id),'recargas')}
 ${rsSocialChannels()}
 ${recentTopupsMarkup()}
 ${rsReviewsMarkup()}
 <section class="card home-howto"><div class="live">REFILLS SHOP</div><h2>Una compra sencilla, desde tu móvil</h2><div class="feature-row"><div class="feature">${I('search')} Busca tu juego</div><div class="feature">${I('diamond')} Elige una oferta</div><div class="feature">${I('credit')} Revisa tu pedido</div></div><button class="btn secondary full" data-action="nav" data-page="recargas">Empezar ahora ${I('arrow','tiny')}</button></section>`;
}
function payPills(){
 const id=PAYMENT_METHODS[s.payment]?s.payment:'sm',m=PAYMENT_METHODS[id];
 return `<button type="button" class="pay-current" data-action="open-payment-methods" aria-haspopup="dialog" aria-label="Método de pago: ${esc(m.name)}. Tocar para cambiar">
  <span class="pay-current-icon">${paymentVisual(id)}</span>
  <span class="pay-current-copy"><small>MÉTODO DE PAGO</small><strong>${esc(m.short)}</strong><span>${esc(m.name)}</span></span>
  <span class="pay-current-change">Cambiar ${I('arrow','tiny')}</span>
 </button>`;
}

function gameFamilyName(g){
 return String(g?.name||'Juego').trim().replace(/\s+(?:LATAM|GLOBAL|BRASIL|BRAZIL|EUROPA|EU|NA|NORTEAMERICA|USA|US|MENA|ASIA|SEA|TURQUIA|TURKEY|INDIA)$/i,'').trim();
}
function regionDisplayName(region){
 const key=String(region||'Global').trim().toUpperCase();
 const names={BR:'Brasil',BRASIL:'Brasil',EU:'Europa',US:'Estados Unidos',USA:'Estados Unidos',NA:'Norte América',SA:'Sudamérica',ID:'Indonesia',TW:'Taiwán',CIS:'Comunidad de Estados Independientes',LATAM:'Latinoamérica',SEA:'Sudeste Asiático',MENA:'Oriente Medio y Norte de África',GLOBAL:'Global'};
 return names[key]||String(region||'Global');
}
function regionDescription(){return ''}
function gameFamilyKey(g){
 return (gameFamilyName(g)||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
}
function gameRegionOptions(g){
 if(!g)return [];
 const games=ITEMS.filter(x=>x.category===g.category&&gameFamilyKey(x)===gameFamilyKey(g));
 const choices=[],seen=new Set();
 for(const x of games){
  const regions=[...new Set((x.offers||[]).map(o=>String(o.region||'').trim()).filter(Boolean))];
  if(!regions.length)regions.push(String(x.name).match(/\s+(GLOBAL|LATAM|BRASIL|EU|EUROPA|USA|ASIA|NA)$/i)?.[1]||'Global');
  for(const region of regions){
   const key=x.id+'|'+region;
   if(seen.has(key))continue;seen.add(key);
   choices.push({id:x.id,region,name:x.name,offerCount:x.offers.filter(o=>String(o.region||'Global')===region).length});
  }
 }
 return choices;
}
function openRegionGame(id,region=''){
 const g=itemBy(id);if(!g)return;
 window.rsTrackStep?.('offer');
 s.payment=resellerHasPlan()?'balance':'sm';s.detailId=id;s.selected=0;s.checkoutSession=null;s.regionChoice=region||null;s.player='';s.offerGroup='recargas';s.playerTargets={};s.playerCheck=null;s.qty=1;s.modal=null;s.page='detalle';
 const matches=(g.offers||[]).map((o,i)=>({o,i})).filter(x=>!s.regionChoice||String(x.o.region||'Global')===s.regionChoice);
 const selected=[...matches].filter(x=>offerGroup(x.o)==='recargas').sort((a,b)=>offerAmountForSorting(a.o)-offerAmountForSorting(b.o))[0]||[...matches].sort((a,b)=>offerAmountForSorting(a.o)-offerAmountForSorting(b.o))[0];
 if(selected){s.selected=selected.i;s.offerGroup=offerGroup(selected.o)}
 render(true);history.replaceState(null,'','#producto/'+id);
}
function familyCatalogCard(name,g,action,identifier){
 return '<article class="product product-horizontal product-clickable rs-family-card" data-action="'+esc(action)+'" '+(action==='open-item'?'data-id="':'data-value="')+esc(identifier)+'" role="button" tabindex="0" aria-label="Elegir región de '+esc(name)+'">'+
 '<div class="product-cover">'+(g?'<img loading="lazy" decoding="async" src="'+esc(photo(g))+'" alt="'+esc(name)+'">':'')+'</div>'+
 '<div class="product-info"><strong class="product-name">'+esc(name)+'</strong></div><div class="product-payment rs-family-arrow">'+I('arrow','tiny')+'</div></article>';
}
function catalogueFamilyCards(items){
 const seen=new Set(),result=[];
 for(const g of items){
  const family=g.category==='juegos'||g.category==='gift';const key=family?g.category+':'+gameFamilyKey(g):g.id;
  if(seen.has(key))continue;seen.add(key);
  if(!family){result.push(card(g));continue}
  result.push(familyCatalogCard(gameFamilyName(g),g,'open-item',g.id));
 }
 return result.join('');
}
function catalog(isGift=false){
 const list=ITEMS.filter(g=>(isGift?g.category==='gift':s.filter==='todos'?g.category!=='gift':g.category===s.filter))
 .filter(g=>g.name.toLowerCase().includes(s.search.trim().toLowerCase())||(g.desc||'').toLowerCase().includes(s.search.trim().toLowerCase()));
 list.sort(s.sort==='price'?(a,b)=>minPrice(a)-minPrice(b):s.sort==='z'?(a,b)=>b.name.localeCompare(a.name):((a,b)=>a.name.localeCompare(b.name)));
 const visible=list;
 return `<div class="catalog-top"><div class="eyebrow">REFILLS SHOP / CATÁLOGO</div><h1 class="page-title">${isGift?'Gift Cards':'Recargas'}</h1><p class="page-lead">${isGift?'Tarjetas de regalo y códigos digitales':'Juegos, recargas móviles y servicios digitales'}</p>
 <div class="catalog-toolbar"><label class="searchbox">${I('search')}<input id="catalog-search" autocomplete="off" type="search" placeholder="Buscar juego o tarjeta..." value="${esc(s.search)}"></label><select id="sort-catalog" class="select" aria-label="Ordenar catálogo"><option value="name" ${s.sort==='name'?'selected':''}>A-Z</option><option value="price" ${s.sort==='price'?'selected':''}>Menor precio</option><option value="z" ${s.sort==='z'?'selected':''}>Z-A</option></select></div>
 <div class="chip-row">${(isGift?[['todos','Todas las tarjetas']]:[['todos','Todo'],['juegos','Juegos'],['movil','Móvil e internet']]).map(([id,l])=>`<button class="chip ${s.filter===id?'active':''}" data-action="filter" data-value="${id}">${l}</button>`).join('')}</div>
 <div class="section-head" style="margin-top:0"><h2>${visible.length} productos disponibles</h2></div><div id="catalog-results">${visible.length?`<div class="catalog-grid">${catalogueFamilyCards(visible)}</div>`:`<div class="empty">${I('search')}<h3>${ITEMS.length?'No hay resultados':'Próximamente nuevas recargas'}</h3><p>${ITEMS.length?'Prueba con otro nombre o cambia los filtros.':'Estamos preparando el catálogo. Los productos aparecerán cuando el administrador los publique.'}</p><button class="btn secondary" data-action="reset-filters">Mostrar todos</button></div>`}</div></div>`;
}

function offerGroup(o){
 if(o?.kind==='manual')return 'recargas';
 const name=String(o?.title||o?.name||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
 const kind=String(o?.kind||'').toLowerCase();
 // La clasificación tiene prioridad explícita: las recargas son únicamente moneda virtual.
 if(kind==='pin'||/\bpin\b|codigo\s+pin|key\s+digital|gift.?card|voucher|tarjeta\s+de\s+regalo/.test(name))return 'pin';
 // Los paquetes para subir niveles son pases, incluso si no incluyen la palabra "pase".
 if(/\bpase\b|\bpass\b|\bseason\b|temporada|booyah|battle.?pass|strike.?pass|twilight.?pass|level[\s-]*up|subida\s+de\s+nivel|mejora\s+de\s+nivel|paquete\s+de\s+nivel|pase\s+de\s+nivel|acceso\s+evo|\bnivel\s*\d+/.test(name))return 'pases';
 if(/membresia|membership|semanal|mensual|weekly|monthly|suscripcion|starlight|\bvip\b|\bprime\b/.test(name))return 'membresias';
 if(/fragment|cofre|\bcaja(?:s)?\b|chest|crate|\blucky\s+bag\b|\bsafe\b|pre.?order|skin|cosmetic|\bloot\b|\bemote\b|\bgesto\b|\bobjeto\b|\bmaterial\b|\bitem\b|coleccionable|\bdeal\b|arma\s*evo/.test(name))return 'coleccionables';
 // Monedas recargables: diamantes, oro, Robux, BC, FC Points, plata y similares.
 if(/\bdiamonds?\b|\bdiamantes?\b|\bgold\b|\boro\b|\brobux\b|\bbc\b|\bsilver\b|\bplata\b|\bcoins?\b|\bmonedas?\b|\bgems?\b|\bgemas?\b|\bpoints?\b|\bpuntos?\b|\bfc\s*points\b|\buc\b|\bcp\b|\bcredits?\b|\bcreditos?\b|\bcristales?\b|\btokens?\b|\bcash\b|\bjewels?\b/.test(name))return 'recargas';
 // Ante ofertas ambiguas no mezclar productos especiales con las monedas.
 return 'coleccionables';
}
const OFFER_TABS=[['recargas','Recargas'],['pases','Pases'],['membresias','Membresías'],['pin','PIN'],['coleccionables','Coleccionables']];

function primaryTargetField(offer){
 const fields=Array.isArray(offer?.targetSchema)?offer.targetSchema:[];
 const textFields=fields.filter(f=>f&&f.type!=='select');
 return textFields.find(f=>/^(?:player_?id|user_?id|uid|role_?id|service_user_id|account_?id|game_?id)$/i.test(String(f.key||'')))||textFields[0]||null;
}
function playerTargetData(offer,validate=false){
 const fields=Array.isArray(offer?.targetSchema)?offer.targetSchema:[];
 const isRobloxUsername=isRobloxUsernameGame(itemBy(s.detailId));
 const primary=primaryTargetField(offer),stored=s.playerTargets?.[offer.id]||{},payload={};
 for(const field of fields){
  const key=String(field?.key||'');if(!key)continue;
  // Central One exposes a fixed 2FA option for this product. Keep it internal;
  // the customer only supplies the Roblox username.
  if(isRobloxUsername&&key==='additional_information'){payload[key]='si';continue;}
  const value=String(primary&&field.key===primary.key?s.player:stored[key]||'').trim();
  if(validate&&(!value||value.length>80))throw Error('Completa '+String(field.label||field.key||'este campo')+' en la pantalla anterior.');
  if(validate&&field.type==='select'&&Array.isArray(field.options)&&field.options.length&&!field.options.some(v=>String(v.value)===value))throw Error('Elige una región o servidor válido.');
  if(value)payload[key]=value;
 }
 return payload;
}
function playerExtraFields(offer){
 if(isRobloxUsernameGame(itemBy(s.detailId)))return '';
 const fields=Array.isArray(offer?.targetSchema)?offer.targetSchema:[],primary=primaryTargetField(offer);
 const stored=s.playerTargets?.[offer.id]||{};
 const extra=fields.filter(f=>f?.key&&f.key!==primary?.key);
 if(!extra.length)return '';
 return '<div class="rs-target-container"><strong>Datos del juego y región</strong><small>Completa estos campos ahora; no volveremos a pedirlos al pagar.</small>'
 +extra.map(f=>{
  const key=String(f.key),label=itemBy(s.detailId)?.id==='roblox-usuario'&&key==='additional_information'?'¿Tienes activada la verificación en dos pasos (2FA)?':String(f.label||key),value=String(stored[key]||'');
  if(f.type==='select'&&Array.isArray(f.options)){
   return '<label class="rs-target-label">'+esc(label)+'<select class="field rs-target-field" data-target-key="'+esc(key)+'"><option value="">Seleccionar…</option>'+f.options.map(v=>'<option value="'+esc(v.value)+'" '+(String(v.value)===value?'selected':'')+'>'+esc(v.label||v.value)+'</option>').join('')+'</select></label>';
  }
  return '<label class="rs-target-label">'+esc(label)+'<input class="field rs-target-field" data-target-key="'+esc(key)+'" maxlength="80" autocomplete="off" value="'+esc(value)+'" placeholder="'+esc(label)+'"></label>';
 }).join('')+'</div>';
}
function savedPlayerAccounts(){
 const rows=s.user?.id?getStored('players_'+s.user.id,[]):[];
 return Array.isArray(rows)?rows.filter(x=>x&&typeof x.gameId==='string'&&typeof x.player==='string').slice(0,20):[];
}
function savedPlayerPicker(g){
 const rows=savedPlayerAccounts().filter(x=>x.gameId===g.id&&x.region===String(s.regionChoice||'Global'));
 return '<div class="rs-saved-player-picker"><strong>Mis cuentas de '+esc(g.name)+'</strong>'+(rows.length?'<div class="rs-saved-player-list">'+rows.map(x=>'<button type="button" class="rs-saved-player-item" data-action="use-player" data-player="'+esc(x.player)+'"><span><b>'+esc(x.name||'Cuenta guardada')+'</b><small>ID '+esc(x.player)+'</small></span><span>Usar</span></button>').join('')+'</div><small>Guardadas en este dispositivo.</small>':'<p class="helper">Cuando se confirme un ID podrás guardarlo aquí para comprar de nuevo.</p>')+'</div>';
}
function rsPendingDuplicate(gameId,offerId,player){
 return (s.orders||[]).find(x=>x.gameId===gameId&&x.offerId===offerId&&String(x.player||'').trim()===String(player||'').trim()&&x.paymentStatus!=='refunded'&&['pending','processing','uploading'].includes(String(x.status||'').toLowerCase()));
}
function playerVerificationCard(offer){
 if(isRobloxUsernameGame(itemBy(s.detailId)))return '';
 const check=s.playerCheck;
 if(!check||check.offerId!==offer?.id||check.player!==s.player)return '';
 const valid=check.status==='valid',invalid=check.status==='invalid';
 return '<div class="rs-player-card '+(valid?'valid':invalid?'invalid':'unknown')+'" role="status"><span class="rs-player-card-icon">'+I(valid?'check':invalid?'close':'info')+'</span><div class="rs-player-card-copy"><small>'+esc(valid?'CUENTA VERIFICADA':invalid?'REVISA EL ID':'CONSULTA NO DISPONIBLE')+'</small><strong>'+esc(valid?(check.name||'ID confirmado'):invalid?'No se encontró la cuenta':'No pudimos consultar el nombre')+'</strong><span>'+esc(valid?'ID '+s.player:check.message||'Inténtalo de nuevo.')+'</span></div>'+(valid?'<button type="button" class="btn secondary small" data-action="save-player">Guardar ID</button>':'')+'</div>';
}

let rsPlayerVerifyDebounce=null;
let rsPlayerVerifyGeneration=0;
function queuePlayerVerification(){
 rsPlayerVerifyGeneration++;
 if(rsPlayerVerifyDebounce){clearTimeout(rsPlayerVerifyDebounce);rsPlayerVerifyDebounce=null}
 const offer=itemBy(s.detailId)?.offers?.[s.selected];
 if(s.page!=='detalle'||!offer||isRobloxUsernameGame(itemBy(s.detailId))||offer.kind==='pin'||!Array.isArray(offer.targetSchema)||!offer.targetSchema.length)return;
 const value=String(s.player||'').trim();
 if(value.length<3)return;
 try{playerTargetData(offer,true)}catch{return}
 const generation=rsPlayerVerifyGeneration;
 rsPlayerVerifyDebounce=window.setTimeout(()=>{
  rsPlayerVerifyDebounce=null;
  if(generation!==rsPlayerVerifyGeneration||s.page!=='detalle')return;
  const current=itemBy(s.detailId)?.offers?.[s.selected];
  if(current?.id!==offer.id)return;
  void verifyPlayerIdentity(generation);
 },950);
}
async function verifyPlayerIdentity(expectedGeneration=rsPlayerVerifyGeneration){
 const offer=itemBy(s.detailId)?.offers?.[s.selected];
 const value=String(document.getElementById('player-input')?.value||s.player||'').trim();
 s.player=value;
 if(!offer){toast('Selecciona una oferta.');return}
 if(isRobloxUsernameGame(itemBy(s.detailId))){s.playerCheck=null;return}
 if(!s.user){try{await ensureGuestSession()}catch(error){toast(error?.message||'No se pudo iniciar la compra como invitado.');return}}
 if(offer.kind==='pin'&&!offer.targetSchema?.length){toast('Este producto no necesita validar un jugador.');return}
 if(value.length<3){toast('Escribe primero el ID del jugador.');document.getElementById('player-input')?.focus();return}
 let payload;
 try{payload=playerTargetData(offer,true)}catch(err){toast(err.message);return}
 if(!offer.id||!Array.isArray(offer.targetSchema)||!offer.targetSchema.length){
  s.playerCheck={offerId:offer.id,player:value,status:'unverified',message:'La validación automática no está disponible para este producto.'};
  render();return;
 }
 if(!s.user){toast('Inicia sesión para verificar el jugador.');return}
 const btn=document.querySelector('[data-action="verify-player"]');
 if(btn){btn.disabled=true;btn.textContent='Verificando…'}
 try{
  const result=await edgeRequest('rs10-api','/player/validate',{method:'POST',auth:true,body:{offerId:offer.id,targetPayload:payload}});
  if(expectedGeneration!==rsPlayerVerifyGeneration||itemBy(s.detailId)?.offers?.[s.selected]?.id!==offer.id||s.player!==value)return;
  s.playerCheck={offerId:offer.id,player:value,status:result.status||'unverified',name:result.status==='valid'?String(result.playerName||''):'',message:result.status==='invalid'?'No se pudo confirmar ese ID. Revisa los datos.':result.status==='valid'?'Jugador verificado correctamente.':'La verificación automática no está disponible para este producto.'};
  render();
  if(result.status==='valid')toast(result.playerName?'Jugador: '+result.playerName:'ID confirmado.');
  else toast(s.playerCheck.message);
 }catch(err){
  if(expectedGeneration!==rsPlayerVerifyGeneration||itemBy(s.detailId)?.offers?.[s.selected]?.id!==offer.id||s.player!==value)return;
  s.playerCheck={offerId:offer.id,player:value,status:'unverified',message:'No se pudo consultar el nombre: '+(err?.message||'intenta de nuevo')};
  render();toast('No se pudo verificar automáticamente. Los datos seguirán disponibles para revisión.');
 }finally{if(btn){btn.disabled=false}}
}

let rsDlsOffers=null,rsDlsLoading=false,rsDlsError=false,rsDlsSelected='',rsDlsPayment='sm';
const rsDlsSeen=new Set();
function rsDlsPromptSeen(id){const key='rs-dls-seen:'+s.user?.id+':'+id;try{return rsDlsSeen.has(key)||sessionStorage.getItem(key)==='1'}catch{return rsDlsSeen.has(key)}}
function rsDlsMarkSeen(id){const key='rs-dls-seen:'+s.user?.id+':'+id;rsDlsSeen.add(key);try{sessionStorage.setItem(key,'1')}catch{}}
const rsDlsAvailability='Consulta si el ADM está activo antes de continuar. Las recargas de DLS son manuales.';
function rsDlsPrompt(){if(!s.user||s.modal||s.dlsOwner!==s.user.id)return;const o=(s.dlsRequests||[]).find(x=>x.status==='accepted'&&!rsDlsPromptSeen(x.id));if(!o)return;rsDlsMarkSeen(o.id);s.dlsPromptId=o.id;s.modal='rs-dls-accepted';modal();}
const rsDlsMethods=['sm','cup','mitransfer','usdt','cash_cup','cash_usd'];
function rsDlsAttachOffers(g){
 if(!g||rsDlsOffers===null)return;
 g.manualDls=true;g.desc='Entrega manual · Solicitud de Google Play';
 g.offers=rsDlsOffers.map(o=>({...o,title:o.name,kind:'manual',region:'Google Play',targetSchema:[],inStock:true,purchasable:true}));
}
function rsDlsRequestMarkup(g){
 if(rsDlsOffers!==null){rsDlsAttachOffers(g);if(g.offers.length)return detail();}
 if(!rsDlsLoading&&!rsDlsError&&rsDlsOffers===null){rsDlsLoading=true;void edgeRequest('rs10-api','/dls/requests/catalog',{auth:false}).then(x=>{rsDlsOffers=x.offers||[];s.rates={...s.rates,cashUsdCupRate:Number(x.cashUsdCupRate||0)};rsDlsAttachOffers(g);s.selected=0;s.offerGroup='recargas';s.regionChoice='';}).catch(()=>{rsDlsError=true}).finally(()=>{rsDlsLoading=false;if(s.page==='detalle'&&s.detailId===g.id)render()});}
 return '<button class="detail-back" data-action="nav" data-page="recargas">Volver al catálogo</button>'+rsPurchaseProgress(2)+'<section class="card panel"><h1>Dream League Soccer</h1><p>'+ (rsDlsLoading?'Cargando ofertas…':rsDlsError?'No se pudieron consultar las ofertas.':'No hay ofertas publicadas.')+'</p>'+(rsDlsError?'<button class="btn secondary" data-action="rs-dls-retry">Reintentar</button>':'')+'</section>';
}
function rsDlsLinkFormat(value){
 try{const u=new URL(String(value||'').trim());return u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&u.href.length<=2048&&u.hostname==='play.app.goo.gl'&&/^\/[A-Za-z0-9_-]{8,128}$/.test(u.pathname)&&!u.search&&!u.hash;}catch{return false;}
}
function rsDlsLinkFields(){return '<details class="rs-howto"><summary class="rs-howto-toggle"><span class="rs-howto-icon">?</span><span><strong>¿Cómo recargar?</strong><small>Ver instrucciones y enlace de Google Play</small></span><span class="rs-howto-chevron">⌄</span></summary><section class="card panel rs-dls-guide"><div class="rs-dls-guide-head"><span class="stage">1</span><div><h2>Compra de un amigo en DLS</h2><p class="helper">Prepara el enlace de pago de Google Play para tu oferta. La entrega será manual.</p></div></div><ol class="rs-dls-steps"><li><b>Activa una VPN de Estados Unidos</b><span>Hazlo antes de abrir DLS si tu cuenta de Google Play es de EE. UU. Revisa también que la región real de tu cuenta de Play sea EE. UU.; la VPN por sí sola no cambia esa región.</span></li><li><b>Abre DLS y elige la oferta</b><span>Busca dentro del juego exactamente la misma oferta que seleccionaste aquí. En la pantalla de Google Play verifica el producto y el precio en USD.</span></li><li><b>Elige «Solicitar que otra persona pague»</b><span>En los métodos de pago de Google Play toca esa opción y después «Compartir enlace de pago».</span></li><li><b>Copia el enlace para tu amigo</b><span>Selecciona «Copiar» o compártelo contigo mismo, vuelve a Refills Shop y pégalo abajo. El enlace vence a las 24 horas.</span></li></ol><label class="sheet-label" for="rs-dls-google-link">Enlace de compra de un amigo<input id="rs-dls-google-link" class="field" type="url" inputmode="url" maxlength="2048" value="'+esc(s.dlsGoogleLink||'')+'" placeholder="https://play.app.goo.gl/…" autocomplete="off"></label><p id="rs-dls-link-feedback" class="helper" role="status">Se comprobará el formato. La vigencia, región y oferta requieren revisión.</p><div class="rs-dls-note">Si no aparece la opción, el precio no está en USD o no coincide la oferta, detente y no pagues. Google Play exige que quien solicita y quien paga estén en la misma región. Nunca compartas contraseñas ni códigos de vinculación de tu cuenta.</div><a class="rs-dls-official" href="https://support.google.com/googleplay/answer/14551162?hl=es" target="_blank" rel="noopener noreferrer">Ver instrucciones oficiales de Google Play ↗</a><p class="rs-confirm-warning">El administrador revisará la oferta y la región antes de mostrarte cómo transferir. No pagues hasta recibir su autorización.</p></section></details>';}
async function rsDlsSend(button){
 if(!s.user){try{await ensureGuestSession()}catch(error){toast(error?.message||'No se pudo iniciar la compra como invitado.');return}}
 const contactPhone=(s.dlsContactPhone||'').trim().replace(/[\s()-]/g,'');if(!/^\+?[0-9]{8,15}$/.test(contactPhone)){toast('Escribe un número de teléfono válido.');return;}
 const googleLink=String(s.dlsGoogleLink||'').trim();if(!rsDlsLinkFormat(googleLink)){toast('El enlace de Google Play no es válido.');return;}
 const offerId=rsDlsOffers?.[s.selected]?.id,method=s.payment,o=rsDlsOffers?.find(o=>o.id===offerId),q=priceFor(o,method);
 if(!o||!q||q.amount<=0||!['sm','cup','mitransfer'].includes(method)){toast('Elige una oferta y un método de transferencia disponible.');return;}
 button.disabled=true;
 try{await edgeRequest('rs10-api','/dls/requests',{method:'POST',body:{offerId,method,googleLink,contactPhone}});s.modal=null;await loadCustomerOrders();navigate('pedidos');toast('Solicitud recibida. Espera la revisión del enlace antes de transferir.');}catch(e){toast(e.message||'No se pudo enviar la solicitud.');}finally{button.disabled=false;}
}
function rsRobloxUserRulesMarkup(){
 return `<details class="rs-howto"><summary class="rs-howto-toggle"><span class="rs-howto-icon">?</span><span><strong>¿Cómo recargar?</strong><small>Ver requisitos y pasos para recibir Robux</small></span><span class="rs-howto-chevron">⌄</span></summary><section class="card panel rs-dls-guide rs-roblox-user-rules">
 <div class="rs-dls-guide-head"><span class="stage">1</span><div><h2>Antes de comprar Robux</h2><p class="helper">Revisa estos pasos para que la recarga llegue a la cuenta correcta.</p></div></div>
 <ol class="rs-dls-steps">
 <li><b>Comprueba tu usuario de Roblox</b><span>Usa tu nombre de usuario exacto, sin @. Revisa cada letra antes de continuar. Nunca compartas tu contraseña.</span></li>
 <li><b>Elige la modalidad que corresponde a tu cuenta</b><span>Selecciona una oferta marcada 18+ o U18 según la modalidad indicada por el proveedor. No cambies ni falsees la edad de tu cuenta.</span></li>
 <li><b>Activa la verificación en dos pasos (2FA)</b><span>Actívala desde Roblox → Configuración → Seguridad. El proveedor exige que esté activada para completar la transferencia; no necesitas introducir otro dato en REFILLS SHOP.</span></li>
 <li><b>Comprueba los requisitos y límites de Roblox</b><span>Roblox puede exigir verificación de edad a usuarios de 16 años o más. Para menores de 16 se requiere una cuenta parental vinculada y aprobación en cada transferencia; algunas regiones exigen aprobación hasta los 18. La verificación en dos pasos habilita límites ampliados de transferencia.</span></li>
 <li><b>Acepta la transferencia en Roblox</b><span>Cuando recibas la notificación, revisa el importe y selecciona Aceptar. Si no cumples los requisitos de edad o aprobación, la transferencia puede quedar pendiente o cancelarse.</span></li>
 </ol>
 <div class="rs-dls-note"><b>Importante:</b> No compartas contraseñas, códigos de seguridad ni códigos de recuperación. Comprueba el usuario y la oferta antes de pagar.</div>
 <a class="rs-dls-official" href="https://en.help.roblox.com/hc/es/articles/48510707796756-Enviar-y-recibir-Robux" target="_blank" rel="noopener noreferrer">Consultar requisitos oficiales de Roblox ↗</a>
 <p class="rs-confirm-warning">Debajo encontrarás el campo de usuario y las ofertas disponibles. Elige una oferta que coincida con la modalidad de tu cuenta y revisa su precio antes de continuar.</p>
 </section></details>`;
}
function detail(){
 const g=itemBy(s.detailId);if(!g)return home();
 if(g.id==='dreamleaguesoccer'&&!g.offers?.length)return rsDlsRequestMarkup(g);
 if(!g.offers?.length){return `<button class="detail-back" data-action="nav" data-page="${g.category==='gift'?'gift':'recargas'}">${I('back','tiny')} Volver al catálogo</button><div class="detail-head"><div class="detail-icon"><img src="${photo(g)}" alt="${esc(g.name)}"></div><div><h1>${esc(g.name)}</h1><p>Recarga directa por nombre de usuario</p></div></div><div class="card empty"><h3>Próximamente</h3><p>Este juego ya está en el catálogo. Sus ofertas aparecerán aquí cuando estén publicadas y verificadas.</p></div>`;}
 const o=g.offers[s.selected]||g.offers[0],p=currentPrice(o);
 const selectedPrice=p?displayPrice(o):'Costo pendiente';
 const filteredOffers=sortedOffersForDisplay(g);
 const cashMinimum=s.payment==='cash_usd'&&!cashUsdEligible(o);
 const purchaseAvailable=s.salesEnabled&&o.purchasable&&o.inStock;const methodAvailable=purchaseAvailable&&!cashMinimum&&(!g.manualDls||['sm','cup','mitransfer'].includes(s.payment))&&(s.payment==='sm'?!!rsRecipientConfig().smReceiver:s.payment==='cup'?!!(rsRecipientConfig().cupCard&&rsRecipientConfig().cupConfirmPhone):s.payment==='usdt'?(s.paymentConfig.usdtEnabled&&!!s.paymentConfig.usdtAddress):s.payment==='mitransfer'?!!rsRecipientConfig().mitransferPhone:s.payment==='balance'?(resellerHasPlan()&&!!currentPrice(o,'balance')):true);
 return `<button class="detail-back" data-action="nav" data-page="${g.category==='gift'?'gift':'recargas'}">${I('back','tiny')} Volver al catálogo</button>
 ${g.id==='roblox-usuario'?'':`<div class="detail-head"><div class="detail-icon"><img src="${photo(g)}" alt="${esc(g.name)}"></div><div><h1>${esc(g.name)}</h1><p>${esc(g.region)} · ${esc(g.desc)}</p></div></div>`}
 ${rsPurchaseProgress(2)}${g.id==='roblox-usuario'?rsRobloxUserRulesMarkup():''}
 <div class="detail-layout"><div>
 ${g.manualDls?rsDlsLinkFields():` <section class="card panel ${o.kind==='pin'?'rs-pin-no-player':''}"><h2><span class="stage">${g.id==='roblox-usuario'?'2':'1'}</span>${o.kind==='pin'?'Entrega de código PIN':g.id==='roblox-usuario'?'Introduce tu usuario de Roblox':g.category==='gift'?'Datos del destinatario':g.category==='movil'?'Introduce tu dato de recarga':'Escribe tu ID de jugador'}</h2>${o.kind==='pin'?`<p class="rs-pin-intro">Este producto entrega un código digital y no necesita ID de jugador. Elige la oferta y continúa con el pago.</p>`:''}<div class="input-group"><input class="field" id="player-input" maxlength="80" autocomplete="off" value="${esc(s.player)}" placeholder="${g.id==='roblox-usuario'?'Usuario de Roblox (sin @)':g.category==='juegos'?'ID del jugador':g.category==='gift'?'Correo o ID destinatario':'Número o cuenta de destino'}"><button class="btn secondary vx-paste-btn" type="button" data-action="paste-player">${I('copy','tiny')} Pegar</button></div><p class="helper">${g.id==='roblox-usuario'?'Escribe el username exacto de Roblox, sin @. No se comprueba automáticamente.':'El ID se verifica automáticamente al escribirlo.'}</p>${playerExtraFields(o)}${playerVerificationCard(o)}${isRobloxUsernameGame(g)?'':savedPlayerPicker(g)}</section>`}
 <section class="card panel"><h2><span class="stage">${g.id==='roblox-usuario'?'3':'2'}</span>Elige tu oferta</h2><div class="payment-selector"><div><strong>Método de pago</strong><small>Selecciona cómo quieres pagar.</small></div>${payPills()}</div>
 ${s.payment==='cash_usd'?'<p class="helper" style="padding:10px 12px;border:1px solid #315a88;border-radius:10px;margin:12px 0">USD efectivo: consulta todos los precios. Solo puedes comprar ofertas cuyo precio final sea de al menos 10 USD. El total se redondea de 1 en 1 USD (no de 5 en 5).</p>':''}
 <div class="rs-offer-tabs" role="group" aria-label="Categorías de ofertas">${OFFER_TABS.map(([id,title])=>{const count=g.offers.filter(o=>offerGroup(o)===id&&(!s.regionChoice||String(o.region||'Global')===s.regionChoice)).length;return `<button class="rs-offer-tab ${s.offerGroup===id?'active':''}" data-action="offer-group" data-value="${id}" type="button" aria-pressed="${s.offerGroup===id}">${title}<span>${count}</span></button>`}).join('')}</div><div class="offers-grid">${filteredOffers.length?filteredOffers.map(({offer,index:i})=>{const selected=s.selected===i,amount=displayPrice(offer),belowMinimum=s.payment==='cash_usd'&&!cashUsdEligible(offer);return `<button type="button" class="offer-row ${selected?'active':''}" data-action="select-offer" data-index="${i}" aria-pressed="${selected}">
 <span class="offer-game-icon"><img src="${photo(g)}" alt="${esc(g.name)}"></span>
 <span class="offer-info"><strong>${esc(offer.title)}</strong><small>${esc(offer.bonus||g.region||'Recarga digital')}</small><small class="offer-game-name">${esc(g.name)}</small>${!offer.purchasable?'<small class="offer-unavailable">'+esc(offer.purchaseDisabledReason||'No disponible temporalmente')+'</small>':''}</span>
 <span class="offer-payment"><small>${I(PAYMENT_METHODS[s.payment].icon,'tiny')} ${esc(paymentName())}</small><strong>${amount}</strong>${belowMinimum?'<small style="color:#ffbf78">No alcanza el mínimo</small>':''}</span>
 </button>`}).join(''):`<div class="rs-empty-offers">No hay ofertas de esta categoría para este juego.</div>`}</div></section></div>
 <div class="rs-detail-submit">${!purchaseAvailable?'<p class="helper">'+esc(o.purchaseDisabledReason||'Esta oferta no está disponible en este momento.')+'</p>':!methodAvailable?'<p class="helper">Este método no está disponible para esta oferta. Elige otro método de pago.</p>':''}<button class="btn primary" data-action="checkout" ${!methodAvailable?'disabled':''}>${I('credit','tiny')} Pagar ${selectedPrice}</button></div></div>`;
}
const RS_OFFLINE_PAYMENT_QUEUE='rs_offline_payment_queue_v1';
let rsOfflinePaymentSyncing=false;
function rsOfflineQueueRead(){try{const x=JSON.parse(localStorage.getItem(RS_OFFLINE_PAYMENT_QUEUE)||'[]');return Array.isArray(x)?x:[]}catch{return []}}
function rsOfflineQueueWrite(x){try{localStorage.setItem(RS_OFFLINE_PAYMENT_QUEUE,JSON.stringify(x.slice(-12)))}catch{}}
function rsQueuePayment(payload,code){const rows=rsOfflineQueueRead().filter(x=>x?.payload?.clientRequestId!==payload.clientRequestId);rows.push({userId:s.user?.id||'',payload,code,queuedAt:new Date().toISOString()});rsOfflineQueueWrite(rows)}
async function rsSyncOfflinePayments(){if(rsOfflinePaymentSyncing||!navigator.onLine||!s.user?.id)return;const rows=rsOfflineQueueRead();if(!rows.length)return;rsOfflinePaymentSyncing=true;try{const keep=[];for(const item of rows){if(item.userId!==s.user.id){keep.push(item);continue}try{const result=await edgeRequest('rs10-api','/orders',{method:'POST',auth:true,body:item.payload});if(!result?.ok&&!result?.order)throw Error('No confirmado');toast('Pedido '+String(result.order?.code||item.code||'')+' sincronizado. Revisa Mis pedidos.')}catch{keep.push(item)}}rsOfflineQueueWrite(keep);if(keep.length<rows.length)await loadCustomerOrders()}finally{rsOfflinePaymentSyncing=false}}
window.addEventListener('online',()=>{void rsSyncOfflinePayments()});
function rsReceiptMarkup(o,ref){
 if(!o)return '<div class="card panel"><h2>Consultando pedido</h2><button class="btn secondary full" data-action="refresh-orders">Actualizar estado</button></div>';
 const st=clientOrderStatus(o.status),paid=o.paymentStatus==='paid',complete=st.key==='complete'&&paid,failed=st.key==='rejected',color=complete?'#43dfa0':failed?'#ff828c':st.key==='refunded'?'#bda5ff':paid?'#61b8ff':'#f6c453',g=itemBy(o.gameId)||ITEMS.find(x=>x.name===o.gameName);
 const submittedPayment=!paid&&st.key!=='rejected'&&o.status==='pending'&&['mobile','card','wallet'].includes(o.method);
 const headline=complete?'Entregado correctamente':failed?'Pedido con incidencia':st.key==='refunded'?'Pedido reembolsado':paid?'Pago confirmado · entrega pendiente':submittedPayment?'Todavía no hemos recibido el pago':'verificando pago';
 const field=(label,value)=>'<div class="rs-ready-field"><small>'+esc(label)+'</small><strong>'+esc(value||'—')+'</strong></div>';
 const elapsed=o.deliveryTime||o.deliverySeconds?(o.deliveryTime||Math.round(Number(o.deliverySeconds))+' s'):'—';
 return '<article class="rs-ready-receipt"><header class="rs-ready-head"><div class="rs-ready-brand"><strong>REFILLS <span>SHOP</span></strong></div><span class="order-status-v4 '+st.key+'">'+esc(st.label)+'</span><div class="rs-ready-game">'+(g?'<img src="'+esc(photo(g))+'" alt="">':'')+'<div><small>'+esc(o.gameName||'Compra digital')+'</small><h2>'+esc(o.offer||'Pedido')+'</h2></div></div><p class="rs-ready-message" style="color:'+color+'">'+esc(headline)+'</p></header><div class="rs-ready-body"><div class="rs-ready-grid">'+field('ID recargado',o.player)+field('Nombre de la cuenta',o.playerName||'No disponible')+field('Tiempo de entrega',elapsed)+field('Fecha',o.date)+field('Código del pedido',o.ref)+'</div><div class="rs-order-timeline"><span class="done">✓ Pedido creado</span><span class="'+(paid?'done':'current')+'">'+(paid?'✓':'•')+' Pago '+(paid?'confirmado':'pendiente')+'</span><span class="'+(complete?'done':paid?'current':'')+'">'+(complete?'✓':'•')+' Entrega '+(complete?'completada':'en espera')+'</span></div><p class="helper">'+(complete?'Tiempo registrado: '+esc(elapsed):submittedPayment?'Pulsaste “Ya pagué”. Estamos comprobando el ingreso real. Si todavía no aparece, el pedido permanece pendiente y no se enviará la recarga hasta confirmar el dinero.':'Tiempo estimado: depende del juego y de la confirmación del pago. Consulta aquí el estado actualizado.')+'</p>'+(o.kind==='pin'&&complete?'<button class="btn primary full" data-action="reveal-order-pin" data-ref="'+esc(o.ref)+'">Mostrar código</button><div id="rs-code-output"></div>':'')+rsReserveActions(o)+'</div></article><div class="rs-ready-actions"><button class="btn secondary full" data-action="refresh-orders">Actualizar pedido</button><button class="btn primary full" data-action="nav" data-page="inicio">Ir al inicio</button></div>';
}
function rsOpenReceipt(ref){navigate('pedidos');if(ref){s.selectedOrder=ref;s.modal='order';modal();void loadCustomerOrders();}}
function orderSummaryText(o){
 if(!o)return '';
 const amount=o.totalText||fmtMoney(o.total)+' '+(o.currency||'');
 return ['REFILLS SHOP · RESUMEN DE PEDIDO','Pedido: '+(o.ref||'—'),
  'Juego: '+(o.gameName||'Producto digital'),'Paquete: '+(o.offer||'—'),
  'ID / destino: '+(o.player||'—'),'Total: '+amount,
  'Método: '+(o.payment||'—'),'Estado: '+clientOrderStatus(o.status).label,'Estado del pago: '+(o.paymentStatus==='paid'?'Confirmado':o.paymentStatus==='refunded'?'Reembolsado':'Sin confirmar'),'Fecha: '+(o.date||'—'),
  'Consulta tu pedido en https://refillshop.github.io/REFILLSHOP/'].join('\n');
}
function rsReserved(o){return o?.paymentStatus==='unpaid'&&(o.status==='uploading'||(o.method==='usdt_wallet'&&o.status==='pending'&&!o.paymentTxHash));}
function rsReserveRemaining(o){const c=s.orderServerClock;return c&&Number.isFinite(c.server)&&Number.isFinite(Date.parse(o.expiresAt))?Math.max(0,Math.ceil((Date.parse(o.expiresAt)-c.server-(performance.now()-c.mono))/1000)):null;}
function rsReserveTime(o){const n=rsReserveRemaining(o);return n===null?'--:--':String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0');}
function rsReserveActions(o){if(!rsReserved(o))return '';return '<div class="rs-reserve-actions"><span class="rs-reserve-clock" data-reserve-clock="'+esc(o.ref)+'">'+rsReserveTime(o)+'</span><button class="btn primary small" data-action="'+(o.method==='usdt_wallet'?'resume-usdt':'resume-reserved')+'" data-ref="'+esc(o.ref)+'">Continuar pago</button><button class="btn ghost small" data-action="cancel-reserved" data-ref="'+esc(o.ref)+'">Cancelar</button></div>';}
async function rsDlsOpenPayment(id){s.dlsPromptId=id;rsDlsMarkSeen(id);s.dlsPayData=null;s.dlsPayError='';s.modal='rs-dls-await-payment';modal();try{const data=await edgeRequest('rs10-api','/dls/payment?id='+encodeURIComponent(id),{auth:true});if(s.dlsPromptId===id){s.dlsPayData=data;if(s.modal==='rs-dls-await-payment')modal();}}catch(e){if(s.dlsPromptId===id){s.dlsPayError=e.message||'Pago no disponible';if(s.modal==='rs-dls-await-payment')modal();}}}
async function rsDlsSavePaymentSource(button){
 const id=s.dlsPromptId,d=s.dlsPayData,value=String(document.getElementById('rs-dls-payment-source')?.value||s.dlsPaymentInput||'').trim().toUpperCase();
 if(!d||!(d.method==='sm'?/^[56][0-9]{7}$/.test(value):/^[A-Z0-9]{6,40}$/.test(value))){toast(d?.method==='sm'?'Indica la línea de ocho dígitos que transferirá.':'Indica el número de transacción de tu transferencia.');return;}
 button.disabled=true;
 try{await edgeRequest('rs10-api','/dls/payment-source',{method:'POST',body:{id,value}});await loadCustomerOrders();await rsDlsOpenPayment(id);toast('Datos registrados. El pago se verificará automáticamente si hay una coincidencia única.');}catch(e){toast(e.message||'No se pudo registrar el pago.');button.disabled=false;}
}
function rsDlsCustomerOrders(){
 const rows=s.dlsOwner===s.user?.id?(s.dlsRequests||[]):[];
 const filter=s.orderFilter||'all',shown=rows.filter(o=>filter==='all'||filter==='active'&&o.status!=='rejected');
 const labels={pending:'Pendiente de comprobación',accepted:'Solicitud aceptada',rejected:'Solicitud rechazada',completed:'Completada'};
 return shown.length?'<section class="rs-orders-compact-list"><h2 class="page-title">Solicitudes DLS</h2>'+shown.map(o=>'<article class="card rs-order-compact-card"><div class="rs-order-compact-top"><div><small>#'+esc(o.id.slice(0,8))+' · '+esc(formatShopDateTime(o.created_at))+'</small><h2>Dream League Soccer</h2></div><span class="order-status-v4 '+(o.status==='rejected'?'failed':o.status==='accepted'?'processing':'pending')+'">'+esc(labels[o.status]||o.status)+'</span></div><p class="rs-order-compact-package">'+esc(o.offer_name)+'</p><p class="helper">'+esc(PAYMENT_METHODS[o.method]?.name||o.method)+' · '+esc(formatPriceValue(o.amount,o.currency))+'</p><p class="helper">'+(o.status==='completed'?'Recarga completada por el administrador.':o.status==='accepted'?'Consulta la disponibilidad del ADM antes de pagar.':o.status==='rejected'?'Solicitud rechazada. Si ya pagaste, contacta al administrador.':'El ADM comprobará el ingreso y te contactará. Si ya pagaste, no vuelvas a transferir.')+'</p>'+(['pending','accepted'].includes(o.status)?'<button class="btn primary full" data-action="rs-dls-open" data-id="'+esc(o.id)+'">Continuar solicitud</button>':'')+'</article>').join('')+'</section>':'';
}
function orders(){
 const list=Array.isArray(s.orders)?s.orders:[];
 const dls=s.dlsOwner===s.user?.id?(s.dlsRequests||[]):[];
 const isActive=o=>o._dls?['pending','accepted'].includes(o.status):['pending','processing'].includes(clientOrderStatus(o.status).key);
 const isComplete=o=>o._dls?o.status==='completed':clientOrderStatus(o.status).key==='complete';
 const all=[...list,...dls.map(o=>({...o,_dls:true}))].sort((a,b)=>(Date.parse(b.created_at||b.createdAt||b.date)||0)-(Date.parse(a.created_at||a.createdAt||a.date)||0));
 const pending=all.filter(isActive);
 const complete=all.filter(isComplete);
 const filter=s.orderFilter||'all';
 const shown=filter==='active'?pending:filter==='completed'?complete:all;
 const banner=s.orderJustSent&&list.some(o=>o.ref===s.orderJustSent)?
  '<div class="rs-order-sent"><strong>Pedido recibido: #'+esc(s.orderJustSent)+'</strong><span>Tu solicitud se registró. El estado se actualizará cuando se confirme la entrega.</span></div>':'';
 const firstPaid=list.filter(o=>o.status==='completed'&&o.paymentStatus==='paid').sort((a,b)=>Date.parse(a.createdAt||0)-Date.parse(b.createdAt||0))[0];
 const reviewKey='first_review_dismissed_'+String(s.user?.id||'');
 const firstReview=rsMyReviewsLoadedUid===s.user?.id&&firstPaid&&!rsMyReviews.length&&!getStored(reviewKey,false)?'<section class="rs-first-review card"><div><strong>¡Tu primera recarga está lista!</strong><p>¿Cómo te fue? Tu opinión ayudará a otras personas a comprar con confianza.</p></div><div><button class="btn primary" data-action="review-order" data-id="'+esc(firstPaid.id)+'">Escribir reseña</button><button class="btn ghost" data-action="dismiss-first-review">Ahora no</button></div></section>':'';
 return '<div class="catalog-top rs-simple-orders">'+
  '<div class="rs-simple-orders-header"><div><div class="eyebrow">REFILLS SHOP · PEDIDOS</div><h1 class="page-title">Mis pedidos</h1><p class="page-lead">Consulta el estado de cada compra sin pasos complicados.</p></div><button class="btn secondary small" data-action="refresh-orders">'+I('check','tiny')+' Actualizar</button></div>'+
  banner+firstReview+
  '<div class="rs-order-filter-bar" role="group" aria-label="Filtrar pedidos">'+
  [['all','Todos',all.length],['active','En proceso',pending.length],['completed','Completados',complete.length]].map(row=>'<button type="button" data-action="orders-filter" data-filter="'+row[0]+'" class="'+(filter===row[0]?'active':'')+'">'+row[1]+' <b>'+row[2]+'</b></button>').join('')+'</div>'+
  (!shown.length?'<div class="card rs-orders-empty"><h3>'+(!all.length?'Todavía no tienes pedidos':'No hay pedidos de esta categoría')+'</h3><p>Cuando compres, podrás consultar aquí la entrega.</p><button class="btn primary" data-action="nav" data-page="recargas">Explorar juegos</button></div>':
    '<div class="rs-orders-compact-list">'+shown.map(o=>{
     if(o._dls){const labels={pending:'Revisión del enlace',accepted:o.payment_status==='paid'?'Pago confirmado · entrega pendiente':'Esperando transferencia',rejected:'Solicitud rechazada',completed:'Completada'},status=o.status==='rejected'?'failed':o.status==='completed'?'complete':o.status==='accepted'?'processing':'pending';return '<article class="card rs-order-compact-card"><div class="rs-order-compact-top"><div><small>#'+esc(String(o.id||'').slice(0,8))+' · '+esc(formatShopDateTime(o.created_at))+'</small><h2>Dream League Soccer</h2></div><span class="order-status-v4 '+status+'">'+esc(labels[o.status]||o.status)+'</span></div><p class="rs-order-compact-package">'+esc(o.offer_name||'Oferta DLS')+'</p><div class="rs-order-compact-bottom"><strong>'+esc(formatPriceValue(o.amount,o.currency))+'</strong><div>'+(o.status==='accepted'?'<button class="btn secondary small" data-action="rs-dls-open" data-id="'+esc(o.id)+'">'+(o.payment_status==='paid'?'Ver estado':'Ver pago')+'</button>':'')+(o.status!=='accepted'?'<button class="btn secondary small" data-action="rs-dls-details" data-id="'+esc(o.id)+'">Ver pedido</button>':'')+(['pending','accepted'].includes(o.status)?'<button class="btn ghost small" data-action="rs-dls-replace" data-id="'+esc(o.id)+'">Cambiar enlace</button>':'')+'</div></div></article>'}
     const st=clientOrderStatus(o.status),total=o.totalText||fmtMoney(o.total)+' '+(o.currency||'CUP');
     const paymentStage=o.paymentStatus==='paid'?'Pago detectado':o.paymentStatus==='refunded'?'Reembolsado':st.key==='complete'?'Pago confirmado':st.key==='rejected'?'Requiere atención':'Esperando pago';
     return '<article class="card rs-order-compact-card"><div class="rs-order-compact-top"><div><small>#'+esc(o.ref||'—')+' · '+esc(o.date||'')+'</small><h2>'+esc(o.gameName||'Compra digital')+'</h2></div><span class="order-status-v4 '+st.key+'">'+esc(st.label)+'</span></div><p class="rs-order-live" aria-label="Estado del pago">'+esc(paymentStage)+(o.paymentStatus==='paid'&&st.key!=='complete'?' · Recarga en proceso':'')+'</p>'+
      '<p class="rs-order-compact-package">'+esc(o.offer||'Oferta')+'</p>'+rsReserveActions(o)+
      '<div class="rs-order-compact-bottom"><strong>'+esc(total)+'</strong><div><button class="btn secondary small" data-action="order-details" data-ref="'+esc(o.ref)+'">Ver pedido</button><button class="btn ghost small" data-action="repeat-order" data-ref="'+esc(o.ref)+'">Repetir recarga</button>'+(st.key==='complete'&&o.paymentStatus==='paid'?(rsMyReviews.some(r=>r.order_id===o.id)?'<small class="rs-reviewed-label">Reseña enviada</small>':'<button class="btn ghost small" data-action="review-order" data-id="'+esc(o.id)+'">Valorar</button>'):'')+'</div></div></article>';
    }).join('')+'</div>')+
  '<p class="rs-order-help">Puedes seguir el estado de tu pedido aquí. Un pago confirmado no significa que la recarga ya esté entregada.</p></div>';
}
async function loadMyRewards(){if(!s.user)return;const uid=s.user.id;try{const x=await edgeRequest('rs10-api','/rewards/me',{auth:true});if(s.user?.id!==uid)return;s.rewardCoupons=x.coupons||[];s.rewardsLoaded=true;if(s.page==='perfil'&&!s.modal)render()}catch{if(s.user?.id===uid){s.rewardsLoaded=false;if(s.page==='perfil'&&!s.modal)render()}}}
function profile(){
 const name=s.user?.name||'Mi cuenta',phone=s.user?.phone||'Sin teléfono registrado',role=s.role==='admin'?'Administrador':s.role==='reseller'?'Revendedor':'Cliente',plan=resellerHasPlan(),wallet=s.reseller?.wallet||{},initial=String(name).trim().split(/\s+/).slice(0,2).map(w=>w[0]||'').join('').toUpperCase()||'RS';
 const orders=s.orders||[],done=orders.filter(o=>o.status==='completed'&&o.paymentStatus==='paid').length,pending=orders.filter(o=>['pending','processing'].includes(o.status)).length,coupons=s.rewardCoupons||[];
 const active=['activity','benefits','settings'].includes(s.profileTab)?s.profileTab:'activity';
 const row=(icon,title,subtitle,attrs)=>'<button type="button" class="rs-account-link" '+attrs+'><span class="rs-account-icon">'+I(icon)+'</span><span class="rs-account-link-copy"><strong>'+esc(title)+'</strong><small>'+esc(subtitle)+'</small></span>'+I('arrow','tiny')+'</button>';
 const section=(title,body)=>'<section class="rs-account-section"><h2>'+esc(title)+'</h2><div class="rs-account-panel">'+body+'</div></section>';
 const walletBlock=plan?'<section class="rs-account-wallet"><div><small>MONEDERO · '+esc(s.reseller.plan)+'</small><strong>'+Number(wallet.USDT||0).toFixed(2)+' <em>USDT</em></strong><span>Saldo disponible</span></div><div class="rs-account-wallet-actions"><button class="btn primary" data-action="home-wallet-deposit">'+I('plus','tiny')+' Depositar</button><button class="btn secondary" data-action="home-wallet-movements">'+I('file','tiny')+' Movimientos</button></div></section>':section('Cuenta mayorista',row('wallet','Planes de revendedores','Accede a precios mayoristas y wallet','data-action="nav" data-page="revendedores"'));
 let body='';
 if(active==='activity'){
 const recent=orders.slice(0,3);
 body=section('Mis compras',row('file','Historial de pedidos','Consulta estados, códigos y comprobantes','data-action="nav" data-page="pedidos"')+(recent.length?'<div class="rs-account-recent">'+recent.map(o=>{const st=clientOrderStatus(o.status);return '<button type="button" class="rs-account-order" data-action="order-details" data-ref="'+esc(o.ref)+'"><span><strong>'+esc(o.gameName||'Pedido')+'</strong><small>'+esc(o.offer||o.ref||'')+'</small></span><span><b>'+esc(o.totalText||'')+'</b><small class="order-status-v4 '+st.key+'">'+esc(st.label)+'</small></span></button>'}).join('')+'</div>':'<p class="rs-account-empty">Todavía no hay pedidos recientes.</p>'))+walletBlock;
 }
 if(active==='benefits'){
 body=section('Programa de beneficios',row('star','Referidos y puntos','Consulta tus puntos y comparte tu código','data-action="open-rewards"')+row('gift','Promociones y novedades','Cupones de bienvenida y ofertas relámpago','data-action="open-promos"')+row('spark','Ranking semanal','Consulta los clientes destacados','data-action="nav" data-page="inicio"'))+section('Mis cupones',(coupons.length?coupons.map(c=>'<div class="rs-account-coupon"><span><strong>−'+esc(c.percent)+'%</strong><small>Vence '+esc(formatShopDateTime(c.expiresAt))+'</small><code>'+esc(c.code)+'</code></span><button class="btn secondary small" data-action="copy-reward" data-code="'+esc(c.code)+'">Copiar</button></div>').join(''):'<p class="rs-account-empty">'+(s.rewardsLoaded?'No tienes cupones personales disponibles.':'No se han consultado tus cupones todavía.')+'</p>')+'<button type="button" class="rs-account-refresh" data-action="refresh-rewards">Actualizar cupones</button>');
 }
 if(active==='settings'){
 body=section('Datos de mi cuenta','<div class="rs-account-data"><span>Nombre</span><strong>'+esc(name)+'</strong></div><div class="rs-account-data"><span>Teléfono</span><strong>'+esc(phone)+'</strong></div><div class="rs-account-data"><span>Tipo de cuenta</span><strong>'+esc(role)+'</strong></div>')+section('Preferencias',row('bell','Notificaciones y sonidos','Personaliza los avisos de la tienda','data-action="modal" data-modal="alerts"')+row('settings','Rendimiento','Comprueba la fluidez de la web','data-action="rs-test-fps"'))+((s.role==='admin'||s.staffAccess?.active)?section('Administración','<a class="rs-account-link" href="/REFILLSHOP/admin/roles.html?v=hub5"><span class="rs-account-icon">'+I('shield')+'</span><span class="rs-account-link-copy"><strong>Administración</strong>'+workBadgeMarkup()+'<small>Centro de control privado</small></span>'+I('arrow','tiny')+'</a>'):'')+'<button class="rs-account-logout" data-action="auth-logout">Cerrar sesión</button>';
 }
 const avatar=s.profile?.avatarUrl?'<img src="'+esc(s.profile.avatarUrl)+'" alt="Tu foto de perfil" decoding="async">':esc(initial);
 return '<div class="rs-account-v64 rs-profile-new">'+
  '<header class="rs-profile-head"><span>REFILLS SHOP / MI CUENTA</span><button type="button" aria-label="Abrir ajustes" data-action="profile-tab" data-value="settings">'+I('settings')+'</button></header>'+
  '<section class="rs-profile-card"><div class="rs-profile-identity"><label class="rs-profile-photo" for="rs-avatar-file"><span class="rs-profile-photo-image">'+avatar+'</span><span class="rs-profile-camera">'+I('camera','tiny')+'</span><input id="rs-avatar-file" type="file" accept="image/jpeg,image/png,image/webp" hidden></label><div class="rs-profile-name"><small>'+esc(role)+(plan?' · '+esc(s.reseller.plan):'')+'</small><h1>'+esc(name)+'</h1><span>'+esc(phone)+'</span></div></div><label class="rs-profile-photo-hint" for="rs-avatar-file">'+I('camera','tiny')+' '+(s.profile?.avatarUrl?'Cambiar foto':'Añadir foto de perfil')+' <small>JPG, PNG o WebP · máximo 1,5 MB</small></label><div class="rs-profile-stats"><button type="button" data-action="nav" data-page="pedidos"><strong>'+done+'</strong><span>Entregadas</span></button><button type="button" data-action="nav" data-page="pedidos"><strong>'+pending+'</strong><span>En curso</span></button><button type="button" data-action="profile-tab" data-value="benefits"><strong>'+coupons.length+'</strong><span>Cupones</span></button></div></section>'+
  '<div class="rs-profile-actions"><button data-action="nav" data-page="pedidos">'+I('file')+'<span>Mis pedidos</span></button><button data-action="home-wallet-deposit">'+I('wallet')+'<span>Depositar</span></button><button data-action="open-promos">'+I('gift')+'<span>Ofertas</span></button><button data-action="open-tickets">'+I('headset')+'<span>Soporte</span></button></div>'+
  '<nav class="rs-account-tabs" aria-label="Secciones de perfil">'+[['activity','Actividad'],['benefits','Beneficios'],['settings','Ajustes']].map(([id,label])=>'<button type="button" data-action="profile-tab" data-value="'+id+'" class="'+(id===active?'active':'')+'" '+(id===active?'aria-current="page"':'')+'>'+label+'</button>').join('')+'</nav><div class="rs-account-body">'+body+'</div>'+rsSocialChannels()+'</div>';
}
async function rsEngage(action,button){
 if(!s.user&&action!=='open-promos'){toast('Inicia sesión para continuar.');return}
 const uid=s.user?.id||null;
 if(button)button.disabled=true;
 try{
  if(action==='open-promos'){s.modal='news';s.promoData=uid?null:[];modal();if(uid){const [x]=await Promise.all([edgeRequest('rs15-engagement','/promos'),loadPublicChanges(true)]);if(s.user?.id===uid&&s.modal==='news'){s.promoData=x.promos||[];modal()}}else{await loadPublicChanges(true);if(!s.user&&s.modal==='news')modal()}}
  if(action==='open-rewards'){s.modal='engagement';s.engageData=null;modal();const x=await edgeRequest('rs15-engagement','/me');if(s.user?.id===uid&&s.modal==='engagement'){s.engageData=x;modal()}}
  if(action==='claim-referral'){const code=String(document.getElementById('rs-referral-code')?.value||'').trim();await edgeRequest('rs15-engagement','/referral',{method:'POST',body:{code}});toast('Referido registrado.');if(s.user?.id===uid&&s.modal==='engagement')await rsEngage('open-rewards')}
  if(action==='open-tickets'){s.modal='tickets';s.ticketData=null;modal();const x=await edgeRequest('rs15-engagement','/tickets');if(s.user?.id===uid&&s.modal==='tickets'){s.ticketData=x.tickets||[];modal()}}
  if(action==='create-ticket'){const subject=String(document.getElementById('rs-ticket-subject')?.value||'').trim(),message=String(document.getElementById('rs-ticket-message')?.value||'').trim();if(subject.length<3||message.length<5)throw Error('Completa el asunto y el mensaje.');await edgeRequest('rs15-engagement','/tickets',{method:'POST',body:{subject,message}});toast('Solicitud enviada a soporte.');if(s.user?.id===uid&&s.modal==='tickets')await rsEngage('open-tickets')}
 }catch(e){toast(e.message||'No se pudo consultar el servicio.');if(s.user?.id===uid&&['engagement','tickets'].includes(s.modal)){if(s.modal==='engagement'&&!s.engageData)s.engageData={error:true};if(s.modal==='tickets'&&s.ticketData===null)s.ticketData={error:true};if(action.startsWith('open-'))modal()}if((!uid||s.user?.id===uid)&&s.modal==='news'&&action==='open-promos'){s.promoData={error:true};modal()}}
 finally{if(button)button.disabled=false}
}
function modalTitle(title,desc=''){return `<div class="modal-title"><div><h2>${title}</h2>${desc?`<p>${desc}</p>`:''}</div><button class="xbtn" data-action="close" aria-label="Cerrar">${I('close')}</button></div>`}

let rsCheckoutClockTimer=null;
function paymentClock(expiresAt,serverNow,receivedAt=performance.now()){
 const end=Date.parse(expiresAt),now=Date.parse(serverNow);
 if(!Number.isFinite(end)||!Number.isFinite(now))return null;
 return {expiresAt,deadlineMono:receivedAt+Math.max(0,end-now)};
}
function paymentRemaining(clock,now=performance.now()){
 return Number.isFinite(clock?.deadlineMono)?Math.max(0,Math.ceil((clock.deadlineMono-now)/1000)):null;
}
function activePaymentClock(){return s.modal==='usdt-wallet-pay'?s.usdtPayment:s.checkoutSession;}
let rsClockSync=null;
async function syncPaymentClock(){
 const current=activePaymentClock();if(!current?.code||!['checkout','usdt-wallet-pay'].includes(s.modal)||rsClockSync)return;
 rsClockSync=(async()=>{
  try{
   const data=await edgeRequest('rs10-api','/orders/clock?code='+encodeURIComponent(current.code),{auth:true});
   if(activePaymentClock()!==current)return;
   const clock=paymentClock(data.expiresAt,data.serverNow);
   if(clock)Object.assign(current,clock);
   if(data.hashRegistered&&s.modal==='usdt-wallet-pay')current.hashRegistered=true;
   if(['failed','rejected','refunded','completed'].includes(data.status)||data.paymentStatus==='paid')current.closed=true;
   startCheckoutCountdown();
  }catch(error){if(paymentRemaining(current)===null){const t=document.getElementById('rs-deadline-clock');if(t)t.textContent='--:--';}}
 })().finally(()=>{rsClockSync=null});
 return rsClockSync;
}
function startCheckoutCountdown(){
 if(rsCheckoutClockTimer){clearInterval(rsCheckoutClockTimer);rsCheckoutClockTimer=null}
 const clock=document.getElementById('rs-deadline-clock');
 if(!clock||s.payment==='balance'&&s.modal==='checkout')return;
 function updateClock(){
  const target=document.getElementById('rs-deadline-clock');
  if(!target){clearInterval(rsCheckoutClockTimer);rsCheckoutClockTimer=null;return}
  const current=activePaymentClock();const remaining=current?.closed?0:paymentRemaining(current);
  if(remaining===null){target.textContent='Sincronizando…';for(const action of ['send-order','verify-usdt-payment']){const button=modalRoot.querySelector('[data-action="'+action+'"]');if(button){if(!button.disabled)button.dataset.clockBlocked="true";button.disabled=true}}return}
  if(current?.hashRegistered&&!current.closed&&s.modal==='usdt-wallet-pay'){target.textContent='Registrado';const small=target.closest('.rs-payment-deadline')?.querySelector('small');if(small)small.textContent='El hash ya está registrado. Puedes consultar sus confirmaciones.';const button=modalRoot.querySelector('[data-action="verify-usdt-payment"]');if(button&&!button.dataset.busy)button.disabled=false;return}
  target.textContent=String(Math.floor(remaining/60)).padStart(2,'0')+':'+String(remaining%60).padStart(2,'0');
  const panel=target.closest('.rs-payment-deadline');
  panel?.classList.toggle('is-urgent',remaining>0&&remaining<=120);
  panel?.classList.toggle('is-expired',remaining===0);
  if(remaining>0){const retry=panel?.querySelector('[data-action="restart-expired-order"]');if(retry){retry.remove();const small=panel?.querySelector('small');if(small)small.textContent='Confirma el envío antes de que termine el plazo.';}for(const action of ['send-order','verify-usdt-payment']){const button=modalRoot.querySelector('[data-action="'+action+'"]');if(button&&button.dataset.clockBlocked==='true'){button.disabled=false;delete button.dataset.clockBlocked;}}}
  if(remaining<=0){
   for(const action of ['send-order','verify-usdt-payment']){const button=modalRoot.querySelector('[data-action="'+action+'"]');if(button){if(!button.disabled)button.dataset.clockBlocked="true";button.disabled=true}}
   clearInterval(rsCheckoutClockTimer);rsCheckoutClockTimer=null;
   const small=panel?.querySelector('small');if(small)small.textContent='Reserva vencida. No envíes dinero. Si ya pagaste, contacta soporte antes de repetir el pago.';if(panel&&!panel.querySelector('[data-action="restart-expired-order"]')){const retry=document.createElement('button');retry.type='button';retry.className='btn primary full';retry.dataset.action='restart-expired-order';retry.textContent='Iniciar otro pedido';panel.appendChild(retry);}
  }
 }
 updateClock();const current=activePaymentClock();if(paymentRemaining(current)===null&&!current?.closed){void syncPaymentClock();return}if(rsCheckoutClockTimer===null&&!current?.closed&&paymentRemaining(current)>0)rsCheckoutClockTimer=setInterval(updateClock,1000);
}
async function startPaymentReservation(button){
 const g=itemBy(s.detailId),o=g?.offers?.[s.selected],player=String(s.player||'').trim();
 if(!g||!o){toast('Selecciona una recarga válida.');return}
 if(!s.user){try{await ensureGuestSession()}catch(error){toast(error?.message||'No se pudo iniciar la compra como invitado.');return}}
 if(!s.salesEnabled||!o.purchasable||!o.inStock){toast(o.purchaseDisabledReason||'La tienda todavía no acepta compras. No transfieras dinero.');return}
 await loadCustomerOrders();
 const duplicate=rsPendingDuplicate(g.id,o.id,player);
 if(duplicate&&!document.getElementById('rs-duplicate-confirm')?.checked){toast('Ya existe un pedido similar. Revísalo o confirma que quieres otro.');modal();return}
 if(o.kind!=='pin'&&!isRobloxUsernameGame(g)&&!(['valid','unverified'].includes(s.playerCheck?.status)&&s.playerCheck.offerId===o.id&&s.playerCheck.player===player)){toast('Espera la consulta del ID o corrige los datos antes de pagar.');return}
 if(s.payment==='balance'){s.modal='checkout';modal();return}
 if(['cash_cup','cash_usd'].includes(s.payment)){const quote=currentPrice(o);if(s.payment==='cash_usd'&&!cashUsdEligible(o)){toast('El pedido debe ser de al menos 10 USD.');return}let targetPayload;try{targetPayload=playerTargetData(o,true)}catch(err){toast(err.message);return}button.disabled=true;try{const key=g.id+'|'+o.id+'|'+s.payment+'|'+JSON.stringify(targetPayload);if(s.cashRequest?.key!==key)s.cashRequest={key,id:newRequestId()};const result=await edgeRequest('rs10-api','/orders',{method:'POST',auth:true,body:{gameId:g.id,offerId:o.id,clientRequestId:s.cashRequest.id,method:s.payment,playerId:player||'PIN',targetPayload,quotedAmount:quote.amount,quotedCurrency:quote.currency}});if(!result?.order?.code)throw Error('No se confirmó el pedido');s.cashRequest=null;s.cashOrder={code:result.order.code,amount:result.amount??quote.amount,currency:result.currency||quote.currency};await loadCustomerOrders();s.modal='cash-confirmed';modal()}catch(err){toast(err.message||'No se pudo registrar el pedido');button.disabled=false}return}
 const method=s.payment==='sm'?'mobile':s.payment==='cup'?'card':s.payment==='mitransfer'?'wallet':s.payment==='usdt'?'usdt_wallet':null;
 if(!method){toast('El método de pago no está disponible.');return}
 const amount=Number(method==='mobile'?o.sm:method==='card'?o.card:method==='wallet'?o.cup:o.usdt);
 const currency=method==='mobile'?'SM':method==='usdt_wallet'?'USDT':'CUP';
 if(!Number.isFinite(amount)||amount<=0){toast('El precio no está disponible.');return}
 let targetPayload;
 try{targetPayload=playerTargetData(o,true)}catch(err){toast(err.message);return}
 const requestId=newRequestId();
 const sourcePhone=method==='mobile'?String(document.getElementById('rs-sm-source-reserve')?.value||'').trim():'';
 if(method==='mobile'&&!/^[56][0-9]{7}$/.test(sourcePhone)){toast('Escribe los 8 dígitos de la línea que enviará el saldo.');return;}
 
 button.disabled=true;button.textContent='Preparando pago seguro…';
 try{
 s.paymentLease=null;
 if(['mobile','card','wallet'].includes(method)){s.paymentLease=await edgeRequest('rs40-staff','/payments/lease',{method:'POST',body:{method}});}

  const result=await edgeRequest('rs10-api','/orders/start',{method:'POST',auth:true,body:{
    gameId:g.id,offerId:o.id,clientRequestId:requestId,method,playerId:player||'PIN',
    targetPayload,paymentLeaseToken:s.paymentLease?.leaseToken,quotedAmount:amount,quotedCurrency:currency,sourcePhone,couponCode:String(document.getElementById('rs-coupon-input')?.value||'').trim().toUpperCase()
  }});
  if(!result?.order?.code||!result?.expiresAt)throw Error('No se confirmó el plazo de pago en el servidor.');
  const timing=paymentClock(result.expiresAt,result.serverNow);if(!timing)throw Error('No se pudo sincronizar el plazo. No realices transferencias.');
  window.rsTrackStep?.('order');s.checkoutSession={paymentLeaseToken:s.paymentLease?.leaseToken,recipient:s.paymentLease?.recipient,delayedOwner:!!s.paymentLease?.delayedOwner,delayMessage:s.paymentLease?.message,requestId,code:result.order.code,...timing,method,offerId:o.id,gameId:g.id,player,amount:Number(result.amount??amount),currency:result.currency||currency,couponCode:result.couponCode||null,sourcePhone};
  if(method==='usdt_wallet'){
   s.usdtPayment={code:result.order.code,amount:Number(result.payment?.amount??result.amount??amount),
     address:result.payment?.address||s.paymentConfig.usdtAddress||'',network:'BEP-20',
     txHash:'',message:'',...timing};
   s.modal='usdt-wallet-pay';
  }else{s.modal='checkout'}
  modal();
 }catch(err){toast(err?.message||'No se pudo reservar el pedido. No realices transferencias.');button.disabled=false;button.textContent='Confirmar y continuar al pago'}
}

function openDepositCheckout(){
 if(s.salesEnabled!==true){toast('Tienda cerrada temporalmente. No realices pagos.');return}
 // Select one of the configured deposit channels; all approved deposits credit USDT.
 s.resellerDepositStage='methods';
 s.modal='wallet';
 modal();
}

async function copyPaymentValue(value,button){
 const text=String(value??'').trim();if(!text){toast('No hay datos disponibles para copiar.');return}
 let copied=false;
 try{await navigator.clipboard.writeText(text);copied=true}catch{
  const input=document.createElement('textarea');input.value=text;input.readOnly=true;input.style.cssText='position:fixed;left:-9999px;top:0;';document.body.appendChild(input);
  try{input.select();input.setSelectionRange(0,text.length);copied=document.execCommand('copy')}catch{}finally{input.remove()}
 }
 if(!copied){toast('Mantén pulsado el dato para copiarlo.');return}
 if(button){const old=button.textContent;button.textContent='Copiado';button.classList.add('rs-copied');clearTimeout(button.rsCopyTimer);button.rsCopyTimer=setTimeout(()=>{button.textContent=old==='Copiado'?'Copiar':old;button.classList.remove('rs-copied')},1600)}
}
function rsPurchaseProgress(step,failed=false){const names=['Juego','Recarga','Pago','Listo'];return '<div role="group" aria-label="Progreso de compra" style="display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:5px;margin:12px 0 18px">'+names.map((n,i)=>'<div style="text-align:center;min-width:0"><div style="height:4px;border-radius:8px;margin-bottom:7px;background:'+(i<step?'#24aaff':'#263d5c')+'"></div><small style="color:'+(i<step?'#76ccff':'#92a4bd')+'">'+(i<step-1?'✓ ':i===step-1?String(step)+'. ':'')+esc(failed&&i===3?'Incidencia':n)+'</small></div>').join('')+'</div>';}
function walletDepositRateLabel(currency,smRate,cupRate){
 if(currency==='USDT')return '1 USDT = 1 USDT';
 const rate=currency==='SM'?smRate:smRate*cupRate;
 return Number.isFinite(rate)&&rate>0?'1 USDT '+(Number.isInteger(rate)?'= ':'≈ ')+Math.floor(rate).toLocaleString('es-ES')+' '+currency:'Tasa no disponible';
}
function checkoutPaymentInstructions(){
 const method=s.payment;
 if(method==='balance')return '<div class="rs-pay-step rs-pay-step-short"><span class="rs-pay-step-number">1</span><div><strong>Confirma tu compra</strong><p>El importe se descontará de tu saldo disponible.</p></div></div>';
 if(method==='usdt')return '<div class="rs-pay-step rs-pay-step-short"><span class="rs-pay-step-number">1</span><div><strong>Crea el pedido</strong><p>Después verás la dirección USDT y podrás registrar el hash.</p></div></div>';
 if(method==='cash_cup'||method==='cash_usd')return '<div class="rs-pay-step rs-pay-step-short"><span class="rs-pay-step-number">1</span><div><strong>Solicita tu pedido</strong><p>Coordinaremos contigo la entrega del efectivo.</p></div></div>';
 const receiver=method==='cup'?rsRecipientConfig().cupCard:method==='mitransfer'?rsRecipientConfig().mitransferPhone:rsRecipientConfig().smReceiver;
 const name=method==='cup'?'Tarjeta a la que transfieres':method==='mitransfer'?'Teléfono que recibe CUP':'Número que recibe saldo';
 if(!receiver)return '<p class="rs-cup-confirm-warning">El destino no está disponible. Contacta soporte antes de pagar.</p>';
 return '<section class="rs-pay-destination rs-pay-direct rs-pay-compact" aria-label="Datos para realizar el pago"><strong>Envía el importe a este destino</strong><div class="rs-pay-dest-value"><span><small>'+esc(name)+'</small><code>'+esc(receiver)+'</code></span><button class="btn secondary small" type="button" data-action="copy-pay-recipient">Copiar</button></div>'+
  (method==='cup'?'<div class="rs-pay-dest-value"><span><small>Número de confirmación</small><code>'+esc(rsRecipientConfig().cupConfirmPhone||'No disponible')+'</code></span><button class="btn secondary small" type="button" data-action="copy-pay-confirmation" '+(rsRecipientConfig().cupConfirmPhone?'':'disabled')+'>Copiar</button></div>':'')+
  '</section>';
}
function modal(){
 if(!s.modal){modalRoot.innerHTML='';document.body.classList.remove('modal-open');return}
 document.body.classList.add('modal-open');
 let html='';const g=itemBy(s.detailId),o=g?.offers[s.selected]||g?.offers[0],p=o?currentPrice(o):null;
 const total=p?{...p,amount:s.modal==='checkout'&&s.checkoutSession?Number(s.checkoutSession.amount??p.amount*s.qty):p.amount*s.qty}:null;
 switch(s.modal){
 case 'rs-dls-accepted':{
 const req=s.dlsOwner===s.user?.id&&(s.dlsRequests||[]).find(x=>x.id===s.dlsPromptId&&x.status==='accepted');
 html=modalTitle('¡Solicitud aceptada!','Dream League Soccer')+(req?'<div class="card panel"><p>El ADM ha aceptado tu solicitud del pedido.</p><p><strong>'+esc(req.offer_name)+'</strong></p><p>¿Deseas continuar con el pedido?</p><p class="helper">'+esc(rsDlsAvailability)+'</p><button class="btn primary full" data-action="rs-dls-continue">Sí, continuar</button><button class="btn secondary full" data-action="close">No, más tarde</button></div>':'<p class="helper">La solicitud ya no está disponible.</p>');break;
 }
 case 'rs-dls-contact':{
 html=modalTitle('Contacto para tu recarga DLS','Recarga manual')+'<div class="card panel"><p>Cuando el administrador confirme el ingreso, se pondrá en contacto contigo para coordinar la recarga manualmente.</p><label class="sheet-label" for="rs-dls-contact-phone">Número de teléfono de contacto</label><input id="rs-dls-contact-phone" class="field" type="tel" autocomplete="tel" maxlength="16" placeholder="Ej. +5351234567" value="'+esc(s.dlsContactPhone||'')+'"><p class="helper">Escribe el número donde deseas recibir el contacto. No compartas contraseñas ni códigos de acceso. Consulta si el ADM está activo antes de realizar el pago.</p><button class="btn primary full" data-action="rs-dls-contact-submit">Ver resumen de compra</button></div>';break;
 }
 case 'rs-dls-summary':{
 const game=itemBy('dreamleaguesoccer')||itemBy(s.detailId),offer=rsDlsOffers?.[s.selected],q=priceFor(offer,s.payment),amount=q?formatPriceValue(q.amount,q.currency):'Pendiente';
 html=modalTitle('Resumen de compra')+'<aside class="card summary-panel"><div class="summary-product">'+(game?'<img src="'+photo(game)+'" alt="">':'')+'<strong>Dream League Soccer<div class="muted" style="margin-top:5px;font-weight:500">'+esc(offer?.name||'Por seleccionar')+'</div></strong></div><div class="summary-list"><div class="summary-row"><span>Destino</span><strong>'+esc(s.dlsContactPhone||'Por indicar')+'</strong></div><div class="summary-row"><span>Pago</span><strong>'+esc(PAYMENT_METHODS[s.payment].name)+'</strong></div><div class="summary-row"><span>Precio</span><strong>'+esc(amount)+'</strong></div></div><div class="divider"></div><div class="summary-row"><span>Total</span><strong class="summary-total">'+esc(amount)+'</strong></div><button class="btn primary full" style="margin-top:17px" data-action="rs-dls-confirm-summary" '+(!q?'disabled':'')+'>'+I('credit','tiny')+' Enviar solicitud para revisión</button><button class="btn ghost full" style="margin-top:9px" data-action="rs-dls-request">Cambiar teléfono</button></aside>';break;
 }
 case 'rs-dls-await-payment':{
 const d=s.dlsPayData,req=(s.dlsRequests||[]).find(x=>x.id===s.dlsPromptId);
 html=modalTitle('Pedido DLS','Pago a Refills Shop · entrega manual')+'<div class="card panel">'+(d?'<p class="helper">'+esc(req?.offer_name||'Dream League Soccer')+' · '+(d.paymentStatus==='paid'?'Pago confirmado; entrega manual pendiente.':'Transfiere únicamente después de la revisión del enlace.')+'</p>'+(d.paymentStatus==='paid'?'<strong class="rs-pay-verified">Pago verificado automáticamente por Refills Pay</strong>':'<div class="summary-row"><span>Importe exacto</span><strong class="summary-total">'+esc(formatPriceValue(d.amount,d.currency))+'</strong></div><button class="btn secondary small" data-action="rs-dls-copy" data-value="'+esc(String(d.amount))+'">Copiar importe</button>'+(d.method==='sm'&&!d.sourcePhone?'<label class="sheet-label" for="rs-dls-payment-source">¿Desde qué número enviarás el saldo?<input id="rs-dls-payment-source" class="field" inputmode="numeric" maxlength="8" placeholder="5 o 6 · ocho dígitos"></label><button class="btn primary full" data-action="rs-dls-source">Confirmar número y ver destinatario</button>':'<p>'+esc(PAYMENT_METHODS[d.method]?.name||d.method)+'</p>'+(d.expiresAt?'<p class="helper">Registra la transferencia antes del '+esc(formatShopDateTime(d.expiresAt))+'. Si venció, no envíes otro pago.</p>':'')+'<div class="rs-pay-dest-value"><code>'+esc(d.recipient)+'</code><button class="btn secondary small" data-action="rs-dls-copy" data-value="'+esc(d.recipient)+'">Copiar destino</button></div>'+(d.confirmation?'<p>Número de confirmación: '+esc(d.confirmation)+'</p>':'')+(d.sourcePhone?'<p>Desde tu línea: '+esc(d.sourcePhone)+'</p>':'')+(d.method==='sm'?'<button class="btn primary full" data-action="rs-dls-paid-confirm">Ya pagué</button>':'<label class="sheet-label" for="rs-dls-payment-source">Número de transacción recibido después de transferir<input id="rs-dls-payment-source" class="field" maxlength="40" autocomplete="off"></label><button class="btn primary full" data-action="rs-dls-paid-confirm">Ya pagué</button>')))+'<p class="helper">Si no se encuentra una coincidencia segura, quedará pendiente de revisión. No vuelvas a transferir.</p>':'<p class="helper">'+esc(s.dlsPayError||'Consultando disponibilidad…')+'</p>')+'<button class="btn secondary full" data-action="close">Cerrar</button></div>';break;
 }
 case 'rs-dls-confirm-paid':{
 html=modalTitle('Confirmar pago','Dream League Soccer')+'<div class="card panel"><p>Confirma solo si ya realizaste la transferencia exacta desde la línea indicada. Un aviso no confirma el ingreso: Refills Pay verificará los datos.</p><button class="btn primary full" data-action="rs-dls-source">Sí, ya transferí</button><button class="btn secondary full" data-action="rs-dls-open" data-id="'+esc(s.dlsPromptId)+'">Volver</button></div>';break;
 }
 case 'rs-dls-replace':{
 html=modalTitle('Reemplazar enlace DLS')+'<div class="card panel"><p>Si caducó el enlace, genera otro para la misma oferta. No pagues de nuevo: conservaremos el estado del pago.</p><input id="rs-dls-replacement" class="field" type="url" maxlength="2048" placeholder="https://play.app.goo.gl/…"><button class="btn primary full" data-action="rs-dls-replace-save">Guardar nuevo enlace</button></div>';break;
 }
 case 'rs-dls-details':{
  const d=(s.dlsRequests||[]).find(x=>x.id===s.dlsPromptId),game=itemBy('dreamleaguesoccer');
  const label=d?.status==='completed'?'Recarga completada':d?.status==='rejected'?'Solicitud rechazada':d?.payment_status==='paid'?'Pago confirmado · entrega pendiente':d?.status==='accepted'?'Esperando transferencia':'Revisando enlace';
  const elapsed=d?.status==='completed'&&d?.payment_confirmed_at&&d?.updated_at?Math.max(0,Math.round((Date.parse(d.updated_at)-Date.parse(d.payment_confirmed_at))/60))+' min':'—';
  html=modalTitle('Pedido DLS','Refills Shop')+(d?'<div class="card panel rs-dls-receipt"><div class="summary-product">'+(game?'<img src="'+photo(game)+'" alt="">':'')+'<strong>Dream League Soccer<br><small>'+esc(d.offer_name)+'</small></strong></div><h2>'+esc(label)+'</h2><div class="summary-list"><div class="summary-row"><span>Pago</span><strong>'+esc(d.payment_status==='paid'?'Confirmado':'Sin confirmar')+'</strong></div><div class="summary-row"><span>Importe</span><strong>'+esc(formatPriceValue(d.amount,d.currency))+'</strong></div><div class="summary-row"><span>Entrega</span><strong>'+esc(elapsed)+'</strong></div><div class="summary-row"><span>Fecha</span><strong>'+esc(formatShopDateTime(d.created_at))+'</strong></div><div class="summary-row"><span>Pedido</span><strong>#'+esc(d.id.slice(0,8))+'</strong></div></div><button class="btn primary full" data-action="refresh-orders">Actualizar pedido</button><button class="btn secondary full" data-action="nav" data-page="inicio">Ir a inicio</button></div>':'<p>Pedido no encontrado.</p>');break;
 }
 case 'install-guide':{
  const ios=/iPad|iPhone|iPod/.test(navigator.userAgent);
  const android=/Android/i.test(navigator.userAgent);
  const isChrome=android&&/Chrome\//.test(navigator.userAgent);
  html=modalTitle(rsNativeVersion?'Actualizar app':'Instalar app','Refills Shop')+'<div class="card panel rs-install-help rs-app-install-panel">'+'<a class="btn primary full" href="'+esc(rsAppRelease?.url||'https://github.com/REFILLSHOP/REFILLSHOP/releases/latest/download/Refills-Shop.apk')+'" target="_blank" rel="noopener noreferrer">Descargar APK'+(rsAppRelease?.name?' · '+esc(rsAppRelease.name):' actualizada')+'</a><small class="helper">Aquí encontrarás siempre la última APK publicada. Permite la instalación cuando Android te lo solicite.</small>'+(!rsNativeVersion?'<button class="btn secondary full" data-action="install-pwa">Instalar aplicación web</button>':'')+(rsNativeVersion?'<button class="btn secondary full" data-action="enable-native-notices">Activar notificaciones</button>':'')+(ios?'<p>En iPhone, usa Safari: Compartir → Añadir a pantalla de inicio.</p>':'<p>Android: descarga el APK o instala la aplicación web desde el menú del navegador.</p>')+'</div>';
  break;
 }
 case 'region-picker':{
  const g=itemBy(s.regionPickGame),regions=gameRegionOptions(g);
  html=modalTitle('Elige la región',g?.category==='gift'?'Selecciona la región compatible con tu tarjeta de regalo':'Selecciona la región que corresponde a tu cuenta')+
   '<div class="rs-region-list">'+regions.map(region=>'<button type="button" class="rs-region-row" data-action="choose-region" data-id="'+esc(region.id)+'" data-region="'+esc(region.region)+'"><span><strong>'+esc(regionDisplayName(region.region))+'</strong><small>'+region.offerCount+' '+(region.offerCount===1?'oferta':'ofertas')+'</small></span><span>'+I('arrow','tiny')+'</span></button>').join('')+'</div><p class="rs-region-tip">Cada región tiene sus propias ofertas. Confirma la región antes de continuar.</p>';
  break;
 }
 case 'preview-region-picker':{
  const game=s.previewGame,groups=new Map();for(const offer of s.resellerPreview?.offers||[]){if(String(offer.game||'Otros juegos')!==game)continue;const region=String(offer.region||'Global');groups.set(region,(groups.get(region)||0)+1)}
  html=modalTitle('Elige la región','Selecciona la región que corresponde a tu cuenta')+'<div class="rs-region-list">'+[...groups].sort((a,b)=>a[0].localeCompare(b[0],'es')).map(([region,count])=>'<button type="button" class="rs-region-row" data-action="preview-region" data-value="'+esc(region)+'"><span><strong>'+esc(regionDisplayName(region))+'</strong><small>'+count+' '+(count===1?'oferta':'ofertas')+'</small></span><span>'+I('arrow','tiny')+'</span></button>').join('')+'</div><p class="rs-region-tip">Cada región tiene sus propias ofertas. Confirma la región antes de continuar.</p>';break;
 }
 case 'payment-methods':
  html=modalTitle('Cambiar método de pago','Selecciona cómo quieres pagar tu compra')+
  paymentChoiceList();
  break;
 case 'cash-confirmed':{
 const c=s.cashOrder||{};html=modalTitle('Pedido registrado','Pago en efectivo · pendiente de coordinación')+'<div class="rs-checkout-simple"><div class="rs-checkout-total"><div><span>CÓDIGO DE PEDIDO</span><strong>'+esc(c.code||'')+'</strong><button class="btn secondary full" data-action="copy-reward" data-code="'+esc(c.code||'')+'">Copiar código</button></div><div><small>Importe: '+esc(formatPriceValue(c.amount||0,c.currency||'CUP'))+'</small></div></div><p>La Habana, Guanabacoa, reparto Vía Blanca. Administración te contactará para acordar la entrega del efectivo. Conserva el código. La recarga se realiza después de confirmar el cobro.</p><button class="btn primary full" data-action="nav" data-page="pedidos">Mis pedidos</button></div>';break;
 }
 case 'purchase-confirm':{
 const duplicate=rsPendingDuplicate(g?.id,o?.id,s.player);
 html=modalTitle('Revisa tu compra','Comprueba el ID y el importe')+rsPurchaseProgress(2)+
  '<div class="rs-purchase-confirm"><div class="rs-confirm-info"><small>JUEGO / REGIÓN</small><strong>'+esc(gameFamilyName(g||{}))+' · '+esc(o?.region||'Global')+'</strong>'
  +'<small>PAQUETE</small><strong>'+esc(o?.title||'Recarga')+'</strong>'
  +'<small>DESTINATARIO</small><strong>'+esc(o?.kind==='pin'?'Código digital':s.player||'Sin ID')+'</strong>'
  +'<small>MÉTODO</small><strong>'+esc(paymentName())+'</strong>'
  +'<small>TOTAL</small><strong class="rs-confirm-total">'+(total?formatPriceValue(total.amount,total.currency):'No disponible')+'</strong></div>'
  + (s.payment==='sm'?'<label class="rs-coupon-label">Tu línea de origen<input id="rs-sm-source-reserve" class="field" type="tel" inputmode="numeric" maxlength="8" placeholder="8 dígitos, sin +53" required></label><small class="rs-rank-note">Escribe la línea desde la que enviarás el saldo.</small>':'')
  + (['balance','cash_cup','cash_usd'].includes(s.payment)?'':'<details class="rs-optional-coupon"><summary>Tengo un cupón</summary><label class="rs-coupon-label">Código de descuento<input id="rs-coupon-input" class="field" maxlength="40" autocomplete="off" placeholder="Escribe tu código"></label></details>')+(['cash_cup','cash_usd'].includes(s.payment)?'<p class="rs-confirm-warning">Coordinaremos el pago en efectivo contigo. Conserva el código de pedido.</p>':'<p class="rs-confirm-warning">Tendrás 30 minutos para registrar el pago.</p>')
  +(duplicate?'<div class="rs-duplicate-warning" role="alert"><strong>Ya tienes una recarga igual en proceso</strong><p>Pedido '+esc(duplicate.ref)+'. Revisa su estado para no pagar dos veces.</p><button type="button" class="btn secondary small" data-action="order-details" data-ref="'+esc(duplicate.ref)+'">Ver pedido anterior</button><label><input id="rs-duplicate-confirm" type="checkbox"> Necesito crear otra recarga igual</label></div>':'')
  +'<button class="btn primary full" data-action="start-payment">Continuar al pago</button><button class="btn ghost full" data-action="close">Cambiar datos</button></div>';
 break;
}
case 'checkout':
  html=modalTitle('Completa tu pago','Sigue estos pasos para terminar tu recarga')+rsPurchaseProgress(3)+
  `<div class="rs-checkout-simple rs-pay-flow">${s.checkoutSession?.delayedOwner?'<div class="rs-delay-owner" role="status">'+esc(s.checkoutSession.delayMessage)+'</div>':''}<div class="rs-pay-order-card"><div class="rs-pay-order-item">${g?'<img src="'+esc(photo(g))+'" alt="" loading="lazy">':''}<span><small>${esc(g?.name||'Recarga')} · ID ${esc(s.player||'Según producto')}</small><b>${esc(o?.title||'Paquete')}</b></span></div><div class="rs-pay-order-amount"><span>ENVÍA EXACTAMENTE · ${esc(paymentName())}</span><strong>${total?formatPriceValue(total.amount,total.currency):'No disponible'}</strong>${total&&s.payment!=='balance'?'<button class="btn secondary small" type="button" data-action="copy-pay-amount">Copiar</button>':''}</div></div>
   <div class="rs-payment-deadline" ${s.payment==='balance'?'hidden':''}><span>TIEMPO RESTANTE</span><strong id="rs-deadline-clock">--:--</strong><small>No vuelvas a transferir si el pago está en verificación.</small></div>
   ${checkoutPaymentInstructions()}
   <div class="rs-payment-state-note is-review"><span>◷</span><div><strong>Comprobación del pago</strong>Al tocar “Ya pagué”, REFILLS SHOP buscará la operación recibida. Si aún no aparece, verás “Todavía no hemos recibido el pago” y el pedido seguirá pendiente.</div></div>
   ${g?.id!=='roblox-usuario'&&Array.isArray(o?.targetSchema)&&o.targetSchema.length>1?'<details class="rs-checkout-confirmed"><summary>Otros datos del destinatario</summary>'+Object.entries(playerTargetData(o)).filter(([key])=>!['player_id','playerId','id'].includes(key)).map(([key,value])=>'<span>'+esc((o.targetSchema.find(f=>f.key===key)||{}).label||key)+': <b>'+esc(value)+'</b></span>').join('')+'</details>':''}
   ${s.payment==='sm'?'<p class="rs-pay-source">Desde tu línea <strong>'+esc(s.checkoutSession?.sourcePhone||'Sin informar')+'</strong></p>':''}
   ${['cup','mitransfer'].includes(s.payment)?'<div class="rs-checkout-inputs rs-pay-reference"><label class="sheet-label" for="payment-reference">Número de operación</label><input id="payment-reference" class="field" type="text" autocomplete="off" maxlength="80" placeholder="Código de la transferencia" required><small>Lo encontrarás en el mensaje de confirmación; no necesitas foto.</small></div>':''}

   ${s.payment==='usdt'?'<div class="rs-checkout-safe">Primero registra el pedido para reservar su identificador. Después envía USDT y pega el hash en la siguiente pantalla. No transfieras antes de crear el pedido.</div>':''}
   <button class="btn primary full rs-checkout-submit" data-action="send-order">${I('check','tiny')} ${s.payment==='usdt'?'Crear pedido y continuar al hash':s.payment==='balance'?'Confirmar compra con saldo':['sm','cup','mitransfer'].includes(s.payment)?'Ya envié el pago · comprobar ingreso':'Continuar'}</button>
   <p class="rs-checkout-footnote">Comprobaremos el ingreso automáticamente. No pagues dos veces.</p>
  </div>`;
  break;
 case 'usdt-wallet-pay':{
  const pay=s.usdtPayment||{};
  html=modalTitle('Pagar con USDT BEP-20','Envía el importe exacto desde tu wallet')+rsPurchaseProgress(3)+
   `<div class="rs-checkout-simple rs-pay-flow"><div class="rs-pay-order-card"><div class="rs-pay-order-item"><span><small>Pedido ${esc(pay.code||'—')}</small><b>Pago con USDT · BEP-20</b></span></div><div class="rs-pay-order-amount"><span>ENVÍA EXACTAMENTE</span><strong>${Number(pay.amount||0).toFixed(2)} USDT</strong><button class="btn secondary small" type="button" data-action="copy-pay-amount">Copiar</button></div></div>
    <div class="rs-payment-deadline"><span>TIEMPO RESTANTE</span><strong id="rs-deadline-clock">--:--</strong></div>
    <section class="rs-pay-destination rs-pay-compact"><strong>Envía por BNB Smart Chain · BEP-20</strong><div class="rs-pay-dest-value"><span><small>Wallet receptora</small><code>${esc(pay.address||'No disponible')}</code></span><button class="btn secondary small" type="button" data-action="copy-usdt-address" ${pay.address?'':'disabled'}>Copiar</button></div></section>
    <div class="rs-checkout-inputs rs-pay-reference"><label class="sheet-label" for="usdt-tx-hash">Hash de la transacción</label><input id="usdt-tx-hash" class="field" inputmode="text" autocomplete="off" placeholder="0x…" value="${esc(pay.txHash||'')}"><small>Usa solo USDT en BEP-20. Comprobaremos la transferencia automáticamente.</small></div>
    ${pay.message?`<div class="warn">${esc(pay.message)}</div>`:''}
    <button class="btn primary full rs-checkout-submit" data-action="verify-usdt-payment">Verificar pago</button>
   </div>`;
  break;
 }
 case 'wallet':{
  if(!resellerHasPlan()&&!s.resellerPortal?.membership?.activationRequired){
   html=modalTitle('Wallet de revendedor','Activa un plan para utilizar la wallet')+
    '<div class="empty"><p>La billetera y sus recargas están disponibles para revendedores con un plan activo.</p><button class="btn primary" data-action="modal-nav" data-page="revendedores">Ver planes</button></div>';
   break;
  }
  const settings=s.resellerPortal?.paymentInstructions||{};
  const activationRequired=!!s.resellerPortal?.membership?.activationRequired;
  const smRate=Number(s.resellerPortal?.rates?.buySmPerUsdt||0)*1.03,cupRate=Number(s.resellerPortal?.rates?.cupPerSm||0);
  let currency=['USDT','CUP','SM'].includes(s.resellerDepositCurrency)?s.resellerDepositCurrency:'USDT';
  const method=s.resellerDepositMethod||'USDT';
  const options={
   USDT:{currency:'USDT',title:'USDT · BEP-20',subtitle:'Verificación automática en BNB Smart Chain',name:'Wallet receptora · USDT BEP-20',recipient:String(settings.USDT?.address||''),network:String(settings.USDT?.network||'BEP-20'),visual:paymentVisual('usdt'),note:'Envía el importe exacto en USDT BEP-20 a esta dirección. Después pega el hash de la transacción: la web comprobará automáticamente la red, el token, el importe y las confirmaciones antes de acreditar tu wallet.'},
   SM:{currency:'SM',title:'Saldo móvil ETECSA',subtitle:'Detección automática por línea emisora',name:'Número receptor · Saldo móvil',recipient:String(settings.SM?.destination||''),network:'SM',visual:paymentVisual('sm'),note:'Envía exactamente el importe desde la línea que indicas. Refills Pay verificará el ingreso; si la coincidencia no es única, quedará pendiente de revisión.'},
   CARD:{currency:'CUP',title:'Tarjeta · Transfermóvil',subtitle:'Verificación por número de transacción',name:'Tarjeta receptora',recipient:String(settings.CARD?.destination||settings.CUP?.destination||''),confirmPhone:String(settings.CARD?.confirmPhone||settings.CUP?.confirmPhone||''),visual:paymentVisual('cup'),note:'Transfiere el importe exacto y escribe el número de transacción. Refills Pay comprobará el ingreso antes de acreditar USDT.'},
   MITRANSFER:{currency:'CUP',title:'MiTransfer',subtitle:'Verificación por número de transacción',name:'Teléfono receptor · MiTransfer',recipient:String(settings.MITRANSFER?.destination||''),visual:paymentVisual('mitransfer'),note:'Envía el importe exacto mediante MiTransfer y escribe el número de transacción. Refills Pay comprobará el ingreso antes de acreditar USDT.'}
  };
  let current=options[method];currency=current.currency;s.resellerDepositCurrency=currency;
  if(s.resellerDepositStage==='details'&&(!current.recipient||(method==='CARD'&&!current.confirmPhone)))s.resellerDepositStage='methods'
  if(s.resellerDepositStage!=='details'){
   html=modalTitle('Depositar en wallet','Elige cómo deseas pagar')+
    '<div class="rs-checkout-simple rs-pay-flow rs-wallet-deposit-ui rs-wallet-methods"><div class="rs-pay-order-card"><div class="rs-pay-order-item"><span><small>TU SALDO DISPONIBLE</small><b>'+Number(s.reseller.wallet?.USDT||0).toFixed(2)+' USDT</b></span></div></div>'+
    '<div class="rs-wallet-stage-head"><strong>Selecciona un método</strong><small>Verás la tasa y los datos antes de pagar.</small></div>'+
    '<div class="payment-choice-list">'+Object.entries(options).map(([code,item])=>{
     const available=!!item.recipient&&(code!=='CARD'||!!item.confirmPhone)&&(item.currency==='USDT'||(smRate>0&&cupRate>0));
     return '<button type="button" class="payment-choice rs-wallet-method" data-action="wallet-select-currency" data-currency="'+code+'" '+(!available?'disabled':'')+'>'+
     '<span class="payment-choice-icon">'+item.visual+'</span><span class="payment-choice-copy"><strong>'+esc(item.title)+'</strong><small>'+esc(available?walletDepositRateLabel(item.currency,smRate,cupRate):'Método sin cuenta receptora configurada')+'</small></span><span class="payment-choice-arrow">'+I('arrow','tiny')+'</span></button>';
    }).join('')+'</div>'+
    '</div>';
   break;
  }
  const balance=Number(s.reseller.wallet?.USDT||0),minimumDeposit=currency==='USDT'?5:currency==='SM'?Math.ceil(5*smRate):Math.ceil(5*smRate*cupRate);
  html=modalTitle('Depositar en wallet',activationRequired?'Para activar Gratis, deposita al menos 5 USDT':'Recibirás USDT tras verificar tu pago')+
   '<div class="rs-checkout-simple rs-pay-flow rs-wallet-deposit-ui rs-wallet-flow"><div class="rs-pay-order-card"><div class="rs-pay-order-item"><span><small>Saldo actual: '+balance.toFixed(2)+' USDT</small><b>'+esc(current.title)+'</b><small>'+esc(walletDepositRateLabel(currency,smRate,cupRate))+'</small></span><button type="button" class="btn ghost small rs-wallet-change" data-action="wallet-change-currency">Cambiar</button></div><div class="rs-pay-order-amount"><span>ENVÍA EXACTAMENTE</span><strong id="wallet-deposit-preview">0.00 <small>'+currency+'</small></strong><button type="button" class="btn secondary small" data-action="wallet-copy-amount" disabled>Copiar</button><small id="wallet-usdt-estimate">Recibirás aproximadamente 0.00 USDT</small></div></div>'+
   '<div class="rs-checkout-inputs rs-wallet-amount-field"><label class="sheet-label" for="wallet-amount">¿Cuánto deseas depositar? ('+currency+')</label>'+
    '<input id="wallet-amount" class="field" type="number" inputmode="decimal" min="'+(activationRequired?minimumDeposit:(currency==='USDT'?'0.01':'1'))+'" step="'+(currency==='USDT'?'0.01':'1')+'" autocomplete="off" placeholder="'+(activationRequired?minimumDeposit.toLocaleString('es-ES'):(currency==='USDT'?'Ejemplo: 5.00':'Ejemplo: 500'))+'" required>'+
    '<small>'+(activationRequired?'Para activar Gratis, deposita al menos '+minimumDeposit.toLocaleString('es-ES')+' '+currency+' (equivalente a 5 USDT). Se activa cuando administración apruebe el ingreso.':'Envía exactamente el importe que indicas aquí.')+'</small><input id="wallet-currency" type="hidden" value="'+currency+'"><input id="wallet-payment-method" type="hidden" value="'+method+'"></div>'+
   '<section class="rs-pay-destination rs-pay-compact"><strong>Envía el importe a este destino'+(currency==='USDT'?' · '+esc(current.network):'')+'</strong>'+
    '<div class="rs-pay-dest-value"><span><small>'+esc(current.name)+'</small><code>'+esc(current.recipient||'No disponible')+'</code></span><button type="button" class="btn secondary small" data-action="wallet-copy-recipient" '+(current.recipient?'':'disabled')+'>Copiar</button></div>'+
    (method==='CARD'?'<div class="rs-pay-dest-value"><span><small>Número para confirmar la transferencia</small><code>'+esc(current.confirmPhone||'No disponible')+'</code></span><button type="button" class="btn secondary small" data-action="wallet-copy-confirmation" '+(current.confirmPhone?'':'disabled')+'>Copiar</button></div>':'')+
    '<p>'+esc(current.note)+'</p></section>'+
   '<div class="rs-checkout-inputs rs-wallet-evidence">'+
   (currency==='USDT'?'<label class="sheet-label" for="wallet-txhash">Hash de transacción (obligatorio para acreditar)</label><input id="wallet-txhash" class="field" type="text" autocomplete="off" placeholder="0x…" required><small>La acreditación se realiza automáticamente tras 40 confirmaciones en BNB Smart Chain.</small>':'')+
   (method==='SM'?'<label class="sheet-label" for="wallet-sender">¿Desde qué número enviarás el saldo?</label><input id="wallet-sender" class="field" type="tel" inputmode="numeric" maxlength="8" pattern="[56][0-9]{7}" placeholder="8 dígitos, comienza por 5 o 6" required><small>Usa exactamente esta línea para transferir. No necesitas número de transacción ni captura.</small>':'')+
   (currency==='USDT'||method==='SM'?'':'<label class="sheet-label" for="wallet-reference">Número de transacción</label><input id="wallet-reference" class="field" type="text" maxlength="40" autocomplete="off" placeholder="Código de Transfermóvil o MiTransfer" required><small>Debe coincidir con el aviso del ingreso. No necesitas subir captura.</small>')+'</div>'+
   '<button class="btn primary full rs-checkout-submit" data-action="reseller-deposit-submit" '+(!current.recipient?'disabled':'')+'>'+
     I('check','tiny')+' Registrar depósito</button>'+
   '<p class="rs-checkout-footnote">El depósito se acredita únicamente cuando Refills Pay verifica una transferencia única. Si no puede identificarla, seguirá pendiente de revisión en Movimientos.</p></div>';
  break;
 }
 case 'reseller-deposit':
  openDepositCheckout();return;
 case 'reseller-ledger':
  if(!resellerHasPlan()){html=modalTitle('Movimientos de wallet','Disponible con un plan de revendedor')+`<div class="empty"><p>Activa un plan para consultar los movimientos de tu wallet.</p><button class="btn primary" data-action="modal-nav" data-page="revendedores">Ver planes</button></div>`}
  else{
   const deposits=(s.resellerDeposits||[]).slice(0,15),orders=(s.resellerOrders||[]).slice(0,15);
   html=modalTitle('Movimientos de wallet','Recargas, compras y suscripciones registradas')+
    `<div class="section-head"><h3>Recargas</h3></div>${deposits.length?deposits.map(d=>`<div class="summary-row"><span>${esc(d.payment_method||d.method||'Recarga')} · ${esc(d.status||'pendiente')}<small style="display:block;color:var(--muted)">${formatShopDateTime(d.created_at||d.createdAt||Date.now())} · Acreditación: ${fmtMoney(d.creditedUsdt||0)} USDT</small></span><strong>${fmtMoney(d.amount)} ${esc(d.currency||'')}</strong></div>`).join(''):`<div class="reseller-v7-empty">No tienes recargas registradas.</div>`}
    <div class="section-head"><h3>Compras mayoristas</h3></div>${orders.length?orders.map(o=>`<div class="summary-row"><span>${esc(o.game_name||o.gameName||'Compra')} · ${esc(o.code||'')}<small style="display:block;color:var(--muted)">${esc(o.status||'Pendiente')}</small></span><strong>${fmtMoney(o.wallet_amount)} ${esc(o.wallet_currency||'')}</strong></div>`).join(''):`<div class="reseller-v7-empty">No tienes compras mayoristas registradas.</div>`}`;
  }
  break;
 case 'alerts':html=rsNotificationModal();break;
 case 'engagement':{
 const d=s.engageData;
 html=modalTitle('Referidos y puntos','Premiamos las compras completadas y las invitaciones válidas')+(d===null?'<p class="helper">Cargando…</p>':!d||d.error?'<button class="btn secondary full" data-action="open-rewards">Reintentar</button>':'<div class="rs-checkout-simple"><div class="summary-row"><span>Puntos acumulados</span><strong>'+esc(d.points)+'</strong></div><div class="summary-row"><span>Compras completadas</span><strong>'+esc(d.purchases)+'</strong></div><div class="summary-row"><span>Referidos / con compra</span><strong>'+esc(d.invited)+' / '+esc(d.qualified)+'</strong></div><p class="helper">1 punto por compra pagada y completada; 5 puntos por cada referido que complete su primera compra. Los puntos aún no tienen valor monetario ni canje.</p><label class="sheet-label">Tu código de invitación</label><input class="field" readonly value="'+esc(d.code)+'"><button class="btn secondary full" data-action="copy-reward" data-code="'+esc(d.code)+'">Copiar código</button><label class="sheet-label">Tu enlace personal de invitación</label><input class="field" readonly value="'+esc(rsReferralLink(d.code))+'"><button class="btn primary full" data-action="copy-reward" data-code="'+esc(rsReferralLink(d.code))+'">Copiar enlace de invitación</button><p class="helper">Al abrir el enlace, el código se aplica automáticamente al iniciar sesión o crear una cuenta válida.</p>'+(d.canClaim?'<label class="sheet-label">¿Te invitó alguien? Introduce su código</label><input class="field" id="rs-referral-code" maxlength="36" autocomplete="off"><button class="btn primary full" data-action="claim-referral">Registrar referido</button>':'')+'</div>');break;
 }
 case 'rs-dls-payments':{
 html=modalTitle('Método de pago','Selecciona cómo deseas pagar después de la autorización')+'<div class="payment-choice-list">'+rsDlsMethods.map(id=>'<button class="payment-choice '+(id===rsDlsPayment?'active':'')+'" data-action="rs-dls-payment" data-value="'+id+'" '+(id==='cash_usd'&&cashUsdRateCents()<=0?'disabled':'')+'><span class="payment-choice-icon">'+paymentVisual(id)+'</span><span class="payment-choice-copy"><strong>'+esc(PAYMENT_METHODS[id].name)+'</strong><small>Precio orientativo · Sin cobro</small></span><span class="payment-choice-state">'+(id===rsDlsPayment?'✓':'')+'</span></button>').join('')+'</div>';break;
 }
 case 'support-chat':{
 const data=s.supportData,rows=data?.messages||[],available=data?.availability?.online===true,within=data?.availability?.withinHours===true;
 html=modalTitle('Atención Refills Shop','Conversa directamente con nuestro equipo')+
  (data?.error?'<div class="rs-chat-error"><p>'+esc(data.error)+'</p><button class="btn secondary" data-action="support-refresh">Reintentar</button></div>':
   '<div class="rs-live-chat"><div class="rs-live-presence"><span class="rs-live-presence-dot '+(available?'online':'')+'"></span><strong>'+(data===null?'Conectando…':available?'En línea':within?'Ahora no estamos en línea':'Fuera de horario')+'</strong><small>'+(data===null?'Comprobando disponibilidad':available?'Estamos disponibles para responderte aquí.':within?'Déjanos tu mensaje; te responderemos en esta conversación.':'Atendemos de 10:00 a 22:00, hora de Cuba. Próxima jornada en aproximadamente '+Math.max(1,Math.ceil(Number(data?.availability?.nextOpeningMinutes||0)/60))+' h. Puedes escribir ahora.')+'</small></div><div class="rs-live-messages" role="log" aria-live="polite">'+
    (data===null?'<p>Cargando conversación…</p>':rows.length?rows.map(m=>'<div class="rs-live-message '+(m.sender==='customer'?'mine':'')+'"><p>'+esc(m.body)+'</p>'+(m.media_url?(m.media_type==='image'?'<a href="'+esc(m.media_url)+'" target="_blank" rel="noopener noreferrer"><img class="rs-chat-image" src="'+esc(m.media_url)+'" alt="Imagen adjunta"></a>':'<audio controls preload="none" src="'+esc(m.media_url)+'" aria-label="Nota de voz"></audio>'):'')+'<small>'+esc(formatShopDateTime(m.created_at))+(m.sender==='customer'?m.read_at?' · ✓✓ Leído':' · ✓ Entregado':'')+'</small></div>').join(''):'<div class="rs-live-welcome"><strong>¡Hola! 👋</strong><p>Escríbenos lo que necesites. Puedes preguntar por una recarga, un pago o cualquier duda sobre la tienda.</p></div>')+
   '</div><div class="rs-chat-typing" '+(Date.now()-Date.parse(data?.thread?.admin_typing_at||'')<6000?'':'hidden')+'>El equipo está escribiendo…</div><div class="rs-chat-composer"><label class="rs-chat-attach" title="Adjuntar imagen">＋<input id="rs-support-image" type="file" accept="image/jpeg,image/png,image/webp" hidden></label><button type="button" class="rs-chat-attach" data-action="support-voice" aria-label="Grabar nota de voz" title="Grabar o terminar nota de voz">🎙</button><textarea id="rs-support-message" maxlength="2000" rows="1" aria-label="Escribe un mensaje" placeholder="Escribe un mensaje…"></textarea><button class="btn primary" type="button" data-action="support-send" aria-label="Enviar mensaje">Enviar</button></div></div>');break;
 }
 case 'tickets':{
 const rows=s.ticketData;
 html=modalTitle('Soporte por tickets','Consulta tus solicitudes desde Refills Shop')+(rows===null?'<p class="helper">Cargando…</p>':!Array.isArray(rows)?'<button class="btn secondary full" data-action="open-tickets">Reintentar</button>':'<div class="rs-checkout-simple"><label class="sheet-label">Asunto</label><input id="rs-ticket-subject" class="field" maxlength="100" placeholder="Ej. Pedido pendiente"><label class="sheet-label">Describe el problema (no incluyas contraseñas)</label><textarea class="field" id="rs-ticket-message" maxlength="2000" rows="4"></textarea><button class="btn primary full" data-action="create-ticket">Enviar ticket</button><h3>Mis solicitudes</h3>'+ (rows.length?rows.map(t=>'<section class="card panel"><h3>'+esc(t.subject)+'</h3><p>'+esc(t.status==='open'?'Pendiente':t.status==='answered'?'Respondido':'Cerrado')+' · '+esc(formatShopDateTime(t.created_at))+'</p><p style="white-space:pre-wrap;overflow-wrap:anywhere">'+esc(t.message)+'</p>'+(t.reply?'<p style="white-space:pre-wrap;overflow-wrap:anywhere"><strong>Soporte:</strong> '+esc(t.reply)+'</p>':'')+'</section>').join(''):'<p class="helper">Todavía no tienes solicitudes.</p>')+'</div>');break;
 }
 case 'help':
  html=modalTitle('¿Cómo funciona?','Compra en tres pasos')+`<div class="setting"><span class="set-icon">${I('search')}</span><span class="set-copy"><strong>1. Busca tu juego</strong><small>Explora el catálogo y selecciona tu recarga.</small></span></div><div class="setting"><span class="set-icon">${I('diamond')}</span><span class="set-copy"><strong>2. Escribe el ID y elige el paquete</strong><small>Indica el destinatario y el método de pago.</small></span></div><div class="setting"><span class="set-icon">${I('check')}</span><span class="set-copy"><strong>3. Confirma tu pedido</strong><small>Consulta su estado desde el apartado Pedidos.</small></span></div><button class="btn primary full" data-action="modal-nav" data-page="recargas">Ir al catálogo</button>`;break;
 case 'news':{
   const promos=s.promoData,changes=s.changes||[],events=[...changes.filter(e=>e.kind==='announcement').slice(0,3),...changes.filter(e=>e.kind==='price_down').slice(0,4)].sort((a,b)=>new Date(b.createdAt)-new Date(a.createdAt));
   html=modalTitle('Ofertas y novedades','Avisos y descuentos de Refills Shop')+'<div class="rs-news-list">'+
    (events.length?events.map(e=>'<article class="rs-news-item"><small>'+esc(e.kind==='announcement'?'AVISO DE LA TIENDA':'PRECIO ACTUALIZADO')+' · '+esc(formatShopDateTime(e.createdAt))+'</small><strong>'+esc(e.title)+'</strong><p>'+esc(e.detail)+'</p></article>').join(''):'<p class="helper">No hay avisos nuevos.</p>')+
    '<h3>Promociones disponibles</h3>'+(!s.user?'<p class="helper">Entra a tu cuenta para consultar tus cupones.</p>':promos===null?'<p class="helper">Consultando descuentos…</p>':!Array.isArray(promos)?'<button class="btn secondary full" data-action="open-promos">Reintentar</button>':promos.length?promos.map(p=>'<article class="rs-news-item"><strong>'+esc(p.percent)+'% de descuento</strong><small>Hasta '+esc(formatShopDateTime(p.expires_at))+'</small><div class="summary-row"><code>'+esc(p.code)+'</code><button class="btn secondary small" data-action="copy-reward" data-code="'+esc(p.code)+'">Copiar</button></div></article>').join(''):'<p class="helper">No hay cupones vigentes.</p>')+
    '<button class="btn primary full" data-action="modal-nav" data-page="recargas">Explorar recargas</button></div>';break;
  }
 case 'review-order':{
  const o=s.orders.find(x=>x.id===s.reviewOrderId);
  html=modalTitle('Valora tu recarga',o?o.gameName+' · '+o.offer:'Compra completada')+'<div class="rs-checkout-simple"><p class="helper">Solo se publican reseñas de pedidos pagados y entregados. Tu ID no se mostrará.</p><label class="sheet-label" for="rs-review-rating">Calificación</label><select class="field" id="rs-review-rating"><option value="5">★★★★★ · Excelente</option><option value="4">★★★★☆ · Muy buena</option><option value="3">★★★☆☆ · Buena</option><option value="2">★★☆☆☆ · Mejorable</option><option value="1">★☆☆☆☆ · Mala</option></select><label class="sheet-label" for="rs-review-comment">Tu experiencia</label><textarea id="rs-review-comment" class="field" maxlength="400" rows="4" placeholder="Cuéntanos cómo fue tu recarga (mínimo 10 caracteres)"></textarea><label class="sheet-label" for="rs-review-photo">Foto opcional (máximo 3 MB)</label><input class="field" type="file" id="rs-review-photo" accept="image/jpeg,image/png,image/webp"><button class="btn primary full" data-action="submit-review">Enviar reseña</button><small class="helper">La reseña aparecerá tras la revisión del administrador.</small></div>';break;
 }
  case 'resume-reserved':{
   const current=s.orders.find(x=>x.ref===s.resumeOrderRef);
   if(!rsReserved(current)){html=modalTitle('Pedido actualizado','Consulta el estado en Mis pedidos');break;}
   const method=current.method,recipient=current.paymentRecipient?(method==='card'?current.paymentRecipient.receiverAccount:current.paymentRecipient.receiverPhone):(method==='mobile'?rsRecipientConfig().smReceiver:method==='card'?rsRecipientConfig().cupCard:rsRecipientConfig().mitransferPhone);
   html=modalTitle('Continuar pago','Reserva '+esc(current.ref))+'<div class="rs-checkout-simple"><div class="rs-payment-deadline"><span>TIEMPO RESTANTE</span><strong data-reserve-clock="'+esc(current.ref)+'">'+rsReserveTime(current)+'</strong><small>Usa el importe reservado. No repitas un pago ya enviado.</small></div><div class="rs-checkout-total"><div><span>IMPORTE EXACTO</span><strong>'+esc(current.totalText)+'</strong></div><small>'+esc(current.gameName)+' · '+esc(current.offer)+'</small></div><div class="rs-pay-copy-card"><h3>Cuenta receptora</h3><div class="rs-pay-dest-value"><code>'+esc(recipient||'No disponible')+'</code><button class="btn secondary small" data-action="copy-resume-recipient">Copiar</button></div></div>'+
   (method==='mobile'?'<label class="rs-coupon-label">Línea desde la que transferiste<input id="resume-source-phone" class="field" type="tel" maxlength="8" inputmode="numeric" value="'+esc(current.sourcePhone||'')+'" '+(current.sourcePhone?'readonly':'')+'></label>':'<label class="rs-coupon-label">Número de transacción<input id="resume-reference" class="field" maxlength="80"></label>')+
   '<button class="btn primary full" data-action="submit-reserved">Ya pagué</button><button class="btn ghost full" data-action="cancel-reserved" data-ref="'+esc(current.ref)+'">Cancelar reserva</button></div>';
   break;
  }
  case 'order':{
  const current=s.orders.find(x=>x.ref===s.selectedOrder);
  html=modalTitle('Comprobante','REFILLS SHOP · Estado del pedido')+rsPurchaseProgress(current?.status==='completed'&&current?.paymentStatus==='paid'?4:3,clientOrderStatus(current?.status).key==='rejected')+rsReceiptMarkup(current,s.selectedOrder);break;
 }
 }
 modalRoot.innerHTML=`<div class="overlay" data-action="backdrop"><section class="modal ${s.modal==='support-chat'?'rs-support-modal':''}" role="dialog" aria-modal="true" aria-label="${esc(s.modal)}"><div class="sheet-grabber" aria-hidden="true"></div>${html}</section></div>`;
 if(s.modal==='checkout'&&s.payment==='balance')modalRoot.querySelector('.rs-payment-deadline')?.remove();
 if(s.modal==='checkout'||s.modal==='usdt-wallet-pay')startCheckoutCountdown();else if(rsCheckoutClockTimer){clearInterval(rsCheckoutClockTimer);rsCheckoutClockTimer=null}
}
let rsDeferredInstall=null;
async function checkRefillsInstall(){
 const el=document.getElementById('rs-install-check');if(!el)return;
 if(window.matchMedia('(display-mode: standalone)').matches||navigator.standalone){el.textContent='Refills Shop ya se está ejecutando como aplicación instalada.';return}
 const problems=[];
 try{
  const response=await fetch('/REFILLSHOP/manifest.webmanifest?verify=20261123v4',{cache:'no-store'});
  if(!response.ok)problems.push('No se puede cargar la configuración de la app.');
  else{
   const mf=await response.json();
   if(!mf.start_url||!mf.name||!mf.icons?.length)problems.push('La configuración de instalación está incompleta.');
   else{
    const icon=mf.icons.find(i=>String(i.sizes).includes('192'))||mf.icons[0];
    const img=await fetch(new URL(icon.src,location.origin),{method:'HEAD',cache:'no-store'});
    if(!img.ok)problems.push('No se puede cargar el icono.');
   }
  }
 }catch{problems.push('El manifiesto o el icono no respondieron. Comprueba la conexión.')}
 if(!('serviceWorker' in navigator))problems.push('Este navegador no admite el servicio requerido.');
 else{
  try{const reg=await navigator.serviceWorker.getRegistration('/REFILLSHOP/');
   if(!reg||!reg.active)problems.push('El servicio de la aplicación todavía se está activando.');
  }catch{problems.push('El navegador bloqueó el servicio de la app.')}
 }
 if(!el.isConnected)return;
 if(problems.length){el.textContent=problems.join(' ');el.classList.add('warning');return}
 el.classList.remove('warning');
 el.textContent=rsDeferredInstall?'La tienda está preparada. Cierra esta ventana y pulsa Instalar.':'La configuración de Refills Shop está correcta. Si Chrome deshabilita Instalar, usa Crear acceso directo: el bloqueo depende del instalador del dispositivo.';
}
let rsAppRelease=null,rsAppChecked=false;
const rsNativeVersion=Number(/RefillsShopAndroid\/(\d+)/.exec(navigator.userAgent)?.[1]||0);
async function rsCheckAppRelease(){try{const res=await fetch('https://api.github.com/repos/REFILLSHOP/REFILLSHOP/releases/latest',{cache:'no-store'});if(!res.ok)throw Error('No release');const d=await res.json(),version=Number(/^android-v(\d+)$/.exec(d.tag_name)?.[1]||0),asset=(d.assets||[]).find(a=>a.name==='Refills-Shop.apk');if(version>0&&asset&&String(asset.browser_download_url).startsWith('https://github.com/REFILLSHOP/REFILLSHOP/releases/download/'))rsAppRelease={version,name:d.name||d.tag_name,url:asset.browser_download_url};}catch{}finally{rsAppChecked=true;}if(s.modal==='install-guide')modal();if(rsNativeVersion&&rsAppRelease?.version>rsNativeVersion&&!s.modal)toast('Nueva versión disponible. Pulsa Instalar app para actualizar.');}
function requestRefillsInstallation(){s.modal='install-guide';modal();void rsCheckAppRelease();}
async function rsInstallPwa(){if(!rsDeferredInstall){toast('Usa Añadir a pantalla de inicio en el menú del navegador.');return;}const p=rsDeferredInstall;rsDeferredInstall=null;try{await p.prompt();await p.userChoice}catch{toast('Usa el menú del navegador para instalar la web.')}}
if(rsNativeVersion)void rsCheckAppRelease();
window.addEventListener('beforeinstallprompt',event=>{event.preventDefault();rsDeferredInstall=event;});
window.addEventListener('appinstalled',()=>{rsDeferredInstall=null;toast('Refills Shop instalada correctamente.');});
if('serviceWorker' in navigator&&location.protocol==='https:'){
 const registerRefillsWorker=()=>navigator.serviceWorker.register('/REFILLSHOP/sw.js?v=22',{scope:'/REFILLSHOP/',updateViaCache:'none'}).catch(error=>console.warn('PWA Refills Shop:',error?.message||error));
 if(document.readyState==='complete')void registerRefillsWorker();
 else window.addEventListener('load',()=>{void registerRefillsWorker()},{once:true});
}
function rsRankStyleV76(){if(document.getElementById('rs-rank-v79'))return;const st=document.createElement('style');st.id='rs-rank-v79';st.textContent="\nbody[data-rs-page]:not(.rs-auth-screen)::after{content:\"\";position:fixed;inset:0;pointer-events:none;background:url(\"data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%201000%20360%22%3E%3Cg%20transform%3D%22translate(500%20180)%20skewX(-11)%22%20text-anchor%3D%22middle%22%20font-family%3D%22Arial%2CHelvetica%2Csans-serif%22%20font-weight%3D%22900%22%20fill%3D%22%23427fce%22%3E%3Cpath%20d%3D%22M-425%20-124H425M-425%20124H425%22%20stroke%3D%22%23427fce%22%20stroke-width%3D%222%22%20opacity%3D%22.35%22%2F%3E%3Ctext%20y%3D%22-12%22%20font-size%3D%22142%22%20letter-spacing%3D%223%22%3EREFILLS%3C%2Ftext%3E%3Ctext%20y%3D%22100%22%20font-size%3D%22108%22%20letter-spacing%3D%2219%22%3ESHOP%3C%2Ftext%3E%3Cpath%20d%3D%22M-460%20-35h32m-16%20-16v32M428%2035h32m-16%20-16v32%22%20stroke%3D%22%23427fce%22%20stroke-width%3D%223%22%20opacity%3D%22.55%22%2F%3E%3C%2Fg%3E%3C%2Fsvg%3E\") center 48% / min(79vw,900px) auto no-repeat!important;opacity:.11!important;filter:none!important;mix-blend-mode:normal!important}\n@media(max-width:600px){body[data-rs-page]:not(.rs-auth-screen)::after{background-size:92vw auto!important;opacity:.10!important}}\nbody.rs-auth-screen::after{background:none!important}\n.rs-community-v56 .rs-customer-ranking{background:linear-gradient(145deg,#11294a,#08172d)!important;border:1px solid #29486b!important;min-width:0}\n.rs-customer-ranking .recent-topups-head h2{font-size:20px!important;letter-spacing:-.025em}\n.rs-podium-v74{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));align-items:end;gap:12px;margin:18px 0;min-width:0}\n.rs-podium-card{display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;gap:8px;min-width:0;padding:16px 6px 13px;border:1px solid var(--medal-border);border-radius:15px;background:var(--medal-bg);color:var(--medal-text)}\n.rs-podium-1{grid-column:2;grid-row:1;--medal-border:#c89b42;--medal-bg:linear-gradient(155deg,#574522,#211e26);--medal-text:#ffdb80;min-height:220px;box-shadow:0 5px 24px #eab84c1f}\n.rs-podium-2{grid-column:1;grid-row:1;--medal-border:#7896b9;--medal-bg:linear-gradient(155deg,#354b66,#18283d);--medal-text:#d6e4f6;min-height:195px}\n.rs-podium-3{grid-column:3;grid-row:1;--medal-border:#ad7355;--medal-bg:linear-gradient(155deg,#4e3028,#251e2b);--medal-text:#f5b68e;min-height:185px}\n.rs-podium-v74:has(.rs-podium-card:only-child){grid-template-columns:1fr}\n.rs-podium-v74:has(.rs-podium-card:only-child) .rs-podium-card{grid-column:1}\n.rs-podium-v74:has(.rs-podium-2):not(:has(.rs-podium-3)){grid-template-columns:1fr 1fr}\n.rs-podium-v74:has(.rs-podium-2):not(:has(.rs-podium-3)) .rs-podium-1{grid-column:1}\n.rs-podium-v74:has(.rs-podium-2):not(:has(.rs-podium-3)) .rs-podium-2{grid-column:2}\n.rs-podium-medal{width:34px;height:34px}.rs-podium-medal svg{width:100%;height:100%;display:block}\n.rs-podium-label{font-size:10px;font-weight:850;text-transform:uppercase;letter-spacing:.07em}\n.rs-podium-avatar{width:58px;height:58px;display:block;border-radius:50%;overflow:hidden;border:2px solid var(--medal-border);box-shadow:0 3px 12px #0004}\n.rs-podium-avatar svg{display:block;width:100%;height:100%}\n.rs-podium-1 .rs-podium-avatar{width:70px;height:70px}\n.rs-podium-name{font-size:13px;color:#f4f7fc;max-width:100%;overflow-wrap:anywhere;line-height:1.3}\n.rs-podium-amount{font-size:13px;font-weight:850;max-width:100%;overflow-wrap:anywhere;padding:6px 8px;background:#070c1860;border-radius:8px;color:var(--medal-text)}.rs-podium-amount small{font-size:9px}\nbody[data-rs-page=\"inicio\"] #app>.rs-community-v56{display:flex!important;flex-direction:column;align-items:center;gap:16px}\n.rs-community-v56>.rs-customer-ranking{order:-1;width:min(100%,760px)}\n.rs-community-v56>.rs-activity-v55:not(.rs-customer-ranking){width:min(100%,760px)}\n@media(max-width:420px){.rs-podium-v74{gap:6px}.rs-podium-card{padding:11px 3px;gap:6px;border-radius:11px}.rs-podium-name,.rs-podium-amount{font-size:11px}.rs-podium-avatar{width:46px;height:46px}.rs-podium-1 .rs-podium-avatar{width:56px;height:56px}.rs-podium-1{min-height:185px}.rs-podium-2{min-height:166px}.rs-podium-3{min-height:158px}}\n\n.rs-community-v56>.rs-customer-ranking{order:0!important}\n.rs-community-v56>.rs-activity-v55:not(.rs-customer-ranking){order:-1!important}\n.rs-podium-card{position:relative;padding-top:6px}\n.rs-podium-medal{width:min(100%,96px);height:66px;position:relative;z-index:2;margin-bottom:-20px}\n.rs-podium-medal img{width:100%;height:100%;object-fit:contain}\n.rs-podium-label{order:3}\n.rs-podium-avatar{order:2;display:grid;place-items:center;background:#fff;color:#132a49;font-size:32px;font-weight:900;width:76px;height:76px;flex:none}\n.rs-podium-1 .rs-podium-avatar{width:90px;height:90px;font-size:40px}\n.rs-podium-name{order:4}.rs-podium-amount{order:5}\n@media(max-width:420px){.rs-podium-medal{width:70px;height:48px;margin-bottom:-13px}.rs-podium-avatar{width:54px;height:54px;font-size:23px}.rs-podium-1 .rs-podium-avatar{width:64px;height:64px;font-size:28px}}\n\n@media(min-width:1024px) and (hover:hover) and (pointer:fine){body[data-rs-page=\"inicio\"] #app>.rs-store-hours{grid-row:1;grid-column:1/-1;margin:0!important}body[data-rs-page=\"inicio\"] #app>.home-balance-v6{grid-row:2 / span 2}body[data-rs-page=\"inicio\"] #app>.rs-install-entry{grid-row:2}body[data-rs-page=\"inicio\"] #app>.notice-grid{grid-row:3}}\n";document.head.appendChild(st)}

function rsPlayerHelp(g,o){
 if(o.kind==='pin')return '';
 return '<details class="rs-before-pay"><summary>¿Dónde encuentro mi ID?</summary><p class="helper">Abre '+esc(g.name)+', entra en el perfil del jugador y busca ID, UID o identificador de cuenta. Copia ese dato; no uses el apodo. Si aparece un servidor o zona, completa también ese campo. La ubicación puede variar según la versión del juego.</p><div class="rs-guide-example"><small>Ejemplo ilustrativo · no es una captura del juego</small><div>Perfil del jugador</div><div class="rs-guide-focus">ID / UID: 12345678 ← Copiar</div><small>Utiliza el ID real de tu cuenta.</small></div></details>';
}
const RS_HELP=[
 ['Crear una cuenta','Entra en Perfil y selecciona Crear cuenta. Completa los datos que solicita la pantalla. Activa Recordar sesión solo en tu dispositivo personal. Utiliza siempre la misma cuenta para recuperar tus pedidos.'],
 ['Realizar una recarga','Selecciona juego y región, elige oferta y método, introduce los datos de la cuenta y revisa el resumen. Confirma los datos, realiza el pago exacto y pulsa Ya pagué. Sigue el estado en Mis pedidos.'],
 ['Transferir saldo móvil','Indica tu línea de ocho dígitos, comenzando por 5 o 6. Debe ser la misma que envía y distinta de la receptora. Copia por separado el importe y el número de Refills Shop. Realiza la transferencia con tu servicio habitual y confirma solo después de enviar.'],
 ['Pagar por Transfermóvil','En la pantalla de pago copia la tarjeta, el importe y el número de confirmación indicado. Realiza la transferencia en Transfermóvil. Conserva el comprobante y escribe su número de operación. Nunca compartas tu PIN bancario.'],
 ['Pagar por MiTransfer','Usa el teléfono receptor de MiTransfer que muestra el pedido y transfiere el importe exacto en CUP. Introduce únicamente el número de transacción de esa operación. No lo confundas con una transferencia de saldo móvil.'],
 ['Encontrar el número de transacción','Abre el comprobante o mensaje de confirmación de la transferencia. Copia el identificador de operación completo. No es tu teléfono, la tarjeta ni el PIN.'],
 ['Pagar con USDT','Crea el pedido antes de transferir. Comprueba la red, el token, la dirección y el importe en la pantalla. Usa únicamente la red indicada y pega el hash de la transacción. La confirmación depende de la blockchain.'],
 ['Comprar en DLS','Primero, si tu cuenta de Google Play es de EE. UU., activa una VPN de EE. UU. y verifica la región de Play; la VPN no cambia la región de tu cuenta. Abre DLS, elige la oferta y comprueba el precio en USD. En Google Play toca «Solicitar que otra persona pague» y luego «Compartir enlace de pago». Copia ese enlace en Refills Shop. Vence a las 24 horas y quien paga debe usar la misma región. No envíes dinero hasta que la solicitud esté verificada. No compartas contraseñas ni códigos de vinculación.'],
 ['Utilizar tarjetas de regalo','Comprueba la región y compatibilidad de la tarjeta antes de pagar. Cuando el pedido esté completado y pagado, abre su comprobante y pulsa Mostrar código. Canjéalo en la plataforma indicada por el producto.'],
 ['Recuperar un pedido','Inicia sesión con la misma cuenta y abre Mis pedidos. Consulta el número de orden y su estado. Si una reserva venció después de que pagaras, conserva la transferencia y solicita revisión; no vuelvas a pagar.'],
 ['Ya pagué','No repitas la transferencia. Abre tu pedido, registra el número de operación cuando corresponda y consulta el estado del pago. Ya pagué avisa del envío; solo la recepción comprobada confirma el ingreso.'],
 ['Mi pedido falló','Revisa por separado el estado del pago y el de la entrega. Si el pago está confirmado, solicita revisión desde soporte. No crees otra compra para resolver la misma incidencia. Un reembolso solo está completado cuando la devolución esté confirmada.'],
 ['Usar saldo propio','Consulta el saldo y sus movimientos antes de comprar. En revendedores se utiliza Wallet propia USDT. Un depósito pendiente todavía no es saldo disponible. Los reembolsos y créditos deben aparecer confirmados en tus movimientos.'],
 ['Sistema de revendedores','Consulta los tres planes y sus precios en Vista previa. La vista previa permite consultar juegos, regiones y ofertas; no compra ni descuenta saldo. Para comprar necesitas tu plan y saldo disponible. Consulta la duración y el precio vigentes antes de activar.']
];

function rsHelpVisual(title){
 const steps={
 'Crear una cuenta':['Perfil → Crear cuenta','Completa tus datos','Crear cuenta'],
 'Realizar una recarga':['Juego y región','Oferta y destinatario','Revisar → Pagar'],
 'Transferir saldo móvil':['Confirma tu línea','Copia importe y receptor','Transfiere → Ya pagué'],
 'Pagar por Transfermóvil':['Copia tarjeta e importe','Realiza la transferencia','Captura + referencia'],
 'Pagar por MiTransfer':['Copia teléfono e importe','Transfiere los CUP','Número de transacción'],
 'Encontrar el número de transacción':['Abre el comprobante','Busca Transacción / Referencia','Copia el código completo'],
 'Pagar con USDT':['Comprueba red e importe','Transfiere a la dirección','Pega el hash'],
 'Comprar en DLS':['VPN de EE. UU. si tu cuenta de Play es de EE. UU.','DLS: elige la oferta y verifica USD','Google Play: solicitar a otra persona','Compartir → Copiar enlace'],
 'Utilizar tarjetas de regalo':['Comprueba región','Mis pedidos → Completado','Mostrar código → Canjear'],
 'Recuperar un pedido':['Entra en tu misma cuenta','Abre Mis pedidos','Consulta el número de orden'],
 'Ya pagué':['No transfieras otra vez','Abre tu pedido','Registra el pago y espera'],
 'Mi pedido falló':['Revisa el estado del pago','Conserva la referencia','Solicita revisión'],
 'Usar saldo propio':['Consulta tu wallet','Depósito confirmado','Compra → Movimientos'],
 'Sistema de revendedores':['Planes → Vista previa','Consulta los precios','Activa y usa tu wallet']
 }[title];if(!steps)return '';
 return '<figure class="rs-visual-guide"><figcaption>Ejemplo ilustrativo · no es una captura real</figcaption>'+steps.map((step,i)=>'<div class="rs-visual-step"><b>'+String(i+1)+'</b><span>'+esc(step)+'</span>'+(i<2?'<span class="rs-guide-arrow" aria-hidden="true">↓</span>':'')+'</div>').join('')+'</figure>';
}

function rsHelpCenter(){
 const box=document.createElement('details');box.className='card panel rs-help-center';
 box.innerHTML='<summary>Centro de ayuda · Resuelve tus dudas</summary><label class="sheet-label">Buscar ayuda<input class="field" type="search" id="rs-help-search" placeholder="Pago, ID, pedido, DLS…"></label><div>'+RS_HELP.map(([title,body])=>'<details class="rs-help-topic"><summary>'+esc(title)+'</summary><p class="helper">'+esc(body)+'</p>'+rsHelpVisual(title)+'</details>').join('')+'</div>';
 main.append(box);
}
function rsRepeatOrder(ref){
 const o=s.orders.find(x=>x.ref===ref);if(!o)return;
 const g=itemBy(o.gameId),offer=g?.offers?.find(x=>x.id===o.offerId);
 if(!g||!offer){toast('Esta oferta ya no está disponible. Elige una del catálogo.');return;}
 openRegionGame(g.id,offer.region||'');s.selected=g.offers.indexOf(offer);s.player=o.player==='PIN'?'':o.player;s.playerTargets[offer.id]={...o.targetPayload};s.playerCheck=null;s.modal=null;render(true);toast('Revisa el precio actualizado y los datos antes de comprar.');
}
async function rsSaveReceipt(ref){
 const o=s.orders.find(x=>x.ref===ref);if(!o)return;
 try{
 const canvas=document.createElement('canvas');canvas.width=900;canvas.height=1200;const ctx=canvas.getContext('2d');
 ctx.fillStyle='#07101f';ctx.fillRect(0,0,900,1200);ctx.fillStyle='#153756';ctx.fillRect(30,30,840,150);
 ctx.fillStyle='#6bc9ff';ctx.font='bold 38px sans-serif';ctx.fillText('REFILLS SHOP',64,110);
 const logo=new Image();logo.src='/REFILLSHOP/assets/refills-app-192.png';try{await logo.decode();ctx.drawImage(logo,740,60,90,90)}catch{}
 const rows=[['Juego',o.gameName],['Oferta',o.offer],['Estado del pedido',clientOrderStatus(o.status).label],['Estado del pago',o.paymentStatus==='paid'?'Confirmado':o.paymentStatus==='refunded'?'Reembolsado':'Esperando verificación'],['Importe',o.totalText],['ID / destinatario',o.player],...(o.playerName?[['Cuenta',o.playerName]]:[]),['Fecha y hora · Cuba',o.date],['Método',o.payment],['Número de pedido',o.ref]];
 let y=230;for(const [label,value] of rows){ctx.font='20px sans-serif';ctx.fillStyle='#9eafc7';ctx.fillText(label,64,y);y+=32;ctx.font='bold 25px sans-serif';ctx.fillStyle='#f2f7ff';const text=String(value||'—');let line='';for(const ch of text){if(ctx.measureText(line+ch).width>770){ctx.fillText(line,64,y);y+=30;line='';}line+=ch;}ctx.fillText(line,64,y);y+=48;}
 ctx.fillStyle='#9eafc7';ctx.font='18px sans-serif';ctx.fillText('Estado consultado: '+new Date().toLocaleString('es-ES'),64,1150);
 const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));if(!blob)throw Error();const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='Refills-Shop-'+String(ref).replace(/[^a-z0-9-]/gi,'')+'.png';a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);toast('Comprobante preparado para guardar.');
 }catch{toast('No se pudo guardar la imagen. Puedes copiar el comprobante.');}
}
document.addEventListener('input',e=>{
 if(e.target.id==='rs-support-message'&&Date.now()-Number(s.supportTypingAt||0)>3000){s.supportTypingAt=Date.now();void edgeRequest('rs32-support','/typing',{method:'POST',auth:true,body:{}}).catch(()=>{})}
 if(e.target.id==='rs-dls-google-link'){s.dlsGoogleLink=e.target.value;const msg=document.getElementById('rs-dls-link-feedback');if(msg)msg.textContent=rsDlsLinkFormat(e.target.value)?'Formato de enlace reconocido. Aún faltan comprobar la oferta, el importe, la vigencia y la región.':'Pega el enlace HTTPS de Google Play, por ejemplo play.app.goo.gl. No se aceptan otras webs.';}
 if(e.target.id==='rs-help-search'){const q=e.target.value.toLocaleLowerCase('es');for(const el of document.querySelectorAll('.rs-help-topic'))el.hidden=!el.textContent.toLocaleLowerCase('es').includes(q);}
 if(e.target.id==='rs-preview-search'){s.previewSearch=e.target.value;const term=s.previewSearch.trim().toLocaleLowerCase('es');let count=0;document.querySelectorAll('.rs-preview-catalog .catalog-grid .rs-family-card').forEach(card=>{const visible=card.textContent.toLocaleLowerCase('es').includes(term);card.hidden=!visible;if(visible)count++});const label=document.getElementById('rs-preview-count');if(label)label.textContent=count+' productos disponibles';}
});
document.addEventListener('change',e=>{if(e.target.id==='rs-support-image'&&e.target.files?.[0]){void rsSupportUpload(e.target.files[0]).catch(err=>toast(err.message));e.target.value=''}});
function rsContextHelp(){const guides={inicio:['Cómo comprar','Abre el catálogo, selecciona tu juego, elige una oferta y un método de pago. Completa los datos del jugador y registra el pedido. Si ya transferiste, no repitas el pago.'],recargas:['Cómo elegir una recarga','Selecciona el juego y la región correcta. Comprueba el ID del jugador, el paquete y el precio antes de pagar.'],detalle:['Antes de pagar','Copia tu ID desde el perfil del juego y verifica la región. Si ya enviaste el dinero, consulta el pedido y no transfieras otra vez.'],gift:['Tarjetas y códigos','Selecciona la región compatible con tu cuenta. Después de completar la compra, consulta el código en Mis pedidos o Códigos.'],pedidos:['¿Ya pagaste?','Abre el pedido y revisa su estado. Si aún no registraste el pago, abre el pedido e indica la operación solicitada. No crees otro pedido si ya tienes uno pendiente.'],perfil:['Tu cuenta','Consulta tus compras y avisos. Si necesitas ayuda con un pago, conserva el identificador del pedido.'],login:['Acceso a tu cuenta','Inicia sesión con tu cuenta habitual para recuperar tus pedidos. No compartas contraseñas ni códigos de acceso.'],revendedores:['Cómo empezar','Consulta los planes, deposita saldo y espera la confirmación antes de comprar. Revisa tus movimientos para evitar depósitos duplicados.']};const g=guides[s.page];if(!g)return;const el=document.createElement('details');el.className='card panel';el.style.cssText='margin:12px 0;grid-column:1/-1;min-width:0';const title=document.createElement('summary');title.style.cssText='cursor:pointer;font-weight:700';title.textContent='ⓘ '+g[0];const p=document.createElement('p');p.className='helper';p.textContent=g[1];el.append(title,p);main.append(el);}
function rsPaymentReferenceHelp(){return '<details class="card panel" style="margin:8px 0"><summary style="cursor:pointer;font-weight:700">¿Dónde encuentro el número de transacción?</summary><p class="helper">Abre el comprobante de la transferencia ya realizada o el mensaje de confirmación. Busca el identificador de esa operación (puede aparecer como referencia, número de transacción o confirmación). Copia el valor completo, no el número de teléfono, tarjeta ni PIN.</p><div style="border:1px solid #426ca0;border-radius:10px;padding:12px;margin:8px 0"><small>Ejemplo ilustrativo · no es una captura real</small><p>Importe: 14 000 CUP</p><div style="border:2px solid #4295ff;border-radius:7px;padding:8px"><strong>Número de transacción: EJEMPLO123456</strong><br><small>↑ Copia el identificador real de tu comprobante</small></div></div><p class="helper">Para MiTransfer basta con el número de transacción. No necesitas subir una captura. Si ya pagaste, no vuelvas a transferir.</p></details>';}
function render(scroll=false){if(s.user?.id&&navigator.onLine)void rsSyncOfflinePayments();if(s.page==='admin'){location.href='/REFILLSHOP/admin/roles.html';return}queueMicrotask(()=>window.RSWorkAlerts?.paint());window.rsTrackVisit?.(s.page);rsRankStyleV76();document.body.dataset.rsPage=s.page;document.body.classList.toggle('rs-auth-screen',s.page==='login'&&!s.user);rsApplyPerformancePreference();headerNav();
if(s.page==='reseller-preview')main.innerHTML=resellerPreviewPage();
else if(s.page==='detalle')main.innerHTML=detail();
else if(s.page==='inicio')main.innerHTML=home();
else if(s.page==='recargas')main.innerHTML=catalog(false);
else if(s.page==='gift')main.innerHTML=catalog(true);
else if(s.page==='pedidos')main.innerHTML=orders();
else if(s.page==='perfil')main.innerHTML=profile();
else if(s.page==='login')main.innerHTML=authPage();
else if(s.page==='revendedores')main.innerHTML=resellerPage();
else if(s.page==='admin')main.innerHTML=s.role==='admin'?`<div class="catalog-top"><div class="eyebrow">ADMINISTRACIÓN / REFILLS SHOP</div><h1 class="page-title">Centro de control</h1><p class="page-lead">Tu catálogo, precios, clientes, pedidos y conexión real con Central One se administran desde el panel seguro conectado a Supabase.</p><section class="card panel" style="max-width:640px;margin:20px auto;padding:24px"><div style="display:grid;gap:12px"><a class="btn primary full" href="/REFILLSHOP/admin/">${I('shield','tiny')} Abrir administración real</a><a class="btn secondary full" href="/REFILLSHOP/admin/#centralone">${I('settings','tiny')} Central One y conexiones</a><a class="btn secondary full" href="/REFILLSHOP/admin/#games">${I('game','tiny')} Crear juegos y ofertas</a><button class="btn ghost full" data-action="nav" data-page="inicio">Volver a la tienda</button></div></section></div>`:`<div class="catalog-top"><h1 class="page-title">Acceso restringido</h1><p class="page-lead">Esta área requiere una sesión administrativa válida.</p><button class="btn primary" data-action="nav" data-page="login">Iniciar sesión</button></div>`;
modal();if(scroll)window.scrollTo({top:0,behavior:'instant'})}
function navigate(page){
 if((!s.user&&!['inicio','recargas','gift','detalle','pedidos','login'].includes(page))||(s.guestMode&&!['inicio','recargas','gift','detalle','pedidos'].includes(page))){window.rsTrackStep?.('account');s.afterAuthPage=page;s.authMode='login';s.page='login';s.modal=null;render(true);toast('Inicia sesión para continuar.');return}
 if(page==='admin'&&s.role!=='admin'){s.page='inicio';render(true);toast('Esta sección requiere permisos de administrador.');return}
 s.modal=null;if(page!=='detalle')s.search='';s.filter='todos';s.showFavs=false;s.page=page;render(true);history.replaceState(null,'','#'+page);if(page==='inicio')void loadRecentTopups(true);if(page==='pedidos'){void loadCustomerOrders();void rsLoadMyReviews()}if(page==='perfil'){void loadMyRewards();void loadCustomerOrders();}
 if(page==='revendedores'&&!s.resellerPortal)void loadResellerPortal(false,true);
}
function openDetail(id){let g=itemBy(id);if(!g)return;const regions=gameRegionOptions(g);if((g.category==='juegos'||g.category==='gift')&&regions.length){s.regionPickGame=id;s.modal='region-picker';modal();return}openRegionGame(id,regions[0]?.region||'')}
function toast(t){const root=document.getElementById('toast-root');root.innerHTML=`<div class="toast">${esc(t)}</div>`;clearTimeout(toast.timer);toast.timer=setTimeout(()=>root.innerHTML='',2800)}
function changePayment(p){
 if(!PAYMENT_METHODS[p]||s.page!=='detalle'||s.modal!=='payment-methods')return;
 if(s.checkoutSession&&s.modal==='checkout'){toast('Este pedido ya tiene un método confirmado. Cierra el pago para crear otro.');return}
 if(resellerHasPlan()&&p!=='balance')return;
 if(p==='sm'&&!rsRecipientConfig().smReceiver){toast('Saldo móvil no está habilitado.');return}
 if(p==='cup'&&(!rsRecipientConfig().cupCard||!rsRecipientConfig().cupConfirmPhone)){toast('Transfermóvil no está habilitado.');return}
 if(p==='balance'&&!resellerHasPlan()){toast('Activa uno de los planes de revendedor para pagar con tu saldo de Refills Shop.');return}
 if(p==='balance'&&s.detailId){const selectedOffer=itemBy(s.detailId)?.offers?.[s.selected];if(selectedOffer&&!currentPrice(selectedOffer,'balance')){toast('Esta oferta aún no tiene un precio válido para pagar con saldo.');return}}
 if(p==='usdt'&&(!s.paymentConfig.usdtEnabled||!s.paymentConfig.usdtAddress)){toast('USDT wallet propia todavía no está habilitada por administración.');return}
 if(p==='mitransfer'&&!rsRecipientConfig().mitransferPhone){toast('MiTransfer no tiene teléfono receptor configurado.');return}
 s.payment=p;
 const returnModal=s.paymentReturnModal||null;
 s.paymentReturnModal=null;
 s.modal=returnModal;
 if(s.modal)modal();else{const y=window.scrollY;render();window.scrollTo(0,y)}
}
function refreshCatalog(){const isGift=s.page==='gift',container=document.getElementById('catalog-results');if(!container)return;const doc=new DOMParser().parseFromString(catalog(isGift),'text/html');const newContainer=doc.getElementById('catalog-results');if(newContainer)container.innerHTML=newContainer.innerHTML;const title=document.querySelector('.section-head h2');const match=(newContainer?.querySelectorAll('.product')||[]).length;if(title&&s.page!=='detalle')title.textContent=match+' productos disponibles'}
document.addEventListener('submit',e=>{if(e.target?.id==='auth-form'){e.preventDefault();void handleAuthSubmit(e.target)}});
document.addEventListener('change',e=>{
 if(e.target?.id==='remember-session'){s.rememberSession=!!e.target.checked;try{localStorage.setItem('refills_shop_remember_session',String(s.rememberSession))}catch{}}
 if(e.target?.id==='auth-country'){s.authCountry=e.target.value;save('authCountry',s.authCountry)}
 if(e.target?.id==='reseller-currency')s.resellerCurrency=e.target.value;
 if(e.target?.id==='rs-saved-player'&&e.target.value){const game=itemBy(s.detailId),offer=game?.offers?.[s.selected],row=savedPlayerAccounts().find(x=>x.gameId===game?.id&&x.region===String(s.regionChoice||'Global')&&x.player===e.target.value);if(row&&offer){s.player=row.player;s.playerCheck=null;rsPlayerVerifyGeneration++;render();queuePlayerVerification();}}
 if(e.target?.id==='wallet-currency'){
  s.resellerDepositCurrency=e.target.value;
  const i=s.resellerPortal?.paymentInstructions||{},c=e.target.value;
  const message=c==='USDT'?`USDT · ${i.USDT?.network||'BEP-20'} · ${i.USDT?.address||'Dirección no configurada'}`:c==='CUP'?`Transfermóvil · ${i.CUP?.destination||'Datos no configurados'}`:`Saldo móvil ETECSA · ${i.SM?.destination||'Datos no configurados'}`;
  const target=document.querySelector('#modal-root .payment-instructions p');if(target)target.textContent=message;
 }
});
document.addEventListener('input',e=>{if(e.target?.id==='wallet-amount'){const el=document.getElementById('wallet-deposit-preview');const est=document.getElementById('wallet-usdt-estimate');const copy=document.querySelector('[data-action="wallet-copy-amount"]');const curr=s.resellerDepositCurrency||'USDT';const v=Number(e.target.value);const sm=Number(s.resellerPortal?.rates?.buySmPerUsdt||0)*1.03,cup=Number(s.resellerPortal?.rates?.cupPerSm||0);const usdt=curr==='USDT'?v:curr==='SM'?v/sm:v/(sm*cup);if(el)el.innerHTML=(Number.isFinite(v)&&v>0?v.toLocaleString('es-ES',{minimumFractionDigits:curr==='USDT'?2:0,maximumFractionDigits:curr==='USDT'?2:0}):'0.00')+' <small>'+curr+'</small>';if(copy)copy.disabled=!(Number.isFinite(v)&&v>0);if(est)est.textContent='Recibirás aproximadamente '+(Number.isFinite(usdt)&&usdt>0?(Math.floor((usdt+1e-10)*100)/100).toFixed(2):'0.00')+' USDT';}
if(e.target.id==='catalog-search'){s.search=e.target.value;refreshCatalog()}if(e.target.id==='player-input'){s.player=e.target.value;s.playerCheck=null;queuePlayerVerification()}if(e.target.matches('.rs-target-field')){const offer=itemBy(s.detailId)?.offers?.[s.selected];if(offer){s.playerTargets[offer.id]||={};s.playerTargets[offer.id][e.target.dataset.targetKey]=e.target.value;s.playerCheck=null;queuePlayerVerification()}}});
document.addEventListener('change',e=>{
 if(e.target.id==='rs-register-avatar'&&e.target.files?.[0]){
  const file=e.target.files[0];if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>1572864){e.target.value='';toast('La foto debe ser JPG, PNG o WebP y pesar menos de 1,5 MB.');return}
  if(s.pendingAvatarPreview)URL.revokeObjectURL(s.pendingAvatarPreview);
  s.pendingAvatarFile=file;s.pendingAvatarPreview=URL.createObjectURL(file);
  const preview=document.getElementById('rs-register-avatar-preview');if(preview)preview.innerHTML='<img src="'+esc(s.pendingAvatarPreview)+'" alt="Vista previa de la foto">';
  const title=document.querySelector('.rs-register-photo strong');if(title)title.textContent='Cambiar foto';return;
 }
 if(e.target.id==='rs-avatar-file'&&e.target.files?.[0]){
  const file=e.target.files[0],uid=s.user?.id;
  if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>1572864){toast('Elige una foto JPG, PNG o WebP de menos de 1,5 MB.');return}
  void (async()=>{try{
   const avatarUrl=await uploadProfileAvatar(file);
   if(s.user?.id===uid){s.profile={...s.profile,avatarUrl};render();void loadRecentTopups(true)}
   toast('Foto actualizada. Se mostrará en el ranking si entras en el Top 3.');
  }catch(error){toast(error.message||'No se pudo subir la foto.')}})();return;
 }
 if(e.target.id==='sort-catalog'){s.sort=e.target.value;refreshCatalog()}
});
document.addEventListener('keydown',e=>{if(e.target?.id==='rs-support-message'&&e.key==='Enter'&&!e.shiftKey){e.preventDefault();document.querySelector('.rs-support-modal [data-action="support-send"]')?.click();return}if(e.key==='Escape'&&s.modal){s.modal=null;modal()}if((e.key==='Enter'||e.key===' ')&&e.target.classList.contains('brand')){e.preventDefault();navigate('inicio')}if((e.key==='Enter'||e.key===' ')&&e.target.classList.contains('product-clickable')){e.preventDefault();e.target.click()}});
document.addEventListener('click',e=>{rsUnlockNoticeSound();let b=e.target.closest('[data-action]');if(!b)return;const action=b.dataset.action;if(action==='backdrop'&&e.target!==b)return;e.preventDefault();switch(action){
case 'auth-mode':s.authMode=b.dataset.mode==='register'?'register':'login';s.authError='';render();break;
case 'auth-toggle-password':{const input=document.getElementById('auth-password');if(!input)break;const visible=input.type==='text';input.type=visible?'password':'text';b.textContent=visible?'Mostrar':'Ocultar';b.setAttribute('aria-label',visible?'Mostrar contraseña':'Ocultar contraseña');b.setAttribute('aria-pressed',String(!visible));input.focus();break;}
case 'auth-logout':void signOutRefills();break;
case 'open-tickets':void rsOpenSupportChat();break;
case 'support-refresh':void rsRefreshSupport(true);break;
case 'support-send':{const input=document.getElementById('rs-support-message'),body=String(input?.value||'').trim();if(!body){input?.focus();break}b.disabled=true;void edgeRequest('rs32-support','/send',{method:'POST',auth:true,body:{body}}).then(()=>{if(input)input.value='';return rsRefreshSupport(true)}).catch(e=>toast(e.message)).finally(()=>b.disabled=false);break}
case 'support-voice':void rsToggleVoice().catch(e=>toast(e.message||'No se pudo grabar'));break;
case 'open-promos':case 'open-rewards':case 'claim-referral':case 'create-ticket':void rsEngage(action,b);break;
case 'profile-tab':{const tab=b.dataset.value;if(['activity','benefits','settings'].includes(tab)){s.profileTab=tab;render();if(tab==='benefits')void loadMyRewards()}break;}
case 'refresh-rewards':void loadMyRewards();break;
case 'copy-reward':void copyPaymentValue(b.dataset.code,b);break;
case 'rs-pro-tab':if(['summary','plans','activity'].includes(b.dataset.value)){s.rsProTab=b.dataset.value;render()}break;
case 'reseller-refresh':void loadResellerPortal(false,true);break;
case 'reseller-subscribe':void activateResellerPlan(b.dataset.tier);break;
case 'reseller-preview':void openResellerPlanPreview(b.dataset.tier);break;
case 'preview-game':if(s.page==='reseller-preview'){s.previewGame=b.dataset.value;s.previewRegion='';s.previewOfferId='';s.previewOfferGroup='';s.modal='preview-region-picker';modal()}break;
case 'preview-region':if(s.page==='reseller-preview'){s.previewRegion=b.dataset.value;s.previewOfferId='';s.previewOfferGroup='';s.modal=null;render(true)}break;
case 'preview-open-regions':if(s.page==='reseller-preview'&&s.previewGame){s.modal='preview-region-picker';modal()}break;
case 'preview-offer-group':if(s.page==='reseller-preview'){s.previewOfferGroup=b.dataset.value;s.previewOfferId='';render()}break;
case 'preview-offer':if(s.page==='reseller-preview'){s.previewOfferId=b.dataset.id;render()}break;
case 'preview-back':if(s.previewRegion){s.previewRegion='';render(true);s.modal='preview-region-picker';modal()}else if(s.previewGame){s.previewGame='';render(true)}else navigate('revendedores');break;
case 'reseller-deposit-submit':void submitResellerDeposit();break;

case 'nav':navigate(b.dataset.page);break;case 'modal-nav':navigate(b.dataset.page);break;
case 'home-wallet-deposit':if(!s.resellerPortal){void loadResellerPortal(true,false).then(portal=>{if(portal)openDepositCheckout()}).catch(error=>toast(error.message||'No se pudo preparar el depósito.'));}else openDepositCheckout();break;
case 'paste-player':{const input=document.getElementById('player-input');if(!input)break;void navigator.clipboard?.readText().then(value=>{if(value){input.value=value.trim();input.dispatchEvent(new Event('input',{bubbles:true}));toast('ID pegado.')}}).catch(()=>toast('Mantén pulsado el campo y elige Pegar.'));break;}
case 'use-player':{const input=document.getElementById('player-input');if(input){input.value=b.dataset.player||'';input.dispatchEvent(new Event('input',{bubbles:true}));toast('Cuenta seleccionada.');}break;}
case 'install-refills':requestRefillsInstallation();break;case 'install-pwa':void rsInstallPwa();break;case 'enable-native-notices':try{window.RefillsAndroid?.enable();}catch{}break;case 'check-install-app':void checkRefillsInstall();break;case 'home-wallet-movements':s.modal='reseller-ledger';modal();break;
case 'wallet-select-currency':{s.resellerDepositMethod=b.dataset.currency;s.resellerDepositCurrency=b.dataset.currency==='SM'?'SM':b.dataset.currency==='USDT'?'USDT':'CUP';s.resellerDepositStage='details';modal();break;}
case 'wallet-change-currency':{s.resellerDepositStage='methods';modal();break;}
case 'wallet-copy-amount':{const val=Number(document.getElementById('wallet-amount')?.value);if(!Number.isFinite(val)||val<=0){toast('Escribe primero el importe.');break;}void copyPaymentValue(String(val),b);break;}
case 'wallet-copy-confirmation':{void copyPaymentValue(s.resellerPortal?.paymentInstructions?.CARD?.confirmPhone||s.resellerPortal?.paymentInstructions?.CUP?.confirmPhone,b);break;}
case 'wallet-copy-recipient':{const data=s.resellerPortal?.paymentInstructions||{};const method=s.resellerDepositMethod||'USDT';const val=method==='USDT'?data.USDT?.address:method==='SM'?data.SM?.destination:method==='CARD'?data.CARD?.destination:data.MITRANSFER?.destination;void copyPaymentValue(val,b);break;}
case 'open-item':openDetail(b.dataset.id);break;
case 'choose-region':openRegionGame(b.dataset.id,b.dataset.region);break;
case 'modal':s.modal=b.dataset.modal;if(s.modal==='wallet'){openDepositCheckout();break}if(s.modal==='alerts'){rsNoticeAccount();rsMarkNoticesRead();void loadPublicChanges(true);}modal();break;
case 'rs-notice-sound':rsNotice.soundEnabled=!rsNotice.soundEnabled;save('notice_sound',rsNotice.soundEnabled);if(rsNotice.soundEnabled){rsUnlockNoticeSound();rsPlayNoticeSound('completed')}modal();break;
case 'rs-notice-system':void rsRequestSystemNotices();break;
case 'rs-notice-refresh':void Promise.allSettled([loadCustomerOrders(),loadPublicChanges(true),rsPollResellerEvents()]).then(()=>{if(s.modal==='alerts')modal();toast('Avisos actualizados')});break;
case 'rs-notice-smooth':rsNotice.smoothMode=!rsNotice.smoothMode;save('smooth_mode',rsNotice.smoothMode);rsApplyPerformancePreference();modal();break;
case 'rs-notice-open':s.modal=null;navigate(b.dataset.page==='revendedores'?'revendedores':'pedidos');break;
case 'rs-test-fps':rsMeasureFPS();break;
case 'restart-expired-order':{const current=activePaymentClock();if(!current?.closed&&paymentRemaining(current)!==0)break;s.checkoutSession=null;s.usdtPayment=null;s.checkoutProof='';s.checkoutSource='';s.modal=null;modal();void loadCustomerOrders();toast('Puedes iniciar otra compra. Si pagaste la anterior, contacta soporte.');break;}
case 'close':case 'backdrop':s.modal=null;modal();break;
case 'fav':{let idx=s.favorites.indexOf(b.dataset.id);if(idx>=0)s.favorites.splice(idx,1);else s.favorites.push(b.dataset.id);save('favs',s.favorites);if(s.page==='perfil'||s.showFavs)render();else{b.classList.toggle('active');b.title=idx>=0?'Añadir a favoritos':'Eliminar de favoritos'}toast(idx>=0?'Eliminado de favoritos':'Guardado en favoritos');break;}
case 'only-favs':s.showFavs=!s.showFavs;render();break;
case 'filter':s.filter=b.dataset.value;render();break;
case 'reset-filters':s.filter='todos';s.search='';s.showFavs=false;render();break;
case 'set-payment':changePayment(b.dataset.value);break;
case 'open-payment-methods':if(s.page!=='detalle'||s.modal)break;s.paymentReturnModal=null;s.modal='payment-methods';modal();break;
case 'rs-dls-retry':rsDlsError=false;rsDlsOffers=null;render();break;
case 'rs-dls-select':if(rsDlsOffers?.some(o=>o.id===b.dataset.id)){rsDlsSelected=b.dataset.id;render();}break;
case 'rs-dls-payments':s.modal='rs-dls-payments';modal();break;
case 'rs-dls-payment':if(rsDlsMethods.includes(b.dataset.value)){rsDlsPayment=b.dataset.value;s.modal=null;modal();render();}break;
case 'rs-dls-request':s.modal='rs-dls-contact';modal();break;
case 'rs-dls-contact-submit':{const phone=(document.getElementById('rs-dls-contact-phone')?.value||'').trim().replace(/[\s()-]/g,'');if(!/^\+?[0-9]{8,15}$/.test(phone)){toast('Escribe un número de teléfono válido.');break;}s.dlsContactPhone=phone;s.modal='rs-dls-summary';modal();break;}
case 'rs-dls-confirm-summary':void rsDlsSend(b);break;
case 'rs-dls-open':void rsDlsOpenPayment(b.dataset.id);break;
case 'rs-dls-details':s.dlsPromptId=b.dataset.id;s.modal='rs-dls-details';modal();break;
case 'rs-dls-copy':void navigator.clipboard.writeText(b.dataset.value||'').then(()=>toast('Copiado.'),()=>toast('No se pudo copiar.'));break;
case 'rs-dls-paid-confirm':s.dlsPaymentInput=String(document.getElementById('rs-dls-payment-source')?.value||s.dlsPayData?.sourcePhone||'').trim();s.modal='rs-dls-confirm-paid';modal();break;
case 'rs-dls-source':void rsDlsSavePaymentSource(b);break;
case 'rs-dls-replace':s.dlsPromptId=b.dataset.id;s.modal='rs-dls-replace';modal();break;
case 'rs-dls-replace-save':{const link=String(document.getElementById('rs-dls-replacement')?.value||'').trim();if(!rsDlsLinkFormat(link)){toast('Enlace de Google Play inválido.');break;}b.disabled=true;void edgeRequest('rs10-api','/dls/link',{method:'POST',body:{id:s.dlsPromptId,googleLink:link}}).then(async()=>{await loadCustomerOrders();s.modal=null;modal();navigate('pedidos');toast('Enlace actualizado. Espera la nueva revisión del administrador.');}).catch(e=>{toast(e.message||'No se pudo cambiar el enlace.');b.disabled=false;});break;}
case 'rs-dls-continue':if(s.dlsOwner===s.user?.id&&(s.dlsRequests||[]).some(x=>x.id===s.dlsPromptId&&x.status==='accepted')){void rsDlsOpenPayment(s.dlsPromptId);}break;
case 'choose-payment':changePayment(b.dataset.value);break;
case 'offer-group':{const id=b.dataset.value,g=itemBy(s.detailId);if(!OFFER_TABS.some(t=>t[0]===id)||!g)break;const choice=sortedOffersForDisplay(g,id)[0];const first=choice?choice.index:-1;if(first<0){toast('Esta región no tiene productos de esa categoría.');break}s.offerGroup=id;s.selected=first;s.playerCheck=null;const pos=window.scrollY;render();window.scrollTo(0,pos);break;}
case 'select-offer':{let pos=window.scrollY;s.selected=Number(b.dataset.index);s.playerCheck=null;rsPlayerVerifyGeneration++;render();window.scrollTo(0,pos);queuePlayerVerification();break;}
case 'verify-player':{rsPlayerVerifyGeneration++;if(rsPlayerVerifyDebounce){clearTimeout(rsPlayerVerifyDebounce);rsPlayerVerifyDebounce=null}void verifyPlayerIdentity();break;}
case 'save-player':{const g=itemBy(s.detailId),o=g?.offers?.[s.selected],check=s.playerCheck;if(!s.user||!g||!o||check?.status!=='valid'||check.offerId!==o.id||check.player!==s.player){toast('Verifica la cuenta antes de guardarla.');break}const row={gameId:g.id,region:String(s.regionChoice||'Global'),player:s.player,name:check.name||''},rows=savedPlayerAccounts().filter(x=>!(x.gameId===row.gameId&&x.region===row.region&&x.player===row.player));save('players_'+s.user.id,[row,...rows].slice(0,20));render();toast('ID guardado en este dispositivo.');break;}
case 'remove-player':{const selected=String(document.getElementById('rs-saved-player')?.value||'');if(!selected){toast('Elige primero el ID que quieres quitar.');break;}const rows=savedPlayerAccounts().filter(x=>!(x.gameId===s.detailId&&x.region===String(s.regionChoice||'Global')&&x.player===selected));save('players_'+s.user.id,rows);render();toast('ID eliminado de este dispositivo.');break;}
case 'start-payment':void startPaymentReservation(b);break;
case 'checkout':{if(itemBy(s.detailId)?.manualDls){if(!s.user){window.rsTrackStep?.('account');s.afterAuthPage='detalle';s.page='login';render(true);toast('Inicia sesión para solicitar DLS.');return;}const link=String(document.getElementById('rs-dls-google-link')?.value||s.dlsGoogleLink||'').trim();if(!rsDlsLinkFormat(link)){toast('Pega el enlace de compra de un amigo de Google Play.');return;}s.dlsGoogleLink=link;s.modal='rs-dls-contact';modal();return;}if(s.salesEnabled!==true){toast('Tienda cerrada temporalmente. No realices pagos.');return}const o=itemBy(s.detailId)?.offers?.[s.selected];if(s.payment==='cash_usd'&&!cashUsdEligible(o)){toast('Elige una oferta de al menos 10 USD.');return}let v=(document.getElementById('player-input')?.value||s.player||'').trim();s.player=v;if(o?.kind!=='pin'&&v.length<3){toast('Primero escribe el ID o destinatario.');document.getElementById('player-input')?.focus();return}try{playerTargetData(o,true)}catch(err){toast(err.message);return}if(o?.kind!=='pin'&&!isRobloxUsernameGame(itemBy(s.detailId))&&!(['valid','unverified'].includes(s.playerCheck?.status)&&s.playerCheck.offerId===o.id&&s.playerCheck.player===v)){toast('Espera la consulta del ID o corrige los datos antes de continuar.');return}window.rsTrackStep?.('payment');s.checkoutSession=null;s.modal='purchase-confirm';modal();break;}
case 'qty-minus':s.qty=Math.max(1,s.qty-1);modal();break;case 'qty-plus':s.qty=Math.min(20,s.qty+1);modal();break;


case 'save-profile':{const name=(document.getElementById('profile-name')?.value||'').trim();if(!name){toast('Escribe un nombre');return}s.nickname=name.slice(0,32);save('nickname',s.nickname);render();toast('Nombre guardado');break;}
case 'order-details':s.selectedOrder=b.dataset.ref;s.modal='order';modal();void loadCustomerOrders();break;
case 'review-order':{const o=s.orders.find(x=>x.id===b.dataset.id);if(!o||o.status!=='completed'||o.paymentStatus!=='paid'){toast('Solo puedes reseñar una compra entregada y pagada.');break}s.reviewOrderId=o.id;s.modal='review-order';modal();break;}
case 'dismiss-first-review':save('first_review_dismissed_'+String(s.user?.id||''),true);render();break;
case 'submit-review':{const id=s.reviewOrderId,rating=Number(document.getElementById('rs-review-rating')?.value),comment=String(document.getElementById('rs-review-comment')?.value||'').trim();if(comment.length<10||comment.length>400){toast('Escribe al menos 10 caracteres.');break}b.disabled=true;void (async()=>{try{await edgeRequest('rs23-reviews','/submit',{method:'POST',auth:true,body:{orderId:id,rating,comment}});const photo=document.getElementById('rs-review-photo')?.files?.[0];if(photo){if(photo.size>3145728)toast('Reseña guardada sin foto: supera 3 MB.');else try{const session=await validAuthSession(),response=await rsTimedFetch(RS_SUPABASE_URL+'/functions/v1/rs23-reviews/photo?orderId='+encodeURIComponent(id),{method:'POST',headers:{apikey:RS_SUPABASE_KEY,Authorization:'Bearer '+session.access_token,'Content-Type':photo.type},body:photo},60000);if(!response.ok)throw Error()}catch{toast('Reseña guardada, pero no se adjuntó la foto.')}}s.modal=null;modal();await rsLoadMyReviews();toast('Reseña recibida. Aparecerá tras revisión.')}catch(err){toast(err.message||'No se pudo guardar la reseña.')}finally{b.disabled=false}})();break;}
case 'orders-filter':s.orderFilter=b.dataset.filter||'all';render();break;
case 'copy-order-summary':{const item=s.orders.find(x=>x.ref===b.dataset.ref);if(item){void navigator.clipboard.writeText(orderSummaryText(item)).then(()=>toast('Resumen copiado'),()=>toast('No se pudo copiar.'));}break;}
case 'save-receipt':void rsSaveReceipt(b.dataset.ref);break;
case 'repeat-order':{const ref=b.dataset.ref;b.disabled=true;void loadLiveCatalog(true).then(fresh=>{if(fresh)rsRepeatOrder(ref);else toast('No se pudo consultar el precio actual. Inténtalo luego.')}).catch(()=>toast('No se pudo consultar el precio actual. Inténtalo luego.')).finally(()=>{b.disabled=false});break;}
case 'refresh-orders':void loadCustomerOrders().then(()=>{if(s.modal==='rs-dls-details')modal();});break;
case 'delete-order':s.orders=s.orders.filter(o=>o.ref!==b.dataset.ref);save('orders',s.orders);s.modal=null;render();toast('Pedido eliminado');break;
}});

function fmtMoney(v){return Number(v||0).toLocaleString('es-ES',{maximumFractionDigits:2})}
function adminSave(k,v){save(k,v)}
function authPage(){
 const registering=s.authMode==='register';
 const countryOptions=RS_COUNTRIES.map(([value,label])=>`<option value="${esc(value)}" ${value===s.authCountry?'selected':''}>${esc(label)}</option>`).join('');
 return `<div class="auth-page-v7 rs-auth-new"><section class="auth-card-v7">
  <div class="auth-brand-v7"><div class="brandmark"><img src="${document.querySelector('.brandmark img')?.src||''}" alt=""></div><span><strong>REFILLS SHOP</strong><small>RECARGAS Y PRODUCTOS DIGITALES</small></span></div>
  <div class="eyebrow">TU CUENTA</div>
  <h1>${registering?'Crea tu cuenta en un minuto':'Entra a tu cuenta'}</h1>
  <p class="auth-lead-v7">${registering?'Guarda tus pedidos y sigue cada recarga desde aquí.':'Consulta tus pedidos y continúa donde lo dejaste.'}</p>
  <p class="auth-lead-v7">Acceso reservado para administración y revendedores. Los clientes compran como invitados, sin crear una cuenta.</p>
  <form id="auth-form" class="auth-form-v7" autocomplete="on">
   ${registering?`<label class="rs-register-photo" for="rs-register-avatar"><span id="rs-register-avatar-preview">${s.pendingAvatarPreview?`<img src="${esc(s.pendingAvatarPreview)}" alt="Vista previa de la foto">`:I('camera')}</span><strong>${s.pendingAvatarPreview?'Cambiar foto':'Añadir foto de perfil'}</strong><small>Opcional · JPG, PNG o WebP · hasta 1,5 MB</small><input id="rs-register-avatar" type="file" accept="image/jpeg,image/png,image/webp" hidden></label>`:''}
   ${registering?`<div class="field-wrap"><label for="auth-fullname">Tu nombre</label><input id="auth-fullname" name="fullName" type="text" autocomplete="name" minlength="2" maxlength="90" placeholder="Nombre y apellidos" required></div>`:''}
   <div class="field-wrap"><label for="auth-phone">Número de teléfono</label><div class="phone-grid-v7"><select id="auth-country" name="countryCode" aria-label="Prefijo del país" required>${countryOptions}</select><input id="auth-phone" name="phone" type="tel" inputmode="tel" autocomplete="tel-national" placeholder="Tu número" minlength="5" maxlength="18" required></div><small class="helper">Elige el prefijo de tu país. Usaremos este número para identificar tu cuenta.</small></div>
   <div class="field-wrap"><label for="auth-password">Contraseña</label><div class="rs-auth-password"><input id="auth-password" name="password" type="password" autocomplete="${registering?'new-password':'current-password'}" minlength="${registering?'10':'1'}" maxlength="72" placeholder="${registering?'Crea una contraseña':'Tu contraseña'}" required><button type="button" data-action="auth-toggle-password" aria-label="Mostrar contraseña" aria-pressed="false">Mostrar</button></div>${registering?'<small class="helper">Mínimo 10 caracteres, con letras y números.</small>':''}</div>
   ${!registering?`<label class="remember-row-v7" for="remember-session"><input id="remember-session" name="rememberSession" type="checkbox" ${s.rememberSession?'checked':''}><span>Recordar sesión en este dispositivo</span></label>`:''}
   ${registering?`<input class="auth-honeypot-v7" name="website" tabindex="-1" autocomplete="off" aria-hidden="true">`:''}
   ${s.authError?`<div class="auth-error-v7" role="alert">${esc(s.authError)}</div>`:''}
   <button class="btn primary auth-submit-v7" type="submit" ${s.authBusy?'disabled':''}>${s.authBusy?'Conectando…':registering?'Crear cuenta':'Entrar a mi cuenta'}</button>
  </form>
  <div class="rs-auth-switch" style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:12px"><button type="button" class="btn secondary full" data-action="auth-mode" data-mode="login">Iniciar sesión</button><button type="button" class="btn secondary full" data-action="auth-mode" data-mode="register">Crear cuenta</button></div>
  <button type="button" class="btn ghost full rs-auth-explore" data-action="nav" data-page="inicio">Explorar la tienda sin entrar</button>
 </section></div>`;
}


function resellerPreviewPage(){
 const tier=s.resellerPreviewTier||'free',name=tier==='level2'?'Level 2':tier==='level3'?'Level 3':'Gratis',data=s.resellerPreview;
 const groups=new Map();for(const item of data?.offers||[]){const game=String(item.game||'Otros juegos'),region=String(item.region||'Global');if(!groups.has(game))groups.set(game,new Map());const g=groups.get(game);if(!g.has(region))g.set(region,[]);g.get(region).push(item);}
 const game=s.previewGame||'',region=s.previewRegion||'',regions=groups.get(game),offers=regions?.get(region)||[];
 const gameIcon=()=>{const g=ITEMS.find(x=>x.name===game||gameFamilyName(x)===game);return g?'<span class="offer-game-icon"><img src="'+esc(photo(g))+'" alt=""></span>':''};
 const tile=n=>{const g=ITEMS.find(x=>x.name===n||gameFamilyName(x)===n);return familyCatalogCard(n,g,'preview-game',n)};
 const regionRows=()=>'<div class="rs-region-list">'+[...(regions||new Map())].sort((a,b)=>a[0].localeCompare(b[0],'es')).map(([n,list])=>'<button type="button" class="rs-region-row" data-action="preview-region" data-value="'+esc(n)+'"><span><strong>'+esc(regionDisplayName(n))+'</strong><small>'+list.length+' ofertas</small></span><span>'+I('arrow','tiny')+'</span></button>').join('')+'</div>';
 const offerRows=()=>{const categories=OFFER_TABS.map(([id,title])=>[id,title,offers.filter(o=>offerGroup({title:o.name})===id).length]);const active=categories.some(([id,,count])=>id===s.previewOfferGroup&&count)?s.previewOfferGroup:(categories.find(([, ,count])=>count)?.[0]||'recargas');const visible=offers.filter(o=>offerGroup({title:o.name})===active).sort((a,b)=>Number(a.usdt)-Number(b.usdt));return '<section class="card panel"><h2><span class="stage">2</span>Elige tu oferta</h2><div class="payment-selector"><div><strong>Método de pago</strong><small>Precios del plan '+esc(name)+'</small></div><div class="pay-current"><span class="pay-current-icon">'+paymentVisual('balance')+'</span><span class="pay-current-copy"><small>MÉTODO DE PAGO</small><strong>Wallet propia USDT</strong><span>Precios en USDT</span></span></div></div><div class="rs-offer-tabs" role="group" aria-label="Categorías de ofertas">'+categories.map(([id,title,count])=>'<button type="button" class="rs-offer-tab '+(id===active?'active':'')+'" data-action="preview-offer-group" data-value="'+id+'" aria-pressed="'+(id===active)+'">'+title+'<span>'+count+'</span></button>').join('')+'</div><div class="offers-grid">'+visible.map((o,i)=>'<button type="button" class="offer-row '+((s.previewOfferId||visible[0]?.id||visible[0]?.name)===(o.id||o.name)?'active':'')+'" data-action="preview-offer" data-id="'+esc(o.id||o.name)+'" aria-pressed="'+((s.previewOfferId||visible[0]?.id||visible[0]?.name)===(o.id||o.name))+'">'+gameIcon()+'<span class="offer-info"><strong>'+esc(o.name)+'</strong><small>'+esc(regionDisplayName(region))+'</small><small class="offer-game-name">'+esc(game)+'</small></span><span class="offer-payment"><small>'+I(PAYMENT_METHODS.balance.icon,'tiny')+' Wallet propia USDT</small><strong>'+Number(o.usdt||0).toFixed(2)+' USDT</strong></span></button>').join('')+'</div></section>'};
 return '<div class="catalog-top rs-preview-catalog"><div class="eyebrow">REFILLS SHOP / CATÁLOGO</div><h1 class="page-title">'+esc(game||'Recargas')+'</h1><p class="page-lead">Modo revendedor · Vista previa · '+esc(name)+'</p><button class="btn ghost small" data-action="preview-back">'+I('back','tiny')+' '+(region?'Volver a regiones':game?'Volver al catálogo':'Volver a planes')+'</button><p class="rs-preview-note">Solo consulta · Wallet propia USDT · Compras desactivadas</p>'+(data===null?'<p class="helper">Cargando catálogo…</p>':data?.error?'<p class="helper">'+esc(data.error)+'</p>':region?offerRows():game?'<button class="rs-region-row rs-preview-region-trigger" type="button" data-action="preview-open-regions"><span><strong>Elegir región</strong><small>Consulta las ofertas de '+esc(game)+'</small></span><span>'+I('arrow','tiny')+'</span></button>':'<div class="catalog-toolbar"><label class="searchbox">'+I('search')+'<input id="rs-preview-search" type="search" value="'+esc(s.previewSearch||'')+'" placeholder="Buscar juego o tarjeta..."></label></div><div class="section-head"><h2 id="rs-preview-count">'+groups.size+' productos disponibles</h2></div><div class="catalog-grid">'+[...groups].sort((a,b)=>a[0].localeCompare(b[0],'es')).filter(([n])=>n.toLowerCase().includes((s.previewSearch||'').toLowerCase())).map(([n])=>tile(n)).join('')+'</div>')+'</div>';
}
async function openResellerPlanPreview(tier){
 if(!['free','level2','level3'].includes(tier))return;
 s.resellerPreviewTier=tier;s.resellerPreview=null;s.previewGame='';s.previewRegion='';s.previewSearch='';navigate('reseller-preview');
 try{const result=await edgeRequest('rs12-reseller','/offers/preview?tier='+encodeURIComponent(tier),{auth:true});if(s.page!=='reseller-preview'||s.resellerPreviewTier!==tier)return;s.resellerPreview=result;render();}
 catch(err){if(s.page!=='reseller-preview')return;s.resellerPreview={offers:[],error:err?.message||'Vista previa no disponible.'};render();}
}
function rsEnsureProStyles(){
 if(document.getElementById('rs-pro-critical-v70'))return;
 const style=document.createElement('style');style.id='rs-pro-critical-v70';style.textContent="/* Refills Pro — redesigned workspace, scoped to the reseller page. */\n.rs-pro-next{width:100%;max-width:1120px;margin:0 auto;padding:22px 0 32px;display:grid;gap:16px;min-width:0}\n.rs-pro-next *{box-sizing:border-box;min-width:0}\n.rs-pro-head{display:flex;align-items:center;justify-content:space-between;gap:12px}\n.rs-pro-head small{font-size:10px;letter-spacing:.14em;font-weight:800;color:#75bfff}\n.rs-pro-head h1{font-size:clamp(24px,3.2vw,34px);margin:5px 0;letter-spacing:-.04em}\n.rs-pro-head p,.rs-pro-panel p{margin:4px 0 0;color:#a1b7ce;font-size:12px}\n.rs-pro-refresh{background:#101e32;border:1px solid #2b4768;border-radius:11px;width:40px;height:40px;display:grid;place-items:center;color:#a9d8ff}\n.rs-pro-wallet{padding:22px;border:1px solid #386494;border-radius:19px;background:radial-gradient(ellipse at 95% 0%,#174e81,transparent 60%),linear-gradient(135deg,#122e50,#08172b);overflow:hidden}\n.rs-pro-wallet-top{display:flex;align-items:center;justify-content:space-between;gap:10px;font-size:10px;letter-spacing:.08em;color:#a4c2e0;font-weight:750}\n.rs-pro-wallet-tag,.rs-pro-status{font-size:10px;letter-spacing:0;background:#173b5b;border:1px solid #3b6889;border-radius:7px;padding:5px 8px;color:#b5e2ff;font-weight:750}\n.rs-pro-amount{margin-top:18px;font-size:clamp(33px,6vw,49px);font-weight:850;letter-spacing:-.04em;line-height:1.1;overflow-wrap:anywhere}\n.rs-pro-amount small{font-size:14px;letter-spacing:0;color:#9ccef7}\n.rs-pro-wallet p{color:#a8c0da;font-size:12px;margin:5px 0 14px}\n.rs-pro-alt{display:grid;grid-template-columns:1fr 1fr;gap:12px;padding:12px 0;border-top:1px solid #365577}\n.rs-pro-alt span{display:flex;justify-content:space-between;align-items:center;gap:5px;font-size:11px;color:#a8bed6}\n.rs-pro-alt b{color:#e2f1ff;font-size:13px}\n.rs-pro-wallet-buttons{display:grid;grid-template-columns:1fr 1fr;gap:9px;margin-top:8px}\n.rs-pro-wallet-buttons .btn{font-size:12px;min-height:43px;padding:8px 6px;border-radius:10px}\n.rs-pro-activation{padding:12px 15px;border:1px solid #375371;background:#10243b;border-radius:12px}\n.rs-pro-activation strong{font-size:13px;color:#bce0ff}.rs-pro-activation p{font-size:11px;color:#aac1d8;margin:5px 0 0}\n.rs-pro-shortcuts{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px}\n.rs-pro-shortcut{display:grid;justify-items:center;align-content:center;gap:8px;background:#0d1b30;border:1px solid #263e5d;border-radius:13px;padding:13px 4px;color:#e1edff;min-height:76px;font-size:11px}\n.rs-pro-shortcut>span{display:grid;place-items:center;color:#6abfff}.rs-pro-shortcut .svg{width:21px;height:21px}\n.rs-pro-tabs{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:4px;background:#081426;border:1px solid #233b57;padding:4px;border-radius:12px}\n.rs-pro-tabs button{padding:11px 3px;color:#a3b8ce;font-size:12px;background:transparent;border:0;border-radius:8px;font-weight:750}\n.rs-pro-tabs button.active{background:#183a5e;color:#e6f4ff;box-shadow:inset 0 0 0 1px #345b85}\n.rs-pro-body{display:grid;gap:12px}\n.rs-pro-overview,.rs-pro-plans{display:grid;gap:12px}\n.rs-pro-panel{padding:16px;border:1px solid #263e5b;background:#0d1a2d;border-radius:14px;min-width:0}\n.rs-pro-panel-title{display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:13px}\n.rs-pro-panel h2{font-size:15px;margin:0;font-weight:750}\n.rs-pro-current{font-size:25px;display:block;margin-bottom:6px}\n.rs-pro-panel .btn.full{margin-top:12px;min-height:42px;font-size:12px;padding:9px 5px;border-radius:10px}\n.rs-pro-record{display:grid;grid-template-columns:34px minmax(0,1fr) minmax(0,auto);gap:8px;padding:10px 0;border-top:1px solid #223850;align-items:center}\n.rs-pro-record-icon{display:grid;place-items:center;width:32px;height:32px;border-radius:9px;background:#172d49;color:#7bbfff}\n.rs-pro-record>div{display:grid;gap:3px;overflow-wrap:anywhere}.rs-pro-record>div:last-child{text-align:right}\n.rs-pro-record strong{font-size:12px}.rs-pro-record small{color:#9ab0c8;font-size:10px}\n.rs-pro-empty{padding:14px 0;color:#9ab0c8;font-size:12px}\n.rs-pro-plan-intro{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px}\n.rs-pro-plan-intro label{display:grid;gap:5px;color:#a4bad1;font-size:11px}\n.rs-pro-plan-intro select{background:#08182d;color:#e4f2ff;border:1px solid #355676;border-radius:8px;padding:9px 12px}\n.rs-pro-plan.is-current{border-color:#5ba9ed;background:#112943}\n.rs-pro-plan-label{font-size:13px;font-weight:750;color:#92cfff}\n.rs-pro-plan h3{font-size:26px;letter-spacing:-.04em;margin:0}.rs-pro-conversion{display:block;color:#a4bad1;font-size:11px;margin-top:7px}\n.rs-pro-plan-benefits{display:grid;gap:9px;padding:14px 0 5px;border-top:1px solid #29435d;margin-top:15px;color:#c9dcef;font-size:12px}\n.rs-pro-plan-benefits span:before{content:\"\";display:inline-block;width:5px;height:5px;border-radius:50%;background:#6bb8fa;margin-right:8px;vertical-align:middle}\n.rs-pro-next button:focus-visible{outline:2px solid #70c1ff;outline-offset:2px}\n@media(min-width:820px){.rs-pro-next{gap:18px;padding-top:28px}.rs-pro-wallet{padding:26px 30px}.rs-pro-overview{grid-template-columns:1fr 1.25fr}.rs-pro-plans{grid-template-columns:repeat(3,minmax(0,1fr))}.rs-pro-plan{padding:20px;display:flex;flex-direction:column}.rs-pro-plan-benefits{flex:1}.rs-pro-shortcut{min-height:68px;display:flex;justify-content:center;align-items:center;font-size:13px}.rs-pro-wallet-buttons{max-width:400px}.rs-pro-alt{max-width:400px}.rs-pro-panel{padding:20px}}\n@media(max-width:360px){.rs-pro-wallet{padding:15px}.rs-pro-shortcut{font-size:10px}.rs-pro-wallet-buttons .btn{font-size:11px}.rs-pro-record{grid-template-columns:28px minmax(0,1fr) minmax(0,auto)}.rs-pro-record-icon{width:27px;height:27px}}\n\n/* Desktop workspace composition */\n.rs-pro-next .rs-pro-head h1{color:#eef6ff;line-height:1.15}\n.rs-pro-next .rs-pro-head p{line-height:1.5}\n.rs-pro-next .rs-pro-refresh{font-size:22px;line-height:1;flex-shrink:0}\n.rs-pro-next .rs-pro-shortcut,.rs-pro-next .rs-pro-tabs button{cursor:pointer}\n.rs-pro-next .rs-pro-shortcut:hover{border-color:#5599d4;background:#152a43}\n.rs-pro-next .rs-pro-shortcut strong{font-size:inherit}\n.rs-pro-next .rs-pro-tabs button{min-height:42px}\n.rs-pro-next .rs-pro-panel{color:#e8f2ff}\n.rs-pro-next .rs-pro-plan h3{color:#eaf4ff}\n@media(min-width:1000px){\n .rs-pro-next{width:100%;max-width:1180px;grid-template-columns:minmax(0,1.45fr) minmax(0,1fr);grid-template-areas:\"head head\" \"wallet shortcuts\" \"tabs tabs\" \"body body\";align-items:start;gap:16px;padding:24px 0 40px}\n .rs-pro-next:has(>.rs-pro-activation){grid-template-areas:\"head head\" \"wallet shortcuts\" \"activation activation\" \"tabs tabs\" \"body body\"}\n .rs-pro-next>.rs-pro-head{grid-area:head}\n .rs-pro-next>.rs-pro-wallet{grid-area:wallet;align-self:stretch;padding:24px 26px;display:flex;flex-direction:column;justify-content:center}\n .rs-pro-next>.rs-pro-shortcuts{grid-area:shortcuts;grid-template-columns:repeat(2,minmax(0,1fr));grid-template-rows:repeat(2,minmax(0,1fr));align-self:stretch;gap:12px}\n .rs-pro-next>.rs-pro-activation{grid-area:activation}\n .rs-pro-next>.rs-pro-tabs{grid-area:tabs;margin-top:0}\n .rs-pro-next>.rs-pro-body{grid-area:body}\n .rs-pro-next .rs-pro-shortcut{min-height:96px;flex-direction:column;gap:9px;font-size:13px}\n .rs-pro-next .rs-pro-shortcut>span{width:40px;height:40px;background:#193550;border-radius:10px}\n .rs-pro-next .rs-pro-wallet-buttons,.rs-pro-next .rs-pro-alt{max-width:none}\n .rs-pro-next .rs-pro-amount{margin-top:14px;font-size:44px}\n .rs-pro-next .rs-pro-overview{grid-template-columns:minmax(0,1fr) minmax(0,1fr);align-items:stretch}\n}\n@media(max-width:999px){.rs-pro-next{max-width:680px;grid-template-columns:minmax(0,1fr)}}\n";document.head.appendChild(style);
}
function resellerPage(){
 if(!s.user)return authPage();
 rsEnsureProStyles();
 const p=s.resellerPortal;
 if(!p)return '<div class="rs-pro-next"><header class="rs-pro-head"><div><small>REFILLS PRO</small><h1>Revendedores</h1></div></header><section class="rs-pro-panel"><p>'+(s.resellerLoading?'Cargando tu cuenta…':'No se pudo cargar tu cuenta.')+'</p><button class="btn primary" data-action="reseller-refresh">Actualizar</button></section></div>';
 const m=p.membership||{},active=!!m.planTier&&!m.activationRequired,tier=String(m.planTier||'free'),name=active?(tier==='free'?'Level 1 · Gratis':tier==='level2'?'Level 2':'Level 3'):'Sin plan activo';
 const expiry=m.expiresAt?new Date(m.expiresAt):null,days=expiry&&Number.isFinite(expiry.getTime())?Math.max(0,Math.ceil((expiry.getTime()-Date.now())/86400000)):null,w=p.wallet||{},plans=p.tiers||[],rate=Number(p.rates?.buySmPerUsdt||0),cup=Number(p.rates?.cupPerSm||0);
 const tab=['summary','plans','activity'].includes(s.rsProTab)?s.rsProTab:'summary',deposits=s.resellerDeposits||[],orders=s.resellerOrders||[];
 const quick=(icon,label,attrs)=>'<button class="rs-pro-shortcut" '+attrs+'><span>'+I(icon)+'</span><strong>'+esc(label)+'</strong></button>';
 const planDate=active?(days===null?'Sin vencimiento':days+' días restantes'):'Activa tu cuenta mayorista';
 const statusText=v=>({approved:'Aprobado',pending:'Pendiente',rejected:'Rechazado',completed:'Completado',processing:'En proceso',failed:'Fallido',refunded:'Reembolsado'})[v]||String(v||'Pendiente');
 const depositRows=deposits.slice(0,5).map(d=>'<div class="rs-pro-record"><span class="rs-pro-record-icon">'+I('wallet')+'</span><div><strong>Depósito '+esc(d.currency||'')+'</strong><small>'+esc(formatShopDateTime(d.created_at||d.createdAt))+'</small></div><div><strong>'+fmtMoney(d.amount)+' '+esc(d.currency||'')+'</strong><small>'+esc(statusText(d.status))+'</small></div></div>').join('');
 const orderRows=orders.slice(0,5).map(o=>'<div class="rs-pro-record"><span class="rs-pro-record-icon">'+I('file')+'</span><div><strong>'+esc(o.game_name||o.game||o.gameName||'Pedido')+'</strong><small>'+esc(o.offer_name||o.offer||o.code||'')+'</small></div><div><strong>'+esc(o.code||'')+'</strong><small>'+esc(statusText(o.status))+'</small></div></div>').join('');
 const empty=msg=>'<div class="rs-pro-empty">'+esc(msg)+'</div>';
 let content='';
 if(tab==='summary')content='<div class="rs-pro-overview"><section class="rs-pro-panel"><div class="rs-pro-panel-title"><h2>Mi suscripción</h2><span class="rs-pro-status">'+esc(active?'Activa':'Pendiente')+'</span></div><strong class="rs-pro-current">'+esc(name)+'</strong><p>'+esc(planDate)+'</p><button class="btn secondary full" data-action="rs-pro-tab" data-value="plans">Ver planes y precios</button></section><section class="rs-pro-panel"><div class="rs-pro-panel-title"><h2>Actividad reciente</h2><button class="text-link" data-action="rs-pro-tab" data-value="activity">Ver todo</button></div>'+(depositRows||empty('Todavía no tienes depósitos.'))+'</section></div>';
 if(tab==='plans'){
  const q=p.qualification||{},spent=Number(q.spentUsdt||0),largest=Number(q.largestDepositUsdt||0);
  content='<section class="rs-pro-panel rs-pro-plan-intro"><h2>Niveles por actividad</h2><p>Se activan automáticamente al completar compras durante el último mes o confirmar un depósito individual. No hay cuota de suscripción.</p><small>Compras completadas: '+spent.toFixed(2)+' USDT · Mayor depósito verificado: '+largest.toFixed(2)+' USDT</small></section><div class="rs-pro-plans">'+plans.map(t=>{const free=t.tier==='free',current=active&&t.tier===tier,label=free?'Level 1 · Gratis':t.tier==='level2'?'Level 2':'Level 3',spend=t.tier==='level3'?100:35,deposit=t.tier==='level3'?90:30;return '<article class="rs-pro-panel rs-pro-plan '+(current?'is-current':'')+'"><div class="rs-pro-panel-title"><span class="rs-pro-plan-label">'+esc(label)+'</span>'+(current?'<span class="rs-pro-status">Tu nivel</span>':'')+'</div><h3>'+esc(label)+'</h3><p>'+(free?'Nivel base sin vencimiento':'Gasta '+spend+' USDT en un mes o deposita '+deposit+' USDT de una vez. Vigencia: un mes.')+'</p>'+(free?'<small>Se activa tras el primer depósito mínimo de 5 USDT equivalentes.</small>':'<small>Progreso de compras: '+Math.min(spend,spent).toFixed(2)+' / '+spend+' USDT · Depósito mayor: '+Math.min(deposit,largest).toFixed(2)+' / '+deposit+' USDT</small>')+'<div class="rs-pro-plan-benefits"><span>Catálogo mayorista</span><span>Compras con wallet</span><span>Precios actualizados</span></div>'+(!current?'<button class="btn secondary full" data-action="home-wallet-deposit">Depositar en wallet</button>':'')+'<button class="btn ghost full" data-action="reseller-preview" data-tier="'+esc(t.tier)+'">'+I('eye','tiny')+' Ver precios</button></article>'}).join('')+'</div>';
 }
 if(tab==='activity')content='<div class="rs-pro-overview"><section class="rs-pro-panel"><div class="rs-pro-panel-title"><h2>Depósitos recientes</h2></div>'+(depositRows||empty('Todavía no hay depósitos.'))+'</section><section class="rs-pro-panel"><div class="rs-pro-panel-title"><h2>Compras recientes</h2></div>'+(orderRows||empty('Todavía no hay compras mayoristas.'))+'</section></div><button class="btn secondary full" data-action="home-wallet-movements">Ver historial completo</button>';
 return '<div class="rs-pro-next"><header class="rs-pro-head"><div><small>REFILLS PRO</small><h1>Revendedores</h1><p>Tu negocio, en un solo lugar.</p></div><button class="rs-pro-refresh" data-action="reseller-refresh" aria-label="Actualizar cuenta">&#8635;</button></header><section class="rs-pro-wallet"><div class="rs-pro-wallet-top"><span>WALLET MAYORISTA</span><span class="rs-pro-wallet-tag">'+esc(name)+'</span></div><div class="rs-pro-amount">'+Number(w.USDT||0).toFixed(2)+' <small>USDT</small></div><p>Saldo disponible</p><div class="rs-pro-alt"><span>CUP <b>'+fmtMoney(w.CUP||0)+'</b></span><span>SM <b>'+fmtMoney(w.SM||0)+'</b></span></div><div class="rs-pro-wallet-buttons"><button class="btn primary" data-action="home-wallet-deposit">'+I('plus','tiny')+' Depositar</button><button class="btn secondary" data-action="home-wallet-movements">'+I('file','tiny')+' Movimientos</button></div></section>'+(!active?'<div class="rs-pro-activation"><strong>Activa el plan Gratis</strong><p>Normalmente requiere un depósito de 5 USDT equivalentes. El dinero se acredita a tu wallet al aprobarse.</p></div>':'')+'<div class="rs-pro-shortcuts">'+quick('game','Catálogo','data-action="nav" data-page="recargas"')+quick('star','Planes','data-action="rs-pro-tab" data-value="plans"')+quick('file','Compras','data-action="rs-pro-tab" data-value="activity"')+quick('headset','Soporte','data-action="open-tickets"')+'</div><nav class="rs-pro-tabs" aria-label="Panel de revendedor">'+[['summary','Resumen'],['plans','Planes'],['activity','Actividad']].map(([id,label])=>'<button data-action="rs-pro-tab" data-value="'+id+'" class="'+(id===tab?'active':'')+'" '+(id===tab?'aria-current="page"':'')+'>'+label+'</button>').join('')+'</nav><div class="rs-pro-body">'+content+'</div></div>';
}

/* La administración antigua ha sido retirada. Refills OS se encuentra en /REFILLSHOP/admin/ . */
function clientPrice(cost){
 const sm=Number(cost)*Number(s.rates.usdtSm)+Number(s.rates.gainSM||0);
 return {sm,cup:sm*Number(s.rates.smCup),usdt:sm/Number(s.rates.usdtSm)};
}


document.addEventListener('click',async e=>{
 const b=e.target.closest('[data-action]');if(!b)return;
 const a=b.dataset.action;
 if(a==='nav'&&b.dataset.page==='login'){s.page='login';render(true);return}
 if(a==='nav'&&b.dataset.page==='admin'&&s.role!=='admin'){toast('Acceso administrativo restringido');return}
 if(a==='nav'&&b.dataset.page==='revendedores'){s.page='revendedores';render(true);return}
 if(a==='google-login'){
  if(typeof window.REFILLS_AUTH?.signInWithGoogle==='function'){try{await window.REFILLS_AUTH.signInWithGoogle()}catch(err){toast('No se pudo iniciar sesión. Inténtalo nuevamente.')}}else toast('El inicio de sesión todavía no está conectado al servidor.');
  return;
 }
 if(a==='reseller-plan-request'||a==='choose-plan'){
  const plan=b.dataset.plan||'';
  const endpoint=window.REFILLS_CONFIG?.resellerEndpoint;
  if(!endpoint){toast('La activación de suscripciones requiere conexión con el servidor.');return}
  try{const response=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'request_plan',plan})});if(!response.ok)throw new Error('request failed');toast('Solicitud de plan enviada');}catch(err){toast('No se pudo enviar la solicitud.')}
  return;
 }
 if(a==='admin-tab'){s.adminTab=b.dataset.tab;render();return}
 if(a==='admin-add-game'){
  const name=document.getElementById('adm-game-name')?.value.trim(),id=document.getElementById('adm-game-id')?.value.trim(),cat=document.getElementById('adm-game-cat')?.value,photoKey=document.getElementById('adm-game-img')?.value,desc=document.getElementById('adm-game-desc')?.value.trim(),region=document.getElementById('adm-game-region')?.value.trim();
  if(!name||!id||ITEMS.some(x=>x.id===id)){toast('Completa nombre e ID único');return}
  ITEMS.push({id,name,category:cat,photo:photoKey||'tiles',region:region||'Global',desc:desc||'',offers:[]});saveCatalog();toast('Producto guardado en este navegador');render();return;
 }
 if(a==='admin-edit-game'){
  const g=itemBy(b.dataset.id);if(!g)return;
  const name=await RSDialog.prompt('Nombre del producto',g.name);if(name===null)return;
  const desc=await RSDialog.prompt('Descripción',g.desc||'');if(desc===null)return;
  g.name=name.trim()||g.name;g.desc=desc.trim();saveCatalog();render();toast('Producto actualizado');return;
 }
 if(a==='admin-delete-game'){
  const index=ITEMS.findIndex(x=>x.id===b.dataset.id);if(index<0)return;
  if(!await RSDialog.confirm('¿Eliminar este producto y sus ofertas?'))return;
  ITEMS.splice(index,1);saveCatalog();render();toast('Producto eliminado');return;
 }
 if(a==='admin-add-offer'){
  const g=itemBy(b.dataset.id);if(!g)return;
  const title=await RSDialog.prompt('Nombre de la oferta');if(!title)return;
  const cup=Number(await RSDialog.prompt('Precio final CUP', ''));
  if(!Number.isFinite(cup)||cup<=0){toast('Introduce un precio CUP válido');return}
  const providerUsdt=Number(await RSDialog.prompt('Costo del proveedor en USDT (opcional)', '0'))||0;
  g.offers.push({title:title.trim(),cup,providerUsdt,bonus:''});saveCatalog();render();toast('Oferta guardada');return;
 }
 if(a==='admin-edit-offer'){
  const g=itemBy(b.dataset.id),index=Number(b.dataset.index),o=g?.offers[index];if(!o)return;
  const title=await RSDialog.prompt('Nombre de la oferta',o.title);if(title===null)return;
  const cup=Number(await RSDialog.prompt('Precio final CUP',o.cup));if(!Number.isFinite(cup)||cup<=0){toast('Precio CUP no válido');return}
  const cost=await RSDialog.prompt('Costo del proveedor USDT',o.providerUsdt||'');if(cost===null)return;
  o.title=title.trim();o.cup=cup;o.providerUsdt=Number(cost)||0;saveCatalog();render();toast('Oferta actualizada');return;
 }
 if(a==='admin-delete-offer'){
  const g=itemBy(b.dataset.id),index=Number(b.dataset.index);if(!g||!g.offers[index])return;
  if(!await RSDialog.confirm('¿Eliminar esta oferta?'))return;
  g.offers.splice(index,1);saveCatalog();render();toast('Oferta eliminada');return;
 }
 if(a==='admin-save-rates'){
  const usdtSm=Number(document.getElementById('rate-usdt-sm')?.value),smCup=Number(document.getElementById('rate-sm-cup')?.value),gainSM=Number(document.getElementById('rate-gain-sm')?.value);
  if(usdtSm<=0||smCup<=0||gainSM<0||![usdtSm,smCup,gainSM].every(Number.isFinite)){toast('Revisa las tasas');return}
  s.rates={usdtSm,smCup,gainSM};save('rates',s.rates);toast('Tasas guardadas');render();return;
 }
 if(a==='admin-save-payments'){
  s.paymentConfig={smReceiver:document.getElementById('pay-sm')?.value.trim()||'',cupCard:document.getElementById('pay-cup')?.value.trim()||'',usdtAddress:document.getElementById('pay-usdt')?.value.trim()||'',whatsappNumber:document.getElementById('pay-whatsapp')?.value.trim()||'',usdtEnabled:!!document.getElementById('pay-usdt-enabled')?.checked};
  save('paymentConfig',s.paymentConfig);toast('Datos de pago guardados');return;
 }
 if(a==='admin-save-plans'){
  s.resellerPlans=s.resellerPlans.map((p,i)=>({...p,margin:Number(document.querySelector('.plan-margin[data-index="'+i+'"]')?.value??p.margin),price:Number(document.querySelector('.plan-price[data-index="'+i+'"]')?.value??p.price),days:Number(document.querySelector('.plan-days[data-index="'+i+'"]')?.value??p.days)}));
  save('resellerPlans',s.resellerPlans);toast('Planes guardados');render();return;
 }
 if(a==='admin-status'){
  const endpoint=window.REFILLS_CONFIG?.orderStatusEndpoint;
  if(!endpoint){toast('La actualización de pedidos requiere conexión con el servidor.');return}
  try{const response=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({ref:b.dataset.ref,status:b.dataset.status})});if(!response.ok)throw new Error();toast('Estado actualizado');}catch(err){toast('No se pudo actualizar el pedido.')}
  return;
 }
 if(a==='copy-pay-amount'){
 const offer=itemBy(s.detailId)?.offers?.[s.selected];const amount=s.modal==='usdt-wallet-pay'?s.usdtPayment?.amount:(s.checkoutSession?.amount??(offer?currentPrice(offer)?.amount*s.qty:null));
 if(Number.isFinite(amount)&&amount>0)await copyPaymentValue(String(amount),b);else toast('Importe no disponible.');return;
}
if(a==='copy-pay-confirmation'){await copyPaymentValue(rsRecipientConfig().cupConfirmPhone,b);return;}
if(a==='copy-pay-recipient'){
 const value=s.payment==='cup'?rsRecipientConfig().cupCard:s.payment==='mitransfer'?rsRecipientConfig().mitransferPhone:s.payment==='sm'?rsRecipientConfig().smReceiver:s.payment==='usdt'?s.paymentConfig.usdtAddress:'';
 await copyPaymentValue(value,b);return;
}
if(a==='reveal-order-pin'){const ref=b.dataset.ref,uid=s.user?.id;b.disabled=true;try{const data=await edgeRequest('rs10-api','/pin/reveal?code='+encodeURIComponent(ref),{auth:true});if(s.user?.id!==uid||s.selectedOrder!==ref||s.modal!=='order')return;const target=document.getElementById('rs-code-output');if(target){target.replaceChildren();const code=document.createElement('code');code.textContent=data.pin;const copy=document.createElement('button');copy.className='btn secondary small';copy.textContent='Copiar código';copy.addEventListener('click',()=>copyPaymentValue(data.pin,copy));target.append(code,document.createElement('br'),copy)}}catch(err){toast(err.message||'Código no disponible.')}finally{b.disabled=false;}return;}
if(a==='resume-reserved'){
 const o=s.orders.find(x=>x.ref===b.dataset.ref);if(!rsReserved(o)||!(rsReserveRemaining(o)>0)){toast('Reserva vencida o actualizada. Revisa el estado.');return;}
 s.resumeOrderRef=o.ref;s.modal='resume-reserved';modal();return;
}
if(a==='copy-resume-recipient'){const o=s.orders.find(x=>x.ref===s.resumeOrderRef);await copyPaymentValue(o?.paymentRecipient?(o.method==='card'?o.paymentRecipient.receiverAccount:o.paymentRecipient.receiverPhone):(o?.method==='mobile'?rsRecipientConfig().smReceiver:o?.method==='card'?rsRecipientConfig().cupCard:rsRecipientConfig().mitransferPhone),b);return;}
if(a==='cancel-reserved'){
 if(!await RSDialog.confirm('¿Cancelar el pedido? Confirma únicamente si NO realizaste ninguna transferencia.'))return;
 b.disabled=true;try{await edgeRequest('rs10-api','/orders/cancel',{method:'POST',auth:true,body:{code:b.dataset.ref,confirmNoPayment:true}});s.modal=null;await loadCustomerOrders();render();toast('Reserva cancelada.');}catch(err){toast(err.message);b.disabled=false;}return;
}
if(a==='submit-reserved'){
 const o=s.orders.find(x=>x.ref===s.resumeOrderRef);
 if(!rsReserved(o)||!(rsReserveRemaining(o)>0)){toast('Reserva vencida o actualizada. No vuelvas a pagar.');return;}
 if(!await RSDialog.confirm('¿Ya enviaste el importe exacto a la cuenta receptora?'))return;
 b.disabled=true;
 try{
  const sourcePhone=o.method==='mobile'?String(document.getElementById('resume-source-phone')?.value||'').trim():'';
  if(o.method==='mobile'&&(!/^[56][0-9]{7}$/.test(sourcePhone)||sourcePhone===String(o.paymentRecipient?.receiverPhone||rsRecipientConfig().smReceiver||'').replace(/\D/g,'').slice(-8)))throw Error('Escribe la línea emisora, no la receptora.');
  let receipt='',paymentReference='';
  if(o.method!=='mobile'){
   paymentReference=String(document.getElementById('resume-reference')?.value||'').trim();
   if(!paymentReference)throw Error('Introduce el número de transacción.');
  }
  await edgeRequest('rs10-api','/orders',{method:'POST',auth:true,body:{gameId:o.gameId,offerId:o.offerId,clientRequestId:o.requestId,method:o.method,playerId:o.player,targetPayload:o.targetPayload,quotedAmount:o.total,quotedCurrency:o.currency,sourcePhone,paymentReference,receipt}});
  s.modal=null;await loadCustomerOrders();rsOpenReceipt(o.ref);
 }catch(err){toast(err.message);b.disabled=false;}return;
}
if(a==='copy-usdt-address'){await copyPaymentValue(s.usdtPayment?.address,b);return;}
if(a==='resume-usdt'){
 const order=s.orders.find(x=>x.ref===b.dataset.ref);if(!order||order.paymentStatus==='paid')return;
 s.checkoutSession=null;s.usdtPayment={code:order.ref,amount:Number(order.total||0),address:s.paymentConfig.usdtAddress||'',network:'BEP-20',txHash:order.paymentTxHash||'',message:'',hashRegistered:!!order.paymentTxHash};s.modal='usdt-wallet-pay';modal();void syncPaymentClock();return;
}
if(a==='verify-usdt-payment'){
 const code=s.usdtPayment?.code,txHash=String(document.getElementById('usdt-tx-hash')?.value||'').trim();
 if(!code||!/^0x[0-9a-fA-F]{64}$/.test(txHash)){toast('Introduce un hash BEP-20 válido.');return}
 if(s.usdtPayment?.closed||(!s.usdtPayment?.hashRegistered&&!(paymentRemaining(s.usdtPayment)>0))){toast('Comprueba el plazo del pedido antes de enviar.');return}
 b.dataset.busy='true';b.disabled=true;b.textContent='Comprobando blockchain…';
 try{
  const result=await edgeRequest('rs10-api','/usdt-wallet/verify',{method:'POST',auth:true,body:{code,txHash}});
  s.usdtPayment={...s.usdtPayment,txHash,message:result.message||''};
  if(result.status==='confirmed'){s.modal=null;await loadCustomerOrders();rsOpenReceipt(code);}
  else{modal();toast(result.message||'El pago todavía está pendiente de confirmación.')}
 }catch(err){toast(err?.message||'No se pudo verificar el hash.')}
 finally{delete b.dataset.busy;b.disabled=false;b.textContent='Verificar pago automáticamente';if(s.modal==='usdt-wallet-pay')void syncPaymentClock()}
 return;
}
if(a==='toggle-all-topups'){s.recentTopupsExpanded=!s.recentTopupsExpanded;const node=document.getElementById('recent-topups');if(node){const temp=document.createElement('div');temp.innerHTML=recentTopupsMarkup();node.replaceWith(temp.firstElementChild)}return}
if(a==='refresh-recent-topups'){s.recentTopupsLoaded=false;await loadRecentTopups(true);return}
if(a==='send-order'){
 if(b.dataset.busy==='true')return;
 const g=itemBy(s.detailId),o=g?.offers[s.selected];
 if(!s.user||!g||!o?.id){toast('Selecciona una oferta publicada.');return}
 if(!s.salesEnabled||!o.purchasable||!o.inStock){toast(o.purchaseDisabledReason||'La tienda todavía no acepta compras. No transfieras dinero.');return}
 if(s.qty!==1){toast('Realiza un pedido por oferta.');return}
 if(s.payment!=='balance'&&(!s.checkoutSession||s.checkoutSession.offerId!==o.id||paymentRemaining(s.checkoutSession)===null||paymentRemaining(s.checkoutSession)<=0)){toast('La reserva de pago ya no es válida. Inicia de nuevo el pedido.');return}
 let targetPayload;
 try{targetPayload=playerTargetData(o,true)}catch(err){toast(err.message);return}
 const player=String(s.player||'').trim();
 if(o.kind!=='pin'&&!player&&!Object.keys(targetPayload).length){toast('Escribe el ID de jugador.');return}
 if(s.payment!=='balance'&&!await RSDialog.confirm('¿Confirmas que ya realizaste la transferencia al número o cuenta indicada? No confirmes si aún no has enviado el dinero.'))return;
 b.dataset.busy='true';b.disabled=true;b.textContent='Registrando pedido…';
 try{
  let result,offlinePayload=null;
  if(s.payment==='balance'){
   if(!resellerHasPlan())throw Error('Necesitas un plan activo de revendedor.');
   const live=await edgeRequest('rs12-reseller','/storefront',{auth:true});
   const item=(live.offers||[]).find(x=>x.id===o.id&&x.inStock===true);
   if(!item)throw Error('La oferta no está disponible al costo mayorista.');
   if(Number(s.reseller?.wallet?.USDT||0)<Number(item.resellerUsdt||0))throw Error('No tienes saldo USDT suficiente.');
   result=await edgeRequest('rs12-reseller','/orders',{method:'POST',auth:true,body:{offerId:o.id,clientRequestId:newRequestId(),playerId:player||'PIN',targetPayload,currency:'USDT'}});
   await loadResellerPortal(true,false);
  }else{
   const method=s.payment==='sm'?'mobile':s.payment==='cup'?'card':s.payment==='mitransfer'?'wallet':s.payment==='usdt'?'usdt_wallet':null;
   if(!method)throw Error('Método de pago no disponible.');
   const quotedAmount=Number(s.checkoutSession?.amount??(method==='mobile'?o.sm:method==='card'?o.card:method==='wallet'?o.cup:o.usdt));
   const quotedCurrency=method==='mobile'?'SM':method==='usdt_wallet'?'USDT':'CUP';
   if(!Number.isFinite(quotedAmount)||quotedAmount<=0)throw Error('El precio no está disponible.');
   const sourcePhone=method==='mobile'?String(s.checkoutSession?.sourcePhone||'').trim():'';
   if(method==='mobile'&&!/^[56][0-9]{7}$/.test(sourcePhone))throw Error('Introduce los 8 dígitos de la línea que envió saldo.');
   if(method==='mobile'&&sourcePhone===String(rsRecipientConfig().smReceiver||'').replace(/\D/g,'').slice(-8))throw Error('Ese es el número receptor. Indica el número desde el que enviaste el saldo.');
   const paymentReference=['card','wallet'].includes(method)?String(document.getElementById('payment-reference')?.value||'').trim():'';
   if(['card','wallet'].includes(method)&&!paymentReference)throw Error('Escribe el número de operación de tu transferencia.');
   if(paymentReference&&!/^[A-Za-z0-9][A-Za-z0-9._/-]{3,79}$/.test(paymentReference))throw Error('La referencia del comprobante contiene caracteres no válidos.');
   const receipt='';
   offlinePayload={gameId:g.id,offerId:o.id,clientRequestId:s.checkoutSession.requestId,method,playerId:player||'PIN',targetPayload,paymentLeaseToken:s.checkoutSession?.paymentLeaseToken,quotedAmount,quotedCurrency,sourcePhone,paymentReference,receipt};
   result=await edgeRequest('rs10-api','/orders',{method:'POST',auth:true,body:offlinePayload});
   if(method==='usdt_wallet'){
    s.usdtPayment={code:result.order.code,amount:Number(result.payment?.amount||quotedAmount),address:result.payment?.address||s.paymentConfig.usdtAddress||'',network:'BEP-20',txHash:'',message:''};
    s.modal='usdt-wallet-pay';modal();toast('Pedido creado. Envía el importe exacto y verifica el hash.');return;
   }
  }
  if(!result?.ok&&!result?.order)throw Error('El servidor no confirmó el pedido.');
s.checkoutSession=null;s.modal=null;s.orderJustSent=String(result?.order?.code||'');if(s.orderJustSent)rsAddNotice('order','Pedido registrado','Solicitud '+s.orderJustSent+' recibida. Consulta su entrega en Mis pedidos.','silent');await loadCustomerOrders();if(s.payment==='balance'){navigate('pedidos');toast('Pedido de revendedor registrado. Consulta su estado en tu cuenta.');}else rsOpenReceipt(s.orderJustSent);
 }catch(err){
  const networkFailure=!navigator.onLine||/failed to fetch|networkerror|fetch failed|conexi[oó]n|timeout|no se pudo contactar|no se confirmó la respuesta/i.test(String(err?.message||''));
  if(networkFailure&&offlinePayload&&s.checkoutSession?.code){rsQueuePayment(offlinePayload,s.checkoutSession.code);toast('Sin Internet: guardamos la confirmación en este teléfono. Se enviará al servidor cuando vuelva la conexión. No repitas el pago.');}
  else toast(err?.message||'No se pudo registrar la compra.');
 }
 finally{delete b.dataset.busy;b.disabled=false;b.textContent=s.payment==='sm'||s.payment==='mitransfer'?'Ya pagué':'Enviar solicitud de compra';}
 return;
}
if(a==='request-wallet-deposit'){
 if(!s.user){toast('Inicia sesión para depositar en la wallet.');return}
 await submitResellerDeposit();return;
}

});


let rsOrderFetch=null;
async function loadCustomerOrders(){
 if(!s.user){s.orders=[];s.dlsRequests=[];s.dlsOwner=null;return}
 if(rsOrderFetch)return rsOrderFetch;
 const uid=s.user.id;
 rsOrderFetch=(async()=>{
  try{
   const result=await edgeRequest('rs10-api','/orders',{auth:true});
   if(s.user?.id!==uid)return;
   const oldOrdersJson=JSON.stringify(s.orders||[]);
   const priorDls=s.dlsOwner===uid?(s.dlsRequests||[]):[];
   const nextDls=Array.isArray(result.dlsRequests)?result.dlsRequests:[];
   const dlsChanged=JSON.stringify(priorDls)!==JSON.stringify(nextDls);
   if(s.dlsOwner===uid&&nextDls.some(o=>o.status==='accepted'&&priorDls.some(p=>p.id===o.id&&p.status==='pending')))toast('El ADM aceptó tu solicitud de DLS. Consulta Mis pedidos.');
   s.dlsOwner=uid;s.dlsRequests=nextDls;
   if(dlsChanged&&s.modal==='rs-dls-await-payment'){
    const current=nextDls.find(o=>o.id===s.dlsPromptId);
    if(current&&s.dlsPayData){s.dlsPayData.paymentStatus=current.payment_status;if(current.status==='completed')s.modal='rs-dls-details';modal();}
   }else if(dlsChanged&&s.modal==='rs-dls-details')modal();

   const items=(Array.isArray(result.orders)?result.orders:[]).map(x=>({
    id:x.id,paymentRecipient:x.paymentRecipient||null,playerName:x.playerName||x.targetPayload?.verified_player_name||'',kind:x.kind||'topup',ref:x.code,gameName:x.game,offer:x.offer,player:x.playerId||'PIN',method:x.method,gameId:x.gameId,offerId:x.offerId,requestId:x.requestId,sourcePhone:x.sourcePhone||'',targetPayload:x.targetPayload||{},couponCode:x.couponCode,expiresAt:x.expiresAt,
    payment:x.method==='mobile'?'Saldo móvil':x.method==='card'?'Transfermóvil':x.method==='wallet'?'MiTransfer':x.method==='usdt_wallet'?'USDT Wallet BEP-20':x.method==='usdt_bep20'?'USDT BEP-20':x.method,
    total:x.amount,currency:x.currency,status:x.status,paymentStatus:x.paymentStatus||'unpaid',deliveryTime:x.deliveryTime||x.delivery_time||'',deliverySeconds:x.deliverySeconds||x.delivery_seconds||'',
    paymentReference:x.paymentReference||'',paymentTxHash:x.paymentTxHash||'',refundReference:x.refundReference||'',
    createdAt:x.created||'',date:x.created?formatShopDateTime(x.created):'',totalText:(Number(x.amount||0).toLocaleString('es-ES')+' '+(x.currency||''))
   }));
   s.orderServerClock={server:Date.parse(result.serverNow),mono:performance.now()};s.orders=items;
   rsTrackOrders(items);
   headerNav();
   if((s.page==='pedidos'||s.page==='perfil'||s.page==='inicio')&&(!s.modal||s.modal==='order')&&(JSON.stringify(items)!==oldOrdersJson||dlsChanged)){
    const y=window.scrollY;render();window.scrollTo(0,y);
    if(s.modal==='order')modal();
   }
   rsDlsPrompt();
  }catch(err){console.warn('No se pudo cargar el historial:',err?.message||err)}
 })().finally(()=>{rsOrderFetch=null});
 return rsOrderFetch;
}

// Los estados de entrega aparecen sin necesidad de recargar la página.
// El historial se actualiza mediante el único temporizador global mientras Pedidos esté visible.
let rsCatalogSnapshot='';
async function loadLiveCatalog(silent=false){
 if(silent&&(s.modal||['detalle','login'].includes(s.page)))return;
 if(!silent){s.catalogLoading=true;s.catalogError='';}
 try{
  const data=await edgeRequest('rs10-api','/storefront',{auth:false});
  const games=Array.isArray(data.games)?data.games:[],offers=Array.isArray(data.offers)?data.offers:[];
  const signature=JSON.stringify({games:[...games].sort((a,b)=>String(a.id).localeCompare(String(b.id))),offers:[...offers].sort((a,b)=>String(a.id).localeCompare(String(b.id))),config:data.config,salesEnabled:data.salesEnabled,availability:data.availability});
  if(silent&&signature===rsCatalogSnapshot)return true;
  rsCatalogSnapshot=signature;
  const grouped=new Map();for(const g of games){
   const id=String(g.id||'').trim();if(!id)continue;
   grouped.set(id,{id,name:String(g.name||'Producto'),category:/gift|pin|tarjeta/i.test(String(g.tag||''))?'gift':(/m[oó]vil|internet|nauta|cubacel/i.test(String(g.tag||''))?'movil':'juegos'),photo:'',imageUrl:g.imageUrl||'',featured:g.featured===true,sortOrder:Number(g.sortOrder||99),marginPercent:Number(g.marginPercent||0),region:'Global',desc:String(g.description||''),offers:[]});
  }
  for(const o of offers){const game=grouped.get(String(o.gameId||''));if(!game||o.visible===false||o.inStock!==true)continue;
   game.offers.push({id:String(o.id||''),title:String(o.name||'Oferta'),cup:Number(o.cup||0),card:Number(o.card||o.cup||0),sm:Number(o.sm||0),usdt:Number(o.usdt||0),kind:o.kind||'topup',region:o.region||'Global',targetSchema:Array.isArray(o.targetSchema)?o.targetSchema:[],inStock:o.inStock===true,purchasable:o.purchasable===true,purchaseDisabledReason:String(o.purchaseDisabledReason||''),bonus:''});
  }
  for(const g of grouped.values()){if(g.category==='juegos'&&g.offers.length&&g.offers.every(o=>o.kind==='pin'))g.category='gift';}
  if(rsDlsOffers!==null&&grouped.has('dreamleaguesoccer'))rsDlsAttachOffers(grouped.get('dreamleaguesoccer'));
  ITEMS.splice(0,ITEMS.length,...[...grouped.values()].sort((a,b)=>Number(b.featured)-Number(a.featured)||a.sortOrder-b.sortOrder||a.name.localeCompare(b.name)));
  s.salesEnabled=data.salesEnabled===true;s.storeAvailability=data.availability||{open:s.salesEnabled};s.catalogLoading=false;
  if(data.config){
   s.rates={...s.rates,usdtSm:Number(data.config.buySmPerUsdt||s.rates.usdtSm),smCup:Number(data.config.cupPerSm||s.rates.smCup),cashUsdCupRate:Number(data.config.cashUsdCupRate||0)};
   s.paymentConfig={...s.paymentConfig,smReceiver:data.config.mobilePhone||'',cupCard:data.config.cardNumber||'',cupConfirmPhone:data.config.confirmPhone||'',mitransferPhone:data.config.walletPhone||'',mitransferEnabled:data.config.mitransferEnabled===true,mitransferAutoEnabled:data.config.mitransferAutoEnabled===true,transfermovilAutoEnabled:data.config.transfermovilAutoEnabled===true,usdtEnabled:data.config.usdtWalletEnabled===true,usdtAddress:data.config.usdtWalletAddress||'',whatsappNumber:data.config.supportWhatsapp||''};
  }
  const validIds=new Set(ITEMS.map(g=>g.id));
  if(s.page==='detalle'&&!validIds.has(s.detailId))s.page='recargas';
  const oldScroll=silent?window.scrollY:0;
  render();if(silent)window.scrollTo(0,oldScroll);
  void loadPublicChanges();if(s.page==='inicio')void loadRecentTopups();return true;
 }catch(error){
  if(silent){console.warn('Refills Shop catalog refresh:',error?.message||error);return false}
  s.catalogLoading=false;s.catalogError=error?.message||'No se pudo actualizar el catálogo desde Supabase';
  render();console.warn('Refills Shop storefront:',s.catalogError);
 }
}
let requestedPage='inicio';
if(location.pathname.replace(/\/$/,'')==='/admin'||location.hash==='#admin')requestedPage='admin';
else if(location.pathname.replace(/\/$/,'')==='/revendedores')requestedPage='revendedores';
else if(location.hash.startsWith('#producto/')){const id=decodeURIComponent(location.hash.slice(10));if(itemBy(id)){requestedPage='detalle';s.detailId=id}}
else if(labels[location.hash.slice(1)])requestedPage=location.hash.slice(1);
s.afterAuthPage=requestedPage==='login'?'inicio':requestedPage;
s.user=null;s.role='guest';s.authSession=null;s.profile=null;s.member=false;s.guestMode=false;s.resellerPortal=null;
s.page=['admin','revendedores','perfil'].includes(requestedPage)?'login':(['inicio','recargas','gift','pedidos','login'].includes(requestedPage)?requestedPage:'inicio');
if(rsReadReferral())s.authMode='login';
render();
loadLiveCatalog();
/* Un solo programador, sin hacer consultas ni repintar mientras la app está oculta. */
const rsPollLast={orders:-Infinity,changes:-Infinity,catalog:-Infinity,recent:-Infinity,reseller:-Infinity,presence:-Infinity};const rsPollActive=new Set();
function rsUpdateCycle(force=false){
 if(document.visibilityState!=='visible')return;
 const now=performance.now();
 const slow=!!navigator.connection?.saveData||/^(slow-2g|2g)$/.test(String(navigator.connection?.effectiveType||''));
 const multiplier=slow?1.6:1;
 const due=(key,delay,work)=>{
  if(rsPollActive.has(key)||(!force&&now-rsPollLast[key]<delay*multiplier))return;
  rsPollLast[key]=now;rsPollActive.add(key);
  void Promise.resolve().then(work).catch(error=>console.warn('Sincronización:',error?.message||error)).finally(()=>rsPollActive.delete(key));
 };
 if(s.user){
  if(s.role==='admin')due('presence',60000,()=>rsAdminStorefrontPresence());
  due('orders',s.modal==='order'||s.page==='pedidos'?8000:15000,()=>loadCustomerOrders());
  due('changes',20000,()=>loadPublicChanges(true));
  if(s.member)due('reseller',110000,()=>rsPollResellerEvents());
 }
 if(!s.user)due('changes',20000,()=>loadPublicChanges(true));
 if(['inicio','recargas','gift'].includes(s.page)&&!s.modal){
  due('catalog',30000,()=>loadLiveCatalog(true));
 }
 if(s.page==='inicio')due('recent',90000,()=>loadRecentTopups(true));
}
window.setInterval(()=>rsUpdateCycle(false),8000);
window.setInterval(()=>{if(document.visibilityState!=='visible'||(s.page!=='pedidos'&&s.modal!=='resume-reserved'&&s.modal!=='order'))return;for(const el of document.querySelectorAll('[data-reserve-clock]')){const o=s.orders.find(x=>x.ref===el.dataset.reserveClock);if(o){const next=rsReserveTime(o);if(el.textContent!==next)el.textContent=next;}}},1000);
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'){void syncPaymentClock();rsPollLast.presence=-Infinity;rsUpdateCycle(false);if(s.user)void rsSupportUnread()}});
window.addEventListener('online',()=>{void syncPaymentClock();rsUpdateCycle(true)});

(async function restoreRefillsAccount(){
 try{
  const session=await validAuthSession();
  if(session){
   const authUser=await authRequest('/auth/v1/user',{token:session.access_token});
   if(authUser.is_anonymous===true){
    activateGuestSession(authUser,session);
    s.page=['admin','revendedores','perfil'].includes(requestedPage)?'login':requestedPage;
   }else{
    s.authSession.user=authUser;
    await loadAccountProfile(authUser);
    const referralMessage=await rsApplyReferral();if(referralMessage)toast(referralMessage);
    s.page=requestedPage==='login'?'inicio':requestedPage;
    if(s.page==='revendedores'&&!s.resellerPortal)await loadResellerPortal(true,false);
    if(s.page==='admin'&&s.role!=='admin')s.page='inicio';
   }
  }else{
   s.user=null;s.profile=null;s.member=false;s.guestMode=false;s.role='guest';
   s.page=['admin','revendedores','perfil'].includes(requestedPage)?'login':(['inicio','recargas','gift','pedidos','login'].includes(requestedPage)?requestedPage:'inicio');
  }
 }catch(error){
  s.user=null;s.profile=null;s.member=false;s.role='guest';s.page=['inicio','recargas','gift','login'].includes(requestedPage)?requestedPage:'inicio';s.authError='No se pudo sincronizar tu cuenta. Revisa tu conexión e inténtalo otra vez.';
  console.warn('Refills Shop auth restore:',error?.message||error);
 }
 render(true);
})();

const appSplash=document.getElementById('app-loader');
let appSplashFinished=false;
function finishAppSplash(){
 if(appSplashFinished)return;
 appSplashFinished=true;
 if(appSplash){appSplash.classList.add('is-hiding');window.setTimeout(()=>appSplash.remove(),480)}
}
if(document.readyState==='complete')window.setTimeout(finishAppSplash,220);
else window.addEventListener('load',()=>window.setTimeout(finishAppSplash,220),{once:true});
// Recuperación si alguna imagen externa o red no acaba de responder.
window.setTimeout(finishAppSplash,1450);
// Interfaz de lectura y navegación para el asistente de recarga rápida.

setInterval(async()=>{
 if(!s.user||s.role==='admin'||document.visibilityState!=='visible')return;
 try{const access=await edgeRequest('rs40-staff','/staff/me',{auth:true}),changed=!!s.staffAccess?.active!==!!access.active;s.staffAccess=access;if(changed){
 if(access.active){window.RSWorkAlerts?.start({userId:s.user.id,token:async()=>(await validAuthSession())?.access_token,onNotify:t=>toast(t)});toast('El dueño te ha dado acceso de trabajador.')}
 else window.RSWorkAlerts?.stop();
 if(s.page==='perfil')render();else headerNav();
 }}catch{}
},30000);

window.RSX={s,ITEMS,itemBy,photo,esc,I,toast,render,navigate,openRegionGame,offerGroup,gameFamilyName,gameRegionOptions,displayPrice,paymentName,clientOrderStatus,queuePlayerVerification,savedPlayerAccounts};
})();

