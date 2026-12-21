const {test}=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const vm=require('node:vm');
const source=fs.readFileSync('assets/refills-main-v96.js','utf8');
test('guests can open public offers and news',async()=>{
 const s={user:null,modal:null,promoData:null},calls=[];let privateCalls=0,publicCalls=0;
 const c=vm.createContext({s,toast:()=>{throw Error('No debe mostrar un error de sesión')},modal:()=>calls.push(s.modal),edgeRequest:async()=>{privateCalls++;throw Error('Requiere sesión')},loadPublicChanges:async()=>{publicCalls++},Promise,document:{}});
 vm.runInContext(source.slice(source.indexOf('async function rsEngage('),source.indexOf('function modalTitle(',source.indexOf('async function rsEngage('))),c);
 await c.rsEngage('open-promos');
 assert.equal(s.modal,'news');assert.equal(s.promoData.length,0);assert.equal(calls.length,2);assert.equal(publicCalls,1);assert.equal(privateCalls,0);
});
function fn(name,next){return source.slice(source.indexOf('function '+name+'('),source.indexOf('function '+next+'('));}
const context=vm.createContext({esc:x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])),itemBy:()=>null,ITEMS:[],I:()=>'',rsReserveActions:()=>'',fmtMoney:String,s:{orders:[]}});
vm.runInContext(fn('rsRecipientConfig','paymentName'),context);
vm.runInContext(fn('clientOrderStatus','recentTopupStatus')+fn('rsReceiptMarkup','rsOpenReceipt')+fn('orderSummaryText','rsReserved')+fn('rsPurchaseProgress','checkoutPaymentInstructions'),context);
const order={ref:'RS-TEST',gameName:'Prueba',offer:'Oferta de prueba',player:'123456',total:100,currency:'SM',date:'29/11/2026',payment:'Saldo móvil',paymentStatus:'unpaid',status:'pending'};
test('unpaid receipt is yellow and never claims payment received',()=>{const html=context.rsReceiptMarkup(order);assert.match(html,/#f6c453/);assert.match(html,/verificando pago/);assert.doesNotMatch(html,/TOTAL PAGADO/);});
test('paid pending order is blue, not completed',()=>{const html=context.rsReceiptMarkup({...order,paymentStatus:'paid'});assert.match(html,/#61b8ff/);assert.match(html,/entrega pendiente/);assert.doesNotMatch(html,/Entregado correctamente/);});
test('completed and paid order is green',()=>assert.match(context.rsReceiptMarkup({...order,status:'completed',paymentStatus:'paid'}),/#43dfa0/));
test('failed order is red',()=>assert.match(context.rsReceiptMarkup({...order,status:'failed'}),/#ff828c/));
test('refund is explicit',()=>assert.match(context.rsReceiptMarkup({...order,status:'refunded',paymentStatus:'refunded'}),/Pedido reembolsado/));
test('receipt escapes product and recipient strings',()=>{const html=context.rsReceiptMarkup({...order,offer:'<img src=x onerror=alert(1)>',player:'<script>'});assert.doesNotMatch(html,/<script>/);assert.match(html,/&lt;img/);});
test('receipt text includes payment state and date',()=>{const text=context.orderSummaryText(order);assert.match(text,/Estado del pago: Sin confirmar/);assert.match(text,/29\/11\/2026/);});
test('four purchase steps remain consistent',()=>{const html=context.rsPurchaseProgress(2);for(const label of ['Juego','Recarga','Pago','Listo'])assert.match(html,new RegExp(label));});
test('receipt has only refresh and home actions',()=>{const html=context.rsReceiptMarkup(order);assert.match(html,/Actualizar pedido/);assert.match(html,/Ir al inicio/);assert.doesNotMatch(html,/save-receipt|copy-receipt/);});
const helpSource=source.slice(source.indexOf('function rsHelpVisual('),source.indexOf('function rsHelpCenter('));
vm.runInContext(helpSource,context);
vm.runInContext(source.slice(source.indexOf('function rsDlsLinkFormat('),source.indexOf('function rsDlsLinkFields(')),vm.createContext({URL}));
test('visual guides are labelled as illustrations',()=>{const html=context.rsHelpVisual('Pagar por MiTransfer');assert.match(html,/no es una captura real/);assert.match(html,/Copia teléfono/);});
test('unknown help topics do not invent steps',()=>assert.equal(context.rsHelpVisual('Unknown'),''));
const linkContext=vm.createContext({URL});vm.runInContext(source.slice(source.indexOf('function rsDlsLinkFormat('),source.indexOf('function rsDlsLinkFields(')),linkContext);
test('Google link format rejects lookalikes, credentials, HTTP and scripts',()=>{for(const url of ['https://play.google.com.evil.test/path','https://play.app.goo.gl.evil.test/ABCDEFGH','https://evil.test/play.google.com','https://user@play.google.com/path','http://play.app.goo.gl/ABCDEFGH','javascript:alert(1)','https://play.google.com/','https://play.app.goo.gl/short','https://play.app.goo.gl/ABCDEFGH?redirect=evil'])assert.equal(linkContext.rsDlsLinkFormat(url),false,url);});
test('Google payment request short link is screened without claiming it is valid',()=>{assert.equal(linkContext.rsDlsLinkFormat('https://play.app.goo.gl/ExampleCode1234'),true);assert.equal(linkContext.rsDlsLinkFormat('https://play.google.com/example-request'),false);});
test('DLS guide starts with VPN and describes Google Play request link without accepting payment',()=>{const c=vm.createContext({s:{dlsGoogleLink:''},esc:context.esc});vm.runInContext(source.slice(source.indexOf('function rsDlsLinkFields('),source.indexOf('async function rsDlsSend(')),c);const html=c.rsDlsLinkFields();assert.ok(html.indexOf('Activa una VPN')<html.indexOf('Abre DLS'));assert.match(html,/Solicitar que otra persona pague/);assert.match(html,/la VPN por sí sola no cambia esa región/);assert.match(html,/No pagues hasta recibir su autorización/);});
test('player card only offers saving after provider verification',()=>{const c=vm.createContext({s:{detailId:'game',player:'123',playerCheck:{offerId:'offer',player:'123',status:'valid',name:'Jugador'}},itemBy:()=>({id:'game',name:'Juego'}),isRobloxUsernameGame:game=>!!game&&(/roblox/i.test(String(game.id||''))||/roblox/i.test(String(game.name||''))),esc:context.esc,I:()=>''});vm.runInContext(fn('playerVerificationCard','rsDlsAttachOffers'),c);assert.match(c.playerVerificationCard({id:'offer'}),/Guardar ID/);c.s.playerCheck.status='unverified';assert.doesNotMatch(c.playerVerificationCard({id:'offer'}),/Guardar ID/);});
test('session renewal failure reuses a still valid token',async()=>{const c=vm.createContext({s:{authSession:{access_token:'valid',refresh_token:'refresh',expires_at:Math.floor(Date.now()/1000)+45}},rsSessionRefresh:null,authStoredSession:()=>null,authRequest:async()=>{throw Error('network')},clearAuthSession:()=>{},saveAuthSession:x=>x,Date,Math,Error});vm.runInContext(source.slice(source.indexOf('async function validAuthSession('),source.indexOf('async function edgeRequest(')),c);assert.equal((await c.validAuthSession()).access_token,'valid');});
test('LATAM region shows only its name and offer count',()=>{const c=vm.createContext({});vm.runInContext(source.slice(source.indexOf('function regionDisplayName('),source.indexOf('function gameFamilyKey(')),c);assert.equal(c.regionDisplayName('LATAM'),'Latinoamérica');assert.equal(c.regionDescription('LATAM'),'');assert.equal(c.regionDisplayName('NA'),'Norte América');});
test('duplicate warning only matches an active purchase for the same recipient and offer',()=>{const c=vm.createContext({s:{orders:[{ref:'RS-OLD',gameId:'g',offerId:'o',player:'123',status:'pending',paymentStatus:'unpaid'},{ref:'RS-DONE',gameId:'g',offerId:'o',player:'999',status:'completed',paymentStatus:'paid'}]}});vm.runInContext(fn('rsPendingDuplicate','playerVerificationCard'),c);assert.equal(c.rsPendingDuplicate('g','o','123').ref,'RS-OLD');assert.equal(c.rsPendingDuplicate('g','o','999'),undefined);assert.equal(c.rsPendingDuplicate('g','different','123'),undefined);});
test('Transfermóvil asks for an operation number without requiring an image',()=>{
 const checkout=source.slice(source.indexOf("case 'checkout':"),source.indexOf("case 'usdt-wallet-pay':"));
 const resume=source.slice(source.indexOf("case 'resume-reserved':"),source.indexOf("case 'order':",source.indexOf("case 'resume-reserved':")));
 assert.match(checkout,/Número de operación/);
 assert.doesNotMatch(checkout,/payment-proof|type="file"/);
 assert.doesNotMatch(resume,/resume-proof|type="file"/);
 const backend=fs.readFileSync('supabase/functions/rs10-api/index.ts','utf8');
 assert.match(backend,/method==='card'&&b\.receipt/);
 assert.match(backend,/\['card','wallet'\]\.includes\(order\.method\)&&!order\.payment_reference/);
});
test('payment instructions show only the required destination and Transfermóvil confirmation number',()=>{
 vm.runInContext(fn('checkoutPaymentInstructions','modal'),context);
 context.s.payment='cup';context.s.paymentConfig={cupCard:'1234',cupConfirmPhone:'5678'};
 const html=context.checkoutPaymentInstructions();
 assert.match(html,/Tarjeta a la que transfieres/);
 assert.match(html,/Número de confirmación/);
 assert.match(html,/1234/);assert.match(html,/5678/);
 assert.doesNotMatch(html,/VERIFICACIÓN AUTOMÁTICA|SUBE LA CAPTURA|payment-proof/);
});
test('wallet deposits show the effective customer exchange rate',()=>{
 const c=vm.createContext({});vm.runInContext(fn('walletDepositRateLabel','checkoutPaymentInstructions'),c);
 assert.equal(c.walletDepositRateLabel('USDT',300,2),'1 USDT = 1 USDT');
 assert.equal(c.walletDepositRateLabel('SM',300,2),'1 USDT = 300 SM');
 assert.equal(c.walletDepositRateLabel('CUP',300,2),'1 USDT = 600 CUP');
 assert.equal(c.walletDepositRateLabel('SM',329.2,2),'1 USDT ≈ 329 SM');
 assert.equal(c.walletDepositRateLabel('CUP',164.6,2),'1 USDT ≈ 329 CUP');
 assert.equal(c.walletDepositRateLabel('CUP',0,0),'Tasa no disponible');
});
test('wallet card has both copy actions beside its payment data',()=>{
 const wallet=source.slice(source.indexOf("case 'wallet':"),source.indexOf("case 'reseller-deposit':"));
 assert.match(wallet,/settings\.CARD\?\.confirmPhone/);
 assert.match(wallet,/Número para confirmar la transferencia/);
 assert.match(wallet,/data-action="wallet-copy-confirmation"/);
 assert.match(wallet,/data-action="wallet-copy-recipient"/);
 assert.match(source,/case 'wallet-copy-confirmation':\{void copyPaymentValue\(s\.resellerPortal\?\.paymentInstructions\?\.CARD\?\.confirmPhone\|\|s\.resellerPortal\?\.paymentInstructions\?\.CUP\?\.confirmPhone,b\)/);
});
test('first purchase review invitation is voluntary and tied to a paid completed order',()=>{
 assert.match(source,/firstPaid=list\.filter\(o=>o\.status==='completed'&&o\.paymentStatus==='paid'\)/);
 assert.match(source,/data-action="dismiss-first-review"/);
 assert.match(source,/case 'dismiss-first-review'/);
});
test('customer registration and login remain available while guest shopping stays accessible',()=>{
 const c=vm.createContext({s:{authMode:'register',authCountry:'+52',authBusy:false,authError:'',rememberSession:true},RS_COUNTRIES:[['+53','Cuba +53'],['+52','México +52']],esc:x=>String(x),I:()=>'',document:{querySelector:()=>({src:'logo.png'})}});
 vm.runInContext(fn('authPage','resellerPreviewPage'),c);
 const register=c.authPage();
 assert.match(register,/name="fullName"/);assert.match(register,/rs-register-avatar/);
 assert.match(register,/name="countryCode"/);assert.match(register,/name="phone"/);assert.match(register,/name="password"/);
 assert.match(register,/Crear cuenta/);assert.match(register,/data-mode="login"/);
 assert.ok(register.includes('<option value="+52" selected>'));assert.doesNotMatch(register,/name="email"|VISTA PREVIA/);
 assert.match(register,/data-action="nav" data-page="inicio"/,'La tienda sigue siendo accesible sin iniciar sesión.');
 c.s.authMode='login';const login=c.authPage();assert.doesNotMatch(login,/name="fullName"/);assert.match(login,/name="rememberSession"/);assert.match(login,/auth-toggle-password/);
});

test('registration uploads an optional avatar after signing in',async()=>{
 const events=[],s={authMode:'register',rememberSession:true,afterAuthPage:'inicio',pendingAvatarFile:{type:'image/png'},pendingAvatarPreview:'blob:foto'};
 const c=vm.createContext({s,phoneFromAuthForm:()=>'+5351234567',save:()=>{},edgeRequest:async()=>{events.push('register')},signInWithPhone:async()=>{events.push('login');s.user={id:'new-user'}},uploadProfileAvatar:async()=>{events.push('avatar');return 'https://example.test/avatar.png'},loadRecentTopups:async()=>{},rsApplyReferral:async()=>'',render:()=>{},toast:()=>{},document:{querySelector:()=>null},URL:{revokeObjectURL:()=>{}},Error});
 vm.runInContext(source.slice(source.indexOf('async function handleAuthSubmit('),source.indexOf('async function signOutRefills(')),c);
 await c.handleAuthSubmit({querySelector:()=>null,elements:{fullName:{value:'Cliente Prueba'},password:{value:'prueba12345'},countryCode:{value:'+53'},website:{value:''}}});
 assert.deepEqual(events,['register','login','avatar']);assert.equal(s.profile.avatarUrl,'https://example.test/avatar.png');assert.equal(s.pendingAvatarFile,null);
});
test('direct login link maps guests to a safe post-login page',()=>{
 assert.ok(source.includes("['inicio','recargas','gift','login'].includes(requestedPage)"));
 assert.ok(source.includes("s.afterAuthPage=requestedPage==='login'?'inicio':requestedPage"));
});

test('Roblox username checkout skips account verification and sends only the username plus the supplier fixed flag',()=>{
 const c=vm.createContext({s:{detailId:'roblox-usuario',player:'Drako_User',playerTargets:{}},itemBy:()=>({id:'roblox-usuario',name:'Roblox Usuario'}),isRobloxUsernameGame:game=>!!game&&(/roblox/i.test(String(game.id||''))||/roblox/i.test(String(game.name||''))),esc:x=>String(x??''),I:()=>''});
 vm.runInContext(fn('primaryTargetField','playerTargetData')+fn('playerTargetData','playerExtraFields')+fn('playerExtraFields','savedPlayerAccounts')+fn('playerVerificationCard','rsDlsAttachOffers'),c);
 const offer={id:'roblox-offer',targetSchema:[{key:'player_id',type:'text',label:'Username Roblox'},{key:'additional_information',type:'select',label:'2FA',options:[{value:'si',label:'Sí'}]}]};
 const payload=JSON.parse(JSON.stringify(c.playerTargetData(offer,true)));
 assert.deepEqual(payload,{player_id:'Drako_User',additional_information:'si'});
 assert.equal(c.playerExtraFields(offer),'');
 assert.equal(c.playerVerificationCard(offer),'');
 assert.match(source,/isRobloxUsernameGame\(itemBy\(s\.detailId\)\)\|\|offer\.kind==='pin'/);
 assert.match(source,/o\.kind!=='pin'&&!isRobloxUsernameGame\(g\)/);
 const backend=fs.readFileSync('supabase/functions/rs10-api/index.ts','utf8');
 assert.match(backend,/!isProviderPin\(supplier\)&&gameId!=='roblox-usuario'/);
 assert.match(backend,/if\(order\.game_id==='roblox-usuario'\)[\s\S]*?payload\.player_id=username/);
 assert.match(backend,/target\.player_id=username/);
});


test('unverified player IDs can proceed to manual review without auto-delivery',()=>{
 assert.match(source,/\['valid','unverified'\]\.includes\(s\.playerCheck\?\.status\)/);
 const backend=fs.readFileSync('supabase/functions/rs10-api/index.ts','utf8');
 assert.match(backend,/let playerNeedsReview=false/);
 assert.match(backend,/admin_note:playerNeedsReview\?'ID no verificado automáticamente/);
 assert.ok(backend.includes("ID no verificado automáticamente"));
});
test('payment screen distinguishes a submitted but unreceived transfer',()=>{
 assert.match(source,/submittedPayment=!paid[\s\S]*?Todavía no hemos recibido el pago/);
 assert.match(source,/Pulsaste “Ya pagué”\. Estamos comprobando el ingreso real/);
 assert.match(source,/RS_OFFLINE_PAYMENT_QUEUE/);
 assert.match(source,/window\.addEventListener\('online',\(\)=>\{void rsSyncOfflinePayments\(\)\}\)/);
});
test('new dark blue storefront and admin themes are loaded',()=>{
 const html=fs.readFileSync('index.html','utf8');
 const admin=fs.readFileSync('admin/index.html','utf8');
 assert.match(html,/refills-visual-upgrade-v1\.css/);
 assert.match(admin,/refills-admin-v5\\.css\\?v=20261221-admin5/);
});

test('automatic player ID verification also starts for guest customers',()=>{
 const queue=fn('queuePlayerVerification','verifyPlayerIdentity');
 assert.match(queue,/if\(s\.page!==\x27detalle\x27\|\|!offer\|\|/);
 assert.doesNotMatch(queue,/!s\.user/,'La cola no debe bloquearse porque el comprador aún no tiene sesión; verifyPlayerIdentity crea la sesión invitada.');
 assert.match(queue,/void verifyPlayerIdentity\(generation\)/);
 const verify=fn('verifyPlayerIdentity','rsDlsAttachOffers');
 assert.match(verify,/if\(!s\.user\)\{try\{await ensureGuestSession\(\)\}/,'La verificación debe crear o recuperar la sesión invitada.');
});

test('daily top-ups show three first and can expand to every completed top-up returned by the server',()=>{
 const start=source.indexOf('function recentTopupsMarkup('),end=source.indexOf('async function loadRecentTopups(',start);
 assert.ok(start>=0&&end>start,'Markup and loader must remain present');
 const activity=source.slice(start,end);
 const c=vm.createContext({
  s:{recentTopups:[1,2,3,4].map(n=>({game:'GAME-'+n,offer:'Offer '+n,customer:'Cliente '+n,status:'completed'})),weekRanking:[],myWeekRank:null,dayTotal:4,recentTopupsLoaded:true,recentTopupsExpanded:false,user:null},
  esc:x=>String(x??''),I:()=>'',formatShopTime:()=> 'Hoy'
 });
 vm.runInContext(activity,c);
 const collapsed=c.recentTopupsMarkup();
 assert.match(collapsed,/GAME-1/);assert.match(collapsed,/GAME-3/);assert.doesNotMatch(collapsed,/GAME-4/);
 assert.match(collapsed,/Mostrar todas/);
 c.s.recentTopupsExpanded=true;
 const expanded=c.recentTopupsMarkup();
 assert.match(expanded,/GAME-4/);assert.match(expanded,/Mostrar menos/);
 const loader=source.slice(source.indexOf('async function loadRecentTopups('),source.indexOf('function rsSocialChannels('));
 assert.match(loader,/data\.topups/);assert.doesNotMatch(loader,/data\.topups[^;]*slice\(0,3\)/);
});
test('guest buyers are labelled without registration and excluded from public weekly rewards ranking',()=>{
 const migration=fs.readFileSync('supabase/migrations/20261221190000_rs48_guest_ranking_and_daily_activity.sql','utf8');
 assert.match(migration,/case when p\.user_id is null then 'Cliente sin registro'/);
 assert.match(migration,/join public\.rs5_profiles p on p\.user_id=o\.user_id/);
 assert.match(migration,/jsonb_agg\(to_jsonb\(r\) order by r\."createdAt" desc\)/);
 assert.doesNotMatch(migration,/limit 3/i);
 assert.match(migration,/public\.rs_rewards_spending_rank\(b\.week_date\)/);
});

test('guest status is snapshotted on new orders so later registration cannot add old guest purchases to ranking',()=>{
 const backend=fs.readFileSync('supabase/functions/rs10-api/index.ts','utf8');
 const migration=fs.readFileSync('supabase/migrations/20261221200000_rs49_guest_order_registration_snapshot.sql','utf8');
 assert.match(backend,/is_anonymous\?:boolean/);
 assert.match(backend,/customer_is_guest:user\.is_anonymous===true/);
 assert.match(migration,/add column if not exists customer_is_guest boolean not null default false/);
 assert.match(migration,/o\.customer_is_guest is not true/);
 assert.match(migration,/e\.customer_is_guest is true or p\.user_id is null/);
 assert.match(migration,/d\.customer_is_guest is true or p\.user_id is null/);
});
