(()=>{'use strict';
const PORTAL_MODE=window.RS_PORTAL_MODE==='reseller'?'reseller':'customer';
// Customer site keeps public catalog browsing and allows authenticated checkout of live offers.
const CATALOG_ONLY=false;
const REMEMBER_PROFILE_KEY='rs_remember_profile_v24';
function rememberProfileEnabled(){try{return localStorage.getItem(REMEMBER_PROFILE_KEY)!=='0'}catch{return true}}
const accountStorage={
 getItem(k){try{return (rememberProfileEnabled()?localStorage:sessionStorage).getItem(k)}catch{return null}},
 setItem(k,v){try{(rememberProfileEnabled()?localStorage:sessionStorage).setItem(k,v)}catch{}},
 removeItem(k){try{localStorage.removeItem(k);sessionStorage.removeItem(k)}catch{}}
};
function applyRememberPreference(remember){
 try{
  const from=remember?sessionStorage:localStorage,to=remember?localStorage:sessionStorage;
  for(let i=from.length-1;i>=0;i--){
   const k=from.key(i);
   if(k&&/^sb-[\w-]+-auth-token$/i.test(k)){
    const v=from.getItem(k);if(v!==null)to.setItem(k,v);from.removeItem(k);
   }
  }
  localStorage.setItem(REMEMBER_PROFILE_KEY,remember?'1':'0');
 }catch{}
}
const PREVIEW=window.RS_PREVIEW===true;
const SITE_BASE=typeof window.RS_BASE_PATH==='string'?window.RS_BASE_PATH:'/REFILLSHOP';
const ASSET_ROOT=typeof window.RS_ASSET_ROOT==='string'?window.RS_ASSET_ROOT:(SITE_BASE||'')+'/assets/';
const sitePath=path=>path===SITE_BASE||path===SITE_BASE+'/'?'/':SITE_BASE&&path.startsWith(SITE_BASE+'/')?path.slice(SITE_BASE.length):path;
const BRAND=PREVIEW?(window.RS_PREVIEW_BRAND||ASSET_ROOT+'brand-wordmark.webp'):ASSET_ROOT+'brand-wordmark.webp';
const BRAND_ICON=PREVIEW?(window.RS_PREVIEW_ICON||ASSET_ROOT+'refills-icon.png'):ASSET_ROOT+'refills-icon.png';
const $=id=>document.getElementById(id);
const icon=name=>`<svg class="icon" aria-hidden="true"><use href="#icon-${name}"></use></svg>`;
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money=x=>Math.ceil(Math.max(0,Number(x)||0)).toLocaleString('es-ES',{maximumFractionDigits:0});
const usdt=x=>Number(x||0).toLocaleString('es-ES',{minimumFractionDigits:2,maximumFractionDigits:2});
const ceilToCent=x=>Math.ceil((Math.max(0,Number(x)||0)-1e-10)*100)/100;
const providerUSDT=x=>ceilToCent(x).toLocaleString('es-ES',{minimumFractionDigits:2,maximumFractionDigits:2});
const safeURL=x=>/^https:\/\/[^\s<>"']+$/i.test(String(x||''))?x:'';
const asset=(name)=>PREVIEW?(window.RS_PREVIEW_ASSETS?.[name]||ASSET_ROOT+name):ASSET_ROOT+name;
const assetSrc=(name)=>asset(name);
window.addEventListener('error',(event)=>{const im=event.target;if(!(im instanceof HTMLImageElement)||im.dataset.fallbackDone)return;if(im.dataset.coverId){im.dataset.fallbackDone='1';im.src=asset((LOCAL_CATALOG_GAMES.some(g=>g.id===im.dataset.coverId)?im.dataset.coverId:'fallback')+'.svg');}else if(im.dataset.localFallback){im.dataset.fallbackDone='1';im.src=asset(im.dataset.localFallback);}},true);

function readCart(){try{const value=JSON.parse(localStorage.getItem('refills-shop-cart-v1')||'[]');return Array.isArray(value)?value.filter(x=>x&&/^[a-z0-9-]{2,60}$/.test(String(x.gameId||''))&&/^[0-9a-f-]{36}$/i.test(String(x.offerId||''))).slice(0,40):[]}catch{return []}}
function persistCart(){try{localStorage.setItem('refills-shop-cart-v1',JSON.stringify(S.cart||[]))}catch{}}
const S={idPreview:false,ready:false,store:null,staffAccess:null,paymentLease:null,route:sitePath(location.pathname),google:false,client:null,user:null,profile:null,member:false,wallet:null,walletDeposit:null,playerName:'',expiry:null,orders:[],admin:false,adminOrders:[],planRequests:[],resellerTiers:[],planTier:'free',markupPercent:7,walletBalances:{USDT:0,CUP:0,SM:0},resellerRates:{buySmPerUsdt:350,cupPerSm:3,pricesUpdatedAt:null},walletInstructions:{},resellerDeposits:[],resellerOrders:[],regionFilter:{},productKind:{},resellerAdminDeposits:[],resellerAdminOrders:[],resellerAdminMembers:[],resellerAdminTiers:[],resellerSubscribeTier:'level2',resellerSubscribeRequestId:null,resellerCurrency:'USDT',apiProducts:[],adminCustomers:[],adminAllOffers:[],adminGames:[],adminFulfillments:[],adminOverview:null,adminSettings:null,coConnected:false,coStatusChecked:false,coOrdersConnected:false,coOrdersRead:false,coOrdersEnabled:false,coOrdersStatusChecked:false,coCommerceMaxOrder:10,coCommerceStatusChecked:false,cryptoConfigured:false,cryptoEnabled:false,cryptoChecked:false,cryptoInvoice:null,cryptoPoll:null,coProducts:[],coFamilies:[],coRegions:[],coCategories:[],coQuery:'',coFamily:'',coRegion:'',coCategory:'',coTotal:0,coSelected:null,coNewGain:0,coNewGame:'',coNewLabel:'',selectedProvider:'centralone',gameId:null,offerId:null,step:1,playerId:'',zoneId:'',payment:'mobile',sourcePhone:'',targetPayload:{},proof:null,proofName:'',requestId:null,lastOrder:null,selectedOrder:null,filter:'all',search:'',admSearch:'',storeError:null,guestEntered:false,phoneRegister:PORTAL_MODE!=='reseller',customerScanInitialized:false,adminOrderScanInitialized:false,coProductType:'topup',orderWhatsAppUrl:'',cart:readCart()};
const LOCAL_CATALOG_GAMES=[]; // No fictitious games or offers when backend is unavailable.
const LOCAL_CATALOG_OFFERS=[];
const LOCAL_VIEW_STORE={live:false,cryptoBep20Enabled:false,games:[],offers:[],config:{}};
function notify(msg){
 const host=$('toasts');if(!host)return;
 const message=String(msg??'').slice(0,500);
 const isError=/error|fall[oó]|incorrect|advert|no se pudo|falta|inv[aá]l|requiere|caduc|conexi[oó]n|rechaz|indisponib|no est[aá]|expir/i.test(message);
 const isSuccess=!isError&&/confirm|correct|guardad|actualiz|complet|copiad|registrad|recibid|añadid|procesad/i.test(message);
 const kind=isError?'alert':isSuccess?'ok':'info';
 host.innerHTML=`<div class="toast toast-${kind}" role="${isError?'alert':'status'}" aria-live="${isError?'assertive':'polite'}"><span class="toast-symbol" aria-hidden="true">${icon(isError?'shield':isSuccess?'check':'shield')}</span><div class="toast-message"><strong>${isError?'No se pudo completar':isSuccess?'Listo':'Refills Shop'}</strong><p>${esc(message)}</p></div><button class="toast-close" type="button" aria-label="Cerrar aviso" title="Cerrar">${icon('x')}</button></div>`;
 clearTimeout(notify.timer);notify.timer=setTimeout(()=>{if(host.querySelector('.toast'))host.innerHTML=''},5200);
 host.querySelector('.toast-close')?.addEventListener('click',()=>{clearTimeout(notify.timer);host.innerHTML='';},{once:true});
}
function err(msg){notify(msg);}
const checkoutPaths={1:'/compra/datos',2:'/compra/metodo',3:'/compra/pago',4:'/compra/listo'};
function canonical(path){if(path.length>1&&path.endsWith('/'))path=path.slice(0,-1);if(path==='/inicio')return '/';if(path==='/catalogo')return '/catalog';if(path==='/codigos'||path==='/giftcards')return '/codes';if(path==='/carrito')return '/cart';if(path==='/pedidos')return '/orders';if(path==='/revendedores')return '/reseller';if(path==='/cuenta'||path==='/iniciar-sesion'||path==='/crear-cuenta')return '/account';if(path.startsWith('/juegos/'))return '/games/'+path.slice(8);if(path.startsWith('/compra/'))return '/checkout';return path;}
function hydratePath(path){if(PORTAL_MODE==='reseller'&&(path==='/'||path==='/inicio'))path='/revendedores';S.route=canonical(path);if(path==='/inicio'||S.route==='/catalog'||S.route==='/codes')S.guestEntered=true;if(path==='/compra/revision')S.step=3;const index=Object.values(checkoutPaths).indexOf(path);if(index!==-1){S.step=index+1;if(S.step>1&&!S.playerId)S.step=1;if(S.step===4&&!S.lastOrder&&!S.idPreview)S.step=3;}}
function route(path){path=sitePath(path);if(S.route==='/codes'&&path.startsWith('/juegos/')){try{S.productKind[decodeURIComponent(path.slice(8))]='pin'}catch{}}hydratePath(path);try{if(PREVIEW){const previewUrl=new URL(location.href);previewUrl.searchParams.set('ruta',path);history.pushState({ruta:path},'',previewUrl.href)}else history.pushState({ruta:path},'',SITE_BASE+path)}catch{}S.search='';window.scrollTo({top:0,behavior:'instant'});render();if(S.route==='/orders')loadOrders();if(S.route==='/reseller/orders')loadResellerOrders();if(S.route==='/admin/orders')loadAdminOrders();else if(S.route==='/admin')loadAdminOrders({quiet:true});if(S.route==='/admin/settings')loadAdminSettings();if(S.route==='/admin/resellers')loadPlanRequests();if(S.route==='/admin/customers'||S.route==='/admin')loadCustomers();if(S.route==='/admin/fulfillment'){loadAdminOrders();loadFulfillments();loadCentralOneOrdersStatus()}if(S.route==='/admin/games'){loadAdminGames();loadAdminAllOffers()}if(['/admin/offers','/admin/offer-list'].includes(S.route)){loadAdminAllOffers();loadCentralOneStatus()}if(S.route==='/admin/integrations'){loadAdminOverview();loadCentralOneStatus();loadCentralOneOrdersStatus();loadCommerceSettings();loadCryptoStatus()}if(S.route.startsWith('/admin')&&S.admin)lastStoreRefresh=0}
window.addEventListener('popstate',()=>{hydratePath(PREVIEW?(new URLSearchParams(location.search).get('ruta')||'/'):sitePath(location.pathname));render();if(S.route==='/admin/settings')loadAdminSettings()});
function game(id){return S.store?.games.find(g=>g.id===id)}
function offers(id){return (S.store?.offers||[]).filter(o=>o.gameId===id).sort((a,b)=>(PORTAL_MODE==='reseller'?Number(a.resellerUsdt||0)-Number(b.resellerUsdt||0):Number(a.sm||0)-Number(b.sm||0))||String(a.name||'').localeCompare(String(b.name||'')))}
try{const draft=JSON.parse(sessionStorage.getItem('rs_v6_selected_offer')||'null');if(draft&&/^[a-z0-9-]{2,60}$/.test(draft.gameId)&&/^[0-9a-f-]{36}$/i.test(draft.offerId)){S.gameId=draft.gameId;S.offerId=draft.offerId;}}catch{}
function selection(){return {g:game(S.gameId),o:S.store?.offers.find(o=>o.id===S.offerId)}}
function cartEntries(){const valid=[],entries=[];for(const item of S.cart||[]){if(!item||!/^[a-z0-9-]{2,60}$/.test(String(item.gameId||''))||!/^[0-9a-f-]{36}$/i.test(String(item.offerId||'')))continue;const g=game(item.gameId),o=S.store?.offers.find(x=>x.id===item.offerId);if(!g||!o)continue;valid.push({gameId:item.gameId,offerId:item.offerId});entries.push({g,o})}if(valid.length!==(S.cart||[]).length){S.cart=valid;persistCart()}return entries}
function updateCartCount(){const count=(S.cart||[]).length,badge=$('cartCount');if(badge){badge.textContent=count>99?'99+':String(count);badge.hidden=count===0}const button=$('cartHeaderButton');if(button)button.setAttribute('aria-label',count?'Carrito de compra, '+count+' productos':'Carrito de compra')}
function addToCart(gameId,offerId){if(CATALOG_ONLY)return notify('Este sitio es un catálogo informativo. Las compras no están disponibles aquí.');if(PORTAL_MODE==='reseller')return notify('El portal de revendedores todavía no tiene activadas las compras con saldo.');const g=game(gameId),o=S.store?.offers.find(x=>x.id===offerId);if(!g||!o)return notify('Esta oferta ya no existe en el catálogo.');if(!S.store?.salesEnabled||!o.purchasable||o.inStock===false)return notify('Esta oferta no admite pedidos reales en este momento.');if(S.cart.some(x=>x.offerId===offerId)){notify('Esta oferta ya está en tu carrito.');return}S.cart.unshift({gameId,offerId});S.cart=S.cart.slice(0,40);persistCart();updateCartCount();notify('Oferta añadida al carrito.')}
function removeFromCart(offerId){S.cart=S.cart.filter(x=>x.offerId!==offerId);persistCart();updateCartCount();if(S.route==='/cart')render()}
function startCheckout(gameId,offerId){if(CATALOG_ONLY)return notify('Este sitio es un catálogo informativo. Las compras no están disponibles aquí.');if(PORTAL_MODE==='reseller')return notify('Las compras con saldo USDT aún no están habilitadas. No se descontará tu wallet.');const o=S.store?.offers.find(x=>x.id===offerId);if(!o||!game(gameId))return notify('La oferta ya no está disponible.');if(PREVIEW||!S.store?.salesEnabled||!o.purchasable||o.inStock===false)return notify('Esta oferta no está habilitada para pedidos reales.');S.idPreview=false;S.gameId=gameId;S.offerId=offerId;try{sessionStorage.setItem('rs_v6_selected_offer',JSON.stringify({gameId,offerId}))}catch{}clearCheckout();route('/compra/datos')}

function coverSrc(g){const id=LOCAL_CATALOG_GAMES.some(v=>v.id===g?.id)?g.id:'fallback';return safeURL(g?.imageUrl)||asset(id+'.svg')}
function cover(g){return `<div class="game-art-v4"><img src="${esc(coverSrc(g))}" data-cover-id="${esc(g.id)}" alt="Portada completa de ${esc(g.name)}" loading="lazy" decoding="async"></div>`}
function pagehead(k,title,sub=''){return `<header class="pagehead"><div class="caps">${esc(k)}</div><h1>${esc(title)}</h1>${sub?`<p>${esc(sub)}</p>`:''}</header>`}
function customerPrices(o){if(PORTAL_MODE==='reseller')return `<div class="currency-grid reseller-only-price"><div class="currency-box"><small>PRECIO REVENDEDOR</small><strong>${usdt(o.resellerUsdt)}</strong><small>USDT</small></div></div>`;return `<div class="currency-grid"><div class="currency-box"><small>SALDO SM</small><strong>${money(o.sm)}</strong></div><div class="currency-box"><small>CUP</small><strong>${money(o.cup)}</strong></div><div class="currency-box"><small>USDT</small><strong>${usdt(o.usdt)}</strong></div></div>`}
function readFavoriteGames(){
 try{
  const data=JSON.parse(localStorage.getItem('refills-favorite-games-v1')||'[]');
  return Array.isArray(data)?data.filter(x=>typeof x==='string'&&/^[a-z0-9-]{2,80}$/i.test(x)).slice(0,100):[];
 }catch{return [];}
}
function hasFavoriteGame(gameId){return FAVORITE_GAMES.includes(String(gameId));}
function toggleFavoriteGame(gameId){
 if(!game(gameId))return notify('Este juego ya no está disponible.');
 const index=FAVORITE_GAMES.indexOf(gameId);
 if(index<0)FAVORITE_GAMES.push(gameId);
 else FAVORITE_GAMES.splice(index,1);
 try{localStorage.setItem('refills-favorite-games-v1',JSON.stringify(FAVORITE_GAMES))}catch{}
 render();notify(index<0?'Juego guardado en favoritos de este dispositivo.':'Juego quitado de favoritos.');
}
function favoriteGameButton(g,large=false){
 const active=hasFavoriteGame(g.id);
 return `<button type="button" class="rs-favorite-btn ${active?'is-active':''} ${large?'rs-favorite-wide':''}" data-favorite-game="${esc(g.id)}" aria-pressed="${active}" aria-label="${active?'Quitar de favoritos':'Guardar en favoritos'}: ${esc(g.name)}">${icon(active?'check':'plus')}<span>${active?'Guardado':'Favorito'}</span></button>`;
}
function normalizeCatalogText(value){return String(value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase().trim();}
function minGamePrice(g){
 const list=offers(g.id).filter(o=>o.inStock!==false);
 if(!list.length)return Infinity;
 return Math.min(...list.map(o=>PORTAL_MODE==='reseller'?Number(o.resellerUsdt||0):Number(o.sm||0)));
}
const FAVORITE_GAMES=readFavoriteGames();
const CATALOG_UI={sort:'recommended',category:'all',onlyOffers:false,onlyFavorites:false};
const catalogKind=()=>S.route==='/codes'?'pin':'all';
const catalogOffers=id=>offers(id).filter(o=>catalogKind()!=='pin'||o.kind==='pin');
function cards(games){
 return `<div class="game-grid game-grid-v4">${games.map(g=>{
  const list=catalogOffers(g.id),available=list.filter(x=>x.inStock!==false);
  const priceList=available.length?available:list;
  const from=priceList.length?(PORTAL_MODE==='reseller'?`Desde ${usdt(Math.min(...priceList.map(x=>Number(x.resellerUsdt)||0)))} USDT`:`Desde ${money(Math.min(...priceList.map(x=>x.sm)))} SM`):'Consultar disponibilidad';
  return `<article class="card game-card game-card-v4" data-href="/juegos/${encodeURIComponent(g.id)}">${cover(g)}<div class="game-content game-content-v4"><div class="rs-game-titlebar"><span class="game-category-v4">${esc(g.tag||'Juegos')} · ${list.length} ${list.length===1?'oferta':'ofertas'}</span>${favoriteGameButton(g)}</div><h3>${esc(g.name)}</h3><p>${esc(from)}</p><button class="btn btn-primary" data-href="/juegos/${encodeURIComponent(g.id)}" type="button">Ver ofertas ${icon('arrow')}</button></div></article>`;
 }).join('')}</div>`;
}
function home(){
 const games=S.store?.games||[];
 const featured=games.filter(g=>g.featured).sort((a,b)=>(a.sortOrder||0)-(b.sortOrder||0));
 const picks=(featured.length?featured:games).slice(0,3);
 const categories=[...new Set(games.map(g=>String(g.tag||'').trim()).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'es')).slice(0,5);
 const customer=String(S.profile?.fullName||'').trim().split(' ')[0]||'cliente';
 return `<div class="rs-bw-home">
  <section class="rs-bw-greeting"><div><span class="rs-bw-kicker">REFILLS SHOP · CUBA</span><h1>${S.user?'Hola, '+esc(customer):'Bienvenido a Refills'}</h1><p>${S.user?'Todas tus compras en un mismo lugar.':'Recargas y códigos para tus juegos favoritos.'}</p></div><button type="button" class="rs-bw-greeting-action" data-href="${S.user?'/pedidos':'/cuenta'}">${S.user?'Mis pedidos':'Entrar'} ${icon('arrow')}</button></section>
  <section class="rs-bw-main-feature"><div class="rs-bw-feature-copy"><span class="rs-bw-feature-kicker">${icon('shield')} TIENDA DIGITAL</span><h2>Tu juego.<br><span>Tu próxima victoria.</span></h2><p>Encuentra el producto, consulta sus precios en SM, CUP o USDT y sigue tu pedido con tranquilidad.</p><div class="rs-bw-feature-actions"><button class="btn btn-primary" type="button" data-href="/catalogo">Explorar recargas ${icon('arrow')}</button><button class="btn btn-outline" type="button" data-href="/codigos">Códigos PIN</button></div></div><div class="rs-bw-feature-visual" aria-hidden="true"><div class="rs-bw-orb"><span>${icon('game')}</span></div></div></section>
  <section class="rs-bw-quick" aria-label="Accesos principales"><button type="button" data-href="/catalogo"><span>${icon('game')}</span><strong>Recargas</strong><small>Juegos y ofertas</small></button><button type="button" data-href="/codigos"><span>${icon('shield')}</span><strong>Códigos PIN</strong><small>Productos digitales</small></button><button type="button" data-href="/pedidos"><span>${icon('bag')}</span><strong>Mis pedidos</strong><small>Seguimiento</small></button></section>
  <button type="button" class="rs-bw-search" data-href="/catalogo">${icon('search')}<span>¿Qué juego estás buscando?</span>${icon('arrow')}</button>
  <section class="rs-bw-games"><div class="rs-bw-heading"><div><span class="rs-bw-kicker">SELECCIÓN REFILLS</span><h2>Juegos destacados</h2></div><button type="button" data-href="/catalogo">Todos los juegos ${icon('arrow')}</button></div>${cards(picks)}<button class="rs-bw-more" data-href="/catalogo">Ver catálogo completo ${icon('arrow')}</button></section>
  <section class="rs-bw-categories"><div class="rs-bw-heading"><h2>Explora por categoría</h2><span>${games.length} juegos en catálogo</span></div><div class="rs-app-category-scroll"><button type="button" data-app-category="all" class="rs-app-category-pill active">Todas</button>${categories.map(k=>`<button type="button" data-app-category="${esc(k)}" class="rs-app-category-pill">${esc(k)}</button>`).join('')}</div></section>
  <section class="rs-bw-guide"><h2>Comprar es sencillo</h2><div class="rs-bw-steps"><div><b>01</b><strong>Elige una oferta</strong><span>Selecciona el juego y la región.</span></div><div><b>02</b><strong>Revisa tu pago</strong><span>Usa únicamente los datos indicados por la tienda.</span></div><div><b>03</b><strong>Sigue tu pedido</strong><span>Consulta su estado después de enviar la solicitud.</span></div></div><button type="button" class="btn btn-outline" data-href="/contacto">Ayuda y soporte ${icon('arrow')}</button></section>
 </div>`;
}
function catalog(){
 const games=S.store?.games||[],categories=[...new Set(games.map(g=>String(g.tag||'').trim()).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'es'));
 if(CATALOG_UI.category!=='all'&&!categories.includes(CATALOG_UI.category))CATALOG_UI.category='all';
 const query=normalizeCatalogText(S.search);
 const list=games.filter(g=>
  normalizeCatalogText(g.name+' '+(g.tag||'')).includes(query)&&
  (catalogKind()==='all'||offers(g.id).some(o=>o.kind==='pin'))&&
  (CATALOG_UI.category==='all'||g.tag===CATALOG_UI.category)&&
  (!CATALOG_UI.onlyOffers||catalogOffers(g.id).some(o=>o.inStock!==false))&&
  (!CATALOG_UI.onlyFavorites||hasFavoriteGame(g.id))
 ).slice();
 if(CATALOG_UI.sort==='name')list.sort((a,b)=>a.name.localeCompare(b.name,'es'));
 if(CATALOG_UI.sort==='price')list.sort((a,b)=>minGamePrice(a)-minGamePrice(b)||a.name.localeCompare(b.name,'es'));
 const filterOptions=categories.map(v=>`<option value="${esc(v)}" ${CATALOG_UI.category===v?'selected':''}>${esc(v)}</option>`).join('');
 const noPublishedPins=catalogKind()==='pin'&&!(S.store?.offers||[]).some(o=>o.kind==='pin');
 return `<div class="rs-app-catalog"><header class="rs-app-catalog-title"><span class="rs-app-overline">${catalogKind()==='pin'?'CÓDIGOS Y TARJETAS':'ELIGE TU JUEGO'}</span><h1>${catalogKind()==='pin'?'PIN y códigos digitales':'Catálogo de recargas'}</h1><p>${catalogKind()==='pin'?'Solo mostramos los productos PIN que ya están publicados en Refills Shop. La entrega se verifica antes de revelar el código.':'Busca tus juegos y compara precios antes de realizar el pedido.'}</p></header><div class="rs-app-kind-tabs"><button type="button" class="${catalogKind()==='all'?'active':''}" data-href="/catalogo">${icon('game')} Recargas</button><button type="button" class="${catalogKind()==='pin'?'active':''}" data-href="/codigos">${icon('shield')} Códigos PIN</button></div><div class="rs-app-category-scroll rs-app-category-filter"><button class="rs-app-category-pill ${CATALOG_UI.category==='all'?'active':''}" data-app-category="all" type="button">Todos</button>${categories.map(k=>`<button class="rs-app-category-pill ${CATALOG_UI.category===k?'active':''}" data-app-category="${esc(k)}" type="button">${esc(k)}</button>`).join('')}</div><section class="rs-catalog-tools" aria-label="Filtros del catálogo"><label class="rs-catalog-search"><span>${icon('search')}</span><input id="searchGames" type="search" aria-label="Buscar juegos" placeholder="Busca un juego o categoría" value="${esc(S.search)}" autocomplete="off"></label><div class="rs-catalog-controls"><label>Ordenar<select id="rsCatalogSort"><option value="recommended" ${CATALOG_UI.sort==='recommended'?'selected':''}>Destacados</option><option value="name" ${CATALOG_UI.sort==='name'?'selected':''}>Nombre A–Z</option><option value="price" ${CATALOG_UI.sort==='price'?'selected':''}>Menor precio</option></select></label><label>Categoría<select id="rsCatalogCategory"><option value="all">Todas</option>${filterOptions}</select></label></div><div class="rs-catalog-chips"><button class="${CATALOG_UI.onlyOffers?'active':''}" type="button" id="rsCatalogOffersOnly" aria-pressed="${CATALOG_UI.onlyOffers}">Con ofertas en stock</button><button class="${CATALOG_UI.onlyFavorites?'active':''}" type="button" id="rsCatalogFavoritesOnly" aria-pressed="${CATALOG_UI.onlyFavorites}">${icon('check')} Solo favoritos (${FAVORITE_GAMES.filter(id=>games.some(g=>g.id===id)).length})</button><button type="button" id="rsCatalogClear" class="rs-catalog-clear">Limpiar filtros</button></div><small class="rs-catalog-result-count" aria-live="polite">${list.length} ${list.length===1?'juego':'juegos'} encontrados</small></section>${list.length?cards(list):`<section class="card empty"><h3>${noPublishedPins?'Aún no hay códigos PIN publicados':'No encontramos juegos con estos filtros'}</h3><p>${noPublishedPins?'Aquí aparecerán los códigos digitales cuando estén habilitados desde el catálogo de administración.':'Prueba otra búsqueda o elimina los filtros.'}</p><button type="button" class="btn btn-outline" ${noPublishedPins?'data-href="/catalogo"':'id="rsCatalogClear"'}>${noPublishedPins?'Ver recargas':'Ver todos los juegos'}</button></section>`}</div>`;
}
function targetSchema(o){return Array.isArray(o?.targetSchema)?o.targetSchema.filter(f=>/^[a-z0-9_]{1,50}$/i.test(String(f.key||''))):[]}
function targetFieldLabel(field){const key=String(field.key||'').toLowerCase(),raw=String(field.label||field.key||'').replace(/_/g,' '),known={player_id:'ID de jugador',user_id:'ID de cuenta',service_user_id:'ID de cuenta',zone_id:'Servidor / zona',server:'Servidor',region:'Región'};return known[key]||raw.charAt(0).toLocaleUpperCase()+raw.slice(1)}
function isPinOffer(o){return o?.kind==='pin'}
function targetForm(o){if(isPinOffer(o))return '<div class="notice">PIN digital · No necesitas introducir ID de jugador. Confirma la región y conserva el pedido para consultar el código después del pago verificado.</div>';const fields=targetSchema(o);if(!fields.length)return `<div class="field"><label>ID de jugador / cuenta</label><input name="playerId" required minlength="3" maxlength="80" autocomplete="off" value="${esc(S.playerId)}" placeholder="Tu ID de jugador"></div><div class="field"><label>Servidor / zona (si aplica)</label><input name="zoneId" maxlength="30" value="${esc(S.zoneId)}" placeholder="Opcional"></div>`;
return fields.map(field=>{const label=targetFieldLabel(field);return `<div class="field"><label>${esc(label)}</label>${field.type==='select'?`<select name="target_${esc(field.key)}" required><option value="">Selecciona una opción</option>${(field.options||[]).map(x=>`<option value="${esc(x.value)}" ${S.targetPayload[field.key]===x.value?'selected':''}>${esc(x.label||x.value)}</option>`).join('')}</select>`:`<input name="target_${esc(field.key)}" required maxlength="64" autocomplete="off" value="${esc(S.targetPayload[field.key]||'')}" placeholder="${esc(label)}">`}</div>`}).join('')}
function gamePage(id){const g=game(id);if(!g)return `${pagehead('JUEGO NO ENCONTRADO','Este juego ya no está disponible')}<button class="btn btn-outline" data-href="/catalogo">Volver al catálogo</button>`;S.gameId=id;const allProducts=offers(id);
 const pinCount=allProducts.filter(o=>isPinOffer(o)).length,topupCount=allProducts.length-pinCount;
 const currentKind=S.productKind[id]||((topupCount>0)?'topup':'pin');
 const filteredProducts=allProducts.filter(o=>currentKind==='pin'?isPinOffer(o):!isPinOffer(o));
 const regions=[...new Set(filteredProducts.map(o=>String(o.region||'').trim()).filter(Boolean))].sort();let selected=S.regionFilter[id]||'all';if(selected!=='all'&&!regions.includes(selected)){selected='all';S.regionFilter[id]='all'}const products=selected==='all'?filteredProducts:filteredProducts.filter(o=>String(o.region||'').toLowerCase()===selected.toLowerCase());const regionPicker=regions.length?`<div class="rs-region-picker"><label for="gameRegionFilter"><span>REGIÓN DISPONIBLE</span><select id="gameRegionFilter"><option value="all" ${selected==='all'?'selected':''}>Todas las regiones</option>${regions.map(r=>`<option value="${esc(r)}" ${selected===r?'selected':''}>${esc(r)}</option>`).join('')}</select></label><small>${regions.length} ${regions.length===1?'región disponible':'regiones disponibles'}</small></div>`:'';return `<div class="rs-game-screen"><button type="button" class="rs-game-back" data-href="/catalogo">‹ Volver a juegos</button>
 <header class="rs-game-identity"><img src="${esc(coverSrc(g))}" data-cover-id="${esc(g.id)}" alt="" loading="lazy"><div><span>${esc(g.tag||'Juegos y recargas')}</span><h1>${esc(g.name)}</h1><small>Selecciona el tipo de producto y comprueba tu región</small></div></header></div><div class="shop-offers-intro">${PORTAL_MODE==='reseller'?'Compra directamente con el saldo USDT, CUP o SM de tu wallet. El precio se valida de nuevo en el servidor.':(!S.store.salesEnabled&&!S.store.cryptoBep20Enabled?'El catálogo está disponible para consulta. Los pagos todavía están desactivados: no transfieras dinero sin una factura o instrucciones confirmadas.':'Elige la región disponible y la oferta para introducir el ID de tu juego.')}</div><div class="rs-game-favorite-action">${favoriteGameButton(g,true)}</div>
 <div class="rs-game-product-tabs" role="group" aria-label="Tipo de producto">
 ${topupCount?`<button type="button" class="${currentKind==='topup'?'active':''}" data-game-product-kind="topup">Recargas <small>(${topupCount})</small></button>`:''}
 ${pinCount?`<button type="button" class="${currentKind==='pin'?'active':''}" data-game-product-kind="pin">Códigos PIN <small>(${pinCount})</small></button>`:''}
 </div>${regionPicker}<div class="offer-grid offer-grid-v4">${products.map(o=>`<article class="card offer-card offer-card-v4"><div class="offer-head-v4"><div class="offer-icon-v4"><img src="${esc(coverSrc(g))}" data-cover-id="${esc(g.id)}" alt="${esc(g.name)}" decoding="async"></div><div class="offer-info-v4"><span class="offer-eyebrow">${isPinOffer(o)?'PIN / CÓDIGO DIGITAL':'RECARGA DIRECTA'}</span><h3>${esc(o.name)}</h3><small>${esc(g.name)} · ${o.inStock?'Producto disponible':'Agotado temporalmente'}</small></div></div><div class="offer-content offer-content-v4">${customerPrices(o)}${PORTAL_MODE==='reseller'?`<div class="offer-actions-v4"><span class="muted small">+${Number(o.markupPercent||S.markupPercent)}% del proveedor</span><button class="btn btn-primary" data-reseller-buy="${esc(o.id)}" data-game="${esc(g.id)}" ${o.inStock!==false?'':'disabled'}>Comprar con wallet</button></div>`:CATALOG_ONLY?'<div class="offer-actions-v4"><span class="muted small">Catálogo informativo · consulta disponibilidad antes de comprar</span></div>':`<div class="offer-actions-v4"><button class="btn btn-outline" data-add-cart="${esc(o.id)}" data-game="${esc(g.id)}" ${o.purchasable&&o.inStock!==false?"":"disabled"}>Añadir al carrito</button><button class="btn btn-primary" data-buy="${esc(o.id)}" data-game="${esc(g.id)}" ${o.purchasable&&o.inStock!==false?"":"disabled"}>Comprar ahora</button></div>`}</div></article>`).join('')}</div>${!products.length?`<div class="card empty"><h3>Sin ofertas publicadas</h3><p>Vuelve más tarde para consultar las recargas disponibles.</p></div>`:''}<div class="mt"><button class="btn btn-ghost" data-href="/catalogo">← Volver al catálogo</button></div>`}
function cartPage(){
 const items=cartEntries();
 if(!items.length)return pagehead('TU CARRITO','Todavía no has añadido ofertas','Explora los juegos y agrega las recargas que quieras comprar.')+'<div class="card empty"><div class="empty-icon">'+icon('cart')+'</div><h3>Tu carrito está vacío</h3><p>Cuando añadas una oferta, aparecerá aquí.</p><button class="btn btn-primary" data-href="/catalogo">Explorar juegos</button></div>';
 const rows=items.map(({g,o})=>{const available=!!S.store.salesEnabled&&o.purchasable&&o.inStock!==false;return '<article class="card cart-item"><div class="cart-item-art"><img src="'+esc(coverSrc(g))+'" alt="'+esc(g.name)+'"></div><div class="cart-item-main"><small>'+esc(g.name)+'</small><strong>'+esc(o.name)+'</strong>'+customerPrices(o)+(available?'':'<span class="muted small">Esta oferta ya no admite pedidos.</span>')+'</div><div class="cart-item-actions"><button class="btn btn-primary btn-sm" data-cart-buy="'+esc(o.id)+'" data-game="'+esc(g.id)+'" '+(available?'':'disabled')+'>Comprar</button><button class="btn btn-outline btn-sm" data-cart-remove="'+esc(o.id)+'">Quitar</button></div></article>'}).join('');
 return pagehead('TU COMPRA','Carrito de compra',items.length+' '+(items.length===1?'oferta guardada':'ofertas guardadas')+'. Cada recarga se tramita como un pedido independiente.')+'<div class="cart-list">'+rows+'</div><div class="cart-footer"><p class="muted">Cada artículo solicita su propio ID de jugador y comprobante para evitar mezclar cuentas o regiones.</p><button class="btn btn-ghost" id="clearCart" type="button">Vaciar carrito</button><button class="btn btn-outline" data-href="/catalogo">Seguir comprando</button></div>';
}
function steps(){
 const current=Math.min(4,Math.max(1,Number(S.step)||1));
 const labels=['Tu ID / PIN','Método','Pagar','Listo'];
 const hints=['Introduce el ID o confirma que es un PIN','Elige cómo pagar','Revisa el monto exacto y adjunta tu comprobante','Consulta el estado de tu pedido'];
 return `<section class="checkout-track-v14 purchase-steps-v22" role="group" aria-label="Paso ${current} de 4">
 <div class="checkout-track-head"><div class="checkout-track-title"><span>REFILLS SHOP · COMPRA SEGURA</span><strong>${labels[current-1]}</strong></div><span class="checkout-track-counter">${String(current).padStart(2,'0')} <small>/ 04</small></span></div>
 <div class="checkout-track-bar" role="progressbar" aria-label="Progreso de la compra" aria-valuemin="0" aria-valuemax="4" aria-valuenow="${current}"><span style="width:${current*25}%"></span></div>
 <div class="purchase-four-labels">${labels.map((v,i)=>`<span class="${i+1===current?'active':i+1<current?'done':''}"><b>${i+1}</b> ${v}</span>`).join('')}</div>
 <p class="purchase-stage-hint">${hints[current-1]}</p></section>`;
}

function payAmount(){const {o}=selection();if(!o)return {amount:0,currency:'CUP'};if(S.payment==='usdt_bep20')return {amount:o.usdt,currency:'USDT'};return S.payment==='mobile'?{amount:o.sm,currency:'SM'}:{amount:S.payment==='card'?o.card:o.cup,currency:'CUP'}}
function paymentName(id){return ({mobile:'ETECSA · Saldo móvil',wallet:'MiTransfer · Monedero',card:'Transfermóvil · CUP',usdt_bep20:'USDT · BEP-20'})[id]||id}
function sumBox(){const {g,o}=selection();if(!g||!o)return '';const amt=payAmount();return `<aside class="card checkout-summary purchase-summary-v5"><div class="purchase-summary-top"><span class="caps">TU PEDIDO</span><strong>${amt.currency==='USDT'?usdt(amt.amount):money(amt.amount)} <small>${esc(amt.currency)}</small></strong></div><div class="purchase-summary-main"><div class="purchase-summary-cover"><img src="${esc(coverSrc(g))}" alt="${esc(g.name)}" decoding="async"></div><div><small>${esc(g.name)}</small><strong>${esc(o.name)}</strong></div></div><div class="purchase-summary-rows"><div><span>Cuenta / jugador</span><strong>${S.playerId?esc(S.playerId):'Pendiente'}</strong></div>${S.playerName?`<div><span>Nombre verificado</span><strong>${esc(S.playerName)}</strong></div>`:''}<div><span>Método</span><strong>${esc(paymentName(S.payment))}</strong></div><div><span>Estado</span><strong>${S.store.salesEnabled&&o.purchasable?'Disponible para solicitud':'No disponible'}</strong></div></div><p class="purchase-summary-note">El pedido se registra cuando envías la captura. Administración verificará el pago antes de autorizar la recarga.</p></aside>`}
function recipient(label,value){return `<div class="recipient"><div><small>${esc(label)}</small><strong>${esc(value)}</strong></div><button class="btn btn-outline btn-sm" type="button" data-copy="${esc(value)}">Copiar</button></div>`}
function paymentFields(){
 if(S.idPreview||PREVIEW)return `<div class="purchase-preview-payment-v5"><div class="purchase-preview-seal-v5">${icon('shield')}</div><div><strong>Vista de prueba</strong><p>Esta pantalla solo permite revisar el recorrido. No transfieras dinero ni envíes comprobantes desde la vista previa.</p></div></div>`;
 if(['mobile','wallet','card'].includes(S.payment)&&(!S.paymentLease||Date.parse(S.paymentLease.expiresAt||'')<=Date.now()))return `<div class="notice warn">La reserva del destinatario venció o no está activa. Vuelve al paso anterior y selecciona el método para obtener datos de pago disponibles.</div>`;
 const c=S.store?.config||{};let instructions='';
 if(S.payment==='usdt_bep20')return `<div class="payment-instructions-v6 crypto-method-notice"><strong>USDT · BNB SMART CHAIN (BEP-20)</strong><p>El importe es <b>${usdt(payAmount().amount)} USDT</b>. La factura y su dirección individual se generarán cuando la pasarela esté conectada.</p>${S.store.cryptoBep20Enabled?'La confirmación será automática por blockchain.':'MÉTODO EN CONFIGURACIÓN. NO ENVÍES USDT.'}</div>`;
 if(S.payment==='mobile'){const r=S.paymentLease?.recipient||{};instructions=`<div class="payment-instructions-v6"><span class="payment-instructions-kicker">SALDO MÓVIL · ETECSA</span><strong>ENVÍA ${money(payAmount().amount)} SM</strong><p>Transfiere al trabajador conectado: ${esc(r.receiverName||'Refills Shop')}.</p></div>${recipient('NÚMERO DESTINO',r.receiverPhone||'')}<div class="field"><label>Número desde el que transferiste</label><input id="originPhone" type="tel" inputmode="numeric" maxlength="8" required pattern="[0-9]{8}" placeholder="Tu número de ocho dígitos" value="${esc(S.sourcePhone)}"></div>`}
 if(S.payment==='wallet'){const r=S.paymentLease?.recipient||{};instructions=r.receiverPhone?`<div class="payment-instructions-v6"><span class="payment-instructions-kicker">MITRANSFER · MONEDERO</span><strong>ENVÍA ${money(payAmount().amount)} CUP</strong><p>Transfiere al trabajador conectado: ${esc(r.receiverName||'Refills Shop')}.</p></div>${recipient('MONEDERO MITRANSFER',r.receiverPhone)}`:'<div class="notice warn">No hay una billetera disponible en este momento.</div>'}
 if(S.payment==='card'){const r=S.paymentLease?.recipient||{};instructions=`<div class="payment-instructions-v6"><span class="payment-instructions-kicker">TRANSFERMÓVIL · CUP</span><strong>ENVÍA ${money(payAmount().amount)} CUP</strong><p>Realiza la transferencia al trabajador conectado y conserva el comprobante.</p></div>${recipient('NÚMERO DE TARJETA',r.receiverAccount||'')}${recipient('NÚMERO DE CONFIRMACIÓN',r.confirmationPhone||'')}`}
 return `<div class="payment-detail-v6"><div class="payment-instructions-stack-v6">${instructions}</div></div>`;
}
function proofUploadV6(){if(S.payment==='usdt_bep20'||PREVIEW||S.idPreview)return '';return `<label class="proof-upload-v6"><span class="proof-upload-icon-v6">${icon('image')}</span><span class="proof-upload-copy-v6"><strong>SUBE LA CAPTURA DEL PAGO</strong><small>JPG, PNG o WEBP · Máximo 5 MB · cualquier resolución</small>${S.proof?`<small class="proof-selected-v6">Captura lista: ${esc(S.proofName||'comprobante')}</small>`:''}</span><input id="proofFile" type="file" accept="image/png,image/jpeg,image/webp" ${S.proof?'':'required'}></label><p class="payment-proof-note-v6">Tu solicitud quedará pendiente hasta que administración verifique el comprobante.</p>`;}
function paymentTotalV6(){const amount=payAmount();return `<div class="payment-total-v6"><div><small>IMPORTE DE ESTA OFERTA</small><strong>${amount.currency==='USDT'?usdt(amount.amount):money(amount.amount)} <small>${esc(amount.currency)}</small></strong></div><span>${esc(paymentName(S.payment))}</span></div>`;}


const PAYMENT_LOGOS_V5={
 mobile:{src:assetSrc('saldo-movil-etecsa.webp'),fallback:'etecsa.svg',kind:'etecsa'},
 wallet:{src:assetSrc('mitransfer-wallet.webp'),fallback:'mitransfer.svg',kind:'mitransfer'},
 card:{src:assetSrc('transfermovil-user.png'),fallback:'transfermovil.svg',kind:'transfermovil'},
 usdt_bep20:{src:assetSrc('usdt-bep20.svg'),fallback:'usdt-bep20.svg',kind:'bep20'}
};
function paymentChoicesV5(){
 const options=[['mobile','Saldo móvil','ETECSA · Saldo móvil'],['wallet','MiTransfer','Monedero digital'],['card','Transferencia CUP','Transfermóvil'],['usdt_bep20','USDT · BEP-20','BNB Smart Chain']].filter(x=>x[0]!=='usdt_bep20'||!isPinOffer(selection().o));
 return `<div class="payment-methods payment-methods-v5" role="radiogroup" aria-label="Método de pago">${options.map(([key,name,desc])=>{const logo=PAYMENT_LOGOS_V5[key],cfg=S.store?.config||{},methodEnabled=key==='usdt_bep20'?S.store.cryptoBep20Enabled:key==='mobile'?cfg.mobileEnabled!==false:key==='wallet'?cfg.walletEnabled!==false:cfg.cardEnabled!==false,disabled=!methodEnabled||(key==='usdt_bep20'?false:(!S.store.salesEnabled&&!S.idPreview&&!PREVIEW));return `<label class="payment-option payment-option-v5 ${S.payment===key?'active':''} ${disabled?'unavailable':''}"><input type="radio" name="payment" value="${key}" ${S.payment===key?'checked':''} ${disabled?'disabled':''} aria-label="${esc(name)}"><span class="payment-logo-v5 payment-logo-${logo.kind}" role="img" aria-label="${esc(name)}"><img src="${esc(logo.src)}" data-local-fallback="${esc(logo.fallback)}" alt="${esc(name)}" loading="lazy" decoding="async"></span><span class="payment-copy-v5"><strong>${esc(name)}</strong><small>${esc(disabled?'No habilitado para cobros':desc)}</small></span><span class="payment-pick-v5" aria-hidden="true"></span></label>`}).join('')}</div>`;
}


function liveOrderState(o){
 const status=String(o?.status||'pending'),paid=o?.paymentStatus==='paid';
 const rejected=['rejected','failed'].includes(status),completed=status==='completed';
 const current=completed?4:rejected?0:status==='processing'||status==='partially_completed'?3:paid?2:1;
 const names=['Solicitud registrada','Pago verificado','En proceso','Completado'];
 return `<div class="purchase-order-tracker-v22" aria-live="polite">
 <div class="purchase-order-head-v22"><span>SEGUIMIENTO DEL PEDIDO</span><strong>${rejected?'Rechazado o fallido':completed?'Completado':status==='processing'?'En proceso':paid?'Pago verificado':'Pendiente de pago por verificar'}</strong></div>
 <div class="purchase-order-milestones-v22">${names.map((name,i)=>`<div class="${!rejected&&i<current?'complete':''} ${!rejected&&i===current-1?'current':''}"><i aria-hidden="true"></i><span>${name}</span></div>`).join('')}</div>
 <p>${rejected?'Contacta con soporte y facilita tu código de pedido.':completed?'La entrega aparece completada.':'Administración debe verificar tu comprobante antes de enviar la recarga.'}</p>
 </div>`;
}
async function refreshCurrentOrder(quiet=false){
 if(!S.user||!S.lastOrder?.code||PORTAL_MODE==='reseller')return;
 try{
  const data=await api('/api/orders',{auth:true});
  const own=(data.orders||[]).find(x=>x.code===S.lastOrder.code);
  if(!own)return;
  const changed=own.status!==S.lastOrder.status||own.paymentStatus!==S.lastOrder.paymentStatus;
  S.lastOrder={...S.lastOrder,...own};
  if(changed&&S.step===4){render();if(!quiet)notify('Estado del pedido actualizado.')}
  if(!quiet&&!changed)notify('El estado del pedido no ha cambiado.');
 }catch(e){if(!quiet)notify('No se pudo consultar el pedido: '+e.message)}
}
setInterval(()=>{if(!PREVIEW&&S.ready&&S.step===4&&S.route==='/checkout'&&S.lastOrder&&document.visibilityState==='visible')void refreshCurrentOrder(true)},30000);

function checkout(){
 const {g,o}=selection();
 if(!g||!o)return `${pagehead('COMPRA','Selecciona una oferta primero')}<button class="btn btn-primary" data-href="/catalogo">Ver juegos</button>`;
 if(PREVIEW||!S.store?.salesEnabled||!o.purchasable||o.inStock===false)return `${pagehead('PEDIDOS NO DISPONIBLES','Esta oferta no admite compras reales ahora mismo.','Vuelve al catálogo y selecciona una oferta habilitada.')}<button class="btn btn-outline" data-href="/catalogo">Volver al catálogo</button>`;
 if(!S.idPreview&&!S.user&&!PREVIEW){try{sessionStorage.setItem('rs_checkout_return',checkoutPaths[S.step]||checkoutPaths[1])}catch{}return `${pagehead('TU CUENTA','Inicia sesión para comprar','Regístrate o entra a tu cuenta para continuar con esta oferta.')}<button class="btn btn-primary" data-href="/cuenta">Continuar a mi cuenta</button>`;}
 if(!S.idPreview&&S.user&&!S.profile){try{sessionStorage.setItem('rs_checkout_return',checkoutPaths[S.step]||checkoutPaths[1])}catch{}return profilePage(true);}
 const infos=[null,['01 / DESTINATARIO','Datos del jugador','Completa el ID y los datos que necesita este juego.'],['02 / MÉTODO','Selecciona cómo pagar','Elige el método que prefieras entre los disponibles.'],['03 / PAGO','Datos de pago','Revisa el destinatario, paga el importe exacto y adjunta tu captura.'],['04 / ESTADO','Estado de tu pedido','Consulta el código y el seguimiento de tu solicitud.']];
 const meta=infos[S.step]||infos[1];let form='';
 if(S.step===1)form=`<form id="playerForm" class="purchase-form-v5 purchase-form-v6"><div class="purchase-panel-head-v5"><div class="purchase-mini-icon-v5">${icon('game')}</div><div><span class="purchase-kicker-v5">DESTINATARIO</span><h2>${isPinOffer(o)?'Código PIN digital':'¿Dónde enviamos la recarga?'}</h2><p>${isPinOffer(o)?'Comprueba la región del PIN antes de continuar.':'Comprueba el ID y el servidor antes de continuar.'}</p></div></div><div class="purchase-game-row-v5"><img src="${esc(coverSrc(g))}" alt="${esc(g.name)}"><div><strong>${esc(g.name)}</strong><small>${esc(o.name)}</small></div></div><div class="purchase-fields-v5">${targetForm(o)}</div><div class="purchase-form-actions-v5"><button type="button" class="btn btn-outline" data-href="/juegos/${encodeURIComponent(g.id)}">Volver a ofertas</button><button type="submit" class="btn btn-primary">Continuar al pago ${icon('arrow')}</button></div></form>`;
 if(S.step===2)form=`<form id="methodForm" class="purchase-form-v5 purchase-form-v6 purchase-method-v22"><div class="purchase-panel-head-v5"><div class="purchase-mini-icon-v5">${icon('wallet')}</div><div><span class="purchase-kicker-v5">PASO 02 · MÉTODO DE PAGO</span><h2>¿Cómo quieres pagar?</h2><p>Elige solo un método disponible. Los datos de transferencia aparecerán en la siguiente pantalla.</p></div></div>${paymentChoicesV5()}<div class="purchase-method-note-v22">${icon('shield')} Nunca transfieras dinero a una cuenta distinta de la mostrada en el paso siguiente.</div><div class="purchase-form-actions-v5"><button type="button" class="btn btn-outline" data-step="1">Volver al ID</button><button type="submit" class="btn btn-primary">Continuar a los datos de pago ${icon('arrow')}</button></div></form>`;
 if(S.step===3)form=`<form id="paymentForm" class="purchase-form-v5 purchase-form-v6"><div class="purchase-panel-head-v5"><div class="purchase-mini-icon-v5">${icon('wallet')}</div><div><span class="purchase-kicker-v5">PAGO SEGURO</span><h2>Confirma los datos de pago</h2><p>Transfiere el importe exacto y adjunta el comprobante antes de enviar tu solicitud.</p></div></div>${paymentTotalV6()}<div class="purchase-selected-method-v22"><span>MÉTODO ELEGIDO</span><strong>${esc(paymentName(S.payment))}</strong><button type="button" class="btn btn-outline btn-sm" data-step="2">Cambiar</button></div><div id="paymentDynamic" class="purchase-payment-detail-v5">${paymentFields()}</div>${proofUploadV6()}<label class="checkbox-line purchase-confirm-checkbox-v5"><input id="confirmOrder" type="checkbox"><span id="confirmOrderText">Confirmo que realicé el pago indicado y que la captura corresponde a esta solicitud.</span></label><div class="purchase-form-actions-v5"><button type="button" class="btn btn-outline" data-step="2">Cambiar método</button><button type="submit" class="btn btn-primary" id="${S.payment==='usdt_bep20'?'createCryptoInvoice':'sendOrder'}">${S.payment==='usdt_bep20'?'Crear factura BEP-20':'Enviar solicitud'} ${icon('arrow')}</button></div><p class="payment-submit-note-v6">Los pagos con captura permanecen pendientes hasta la verificación del administrador.</p></form>`;
 if(S.step===4&&S.lastOrder){const order=S.lastOrder;if(S.payment==='usdt_bep20'&&S.cryptoInvoice){const inv=S.cryptoInvoice;form=`<section class="purchase-done-v5 purchase-crypto-done-v5"><div class="purchase-done-icon-v5">${icon('shield')}</div><span class="purchase-kicker-v5">USDT · BEP-20</span><h2>Factura generada</h2><p>Utiliza únicamente BNB Smart Chain para transferir USDT.</p><div class="crypto-invoice-amount"><small>Importe exacto</small><strong>${Number(inv.amount||0).toLocaleString('es-ES',{maximumFractionDigits:8})} USDT</strong></div><div class="crypto-invoice-address"><small>Dirección de la factura</small><code>${esc(inv.address||'Sin confirmar')}</code><button class="btn btn-outline btn-sm" data-copy="${esc(inv.address||'')}">Copiar dirección</button></div><div class="crypto-invoice-status" id="cryptoInvoiceStatus" role="status">Estado: ${esc(inv.status||'waiting')} · BEP-20</div><p class="muted small">Referencia: ${esc(order.code)}. No repitas el envío si la confirmación tarda.</p><div class="purchase-form-actions-v5"><button class="btn btn-outline" id="checkCryptoInvoice" type="button">Actualizar estado</button><button class="btn btn-primary" data-href="/pedidos">Mis pedidos</button></div></section>`;}else{form=`<section class="rs-done-v24" role="status"><div class="rs-done-hero-v24"><div class="rs-done-icon-v24">${icon('check')}</div><span>SOLICITUD ENVIADA</span><h2>¡Pedido registrado!</h2><p>Recibimos tu comprobante. Administración verificará el pago antes de entregar la recarga.</p></div><div class="rs-done-summary-v24"><div><small>CÓDIGO DE PEDIDO</small><strong>${esc(order.code)}</strong><button type="button" class="btn btn-outline btn-sm" data-copy="${esc(order.code)}">Copiar código</button></div><div><small>ESTADO ACTUAL</small><strong>${order.status==='completed'?'Completado':order.paymentStatus==='paid'?'Pago verificado':'Pendiente de revisión'}</strong><span>Consulta los cambios desde Mis pedidos.</span></div></div>${liveOrderState(order)}<div class="rs-done-actions-v24"><button type="button" class="btn btn-primary" data-href="/pedidos">Ver mis pedidos</button><button type="button" class="btn btn-outline" id="refreshCurrentOrder">Actualizar estado</button><button type="button" class="btn btn-ghost" data-href="/catalogo">Volver al catálogo</button>${S.orderWhatsAppUrl?`<a class="btn btn-ghost" href="${esc(S.orderWhatsAppUrl)}" target="_blank" rel="noopener noreferrer">WhatsApp (opcional)</a>`:''}</div></section>`;}}
 else if(S.step===4){form=`<section class="purchase-done-v5"><div class="purchase-done-icon-v5">${icon('shield')}</div><span class="purchase-kicker-v5">VISTA DE PRUEBA</span><h2>Recorrido de compra</h2><p>La vista previa no registra pedidos ni acepta transferencias. Inicia sesión y utiliza el sitio publicado para realizar una solicitud real cuando las ventas estén habilitadas.</p><button class="btn btn-primary" data-href="/catalogo">Volver al catálogo</button></section>`;}
 return `<section class="checkout checkout-v5 checkout-v6"><header class="purchase-heading-v5"><div><span class="purchase-overline-v5">REFILLS SHOP / ${meta[0]}</span><h1>${meta[1]}</h1><p>${meta[2]}</p></div><div class="purchase-heading-game-v5"><img src="${esc(coverSrc(g))}" alt="${esc(g.name)}"><span>${esc(g.name)}</span></div></header>${steps()}<div class="purchase-layout-v5"><div class="card checkout-form purchase-main-v5">${form}</div>${S.step<4?sumBox():''}</div></section>`;
}

const COUNTRY_OPTIONS=[['+53','Cuba +53'],['+1','EE. UU. / Canadá +1'],['+52','México +52'],['+57','Colombia +57'],['+58','Venezuela +58'],['+34','España +34'],['+54','Argentina +54'],['+55','Brasil +55'],['+56','Chile +56'],['+51','Perú +51'],['+593','Ecuador +593'],['+507','Panamá +507'],['+1','Rep. Dominicana / Caribe +1'],['+44','Reino Unido +44'],['+33','Francia +33'],['+49','Alemania +49'],['+39','Italia +39'],['+351','Portugal +351'],['+91','India +91'],['+86','China +86'],['+81','Japón +81'],['+971','Emiratos +971'],['+598','Uruguay +598'],['+595','Paraguay +595'],['+591','Bolivia +591'],['+506','Costa Rica +506'],['+503','El Salvador +503'],['+502','Guatemala +502'],['+504','Honduras +504'],['+505','Nicaragua +505'],['+509','Haití +509'],['+41','Suiza +41'],['+31','Países Bajos +31'],['+32','Bélgica +32'],['+353','Irlanda +353'],['+61','Australia +61'],['+64','Nueva Zelanda +64'],['+81','Japón +81']];
function internationalPhoneFromForm(f){const code=String(f.elements.countryCode?.value||'').trim();const local=String(f.elements.phone?.value||'').replace(/[^0-9]/g,'');if(!/^\+[1-9][0-9]{0,2}$/.test(code)||local.length<5||local.length>12)throw Error('Introduce un prefijo internacional y un teléfono válido.');if(code==='+53'&&!/^[56][0-9]{7}$/.test(local))throw Error('Para Cuba, escribe 8 dígitos y empieza por 5 o 6.');if(code==='+1'&&local.length!==10)throw Error('Para +1, escribe un número de 10 dígitos.');const digits=code.slice(1)+local;if(digits.length<8||digits.length>15)throw Error('Revisa el número y el prefijo internacional.');return code+local}
function aliasForInternationalPhone(phone){const digits=String(phone).replace(/[^0-9]/g,'');return (digits.startsWith('53')&&digits.length===10?'cu':'tel')+digits+'@refillshop.pages.dev'}
function authWelcome(){const registering=PORTAL_MODE==='reseller'?false:S.phoneRegister;return `<section class="auth-shell"><div class="auth-content auth-clean"><div class="auth-top"><span class="auth-line"></span><span class="caps">ACCESO SEGURO</span></div><h1>${registering?'Crea tu':'Entra a tu'} <span>cuenta</span></h1><p class="auth-lead">${PORTAL_MODE==='reseller'?'Acceso exclusivo para revendedores con un plan activo. Inicia sesión con tu cuenta autorizada.':'Regístrate desde cualquier país con tu teléfono y contraseña. No necesitas un correo electrónico.'}</p>${PORTAL_MODE==='reseller'?'':`<div class="phone-auth-switch"><button type="button" id="chooseRegister" class="${registering?'active':''}">Crear cuenta</button><button type="button" id="chooseLogin" class="${!registering?'active':''}">Iniciar sesión</button></div>`}<form id="phoneAuthForm" class="fields phone-auth-form">${registering?`<div class="field"><label for="phoneName">Nombre completo</label><input id="phoneName" name="fullName" autocomplete="name" minlength="2" maxlength="90" required placeholder="Tu nombre"></div>`:''}<div class="field"><label for="countryCode">País o prefijo internacional</label><select id="countryCode" name="countryCode" required class="phone-country-select"><option value="" disabled selected>Selecciona tu país</option>${COUNTRY_OPTIONS.map(([val,label])=>`<option value="${esc(val)}">${esc(label)}</option>`).join('')}</select><p class="muted small">Selecciona el país donde está registrado tu número.</p></div><div class="field"><label for="phoneNumber">Número de teléfono (sin prefijo)</label><input id="phoneNumber" name="phone" type="tel" inputmode="tel" autocomplete="tel-national" minlength="5" maxlength="18" required placeholder="Tu número de teléfono"></div><div class="field"><label for="phonePassword">Contraseña</label><input id="phonePassword" name="password" type="password" autocomplete="${registering?'new-password':'current-password'}" minlength="${registering?'10':'1'}" maxlength="72" required placeholder="${registering?'Al menos 10 caracteres, letras y números':'Tu contraseña'}"></div>${registering?`<input class="honeypot" name="website" tabindex="-1" autocomplete="off" aria-hidden="true"><p class="auth-hint auth-hint-compact">Tu cuenta quedará asociada al número internacional que indiques. El equipo podrá contactarte para confirmar que reconoces el registro.</p>`:''}<label class="rs-remember-v24"><input type="checkbox" name="rememberProfile" ${rememberProfileEnabled()?'checked':''}><span><strong>Recordar perfil</strong><small>Entrar directamente en este dispositivo mientras tu sesión siga activa</small></span></label><button type="submit" class="btn btn-primary btn-wide" ${PREVIEW?'disabled':''}>${registering?'Crear mi cuenta':'Entrar a mi cuenta'}</button></form>${!registering&&PORTAL_MODE!=='reseller'?'<p class="auth-hint"><strong>¿Olvidaste tu contraseña?</strong> Contacta con soporte desde la sección Contacto para verificar tu identidad y recuperar el acceso.</p>':''}${S.google?`<div class="auth-separator">o también</div><button type="button" class="google-btn auth-google" id="startGoogle"><img src="${PREVIEW?window.RS_PREVIEW_GOOGLE:asset('google-g.svg')}" width="25" height="25" alt=""> <span>Continuar con Google</span></button>`:''}${PORTAL_MODE==='reseller'?'':`<div class="auth-guest-entry"><button class="btn btn-outline btn-wide" data-href="/inicio">Explorar tienda sin registrarme ${icon('arrow')}</button><p>Puedes explorar desde cualquier país. Las formas de pago actuales son para Cuba; nuevos métodos internacionales estarán disponibles cuando se habiliten.</p></div>`}</div></section>`}

function profilePage(onboarding=false){if(!S.user)return authWelcome();const p=S.profile;return `<section class="card profile-card">${pagehead('PERFIL',p?'Tu cuenta Refills Shop':'Termina tu registro',p?'Estos datos se guardan en la base de datos.':'Último paso: escribe tu nombre y teléfono de contacto.')}<form id="profileForm" class="fields"><div class="field"><label>Nombre completo</label><input name="fullName" required minlength="2" maxlength="90" autocomplete="name" value="${esc(p?.fullName||'')}" placeholder="Nombre del titular"></div><div class="field"><label>Teléfono de contacto (con prefijo, p. ej. +5351234567)</label><input name="phone" required type="tel" inputmode="tel" minlength="8" maxlength="19" ${S.user?.user_metadata?.signup_source==='phone_password'?'readonly title="El número de acceso se cambia por soporte"':''} value="${esc(p?.phone||'')}" placeholder="+5351234567"></div><button class="btn btn-primary btn-wide" type="submit">Guardar y continuar →</button></form>${(S.user?.app_metadata?.role==='refills_admin'||S.staffAccess?.active)?'<button class="btn btn-primary btn-wide mt2" type="button" id="openAdminPanel">Abrir panel de administración →</button>':''}${p&&S.user?.user_metadata?.signup_source==='phone_password'?`<details class="rs-account-security"><summary>Seguridad de mi cuenta · Cambiar contraseña</summary><form id="myPasswordForm" class="fields"><label class="field">Nueva contraseña<input name="password" type="password" minlength="10" maxlength="72" autocomplete="new-password" required></label><label class="field">Confirmar contraseña<input name="confirmPassword" type="password" minlength="10" maxlength="72" autocomplete="new-password" required></label><button class="btn btn-primary btn-wide" type="submit">Actualizar mi contraseña</button></form></details>`:''}${p?`<nav class="rs-profile-quicklinks" aria-label="Accesos de mi cuenta"><button class="btn btn-outline" type="button" data-href="/pedidos">Mis pedidos ${icon('arrow')}</button><button class="btn btn-outline" type="button" data-href="/carrito">Mi carrito ${icon('arrow')}</button><button class="btn btn-outline" type="button" data-href="/contacto">Soporte y ayuda ${icon('arrow')}</button><button class="btn btn-outline" type="button" data-href="/privacidad">Privacidad ${icon('arrow')}</button></nav>`:''}${p?`<button class="btn btn-ghost btn-wide mt2" id="logout">Cerrar sesión</button>`:''}</section>`}
function account(){return S.user?profilePage():authWelcome()}
function statusName(s){return ({pending:'Pendiente de verificación',processing:'Procesando',completed:'Completado',rejected:'Rechazado',uploading:'En preparación'})[s]||s}
function requestOrderHelp(code){
 const o=(S.orders||[]).find(row=>row.code===code);
 if(!o)return notify('Este pedido no está disponible en tu cuenta.');
 const c=S.store?.config||{};
 const message=`Hola, necesito ayuda con mi pedido ${o.code} de ${o.game}. El estado que aparece en mi cuenta es "${statusName(o.status)}". Quiero consultar mi caso.`;
 const digits=String(c.supportWhatsapp||'').replace(/\D/g,'');
 if(/^[1-9][0-9]{7,14}$/.test(digits)){
  const url='https://wa.me/'+digits+'?text='+encodeURIComponent(message);
  const link=document.createElement('a');link.href=url;link.target='_blank';link.rel='noopener noreferrer';
  document.body.appendChild(link);link.click();link.remove();
  return;
 }
 const email=String(c.supportEmail||'').trim();
 if(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)){
  const url='mailto:'+encodeURIComponent(email)+'?subject='+encodeURIComponent('Ayuda con pedido '+o.code)+'&body='+encodeURIComponent(message);
  window.location.href=url;
  return;
 }
 route('/contacto');
 notify('El administrador aún no ha configurado WhatsApp o correo. Consulta los datos de contacto de la tienda.');
}
function customerHelpFAQ(){
 const items=[
  ['¿Cómo compruebo el precio correcto?','Abre el juego y selecciona la oferta. Verás los importes publicados para SM, CUP y USDT. El importe definitivo se confirma al iniciar la compra; no pagues usando capturas antiguas.'],
  ['¿Qué hago si mi pedido aparece pendiente?','Entra en Mis pedidos y abre el código correspondiente. Pendiente no significa que el pago haya sido verificado. No repitas la transferencia sin consultar primero.'],
  ['¿Qué significa «Procesando»?','La solicitud está en trámite. La entrega depende de la comprobación del pago y del proveedor; no presupongas que ya se completó.'],
  ['¿Qué hago si escribí mal mi ID o región?','Contacta cuanto antes con soporte e indica el código del pedido. La corrección no puede garantizarse una vez que el proveedor haya procesado la recarga.'],
  ['¿Puedo recuperar mi contraseña?','Si ya tienes sesión, entra en Mi cuenta y usa la opción de cambiar contraseña. Si no puedes entrar, contacta con soporte y verifica que eres el titular. Nunca envíes tu contraseña por mensajes.'],
  ['¿Puedo comprar sin tener cuenta?','Puedes explorar el catálogo sin iniciar sesión. Para enviar un pedido y consultar su seguimiento, tendrás que acceder a tu cuenta.']
 ];
 return `<div class="rs-help-faq">${items.map(([title,body])=>`<details><summary>${esc(title)}</summary><p>${esc(body)}</p></details>`).join('')}</div>`;
}
function homeSupportPromo(){
 return `<section class="rs-help-promo"><div><span class="caps">AYUDA Y SEGURIDAD</span><h2>¿Primera compra o tienes un pedido pendiente?</h2><p>Consulta cómo funciona el pago, revisa los estados de tus pedidos y contacta con soporte sin repetir una transferencia.</p></div><div class="rs-help-promo-actions"><button type="button" class="btn btn-primary" data-href="/contacto">Centro de ayuda ${icon('arrow')}</button><button type="button" class="btn btn-outline" data-href="/pedidos">Mis pedidos</button></div></section>`;
}
function orderCard(o,admin=false){
 const status=esc(o.status),label=o.status==='pending'&&o.paymentStatus==='paid'?'Pago verificado · pendiente de entrega':statusName(o.status);
 const created=new Date(o.created),dateText=Number.isNaN(created.getTime())?'':created.toLocaleString('es-ES',{dateStyle:'short',timeStyle:'short'});
 return `<article class="card order-card order-card-v2">
  <div class="order-card-v2-top"><span class="order-code">PEDIDO ${esc(o.code)}</span><span class="state-pill ${status}">${esc(label)}</span></div>
  <div class="order-card-v2-main"><div class="order-card-v2-product"><strong>${esc(o.game)}</strong><span>${esc(o.offer)}</span></div><div class="order-card-v2-price">${money(o.amount)} <small>${esc(o.currency)}</small></div></div>
  <div class="order-card-v2-meta"><span>${esc(paymentName(o.method))}</span>${admin?`<span>ID · ${esc(o.playerId||'—')}</span><span class="rs-admin-contact-v24"><strong>${esc(o.customerName||'Sin nombre registrado')}</strong> · ${esc(o.customerPhone||'Sin teléfono')}</span>${o.method==='mobile'?`<span class="rs-admin-contact-v24">Transfirió desde: <strong>${esc(o.sourcePhone||'No informado')}</strong></span>`:''}`:''}<span>${esc(dateText)}</span></div>
  <div class="order-card-v2-actions">${o.method==='usdt_bep20'&&!admin?`<button type="button" class="btn btn-outline btn-sm" data-crypto-detail="${esc(o.code)}">Factura BEP-20</button>`:''}<button class="btn btn-primary btn-sm" data-detail="${esc(o.code)}" ${admin?'data-admin="1"':''}>Ver pedido</button>${admin&&o.kind==='pin'&&o.paymentStatus==='paid'&&['pending','processing'].includes(o.status)?`<button class="btn btn-outline btn-sm" data-pin-assign="${esc(o.code)}">Entregar PIN</button>`:''}${!admin&&o.kind==='pin'&&o.status==='completed'?`<button class="btn btn-primary btn-sm" data-pin-reveal="${esc(o.code)}">Ver PIN</button>`:''}${!admin?`<button type="button" class="btn btn-outline btn-sm" data-copy="${esc(o.code)}">Copiar código</button><button type="button" class="btn btn-outline btn-sm" data-support-order="${esc(o.code)}">Pedir ayuda</button>`:''}</div>
 </article>`;
}

function orders(){if(!S.user&&!PREVIEW)return `${pagehead('MIS PEDIDOS','Inicia sesión para ver tus compras')}<button class="btn btn-primary" data-href="/cuenta">Continuar</button>`;let list=S.orders.filter(o=>(S.filter==='all'||o.status===S.filter)&&(!S.search||o.code.toLowerCase().includes(S.search.toLowerCase())||(o.game+' '+o.offer).toLowerCase().includes(S.search.toLowerCase())));return `${pagehead('SEGUIMIENTO','Mis pedidos','Revisa el estado de tus solicitudes y abre cada pedido para ver sus datos.') }<div class="orders-notification-row"><button type="button" class="btn btn-outline btn-sm" id="enableClientOrderNotifications">Activar avisos de entrega</button></div><div class="order-filters">${[['all','Todos'],['pending','Pendientes'],['processing','Procesando'],['completed','Completados'],['rejected','Rechazados']].map(([k,v])=>`<button class="chip ${S.filter===k?'active':''}" data-filter="${k}">${v}</button>`).join('')}</div><label class="search-field mb"><span>${icon('search')}</span><input id="orderSearch" value="${esc(S.search)}" placeholder="Buscar por código o juego"></label>${list.length?`<div class="order-list">${list.map(x=>orderCard(x)).join('')}</div>`:`<div class="card empty"><h3>No hay pedidos en esta sección</h3><p>Los pedidos enviados desde tu cuenta aparecerán aquí automáticamente.</p><button class="btn btn-primary" data-href="/catalogo">Buscar juegos →</button></div>`}`}

function resellerEquivalent(price){
 const rate=Number(S.resellerRates?.buySmPerUsdt||350),cup=Number(S.resellerRates?.cupPerSm||3);
 return {usdt:Number(price||0),sm:Math.ceil(Number(price||0)*rate),cup:Math.ceil(Number(price||0)*rate*cup)};
}
function resellerTierCard(t){
 const active=S.planTier===t.tier,eq=resellerEquivalent(t.priceUsdt);
 return `<article class="rs12-tier-card ${active?'is-active':''}">
  <div class="rs12-tier-top"><span>${esc(t.name)}</span><strong>${t.tier==='free'?'GRATIS':String(Number(t.days||15))+' DÍAS'}</strong></div>
  <div class="rs12-tier-markup">+${Number(t.markupPercent)}<small>% proveedor</small></div>
  <div class="rs12-tier-price">${t.tier==='free'?'Sin costo':usdt(t.priceUsdt)+' USDT'}<small>${t.tier==='free'?'Sin vencimiento':money(eq.sm)+' SM · '+money(eq.cup)+' CUP'}</small></div>
  <ul><li>Precios del proveedor con +${Number(t.markupPercent)}%</li><li>${t.refresh==='daily_mini'?'Mini actualización diaria':'Actualización diaria'} de precios</li><li>Wallet USDT, CUP y SM</li></ul>
  ${active?'<span class="rs12-current-plan">Tu plan actual</span>':t.tier==='free'?'<span class="muted small">Incluido sin pagos</span>':`<button type="button" class="btn btn-primary btn-wide" data-subscribe-tier="${t.tier}">Activar ${esc(t.name)}</button>`}
 </article>`;
}
function resellerDepositPanel(){
 const i=S.walletInstructions||{},usdtInfo=i.USDT||{},cupInfo=i.CUP||{},smInfo=i.SM||{};
 const rows=(S.resellerDeposits||[]).slice(0,8).map(d=>`<div class="rs12-deposit-row"><div><strong>${esc(d.currency)} · ${money(d.amount)}</strong><small>${new Date(d.createdAt).toLocaleString('es-ES')}</small></div><span class="state-pill ${d.status==='approved'?'completed':d.status==='rejected'?'rejected':'pending'}">${esc(d.status==='approved'?'Acreditado':d.status==='rejected'?'Rechazado':'En revisión')}</span></div>`).join('');
 return `<section class="card pad rs12-wallet-panel">
  <div class="rs12-section-heading"><div><span class="caps">WALLET MULTIMONEDA</span><h2 class="section-title">Recargar saldo</h2><p class="muted">Las recargas CUP, SM y USDT se acreditan después de que administración verifique el comprobante.</p></div></div>
  <div class="rs12-wallet-balances">
   <div><small>USDT</small><strong>${usdt(S.walletBalances?.USDT||0)}</strong></div>
   <div><small>SALDO SM</small><strong>${money(S.walletBalances?.SM||0)}</strong></div>
   <div><small>CUP</small><strong>${money(S.walletBalances?.CUP||0)}</strong></div>
  </div>
  <div class="rs12-wallet-instructions">
   <article><strong>USDT · ${esc(usdtInfo.network||'BEP-20')}</strong><code>${esc(usdtInfo.address||'Dirección pendiente de configurar')}</code><small>Envía únicamente USDT por la red indicada. Administración verificará la transferencia.</small></article>
   <article><strong>Transfermóvil · CUP</strong><code>${esc(cupInfo.destination||'Tarjeta pendiente de configurar')}</code><small>Transfiere el importe exacto en CUP.</small></article>
   <article><strong>ETECSA · Saldo móvil</strong><code>${esc(smInfo.destination||'Número pendiente de configurar')}</code><small>Transfiere el importe exacto en SM e indica el número desde el que enviaste.</small></article>
  </div>
  <form id="resellerWalletDepositForm" class="fields rs12-wallet-form">
   <div class="field"><label>Moneda que vas a recargar</label><select name="currency" required><option value="USDT">USDT · BEP-20</option><option value="CUP">CUP · Transfermóvil</option><option value="SM">SM · Saldo móvil ETECSA</option></select></div>
   <div class="field"><label>Importe que deseas acreditar</label><input name="amount" type="number" min="0.01" step="0.01" required placeholder="Ej. 10"></div>
   <div class="field"><label>Número desde el que transferiste (obligatorio para SM)</label><input name="senderPhone" type="tel" inputmode="tel" maxlength="20" placeholder="Tu número de origen"></div>
   <div class="field"><label>Hash de la transferencia USDT (si corresponde)</label><input name="txHash" maxlength="66" placeholder="0x..."></div>
   <div class="field"><label>Comprobante de pago · máximo 5 MB</label><input name="proof" type="file" accept="image/jpeg,image/png,image/webp"><small>JPG, PNG o WEBP. No exigimos resolución mínima.</small></div>
   <button class="btn btn-primary btn-wide" type="submit">Enviar solicitud de recarga</button>
  </form>
  <div class="rs12-deposit-history"><h3>Mis recargas recientes</h3>${rows||'<p class="muted small">Todavía no has enviado solicitudes de recarga.</p>'}</div>
 </section>`;
}
function reseller(){
 const tiers=S.resellerTiers||[],active=tiers.find(t=>t.tier===S.planTier),date=S.expiry?new Date(S.expiry).toLocaleDateString('es-ES'):'Sin vencimiento';
 const games=S.store?.games||[];
 const daysLeft=S.expiry?Math.max(0,Math.ceil((new Date(S.expiry).getTime()-Date.now())/86400000)):null;
 const updated=S.resellerRates?.pricesUpdatedAt?new Date(S.resellerRates.pricesUpdatedAt).toLocaleString('es-ES'):'Pendiente de primera sincronización';
 return `${pagehead('PORTAL EXCLUSIVO','Centro de revendedores','Tus precios, suscripción y wallet en un solo lugar.')}
 <section class="rs12-account-strip"><div><span class="caps">PLAN ACTUAL</span><h2>${esc(active?.name||'Suscripción Gratis')}</h2><p>Margen aplicado sobre el costo real del proveedor: <strong>+${Number(S.markupPercent||7)}%</strong></p></div><div class="rs12-account-expiry"><small>VIGENCIA</small><strong>${esc(date)}</strong>${daysLeft!==null?`<small>${daysLeft===0?"Plan vencido o vence hoy":daysLeft===1?"Queda 1 día":"Quedan "+daysLeft+" días"}</small>`:""}</div></section>
 ${resellerDepositPanel()}
 <section class="rs12-plans-section"><div class="section-head"><div><span class="caps">TUS NIVELES</span><h2>Elige cómo quieres revender</h2><p class="muted">Las suscripciones pagadas se descuentan del saldo de tu wallet en la moneda que elijas.</p></div></div>
 <div class="rs12-tier-grid">${tiers.map(resellerTierCard).join('')}</div>
 <form id="resellerSubscribeForm" class="card pad rs12-subscribe-form"><div><span class="caps">RENOVAR O MEJORAR PLAN</span><h3>Confirmar suscripción</h3><p class="muted small">El precio se calcula con las tasas globales vigentes y se valida de nuevo en el servidor.</p></div>
 <div class="field"><label>Plan</label><select name="tier" required>${tiers.filter(t=>t.tier!=="free").map(t=>`<option value="${esc(t.tier)}">${esc(t.name)} · ${usdt(t.priceUsdt)} USDT / ${Number(t.days||15)} días · +${Number(t.markupPercent)}%</option>`).join("")}</select></div>
 <div class="field"><label>Pagar desde mi wallet</label><select name="currency" required><option value="USDT">USDT</option><option value="SM">Saldo SM</option><option value="CUP">CUP</option></select></div>
 <button class="btn btn-primary" type="submit">Confirmar y activar plan</button></form>
 <p class="rs12-price-updated">Última actualización de precios del proveedor: <strong>${esc(updated)}</strong>. Actualización automática diaria.</p></section>
 <section class="rs12-games-section"><div class="section-head"><div><span class="caps">CATÁLOGO DE REVENTA</span><h2>Juegos disponibles</h2></div><button class="btn btn-outline btn-sm" data-href="/catalogo">Ver catálogo completo</button></div>${games.length?cards(games.slice(0,4)):'<div class="card empty">No hay juegos publicados en este momento.</div>'}</section>`;
}
function resellerBuyPage(){
 const {g,o}=selection();if(!g||!o)return `${pagehead('COMPRA REVENDEDOR','Selecciona una oferta primero')}<button class="btn btn-primary" data-href="/catalogo">Volver al catálogo</button>`;
 const amount=Number(o.resellerUsdt||0),eq=resellerEquivalent(amount);
 return `${pagehead('PEDIDO CON WALLET','Confirmar recarga', 'El precio final se calcula según tu nivel y se descuenta del saldo seleccionado.')}
 <form id="resellerOrderForm" class="card pad rs12-order-form">
  <div class="rs12-order-product"><img src="${esc(coverSrc(g))}" alt="${esc(g.name)}"><div><small>${esc(g.name)}</small><strong>${esc(o.name)}</strong><span>Tu margen actual: +${Number(S.markupPercent||7)}%</span></div></div>
  <div class="rs12-order-price"><div><small>PRECIO FINAL</small><strong>${usdt(amount)} USDT</strong></div><div><small>EQUIVALENTE SM</small><strong>${money(eq.sm)} SM</strong></div><div><small>EQUIVALENTE CUP</small><strong>${money(eq.cup)} CUP</strong></div></div>
  <div class="rs12-player-fields"><span class="caps">DATOS DEL JUGADOR</span>${targetForm(o)}</div>
  <div class="field"><label>Moneda para descontar de tu wallet</label><select name="currency" required><option value="USDT">USDT · ${usdt(amount)}</option><option value="SM">SM · ${money(eq.sm)}</option><option value="CUP">CUP · ${money(eq.cup)}</option></select></div>
  <p class="muted small">La compra descontará el importe exacto de tu wallet. Si administración rechaza el pedido, el saldo se reembolsará automáticamente.</p>
  <button class="btn btn-primary btn-wide" type="submit" ${o.inStock===false?'disabled':''}>Confirmar pedido</button>
  <button class="btn btn-ghost btn-wide" type="button" data-href="/juegos/${encodeURIComponent(g.id)}">Volver a las ofertas</button>
 </form>`;
}
function resellerOrdersPage(){
 const rows=(S.resellerOrders||[]).map(o=>`<article class="card rs12-order-history-item"><div><span class="caps">PEDIDO ${esc(o.code)}</span><h3>${esc(o.game_name)} · ${esc(o.offer_name)}</h3><small>ID: ${esc(o.player_id)} · ${new Date(o.created_at).toLocaleString('es-ES')}</small></div><div class="rs12-order-history-total"><strong>${money(o.wallet_amount)} ${esc(o.wallet_currency)}</strong><span class="state-pill ${esc(o.status)}">${esc(o.status==='completed'?'Completado':o.status==='processing'?'Procesando':o.status==='rejected'?'Rechazado':'Pendiente de entrega')}</span></div></article>`).join('');
 return `${pagehead('HISTORIAL','Mis pedidos de revendedor','Consulta las compras realizadas desde tu wallet y el estado de cada entrega.')}
 <div class="rs12-orders-toolbar"><button class="btn btn-outline btn-sm" id="refreshResellerOrders">Actualizar pedidos</button><button class="btn btn-outline btn-sm" id="enableClientOrderNotifications">Activar avisos</button><button class="btn btn-primary btn-sm" data-href="/catalogo">Nueva compra</button></div>
 <div class="rs12-order-history">${rows||'<div class="card empty">Todavía no has realizado compras desde tu wallet.</div>'}</div>`;
}
function resellerAccessDenied(){return `${pagehead('ACCESO RESTRINGIDO','No se pudo activar tu cuenta','Vuelve a iniciar sesión para cargar tu plan gratuito.')}<section class="card pad"><p class="muted">Tu acceso al portal se configura automáticamente cuando entras con tu cuenta.</p><button class="btn btn-outline btn-wide" id="logout">Cerrar sesión</button></section>`}
function manualContactUrl(phone,channel,name){
 const digits=String(phone||'').replace(/[^0-9]/g,'');
 if(digits.length<8||digits.length>15)return null;
 const text=`Hola ${String(name||'').trim()||'cliente'}, desde Refills Shop queremos confirmar que reconoces el registro de una cuenta asociado a este número: ${phone}. ¿Confirmas que tú realizaste el registro? Responde SÍ o NO. Gracias.`;
 return channel==='whatsapp'?'https://wa.me/'+digits+'?text='+encodeURIComponent(text):'sms:+'+digits+'?body='+encodeURIComponent(text);
}
function adminCustomerCard(c){
 const phone=String(c.phone||''),status=c.reviewStatus||'pending';
 const label=({pending:'Nuevo · Sin contactar',contacted:'Contacto gestionado',confirmed:'Registro confirmado manualmente'})[status]||'Sin revisar';
 const valid=/^\+[1-9][0-9]{7,14}$/.test(phone);
 return `<article class="admin-client"><div class="admin-client-icon">${icon('shield')}</div><div class="admin-client-main"><strong>${esc(c.name||'Sin completar perfil')}</strong><small>${esc(phone||c.email||'Sin teléfono')} · ${c.createdAt?new Date(c.createdAt).toLocaleString('es-ES'):''}</small><span class="state-pill ${status==='confirmed'?'completed':'pending'}">${esc(label)}</span><small>${c.orders} pedidos · ${usdt(c.balanceUsdt)} USDT</small><small>Teléfono ${c.phoneVerified?'verificado por proveedor':'sin verificación técnica'}</small></div><div class="admin-contact-buttons"><button class="btn btn-outline btn-sm" data-contact="whatsapp" data-customer-id="${esc(c.id)}" ${valid?'':'disabled'}>WhatsApp</button><button class="btn btn-outline btn-sm" data-contact="sms" data-customer-id="${esc(c.id)}" ${valid?'':'disabled'}>SMS</button>${status==='pending'?`<button class="btn btn-ghost btn-sm" data-review="contacted" data-customer-id="${esc(c.id)}">Marcar contactado</button>`:''}${status!=='confirmed'?`<button class="btn btn-primary btn-sm" data-review="confirmed" data-customer-id="${esc(c.id)}">Confirmó que se registró</button>`:''}<button class="btn btn-ghost btn-sm" data-edit-customer="${esc(c.id)}">Editar</button><button class="btn btn-outline btn-sm" type="button" data-customer-access="${esc(c.id)}">Cambiar contraseña</button></div></article>`
}
function adminTabs(){const groups=[['GENERAL',[['/admin','Resumen'],['/admin/orders','Pedidos'],['/admin/fulfillment','Gestión de entregas']]],['CATÁLOGO',[['/admin/games','Juegos'],['/admin/offers','Crear ofertas'],['/admin/offer-list','Mis ofertas']]],['NEGOCIO',[['/admin/customers','Clientes'],['/admin/resellers','Revendedores'],['/admin/settings','Precios y tasas'],['/admin/integrations','Conexiones']]]];return `<nav class="admin-tabs" aria-label="Administración"><div class="adm-mobile-nav"><label for="adminMobileNav">Sección del panel</label><select id="adminMobileNav" aria-label="Ir a sección de administración">${groups.map(([name,tabs])=>`<optgroup label="${name}">${tabs.map(([url,t])=>`<option value="${url}" ${S.route===url?'selected':''}>${t}</option>`).join('')}</optgroup>`).join('')}</select></div><div class="adm-nav-brand">CENTRO DE CONTROL <small>REFILLS SHOP</small></div>${groups.map(([name,tabs])=>`<div class="adm-nav-group"><span class="adm-nav-label">${name}</span>${tabs.map(([url,t])=>`<button class="chip ${S.route===url?'active':''}" data-href="${url}" type="button">${t}</button>`).join('')}</div>`).join('')}<button class="chip adm-signout" id="logoutAdmin" type="button">Cerrar sesión</button></nav>`}
function adminLogin(){return `${pagehead('ACCESO RESERVADO','Administración','Ruta privada: /admin')}<section class="card profile-card"><div class="caps">PANEL ADM</div><h2>Acceso del administrador</h2><p class="muted">La administración real está protegida por Supabase. No usa una contraseña ADM compartida ni da acceso automáticamente a clientes registrados.</p>${!S.user?'<p class="notice warn">Inicia sesión con tu cuenta primero. El administrador debe tener permisos asignados en Supabase.</p><button type="button" class="btn btn-primary btn-wide" data-href="/cuenta">Iniciar sesión →</button>':'<form id="adminLoginForm" class="fields"><button type="submit" class="btn btn-primary btn-wide">Entrar al ADM con mi cuenta →</button><div id="adminError" class="notice error hide">Esta cuenta no tiene permiso de administrador.</div></form>'}</section>`}
function isPinProduct(p){const type=String(p?.productType||'').toLowerCase(),meta=(String(p?.category||'')+' '+String(p?.name||'')+' '+String(p?.sku||'')).toLowerCase();return ['gift_card','pin_code','pin','giftcard','gift_card_code','voucher','digital_code'].includes(type)||meta.includes(' pin')||meta.startsWith('pin')||meta.includes('gift card')||meta.includes('voucher')}
function adminPricePreview(){const item=S.coSelected;if(!item)return '<div class="notice">Busca y selecciona un producto real de Central One. Verás sus precios calculados automáticamente.</div>';const rate=Number(S.store?.config?.buySmPerUsdt||0),cupRate=Number(S.store?.config?.cupPerSm||0),profit=Number(S.coNewGain||0);const pinInfo=isPinProduct(item)?'<div class="notice warn">PIN digital · Se publica separado de las recargas. El administrador verificará el pago y asignará el código real desde el pedido. No es entrega automática del proveedor.</div>':'';const cost=ceilToCent(item.resellerPrice),sm=Math.ceil(cost*rate+profit),cup=Math.ceil(sm*cupRate),us=rate?ceilToCent(sm/rate):0,resell=ceilToCent(cost*1.02);return `${pinInfo}<div class="adm-price-summary"><div class="adm-price-source"><span class="caps">PRODUCTO VINCULADO</span><strong>${esc(item.name)}</strong><small>${esc(item.familyName)} · ${esc(item.region)} · ${item.inStock?'En stock':'Agotado'}</small></div><div class="adm-price-grid"><div><small>COSTO DEL PROVEEDOR (SOLO ADM)</small><strong>${providerUSDT(item.resellerPrice)} USDT</strong></div><div><small>PRECIO CLIENTE · SM</small><strong>${money(sm)} SM</strong></div><div><small>PRECIO CLIENTE · CUP</small><strong>${money(cup)} CUP</strong></div><div><small>PRECIO CLIENTE · USDT</small><strong>${usdt(us)} USDT</strong></div><div class="adm-price-reseller"><small>PRECIO FINAL REVENDEDOR</small><strong>${providerUSDT(resell)} USDT</strong><small>El comprador no verá el costo del proveedor ni el porcentaje aplicado.</small></div></div></div>`}
function gameSlugV2(value){return String(value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,60)}
function adminGamesPageV2(){
 const games=S.adminGames||[],editing=games.find(g=>g.id===S.gameEditorId);
 const rows=games.map(g=>`<article class="rs-gv2-item" data-gv2-name="${esc(g.name.toLocaleLowerCase())}"><img src="${esc(coverSrc(g))}" alt="" loading="lazy"><div class="rs-gv2-item-info"><strong>${esc(g.name)}</strong><small>${esc(g.tag||'Juegos')} · <span class="${g.active?'rs-gv2-active':'rs-gv2-inactive'}">${g.active?'Visible':'Archivado'}</span> · ${S.adminAllOffers.filter(o=>o.game_id===g.id).length} ofertas</small></div><div class="rs-gv2-actions">${g.active?`<button class="btn btn-outline btn-sm" type="button" data-gv2-edit="${esc(g.id)}">Editar</button><button class="btn btn-outline btn-sm" type="button" data-gv2-offers="${esc(g.id)}">Ofertas</button>`:`<button class="btn btn-outline btn-sm" type="button" data-gv2-restore="${esc(g.id)}">Restaurar</button>`}<button class="btn btn-sm btn-red" type="button" data-gv2-delete="${esc(g.id)}">Eliminar</button></div></article>`).join('');
 const categories=['Juegos','Battle Royale','MOBA','Acción','Estrategia','Plataformas','RPG','Deportes','Otros'];
 const category=editing?.tag||'Juegos';
 return `${pagehead('CATÁLOGO',editing?'Editar juego':'Crear juegos','Administración de juegos conectada directamente a Supabase.')}
 <div class="rs-gv2">
 <section class="rs-gv2-panel"><div class="rs-gv2-panel-head"><div><h2>${editing?'Modificar '+esc(editing.name):'Nuevo juego'}</h2><p>Completa el nombre, elige una categoría y guarda. El identificador se crea automáticamente.</p></div><span class="rs-gv2-pill">Supabase</span></div>
 <form id="rsGamesFormV2" novalidate><div class="rs-gv2-fields"><label class="field">Nombre del juego<input name="title" id="rsGv2Title" required maxlength="90" autocomplete="off" placeholder="Ej. Free Fire" value="${esc(editing?.name||'')}"></label><label class="field">Categoría<select name="category">${categories.concat(category&&!categories.includes(category)?[category]:[]).map(c=>`<option value="${esc(c)}" ${category===c?'selected':''}>${esc(c)}</option>`).join('')}</select></label></div>
 <label class="field">Imagen de portada (opcional)<input name="imageUrl" type="url" placeholder="https://sitio.com/imagen.jpg" value="${esc(editing?.imageUrl||'')}"><small>Puedes dejarla vacía y usar la imagen predeterminada.</small></label>
 <label class="rs-gv2-check"><input type="checkbox" name="featured" ${editing?.featured?'checked':''}><span>Mostrar entre los juegos destacados</span></label>
 <div class="rs-gv2-controls"><button class="btn btn-primary" type="submit" id="rsGv2Save">${editing?'Guardar cambios':'Crear juego'}</button>${editing?'<button class="btn btn-outline" type="button" id="rsGv2Cancel">Cancelar edición</button>':''}</div>
 <p class="rs-gv2-status" id="rsGv2Status" role="status" aria-live="polite">${esc(S.gameSaveNotice||'Los juegos se guardan en Supabase y aparecerán en la tienda al actualizar el catálogo.')}</p></form></section>
 <section class="rs-gv2-panel"><div class="rs-gv2-panel-head"><div><h2>Juegos existentes <span class="rs-gv2-count">${games.length}</span></h2><p>Gestiona tus juegos, edítalos o elimínalos definitivamente si no tienen pedidos.</p></div><button type="button" class="btn btn-outline btn-sm" id="rsGv2Reload">Actualizar lista</button></div>
 <input class="rs-gv2-search" type="search" id="rsGv2Filter" placeholder="Buscar un juego…" aria-label="Buscar juegos">
 <div id="rsGv2List" class="rs-gv2-list">${rows||'<p class="rs-gv2-empty">Todavía no hay juegos. Utiliza el formulario superior para crear el primero.</p>'}</div>
 <p class="rs-gv2-empty" id="rsGv2NoMatch" hidden>No se encontraron juegos con ese nombre.</p></section></div>`;
}
let savingGameV2=false;
function gameNoticeV2(message){S.gameSaveNotice=message;const el=$('rsGv2Status');if(el){el.textContent=message;el.classList.toggle('rs-gv2-error',/^Error|^Revisa|^Falta|^No se/i.test(message))}}
async function saveGameV2(){
 const form=$('rsGamesFormV2');if(!form||savingGameV2)return;
 const fd=new FormData(form),title=String(fd.get('title')||'').trim(),category=String(fd.get('category')||'Juegos').trim()||'Juegos',imageUrl=String(fd.get('imageUrl')||'').trim();
 const id=S.gameEditorId||gameSlugV2(title);
 if(title.length<2||title.length>90||category.length<2||!/^[a-z0-9-]{2,60}$/.test(id)){gameNoticeV2('Revisa el nombre y la categoría. El nombre debe tener 2 a 90 caracteres.');return}
 if(imageUrl&&(!/^https:\/\/[^\s<>"']+$/i.test(imageUrl)||imageUrl.length>500)){gameNoticeV2('Revisa la URL de portada: debe ser HTTPS o quedar vacía.');return}
 if(!S.gameEditorId&&S.adminGames.some(g=>g.id===id)){gameNoticeV2('Este identificador ya existe. Selecciona Editar para modificar ese juego.');return}
 const btn=$('rsGv2Save');savingGameV2=true;if(btn){btn.disabled=true;btn.textContent='Guardando…'}gameNoticeV2('Enviando juego a Supabase…');
 try{const response=await api('/api/admin/game',{method:'POST',auth:true,body:{id,name:title,category,imageUrl,featured:fd.has('featured')}});
 if(response.ok!==true||response.game?.id!==id)throw Error(response.error||'El servidor no confirmó que se guardó el juego.');
 S.gameEditorId=null;S.gameSaveNotice='Juego «'+title+'» guardado correctamente en Supabase.';
 S.adminGames=[...S.adminGames.filter(g=>g.id!==id),{id,name:title,tag:category,imageUrl,featured:fd.has('featured'),active:true}].sort((a,b)=>a.name.localeCompare(b.name));
 try{await Promise.all([loadAdminGames({quiet:true}),syncStore({quiet:true})])}catch(err){S.gameSaveNotice+=' El guardado fue correcto, pero no se pudo actualizar el catálogo: '+err.message}
 render();notify('Juego «'+title+'» guardado correctamente.');
 }catch(err){gameNoticeV2('Error al guardar: '+err.message);notify('No se guardó el juego: '+err.message)}
 finally{savingGameV2=false;const button=$('rsGv2Save');if(button){button.disabled=false;button.textContent=S.gameEditorId?'Guardar cambios':'Crear juego'}}
}
async function gamesActionV2(button){
 if(button.id==='rsGv2Cancel'){S.gameEditorId=null;S.gameSaveNotice='';render();return}
 if(button.id==='rsGv2Reload'){try{await Promise.all([loadAdminGames({quiet:true}),loadAdminAllOffers()]);render();notify('Listado actualizado.')}catch(e){gameNoticeV2('Error al actualizar: '+e.message)}return}
 const id=button.dataset.gv2Edit||button.dataset.gv2Delete||button.dataset.gv2Restore||button.dataset.gv2Offers;
 const g=S.adminGames.find(x=>x.id===id);if(!g)return;
 if(button.dataset.gv2Edit){S.gameEditorId=id;S.gameSaveNotice='Editando «'+g.name+'». Guarda los cambios para actualizarlo.';render();document.querySelector('#rsGamesFormV2')?.scrollIntoView({block:'start',behavior:'smooth'});return}
 if(button.dataset.gv2Offers){S.coNewGame=id;route('/admin/offers');return}
 if(button.dataset.gv2Delete&&!await RSDialog.confirm('¿Eliminar definitivamente «'+g.name+'» y sus ofertas sin pedidos? No se puede deshacer.'))return;
 button.disabled=true;const action=button.dataset.gv2Delete?'delete-game':'restore-game';
 try{const response=await api('/api/admin/'+action,{method:'POST',auth:true,body:action==='delete-game'?{id,permanent:true}:{id}});if(response.ok!==true)throw Error(response.error||'El servidor no confirmó la operación');
 S.gameSaveNotice=action==='delete-game'?'Juego eliminado: '+g.name:'Juego restaurado: '+g.name;
 await Promise.all([loadAdminGames({quiet:true}),loadAdminAllOffers(),syncStore({quiet:true})]);render();notify(S.gameSaveNotice);
 }catch(err){button.disabled=false;gameNoticeV2('Error: '+err.message);notify(err.message)}
}
window.addEventListener('click',e=>{const button=e.target.closest?.('#rsGv2Save,#rsGv2Cancel,#rsGv2Reload,[data-gv2-edit],[data-gv2-delete],[data-gv2-restore],[data-gv2-offers]');if(!button)return;e.preventDefault();e.stopImmediatePropagation();if(button.id==='rsGv2Save'){void saveGameV2()}else{void gamesActionV2(button)}},true);
window.addEventListener('submit',e=>{if(e.target?.id!=='rsGamesFormV2')return;e.preventDefault();e.stopImmediatePropagation();void saveGameV2()},true);
window.addEventListener('input',e=>{if(e.target?.id!=='rsGv2Filter')return;const q=e.target.value.toLocaleLowerCase().trim();let visible=0;document.querySelectorAll('#rsGv2List [data-gv2-name]').forEach(el=>{const match=el.dataset.gv2Name.includes(q);el.hidden=!match;if(match)visible++});const no=$('rsGv2NoMatch');if(no)no.hidden=visible!==0||!q},true);

function adminV3Heading(k,title,sub,actions=''){return `<header class="rs-v3-heading"><div><div class="caps">${esc(k)}</div><h1>${esc(title)}</h1><p>${esc(sub)}</p></div>${actions?`<div class="rs-v3-heading-actions">${actions}</div>`:''}</header>`}
function adminV3Panel(title,description,body,aside=''){return `<section class="rs-v3-panel"><div class="rs-v3-panel-head"><div><h2>${title}</h2>${description?`<p>${description}</p>`:''}</div>${aside}</div>${body}</section>`}
function adminV3Blank(message){return `<div class="rs-v3-blank">${esc(message)}</div>`}
function adminOfferPageV3(){
 const linked=S.coSelected,providerConnected=S.coConnected,kind=S.coProductType||'topup',pinSelected=isPinProduct(linked);
 const actions=`<button class="btn btn-outline" data-href="/admin/games" type="button">Juegos</button><button class="btn btn-outline" data-href="/admin/offer-list" type="button">Ver ofertas</button>`;
 const productRows=[...S.coProducts].sort((a,b)=>Number(a.resellerPrice)-Number(b.resellerPrice)||String(a.name).localeCompare(String(b.name))).map(p=>`<button class="rs-v3-item rs-v3-product ${linked?.productId===p.productId?'is-selected':''}" type="button" data-co-product="${esc(p.productId)}"><span class="rs-v3-product-mark">${icon('bag')}</span><span class="rs-v3-item-content"><strong>${esc(p.name)}</strong><small>${esc(p.familyName)} · ${esc(p.region)} · ${esc(p.category||'Otros')} · ${esc(p.sku)}</small></span><span class="rs-v3-product-price"><strong>${providerUSDT(p.resellerPrice)} USDT</strong><small>${p.inStock?'Disponible':'Agotado'}</small></span></button>`).join('');
 const providerContent=providerConnected?`<div class="rs-v3-provider-types"><button type="button" class="chip ${kind==='all'?'active':''}" data-co-type="all">TODOS</button><button type="button" class="chip ${kind==='topup'?'active':''}" data-co-type="topup">RECARGAS</button><button type="button" class="chip ${kind==='pin'?'active':''}" data-co-type="pin">PIN / CÓDIGOS</button></div><form id="adminProviderSearchForm" class="rs-v3-form"><div class="rs-v3-inline-fields"><label class="field">Buscar producto<input type="search" id="coProductSearch" name="q" value="${esc(S.coQuery)}" placeholder="Ej. 110 diamantes"></label><label class="field">Familia<select name="family" id="coFamilyFilter"><option value="">Todas las familias</option>${S.coFamilies.map(x=>`<option value="${esc(x.id)}" ${x.id===S.coFamily?'selected':''}>${esc(x.name)}</option>`).join('')}</select></label></div><div class="rs-v3-inline-fields"><label class="field">Región<select name="region"><option value="">Todas las regiones</option>${S.coRegions.map(x=>`<option value="${esc(x)}" ${x===S.coRegion?'selected':''}>${esc(x)}</option>`).join('')}</select></label><label class="field">Categoría<select name="category"><option value="">Todas las categorías</option>${S.coCategories.map(x=>`<option value="${esc(x)}" ${x===S.coCategory?'selected':''}>${esc(x)}</option>`).join('')}</select></label></div><div class="rs-v3-form-actions"><button class="btn btn-primary" type="submit">Aplicar filtros</button><button class="btn btn-outline" id="refreshCentralCatalog" type="button">Actualizar catálogo</button></div></form><div class="rs-v3-list-title"><strong>${S.coTotal||S.coProducts.length} ${kind==='all'?'productos':kind==='pin'?'PIN / códigos':'recargas'}</strong><small>Ordenados del más barato al más caro</small></div><div class="rs-v3-list rs-v3-product-results">${productRows||adminV3Blank(kind==='pin'?'No se encontraron PIN con esos filtros.':'No se encontraron recargas con esos filtros.')}</div>${S.coTotal>S.coProducts.length?'<button class="btn btn-outline rs-v3-wide" id="moreCentralProducts" type="button">Mostrar más productos</button>':''}${kind==='pin'?'<p class="rs-v3-help">Los PIN son productos digitales distintos de las recargas. La entrega de códigos es manual, cifrada y requiere pago verificado.</p>':''}`:`<div class="rs-v3-blank"><strong>Conexión pendiente</strong><p>Conecta Central One desde el apartado Conexiones para consultar su catálogo.</p><button class="btn btn-primary" data-href="/admin/integrations" type="button">Ir a conexiones</button></div>`;
 const createForm=`<form id="adminLinkedOfferForm" class="rs-v3-form"><div class="rs-v3-inline-fields"><label class="field">Juego<select id="coOfferGame" name="gameId" required><option value="">Selecciona un juego</option>${S.store.games.map(g=>`<option value="${esc(g.id)}" ${S.coNewGame===g.id?'selected':''}>${esc(g.name)}</option>`).join('')}</select></label><label class="field">Ganancia en SM<input id="coProfitSm" name="gainSm" type="number" min="0" max="1000000" step="0.01" required value="${Number(S.coNewGain)||0}"></label></div><label class="field">Nombre de la oferta<input id="coDisplayName" name="displayName" maxlength="120" value="${esc(S.coNewLabel)}" placeholder="Ej. 110 diamantes"></label><div class="rs-v3-selected"><span>Producto del proveedor</span><input type="hidden" name="productId" value="${esc(linked?.productId||'')}">${linked?`<strong>${esc(linked.name)}</strong><small>${providerUSDT(linked.resellerPrice)} USDT · ${esc(linked.region)}</small>`:'<strong>Selecciona un producto arriba</strong>'}</div><label class="rs-v3-check"><input type="checkbox" name="featured"><span>Destacar la oferta en la tienda</span></label><div id="adminPricePreview">${adminPricePreview()}</div><div class="rs-v3-form-actions"><button class="btn btn-primary" type="submit" ${!linked||!providerConnected?'disabled':''}>Guardar oferta</button><button class="btn btn-outline" type="button" data-href="/admin/offer-list">Mis ofertas</button></div><p class="rs-v3-help">${pinSelected?'Los PIN se entregan desde el pedido, tras verificar el pago. No se envía recarga a un ID de jugador.':'El precio USDT del cliente se calcula desde el precio final en SM dividido entre tu tasa de compra de USDT.'}</p></form>`;
 return `<div class="rs-v3">${adminV3Heading('CATÁLOGO','Crear ofertas','Busca productos del proveedor por tipo y precio, del más barato al más caro.',actions)}${adminV3Panel('1. Catálogo de Central One','Elige TODOS, RECARGAS o PIN/CÓDIGOS y filtra por región, categoría, familia o nombre.',providerContent,`<span class="rs-v3-chip">${providerConnected?'Conectado':'Pendiente'}</span>`)}${adminV3Panel('2. Precio y publicación','Asocia la recarga seleccionada a un juego y guarda su oferta.',createForm)}</div>`;
}
function adminOfferListPageV3(){
 const buttons=`<button class="btn btn-outline" data-href="/admin/games" type="button">Juegos</button><button class="btn btn-primary" data-href="/admin/offers" type="button">Crear oferta</button>`;
 const items=S.adminAllOffers.map(o=>{
  const g=S.adminGames.find(g=>g.id===o.game_id)||S.store.games.find(g=>g.id===o.game_id);
  const cost=ceilToCent(o.provider_price_usdt||0),sm=Math.ceil(cost*Number(S.store.config.buySmPerUsdt||0)+Number(o.gain_sm||0));
  return `<article class="rs-v3-item"><div class="rs-v3-product-mark">${icon('bag')}</div><div class="rs-v3-item-content"><strong>${esc(o.display_name||o.name)}</strong><small>${esc(g?.name||o.game_id)} · ${o.active?'Visible en catálogo':'Oculta del catálogo'} · ${o.provider_in_stock?'Proveedor disponible':'Sin stock'}</small><small>Proveedor: ${providerUSDT(cost)} USDT · Cliente: ${money(sm)} SM · Ganancia: ${Number(o.gain_sm||0).toLocaleString('es-ES')} SM</small></div><div class="rs-v3-item-actions"><button class="btn btn-outline btn-sm" data-offer-visibility="${esc(o.id)}" data-visible="${o.active?'0':'1'}" type="button">${o.active?'Ocultar':'Publicar'}</button><button class="btn btn-outline btn-sm" data-edit-offer="${esc(o.id)}" type="button">Editar</button><button class="btn btn-red btn-sm" data-delete-offer="${esc(o.id)}" type="button">Eliminar</button></div></article>`;
 }).join('');
 const bar=`<p class="rs-v3-help">La tienda sincroniza automáticamente el catálogo de Central One cada 10 minutos. También puedes forzar una actualización manual cuando lo necesites. Esto no activa cobros ni envíos automáticos de recargas.</p><div class="rs-v3-form-actions"><button class="btn btn-outline" id="reloadOffersAdmin" type="button">Actualizar lista</button><button class="btn btn-primary" id="syncCentralOffers" type="button" ${S.coConnected?'':'disabled'}>Sincronizar ahora</button></div>`;
 return `<div class="rs-v3">${adminV3Heading('CATÁLOGO','Mis ofertas','Edita tus productos vinculados y administra sus precios.',buttons)}${adminV3Panel('Ofertas guardadas · '+S.adminAllOffers.length,'Los costos de Central One se consultan desde el servidor.',bar+`<div class="rs-v3-list">${items||adminV3Blank('Todavía no hay ofertas guardadas.')}</div>`)}</div>`;
}


function adminV3Home(){
 const pending=S.adminCustomers.filter(c=>c.reviewStatus==='pending').length;
 const stat=(label,value,desc)=>`<div class="rs-v3-stat"><div><small>${label}</small><strong>${value}</strong></div><span>${desc}</span></div>`;
 const stats=stat('Pedidos pendientes','<span data-admin-pending>'+pendingAdminOrders().length+'</span>','Requieren revisión')+stat('Juegos visibles',S.store.games.length,'Catálogo')+stat('Ofertas visibles',S.store.offers.length,'Catálogo publicado')+stat('Pedidos totales',S.adminOrders.length,'En administración');
 const quick=[['/admin/games','Juegos','Crea, modifica y organiza tus juegos.'],['/admin/offers','Crear ofertas','Vincula las recargas de Central One.'],['/admin/orders','Pedidos','Consulta el estado y revisa comprobantes.'],['/admin/settings','Precios y tasas','Configura conversiones y métodos de pago.']].map(([p,title,desc])=>`<button type="button" class="rs-v3-shortcut" data-href="${p}"><span><strong>${title}</strong><small>${desc}</small></span><span class="rs-v3-shortcut-arrow">→</span></button>`).join('');
 return `<div class="rs-v3">${adminV3Heading('RESUMEN','Tu administración','Controla tu tienda desde un solo lugar.')}<div class="rs-v3-stats">${stats}</div>${adminV3Panel('Accesos rápidos','Cada tarea tiene su propia pantalla.',`<div class="rs-v3-shortcuts">${quick}</div>`)}${adminV3Panel('Registros recientes',pending+' clientes pendientes de revisión.',`<div class="rs-v3-form-actions"><button type="button" class="btn btn-primary" data-href="/admin/customers">Ir a clientes</button><button type="button" class="btn btn-outline" id="refreshCustomers">Actualizar avisos</button></div>`)}</div>`;
}
function adminV3Orders(){
 const search=`<form class="rs-v3-form rs-v3-searchform" id="adminOrderSearchForm"><label class="field">Buscar pedido<input name="q" type="search" value="${esc(S.admSearch)}" placeholder="Código RS-…"></label><div class="rs-v3-form-actions"><button class="btn btn-primary" type="submit">Buscar</button><button class="btn btn-outline" id="reloadAdminOrders" type="button">Actualizar</button></div></form>`;
 const list=S.adminOrders.map(o=>`<div class="rs-v3-order">${orderCard(o,true)}</div>`).join('');
 return `<div class="rs-v3">${adminV3Heading('PEDIDOS','Gestión de pedidos','Consulta cada solicitud, revisa el comprobante y actualiza su estado.')}${adminV3Panel('Pedidos recibidos · '+S.adminOrders.length,'Busca por código o actualiza la lista.',search+`<div class="rs-v3-list">${list||adminV3Blank('Todavía no hay pedidos con esos criterios.')}</div>`)}</div>`;
}
function adminV3Settings(){
 if(!PREVIEW&&!S.adminSettings)return `<div class="rs-v3">${adminV3Heading('NEGOCIO','Precios y tasas','Cargando datos protegidos de configuración…')}</div>`;
 const c={...(S.store.config||{}),...(S.adminSettings||{})};
 const input=(name,label,kind,value,attrs='')=>`<label class="field">${label}<input type="${kind}" name="${name}" value="${esc(value??'')}" ${attrs}></label>`;
 const rates=`<div class="rs-v3-inline-fields">${input('buySmPerUsdt','SM por 1 USDT','number',c.buySmPerUsdt,'step="0.01" min="0.01" required')}${input('cupPerSm','CUP por 1 SM','number',c.cupPerSm,'step="0.01" min="0.01" required')}</div>${input('cardFee','Recargo por tarjeta (%)','number',c.cardFee,'min="0" max="100" step="0.01" required')}`;
 const payments=`<div class="rs-v3-inline-fields">${input('mobilePhone','Número ETECSA (8 dígitos)','tel',c.mobilePhone,'inputmode="numeric" maxlength="8" pattern="[0-9]{8}" required')}${input('walletPhone','MiTransfer (opcional)','tel',c.walletPhone,'inputmode="numeric" maxlength="8"')}</div>${input('cardNumber','Número de tarjeta CUP','text',c.cardNumber,'required maxlength="40"')}${input('confirmPhone','Teléfono de confirmación','tel',c.confirmPhone,'inputmode="numeric" maxlength="8" pattern="[0-9]{8}" required')}`;
 const legalInfo=`<div class="rs-v3-inline-fields">${input('operatorName','Nombre legal / responsable comercial','text',c.operatorName,'maxlength="130" placeholder="Nombre que identificará al negocio"')}${input('supportEmail','Correo de soporte','email',c.supportEmail,'maxlength="150" placeholder="contacto@tudominio.com"')}${input('supportWhatsapp','WhatsApp de soporte (con prefijo internacional)','tel',c.supportWhatsapp,'maxlength="18" placeholder="5351234567"')}</div><p class="rs-v3-help">Estos datos son públicos en Contacto y en las páginas legales. Complétalos antes de aceptar pagos reales.</p>`;
 const resellers=`<input type="hidden" name="planPrice" value="${esc(c.planPrice??"")}"><input type="hidden" name="planDays" value="15"><p class="rs-v3-help">Plan Gratis: sin costo, +7%. <strong>Level 2: 0,80 USDT por 15 días, +4%.</strong> <strong>Level 3: 1,50 USDT por 15 días, +2%.</strong> Los precios finales se calculan con las tasas reales del proveedor.</p><button class="btn btn-outline" type="button" data-href="/admin/resellers">Ver niveles y operaciones de revendedores</button>`;
 return `<div class="rs-v3">${adminV3Heading('NEGOCIO','Precios y tasas','Configura tus conversiones y datos de cobro en un solo formulario.')}<form id="adminSettingsForm" class="rs-v3-form">${adminV3Panel('1. Tasas de cambio','Las modificaciones se aplican al cálculo de las ofertas.',rates)}${adminV3Panel('2. Cuentas de cobro','Verifica estos datos antes de aceptar pagos.',payments)}${adminV3Panel('3. Niveles de revendedores','Los dos planes de pago duran 15 días y utilizan precios diferentes.',resellers)}${adminV3Panel('4. Datos públicos de soporte y del operador','Aparecerán en contacto y políticas legales.',legalInfo)}<div class="rs-v3-panel rs-v3-savebar"><div><strong>Guardar configuración</strong><small>Los cambios se sincronizan en Supabase.</small></div><button class="btn btn-primary" type="submit">Guardar cambios</button></div></form></div>`;
}
function adminV3Resellers(){
 const deposits=(S.resellerAdminDeposits||[]).map(d=>`<article class="rs-v3-item rs12-admin-item"><div class="rs-v3-item-content"><strong>${esc(d.customerName)} · ${esc(d.currency)} ${money(d.amount)}</strong><small>Teléfono del cliente: ${esc(d.customerPhone)} · Desde: ${esc(d.senderPhone||'No informado')}</small><small>Método: ${esc(d.method)} · ${new Date(d.createdAt).toLocaleString('es-ES')}</small>${d.txHash?`<small>TX: ${esc(d.txHash)}</small>`:''}${d.proofUrl?`<a href="${esc(d.proofUrl)}" target="_blank" rel="noopener">Ver comprobante</a>`:'<small>Sin imagen adjunta</small>'}</div><div class="rs-v3-item-actions"><button class="btn btn-primary btn-sm" data-reseller-deposit-approve="${esc(d.id)}">Acreditar saldo</button><button class="btn btn-red btn-sm" data-reseller-deposit-reject="${esc(d.id)}">Rechazar</button></div></article>`).join('');
 const orders=(S.resellerAdminOrders||[]).map(o=>`<article class="rs-v3-item rs12-admin-item"><div class="rs-v3-item-content"><strong>${esc(o.code)} · ${esc(o.game)} / ${esc(o.offer)}</strong><small>${esc(o.customerName)} · ${esc(o.customerPhone)} · ID: ${esc(o.playerId)} ${o.zoneId?'· '+esc(o.zoneId):''}</small><small>Cobrado: ${money(o.walletAmount)} ${esc(o.walletCurrency)} · costo ${usdt(o.totalUsdt)} USDT · nivel +${esc(o.markupPercent)}%</small><span class="rs-v3-chip">${esc(o.status)}</span>${o.providerOrderId?`<small>Central One · ${esc(o.providerStatus||'Enviado')} · ${esc(o.providerReference||o.providerOrderId)}</small>`:'<small>Proveedor: pendiente de envío</small>'}</div><div class="rs-v3-item-actions">${o.kind==='pin'?`<button class="btn btn-primary btn-sm" data-reseller-pin-assign="${esc(o.id)}">Entregar PIN</button><button class="btn btn-red btn-sm" data-reseller-order-status="rejected" data-id="${esc(o.id)}">Rechazar y reembolsar</button>`:o.providerOrderId?`<button class="btn btn-outline btn-sm" data-reseller-order-reconcile="${esc(o.id)}">Consultar Central One</button>`:`<button class="btn btn-primary btn-sm" data-reseller-order-fulfill="${esc(o.id)}">Enviar a Central One</button><button class="btn btn-outline btn-sm" data-reseller-order-status="completed" data-id="${esc(o.id)}" data-manual-completed="true">Completar manual</button><button class="btn btn-red btn-sm" data-reseller-order-status="rejected" data-id="${esc(o.id)}">Rechazar y reembolsar</button>`}</div></article>`).join('');
 const members=(S.resellerAdminMembers||[]).map(m=>`<article class="rs-v3-item rs12-admin-item"><div class="rs-v3-item-content"><strong>${esc(m.customerName)} · ${esc(m.tier==='level3'?'LEVEL 3':m.tier==='level2'?'LEVEL 2':'GRATIS')}</strong><small>${esc(m.customerPhone)} · Margen +${Number(m.markupPercent)}%</small><small>Wallet: ${usdt(m.wallet?.USDT||0)} USDT · ${money(m.wallet?.SM||0)} SM · ${money(m.wallet?.CUP||0)} CUP</small><small>${m.expiresAt?'Vence: '+new Date(m.expiresAt).toLocaleDateString('es-ES'):'Sin vencimiento'}</small></div></article>`).join('');
 const tierCards=(S.resellerAdminTiers||[]).map(t=>`<article class="rs-v3-item"><div class="rs-v3-item-content"><strong>${esc(t.display_name)} · +${Number(t.markup_percent)}%</strong><small>${t.tier==='free'?'Sin costo':usdt(t.price_usdt)+' USDT · '+Number(t.duration_days)+' días'}</small><small>${t.price_refresh==='daily_mini'?'Mini actualización diaria':'Actualización diaria'} de precios</small></div></article>`).join('');
 return `<div class="rs-v3">${adminV3Heading('NEGOCIO','Revendedores','Gestiona los depósitos de wallet y las compras de los tres niveles.')}${adminV3Panel('Recargas pendientes · '+(S.resellerAdminDeposits||[]).length,'Verifica el comprobante o la transferencia antes de acreditar dinero.',`<div class="rs-v3-form-actions"><button type="button" class="btn btn-outline" id="refreshPlans">Actualizar solicitudes</button></div><div class="rs-v3-list">${deposits||adminV3Blank('No hay recargas pendientes.')}</div>`)}${adminV3Panel('Pedidos de revendedores · '+(S.resellerAdminOrders||[]).length,'Al rechazar un pedido, el sistema devuelve automáticamente el saldo utilizado.',`<div class="rs-v3-list">${orders||adminV3Blank('No hay pedidos pendientes de entrega.')}</div>`)}${adminV3Panel('Planes disponibles','Niveles, márgenes y renovaciones configurados en el servidor.',`<div class="rs-v3-list">${tierCards||adminV3Blank('No hay planes configurados.')}</div>`)}${adminV3Panel('Revendedores activos · '+(S.resellerAdminMembers||[]).length,'Consulta el nivel, contacto y los tres saldos de cada cuenta.',`<div class="rs-v3-list">${members||adminV3Blank('Todavía no hay cuentas activas en el portal de revendedores.')}</div>`)}</div>`;
}
function downloadAdminCSV(name,rows){
 if(!S.admin)return notify('No tienes acceso al panel de administración.');
 const cell=v=>{let str=String(v??'').replace(/[\r\n]+/g,' ').trim();if(/^[=+\-@\t]/.test(str))str="'"+str;return '"'+str.replace(/"/g,'""')+'"';};
 const csv='\uFEFF'+rows.map(row=>row.map(cell).join(';')).join('\r\n');
 const blob=new Blob([csv],{type:'text/csv;charset=utf-8'});
 const a=document.createElement('a');a.href=URL.createObjectURL(blob);
 a.download='refills-'+name+'-'+new Date().toISOString().slice(0,10)+'.csv';
 document.body.append(a);a.click();a.remove();
 setTimeout(()=>URL.revokeObjectURL(a.href),2000);
 notify('Listado exportado a CSV.');
}

let adminCustomerStatusFilterV26='all';
function normalizeCustomerSearchV26(value){
 return String(value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase().trim();
}
function updateCustomerListV26(){
 const input=$('rsCustomerSearchV26'),search=normalizeCustomerSearchV26(input?.value||'');
 const rows=[...document.querySelectorAll('#rsCustomerListV26 .rs-client-row-v26')];
 let matching=0;
 for(const row of rows){
  const sameStatus=adminCustomerStatusFilterV26==='all'||row.dataset.rsClientStatus===adminCustomerStatusFilterV26;
  const inText=normalizeCustomerSearchV26(row.dataset.rsClientSearch).includes(search);
  const visible=sameStatus&&inText;
  row.hidden=!visible;if(visible)matching++;
 }
 document.querySelectorAll('[data-rs-client-filter]').forEach(btn=>{
  const active=btn.dataset.rsClientFilter===adminCustomerStatusFilterV26;
  btn.classList.toggle('active',active);btn.setAttribute('aria-pressed',String(active));
 });
 const count=$('rsCustomerCountV26');if(count)count.textContent=matching+' de '+rows.length+' clientes';
 const empty=$('rsCustomerEmptyV26');if(empty)empty.hidden=matching!==0;
}
document.addEventListener('input',event=>{
 if(event.target?.id==='rsCustomerSearchV26')updateCustomerListV26();
},true);
document.addEventListener('click',event=>{
 const filter=event.target?.closest?.('[data-rs-client-filter]');
 if(filter){adminCustomerStatusFilterV26=filter.dataset.rsClientFilter;updateCustomerListV26();return}
 const clear=event.target?.closest?.('#rsCustomerClearV26');
 if(clear){const input=$('rsCustomerSearchV26');if(input){input.value='';updateCustomerListV26();input.focus()}}
},true);
function adminCustomerRowV26(c){
 const phone=String(c.phone||'').trim(),state=c.reviewStatus||'pending';
 const label=({pending:'Pendiente',contacted:'Contactado',confirmed:'Confirmado'})[state]||state;
 const valid=/^[+][1-9][0-9]{7,14}$/.test(phone);
 const search=[c.name,c.phone,c.email,c.id].filter(Boolean).join(' ');
 return `<article class="rs-client-row-v26" data-rs-client-status="${esc(state)}" data-rs-client-search="${esc(search)}">
 <div class="rs-client-identity-v26"><div class="rs-client-shield-v26">${icon('shield')}</div><div class="rs-client-name-v26"><strong>${esc(c.name||'Sin nombre')}</strong><small>${esc(phone||'Sin teléfono')} · ${Number(c.orders||0)} pedidos</small></div><span class="rs-client-status-v26 status-${esc(state)}">${esc(label)}</span></div>
 <div class="rs-client-actions-v26">
  <button type="button" class="btn btn-primary btn-sm" data-customer-access="${esc(c.id)}">Cambiar contraseña</button>
  <button type="button" class="btn btn-outline btn-sm" data-copy="${esc(phone)}" ${valid?'':'disabled'}>Copiar número</button>
  <details class="rs-client-more-v26"><summary>Más acciones</summary><div class="rs-client-more-actions-v26">
   <button type="button" class="btn btn-outline btn-sm" data-contact="whatsapp" data-customer-id="${esc(c.id)}" ${valid?'':'disabled'}>WhatsApp</button>
   <button type="button" class="btn btn-outline btn-sm" data-contact="sms" data-customer-id="${esc(c.id)}" ${valid?'':'disabled'}>SMS</button>
   ${state==='pending'?`<button type="button" class="btn btn-ghost btn-sm" data-review="contacted" data-customer-id="${esc(c.id)}">Marcar contactado</button>`:''}
   ${state!=='confirmed'?`<button type="button" class="btn btn-outline btn-sm" data-review="confirmed" data-customer-id="${esc(c.id)}">Confirmar registro</button>`:''}
   <button type="button" class="btn btn-ghost btn-sm" data-edit-customer="${esc(c.id)}">Editar perfil</button>
  </div></details>
 </div>
 </article>`;
}
function adminV3Customers(){
 const customers=S.adminCustomers||[];
 const pending=customers.filter(c=>c.reviewStatus==='pending').length;
 const confirmed=customers.filter(c=>c.reviewStatus==='confirmed').length;
 const contacted=customers.filter(c=>c.reviewStatus==='contacted').length;
 const rows=customers.slice().sort((a,b)=>Number(a.reviewStatus!=='pending')-Number(b.reviewStatus!=='pending')||Date.parse(b.createdAt||0)-Date.parse(a.createdAt||0)).map(adminCustomerRowV26).join('');
 const controls=`<div class="rs-client-toolbar-v26"><label class="rs-client-search-v26"><span>${icon('search')}</span><input type="search" id="rsCustomerSearchV26" placeholder="Buscar nombre, número o ID" aria-label="Buscar clientes" autocomplete="off"><button id="rsCustomerClearV26" type="button" title="Limpiar búsqueda">Limpiar</button></label><div class="rs-client-filters-v26">${[['all','Todos',customers.length],['pending','Pendientes',pending],['contacted','Contactados',contacted],['confirmed','Confirmados',confirmed]].map(([k,t,n])=>`<button class="${adminCustomerStatusFilterV26===k?'active':''}" data-rs-client-filter="${k}" type="button" aria-pressed="${adminCustomerStatusFilterV26===k}">${t} <b>${n}</b></button>`).join('')}</div></div>`;
 const stats=`<div class="rs-client-stats-v26"><div><span>Registrados</span><strong>${customers.length}</strong></div><div><span>Pendientes</span><strong>${pending}</strong></div><div><span>Confirmados</span><strong>${confirmed}</strong></div></div>`;
 return `<div class="rs-v3 rs-customers-v26">${adminV3Heading('CLIENTES','Clientes y registros','Gestiona tus cuentas sin desplazamientos innecesarios.',`<button type="button" class="btn btn-outline" id="refreshCustomers">Actualizar</button><button type="button" class="btn btn-outline" id="exportAdminCustomers">Exportar CSV</button>`)}${stats}<section class="rs-client-directory-v26" aria-label="Directorio de clientes"><div class="rs-client-directory-head-v26"><h2>Directorio de clientes</h2><small id="rsCustomerCountV26">${customers.length} clientes</small></div>${controls}<div class="rs-client-list-v26" id="rsCustomerListV26">${rows}</div><p class="rs-client-empty-v26" id="rsCustomerEmptyV26" ${customers.length?'hidden':''}>No hay clientes que coincidan con esta búsqueda.</p></section></div>`;
}

function adminV3Fulfillments(){
 const pending=S.adminOrders.filter(o=>o.status==='pending');
 const items=pending.map(o=>{const f=S.adminFulfillments.find(f=>f.order_id===o.id),paid=o.paymentStatus==='paid',isCrypto=o.method==='usdt_bep20';const detail=f?'Estado proveedor: '+esc(f.status)+' · '+esc(f.provider_status||'sin confirmar'):isCrypto?(paid?'Pago USDT confirmado automáticamente':'Esperando confirmación BEP-20'):paid?'Pago verificado por administración. Pendiente de entrega.':'Pendiente de verificar el comprobante.';let actions='';if(f)actions=`<button class="btn btn-outline btn-sm" data-reconcile="${esc(o.id)}" type="button" ${!f.provider_order_id?'disabled':''}>Consultar estado</button>`;else if(!paid)actions=isCrypto?'<span class="rs-v3-help">Esperando pago BEP-20</span>':o.receiptAvailable?`<button class="btn btn-outline btn-sm" data-detail="${esc(o.code)}" data-admin="1" type="button">Ver comprobante</button><button class="btn btn-primary btn-sm" data-verify-payment="${esc(o.code)}" type="button">Verificar pago</button>`:'<span class="rs-v3-help">Sin comprobante</span>';else actions=`<button class="btn btn-primary btn-sm" data-fulfill="${esc(o.code)}" type="button" ${S.coOrdersEnabled&&S.coOrdersRead?'':'disabled'}>${S.coOrdersEnabled&&S.coOrdersRead?'Enviar recarga a Central One':'Pago verificado · compra del proveedor desactivada'}</button>`;return `<article class="rs-v3-item"><span class="rs-v3-product-mark">${icon('bag')}</span><div class="rs-v3-item-content"><strong>${esc(o.code)} · ${esc(o.game)}</strong><small>${esc(o.offer)} · ID: ${esc(o.playerId)} · ${money(o.amount)} ${esc(o.currency)}</small><small>${detail}</small></div><div class="rs-v3-item-actions">${actions}</div></article>`}).join('');
 return `<div class="rs-v3">${adminV3Heading('OPERACIONES','Gestión de entregas','Verifica primero el comprobante. La compra al proveedor es un paso separado.')}${adminV3Panel('Pedidos pendientes · '+pending.length,'Los pagos con captura no se consideran recibidos hasta que los confirmes.',`<div class="rs-v3-form-actions"><button type="button" class="btn btn-outline" id="refreshFulfillments">Actualizar pedidos</button></div><p class="rs-v3-help">Primero pulsa VERIFICAR PAGO. Solo después aparecerá la opción de enviar la recarga. Central One: ${S.coOrdersRead?'lectura conectada':'falta clave de pedidos con orders:read'} · Compras reales: ${S.coOrdersEnabled?'habilitadas':'bloqueadas hasta verificar orders:write'}.</p><div class="rs-v3-list">${items||adminV3Blank('No hay pedidos pendientes de recarga.')}</div>`)}</div>`;
}
function adminV3Integrations(){
 const provider=`<div class="rs-v3-integration"><span class="rs-v3-chip ${S.coConnected?'rs-v3-connected':''}">${S.coConnected?'Catálogo conectado':'Conexión pendiente'}</span><p>La clave queda protegida en Supabase. No se mostrará en el HTML público.</p><form id="adminCoConnectForm" class="rs-v3-form"><label class="field">Nueva clave API de Central One<input name="apiKey" type="password" minlength="28" maxlength="190" autocomplete="new-password" placeholder="co_live_…" required></label><div class="rs-v3-form-actions"><button class="btn btn-primary" type="submit">${S.coConnected?'Actualizar conexión':'Conectar proveedor'}</button><button class="btn btn-outline" id="testCentralConnection" type="button">Comprobar</button><button class="btn btn-outline" data-href="/admin/offers" type="button">Buscar productos</button></div></form><p class="rs-v3-help">Para consultar el catálogo basta con permisos de lectura. No se activa la compra real por conectar la clave.</p><a class="rs-v3-plainlink" href="https://portal.centraloneglobal.com/reseller/dashboard" target="_blank" rel="noopener noreferrer">Portal de Central One</a></div>`;
 const ordersKey=`<div class="rs-v3-integration"><span class="rs-v3-chip ${S.coOrdersConnected&&S.coOrdersRead?'rs-v3-connected':''}">${S.coOrdersStatusChecked?(S.coOrdersRead?'Lectura de pedidos verificada':S.coOrdersConnected?'Permisos insuficientes':'Falta clave de pedidos'):'Comprobando permisos…'}</span><p>Central One requiere una clave privada con <strong>orders:read</strong> y <strong>orders:write</strong>. Al conectarla solo se comprueba la lectura de pedidos: no se realiza ninguna compra de prueba.</p><form id="adminCoOrdersConnectForm" class="rs-v3-form"><label class="field">Clave API para pedidos<input name="apiKey" type="password" minlength="28" maxlength="190" autocomplete="new-password" placeholder="co_live_…" required></label><div class="rs-v3-form-actions"><button type="submit" class="btn btn-primary">Guardar clave de pedidos</button><button type="button" class="btn btn-outline" id="checkCentralOrders">Comprobar permisos</button></div></form><p class="rs-v3-help">${S.coOrdersEnabled?'La compra real está habilitada en el servidor. Cada envío requiere que un administrador haya confirmado el pago.':'La compra real permanece bloqueada en el servidor mientras se verifican claves, pedidos y pagos.'} Sin entorno sandbox: cualquier compra real consume saldo.</p><a class="rs-v3-plainlink" href="https://portal.centraloneglobal.com/reseller/api-docs" target="_blank" rel="noopener noreferrer">Documentación oficial de Central One</a></div>`;
 const database=`<div class="rs-v3-integration"><span class="rs-v3-chip rs-v3-connected">Conectado</span><p>Supabase gestiona el catálogo, los usuarios, las ofertas, las tasas y las cuentas administrativas.</p><p class="rs-v3-help">Las claves privadas nunca se muestran en el navegador.</p></div>`;
const cryptoPanel=`<div class="rs-v3-integration"><span class="rs-v3-chip ${S.cryptoEnabled?'rs-v3-connected':''}">${S.cryptoEnabled?'Facturas automáticas habilitadas':S.cryptoConfigured?'Conectado, cobros desactivados':'Pendiente de configurar'}</span><p>USDT exclusivamente por <strong>BNB Smart Chain (BEP-20)</strong>. La pasarela NOWPayments crea una dirección por pedido y confirma automáticamente mediante un webhook firmado. No debe confundirse con TRC-20 o ERC-20.</p><p class="rs-v3-help">Importante: verifica con NOWPayments que acepta tu actividad comercial y las jurisdicciones de tus clientes. Sus condiciones restringen territorios sancionados. Las recargas pequeñas también pueden quedar por debajo del importe mínimo exigido por la pasarela.</p><form id="adminCryptoConfigForm" class="rs-v3-form"><label class="field">NOWPayments API Key<input name="apiKey" type="password" minlength="15" maxlength="400" autocomplete="new-password" placeholder="Clave secreta de tu cuenta comercial" required></label><label class="field">IPN Secret (firma de webhooks)<input name="ipnSecret" type="password" minlength="16" maxlength="400" autocomplete="new-password" placeholder="Secreto de notificaciones de NOWPayments" required></label><div class="rs-v3-form-actions"><button class="btn btn-primary" type="submit">Guardar conexión BEP-20</button><button class="btn btn-outline" type="button" id="refreshCryptoStatus">Comprobar estado</button></div></form><div class="rs-v3-crypto-toggle"><p>${S.cryptoEnabled?'Las facturas de cobro están disponibles. La entrega real de Central One se controla por separado.':'Las facturas y cobros USDT están desactivados. Conecta credenciales válidas y verifica la elegibilidad antes de activar.'}</p><div class="rs-v3-form-actions"><button type="button" class="btn ${S.cryptoEnabled?'btn-red':'btn-primary'}" id="toggleCryptoGateway" ${!S.cryptoConfigured&&!S.cryptoEnabled?'disabled':''}>${S.cryptoEnabled?'Desactivar cobros USDT':'Activar USDT BEP-20'}</button></div></div><p class="rs-v3-help">No se almacena ninguna clave en el navegador ni en GitHub. El secreto queda cifrado en Supabase Vault. La confirmación de pagos no ejecuta recargas automáticamente.</p><a class="rs-v3-plainlink" href="https://nowpayments.io/" target="_blank" rel="noopener noreferrer">Abrir NOWPayments</a></div>`;
 const payments=`<div class="rs-v3-integration"><span class="rs-v3-chip ${S.coOrdersEnabled?'rs-v3-connected':''}">${S.coOrdersEnabled?'Solicitudes y recargas habilitadas':'Ventas reales desactivadas'}</span><p>Al activar, los clientes podrán transferir dinero y adjuntar su comprobante. El proveedor solo recibirá la recarga cuando confirmes manualmente el pago desde Gestión de entregas. Central One NO tiene entorno de prueba; cada compra real consume saldo.</p><form id="adminCommerceForm" class="rs-v3-form"><label class="field">Límite por recarga al proveedor (USDT)<input type="number" name="maxSupplierOrderUsdt" value="${S.coCommerceMaxOrder}" min="0.01" max="1000" step="0.01" required></label><div class="rs-v3-form-actions">${S.coOrdersEnabled?'<button class="btn btn-red" type="submit" name="action" value="disable">Detener ventas reales</button>':'<button class="btn btn-primary" type="submit" name="action" value="enable" '+(!S.coConnected||!S.coOrdersRead?'disabled':'')+'>Activar recepción y recargas reales</button>'}<button class="btn btn-outline" type="button" data-href="/admin/fulfillment">Gestionar entregas</button></div></form><p class="rs-v3-help">Activa solo después de comprobar los destinatarios de pago y los permisos orders:read y orders:write de tu clave. No se hacen compras para verificar permisos.</p></div>`;
 return `<div class="rs-v3">${adminV3Heading('SISTEMA','Conexiones','Gestiona tus servicios sin modificar código.')}${adminV3Panel('Central One','Proveedor de recargas digitales.',provider)}${adminV3Panel('Central One · Pedidos reales','Clave separada para operaciones de recarga, guardada en Supabase Vault.',ordersKey)}${adminV3Panel('USDT · BEP-20','Pagos con factura única y confirmación automática mediante API.',cryptoPanel)}${adminV3Panel('Supabase','Base de datos y autenticación.',database)}${adminV3Panel('Pagos y entregas','Estado de la operación comercial.',payments)}</div>`;
}
function adminOrderBanner(){
 const count=pendingAdminOrders().length;
 return `<section class="admin-alert-v22 ${count?'has-pending':''}" aria-live="polite">
 <div><span class="admin-alert-kicker-v22">BANDEJA DE PEDIDOS</span><strong><span data-admin-pending>${count}</span> ${count===1?'pedido pendiente':'pedidos pendientes'}</strong><small>${count?'Tienes solicitudes que requieren revisar el comprobante y verificar el pago.':'No hay solicitudes pendientes ahora.'}</small></div>
 <div class="admin-alert-actions-v22"><button type="button" class="btn btn-primary" data-href="/admin/orders">Revisar pedidos</button><button type="button" class="btn btn-outline" id="enableOrderNotifications">Activar avisos del navegador</button></div>
 </section>`;
}
function adminNavV24(){
 const items=[['/admin','Resumen','game'],['/admin/orders','Pedidos','bag'],['/admin/fulfillment','Entregas','check'],['/admin/customers','Clientes','shield'],['/admin/resellers','Revendedores','wallet'],['/admin/games','Juegos','game'],['/admin/offers','Crear oferta','plus'],['/admin/offer-list','Ofertas','search'],['/admin/settings','Precios','wallet'],['/admin/integrations','Conexiones','shield']];
 return `<nav class="rs-adm-nav-v24" aria-label="Navegación del administrador">${items.map(([path,label,ico])=>`<button type="button" data-href="${path}" class="${S.route===path?'active':''}" ${S.route===path?'aria-current="page"':''}>${icon(ico)}<span>${label}</span>${path==='/admin/orders'&&pendingAdminOrders().length?`<b>${pendingAdminOrders().length}</b>`:''}</button>`).join('')}</nav>`;
}
function adminHomeV24(){
 const waiting=pendingAdminOrders().length,done=S.adminOrders.filter(o=>o.status==='completed').length,verified=S.adminOrders.filter(o=>o.status==='pending'&&o.paymentStatus==='paid').length;
 const stats=[['Pendientes',waiting,'Por verificar'],['Pagos verificados',verified,'Listos para entrega'],['Completados',done,'Pedidos entregados'],['Ofertas',S.store?.offers?.length||0,'Publicadas'],['Clientes',S.adminCustomers.length,'Registrados']];
 const shortcuts=[['/admin/games','Gestionar juegos'],['/admin/offers','Crear oferta'],['/admin/customers','Revisar clientes'],['/admin/settings','Ajustar precios'],['/admin/integrations','Conexiones']];
 return `<section class="rs-adm-dashboard-v24"><div class="rs-adm-kpis-v24">${stats.map(([title,value,note])=>`<div class="rs-adm-kpi-v24"><small>${title}</small><strong>${value}</strong><span>${note}</span></div>`).join('')}</div>
 <div class="rs-adm-columns-v24"><div class="rs-adm-panel-v24"><div class="rs-adm-panel-heading-v24"><div><small>BANDEJA DE ENTRADA</small><h2>Pedidos recientes</h2></div><button class="btn btn-primary btn-sm" data-href="/admin/orders">Ver todos</button></div><div class="rs-adm-recent-v24">${S.adminOrders.length?S.adminOrders.slice(0,5).map(o=>orderCard(o,true)).join(''):'<p class="muted">Sin pedidos recientes.</p>'}</div></div>
 <div class="rs-adm-panel-v24"><div class="rs-adm-panel-heading-v24"><div><small>ACCESOS RÁPIDOS</small><h2>Tu negocio</h2></div></div><div class="rs-adm-shortcuts-v24">${shortcuts.map(([url,title])=>`<button data-href="${url}" type="button">${title}<span>→</span></button>`).join('')}</div></div></div></section>`;
}
function adminOrdersV24(){
 const search=`<form id="adminOrderSearchForm" class="rs-adm-search-v24"><label><span>Buscar por código</span><input name="q" type="search" value="${esc(S.admSearch)}" placeholder="RS-..."></label><button class="btn btn-primary" type="submit">Buscar</button><button class="btn btn-outline" id="reloadAdminOrders" type="button">Actualizar</button><button class="btn btn-outline" id="exportAdminOrders" type="button">Exportar CSV</button></form>`;
 return `<section class="rs-adm-panel-v24"><div class="rs-adm-panel-heading-v24"><div><small>CONTROL DE VENTAS</small><h2>Pedidos recibidos</h2><p>Cliente y teléfono, juego, importe, comprobante y estado.</p></div><strong>${S.adminOrders.length} pedidos</strong></div>${search}<div class="rs-adm-orders-v24">${S.adminOrders.length?S.adminOrders.map(o=>orderCard(o,true)).join(''):'<p class="muted">No hay pedidos para mostrar.</p>'}</div></section>`;
}

// Búsqueda local de elementos visibles en cada sección administrativa.
const ADMIN_LOCAL_LISTS={
 '/admin':'.rs-adm-recent-v24 > *',
 '/admin/orders':'.rs-adm-orders-v24 > *',
 '/admin/fulfillment':'.rs-v3-list > *',
 '/admin/resellers':'.rs-v3-list > *',
 '/admin/games':'#rsGv2List > *',
 '/admin/offers':'.rs-v3-product',
 '/admin/offer-list':'.rs-v3-list > *',
 '/admin/settings':'.rs-v3-panel',
 '/admin/integrations':'.rs-v3-panel'
};
function adminQuickSearchMarkup(){
 if(!ADMIN_LOCAL_LISTS[S.route])return '';
 return `<div class="rs-adm-quicksearch" role="search"><label for="rsAdmQuickSearch" aria-hidden="true">${icon('search')}</label><input id="rsAdmQuickSearch" type="search" autocomplete="off" placeholder="Buscar pedidos, productos o clientes…" aria-label="Buscar en esta sección"><button type="button" id="rsAdmClearSearch" aria-label="Limpiar búsqueda">Limpiar</button><small id="rsAdmSearchCount" aria-live="polite"></small></div>`;
}
function filterAdminQuickSearch(){
 const input=$('rsAdmQuickSearch');if(!input)return;
 const selector=ADMIN_LOCAL_LISTS[S.route];if(!selector)return;
 const query=input.value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
 let seen=0,total=0;
 document.querySelectorAll('.rs-adm-workspace-v24 '+selector).forEach(item=>{
   if(item.classList.contains('rs-v3-blank'))return;
   total++;const text=(item.textContent||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
   const found=!query||text.includes(query);item.hidden=!found;if(found)seen++;
 });
 const counter=$('rsAdmSearchCount');if(counter)counter.textContent=query?`${seen} de ${total}`:'';
}
document.addEventListener('input',event=>{if(event.target?.id==='rsAdmQuickSearch')filterAdminQuickSearch()},true);
document.addEventListener('click',event=>{if(event.target?.closest('#rsAdmClearSearch')){const inp=$('rsAdmQuickSearch');if(inp){inp.value='';filterAdminQuickSearch();inp.focus()}}},true);
function admin(){
 if(!S.admin)return adminLogin();
 const sections={'/admin':adminHomeV24,'/admin/orders':adminOrdersV24,'/admin/games':adminGamesPageV2,'/admin/offers':adminOfferPageV3,'/admin/offer-list':adminOfferListPageV3,'/admin/settings':adminV3Settings,'/admin/resellers':adminV3Resellers,'/admin/customers':adminV3Customers,'/admin/fulfillment':adminV3Fulfillments,'/admin/integrations':adminV3Integrations};
 const panel=(sections[S.route]||adminHomeV24)();
 return `<div class="rs-adm-v24">${S.storeError?'<div class="notice warn">'+esc(S.storeError)+'</div>':''}<header class="rs-adm-heading-v24"><div><small>REFILLS SHOP · ADMINISTRACIÓN · V27</small><h1>Centro de control</h1><p>Pedidos, ofertas, clientes y configuración</p></div><div class="rs-adm-heading-actions-v24"><button class="btn btn-outline" type="button" id="reloadAdminOrders">Actualizar pedidos</button><button class="btn btn-ghost" type="button" id="logoutAdmin">Salir</button></div></header>${adminOrderBanner()}${adminNavV24()}<div class="rs-adm-workspace-v24">${adminQuickSearchMarkup()}${panel}</div></div>`;
}

function routeLabel(){const path=PREVIEW?(new URLSearchParams(location.search).get('ruta')||S.route):sitePath(location.pathname);const names={'/inicio':'Inicio','/catalogo':'Catálogo','/carrito':'Carrito','/cart':'Carrito','/pedidos':'Mis pedidos','/revendedores':'Revendedores','/cuenta':'Mi cuenta','/compra/datos':'Datos de compra','/compra/pago':'Pago','/compra/revision':'Revisión','/compra/listo':'Confirmación','/terminos':'Términos y condiciones','/privacidad':'Privacidad','/reembolsos':'Cambios y reembolsos','/contacto':'Contacto y soporte'};return names[path]||(/\/juegos\//.test(path)?'Ofertas del juego':path.replace(/^\//,'').replace(/-/g,' '))} 

function legalSection(title,body){return `<section class="legal-block"><h2>${title}</h2>${body}</section>`}
function legalContactBlock(){
 const c=S.store?.config||{},email=String(c.supportEmail||'').trim(),wa=String(c.supportWhatsapp||'').replace(/[^0-9]/g,''),waDisplay=wa.startsWith('53')&&wa.length===10?'+53 '+wa.slice(2):'+'+wa,business=String(c.operatorName||'').trim();
 return `<div class="legal-contact-grid">
   <div><small>Atención por correo</small>${email?`<a href="mailto:${esc(email)}">${esc(email)}</a>`:'<strong>Aún sin configurar</strong>'}</div>
   <div><small>Atención por WhatsApp</small>${wa?`<a href="https://wa.me/${esc(wa)}" target="_blank" rel="noopener noreferrer">${esc(waDisplay)} · Abrir WhatsApp</a>`:'<strong>Aún sin configurar</strong>'}</div>
   <div><small>Responsable comercial</small><strong>${business?esc(business):'Pendiente de identificación pública'}</strong></div>
  </div>`;
}
function legalPage(path){
 const meta={
 '/terminos':['INFORMACIÓN LEGAL','Términos y condiciones','Reglas generales para utilizar Refills Shop.'],
 '/privacidad':['TUS DATOS','Política de privacidad','Qué información necesita la tienda para registrar cuentas, compras y solicitudes.'],
 '/reembolsos':['AYUDA CON TU PEDIDO','Cambios y reembolsos','Cómo se gestionarán las incidencias con las recargas.'],
 '/contacto':['ATENCIÓN AL CLIENTE','Contacto y soporte','Canales para solicitar asistencia con tu cuenta o un pedido.']
 };
 const m=meta[path]||meta['/contacto'];
 let body='';
 if(path==='/terminos'){
  body=legalSection('1. Servicio',`<p>Refills Shop presenta un catálogo de recargas y productos digitales para videojuegos. Cada oferta muestra el precio final y el método de pago disponible. La disponibilidad depende del juego, el proveedor y la verificación del pedido.</p><p>La consulta del catálogo no constituye una confirmación de compra ni garantiza la entrega hasta que el pedido y el pago hayan sido aceptados por el sistema.</p>`)
  +legalSection('2. Datos correctos del destinatario',`<p>Antes de pagar, el cliente debe revisar el identificador del jugador, la región y cualquier dato adicional solicitado por la oferta. Un dato incorrecto puede impedir la entrega. Si detectas un error, contacta con soporte antes de confirmar.</p>`)
  +legalSection('3. Pagos y pedidos',`<p>Solo debes pagar siguiendo las instrucciones que aparezcan en el proceso de compra cuando esté habilitado. No transfieras dinero basándote en capturas, enlaces antiguos o direcciones de billetera no confirmadas.</p><p>Los pedidos pueden permanecer pendientes mientras se verifica el pago y se confirma la entrega por el proveedor. Los tiempos dependen de cada operación.</p>`)
  +legalSection('4. Uso responsable',`<p>No se permite utilizar el sitio para operaciones fraudulentas, utilizar datos de terceros sin autorización ni intentar manipular precios o solicitudes.</p>`)
  +legalSection('5. Incidencias y condiciones finales',`<p>Las solicitudes de cancelación, devolución o rectificación se revisarán según el estado real de la operación, las condiciones del proveedor y las normas aplicables. Consulta la página de reembolsos y contacta con soporte para un caso concreto.</p>`);
 }else if(path==='/privacidad'){
  body=legalSection('1. Información tratada',`<p>Para prestar el servicio pueden tratarse el nombre, teléfono de contacto, datos de inicio de sesión, ID del juego y servidor, detalles del pedido, referencias de pago, comprobantes enviados y mensajes de soporte.</p>`)
  +legalSection('2. Finalidades',`<p>Estos datos se usan para administrar cuentas, calcular y registrar pedidos, validar destinatarios, prevenir fraudes, tramitar entregas y responder incidencias. No publiques datos personales sensibles en mensajes públicos.</p>`)
  +legalSection('3. Servicios externos',`<p>La tienda utiliza infraestructura de Supabase y Cloudflare y puede utilizar Central One para gestionar recargas. Cuando se habiliten pagos en criptomonedas, la pasarela correspondiente también procesará los datos necesarios para confirmar transacciones.</p>`)
  +legalSection('4. Seguridad y conservación',`<p>El acceso administrativo y los comprobantes de pago están restringidos. Los períodos de conservación, las transferencias de datos y las obligaciones legales aplicables deben ser revisados y documentados por el responsable comercial antes de operar públicamente.</p>`)
  +legalSection('5. Consultas sobre tus datos',`<p>Para solicitar información sobre el acceso, corrección o eliminación de datos de cuenta, utiliza los canales de soporte que aparecen abajo. Algunas operaciones y registros pueden conservarse cuando exista una obligación aplicable.</p>`);
 }else if(path==='/reembolsos'){
  body=legalSection('Antes de solicitar un reembolso',`<p>Guarda tu código de pedido, revisa el estado en «Mis pedidos» y no repitas el pago si la confirmación tarda.</p>`)
  +legalSection('Pedidos sin entregar o con problemas',`<p>Comunica a soporte el código de pedido y una descripción del problema. El equipo deberá comprobar el pago y el resultado comunicado por el proveedor antes de determinar si corresponde una nueva entrega, corrección o devolución.</p>`)
  +legalSection('Recargas ya entregadas',`<p>Las recargas digitales que ya hayan sido entregadas pueden no ser reversibles. No se debe asumir que pueden cancelarse automáticamente: cada caso se revisa conforme a la operación y la normativa aplicable.</p>`)
  +legalSection('Pagos duplicados o importes incorrectos',`<p>Si realizaste dos pagos o el importe no coincide, contacta con soporte y conserva los justificantes. No compartas contraseñas ni claves privadas para solicitar una revisión.</p>`)
  +legalSection('Condiciones por finalizar',`<p>Antes de habilitar ventas reales se deben definir y publicar los plazos, canales de respuesta y procedimiento de reembolso aplicables a la actividad y jurisdicción del operador.</p>`);
 }else{
  body=legalSection('Solicitar asistencia',`<p>Para una incidencia, indica el código de pedido, el juego y una descripción breve. Si se trata de un problema de pago, adjunta el comprobante correspondiente desde tu cuenta.</p><p>Si los canales de contacto aparecen como «Aún sin configurar», el responsable de la tienda deberá habilitarlos antes de comenzar a recibir pagos reales.</p>`)
  +legalSection('Estado de tus pedidos',`<p>Los pedidos registrados pueden consultarse en <a href="/REFILLSHOP/pedidos" data-link>Mis pedidos</a> desde tu cuenta. Revisa siempre el estado antes de realizar una nueva transferencia.</p>`);
 }
 if(path==='/contacto')body+=legalSection('Preguntas frecuentes',customerHelpFAQ());
 const c=S.store?.config||{};
 return `<article class="legal-page">
 <header class="legal-heading"><span class="caps">${m[0]}</span><h1>${m[1]}</h1><p>${m[2]}</p><span class="legal-update">Información de preparación · noviembre de 2026</span></header>
 <div class="legal-grid"><div class="legal-main">${body}${legalSection('Contacto del responsable',legalContactBlock())}</div>
 <aside class="legal-sidebar"><strong>Información importante</strong><p>Estas páginas son una base informativa para preparar la publicación. El operador debe completar su identidad, contacto y condiciones comerciales y revisar su adecuación a la legislación aplicable.</p><nav><a data-link href="/REFILLSHOP/terminos">Términos</a><a data-link href="/REFILLSHOP/privacidad">Privacidad</a><a data-link href="/REFILLSHOP/reembolsos">Reembolsos</a><a data-link href="/REFILLSHOP/contacto">Soporte</a></nav><a data-link class="btn btn-outline" href="/REFILLSHOP/catalogo">Volver al catálogo</a></aside></div></article>`;
}

function notFoundPage(){return `<section class="legal-page not-found-page"><div class="legal-block"><span class="caps">PÁGINA NO ENCONTRADA</span><h1>Esta página ya no está disponible</h1><p>El enlace puede haber cambiado. Puedes volver al catálogo para seguir explorando juegos y ofertas.</p><div class="btn-row"><button class="btn btn-primary" data-href="/catalogo">Ver juegos</button><button class="btn btn-outline" data-href="/contacto">Contactar soporte</button></div></div></section>`}
function render(){if(!S.ready)return;if(CATALOG_ONLY&&!S.route.startsWith('/admin')&&!['/','/catalog','/account','/contacto','/terminos','/privacidad','/reembolsos'].includes(S.route)&&!S.route.startsWith('/games/'))S.route='/catalog';const isAdmin=PORTAL_MODE==='customer'&&S.route.startsWith('/admin');const resellerBlocked=PORTAL_MODE==='reseller'&&!!S.user&&!S.member;const isLoginGate=PORTAL_MODE==='reseller'?!S.user:(!S.user&&S.route==='/account');document.body.classList.toggle('portal-catalog',CATALOG_ONLY&&!isAdmin);document.body.classList.toggle('portal-reseller',PORTAL_MODE==='reseller');document.body.classList.toggle('auth-guest',isLoginGate);document.body.classList.toggle('admin-view',isAdmin);if(isAdmin)refreshAdminIndicators();else if(document.title.startsWith('('))document.title='Refills Shop · Juegos y recargas digitales';document.body.classList.toggle('wallet-authorized',Boolean(PORTAL_MODE==='reseller'&&S.user&&S.member&&!isAdmin&&!isLoginGate));document.body.classList.toggle('shop-refresh',!isAdmin);updateCartCount();const cartButton=$('cartHeaderButton');if(cartButton)cartButton.style.display=(CATALOG_ONLY||PORTAL_MODE==='reseller'||isAdmin||isLoginGate)?'none':'grid';const topItems=CATALOG_ONLY?[['/inicio','Inicio','game'],['/catalogo','Juegos','search']]:PORTAL_MODE==='reseller'?[['/catalogo','Catálogo','search'],['/revendedores','Mi espacio','wallet'],['/reseller/orders','Pedidos','bag'],['/cuenta','Cuenta','shield']]:[['/inicio','Inicio','game'],['/catalogo','Recargas','search'],['/codigos','Códigos','shield'],['/pedidos','Pedidos','bag'],['/cuenta','Perfil','wallet']];const bottomItems=CATALOG_ONLY?[['/inicio','Inicio','game'],['/catalogo','Explorar','search']]:PORTAL_MODE==='reseller'?[['/catalogo','Catálogo','search'],['/revendedores','Mi espacio','wallet'],['/reseller/orders','Pedidos','bag'],['/cuenta','Cuenta','shield']]:[['/inicio','Inicio','game'],['/catalogo','Recargas','search'],['/codigos','Códigos','shield'],['/pedidos','Pedidos','bag'],['/cuenta','Perfil','wallet']];$('topnav').innerHTML=(isAdmin||isLoginGate)?'':topItems.map(([p,t,i])=>`<button class="navlink ${S.route===canonical(p)?'active':''}" data-href="${p}">${icon(i)} ${t}</button>`).join('');$('bottomnav').style.display=(isAdmin||isLoginGate)?'none':'';$('bottomnav').innerHTML=(isAdmin||isLoginGate)?'':bottomItems.map(([p,t,i])=>`<a href="${p}" data-link class="${S.route===canonical(p)?'active':''}"><span class="ico">${icon(i)}</span>${t}</a>`).join('');const balanceChip=$('balanceChip');if(balanceChip)balanceChip.style.display=(PORTAL_MODE==='reseller'&&!isAdmin&&!isLoginGate&&S.user&&S.member)?'':'none';$('balanceValue').textContent=usdt(S.member&&S.wallet!==null?S.wallet:0);let body='';if(resellerBlocked)body=resellerAccessDenied();else if(PORTAL_MODE==='reseller'&&!S.user)body=authWelcome();else if(isAdmin)body=admin();else if(S.user&&!S.profile&&S.route!=='/account'&&!['/terminos','/privacidad','/reembolsos','/contacto'].includes(S.route))body=profilePage(true);else if(PORTAL_MODE==='reseller'&&(S.route==='/'||S.route==='/reseller'))body=reseller();else if(PORTAL_MODE==='reseller'&&S.route==='/catalog')body=catalog();else if(PORTAL_MODE==='reseller'&&S.route==='/reseller/buy')body=resellerBuyPage();else if(PORTAL_MODE==='reseller'&&S.route==='/reseller/orders')body=resellerOrdersPage();else if(PORTAL_MODE==='reseller'&&S.route.startsWith('/games/'))body=gamePage(decodeURIComponent(S.route.split('/')[2]||''));else if(PORTAL_MODE==='reseller'&&S.route==='/account')body=account();else if(PORTAL_MODE==='reseller')body=notFoundPage();else if(S.route==='/reseller')body=notFoundPage();else if(S.route==='/')body=home();else if(S.route==='/account')body=CATALOG_ONLY?notFoundPage():account();else if(['/terminos','/privacidad','/reembolsos','/contacto'].includes(S.route))body=legalPage(S.route);else if(S.route==='/catalog'||S.route==='/codes')body=catalog();else if(S.route==='/cart')body=CATALOG_ONLY?catalog():cartPage();else if(S.route.startsWith('/games/'))body=gamePage(decodeURIComponent(S.route.split('/')[2]||''));else if(S.route==='/checkout')body=CATALOG_ONLY?catalog():checkout();else if(S.route==='/orders')body=CATALOG_ONLY?catalog():orders();$('app').innerHTML=(!isLoginGate&&S.route!=='/'&&!isAdmin?'<div class="route-trail">'+icon('arrow')+' <span>REFILLS SHOP</span><span>/</span><strong>'+esc(routeLabel())+'</strong></div>':'')+body;}
const DIRECT_SUPABASE_URL='https://kcgjlnymhmxylrjchcvl.supabase.co';
const DIRECT_SUPABASE_KEY='sb_publishable_sGK_1a5Tp8gY83KI8wiSZg_LP5uxGdc';
function apiURL(url){if(!url.startsWith('/api/'))return url;const direct=location.hostname.endsWith('.onrender.com')||location.hostname.endsWith('.github.io')||PORTAL_MODE==='reseller';const root=DIRECT_SUPABASE_URL+'/functions/v1/';if(url.startsWith('/api/staff/'))return root+'rs40-staff'+url.slice('/api'.length);if(url.startsWith('/api/payments/'))return root+'rs40-staff'+url.slice('/api'.length);if(!direct)return url;if(url.startsWith('/api/admin/reseller/'))return root+'rs12-reseller/admin'+url.slice('/api/admin/reseller'.length);if(url.startsWith('/api/reseller/'))return root+'rs12-reseller'+url.slice('/api/reseller'.length);if(url.startsWith('/api/wallet/'))return root+'rs11-wallet'+url.slice('/api/wallet'.length);return root+'rs10-api'+url.slice(4)}
async function api(url,{method='GET',body,auth=false}={}){const target=apiURL(url),direct=target!==url,headers={'Accept':'application/json'};if(body!==undefined)headers['Content-Type']='application/json';if(direct)headers.apikey=DIRECT_SUPABASE_KEY;if(auth||(url.startsWith('/api/admin/')&&S.user)){const result=await S.client?.auth.getSession();const token=result?.data?.session?.access_token;if(!token)throw Error('Tu sesión ha expirado. Inicia sesión otra vez.');headers.Authorization='Bearer '+token}let response;try{response=await fetch(target,{method,headers,body:body===undefined?undefined:JSON.stringify(body),credentials:direct?'omit':'same-origin',cache:'no-store'})}catch{throw Error('No hay conexión con el servidor. Reintenta.')}let parsed;try{parsed=await response.json()}catch{throw Error('El servidor respondió con un formato incorrecto')}if(!response.ok){const error=new Error(parsed.error||'Operación no disponible');error.status=response.status;error.retryAfter=response.headers.get('Retry-After');throw error}return parsed}
async function loadProfile(){if(PREVIEW||!S.user){S.profile=null;S.member=false;S.wallet=null;S.walletDeposit=null;S.walletBalances={USDT:0,CUP:0,SM:0};return}if(PORTAL_MODE==='reseller'){const data=await api('/api/reseller/portal',{auth:true});S.profile=data.profile;S.member=true;S.planTier=data.membership?.planTier||'free';S.markupPercent=Number(data.membership?.markupPercent||7);S.expiry=data.membership?.expiresAt||null;S.walletBalances=data.wallet||{USDT:0,CUP:0,SM:0};S.wallet=Number(S.walletBalances.USDT||0);S.resellerTiers=data.tiers||[];S.resellerRates=data.rates||S.resellerRates;S.walletInstructions=data.paymentInstructions||{};S.resellerDeposits=data.deposits||[];return}const data=await api('/api/profile',{auth:true});S.profile=data.profile;S.member=data.resellerActive;S.wallet=S.member?data.walletUsdt:null;S.expiry=data.expiresAt;S.walletDeposit=null;try{S.staffAccess=await api('/api/staff/me',{auth:true})}catch{S.staffAccess=null}} async function loadResellerStorefront(){if(PORTAL_MODE!=='reseller'||!S.user||!S.member)return;const data=await api('/api/reseller/storefront',{auth:true});S.store={...S.store,games:data.games||[],offers:data.offers||[]};S.planTier=data.planTier||S.planTier;S.markupPercent=Number(data.markupPercent||S.markupPercent);}

async function refreshWalletDeposit(silent=false){
 const d=S.walletDeposit;if(!S.user||!S.member||!d||d.status!=='pending')return;
 try{
  const result=await api('/api/wallet/deposit/status?id='+encodeURIComponent(d.id),{auth:true});
  if(result.status==='confirmed'){S.walletDeposit={...d,status:'confirmed'};await loadProfile();render();if(!silent)notify('Recarga verificada. Tu saldo USDT fue actualizado.');return}
  if(result.status==='expired'){S.walletDeposit={...d,status:'expired'};render();if(!silent)notify('La solicitud venció. Contacta soporte si ya transferiste.');return}
  if(!silent)notify(result.monitorAvailable===false?'La detección automática no está disponible. Puedes comprobar el hash BEP-20.':'Todavía no aparece una transferencia confirmada. No pagues dos veces.');
 }catch(err){if(!silent)notify(err.message||'No se pudo comprobar el depósito.')}
}
setInterval(()=>{if(!PREVIEW&&S.user&&S.member&&(S.route==='/reseller'||S.route==='/')&&S.walletDeposit?.status==='pending')void refreshWalletDeposit(true)},45000);

async function loadOrders({quiet=false}={}){if(PREVIEW){S.orders=[];if(!quiet)render();return}if(!S.user)return;try{const data=await api('/api/orders',{auth:true}),incoming=data.orders||[],previous=new Map(S.orders.map(o=>[o.code,o.status]));for(const o of incoming){if(previous.has(o.code)&&previous.get(o.code)!=='completed'&&o.status==='completed'){notify('¡Tu recarga '+o.code+' fue completada!');if('Notification'in window&&Notification.permission==='granted'){try{new Notification('Refills Shop · Recarga completada',{body:'Tu pedido '+o.code+' ya fue entregado.',tag:'refills-completed-'+o.code})}catch{}}}}S.orders=incoming;if(!quiet&&S.route==='/orders')render()}catch(e){if(!quiet)notify(e.message)}}
setInterval(()=>{if(!PREVIEW&&S.ready&&S.user&&PORTAL_MODE==='customer'&&document.visibilityState==='visible')void loadOrders({quiet:true})},30000);
function pendingAdminOrders(){return S.adminOrders.filter(o=>o.status==='pending')}
function refreshAdminIndicators(){
 if(!S.admin||!S.route.startsWith('/admin')){document.title='Refills Shop · Juegos y recargas digitales';return;}
 const n=pendingAdminOrders().length;
 document.title=(n?'('+n+') ':'')+'Refills Shop · Administración';
 for(const el of document.querySelectorAll('[data-admin-pending]'))el.textContent=String(n);
}
function browserOrderAlert(orders){
 if(!orders.length||!('Notification' in window)||document.visibilityState==='hidden'&&Notification.permission!=='granted')return;
 if('Notification' in window&&Notification.permission==='granted'){
  try{const n=new Notification('Refills Shop · Nuevo pedido',{body:orders.length===1?('Pedido pendiente '+orders[0].code):orders.length+' nuevos pedidos pendientes',tag:'refills-pending-orders'});n.onclick=()=>{window.focus();route('/admin/orders');n.close()};}catch{}
 }
}
async function loadAdminOrders({quiet=false}={}){
 if(PREVIEW||!S.admin)return;
 try{
  const incoming=(await api('/api/admin/orders'+(S.admSearch?'?q='+encodeURIComponent(S.admSearch):''))).orders||[];
  const previous=new Set(S.adminOrders.map(o=>o.id));
  const newPending=S.adminOrderScanInitialized?incoming.filter(o=>o.status==='pending'&&!previous.has(o.id)):[];
  const priorCount=pendingAdminOrders().length;
  S.adminOrders=incoming;S.adminOrderScanInitialized=true;
  if(newPending.length){const first=newPending[0];notify(newPending.length===1?`Nuevo pedido pendiente: ${first.code}. Revisa el comprobante.`:`${newPending.length} pedidos nuevos pendientes.`);browserOrderAlert(newPending)}
  refreshAdminIndicators();
  if((!quiet||priorCount!==pendingAdminOrders().length)&&!document.activeElement?.closest('form'))render();
 }catch(e){if(!quiet)notify(e.message)}
}

async function loadPlanRequests(){if(PREVIEW||!S.admin)return;try{const d=await api('/api/admin/reseller/summary',{auth:true});S.resellerAdminDeposits=d.deposits||[];S.resellerAdminOrders=d.orders||[];S.resellerAdminMembers=d.memberships||[];S.resellerAdminTiers=d.tiers||[];S.planRequests=[];if(S.route==='/admin/resellers')render()}catch(e){notify(e.message)}}
async function loadResellerOrders({quiet=false}={}){if(!S.user||PORTAL_MODE!=='reseller')return;try{const d=await api('/api/reseller/orders',{auth:true}),incoming=d.orders||[],previous=new Map(S.resellerOrders.map(o=>[o.code,o.status]));for(const o of incoming){if(previous.has(o.code)&&previous.get(o.code)!=='completed'&&o.status==='completed'){notify('Tu pedido de revendedor '+o.code+' fue completado.');if('Notification'in window&&Notification.permission==='granted'){try{new Notification('Refills Shop · Pedido completado',{body:'Tu recarga '+o.code+' ya fue entregada.',tag:'refills-reseller-'+o.code})}catch{}}}}S.resellerOrders=incoming;if(!quiet&&S.route==='/reseller/orders')render()}catch(e){if(!quiet)notify(e.message)}}
setInterval(()=>{if(!PREVIEW&&S.ready&&S.user&&PORTAL_MODE==='reseller'&&document.visibilityState==='visible')void loadResellerOrders({quiet:true})},30000);
function startResellerCheckout(gameId,offerId){if(PORTAL_MODE!=='reseller'||!S.user)return notify('Inicia sesión en el portal de revendedores.');const o=S.store?.offers.find(x=>x.id===offerId);if(!game(gameId)||!o||o.inStock===false)return notify('La oferta ya no está disponible.');S.gameId=gameId;S.offerId=offerId;S.targetPayload={};S.playerId='';S.zoneId='';S.resellerCurrency='USDT';route('/reseller/buy')}
async function loadCustomers(){
 if(PREVIEW||!S.admin)return;
 try{
  const incoming=(await api('/api/admin/customers')).clients||[];
  const prev=new Set(S.adminCustomers.map(c=>c.id));
  const newlyPending=incoming.filter(c=>c.reviewStatus==='pending'&&!prev.has(c.id));
  if(S.customerScanInitialized&&newlyPending.length){const first=newlyPending[0];notify(newlyPending.length===1?`Nuevo registro: ${first.name} · ${first.phone}. Revisa Clientes.`:`${newlyPending.length} registros nuevos. Primero: ${first.name} · ${first.phone}.`)}
  S.adminCustomers=incoming;S.customerScanInitialized=true;if(!document.activeElement?.closest('form'))render();
 }catch(e){notify(e.message)}
}
// Only while the private ADM is open: refresh the inbox periodically. No external messaging is automated.
setInterval(()=>{if(!PREVIEW&&S.admin&&S.route.startsWith('/admin')&&document.visibilityState==='visible'){loadCustomers();loadAdminOrders({quiet:true})}},20000);
async function loadAdminGames({quiet=false}={}){if(PREVIEW||!S.admin)return;try{const data=await api('/api/admin/games',{auth:true});S.adminGames=data.games||[];if(!quiet&&S.route==='/admin/games'&&!document.activeElement?.closest('form'))render()}catch(e){notify('No se cargaron los juegos: '+e.message);throw e}}
async function loadAdminAllOffers(){if(PREVIEW)return;try{S.adminAllOffers=(await api('/api/admin/offers')).offers||[];if(!document.activeElement?.closest('form'))render()}catch(e){notify(e.message)}}
async function loadFulfillments(){if(PREVIEW)return;try{S.adminFulfillments=(await api('/api/admin/fulfillments')).fulfillments||[];render()}catch(e){notify(e.message)}}
async function loadAdminSettings(){if(PREVIEW||!S.admin)return;try{const d=await api('/api/admin/settings',{auth:true});S.adminSettings=d.config||{};if(S.route==='/admin/settings'&&!document.activeElement?.closest('form'))render()}catch(e){notify('No se pudieron cargar las cuentas de cobro: '+e.message)}}
async function loadAdminOverview(){if(PREVIEW)return;try{S.adminOverview=await api('/api/admin/overview');render()}catch(e){notify(e.message)}}
async function loadCentralOneStatus(){if(PREVIEW||!S.admin)return;try{const d=await api('/api/admin/centralone/status');S.coConnected=!!d.connected;S.coStatusChecked=true;if(!document.activeElement?.closest('form'))render()}catch(e){S.coStatusChecked=true;notify(e.message)}}
async function loadCryptoStatus(){if(PREVIEW||!S.admin)return;try{const d=await api('/api/admin/crypto/status',{auth:true});S.cryptoConfigured=!!d.configured;S.cryptoEnabled=!!d.enabled;S.cryptoChecked=true;if(S.route==='/admin/integrations'&&!document.activeElement?.closest('form'))render()}catch(e){S.cryptoChecked=true;notify('No se pudo comprobar USDT BEP-20: '+e.message)}}
async function loadCommerceSettings(){if(PREVIEW||!S.admin)return;try{const d=await api('/api/admin/commerce/settings',{auth:true});S.coOrdersEnabled=!!d.spendingEnabled;S.coCommerceMaxOrder=Number(d.maxSupplierOrderUsdt)||10;S.coCommerceStatusChecked=true;if(S.route==='/admin/integrations'&&!document.activeElement?.closest('form'))render()}catch(e){S.coCommerceStatusChecked=true;notify('No se pudo consultar el estado de ventas: '+e.message)}}
async function loadCentralOneOrdersStatus(){
 if(PREVIEW||!S.admin)return;
 try{
  const d=await api('/api/admin/centralone/orders/status',{auth:true});
  S.coOrdersConnected=!!d.connected;S.coOrdersRead=!!d.ordersRead;S.coOrdersEnabled=!!d.livePurchasesEnabled;S.coOrdersStatusChecked=true;
  if(!document.activeElement?.closest('form')&&['/admin/integrations','/admin/fulfillment'].includes(S.route))render();
 }catch(e){S.coOrdersStatusChecked=true;notify('No se pudo comprobar la conexión de pedidos: '+e.message)}
}
async function loadCentralOneProducts({more=false,force=false}={}){if(PREVIEW||!S.admin)return;try{const offset=more?S.coProducts.length:0;const u='/api/admin/centralone/catalog?q='+encodeURIComponent(S.coQuery)+'&family='+encodeURIComponent(S.coFamily)+'&region='+encodeURIComponent(S.coRegion)+'&category='+encodeURIComponent(S.coCategory)+'&kind='+encodeURIComponent(S.coProductType||'topup')+'&offset='+offset+(force?'&refresh=1':'');const d=await api(u);S.coConnected=true;S.coStatusChecked=true;S.coTotal=d.total||0;S.coFamilies=d.families||[];S.coRegions=d.regions||[];S.coCategories=d.categories||[];S.coProducts=(more?[...S.coProducts,...(d.products||[])]:d.products||[]).sort((a,b)=>Number(a.resellerPrice)-Number(b.resellerPrice)||String(a.name).localeCompare(String(b.name)));render();if(!more)notify(S.coTotal+' productos encontrados en Central One.')}catch(e){notify(e.message);if(/Conecta tu llave/.test(e.message)){S.coConnected=false;render()}}}
async function loadProvider(){return loadCentralOneProducts()}
async function bootstrap(){const splash=$('splash'),msg=$('splashMessage');$('splashRetry').classList.add('hide');splash.classList.remove('hide');msg.textContent='VERIFICANDO TU SESIÓN Y CARGANDO EL CATÁLOGO…';try{
if(PREVIEW){hydratePath(new URLSearchParams(location.search).get('ruta')||'/');S.store=LOCAL_VIEW_STORE;S.google=false;S.ready=true;S.profile=null;S.wallet=null;}
else{hydratePath(sitePath(location.pathname));const data=await api('/api/bootstrap');S.store=data.storefront||{live:false,games:[],offers:[],config:{buySmPerUsdt:350,cupPerSm:3,cardFee:5,mobilePhone:'50237996',walletPhone:'',cardNumber:'9204-1299-7870-3553',confirmPhone:'50237996',planPrice:null,planDays:30}};S.storeError=data.storefrontError||null;S.google=!!data.googleLoginEnabled;S.adminConfigured=!!data.adminConfigured;S.databaseConfigured=!!data.databaseConfigured;
 if(data.supabaseUrl&&data.publishableKey&&window.supabase?.createClient){S.client=window.supabase.createClient(data.supabaseUrl,data.publishableKey,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true,storage:accountStorage}});const result=await S.client.auth.getUser();S.user=result.data?.user||null;if(S.user){await loadProfile();if(PORTAL_MODE==='reseller'&&S.member)await loadResellerStorefront();if(PORTAL_MODE==='customer')await loadOrders({quiet:true})}S.client.auth.onAuthStateChange((evt,session)=>{const id=session?.user?.id||null;if(id!==S.user?.id){S.user=session?.user||null;setTimeout(async()=>{try{await loadProfile();if(PORTAL_MODE==='reseller'&&S.member)await loadResellerStorefront();if(PORTAL_MODE==='customer'&&S.user)await loadOrders({quiet:true});render()}catch(e){notify(e.message)}},0)}})}else if(!S.route.startsWith('/admin'))throw Error('No se pudo cargar el acceso de usuarios. Comprueba la conexión y la configuración.');
 if(S.route.startsWith('/admin')){try{S.admin=(await api('/api/admin/session')).admin}catch{S.admin=false}}}
S.ready=true;splash.classList.add('hide');render();if(S.route==='/orders')loadOrders();if(S.route==='/reseller/orders')loadResellerOrders();if(S.route==='/admin/orders')loadAdminOrders();if(S.route==='/admin/resellers')loadPlanRequests();if(S.route==='/admin/customers'||S.route==='/admin')loadCustomers();if(S.route==='/admin/fulfillment'){loadAdminOrders();loadFulfillments()}if(S.route==='/admin/games'){loadAdminGames();loadAdminAllOffers()}if(['/admin/offers','/admin/offer-list'].includes(S.route)){loadAdminAllOffers();loadCentralOneStatus()}if(S.route==='/admin/integrations'){loadAdminOverview();loadCentralOneStatus()}}
catch(e){S.ready=false;msg.textContent=e.message||'Fallo al sincronizar. La tienda no mostrará datos antiguos.';$('splashRetry').classList.remove('hide');}}
async function startGoogle(){if(!S.google||!S.client){notify('Google todavía no está habilitado para esta tienda.');return}try{const {error}=await S.client.auth.signInWithOAuth({provider:'google',options:{redirectTo:location.origin+SITE_BASE+'/inicio',queryParams:{prompt:'select_account'}}});if(error)throw error}catch(e){notify('No se pudo abrir Google: '+e.message)}}
async function saveProfile(f){try{if(PREVIEW){notify('Vista previa: los datos no se envían a ningún servidor.');return}const b={fullName:f.elements.fullName.value.trim(),phone:f.elements.phone.value.trim()};const result=await api('/api/profile',{method:'PUT',auth:true,body:b});S.profile=result.profile;let next='/inicio';try{const saved=sessionStorage.getItem('rs_checkout_return');if(saved){next=saved;sessionStorage.removeItem('rs_checkout_return')}}catch{}notify('Perfil guardado correctamente.');route(next)}catch(e){notify(e.message)}}

async function viewCryptoInvoice(code){
 try{
  const d=await api('/api/crypto/payment?code='+encodeURIComponent(code),{auth:true}),invoice=d.invoice;
  if(!invoice)return notify('Este pedido no tiene una factura de USDT registrada.');
  const modal=$('modal');if(!modal)return;
  modal.innerHTML=`<div class="card modal-card crypto-detail-v4" role="dialog" aria-modal="true"><div class="modal-head"><h2>Factura USDT · BEP-20</h2><button class="btn btn-outline btn-sm" id="closeModal">Cerrar</button></div><p class="muted small">Pedido: ${esc(code)} · Estado: ${d.order?.paymentStatus==='paid'?'Pago confirmado':esc(invoice.status||'En espera')}</p><div class="crypto-invoice-amount"><small>Importe en red BEP-20</small><strong>${Number(invoice.amount||0).toLocaleString('es-ES',{maximumFractionDigits:8})} USDT</strong></div><div class="crypto-invoice-address"><small>Dirección específica de esta factura</small><code>${esc(invoice.address||'No disponible')}</code>${invoice.address?`<button class="btn btn-outline btn-sm" data-copy="${esc(invoice.address)}">Copiar dirección</button>`:''}</div><p class="muted small">Comprueba la dirección y la red BNB Smart Chain. No envíes USDT si el estado es expirado, fallido o el pago ya está confirmado.</p><div class="btn-row"><button class="btn btn-outline" data-crypto-detail="${esc(code)}">Actualizar estado</button><button class="btn btn-primary" id="closeModal">Cerrar</button></div></div>`;
 }catch(e){notify('No se pudo consultar la factura: '+e.message)}
}
async function createCryptoInvoice(){
 if(!$('confirmOrder')?.checked)return notify('Confirma los datos antes de crear la factura BEP-20.');
 if(!S.store.cryptoBep20Enabled)return notify('USDT BEP-20 aún no está habilitado.');
 if(!S.user)return notify('Inicia sesión para generar la factura.');
 const button=$('createCryptoInvoice');if(button){button.disabled=true;button.textContent='Creando factura…'}
 try{
  if(!S.requestId)S.requestId=crypto.randomUUID();
  const response=await api('/api/crypto/create',{method:'POST',auth:true,body:{gameId:S.gameId,offerId:S.offerId,clientRequestId:S.requestId,playerId:S.playerId,zoneId:S.zoneId,targetPayload:S.targetPayload,quotedAmount:payAmount().amount}});
  if(response.ok!==true||!response.invoice?.address)throw Error(response.error||'La pasarela no confirmó la factura.');
  S.lastOrder=response.order;S.cryptoInvoice=response.invoice;S.step=4;route(checkoutPaths[4]);
  notify('Factura BEP-20 creada. Usa solamente la dirección y el importe mostrados.');
  if(S.cryptoPoll)clearInterval(S.cryptoPoll);
  S.cryptoPoll=setInterval(()=>{if(document.visibilityState==='visible'&&S.step===4&&S.cryptoInvoice)void refreshCryptoInvoice(true)},20000);
 }catch(err){notify('No se pudo crear la factura: '+err.message)}
 finally{if(button?.isConnected){button.disabled=false;button.textContent='Crear factura BEP-20 →'}}
}
async function refreshCryptoInvoice(silent=false){
 if(!S.lastOrder?.code||!S.user)return;
 try{
  const d=await api('/api/crypto/payment?code='+encodeURIComponent(S.lastOrder.code),{auth:true});
  if(d.invoice)S.cryptoInvoice={...S.cryptoInvoice,...d.invoice};
  const confirmed=d.order?.paymentStatus==='paid';
  const label=$('cryptoInvoiceStatus');
  if(label)label.textContent=confirmed?'Pago confirmado en blockchain. Tu recarga espera la entrega.':'Estado: '+(d.invoice?.status||'En espera')+' · USDT BEP-20';
  if(confirmed){if(S.cryptoPoll){clearInterval(S.cryptoPoll);S.cryptoPoll=null}removeFromCart(S.offerId);if(!silent)notify('Pago confirmado. Tu recarga quedó registrada como pendiente de entrega.')}
  else if(!silent)notify('Pago aún sin confirmar. No envíes una segunda transferencia.');
 }catch(err){if(!silent)notify('No se pudo consultar el estado del pago: '+err.message)}
}

function orderWhatsAppUrl(){return '';}

async function submitOrder(waTab=null){if(!$('confirmOrder')?.checked){waTab?.close?.();notify('Confirma que realizaste el pago y adjuntaste la captura.');return}if(!S.proof){waTab?.close?.();notify('Falta adjuntar el comprobante.');return}if(PREVIEW||S.idPreview){waTab?.close?.();notify('La vista de prueba no registra pedidos reales.');return}const button=$('sendOrder');if(button){button.disabled=true;button.textContent='Enviando solicitud…'}try{if(!S.requestId)S.requestId=crypto.randomUUID();const result=await api('/api/orders',{method:'POST',auth:true,body:{gameId:S.gameId,offerId:S.offerId,playerId:S.playerId,zoneId:S.zoneId,targetPayload:S.targetPayload,method:S.payment,sourcePhone:S.payment==='mobile'?S.sourcePhone:'',paymentLeaseToken:S.paymentLease?.leaseToken||'',receipt:S.proof,quotedAmount:payAmount().amount,quotedCurrency:payAmount().currency,clientRequestId:S.requestId}});S.lastOrder=result.order;removeFromCart(S.offerId);S.orderWhatsAppUrl=orderWhatsAppUrl(result.order.code);S.step=4;S.proof=null;route(checkoutPaths[4]);waTab?.close?.();notify('Solicitud registrada · '+result.order.code+'. Puedes consultar el estado en Mis pedidos.')}catch(e){waTab?.close?.();if(button){button.disabled=false;button.textContent='Enviar solicitud →'}notify(e.message)}}

function clearCheckout(){S.paymentLease=null;S.step=1;S.playerId='';S.playerName='';S.zoneId='';S.payment='mobile';S.cryptoInvoice=null;S.orderWhatsAppUrl='';if(S.cryptoPoll){clearInterval(S.cryptoPoll);S.cryptoPoll=null}S.sourcePhone='';S.targetPayload={};S.proof=null;S.proofName='';S.requestId=null;S.lastOrder=null}
async function readReceipt(file){if(!file||!['image/jpeg','image/png','image/webp'].includes(file.type))throw Error('Solo se permiten imágenes JPG, PNG o WEBP.');if(file.size===0||file.size>5*1024*1024)throw Error('Selecciona una imagen válida de máximo 5 MB.');return new Promise((ok,fail)=>{const r=new FileReader();r.onerror=()=>fail(Error('No se pudo leer la captura.'));r.onload=()=>ok(r.result);r.readAsDataURL(file)})}
function showDetail(code,admin){
 const list=admin?S.adminOrders:S.orders,o=list.find(x=>x.code===code);if(!o)return;
 const date=new Date(o.created),dateText=Number.isNaN(date.getTime())?'—':date.toLocaleString('es-ES',{dateStyle:'medium',timeStyle:'short'});
 const targetRows=Object.entries(o.targetPayload||{}).filter(([k,v])=>k!=='player_id'&&String(v).length<150).map(([k,v])=>`<div class="order-modal-row"><span>${esc(k.replace(/_/g,' '))}</span><strong>${esc(v)}</strong></div>`).join('');
 const receipt=admin?(o.receiptAvailable?'<div id="adminReceiptView" class="order-modal-receipt">Cargando comprobante…</div>':'<div class="order-modal-receipt muted">Este pedido no tiene comprobante adjunto.</div>'):(o.receiptAvailable?'<div class="order-modal-receipt">Comprobante enviado y guardado de forma privada.</div>':'<div class="order-modal-receipt muted">Sin comprobante adjunto.</div>');
 const actions=admin&&['pending','processing'].includes(o.status)?`<div class="order-modal-actions"><button class="btn btn-outline" data-href="/admin/fulfillment" type="button">Revisar pago y entrega</button>${o.paymentStatus==='paid'?'<button class="btn btn-primary" data-admin-status="completed" data-code="'+esc(o.code)+'" type="button">Marcar completado</button>':''}${o.status==='pending'?'<button class="btn btn-red" data-admin-status="rejected" data-code="'+esc(o.code)+'" type="button">Rechazar pedido</button>':''}</div>`:'';
 $('modal').innerHTML=`<section class="card modal-card order-modal-v2" role="dialog" aria-modal="true" aria-labelledby="orderDetailTitle">
  <header class="order-modal-v2-head"><div><span class="order-modal-kicker">DETALLE DEL PEDIDO</span><h2 id="orderDetailTitle">${esc(o.code)}</h2></div><button class="btn btn-ghost btn-sm" id="closeModal" type="button" aria-label="Cerrar detalle">Cerrar</button></header>
  <div class="order-modal-v2-scroll">
   <div class="order-modal-v2-status"><span class="state-pill ${esc(o.status)}">${esc(statusName(o.status))}</span><small>${esc(dateText)}</small></div>
   ${admin?`<section class="order-modal-v2-section"><h3>Cliente que realizó el pedido</h3><div class="order-modal-row"><span>Nombre</span><strong>${esc(o.customerName||'Sin nombre registrado')}</strong></div><div class="order-modal-row"><span>Teléfono de contacto</span><strong>${esc(o.customerPhone||'Sin teléfono registrado')}</strong></div></section>`:''}
   <section class="order-modal-v2-section"><h3>Tu recarga</h3><div class="order-modal-row"><span>Juego</span><strong>${esc(o.game)}</strong></div><div class="order-modal-row"><span>Oferta</span><strong>${esc(o.offer)}</strong></div><div class="order-modal-row"><span>ID de jugador</span><strong>${esc(o.playerId||'—')}</strong></div>${targetRows}</section>
   <section class="order-modal-v2-section"><h3>Pago</h3><div class="order-modal-row"><span>Método</span><strong>${esc(paymentName(o.method))}</strong></div>${admin&&o.method==='mobile'?`<div class="order-modal-row"><span>Número desde el que transfirió</span><strong>${esc(o.sourcePhone||'No informado')}</strong></div>`:''}<div class="order-modal-row"><span>Verificación</span><strong>${o.paymentStatus==='paid'?'Pago verificado':'Pendiente de verificación'}</strong></div><div class="order-modal-total"><span>Total</span><strong>${money(o.amount)} ${esc(o.currency)}</strong></div></section>
   <section class="order-modal-v2-section"><h3>Comprobante</h3>${receipt}</section>
   ${o.note?`<section class="order-modal-v2-section"><h3>Nota</h3><p class="order-modal-note">${esc(o.note)}</p></section>`:''}
   ${!admin?`<div class="rs-order-modal-help"><button class="btn btn-outline btn-sm" type="button" data-copy="${esc(o.code)}">Copiar código</button><button class="btn btn-primary btn-sm" type="button" data-support-order="${esc(o.code)}">Pedir ayuda con este pedido</button></div>`:''}
   ${actions}
  </div>
 </section>`;
 if(admin&&o.receiptAvailable)void loadAdminReceipt(code);
}

async function loadAdminReceipt(code){
 try{
  const data=await S.client?.auth.getSession();const token=data?.data?.session?.access_token;if(!token)throw Error('Sesión de administrador no disponible');
  const receiptUrl=apiURL('/api/admin/receipt?code='+encodeURIComponent(code)),res=await fetch(receiptUrl,{headers:{Authorization:'Bearer '+token,...(receiptUrl.startsWith('https://')?{apikey:DIRECT_SUPABASE_KEY}:{})},cache:'no-store'});
  if(!res.ok)throw Error('No se pudo abrir el comprobante privado');
  const type=res.headers.get('content-type')||'';if(!/^image\/(png|jpeg|webp)/.test(type))throw Error('El servidor no devolvió una imagen válida');
  const blob=await res.blob(),url=URL.createObjectURL(blob),slot=$('adminReceiptView');if(!slot){URL.revokeObjectURL(url);return}
  slot.innerHTML='<div class="receipt-preview-wrap"><img class="admin-image" alt="Comprobante del pedido"><button class="btn btn-outline btn-sm" id="toggleReceipt" type="button">Ampliar comprobante</button></div>';
  const img=slot.querySelector('img');img.src=url;img.addEventListener('load',()=>URL.revokeObjectURL(url),{once:true});
 }catch(e){const slot=$('adminReceiptView');if(slot)slot.textContent='No se pudo cargar el comprobante: '+e.message}
}

async function changeOrderStatus(code,status){if(!await RSDialog.confirm(status==='completed'?'¿Confirmas que la recarga fue entregada correctamente al jugador?':'¿Rechazar este pedido?'))return;try{if(PREVIEW)throw Error('El ADM real no se usa desde la vista previa.');await api('/api/admin/order-status',{method:'POST',body:{code,status,note:'Entrega confirmada manualmente por administración.',manualCompleted:status==='completed'}});$('modal').innerHTML='';await loadAdminOrders();notify('Estado actualizado en la base de datos.')}catch(e){notify(e.message)}}
async function adminAction(action,body){if(PREVIEW)throw Error('Sin backend en vista previa.');return api('/api/admin/'+action,{method:'POST',body})}
async function doPlanRequest(){if(!S.user){route('/cuenta');notify('Inicia sesión antes de solicitar un plan.');return}if(!S.profile){route('/cuenta');return}if(!await RSDialog.confirm('¿Enviar solicitud del plan por '+usdt(S.store.config.planPrice)+' USDT? No se realizará ningún cargo automático.'))return;try{const d=await api('/api/reseller/request',{method:'POST',body:{},auth:true});notify(d.message||'Solicitud registrada, pendiente de aprobación.')}catch(e){notify(e.message)}}
async function planStatus(id,approve){if(!await RSDialog.confirm(approve?'¿Verificaste de verdad el pago del plan antes de activarlo?':'¿Rechazar esta solicitud?'))return;try{await adminAction(approve?'approve-plan':'plan-reject',{requestId:Number(id),...(approve?{confirmedPayment:true}:{})});await loadPlanRequests();notify('Solicitud procesada.')}catch(e){notify(e.message)}}
async function processForms(f){const form=f.id;
if(form==='resellerWalletDepositForm'){
 if(!S.user||PORTAL_MODE!=='reseller')return notify('Inicia sesión en el portal de revendedores.');
 const button=f.querySelector('[type="submit"]');if(button)button.disabled=true;
 try{
  const file=f.elements.proof?.files?.[0]||null,proofData=file?await readReceipt(file):null;
  const payload={currency:String(f.elements.currency.value),amount:Number(f.elements.amount.value),senderPhone:String(f.elements.senderPhone.value||'').trim(),txHash:String(f.elements.txHash.value||'').trim(),proofData};
  const result=await api('/api/reseller/wallet/deposits',{method:'POST',auth:true,body:payload});
  await loadProfile();render();notify('Solicitud de recarga enviada. El saldo se acreditará cuando administración verifique el pago.');
 }catch(e){notify(e.message||'No se pudo enviar la solicitud.')}
 finally{if(button?.isConnected)button.disabled=false}
 return;
}
if(form==='resellerSubscribeForm'){
 if(!S.user||PORTAL_MODE!=='reseller')return notify('Inicia sesión en el portal de revendedores.');
 const tier=String(f.elements.tier.value),currency=String(f.elements.currency.value);
 if(!await RSDialog.confirm('¿Activar '+(tier==='level3'?'Level 3':'Level 2')+' descontando el pago de tu wallet en '+currency+'?'))return;
 const button=f.querySelector('[type="submit"]');if(button)button.disabled=true;
 try{
  const requestId=S.resellerSubscribeRequestId||(S.resellerSubscribeRequestId=crypto.randomUUID());
  const result=await api('/api/reseller/subscribe',{method:'POST',auth:true,body:{tier,currency,clientRequestId:requestId}});S.resellerSubscribeRequestId=null;
  await loadProfile();await loadResellerStorefront();render();
  notify('Plan '+(tier==='level3'?'Level 3':'Level 2')+' activado correctamente.');
 }catch(e){notify(e.message||'No se pudo activar el plan.')}
 finally{if(button?.isConnected)button.disabled=false}
 return;
}
if(form==='resellerOrderForm'){
 if(!S.user||PORTAL_MODE!=='reseller')return notify('Inicia sesión en el portal de revendedores.');
 const {o}=selection();if(!o)return notify('La oferta ya no está disponible.');
 const schema=targetSchema(o),payload={};
 let playerId='',zoneId='';
 if(schema.length){
  for(const field of schema){const value=String(f.elements['target_'+field.key]?.value||'').trim();if(!value||value.length>64)return notify('Completa '+targetFieldLabel(field));payload[field.key]=value;}
  playerId=String(payload.player_id||payload.user_id||payload.service_user_id||Object.values(payload)[0]||'').slice(0,80);
  zoneId=String(payload.zone_id||payload.server||'').slice(0,50);
 }else{
  playerId=String(f.elements.playerId?.value||'').trim();zoneId=String(f.elements.zoneId?.value||'').trim();
  if(playerId.length<3)return notify('Introduce un ID de jugador válido.');
  payload.player_id=playerId;if(zoneId)payload.zone_id=zoneId;
 }
 const currency=String(f.elements.currency.value);
 if(!await RSDialog.confirm('Se descontará el precio actualizado de tu wallet en '+currency+'. ¿Confirmar el pedido?'))return;
 const button=f.querySelector('[type="submit"]');if(button)button.disabled=true;
 try{
  const result=await api('/api/reseller/orders',{method:'POST',auth:true,body:{offerId:o.id,clientRequestId:crypto.randomUUID(),playerId,zoneId,targetPayload:payload,currency}});
  await loadProfile();await loadResellerOrders({quiet:true});render();notify('Pedido '+result.code+' registrado. El saldo fue descontado de tu wallet.');
  route('/reseller/orders');
 }catch(e){notify(e.message||'No se pudo crear el pedido.')}
 finally{if(button?.isConnected)button.disabled=false}
 return;
}
if(form==='walletDepositForm'){
 if(!S.user||!S.member)return notify('Disponible solo para revendedores activos.');
 const button=f.querySelector('[type="submit"]');if(button)button.disabled=true;
 try{
  const data=await api('/api/wallet/deposit',{method:'POST',auth:true,body:{amount:Number(f.elements.amount.value)}});
  S.walletDeposit=data.deposit;render();notify('Solicitud generada. Verifica la red y el importe exacto antes de transferir.');
 }catch(e){notify(e.message||'No se pudo generar la solicitud. No envíes fondos.')}
 finally{if(button?.isConnected)button.disabled=false}
 return;
}
if(form==='walletDepositVerifyForm'){
 if(!S.user||!S.member||!S.walletDeposit)return notify('No hay ninguna recarga pendiente.');
 const button=f.querySelector('[type="submit"]');if(button)button.disabled=true;
 try{
  const d=await api('/api/wallet/deposit/verify',{method:'POST',auth:true,body:{id:S.walletDeposit.id,txHash:f.elements.txHash.value.trim()}});
  if(d.status==='confirmed'){await loadProfile();render();notify('Transferencia confirmada. Saldo USDT acreditado.')}else notify('Pago todavía sin confirmar.');
 }catch(e){notify(e.message||'No se pudo verificar la transacción.')}
 finally{if(button?.isConnected)button.disabled=false}
 return;
}

if(form==='playerForm'){const {o}=selection();if(isPinOffer(o)){if(!S.user||!o?.purchasable)return notify('Este PIN no admite pedidos ahora.');S.playerId='PIN';S.zoneId='';S.targetPayload={product_type:'pin'};S.step=2;route(checkoutPaths[2]);return}const schema=targetSchema(o);if(schema.length){S.targetPayload={};for(const field of schema){const value=String(f.elements['target_'+field.key]?.value||'').trim();if(!value||value.length>64)return notify('Completa '+(field.label||field.key));S.targetPayload[field.key]=value;}S.playerId=String(S.targetPayload.player_id||S.targetPayload.user_id||S.targetPayload.service_user_id||Object.values(S.targetPayload)[0]||'SIN-DATOS').slice(0,80);S.zoneId=String(S.targetPayload.zone_id||S.targetPayload.server||'').slice(0,30)}else{S.playerId=f.elements.playerId.value.trim();S.zoneId=f.elements.zoneId.value.trim();S.targetPayload={}}if(S.playerId.length<3)return notify('Revisa el ID de jugador.');if(PREVIEW||S.idPreview||!S.store?.salesEnabled||!o?.purchasable)return notify('Esta oferta no está habilitada para pedidos reales.');if(!S.user)return notify('Inicia sesión antes de continuar con la compra.');if(!o.providerProductId)return notify('Esta oferta no está vinculada a un producto real del proveedor.');try{const data=await api('/api/player/validate',{method:'POST',auth:true,body:{productId:o.providerProductId,targetPayload:Object.keys(S.targetPayload).length?S.targetPayload:{player_id:S.playerId}}});if(data.status==='invalid')return notify('No se reconoce ese ID para esta oferta. Comprueba el identificador y la región de la cuenta.');if(data.status==='unverified'){if(!await RSDialog.confirm('No se puede comprobar automáticamente este ID. Verifica que esté correcto: una recarga enviada a otra cuenta podría no recuperarse. ¿Quieres continuar?'))return;S.playerName='';notify('ID sin validación automática. Comprueba los datos antes de pagar.')}else if(data.status==='valid'){S.playerName=String(data.playerName||'').slice(0,65);notify(S.playerName?'Jugador confirmado: '+S.playerName:'ID aceptado.')}else return notify('No fue posible comprobar el ID. Reintenta antes de pagar.')}catch(e){return notify('No se pudo validar la cuenta: '+e.message)}S.step=2;route(checkoutPaths[2]);return}
if(form==='methodForm'){
 const selected=f.querySelector('input[name="payment"]:checked');
 if(!selected||selected.disabled)return notify('Selecciona un método de pago disponible.');
 S.payment=selected.value;S.proof=null;S.proofName='';S.paymentLease=null;if(['mobile','wallet','card'].includes(S.payment)){try{S.paymentLease=await api('/api/payments/lease',{method:'POST',auth:true,body:{method:S.payment}})}catch(e){return notify(e.message)}}
 route(checkoutPaths[3]);return;
}
if(form==='paymentForm'){
 S.payment=String(S.payment||'mobile');
 if(['mobile','wallet','card'].includes(S.payment)&&(!S.paymentLease||Date.parse(S.paymentLease.expiresAt||'')<=Date.now())){notify('La reserva venció. Selecciona nuevamente el método de pago.');S.step=2;route(checkoutPaths[2]);return}
 const selected=selection().o;if(PREVIEW||!S.store?.salesEnabled||!selected?.purchasable)return notify('Esta oferta no está habilitada para compras reales.');
 if(S.payment==='usdt_bep20'){
  if(isPinOffer(selected))return notify('Los PIN utilizan verificación manual del pago. Elige otro método disponible.');
  if(!S.store.cryptoBep20Enabled)return notify('USDT BEP-20 todavía no está habilitado. No envíes fondos.');
  if(!S.user)return notify('Inicia sesión para utilizar USDT.');
  return createCryptoInvoice();
 }
 if(PREVIEW||S.idPreview)return notify('La vista de pruebas no registra pedidos reales.');
 if(!S.user)return notify('Inicia sesión antes de realizar una compra.');
 S.sourcePhone=S.payment==='mobile'?$('originPhone')?.value.trim()||'':'';
 if(S.payment==='mobile'&&!/^[0-9]{8}$/.test(S.sourcePhone))return notify('El teléfono de origen necesita ocho dígitos.');
 if(S.payment==='wallet'&&!S.store.config.walletPhone)return notify('MiTransfer todavía no está configurado.');
 if(!$('confirmOrder')?.checked)return notify('Confirma que realizaste la transferencia antes de enviar la solicitud.');
 const file=$('proofFile')?.files[0];if(!file&&!S.proof)return notify('Adjunta una captura del comprobante.');
 let waTab=null; // El mensaje por WhatsApp es opcional; nunca se abre automáticamente.
 try{if(file){S.proof=await readReceipt(file);S.proofName=file.name}await submitOrder(waTab)}catch(e){waTab?.close?.();notify(e.message)}
 return;
}

if(form==='myPasswordForm'){
 const button=f.querySelector('[type="submit"]');if(button)button.disabled=true;
 try{
  if(!S.user||!S.client)throw Error('Inicia sesión para cambiar tu contraseña.');
  const password=String(f.elements.password.value);
  if(password!==String(f.elements.confirmPassword.value))throw Error('Las contraseñas no coinciden.');
  if(password.length<10||password.length>72||!/[A-Za-zÁÉÍÓÚáéíóúÑñ]/.test(password)||!/[0-9]/.test(password))throw Error('Usa entre 10 y 72 caracteres con letras y números.');
  const {error}=await S.client.auth.updateUser({password});
  if(error)throw Error('No se pudo actualizar: '+error.message);
  f.reset();notify('Tu contraseña se actualizó correctamente.');
 }catch(e){notify(e.message||'No se pudo actualizar la contraseña.')}
 finally{if(button?.isConnected)button.disabled=false}
 return;
}
if(form==='profileForm')return saveProfile(f);
if(form==='phoneAuthForm'){if(PORTAL_MODE==='reseller'&&S.phoneRegister)S.phoneRegister=false;
 if(PREVIEW){notify('Vista previa. Para registrarte necesitas el servidor conectado.');return}
 if(!S.client){notify('La autenticación no está configurada en el servidor.');return}
 const button=f.querySelector('[type="submit"]');if(button)button.disabled=true;
 try{
  applyRememberPreference(f.elements.rememberProfile?.checked===true);
  const phone=internationalPhoneFromForm(f),password=f.elements.password.value;let registration=null;
  // International E.164 numbers are validated again on the server.
  if(S.phoneRegister){
   const fullName=f.elements.fullName.value.trim();
   if(password.length<10||!/[A-Za-zÁÉÍÓÚáéíóúÑñ]/.test(password)||!/[0-9]/.test(password))throw Error('La contraseña necesita 10 caracteres, letras y números.');
   registration=await api('/api/auth/phone-register',{method:'POST',body:{fullName,phone,password,website:f.elements.website.value}});
  }
  const email=aliasForInternationalPhone(phone);
  const {data,error}=await S.client.auth.signInWithPassword({email,password});if(error)throw Error('Número o contraseña incorrectos.');
  S.user=data.user;await loadProfile();let next='/inicio';try{const saved=sessionStorage.getItem('rs_checkout_return');if(saved){next=saved;sessionStorage.removeItem('rs_checkout_return')}}catch{}route(next);notify(S.phoneRegister?`Registro completado. Cuenta asociada al número ${registration?.phone||phone}.`:'Bienvenido de nuevo.');
 }catch(e){const msg=String(e.message||'');const limited=e.status===429||/rate.limit|too.many.requests|demasiad[oa]s solicitudes|intentos frecuentes|límite de (intentos|solicitudes)/i.test(msg);notify(limited?'El servicio de registro ha limitado temporalmente las solicitudes. No vuelvas a enviar el formulario repetidamente. Contacta con soporte si fue tu primer intento.':e.status===409||/already.registered|ya existe|ya est[aá] registrado/i.test(msg)?'Este número ya tiene una cuenta. Selecciona Iniciar sesión.':msg||'No se pudo completar el acceso.');}
 finally{if(button)button.disabled=false;}
 return;
}
if(form==='adminLoginForm'){if(PREVIEW){notify('El panel administrativo solo está disponible en el sitio principal.');return}try{const d=await api('/api/admin/login',{method:'POST',auth:true,body:{}});S.admin=!!d.ok;if(!S.admin)throw Error('Cuenta sin permisos ADM');route('/admin');loadAdminOrders();loadCustomers()}catch(e){$('adminError')?.classList.remove('hide');notify(e.message)}return}
if(form==='adminCryptoConfigForm'){const btn=f.querySelector('[type="submit"]');if(btn){btn.disabled=true;btn.textContent='Verificando API…'}try{const apiKey=String(f.elements.apiKey.value||'').trim(),ipnSecret=String(f.elements.ipnSecret.value||'').trim();const result=await adminAction('crypto/configure',{apiKey,ipnSecret});if(result.ok!==true)throw Error(result.error||'La pasarela no confirmó las credenciales');f.reset();await loadCryptoStatus();notify('USDT BEP-20 conectado. Los cobros siguen desactivados hasta tu confirmación.')}catch(e){notify('Error de conexión USDT: '+e.message)}finally{if(btn?.isConnected){btn.disabled=false;btn.textContent='Guardar conexión BEP-20'}}return}
if(form==='adminCommerceForm'){const btn=f.querySelector('button[type="submit"]');if(!btn||btn.disabled)return;const enable=btn.value==='enable';const limit=Number(f.elements.maxSupplierOrderUsdt?.value||10);if(!Number.isFinite(limit)||limit<0.01||limit>1000)return notify('Revisa el límite de costo de recarga.');if(enable&&!await RSDialog.confirm('Esto ACTIVARÁ los pagos reales de clientes y permitirá recargas que consumen tu saldo de Central One después de que confirmes el pago. No existe sandbox. ¿Estás seguro?'))return;if(!enable&&!await RSDialog.confirm('¿Desactivar nuevas solicitudes y recargas reales? Los pedidos existentes conservarán su estado.'))return;btn.disabled=true;try{const d=await adminAction('commerce/settings',{enabled:enable,confirmRealFunds:enable,maxSupplierOrderUsdt:limit});if(!d.ok)throw Error(d.error||'Operación no confirmada');await Promise.all([loadCommerceSettings(),syncStore({quiet:true}),loadCentralOneOrdersStatus()]);route('/admin/integrations');notify(d.message||'Estado comercial actualizado.')}catch(e){notify('No se pudo cambiar el estado de las ventas: '+e.message)}finally{if(btn.isConnected)btn.disabled=false}return}
if(form==='adminCoOrdersConnectForm'){const button=f.querySelector('button[type="submit"]');if(button){button.disabled=true;button.textContent='Comprobando…'}try{const key=String(f.elements.apiKey.value||'').trim();const d=await adminAction('centralone/orders/connect',{apiKey:key});if(!d.ok)throw Error(d.error||'No se confirmó la clave');f.reset();notify('Clave de pedidos guardada y permiso de consulta verificado. No se ha realizado ninguna compra.');await loadCentralOneOrdersStatus()}catch(e){notify('No se pudo conectar la clave de pedidos: '+e.message)}finally{if(button.isConnected){button.disabled=false;button.textContent='Guardar clave de pedidos'}}return}
if(form==='adminCoConnectForm'){const button=f.querySelector('button[type="submit"]');button.disabled=true;try{const key=String(f.elements.apiKey.value||'').trim();const d=await adminAction('centralone/connect',{apiKey:key});f.reset();S.coConnected=true;S.coStatusChecked=true;notify(d.message||'Central One conectado.');route('/admin/offers');await loadCentralOneProducts()}catch(e){notify(e.message);button.disabled=false}return}
if(form==='adminProviderSearchForm'){S.coQuery=f.elements.q.value.trim();S.coFamily=f.elements.family.value;S.coRegion=f.elements.region.value;S.coCategory=f.elements.category.value;S.coProducts=[];await loadCentralOneProducts();return}
if(form==='adminLinkedOfferForm'){const button=f.querySelector('button[type="submit"]');if(!button||button.disabled)return;button.disabled=true;button.textContent='Guardando…';try{const d=await adminAction('centralone/offer',{gameId:f.elements.gameId.value,productId:f.elements.productId.value,displayName:f.elements.displayName.value.trim(),gainSm:Number(f.elements.gainSm.value),featured:f.elements.featured.checked});if(!d.ok||!d.offer?.id)throw Error('El proveedor no confirmó la oferta');notify(d.offer?.active?'Oferta publicada en el catálogo. Las compras siguen desactivadas.':'Oferta guardada sin publicar; comprueba las existencias de Central One.');S.coSelected=null;S.coNewLabel='';S.coNewGain=0;await loadAdminAllOffers();await syncStore({quiet:true});route('/admin/offer-list')}catch(e){notify('No se guardó la oferta: '+e.message);if(button.isConnected){button.disabled=false;button.textContent='Guardar oferta'}}return}
if(form==='adminManualOfferForm'){const btn=f.querySelector('[type="submit"]');if(btn){btn.disabled=true;btn.textContent='Guardando…'}try{const fd=new FormData(f);const d=await adminAction('offer-manual',{gameId:fd.get('gameId'),name:fd.get('name'),provider:fd.get('provider'),providerPriceUsdt:Number(fd.get('providerPriceUsdt')),gainSm:Number(fd.get('gainSm')),productKey:fd.get('productKey')});if(!d.ok||!d.offer?.id)throw Error('El servidor no confirmó la oferta');await loadAdminAllOffers();notify('Oferta manual guardada como BORRADOR en Supabase.');route('/admin/offer-list')}catch(e){notify('No se guardó la oferta: '+e.message)}finally{if(btn?.isConnected){btn.disabled=false;btn.textContent='Guardar borrador manual'}}return}
if(form==='adminOfferForm'){try{const b={gameId:f.elements.gameId.value,provider:S.selectedProvider,productId:f.elements.productId.value,gainSm:Number(f.elements.gainSm.value)};const d=await adminAction('offer',b);notify('Oferta vinculada: '+d.product);await syncStore();route('/admin/offers')}catch(e){notify(e.message)}return}
if(form==='adminSettingsForm'){const fd=new FormData(f);const b={buySmPerUsdt:Number(fd.get('buySmPerUsdt')),cupPerSm:Number(fd.get('cupPerSm')),cardFee:Number(fd.get('cardFee')),mobilePhone:fd.get('mobilePhone'),walletPhone:fd.get('walletPhone'),cardNumber:fd.get('cardNumber'),confirmPhone:fd.get('confirmPhone'),planPrice:fd.get('planPrice')===''?null:Number(fd.get('planPrice')),planDays:Number(fd.get('planDays')),operatorName:fd.get('operatorName'),supportEmail:fd.get('supportEmail'),supportWhatsapp:fd.get('supportWhatsapp')};try{await adminAction('settings',b);await syncStore({quiet:true});await loadAdminSettings();route('/admin/settings');notify('Tasas, contactos y datos de pago guardados.')}catch(e){notify(e.message)}return}
if(form==='adminFamilyForm'){if(!await RSDialog.confirm('¿Publicar todos los productos disponibles de esta familia con la ganancia elegida?'))return;try{const r=await adminAction('import-family',{gameId:f.elements.gameId.value,familyId:f.elements.familyId.value,gainSm:Number(f.elements.gainSm.value)});await syncStore();await loadAdminAllOffers();notify('Importación: '+r.created+' nuevas y '+r.updated+' actualizadas.')}catch(e){notify(e.message)}return}
if(form==='adminCustomerPasswordForm'){
 const button=f.querySelector('[type="submit"]');if(button)button.disabled=true;
 try{
  const userId=String(f.elements.userId.value),password=String(f.elements.password.value);
  if(password.length<10||password.length>72||!/[A-Za-zÁÉÍÓÚáéíóúÑñ]/.test(password)||!/[0-9]/.test(password))throw Error('Usa una contraseña de 10 a 72 caracteres con letras y números.');
  if(!f.elements.identityConfirmed.checked)throw Error('Primero verifica la identidad del cliente.');
  if(!S.admin||PREVIEW)throw Error('Esta operación solo funciona en el ADM real.');
  const result=await adminAction('customer-password',{userId,password,identityConfirmed:true});
  if(!result.ok)throw Error('La contraseña no fue actualizada.');
  $('modal').innerHTML=`<div class="card modal-card rs-password-modal" role="dialog" aria-modal="true"><div class="modal-head"><h2>Contraseña actualizada</h2><button class="btn btn-ghost btn-sm" id="closeModal" type="button">Cerrar</button></div><p>El servidor confirmó el cambio. Copia la contraseña y entrégala al titular.</p><label class="field">Nueva contraseña<input id="customerResetOnce" type="text" readonly value="${esc(password)}"></label><button type="button" class="btn btn-primary btn-wide" id="copyCustomerResetPassword">Copiar contraseña</button><p class="rs-v3-help">Solo se muestra hasta cerrar esta ventana. No se guarda en el panel.</p></div>`;
 }catch(e){notify(e.message||'No se pudo cambiar la contraseña.')}
 finally{if(button?.isConnected)button.disabled=false}
 return;
}
if(form==='adminCustomerEditForm'){try{await adminAction('customer-profile',{userId:f.elements.userId.value,fullName:f.elements.fullName.value,phone:f.elements.phone.value});$('modal').innerHTML='';await loadCustomers();notify('Perfil actualizado en Supabase.')}catch(e){notify(e.message)}return}
if(form==='adminOfferEditForm'){try{await adminAction('offer-edit',{id:f.elements.id.value,gainSm:Number(f.elements.gainSm.value)});$('modal').innerHTML='';await syncStore();await loadAdminAllOffers();notify('Oferta actualizada.')}catch(e){notify(e.message)}return}
if(form==='adminOrderSearchForm'){S.admSearch=f.elements.q.value.trim().toUpperCase();loadAdminOrders();return}}
async function syncStore({quiet=false}={}){if(PREVIEW||!S.ready)return;const d=await api('/api/storefront');S.store=d;if(!quiet&&!document.activeElement?.closest('form'))render()}
let lastStoreRefresh=0,refreshInFlight=false;
async function refreshSharedCatalog(){if(PREVIEW||!S.ready||refreshInFlight||document.visibilityState==='hidden')return;if(Date.now()-lastStoreRefresh<12000)return;refreshInFlight=true;try{await syncStore({quiet:true});if(!document.activeElement?.closest('form'))render();lastStoreRefresh=Date.now();if(S.admin&&['/admin/games','/admin/offer-list'].includes(S.route)){await Promise.all([loadAdminAllOffers(),...(S.route==='/admin/games'?[loadAdminGames()]:[])])}}catch(e){console.warn('Catálogo no actualizado',e.message)}finally{refreshInFlight=false}}
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')refreshSharedCatalog()});window.addEventListener('focus',refreshSharedCatalog);window.addEventListener('online',refreshSharedCatalog);
document.addEventListener('submit',e=>{if(!e.target.id)return;e.preventDefault();processForms(e.target)});
document.addEventListener('invalid',e=>{const f=e.target.closest?.('form');if(!f||!f.id?.startsWith('admin'))return;const field=e.target;notify('Falta completar o corregir: '+(field.closest('.field')?.querySelector('label')?.textContent||field.name||'campo obligatorio'));},true);
document.addEventListener('change',e=>{const t=e.target;if(t.id==='rsCatalogSort'){CATALOG_UI.sort=t.value;render();return}if(t.id==='rsCatalogCategory'){CATALOG_UI.category=t.value;render();return}if(t.id==='adminMobileNav'){if(t.value.startsWith('/admin'))route(t.value);return}if(t.id==='gameRegionFilter'){if(S.gameId)S.regionFilter[S.gameId]=t.value;render();return}if(t.id==='coOfferGame'){S.coNewGame=t.value;return}if(t.id==='coFamilyFilter'){S.coFamily=t.value;S.coProducts=[];loadCentralOneProducts();return}if(t.id==='providerPicker'){S.selectedProvider=t.value;S.apiProducts=[];render();return}if(t.name==='payment'&&S.route==='/checkout'){S.payment=t.value;S.paymentLease=null;const dynamic=$('paymentDynamic');if(dynamic)dynamic.innerHTML=paymentFields();const total=document.querySelector('.payment-total-v6');if(total)total.outerHTML=paymentTotalV6();const upload=document.querySelector('.proof-upload-v6');if(upload)upload.hidden=S.payment==='usdt_bep20';const proofInput=$('proofFile');if(proofInput){proofInput.required=S.payment!=='usdt_bep20';proofInput.disabled=S.payment==='usdt_bep20'}const proofNote=document.querySelector('.payment-proof-note-v6');if(proofNote)proofNote.hidden=S.payment==='usdt_bep20';const confirmText=$('confirmOrderText');if(confirmText)confirmText.textContent=S.payment==='usdt_bep20'?'Confirmo que utilizaré exclusivamente la red BNB Smart Chain (BEP-20) y el importe exacto.':'Confirmo que realicé el pago indicado y que la captura corresponde a esta solicitud.';const sum=document.querySelector('.checkout-summary');if(sum)sum.outerHTML=sumBox();document.querySelectorAll('.payment-option-v5').forEach(el=>el.classList.toggle('active',el.querySelector('input')?.checked));}if(t.id==='proofFile'&&t.files?.[0]){S.proofName=t.files[0].name;notify('Captura seleccionada: '+S.proofName)}});
document.addEventListener('input',e=>{const t=e.target;if(t.id==='coProfitSm'){S.coNewGain=Number(t.value)||0;const preview=$('adminPricePreview');if(preview)preview.innerHTML=adminPricePreview()}if(t.id==='coDisplayName')S.coNewLabel=t.value;if(e.target.id==='searchGames'){S.search=e.target.value;const pos=e.target.selectionStart;render();const i=$('searchGames');i?.focus();try{i.setSelectionRange(pos,pos)}catch{}}if(e.target.id==='orderSearch'){S.search=e.target.value;const pos=e.target.selectionStart;render();const i=$('orderSearch');i?.focus();try{i.setSelectionRange(pos,pos)}catch{}}});
document.addEventListener('click',async e=>{const t=e.target.closest('button,a,[data-href]');if(!t)return;
if(t.dataset.appCategory!==undefined){
 const selected=String(t.dataset.appCategory||'all');
 const exists=selected==='all'||(S.store?.games||[]).some(g=>g.tag===selected);
 if(!exists)return;
 CATALOG_UI.category=selected;CATALOG_UI.onlyFavorites=false;S.search='';
 if(S.route==='/catalog'||S.route==='/codes')render();else route('/catalogo');
 return;
}
if(t.dataset.gameProductKind){
 const kind=t.dataset.gameProductKind==='pin'?'pin':'topup';if(!S.gameId)return;
 S.productKind[S.gameId]=kind;S.regionFilter[S.gameId]='all';render();return;
}
if(t.dataset.favoriteGame){toggleFavoriteGame(t.dataset.favoriteGame);return}
if(t.dataset.supportOrder){requestOrderHelp(t.dataset.supportOrder);return}
if(t.id==='rsCatalogOffersOnly'){CATALOG_UI.onlyOffers=!CATALOG_UI.onlyOffers;render();return}
if(t.id==='rsCatalogFavoritesOnly'){CATALOG_UI.onlyFavorites=!CATALOG_UI.onlyFavorites;render();return}
if(t.id==='rsCatalogClear'){CATALOG_UI.sort='recommended';CATALOG_UI.category='all';CATALOG_UI.onlyOffers=false;CATALOG_UI.onlyFavorites=false;S.search='';render();return}
if(t.closest('[data-href]')&&t.dataset.href===undefined&&!t.hasAttribute('href')){const p=t.closest('[data-href]').dataset.href;if(p){route(p);return}}
const p=t.dataset.href||t.getAttribute('href');if(t.matches('[data-link]')||t.dataset.href){if(p&&p.startsWith('/')&&!p.startsWith('//')){e.preventDefault();route(p);return}}
if(t.id==='enableOrderNotifications'){if(!('Notification' in window))return notify('Este navegador no admite notificaciones. El contador de pedidos seguirá funcionando.');try{const permission=await Notification.requestPermission();notify(permission==='granted'?'Avisos activados mientras el panel esté abierto.':'Permiso no concedido. Puedes seguir consultando la bandeja del ADM.')}catch(e){notify('No se pudo activar el aviso: '+e.message)}return}
if(t.id==='openAdminPanel'){location.href=SITE_BASE+'/admin/roles.html';return}
if(t.id==='chooseRegister'){if(PORTAL_MODE==='reseller')return;S.phoneRegister=true;render();return}if(t.id==='chooseLogin'){S.phoneRegister=false;render();return}
if(t.id==='splashRetry'){bootstrap();return}if(t.id==='startGoogle'){startGoogle();return}if(t.id==='logout'){try{await S.client?.auth.signOut();S.user=null;S.profile=null;S.wallet=null;S.member=false;route('/')}catch(e){notify(e.message)}return}
if(t.dataset.resellerPinAssign){
 if(!S.admin)return notify('Acceso reservado para administración.');
 const id=t.dataset.resellerPinAssign;
 const pin=await RSDialog.prompt('Entrega segura de PIN a revendedor.\nPega el código real comprado en Central One:');
 if(pin===null)return;
 if(String(pin).trim().length<4)return notify('Debes introducir un PIN real válido.');
 if(!await RSDialog.confirm('¿Verificaste que el código corresponde a este pedido? La entrega lo marcará completado.'))return;
 try{const d=await adminAction('reseller/pin/assign',{id,pin:String(pin).trim()});await loadPlanRequests();notify(d.message||'PIN entregado y guardado cifrado.')}catch(e){notify('No se pudo entregar: '+e.message)}return;
}
if(t.dataset.pinAssign){
 if(!S.admin)return notify('Acceso reservado para administración.');
 const code=t.dataset.pinAssign,pin=await RSDialog.prompt('Entrega manual de PIN para '+code+'\nPega el código real recibido de Central One:');
 if(pin===null)return;
 if(String(pin).trim().length<4)return notify('Introduce un PIN real de al menos 4 caracteres.');
 if(!await RSDialog.confirm('¿Has comprobado el pago y el código exacto? Esta entrega finalizará el pedido.'))return;
 try{const d=await adminAction('pin/assign',{code,pin:String(pin).trim()});await loadAdminOrders();notify(d.message||'PIN cifrado y entregado.')}catch(e){notify('No se pudo entregar: '+e.message)}return;
}
if(t.dataset.pinReveal){
 try{const code=t.dataset.pinReveal;const d=await api('/api/pin/reveal?code='+encodeURIComponent(code),{auth:true});
 $('modal').innerHTML=`<section class="card modal-card order-modal-v2" role="dialog" aria-modal="true"><div class="order-modal-v2-head"><h2>Tu PIN digital</h2><button type="button" class="btn btn-outline" id="closeModal">Cerrar</button></div><p class="muted">Pedido: ${esc(code)}</p><div class="crypto-invoice-address"><small>CÓDIGO DE CANJE</small><code>${esc(d.pin)}</code><button type="button" class="btn btn-primary btn-sm" data-copy="${esc(d.pin)}">Copiar PIN</button></div><p class="muted small">Canjea únicamente en la región indicada en tu producto. No compartas este código con terceros.</p></section>`;
 }catch(e){notify(e.message)}return;
}
if(t.dataset.copy!==undefined){const str=t.dataset.copy;try{await navigator.clipboard.writeText(str);notify('Copiado correctamente')}catch{notify('No se pudo copiar. Mantén pulsado para seleccionar el dato.')}return}
if(t.dataset.addCart){addToCart(t.dataset.game,t.dataset.addCart);return}
if(t.dataset.cartRemove){removeFromCart(t.dataset.cartRemove);return}
if(t.id==='clearCart'){S.cart=[];persistCart();updateCartCount();render();notify('Carrito vaciado.');return}
if(t.dataset.cartBuy){startCheckout(t.dataset.game,t.dataset.cartBuy);return}
if(t.dataset.buy){startCheckout(t.dataset.game,t.dataset.buy);return}if(t.dataset.resellerBuy){startResellerCheckout(t.dataset.game,t.dataset.resellerBuy);return}if(t.dataset.subscribeTier){const f=$('resellerSubscribeForm');if(f?.elements.tier)f.elements.tier.value=t.dataset.subscribeTier;f?.scrollIntoView({behavior:'smooth',block:'center'});return}if(t.id==='refreshResellerOrders'){await loadResellerOrders();return}if(t.id==='enableClientOrderNotifications'){if(!('Notification'in window))return notify('Este navegador no soporta avisos.');const p=await Notification.requestPermission();notify(p==='granted'?'Avisos de entrega activados.':'No se concedió permiso para notificaciones.');return}
if(t.dataset.step){const num=Number(t.dataset.step);if(num>=1&&num<=3)route(checkoutPaths[num]);return}
if(t.id==='walletDepositCheck'){await refreshWalletDeposit(false);return}
if(t.id==='checkCryptoInvoice'){refreshCryptoInvoice(false);return}if(t.id==='refreshCurrentOrder'){await refreshCurrentOrder(false);return}
if(t.dataset.filter){S.filter=t.dataset.filter;render();return}
if(t.dataset.cryptoDetail){await viewCryptoInvoice(t.dataset.cryptoDetail);return}if(t.dataset.detail){showDetail(t.dataset.detail,t.dataset.admin==='1');return}
if(t.id==='toggleReceipt'){const slot=$('adminReceiptView');const expanded=slot?.classList.toggle('is-expanded');t.textContent=expanded?'Reducir comprobante':'Ampliar comprobante';return}
if(t.id==='closeModal'){$('modal').innerHTML='';return}
if(t.dataset.adminStatus){changeOrderStatus(t.dataset.code,t.dataset.adminStatus);return}
if(t.id==='requestPlan'){doPlanRequest();return}
if(t.id==='logoutAdmin'){try{await api('/api/admin/logout',{method:'POST'});S.admin=false;S.customerScanInitialized=false;S.adminCustomers=[];route('/')}catch(e){notify(e.message)}return}
if(t.id==='loadProvider'){loadProvider();return}
if(t.id==='syncCentralOffers'){try{const d=await adminAction('centralone/sync',{});notify('Central One: '+d.updated+' costos o existencias actualizados. La sincronización automática sigue activa cada 10 minutos.');await syncStore();await loadAdminAllOffers()}catch(e){notify(e.message)}return}
if(t.id==='refreshCryptoStatus'){await loadCryptoStatus();notify(S.cryptoConfigured?'NOWPayments configurado. USDT '+(S.cryptoEnabled?'activo.':'desactivado.'):'No existe una conexión de NOWPayments verificada.');return}
if(t.id==='toggleCryptoGateway'){const enabled=!S.cryptoEnabled;if(enabled){if(!await RSDialog.confirm('Confirma que NOWPayments permite legalmente procesar pagos para tu negocio y clientes. Al activar podrás recibir fondos reales en USDT BEP-20. ¿Deseas continuar?'))return;if(!await RSDialog.confirm('La pasarela puede cobrar comisiones y exigir pagos mínimos. NO existe una factura de prueba. ¿Activar cobros reales?'))return}else if(!await RSDialog.confirm('¿Detener la creación de nuevas facturas USDT?'))return;t.disabled=true;try{const d=await adminAction('crypto/toggle',{enabled,confirmEligibility:enabled,confirmRealFunds:enabled});if(!d.ok)throw Error(d.error||'Estado no confirmado');await Promise.all([loadCryptoStatus(),syncStore({quiet:true})]);route('/admin/integrations');notify(d.message||'Estado de USDT actualizado.')}catch(e){notify('No se pudo activar USDT: '+e.message)}finally{if(t.isConnected)t.disabled=false}return}
if(t.id==='checkCentralOrders'){await loadCentralOneOrdersStatus();notify(S.coOrdersRead?'Clave de consulta de pedidos comprobada. No se ejecutaron compras.':'No hay una clave de pedidos conectada con orders:read.');return}
if(t.id==='testCentralConnection'){await loadCentralOneStatus();notify(S.coConnected?'Llave de Central One configurada.':'No hay una llave de Central One conectada.');return}
if(t.id==='refreshCentralCatalog'){await loadCentralOneProducts({force:true});return}
if(t.id==='moreCentralProducts'){await loadCentralOneProducts({more:true});return}
if(t.dataset.coType){const kind=t.dataset.coType;if(!['all','topup','pin'].includes(kind))return;if(S.coProductType!==kind){S.coProductType=kind;S.coRegion='';S.coCategory='';S.coSelected=null;S.coProducts=[];S.coTotal=0;loadCentralOneProducts()}return}if(t.dataset.coProduct){const p=S.coProducts.find(x=>x.productId===t.dataset.coProduct);if(!p)return;S.coSelected=p;S.coNewLabel=p.name;render();document.querySelector('#adminLinkedOfferForm')?.scrollIntoView({behavior:'smooth',block:'start'});return}
if(t.id==='reloadCatalogAdmin'||t.id==='reloadOffersAdmin'){await syncStore();await loadAdminAllOffers();return}
if(t.id==='syncProvider'){try{const r=await adminAction('sync',{provider:S.selectedProvider});await syncStore();notify('Costos sincronizados. Ofertas actualizadas: '+r.updated)}catch(e){notify(e.message)}return}
if(t.id==='previewAdmin'&&PREVIEW){S.admin=true;S.adminCustomers=[];route('/admin');notify('Panel de pruebas: las operaciones administrativas están bloqueadas.');return}
if(t.dataset.contact){const c=S.adminCustomers.find(x=>x.id===t.dataset.customerId);if(!c)return;const url=manualContactUrl(c.phone,t.dataset.contact,c.name);if(!url){notify('Número de teléfono inválido');return}if(t.dataset.contact==='sms')window.location.href=url;else window.open(url,'_blank','noopener,noreferrer');notify('Se abrió el mensaje. Envíalo manualmente y luego marca al cliente como contactado.');return}
if(t.dataset.review){const c=S.adminCustomers.find(x=>x.id===t.dataset.customerId);if(!c)return;if(PREVIEW)return notify('En la vista previa no puedes confirmar registros.');if(t.dataset.review==='confirmed'&&!await RSDialog.confirm('¿El cliente respondió personalmente que fue él quien se registró? Esto NO verifica la propiedad del teléfono.'))return;try{await adminAction('registration-review',{userId:c.id,status:t.dataset.review,channel:null});await loadCustomers();notify('Revisión administrativa guardada.')}catch(e){notify(e.message)}return}
if(t.id==='exportAdminCustomers'){
 downloadAdminCSV('clientes',[['Nombre','Telefono','Registro','Pedidos','Revision','Saldo USDT'],...S.adminCustomers.map(c=>[c.name,c.phone,c.createdAt,c.orders,c.reviewStatus,c.balanceUsdt])]);return;
}
if(t.id==='exportAdminOrders'){
 downloadAdminCSV('pedidos',[['Codigo','Cliente','Telefono','Juego','Oferta','Importe','Moneda','Estado','Pago','Fecha'],...S.adminOrders.map(o=>[o.code,o.customerName,o.customerPhone,o.game,o.offer,o.amount,o.currency,o.status,o.paymentStatus,o.created])]);return;
}
if(t.id==='refreshCustomers'){loadCustomers();return}
if(t.id==='refreshFulfillments'){loadFulfillments();loadAdminOrders();return}
if(t.dataset.customerAccess){
 if(!S.admin)return notify('Solo administración puede cambiar contraseñas.');
 const c=S.adminCustomers.find(c=>c.id===t.dataset.customerAccess);if(!c)return;
 $('modal').innerHTML=`<div class="card modal-card rs-password-modal" role="dialog" aria-modal="true"><div class="modal-head"><h2>Cambiar contraseña</h2><button class="btn btn-ghost btn-sm" id="closeModal" type="button">Cerrar</button></div><p><strong>${esc(c.name||'Cliente')}</strong> · ${esc(c.phone||c.email||'Sin contacto')}</p><p class="rs-v3-help">Estás cambiando la contraseña real de esta cuenta. Primero verifica la identidad del titular.</p><form id="adminCustomerPasswordForm" class="fields" autocomplete="off"><input name="userId" type="hidden" value="${esc(c.id)}"><label class="field">Nueva contraseña<input name="password" id="adminNewCustomerPassword" type="password" minlength="10" maxlength="72" autocomplete="new-password" placeholder="10 o más caracteres, letras y números" required></label><div class="rs-password-tools"><button type="button" class="btn btn-outline btn-sm" id="generateCustomerPassword">Generar contraseña</button><button type="button" class="btn btn-ghost btn-sm" id="toggleCustomerPassword">Mostrar</button></div><label class="rs-password-identity"><input type="checkbox" name="identityConfirmed" required> <span>Confirmo que verifiqué la identidad de este cliente y que pidió recuperar su cuenta.</span></label><button type="submit" class="btn btn-primary btn-wide">Guardar nueva contraseña</button></form><p class="rs-v3-help">Cuando termine, copia la contraseña y entrégala por un canal privado.</p></div>`;
 return;
}
if(t.id==='generateCustomerPassword'){
 const input=$('adminNewCustomerPassword');if(!input)return;
 const chars='ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789',bytes=new Uint8Array(18);
 crypto.getRandomValues(bytes);input.value='Rs7-'+Array.from(bytes,n=>chars[n%chars.length]).join('');input.type='text';input.focus();return;
}
if(t.id==='toggleCustomerPassword'){
 const input=$('adminNewCustomerPassword');if(!input)return;
 input.type=input.type==='password'?'text':'password';t.textContent=input.type==='password'?'Mostrar':'Ocultar';return;
}
if(t.id==='copyCustomerResetPassword'){
 const input=$('customerResetOnce');if(!input)return;
 try{await navigator.clipboard.writeText(input.value);notify('Contraseña copiada. Entrégala solo al titular.')}
 catch{input.focus();input.select();notify('Contraseña seleccionada para copiar manualmente.')}
 return;
}
if(t.dataset.editCustomer){const c=S.adminCustomers.find(c=>c.id===t.dataset.editCustomer);if(!c)return;$('modal').innerHTML=`<div class="card modal-card" role="dialog" aria-modal="true"><div class="modal-head"><h2>Editar cliente</h2><button class="btn btn-ghost btn-sm" id="closeModal">Cerrar</button></div><form id="adminCustomerEditForm" class="fields mt2"><input type="hidden" name="userId" value="${esc(c.id)}"><div class="field"><label>Nombre</label><input name="fullName" value="${esc(c.name)}" maxlength="90" required></div><div class="field"><label>Teléfono internacional</label><input name="phone" maxlength="19" value="${esc(c.phone)}" required></div><button class="btn btn-primary btn-wide" type="submit">Guardar cliente</button></form></div>`;return}
if(t.dataset.editOffer){const o=S.adminAllOffers.find(o=>o.id===t.dataset.editOffer);if(!o){notify('Actualiza ofertas en ADM');return}$('modal').innerHTML=`<div class="card modal-card" role="dialog" aria-modal="true"><div class="modal-head"><h2>Editar oferta</h2><button class="btn btn-ghost btn-sm" id="closeModal">Cerrar</button></div><p>${esc(o.name)} · ${esc(o.provider_name)}</p><form id="adminOfferEditForm" class="fields mt2"><input type="hidden" name="id" value="${esc(o.id)}"><div class="field"><label>Ganancia en SM</label><input type="number" name="gainSm" min="0" step="0.01" required value="${esc(o.gain_sm)}"></div><p class="notice">Puedes ajustar la ganancia sin cambiar la visibilidad de la oferta en el catálogo.</p><button class="btn btn-primary btn-wide" type="submit">Guardar oferta en Supabase</button></form></div>`;return}
if(t.dataset.verifyPayment){if(!await RSDialog.confirm('¿Confirmas que recibiste y verificaste el pago del pedido '+t.dataset.verifyPayment+'?'))return;try{await adminAction('verify-payment',{code:t.dataset.verifyPayment,confirmedPayment:true});notify('Pago verificado. La solicitud ya puede pasar a entrega.');await loadAdminOrders();await loadFulfillments()}catch(e){notify(e.message)}return}if(t.dataset.fulfill){if(!await RSDialog.confirm('¿Enviar la recarga de '+t.dataset.fulfill+' a Central One? El pago ya debe estar verificado. Esta operación puede consumir saldo real.'))return;try{const r=await adminAction('fulfill-order',{code:t.dataset.fulfill,paymentVerified:true});notify('Compra enviada al proveedor. Estado: '+(r.providerStatus||'confirmada'));await loadFulfillments();await loadAdminOrders()}catch(e){notify(e.message)}return}
if(t.dataset.reconcile){try{const r=await adminAction('reconcile-order',{orderId:t.dataset.reconcile});notify('Estado del proveedor: '+r.providerStatus);await loadFulfillments();await loadAdminOrders()}catch(e){notify(e.message)}return}
if(t.id==='reloadAdminOrders'){loadAdminOrders();return}
if(t.id==='refreshPlans'){loadPlanRequests();return}if(t.dataset.resellerDepositApprove||t.dataset.resellerDepositReject){const id=t.dataset.resellerDepositApprove||t.dataset.resellerDepositReject,approve=!!t.dataset.resellerDepositApprove;if(!await RSDialog.confirm(approve?'¿Verificaste el pago y deseas acreditar esta recarga?':'¿Rechazar esta recarga?'))return;try{await adminAction(approve?'reseller/wallet-deposit/approve':'reseller/wallet-deposit/reject',{id});await loadPlanRequests();notify(approve?'Saldo acreditado correctamente.':'Solicitud de recarga rechazada.')}catch(err){notify(err.message)}return}if(t.dataset.resellerOrderFulfill){const id=t.dataset.resellerOrderFulfill;if(!await RSDialog.confirm('Esto enviará una recarga REAL a Central One y gastará saldo del proveedor. El wallet del revendedor ya fue cobrado. ¿Confirmas el envío?'))return;try{const r=await adminAction('reseller/order/fulfill',{id});await loadPlanRequests();notify('Pedido enviado a Central One · '+(r.providerStatus||'en proceso'))}catch(err){notify(err.message)}return}if(t.dataset.resellerOrderReconcile){const id=t.dataset.resellerOrderReconcile;try{const r=await adminAction('reseller/order/reconcile',{id});await loadPlanRequests();notify('Estado de Central One: '+(r.providerStatus||r.status))}catch(err){notify(err.message)}return}if(t.dataset.resellerOrderStatus){const status=t.dataset.resellerOrderStatus,id=t.dataset.id;if(status==='rejected'&&!await RSDialog.confirm('Se rechazará el pedido y se reembolsará el saldo automáticamente. ¿Continuar?'))return;if(status==='completed'&&!await RSDialog.confirm('¿Confirmas que entregaste manualmente esta recarga?'))return;try{await adminAction('reseller/order/status',{id,status,manualCompleted:t.dataset.manualCompleted==='true',note:status==='completed'?'Entrega manual confirmada por administración.':''});await loadPlanRequests();notify(status==='rejected'?'Pedido rechazado y saldo reembolsado.':status==='completed'?'Pedido marcado como completado.':'Pedido marcado en proceso.')}catch(err){notify(err.message)}return}
if(t.dataset.approvePlan){planStatus(t.dataset.approvePlan,true);return}
if(t.dataset.rejectPlan){planStatus(t.dataset.rejectPlan,false);return}
if(t.dataset.offerVisibility){const id=t.dataset.offerVisibility,visible=t.dataset.visible==='1',offer=S.adminAllOffers.find(o=>o.id===id);if(!offer)return;if(!await RSDialog.confirm((visible?'¿Publicar':'¿Ocultar')+' «'+(offer.display_name||offer.name)+'» en el catálogo? Esto NO activa cobros ni recargas automáticas.'))return;t.disabled=true;try{const result=await adminAction('offer-visibility',{id,visible});if(result.ok!==true)throw Error(result.error||'Operación no confirmada');await syncStore({quiet:true});await loadAdminAllOffers();notify(visible?'Oferta visible en la tienda. Pagos y recargas reales aún desactivados.':'Oferta oculta del catálogo.')}catch(err){notify('No se actualizó la oferta: '+err.message)}finally{if(t.isConnected)t.disabled=false}return}
if(t.dataset.deleteOffer){if(!await RSDialog.confirm('¿Eliminar DEFINITIVAMENTE esta oferta? No podrás recuperarla.'))return;try{await adminAction('delete-offer',{id:t.dataset.deleteOffer,permanent:true});await Promise.all([syncStore(),loadAdminAllOffers()]);notify('Oferta eliminada de la base de datos.')}catch(e){notify(e.message)}return}

});
document.addEventListener('keydown',e=>{if(e.key==='Escape')$('modal').innerHTML='' });
bootstrap();
})();