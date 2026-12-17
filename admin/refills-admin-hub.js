(()=>{'use strict';
const cards=[
['overview','Inicio','Resumen general y accesos rápidos'],['orders','Pedidos','Revisar, gestionar y entregar compras'],['games','Juegos','Administrar el catálogo de juegos'],['offers','Ofertas','Precios, paquetes y productos'],['customers','Clientes','Cuentas, historial y actividad'],['payments','Pagos y tasas','Cobros, métodos y conversiones'],['staff','Trabajadores','Equipo, permisos y capital'],['resellers','Revendedores','Planes, cuentas y depósitos'],['sales','Análisis','Ventas, costes y rendimiento'],['movements','Movimientos','Registro de operaciones'],['countries','Países y monedas','Regiones y monedas disponibles'],['centralone','Central One','Proveedor e integración'],['partnerapi','API de socios','Integraciones y claves'],['marketing','Marketing','Promociones y campañas'],['rewards','Promociones','Cupones y descuentos'],['chat','Soporte en directo','Conversaciones con clientes'],['tickets','Solicitudes','Casos y consultas'],['reviews','Reseñas','Opiniones de clientes'],['traffic','Visitas','Tráfico y páginas vistas']
];
let hubVisible=false,observer=null;
const $=id=>document.getElementById(id);
function iconFor(id){const b=document.querySelector('#menu-groups [data-page="'+id+'"] svg');return b?b.outerHTML:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="4" y="4" width="16" height="16" rx="3"/><path d="M8 12h8M12 8v8"/></svg>'}
function showHub(){
 const view=$('admin-view'),consoleRoot=$('console');if(!view||!consoleRoot||consoleRoot.hidden)return;
 if(location.hash&&location.hash!=='#overview')return;
 hubVisible=true;
 const items=cards.map(([id,name,desc])=>{const source=document.querySelector('#menu-groups [data-page="'+id+'"]');const badge=source?.querySelector('.work-badge')?.outerHTML||'';return '<button class="rs-hub-card" type="button" data-page="'+id+'" aria-label="Abrir '+name+'">'+badge+'<span class="rs-hub-icon">'+iconFor(id)+'</span><span><strong>'+name+'</strong><small>'+desc+'</small></span><span class="rs-hub-arrow" aria-hidden="true">↗</span></button>'}).join('');
 view.innerHTML='<section class="rs-hub"><div class="rs-hub-top"><div><span class="rs-hub-kicker">REFILLS SHOP · ADMINISTRACIÓN</span><h2>Centro de control</h2><p class="rs-hub-intro">Todo lo que necesitas para gestionar tu tienda, organizado en un solo lugar. Selecciona un módulo para abrir su panel.</p></div><span class="rs-hub-count">19 módulos disponibles</span></div><div class="rs-hub-grid">'+items+'</div></section>';
 const heading=document.querySelector('.view-heading');if(heading)heading.hidden=true;
}
function returnButton(){
 const heading=document.querySelector('.view-heading');if(!heading)return;
 heading.hidden=false;
 if(!document.getElementById('rs-hub-back')){const b=document.createElement('button');b.id='rs-hub-back';b.className='rs-hub-back';b.type='button';b.textContent='← Todos los módulos';b.addEventListener('click',()=>{history.replaceState(null,'',location.pathname+location.search);hubVisible=false;showHub()});heading.parentNode.insertBefore(b,heading)}
}
function watch(){
 const view=$('admin-view');if(!view)return;
 if(observer)observer.disconnect();
 observer=new MutationObserver(()=>{if(location.hash===''||location.hash==='#overview'){if(!hubVisible)showHub()}else{hubVisible=false;returnButton()}});
 observer.observe(view,{childList:true,subtree:false});
 if(location.hash===''||location.hash==='#overview')showHub();else returnButton();
}
document.addEventListener('DOMContentLoaded',watch);
window.addEventListener('hashchange',()=>{if(location.hash===''||location.hash==='#overview'){hubVisible=false;setTimeout(showHub,80)}else{hubVisible=false;setTimeout(returnButton,80)}});
const root=$('console');if(root){new MutationObserver(()=>{if(!root.hidden)setTimeout(watch,120)}).observe(root,{attributes:true,attributeFilter:['hidden']})}
})();