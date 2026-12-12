/* Menú desplegable superior derecho para los espacios administrativos separados. */
(()=>{'use strict';
const start=()=>{
 const header=document.querySelector('.general-header'),nav=document.querySelector('.general-navigation'),sub=document.getElementById('rs-admin-subnav');
 if(!header||!nav||!sub||document.getElementById('rs-workspace-drawer'))return;
 const worker=document.body.dataset.adminMode==='worker';
 const drawer=document.createElement('aside');drawer.id='rs-workspace-drawer';drawer.className='rs-workspace-drawer';drawer.setAttribute('aria-label','Menú de administración');
 drawer.innerHTML='<div class="rs-drawer-head"><div><strong>Centro de trabajo</strong><small>'+(worker?'ADM REFILLS SHOP · EQUIPO':'ADM GENERAL · PROPIETARIO')+'</small></div><button type="button" class="rs-drawer-close" aria-label="Cerrar menú">×</button></div><div class="rs-drawer-caption">ÁREAS PRINCIPALES</div>';
 const backdrop=document.createElement('div');backdrop.className='rs-workspace-backdrop';backdrop.setAttribute('aria-hidden','true');
 const group=document.createElement('div');group.className='rs-drawer-navigation';group.append(nav,sub);drawer.append(group);document.body.append(backdrop,drawer);
 const trigger=document.createElement('button');trigger.type='button';trigger.className='rs-mobile-menu-trigger';trigger.setAttribute('aria-expanded','false');trigger.setAttribute('aria-controls',drawer.id);
 trigger.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4 6h16M4 12h16M4 18h16"/></svg><span>Menú</span><span class="rs-mobile-menu-count" aria-label="Pendientes">0</span>';
 header.insertBefore(trigger,header.children[1]||null);
 const count=trigger.querySelector('.rs-mobile-menu-count');
 const sync=()=>{const total=[...drawer.querySelectorAll('.work-badge')].reduce((n,e)=>n+(parseInt(e.textContent,10)||0),0);count.textContent=total>99?'99+':String(total);count.classList.toggle('has-count',total>0);};
 const observer=new MutationObserver(sync);observer.observe(drawer,{subtree:true,childList:true,characterData:true,attributes:true});
 const close=()=>{drawer.classList.remove('is-open');backdrop.classList.remove('is-open');document.body.classList.remove('rs-drawer-open');trigger.setAttribute('aria-expanded','false');};
 const open=()=>{drawer.classList.add('is-open');backdrop.classList.add('is-open');document.body.classList.add('rs-drawer-open');trigger.setAttribute('aria-expanded','true');sync();};
 trigger.addEventListener('click',()=>drawer.classList.contains('is-open')?close():open());
 drawer.querySelector('.rs-drawer-close').addEventListener('click',close);backdrop.addEventListener('click',close);
 drawer.addEventListener('click',e=>{const btn=e.target.closest('button[data-page]');if(!btn)return;if(btn.closest('#admin-menu')){setTimeout(sync,40);return;}close();});
 document.addEventListener('keydown',e=>{if(e.key==='Escape')close();});
 sync();window.RSAdminDrawer={open,close,sync};
};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
})();
