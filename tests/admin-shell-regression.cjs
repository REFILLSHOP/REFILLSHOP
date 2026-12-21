const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');

const html=fs.readFileSync('admin/index.html','utf8');
const control=fs.readFileSync('admin/refills-control.js','utf8');
const worker=fs.readFileSync('admin/refills-worker.js','utf8');
const css=fs.readFileSync('admin/refills-admin-v4.css','utf8');
const shell=fs.readFileSync('admin/refills-admin-v4-shell.js','utf8');
const roles=fs.readFileSync('admin/roles.html','utf8');
const workerPage=fs.readFileSync('admin/worker.html','utf8');

function ids(source){return [...source.matchAll(/\bid=["']([^"']+)["']/g)].map(m=>m[1]);}

test('ADM v4 is a clean standalone shell with unique operational hooks',()=>{
 const all=ids(html);
 const duplicates=[...new Set(all.filter((id,i)=>all.indexOf(id)!==i))];
 assert.deepEqual(duplicates,[]);
 for(const id of ['auth-shell','admin-login','retry-auth','console','menu-drawer','menu-search','menu-groups','whoami','sign-out','refresh-all','main','crumb-name','view-eyebrow','view-title','view-description','refresh-view','rs-admin-subnav','rs-store-availability','admin-view','rs-admin-bottom-nav','notify','modal-root'])assert.ok(all.includes(id),'Missing '+id);
 assert.match(html,/refills-admin-v4\.css\?v=20261221-v4/);
 assert.match(html,/refills-control\.js/);
 assert.match(html,/refills-worker\.js/);
 assert.match(html,/refills-admin-v4-shell\.js/);
 assert.doesNotMatch(html,/refills-admin-pro-2026\.css|refills-admin-redesign\.js|refills-vx|refills-appearance/);
});
test('Owner admin does not embed Android phone pairing screens or payment app controls',()=>{
 assert.doesNotMatch(html,/RefillsPayments|payStart|smsSettings|Refills Pay|screen=pay/);
 assert.match(roles,/payStart/);
 assert.match(workerPage,/roles\.html\?screen=pay/);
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
 assert.match(control,/\['payments','Finanzas e integraciones'/);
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
