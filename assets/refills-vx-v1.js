/* ============================================================
   REFILLS SHOP · VX FEATURE LAYER
   Recarga sin fricción · diseño vivo · admin desde la APK
   ============================================================ */
(()=>{'use strict';
const R=window.RSX;
if(!R){console.warn('[VX] RSX no disponible');return;}
const s=R.s,ITEMS=R.ITEMS,itemBy=R.itemBy,photo=R.photo,esc=R.esc,I=R.I,toast=R.toast,
      render=R.render,navigate=R.navigate,openRegionGame=R.openRegionGame,
      offerGroup=R.offerGroup,gameFamilyName=R.gameFamilyName,gameRegionOptions=R.gameRegionOptions,
      displayPrice=R.displayPrice,paymentName=R.paymentName,
      clientOrderStatus=R.clientOrderStatus,queuePlayerVerification=R.queuePlayerVerification,
      savedPlayerAccounts=R.savedPlayerAccounts;

/* ---------- utilidades ---------- */
const ls=(k,v)=>{try{if(v===undefined)return JSON.parse(localStorage.getItem('refills_vx_'+k)||'null');localStorage.setItem('refills_vx_'+k,JSON.stringify(v));return v}catch{return v}};
const haptic=p=>{try{if(navigator.vibrate)navigator.vibrate(p||12)}catch{}};
const reduceMotion=()=>{try{return matchMedia('(prefers-reduced-motion: reduce)').matches}catch{return false}};
const escAttr=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

function vxToast(msg,kind){
  toast(msg);
  if(kind==='ok')haptic([12,40,12]);
  else if(kind==='warn')haptic([30,60,30]);
  else haptic(12);
}
async function vxCopy(text,label){
  const t=String(text??'').trim();
  if(!t){vxToast('No hay datos para copiar.');return false;}
  let ok=false;
  try{await navigator.clipboard.writeText(t);ok=true}
  catch{
    const ta=document.createElement('textarea');ta.value=t;ta.style.cssText='position:fixed;left:-9999px;top:0';
    document.body.appendChild(ta);ta.select();ta.setSelectionRange(0,t.length);
    try{ok=document.execCommand('copy')}catch{}ta.remove();
  }
  vxToast(ok?((label||'Dato')+' copiado'):'Mantén pulsado el dato para copiarlo.',ok?'ok':'warn');
  return ok;
}

/* ---------- fondo con textura ---------- */
function mountAmbient(){
  if(document.getElementById('vx-ambient'))return;
  const el=document.createElement('div');
  el.id='vx-ambient';el.setAttribute('aria-hidden','true');
  el.innerHTML='<div class="vx-layer vx-aurora"></div><div class="vx-layer vx-aurora b"></div>'
    +'<div class="vx-layer vx-aurora c"></div><div class="vx-layer vx-grid"></div>'
    +'<div class="vx-layer vx-traces"></div><div class="vx-layer vx-grain"></div>'
    +'<div class="vx-layer vx-scan"></div><div class="vx-layer vx-vignette"></div>';
  document.body.insertBefore(el,document.body.firstChild);
}

/* ---------- badge de la app / APK ---------- */
const vxNative={
  bridge(){return window.RefillsAndroid||null},
  has(){return !!this.bridge()},
  call(name,...args){try{const b=this.bridge();if(b&&typeof b[name]==='function'){b[name](...args);return true}}catch{}return false},
  badge(n){
    this.call('setBadge',Number(n)||0);
    try{if(navigator.setAppBadge)navigator.setAppBadge(Number(n)||0)}catch{}
    const b=this.bridge();
    try{if(b&&b.setBadge)b.setBadge(Number(n)||0)}catch{}
  },
  vibrate(ms){this.call('vibrate',Number(ms)||15);try{navigator.vibrate(Number(ms)||15)}catch{}},
  route(r){this.call('openRoute',String(r||''))}
};

/* ---------- historial local para "repetir" ---------- */
function history_(){const v=ls('history',[]);return Array.isArray(v)?v:[]}
function pushHistory(entry){
  const list=history_().filter(x=>!(x.gameId===entry.gameId&&x.offerId===entry.offerId));
  list.unshift({...entry,ts:Date.now()});
  ls('history',list.slice(0,12));
}
function lastPurchase(){const l=history_();return l[0]||null}

/* ============================================================
   ASISTENTE DE RECARGA RÁPIDA
   ============================================================ */
const qk={
  open:false,step:0,gameId:'',region:'',offerIndex:-1,player:'',query:'',
  tab:'recargas',loading:false,error:'',field:'',busy:false,
  el:null,body:null,foot:null,head:null
};
const OFFER_TABS=[['recargas','Recargas'],['pases','Pases'],['membresias','Membresías'],['pin','PIN'],['coleccionables','Coleccionables']];
const REGION_NAMES={BR:'Brasil',LATAM:'Latinoamérica',TW:'Taiwán',EU:'Europa',CIS:'Comunidad de Estados Independientes',ID:'Indonesia',USA:'Estados Unidos',NA:'Norteamérica',GLOBAL:'Global'};
const regionName=value=>REGION_NAMES[String(value||'').toUpperCase()]||String(value||'Global');

function qkGame(){return itemBy(qk.gameId)||null}
function qkOffers(){
  const g=qkGame();if(!g)return [];
  return (g.offers||[]).map((o,i)=>({o,i})).filter(x=>{
    if(qk.region&&String(x.o.region||'Global')!==qk.region)return false;
    return offerGroup(x.o)===qk.tab;
  });
}
function qkFamilies(){
  const seen=new Set(),out=[];
  for(const g of ITEMS){
    if(!g||g.category==='gift')continue;
    const key=(g.category||'')+':'+gameFamilyName(g).toLowerCase();
    if(seen.has(key))continue;seen.add(key);
    out.push(g);
  }
  return out;
}
function vxNorm(t){
  return String(t||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
}
/* búsqueda tolerante: ignora acentos, espacios y una diferencia de carácter */
function vxFuzzy(hay,needle){
  const h=vxNorm(hay),n=vxNorm(needle);
  if(!n)return true;
  if(h.includes(n))return true;
  const words=n.split(/\s+/).filter(Boolean);
  if(words.length>1&&words.every(w=>h.includes(w)))return true;
  if(h.length>3&&n.length>2){
    let i=0,j=0,miss=0;
    while(i<h.length&&j<n.length){
      if(h[i]===n[j]){i++;j++}else{miss++;j++;if(miss>2)break}
    }
    if(j>=Math.max(2,n.length-2))return true;
  }
  return false;
}
function qkFilteredGames(){
  const list=qkFamilies();
  if(!qk.query)return list;
  return list.filter(g=>vxFuzzy(g.name,qk.query)||vxFuzzy(g.desc||'',qk.query));
}

function qkSheet(){
  if(!qk.el){
    const root=document.createElement('div');
    root.id='vx-quick-layer';
    root.innerHTML='<div class="vx-qk-backdrop" data-vx-close="1"></div>'
      +'<section class="vx-qk-sheet" role="dialog" aria-modal="true" aria-label="Recarga rápida">'
      +'<div class="vx-qk-grab"></div>'
      +'<header class="vx-qk-head"><div class="vx-qk-title"><small>RECARGA RÁPIDA</small><h2 id="vx-qk-title">Elige tu juego</h2></div>'
      +'<button type="button" class="vx-qk-x" data-vx-close="1" aria-label="Cerrar">&times;</button></header>'
      +'<div class="vx-qk-steps" id="vx-qk-steps"></div>'
      +'<div class="vx-qk-body" id="vx-qk-body"></div>'
      +'<footer class="vx-qk-foot" id="vx-qk-foot"></footer>'
      +'</section>';
    document.body.appendChild(root);
    qk.el=root;
    qk.body=root.querySelector('#vx-qk-body');
    qk.foot=root.querySelector('#vx-qk-foot');
    qk.head=root.querySelector('#vx-qk-head');
    root.addEventListener('click',e=>{
      const c=e.target.closest('[data-vx-close]');
      if(c){qkClose();return}
    });
    qk.body.addEventListener('input',e=>{
      const t=e.target.closest('[data-vx-field]');
      if(!t)return;
      const f=t.dataset.vxField;
      if(f==='query'){qk.query=t.value;const cursor=t.selectionStart;renderQuickBody();const search=qk.body.querySelector('[data-vx-field="query"]');search?.focus();search?.setSelectionRange(cursor,cursor);}
      if(f==='player'){qk.player=t.value;updateQuickFoot();}
    });
    qk.body.addEventListener('click',e=>{
      const b=e.target.closest('[data-vx-act]');
      if(!b)return;
      const act=b.dataset.vxAct;
      if(act==='game'){
        const id=b.dataset.id;
        const g=itemBy(id);if(!g)return;
        haptic(10);
        qk.gameId=id;qk.region='';qk.offerIndex=-1;
        const regions=gameRegionOptions(g);
        qk.region=(regions[0]&&regions[0].region)||'';
        if(regions.length>1){qk.step=1;renderQuick();return}
        qk.step=2;qk.tab='recargas';if(!qkOffers().length)qk.tab=OFFER_TABS.find(([id])=>(g.offers||[]).some(o=>offerGroup(o)===id))?.[0]||'recargas';renderQuick();return;
      }
      if(act==='region'){qk.gameId=b.dataset.id||qk.gameId;qk.region=b.dataset.region;qk.tab='recargas';const selected=qkGame();if(!qkOffers().length)qk.tab=OFFER_TABS.find(([id])=>(selected?.offers||[]).some(o=>offerGroup(o)===id))?.[0]||'recargas';qk.step=2;renderQuick();return}
      if(act==='tab'){qk.tab=b.dataset.value;renderQuickBody();return}
      if(act==='offer'){qk.offerIndex=Number(b.dataset.index);haptic(10);qk.step=3;renderQuick();return}
      if(act==='paste'){
        vxPasteText(v=>{qk.player=v;renderQuickBody();});
        return;
      }
      if(act==='saved'){qk.player=b.dataset.player||'';renderQuickBody();return}
      if(act==='back'){qk.step=Math.max(0,qk.step-1);renderQuick();return}
      if(act==='next'){qkNext();return}
      if(act==='finish'){qkFinish();return}
    });
    qk.foot.addEventListener('click',e=>{
      const b=e.target.closest('[data-vx-act]');
      if(!b)return;
      const act=b.dataset.vxAct;
      if(act==='back'){qk.step=Math.max(0,qk.step-1);renderQuick();return}
      if(act==='next'){qkNext();return}
      if(act==='finish'){qkFinish();return}
    });
  }
  return qk.el;
}
async function vxPasteText(cb){
  try{
    if(navigator.clipboard&&navigator.clipboard.readText){
      const t=await navigator.clipboard.readText();
      if(t){cb(t.trim());vxToast('ID pegado.','ok');return}
    }
  }catch{}
  vxToast('Abre el portapapeles y pulsa Pegar de nuevo.');
}
function qkOpen(){
  qkSheet();
  qk.open=true;qk.step=0;qk.gameId='';qk.region='';qk.offerIndex=-1;qk.player='';qk.query='';qk.error='';
  document.body.classList.add('vx-locked');
  qk.el.classList.add('is-open');
  renderQuick();
  haptic(8);
}
function qkClose(){
  qk.open=false;
  if(qk.el)qk.el.classList.remove('is-open');
  document.body.classList.remove('vx-locked');
}
function qkSteps(){
  const names=['Juego','Región','Recarga','Tu ID','Resumen'];
  const labels=['Juego','Zona','Recarga','Tu ID','Resumen'];
  return '<div class="vx-qk-steps-row">'+labels.map((n,i)=>{
    const cls=i<qk.step?'done':i===qk.step?'now':'';
    return '<span class="'+cls+'"><i>'+(i<qk.step?'✓':i+1)+'</i>'+n+'</span>';
  }).join('<b></b>')+'</div>';
}
function renderQuick(){
  if(!qk.el)return;
  qk.el.querySelector('#vx-qk-steps').innerHTML=qkSteps();
  const titles=['Elige tu juego','Elige la zona','Elige tu recarga','¿A quién recargamos?','Todo listo'];
  qk.el.querySelector('#vx-qk-title').textContent=titles[qk.step]||'Recarga rápida';
  renderQuickBody();
  updateQuickFoot();
}
function renderQuickBody(){
  if(!qk.body)return;
  if(qk.step===0)qk.body.innerHTML=qkGamesView();
  else if(qk.step===1)qk.body.innerHTML=qkRegionsView();
  else if(qk.step===2)qk.body.innerHTML=qkOffersView();
  else if(qk.step===3)qk.body.innerHTML=qkPlayerView();
  else qk.body.innerHTML=qkSummaryView();
  qk.body.scrollTop=0;
}
function qkGamesView(){
  const recent=[];
  history_().forEach(h=>{const g=itemBy(h.gameId);if(g&&!recent.some(r=>r.id===g.id))recent.push(g)});
  const list=qkFilteredGames();
  const recentHtml=recent.length&&!qk.query?'<div class="vx-qk-recent"><small>CONTINÚA DONDE LO DEJASTE</small><div class="vx-qk-chips">'
    +recent.map(g=>'<button type="button" class="vx-chip" data-vx-act="game" data-id="'+escAttr(g.id)+'">'+esc(gameFamilyName(g))+'</button>').join('')+'</div></div>':'';
  return '<label class="vx-qk-search">'+I('search')
    +'<input type="search" inputmode="search" autocomplete="off" placeholder="Busca tu juego…" value="'+escAttr(qk.query)+'" data-vx-field="query" aria-label="Buscar juego"></label>'
    +recentHtml
    +'<div class="vx-qk-list">'+(
      list.length?list.map(g=>{
        const fam=gameFamilyName(g);
        const reg=gameRegionOptions(g);
        const least=[...(g.offers||[])].sort((a,b)=>Number(a.cup||Infinity)-Number(b.cup||Infinity))[0];
        const priceTxt=least?'Desde '+displayPrice(least):'';
        return '<button type="button" class="vx-qk-item" data-vx-act="game" data-id="'+escAttr(g.id)+'">'
          +'<span class="vx-qk-thumb"><img src="'+escAttr(photo(g))+'" alt="" loading="lazy" decoding="async"></span>'
          +'<span class="vx-qk-copy"><strong>'+esc(fam)+'</strong>'
          +'<small>'+esc(reg.length>1?reg.length+' zonas disponibles':(g.category==='movil'?'Móvil e internet':'Recarga digital'))+'</small></span>'
          +'<span class="vx-qk-price">'+esc(priceTxt)+'</span>'+I('arrow','tiny')+'</button>';
      }).join('')
      :'<div class="vx-qk-empty"><h3>Sin coincidencias</h3><p>Prueba con otro nombre. También puedes buscar desde la pantalla de recargas.</p></div>')
    +'</div>';
}
function qkRegionsView(){
  const g=qkGame();const regs=gameRegionOptions(g);
  return '<p class="vx-qk-lead">Selecciona la zona que aparece en la oferta del juego.</p>'
    +'<div class="vx-qk-regions">'+regs.map(r=>'<button type="button" class="vx-qk-region '+(r.region===qk.region?'active':'')+'" data-vx-act="region" data-id="'+escAttr(r.id)+'" data-region="'+escAttr(r.region)+'">'
      +'<strong>'+esc(regionName(r.region))+'</strong><small>'+esc(r.name)+' · '+r.offerCount+' '+(r.offerCount===1?'recarga':'recargas')+'</small></button>').join('')+'</div>';
}
function qkOffersView(){
  const g=qkGame();
  const all=(g.offers||[]).map((o,i)=>({o,i})).filter(x=>!qk.region||String(x.o.region||'Global')===qk.region);
  const tabs=OFFER_TABS.map(([id,t])=>{
    const n=all.filter(x=>offerGroup(x.o)===id).length;
    return '<button type="button" class="vx-qk-tab '+(qk.tab===id?'active':'')+'" data-vx-act="tab" data-value="'+id+'">'+t+'<span>'+n+'</span></button>';
  }).join('');
  const list=qkOffers().sort((a,b)=>Number(a.o.cup||Infinity)-Number(b.o.cup||Infinity));
  return '<div class="vx-qk-tabs">'+tabs+'</div><div class="vx-qk-offers">'+(
    list.length?list.map(({o,i})=>{
      const amount=displayPrice(o);
      return '<button type="button" class="vx-qk-offer" data-vx-act="offer" data-index="'+i+'">'
        +'<span class="vx-qk-offer-icon">'+I('diamond')+'</span>'
        +'<span class="vx-qk-offer-copy"><strong>'+esc(o.title||'Recarga')+'</strong>'
        +'<small>'+esc(o.bonus||o.region||'Recarga digital')+'</small></span>'
        +'<span class="vx-qk-offer-price">'+esc(amount)+'</span></button>';
    }).join('')
    :'<div class="vx-qk-empty"><h3>No hay recargas aquí</h3><p>Cambia de categoría o de zona.</p></div>')
    +'</div>';
}
function qkPlayerView(){
  const g=qkGame();
  const offers=qkOffers();
  const o=offers.find(x=>x.i===qk.offerIndex)?.o||offers[0]?.o;
  const needsId=g&&g.category==='juegos'&&o&&o.kind!=='pin';
  if(!needsId){
    return '<div class="vx-qk-note"><strong>Este producto no necesita ID de jugador.</strong><p>Continuamos directamente al resumen del pedido.</p></div>';
  }
  const saved=savedPlayerAccounts?safeSaved(g):[];
  return '<p class="vx-qk-lead">Escribe el ID de jugador tal como aparece en tu perfil dentro del juego.</p>'
    +(saved.length?'<div class="vx-qk-recent"><small>TUS IDS GUARDADOS</small><div class="vx-qk-chips">'
      +saved.map(p=>'<button type="button" class="vx-chip '+(qk.player===p.player?'active':'')+'" data-vx-act="saved" data-player="'+escAttr(p.player)+'">'+esc(p.player)+(p.name?' · '+esc(p.name):'')+'</button>').join('')
      +'</div></div>':'')
    +'<div class="vx-qk-input"><input class="field" id="vx-qk-player" type="text" inputmode="numeric" autocomplete="off" maxlength="80" placeholder="ID del jugador" value="'+escAttr(qk.player)+'" data-vx-field="player" aria-label="ID del jugador">'
    +'<button type="button" class="btn secondary" data-vx-act="paste">Pegar</button></div>'
    +'<div class="vx-qk-tips"><span><b>1</b> Abre el juego y entra en tu perfil</span><span><b>2</b> Copia el número de ID o UID</span><span><b>3</b> Pégalo aquí</span></div>';
}
function safeSaved(g){
  try{const v=savedPlayerAccounts();return Array.isArray(v)?v.filter(row=>row.gameId===g.id&&row.region===String(qk.region||'Global')):[]}catch{return[]}
}
function qkSummaryView(){
  const g=qkGame();
  const offers=qkOffers();
  const chosen=offers.find(x=>x.i===qk.offerIndex)||offers[0];
  const o=chosen?.o;
  const amount=o?displayPrice(o):'—';
  const needsId=g&&g.category==='juegos'&&o&&o.kind!=='pin';
  const method='Se elige al continuar';
  return '<div class="vx-qk-summary">'
    +'<div class="vx-qk-sumrow"><span>Juego</span><strong>'+esc(g?gameFamilyName(g):'—')+'</strong></div>'
    +(qk.region?'<div class="vx-qk-sumrow"><span>Zona</span><strong>'+esc(qk.region)+'</strong></div>':'')
    +(o?'<div class="vx-qk-sumrow"><span>Recarga</span><strong>'+esc(o.title||'Recarga')+'</strong></div>':'')
    +(needsId?'<div class="vx-qk-sumrow"><span>ID</span><strong>'+esc(qk.player||'Sin indicar')+'</strong></div>':'')
    +'<div class="vx-qk-sumrow"><span>Pago</span><strong>'+esc(method)+'</strong></div>'
    +'<div class="vx-qk-sumrow vx-qk-total"><span>Precio orientativo</span><strong>'+esc(amount)+'</strong></div>'
    +'</div>'
    +'<div class="vx-qk-note vx-qk-ok"><strong>Antes de pagar</strong><p>Revisa la cuenta del juego. Después elegirás un método y verás el importe exacto.</p></div>';
}
function qkNext(){
  if(qk.step===0){
    if(!qk.gameId){vxToast('Elige un juego.');return}
    qk.step=1;
  }else if(qk.step===1){
    qk.step=2;
  }else if(qk.step===2){
    const offers=qkOffers();
    if(!offers.length){vxToast('No hay recargas en esta categoría.','warn');return}
    if(qk.offerIndex<0||!offers.some(x=>x.i===qk.offerIndex))qk.offerIndex=offers[0].i;
    qk.step=3;
  }else if(qk.step===3){
    const g=qkGame(),offers=qkOffers();
    const o=offers.find(x=>x.i===qk.offerIndex)?.o;
    const needsId=g&&g.category==='juegos'&&o&&o.kind!=='pin';
    if(needsId&&String(qk.player||'').trim().length<3){vxToast('Escribe tu ID de jugador.','warn');return}
    qk.step=4;
  }
  renderQuick();
}
function qkFinish(){
  const g=qkGame();
  const offers=qkOffers();
  const chosen=offers.find(x=>x.i===qk.offerIndex)||offers[0];
  const o=chosen?.o;
  if(!g||!o){vxToast('Revisa la recarga seleccionada.','warn');return}
  const player=String(qk.player||'').trim();
  qk.busy=true;updateQuickFoot();
  try{
    openRegionGame(g.id,qk.region);
    if(qk.offerIndex>=0)s.selected=qk.offerIndex;
    if(player)s.player=player;
    s.offerGroup=offerGroup(o);
    ls('draft',{gameId:g.id,region:qk.region,offerIndex:qk.offerIndex,player,ts:Date.now()});
    render(true);
    qkClose();
    haptic([14,50,14]);
    vxToast('Datos listos. Revisa y continúa con el pago.','ok');
    setTimeout(()=>{
      const btn=document.querySelector('[data-action="checkout"]');
      if(btn){
        btn.classList.add('vx-pulse');
        btn.scrollIntoView({behavior:reduceMotion()?'auto':'smooth',block:'center'});
        setTimeout(()=>btn.classList.remove('vx-pulse'),2600);
      }
      if(player&&!s.playerCheck)queuePlayerVerification();
    },260);
  }catch(err){
    vxToast('No se pudo abrir la recarga.','warn');
  }finally{qk.busy=false}
}
function updateQuickFoot(){
  if(!qk.foot)return;
  const last=qk.step===4;
  const canNext=(()=>{
    if(qk.step===0)return !!qk.gameId;
    if(qk.step===2)return qkOffers().length>0;
    if(qk.step===3){
      const g=qkGame(),offers=qkOffers();
      const o=offers.find(x=>x.i===qk.offerIndex)?.o;
      const needsId=g&&g.category==='juegos'&&o&&o.kind!=='pin';
      return !needsId||String(qk.player||'').trim().length>=3;
    }
    return true;
  })();
  const back=qk.step>0?'<button type="button" class="btn ghost" data-vx-act="back">Atrás</button>':'<span></span>';
  const next=last
    ?'<button type="button" class="btn primary vx-qk-cta" data-vx-act="finish">'+I('check','tiny')+' Revisar recarga</button>'
    :'<button type="button" class="btn primary" data-vx-act="next" '+(canNext?'':'disabled')+'>Continuar</button>';
  qk.foot.innerHTML=back+next;
}

/* ============================================================
   MEJORAS DE PANTALLA (observador de DOM)
   ============================================================ */
const vxState={ordersSig:'',askedNotifications:false,celebrated:new Set(),wakeLock:null,draft:ls('draft',null)};

function vxPage(){return document.body.dataset.rsPage||s.page||'inicio'}

/* --- Barra fija de compra en móvil (detalle) --- */
function vxBuyBar(){
  const bar=document.getElementById('vx-buybar');
  const wanted=(s.page==='detalle');
  const overlay=document.querySelector('#modal-root .overlay');
  if(!wanted||overlay){
    if(bar)bar.remove();
    return;
  }
  const g=itemBy(s.detailId);
  const o=g?.offers?.[s.selected];
  if(!g||!o)return;
  const amount=displayPrice(o);
  const title=String(o.title||g.name).slice(0,34);
  if(bar){
    bar.querySelector('.vx-buybar-info strong').textContent=title;
    bar.querySelector('.vx-buybar-info span').textContent=amount+' · '+paymentName();
    bar.querySelector('[data-vx-pay]').disabled=!!document.querySelector('[data-action="checkout"]')?.disabled;
    return;
  }
  const el=document.createElement('div');
  el.id='vx-buybar';
  el.className='vx-buybar';
  el.innerHTML='<div class="vx-buybar-info"><strong>'+esc(title)+'</strong><span>'+esc(amount)+' · '+esc(paymentName())+'</span></div>'
    +'<button type="button" class="btn primary" data-vx-pay="1">'+I('credit','tiny')+' Pagar</button>';
  el.addEventListener('click',e=>{
    if(!e.target.closest('[data-vx-pay]'))return;
    const btn=document.querySelector('[data-action="checkout"]');
    if(!btn||btn.disabled){vxToast('Elige un método de pago disponible.');return}
    btn.click();
    haptic(12);
  });
  document.body.appendChild(el);
}

/* --- Botón Pegar junto al ID de jugador --- */
function vxPasteButton(){
  const input=document.getElementById('player-input');
  if(!input||!input.parentElement)return;
  const group=input.parentElement;
  if(group.querySelector('.vx-paste-btn'))return;
  const b=document.createElement('button');
  b.type='button';
  b.className='btn secondary vx-paste-btn';
  b.innerHTML=I('copy','tiny')+' Pegar';
  b.addEventListener('click',()=>{
    vxPasteText(v=>{
      input.value=v;
      input.dispatchEvent(new Event('input',{bubbles:true}));
      input.dispatchEvent(new Event('change',{bubbles:true}));
      haptic([12,40,12]);
    });
  });
  group.appendChild(b);
}

/* --- Checklist del pago --- */
function vxChecklist(){
  const modalRoot=document.getElementById('modal-root');
  if(!modalRoot)return;
  const box=modalRoot.querySelector('.modal');
  if(!box)return;
  if(box.querySelector('.vx-checklist'))return;
  if(s.modal!=='checkout'&&s.modal!=='usdt-wallet-pay')return;
  const g=itemBy(s.detailId);
  const o=g?.offers?.[s.selected];
  const player=String(s.player||'').trim();
  const verified=s.playerCheck?.status==='valid'&&s.playerCheck?.player===player;
  const needId=g&&g.category==='juegos'&&o&&o.kind!=='pin';
  const items=[
    {ok:!!g&&!!o,label:'Juego y recarga seleccionados'},
    {ok:!needId||player.length>=3,label:'ID del jugador escrito'},
    {ok:!needId||verified,label:'ID del jugador verificado',soft:true},
    {ok:!!paymentName(),label:'Método de pago: '+paymentName()},
    {ok:true,label:'Importe exacto calculado'}
  ];
  const el=document.createElement('div');
  el.className='vx-checklist';
  el.innerHTML='<strong class="vx-checklist-title">Revisa antes de pagar</strong>'
    +items.map(i=>'<div class="vx-check '+(i.ok?'ok':i.soft?'soft':'bad')+'">'
      +'<i>'+(i.ok?'✓':'!')+'</i><span>'+esc(i.label)+'</span></div>').join('');
  const total=box.querySelector('.rs-checkout-total');
  if(total&&total.parentElement)total.parentElement.insertBefore(el,total);
  else box.appendChild(el);
}

/* --- Accesos directos de administración --- */
function vxAdminShortcuts(){
  if(s.page!=='admin'||s.role!=='admin')return;
  const app=document.getElementById('app');
  if(!app||app.querySelector('.vx-admin-grid'))return;
  const target=app.querySelector('.card.panel');
  if(!target)return;
  const links=[
    ['admin/','Panel completo','shield'],
    ['admin/#centralone','Central One','settings'],
    ['admin/#games','Juegos y ofertas','game'],
    ['admin/#orders','Pedidos','file'],
    ['admin/#customers','Clientes','user'],
    ['admin/#resellers','Revendedores','wallet']
  ];
  const grid=document.createElement('div');
  grid.className='vx-admin-grid';
  grid.innerHTML=links.map(([href,label,icon])=>'<a class="vx-admin-item" href="/REFILLSHOP/'+href+'"><span>'+I(icon)+'</span><strong>'+esc(label)+'</strong></a>').join('');
  const holder=target.querySelector('div[style*="grid"]');
  if(holder)holder.parentElement.insertBefore(grid,holder);
  else target.appendChild(grid);
}

/* --- Inicio: acceso a recarga rápida y continuación --- */
function vxHomeCards(){
  const app=document.getElementById('app');
  if(!app||s.page!=='inicio')return;
  if(app.querySelector('.vx-home-fast'))return;
  const hero=app.querySelector('.home-balance-v6,.rs-guest-hero');
  if(!hero)return;
  const wrap=document.createElement('div');
  wrap.className='vx-home-fast';
  const last=lastPurchase();
  const lastGame=last?itemBy(last.gameId):null;
  wrap.innerHTML='<button type="button" class="vx-fast-btn" data-vx-quick="1"><span class="vx-fast-icon">'+I('spark')+'</span>'
    +'<span class="vx-fast-copy"><strong>Recarga rápida</strong><small>Juego, ID y listo — sin menús</small></span>'
    +I('arrow')+'</button>'
    +(last&&lastGame?'<button type="button" class="vx-fast-btn vx-fast-repeat" data-vx-repeat="1"><span class="vx-fast-icon">'+I('refresh')+'</span>'
      +'<span class="vx-fast-copy"><strong>Repetir tu última recarga</strong><small>'+esc(String(last.offer||'Oferta').slice(0,40))+(last.player?' · '+esc(String(last.player).slice(0,10)):'')+'</small></span>'
      +I('arrow')+'</button>':'');
  hero.parentElement.insertBefore(wrap,hero.nextSibling);
  wrap.addEventListener('click',e=>{
    if(e.target.closest('[data-vx-quick]')){qkOpen();return}
    const rep=e.target.closest('[data-vx-repeat]');
    if(rep&&last){
      const g=itemBy(last.gameId);
      if(!g){vxToast('Ese juego ya no está disponible.','warn');return}
      qkOpen();
      qk.gameId=g.id;qk.region=last.region||'';qk.offerIndex=g.offers.findIndex(o=>o.id===last.offerId);qk.player=last.player||'';
      if(qk.offerIndex<0){qk.step=2;renderQuick();return}
      qk.step=4;renderQuick();
    }
  });
}

/* --- Catálogo: acceso rápido pegado a la barra de búsqueda --- */
function vxCatalogFast(){
  const app=document.getElementById('app');
  if(!app||s.page!=='recargas')return;
  if(app.querySelector('.vx-cat-fast'))return;
  const toolbar=app.querySelector('.chip-row')||app.querySelector('.catalog-toolbar');
  if(!toolbar)return;
  const btn=document.createElement('button');
  btn.type='button';
  btn.className='chip vx-cat-fast';
  btn.innerHTML=I('spark','tiny')+' Recarga rápida';
  btn.addEventListener('click',()=>qkOpen());
  toolbar.appendChild(btn);
}

/* --- Botón flotante --- */
function vxFab(){
  let fab=document.getElementById('vx-fab');
  const page=s.page;
  const show=(page==='inicio'||page==='recargas'||page==='gift')&&!document.querySelector('#modal-root .overlay');
  if(!show){if(fab)fab.remove();return}
  if(fab){fab.classList.toggle('is-hidden',page==='inicio');return}
  fab=document.createElement('button');
  fab.id='vx-fab';
  fab.className='vx-fab is-hidden';
  fab.type='button';
  fab.setAttribute('aria-label','Abrir recarga rápida');
  fab.innerHTML='<span class="vx-fab-glow"></span>'+I('spark')+'<span class="vx-fab-label">Recarga rápida</span>';
  fab.addEventListener('click',()=>{qkOpen();haptic(10)});
  document.body.appendChild(fab);
  if(page!=='inicio')requestAnimationFrame(()=>fab.classList.remove('is-hidden'));
}

/* --- Celebración de pedido completado --- */
function vxCelebrate(order){
  if(!order)return;
  const key=String(order.ref||order.id||'');
  if(!key||vxState.celebrated.has(key))return;
  vxState.celebrated.add(key);
  const el=document.createElement('div');
  el.className='vx-celebrate';
  const colors=['#63e4ff','#2b86ff','#8fd0ff','#ffffff'];
  let confetti='';
  for(let i=0;i<26;i++){
    const c=colors[i%colors.length];
    const left=Math.random()*100,delay=Math.random()*.5,rot=Math.random()*360;
    confetti+='<i style="left:'+left.toFixed(2)+'%;background:'+c+';animation-delay:'+delay.toFixed(2)+'s;transform:rotate('+rot.toFixed(0)+'deg)"></i>';
  }
  el.innerHTML='<div class="vx-celebrate-card">'
    +'<div class="vx-celebrate-ring"><span>'+I('check','big')+'</span></div>'
    +'<h3>¡Recarga completada!</h3>'
    +'<p>'+esc(order.gameName||'Tu recarga')+' ya fue entregada. Puedes revisar el detalle en <b>Mis pedidos</b>.</p>'
    +'<div class="vx-celebrate-actions"><button type="button" class="btn primary" data-vx-celeb="pedidos">Ver pedido</button>'
    +'<button type="button" class="btn ghost" data-vx-celeb="close">Seguir comprando</button></div>'
    +'<div class="vx-confetti">'+confetti+'</div></div>';
  document.body.appendChild(el);
  haptic([16,50,16,50,24]);
  el.addEventListener('click',e=>{
    const b=e.target.closest('[data-vx-celeb]');
    if(!b)return;
    const v=b.dataset.vxCeleb;
    el.remove();
    if(v==='pedidos')navigate('pedidos');
  });
  setTimeout(()=>el.remove(),14000);
}

/* --- Aviso de notificaciones (en el momento justo) --- */
function vxAskNotifications(){
  if(vxState.askedNotifications)return;
  if(typeof Notification==='undefined'||Notification.permission!=='default')return;
  if(ls('askedNotifications',false))return;
  vxState.askedNotifications=true;
  ls('askedNotifications',true);
  const el=document.createElement('div');
  el.className='vx-ask';
  el.innerHTML='<div class="vx-ask-card"><span class="vx-ask-icon">'+I('bell')+'</span>'
    +'<h3>¿Quieres recibir avisos de tus recargas?</h3>'
    +'<p>Te avisamos cuando el pago se confirme y cuando tu recarga esté lista. Sin anuncios.</p>'
    +'<div class="vx-ask-actions"><button type="button" class="btn primary" data-vx-ask="yes">Activar avisos</button>'
    +'<button type="button" class="btn ghost" data-vx-ask="no">Ahora no</button></div></div>';
  document.body.appendChild(el);
  el.addEventListener('click',async e=>{
    const b=e.target.closest('[data-vx-ask]');
    if(!b)return;
    el.remove();
    if(b.dataset.vxAsk==='yes'){
      try{const p=await Notification.requestPermission();if(p==='granted'){vxToast('Avisos activados.','ok');vxNative.badge(0)}}
      catch{}
    }
  });
}

/* --- Mantener la pantalla encendida durante el pago --- */
async function vxWakeLock(on){
  try{
    if(on&&!vxState.wakeLock&&'wakeLock' in navigator){
      vxState.wakeLock=await navigator.wakeLock.request('screen');
    }else if(!on&&vxState.wakeLock){
      await vxState.wakeLock.release();
      vxState.wakeLock=null;
    }
  }catch{}
}

/* --- Vigilancia de pedidos (estado, celebraciones y badge) --- */
function vxWatchOrders(){
  const list=Array.isArray(s.orders)?s.orders:[];
  const sig=list.map(o=>String(o.ref||o.id)+':'+String(o.status)+':'+String(o.paymentStatus)).join('|');
  if(sig===vxState.ordersSig)return;
  const prev=vxState.ordersSig;
  vxState.ordersSig=sig;
  if(!prev){vxNative.badge(list.filter(o=>['pending','processing'].includes(clientOrderStatus(o.status).key)).length);return;}
  list.forEach(o=>{
    const key=String(o.ref||o.id||'');
    const st=clientOrderStatus(o.status);
    if(st.key==='complete'&&o.paymentStatus==='paid'&&!vxState.celebrated.has(key)){
      pushHistory({gameId:o.gameId,offerId:o.offerId,player:o.playerId||o.player||'',offer:o.offer,region:o.region||''});
      vxCelebrate(o);
    }
    if(o.paymentStatus==='paid'&&!prev.split('|').some(x=>x.startsWith(key+':')&&x.endsWith(':paid'))){
      pushHistory({gameId:o.gameId,offerId:o.offerId,player:o.playerId||o.player||'',offer:o.offer,region:o.region||''});
    }
  });
  const pending=list.filter(o=>['pending','processing'].includes(clientOrderStatus(o.status).key)).length;
  vxNative.badge(pending);
  if(pending&&!vxState.askedNotifications)vxAskNotifications();
}

/* --- Orquestador de mejoras --- */
function vxEnhance(){
  try{
    vxBuyBar();
    vxPasteButton();
    // El pago ya presenta solo los datos imprescindibles; no duplicamos un checklist.
    vxAdminShortcuts();
    vxHomeCards();
    vxCatalogFast();
    // Evitamos otro botón flotante junto al chat de soporte.
    vxWatchOrders();
    vxWakeLock(s.modal==='checkout'||s.modal==='usdt-wallet-pay');
  }catch(err){console.warn('[VX] enhance',err)}
}

/* ============================================================
   ARRANQUE
   ============================================================ */
function vxInit(){
  mountAmbient();
  qkSheet();
  document.addEventListener('click',e=>{
    const t=e.target.closest('[data-action="vx-quick-recharge"]');
    if(t){e.preventDefault();qkOpen();return}
    const c=e.target.closest('[data-action^="copy-"]');
    if(c)haptic(12);
  },true);
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&qk.open){qkClose();return}
    if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'&&s.page!=='login'){
      e.preventDefault();qkOpen();
    }
  });
  let enhanceQueued=false;
  const obs=new MutationObserver(()=>{if(enhanceQueued)return;enhanceQueued=true;requestAnimationFrame(()=>{enhanceQueued=false;vxEnhance()})});
  const app=document.getElementById('app');
  const modalRoot=document.getElementById('modal-root');
  if(app)obs.observe(app,{childList:true,subtree:false});
  if(modalRoot)obs.observe(modalRoot,{childList:true,subtree:false});
  vxEnhance();
  /* La APK puede pedir abrir una ruta (por ejemplo, el detalle de un pedido). */
  document.addEventListener('refills:route',e=>{
    try{
      const p=String((e&&e.detail&&e.detail.route)||'').replace('#','');
      if(p)navigate(p);
    }catch{}
  });
  try{
    const b=window.RefillsAndroid;
    if(b&&typeof b.enable==='function')setTimeout(()=>{try{b.enable()}catch{}},1200);
  }catch{}
  window.addEventListener('focus',()=>{vxWatchOrders();vxEnhance()});
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',vxInit);
else vxInit();
})();
