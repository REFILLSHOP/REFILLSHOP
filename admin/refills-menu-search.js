(()=>{'use strict';
const input=document.getElementById('menu-search');
const root=document.getElementById('menu-groups');
const empty=document.getElementById('menu-search-empty');
if(!input||!root)return;
const norm=value=>String(value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('es');
function apply(){
 const query=norm(input.value);let shown=0;
 root.querySelectorAll('.menu-group').forEach(group=>{
  const toggle=group.querySelector('[data-menu-group]');
  const items=group.querySelector('.menu-subitems');
  if(!toggle||!items)return;
  const groupMatch=!query||norm(toggle.textContent).includes(query);
  let matches=0;
  items.querySelectorAll('[data-page]').forEach(item=>{
   const visible=!query||groupMatch||norm(item.textContent).includes(query);
   item.hidden=!visible;if(visible)matches++;
  });
  const visible=!query||groupMatch||matches>0;
  group.hidden=!visible;if(visible)shown+=matches;
  if(query&&visible){items.hidden=false;toggle.setAttribute('aria-expanded','true');group.classList.add('is-open');}
 });
 if(empty)empty.hidden=!query||shown>0;
}
input.addEventListener('input',apply);
input.addEventListener('keydown',event=>{
 if(event.key==='Escape'&&input.value){event.preventDefault();input.value='';apply();}
});
root.addEventListener('click',event=>{
 if(event.target.closest('[data-page]')){input.value='';apply();}
});
new MutationObserver(apply).observe(root,{childList:true,subtree:true});
document.addEventListener('keydown',event=>{
 if(document.getElementById('rs-admin-search-overlay'))return;
 if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='k'){
  const target=event.target;
  if(target instanceof HTMLElement&&(target.isContentEditable||/^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)))return;
  event.preventDefault();
  const drawer=document.getElementById('menu-drawer');
  if(drawer?.hidden)document.getElementById('menu-open')?.click();
  requestAnimationFrame(()=>input.focus());
 }
});
})();
