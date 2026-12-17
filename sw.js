// REFILLS SHOP PWA: caché mínima y pública. Nunca guardar sesiones, pedidos, pagos, saldos ni ADM.
const CACHE='refills-shop-pwa-shell-v29';
const ROOT='/REFILLSHOP/';
const STATIC=[ROOT+'manifest.webmanifest',ROOT+'offline.html',ROOT+'assets/refills-app-192.png',ROOT+'assets/refills-icon.png',ROOT+'assets/refills-app-maskable-512.png'];
const PUBLIC_NAV=new Set([ROOT,ROOT+'index.html',ROOT+'inicio/',ROOT+'inicio/index.html',ROOT+'catalogo/',ROOT+'catalogo/index.html',ROOT+'guia-recargas/',ROOT+'guia-recargas/index.html']);
self.addEventListener('install',event=>{
 event.waitUntil((async()=>{const cache=await caches.open(CACHE);await Promise.allSettled(STATIC.map(path=>cache.add(new Request(path,{cache:'reload'}))));await self.skipWaiting();})());
});
self.addEventListener('activate',event=>{
 event.waitUntil((async()=>{const keys=await caches.keys();await Promise.all(keys.filter(k=>k.startsWith('refills-shop-pwa-shell-')&&k!==CACHE).map(k=>caches.delete(k)));await self.clients.claim();})());
});
self.addEventListener('fetch',event=>{
 const req=event.request;if(req.method!=='GET')return;const url=new URL(req.url);
 if(url.origin!==self.location.origin||!url.pathname.startsWith(ROOT))return;
 // ADM, auth, API, pedidos, checkout, cuentas y billeteras nunca se cachean.
 if(url.pathname.startsWith(ROOT+'admin/')||/\/(?:api|auth|checkout|orders|pedidos|cuenta|carrito|revendedores)\//i.test(url.pathname))return;
 if(req.mode==='navigate'){
  if(!PUBLIC_NAV.has(url.pathname))return;
  event.respondWith((async()=>{try{return await fetch(req)}catch{const offline=await caches.match(ROOT+'offline.html');return offline||new Response('Sin conexión. Vuelve a intentarlo.',{status:503,headers:{'Content-Type':'text/plain; charset=utf-8'}});}})());return;
 }
 if(url.pathname===ROOT+'manifest.webmanifest')return;
 if(STATIC.some(p=>new URL(p,self.location.origin).pathname===url.pathname)){
  event.respondWith((async()=>{const cached=await caches.match(req,{ignoreSearch:true});if(cached)return cached;const res=await fetch(req);if(res.ok&&res.type==='basic'){const copy=res.clone();void caches.open(CACHE).then(cache=>cache.put(req,copy)).catch(()=>{});}return res;})());
 }
});
self.addEventListener('notificationclick',event=>{
 event.notification.close();const raw=String(event.notification?.data?.url||ROOT);const url=new URL(raw,self.location.origin);
 if(url.origin!==self.location.origin||!url.pathname.startsWith(ROOT)||url.pathname.startsWith(ROOT+'admin/'))return;
 event.waitUntil((async()=>{const windows=await self.clients.matchAll({type:'window',includeUncontrolled:true});const existing=windows.find(client=>client.url.startsWith(self.location.origin+ROOT));if(existing){if(typeof existing.navigate==='function')await existing.navigate(url.href).catch(()=>{});return existing.focus();}return self.clients.openWindow(url.href);})());
});
