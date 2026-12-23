(() => {
'use strict';
const WORKER_MODE=document.body.dataset.adminMode==='worker';
const SB='https://kcgjlnymhmxylrjchcvl.supabase.co';
const KEY='sb_publishable_sGK_1a5Tp8gY83KI8wiSZg_LP5uxGdc';
const $=id=>document.getElementById(id);
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money=x=>(Number(x)||0).toLocaleString('es-ES',{maximumFractionDigits:2});
const usd=x=>(Number(x)||0).toLocaleString('es-ES',{minimumFractionDigits:2,maximumFractionDigits:2});
const date=x=>{const d=new Date(x);return x&&Number.isFinite(d.getTime())?d.toLocaleDateString('es-ES',{day:'2-digit',month:'2-digit',year:'numeric'})+' · '+d.toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit',hour12:true}):'—'};
const paths={
overview:'<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
games:'<path d="M7 8h10a5 5 0 0 1 5 5l-1 4a3 3 0 0 1-4 2l-4-2H11l-4 2a3 3 0 0 1-4-2l-1-4a5 5 0 0 1 5-5z"/><path d="M8 11v5M5.5 13.5h5M16 12h.01M19 15h.01"/>',
offers:'<rect x="3" y="7" width="18" height="14" rx="2"/><path d="M3 11h18M8 3v5M16 3v5"/>',
orders:'<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M8 9h8M8 13h8M8 17h5"/>',
customers:'<circle cx="10" cy="8" r="4"/><path d="M2 21a8 8 0 0 1 16 0M18 8a4 4 0 0 1 0 8m1 2a6 6 0 0 1 3 3"/>',
resellers:'<rect x="3" y="5" width="18" height="15" rx="2"/><path d="M3 9h18M16 15h3M7 15h4"/>',
payments:'<path d="M12 3v18M3 12h18"/><circle cx="12" cy="12" r="9"/>',
centralone:'<path d="M5 16v4h14v-4M8 8h8M8 12h8M7 3h10l3 4v9H4V7z"/>',
shield:'<path d="M12 2 20 5v6c0 5-3.5 9-8 11-4.5-2-8-6-8-11V5z"/><path d="m8 12 3 3 5-6"/>',
refresh:'<path d="M20 7v5h-5M4 17v-5h5M6 9a7 7 0 0 1 12-2l2 5M4 12l2 5a7 7 0 0 0 12-2"/>',
search:'<circle cx="10.8" cy="10.8" r="7"/><path d="m16 16 5 5"/>',
plus:'<path d="M12 4v16M4 12h16"/>',
eye:'<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
check:'<path d="m4 12 5 5 11-11"/>',
alert:'<path d="M12 2 2 21h20z"/><path d="M12 9v5M12 17h.01"/>'
};
const ico=(name)=>'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(paths[name]||paths.shield)+'</svg>';
const MENU=[
 ['chat','Soporte en directo','customers','Conversaciones con clientes'],
 ['marketing','Marketing y publicidad','offers','Publicaciones para la tienda'],
 ['overview','Inicio','overview','Qué necesita atención y cómo va la tienda'],
 ['games','Juegos','games','Crear y administrar juegos'],
 ['offers','Ofertas','offers','Precios y productos'],
 ['orders','Pedidos','orders','Compras y entregas'],
 ['customers','Clientes','customers','Cuentas y seguridad'],
 ['staff','Trabajadores','customers','Accesos, capital y ganancias del equipo'],
 ['resellers','Revendedores','resellers','Planes y depósitos'],
 ['payments','Pagos y tasas','payments','Configuración comercial'],
 ['centralone','Central One','centralone','Integración proveedor'],
 ['rewards','Promociones','offers','Cupones y descuentos'],
 ['partnerapi','API de socios','centralone','Claves y documentación'],
 ['reviews','Reseñas','customers','Opiniones verificadas'],
 ['sales','Análisis','payments','Ventas y margen estimado'],
 ...(!WORKER_MODE?[['finances','Caja y finanzas','payments','Saldos, ingresos y gastos de la tienda']]:[]),
 ['movements','Movimientos','payments','Pedidos y avisos de cobro'],
 ['traffic','Visitas','overview','Personas y páginas vistas']
];
const GROUPS=[
 ['overview','Resumen','overview',['overview','sales','traffic','marketing']],
 ['orders','Operaciones','orders',['orders','movements','chat']],
 ['games','Catálogo','games',['games','offers','rewards']],
 ['customers','Personas','customers',['customers','resellers','staff','reviews']],
 ['payments','Ajustes','payments',WORKER_MODE?['payments','centralone','partnerapi']:['payments','centralone','partnerapi','finances']]
];
const groupFor=page=>GROUPS.find(g=>g[3].includes(page))||GROUPS[0];
let activeSubnavGroup='overview';
let subnavOpen=false;
function renderBottomNavigation(){
 const nav=$('rs-admin-bottom-nav'),sub=$('rs-admin-subnav');if(!nav||!sub)return;
 nav.innerHTML=GROUPS.map(g=>'<button type="button" class="rs-bottom-tab '+(activeSubnavGroup===g[0]?'active':'')+'" data-admin-group="'+g[0]+'" aria-controls="rs-admin-subnav" aria-expanded="'+(subnavOpen&&activeSubnavGroup===g[0])+'"><span>'+ico(g[2])+'</span><small>'+esc(g[1])+'</small></button>').join('');
 const group=GROUPS.find(g=>g[0]===activeSubnavGroup)||GROUPS[0];
 const categories={overview:'notes',orders:'orders,dls',chat:'support',movements:'messages',resellers:'deposits'};
 sub.innerHTML='<div class="rs-subnav-sheet"><span class="rs-subnav-handle" aria-hidden="true"></span><div class="rs-subnav-header"><div><small>SECCIONES DE</small><strong>'+esc(group[1])+'</strong></div><button type="button" class="rs-subnav-close" data-subnav-close aria-label="Cerrar submenú">×</button></div><div class="rs-subnav-items">'+group[3].map(id=>{const m=MENU.find(x=>x[0]===id);return m?'<button type="button" class="rs-subnav-item '+(S.page===id?'active':'')+'" data-page="'+id+'"><span>'+ico(m[2])+'</span><b>'+esc(m[1])+'</b>'+adminWorkBadge(categories[id]||'')+'<i aria-hidden="true">›</i></button>':''}).join('')+'</div></div>';
 sub.classList.toggle('is-open',subnavOpen);
 sub.hidden=!subnavOpen;
 sub.setAttribute('aria-hidden',String(!subnavOpen));
}
 const S={client:null,user:null,page:'overview',busy:false,rememberSession:true,ordersHistory:true,orderViewFilter:'all',cache:{},search:'',offerSearch:'',editingGameId:null,gameFilter:'all',offerFilter:'all',coFilter:'',coKind:'all',product:null,offerMode:'manual',bulkNotice:'',bulkFamily:'',regionGame:'',regionName:'',regionMarginPct:null,orderAlertTimer:null,orderAlertBusy:false,orderAlerts:{orders:[],pendingCount:0},notifyOrdersEnabled:false};
function flash(message,error=false){
 const el=$('notify');el.textContent=String(message||'');el.classList.toggle('error',error);el.hidden=false;
 clearTimeout(flash.timer);flash.timer=setTimeout(()=>el.hidden=true,5000);
}
function guarded(err){flash(err?.message||String(err)||'No se pudo realizar esta operación',true)}
function phoneAlias(value){
 const digits=String(value||'').replace(/\D/g,'');
 if(!/^[1-9]\d{7,14}$/.test(digits))throw Error('Introduce un número con prefijo internacional válido.');
 return (digits.startsWith('53')&&digits.length===10?'cu':'tel')+digits+'@refillshop.pages.dev';
}
async function request(path,options={}){
 if(WORKER_MODE)return window.RefillsWorker.request(path,options);
 const service=options.service==='staff'?'rs40-staff':options.service==='reseller'?'rs12-reseller':options.service==='engagement'?'rs15-engagement':options.service==='reviews'?'rs23-reviews':options.service==='support'?'rs32-support':options.service==='traffic'?'rs29-traffic':'rs10-api';
 const session=(await S.client.auth.getSession()).data.session;
 if(!session?.access_token)throw Error('Tu sesión terminó. Inicia sesión otra vez.');
 const headers={'Accept':'application/json','apikey':KEY,'Authorization':'Bearer '+session.access_token};
 if(options.body!==undefined)headers['Content-Type']='application/json';
 let res;
 try{res=await fetch(SB+'/functions/v1/'+service+path,{method:options.method||'GET',headers,body:options.body===undefined?undefined:JSON.stringify(options.body),cache:'no-store'});}
 catch{throw Error('No se pudo conectar con Supabase. Comprueba tu conexión y vuelve a intentarlo.');}
 const type=res.headers.get('content-type')||'';
 if(options.blob){if(!res.ok)throw Error('No se pudo abrir el comprobante.');return res.blob()}
 if(!type.includes('application/json'))throw Error('El servidor devolvió una respuesta inesperada (HTTP '+res.status+').');
 const json=await res.json();
 if(!res.ok){const err=Error(json.error||json.message||'Error del servidor HTTP '+res.status);err.status=res.status;throw err}
 return json;
}
const AUTH_KEYS=['refills_shop_supabase_session_v1','sb-kcgjlnymhmxylrjchcvl-auth-token'];
let adminSession=null,refreshInFlight=null,sessionCheckedAt=-Infinity;
function readAdminSession(){
 for(const storage of [localStorage,sessionStorage]){
  for(const key of AUTH_KEYS){try{const raw=JSON.parse(storage.getItem(key)||'null');const v=raw?.currentSession||raw?.session||raw;if(v?.access_token&&v?.refresh_token){S.rememberSession=storage===localStorage;return v}}catch{}}
 }
 return null;
}
function persistAdminSession(data){
 if(!data?.access_token||!data?.refresh_token)throw Error('Respuesta de sesión inválida.');
 adminSession=data;sessionCheckedAt=performance.now();
 try{const store=S.rememberSession?localStorage:sessionStorage,other=S.rememberSession?sessionStorage:localStorage;for(const key of AUTH_KEYS){store.setItem(key,JSON.stringify(data));other.removeItem(key)}localStorage.setItem('refills_shop_remember_session',String(S.rememberSession))}catch{}
 return data;
}
function clearAdminSession(){
 adminSession=null;sessionCheckedAt=-Infinity;for(const storage of [localStorage,sessionStorage])for(const key of AUTH_KEYS)try{storage.removeItem(key)}catch{}
}
async function adminAuth(path,{method='GET',body,token}={}){
 const headers={apikey:KEY,Accept:'application/json'};if(token)headers.Authorization='Bearer '+token;if(body!==undefined)headers['Content-Type']='application/json';
 let r;try{r=await fetch(SB+'/auth/v1'+path,{method,headers,body:body===undefined?undefined:JSON.stringify(body),cache:'no-store',credentials:'omit'})}catch{throw Error('No se pudo conectar con el servicio de cuentas. Comprueba Internet y reintenta.')}
 const data=await r.json().catch(()=>({}));
 if(!r.ok){const e=Error(data.msg||data.message||data.error_description||'No se pudo validar la sesión.');e.status=r.status;throw e}return data;
}
async function refreshAdminSession(){
 if(refreshInFlight)return refreshInFlight;
 refreshInFlight=(async()=>{const latest=readAdminSession()||adminSession;if(!latest?.refresh_token)throw Error('Inicia sesión con tu cuenta Refills Shop.');try{return persistAdminSession(await adminAuth('/token?grant_type=refresh_token',{method:'POST',body:{refresh_token:latest.refresh_token}}))}catch(e){if([400,401,403].includes(e.status))clearAdminSession();throw e}})().finally(()=>refreshInFlight=null);
 return refreshInFlight;
}
async function checkedAdminUser(){
 adminSession=readAdminSession()||adminSession;if(!adminSession)throw Error('Inicia sesión con tu cuenta Refills Shop.');
 try{const user=await adminAuth('/user',{token:adminSession.access_token});sessionCheckedAt=performance.now();return user}catch(e){if(e.status!==401&&e.status!==403)throw e;const renewed=await refreshAdminSession();const user=await adminAuth('/user',{token:renewed.access_token});sessionCheckedAt=performance.now();return user}
}
function createAdminClient(){
 return {auth:{
  async getSession(){const stored=readAdminSession();if(stored&&stored.access_token!==adminSession?.access_token){adminSession=stored;sessionCheckedAt=-Infinity}if(adminSession&&performance.now()-sessionCheckedAt>240000)await checkedAdminUser();return {data:{session:adminSession}}},
  async getUser(){return {data:{user:await checkedAdminUser()}}},
  async signInWithPassword({email,password}){try{const data=await adminAuth('/token?grant_type=password',{method:'POST',body:{email,password}});persistAdminSession(data);return {data:{session:data,user:data.user},error:null}}catch(error){return {error}}},
  async signOut(){const current=adminSession||readAdminSession();try{if(current?.access_token)await adminAuth('/logout?scope=local',{method:'POST',token:current.access_token})}catch{}finally{clearAdminSession()}}
 }};
}
async function verifyAdmin(){
 if(WORKER_MODE)return window.RefillsWorker.verify();
 const user=(await S.client.auth.getUser()).data.user;
 if(!user)throw Error('Necesitas iniciar sesión.');
 await request('/admin/session');
 S.user=user;return true;
}
function pageFromHash(){const page=location.hash.replace(/^#/,'').split('?')[0];return MENU.some(m=>m[0]===page)?page:'overview'}
function showLogin(message){
 if(S.supportAlertsTimer){clearInterval(S.supportAlertsTimer);S.supportAlertsTimer=null}
 if(S.availabilityTimer){clearInterval(S.availabilityTimer);S.availabilityTimer=null}
 S.user=null;if(S.providerTimer){clearInterval(S.providerTimer);S.providerTimer=null}if(S.orderAlertTimer){clearInterval(S.orderAlertTimer);S.orderAlertTimer=null}if(reviewAlertTimer){clearInterval(reviewAlertTimer);reviewAlertTimer=null}$('auth-shell').hidden=false;$('console').hidden=true;
 const form=$('admin-login');const embedded=/\bwv\b/i.test(navigator.userAgent)||new URLSearchParams(location.search).get('app')==='adm';if(form){form.hidden=!embedded;form.elements.rememberSession.checked=true}const help=$('auth-help');if(help)help.textContent=embedded?'Usa la misma cuenta de Refills Shop. No necesitas otra contraseña.':'Entra con tu cuenta en la tienda. Si ya tienes sesión, vuelve a abrir el ADM. No hay una contraseña separada.';
 if(message)flash(message,true);
}
setInterval(()=>{if(S.user&&S.page==='chat'&&document.visibilityState==='visible'&&!S.busy)void load('chat')},12000);
function showConsole(){
 if(WORKER_MODE)return window.RefillsWorker.showConsole();
 $('auth-shell').hidden=true;$('console').hidden=false;
 $('whoami').textContent='Dayron · Dueño';startWorkAlerts();
 S.page=pageFromHash();renderMenu();navigate(S.page,true);startAdminOrderAlerts();startSupportAlerts();startReviewAlerts();if(S.availabilityTimer)clearInterval(S.availabilityTimer);void rsAdminPresence();S.availabilityTimer=setInterval(()=>{if(S.user)void rsAdminPresence()},30000);
}
function startSupportAlerts(){
 if(S.supportAlertsTimer)clearInterval(S.supportAlertsTimer);
 let previous=null;
 S.supportAlertsTimer=setInterval(async()=>{
  if(!S.user||document.visibilityState!=='visible')return;
  try{const rows=(await request('/admin',{service:'support'})).threads||[];
   S.supportUnread=rows.reduce((n,t)=>n+Number(t.unread||0),0);renderMenu();const current=new Map(rows.filter(t=>t.status==='open').map(t=>[t.id,t.updated_at]));
   if(previous){const changed=rows.filter(t=>t.status==='open'&&previous.get(t.id)!==t.updated_at);if(changed.length&&S.page!=='chat')flash(changed.length+' '+(changed.length===1?'conversación nueva':'conversaciones nuevas')+' en Soporte.');}
   previous=current;
  }catch{}
 },30000);
}

let reviewAlertTimer=null,reviewAlertBusy=false;
async function pollReviewAlerts(){
 if(!S.user||reviewAlertBusy)return;
 reviewAlertBusy=true;
 try{
  const data=await request('/admin',{service:'reviews'}),rows=Array.isArray(data.reviews)?data.reviews:[];
  const newest=rows.reduce((best,row)=>!best||Date.parse(row.created_at||0)>Date.parse(best.created_at||0)?row:best,null);
  const latestAt=newest?Date.parse(newest.created_at||'')||0:0,key='rs_review_seen_at_'+S.user.id;
  let raw=null,saved=0;try{raw=localStorage.getItem(key);saved=Number(raw||0)||0}catch{}
  if(raw===null){try{localStorage.setItem(key,String(latestAt))}catch{};return}
  const fresh=rows.filter(row=>(Date.parse(row.created_at||'')||0)>saved);if(!fresh.length)return;
  const maxAt=Math.max(saved,...fresh.map(row=>Date.parse(row.created_at||'')||0));try{localStorage.setItem(key,String(maxAt))}catch{}
  const latest=fresh.sort((a,b)=>(Date.parse(b.created_at||'')||0)-(Date.parse(a.created_at||'')||0))[0],rating=Number(latest.rating)||0;
  const title=rating>=4?'Nueva reseña positiva':'Nueva reseña',message=(latest.display_name||'Un cliente')+' dejó una valoración de '+rating+'/5.';
  flash(title+': '+message);
  if(typeof Notification!=='undefined'&&Notification.permission==='granted'){try{const n=new Notification('REFILLS SHOP · '+title,{body:message,icon:'/REFILLSHOP/assets/refills-icon.png',tag:'rs-review-'+latest.id});n.onclick=()=>{window.focus();navigate('reviews');n.close()}}catch{}}
  if(S.page==='reviews'&&!S.busy)await load('reviews');
 }catch{}
 finally{reviewAlertBusy=false}
}
function startReviewAlerts(){if(reviewAlertTimer)clearInterval(reviewAlertTimer);void pollReviewAlerts();reviewAlertTimer=window.setInterval(()=>{if(S.user&&document.visibilityState==='visible')void pollReviewAlerts()},45000)}

function adminWorkBadge(names){const n=names.split(',').reduce((s,k)=>s+(window.RSWorkAlerts?.badge(k)||0),0);return n?'<b class="work-badge" aria-label="'+n+' pendientes">'+(n>99?'99+':n)+'</b>':''}
function updateMobileDockBadges(){
 const mapping={overview:'notes',orders:'orders,dls,support,messages',games:'',customers:'deposits',payments:'devices,methods'};
 document.querySelectorAll('#rs-admin-bottom-nav [data-admin-group]').forEach(button=>{
  button.querySelector('.work-badge')?.remove();
  const keys=mapping[button.dataset.adminGroup];if(!keys)return;
  const count=keys.split(',').filter(Boolean).reduce((total,key)=>total+(window.RSWorkAlerts?.badge(key)||0),0);
  if(!count)return;
  const badge=document.createElement('b');badge.className='work-badge';badge.textContent=count>99?'99+':String(count);badge.setAttribute('aria-label',count+' pendientes');button.append(badge);
 });
}
function renderMenu(){
 const active=groupFor(S.page),badges={overview:'notes',orders:'orders,dls,support,messages',customers:'deposits',payments:'devices,methods'};
 const cats={overview:'notes',orders:'orders,dls',chat:'support',movements:'messages',resellers:'deposits'};
 const root=$('menu-groups');if(!root)return;
 root.innerHTML=GROUPS.map(g=>{
  const expanded=g[0]===active[0];
  const links=g[3].map(id=>{const m=MENU.find(x=>x[0]===id);return m?'<button type="button" class="menu-subitem '+(S.page===id?'active':'')+'" data-page="'+id+'">'+ico(m[2])+'<span>'+esc(m[1])+'</span>'+adminWorkBadge(cats[id]||'')+'</button>':''}).join('');
  return '<section class="menu-group '+(expanded?'is-open':'')+'"><button type="button" class="menu-group-toggle" data-menu-group="'+g[0]+'" aria-expanded="'+expanded+'">'+ico(g[2])+'<span>'+esc(g[1])+'</span>'+adminWorkBadge(badges[g[0]]||'')+'<i aria-hidden="true">⌄</i></button><div class="menu-subitems" '+(expanded?'':'hidden')+'>'+links+'</div></section>';
 }).join('');
 activeSubnavGroup=active[0];renderBottomNavigation();
 updateMobileDockBadges();
}
function startWorkAlerts(){
 if(!S.user||!window.RSWorkAlerts)return;
 window.RSWorkAlerts.start({userId:S.user.id,...(WORKER_MODE?{scope:'worker'}:{}),token:async()=>(await S.client.auth.getSession()).data.session?.access_token,onNotify:t=>flash(t),onChange:()=>renderMenu()});
}
window.addEventListener('rs-work-alerts-ready',()=>startWorkAlerts());
async function drawStaffAccess(){
 $('admin-view').innerHTML='<section class="rs-staff-console"><header class="rs-staff-intro"><span class="rs-staff-kicker">GESTIÓN DEL EQUIPO</span><h2>Trabajadores</h2><p>Controla los accesos, el capital que asignas y las ganancias generadas por cada persona.</p></header>'+
 '<section class="rs-staff-section rs-staff-finance"><div class="rs-staff-section-head"><div><h3>Capital y ganancias</h3><small>Consulta el dinero asignado, lo utilizado y lo que queda disponible. Cuando se agote, podrás asignar nuevo capital manualmente.</small></div><span class="rs-staff-section-icon">'+ico('payments')+'</span></div><div id="staffFinance" class="list"><p>Consultando cuentas…</p></div></section>'+
 '<details class="rs-staff-tools"><summary><span><b>Herramientas del equipo</b><small>Equipo · Agregar persona · Cobros · Permisos · Actividad</small></span><i>⌄</i></summary><div class="rs-staff-tools-body">'+
 '<details class="rs-staff-section"><summary><span><b>Equipo</b><small>Acceso y conexión de trabajadores</small></span><i>⌄</i></summary><div id="staffTeam" class="list"></div></details>'+
 '<details class="rs-staff-section"><summary><span><b>Agregar persona</b><small>Buscar cuenta y dar acceso</small></span><i>⌄</i></summary><form id="staffSearchForm" class="rs-staff-search-form"><label>Nombre o teléfono<input id="staffSearch" placeholder="Escribe para buscar…"></label><button class="btn primary">Buscar cuenta</button></form><div id="staffCandidates" class="list"></div></details>'+
 '<details class="rs-staff-section"><summary><span><b>Cobros</b><small>Editar los datos de recepción</small></span><i>⌄</i></summary><div id="staffPaymentEditor"></div></details>'+
 '<details class="rs-staff-section"><summary><span><b>Permisos</b><small>Elegir qué tareas puede realizar</small></span><i>⌄</i></summary><div id="staffPermissions" class="list"></div></details>'+
 '<details class="rs-staff-section"><summary><span><b>Actividad</b><small>Últimos cambios del equipo</small></span><i>⌄</i></summary><div id="staffAudit" class="list"></div></details></div></details></section>';
 $('staffSearchForm').onsubmit=e=>{e.preventDefault();void refreshStaffAccess()};
 await refreshStaffAccess();
}
async function refreshStaffAccess(){
 try{const term=$('staffSearch')?.value||'';
 const [x,team]=await Promise.all([term.trim()?request('/admin/staff/candidates?search='+encodeURIComponent(term),{service:'staff'}):Promise.resolve({people:[]}),request('/admin/staff',{service:'staff'})]);if(S.page!=='staff')return;
 const row=p=>'<article class="record"><div><strong>'+esc(p.name)+'</strong><p>'+esc(p.phone||'Sin teléfono')+'</p><span class="tag">'+(p.active?'Trabajador autorizado':'Sin acceso administrativo')+'</span></div><button class="btn '+(p.active?'secondary':'primary')+'" data-staff-access="'+esc(p.userId)+'" data-active="'+p.active+'">'+(p.active?'Retirar permiso':'Dar permiso de trabajador')+'</button></article>';
 $('staffCandidates').innerHTML=term.trim()?(x.people.map(row).join('')||'<p>No hay cuentas que coincidan. La persona debe registrarse primero.</p>'):'<p>Busca una cuenta por nombre o teléfono para concederle acceso. Tu equipo autorizado aparece abajo.</p>';
 $('staffTeam').innerHTML=team.staff.filter(p=>p.active).map(p=>(p.isOwner?'<article class="record"><strong>'+esc(p.name)+' · Dueño</strong></article>':row(p))+'<div class="surface section"><p>'+esc(p.isOwner?'Dueño de la tienda':'Trabajador')+' · '+(p.devices||[]).filter(d=>d.online).length+' teléfonos conectados · '+(p.paymentMethods||[]).filter(m=>m.active).length+' métodos activos</p>'+((p.devices||[]).map(d=>'<p>'+esc(d.label)+' · '+(d.online?'Conectado':d.active?'Sin señal reciente':'Desvinculado')+' · '+date(d.last_seen_at)+'</p>').join('')||'<p>Sin teléfono vinculado</p>')+'</div>').join('')||'<p>Aún no hay trabajadores autorizados.</p>';
 drawStaffPaymentEditor(team.staff);drawStaffPermissions(team.staff);void refreshStaffFinance();void loadStaffAudit();
 document.querySelectorAll('[data-staff-access]').forEach(btn=>btn.onclick=async()=>{btn.disabled=true;try{await request('/admin/staff/'+(btn.dataset.active==='true'?'revoke':'grant'),{service:'staff',method:'POST',body:{userId:btn.dataset.staffAccess}});flash('Permiso actualizado.');await refreshStaffAccess()}catch(e){guarded(e)}finally{btn.disabled=false}});
 }catch(e){guarded(e)}
}
function drawStaffPaymentEditor(staff){
 const box=$('staffPaymentEditor');if(!box)return;const workers=staff.filter(p=>p.active);
 if(!workers.length){box.innerHTML='<p>No hay cuentas autorizadas.</p>';return}
 box.innerHTML='<form id="staffPaymentForm" class="form-grid"><label>Cuenta autorizada<select id="staffPaymentUser" name="userId">'+workers.map(p=>'<option value="'+esc(p.userId)+'">'+esc(p.name)+(p.isOwner?' · Dueño':'')+'</option>').join('')+'</select></label><label>Método<select name="method" id="staffPaymentMethod"><option value="mobile">Saldo móvil</option><option value="wallet">MiTransfer</option><option value="card">Transfermóvil · Tarjeta</option></select></label><label>Titular<input name="receiverName" required maxlength="100"></label><label id="workerPhoneField">Número receptor<input name="receiverPhone" inputmode="numeric" maxlength="12"></label><label id="workerCardField">Tarjeta<input name="receiverAccount" inputmode="numeric" maxlength="24"></label><label id="workerConfirmField">Número de confirmación<input name="confirmationPhone" inputmode="numeric" maxlength="8"></label><label class="check wide"><input name="active" type="checkbox"> Habilitar nuevos cobros</label><label class="check wide"><input type="checkbox" required id="staffDataConfirmed"> He confirmado estos datos con el titular.</label><div class="form-actions wide"><button class="btn primary">Guardar datos del trabajador</button></div></form>';
 const f=$('staffPaymentForm'),populate=()=>{const p=workers.find(p=>p.userId===f.elements.userId.value),m=p?.paymentMethods?.find(m=>m.payment_method===f.elements.method.value)||{};
 for(const [field,key]of Object.entries({receiverName:'receiver_name',receiverPhone:'receiver_phone',receiverAccount:'receiver_account',confirmationPhone:'confirmation_phone'}))f.elements[field].value=m[key]||'';
 f.elements.active.checked=!!m.active;$('staffDataConfirmed').checked=false;const card=f.elements.method.value==='card';$('workerPhoneField').hidden=card;$('workerCardField').hidden=!card;$('workerConfirmField').hidden=!card;f.elements.receiverPhone.required=!card;f.elements.receiverAccount.required=card;f.elements.confirmationPhone.required=card;};
 $('staffPaymentUser').onchange=populate;$('staffPaymentMethod').onchange=populate;populate();
 f.onsubmit=async e=>{e.preventDefault();const b=f.querySelector('button');b.disabled=true;try{const d=Object.fromEntries(new FormData(f));await request('/admin/staff/payment-methods',{service:'staff',method:'POST',body:{...d,active:f.elements.active.checked}});flash('Datos del trabajador guardados y sincronizados.');await refreshStaffAccess()}catch(e){guarded(e)}finally{b.disabled=false}};
}
function drawStaffPermissions(staff){
 const box=$('staffPermissions');if(!box)return;const flags=[['orders','Ver todos los pedidos'],['customers','Consultar clientes'],['support','Atender conversaciones e imágenes'],['fulfill','Entregar pedidos pagados, PIN y gestionar Dream League Soccer']];
 box.innerHTML=staff.filter(p=>!p.isOwner).map(p=>'<form class="record" data-staff-permissions="'+esc(p.userId)+'"><div><h3>'+esc(p.name)+'</h3><small>'+(p.active?'Acceso activo':'Acceso retirado')+'</small>'+flags.map(([key,label])=>'<label class="check"><input name="'+key+'" type="checkbox" '+(p.permissions?.[key]===true?'checked':'')+'>'+label+'</label>').join('')+'</div><button class="btn primary">Guardar funciones</button></form>').join('')||'<p>Concede primero permiso a una cuenta registrada.</p>';
 box.querySelectorAll('[data-staff-permissions]').forEach(f=>f.onsubmit=async e=>{e.preventDefault();const b=f.querySelector('button'),permissions={};for(const [key]of flags)permissions[key]=f.elements[key].checked;b.disabled=true;try{await request('/admin/staff/permissions',{service:'staff',method:'POST',body:{userId:f.dataset.staffPermissions,permissions}});flash('Funciones del trabajador actualizadas.');await loadStaffAudit()}catch(e){guarded(e)}finally{b.disabled=false}});
}
let staffFinanceWorkerId='';
async function refreshStaffFinance(workerId=staffFinanceWorkerId){
 const box=$('staffFinance');if(!box)return;
 try{
  const data=await request('/admin/staff/finance',{service:'staff'});
  if(S.page!=='staff'||!$('staffFinance'))return;
  const workers=(data.workers||[]).filter(x=>!x.isOwner&&x.active);
  if(!workers.length){box.innerHTML='<div class="rs-fc-empty"><b>No hay trabajadores activos</b><span>Añade una persona al equipo para comenzar a asignar capital y controlar sus ganancias.</span></div>';return}
  const chosen=workerId?workers.find(x=>x.userId===workerId):workers.find(x=>x.userId===staffFinanceWorkerId)||workers[0];if(!chosen)return;
  staffFinanceWorkerId=chosen.userId;
  const detail=await request('/admin/staff/finance?workerId='+encodeURIComponent(chosen.userId),{service:'staff'});
  const store=await publicStorefront().catch(()=>({}));if(S.page!=='staff'||!$('staffFinance'))return;
  const ledger=detail.ledger||[],buy=Number(store?.config?.buySmPerUsdt||0),cupRate=Number(store?.config?.cupPerSm||0);
  const n=v=>Math.max(0,Number(v)||0),fmt=v=>usd(n(v))+' USDT';
  const equiv=v=>buy>0&&cupRate>0?'<small class="rs-fc-equivalent">≈ '+Math.ceil(n(v)*buy).toLocaleString('es-ES')+' SM · '+Math.ceil(n(v)*buy*cupRate).toLocaleString('es-ES')+' CUP</small>':'<small class="rs-fc-equivalent">Configura las tasas globales para ver SM y CUP</small>';
  const assigned=n(chosen.capitalAddedUsdt),removed=n(chosen.capitalRemovedUsdt),remaining=n(chosen.creditRemainingUsdt),used=Math.max(0,assigned-removed-remaining);
  const cost=n(chosen.creditSoldUsdt),sold=n(chosen.salesUsdt),due=n(chosen.workerEarningsDueUsdt),paid=n(chosen.workerPayoutUsdt),profit=n(chosen.workerProfitUsdt);
  const progress=assigned>0?Math.min(100,used/Math.max(1,assigned-removed)*100):0,margin=Math.max(0,sold-cost);
  const state=remaining>0?'<span class="rs-fc-state is-active"><i></i>Capital disponible</span>':'<span class="rs-fc-state is-empty"><i></i>Sin capital disponible</span>';
  const workersNav=workers.map(w=>'<button type="button" class="rs-fc-worker '+(w.userId===chosen.userId?'is-selected':'')+'" data-finance-worker="'+esc(w.userId)+'"><span class="rs-fc-avatar">'+esc(String(w.name||'T').trim().slice(0,1).toUpperCase())+'</span><span class="rs-fc-worker-name"><b>'+esc(w.name||'Trabajador')+'</b><small>'+fmt(w.creditRemainingUsdt)+' disponibles</small></span><span class="rs-fc-worker-profit">'+fmt(w.workerEarningsDueUsdt)+' pendiente</span></button>').join('');
  const value=(label,amount,meaning,kind='')=>'<article class="rs-fc-value '+kind+'"><span>'+label+'</span><strong>'+fmt(amount)+'</strong>'+equiv(amount)+'<small>'+meaning+'</small></article>';
  const bar=(label,amount,max,kind)=>'<div class="rs-fc-bar-row"><div><span>'+label+'</span><b>'+fmt(amount)+'</b></div><div class="rs-fc-bar-track"><i class="'+kind+'" style="width:'+(max>0?Math.min(100,amount/max*100):0)+'%"></i></div></div>';
  const actions='<form id="staffFinanceForm" class="rs-fc-action"><div class="rs-fc-action-heading"><div><small>CONTROL DE CAPITAL</small><b>Registrar operación</b><span>Los cambios quedan guardados en el historial financiero del trabajador.</span></div><span class="rs-fc-action-mark">↗</span></div><div class="rs-fc-action-fields"><label>Tipo de operación<select name="action"><option value="capital_add">＋ Entregar capital</option><option value="capital_remove">− Retirar capital sin utilizar</option><option value="worker_payout">✓ Pagar ganancias</option></select><small>Solo se puede retirar capital que todavía no se haya utilizado.</small></label><label>Importe en USDT<input name="amount" type="number" min="0.01" max="100000" step="0.01" required placeholder="Ej. 3.00"><small id="rsFcAmountHelp">Indica cuánto capital vas a asignar.</small></label><label class="rs-fc-note">Descripción del movimiento<input name="note" maxlength="200" minlength="3" required placeholder="Ej. capital inicial"><small>Quedará visible en el historial.</small></label><button class="btn primary" type="submit">Confirmar operación</button></div><div class="rs-fc-quick"><span>Importes rápidos</span><button type="button" data-fc-amount="1">1 USDT</button><button type="button" data-fc-amount="2">2 USDT</button><button type="button" data-fc-amount="3">3 USDT</button><button type="button" data-fc-amount="5">5 USDT</button></div></form>';
  const labels={capital_add:'Capital entregado',capital_remove:'Capital retirado',sale:'Venta completada',supplier_cost:'Costo de proveedor',owner_commission:'Comisión del dueño',commission_paid:'Comisión recibida',worker_payout:'Ganancia pagada',sale_reversal:'Venta anulada',supplier_cost_reversal:'Costo revertido',commission_reversal:'Comisión revertida'};
  const rows=ledger.slice(0,15).map(x=>'<article class="rs-fc-ledger-row"><span class="rs-fc-ledger-icon">'+(String(x.entry_type).includes('remove')?'−':String(x.entry_type).includes('payout')?'✓':String(x.entry_type)==='sale'?'↗':'+')+'</span><span class="rs-fc-ledger-copy"><b>'+esc(labels[x.entry_type]||'Movimiento')+'</b><small>'+esc(x.note||'Sin descripción')+' · '+date(x.created_at)+'</small></span><strong>'+fmt(x.amount_usdt)+'</strong></article>').join('')||'<div class="rs-fc-empty">Todavía no hay movimientos registrados.</div>';
  box.innerHTML='<div class="rs-fc-layout"><aside class="rs-fc-people"><div class="rs-fc-section-title"><div><small>EQUIPO</small><b>Cuentas de trabajo</b><span>'+workers.length+' trabajadores activos</span></div></div><div class="rs-fc-people-list">'+workersNav+'</div></aside><div class="rs-fc-main"><section class="rs-fc-overview"><div class="rs-fc-person-head"><div><small>RESUMEN FINANCIERO · CUENTA DE TRABAJO</small><h3>'+esc(chosen.name||'Trabajador')+'</h3><p>Seguimiento del capital, las ventas y las ganancias de esta cuenta.</p></div>'+state+'</div><div class="rs-fc-hero"><div class="rs-fc-hero-balance"><small>CAPITAL DISPONIBLE AHORA</small><strong>'+fmt(remaining)+'</strong>'+equiv(remaining)+'</div><div class="rs-fc-hero-side"><div><span>Capital entregado</span><b>'+fmt(assigned)+'</b></div><div><span>Capital utilizado</span><b>'+fmt(used)+'</b></div><div><span>Ganancia por pagar</span><b>'+fmt(due)+'</b></div></div></div><div class="rs-fc-progress"><div class="rs-fc-progress-labels"><b>Uso del capital</b><strong>'+progress.toFixed(0)+' %</strong></div><div class="rs-fc-progress-track"><i style="width:'+progress+'%"></i></div><small>'+fmt(used)+' utilizados de '+fmt(Math.max(0,assigned-removed))+' asignados netos.</small></div><div class="rs-fc-values">'+value('Capital asignado',assigned,'Total entregado por el dueño.')+value('Capital disponible',remaining,'Saldo que todavía puede utilizar.','is-highlight')+value('Capital utilizado',used,'Capital consumido en recargas completadas.')+value('Costo de proveedor',cost,'Costo de las recargas registradas.')+value('Ventas realizadas',sold,'Importe total vendido por esta cuenta.')+value('Diferencia ventas − costo',margin,'Referencia informativa; no sustituye la ganancia liquidada.')+value('Ganancia generada',profit,'Ganancia acumulada registrada.')+value('Ganancia pendiente',due,'Importe que todavía falta pagar.','is-profit')+value('Ganancia pagada',paid,'Importe ya liquidado al trabajador.')+'</div><div class="rs-fc-insights"><section><div class="rs-fc-chart-title"><b>Capital de trabajo</b><small>Disponible frente a utilizado</small></div>'+bar('Disponible',remaining,Math.max(assigned-removed,remaining),'available')+bar('Utilizado',used,Math.max(assigned-removed,remaining),'used')+'</section><section><div class="rs-fc-chart-title"><b>Resultado de actividad</b><small>Ventas frente al costo del proveedor</small></div>'+bar('Ventas',sold,Math.max(sold,cost),'sales')+bar('Costo',cost,Math.max(sold,cost),'used')+'<p>La diferencia es orientativa y puede no coincidir con la ganancia pendiente.</p></section></div><p class="rs-fc-rate-note">Tasas actuales: 1 USDT = '+(buy>0?buy.toLocaleString('es-ES')+' SM':'—')+' · 1 SM = '+(cupRate>0?cupRate.toLocaleString('es-ES')+' CUP':'—')+'. Las equivalencias son aproximadas.</p></section>'+actions+'<details class="rs-fc-history" open><summary><span><b>Historial de operaciones</b><small>'+ledger.length+' movimientos recientes · capital, ventas y pagos</small></span><i>⌄</i></summary><div class="rs-fc-ledger">'+rows+'</div></details></div></div>';
  box.querySelectorAll('[data-finance-worker]').forEach(b=>b.onclick=()=>void refreshStaffFinance(b.dataset.financeWorker));
  box.querySelectorAll('[data-fc-amount]').forEach(b=>b.onclick=()=>{const input=$('staffFinanceForm')?.elements?.amount;if(input){input.value=b.dataset.fcAmount;input.dispatchEvent(new Event('input',{bubbles:true}));}});
  const form=$('staffFinanceForm');if(form){const op=form.elements.action,help=$('rsFcAmountHelp');op.onchange=()=>{if(help)help.textContent=op.value==='capital_add'?'Indica cuánto capital vas a asignar.':op.value==='capital_remove'?'Máximo disponible para retirar: '+fmt(remaining)+'.':'Máximo pendiente por pagar: '+fmt(due)+'.';form.elements.amount.max=op.value==='capital_remove'?String(remaining):op.value==='worker_payout'?String(due):'100000';};op.dispatchEvent(new Event('change'));form.onsubmit=async e=>{e.preventDefault();const btn=form.querySelector('button[type="submit"]');const amount=Number(form.elements.amount.value);if(op.value==='capital_remove'&&amount>remaining){flash('No puedes retirar más capital del que está disponible.');return}if(op.value==='worker_payout'&&amount>due){flash('El importe supera la ganancia pendiente.');return}btn.disabled=true;try{await request('/admin/staff/finance',{service:'staff',method:'POST',body:{workerId:chosen.userId,action:op.value,amount,note:form.elements.note.value.trim()}});flash('Operación financiera guardada.');await refreshStaffFinance(chosen.userId)}catch(err){guarded(err)}finally{btn.disabled=false}}}
 }catch(err){box.innerHTML='<div class="rs-fc-empty is-error">'+esc(err.message||'No se pudo cargar el resumen financiero.')+'</div>'}
}
async function loadStaffAudit(){
 const box=$('staffAudit');if(!box)return;try{const x=await request('/admin/staff/audit',{service:'staff'});if(S.page!=='staff')return;const labels={'support_reply':'Respuesta al cliente','support_close':'Conversación resuelta','dls_accepted':'Solicitud DLS aceptada','dls_rejected':'Solicitud DLS rechazada sin pago','dls_completed':'Compra DLS registrada como completada','dls_remind':'Aviso DLS actualizado','permissions_changed':'Permisos actualizados','fulfill-order':'Envío de recarga solicitado','order-status':'Cambio de estado solicitado','pin/assign':'Entrega de PIN solicitada','reconcile-order':'Estado de entrega consultado','finance_commission_changed':'Porcentaje de comisión cambiado','finance_capital_add':'Capital asignado','finance_capital_remove':'Capital retirado','finance_commission_paid':'Comisión recibida','finance_worker_payout':'Ganancia pagada al trabajador'};
 box.innerHTML=x.events.map(e=>'<article class="record"><div><h3>'+esc(e.actor)+'</h3><p>'+esc(labels[e.action]||e.action)+'</p><small>'+date(e.created_at)+(e.details?.code?' · '+esc(e.details.code):'')+(e.details?.requestedStatus?' · '+esc(e.details.requestedStatus):'')+'</small></div></article>').join('')||'<p>Las nuevas acciones aparecerán aquí.</p>';}catch(e){box.textContent=e.message}
}
function navigate(page,first=false){document.body.classList.remove('rs-marketing-focus');
 if(!MENU.some(m=>m[0]===page))page='overview';
 activeSubnavGroup=groupFor(page)[0];
 if(S.page!==page){S.search='';S.offerSearch='';S.editingGameId=null}S.page=page;rsPaintAvailability();if(!first)history.replaceState(null,'','#'+page);
 renderMenu();
 const category={overview:'notes',orders:'orders',movements:'messages',chat:'support',resellers:'deposits'}[page];if(category)void window.RSWorkAlerts?.mark(category);
 const meta=MENU.find(m=>m[0]===page),group=groupFor(page);$('crumb-name').textContent=group[1];
 $('view-title').textContent=page==='overview'?'Resumen':meta[1];
 $('view-description').textContent=page==='overview'?'':meta[3];
 const searchId={orders:'filter-orders',customers:'filter-customers'}[page];
 const heading=document.querySelector('.heading-actions');
 if(heading){const showHeadingSearch=!!searchId&&page!=='orders';heading.innerHTML=showHeadingSearch?'<label class="rs-admin-compact-search"><span class="search-symbol" aria-hidden="true">'+ico('search')+'</span><input type="search" id="'+searchId+'" aria-label="Buscar en '+esc(meta[1])+'" placeholder="Buscar…" value="'+esc(page==='offers'?S.offerSearch:S.search)+'"></label>':'';heading.hidden=!showHeadingSearch;}
 $('view-eyebrow').textContent=meta[1];
 $('admin-view').innerHTML='<div class="surface loading">Consultando información de Refills Shop…</div>';
 load(page);
 if(window.innerWidth<740)window.scrollTo({top:0,behavior:'smooth'});
}
async function withBusy(task){
 if(S.busy)return;S.busy=true;
 try{await task()}catch(err){guarded(err)}
 finally{S.busy=false}
}
async function load(page=S.page){
 if(WORKER_MODE)return window.RefillsWorker.load(page);
 const loadId=(S.loadId||0)+1;S.loadId=loadId;const current=()=>S.page===page&&S.loadId===loadId;
 try{
  if(page==='staff')return current()?drawStaffAccess():undefined;
  if(page==='countries')return current()?drawCountries():undefined;
  if(page==='chat'){const [threads,conversation,templates]=await Promise.all([request('/admin',{service:'support'}),S.chatSelected?request('/admin/thread?id='+encodeURIComponent(S.chatSelected),{service:'support'}).catch(()=>null):Promise.resolve(null),request('/admin/templates',{service:'support'}).catch(()=>({templates:[]}))]);S.cache.chat={threads:threads.threads||[],conversation,templates:templates.templates||[]};S.supportUnread=(threads.threads||[]).reduce((n,t)=>n+Number(t.unread||0),0);renderMenu();return current()?drawChat():undefined;}
  if(page==='marketing'){const [sales,reviews,traffic]=await Promise.all([request('/admin/stats',{service:'engagement'}),request('/public',{service:'reviews'}),request('/admin',{service:'traffic'}).catch(()=>null)]);S.cache.marketing={sales,reviews:reviews.reviews||[],traffic};return current()?drawMarketing():undefined;}
  if(page==='overview'){
   const [overview,commerce,central,reseller,orders,sales,payEvents,cupEvents,traffic]=await Promise.all([
    request('/admin/overview'),request('/admin/commerce/settings'),request('/admin/centralone/status'),
    request('/admin/summary',{service:'reseller'}).catch(()=>({deposits:[],orders:[],memberships:[]})),
    request('/admin/orders').catch(()=>({orders:[]})),
    request('/admin/stats',{service:'engagement'}).catch(()=>null),request('/admin/refills-pay/events').catch(()=>null),request('/admin/refills-pay/cup-events').catch(()=>null),request('/admin',{service:'traffic'}).catch(()=>null)
   ]);
   Object.assign(S.cache,{overview,commerce,central,reseller,orders,sales,payEvents,cupEvents,traffic});return current()?drawOverview():undefined;
  }
  if(page==='traffic'){S.cache.traffic=await request('/admin',{service:'traffic'});return current()?drawTraffic():undefined;}
  if(page==='movements'){S.cache.teamTransfers=await request('/admin/transfers?limit=25',{service:'staff'});const [orders,payEvents,cupEvents,reseller]=await Promise.all([request('/admin/orders?limit=50&offset=0'),request('/admin/refills-pay/events').catch(()=>null),request('/admin/refills-pay/cup-events').catch(()=>null),request('/admin/summary',{service:'reseller'}).catch(()=>null)]);Object.assign(S.cache,{orders,payEvents,cupEvents,reseller});return current()?drawMovements():undefined;}
  if(page==='games'){
   const [x,o]=await Promise.all([request('/admin/games'),request('/admin/offers').catch(()=>({offers:[]}))]);S.cache.games=x.games||[];S.cache.offers=o.offers||[];
   return current()?drawGames():undefined;
  }
  if(page==='offers'){
   const [g,o,store,co,commerce]=await Promise.all([request('/admin/games'),request('/admin/offers'),publicStorefront(),request('/admin/centralone/catalog?kind=all&offset=0').catch(()=>({families:[],products:[]})),request('/admin/commerce/settings').catch(()=>({availability:{paused:true},acceptOrders:false}))]);
   S.cache.games=g.games||[];S.cache.offers=o.offers||[];S.cache.store=store;S.cache.commerce=commerce;
   S.cache.coFamilies=Array.isArray(co.families)?co.families:[];
   if(!S.cache.coProducts?.length)S.cache.coProducts=co.products||[];
   return current()?drawOffers():undefined;
  }
  if(page==='orders'){
   const [x,sm,cup]=await Promise.all([request(adminHistoryPath()),request('/admin/refills-pay/events').catch(()=>null),request('/admin/refills-pay/cup-events').catch(()=>null)]);if(!current())return;S.cache.orders=x;S.cache.orderPaymentMatches=[...(sm?.events||[]),...(cup?.events||[])];return current()?drawOrders():undefined;
  }
  if(page==='customers'){
   const x=await request('/admin/customers');S.cache.customers=x.clients||[];return current()?drawCustomers():undefined;
  }
  if(page==='resellers'){
   const x=await request('/admin/summary',{service:'reseller'});S.cache.reseller=x;return current()?drawResellers():undefined;
  }
  if(page==='payments'){S.cache.teamTransfers=await request('/admin/transfers?limit=25',{service:'staff'});
   const [s,store,commerce,crypto,payEvents,cupEvents]=await Promise.all([request('/admin/settings'),publicStorefront(),request('/admin/commerce/settings'),request('/admin/crypto/status'),request('/admin/refills-pay/events').catch(()=>null),request('/admin/refills-pay/cup-events').catch(()=>null)]);
   Object.assign(S.cache,{settings:s.config,store,commerce,crypto,payEvents,cupEvents});return current()?drawPayments():undefined;
  }
  if(page==='rewards'||page==='partnerapi'){S.cache.rewards=await request('/admin/rewards');if(current())return page==='partnerapi'?drawPartnerApi():drawRewards();return;}
   if(page==='reviews'){S.cache.reviews=await request('/admin',{service:'reviews'});return current()?drawReviews():undefined;}
   if(page==='sales'){const [sales,traffic]=await Promise.all([request('/admin/stats',{service:'engagement'}),request('/admin',{service:'traffic'}).catch(()=>null)]);Object.assign(S.cache,{sales,traffic});return current()?drawSales():undefined;}
   if(page==='finances'){S.cache.cash=await request('/admin/finance-cash');return current()?drawCash():undefined;}
  if(page==='centralone'){
   const [central,orderStatus,commerce]=await Promise.all([request('/admin/centralone/status'),request('/admin/centralone/orders/status'),request('/admin/commerce/settings')]);
   Object.assign(S.cache,{central,orderStatus,commerce});return current()?drawCentral():undefined;
  }
 }catch(err){if(!current())return;$('admin-view').innerHTML='<div class="surface section"><h2>No se pudo cargar este apartado</h2><p>'+esc(err.message)+'</p><button class="btn secondary" data-action="refresh">Reintentar</button></div>'}
}
async function publicStorefront(){
 const headers={'apikey':KEY,'Accept':'application/json'};
 const res=await fetch(SB+'/functions/v1/rs10-api/storefront',{headers,cache:'no-store'});
 const data=await res.json().catch(()=>({}));
 if(!res.ok)throw Error(data.error||'No se pudieron obtener las tasas de la tienda.');
 return data;
}
function drawPartnerApi(){
 const d=S.cache.rewards||{},allCoupons=d.coupons||[],coupons=allCoupons.filter(x=>x.active&&(!x.expires_at||Date.parse(x.expires_at)>Date.now())),expiredCoupons=allCoupons.filter(x=>x.active&&x.expires_at&&Date.parse(x.expires_at)<=Date.now()),keys=d.keys||[];
 $('admin-view').innerHTML='<section class="surface section"><div class="panel-head"><div><h2>Cupones vigentes · '+coupons.length+'</h2><small>El ganador semanal recibe un cupón personal de 8% durante 7 días. Los demás códigos se crean aquí.</small></div>'+ico('offers')+'</div><form id="reward-coupon-form" class="form-grid">'+field('Código (4–40 caracteres)','code','','text')+field('Descuento % (máx. 20)','percent',8,'number')+field('Usos totales','maxUses',1,'number')+field('Vigencia en días','days',7,'number')+'<div class="form-actions wide"><button class="btn primary" type="submit">Crear cupón</button></div></form><div class="spacing"></div>'+ (coupons.length?coupons.map(x=>'<div class="record spacer"><div><h3>'+esc(x.reward_week?'Código privado · '+x.code:x.code)+' · '+esc(x.percent)+'%</h3><small>'+(x.owner_id?'Asignado a '+esc(x.owner?.name||x.owner_id)+' · '+esc(x.owner?.phone||'')+' · ':'')+'Vence '+esc(new Date(x.expires_at).toLocaleDateString('es-CU',{timeZone:'America/Havana'}))+' · Máximo '+esc(x.max_uses)+' usos</small></div>'+tag(x.active?'Activo':'Desactivado',x.active?'good':'warn')+(x.active?'<button class="btn ghost small" data-action="disable-reward-coupon" data-code="'+esc(x.code)+'">Desactivar</button>':'')+'</div>').join(''):empty('Sin cupones','Crea una promoción.'))+'</section>'+(expiredCoupons.length?'<details class="rs-promo-history"><summary>Promociones vencidas · '+expiredCoupons.length+'</summary><div class="rs-promo-history-content">'+expiredCoupons.map(x=>'<article class="record"><div><strong>'+esc(x.code)+'</strong><small>Venció '+esc(new Date(x.expires_at).toLocaleString('es-CU',{timeZone:'America/Havana'}))+'</small></div>'+tag('Vencida','warn')+'</article>').join('')+'</div></details>':'')+'<div class="spacing"></div><section class="surface section"><div class="panel-head"><div><h2>API Refills Shop v1</h2><small>Clave de catálogo o clave de compra vinculada a un revendedor con wallet USDT.</small></div>'+ico('centralone')+'</div><p>GET <code style="overflow-wrap:anywhere">https://kcgjlnymhmxylrjchcvl.supabase.co/functions/v1/rs10-api/partner/v1/catalog</code></p><p>Authorization: Bearer TU_CLAVE_API</p><p><a href="/REFILLSHOP/api/" target="_blank" rel="noopener">Documentación de integración</a></p><form id="partner-key-form" class="form-grid">'+field('Nombre de distribuidor','label','','text')+field('ID de cuenta revendedor (opcional, habilita compras)','ownerId','','text')+'<div class="form-actions wide"><button class="btn primary" type="submit">Generar clave API</button></div></form><div id="partner-new-key" hidden></div><div class="spacing"></div>'+ (keys.length?keys.map(x=>'<div class="record spacer"><div><h3>'+esc(x.label)+'</h3><small>'+esc(x.scope==='reseller'?'Compras con wallet · '+(x.owner_id||''):'Solo lectura')+'</small></div>'+tag(x.active?'Activa':'Revocada',x.active?'good':'warn')+(x.active?'<button class="btn ghost small" data-action="revoke-partner-key" data-id="'+esc(x.id)+'">Revocar</button>':'')+'</div>').join(''):empty('Sin claves API','Genera una clave por distribuidor.'))+'</section>';
 $('admin-view').insertAdjacentHTML('afterbegin','<section class="surface section rs-announcement-admin"><div class="panel-head"><div><h2>Aviso para todos</h2><small>Publica una noticia de cupón, evento o cambio importante. Aparecerá en Inicio y en Novedades.</small></div>'+ico('alert')+'</div><form id="announcement-form" class="form-grid"><label class="wide">Título<input name="title" maxlength="100" minlength="5" placeholder="Ej.: Evento del fin de semana" required></label><label class="wide">Mensaje<textarea name="detail" maxlength="240" minlength="10" rows="3" placeholder="Explica claramente la promoción y su vigencia." required></textarea></label><button class="btn primary wide" type="submit">Publicar aviso</button></form></section><div class="spacing"></div><section class="surface section"><div class="panel-head"><div><h2>Ofertas relámpago y primera compra</h2><small>Publica un cupón temporal visible en Ofertas y novedades</small></div>'+ico('offers')+'</div><form id="rs-promo-form" class="form-grid">'+field('Código','code','','text')+field('Descuento % (máx. 20)','percent','','number')+field('Máximo de usos','maxUses',10,'number')+field('Duración en horas (1–720)','hours',24,'number')+'<label class="check wide"><input type="checkbox" name="firstPurchase"> Solo clientes que todavía no hayan pagado una compra</label><p class="footer-caption wide">Comprueba que el descuento no supere tu margen. No se crean descuentos hasta que guardes el cupón.</p><div class="form-actions wide"><button class="btn primary" type="submit">Publicar promoción</button></div></form></section><div class="spacing"></div>');
 const view=$('admin-view'),api=view.querySelector('#partner-key-form')?.closest('section');
 if(S.page==='partnerapi'){for(const child of [...view.children])if(child!==api)child.remove();}
 else {api?.remove();for(const child of [...view.children])if(child.classList.contains('spacing')&&!child.nextElementSibling)child.remove();}
}

function drawRewards(){
 const d=S.cache.rewards||{},all=d.coupons||[],now=Date.now();
 const active=all.filter(x=>x.active&&(!x.expires_at||Date.parse(x.expires_at)>now));
 const expired=all.filter(x=>x.active&&x.expires_at&&Date.parse(x.expires_at)<=now);
 $('admin-view').innerHTML='<section class="rs-cat-page rs-cat-promos"><header class="rs-cat-head"><div><span class="rs-cat-kicker">CATÁLOGO</span><h2>Promociones</h2><p>Cupones, descuentos temporales y avisos para tus clientes.</p></div></header>'+
 '<div class="rs-cat-promo-grid"><section class="rs-cat-panel"><div class="rs-cat-panel-title"><strong>Crear cupón</strong><small>Un código que el cliente introduce al comprar.</small></div><form id="reward-coupon-form" class="rs-cat-form"><label>Código<input name="code" minlength="4" maxlength="40" placeholder="Ej. REFILLS10" required></label><label>Descuento (%)<input name="percent" type="number" min="1" max="20" step="1" value="8" inputmode="numeric" required></label><label>Usos máximos<input name="maxUses" type="number" min="1" max="100000" value="10" inputmode="numeric" required></label><label>Vigencia (días)<input name="days" type="number" min="1" max="365" value="7" inputmode="numeric" required></label><button class="btn primary rs-cat-submit" type="submit">Crear cupón</button></form></section>'+
 '<section class="rs-cat-panel"><div class="rs-cat-panel-title"><strong>Descuento temporal</strong><small>Promoción relámpago o primera compra.</small></div><form id="rs-promo-form" class="rs-cat-form"><label>Código<input name="code" minlength="4" maxlength="40" placeholder="Ej. FLASH15" required></label><label>Descuento (%)<input name="percent" type="number" min="1" max="20" step="1" inputmode="numeric" required></label><label>Usos máximos<input name="maxUses" type="number" min="1" max="100000" value="10" inputmode="numeric" required></label><label>Duración (horas)<input name="hours" type="number" min="1" max="720" value="24" inputmode="numeric" required></label><label class="rs-cat-check"><input type="checkbox" name="firstPurchase"> Solo primera compra</label><button class="btn primary rs-cat-submit" type="submit">Publicar descuento</button></form></section></div>'+
 '<section class="rs-cat-panel"><div class="rs-cat-panel-title"><strong>Aviso para todos</strong><small>Mensaje visible en Inicio y Novedades.</small></div><form id="announcement-form" class="rs-cat-form"><label>Título<input name="title" maxlength="100" minlength="5" placeholder="Ej. Evento de fin de semana" required></label><label>Mensaje<textarea name="detail" maxlength="240" minlength="10" rows="3" placeholder="Describe el anuncio y su vigencia." required></textarea></label><button class="btn primary rs-cat-submit" type="submit">Publicar aviso</button></form></section>'+
 '<section class="rs-cat-panel"><div class="rs-cat-panel-title"><strong>Cupones activos</strong><small>'+active.length+' disponibles</small></div>'+(active.length?'<div class="rs-cat-list">'+active.map(x=>'<article class="rs-cat-item rs-cat-coupon"><div class="rs-cat-item-main"><strong>'+esc(x.code)+' · '+esc(x.percent)+'%</strong><small>'+esc(x.owner_id?'Personal · '+(x.owner?.name||'cliente')+' · ':'')+'Máx. '+esc(x.max_uses)+' usos · '+(x.expires_at?'Vence '+esc(new Date(x.expires_at).toLocaleDateString('es-ES')):'Sin fecha de vencimiento')+'</small></div><button class="btn danger" data-action="disable-reward-coupon" data-code="'+esc(x.code)+'">Desactivar</button></article>').join('')+'</div>':empty('Sin cupones activos','Crea un cupón para empezar.'))+'</section>'+
 (expired.length?'<details class="rs-cat-details"><summary>Promociones vencidas ('+expired.length+')</summary>'+expired.map(x=>'<article class="rs-cat-item"><div class="rs-cat-item-main"><strong>'+esc(x.code)+'</strong><small>Venció '+esc(new Date(x.expires_at).toLocaleDateString('es-ES'))+'</small></div>'+tag('Vencida','warn')+'</article>').join('')+'</details>':'')+
 '<p class="rs-cat-note">Antes de publicar un descuento, comprueba que el precio final cubra el costo del proveedor y tu margen.</p></section>';
}
function metric(label,value,subtitle,icon){return '<article class="surface metric"><div class="metric-header"><span class="metric-title">'+esc(label)+'</span><span class="metric-icon">'+ico(icon)+'</span></div><b>'+esc(value)+'</b><small>'+esc(subtitle)+'</small></article>'}
function empty(title,subtitle){return '<div class="empty">'+ico('orders')+'<b>'+esc(title)+'</b><small>'+esc(subtitle)+'</small></div>'}
function tag(text,type=''){return '<span class="pill '+type+'">'+esc(text)+'</span>'}
function status(value){
 const v=String(value||'pending').toLowerCase();
 const states={
  refunded:['Reembolsado','refund'],refund:['Reembolsado','refund'],
  completed:['Entregado','good'],complete:['Entregado','good'],fulfilled:['Entregado','good'],approved:['Entregado','good'],
  failed:['Fallido','bad'],rejected:['Rechazado','bad'],cancelled:['Cancelado','bad'],canceled:['Cancelado','bad'],
  processing:['En proceso','info'],partially_completed:['Parcial · en proceso','info'],uploading:['Enviando al proveedor','info'],in_progress:['En proceso','info'],
  paid:['Pagado · por entregar','paid'],pending:['Pendiente','warn'],awaiting_payment:['Esperando pago','warn']
 };
 const found=states[v]||([['refund','Reembolsado','refund'],['fail','Fallido','bad'],['cancel','Cancelado','bad'],['process','En proceso','info'],['complet','Entregado','good'],['deliver','Entregado','good']].find(([k])=>v.includes(k))||[]).slice(1);
 const label=found[0]||'Pendiente',tone=found[1]||'warn';
 return tag(label,tone);
}

const ADMIN_SEEN_ORDERS='refills_admin_seen_orders_v3',ADMIN_NOTIFY_PREF='refills_admin_notifications_v3';
function adminOrderAlertPanel(){
 const canNotify=typeof Notification!=='undefined',enabled=S.notifyOrdersEnabled&&canNotify&&Notification.permission==='granted';
 const pending=(S.orderAlerts.orders||[]).filter(o=>o.status==='pending').slice(0,6);
 return '<section class="surface section rs-order-alert-control"><div class="panel-head"><div><h2>Avisos de pedidos</h2><small>Se revisan cada 15 segundos mientras el panel está abierto.</small></div>'+ico('orders')+'</div>'
 +'<div class="rs-order-alert-row"><strong><span id="rs-admin-pending-number">'+Number(S.orderAlerts.pendingCount||0)+'</span> pedidos pendientes</strong><button type="button" class="btn '+(enabled?'secondary':'primary')+' small" data-action="'+(enabled?'disable-order-notifications':'enable-order-notifications')+'">'+(enabled?'Desactivar avisos':'Activar notificaciones')+'</button><button type="button" class="btn ghost small" data-action="check-new-orders">Actualizar</button></div>'
 +'<p class="footer-caption">'+(canNotify?(Notification.permission==='denied'?'Permisos bloqueados: actívalos en los ajustes del navegador.':enabled?'Notificaciones permitidas en este dispositivo.':'Pulsa Activar para solicitar permiso al navegador.'):'Este navegador no admite notificaciones de página.')+' Las alertas del sistema necesitan que este panel siga abierto; no son notificaciones push con la web cerrada.</p>'
 +'<div class="rs-urgent-orders" id="rs-admin-pending-list"><h3>Los últimos pendientes</h3>'+(pending.length?pending.map(o=>'<div class="rs-urgent-order"><div><strong>'+esc(o.game||'Recarga')+'</strong><small>'+esc(o.offer||'Oferta')+' · '+esc(o.code||'')+' · '+date(o.createdAt)+'</small></div>'+status(o.status)+'</div>').join(''):'<p class="footer-caption">Por ahora no hay pedidos pendientes nuevos.</p>')+'</div><button class="btn secondary small" type="button" data-page="orders">Revisar pedidos</button></section><div class="spacing"></div>';
}
function adminSaveSeen(ids){try{localStorage.setItem(ADMIN_SEEN_ORDERS,JSON.stringify({at:Date.now(),ids:ids.slice(0,80)}))}catch{}}
function adminReadSeen(){
 try{
  const x=JSON.parse(localStorage.getItem(ADMIN_SEEN_ORDERS)||'null');
  if(!x||!Array.isArray(x.ids)||!Number.isFinite(Number(x.at))||Date.now()-Number(x.at)>=86400000){
   localStorage.removeItem(ADMIN_SEEN_ORDERS);return null;
  }
  return x.ids.filter(v=>typeof v==='string').slice(0,80);
 }catch{try{localStorage.removeItem(ADMIN_SEEN_ORDERS)}catch{}return null}
}
async function adminPollOrders(visibleStatus=false){
 if(!S.user||S.orderAlertBusy)return;
 S.orderAlertBusy=true;
 try{
  if(Date.now()-Number(S.providerReconcileAt||0)>=60000){
   S.providerReconcileAt=Date.now();
   try{await request('/admin/reconcile-provider-orders',{method:'POST',body:{}})}catch(error){console.warn('Conciliación automática:',error?.message||error)}
  }
  const data=await request('/admin/order-alerts');
  const orders=Array.isArray(data.orders)?data.orders:[];
  const previous=adminReadSeen();
  const seen=new Set(previous||orders.map(o=>o.id));
  const added=previous?orders.filter(o=>o.id&&!seen.has(o.id)):[];
  const oldState=(S.orderAlerts.orders||[]).map(o=>o.id+':'+o.status).join(',');
  S.orderAlerts={orders,pendingCount:Number(data.pendingCount)||0};
  renderMenu();
  adminSaveSeen(orders.map(o=>o.id));
  if(S.notifyOrdersEnabled&&typeof Notification!=='undefined'&&Notification.permission==='granted'){
   for(const o of added.filter(o=>o.status==='pending').slice(0,1)){try{
    const n=new Notification('Pedidos nuevos · Refills Shop',{body:added.length+' nuevo(s). Revisa el panel de pedidos.',icon:'/REFILLSHOP/assets/refills-icon.png',tag:'rs-order-batch',renotify:false});
    n.onclick=()=>{window.focus();navigate('orders');n.close()};
   }catch{}}
  }
    const current=oldState!==orders.map(o=>o.id+':'+o.status).join(',');
    if(S.page==='orders'&&!S.busy&&(current||Date.now()-Number(S.lastOrdersAutoRefresh||0)>30000)&&document.activeElement?.id!=='filter-orders'){const currentOrders=await request(adminHistoryPath());S.cache.orders=currentOrders;S.lastOrdersAutoRefresh=Date.now();drawOrders()}
  else if(S.page==='orders'){const el=$('rs-admin-pending-number');if(el)el.textContent=String(S.orderAlerts.pendingCount)}
   }catch(error){if(visibleStatus)guarded(error);else console.warn('Avisos:',error?.message||error)}
 finally{S.orderAlertBusy=false}
}
function startAdminOrderAlerts(){
 if(S.orderAlertTimer)return;
 try{S.notifyOrdersEnabled=localStorage.getItem(ADMIN_NOTIFY_PREF)==='true'}catch{}
 void adminPollOrders();
 S.orderAlertTimer=window.setInterval(()=>{if(S.user)void adminPollOrders()},15000);
 try{const v=localStorage.getItem('rs_provider_balance_threshold');if(v!==null&&Number.isFinite(Number(v))&&Number(v)>=0)S.balanceThreshold=Number(v)}catch{}
 void pollProviderBalance();S.providerTimer=window.setInterval(()=>{if(S.user)void pollProviderBalance()},120000);
}

// Compatibility fallback: the old Tickets route is retired and redirects to the unified order inbox.
function drawTickets(){return drawOrders();}
function drawReviews(){
 const rows=S.cache.reviews?.reviews||[];
 $('admin-view').innerHTML='<section class="surface section"><div class="panel-head"><div><h2>Reseñas verificadas</h2><small>'+rows.filter(r=>r.status==='pending').length+' por publicar · '+rows.length+' recientes</small></div>'+ico('customers')+'</div>'+(rows.length?rows.map(r=>'<article class="record"><div style="min-width:0"><h3>'+esc(r.display_name)+' · '+esc(r.game_name)+'</h3><small>'+date(r.created_at)+' · '+esc(r.rating)+'/5 ★ · '+esc(r.status==='approved'?'Publicada':r.status==='pending'?'Pendiente':'No publicada')+'</small><p style="white-space:pre-wrap;overflow-wrap:anywhere">'+esc(r.comment)+'</p>'+(r.photo_url?'<img class="rs-admin-review-photo" src="'+esc(r.photo_url)+'" alt="Foto aportada por cliente" loading="lazy">':'')+(r.admin_reply?'<p style="white-space:pre-wrap;overflow-wrap:anywhere"><strong>Tu respuesta:</strong> '+esc(r.admin_reply)+'</p>':'')+'</div><div class="row-actions">'+(r.status==='pending'?'<button class="btn primary small" data-action="approve-review" data-id="'+esc(r.id)+'">Publicar</button>':r.status==='approved'?'<button class="btn secondary small" data-action="reply-review" data-id="'+esc(r.id)+'">'+(r.admin_reply?'Editar respuesta':'Responder')+'</button>':'')+'</div></article>').join(''):empty('Sin reseñas','Cuando un cliente valore una compra, aparecerá aquí.'))+'</section>';
}

function drawCountries(){
 const rows=[['Cuba','CUP','Saldo móvil, Transfermóvil y MiTransfer','Configuración actual; confirmar cada pago según método'],['Internacional','USDT','USDT BEP-20','Disponible solo cuando la wallet y su verificación están habilitadas'],['Estados Unidos','USD','Tarjetas y billeteras','Pendiente de pasarela y elegibilidad comercial'],['México','MXN','SPEI u OXXO','Pendiente de pasarela y liquidación'],['Brasil','BRL','PIX','Pendiente de pasarela y liquidación'],['Colombia','COP','PSE o Nequi','Pendiente de pasarela y liquidación'],['Perú','PEN','Yape o Plin','Pendiente de pasarela y liquidación'],['España','EUR','SEPA o tarjetas','Pendiente de pasarela y liquidación']];
 $('admin-view').innerHTML='<section class="surface section"><h2>Países y monedas</h2><p class="footer-caption">Los métodos locales de otros países son candidatos. Aquí no se activan cobros ni se muestran precios sin contrato, credenciales y confirmación de pago del proveedor.</p>'+rows.map(([country,currency,methods,status])=>'<div class="record"><div><h3>'+esc(country)+' · '+esc(currency)+'</h3><small>'+esc(methods)+'</small></div><div class="row-actions">'+tag(status,'warn')+'</div></div>').join('')+'<p class="footer-caption">El país del comprador no determina por sí solo qué pasarela puede abrirse a nombre del comercio. Comprueba la elegibilidad del titular y la cuenta receptora antes de conectar una.</p></section>';
}
async function adminChatUpload(file){
 if(!file||!S.chatSelected)return;if(file.size>3145728)throw Error('El archivo debe tener hasta 3 MB.');
 const session=(await S.client.auth.getSession()).data.session;if(!session?.access_token)throw Error('Inicia sesión otra vez.');
 const r=await fetch(SB+'/functions/v1/rs32-support/admin/upload?id='+encodeURIComponent(S.chatSelected),{method:'POST',headers:{apikey:KEY,Authorization:'Bearer '+session.access_token,'Content-Type':file.type},body:file});
 const data=await r.json().catch(()=>({}));if(!r.ok)throw Error(data.error||'No se pudo enviar');await load('chat');
}
let adminVoiceRecorder=null,adminVoiceParts=[];
async function adminVoiceToggle(){
 if(adminVoiceRecorder?.state==='recording'){adminVoiceRecorder.stop();return}
 const stream=await navigator.mediaDevices.getUserMedia({audio:true});
 const mime=['audio/webm','audio/ogg','audio/mp4'].find(x=>MediaRecorder.isTypeSupported(x));if(!mime){stream.getTracks().forEach(x=>x.stop());throw Error('Grabación de voz no compatible')}
 adminVoiceParts=[];adminVoiceRecorder=new MediaRecorder(stream,{mimeType:mime});adminVoiceRecorder.ondataavailable=e=>{if(e.data.size)adminVoiceParts.push(e.data)};
 adminVoiceRecorder.onstop=()=>{stream.getTracks().forEach(x=>x.stop());adminVoiceRecorder=null;void adminChatUpload(new Blob(adminVoiceParts,{type:mime})).catch(guarded)};
 adminVoiceRecorder.start();flash('Grabando. Toca otra vez para enviar la nota de voz.');
}
function drawChat(){
 const previous=$('chat-admin-reply'),draft=previous?.value||'',focused=document.activeElement===previous;
 const {threads=[],conversation,templates=[]}=S.cache.chat||{},active=conversation?.thread;
 const filter=S.chatFilter||'pending';
 const unreadTotal=threads.reduce((n,t)=>n+Number(t.unread||0),0);
 const openTotal=threads.filter(t=>t.status==='open').length;
 const visible=threads.filter(t=>{
  const statusMatch=filter==='all'||filter==='new'&&Number(t.unread)>0||filter==='pending'&&t.status==='open'||filter==='closed'&&t.status==='closed';
  return statusMatch;
 });
 const media=m=>m.media_url?(m.media_type==='image'?'<a class="rs-chat-media-image" href="'+esc(m.media_url)+'" target="_blank" rel="noopener noreferrer"><img class="rs-admin-chat-image" src="'+esc(m.media_url)+'" alt="Imagen adjunta"></a>':'<audio controls preload="none" src="'+esc(m.media_url)+'" aria-label="Nota de voz"></audio>'):'';
 const timeOnly=value=>{const d=new Date(value);return value&&Number.isFinite(d.getTime())?d.toLocaleTimeString('es-ES',{hour:'2-digit',minute:'2-digit'}):'—'};
 const messages=conversation?.messages||[];
 const order=conversation?.order||null;
 const recentOrders=conversation?.orders||[];
 const orderContext=order
  ?'<div class="rs-chat-order-context"><span class="rs-chat-order-mark">'+ico('orders')+'</span><span><small>PEDIDO VINCULADO</small><strong>#'+esc(order.code||'Pedido')+' · '+esc(order.game_name||'Compra')+'</strong><em>'+esc(order.status||'')+'</em></span><button type="button" data-action="chat-open-order" data-code="'+esc(order.code||'')+'">Abrir pedido</button></div>'
  :active?.order_id
   ?'<div class="rs-chat-order-context is-unavailable"><span class="rs-chat-order-mark">'+ico('orders')+'</span><span><small>PEDIDO VINCULADO</small><strong>No se pudo cargar el pedido asociado</strong></span></div>'
   :recentOrders.length
    ?'<div class="rs-chat-order-link"><label for="rs-chat-link-order">Vincular un pedido del cliente</label><div><select id="rs-chat-link-order"><option value="">Selecciona un pedido…</option>'+recentOrders.map(o=>'<option value="'+esc(o.id)+'">#'+esc(o.code||'Pedido')+' · '+esc(o.game_name||'Compra')+' · '+esc(o.status||'')+'</option>').join('')+'</select><button type="button" class="btn secondary small" data-action="chat-link-order">Vincular</button></div></div>'
    :'';
 const threadRows=visible.map(t=>{
  const statusLabel=t.status==='open'?'Conversación abierta':'Resuelta';
  const activity=t.last_message?(t.last_sender==='admin'?'Tú: ':'')+t.last_message:(t.order_id?'Pedido vinculado':statusLabel);
  const initials=String(t.name||'C').trim().slice(0,1).toUpperCase();
  return '<button type="button" class="rs-chat-thread '+(active?.id===t.id?'active':'')+'" data-action="select-chat" data-id="'+esc(t.id)+'" data-search="'+esc(String(t.name||'')+' '+String(t.id||''))+'">'+
   '<span class="rs-chat-avatar">'+esc(initials)+'</span>'+
   '<span class="rs-chat-thread-copy"><strong>'+esc(t.name||'Cliente')+'</strong><small>'+esc(activity)+'</small><em>'+timeOnly(t.last_message_at||t.updated_at)+'</em></span>'+
   '<span class="rs-chat-thread-indicators">'+(t.unread?'<b class="rs-admin-badge">'+(Number(t.unread)>99?'99+':Number(t.unread))+'</b>':'')+'<i class="'+(t.status==='open'?'is-open':'is-closed')+'" aria-label="'+esc(statusLabel)+'"></i></span>'+
  '</button>';
 }).join('');
 $('admin-view').innerHTML=
 '<section class="rs-live-support rs-live-support-wa '+(active?'has-active-chat':'')+'">'+
  '<aside class="rs-support-inbox">'+
   '<header class="rs-support-heading">'+
    '<div><span class="rs-support-kicker">REFILLS SHOP · MENSAJES</span><h2>Soporte en directo</h2><small>'+openTotal+' abiertas · '+unreadTotal+' sin leer</small></div>'+
    '<div class="rs-support-inbox-actions"><span class="rs-support-online"><i></i> En línea</span><button type="button" class="rs-chat-icon-action" data-action="refresh-chat" title="Actualizar conversaciones" aria-label="Actualizar conversaciones">'+ico('refresh')+'</button></div>'+
   '</header>'+
   '<div class="rs-chat-filters">'+[['new','Nuevos',unreadTotal],['pending','Abiertos',openTotal],['closed','Resueltos',threads.length-openTotal],['all','Todos',threads.length]].map(([id,label,n])=>'<button type="button" class="'+(filter===id?'active':'')+'" data-action="chat-filter" data-filter="'+id+'">'+label+'<b>'+n+'</b></button>').join('')+'</div>'+
      '<div class="rs-support-thread-list">'+(threadRows||empty('No hay conversaciones','Cuando un cliente escriba desde la tienda, aparecerá aquí.')).trim()+'</div>'+
   '<footer class="rs-support-inbox-footer"><span><i></i> Actualización automática</span><small>Cada 12 segundos</small></footer>'+
  '</aside>'+
  '<section class="rs-support-conversation">'+(active?
   '<header class="rs-support-chat-head">'+
    '<button type="button" class="rs-chat-back" data-action="chat-back-list" aria-label="Volver a conversaciones">←</button>'+
    '<span class="rs-chat-avatar">'+esc(String(active.name||'C').trim().slice(0,1).toUpperCase())+'</span>'+
    '<div class="rs-support-contact"><strong>'+esc(active.name||'Cliente')+'</strong><small><i class="'+(active.status==='closed'?'is-closed':'is-open')+'"></i> '+(active.status==='closed'?'Conversación resuelta':'Cliente · Soporte Refills Shop')+'</small></div>'+
    '<div class="rs-support-chat-tools">'+(active.status==='open'?'<button type="button" class="rs-chat-tool-button" data-action="close-chat" title="Marcar conversación como resuelta">'+ico('check')+'<span>Resolver</span></button>':'<span class="rs-chat-resolved-label">'+ico('check')+' Resuelta</span>')+
    '<button type="button" class="rs-chat-icon-action" data-action="refresh-chat" title="Actualizar mensajes" aria-label="Actualizar mensajes">'+ico('refresh')+'</button></div>'+
   '</header>'+
   orderContext+
   '<div class="rs-chat-messages" aria-live="polite" aria-label="Mensajes de la conversación">'+
    (messages.length?messages.map(m=>'<article class="rs-chat-bubble '+(m.sender==='admin'?'mine':'')+'"><p>'+esc(m.body)+'</p>'+media(m)+'<small>'+timeOnly(m.created_at)+(m.sender==='admin'?(m.read_at?' · Leído':' · Enviado'):'')+'</small></article>').join(''):'<div class="rs-chat-first-message"><span>'+ico('customers')+'</span><b>Conversación iniciada</b><small>Cuando envíes o recibas mensajes aparecerán aquí.</small></div>')+
   '</div>'+
   '<p class="rs-chat-typing" '+(Date.now()-Date.parse(active.customer_typing_at||'')<6000?'':'hidden')+'>El cliente está escribiendo…</p>'+
   (active.status==='closed'?'<div class="rs-chat-closed-note">Esta conversación está resuelta. Al responder, se volverá a abrir automáticamente.</div>':'')+
   '<footer class="rs-support-composer">'+
    (templates.length?'<div class="rs-support-quick-replies"><span>RESPUESTAS RÁPIDAS</span>'+templates.slice(0,4).map(t=>'<button type="button" data-action="chat-template" data-template="'+esc(t.id)+'">'+esc(t.title)+'</button>').join('')+'<button type="button" class="rs-chat-manage-templates" data-action="chat-edit-templates" title="Editar respuestas rápidas">Editar</button></div>':'')+
    '<label class="rs-support-message-label" for="chat-admin-reply">Mensaje</label>'+
    '<textarea id="chat-admin-reply" rows="2" maxlength="2000" placeholder="Escribe un mensaje…  (Enter para enviar · Shift + Enter para nueva línea)"></textarea>'+
    '<div class="rs-support-compose-actions">'+
     '<div class="rs-chat-attachment-actions">'+
      '<label class="rs-chat-tool-button rs-chat-attach-button" title="Adjuntar imagen">'+ico('plus')+'<span>Imagen</span><input id="rs-admin-chat-file" type="file" accept="image/jpeg,image/png,image/webp" hidden></label>'+
      '<button class="rs-chat-tool-button" type="button" data-action="admin-chat-voice" title="Grabar o enviar nota de voz"><svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="2" width="6" height="13" rx="3"/><path d="M5 10v2a7 7 0 0 0 14 0v-2M12 19v3M8 22h8"/></svg><span>Nota de voz</span></button>'+
     '</div>'+
     '<span class="rs-chat-compose-hint">Máximo 2.000 caracteres</span>'+
     '<button class="rs-chat-send-button" type="button" data-action="send-chat">'+ico('check')+'<span>Enviar</span></button>'+
    '</div>'+
   '</footer>'
   :'<div class="rs-support-empty"><span>'+ico('customers')+'</span><h2>Selecciona una conversación</h2><p>Elige un cliente de la lista para ver los mensajes y responder desde aquí.</p></div>')+
  '</section>'+
 '</section>';
 const next=$('chat-admin-reply');if(next&&draft){next.value=draft;if(focused)next.focus({preventScroll:true})}
 const log=document.querySelector('.rs-chat-messages');if(log)log.scrollTop=log.scrollHeight;
}

function drawMarketing(){
 const data=S.cache.marketing||{},sales=data.sales||{},reviews=Array.isArray(data.reviews)?data.reviews:[],traffic=data.traffic||{};
 const count=Number(sales.count||0),cost=Number(sales.estimatedCostUsdt||0),margin=Number(sales.estimatedMarginUsdt||0),known=Number(sales.knownCount||0);
 const valid=reviews.filter(r=>Number.isInteger(Number(r.rating))&&Number(r.rating)>=1&&Number(r.rating)<=5);
 const rating=valid.length?valid.reduce((n,r)=>n+Number(r.rating),0)/valid.length:null;
 const visitors=Number(traffic.todayVisitors||0),registered=Number(traffic.registeredToday||0);
 const daily=Array.isArray(traffic.daily)?traffic.daily:[],hourly=Array.isArray(traffic.hourly)?traffic.hourly:[];
 const conversion=count&&visitors?(100*count/visitors):null;
 const revenue=Object.entries(sales.revenue||{});
 const type=S.marketingType||'activity',today=new Intl.DateTimeFormat('es-ES',{day:'numeric',month:'long',year:'numeric'}).format(new Date());
 const templates=[['activity','Actividad','Resultados y movimiento de la tienda'],['reviews','Opiniones','Reputación y confianza de clientes'],['offers','Catálogo','Promociones para tus juegos']];
 const hero=type==='reviews'?'La confianza se construye con cada compra.':type==='offers'?'Tus juegos favoritos, más cerca.':'Tus recargas digitales en un solo lugar.';
 const sub=type==='reviews'?'Gracias por elegir REFILLS SHOP.':type==='offers'?'Elige tu juego, encuentra tu oferta y recarga.':'Compra, consulta tu pedido y recibe atención directa.';
 const copy=(type==='reviews'?'Tu opinión nos ayuda a crecer. Gracias por confiar en REFILLS SHOP. ':type==='offers'?'Encuentra tus recargas favoritas en REFILLS SHOP. ':'Descubre REFILLS SHOP: recargas y productos digitales en un solo lugar. ')+'Visítanos: https://refillshop.github.io/REFILLSHOP/';
 const fmtPct=v=>v===null?'—':v.toLocaleString('es-ES',{maximumFractionDigits:1})+'%';
 const estimateNote=known<count?'Estimación parcial: '+known+' de '+count+' pedidos tienen coste conocido.':'Cálculo basado en los costes disponibles.';
 S.marketingFacts={count,rating:rating===null?null:rating.toLocaleString('es-ES',{maximumFractionDigits:1}),sample:valid.length,visitors,registered,today,type};
 const insight=count===0?'Aún no hay suficientes pedidos contabilizados para evaluar el rendimiento.':margin>0?'La tienda registra un margen bruto estimado positivo en el periodo consultado.':'Revisa los costes y precios de las ofertas para entender el margen del periodo.';
 $('admin-view').innerHTML='<section class="rs-marketing-new rs-marketing-clean">'+
 '<header class="rs-marketing-toolbar"><div><span class="rs-marketing-kicker">REFILLS SHOP · CENTRO DE MARKETING</span><h2>Marketing y publicidad</h2><p>Analiza el movimiento de tu tienda y convierte los resultados en publicaciones.</p></div><span class="rs-marketing-live">PANEL COMERCIAL</span></header>'+
 '<section class="rs-marketing-insights"><div class="rs-market-section-title"><span>01</span><div><b>Resumen del negocio</b><small>Indicadores del periodo disponible</small></div></div><div class="rs-market-kpi-grid">'+
 '<article><small>Pedidos contabilizados</small><strong>'+count+'</strong><em>Últimos 30 días</em></article>'+
 '<article><small>Coste estimado</small><strong>'+usd(cost)+' USDT</strong><em>Según costes conocidos</em></article>'+
 '<article><small>Margen bruto estimado</small><strong>'+usd(margin)+' USDT</strong><em>No es ganancia neta</em></article>'+
 '<article><small>Visitas de hoy</small><strong>'+(traffic.todayVisitors===undefined?'—':visitors)+'</strong><em>Conversión orientativa: '+fmtPct(conversion)+'</em></article>'+
 '<article><small>Valoración media</small><strong>'+(rating===null?'—':rating.toLocaleString('es-ES',{maximumFractionDigits:1})+'/5')+'</strong><em>'+valid.length+' valoraciones válidas</em></article>'+
 '<article><small>Clientes nuevos hoy</small><strong>'+(traffic.registeredToday===undefined?'—':registered)+'</strong><em>Registros del día</em></article>'+
 '</div><p class="rs-market-disclaimer">'+estimateNote+' Los importes son aproximados y no descuentan gastos generales, retiradas ni otros costes externos.</p><div class="rs-market-insight"><b>Lectura rápida</b><p>'+insight+'</p></div></section>'+
 '<section class="rs-marketing-insights"><div class="rs-market-section-title"><span>02</span><div><b>Gráficos y comportamiento</b><small>Tráfico real recibido por la tienda</small></div></div><div class="rs-market-chart-grid">'+
 adminLineChart(daily,'visitors','Visitas por día')+adminLineChart(hourly,'visitors','Actividad durante el día')+
 '</div><div class="rs-market-funnel"><h3>Embudo de compra</h3><p>Sesiones aproximadas por etapa · últimos 7 días</p><div class="rs-market-funnel-grid">'+[['offer','Ofertas vistas'],['account','Registros'],['payment','Pagos iniciados'],['order','Pedidos creados']].map(([key,label])=>'<article><small>'+label+'</small><b>'+Number(traffic.funnel?.[key]||0)+'</b></article>').join('')+'</div></div>'+
 (revenue.length?'<div class="rs-market-revenue"><h3>Ingresos registrados por moneda</h3><div>'+revenue.map(([currency,value])=>'<article><small>'+esc(currency)+'</small><b>'+money(value)+' '+esc(currency)+'</b></article>').join('')+'</div></div>':'')+
 '</section>'+
 '<section class="rs-marketing-controls"><div class="rs-market-section-title"><span>03</span><div><b>Crear publicación</b><small>Selecciona el mensaje que quieres compartir</small></div></div><div class="rs-market-template-grid">'+templates.map(t=>'<button type="button" class="rs-market-template '+(type===t[0]?'active':'')+'" data-action="marketing-template" data-value="'+t[0]+'"><strong>'+t[1]+'</strong><small>'+t[2]+'</small></button>').join('')+'</div></section>'+
 '<section class="rs-marketing-preview-wrap"><div class="rs-marketing-preview-label"><b>04 · VISTA PREVIA HORIZONTAL</b><span>1920 × 1080 px · '+esc(today)+'</span></div>'+
 '<div class="rs-marketing-poster rs-marketing-poster-'+type+'"><div class="rs-market-poster-copy"><div class="rs-market-brand"><img src="/REFILLSHOP/assets/refills-icon.png" alt=""><span><b>REFILLS SHOP</b><small>RECARGAS Y PRODUCTOS DIGITALES</small></span></div><div class="rs-market-eyebrow">JUEGA · RECARGA · DISFRUTA</div><h2>'+hero+'</h2><p>'+sub+'</p><div class="rs-market-proof">'+(type==='reviews'?'<strong>'+(rating===null?'—':rating.toLocaleString('es-ES',{maximumFractionDigits:1}))+'/5</strong><span>Valoración de clientes · '+valid.length+' reseñas</span>':type==='offers'?'<strong>CATÁLOGO</strong><span>Recargas para tus juegos favoritos</span>':'<strong>'+count+'</strong><span>Pedidos contabilizados · últimos 30 días</span>')+'</div><div class="rs-market-cta">VISITA NUESTRA TIENDA <b>↗</b></div></div><div class="rs-market-poster-art"><div class="rs-market-art-ring"><span>RS</span></div><b>RECARGA<br>FÁCIL.</b><small>RÁPIDO · SEGURO · DIRECTO</small></div><footer><span>Atención directa · Seguimiento de pedidos</span><b>refillshop.github.io/REFILLSHOP</b></footer></div>'+
 '<div class="rs-marketing-actions"><button type="button" class="btn primary" data-action="download-marketing" data-format="landscape">↓ Descargar publicación horizontal (PNG)</button></div><label class="rs-marketing-copy-label">Texto para acompañar la publicación<textarea id="marketing-copy" rows="3" readonly>'+esc(copy)+'</textarea></label><button type="button" class="btn secondary" data-action="copy-marketing">Copiar texto</button></section></section>';
}
async function downloadMarketing(){
 const facts=S.marketingFacts||{},w=1920,h=1080,canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
 const ctx=canvas.getContext('2d');if(!ctx)throw Error('No se pudo crear la imagen en este dispositivo.');
 const bg=ctx.createLinearGradient(0,0,w,h);bg.addColorStop(0,'#041326');bg.addColorStop(.55,'#07518f');bg.addColorStop(1,'#0788b9');ctx.fillStyle=bg;ctx.fillRect(0,0,w,h);
 const glow=ctx.createRadialGradient(1540,300,20,1540,300,760);glow.addColorStop(0,'rgba(78,206,255,.3)');glow.addColorStop(1,'rgba(78,206,255,0)');ctx.fillStyle=glow;ctx.fillRect(0,0,w,h);
 ctx.strokeStyle='rgba(211,240,255,.13)';ctx.lineWidth=3;for(let i=0;i<7;i++){ctx.beginPath();ctx.arc(1610,270,130+i*115,0,Math.PI*2);ctx.stroke()}
 const left=120;ctx.fillStyle='#fff';ctx.font='800 54px Arial';ctx.fillText('REFILLS SHOP',left,130);
 ctx.fillStyle='#bcecff';ctx.font='700 27px Arial';ctx.fillText('RECARGAS Y PRODUCTOS DIGITALES',left,180);
 ctx.fillStyle='#a8e5ff';ctx.font='800 22px Arial';ctx.fillText('JUEGA  ·  RECARGA  ·  DISFRUTA',left,300);
 const lines=facts.type==='reviews'?['La confianza se construye','con cada compra.']:facts.type==='offers'?['Tus juegos favoritos,','más cerca.']:['Tus recargas digitales','en un solo lugar.'];
 ctx.fillStyle='#fff';ctx.font='800 86px Arial';ctx.fillText(lines[0],left,435);ctx.fillStyle='#a9e8ff';ctx.fillText(lines[1],left,535);
 ctx.fillStyle='#e3f4ff';ctx.font='500 32px Arial';ctx.fillText(facts.type==='reviews'?'Clientes que ya compraron en nuestra tienda.':facts.type==='offers'?'Elige tu juego, encuentra tu oferta y recarga.':'Compra, consulta tu pedido y recibe atención directa.',left,620);
 const metric=facts.type==='reviews'?(facts.rating||'—')+'/5':facts.type==='offers'?'CATÁLOGO':String(facts.count||0);
 ctx.fillStyle='rgba(1,20,40,.62)';ctx.strokeStyle='rgba(205,237,255,.38)';ctx.lineWidth=2;ctx.beginPath();ctx.roundRect(left,700,680,112,18);ctx.fill();ctx.stroke();
 ctx.fillStyle='#fff';ctx.font='800 54px Arial';ctx.fillText(metric,left+28,770);
 ctx.fillStyle='#ccecff';ctx.font='500 25px Arial';ctx.fillText(facts.type==='reviews'?String(facts.sample||0)+' reseñas':facts.type==='offers'?'Recargas para tus juegos favoritos':'pedidos completados · últimos 30 días',left+220,768);
 ctx.fillStyle='#f5fbff';ctx.beginPath();ctx.roundRect(1320,710,480,100,18);ctx.fill();ctx.fillStyle='#0b3b64';ctx.font='800 25px Arial';ctx.fillText('VISITA NUESTRA TIENDA  ↗',1355,770);
 ctx.fillStyle='#d7efff';ctx.font='600 24px Arial';ctx.fillText('ATENCIÓN DIRECTA · SEGUIMIENTO DE PEDIDOS',left,945);
 ctx.fillStyle='#bde0f8';ctx.font='500 23px Arial';ctx.fillText('refillshop.github.io/REFILLSHOP',left,990);
 const link=document.createElement('a');link.download='refills-shop-publicacion-horizontal-1920x1080.png';link.href=canvas.toDataURL('image/png');link.click();
}
function adminLineChart(rows,key,title){
 const list=(Array.isArray(rows)?rows:[]).slice(-14);
 if(!list.length)return '<div class="rs-analytics-panel"><h3>'+esc(title)+'</h3><p>No hay datos suficientes para mostrar el gráfico.</p></div>';
 const width=760,height=210,left=28,right=24,top=18,bottom=30;
 const values=list.map(x=>Math.max(0,Number(x[key]||0))),max=Math.max(1,...values);
 const points=values.map((v,i)=>({x:left+(list.length===1?(width-left-right)/2:i*(width-left-right)/(list.length-1)),y:top+(height-top-bottom)*(1-v/max)}));
 const pointText=points.map(p=>p.x.toFixed(1)+','+p.y.toFixed(1)).join(' ');
 const area=left+','+(height-bottom)+' '+pointText+' '+(width-right)+','+(height-bottom);
 const circles=points.map((p,i)=>'<circle class="point" cx="'+p.x.toFixed(1)+'" cy="'+p.y.toFixed(1)+'" r="4"><title>'+esc(list[i][key]||0)+'</title></circle>').join('');
 const labels=list.map((row,i)=>{if(i!==0&&i!==list.length-1&&i%Math.ceil(list.length/5)!==0)return '';const label=String(row.day||row.hour||row.label||'');return '<text x="'+points[i].x.toFixed(1)+'" y="'+(height-8)+'" text-anchor="middle">'+esc(label.slice(-5))+'</text>'}).join('');
 return '<div class="rs-analytics-panel"><h3>'+esc(title)+'</h3><p>Datos registrados por REFILLS SHOP</p><svg class="rs-traffic-line" viewBox="0 0 '+width+' '+height+'" role="img" aria-label="'+esc(title)+'">'+[0,.25,.5,.75,1].map(v=>'<line class="gridline" x1="'+left+'" y1="'+(top+(height-top-bottom)*v)+'" x2="'+(width-right)+'" y2="'+(top+(height-top-bottom)*v)+'"></line>').join('')+'<polygon class="area" points="'+area+'"></polygon><polyline class="line" points="'+pointText+'"></polyline>'+circles+labels+'</svg><div class="rs-chart-legend"><span>'+esc(String(list[0].day||list[0].hour||''))+'</span><b>Máximo: '+esc(max)+'</b><span>'+esc(String(list[list.length-1].day||list[list.length-1].hour||''))+'</span></div></div>';
}
function drawSales(){
 const x=S.cache.sales||{},traffic=S.cache.traffic||{};
 const daily=Array.isArray(traffic.daily)?traffic.daily:[],hourly=Array.isArray(traffic.hourly)?traffic.hourly:[];
 const count=Number(x.count||0),cost=Number(x.estimatedCostUsdt||0),margin=Number(x.estimatedMarginUsdt||0);
 const revenue=Object.entries(x.revenue||{});
 const conversion=count&&Number(traffic.todayVisitors||0)?(100*count/Math.max(1,Number(traffic.todayVisitors||0))).toFixed(1)+'%':'—';
 $('admin-view').innerHTML=
 '<section class="rs-overview-intro"><div class="rs-overview-intro-copy"><small>REFILLS SHOP · CONTROL COMERCIAL</small><h2>Análisis del negocio</h2><p>Ventas, costes, margen estimado y comportamiento de las visitas, sin mezclar cifras distintas.</p></div><div class="rs-overview-status"><span>Pedidos contabilizados</span><strong>'+count+'</strong><small>Últimos 30 días</small></div></section>'+
 '<div class="rs-analytics-grid">'+
 '<article class="metric"><span class="metric-title">Pedidos pagados</span><b>'+count+'</b><small>Últimos 30 días</small></article>'+
 '<article class="metric"><span class="metric-title">Costo estimado</span><b>'+usd(cost)+' USDT</b><small>Según costos actuales de las ofertas</small></article>'+
 '<article class="metric"><span class="metric-title">Margen bruto estimado</span><b>'+usd(margin)+' USDT</b><small>No equivale a ganancia neta</small></article>'+
 '<article class="metric"><span class="metric-title">Visitantes hoy</span><b>'+esc(traffic.todayVisitors??'—')+'</b><small>Conversión orientativa: '+conversion+'</small></article></div>'+
 '<section class="surface section"><div class="panel-head"><div><h2>Ingresos por moneda</h2><small>Montos registrados por el servicio de análisis</small></div></div>'+
 (revenue.length?'<div class="rs-analytics-grid">'+revenue.map(([currency,value])=>'<article class="rs-analytics-panel"><p>'+esc(currency)+'</p><strong style="display:block;font-size:24px;color:#fff;margin-top:9px">'+money(value)+' '+esc(currency)+'</strong></article>').join('')+'</div>':empty('Sin ingresos registrados','Las cifras aparecerán al completarse pedidos contabilizables.'))+
 '<p class="footer-caption">El margen utiliza tasas y costos actuales. Incluye '+Number(x.knownCount||0)+' de '+count+' pedidos con costo y conversión conocidos; no representa la ganancia neta ni incluye gastos generales.</p></section>'+
 '<div class="rs-analytics-grid">'+adminLineChart(daily,'visitors','Visitas por día')+adminLineChart(hourly,'visitors','Actividad durante el día')+'</div>'+
 '<section class="surface section"><div class="panel-head"><div><h2>Proceso de compra</h2><small>Sesiones aproximadas por paso · últimos 7 días</small></div></div><div class="grid four">'+[['offer','Oferta vista'],['account','Registro'],['payment','Pago iniciado'],['order','Pedido creado']].map(([key,title])=>metric(title,Number(traffic.funnel?.[key]||0),'Sesiones distintas','overview')).join('')+'</div></section>';
}
function drawCash(){
 const x=S.cache.cash||{},balances=x.balances||{},income=x.income||{},expenses=x.expenses||{},entries=x.entries||[];
 const currencies=['SM','CUP','USDT','USD'];
 const labels={opening_balance:'Saldo inicial',sale_income:'Venta cobrada',refund_outflow:'Reembolso',manual_income:'Ingreso manual',manual_expense:'Gasto manual',adjustment:'Corrección'};
 const opening=new Set(entries.filter(e=>e.entry_type==='opening_balance').map(e=>e.currency));
 const card=currency=>'<article class="rs-cash-balance"><small>SALDO EN '+currency+'</small><strong>'+money(balances[currency]||0)+' <i>'+currency+'</i></strong><div><span>Ingresos</span><b>'+money(income[currency]||0)+'</b></div><div><span>Salidas</span><b>'+money(expenses[currency]||0)+'</b></div>'+(opening.has(currency)?'<em>Saldo inicial registrado</em>':'<em class="missing">Falta registrar el saldo inicial</em>')+'</article>';
 $('admin-view').innerHTML='<header class="rs-cash-header"><div><span>CONTROL FINANCIERO · REFILLS SHOP</span><h2>Tu caja, clara y organizada</h2><p>Controla lo que entra, lo que sale y el saldo que tienes en cada moneda.</p></div><button type="button" class="btn secondary" data-action="refresh">Actualizar</button></header>'+
 '<div class="rs-cash-grid">'+currencies.map(card).join('')+'</div>'+
 '<section class="surface section rs-cash-form-card"><div class="panel-head"><div><h2>Registrar movimiento</h2><small>Los pedidos creados desde que se activó este control se suman al confirmar el pago.</small></div>'+ico('payments')+'</div>'+
 '<form id="rs-cash-entry-form" class="rs-cash-entry-form"><label>Tipo de movimiento<select name="entryType" required><option value="opening_balance">Registrar saldo inicial</option><option value="manual_income">Añadir ingreso</option><option value="manual_expense">Registrar gasto</option><option value="adjustment">Corregir saldo</option></select></label>'+
 '<label>Moneda<select name="currency" required>'+currencies.map(c=>'<option value="'+c+'">'+c+'</option>').join('')+'</select></label>'+
 '<label>Importe<input name="amount" type="number" min="0.000001" max="1000000000" step="0.000001" inputmode="decimal" placeholder="0.00" required></label>'+
 '<label>Dirección de corrección<select name="direction"><option value="in">Sumar al saldo</option><option value="out">Restar del saldo</option></select><small>Solo se aplica cuando el tipo es Corrección.</small></label>'+
 '<label>Categoría<input name="category" maxlength="40" value="general" placeholder="Ej. efectivo, proveedor, comisión"></label>'+
 '<label class="wide">Descripción<input name="note" maxlength="180" minlength="3" placeholder="Ej. Saldo disponible al iniciar el control" required></label>'+
 '<button class="btn primary" type="submit">Guardar movimiento</button></form></section>'+
 '<section class="surface section rs-cash-history"><div class="panel-head"><div><h2>Últimos movimientos</h2><small>'+entries.length+' registros recientes</small></div></div>'+
 (entries.length?'<div class="rs-cash-list">'+entries.map(e=>{const n=Number(e.amount_delta)||0;return '<article class="rs-cash-row"><div><strong>'+esc(labels[e.entry_type]||e.entry_type)+' · '+esc(e.currency)+'</strong><small>'+esc(e.category||'General')+' · '+date(e.created_at)+'</small><p>'+esc(e.note||'')+'</p></div><b class="'+(n<0?'negative':'positive')+'">'+(n<0?'−':'+')+money(Math.abs(n))+' '+esc(e.currency)+'</b></article>'}).join('')+'</div>':empty('Todavía no hay movimientos','Empieza registrando el saldo inicial que tienes ahora en cada moneda.'))+
 '</section><p class="footer-caption">El saldo comienza a contarse desde '+esc(date(x.trackingStartedAt))+'. No se importaron ventas antiguas para evitar duplicar dinero que ya hayas retirado o gastado. Registra el saldo real actual como saldo inicial. Los pagos nuevos confirmados se suman y los reembolsos registrados se restan automáticamente.</p>'+
 '<div class="spacing"></div>'+providerBalancePanel(false);
}
function providerBalancePanel(compact=false){
 const x=S.providerBalance;
 if(!x)return '<section class="surface section"><h2>Saldo del proveedor</h2><p>Consultando Central One…</p></section>';
 const limit=Number(S.balanceThreshold??10),verified=x.verified===true&&Number.isFinite(x.available),low=verified&&x.available<=limit;
 if(compact)return '<div class="surface rs-provider-compact"><div><small>Saldo de Central One</small><strong>'+(verified?Number(x.available).toFixed(4)+' '+esc(x.currency||'USD'):'Sin verificar')+'</strong></div>'+tag(verified?(low?'Saldo bajo':'Suficiente'):'Sin verificar',low||!verified?'warn':'good')+'<button class="btn secondary small" data-page="centralone">Gestionar</button></div>';
 return '<section class="surface section"><div class="panel-head"><div><h2>Saldo Central One</h2><small>Consulta de solo lectura · cada 2 minutos con ADM abierto</small></div>'+ico('payments')+'</div><div class="record"><div><h3>'+(verified?Number(x.available).toFixed(4)+' '+esc(x.currency||'USD'):'No disponible')+'</h3><small>'+esc(verified?date(x.checkedAt):x.reason||'No se pudo confirmar el saldo')+'</small></div>'+tag(verified?(low?'Saldo bajo':'Saldo suficiente'):'Sin verificar',low||!verified?'warn':'good')+'</div><form id="provider-threshold-form" class="form-grid spacer">'+field('Avisarme al alcanzar este saldo (USD/USDT)','threshold',limit,'number')+'<button type="submit" class="btn secondary small">Guardar umbral en este dispositivo</button></form><button type="button" class="btn ghost small" data-action="check-provider-balance">Actualizar ahora</button></section>';
}
async function pollProviderBalance(){
 if(!S.user||S.providerBusy)return;
 S.providerBusy=true;
 try{
  S.providerBalance=await request('/admin/balance',{service:'engagement'});
  const x=S.providerBalance,limit=Number(S.balanceThreshold??10);
  const low=x.verified===true&&Number.isFinite(x.available)&&x.available<=limit;
  if(low&&!S.providerLow){flash('Saldo bajo de Central One: '+Number(x.available).toFixed(4)+' '+(x.currency||'USD')+'.',true)}
  S.providerLow=low;
 }catch(e){S.providerBalance={verified:false,reason:e.message||'No se pudo consultar el saldo'};}
 finally{S.providerBusy=false;const box=$('rs-provider-balance-box');if(box&&!box.contains(document.activeElement))box.innerHTML=providerBalancePanel(S.page==='overview');}
}
function rsAvailabilityPanel(){
 const a=S.cache.commerce?.availability,known=typeof a?.paused==='boolean';
 const state=!known?'Estado sin consultar':a.open?'Pagos activos':a.paused?'Pagos pausados':'Cerrada';
 const description=!known?'Consulta el estado actual antes de modificar la recepción de pedidos.':a.paused?'La tienda está pausada: los clientes no pueden iniciar nuevos pagos.':!a.baseEnabled?'La recepción general está desactivada desde Finanzas.':'La recepción está habilitada y la tienda puede recibir pedidos.';
 const action=!known?'Consultar estado':a.paused?'Reactivar pagos':'Pausar pagos';
 const actionType=!known?'refresh-store-pause':'toggle-store-pause';
 const tone=!known?'checking':a.open?'online':'paused';
 return '<section class="rs-availability-card rs-availability-card-v2"><div class="rs-availability-main"><span class="rs-availability-icon">'+ico('payments')+'</span><div class="rs-availability-copy"><span class="rs-availability-eyebrow">DISPONIBILIDAD DE LA TIENDA</span><div class="rs-availability-heading"><h2>Horario y pagos</h2><span class="rs-availability-state '+tone+'"><i></i>'+esc(state)+'</span></div><p>'+esc(description)+'</p></div></div><div class="rs-availability-footer"><div class="rs-availability-hours"><span class="rs-availability-clock">◷</span><span><small>HORARIO DE ATENCIÓN</small><strong>10:00 a. m. — 10:00 p. m.</strong><em>Gestión manual de disponibilidad</em></span></div><button type="button" class="rs-availability-action-btn '+(!known||a.paused?'is-primary':'is-danger')+'" data-action="'+actionType+'">'+(a?.paused?'Activar recepción':!known?'Consultar ahora':'Pausar recepción')+' <i>→</i></button></div></section>';
}
function rsPaintAvailability(){
 const box=$('rs-store-availability');if(!box)return;
 const show=!WORKER_MODE&&S.page==='overview';box.hidden=!show;
 if(show)box.innerHTML=rsAvailabilityPanel();else box.replaceChildren();
}
let lastAdminInteraction=Date.now();
for(const event of ['pointerdown','keydown','touchstart'])document.addEventListener(event,()=>{lastAdminInteraction=Date.now()},{passive:true});
async function rsAdminPresence(paused){if(typeof paused!=='boolean'&&(document.visibilityState!=='visible'||Date.now()-lastAdminInteraction>60000))return null;try{const result=await request('/admin/store-availability',{method:'POST',body:typeof paused==='boolean'?{paused}:{}});S.cache.commerce={...S.cache.commerce,availability:result};rsPaintAvailability();return result}catch(e){if(typeof paused==='boolean')throw e;return null}}
function dashboardOrder(o){
 const paid=o.paymentStatus==='paid';
 const amount=Number(o.amount);
 const amountLabel=Number.isFinite(amount)&&amount>0?money(amount)+' '+esc(o.currency||''):'Importe no disponible';
 const payment=paid?'<span class="rs-dashboard-payment is-paid"><i></i>Pago confirmado</span>':'<span class="rs-dashboard-payment is-unpaid"><i></i>Pago pendiente</span>';
 const customer=o.customerName||o.customer_name||o.username||o.playerName||'Cliente';
 return '<article class="rs-dashboard-line"><div class="rs-dashboard-order-top"><span class="rs-dashboard-order-icon">'+ico('orders')+'</span><div class="rs-dashboard-order-title"><strong>'+esc(o.game||'Recarga')+'</strong><small>'+esc(o.offer||'Oferta')+'</small></div><b class="rs-dashboard-order-amount">'+amountLabel+'</b></div><div class="rs-dashboard-order-meta"><span><small>ORDEN</small><b>'+esc(o.code||'Sin código')+'</b></span><span><small>CLIENTE</small><b>'+esc(customer)+'</b></span><span><small>FECHA</small><b>'+date(o.created||o.createdAt)+'</b></span></div><div class="rs-dashboard-order-bottom"><div class="rs-dashboard-order-badges">'+status(o.status)+payment+'</div><button type="button" class="rs-dashboard-open" data-page="orders">Ver pedido <i>→</i></button></div></article>';
}
function drawOverview(){
 rsPaintAvailability();
 const orders=S.cache.orders?.orders||[],sales=S.cache.sales,traffic=S.cache.traffic;
 const unpaid=orders.filter(o=>o.status==='pending'&&o.paymentStatus!=='paid').length;
 const paid=orders.filter(o=>o.paymentStatus==='paid'&&o.status!=='completed').length;
 const processing=orders.filter(o=>['processing','partially_completed'].includes(o.status)).length;
 const attention=unpaid+paid+processing;
 const latest=orders.slice().sort((a,b)=>new Date(b.created)-new Date(a.created)).slice(0,6);
 const completed=orders.filter(o=>o.status==='completed').length;
 const todayVisitors=traffic?.todayVisitors??'—',activeVisitors=traffic?.activeVisitors??'—';
 const salesCount=sales?.count??'—';
 $('admin-view').innerHTML=
 '<section class="rs-home-hero">'+
  '<div class="rs-home-hero-copy"><span class="rs-home-eyebrow"><i></i> CENTRO DE OPERACIONES · REFILLS SHOP</span>'+
  '<h2>Todo bajo control.<br><em>Tu tienda en un solo lugar.</em></h2>'+
  '<p>Supervisa las recargas, revisa lo urgente y accede rápidamente a las herramientas de tu negocio.</p>'+
  '<div class="rs-home-hero-actions"><button type="button" class="btn primary" data-page="orders">Abrir pedidos <span>→</span></button><button type="button" class="btn secondary" data-action="refresh-all">Actualizar información <span>↻</span></button></div></div>'+
  '<div class="rs-home-hero-orbit"><div class="rs-home-orbit-ring"></div><div class="rs-home-orbit-core">'+ico('overview')+'<strong>REFILLS</strong><small>OPERACIONES</small></div><span class="rs-home-orbit-dot dot-a"></span><span class="rs-home-orbit-dot dot-b"></span><span class="rs-home-orbit-dot dot-c"></span><div class="rs-home-live"><i></i><span>Sistema operativo</span></div></div>'+
 '</section>'+
 '<div id="rs-provider-balance-box" class="rs-overview-provider">'+providerBalancePanel(true)+'</div>'+
 '<section class="rs-home-section rs-home-attention"><div class="rs-home-section-head"><div><span class="rs-home-kicker">CENTRO DE CONTROL</span><h2>¿Qué necesita atención?</h2><p>Lo que necesita tu atención en este momento.</p></div><span class="rs-home-counter">'+attention+' <small>por revisar</small></span></div>'+
 '<div class="rs-home-priority-grid">'+
 '<button class="rs-home-priority priority-payment" data-page="orders"><span class="rs-home-priority-icon">'+ico('payments')+'</span><span class="rs-home-priority-text"><small>ACCIÓN PENDIENTE</small><strong>Esperan pago</strong><em>Comprobar pagos recibidos</em></span><b>'+unpaid+'</b><i>→</i></button>'+
 '<button class="rs-home-priority priority-delivery" data-page="orders"><span class="rs-home-priority-icon">'+ico('check')+'</span><span class="rs-home-priority-text"><small>PRIORIDAD DE ENTREGA</small><strong>Pagados por entregar</strong><em>Completar las recargas</em></span><b>'+paid+'</b><i>→</i></button>'+
 '<button class="rs-home-priority priority-process" data-page="orders"><span class="rs-home-priority-icon">'+ico('refresh')+'</span><span class="rs-home-priority-text"><small>SEGUIMIENTO</small><strong>En proceso</strong><em>Consultar operaciones activas</em></span><b>'+processing+'</b><i>→</i></button>'+
 '</div></section>'+
 '<section class="rs-home-section"><div class="rs-home-section-head"><div><span class="rs-home-kicker">INDICADORES</span><h2>Tu tienda en cifras</h2><p>Actividad disponible en los registros actuales.</p></div><button class="btn secondary small" data-page="traffic">Ver estadísticas →</button></div>'+
 '<div class="rs-home-metrics">'+
 '<article class="rs-home-metric"><span class="rs-home-metric-icon">'+ico('eye')+'</span><small>VISITAS DE HOY</small><strong>'+esc(todayVisitors)+'</strong><em>Personas que visitaron la tienda</em></article>'+
 '<article class="rs-home-metric"><span class="rs-home-metric-icon">'+ico('customers')+'</span><small>CLIENTES EN LÍNEA</small><strong>'+esc(activeVisitors)+'</strong><em>Sesiones activas ahora</em></article>'+
 '<article class="rs-home-metric"><span class="rs-home-metric-icon">'+ico('orders')+'</span><small>VENTAS · 30 DÍAS</small><strong>'+esc(salesCount)+'</strong><em>Pedidos contabilizados</em></article>'+
 '<article class="rs-home-metric"><span class="rs-home-metric-icon">'+ico('check')+'</span><small>PEDIDOS COMPLETADOS</small><strong>'+completed+'</strong><em>Pedidos completados registrados</em></article>'+
 '</div></section>'+
 '<section class="rs-home-section"><div class="rs-home-section-head"><div><span class="rs-home-kicker">ATAJOS DE TRABAJO</span><h2>Accesos directos</h2><p>Entra en las áreas principales sin perder tiempo.</p></div></div>'+
 '<div class="rs-home-shortcuts">'+
 '<button class="rs-home-shortcut" data-page="orders"><span>'+ico('orders')+'</span><b>Pedidos</b><small>Pagos y entregas</small><i>↗</i></button>'+
 '<button class="rs-home-shortcut" data-page="chat"><span>'+ico('customers')+'</span><b>Atención al cliente</b><small>Conversaciones</small><i>↗</i></button>'+
 '<button class="rs-home-shortcut" data-page="games"><span>'+ico('games')+'</span><b>Catálogo</b><small>Juegos y ofertas</small><i>↗</i></button>'+
 '<button class="rs-home-shortcut" data-page="payments"><span>'+ico('payments')+'</span><b>Pagos y tasas</b><small>Métodos y conversiones</small><i>↗</i></button>'+
 '<button class="rs-home-shortcut" data-page="finances"><span>'+ico('overview')+'</span><b>Finanzas</b><small>Caja y movimientos</small><i>↗</i></button>'+
 (WORKER_MODE?'':'<button class="rs-home-shortcut" data-page="staff"><span>'+ico('customers')+'</span><b>Trabajadores</b><small>Equipo y liquidaciones</small><i>↗</i></button>')+
 '</div></section>'+
 '<div class="rs-home-bottom-grid rs-intelligence-grid"><section class="rs-home-section rs-home-orders rs-recent-card"><div class="rs-home-section-head"><div><span class="rs-home-kicker">ACTIVIDAD RECIENTE</span><h2>Últimos pedidos</h2><p>Las seis operaciones más recientes.</p></div><button class="btn secondary small" data-page="orders">Ver todos →</button></div>'+
 (latest.length?'<div class="rs-recent-list">'+latest.map(dashboardOrder).join('')+'</div>':empty('Todavía no hay pedidos','Cuando recibas una recarga aparecerá aquí.'))+
 '</section><section class="rs-home-section rs-home-health rs-stats-card"><div class="rs-home-section-head"><div><span class="rs-home-kicker">ESTADO GENERAL</span><h2>Tu operación</h2><p>Indicadores de atención y actividad.</p></div><span class="rs-home-health-mark">'+ico('overview')+'</span></div>'+
 '<div class="rs-home-health-row"><span><i class="health-blue"></i> Pedidos esperando pago</span><b>'+unpaid+'</b></div>'+
 '<div class="rs-home-health-row"><span><i class="health-green"></i> Pagados por entregar</span><b>'+paid+'</b></div>'+
 '<div class="rs-home-health-row"><span><i class="health-amber"></i> En proceso</span><b>'+processing+'</b></div>'+
 '<div class="rs-home-health-total"><span>Total por revisar</span><strong>'+attention+'</strong></div>'+
 '<button class="btn primary full" data-page="orders">Gestionar operaciones →</button>'+
 '</section></div>'+
 '<details class="rs-home-team"><summary><span>'+ico('customers')+' Notas y herramientas del equipo</span><b>Mostrar +</b></summary><div class="rs-home-team-content"><section class="surface section"><h2>Notas del equipo</h2><div id="team-work-notes">Cargando notas…</div></section>'+(WORKER_MODE?'':'<section class="surface section"><h2>Administración del equipo</h2><p>Gestiona los accesos, permisos y trabajadores autorizados.</p><button class="btn secondary" data-page="staff">Gestionar trabajadores →</button></section>')+'</div></details>';
 void loadTeamNotes();
}
async function loadTeamNotes(){
 try{const x=await request('/admin/work-notes',{service:'staff'}),el=$('team-work-notes');if(!el)return;
 el.innerHTML=x.notes.map(n=>'<article class="record"><div><strong>'+esc(n.order?.code||'Pedido')+' · '+esc(n.author)+'</strong><small>'+date(n.createdAt)+' · '+(n.kind==='attention'?'Requiere atención':'Seguimiento')+'</small><p>'+esc(n.body)+'</p></div></article>').join('')||'<p class="muted">El equipo aún no ha dejado notas.</p>';
 }catch(e){const el=$('team-work-notes');if(el)el.textContent=e.message||'No se pudieron cargar las notas.'}
}
function drawTraffic(){
 const x=S.cache.traffic||{},days=Array.isArray(x.daily)?x.daily:[],hours=Array.isArray(x.hourly)?x.hourly:[];
 $('admin-view').innerHTML='<div class="grid four">'+metric('CONECTADOS AHORA',x.activeVisitors??'—','Sesiones activas · últimos 3 minutos','eye')+metric('VISITANTES HOY',x.todayVisitors??'—','Sesiones aproximadas · horario del negocio','customers')+metric('REGISTRADOS HOY',x.registeredToday??'—','Perfiles nuevos · horario del negocio','customers')+metric('PÁGINAS VISTAS HOY',x.todayViews??'—','Secciones únicas por sesión','overview')+'</div><div class="spacing"></div>'+
 '<div class="rs-analytics-grid">'+adminLineChart(hours,'visitors','Actividad durante el día')+adminLineChart(days,'visitors','Visitantes por día')+'</div>'+
 '<section class="surface section"><div class="panel-head"><div><h2>Proceso de compra · últimos 7 días</h2><small>Sesiones aproximadas por paso. No se guardan datos personales.</small></div></div><div class="grid four">'+[['offer','Oferta vista'],['account','Registro requerido'],['payment','Pago iniciado'],['order','Pedido creado']].map(([key,title])=>metric(title,Number(x.funnel?.[key]||0),'Sesiones distintas','overview')).join('')+'</div></section>';
}

function teamReceiptsPanel(){
 const data=S.cache.teamTransfers,events=data?.events||[];
 return '<section class="surface section"><div class="panel-head"><div><h2>¿Qué administrador recibió el pago?</h2><small>Cuenta vinculada al teléfono que registró el SMS · últimos 25 registros</small></div>'+ico('payments')+'</div><p>El receptor identifica la cuenta del teléfono. El estado del pedido indica si el pago quedó confirmado.</p><div class="list">'+(events.length?events.map(e=>'<article class="record"><div><h3>'+esc(e.workerName||'Registro antiguo · sin administrador atribuido')+'</h3><p><strong>'+esc(money(e.amount)+' '+(e.method==='mobile'?'SM':'CUP'))+'</strong> · '+esc(paymentMethodLabel(e.method))+'</p><small>Teléfono: '+esc(e.device||'Sin identificar')+' · '+date(e.receivedAt)+'</small><p>'+esc(e.senderPhone?'Origen: '+e.senderPhone:e.reference?'Referencia: '+e.reference:'')+(e.receiverAccount?' · Cuenta: '+esc(e.receiverAccount):'')+'</p><small>Pedido: '+esc(e.order?.code||'Sin pedido asociado')+'</small></div>'+tag(e.order?.payment_status==='paid'?'Pago confirmado':'SMS registrado · pendiente',e.order?.payment_status==='paid'?'good':'warn')+'</article>').join(''):'<p>No hay SMS registrados.</p>')+'</div><a class="btn secondary full" href="/REFILLSHOP/admin/roles.html?screen=history">Ver todas las transferencias o SMS</a></section>';
}
function drawMovements(){
 const orders=S.cache.orders?.orders||[],sm=S.cache.payEvents?.events||[],cup=S.cache.cupEvents?.events||[],deposits=S.cache.reseller?.deposits||[];
 const rows=[
  ...orders.map(o=>({time:o.created,title:o.game||'Pedido',detail:(o.code||'')+' · '+paymentMethodLabel(o.method),amount:money(o.amount)+' '+(o.currency||''),state:o.paymentStatus==='paid'?'Pago confirmado':o.status==='refunded'?'Reembolsado':'Pago sin confirmar',tone:o.paymentStatus==='paid'?'good':'warn',type:'order',mark:'ORD'})),
  ...sm.map(e=>({time:e.receivedAt,title:'Aviso saldo móvil',detail:e.orderCode||'Sin pedido vinculado',amount:money(e.amount)+' SM',state:e.paymentStatus==='paid'?'Pedido pagado':'Aviso detectado',tone:e.paymentStatus==='paid'?'good':'warn',type:'mobile',mark:'SM'})),
  ...cup.map(e=>({time:e.smsAt,title:e.method==='card'?'Aviso Transfermóvil':'Aviso MiTransfer',detail:e.orderCode||'Sin pedido vinculado',amount:money(e.amount)+' CUP',state:e.paymentStatus==='paid'?'Pedido pagado':'Aviso detectado',tone:e.paymentStatus==='paid'?'good':'warn',type:e.method==='card'?'transfer':'mitransfer',mark:'CUP'})),
  ...deposits.map(d=>({time:d.created_at||d.created,title:'Depósito revendedor',detail:d.customerName||d.code||'',amount:money(d.amount||d.amountUsdt||0)+' '+(d.currency||'USDT'),state:d.status||'Pendiente',tone:d.status==='completed'?'good':'warn',type:'deposit',mark:'USDT'}))
 ].sort((a,b)=>new Date(b.time||0)-new Date(a.time||0));
 const paidCount=orders.filter(o=>o.paymentStatus==='paid').length+sm.filter(e=>e.paymentStatus==='paid').length+cup.filter(e=>e.paymentStatus==='paid').length;
 const pendingCount=orders.filter(o=>o.paymentStatus!=='paid').length+sm.filter(e=>e.paymentStatus!=='paid').length+cup.filter(e=>e.paymentStatus!=='paid').length;
 const totalCount=rows.length;
 const cards=rows.length?rows.slice(0,120).map(v=>'<article class="rs-movement rs-movement-card-v2 tone-'+esc(v.tone)+'">'+
  '<div class="rs-movement-identity"><span class="rs-movement-kind kind-'+esc(v.type)+'">'+esc(v.mark)+'</span><div class="rs-movement-copy"><strong>'+esc(v.title)+'</strong><small>'+esc(v.detail||'Sin referencia')+'</small><em>'+date(v.time)+'</em></div></div>'+
  '<div class="rs-movement-value"><b>'+esc(v.amount)+'</b>'+tag(v.state,v.tone)+'</div>'+
 '</article>').join(''):empty('Sin movimientos','Actualiza para consultar los registros.');
 $('admin-view').innerHTML=teamReceiptsPanel()+
 '<section class="surface section rs-movements-panel-v2">'+
  '<div class="panel-head"><div><span class="rs-movements-kicker">OPERACIONES · REGISTRO</span><h2>Movimientos recientes</h2><small>Pedidos, depósitos y avisos recibidos por los métodos de pago.</small></div><span class="rs-movements-total"><b>'+totalCount+'</b><small>registros</small></span></div>'+
  '<div class="rs-movements-summary-v2">'+
   '<div><small>Pagos confirmados</small><b>'+paidCount+'</b></div>'+
   '<div><small>Pendientes de confirmar</small><b>'+pendingCount+'</b></div>'+
   '<div><small>Depósitos revendedor</small><b>'+deposits.length+'</b></div>'+
  '</div>'+
  '<p class="rs-movements-safety-note">'+ico('alert')+' Un SMS detectado no confirma por sí solo que el dinero ingresó. Revisa el pedido y la cuenta receptora antes de confirmar manualmente.</p>'+
  '<div class="rs-movements-list-v2">'+cards+'</div>'+
  '<p class="footer-caption">Esta vista muestra los registros más recientes; usa Pedidos y Finanzas para consultar detalles y efectuar acciones.</p>'+
  '<div class="row-actions"><button class="btn secondary small" data-page="orders">Ir a pedidos</button><button class="btn secondary small" data-page="payments">Ir a pagos y tasas</button></div>'+
 '</section>';
}
function drawGames(){
 const games=S.cache.games||[],offers=S.cache.offers||[];
 const q=String(S.gamesQuery||'').trim().toLocaleLowerCase('es');
 const filter=S.gamesFilter||'all';
 const count=id=>offers.filter(o=>o.game_id===id).length;
 const published=games.filter(g=>g.active!==false).length;
 const hidden=games.length-published;
 const filtered=games.filter(g=>{
  const matchesQuery=!q||[g.name,g.id].some(v=>String(v||'').toLocaleLowerCase('es').includes(q));
  const matchesState=filter==='all'||(filter==='published'?g.active!==false:g.active===false);
  return matchesQuery&&matchesState;
 }).sort((a,b)=>String(a.name||'').localeCompare(String(b.name||''),'es'));
 const gameCard=g=>{
  const image=/^https:\/\//i.test(g.imageUrl||'')?g.imageUrl:'/REFILLSHOP/assets/refills-icon.png';
  const active=g.active!==false,offerCount=count(g.id);
  return '<article class="rs-game-card">'+
   '<div class="rs-game-card-main"><img class="rs-game-image" src="'+esc(image)+'" alt="" loading="lazy" onerror="this.onerror=null;this.src=\'/REFILLSHOP/assets/refills-icon.png\'">'+
   '<div class="rs-game-info"><strong>'+esc(g.name||'Juego sin nombre')+'</strong><span class="rs-game-id">'+esc(g.id)+'</span>'+
   '<div class="rs-game-meta"><span class="rs-game-status '+(active?'is-published':'is-hidden')+'"><i></i>'+(active?'Publicado':'Oculto')+'</span><span>'+offerCount+' '+(offerCount===1?'oferta':'ofertas')+'</span></div></div></div>'+
   '<div class="rs-game-actions"><button type="button" class="btn secondary" data-action="edit-game" data-id="'+esc(g.id)+'">Editar</button>'+
   '<button type="button" class="btn primary" data-page="offers" data-game="'+esc(g.id)+'">Ver ofertas</button>'+
   (active?'<button type="button" class="btn danger rs-game-delete" data-action="delete-game" data-id="'+esc(g.id)+'" aria-label="Eliminar '+esc(g.name)+'">Eliminar</button>':'<button type="button" class="btn secondary rs-game-restore" data-action="restore-game" data-id="'+esc(g.id)+'">Restaurar</button>')+
   '</div></article>';
 };
 $('admin-view').innerHTML='<section class="rs-cat-page rs-games-workspace">'+
  '<header class="rs-games-header"><div><span class="rs-cat-kicker">CATÁLOGO / ADMINISTRACIÓN</span><h2>Juegos</h2><p>Organiza los juegos que se muestran en tu tienda.</p></div><button type="button" id="rs-add-game" class="btn primary rs-games-add">'+ico('plus')+' Añadir juego</button></header>'+
  '<div class="rs-games-stats"><div><strong>'+games.length+'</strong><span>Total de juegos</span></div><div><strong>'+published+'</strong><span>Publicados</span></div><div><strong>'+hidden+'</strong><span>Ocultos</span></div></div>'+
  '<div class="rs-games-controls"><label class="rs-games-search"><input id="games-quick-search" type="search" autocomplete="off" placeholder="Buscar por nombre o identificador…" value="'+esc(S.gamesQuery||'')+'"></label>'+
  '<div class="rs-games-filters" role="group" aria-label="Filtrar juegos">'+
   '<button type="button" class="'+(filter==='all'?'active':'')+'" data-action="games-filter" data-value="all">Todos <b>'+games.length+'</b></button>'+
   '<button type="button" class="'+(filter==='published'?'active':'')+'" data-action="games-filter" data-value="published">Publicados <b>'+published+'</b></button>'+
   '<button type="button" class="'+(filter==='hidden'?'active':'')+'" data-action="games-filter" data-value="hidden">Ocultos <b>'+hidden+'</b></button>'+
  '</div></div>'+
  '<div class="rs-games-list">'+(filtered.length?filtered.map(gameCard).join(''):'<div class="rs-games-empty"><strong>'+(games.length?'No hay resultados':'Todavía no hay juegos')+'</strong><span>'+(games.length?'Prueba otra búsqueda o cambia el filtro.':'Añade tu primer juego para comenzar a organizar el catálogo.')+'</span>'+(games.length?'':'<button type="button" class="btn primary" id="rs-add-game-empty">Añadir primer juego</button>')+'</div>')+'</div>'+
  '<footer class="rs-games-footer">Mostrando '+filtered.length+' de '+games.length+' juegos</footer></section>';
 const addGame=()=>{S.editingGameId=null;openGameEditor()};
 $('rs-add-game')?.addEventListener('click',addGame);
 $('rs-add-game-empty')?.addEventListener('click',addGame);
 const search=$('games-quick-search');
 if(search)search.addEventListener('input',()=>{
  S.gamesQuery=search.value;
  const pos=search.selectionStart;
  drawGames();
  const next=$('games-quick-search');
  next?.focus();
  if(next&&pos!==null)next.setSelectionRange(pos,pos);
 });
}
function openGameEditor(){
 const games=S.cache.games||[],g=games.find(x=>x.id===S.editingGameId)||null;
 const slug=(g?.name||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,60);
 openModal(g?'Editar juego':'Añadir juego',
  '<form id="game-form" class="rs-game-editor" novalidate>'+
   '<div class="rs-game-editor-intro"><span class="rs-cat-kicker">'+(g?'CONFIGURACIÓN DEL JUEGO':'NUEVO ELEMENTO DEL CATÁLOGO')+'</span><p>'+(g?'Actualiza el nombre o la imagen. El identificador se conserva para proteger las ofertas existentes.':'Completa los datos básicos. El identificador se genera automáticamente a partir del nombre.')+'</p></div>'+
   '<label class="rs-game-field">Nombre del juego<input name="name" maxlength="90" placeholder="Ej. Free Fire" value="'+esc(g?.name||'')+'" required autocomplete="off"></label>'+
   '<label class="rs-game-field">Identificador<input name="idPreview" value="'+esc(g?.id||slug)+'" readonly aria-readonly="true"><small>'+(g?'Identificador permanente':'Se crea automáticamente; no necesitas escribirlo')+'</small></label>'+
   '<input type="hidden" name="id" value="'+esc(g?.id||slug)+'"><input type="hidden" name="category" value="'+esc(g?.tag||'Juegos')+'">'+
   '<label class="rs-game-field">Imagen del juego <span>Opcional</span><input name="imageUrl" type="url" inputmode="url" placeholder="https://…" value="'+esc(g?.imageUrl||'')+'"><small>Usa un enlace HTTPS directo a la imagen.</small></label>'+
   (g?'<details class="rs-game-advanced"><summary>Opciones avanzadas</summary><label class="rs-game-field">Ganancia general (%)<input type="number" name="marginPercent" min="0" max="300" step="0.01" inputmode="decimal" value="'+esc(g.marginPercent??0)+'"></label><label class="rs-game-check"><input type="checkbox" name="applyAllMargins"> Aplicar esta ganancia a todas las ofertas del juego</label><label class="rs-game-check"><input type="checkbox" name="featured" '+(g.featured?'checked':'')+'> Destacar en la tienda</label></details>':'<input type="hidden" name="featured" value="false">')+
   '<div class="rs-game-editor-actions"><button class="btn primary" type="submit">'+(g?'Guardar cambios':'Crear juego')+'</button><button class="btn secondary" type="button" data-action="cancel-edit-game">Cancelar</button></div>'+
  '</form>');
 const form=$('game-form');
 if(form){
  // El listener delegado global procesa game-form; evita doble envío.
  if(!g){
   const name=form.elements.namedItem('name'),idField=form.elements.namedItem('id'),preview=form.elements.namedItem('idPreview');
   name.addEventListener('input',()=>{
    const value=name.value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,60);
    idField.value=value;preview.value=value;
   });
  }
 }
}
function regionMarginPanel(){
 const games=(S.cache.games||[]).filter(g=>g.active),offers=S.cache.offers||[];
 const game=games.find(g=>g.id===S.regionGame)||games[0]||null;
 const regions=[...new Set(offers.filter(o=>o.game_id===game?.id).map(o=>String(o.provider_region||'').trim()).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'es'));
 const region=regions.includes(S.regionName)?S.regionName:(regions[0]||'');
 const relevant=offers.filter(o=>o.game_id===game?.id&&String(o.provider_region||'').trim()===region);
 const unique=[...new Set(relevant.map(o=>Number(o.margin_percent||0)))];
 const storedPct=unique.length===1?unique[0]:null;
 const percentage=S.regionMarginPct!==null&&game?.id===S.regionGame&&region===S.regionName?S.regionMarginPct:storedPct;
 const example=relevant.find(o=>Number(o.provider_price_usdt)>0)||null;
 const rate=Number(S.cache.store?.config?.buySmPerUsdt||0),cup=Number(S.cache.store?.config?.cupPerSm||0);
 const previewValue=example&&Number.isFinite(percentage)?Math.floor((Number(example.provider_price_usdt)*(1+percentage/100)+1e-9)*100)/100:null;
 const sm=previewValue!==null&&rate>0?Math.ceil(previewValue*rate):null;
 const cupValue=sm!==null&&cup>0?Math.ceil(sm*cup):null;
 return '<section class="surface section rs-regional-margin-panel"><div class="panel-head"><div><span class="tag">CONTROL DE GANANCIA POR REGIÓN</span><h2>Ganancia de un juego por región</h2><small>Cambia el porcentaje de las ofertas existentes en una región, sin modificar las demás.</small></div>'+ico('offers')+'</div>'
 +'<div class="form-grid"><label>Juego<select id="region-margin-game">'+games.map(g=>'<option value="'+esc(g.id)+'" '+(g.id===game?.id?'selected':'')+'>'+esc(g.name)+'</option>').join('')+'</select></label>'
 +'<label>Región<select id="region-margin-region">'+regions.map(r=>'<option value="'+esc(r)+'" '+(region===r?'selected':'')+'>'+esc(r)+'</option>').join('')+'</select></label>'
 +'<label>Ganancia sobre el costo del proveedor (%)<input id="region-margin-pct" type="number" min="0" max="300" step="0.01" inputmode="decimal" value="'+(percentage===null?'':percentage)+'" placeholder="'+(unique.length>1?'Las ofertas tienen márgenes diferentes':'Ejemplo: 30')+'"></label>'
 +'<div class="preview" id="region-margin-preview"><small>'+relevant.length+' OFERTAS EN '+esc(region||'ESTA REGIÓN')+'</small><strong id="region-margin-preview-value">'+(previewValue!==null?usd(previewValue)+' USDT':'Introduce el porcentaje')+'</strong><span id="region-margin-preview-other">'+(cupValue!==null?money(sm)+' SM · '+money(cupValue)+' CUP':'Vista previa según las tasas globales')+'</span></div>'
 +'</div><div class="form-actions"><button type="button" class="btn primary" data-action="region-margin-save" '+(!relevant.length?'disabled':'')+'>Guardar ganancia de esta región</button></div>'
 +'<p class="footer-caption">Se actualizarán '+relevant.length+' ofertas de '+esc(game?.name||'Juego')+' · '+esc(region||'Sin región')+'. Las ofertas, estados y precios de otras regiones no se tocan. Los pedidos existentes conservan su importe original.</p>'
 +'</section><div class="spacing"></div>';
}
function updateRegionMarginPreview(){
 const box=$('region-margin-preview'),value=$('region-margin-preview-value'),other=$('region-margin-preview-other');
 const gameId=$('region-margin-game')?.value,region=$('region-margin-region')?.value,percent=Number($('region-margin-pct')?.value);
 const o=(S.cache.offers||[]).find(x=>x.game_id===gameId&&x.provider_region===region&&Number(x.provider_price_usdt)>0);
 const config=S.cache.store?.config||{},rate=Number(config.buySmPerUsdt),cup=Number(config.cupPerSm);
 const valid=$('region-margin-pct')?.value.trim()!==''&&Number.isFinite(percent)&&percent>=0&&percent<=300;
 if(box)box.classList.toggle('invalid',!valid);
 if(!valid||!o){if(value)value.textContent='Introduce una ganancia entre 0 y 300 %';if(other)other.textContent='No se cambiará ningún precio hasta que confirmes.';return}
 const usdt=Math.floor((Number(o.provider_price_usdt)*(1+percent/100)+1e-9)*100)/100;
 const sm=Math.ceil(usdt*rate);
 if(value)value.textContent=usd(usdt)+' USDT';
 if(other)other.textContent=rate>0&&cup>0?money(sm)+' SM · '+money(Math.ceil(sm*cup))+' CUP':'Revisa las tasas de conversión';
}

function bulkOffersPanel(){
 const games=(S.cache.games||[]).filter(g=>g.active),families=S.cache.coFamilies||[],regions=S.cache.bulkRegions||[];
 const cfg=S.cache.store?.config||{},selectedGame=games.find(g=>g.id===S.bulkGame)||games[0];
 const selectedMargin=Number.isFinite(S.bulkMargin)?S.bulkMargin:Number(selectedGame?.marginPercent||0);
 const product=S.cache.bulkFamilySample;
 const rate=Number(cfg.buySmPerUsdt||0),cup=Number(cfg.cupPerSm||0);
 const price=product&&Number(product.resellerPrice)>0?Math.floor((Number(product.resellerPrice)*(1+selectedMargin/100)+1e-9)*100)/100:0;
 const sm=price>0?Math.ceil(price*rate):0;
 return '<section class="surface section rs-bulk-panel"><div class="panel-head"><div><span class="tag">REFILLS SHOP · IMPORTACIÓN REGIONAL</span><h2>Importar ofertas por juego y región</h2><small>Elige una familia de Central One y exactamente una región. No se alterarán otras regiones.</small></div>'+ico('offers')+'</div>'
 +'<div class="form-grid"><label>Juego de tu tienda<select id="bulk-game" required>'+games.map(g=>'<option value="'+esc(g.id)+'" '+(selectedGame?.id===g.id?'selected':'')+'>'+esc(g.name)+'</option>').join('')+'</select></label>'
 +'<label>Juego / familia en Central One<select id="bulk-family" required><option value="">Selecciona la familia</option>'+families.map(f=>'<option value="'+esc(f.id)+'" '+(S.bulkFamily===f.id?'selected':'')+'>'+esc(f.name)+'</option>').join('')+'</select></label>'
 +'<label>Región exacta<select id="bulk-region" required '+(!S.bulkFamily?'disabled':'')+'><option value="">'+(S.bulkFamily?'Selecciona región':'Selecciona familia primero')+'</option>'+regions.map(r=>'<option value="'+esc(r)+'" '+(S.bulkRegion===r?'selected':'')+'>'+esc(r)+'</option>').join('')+'</select></label>'
 +'<label>Ganancia para esta región (%)<input id="bulk-margin" type="number" min="0" max="300" step="0.01" value="'+selectedMargin+'" required></label>'
 +'<div class="preview rs-bulk-preview" id="bulk-preview"><small>EJEMPLO · PRECIO DE UNA OFERTA REAL</small><strong id="bulk-preview-price">'+(price?usd(price)+' USDT':'Selecciona familia y región')+'</strong><span id="bulk-preview-conversion">'+(price?money(sm)+' SM · '+money(Math.ceil(sm*cup))+' CUP':'La vista previa usa precios y tasas de Central One')+'</span></div></div>'
 +'<div class="form-actions rs-bulk-actions"><button class="btn secondary" data-action="bulk-apply" type="button" '+(!games.length||!S.bulkRegion?'disabled':'')+'>Actualizar precios de esta región</button><button class="btn primary" data-action="bulk-import" type="button" '+(!games.length||!S.bulkRegion?'disabled':'')+'>Importar todas las ofertas de esta región</button></div>'
 +'<div id="bulk-progress" class="alert-note" aria-live="polite">'+esc(S.bulkNotice||'La importación no realiza compras. Se guardan ofertas en Supabase y se validan los precios con el proveedor; las ventas siguen sujetas a su habilitación.')+'</div>'
 +(S.cache.store?.salesEnabled===true?'<div class="alert-note warn"><strong>Ventas activas.</strong> Por seguridad, pausa temporalmente los cobros en <button type="button" data-page="payments" class="btn ghost small">Pagos y tasas</button> antes de importar o actualizar todos los precios. No pausaremos las ventas automáticamente.</div>':'')
 +(!families.length?'<div class="alert-note warn">No se obtuvo el catálogo de Central One. Comprueba su conexión en el apartado Integraciones.</div>':'')
 +'</section><div class="spacing"></div>';
}
function updateBulkPreview(){
 const raw=Number(S.cache.bulkFamilySample?.resellerPrice),margin=Number($('bulk-margin')?.value);
 const rate=Number(S.cache.store?.config?.buySmPerUsdt||0),cup=Number(S.cache.store?.config?.cupPerSm||0);
 const valid=!!S.bulkRegion&&Number.isFinite(raw)&&raw>0&&Number.isFinite(margin)&&margin>=0&&margin<=300&&rate>0&&cup>0;
 const price=valid?Math.floor((raw*(1+margin/100)+1e-9)*100)/100:0,sm=Math.ceil(price*rate);
 const top=$('bulk-preview-price'),bottom=$('bulk-preview-conversion');
 if(top)top.textContent=valid?usd(price)+' USDT':'Selecciona una región válida';
 if(bottom)bottom.textContent=valid?money(sm)+' SM · '+money(Math.ceil(sm*cup))+' CUP · '+S.cache.bulkFamilySample.name:'No hay precios inventados ni mezcla de regiones';
 const available=!!S.bulkRegion&&valid;
 for(const action of ['bulk-apply','bulk-import']){const b=document.querySelector('[data-action="'+action+'"]');if(b)b.disabled=!available}
}
function bulkArgs(){
 const gameId=$('bulk-game')?.value,familyId=$('bulk-family')?.value,region=$('bulk-region')?.value,marginPercent=Number($('bulk-margin')?.value);
 if(!gameId||!familyId||!region||!Number.isFinite(marginPercent)||marginPercent<0||marginPercent>300)throw Error('Selecciona juego, familia, región y margen válido entre 0 y 300 %.');
 if(!(S.cache.bulkRegions||[]).includes(region))throw Error('Esa región no está disponible en la familia de Central One.');
 return {gameId,familyId,region,marginPercent};
}
async function applyExistingMargin(options){
 const r=await request('/admin/game-offers-bulk',{method:'POST',body:{gameId:options.gameId,familyId:options.familyId,region:options.region,marginPercent:options.marginPercent,publish:true}});
 S.bulkNotice=options.region+': '+r.updated+' ofertas actualizadas, '+r.published+' publicadas, '+r.outOfStock+' agotadas. Otras regiones intactas.';
 flash(S.bulkNotice);return r;
}
async function importFamilyOffers(options){
 if(S.cache.store?.salesEnabled===true)throw Error('Pausa las ventas antes de importar un lote para evitar cambios de precio durante las compras.');
 if(!await modalConfirm('Importar SOLO '+options.region+' de la familia seleccionada con '+options.marginPercent+' % de ganancia? Las otras regiones no cambiarán.'))return;
 const n=$('bulk-progress'),progress=t=>{S.bulkNotice=t;if(n)n.textContent=t};
 let offset=0,processed=0,failed=0,firstError='',total=0;
 while(processed<600){
  const page=await request('/admin/centralone/catalog?kind=all&family='+encodeURIComponent(options.familyId)+'&region='+encodeURIComponent(options.region)+'&offset='+offset);
  const items=(page.products||[]).filter(p=>p.productId&&p.familyId===options.familyId&&p.region===options.region);
  total=Number(page.total||0);
  if(!items.length)break;
  let next=0;
  async function worker(){while(next<items.length&&processed<600){
   const product=items[next++];processed++;
   try{await request('/admin/centralone/offer',{method:'POST',body:{gameId:options.gameId,productId:product.productId,displayName:product.name,gainSm:0,featured:false}})}
   catch(err){failed++;if(!firstError)firstError=String(err?.message||'Error al vincular')}
   progress('Región '+options.region+' · '+processed+' / '+total+' revisadas'+(failed?' · '+failed+' errores':''));
  }}
  await Promise.all([worker(),worker(),worker()]);
  if(page.nextOffset===null||page.nextOffset===undefined||Number(page.nextOffset)<=offset)break;
  offset=Number(page.nextOffset);
 }
 if(!processed)throw Error('La familia y región seleccionadas no tienen ofertas.');
 const result=await applyExistingMargin(options);
 S.bulkNotice='Región '+options.region+': '+result.updated+' ofertas actualizadas; '+failed+' errores.'+(total>600?' Solo se procesaron las primeras 600.':'')+(firstError?' '+firstError:'');
 await load('offers');flash(S.bulkNotice,failed>0);
}

function updateSimpleOfferPreview(){
 const form=$('manual-offer-form'),box=$('simple-offer-preview');if(!form||!box)return;
 const cost=Number(form.elements.providerPriceUsdt.value),game=(S.cache.games||[]).find(g=>g.id===form.elements.gameId.value),cfg=S.cache.store?.config||{},rate=Number(cfg.buySmPerUsdt),cupRate=Number(cfg.cupPerSm),margin=Math.min(300,Math.max(0,Number(game?.marginPercent||0)));
 if(!game||!Number.isFinite(cost)||cost<=0||!(rate>0)||!(cupRate>0)){box.textContent='Introduce un costo válido. Las tasas globales deben estar configuradas.';return}
 const rounded=Math.ceil((cost-1e-10)*100)/100,usdt=margin>0?Math.floor((rounded*(1+margin/100)+1e-9)*100)/100:Math.ceil((Math.ceil(rounded*rate)/rate-1e-10)*100)/100,sm=margin>0?Math.ceil(usdt*rate):Math.ceil(rounded*rate),cup=Math.ceil(sm*cupRate);
 box.innerHTML='<small>PRECIO DE VENTA ESTIMADO · MARGEN DEL JUEGO '+esc(margin)+'%</small><strong>'+money(sm)+' SM · '+money(cup)+' CUP</strong><span>'+usd(usdt)+' USDT · Calculado con las tasas globales</span>'+(margin===0?'<small>Atención: este juego no tiene margen porcentual configurado.</small>':'');
}
function drawOffers(){
 const games=(S.cache.games||[]).filter(g=>g.active),offers=S.cache.offers||[],settings=S.cache.store?.config||{};
 const selected=S.offerGame||'all',q=String(S.offerSearch||'').trim().toLocaleLowerCase('es');
 const filtered=offers.filter(o=>(selected==='all'||o.game_id===selected)&&(!q||[o.display_name,o.name,o.provider_region,games.find(g=>g.id===o.game_id)?.name].some(v=>String(v||'').toLocaleLowerCase('es').includes(q))));
 const previews=o=>{const rate=Number(settings.buySmPerUsdt||0),cupRate=Number(settings.cupPerSm||0),cost=Math.ceil((Number(o.provider_price_usdt||0)-1e-10)*100)/100,margin=Number(o.margin_percent??(S.cache.games||[]).find(g=>g.id===o.game_id)?.marginPercent??0),usdt=margin>0?Math.floor((cost*(1+margin/100)+1e-9)*100)/100:cost,sm=margin>0?Math.ceil(usdt*rate):Math.ceil(cost*rate+Number(o.gain_sm||0)),cup=Math.ceil(sm*cupRate);return sm>0&&cup>0?money(sm)+' SM · '+money(cup)+' CUP':'Revisar tasas'};
 const tab=S.offerTab||'list';
 $('admin-view').innerHTML='<section class="rs-cat-page rs-cat-offers"><header class="rs-cat-head"><div><span class="rs-cat-kicker">CATÁLOGO</span><h2>Ofertas</h2><p>Precios y paquetes disponibles en la tienda.</p></div><button class="btn primary rs-cat-main-btn" data-action="offer-work-tab" data-value="create">'+ico('plus')+' Crear oferta</button></header>'+
 '<div class="rs-cat-toolbar"><label class="rs-cat-search">'+ico('search')+'<input id="filter-offers" type="search" placeholder="Buscar oferta o región…" value="'+esc(S.offerSearch||'')+'"></label><select id="offer-game-filter" aria-label="Filtrar por juego"><option value="all">Todos los juegos</option>'+games.map(g=>'<option value="'+esc(g.id)+'" '+(selected===g.id?'selected':'')+'>'+esc(g.name)+'</option>').join('')+'</select></div>'+
 '<div class="rs-cat-offer-actions"><button class="btn '+(tab==='list'?'primary':'secondary')+'" data-action="offer-work-tab" data-value="list">Ofertas ('+offers.length+')</button><button class="btn '+(tab==='create'?'primary':'secondary')+'" data-action="offer-work-tab" data-value="create">Crear / vincular</button><button class="btn '+(tab==='advanced'?'primary':'secondary')+'" data-action="offer-work-tab" data-value="advanced">Márgenes e importar</button></div>'+
 '<section class="rs-cat-panel" '+(tab==='list'?'':'hidden')+'><div class="rs-cat-panel-title"><strong>Listado</strong><small>'+filtered.length+' resultados · '+offers.filter(o=>o.active).length+' publicados</small></div>'+
 (filtered.length?'<div class="rs-cat-list">'+filtered.map(o=>'<article class="rs-cat-offer"><div class="rs-cat-offer-main"><strong>'+esc(o.display_name||o.name)+'</strong><small>'+esc(games.find(g=>g.id===o.game_id)?.name||o.game_id)+' · '+esc(o.provider_region||'Global')+'</small><b>'+previews(o)+'</b></div><div class="rs-cat-offer-state">'+tag(o.active?'Publicado':'Oculto',o.active?'good':'warn')+'</div><div class="rs-cat-offer-actions"><button class="btn secondary" data-action="edit-offer" data-id="'+esc(o.id)+'">Precio</button><button class="btn secondary" data-action="toggle-offer" data-id="'+esc(o.id)+'">'+(o.active?'Ocultar':'Publicar')+'</button><button class="btn danger" data-action="delete-offer" data-id="'+esc(o.id)+'">Eliminar</button></div></article>').join('')+'</div>':empty('No hay ofertas','Cambia el filtro o crea una oferta.'))+'</section>'+
 '<section class="rs-cat-panel" '+(tab==='create'?'':'hidden')+'><div class="rs-cat-panel-title"><strong>Nueva oferta</strong><small>Elige cómo añadirla.</small></div><div class="rs-cat-mode-tabs"><button type="button" class="btn '+(S.offerMode==='centralone'?'primary':'secondary')+'" data-action="mode-centralone">Desde Central One</button><button type="button" class="btn '+(S.offerMode==='manual'?'primary':'secondary')+'" data-action="mode-manual">Manual</button></div>'+
 (S.offerMode==='manual'?'<form id="manual-offer-form" class="rs-cat-form"><label>Juego<select name="gameId" required>'+games.map(g=>'<option value="'+esc(g.id)+'">'+esc(g.name)+'</option>').join('')+'</select></label><label>Nombre de la oferta<input name="name" required maxlength="100" placeholder="Ej. 100 diamantes"></label><label>Costo del proveedor (USDT)<input type="number" name="providerPriceUsdt" min=".0001" step=".0001" inputmode="decimal" required></label><div class="preview" id="simple-offer-preview">Introduce el costo para calcular los precios.</div><button class="btn primary rs-cat-submit" type="submit">Crear oferta</button></form><p class="rs-cat-note">La oferta manual queda como borrador hasta verificar y vincular el proveedor.</p>':
 '<div class="rs-cat-co-search"><input id="co-search-inline" type="search" placeholder="Buscar producto en Central One…" value="'+esc(S.coFilter)+'"><button class="btn secondary" type="button" data-action="search-co">Buscar</button></div>'+renderCoResults()+'<form id="link-offer-form" class="rs-cat-form"><label>Juego<select name="gameId" required>'+games.map(g=>'<option value="'+esc(g.id)+'">'+esc(g.name)+'</option>').join('')+'</select></label><label>Producto de Central One<select name="productId" id="co-selected-product" required>'+((S.cache.coProducts||[]).map(p=>'<option value="'+esc(p.productId)+'" '+(S.product===p.productId?'selected':'')+'>'+esc(p.name)+'</option>').join(''))+'</select></label><label>Nombre visible para el cliente<input name="displayName" placeholder="Opcional"></label><label>Ganancia adicional (SM)<input name="gainSm" type="number" min="0" step=".01" inputmode="decimal" value="0" required></label><label class="rs-cat-check"><input type="checkbox" name="featured"> Destacar esta oferta</label><button class="btn primary rs-cat-submit" type="submit" '+(!games.length||!(S.cache.coProducts||[]).length?'disabled':'')+'>Vincular oferta</button></form><p class="rs-cat-note">Solo se publica si el proveedor confirma disponibilidad.</p>')+'</section>'+
 '<section class="rs-cat-panel" '+(tab==='advanced'?'':'hidden')+'><div class="rs-cat-panel-title"><strong>Herramientas de catálogo</strong><small>Estas acciones pueden cambiar muchas ofertas a la vez.</small></div><details class="rs-cat-details"><summary>Ganancia por región</summary>'+regionMarginPanel()+'</details><details class="rs-cat-details"><summary>Importar ofertas de Central One</summary>'+bulkOffersPanel()+'</details></section>'+
 '<div class="rs-cat-payment-state"><span>'+ (S.cache.commerce?.availability?.paused?'Pagos pausados':'Estado de pagos')+'</span><button type="button" class="btn secondary" data-action="toggle-store-pause">'+(S.cache.commerce?.availability?.paused?'Activar pagos':'Pausar pagos')+'</button><button type="button" class="btn ghost" data-page="payments">Tasas y cuentas</button></div></section>';
 updateSimpleOfferPreview();
}
function renderCoResults(){
 const ps=S.cache.coProducts||[];
 return ps.length?'<div class="list">'+ps.slice(0,20).map(p=>'<button type="button" class="record" data-action="select-co" data-id="'+esc(p.productId)+'" style="color:inherit;text-align:left;width:100%"><span><h3>'+esc(p.name)+'</h3><small>'+esc(p.region||'Global')+' · '+esc(p.category||'')+'</small></span><span class="price">'+usd(p.resellerPrice)+' USDT'+(p.inStock?'':' · agotado')+'</span></button>').join('')+'</div>':'<div class="alert-note">Busca y selecciona un producto real de Central One. No se importan ofertas automáticamente.</div>';
}
function paymentMethodLabel(method){
 return ({cash_cup:'CUP efectivo',cash_usd:'USD efectivo',mobile:'Saldo móvil ETECSA',wallet:'MiTransfer (teléfono)',card:'Transfermóvil (CUP)',usdt_wallet:'USDT BEP-20',usdt_bep20:'Pasarela USDT'})[method]||method||'Sin método';
}
function adminOrderMessage(o){
 if(!o)return '';
 return ['REFILLS SHOP · RESUMEN DEL PEDIDO','Pedido: '+(o.code||'—'),
  'Juego: '+(o.game||'Recarga'),'Paquete: '+(o.offer||'—'),
  'ID / destino: '+(o.playerId||'—'),'Importe: '+money(o.amount)+' '+(o.currency||''),
  'Pago: '+paymentMethodLabel(o.method),'Estado: '+({'pending':'Pendiente','processing':'En proceso','completed':'Completado','rejected':'Rechazado','failed':'Fallido','refunded':'Reembolsado'}[o.status]||o.status||'Pendiente'),
  'https://refillshop.github.io/REFILLSHOP/'].join('\n');
}
function adminHistoryPath(){
 const q=new URLSearchParams({limit:S.ordersHistory?'20':'5',offset:String(S.historyOffset||0),q:S.search||'',status:S.orderFilter||'all',game:S.historyGame||'',method:S.historyMethod||'',from:S.historyFrom||'',to:S.historyTo||''});return '/admin/orders?'+q;
}
function adminHistoryFilters(){return '';}
function adminHistoryPager(){const h=S.cache.orders?.history;if(!S.ordersHistory||!h)return '';return '<div class="toolbar"><button class="btn secondary small" data-action="history-prev" '+(h.offset<=0?'disabled':'')+'>Anterior</button><span>'+Number(h.total)+' resultados · página '+(Math.floor(h.offset/h.limit)+1)+'</span><button class="btn secondary small" data-action="history-next" '+(h.offset+h.limit>=h.total?'disabled':'')+'>Siguiente</button></div>';}
document.addEventListener('change',e=>{const key={'history-game':'historyGame','history-method':'historyMethod','history-from':'historyFrom','history-to':'historyTo'}[e.target.id];if(key){S[key]=e.target.value;S.ordersHistory=true;S.historyOffset=0;void load('orders');}});
document.addEventListener('click',e=>{const a=e.target.closest('[data-action]')?.dataset.action;if(!['history-prev','history-next','history-clear'].includes(a))return;if(a==='history-clear'){S.search='';S.orderFilter='all';S.historyGame='';S.historyMethod='';S.historyFrom='';S.historyTo='';S.historyOffset=0;}else S.historyOffset=Math.max(0,(S.historyOffset||0)+(a==='history-next'?20:-20));void load('orders');});

function drawOrders(){
  const normal=[...(S.cache.orders?.orders||[])];
  const dls=(S.cache.orders?.dlsRequests||[]).map(o=>({
   kind:'dls',dlsId:o.id,id:'dls-'+o.id,code:'DLS-'+String(o.id).slice(0,8).toUpperCase(),
   game:'Dream League Soccer',offer:o.offer_name||'Oferta DLS',customerName:o.customerName||'Cliente',
   customerPhone:o.contact_phone||o.customerPhone||'',playerId:'Google Play',amount:Number(o.amount)||0,
   currency:o.currency||'CUP',method:o.method==='sm'?'mobile':o.method==='mitransfer'?'wallet':'card',
   status:o.status==='completed'?'completed':o.status==='rejected'?'rejected':'pending',
   dlsStatus:o.status,paymentStatus:o.payment_status||'unpaid',created:o.created_at,
   googleLink:o.google_link||'',sourcePhone:o.source_phone||'',paymentReference:o.payment_reference||'',contactPhone:o.contact_phone||''
  }));
  const orders=[...normal,...dls].sort((a,b)=>new Date(b.created)-new Date(a.created));
  const pending=orders.filter(o=>o.status==='pending'&&o.paymentStatus!=='paid');
  const paid=orders.filter(o=>o.paymentStatus==='paid'&&o.status!=='completed');
  const processing=orders.filter(o=>['processing','partially_completed'].includes(o.status));
  const complete=orders.filter(o=>o.status==='completed');
  const failed=orders.filter(o=>['failed','rejected','refunded'].includes(o.status));
  const refundReview=normal.filter(o=>['rejected','failed'].includes(o.status)&&o.paymentStatus==='paid'&&!o.refundReference);
  const viewFilter=S.orderViewFilter||'all';
  const filtered=orders.filter(o=>viewFilter==='all'||viewFilter==='pending'&&(o.status==='pending'&&o.paymentStatus!=='paid')||viewFilter==='paid'&&(o.paymentStatus==='paid'&&o.status!=='completed')||viewFilter==='processing'&&['processing','partially_completed','uploading'].includes(o.status)||viewFilter==='completed'&&o.status==='completed'||viewFilter==='failed'&&['failed','rejected','refunded'].includes(o.status));
  const historyMode=!!S.ordersHistory||!!S.search;
  const visibleOrders=historyMode?filtered:filtered.slice(0,5);
  $('admin-view').innerHTML=
   '<section class="rs-orders-intro rs-orders-intro-v2"><div class="rs-orders-heading-copy"><small>REFILLS SHOP · OPERACIONES</small><h2>Pedidos y entregas</h2><p>Revisa pagos, gestiona recargas y controla cada entrega.</p></div><div class="rs-orders-intro-stats"><span><b>'+orders.length+'</b><small>Pedidos</small></span><span><b>'+pending.length+'</b><small>Por verificar</small></span><span><b>'+paid.length+'</b><small>Pagados por entregar</small></span></div></section>'+
   '<section class="rs-orders-quickbar"><div><b>'+Number(S.cache.orders?.history?.total||orders.length)+' pedidos en el historial</b><small>'+Number(S.cache.orders?.history?.attention||0)+' requieren atención · los más urgentes aparecen primero</small></div><button class="btn secondary small" data-action="refresh">'+ico('refresh')+' Actualizar</button></section>'+
   '<section class="surface section rs-admin-order-simple rs-admin-order-simple-v2"><div class="panel-head"><div><span class="rs-orders-section-kicker">BANDEJA DE TRABAJO</span><h2>Gestionar pedidos</h2><small>Todos los juegos, incluido Dream League Soccer, aparecen en esta misma bandeja.</small></div>'+ico('orders')+'</div>'+
   '<div class="rs-admin-orders-summary rs-admin-orders-summary-v2"><span><strong>'+pending.length+'</strong><small>Por verificar</small></span><span><strong>'+paid.length+'</strong><small>Pagados por entregar</small></span><span><strong>'+processing.length+'</strong><small>En proceso</small></span><span><strong>'+complete.length+'</strong><small>Completados</small></span></div>'+
   '<div class="rs-order-filter-tabs">'+[['all','Todos',orders.length],['pending','Por verificar',pending.length],['paid','Pagados',paid.length],['processing','En proceso',processing.length],['completed','Completados',complete.length],['failed','Fallidos',failed.length]].map(([id,label,n])=>'<button type="button" class="'+(viewFilter===id?'active':'')+'" data-action="orders-filter" data-value="'+id+'">'+label+' <b>'+n+'</b></button>').join('')+'</div>'+
   '<label class="rs-orders-searchbar rs-orders-searchbar-v3"><span class="rs-orders-search-icon" aria-hidden="true">'+ico('search')+'</span><input type="search" id="filter-orders" aria-label="Buscar pedidos" placeholder="Buscar por código, cliente, teléfono o ID de jugador" value="'+esc(S.search)+'"><span class="rs-orders-search-hint">Buscar</span></label>'+
   (refundReview.length?'<div class="rs-admin-order-warning" role="alert">'+refundReview.length+' pedido(s) pagados y fallidos requieren revisar el reembolso. No vuelvas a enviar la compra.</div>':'')+
   '<div class="rs-orders-list-heading"><div><b>Pedidos recientes</b><small>'+(historyMode?'Historial completo y resultados de búsqueda':'Mostrando los 5 más recientes')+'</small></div><span>'+visibleOrders.length+' visibles</span></div>'+
   (visibleOrders.length?'<div class="list rs-admin-order-list">'+visibleOrders.map(o=>{
    const isDls=o.kind==='dls',isCrypto=o.method==='usdt_wallet'||o.method==='usdt_bep20',card=o.method==='card'||o.method==='wallet',sm=o.method==='mobile';
    const pay=o.paymentStatus==='paid'?'<span class="rs-order-pay-badge is-paid">Pago confirmado</span>':'<span class="rs-order-pay-badge is-unpaid">Pago pendiente</span>';
    const matches=(S.cache.orderPaymentMatches||[]).filter(e=>e.orderCode===o.code&&e.matchCount===1),matched=matches.length===1?matches[0]:null;
    const matchInfo=matched?'<div><span>Refills Pay · coincidencia de aviso</span><strong>'+esc(money(matched.amount)+' '+o.currency)+'</strong><small>Solicitado: '+esc(money(o.amount)+' '+o.currency)+' · Diferencia: '+esc((Number(matched.amountDifference)>0?'+':'')+money(matched.amountDifference||0)+' '+o.currency)+'</small><small>'+esc(matched.late?'Aviso recibido después del plazo · revisar':'Aviso coincidente')+' · '+esc(new Date(matched.receivedAt).toLocaleString('es-ES'))+'</small></div>':'';
    const paymentInfo=card?'<div><span>Referencia</span><strong>'+esc(o.paymentReference||'Sin referencia')+'</strong></div>':sm?'<div><span>Línea de origen</span><strong>'+esc(o.sourcePhone||'No informada')+'</strong></div>':isCrypto?'<div><span>Hash blockchain</span><strong class="code-hint">'+esc(o.paymentTxHash||'Pendiente')+'</strong></div>':'';
    const actions=isDls
     ?(o.googleLink?'<button class="btn ghost small" data-action="dls-open-google" data-id="'+esc(o.dlsId)+'">Abrir solicitud Google Play</button>':'')+
      (o.dlsStatus==='pending'?'<button class="btn primary small" data-action="dls-accept" data-id="'+esc(o.dlsId)+'">Revisé oferta y región · aceptar</button><button class="btn danger small" data-action="dls-reject" data-id="'+esc(o.dlsId)+'">Rechazar</button>':'')+
      (o.dlsStatus==='accepted'&&o.paymentStatus!=='paid'?'<button class="btn secondary small" data-action="dls-remind" data-id="'+esc(o.dlsId)+'">Recordar pago</button><button class="btn danger small" data-action="dls-reject" data-id="'+esc(o.dlsId)+'">Rechazar sin pago</button>':'')+
      (o.dlsStatus==='accepted'&&o.paymentStatus==='paid'?'<button class="btn primary small" data-action="dls-complete" data-id="'+esc(o.dlsId)+'">Compra realizada · completar</button>':'')
     :(o.receiptAvailable?'<button class="btn ghost small" data-action="receipt" data-code="'+esc(o.code)+'">'+ico('eye')+' Captura</button>':'')+
      (!isCrypto&&o.paymentStatus!=='paid'&&o.status==='pending'?'<button class="btn secondary small" data-action="verify-payment" data-code="'+esc(o.code)+'">'+(o.kind==='topup'?'Confirmar y enviar recarga':'Confirmar cobro')+'</button>':'')+
      (o.paymentStatus==='paid'&&o.status==='pending'&&o.kind==='topup'&&!o.deliverySubmitted?'<button class="btn primary small" data-action="fulfill" data-code="'+esc(o.code)+'">Entregar con Central One</button>':'')+
      (o.paymentStatus==='paid'&&o.kind==='topup'&&(o.deliverySubmitted||['processing','partially_completed'].includes(o.status))?'<button class="btn secondary small" data-action="reconcile-order" data-id="'+esc(o.id)+'">Revisar proveedor</button>':'')+
      (o.kind==='pin'&&o.paymentStatus==='paid'&&o.status!=='completed'?'<button class="btn primary small" data-action="assign-pin" data-code="'+esc(o.code)+'">Entregar PIN</button>':'')+
      (o.status==='pending'?'<button class="btn danger small" data-action="reject-order" data-code="'+esc(o.code)+'">Rechazar</button>':'')+
      (o.paymentStatus==='paid'&&['rejected','failed'].includes(o.status)?'<button class="btn ghost small" data-action="refund-order" data-code="'+esc(o.code)+'">Registrar reembolso</button>':'')+
      '<button class="btn ghost small" data-action="copy-order-brief" data-id="'+esc(o.id)+'">Copiar resumen</button>'+
      (String(o.customerPhone||'').replace(/\\D/g,'').length>=8?'<button class="btn ghost small" data-action="send-order-brief" data-id="'+esc(o.id)+'">WhatsApp</button>':'');
    const dlsDetails=isDls?'<div><span>Enlace Google Play</span><strong>'+(o.googleLink?'<a href="'+esc(o.googleLink)+'" target="_blank" rel="noopener noreferrer">Abrir enlace</a>':'No enviado')+'</strong></div><div><span>Contacto</span><strong>'+esc(o.contactPhone||'—')+'</strong></div>'+(o.sourcePhone?'<div><span>Línea de origen</span><strong>'+esc(o.sourcePhone)+'</strong></div>':'')+(o.paymentReference?'<div><span>Referencia</span><strong>'+esc(o.paymentReference)+'</strong></div>':''):'';
    return '<article class="record rs-admin-horizontal-order rs-order-row-v3" data-order-key="'+(isDls?'dls:':'order:')+esc(isDls?o.dlsId:o.id)+'">'+
     '<div class="rs-order-row-identity"><div class="rs-order-row-game">'+esc(String(o.game||'R').slice(0,1).toUpperCase())+'</div><div class="rs-order-row-title"><strong>'+esc(o.game||'Recarga')+'</strong><small>'+esc(o.offer||'Oferta no especificada')+'</small><span>'+esc(o.code||'—')+'</span></div></div>'+
     '<div class="rs-order-row-customer"><strong>'+esc(o.customerName||'Cliente')+'</strong><small>'+esc(o.playerId?'ID: '+o.playerId:'Sin ID de destino')+'</small><small>'+esc(o.customerPhone||'Teléfono no disponible')+'</small></div>'+
     '<div class="rs-order-row-total"><strong>'+money(o.amount)+' '+esc(o.currency||'')+'</strong><small>'+esc(paymentMethodLabel(o.method))+'</small></div>'+
     '<div class="rs-order-row-state"><div>'+status(o.status)+'</div>'+pay+'</div>'+
     '<div class="rs-order-row-action"><button type="button" class="btn secondary small rs-hor-toggle" data-action="toggle-order-row" aria-expanded="false" aria-label="Gestionar pedido '+esc(o.code||'')+'">Gestionar <span aria-hidden="true">⌄</span></button></div>'+
     '<div class="rs-hor-expanded" hidden><div class="rs-hor-extra-line"><span><b>Cliente:</b> '+esc(o.customerName||'Cliente')+'</span><span><b>Teléfono:</b> '+esc(o.customerPhone||'—')+'</span><span><b>ID / destino:</b> '+esc(o.playerId||'—')+'</span><span><b>Fecha:</b> '+date(o.created)+'</span><span><b>Método:</b> '+esc(paymentMethodLabel(o.method))+'</span></div>'+dlsDetails+((paymentInfo||matchInfo)?'<div class="rs-hor-extra-payment">'+paymentInfo+matchInfo+'</div>':'')+'<div class="row-actions rs-hor-action-buttons">'+actions+'</div></div></article>';
   }).join('')+'</div>':empty('No hay pedidos en este filtro','Cambia el filtro o actualiza para consultar el historial.'))+
   '<div class="toolbar" style="justify-content:center;margin-top:12px"><button class="btn ghost small" data-action="orders-history">'+(historyMode?'Volver a los últimos 5':'Ver todos los pedidos ('+Number(S.cache.orders?.history?.total||0)+')')+'</button></div>'+adminHistoryPager()+'</section>';
}
function drawCustomers(){
 const list=S.cache.customers||[],filtered=list;
 $('admin-view').innerHTML='<section class="surface section"><div class="panel-head"><div><h2>Cuentas registradas · '+list.length+'</h2><small>Perfiles y saldos registrados en REFILLS SHOP</small></div>'+ico('customers')+'</div><div class="list">'+(filtered.length?filtered.map(x=>{
  const avatar=x.avatarUrl?'<img class="rs-customer-avatar" src="'+esc(x.avatarUrl)+'" alt="" loading="lazy" referrerpolicy="no-referrer">':'<span class="avatar">'+esc(String(x.name||'RS').slice(0,2).toUpperCase())+'</span>';
  return '<article class="record rs-customer-row"><div class="record-main">'+avatar+'<div><h3>'+esc(x.name||'Cliente')+'</h3><small>'+esc(x.phone||'')+' · '+(x.orders||0)+' pedidos'+(WORKER_MODE?'':' · '+usd(x.balanceUsdt||0)+' USDT')+'</small></div></div><div class="row-actions"><button class="btn ghost small" data-action="customer-details" data-id="'+esc(x.id)+'">Detalles</button><button class="btn secondary small" data-action="adjust-wallet" data-id="'+esc(x.id)+'">Ajustar saldo</button><button class="btn primary small" data-action="grant-plan" data-id="'+esc(x.id)+'">Regalar plan</button><button class="btn secondary small" data-action="customer-reset" data-id="'+esc(x.id)+'">Contraseña</button></div></article>';
 }).join(''):empty('Sin resultados','No se encontraron cuentas coincidentes.'))+'</div></section>';
 if(S.search)filterVisibleRecords(S.search,$('admin-view'));
}
function drawResellers(){
 const data=S.cache.reseller||{},m=data.memberships||[],d=data.deposits||[],orders=data.orders||[];
 $('admin-view').innerHTML='<div class="grid three">'+metric('REVENDEDORES',m.length,'Cuentas con plan','resellers')+metric('DEPÓSITOS PENDIENTES',d.length,'Por comprobar','payments')+metric('PEDIDOS MAYORISTAS',orders.length,'En proceso','orders')+'</div><div class="spacing"></div>'
 +'<section class="surface section"><div class="panel-head"><div><h2>Recargas de wallet</h2><small>Refills Pay acredita coincidencias únicas. Comprueba manualmente las pendientes antes de aprobar.</small></div>'+ico('payments')+'</div>'
 +(d.length?'<div class="list">'+d.map(x=>'<div class="record"><div><h3>'+esc(x.customerName)+'</h3><small>'+esc(x.customerPhone||'')+' · '+money(x.amount)+' '+esc(x.currency)+' → '+usd(x.creditedUsdt||0)+' USDT · '+esc(x.method||'')+' · '+date(x.createdAt)+'</small><small>'+(x.senderPhone?'Línea emisora: '+esc(x.senderPhone):'')+(x.paymentReference?' · Transacción: '+esc(x.paymentReference):'')+'</small></div><div class="row-actions">'+(x.proofUrl?'<a href="'+esc(x.proofUrl)+'" target="_blank" rel="noopener" class="btn ghost small">Comprobante ↗</a>':'')+'<button class="btn primary small" data-action="approve-deposit" data-id="'+esc(x.id)+'">Acreditar</button><button class="btn danger small" data-action="reject-deposit" data-id="'+esc(x.id)+'">Rechazar</button></div></div>').join('')+'</div>':empty('No hay depósitos pendientes','Las solicitudes aparecerán al recargar la wallet.'))+'</section>'
 +'<div class="spacing"></div><section class="surface section"><div class="panel-head"><div><h2>Suscripciones activas</h2><small>Gratis, Level 2 y Level 3</small></div>'+ico('resellers')+'</div>'
 +(m.length?'<div class="list">'+m.slice(0,100).map(x=>'<div class="record"><div><h3>'+esc(x.customerName)+'</h3><small>'+esc(x.customerPhone||'')+' · '+(x.expiresAt?date(x.expiresAt):'Sin vencimiento')+'</small></div><div class="row-actions">'+tag(x.tier.toUpperCase(),'good')+tag(usd(x.wallet?.USDT||0)+' USDT')+'<button class="btn secondary small" data-action="adjust-wallet" data-id="'+esc(x.userId)+'">Ajustar saldo</button><button class="btn secondary small" data-action="grant-plan" data-id="'+esc(x.userId)+'">Regalar plan</button></div></div>').join('')+'</div>':empty('Sin suscripciones','Los planes activos aparecerán aquí.'))+'</section>'
 +'<div class="spacing"></div><section class="surface section"><div class="panel-head"><div><h2>Pedidos de revendedores</h2><small>Los precios se muestran sin detallar márgenes al revendedor</small></div>'+ico('orders')+'</div>'
 +(orders.length?'<div class="list">'+orders.map(o=>'<div class="record"><div><h3>'+esc(o.game||'Pedido')+' · '+esc(o.offer||'')+'</h3><small>'+esc(o.customerName)+' · '+esc(o.code)+' · '+usd(o.totalUsdt)+' USDT</small></div><div class="row-actions">'+status(o.status)+'<button class="btn secondary small" data-action="reseller-order" data-id="'+esc(o.id)+'">Administrar</button></div></div>').join('')+'</div>':empty('Sin pedidos mayoristas','Cuando un revendedor compre, lo verás aquí.'))+'</section>';
}

function refillsDifference(e,currency){if(e.matchCount!==1||e.expectedAmount==null)return '';const d=Number(e.amountDifference||0);return ' · Solicitado: '+esc(money(e.expectedAmount)+' '+currency)+' · Diferencia: '+esc((d>0?'+':'')+money(d)+' '+currency)}
function refillsCupEventsPanel(){
 const data=S.cache.cupEvents,events=data?.events||[];
 return '<section class="surface section"><div class="panel-head"><div><span class="tag">PAGOxMOVIL</span><h2>Avisos CUP detectados</h2><small>Transfermóvil y MiTransfer · método, referencia y tolerancia de ±10 CUP</small></div><button class="btn secondary small" data-action="refresh">Actualizar</button></div>'
 +(!data?'<div class="alert-note warn">No se pudo consultar el registro CUP.</div>':!events.length?'<p class="muted">No hay avisos CUP registrados.</p>':events.map(e=>'<div class="record spacer"><div><h3>'+esc(String(e.amount))+' CUP · '+esc(e.method==='card'?'Transfermóvil':'MiTransfer')+'</h3><small>'+esc(e.reference)+' · '+esc(new Date(e.smsAt).toLocaleString('es-ES'))+' · '+esc(e.orderCode||'Sin pedido vinculado')+refillsDifference(e,'CUP')+'</small></div>'+tag(e.paymentStatus==='paid'?'Pedido pagado':e.matchCount===1?(Number(e.amountDifference)===0?'Coincidencia exacta · verificar':'Coincidencia ±10 · verificar'):e.matchCount>1?'Ambiguo':'Sin coincidencia',e.paymentStatus==='paid'?'good':'warn')+'</div>').join(''))
 +'<div class="alert-note warn">El aviso no confirma un ingreso. Revisa el movimiento en tu cuenta o monedero antes de aprobar el pedido.</div></section><div class="spacing"></div>';
}
function refillsPayEventsPanel(){
 const data=S.cache.payEvents, events=data?.events||[];
 return '<section class="surface section"><div class="panel-head"><div><span class="tag">REFILLS PAY</span><h2>Ingresos detectados por SMS</h2><small>Últimos 50 eventos · misma línea y tolerancia de ±10 SM · entrega automática para coincidencias únicas elegibles.</small></div><button class="btn secondary small" data-action="refresh">Actualizar</button></div>'
 +(!data?'<div class="alert-note warn">No se pudo consultar el registro. Reintenta.</div>':!events.length?'<p class="muted">Todavía no hay transferencias detectadas.</p>':events.map(e=>'<div class="record spacer"><div><h3>'+esc(String(e.amount))+' SM · '+esc(e.senderPhone)+'</h3><small>'+esc(new Date(e.receivedAt).toLocaleString('es-ES'))+' · '+esc(e.orderCode||'Sin pedido vinculado')+refillsDifference(e,'SM')+(e.late?' · Aviso tardío':'')+'</small></div>'+tag(e.paymentStatus==='paid'?'Pedido pagado':e.matchCount===1?(Number(e.amountDifference)===0?'Coincidencia exacta · pendiente':'Coincidencia ±10 · pendiente'):e.matchCount>1?'Ambiguo':'Sin coincidencia',e.paymentStatus==='paid'?'good':'warn')+'</div>').join(''))
 +'<div class="alert-note warn">Los SMS nuevos de saldo móvil pueden activar recargas automáticamente. Los avisos ambiguos, antiguos o fuera de los límites requieren revisión.</div></section><div class="spacing"></div>';
}
function paymentAutomationPanel(){
 const st=S.cache.settings||{},com=S.cache.commerce||{},cr=S.cache.crypto||{};
 const mode=(method,details,automatic,color)=>{
  const good=automatic===true,unknown=automatic===null;
  return '<div class="rs-payment-method-row"><div><strong>'+esc(method)+'</strong><small>'+esc(details)+'</small></div>'
    +tag(unknown?'Requiere integración':good?'Automático':'En revisión',unknown?'warn':good?'good':'warn')+'</div>';
 };
 return '<section class="surface section rs-payment-control"><div class="panel-head"><div><span class="tag">CONFIGURACIÓN DE COBROS</span><h2>Cómo se valida cada pago</h2><small>La entrega de recargas elegibles se inicia al confirmar un ingreso real. Los avisos SMS no son comprobación bancaria.</small></div>'+ico('shield')+'</div>'
 +mode('Saldo móvil ETECSA','SMS del dispositivo autorizado · ±10 SM · coincidencia única · máximo 30 USDT automáticos por día',S.cache.payEvents?.mode==='sms_auto_delivery'&&com.acceptOrders===true)
 +mode('MiTransfer (CUP)','Avisos PAGOxMOVIL y referencia; ingreso por verificar',false)
 +mode('Transfermóvil (CUP)','Avisos PAGOxMOVIL y referencia; ingreso por verificar',false)
 +mode('USDT BEP-20 · wallet propia','El servidor comprueba token, destinatario, importe y 40 confirmaciones',st.storeUsdtWalletEnabled===true)
 +mode('Saldo Refills Shop','Débito verificado por el servidor; solo revendedores con plan',true)
 +'<div class="alert-note warn">Automatización de CUP: todavía se necesita una conexión verificable de MiTransfer o Transfermóvil. Un número de transacción por sí solo NO confirma que el dinero llegó. Esos pedidos quedan pendientes de revisión.</div>'
 +'<div class="alert-note">La wallet USDT puede verificarse automáticamente en BNB Smart Chain cuando esté habilitada. Las ventas generales están '+(com.acceptOrders?'habilitadas':'pausadas')+'. El estado de NOWPayments es '+(cr.configured?'configurado':'sin configurar')+'.</div>'
 +'</section><div class="spacing"></div>';
}

function drawPayments(){
 const st=S.cache.settings||{},cfg=S.cache.store?.config||{},com=S.cache.commerce||{},cr=S.cache.crypto||{};
 const tab=S.paymentTab||'settings';
 $('admin-view').innerHTML='<div class="rs-work-tabs" role="group" aria-label="Pagos y tasas">'+[['settings','Tasas y cuentas'],['received','Ingresos recibidos'],['security','Ventas y seguridad'],['automation','Automatización']].map(([id,label])=>'<button type="button" data-action="payment-work-tab" data-value="'+id+'" class="'+(tab===id?'active':'')+'">'+label+'</button>').join('')+'</div><div data-payment-panel="received" '+(tab==='received'?'':'hidden')+'>'+teamReceiptsPanel()+refillsPayEventsPanel()+refillsCupEventsPanel()+'</div><div data-payment-panel="automation" '+(tab==='automation'?'':'hidden')+'>'+paymentAutomationPanel()+'</div><section data-payment-panel="settings" '+(tab==='settings'?'':'hidden')+' class="surface section"><div class="panel-head"><div><h2>Tasas y cuentas de cobro</h2><small>Valores compartidos por el catálogo</small></div>'+ico('payments')+'</div><form id="cash-usd-rate-form" class="form-grid"><h3 class="rs-form-heading wide">USD efectivo</h3><label>1 USD efectivo equivale a (CUP)<input type="number" name="cashUsdCupRate" min="0.01" max="1000000" step="0.01" required value="'+esc(cfg.cashUsdCupRate??'')+'" placeholder="Ej. 927"></label><div class="form-actions"><button class="btn primary" type="submit">Guardar tasa USD</button></div><p class="footer-caption wide">Precio por tarjeta ÷ tasa USD. Redondeo hacia arriba al dólar entero; mínimo 10 USD en el precio final. '+(cfg.cashUsdCupRate?'Tasa actual: '+money(cfg.cashUsdCupRate)+' CUP':'Sin tasa: USD efectivo deshabilitado')+'</p></form><hr class="divider"><form id="rates-form" class="form-grid">'
 + '<h3 class="rs-form-heading wide">Tasas globales</h3>'+field('1 USDT equivale a (SM)','buySmPerUsdt',cfg.buySmPerUsdt,'number')+field('1 SM equivale a (CUP)','cupPerSm',cfg.cupPerSm,'number')+'<div class="preview wide" id="rs-rate-preview" aria-live="polite"></div><h3 class="rs-form-heading wide">Cuentas receptoras</h3>'
 +field('Número receptor saldo móvil','mobilePhone',st.mobilePhone,'text')+field('Número de MiTransfer','walletPhone',st.walletPhone,'text')+field('Tarjeta de Transfermóvil','cardNumber',st.cardNumber,'text')+field('Número de confirmación del destinatario (Transfermóvil)','confirmPhone',st.confirmPhone,'text')
 + '<h3 class="rs-form-heading wide">Otros ajustes</h3>'+field('Comisión de tarjeta (%)','cardFee',cfg.cardFee,'number')+field('Duración plan base (días)','planDays',cfg.planDays||15,'number')+field('WhatsApp soporte','supportWhatsapp',st.supportWhatsapp,'text')+field('Email soporte','supportEmail',st.supportEmail,'email')+field('Wallet USDT BEP-20 de la tienda','storeUsdtWalletAddress',st.storeUsdtWalletAddress,'text')+'<label class="check wide"><input type="checkbox" name="storeUsdtWalletEnabled" '+(st.storeUsdtWalletEnabled?'checked':'')+'> Preparar wallet USDT propia para verificar transacciones en blockchain</label>'
 +'<input type="hidden" name="planPrice" value=""><input type="hidden" name="operatorName" value="'+esc(st.operatorName||'')+'"><div class="form-actions wide"><button class="btn primary" type="submit">Guardar configuración</button></div></form></section>'
 + '<section data-payment-panel="security" '+(tab==='security'?'':'hidden')+' class="surface section"><div class="panel-head"><div><h2>Operaciones y seguridad</h2><small>Control de compras con dinero real</small></div>'+ico('shield')+'</div>'
 +'<div class="live-strip"><div><strong>Ventas '+(com.acceptOrders?'habilitadas':'pausadas')+'</strong><p>Al confirmar un cobro real, las recargas elegibles se envían al proveedor respetando el límite de seguridad.</p></div>'+tag(com.acceptOrders?'Activas':'Pausadas',com.acceptOrders?'good':'warn')+'</div>'
 +'<form id="commerce-form" class="form-grid spacer">'+field('Límite por pedido en USDT','maxSupplierOrderUsdt',com.maxSupplierOrderUsdt||10,'number')
 +'<label class="check wide"><input type="checkbox" name="enabled" '+(com.acceptOrders?'checked':'')+'> Aceptar pedidos reales</label>'
 +'<label class="check wide"><input type="checkbox" name="confirmRealFunds"> Confirmo que las compras usarán dinero real y que he verificado las cuentas y permisos</label>'
 +'<div class="form-actions wide"><button class="btn secondary" type="submit">Actualizar estado de ventas</button></div></form>'
 +'<hr class="divider"><h3>USDT BEP-20</h3><p>Pasarela: '+esc(cr.gateway||'NOWPayments')+'</p>'+tag(cr.configured?'Configurada':'Pendiente',cr.configured?'good':'warn')+tag(cr.enabled?'Activa':'Desactivada',cr.enabled?'good':'warn')
 +'<p class="footer-caption">Nunca se acreditan fondos ni se hacen compras de prueba desde esta pantalla.</p></section>';
 $('admin-view').insertAdjacentHTML('beforeend','<section data-payment-panel="automation" '+(tab==='automation'?'':'hidden')+' class="surface section spacer"><div class="panel-head"><div><h2>Pasarelas de pagos cubanas</h2><small>Registro de comercio y conciliación real, no verificaciones por un número inventado</small></div>'+ico('shield')+'</div><div class="grid two"><div class="alert-note"><strong>Transfermóvil / Bulevar MiTransfer</strong><p>Inscribe tu comercio para gestionar pagos en línea, códigos QR y reportes de operaciones recibidas.</p><a class="btn secondary small" href="https://transfermovil.etecsa.cu/" target="_blank" rel="noopener noreferrer">Contratación Transfermóvil ↗</a> <a class="btn ghost small" href="https://mitransfer.tur.cu/" target="_blank" rel="noopener noreferrer">Bulevar MiTransfer ↗</a></div><div class="alert-note"><strong>EnZona Comercio</strong><p>Registra tu comercio y solicita acceso autorizado a la API de cobros y sus confirmaciones.</p><a class="btn secondary small" href="https://bulevar.enzona.net/" target="_blank" rel="noopener noreferrer">Registrar comercio ↗</a> <a class="btn ghost small" href="https://api.enzona.net/" target="_blank" rel="noopener noreferrer">Portal API ↗</a></div></div><div class="alert-note warn">El número de transacción aportado por un cliente no confirma que recibiste el dinero. Solo acredita pagos una operación verificada contra el registro del banco o la pasarela. No publiques como automático un método sin credenciales y confirmación del proveedor.</div></section>');updateRatePreview();

}
function updateRatePreview(){const f=$('rates-form'),p=$('rs-rate-preview');if(!f||!p)return;const sm=Number(f.elements.buySmPerUsdt.value),cup=Number(f.elements.cupPerSm.value);p.textContent=sm>0&&cup>0?'Tasa global: 1 USDT = '+money(sm)+' SM = '+money(sm*cup)+' CUP. Depósitos revendedor: '+money(sm*1.03)+' SM o '+money(sm*cup*1.03)+' CUP por USDT (+3 %). Este detalle es solo del ADM.':'Introduce tasas mayores que cero.'}
function field(label,name,value,type){return '<label>'+esc(label)+'<input name="'+name+'" type="'+(type||'text')+'" '+(type==='number'?'step="any" ':'')+'value="'+esc(value??'')+'"></label>'}
function drawCentral(){
 const c=S.cache.central||{},o=S.cache.orderStatus||{},co=S.cache.commerce||{};
 $('admin-view').innerHTML='<div class="grid three">'+metric('CATÁLOGO',c.connected?'Conectado':'Pendiente','Consulta productos Central One','centralone')+metric('ORDENES',o.ordersRead?'Conectadas':'Pendientes','Permiso orders:read','shield')+metric('COMPRAS',co.acceptOrders?'Habilitadas':'Pausadas','Sin gastos de prueba','payments')+'</div><div class="spacing"></div><div class="split">'
 +'<section class="surface section"><div class="panel-head"><div><h2>Claves de Central One</h2><small>Se almacenan cifradas en Supabase Vault</small></div>'+ico('shield')+'</div><form id="co-catalog-key"><label class="tag">API DEL CATÁLOGO</label><input type="password" name="apiKey" required autocomplete="off" placeholder="co_live_…"><button class="btn secondary full spacer" type="submit">Verificar y conectar catálogo</button></form><hr class="divider"><form id="co-orders-key"><label class="tag">API DE PEDIDOS</label><input type="password" name="apiKey" required autocomplete="off" placeholder="co_live_…"><button class="btn secondary full spacer" type="submit">Verificar permisos de pedidos</button></form><div class="alert-note">La comprobación de la clave de pedidos es de solo lectura. No se crea ninguna recarga durante el test.</div></section>'
 +'<section class="surface section"><div class="panel-head"><div><h2>Catálogo del proveedor</h2><small>Busca productos disponibles y enlázalos a tus juegos</small></div>'+ico('search')+'</div><div class="toolbar"><input id="co-search" type="search" value="'+esc(S.coFilter)+'" placeholder="Buscar juego, recarga o PIN"><select id="co-kind"><option value="all" '+(S.coKind==='all'?'selected':'')+'>Todos</option><option value="topup" '+(S.coKind==='topup'?'selected':'')+'>Recargas</option><option value="pin" '+(S.coKind==='pin'?'selected':'')+'>PIN</option></select><button class="btn primary" data-action="search-co" type="button">Buscar</button></div>'+renderCoResults()+'<div class="form-actions"><button class="btn secondary" data-action="sync-co">Sincronizar precios</button><button class="btn ghost" data-page="offers">Crear oferta vinculada</button></div></section></div>';
 $('admin-view').insertAdjacentHTML('afterbegin','<div id="rs-provider-balance-box">'+providerBalancePanel()+'</div><div class="spacing"></div>');
}
function openModal(title,content){
 const root=$('modal-root');
 root.innerHTML='<section class="modal-window" role="dialog" aria-modal="true" aria-label="'+esc(title)+'"><div class="panel-head"><h2>'+esc(title)+'</h2><button type="button" class="close" data-action="close-modal" aria-label="Cerrar">×</button></div>'+content+'</section>';
 root.hidden=false;
 document.body.classList.add('rs-modal-open');
 requestAnimationFrame(()=>{const first=root.querySelector('input:not([type=hidden]),button');first?.focus({preventScroll:true})});
}
function closeModal(){
 const root=$('modal-root');root.hidden=true;root.innerHTML='';
 document.body.classList.remove('rs-modal-open');
}

async function submitGameChanges(){
 const form=$('game-form');
 if(!form||!document.getElementById('modal-root')?.contains(form))return flash('Abre el formulario de Juegos e inténtalo de nuevo.',true);
 if(!S.user)return flash('Inicia sesión como administrador.',true);
 if(S.busy)return flash('Hay una operación en curso; comprueba su resultado primero.',true);
 const id=String(form.elements.namedItem('id')?.value||'').trim().toLowerCase();
 const name=String(form.elements.namedItem('name')?.value||'').trim();
 const category=String(form.elements.namedItem('category')?.value||'Juegos').trim();
 const imageUrl=String(form.elements.namedItem('imageUrl')?.value||'').trim();
 const featured=!!form.elements.namedItem('featured')?.checked;
 if(!/^[a-z0-9-]{2,60}$/.test(id)){flash('Revisa el identificador del juego.',true);form.elements.namedItem('id')?.focus();return}
 if(name.length<2||name.length>90){flash('El nombre debe tener entre 2 y 90 caracteres.',true);form.elements.namedItem('name')?.focus();return}
 if(category.length<2||category.length>70){flash('Completa una categoría válida.',true);form.elements.namedItem('category')?.focus();return}
 if(imageUrl&&!/^https:\/\/[^\s<>"']{5,500}$/i.test(imageUrl)){flash('La imagen debe tener una dirección HTTPS válida o puedes dejar el campo vacío.',true);form.elements.namedItem('imageUrl')?.focus();return}
 const editingId=S.editingGameId;
 const marginPercent=editingId?Number(form.elements.marginPercent?.value):undefined;
 const applyAllMargins=!!form.elements.applyAllMargins?.checked;
 if(editingId&&(!Number.isFinite(marginPercent)||marginPercent<0||marginPercent>300))return flash('Introduce una ganancia de 0 a 300 %. ',true);
 if(editingId&&editingId!==id)return flash('El identificador es permanente; no debe cambiarse al editar un juego.',true);
 const btn=form.querySelector('button[type="submit"]');
 if(btn){btn.disabled=true;btn.textContent='Guardando…'}
 S.busy=true;
 try{
  const result=await request(editingId?'/admin/game-edit':'/admin/game',{
   method:'POST',body:{id,name,category,imageUrl,featured,...(editingId?{marginPercent,applyAllMargins}:{})}
  });
  if(result?.ok!==true)throw Error(result?.error||'El servidor no confirmó el guardado del juego.');
  S.editingGameId=null;closeModal();
  const updated=await request('/admin/games');
  S.cache.games=Array.isArray(updated.games)?updated.games:[];
  drawGames();
  flash(result.message||'Juego guardado correctamente en Supabase.');
 }catch(error){
  guarded(error);
  if(btn){btn.disabled=false;btn.textContent=editingId?'Guardar cambios':'Crear juego'}
 }finally{S.busy=false}
}

function changeGame(id){
 const g=(S.cache.games||[]).find(x=>x.id===id);
 if(!g)return flash('Juego no encontrado. Actualiza la lista.',true);
 S.editingGameId=g.id;openGameEditor();
}
async function openCustomer(id){
 const c=(S.cache.customers||[]).find(x=>x.id===id);if(!c)return;
 const avatar=c.avatarUrl?'<img class="rs-customer-avatar rs-customer-avatar-large" src="'+esc(c.avatarUrl)+'" alt="" loading="lazy" referrerpolicy="no-referrer">':'<span class="avatar">'+esc(String(c.name||'RS').slice(0,2).toUpperCase())+'</span>';
 openModal('Ficha de cliente','<div class="record rs-customer-detail"><div class="record-main">'+avatar+'<div><h3>'+esc(c.name)+'</h3><small>'+esc(c.phone)+'</small></div></div>'+tag(c.reviewStatus||'Pendiente')+'</div><div class="grid two spacer">'+metric('PEDIDOS',c.orders||0,'En la tienda','orders')+metric('WALLET USDT',usd(c.balanceUsdt||0)+' USDT','Saldo registrado','resellers')+metric('WALLET CUP',money(c.balanceCup||0)+' CUP','Saldo registrado','payments')+metric('WALLET SM',money(c.balanceSm||0)+' SM','Saldo registrado','payments')+'</div>');
}
async function openCustomerReset(id){
 const c=(S.cache.customers||[]).find(x=>x.id===id);if(!c)return;
 openModal('Restablecer contraseña','<p>Solo tras verificar personalmente la identidad del cliente '+esc(c.name)+'. No se enviará la contraseña en esta pantalla.</p><form id="reset-customer-form" class="form-grid"><input type="hidden" name="userId" value="'+esc(id)+'">'+field('Nueva contraseña (10+ caracteres)','password','','password')+'<label class="check wide"><input type="checkbox" name="identityConfirmed" required> Confirmo que verifiqué la identidad de este cliente</label><div class="form-actions wide"><button class="btn primary" type="submit">Actualizar contraseña de cliente</button></div></form>');
}
async function openOfferEdit(id){
 const o=(S.cache.offers||[]).find(x=>x.id===id);if(!o)return;
 openModal('Precio de la oferta','<p>Modifica tu ganancia en SM. El sistema recalcula los precios automáticamente.</p><form id="edit-offer-form" class="form-grid"><input type="hidden" name="id" value="'+esc(id)+'">'+field('Ganancia en SM','gainSm',o.gain_sm,'number')+'<div class="form-actions wide"><button class="btn primary" type="submit">Guardar precio</button></div></form>');
}
function modalConfirm(text){return RSDialog.confirm(text)}
async function runAction(action,el){
 if(action==='orders-filter'){S.orderViewFilter=el.dataset.value||'all';drawOrders();return}
 if(action==='refresh-chat'){await load('chat');return}
 if(action==='chat-back-list'){S.chatSelected=null;await load('chat');return}
 if(action==='marketing-template'){S.marketingType=el.dataset.value||'activity';drawMarketing();return}
 if(action==='chat-template'){const template=(S.cache.chat?.templates||[]).find(t=>t.id===el.dataset.template),box=$('chat-admin-reply');if(box&&template){box.value=template.body;box.focus()}return}
 if(action==='chat-filter'){S.chatFilter=el.dataset.filter;drawChat();if(WORKER_MODE)window.RefillsWorker.sanitize();return}
 if(action==='chat-open-order'){S.search=el.dataset.code||'';S.ordersHistory=true;navigate('orders');return}
 if(action==='chat-link-order')return withBusy(async()=>{const orderId=el.dataset.id||$('rs-chat-link-order')?.value;if(!orderId)return flash('Selecciona un pedido para vincularlo.',true);await request('/admin/link-order',{service:'support',method:'POST',body:{id:S.chatSelected,orderId}});await load('chat');flash('Pedido vinculado a la conversación.')});
 if(action==='chat-edit-templates'){const rows=S.cache.chat?.templates||[];openModal('Respuestas rápidas','<p>Estas frases solo preparan el texto; tú decides cuándo enviarlo.</p>'+rows.map(t=>'<button type="button" class="btn secondary full spacer" data-action="chat-edit-template" data-id="'+esc(t.id)+'">'+esc(t.title)+'</button>').join('')+'<button type="button" class="btn primary full spacer" data-action="chat-edit-template">Nueva respuesta</button>');return}
 if(action==='chat-edit-template')return withBusy(async()=>{const t=(S.cache.chat?.templates||[]).find(x=>x.id===el.dataset.id),title=await RSDialog.prompt('Nombre de la respuesta rápida',t?.title||'');if(title===null)return;const body=await RSDialog.prompt('Texto de la respuesta',t?.body||'');if(body===null)return;await request('/admin/templates',{service:'support',method:'POST',body:{id:t?.id,title,body}});closeModal();await load('chat');flash('Respuesta rápida guardada.')});
 if(action==='admin-chat-voice')return void adminVoiceToggle().catch(guarded);
 if(action==='select-chat'){S.chatSelected=el.dataset.id;await load('chat');return}
 if(action==='send-chat')return withBusy(async()=>{const body=$('chat-admin-reply')?.value.trim();if(!body)return flash('Escribe tu respuesta.',true);await request('/admin/send',{service:'support',method:'POST',body:{id:S.chatSelected,body}});await load('chat');});
 if(action==='close-chat')return withBusy(async()=>{await request('/admin/close',{service:'support',method:'POST',body:{id:S.chatSelected}});await load('chat');});
 if(action==='reply-review')return withBusy(async()=>{const r=(S.cache.reviews?.reviews||[]).find(x=>x.id===el.dataset.id);if(!r||r.status!=='approved')return;const answer=await RSDialog.prompt('Respuesta pública a la reseña de '+r.display_name+' (máximo 500 caracteres)',r.admin_reply||'');if(answer===null)return;await request('/admin/reply',{service:'reviews',method:'POST',body:{id:r.id,reply:String(answer).trim()}});await load('reviews');flash('Respuesta publicada.');});
 if(action==='focus-marketing'){document.body.classList.add('rs-marketing-focus');return}
 if(action==='close-marketing'){document.body.classList.remove('rs-marketing-focus');return}
 if(action==='copy-marketing'){try{await navigator.clipboard.writeText($('marketing-copy')?.value||'');flash('Texto copiado.')}catch{flash('Selecciona y copia el texto manualmente.',true)}return}
 if(action==='download-marketing'){downloadMarketing(el.dataset.format);return}
 if(action==='refresh-store-pause')return withBusy(async()=>{const a=await rsAdminPresence();if(!a)throw Error('No se pudo consultar el estado de pagos.');});
 if(action==='toggle-store-pause')return withBusy(async()=>{const paused=S.cache.commerce?.availability?.paused!==true;if(!paused&&!await modalConfirm('¿Reactivar todos los pagos? Se podrán recibir pedidos las 24 horas.'))return;const a=await rsAdminPresence(paused);flash(a.paused?'Todos los pagos nuevos están pausados.':a.open?'Pagos activos.':'Pagos habilitados; se abrirán cuando se cumplan las condiciones.');});
 const id=el.dataset.id,code=el.dataset.code;
 if(action==='orders-history'){S.ordersHistory=!(S.ordersHistory||S.search);S.search='';S.orderFilter='all';S.historyOffset=0;await load('orders');window.scrollTo(0,0);return}
 if(action==='offer-work-tab'){S.offerTab=el.dataset.value;drawOffers();return}
 if(action==='payment-work-tab'){S.paymentTab=el.dataset.value;for(const b of $('admin-view').querySelectorAll('[data-action="payment-work-tab"]'))b.classList.toggle('active',b.dataset.value===S.paymentTab);for(const p of $('admin-view').querySelectorAll('[data-payment-panel]'))p.hidden=p.dataset.paymentPanel!==S.paymentTab;return}
 if(action==='adjust-wallet'){
  const c=(S.cache.customers||[]).find(x=>x.id===id)||(S.cache.reseller?.memberships||[]).find(x=>x.userId===id);
  if(!c)return flash('Cuenta no encontrada',true);
  return openModal('Ajustar wallet','<p>Cuenta: <strong>'+esc(c.name||c.customerName)+'</strong> · '+esc(c.phone||c.customerPhone||'')+'</p><p>Saldo USDT: '+usd(c.balanceUsdt??c.wallet?.USDT??0)+' · CUP: '+money(c.balanceCup??c.wallet?.CUP??0)+' · SM: '+money(c.balanceSm??c.wallet?.SM??0)+'</p><form id="adjust-wallet-form" class="form-grid"><input type="hidden" name="userId" value="'+esc(id)+'"><input type="hidden" name="requestId" value="'+crypto.randomUUID()+'"><label>Acción<select name="direction"><option value="add">Agregar saldo</option><option value="remove">Quitar saldo</option></select></label><label>Moneda<select name="currency"><option value="USDT">USDT</option><option value="CUP">CUP</option><option value="SM">Saldo móvil</option></select></label><label>Importe<input name="amount" type="number" min="0.01" max="10000" step="0.01" required></label><label class="wide">Motivo<input name="reason" maxlength="200" minlength="5" required placeholder="Ej.: reembolso verificado"></label><div class="alert-note wide">Cada cambio queda registrado con tu cuenta, importe, moneda y motivo. No puedes dejar un saldo negativo.</div><button class="btn primary wide" type="submit">Confirmar ajuste</button></form>');
 }
 if(action==='grant-plan'){const c=(S.cache.customers||[]).find(x=>x.id===id)||(S.cache.reseller?.memberships||[]).find(x=>x.userId===id);if(!c)return flash('Cliente no encontrado',true);const rid=crypto.randomUUID();return openModal('Conceder plan sin costo','<p>Cliente: <strong>'+esc(c.name||c.customerName)+'</strong> · '+esc(c.phone||c.customerPhone||'')+'</p><form id="grant-plan-form" class="form-grid"><input type="hidden" name="userId" value="'+esc(id)+'"><input type="hidden" name="requestId" value="'+esc(rid)+'"><label class="wide">Nivel<select name="tier" required><option value="free">Level 1 · Gratis, sin depósito inicial</option><option value="level2">Level 2 · 15 días gratis</option><option value="level3">Level 3 · 15 días gratis</option></select></label><div class="alert-note wide">No se descuenta saldo ni se simula un depósito. Se respetan los niveles superiores vigentes; un plan de pago activo del mismo nivel o inferior recibe 15 días adicionales.</div><button type="submit" class="btn primary wide">Activar sin cobrar</button></form>')}
 if(action==='disable-reward-coupon')return withBusy(async()=>{if(!await RSDialog.confirm('¿Desactivar este cupón?'))return;await request('/admin/rewards/coupon/disable',{method:'POST',body:{code}});await load();flash('Cupón desactivado');});
 if(action==='revoke-partner-key')return withBusy(async()=>{if(!await RSDialog.confirm('¿Revocar esta clave API?'))return;await request('/admin/rewards/api-key/revoke',{method:'POST',body:{id}});await load();flash('Clave revocada');});
 if(action==='check-provider-balance'){await pollProviderBalance();const box=$('rs-provider-balance-box');if(box)box.innerHTML=providerBalancePanel(S.page==='overview');return}
 if(action==='check-new-orders')return adminPollOrders(true);
 if(action==='enable-order-notifications'){
  if(typeof Notification==='undefined')return flash('Este dispositivo no admite notificaciones desde la web. Los pedidos siguen visibles en el ADM.',true);
  let permission=Notification.permission;
  if(permission==='default'){try{permission=await Notification.requestPermission()}catch{permission='denied'}}
  S.notifyOrdersEnabled=permission==='granted';
  try{localStorage.setItem(ADMIN_NOTIFY_PREF,String(S.notifyOrdersEnabled))}catch{}
  if(S.page==='overview')drawOverview();else if(S.page==='orders')drawOrders();
  flash(S.notifyOrdersEnabled?'Avisos activados en este dispositivo, mientras el ADM esté abierto.':'Permiso no concedido. Revisa los ajustes de notificaciones de este sitio.',!S.notifyOrdersEnabled);
  return;
 }
 if(action==='disable-order-notifications'){
  S.notifyOrdersEnabled=false;try{localStorage.setItem(ADMIN_NOTIFY_PREF,'false')}catch{}
  if(S.page==='overview')drawOverview();else if(S.page==='orders')drawOrders();
  flash('Notificaciones del navegador desactivadas en este dispositivo.');
  return;
 }
 if(action==='region-margin-save')return withBusy(async()=>{
  const gameId=$('region-margin-game')?.value,region=$('region-margin-region')?.value;
  const raw=$('region-margin-pct')?.value,marginPercent=Number(raw);
  if(!raw||!gameId||!region||!Number.isFinite(marginPercent)||marginPercent<0||marginPercent>300)
   throw Error('Selecciona juego y región y escribe un porcentaje entre 0 y 300.');
  const matches=(S.cache.offers||[]).filter(o=>o.game_id===gameId&&o.provider_region===region);
  if(!matches.length)throw Error('La región no tiene ofertas. Actualiza el catálogo.');
  const game=(S.cache.games||[]).find(x=>x.id===gameId);
  if(!await modalConfirm('¿Cambiar el margen a '+marginPercent+' % en las '+matches.length+' ofertas de '+(game?.name||gameId)+' · '+region+'? Se mantienen intactas las otras regiones.'))return;
  const result=await request('/admin/region-margin',{method:'POST',body:{gameId,region,marginPercent}});
  if(!result?.ok||result.updated!==matches.length)throw Error('No se pudo confirmar la actualización. Actualiza el catálogo antes de intentar de nuevo.');
  S.regionGame=gameId;S.regionName=region;S.regionMarginPct=null;
  await load('offers');flash(result.message||'Ganancia regional actualizada.');
 });
 if(action==='bulk-apply')return withBusy(async()=>{const args=bulkArgs();if(!await modalConfirm('¿Actualizar SOLO '+args.region+' con ganancia '+args.marginPercent+' %?'))return;await applyExistingMargin(args);await load('offers')});
 if(action==='bulk-import')return withBusy(async()=>{const args=bulkArgs();await importFamilyOffers(args)});
 if(action==='close-modal')return closeModal();
 if(action==='toggle-order-row'){
  const item=el.closest('.rs-admin-horizontal-order');
  const extra=item?.querySelector('.rs-hor-expanded');
  if(!extra)return;
  extra.hidden=!extra.hidden;
  el.setAttribute('aria-expanded',String(!extra.hidden));
  return;
 }
 if(action==='admin-order-filter'){S.orderFilter=el.dataset.filter||'all';S.ordersHistory=true;S.historyOffset=0;return load('orders');}
 if(action==='copy-order-brief'||action==='send-order-brief'){
  const o=(S.cache.orders?.orders||[]).find(row=>row.id===id);if(!o)return flash('Pedido no encontrado',true);
  const message=adminOrderMessage(o);
  if(action==='copy-order-brief')return navigator.clipboard.writeText(message).then(()=>flash('Resumen copiado.'),()=>flash('No se pudo copiar.',true));
  const phone=String(o.customerPhone||'').replace(/\D/g,'');
  if(phone.length<8)return flash('El cliente no tiene un número de WhatsApp válido.',true);
  window.open('https://wa.me/'+phone+'?text='+encodeURIComponent(message),'_blank','noopener,noreferrer');return;
 }
 if(action==='dls-open-google'){const row=(S.cache.orders?.dlsRequests||[]).find(o=>o.id===el.dataset.id),link=String(row?.google_link||'');if(!/^https:\/\/play[.]app[.]goo[.]gl\/[A-Za-z0-9_-]{8,128}$/.test(link))return flash('Enlace inválido.',true);window.open(link,'_blank','noopener,noreferrer');return;}
 if(action==='dls-complete')return withBusy(async()=>{if(!await modalConfirm('¿Confirmas que recibiste el pago y realizaste la recarga manual? Aparecerá en recargas recientes.'))return;await request('/admin/dls-request',{method:'POST',body:{id:el.dataset.id,status:'completed'}});await load('orders');flash('Recarga DLS completada.');});
 if(action==='dls-remind')return withBusy(async()=>{if(!await modalConfirm('¿Volver a avisar al cliente para coordinar la recarga? No se realizará ningún cobro.'))return;await request('/admin/dls-request',{method:'POST',body:{id:el.dataset.id,status:'remind'}});await load('orders');flash('Aviso actualizado para el cliente.');});
 if(action==='dls-accept'||action==='dls-reject')return withBusy(async()=>{const status=action==='dls-accept'?'accepted':'rejected';if(!await modalConfirm(status==='accepted'?'¿Comprobaste que el enlace abre la oferta correcta, su precio en USD y la región? El cliente podrá transferir después de aceptar.':'¿Rechazar la solicitud DLS? Si ya recibiste dinero, resuelve la devolución antes de rechazar.'))return;await request('/admin/dls-request',{method:'POST',body:{id:el.dataset.id,status,confirmMatch:status==='accepted',linkUpdatedAt:(S.cache.orders?.dlsRequests||[]).find(o=>o.id===el.dataset.id)?.google_link_updated_at||''}});await load('orders');flash('Solicitud DLS actualizada.');});
 if(action==='refresh')return load();
 if(action==='approve-review'||action==='reject-review')return withBusy(async()=>{const publish=action==='approve-review';if(!await modalConfirm(publish?'¿Publicar esta reseña de una compra verificada?':'¿Rechazar esta reseña?'))return;await request('/admin/moderate',{service:'reviews',method:'POST',body:{id,status:publish?'approved':'rejected'}});await load('reviews');flash(publish?'Reseña publicada.':'Reseña rechazada.');});
 if(action==='mode-centralone'||action==='mode-manual'){S.offerTab='create';S.offerMode=action.split('-')[1];return drawOffers()}
 if(action==='save-game')return submitGameChanges();
 if(action==='new-game'){S.editingGameId=null;openGameEditor();return}
 if(action==='games-filter'){S.gamesFilter=el.dataset.value||'all';drawGames();return}
 if(action==='reconcile-order')return withBusy(async()=>{const r=await request('/admin/reconcile-order',{method:'POST',body:{orderId:id}});flash('Estado del proveedor: '+(r.providerStatus||'desconocido')+'. Pedido: '+(r.orderStatus||'en revisión')+'.');await load('orders')});
 if(action==='edit-game')return changeGame(id);
 if(action==='cancel-edit-game'){S.editingGameId=null;closeModal();return}
 if(action==='customer-details')return openCustomer(id);
 if(action==='customer-reset')return openCustomerReset(id);
 if(action==='edit-offer')return openOfferEdit(id);
 if(action==='select-co'){S.product=id;S.offerTab='create';S.offerMode='centralone';if(S.page==='offers')drawOffers();else navigate('offers');return}
 if(action==='search-co')return withBusy(async()=>{S.coFilter=String($('co-search-inline')?.value||$('co-search')?.value||'').trim();S.coKind=$('co-kind')?.value||S.coKind;const result=await request('/admin/centralone/catalog?q='+encodeURIComponent(S.coFilter)+'&kind='+encodeURIComponent(S.coKind));S.cache.coProducts=result.products||[];S.product=S.cache.coProducts[0]?.productId||null;S.page==='offers'?drawOffers():drawCentral();flash((result.total||0)+' productos encontrados en Central One.');});
 if(action==='sync-co')return withBusy(async()=>{if(!await modalConfirm('¿Sincronizar costos y disponibilidad? No se enviará ninguna compra.'))return;const res=await request('/admin/centralone/sync',{method:'POST',body:{}});flash(res.message||'Catálogo sincronizado');await load()});
 if(action==='restore-game')return withBusy(async()=>{await request('/admin/restore-game',{method:'POST',body:{id}});flash('Juego restaurado. Las ofertas permanecen como borradores.');await load()});
 if(action==='delete-game')return withBusy(async()=>{if(!await modalConfirm('¿Eliminar definitivamente este juego? Los pedidos históricos estarán protegidos.'))return;await request('/admin/delete-game',{method:'POST',body:{id,permanent:true}});flash('Juego eliminado');await load()});
 if(action==='delete-offer')return withBusy(async()=>{if(!await modalConfirm('¿Eliminar esta oferta definitivamente?'))return;await request('/admin/delete-offer',{method:'POST',body:{id,permanent:true}});flash('Oferta eliminada');await load()});
 if(action==='toggle-offer')return withBusy(async()=>{const o=(S.cache.offers||[]).find(x=>x.id===id);if(!o)return;if(!await modalConfirm((o.active?'Ocultar':'Publicar')+' esta oferta?'))return;await request('/admin/offer-visibility',{method:'POST',body:{id,visible:!o.active}});flash('Visibilidad actualizada');await load()});
 if(action==='verify-payment')return withBusy(async()=>{
 const o=(S.cache.orders?.orders||[]).find(x=>x.code===code);
 if(!o)throw Error('Actualiza los pedidos para consultar el comprobante.');
 if(o.method==='usdt_wallet'||o.method==='usdt_bep20')throw Error('Los pagos USDT deben verificarse mediante la blockchain.');
 if(!await modalConfirm('¿Has comprobado en tu cuenta el INGRESO REAL de '+money(o.amount)+' '+o.currency+'?\n'+
   (o.paymentReference?'Referencia aportada: '+o.paymentReference+'\n':'')+
   (o.sourcePhone?'Remitente saldo móvil: '+o.sourcePhone+'\n':'')+
   'No apruebes una captura o referencia sin revisar que recibiste el dinero. '+(o.kind==='topup'?'Al confirmar se intentará enviar la recarga a Central One con dinero real.':'')))return;
 const result=await request('/admin/verify-payment',{method:'POST',body:{code,confirmedPayment:true}});
 await load();flash(result.message||'Ingreso confirmado.',o.kind==='topup'&&result.autoDelivery!==true);
});
 if(action==='refund-order')return withBusy(async()=>{
   const reference=String(await RSDialog.prompt('Registra la referencia REAL del dinero que ya devolviste. No se hará ninguna transferencia desde aquí.')||'').trim();
   if(reference.length<4||reference.length>100)throw Error('La referencia del reembolso es obligatoria (4 a 100 caracteres).');
   if(!await modalConfirm('Confirma que YA devolviste los fondos del pedido '+code+'. Se guardará el estado Reembolsado y la referencia '+reference+'.'))return;
   await request('/admin/order-status',{method:'POST',body:{code,status:'refunded',refundReference:reference,note:'Reembolso realizado y comprobado por administración.'}});
   flash('Reembolso registrado. No se ejecutó ninguna transferencia desde el panel.');await load();
 });
 if(action==='reject-order')return withBusy(async()=>{if(!await modalConfirm('¿Rechazar el pedido '+code+'?'))return;await request('/admin/order-status',{method:'POST',body:{code,status:'rejected'}});flash('Pedido rechazado');await load()});
 if(action==='fulfill')return withBusy(async()=>{if(!await modalConfirm('¿Enviar el pedido pagado '+code+' a Central One? Esta operación puede gastar fondos REALES del proveedor.'))return;const r=await request('/admin/fulfill-order',{method:'POST',body:{code,paymentVerified:true}});flash(r.message||'Solicitud enviada. Comprueba el estado del proveedor.');await load()});
 if(action==='assign-pin')return openModal('Entregar PIN','<form id="pin-form"><input type="hidden" name="code" value="'+esc(code)+'"><label>PIN real del proveedor<input name="pin" minlength="4" maxlength="500" required autocomplete="off"></label><div class="form-actions"><button class="btn primary" type="submit">Guardar y entregar PIN</button></div></form>');
 if(action==='receipt')return withBusy(async()=>{const blob=await request('/admin/receipt?code='+encodeURIComponent(code),{blob:true});const url=URL.createObjectURL(blob);openModal('Comprobante de pago','<img alt="Comprobante del pedido" style="max-width:100%;max-height:70vh;object-fit:contain;display:block;margin:auto" src="'+esc(url)+'">');setTimeout(()=>URL.revokeObjectURL(url),60000);});
 if(action==='approve-deposit'||action==='reject-deposit')return withBusy(async()=>{if(!await modalConfirm(action==='approve-deposit'?'¿Comprobaste el pago REAL? Se acreditará saldo al revendedor.':'¿Rechazar este depósito pendiente?'))return;const result=await request('/admin/wallet-deposit/'+(action==='approve-deposit'?'approve':'reject'),{service:'reseller',method:'POST',body:{id}});flash(action==='approve-deposit'&&result?.result?.planActivated?'Depósito aprobado. Plan Gratis activado automáticamente.':'Depósito actualizado');await load()});
 if(action==='reseller-order'){const o=(S.cache.reseller?.orders||[]).find(x=>x.id===id);if(!o)return;return openModal('Pedido mayorista','<div class="record"><div><h3>'+esc(o.game)+' · '+esc(o.offer)+'</h3><small>'+esc(o.code)+' · '+esc(o.customerName)+' · '+usd(o.totalUsdt)+' USDT</small></div>'+status(o.status)+'</div><p class="spacer">Para enviar un pedido al proveedor debes confirmar primero que el pago está disponible y que Central One puede atenderlo.</p><div class="form-actions"><button class="btn secondary" data-action="reseller-order-process" data-id="'+esc(id)+'">Procesar</button><button class="btn primary" data-action="reseller-order-fulfill" data-id="'+esc(id)+'">Enviar a Central One</button></div>')};
 if(action==='reseller-order-process'||action==='reseller-order-fulfill')return withBusy(async()=>{const isFulfill=action.endsWith('fulfill');if(!await modalConfirm(isFulfill?'¿Enviar pedido a Central One? Puede gastar saldo real.':'¿Marcar pedido en procesamiento?'))return;await request('/admin/order/'+(isFulfill?'fulfill':'status'),{service:'reseller',method:'POST',body:isFulfill?{id}:{id,status:'processing'}});closeModal();flash('Pedido actualizado');await load()});
}
let menuReturnFocus=null;
function setMenuOpen(open){
 const drawer=$('menu-drawer'),backdrop=$('menu-backdrop'),trigger=$('menu-open');if(!drawer||!backdrop)return;
 if(open&&!drawer.hidden)return;
 if(open)menuReturnFocus=document.activeElement instanceof HTMLElement?document.activeElement:trigger;
 drawer.hidden=!open;backdrop.hidden=!open;drawer.setAttribute('aria-hidden',String(!open));trigger?.setAttribute('aria-expanded',String(open));document.body.classList.toggle('menu-is-open',open);
 if(open){$('menu-close')?.focus();}else{(menuReturnFocus&&menuReturnFocus.isConnected?menuReturnFocus:trigger)?.focus();menuReturnFocus=null;}
}
$('menu-open')?.addEventListener('click',()=>setMenuOpen(true));
$('menu-close')?.addEventListener('click',()=>setMenuOpen(false));
$('menu-backdrop')?.addEventListener('click',()=>setMenuOpen(false));
document.addEventListener('keydown',event=>{if(event.key==='Escape'&&$('menu-drawer')&&!$('menu-drawer').hidden){event.preventDefault();setMenuOpen(false)}});
$('menu-drawer')?.addEventListener('keydown',event=>{
 if(event.key!=='Tab')return;
 const focusable=[...$('menu-drawer').querySelectorAll('button:not([disabled]),a[href],[tabindex]:not([tabindex="-1"])')].filter(el=>!el.hidden);
 if(!focusable.length)return;
 const first=focusable[0],last=focusable[focusable.length-1];
 if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus()}
 else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus()}
});
$('menu-groups')?.addEventListener('click',event=>{
 const toggle=event.target.closest('[data-menu-group]');if(!toggle)return;
 const group=toggle.closest('.menu-group'),items=group?.querySelector('.menu-subitems');if(!items)return;
 const open=items.hidden;items.hidden=!open;toggle.setAttribute('aria-expanded',String(open));group.classList.toggle('is-open',open);
});
$('rs-admin-bottom-nav')?.addEventListener('click',e=>{
 const button=e.target.closest('button[data-admin-group]');if(!button)return;
 e.preventDefault();e.stopPropagation();
 const nextGroup=button.dataset.adminGroup;
 if(activeSubnavGroup===nextGroup&&subnavOpen)subnavOpen=false;
 else{activeSubnavGroup=nextGroup;subnavOpen=true}
 renderBottomNavigation();
});
$('rs-admin-subnav')?.addEventListener('click',e=>{
 if(e.target.closest('[data-subnav-close]')){e.preventDefault();e.stopPropagation();subnavOpen=false;renderBottomNavigation()}
});
document.addEventListener('click',e=>{
 if(!subnavOpen||e.target.closest('#rs-admin-subnav .rs-subnav-sheet,#rs-admin-bottom-nav'))return;
 subnavOpen=false;renderBottomNavigation();
});
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&subnavOpen){subnavOpen=false;renderBottomNavigation()}
});
document.addEventListener('click',e=>{
 const el=e.target.closest('button[data-page],button[data-action]');
 if(!el||el.disabled)return;
 if(el.dataset.page){subnavOpen=false;if(document.body.classList.contains('menu-is-open'))setMenuOpen(false);if(el.dataset.page==='offers'){if(S.page==='games'&&el.dataset.game){S.offerGame=el.dataset.game;S.offerTab='list'}else if(S.page==='centralone'){S.offerTab='create';S.offerMode='centralone'}}navigate(el.dataset.page);return}
 if(el.dataset.action)runAction(el.dataset.action,el).catch(guarded);
});
document.addEventListener('submit',async e=>{
 const form=e.target;if(!form?.id)return;e.preventDefault();
 if(form.id==='game-form'){await submitGameChanges();return}
 const data=Object.fromEntries(new FormData(form).entries());
 if(form.id==='admin-login')return withBusy(async()=>{
  const remember=form.elements.rememberSession?.checked!==false;
  try{localStorage.setItem('refills_shop_remember_session',String(remember));if(!remember)localStorage.removeItem('sb-kcgjlnymhmxylrjchcvl-auth-token')}catch{}
  S.rememberSession=remember;if(!S.client)S.client=createAdminClient();
  const phone=String(form.elements.country.value).replace(/\D/g,'')+String(form.elements.phone.value).replace(/\D/g,'');
  const email=phoneAlias(phone),password=String(data.password||'');
  const result=await S.client.auth.signInWithPassword({email,password});
  if(result.error)throw result.error;
  try{await verifyAdmin()}catch(err){if(err.status===403)await S.client.auth.signOut();throw err}
  form.reset();showConsole();flash('Acceso administrativo verificado.');
 });
 if(!S.user)return flash('Inicia sesión',true);
 await withBusy(async()=>{
  let r;
  if(form.id==='adjust-wallet-form'){
   const amount=Number(data.amount),delta=data.direction==='remove'?-amount:amount;
   if(!Number.isFinite(amount)||amount<=0||amount>10000||Math.round(amount*100)!==amount*100)throw Error('Importe inválido');
   if(!await modalConfirm('¿'+(delta>0?'Agregar':'Quitar')+' '+amount.toFixed(2)+' '+data.currency+' a esta cuenta? Motivo: '+data.reason))return;
   const result=await request('/admin/wallet-adjust',{method:'POST',body:{userId:data.userId,requestId:data.requestId,currency:data.currency,delta,reason:data.reason}});
   if(!result?.ok)throw Error('No se confirmó el ajuste');closeModal();await load();flash('Saldo actualizado. Nuevo saldo: '+Number(result.balanceAfter).toFixed(2)+' '+data.currency);return;
  }
  if(form.id==='grant-plan-form'){if(!await modalConfirm('¿Conceder este nivel de revendedor sin cobrar al cliente?'))return;const result=await request('/admin/grant-plan',{service:'engagement',method:'POST',body:{userId:data.userId,tier:data.tier,requestId:data.requestId}});if(result.ok!==true)throw Error('No se confirmó el plan');closeModal();await load();flash('Plan concedido sin costo.');return}
  if(form.id==='announcement-form'){if(!await modalConfirm('¿Publicar este aviso en la tienda para todos los clientes?'))return;await request('/admin/announcement',{method:'POST',body:{title:String(data.title||'').trim(),detail:String(data.detail||'').trim()}});form.reset();flash('Aviso publicado. Aparecerá en la tienda.');return}
  if(form.id==='rs-promo-form'){if(!await modalConfirm('¿Publicar el descuento con los límites indicados? Revisa primero que no venda por debajo de tu costo.'))return;await request('/admin/promos',{service:'engagement',method:'POST',body:{code:String(data.code||'').trim().toUpperCase(),percent:Number(data.percent),maxUses:Number(data.maxUses),hours:Number(data.hours),firstPurchase:!!form.elements.firstPurchase.checked}});form.reset();await load('rewards');flash('Promoción publicada');return}
  if(form.id==='rs-cash-entry-form'){
   const amount=Number(data.amount);
   if(!Number.isFinite(amount)||amount<=0)throw Error('Introduce un importe positivo.');
   if(data.entryType==='manual_expense'||(data.entryType==='adjustment'&&data.direction==='out')){
    if(!await modalConfirm('¿Registrar la salida de '+money(amount)+' '+data.currency+'?'))return;
   }
   await request('/admin/finance-cash',{method:'POST',body:{currency:data.currency,entryType:data.entryType,amount,direction:data.direction,category:data.category,note:data.note}});
   form.reset();await load('finances');flash('Movimiento financiero guardado.');return;
  }
  if(form.id==='provider-threshold-form'){const v=Number(data.threshold);if(!Number.isFinite(v)||v<0||v>100000)throw Error('Umbral inválido');S.balanceThreshold=v;S.providerLow=false;try{localStorage.setItem('rs_provider_balance_threshold',String(v))}catch{}await pollProviderBalance();const box=$('rs-provider-balance-box');if(box)box.innerHTML=providerBalancePanel();return}
  if(form.id==='reward-coupon-form'){r=await request('/admin/rewards/coupon',{method:'POST',body:{code:String(data.code||'').trim().toUpperCase(),percent:Number(data.percent),maxUses:Number(data.maxUses),days:Number(data.days)}});form.reset();await load('rewards');flash(r?.message||'Cupón creado correctamente.');return;}
  else if(form.id==='partner-key-form'){r=await request('/admin/rewards/api-key',{method:'POST',body:{label:data.label,ownerId:data.ownerId||''}});await load();const box=$('partner-new-key');if(box){box.hidden=false;box.innerHTML='<div class="alert-note"><strong>Guarda esta clave: se muestra una sola vez.</strong><input class="field" readonly value="'+esc(r.key)+'" style="width:100%;margin-top:8px" aria-label="Nueva clave API"></div>';}return;}
  else if(form.id==='link-offer-form'){const pid=data.productId;if(!pid)throw Error('Busca y selecciona un producto real de Central One.');r=await request('/admin/centralone/offer',{method:'POST',body:{gameId:data.gameId,productId:pid,displayName:data.displayName,gainSm:Number(data.gainSm),featured:!!data.featured}});}
  else if(form.id==='manual-offer-form'){r=await request('/admin/offer-manual',{method:'POST',body:{gameId:data.gameId,name:data.name,provider:'centralone',providerPriceUsdt:Number(data.providerPriceUsdt),gainSm:0}});}
  else if(form.id==='edit-offer-form'){r=await request('/admin/offer-edit',{method:'POST',body:{id:data.id,gainSm:Number(data.gainSm)}});closeModal();}
  else if(form.id==='reset-customer-form'){if(!data.identityConfirmed)throw Error('Debes verificar la identidad del cliente.');r=await request('/admin/customer-password',{method:'POST',body:{userId:data.userId,password:data.password,identityConfirmed:true}});closeModal();}
  else if(form.id==='pin-form'){if(!await modalConfirm('¿Seguro que este es el PIN REAL del pedido?'))return;r=await request('/admin/pin/assign',{method:'POST',body:{code:data.code,pin:data.pin}});closeModal();}
  else if(form.id==='cash-usd-rate-form'){const rate=Number(data.cashUsdCupRate);if(!Number.isFinite(rate)||rate<=0)throw Error('Introduce una tasa válida.');r=await request('/admin/cash-usd-rate',{method:'POST',body:{cashUsdCupRate:rate}});}
  else if(form.id==='rates-form'){r=await request('/admin/settings',{method:'POST',body:{buySmPerUsdt:Number(data.buySmPerUsdt),cupPerSm:Number(data.cupPerSm),cardFee:Number(data.cardFee),planDays:Number(data.planDays),mobilePhone:data.mobilePhone,walletPhone:data.walletPhone,cardNumber:data.cardNumber,confirmPhone:data.confirmPhone,supportWhatsapp:data.supportWhatsapp,supportEmail:data.supportEmail,operatorName:data.operatorName,storeUsdtWalletAddress:data.storeUsdtWalletAddress,storeUsdtWalletEnabled:!!data.storeUsdtWalletEnabled,planPrice:null}});}
  else if(form.id==='commerce-form'){if(data.enabled&&!data.confirmRealFunds)throw Error('Confirma que estás habilitando operaciones con dinero real.');r=await request('/admin/commerce/settings',{method:'POST',body:{enabled:!!data.enabled,confirmRealFunds:!!data.confirmRealFunds,maxSupplierOrderUsdt:Number(data.maxSupplierOrderUsdt)}});}
  else if(form.id==='co-catalog-key'){r=await request('/admin/centralone/connect',{method:'POST',body:{apiKey:data.apiKey}});form.reset();}
  else if(form.id==='co-orders-key'){r=await request('/admin/centralone/orders/connect',{method:'POST',body:{apiKey:data.apiKey}});form.reset();}
  else return;
  if(form.id==='manual-offer-form'||form.id==='link-offer-form'){S.offerTab='list';S.offerGame=data.gameId;S.offerSearch='';S.offerFilter='all'}
  flash(r?.message||'Cambios confirmados por Supabase.');await load();
 });
});
function filterVisibleRecords(value,root){
 const normalize=value=>String(value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('es');
 const q=normalize(value),container=root||$('admin-view');if(!container)return 0;
 const items=[...container.querySelectorAll('.list > .record, .list > .surface, .rs-games-cards > .rs-game-card')];
 let visible=0;
 for(const item of items){const match=!q||normalize(item.textContent).includes(q);item.hidden=!match;if(match)visible++;}
 let empty=container.querySelector('[data-rs-filter-empty]');
 if(q&&items.length&&visible===0){
  if(!empty){empty=document.createElement('div');empty.className='empty rs-search-empty-state';empty.dataset.rsFilterEmpty='true';empty.setAttribute('role','status');}
  empty.textContent='No se encontraron resultados con esa búsqueda.';
  const list=container.querySelector('.rs-games-cards, .rs-offer-list .list, .list');
  (list?.parentElement||container).append(empty);empty.hidden=false;
 }else if(empty){empty.remove();}
 return visible;
}
document.addEventListener('input',e=>{
 if(e.target?.id==='chat-admin-reply'&&S.chatSelected&&Date.now()-Number(S.chatTypingAt||0)>3000){S.chatTypingAt=Date.now();void request('/admin/typing',{service:'support',method:'POST',body:{id:S.chatSelected}}).catch(()=>{})}
 if(e.target?.id==='rs-marketing-type'){S.marketingType=e.target.value;drawMarketing();return}
  if(e.target?.form?.id==='rates-form')updateRatePreview();
 if(e.target?.form?.id==='manual-offer-form')updateSimpleOfferPreview();
 if(e.target?.id==='bulk-margin'){S.bulkMargin=Number(e.target.value);updateBulkPreview();}
 if(e.target?.id==='region-margin-pct'){S.regionMarginPct=e.target.value===''?null:Number(e.target.value);updateRegionMarginPreview();}
 const id=e.target.id;
 if(id==='filter-games'){S.search=e.target.value;filterVisibleRecords(e.target.value,$('admin-view .rs-games-list'))}
 if(id==='filter-offers'){S.offerSearch=e.target.value;const pos=e.target.selectionStart;drawOffers();const next=$('filter-offers');if(next){next.focus();try{next.setSelectionRange(pos,pos)}catch{}}return;}
 if(id==='filter-orders'){S.search=e.target.value;S.ordersHistory=true;S.historyOffset=0;clearTimeout(S.historySearchTimer);S.historySearchTimer=setTimeout(()=>void load('orders'),450);}
 if(id==='filter-customers'){S.search=e.target.value;filterVisibleRecords(e.target.value,$('admin-view'))}
});
document.addEventListener('change',e=>{
 if(e.target?.id==='offer-game-filter'){S.offerGame=e.target.value;S.offerTab='list';drawOffers();return}
 if(e.target?.id==='rs-admin-chat-file'&&e.target.files?.[0]){void adminChatUpload(e.target.files[0]).catch(guarded);e.target.value='';return}
 if(e.target?.form?.id==='manual-offer-form')updateSimpleOfferPreview();
 if(e.target?.id==='region-margin-game'){S.regionGame=e.target.value;S.regionName='';S.regionMarginPct=null;drawOffers();return}
 if(e.target?.id==='region-margin-region'){S.regionGame=$('region-margin-game')?.value||'';S.regionName=e.target.value;S.regionMarginPct=null;drawOffers();return}
 if(e.target?.id==='bulk-family'){
  const family=e.target.value;S.bulkFamily=family;S.bulkRegion='';S.cache.bulkRegions=[];S.cache.bulkFamilySample=null;
  updateBulkPreview();const select=$('bulk-region');
  if(select){select.disabled=!family;select.innerHTML='<option value="">'+(family?'Consultando regiones…':'Selecciona familia primero')+'</option>'}
  if(family){void request('/admin/centralone/catalog?kind=all&family='+encodeURIComponent(family)+'&offset=0')
   .then(data=>{
    if(S.bulkFamily!==family)return;
    S.cache.bulkRegions=(data.regions||[]).filter(x=>typeof x==='string'&&x.trim());
    if(select){select.disabled=false;select.innerHTML='<option value="">Selecciona región</option>'+S.cache.bulkRegions.map(r=>'<option value="'+esc(r)+'">'+esc(r)+'</option>').join('')}
    updateBulkPreview();
   }).catch(err=>flash(err?.message||'No se pudieron consultar las regiones',true))}
 }
 if(e.target?.id==='bulk-region'){
  const family=S.bulkFamily,region=e.target.value;S.bulkRegion=region;S.cache.bulkFamilySample=null;updateBulkPreview();
  if(family&&region){void request('/admin/centralone/catalog?kind=all&family='+encodeURIComponent(family)+'&region='+encodeURIComponent(region)+'&offset=0')
   .then(data=>{if(S.bulkFamily!==family||S.bulkRegion!==region)return;S.cache.bulkFamilySample=(data.products||[]).find(p=>Number(p.resellerPrice)>0)||null;updateBulkPreview();const n=$('bulk-progress');if(n)n.textContent='Región '+region+': '+data.total+' ofertas del proveedor. Confirma antes de importar.'})
   .catch(err=>flash(err?.message||'No se pudieron consultar las ofertas de la región',true))}
 }
 if(e.target?.id==='bulk-game'){S.bulkGame=e.target.value;S.bulkMargin=Number((S.cache.games||[]).find(g=>g.id===S.bulkGame)?.marginPercent||0);$('bulk-margin').value=S.bulkMargin;updateBulkPreview()}
 if(e.target.id==='game-filter'){S.gameFilter=e.target.value;drawGames();filterVisibleRecords(S.search,$('game-filter')?.closest('.surface'))}
 if(e.target.id==='offer-game-filter'){S.offerGame=e.target.value;drawOffers();return}
 if(e.target.id==='offer-filter'){S.offerFilter=e.target.value;drawOffers();filterVisibleRecords(S.offerSearch,$('offer-filter')?.closest('.surface'))}
 if(e.target.id==='co-kind')S.coKind=e.target.value;
 if(e.target.id==='co-selected-product')S.product=e.target.value;
});
async function refreshAdminView(button,includeAlerts=false){
 if(!button||button.disabled)return;
 button.disabled=true;button.classList.add('is-refreshing');button.setAttribute('aria-busy','true');
 try{
  if(includeAlerts&&window.RSWorkAlerts?.poll){try{await window.RSWorkAlerts.poll()}catch{}}
  await load(S.page);
 }catch(err){guarded(err)}
 finally{button.disabled=false;button.classList.remove('is-refreshing');button.removeAttribute('aria-busy');}
}
document.querySelector('.heading-actions')?.addEventListener('click',event=>{
 const button=event.target.closest('#refresh-view');if(button)void refreshAdminView(button);
});
$('refresh-all').addEventListener('click',()=>void refreshAdminView($('refresh-all'),true));
 $('enable-work-alerts')?.addEventListener('click',async()=>flash(await window.RSWorkAlerts?.enable()?'Notificaciones activadas. Acepta el permiso en Android.':'Autoriza los avisos para recibir notificaciones.'));
$('sign-out').addEventListener('click',async()=>{await S.client.auth.signOut();for(const storage of [localStorage,sessionStorage]){storage.removeItem('refills_shop_supabase_session_v1');storage.removeItem('sb-kcgjlnymhmxylrjchcvl-auth-token');}location.replace('/REFILLSHOP/');});
$('modal-root').addEventListener('click',e=>{if(e.target.id==='modal-root')closeModal()});
document.addEventListener('keydown',e=>{if(e.key==='Escape')closeModal()});
window.addEventListener('hashchange',()=>{if(S.user){subnavOpen=false;S.page=pageFromHash();navigate(S.page,true)}});
async function start(){
 S.client=createAdminClient();
 try{
  adminSession=readAdminSession();
  if(!adminSession)return showLogin('');
  await verifyAdmin();showConsole();
 }catch(err){showLogin(err.message)}
}
$('retry-auth').addEventListener('click',()=>void start());
if(WORKER_MODE)window.RefillsAdminUI={S,MENU,GROUPS,esc,money,date,ico,metric,empty,tag,status,request,createAdminClient,checkedAdminUser,navigate,pageFromHash,renderMenu,flash,guarded,drawOrders,drawChat,drawCustomers,drawGames,drawOverview,publicStorefront,start};else start();
})();

document.addEventListener('keydown',event=>{if(event.key==='Escape')document.body.classList.remove('rs-marketing-focus')});
document.addEventListener('keydown',event=>{if(event.target?.id==='chat-admin-reply'&&event.key==='Enter'&&!event.shiftKey&&!event.isComposing){event.preventDefault();document.querySelector('[data-action="send-chat"]')?.click()}});
