const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');

const html=fs.readFileSync('admin/index.html','utf8');
const control=fs.readFileSync('admin/refills-control.js','utf8');
const worker=fs.readFileSync('admin/refills-worker.js','utf8');
const css=fs.readFileSync('admin/refills-admin-v4.css','utf8');
const shell=fs.readFileSync('admin/refills-admin-v4-shell.js','utf8');
const menuSearch=fs.readFileSync('admin/refills-menu-search.js','utf8');
const roles=fs.readFileSync('admin/roles.html','utf8');
const workerPage=fs.readFileSync('admin/worker.html','utf8');

function ids(source){return [...source.matchAll(/\bid=["']([^"']+)["']/g)].map(m=>m[1]);}

test('ADM v4 is a clean standalone shell with unique operational hooks',()=>{
 const all=ids(html);
 const duplicates=[...new Set(all.filter((id,i)=>all.indexOf(id)!==i))];
 assert.deepEqual(duplicates,[]);
 for(const id of ['auth-shell','admin-login','retry-auth','console','menu-drawer','menu-search','menu-groups','whoami','sign-out','refresh-all','main','crumb-name','view-eyebrow','view-title','view-description','refresh-view','rs-admin-subnav','rs-store-availability','admin-view','rs-admin-bottom-nav','notify','modal-root'])assert.ok(all.includes(id),'Missing '+id);
 assert.match(html,/refills-admin-v4\.css\?v=20261221-v4g/);
 assert.match(html,/refills-control\.js/);
 assert.match(html,/refills-worker\.js/);
 assert.match(html,/refills-admin-v4-shell\.js/);
 assert.doesNotMatch(html,/refills-admin-pro-2026\.css|refills-admin-redesign\.js|refills-vx|refills-appearance/);
});
test('Owner admin does not embed Android phone pairing screens or payment app controls',()=>{
 assert.doesNotMatch(html,/RefillsPayments|payStart|smsSettings|Refills Pay|screen=pay/);
 assert.match(roles,/payStart/);
 assert.match(worker,/roles\.html\?screen=pay/);
});
test('Existing real operational modules stay connected in the new interface',()=>{
 for(const fn of ['drawOverview','drawOrders','drawGames','drawOffers','drawPayments','drawCustomers','drawResellers','drawCentral','drawMarketing','drawSales','drawCash','drawMovements','drawReviews','drawTickets','drawChat'])assert.match(control,new RegExp('function '+fn+'\\('));
 assert.match(html,/refills-control\.js/);
 assert.match(html,/refills-worker\.js/);
 assert.match(worker,/function drawDevices/);
});
test('All owner categories and support tickets are reachable without duplicate navigation groups',()=>{
 assert.match(control,/\['orders','Operaciones','orders',\['orders','movements','chat','tickets'\]\]/);
 assert.match(control,/\['tickets','Tickets'/);
 assert.match(control,/\['payments','Ajustes'/);
});
test('Desktop sidebar is not hidden when navigating; mobile category navigation remains separate',()=>{
 assert.match(control,/if\(document\.body\.classList\.contains\('menu-is-open'\)\)setMenuOpen\(false\)/);
 assert.match(control,/#rs-admin-bottom-nav \[data-admin-group\]/);
 assert.match(shell,/matchMedia\('\(max-width:760px\)'\)/);
 assert.match(css,/\.admin-bottom-nav\s*\{display:none\}/);
 assert.match(css,/\.admin-sidebar\s*\{display:none!important\}/);
});
test('Responsive component system prevents mobile distortion and horizontal overflow',()=>{
 for(const selector of ['.main-content{overflow-x:clip}','#admin-view .record>*{min-width:0;max-width:100%;overflow-wrap:anywhere}','#admin-view table{display:block;width:100%;max-width:100%;overflow-x:auto'])assert.ok(css.includes(selector),'Missing responsive rule '+selector);
 for(const component of ['.rs-games-cards','.rs-admin-horizontal-order','.rs-live-support','.rs-cash-grid','.rs-marketing-layout','.rs-staff-finance-grid'])assert.ok(css.includes(component),'Missing component '+component);
});
test('Access hub remains a separate entry page instead of being embedded in the ADM',()=>{
 assert.match(html,/admin\/roles\.html/);
 assert.match(roles,/REFILLS SHOP/);
 assert.doesNotMatch(html,/id="payStart"|id="smsSettings"/);
});

test('V4 restores the real module foundation and has no remote font dependency',()=>{
 const foundation=fs.readFileSync('admin/refills-admin-v4-components.css','utf8');
 assert.ok(html.indexOf('refills-admin-v4-components.css')<html.indexOf('refills-admin-v4.css'));
 assert.match(html,/assets\/refills-dialog\.css/);
 assert.doesNotMatch(foundation,/@import\s+url/);
 assert.match(foundation,/\.record\s*\{/);
 assert.match(foundation,/\.empty\s*\{/);
 assert.match(foundation,/\.rs-hor-row\s*\{/);
});
test('Staff finance panel has a vertical worker selector and a separate details column',()=>{
 assert.match(css,/#admin-view #staffFinance\.list\s*\{[^}]*grid-template-columns:minmax\(190px/);
 assert.match(css,/#admin-view \.rs-staff-worker-list\s*\{[^}]*display:grid/);
 assert.match(css,/#admin-view \.rs-staff-finance-detail\s*\{[^}]*display:grid/);
 assert.match(css,/@media\(max-width:760px\)\{[^}]*#admin-view #staffFinance\.list\{grid-template-columns:minmax\(0,1fr\)\}/);
});
test('Traffic charts render their actual height values and stay scrollable on phones',()=>{
 assert.match(css,/height:var\(--height,4%\)/);
 assert.match(css,/#admin-view \.rs-traffic-chart>div\s*\{[^}]*grid-template-rows:auto minmax\(0,1fr\) auto/);
 assert.match(css,/overflow-x:auto/);
});
test('Order cards use five columns on desktop and the intended compact three-column phone layout',()=>{
 assert.match(css,/#admin-view \.rs-hor-row\s*\{[^}]*minmax\(150px,1\.75fr\).*108px/);
 assert.match(css,/#admin-view \.rs-hor-row\s*\{[^}]*minmax\(0,1\.38fr\).*76px/);
 assert.match(css,/#admin-view \.rs-hor-customer\{display:none\}/);
});
test('Empty states, standard records and game creation panels have internal spacing',()=>{
 assert.match(css,/#admin-view \.record\s*\{[^}]*padding:13px 14px/);
 assert.match(css,/#admin-view \.empty\s*\{[^}]*display:flex/);
 assert.match(css,/#admin-view \.rs-games-create\s*\{padding:18px!important\}/);
});

test('Mobile records wrap action controls instead of crushing content into one column',()=>{
 assert.match(css,/@media\(max-width:760px\)\{[\s\S]*?#admin-view \.record\s*\{\s*flex-direction:row;\s*flex-wrap:wrap/);
 assert.match(css,/#admin-view \.record>\.row-actions\s*\{\s*flex:1 1 100%/);
});

test('Global admin search opens from the header and supports keyboard navigation',()=>{
 assert.match(html,/id="rs-admin-search-trigger"/);
 assert.match(html,/id="rs-admin-search-overlay"/);
 assert.match(html,/id="rs-admin-global-search"/);
 assert.match(shell,/function openSearch\(\)/);
 assert.match(shell,/event\.key==='ArrowDown'/);
 assert.match(shell,/event\.key==='Enter'/);
 assert.match(menuSearch,/rs-admin-search-overlay/);
});
test('Heading search has its own layout and game search targets game cards',()=>{
 assert.match(css,/\.page-heading \.rs-admin-compact-search\s*\{/);
 assert.match(control,/\.rs-games-cards > \.rs-game-card/);
 assert.match(control,/filterVisibleRecords\(e\.target\.value,\$\('admin-view \.rs-games-list'\)\)/);
 assert.match(control,/filterVisibleRecords\(e\.target\.value,\$\('admin-view \.rs-offer-list'\)\)/);
 assert.doesNotMatch(control,/id="filter-games"/);
});
test('Refresh actions call the real loader and show a visible busy state',()=>{
 assert.match(control,/async function refreshAdminView\(button,includeAlerts=false\)/);
 assert.match(control,/await load\(S\.page\)/);
 assert.match(control,/button\.classList\.add\('is-refreshing'\)/);
 assert.match(css,/#refresh-all\.is-refreshing svg,#refresh-view\.is-refreshing svg/);
});
test('Visual style follows the REFILLS SHOP reference texture, component rhythm and icon alignment',()=>{
 assert.match(css,/linear-gradient\(rgba\(96,165,250,\.045\) 1px,transparent 1px\)/);
 assert.match(css,/feTurbulence type='fractalNoise'/);
 assert.match(css,/\.rs-admin-search-dialog/);
 assert.match(css,/\.page-heading \.rs-admin-compact-search/);
 assert.match(css,/\.admin-topbar/);
 assert.match(css,/#admin-view \.record/);
});

test('Global refresh still loads the current panel if notification polling fails',()=>{
 assert.match(control,/if\(includeAlerts&&window\.RSWorkAlerts\?\.poll\)\{try\{await window\.RSWorkAlerts\.poll\(\)\}catch\{\}\}/);
 assert.match(control,/await load\(S\.page\)/);
 assert.match(control,/finally\{button\.disabled=false;button\.classList\.remove\('is-refreshing'\)/);
});

test('Global search describes its real scope as admin sections, not records',()=>{
 assert.match(html,/Buscar una sección del administrador/);
 assert.match(html,/Buscar secciones: pedidos, catálogo, clientes, finanzas/);
 assert.match(html,/Elige una sección para abrirla/);
});

test('Admin workstation uses a real sidebar on desktop and a working drawer on mobile',()=>{
 const simple=fs.readFileSync('admin/refills-admin-simple-v1.css','utf8');
 assert.match(html,/id="menu-open"/);
 assert.match(control,/\$\('menu-open'\)\?\.addEventListener\('click',\(\)=>setMenuOpen\(true\)\)/);
 assert.match(simple,/\.console\{display:grid!important;grid-template-columns:258px minmax\(0,1fr\)!important/);
 assert.match(simple,/\.admin-sidebar\{[\s\S]*?display:flex!important;position:sticky/);
 assert.match(simple,/body\.menu-is-open \.admin-sidebar\{transform:translateX\(0\)\}/);
 assert.match(simple,/\.admin-bottom-nav\{display:none!important\}/);
 assert.match(simple,/\.admin-mobile-subnav\{display:none!important\}/);
 assert.match(simple,/@media\(max-width:760px\)[\s\S]*?\.mobile-menu-trigger\{display:inline-flex/);
 assert.match(html,/refills-admin-simple-v1\.css\?v=20261221-workstation2/);
});

test('Mobile drawer starts closed and opens through the existing accessible menu controller',()=>{
 const shell=fs.readFileSync('admin/refills-admin-v4-shell.js','utf8');
 assert.match(shell,/if\(query\.matches&&!document\.body\.classList\.contains\('menu-is-open'\)\)drawer\.hidden=true/);
 assert.match(shell,/else if\(!query\.matches\)drawer\.hidden=false/);
 assert.match(control,/function setMenuOpen\(open\)/);
 assert.match(control,/drawer\.hidden=!open/);
 assert.match(html,/refills-admin-v4-shell\.js\?v=20261221-workstation2/);
});

test('Admin uses one quality layer instead of stacking the previous conflicting layout override',()=>{
 const quality=fs.readFileSync('admin/refills-admin-quality-v1.css','utf8');
 assert.match(html,/refills-admin-quality-v1\.css\?v=20261221-quality1/);
 assert.doesNotMatch(html,/refills-admin-layout-v2\.css/);
 assert.match(quality,/#admin-view \.record\{[\s\S]*?grid-template-columns:minmax\(0,1fr\) auto/);
 assert.match(quality,/#admin-view :where\(\.form-grid,\.rs-game-form,\.rs-cash-entry-form\)[\s\S]*?grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/);
 assert.match(quality,/#admin-view :where\(\.table-wrap,\.table-scroll,\.scroll-table,\.rs-table-wrap\)[\s\S]*?overflow-x:auto/);
 assert.match(quality,/@media\(max-width:760px\)[\s\S]*?#admin-view \.record\{grid-template-columns:minmax\(0,1fr\)/);
});
test('Admin text and buttons cannot split every word or stack glyphs on narrow screens',()=>{
 const quality=fs.readFileSync('admin/refills-admin-quality-v1.css','utf8');
 assert.match(quality,/#admin-view :where\(button,\.btn,\[role=button\]\)[\s\S]*?white-space:normal[\s\S]*?word-break:normal/);
 assert.match(quality,/#admin-view :where\(h1,h2,h3,h4,p,strong,small,span,label,li\)\{overflow-wrap:break-word;word-break:normal\}/);
 assert.doesNotMatch(quality,/#admin-view :is\(h2,h3,h4,p,strong,small,span,label,button\)\{overflow-wrap:anywhere\}/);
 assert.match(quality,/@media\(max-width:760px\)[\s\S]*?\.admin-bottom-nav\{display:grid!important/);
 assert.match(quality,/@media\(max-width:760px\)[\s\S]*?\.admin-mobile-subnav:not\(\[hidden\]\)\{display:block!important/);
});
test('Admin order rows reflow into readable two-column cards on mobile',()=>{
 const quality=fs.readFileSync('admin/refills-admin-quality-v1.css','utf8');
 assert.match(quality,/#admin-view \.rs-hor-primary\{grid-column:1\/-1;grid-row:1\}/);
 assert.match(quality,/#admin-view \.rs-hor-customer\{grid-column:1;grid-row:2/);
 assert.match(quality,/#admin-view \.rs-hor-toggle\{grid-column:2;grid-row:3/);
});
