(()=>{'use strict';
const cards=[
['overview','Inicio','Resumen general y tareas pendientes'],['orders','Pedidos','Pagos, entregas y estados'],['games','Juegos','Catálogo y disponibilidad'],['offers','Ofertas','Paquetes, precios y productos'],['customers','Clientes','Cuentas e historial'],['payments','Pagos y tasas','Métodos de cobro y conversiones'],['staff','Trabajadores','Equipo, permisos y capital'],['resellers','Revendedores','Planes, cuentas y depósitos'],['sales','Análisis','Ventas y rendimiento'],...(document.body.dataset.adminMode==='worker'?[]:[['finances','Caja y finanzas','Saldo real, ingresos y gastos']]),['movements','Movimientos','Registro financiero y operaciones'],['countries','Países y monedas','Regiones y monedas activas'],['centralone','Central One','Proveedor y conexión'],['partnerapi','API de socios','Integraciones y claves'],['marketing','Marketing','Campañas y avisos'],['rewards','Promociones','Cupones y descuentos'],['chat','Soporte en directo','Conversaciones con clientes'],['tickets','Solicitudes','Casos y consultas'],['reviews','Reseñas','Opiniones de clientes'],['traffic','Visitas','Tráfico de la tienda']];
let observer=null,hubVisible=false;
const $=id=>document.getElementById(id);
function iconFor(id){const source=document.querySelector('#menu-groups [data-page="'+id+'"] svg');return source?source.outerHTML:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="4" y="4" width="16" height="16" rx="3"/><path d="M8 12h8M12 8v8"/></svg>'}
function isHome(){return !location.hash}
function showHub(){
 const view=$('admin-view'),root=$('console');if(!view||!root||root.hidden||!isHome())return;
 if(view.querySelector('.rs-hub')){hubVisible=true;return}
 hubVisible=true;
 const items=cards.map(([id,name,desc])=>{const source=document.querySelector('#menu-groups [data-page="'+id+'"]');const badge=source?.querySelector('.work-badge')?.outerHTML||'';return '<button class="rs-hub-card" type="button" data-page="'+id+'" aria-label="Abrir '+name+'">'+badge+'<span class="rs-hub-icon">'+iconFor(id)+'</span><span><strong>'+name+'</strong><small>'+desc+'</small></span><span class="rs-hub-arrow" aria-hidden="true">↗</span></button>'}).join('');
 view.innerHTML='<section class="rs-hub"><div class="rs-hub-top"><div><span class="rs-hub-kicker">REFILLS SHOP · CONTROL CENTER</span><h2>Centro de operaciones</h2><p class="rs-hub-intro">Selecciona un módulo para gestionar tu tienda. Todo está organizado en accesos directos para trabajar más rápido.</p></div><span class="rs-hub-count">19 módulos</span></div><div class="rs-hub-grid">'+items+'</div></section>';
 const heading=document.querySelector('.view-heading');if(heading)heading.hidden=true;
 const back=$('rs-hub-back');if(back)back.remove();
}
function returnButton(){
 const heading=document.querySelector('.view-heading');if(!heading)return;
 heading.hidden=false;
 if(!$('rs-hub-back')){const b=document.createElement('button');b.id='rs-hub-back';b.className='rs-hub-back';b.type='button';b.textContent='← Todos los módulos';b.addEventListener('click',()=>{hubVisible=false;history.replaceState(null,'',location.pathname+location.search);showHub()});heading.parentNode.insertBefore(b,heading)}
}
function sync(){
 const view=$('admin-view');if(!view)return;
 if(isHome()){if(!view.querySelector('.rs-hub'))showHub();else hubVisible=true}
 else{hubVisible=false;returnButton()}
}
function watch(){
 const view=$('admin-view');if(!view)return;
 if(observer)observer.disconnect();
 observer=new MutationObserver(()=>{if(isHome()){if(!view.querySelector('.rs-hub'))showHub()}else returnButton()});
 observer.observe(view,{childList:true});
 sync();
}
document.addEventListener('click',e=>{const card=e.target.closest('.rs-hub-card[data-page]');if(card){hubVisible=false;const heading=document.querySelector('.view-heading');if(heading)heading.hidden=false;returnButton()}});
window.addEventListener('hashchange',()=>setTimeout(sync,30));
const root=$('console');if(root){new MutationObserver(()=>{if(!root.hidden)setTimeout(watch,80)}).observe(root,{attributes:true,attributeFilter:['hidden']})}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',watch,{once:true});else watch();
})();