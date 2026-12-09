(()=>{
'use strict';
const $=id=>document.getElementById(id);
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let role=null;
function show(){ $('home').hidden=false;$('workspace').hidden=true;$('login').hidden=true; }
function section(html){$('home').hidden=true;$('workspace').hidden=false;$('content').innerHTML=html}
$('identity').textContent='Nueva organización · versión de revisión';
$('message').textContent='Vista previa: los permisos y la pasarela necesitan integración y pruebas antes de habilitarse.';
$('owner').onclick=()=>{location.href='/REFILLSHOP/admin/owner.html'};
$('gateway').onclick=()=>section('<div class="card"><h2>Pasarela de pago</h2><p>Vinculación de dispositivos pendiente. Los cobros siguen funcionando con la configuración anterior.</p></div>');
$('staff').onclick=()=>section('<div class="card"><h2>Trabajadores</h2><p>La gestión de permisos y los datos de cobro requieren aplicar y verificar la migración de Supabase. No se habilitará el acceso hasta completar las pruebas.</p></div>');
$('back').onclick=show;
$('logout').hidden=true;
show();
})();