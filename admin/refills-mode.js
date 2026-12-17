/* One administration page; mode selects capabilities, never grants them. */
(() => {
 'use strict';
 if(new URLSearchParams(location.search).get('panel')!=='trabajador')return;
 document.body.dataset.adminMode='worker';
 document.title='ADM REFILLS SHOP · Refills Shop';
 const header=document.querySelector('.brand-lockup');
 if(header){const strong=header.querySelector('strong'),small=header.querySelector('small');if(strong)strong.innerHTML='ADM REFILLS <em>SHOP</em>';if(small)small.innerHTML='REFILLS SHOP <span>/</span> EQUIPO';}
 const side=document.querySelector('.sidebar-brand');
 if(side){const strong=side.querySelector('strong'),small=side.querySelector('small');if(strong)strong.innerHTML='ADM REFILLS <em>SHOP</em>';if(small)small.textContent='PANEL DE TRABAJADORES';}
 const eyebrow=document.querySelector('#auth-shell .eyebrow'),description=document.querySelector('#auth-shell .auth-story p');
 if(eyebrow)eyebrow.textContent='ADM REFILLS SHOP';
 if(description)description.textContent='Acceso del equipo autorizado por el dueño.';
})();
