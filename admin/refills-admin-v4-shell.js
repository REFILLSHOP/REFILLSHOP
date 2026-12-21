/* REFILLS SHOP · v4 navigation and global search controller. */
(() => {
 'use strict';
 const root=document.getElementById('console');
 const drawer=document.getElementById('menu-drawer');
 const subnav=document.getElementById('rs-admin-subnav');
 const query=window.matchMedia('(max-width:760px)');
 const overlay=document.getElementById('rs-admin-search-overlay');
 const trigger=document.getElementById('rs-admin-search-trigger');
 const search=document.getElementById('rs-admin-global-search');
 const results=document.getElementById('rs-admin-search-results');
 const closeButton=document.getElementById('rs-admin-search-close');
 const nav=document.getElementById('menu-groups');
 let returnFocus=null;
 const normalize=value=>String(value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('es');
 function syncViewport(){
  document.body.classList.toggle('rs-admin-mobile',query.matches);
  if(drawer){if(query.matches&&!document.body.classList.contains('menu-is-open'))drawer.hidden=true;else if(!query.matches)drawer.hidden=false;drawer.setAttribute('aria-hidden',String(query.matches&&!document.body.classList.contains('menu-is-open')));}
  if(!query.matches&&subnav){subnav.classList.remove('is-open');subnav.setAttribute('aria-hidden','true');}
 }
 function closeSubnav(){if(subnav){subnav.classList.remove('is-open');subnav.setAttribute('aria-hidden','true');}}
 function closeSearch(restoreFocus=true){
  if(!overlay||overlay.hidden)return;
  overlay.hidden=true;document.body.classList.remove('rs-admin-search-open');
  if(restoreFocus&&returnFocus?.isConnected)returnFocus.focus({preventScroll:true});
  returnFocus=null;
 }
 function renderSearch(){
  if(!results||!nav)return;
  const q=normalize(search?.value),rows=[];
  nav.querySelectorAll('.menu-group').forEach(group=>{
   const groupName=group.querySelector('[data-menu-group] span')?.textContent?.trim()||'';
   group.querySelectorAll('.menu-subitem[data-page]').forEach(item=>{
    const label=item.querySelector('span')?.textContent?.trim()||item.textContent.trim();
    const page=item.dataset.page,haystack=normalize(groupName+' '+label+' '+page);
    if(!q||haystack.includes(q))rows.push({page,label,groupName,icon:item.querySelector('svg'),active:item.classList.contains('active')});
   });
  });
  results.replaceChildren();
  rows.slice(0,18).forEach(row=>{
   const button=document.createElement('button');button.type='button';
   button.className='rs-global-result'+(row.active?' active':'');
   button.dataset.page=row.page;button.setAttribute('role','option');
   const icon=document.createElement('span');icon.className='rs-global-result-icon';
   if(row.icon)icon.append(row.icon.cloneNode(true));
   const copy=document.createElement('span');copy.className='rs-global-result-copy';
   const title=document.createElement('strong');title.textContent=row.label;
   const group=document.createElement('small');group.textContent=row.groupName;
   copy.append(title,group);
   const key=document.createElement('kbd');key.textContent='↵';
   button.append(icon,copy,key);results.append(button);
  });
  if(!rows.length){const empty=document.createElement('div');empty.className='rs-admin-search-empty';empty.textContent='No se encontraron secciones. Prueba con otro nombre.';results.append(empty);}
 }
 function openSearch(){
  if(!overlay||!search)return;
  returnFocus=document.activeElement instanceof HTMLElement?document.activeElement:trigger;
  overlay.hidden=false;document.body.classList.add('rs-admin-search-open');
  search.value='';renderSearch();requestAnimationFrame(()=>search.focus());
 }
 trigger?.addEventListener('click',openSearch);
 closeButton?.addEventListener('click',()=>closeSearch());
 search?.addEventListener('input',renderSearch);
 overlay?.addEventListener('click',event=>{if(event.target===overlay)closeSearch();});
 results?.addEventListener('click',event=>{if(event.target.closest('button[data-page]'))closeSearch(false);});
 search?.addEventListener('keydown',event=>{
  const buttons=[...results.querySelectorAll('button[data-page]')];
  if(event.key==='ArrowDown'&&buttons.length){event.preventDefault();buttons[0].focus();}
  else if(event.key==='Enter'&&buttons.length){event.preventDefault();buttons[0].click();}
 });
 results?.addEventListener('keydown',event=>{
  const buttons=[...results.querySelectorAll('button[data-page]')],index=buttons.indexOf(document.activeElement);
  if(event.key==='ArrowDown'&&index>=0){event.preventDefault();buttons[Math.min(index+1,buttons.length-1)]?.focus();}
  else if(event.key==='ArrowUp'){event.preventDefault();if(index<=0)search?.focus();else buttons[index-1]?.focus();}
  else if(event.key==='Enter'&&index>=0){event.preventDefault();buttons[index]?.click();}
 });
 document.addEventListener('keydown',event=>{
  if(overlay&&!overlay.hidden){
   if(event.key==='Escape'){event.preventDefault();closeSearch();return;}
   if(event.key==='Tab'){
    const focusable=[search,closeButton,...(results?[...results.querySelectorAll('button[data-page]')]:[])].filter(x=>x&&!x.disabled);
    const first=focusable[0],last=focusable[focusable.length-1];
    if(event.shiftKey&&document.activeElement===first){event.preventDefault();last?.focus();}
    else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first?.focus();}
   }
   return;
  }
  const target=event.target;
  const typing=target instanceof HTMLElement&&(target.isContentEditable||/^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName));
  if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='k'){event.preventDefault();openSearch();return;}
  if(event.key==='/'&&!typing&&!event.ctrlKey&&!event.metaKey&&!event.altKey){event.preventDefault();openSearch();}
 });
 if(query.addEventListener)query.addEventListener('change',syncViewport);else query.addListener(syncViewport);
 window.addEventListener('resize',syncViewport,{passive:true});
 window.addEventListener('hashchange',()=>{closeSubnav();syncViewport();});
 document.addEventListener('click',event=>{if(event.target.closest('#rs-admin-subnav [data-page]'))closeSubnav();});
 if(root)new MutationObserver(syncViewport).observe(root,{attributes:true,attributeFilter:['hidden']});
 syncViewport();
})();
