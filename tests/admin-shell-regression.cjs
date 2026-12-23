const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const html=fs.readFileSync('admin/index.html','utf8');
const control=fs.readFileSync('admin/refills-control.js','utf8');
const worker=fs.readFileSync('admin/refills-worker.js','utf8');
const css=fs.readFileSync('admin/refills-admin-v5.css','utf8');
const css6=fs.readFileSync('admin/refills-admin-v6.css','utf8');
const shell=fs.readFileSync('admin/refills-admin-v4-shell.js','utf8');
const entry=fs.readFileSync('admin/roles.html','utf8');
const entryCss=fs.readFileSync('admin/refills-entry-v2.css','utf8');
const workerPage=fs.readFileSync('admin/worker.html','utf8');
function ids(source){return [...source.matchAll(/\bid=["']([^"']+)["']/g)].map(m=>m[1]);}

test('new admin shell exposes unique stable hooks for auth, navigation and overlays',()=>{
 const all=ids(html),duplicates=[...new Set(all.filter((id,i)=>all.indexOf(id)!==i))];
 assert.deepEqual(duplicates,[]);
 for(const id of ['auth-shell','admin-login','retry-auth','console','menu-drawer','menu-close','menu-backdrop','menu-search','menu-search-empty','menu-groups','whoami','sign-out','refresh-all','main','crumb-name','view-eyebrow','view-title','view-description','rs-admin-subnav','rs-store-availability','admin-view','rs-admin-bottom-nav','notify','modal-root','rs-admin-search-trigger','rs-admin-search-overlay','rs-admin-global-search','rs-admin-search-close','rs-admin-search-results'])assert.ok(all.includes(id),'Missing '+id);
 assert.match(html,/refills-admin-v5\.css\?v=20261221-admin7/);
 assert.match(html,/refills-control\\.js\\?v=20261223-teamtools5/);
 assert.match(html,/refills-worker\\.js\\?v=20261223-dashboard6/);
});
test('new shell removes the stacked legacy admin visual layers',()=>{
 for(const legacy of ['refills-admin-v4.css','refills-admin-simple-v1.css','refills-admin-quality-v1.css','refills-admin-layout-v2.css','refills-admin-redesign.js','refills-admin-hub.js'])assert.equal(html.includes(legacy),false,'Legacy layer '+legacy);
 assert.match(html,/refills-admin-v4-components\.css/);
 assert.match(html,/assets\/refills-dialog\.css/);
});
test('original operational renderers remain available',()=>{
 for(const fn of ['drawOverview','drawOrders','drawGames','drawOffers','drawPayments','drawCustomers','drawResellers','drawCentral','drawMarketing','drawSales','drawCash','drawMovements','drawReviews','drawTickets','drawChat','drawStaffAccess','drawTraffic'])assert.match(control,new RegExp('function '+fn+'\\('),'Missing '+fn);
 assert.match(control,/function request\(path,options=\{\}\)/);
 assert.match(control,/function navigate\(page,first=false\)/);
 assert.match(control,/function runAction\(action,el\)/);
 assert.match(html,/refills-worker\.js/);
});
test('owner and worker permissions remain protected by the original session and staff APIs',()=>{
 assert.match(control,/await request\('\/admin\/session'\)/);
 assert.match(worker,/function verify\(/);
 assert.match(worker,/cap\(/);
 assert.match(workerPage,/panel=trabajador/);
 assert.match(entry,/api\('\/staff\/me'\)/);
 assert.match(entry,/owner=user\.app_metadata\?\.role==='refills_admin'/);
});
test('new access gateway keeps ADM GENERAL, REFILLS PAY and team workspace routes',()=>{
 assert.match(entry,/rs-entry-spaces/);
 assert.match(entry,/rs-entry-card/);
 assert.match(entry,/function paymentPanel\(\)/);
 assert.match(entry,/RefillsPayments/);
 assert.match(entry,/requestSmsPermission/);
 assert.match(entry,/screenUrl\('pay'\)/);
 assert.match(entry,/refills-pay-state/);
 assert.match(entryCss,/\.rs-entry-spaces\{display:grid;grid-template-columns:repeat\(3,minmax\(0,1fr\)\)/);
 assert.match(entryCss,/@media\(max-width:760px\)[\s\S]*?\.rs-entry-spaces\{grid-template-columns:minmax\(0,1fr\);gap:10px\}/);
});
test('same five functional categories remain in the navigation',()=>{
 for(const id of ['overview','orders','games','customers','payments'])assert.ok(control.includes("'"+id+"'"));
 assert.match(control,/function renderBottomNavigation\(\)/);
 assert.match(control,/let subnavOpen=false/);
 assert.match(control,/if\(activeSubnavGroup===nextGroup&&subnavOpen\)subnavOpen=false/);
 assert.match(control,/data-admin-group/);
 assert.match(control,/data-page/);
 assert.match(control,/function renderMenu\(\)/);
 assert.match(html,/id="rs-admin-bottom-nav"/);
});
test('new UI enforces horizontal writing and consistent button sizing',()=>{
 assert.match(css,/writing-mode:horizontal-tb/);
 assert.match(css,/text-orientation:mixed/);
 assert.match(css,/#admin-view :where\(button,\.btn,\[role=button\],a\.btn\)[\s\S]*?min-height:38px/);
 assert.match(css,/grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/);
 assert.doesNotMatch(css,/writing-mode:\s*vertical/);
 assert.doesNotMatch(css,/word-break:\s*break-all/);
});
test('desktop sidebar and mobile slide-up submenu use the bottom navigation',()=>{
 assert.match(css,/\.admin-sidebar\s*\{[\s\S]*?position:sticky/);
 assert.match(css,/body\.menu-is-open \.admin-sidebar\{transform:translateX\(0\)\}/);
 assert.match(css,/\.menu-backdrop:not\(\[hidden\]\)/);
 assert.match(css,/#rs-admin-bottom-nav\{/);
 assert.match(css,/#rs-admin-subnav:not\(\[hidden\]\)\.is-open/);
 assert.match(css,/\.rs-subnav-sheet/);
 assert.match(css,/#rs-admin-subnav:not\(\[hidden\]\)\{[\s\S]*?position:fixed/);
 assert.doesNotMatch(html,/id="menu-open"/);
 assert.match(css,/padding-bottom:calc\(70px \+ env\(safe-area-inset-bottom\)\)/);
 assert.match(shell,/matchMedia\('\(max-width:760px\)'\)/);
 assert.match(control,/function setMenuOpen\(open\)/);
});
test('global search and refresh keep their real controllers',()=>{
 assert.match(html,/id="rs-admin-search-trigger"/);
 assert.match(html,/id="rs-admin-search-overlay"/);
 assert.match(shell,/function openSearch\(\)/);
 assert.match(shell,/event\.key==='ArrowDown'/);
 assert.match(shell,/event\.key==='Enter'/);
 assert.match(control,/async function refreshAdminView\(button,includeAlerts=false\)/);
 assert.match(control,/await load\(S\.page\)/);
 assert.match(control,/\$\('refresh-all'\)\.addEventListener/);
});
test('page context is compact and removes the oversized title and per-page refresh button',()=>{
 assert.match(html,/class="breadcrumb"/);
 assert.match(html,/class="heading-actions"/);
 assert.doesNotMatch(html,/id="refresh-view"/);
 assert.match(css,/\.page-heading h1,\.page-heading p\{display:none!important\}/);
});
test('major admin components have responsive layout contracts',()=>{
 for(const selector of ['#admin-view .record','#admin-view .metric','#admin-view .form-grid','#admin-view .table-wrap','#admin-view .rs-hor-row','#admin-view .panel-head','#admin-view .tabs'])assert.ok(css.includes(selector),'Missing '+selector);
 assert.match(css,/@media\(max-width:760px\)[\s\S]*?#admin-view \.record\{grid-template-columns:minmax\(0,1fr\)/);
 assert.match(css,/@media\(max-width:760px\)[\s\S]*?#admin-view \.form-grid\{grid-template-columns:minmax\(0,1fr\)\}/);
});
test('admin and entry pages remain private and contain no privileged key',()=>{
 assert.match(html,/robots" content="noindex,nofollow"/);
 assert.match(entry,/robots" content="noindex,nofollow"/);
 assert.doesNotMatch(html+entry,/service_role|sb_secret_[A-Za-z0-9_-]{20,}/i);
 assert.match(entry,/auth\('\/user'/);
 assert.match(entry,/refresh_token/);
});

 
test('overview and schedule panels have dedicated responsive visual components',()=>{
 assert.match(control,/rs-availability-card/);
 assert.match(control,/¿Qué necesita atención\?/);
 assert.match(control,/rs-intelligence-grid/);
 for(const selector of ['#admin-view .rs-overview-intro','#admin-view .work-lanes','#admin-view .owner-shortcuts','#admin-view .rs-dashboard-line','#admin-view .owner-revenue','#rs-store-availability .rs-availability-card'])assert.ok(css.includes(selector),'Missing '+selector);
 assert.match(css,/@media\(max-width:760px\)[\s\S]*?#admin-view \.rs-intelligence-grid\{grid-template-columns:minmax\(0,1fr\);gap:/);
});

test('v6 dark design system modernizes all admin modules without changing their renderers',()=>{
 assert.match(html,/refills-admin-v6\\.css\\?v=20261223-desktop6/);
 assert.match(css6,/--rs-bg:#050608/);
 assert.match(css6,/--rs-blue-2:#173d6c/);
 for(const selector of ['#admin-view .surface','#admin-view .metric','#admin-view .record','#admin-view .form-grid','#admin-view table','#admin-view .rs-games-heading','#admin-view .rs-live-support','#admin-view .rs-marketing-layout','#admin-view .rs-cash-grid','#admin-view .rs-staff-console','#admin-view .rs-overview-intro'])assert.ok(css6.includes(selector),'Missing modern module style '+selector);
 assert.match(css6,/background:#050608/);
 assert.match(css6,/background:#15365b/);
 assert.match(css6,/@media\(max-width:760px\)[\s\S]*?#rs-admin-subnav:not\(\[hidden\]\)/);
 assert.match(css6,/grid-template-columns:minmax\(0,1fr\)!important;gap:7px/);
});
test('mobile dock uses direct event handling and a real hidden bottom sheet outside the main content',()=>{
 assert.match(control,/\$\('rs-admin-bottom-nav'\)\?\.addEventListener\('click'/);
 assert.match(control,/sub\.hidden=!subnavOpen/);
 assert.match(control,/\$\('rs-admin-subnav'\)\?\.addEventListener\('click'/);
 assert.ok(html.indexOf('id="rs-admin-subnav"')>html.indexOf('</main>'),'Bottom sheet should be outside the main content stacking context.');
 assert.doesNotMatch(html,/id="menu-open"/);
});
