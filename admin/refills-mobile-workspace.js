/* REFILLS SHOP · navegación directa sin menú lateral ni panel superpuesto. */
(()=>{'use strict';
const start=()=>{
 const nav=document.querySelector('.general-navigation');
 const menu=document.getElementById('admin-menu');
 const sub=document.getElementById('rs-admin-subnav');
 if(!nav||!menu||!sub)return;
 document.body.classList.add('rs-inline-navigation');
 // Por seguridad, elimina restos del antiguo drawer si la página se actualiza sin recarga completa.
 document.getElementById('rs-workspace-drawer')?.remove();
 document.querySelector('.rs-workspace-backdrop')?.remove();
 document.querySelector('.rs-mobile-menu-trigger')?.remove();
 const revealActive=(container)=>{
  const active=container?.querySelector('.active');
  if(active) active.scrollIntoView({block:'nearest',inline:'nearest',behavior:'smooth'});
 };
 menu.addEventListener('click',e=>{
  const item=e.target.closest('button[data-page]');
  if(!item)return;
  requestAnimationFrame(()=>{revealActive(menu);revealActive(sub)});
 });
 sub.addEventListener('click',e=>{
  const item=e.target.closest('button[data-page]');
  if(!item)return;
  requestAnimationFrame(()=>revealActive(sub));
 });
 const observer=new MutationObserver(()=>{revealActive(menu)});
 observer.observe(menu,{childList:true,subtree:true,attributes:true,attributeFilter:['class']});
 const subObserver=new MutationObserver(()=>{revealActive(sub)});
 subObserver.observe(sub,{childList:true,subtree:true,attributes:true,attributeFilter:['class','hidden']});
 window.RSAdminDrawer={open:()=>{},close:()=>{},sync:()=>{}};
};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
})();