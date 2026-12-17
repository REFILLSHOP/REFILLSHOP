(()=>{'use strict';
const links=[['overview','Inicio','overview'],['orders','Pedidos','orders'],['games','Catálogo','games'],['customers','Clientes','customers'],['payments','Pagos','payments']];
const paths={overview:'<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',orders:'<path d="M5 4h14v17H5zM8 9h8M8 13h8"/>',games:'<path d="M7 8h10a5 5 0 0 1 5 5l-1 4a3 3 0 0 1-4 2l-4-2H11l-4 2a3 3 0 0 1-4-2l-1-4a5 5 0 0 1 5-5z"/>',customers:'<circle cx="10" cy="8" r="4"/><path d="M2 21a8 8 0 0 1 16 0"/>',payments:'<path d="M12 3v18M3 12h18"/><circle cx="12" cy="12" r="9"/>'};
const root=document.getElementById('console');if(!root)return;
const nav=document.createElement('nav');nav.className='rs-simple-nav';nav.setAttribute('aria-label','Accesos principales');
nav.innerHTML=links.map(([id,label])=>'<button type="button" data-page="'+id+'"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+paths[id]+'</svg><span>'+label+'</span></button>').join('');
const main=root.querySelector('.main-content');if(main)main.insertBefore(nav,main.firstChild);
function sync(){const page=(location.hash||'#overview').slice(1);nav.querySelectorAll('button').forEach(b=>{if(b.dataset.page===page)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current')});}
window.addEventListener('hashchange',sync);root.addEventListener('click',e=>{if(e.target.closest('#menu-open')){}sync()});new MutationObserver(sync).observe(document.getElementById('view-title')||root,{childList:true,characterData:true,subtree:true});sync();
})();
