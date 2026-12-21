/* REFILLS SHOP Admin v4 — responsive shell only; operational workflows stay in refills-control.js. */
(() => {
 'use strict';
 const root=document.getElementById('console');
 const drawer=document.getElementById('menu-drawer');
 const subnav=document.getElementById('rs-admin-subnav');
 const nav=document.getElementById('rs-admin-bottom-nav');
 const query=window.matchMedia('(max-width:760px)');
 function syncViewport(){
  document.body.classList.toggle('rs-admin-mobile',query.matches);
  if(drawer)drawer.setAttribute('aria-hidden',String(query.matches));
  if(!query.matches&&subnav)subnav.hidden=true;
 }
 function closeSubnav(){if(subnav)subnav.hidden=true;}
 if(query.addEventListener)query.addEventListener('change',syncViewport);else query.addListener(syncViewport);
 window.addEventListener('resize',syncViewport,{passive:true});
 window.addEventListener('hashchange',()=>{closeSubnav();syncViewport();});
 document.addEventListener('click',event=>{
  const item=event.target.closest('#rs-admin-subnav [data-page]');
  if(item)closeSubnav();
 });
 if(root)new MutationObserver(syncViewport).observe(root,{attributes:true,attributeFilter:['hidden']});
 syncViewport();
})();