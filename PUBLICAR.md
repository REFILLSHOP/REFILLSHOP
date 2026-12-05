# Refills Shop: archivos para publicar

La tienda pública se sirve desde la raíz del repositorio en GitHub Pages. Publicar la rama `main` actualiza la web automáticamente. Descarga el repositorio completo si deseas editarla manualmente.

## Web de clientes

- `index.html`: portada y estructura principal.
- `assets/refills-main-v96.js`: catálogo, cuentas, pedidos y pagos.
- `assets/refills-main-v51.css`, `assets/refills-checkout-v96.css`, `assets/refills-simple-v1.css`, `assets/refills-desktop-mobile-v1.css`: estilos existentes.
- `assets/refills-vx-v1.css` y `assets/refills-vx-v1.js`: diseño y asistente de recarga rápida.
- `assets/` contiene también los iconos, imágenes y el diálogo de la tienda.
- `404.html`, las carpetas de rutas, `manifest.webmanifest` y `sw.js` deben permanecer en su sitio.

## Administración y Android

- `admin/` contiene el panel protegido de administración.
- `android/` contiene el proyecto Android. GitHub Actions compila una APK de **prueba** cuando cambia ese directorio.
- Para una APK oficial actualizable hace falta configurar la firma de Android en los secretos del repositorio.
- Las notificaciones con la APK cerrada requieren además conectar Firebase y el envío autenticado desde el servidor. El código opcional actual no activa ese servicio por sí solo.

Los métodos CUP, saldo móvil y USDT siguen según la configuración vigente. La hora operativa del servidor aún usa la zona del negocio configurada en el backend; cambiar los textos de la web no modifica esa regla.
