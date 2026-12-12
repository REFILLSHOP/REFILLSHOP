/* One administration page; mode selects capabilities, never grants them. */
(() => {
 'use strict';
 if(new URLSearchParams(location.search).get('panel')!=='trabajador')return;
 document.body.dataset.adminMode='worker';
 document.title='ADM REFILLS SHOP · Refills Shop';
 const header=document.querySelector('.general-header>div');
 if(header){header.querySelector('strong').textContent='ADM REFILLS SHOP';header.querySelector('small').textContent='REFILLS SHOP · EQUIPO';}
 const eyebrow=document.querySelector('#auth-shell .eyebrow'),description=document.querySelector('#auth-shell .auth-story p');
 if(eyebrow)eyebrow.textContent='ADM REFILLS SHOP';
 if(description)description.textContent='Acceso del equipo autorizado por el dueño.';
})();
