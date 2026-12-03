# Refills Shop para Android

Aplicación Android instalable (no un acceso directo a la pantalla de inicio).
Carga de manera segura la tienda real en https://refillshop.github.io/REFILLSHOP/ a través de WebView.

## APK instalable
GitHub Actions compila un APK debug de prueba, disponible en **Actions > Refills Shop Android APK > Artifacts > Refills-Shop-Android-APK**.
Se requiere Internet para acceder a las ofertas y las operaciones de pago. Al compilar un APK de lanzamiento para distribución pública, genera y custodia una clave de firma release (no reutilices la firma de depuración).

## Desarrollo con Android Studio
Abre la carpeta android como proyecto. Instala Android SDK 35 y Java 17. Compila con:
gradle :app:assembleDebug

## Seguridad
No incluye claves privadas, contraseñas o tokens de servicio. Los pagos siguen verificándose en el backend de Supabase; el APK únicamente proporciona la interfaz nativa.
El selector de archivos permite adjuntar capturas de los comprobantes mediante el proveedor de documentos del teléfono.

## Avisos con la APK cerrada (preparado, aún sin activar)
El proyecto tiene un módulo opcional de Firebase Cloud Messaging que solo se compila si existe `android/app/google-services.json` de un proyecto Firebase registrado con `com.refillshop.cuba`. Guarda ese archivo en GitHub Actions como secreto de compilación, sin poner credenciales del servidor en el APK. Para emitir avisos por cuenta faltan registrar cada token con el usuario autenticado y conectar el backend al envío FCM HTTP v1 mediante una cuenta de servicio privada. No envíes IDs de jugador, importes, números ni datos personales en el texto push: la notificación solo abre la app para consultar el pedido autenticado. Sin esta configuración, los avisos siguen funcionando mientras la aplicación está abierta.
