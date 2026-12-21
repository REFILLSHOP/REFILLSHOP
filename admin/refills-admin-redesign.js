/* REFILLS SHOP Admin OS: responsive shell around the existing operational engine. */
(() => {
 'use strict';
 const root = document.getElementById('console');
 const drawer = document.getElementById('menu-drawer');
 const backdrop = document.getElementById('menu-backdrop');
 const isMobile = () => window.matchMedia('(max-width: 720px)').matches;

 function syncDock() {
  const page = (location.hash.replace(/^#/, '').split('?')[0] || 'overview');
  const groups = {
   overview: ['overview','traffic','sales','marketing'],
   orders: ['orders','movements','chat'],
   games: ['games','offers','rewards'],
   customers: ['customers','resellers','staff','reviews'],
   payments: ['payments','centralone','partnerapi','finances']
  };
  const activeGroup = Object.keys(groups).find(key => groups[key].includes(page)) || 'overview';
  document.querySelectorAll('#rs-admin-bottom-nav [data-admin-group]').forEach(button => {
   const selected = button.dataset.adminGroup === activeGroup;
   button.classList.toggle('active', selected);
   button.setAttribute('aria-expanded', String(selected && !document.getElementById('rs-admin-subnav')?.hidden));
  });
  document.querySelectorAll('#rs-admin-subnav [data-page]').forEach(button => {
   const selected = button.dataset.page === page;
   button.classList.toggle('active', selected);
   if (selected) button.setAttribute('aria-current', 'page');
   else button.removeAttribute('aria-current');
  });
 }
 function syncFrame() {
  if (!root || root.hidden || !drawer) return;
  if (isMobile()) {
   if (!document.body.classList.contains('menu-is-open')) {
    drawer.hidden = true;
    drawer.setAttribute('aria-hidden', 'true');
    if (backdrop) backdrop.hidden = true;
   }
  } else {
   drawer.hidden = false;
   drawer.setAttribute('aria-hidden', 'false');
   drawer.setAttribute('aria-modal', 'false');
   if (backdrop) backdrop.hidden = true;
   document.body.classList.remove('menu-is-open');
  }
  syncDock();
 }
 if (root) new MutationObserver(syncFrame).observe(root, { attributes: true, attributeFilter: ['hidden'] });
 window.addEventListener('resize', syncFrame, { passive: true });
 window.addEventListener('hashchange', syncDock);
 document.addEventListener('click', event => {
  const destination = event.target.closest('#rs-admin-subnav [data-page]');
  if (destination) requestAnimationFrame(syncDock);
 });
 if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', syncFrame, { once: true });
 else syncFrame();
})();