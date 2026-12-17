/* REFILLS SHOP Admin OS: responsive shell around the existing operational engine. */
(() => {
 'use strict';
 const root = document.getElementById('console');
 const drawer = document.getElementById('menu-drawer');
 const backdrop = document.getElementById('menu-backdrop');
 const dock = document.querySelector('.mobile-dock');
 const isMobile = () => window.matchMedia('(max-width: 820px)').matches;

 function syncDock() {
  if (!dock) return;
  const active = (location.hash.replace(/^#/, '').split('?')[0] || 'overview');
  dock.querySelectorAll('[data-page]').forEach(button => {
   const selected = button.dataset.page === active;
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
 if (root) {
  new MutationObserver(syncFrame).observe(root, { attributes: true, attributeFilter: ['hidden'] });
 }
 window.addEventListener('resize', syncFrame, { passive: true });
 window.addEventListener('hashchange', syncDock);
 document.addEventListener('click', event => {
  const destination = event.target.closest('button[data-page]');
  if (!destination) return;
  if (destination.closest('.mobile-dock')) {
   document.body.classList.remove('menu-is-open');
   if (drawer) {
    drawer.hidden = true;
    drawer.setAttribute('aria-hidden', 'true');
   }
   if (backdrop) backdrop.hidden = true;
  }
  // The admin engine navigates with history.replaceState(), which does not emit hashchange.
  // Run after its delegated click handler so the active dock item reflects the selected module.
  requestAnimationFrame(syncDock);
 });
 if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', syncFrame, { once: true });
 } else {
  syncFrame();
 }
})();