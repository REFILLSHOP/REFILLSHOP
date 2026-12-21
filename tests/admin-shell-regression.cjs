const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');

const html=fs.readFileSync('admin/index.html','utf8');
const control=fs.readFileSync('admin/refills-control.js','utf8');
const redesign=fs.readFileSync('admin/refills-admin-redesign.js','utf8');
const css=fs.readFileSync('admin/refills-admin-pro-2026.css','utf8');

test('new admin shell loads one operational view and the current responsive theme',()=>{
 assert.equal((html.match(/id="admin-view"/g)||[]).length,1);
 assert.equal((html.match(/id="rs-admin-bottom-nav"/g)||[]).length,1);
 assert.match(html,/refills-admin-pro-2026\.css\?v=20261221-pro1/);
 assert.match(html,/refills-control\.js/);
 assert.match(html,/refills-worker\.js/);
});

test('mobile navigation uses the real bottom navigation, not the removed legacy dock',()=>{
 assert.match(control,/#rs-admin-bottom-nav \[data-admin-group\]/);
 assert.doesNotMatch(control,/\.mobile-dock/);
 assert.match(redesign,/#rs-admin-bottom-nav/);
 assert.match(control,/subnavOpen=false;if\(\$\('menu-drawer'\)/);
});

test('closed mobile subnavigation cannot remain visible over the workspace',()=>{
 assert.match(css,/#rs-admin-subnav\[hidden\]\s*\{display:none!important\}/);
});

test('access hub and worker entry remain separate and share the single admin shell',()=>{
 assert.match(html,/admin\/roles\.html/);
 const worker=fs.readFileSync('admin/worker.html','utf8');
 assert.match(worker,/index\.html\?panel=trabajador/);
 assert.doesNotMatch(worker,/id="admin-view"/);
});

test('long order references and tables cannot widen the admin viewport',()=>{
 assert.match(css,/\.main-content\s*\{overflow-x:clip\}/);
 assert.match(css,/#admin-view table\s*\{display:block;max-width:100%;overflow-x:auto/);
 assert.match(css,/#admin-view \.record>\*\s*\{min-width:0;overflow-wrap:anywhere\}/);
});

test('Admin v4 keeps the operational renderer and worker entry available',()=>{
 const control=fs.readFileSync('admin/refills-control.js','utf8');
 const worker=fs.readFileSync('admin/worker.html','utf8');
 assert.match(html,/refills-control\.js/);
 assert.match(html,/refills-worker\.js/);
 assert.match(worker,/index\.html\?panel=trabajador/);
 for(const fn of ['drawOverview','drawOrders','drawGames','drawOffers','drawPayments','drawCustomers','drawResellers','drawCentral','drawMarketing','drawSales','drawCash','drawMovements','drawReviews','drawTickets','drawChat'])assert.match(control,new RegExp('function '+fn+'\\('));
});
