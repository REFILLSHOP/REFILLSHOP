/* Worker console rebuilt on the actual ADM GENERAL template and renderers. */
(() => {'use strict';
if(document.body.dataset.adminMode!=='worker')return;
const ui=window.RefillsAdminUI;if(!ui)throw Error('No se cargó la interfaz de administración.');
const {S,esc,money,date,ico,metric,empty,tag}=ui,$=id=>document.getElementById(id);
const SB='https://kcgjlnymhmxylrjchcvl.supabase.co',KEY='sb_publishable_sGK_1a5Tp8gY83KI8wiSZg_LP5uxGdc';
let me,loadVersion=0,transferCursor=null,customerOffset=0,activityOffset=0,supportOffset=0,ticketOffset=0;
const cap=k=>!!me?.active&&(me.isOwner||S.user?.app_metadata?.role==='refills_admin'||me.permissions?.[k]===true);
const method=t=>({mobile:'Saldo móvil',sm:'Saldo móvil',wallet:'MiTransfer',card:'Tarjeta Transfermóvil',cup:'Tarjeta Transfermóvil',mitransfer:'MiTransfer',usdt_wallet:'Saldo Refills',usdt_bep20:'USDT',usdt:'USDT'})[t]||t;
async function fetchStaff(path,{method='GET',body,blob=false}={}){
 const token=(await S.client.auth.getSession()).data.session?.access_token;if(!token)throw Error('Inicia sesión con tu cuenta de Refills Shop.');
 const r=await fetch(SB+'/functions/v1/rs40-staff'+path,{method,headers:{apikey:KEY,Authorization:'Bearer '+token,'Content-Type':'application/json'},body:body===undefined?undefined:JSON.stringify(body),cache:'no-store'});
 if(blob&&r.ok)return r.blob();const x=await r.json().catch(()=>({}));if(!r.ok)throw Error(x.error||'No se pudo completar la gestión.');return x;
}
async function operation(path,body){
 if(!cap('fulfill'))throw Error('El dueño no ha habilitado entregas para esta cuenta.');
 if(!['/admin/fulfill-order','/admin/reconcile-order','/admin/pin/assign','/admin/order-status'].includes(path))throw Error('Función exclusiva del dueño.');
 const token=(await S.client.auth.getSession()).data.session?.access_token;
 const r=await fetch(SB+'/functions/v1/rs10-api'+path,{method:'POST',headers:{apikey:KEY,Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(body),cache:'no-store'}),x=await r.json().catch(()=>({}));if(!r.ok)throw Error(x.error||'No se pudo completar la entrega.');return x;
}
async function request(path,options={}){
 const p=new URL(path,'https://local.invalid'),b=options.body||{};
 if(p.pathname==='/admin/receipt'){
  const o=S.cache.orders?.orders?.find(o=>o.code===p.searchParams.get('code'));if(!o)throw Error('Abre el pedido primero.');return fetchStaff('/staff/orders/'+o.id+'/receipt',{blob:true});
 }
 if(p.pathname==='/admin/dls-request')return fetchStaff('/staff/dls/'+b.id,{method:'POST',body:{...b,confirmDelivered:b.status==='completed'}});
 if(['/admin/fulfill-order','/admin/reconcile-order','/admin/pin/assign','/admin/order-status'].includes(p.pathname))return operation(p.pathname,b);
 if(options.service==='support'){
  if(p.pathname==='/admin/send')return fetchStaff('/staff/support/'+b.id,{method:'POST',body:{body:b.body}});
  if(p.pathname==='/admin/close')return fetchStaff('/staff/support/'+b.id,{method:'POST',body:{close:true}});
 }
 if(options.service==='engagement'&&p.pathname==='/admin/tickets')return fetchStaff('/staff/tickets/'+b.id,{method:'POST',body:{reply:b.reply,status:b.status}});
 throw Error('Esta función está reservada al dueño.');
}
async function verify(){const user=await ui.checkedAdminUser();S.user=user;me=await fetchStaff('/staff/me');if(!me.active&&user.app_metadata?.role!=='refills_admin')throw Error('El dueño debe concederte acceso de trabajador.');return true;}
function configure(){
 const pages=new Set(['overview','orders','movements','chat','tickets','games','customers','payments','devices','activity','tools']);
 ui.MENU.splice(0,ui.MENU.length,...ui.MENU.filter(x=>pages.has(x[0])));
 ui.MENU.push(['devices','Teléfonos','shield','Vinculación, clave de SMS y conexión'],['activity','Actividad','overview','Seguimiento del trabajo de la tienda'],['tools','Herramientas','orders','Notas y respuestas para tu turno']);
 const payment=ui.MENU.find(x=>x[0]==='payments');payment[1]='Mis cobros';payment[3]='Datos de recepción y métodos de esta cuenta';
 ui.GROUPS.splice(0,ui.GROUPS.length,['overview','Resumen','overview',['overview','activity']],['orders','Pedidos','orders',['orders','movements','chat','tickets']],['games','Catálogo','games',['games']],['customers','Personas','customers',['customers']],['payments','Configuración','payments',['payments','devices','tools']]);
 S.chatFilter='all';
}
function renderWorkerFinance(data,store={}){
 const root=$('admin-view');if(!root||!data?.summary)return;
 root.querySelector('#rs-worker-finance')?.remove();
 const s=data.summary,ledger=(data.ledger||[]).slice(0,8);
 const buy=Number(store?.config?.buySmPerUsdt||0),cupRate=Number(store?.config?.cupPerSm||0);
 const n=v=>Math.max(0,Number(v)||0),usdt=v=>n(v).toFixed(2)+' USDT';
 const equiv=v=>buy>0&&cupRate>0?'<small class="rs-worker-equivalent">≈ '+Math.ceil(n(v)*buy).toLocaleString('es-ES')+' SM · '+Math.ceil(n(v)*buy*cupRate).toLocaleString('es-ES')+' CUP</small>':'<small class="rs-worker-equivalent">Tasas no disponibles ahora</small>';
 const assigned=n(s.creditAssignedUsdt??s.capitalAddedUsdt),remaining=n(s.creditRemainingUsdt),sold=n(s.creditSoldUsdt),sales=n(s.salesUsdt),due=n(s.workerEarningsDueUsdt),exhausted=!!s.creditExhausted;
 const status=exhausted?'<div class="rs-worker-explain is-done"><b>Capital de trabajo agotado</b><span>Ya utilizaste todo el capital asignado. Revisa la ganancia disponible abajo.</span></div>':assigned>0?'<div class="rs-worker-explain is-active"><b>Estás trabajando con capital asignado</b><span>El capital se consume al completar recargas. Al terminar el ciclo, se habilitará el retiro o la reinversión.</span></div>':'<div class="rs-worker-explain is-wait"><b>Aún no tienes capital asignado</b><span>El dueño debe asignarte capital para comenzar.</span></div>';
 const value=(label,amount,description)=>'<article class="rs-worker-value"><span>'+label+'</span><strong>'+usdt(amount)+'</strong>'+equiv(amount)+'<small class="rs-worker-value-help">'+description+'</small></article>';
 const payout=exhausted&&due>0?'<section class="rs-worker-profit-box"><div><small>GANANCIA DISPONIBLE PARA TI</small><strong>'+usdt(due)+'</strong>'+equiv(due)+'</div><p>Esta es tu ganancia pendiente de liquidar.</p></section>':'<p class="rs-worker-finance-hint">La ganancia se habilitará cuando se complete el ciclo del capital asignado.</p>';
 const withdraw=exhausted&&due>0?'<div class="rs-worker-money-actions"><form id="rsWorkerWithdrawal" class="rs-worker-withdrawal"><h3>Solicitar retiro</h3><p>Solicita que el dueño te pague una parte o toda tu ganancia disponible.</p><label>Importe en USDT<input name="amount" type="number" min="0.01" max="'+due.toFixed(2)+'" step="0.01" required placeholder="Ej. 2.00"></label><div class="rs-worker-quick-amounts"><button type="button" data-money-fill="25">25 %</button><button type="button" data-money-fill="50">50 %</button><button type="button" data-money-fill="100">Todo</button></div><small>Equivalencia calculada con las tasas actuales.</small><label>Nota<input name="note" maxlength="180" placeholder="Comentario opcional"></label><button class="btn primary">Solicitar retiro</button></form><form id="rsWorkerReinvest" class="rs-worker-withdrawal"><h3>Reinvertir mi ganancia</h3><p>Elige cuánto quieres devolver a tu capital de trabajo. Lo que no inviertas seguirá como ganancia disponible.</p><label>Importe en USDT<input name="amount" type="number" min="0.01" max="'+due.toFixed(2)+'" step="0.01" required placeholder="Ej. 4.00"></label><div class="rs-worker-quick-amounts"><button type="button" data-money-fill="25">25 %</button><button type="button" data-money-fill="50">50 %</button><button type="button" data-money-fill="100">Invertir todo</button></div><small>La cantidad elegida se resta de tu ganancia y se suma a tu capital de trabajo.</small><label>Nota<input name="note" maxlength="180" placeholder="Ej. reinvertir para seguir vendiendo"></label><button class="btn secondary">Confirmar inversión</button></form></div>':'';

 const labels={capital_add:'Capital recibido',capital_remove:'Capital retirado',sale:'Venta completada',supplier_cost:'Costo de la recarga',commission_paid:'Movimiento registrado',worker_payout:'Ganancia recibida',sale_reversal:'Venta anulada',supplier_cost_reversal:'Capital restaurado'};
 const history=ledger.map(x=>'<article class="record"><div><strong>'+esc(labels[x.entry_type]||'Movimiento')+'</strong><small>'+esc(x.note||'')+' · '+date(x.created_at)+'</small></div><b>'+usdt(x.amount_usdt)+'</b></article>').join('')||'<p>Todavía no hay movimientos registrados.</p>';
 const sectionMarkup='<section id="rs-worker-finance" class="surface section rs-worker-finance"><div class="panel-head"><div><h2>Mi capital y mis ganancias</h2><small>Cada cantidad muestra su valor en USDT y el equivalente aproximado en SM y CUP.</small></div></div>'+status+'<div class="rs-worker-values">'+value('Capital que te asignaron',assigned,'Dinero de trabajo entregado por el dueño.')+value('Capital que todavía tienes',remaining,'Lo que queda para realizar recargas.')+value('Capital que ya utilizaste',sold,'Costo del proveedor de las recargas completadas.')+value('Ventas que has realizado',sales,'Valor total de tus ventas registradas.')+'</div>'+payout+withdraw+'<details class="rs-worker-history"><summary><span><b>Ver movimientos</b><small>Entradas, uso de capital y ganancias</small></span><i>⌄</i></summary><div class="list">'+history+'</div></details><p class="rs-worker-rate-note">Tasas globales actuales: 1 USDT = '+(buy>0?buy.toLocaleString('es-ES')+' SM':'—')+' · 1 SM = '+(cupRate>0?cupRate.toLocaleString('es-ES')+' CUP':'—')+'.</p></section>';
 root.insertAdjacentHTML('beforeend',sectionMarkup);
 root.querySelectorAll('[data-money-fill]').forEach(btn=>btn.addEventListener('click',()=>{
  const form=btn.closest('form'),input=form?.elements?.amount;if(!input)return;
  input.value=(due*Number(btn.dataset.moneyFill)/100).toFixed(2);input.dispatchEvent(new Event('input',{bubbles:true}));
 }));

}
function showConsole(){configure();$('auth-shell').hidden=true;$('console').hidden=false;$('whoami').textContent=(me.name||'Trabajador')+' · Equipo';
 window.RSWorkAlerts?.start({userId:S.user.id,scope:'worker',token:async()=>(await S.client.auth.getSession()).data.session?.access_token,onNotify:ui.flash,onChange:ui.renderMenu});ui.navigate(ui.pageFromHash(),true);
}
function pager(prev,next){return '<div class="toolbar"><button class="btn secondary small" data-worker-page="prev" '+(prev?'':'disabled')+'>Anterior</button><button class="btn secondary small" data-worker-page="next" '+(next?'':'disabled')+'>Siguiente</button></div>';}
function sanitize(){
 const view=$('admin-view');view.querySelector('#rs-admin-order-alert-box')?.remove();
 const allowed=new Set(['refresh','toggle-order-row','copy-order-brief','reconcile-order','fulfill','reject-order','assign-pin','receipt','dls-open-google','dls-accept','dls-reject','dls-complete','dls-remind','select-chat','send-chat','close-chat','chat-filter','chat-template','chat-open-order','reply-ticket','history-prev','history-next','history-clear']);
 view.querySelectorAll('[data-action]').forEach(el=>{const a=el.dataset.action;if(!allowed.has(a)||!cap('fulfill')&&['fulfill','reconcile-order','reject-order','assign-pin','dls-accept','dls-reject','dls-complete','dls-remind'].includes(a))el.remove();});
 view.querySelectorAll('input[type="file"]').forEach(e=>e.closest('label')?.remove());
 view.querySelectorAll('[data-order-key^="order:"]').forEach(row=>{
  const o=S.cache.orders?.orders?.find(x=>'order:'+x.id===row.dataset.orderKey);if(!o)return;
  if(!o.automaticDelivery||o.deliverySubmitted||o.status!=='pending')row.querySelector('[data-action="fulfill"]')?.remove();
  if(!o.providerConfirmed)row.querySelector('[data-action="reconcile-order"]')?.remove();
  if(o.paymentStatus==='paid')row.querySelector('[data-action="reject-order"]')?.remove();
  if(o.deliverySubmitted)row.querySelector('[data-action="assign-pin"]')?.remove();
  const actions=row.querySelector('.row-actions');if(actions&&!actions.querySelector('[data-worker-notes]')){actions.insertAdjacentHTML('beforeend','<button class="btn secondary small" data-worker-notes="'+esc(o.id)+'">Notas e incidencias</button>');if(cap('fulfill')&&o.kind==='topup'&&!o.automaticDelivery&&!o.deliverySubmitted&&o.paymentStatus==='paid'&&['pending','processing'].includes(o.status))actions.insertAdjacentHTML('beforeend','<button class="btn primary small" data-worker-complete="'+esc(o.id)+'">Registrar entrega manual</button>');}
 });
 const walk=document.createTreeWalker(view,NodeFilter.SHOW_TEXT);let n;while(n=walk.nextNode())if(/Central One|Centralone/.test(n.nodeValue))n.nodeValue=n.nodeValue.replace(/a Central One/g,'al servicio de recargas').replace(/Central One|Centralone/g,'servicio de recargas');
}
function sms(e){return '<article class="record"><div><h3>'+esc(method(e.method))+' · '+money(e.amount)+' '+(e.method==='mobile'?'SM':'CUP')+'</h3><small>'+date(e.receivedAt)+' · Receptor: '+esc(e.workerName||'Registro antiguo')+'</small><p>'+esc(e.senderPhone||e.reference||'')+' · '+esc(e.receiverAccount||'')+'</p><small>'+esc(e.order?.code||'Sin pedido asociado')+'</small></div>'+tag(e.order?.payment_status==='paid'?'Pago confirmado':'Aviso recibido')+'</article>';}
async function load(page=S.page){const version=++loadVersion,current=()=>version===loadVersion&&S.page===page;
 try{
  me=await fetchStaff('/staff/me');if(!me.active&&S.user.app_metadata?.role!=='refills_admin')throw Error('Tu acceso fue retirado por el dueño.');
  if(page==='orders'){
   const q=new URLSearchParams({q:S.search||'',status:S.orderFilter||'all',offset:String(S.historyOffset||0),limit:'20',from:S.historyFrom||'',to:S.historyTo||'',game:S.historyGame||'',method:S.historyMethod||''});
   const x=await fetchStaff('/staff/console/orders?'+q);if(!current())return;S.cache.orders=x;S.cache.orderPaymentMatches=[];ui.drawOrders();sanitize();
  }else if(page==='overview'){
   const [summary,orders,finance,store]=await Promise.all([fetchStaff('/staff/summary'),cap('orders')?fetchStaff('/staff/console/orders?limit=5'):Promise.resolve({orders:[]}),fetchStaff('/staff/finance').catch(()=>null),fetch(SB+'/functions/v1/rs10-api/storefront',{headers:{apikey:KEY,Accept:'application/json'},cache:'no-store'}).then(r=>r.ok?r.json():{}).catch(()=>({}))]);if(!current())return;S.cache.orders=orders;ui.drawOverview();renderWorkerFinance(finance,store);
   $('rs-provider-balance-box')?.remove();$('rs-admin-order-alert-box')?.remove();$('team-work-notes')?.closest('section')?.remove();
   const lanes=document.querySelectorAll('.work-lane b');[summary.awaitingPayment,summary.paidAwaiting,summary.processing].forEach((x,i)=>{if(lanes[i])lanes[i].textContent=Number(x||0)});
   const figures=document.querySelector('.owner-columns>section:nth-child(2)');if(figures)figures.innerHTML='<h2>La tienda en cifras</h2>'+[['Pedidos · 30 días',summary.total],['Clientes · 30 días',summary.customers],['Completados',summary.completed]].map(([l,v])=>'<div class="owner-revenue"><span>'+l+'</span><strong>'+Number(v||0)+'</strong></div>').join('')+'<button class="btn secondary full" data-page="activity">Consultar actividad</button>';
   const equipment=[...document.querySelectorAll('.surface')].find(e=>e.querySelector('h2')?.textContent==='Equipo y dispositivos');if(equipment)equipment.innerHTML='<div class="panel-head"><h2>Equipo y dispositivos</h2><button class="btn secondary small" data-page="devices">Mis teléfonos</button></div><p>'+Number((me.devices||[]).filter(d=>d.online).length)+' teléfonos conectados · '+Number((me.paymentMethods||[]).filter(m=>m.active).length)+' métodos habilitados</p>';
   const cat=document.querySelector('.owner-shortcut[data-page="games"] strong');if(cat)cat.textContent='Consultar catálogo';const pay=document.querySelector('.owner-shortcut[data-page="payments"]');if(pay)pay.querySelector('small').textContent='Mis datos y métodos de cobro';sanitize();
  }else if(page==='chat'){
   const x=await fetchStaff('/staff/support?offset='+supportOffset),conversation=S.chatSelected?await fetchStaff('/staff/support/'+S.chatSelected):null;if(!current())return;S.supportUnread=(x.threads||[]).reduce((n,t)=>n+Number(t.unread||0),0);S.cache.chat={threads:x.threads||[],conversation:conversation?{...conversation,messages:conversation.messages.map(m=>({...m,media_url:m.mediaUrl}))}:null,templates:[]};S.supportNext=x.nextOffset;ui.drawChat();$('admin-view').querySelector('.rs-chat-admin>section')?.insertAdjacentHTML('beforeend',pager(supportOffset>0,x.nextOffset!==null));sanitize();
  }else if(page==='tickets'){
   const x=await fetchStaff('/staff/tickets?offset='+ticketOffset);if(!current())return;S.cache.tickets=x;S.ticketNext=x.nextOffset;ui.drawTickets();$('admin-view').insertAdjacentHTML('beforeend',pager(ticketOffset>0,x.nextOffset!==null));sanitize();
  }else if(page==='customers'){
   if(S.lastCustomerSearch!==S.search){customerOffset=0;S.lastCustomerSearch=S.search}const x=await fetchStaff('/staff/customers?offset='+customerOffset+'&search='+encodeURIComponent(S.search||''));if(!current())return;
   S.cache.customers=x.customers;ui.drawCustomers();sanitize();const title=$('admin-view').querySelector('h2');if(title)title.textContent='Cuentas registradas · '+Number(x.total);$('admin-view').insertAdjacentHTML('beforeend',pager(customerOffset>0,x.nextOffset!==null));S.customerNext=x.nextOffset;
  }else if(page==='movements'){
   const x=await fetchStaff('/staff/transfers?limit=25'+(transferCursor?'&cursor='+encodeURIComponent(transferCursor):''));if(!current())return;S.transferNext=x.nextCursor;$('admin-view').innerHTML='<section class="surface section"><div class="panel-head"><h2>Transferencias y SMS</h2>'+ico('payments')+'</div><div class="list">'+(x.events.map(sms).join('')||empty('Sin avisos','Los nuevos SMS aparecerán aquí.'))+'</div>'+pager(!!transferCursor,!!x.nextCursor)+'</section>';
  }else if(page==='payments'){if(!current())return;drawPayments();
  }else if(page==='devices'){if(!current())return;drawDevices();
  }else if(page==='activity'){
   const x=await fetchStaff('/staff/activity?offset='+activityOffset);if(!current())return;S.activityNext=x.nextOffset;$('admin-view').innerHTML='<section class="surface section"><h2>Actividad reciente</h2><div class="list">'+(x.events.map(e=>'<article class="record"><div><h3>'+esc(e.title)+'</h3><small>'+date(e.createdAt)+' · '+esc(e.orderCode||'')+'</small></div></article>').join('')||empty('Sin actividad','Las nuevas gestiones aparecerán aquí.'))+'</div>'+pager(activityOffset>0,x.nextOffset!==null)+'</section>';
  }else if(page==='games'){
   const x=await ui.publicStorefront();if(!current())return;S.cache.games=(x.games||[]).map(g=>({...g,imageUrl:g.imageUrl||g.image||g.image_url,active:true}));ui.drawGames();const split=$('admin-view').querySelector('.split');split?.firstElementChild?.remove();split?.classList.remove('split');$('admin-view').querySelectorAll('[data-page="offers"]').forEach(b=>{const g=S.cache.games.find(g=>g.id===b.dataset.game),link=document.createElement('a');link.className=b.className;link.textContent='Ofertas';link.href='/REFILLSHOP/#producto/'+encodeURIComponent(g?.slug||g?.id||'');link.target='_blank';link.rel='noopener';b.replaceWith(link)});sanitize();
  }else if(page==='tools'){if(!current())return;drawTools();}
  ui.renderMenu();
 }catch(e){if(current())$('admin-view').innerHTML='<section class="surface section"><h2>No se pudo cargar este apartado</h2><p>'+esc(e.message)+'</p><button class="btn secondary" data-action="refresh">Reintentar</button></section>';}
}
function drawPayments(){
 const methods=me.paymentMethods||[];
 $('admin-view').innerHTML='<section class="surface section"><div class="panel-head"><h2>Datos de cobro</h2>'+ico('payments')+'</div><p>Confirma tus datos antes de habilitar un método. Solo recibirás nuevas asignaciones con un teléfono conectado.</p>'+['mobile','wallet','card'].map(type=>{const m=methods.find(x=>x.payment_method===type)||{},card=type==='card';return '<section class="surface section spacer"><h3>'+esc(method(type))+'</h3><form data-worker-method="'+type+'" class="form-grid"><label>Titular<input name="receiverName" required maxlength="100" value="'+esc(m.receiver_name||'')+'"></label><label>'+(card?'Tarjeta':'Número receptor')+'<input name="'+(card?'receiverAccount':'receiverPhone')+'" required inputmode="numeric" value="'+esc((card?m.receiver_account:m.receiver_phone)||'')+'"></label>'+(card?'<label>Número de confirmación<input name="confirmationPhone" required inputmode="numeric" value="'+esc(m.confirmation_phone||'')+'"></label>':'')+'<label class="check wide"><input name="active" type="checkbox" '+(m.active?'checked':'')+'>Habilitar nuevos cobros</label><label class="check wide"><input type="checkbox" required>He confirmado los datos del titular.</label><div class="form-actions wide"><button class="btn primary">Guardar datos</button></div></form></section>'}).join('')+'<div class="form-actions"><button class="btn secondary" data-worker-pause>Pausar mis nuevos cobros</button><a class="btn primary" href="/REFILLSHOP/admin/roles.html?screen=pay">Activar Refills Pay</a></div></section>';
}
function drawDevices(){$('admin-view').innerHTML='<section class="surface section"><div class="panel-head"><h2>Mis teléfonos</h2>'+ico('shield')+'</div><p>Activa Refills Pay en cada dispositivo y acepta el permiso de SMS de Android.</p><a class="btn primary" href="/REFILLSHOP/admin/roles.html?screen=pay">Abrir Refills Pay</a><div class="form-actions"><button class="btn secondary" data-worker-key>Generar clave de vinculación</button></div><div id="worker-key"></div><div class="list">'+((me.devices||[]).map(d=>'<article class="record"><div><h3>'+esc(d.label)+'</h3><small>'+date(d.last_seen_at)+'</small></div><div class="row-actions">'+tag(d.online?'Conectado':d.active?'Sin señal reciente':'Desvinculado',d.online?'good':'warn')+(d.active?'<button class="btn secondary small" data-worker-revoke="'+esc(d.id)+'">Desvincular</button>':'')+'</div></article>').join('')||empty('Sin teléfonos','Vincula tu dispositivo desde Refills Pay.'))+'</div></section>';}
function drawTools(){let x={};try{x=JSON.parse(localStorage.getItem('rs_worker_tools_v1:'+S.user.id)||'{}')}catch{}$('admin-view').innerHTML='<section class="surface section"><h2>Herramientas de mi turno</h2><p>Estas notas personales se guardan en este dispositivo. Usa las notas del pedido para comunicar incidencias al dueño.</p><form id="worker-tools" class="form-grid"><label class="wide">Bloc personal<textarea name="note" rows="5" maxlength="3000">'+esc(x.note||'')+'</textarea></label><label class="wide">Respuesta rápida personal<textarea name="reply" rows="4" maxlength="1200">'+esc(x.reply||'')+'</textarea></label><div class="form-actions wide"><button class="btn primary">Guardar</button></div></form></section>';}
async function notes(id){const x=await fetchStaff('/staff/orders/'+id+'/notes');const list=x.notes||[];document.getElementById('worker-notes')?.remove();$('admin-view').insertAdjacentHTML('beforeend','<section id="worker-notes" class="surface section spacer"><h2>Notas e incidencias del pedido</h2><div class="list">'+list.map(n=>'<article class="record"><div><h3>'+esc(n.author||'Equipo')+'</h3><small>'+date(n.createdAt||n.created_at)+'</small><p>'+esc(n.body)+'</p></div></article>').join('')+'</div><form data-worker-note="'+esc(id)+'" class="form-grid"><label>Tipo<select name="kind"><option value="note">Seguimiento</option><option value="attention">Requiere atención del dueño</option></select></label><label class="wide">Nota<textarea name="body" required maxlength="800" rows="4"></textarea></label><button class="btn primary">Guardar nota</button></form></section>');$('worker-notes').scrollIntoView({behavior:'smooth'});}
document.addEventListener('click',async e=>{
 const el=e.target.closest('[data-worker-page],[data-worker-key],[data-worker-revoke],[data-worker-pause],[data-worker-notes],[data-worker-complete]');if(!el)return;e.preventDefault();e.stopImmediatePropagation();el.disabled=true;
 try{
  if(el.hasAttribute('data-worker-key')){const x=await fetchStaff('/staff/device/code',{method:'POST',body:{}});$('worker-key').innerHTML='<p>Clave temporal · vence '+date(x.expiresAt)+'</p><code class="code-hint">'+esc(x.code)+'</code>';}
  else if(el.dataset.workerRevoke){if(!await RSDialog.confirm('¿Desvincular este teléfono? Dejará de registrar SMS.'))return;await fetchStaff('/staff/device/revoke',{method:'POST',body:{deviceId:el.dataset.workerRevoke}});await load();}
  else if(el.hasAttribute('data-worker-pause')){if(!await RSDialog.confirm('¿Pausar tus nuevos cobros? Los pedidos existentes conservan sus datos.'))return;await fetchStaff('/staff/pause-payments',{method:'POST',body:{}});await load();}
  else if(el.dataset.workerNotes)await notes(el.dataset.workerNotes);
  else if(el.dataset.workerComplete){const o=S.cache.orders.orders.find(o=>o.id===el.dataset.workerComplete);if(!await RSDialog.confirm('¿Confirmas que ya realizaste la entrega manual y el cliente recibió su recarga?'))return;await operation('/admin/order-status',{code:o.code,status:'completed',manualCompleted:true,note:'Entrega manual registrada por el trabajador.'});await load();ui.flash('Entrega registrada.');}
  else {const next=el.dataset.workerPage==='next';if(S.page==='customers')customerOffset=next?S.customerNext:Math.max(0,customerOffset-25);if(S.page==='activity')activityOffset=next?S.activityNext:Math.max(0,activityOffset-25);if(S.page==='movements')transferCursor=next?S.transferNext:null;if(S.page==='chat')supportOffset=next?S.supportNext:Math.max(0,supportOffset-25);if(S.page==='tickets')ticketOffset=next?S.ticketNext:Math.max(0,ticketOffset-25);await load();}
 }catch(err){ui.guarded(err)}finally{el.disabled=false}
},true);
document.addEventListener('submit',async e=>{const f=e.target;if(f.id!=='rsWorkerReinvest')return;e.preventDefault();e.stopImmediatePropagation();const b=f.querySelector('button');b.disabled=true;try{await fetchStaff('/staff/finance/reinvest',{method:'POST',body:{amount:Number(f.elements.amount.value),note:f.elements.note.value.trim()}});ui.flash('Ganancia reinvertida y añadida a tu capital de trabajo.');await load('overview');}catch(err){ui.guarded(err)}finally{b.disabled=false}},true);
document.addEventListener('submit',async e=>{const f=e.target;if(f.id!=='rsWorkerWithdrawal')return;e.preventDefault();e.stopImmediatePropagation();const b=f.querySelector('button');b.disabled=true;try{await fetchStaff('/staff/finance/withdrawal',{method:'POST',body:{amount:Number(f.elements.amount.value),note:f.elements.note.value.trim()}});ui.flash('Solicitud de retiro enviada al dueño.');await load('overview');}catch(err){ui.guarded(err)}finally{b.disabled=false}},true);
document.addEventListener('submit',async e=>{const f=e.target;if(!f.matches('[data-worker-method],[data-worker-note],#worker-tools'))return;e.preventDefault();e.stopImmediatePropagation();const b=f.querySelector('button');b.disabled=true;try{const data=Object.fromEntries(new FormData(f));if(f.dataset.workerMethod){await fetchStaff('/staff/payment-methods',{method:'POST',body:{...data,method:f.dataset.workerMethod,active:f.elements.active.checked}});await load();}else if(f.dataset.workerNote){await fetchStaff('/staff/orders/'+f.dataset.workerNote+'/notes',{method:'POST',body:data});await notes(f.dataset.workerNote);}else localStorage.setItem('rs_worker_tools_v1:'+S.user.id,JSON.stringify(data));ui.flash('Guardado.');}catch(err){ui.guarded(err)}finally{b.disabled=false}},true);
setInterval(()=>{if(S.user&&document.visibilityState==='visible'&&!S.busy&&!document.activeElement?.closest('form')&&!document.querySelector('.rs-hor-expanded:not([hidden]),#worker-notes')&&['overview','orders','movements','activity'].includes(S.page))void load();},25000);
window.RefillsWorker={request,verify,showConsole,load,sanitize};ui.start();
})();
