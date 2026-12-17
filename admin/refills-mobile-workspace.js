/* REFILLS SHOP · menú compacto con posición calculada y submenús. */
(()=>{'use strict';
const start=()=>{
 if(document.getElementById('menu-open'))return;
 const header=document.querySelector('.general-header');
 const nav=document.querySelector('.general-navigation');
 const sub=document.getElementById('rs-admin-subnav');
 if(!header||!nav||!sub||document.getElementById('rs-menu-panel'))return;
 const panel=document.createElement('section');panel.id='rs-menu-panel';panel.className='rs-menu-panel';panel.setAttribute('aria-label','Menú de administración');panel.setAttribute('aria-hidden','true');
 const backdrop=document.createElement('div');backdrop.className='rs-menu-backdrop';backdrop.setAttribute('aria-hidden','true');
 panel.append(nav,sub);header.insertAdjacentElement('afterend',panel);document.body.append(backdrop);
 const trigger=document.createElement('button');trigger.type='button';trigger.className='rs-menu-trigger';trigger.setAttribute('aria-expanded','false');trigger.setAttribute('aria-controls',panel.id);
 trigger.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4 6h16M4 12h16M4 18h16"/></svg><span>MENÚ</span><b class="rs-menu-total" aria-label="Pendientes">0</b>';
 const refresh=header.querySelector('#refresh-all');header.insertBefore(trigger,refresh||null);
 const categories=['notes','orders','dls','support','tickets','messages','deposits','devices','methods'];
 const sync=()=>{
  const total=categories.reduce((n,k)=>n+(Number(window.RSWorkAlerts?.badge(k))||0),0);
  const badge=trigger.querySelector('.rs-menu-total');badge.textContent=total>99?'99+':String(total);badge.classList.toggle('has-count',total>0);
  trigger.setAttribute('aria-label',total?'Menú. '+total+' avisos pendientes':'Abrir menú');
 };
 const place=()=>{
  const rect=header.getBoundingClientRect(),top=Math.max(8,Math.min(rect.bottom+7,window.innerHeight-150));
  panel.style.setProperty('--rs-menu-top',top+'px');
  panel.style.setProperty('--rs-menu-max-height',Math.max(180,window.innerHeight-top-12)+'px');
 };
 const close=()=>{panel.classList.remove('is-open');backdrop.classList.remove('is-open');trigger.setAttribute('aria-expanded','false');panel.setAttribute('aria-hidden','true')};
 const open=()=>{place();panel.classList.add('is-open');backdrop.classList.add('is-open');trigger.setAttribute('aria-expanded','true');panel.setAttribute('aria-hidden','false');sync()};
 trigger.addEventListener('click',()=>panel.classList.contains('is-open')?close():open());
 backdrop.addEventListener('click',close);
 panel.addEventListener('click',e=>{const btn=e.target.closest('button[data-page]');if(btn)close()});
 document.addEventListener('keydown',e=>{if(e.key==='Escape')close()});
 window.addEventListener('resize',()=>{if(panel.classList.contains('is-open'))place()});
 window.addEventListener('scroll',()=>{if(panel.classList.contains('is-open'))place()},{passive:true});
 const observer=new MutationObserver(sync);observer.observe(nav,{childList:true,subtree:true,attributes:true,attributeFilter:['class']});observer.observe(sub,{childList:true,subtree:true,attributes:true,attributeFilter:['class','hidden']});
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)sync()});window.addEventListener('focus',sync);
 sync();window.RSAdminDrawer={open,close,sync};
};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
})();