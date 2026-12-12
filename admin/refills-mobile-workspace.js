/* Navegación móvil accesible y contextual para ADM GENERAL y ADM REFILLS SHOP. */
(()=>{'use strict';
const start=()=>{
 const header=document.querySelector('.general-header'),nav=document.querySelector('.general-navigation'),sub=document.getElementById('rs-admin-subnav');
 if(!header||!nav||!sub||document.getElementById('rs-workspace-drawer'))return;
 const worker=document.body.dataset.adminMode==='worker';
 const drawer=document.createElement('aside');drawer.id='rs-workspace-drawer';drawer.className='rs-workspace-drawer';drawer.setAttribute('aria-label','Menú de administración');drawer.setAttribute('aria-hidden','true');
 drawer.innerHTML='<div class="rs-drawer-head"><div><strong>Centro de trabajo</strong><small>'+(worker?'ADM REFILLS SHOP · EQUIPO':'ADM GENERAL · PROPIETARIO')+'</small></div><button type="button" class="rs-drawer-close" aria-label="Cerrar menú">×</button></div><div class="rs-drawer-caption">ENCUENTRA UNA FUNCIÓN</div>';
 const backdrop=document.createElement('div');backdrop.className='rs-workspace-backdrop';backdrop.setAttribute('aria-hidden','true');
 const group=document.createElement('div');group.className='rs-drawer-navigation';
 const tools=document.createElement('div');tools.className='rs-drawer-tools';tools.innerHTML='<label class="rs-drawer-search"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="10.8" cy="10.8" r="7"/><path d="m16 16 5 5"/></svg><input id="rs-drawer-search" type="search" placeholder="Buscar pedidos, pagos, clientes…" autocomplete="off" aria-label="Buscar una función"><kbd>⌕</kbd></label><div class="rs-drawer-search-hint">Busca por nombre de sección o función.</div>';
 group.append(tools,nav,sub);drawer.append(group);
 const footer=document.createElement('div');footer.className='rs-drawer-footer';footer.innerHTML='<button type="button" data-page="overview"><span>⌂</span> Volver al resumen <b>↗</b></button><small>'+(worker?'Espacio de trabajo del equipo':'Acceso privado del propietario')+'</small>';drawer.append(footer);
 document.body.append(backdrop,drawer);
 const trigger=document.createElement('button');trigger.type='button';trigger.className='rs-mobile-menu-trigger';trigger.setAttribute('aria-expanded','false');trigger.setAttribute('aria-controls',drawer.id);trigger.setAttribute('aria-label','Abrir menú de funciones');
 trigger.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4 6h16M4 12h16M4 18h16"/></svg><span>MENÚ</span><span class="rs-mobile-menu-count" aria-label="Avisos pendientes">0</span>';
 header.insertBefore(trigger,header.children[2]||null);
 const count=trigger.querySelector('.rs-mobile-menu-count'),search=tools.querySelector('input');
 const categories=['notes','orders','dls','support','tickets','messages','deposits','devices'];
 const sync=()=>{
  const total=categories.reduce((n,k)=>n+(Number(window.RSWorkAlerts?.badge(k))||0),0);
  const label=total>99?'99+':String(total);
  if(count.textContent!==label)count.textContent=label;
  count.classList.toggle('has-count',total>0);
  trigger.setAttribute('aria-label',total?'Abrir menú de funciones. '+total+' avisos pendientes':'Abrir menú de funciones');
 };
 const filter=()=>{
  const q=search.value.trim().toLocaleLowerCase('es');let matches=0;
  drawer.querySelectorAll('#admin-menu button[data-page],#rs-admin-subnav button[data-page]').forEach(button=>{
   const hit=!q||button.textContent.toLocaleLowerCase('es').includes(q);
   button.hidden=!hit;if(hit)matches++;
  });
  let note=drawer.querySelector('.rs-drawer-no-results');
  if(!note){note=document.createElement('div');note.className='rs-drawer-no-results';note.textContent='No encontramos esa función. Prueba otra palabra.';tools.append(note)}
  note.hidden=!q||matches>0;tools.classList.toggle('has-query',!!q);
 };
 // Observar solo la estructura de navegación. No observar atributos/textos:
 // el filtro y el contador modifican esos valores y producirían un ciclo infinito.
 const observer=new MutationObserver(()=>{sync();filter()});
 observer.observe(nav,{childList:true,subtree:true});
 observer.observe(sub,{childList:true,subtree:true});
 const close=()=>{
  drawer.classList.remove('is-open');backdrop.classList.remove('is-open');document.body.classList.remove('rs-drawer-open');
  trigger.setAttribute('aria-expanded','false');drawer.setAttribute('aria-hidden','true');
 };
 const open=()=>{
  drawer.classList.add('is-open');backdrop.classList.add('is-open');document.body.classList.add('rs-drawer-open');
  trigger.setAttribute('aria-expanded','true');drawer.setAttribute('aria-hidden','false');sync();filter();
  setTimeout(()=>search.focus({preventScroll:true}),60);
 };
 trigger.addEventListener('click',()=>drawer.classList.contains('is-open')?close():open());
 drawer.querySelector('.rs-drawer-close').addEventListener('click',close);backdrop.addEventListener('click',close);
 search.addEventListener('input',filter);
 drawer.addEventListener('click',e=>{
  const btn=e.target.closest('button[data-page]');if(!btn)return;
  if(btn.closest('#admin-menu')){setTimeout(()=>{sync();filter()},40);return;}
  close();
 });
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&drawer.classList.contains('is-open'))close()});
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)sync()});
 window.addEventListener('focus',sync);
 sync();filter();
 window.RSAdminDrawer={open,close,sync};
};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
})();