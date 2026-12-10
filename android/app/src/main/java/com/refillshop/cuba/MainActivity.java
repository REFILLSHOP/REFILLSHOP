package com.refillshop.cuba;

import android.app.Activity;
import android.os.Bundle;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.webkit.WebChromeClient;
import android.webkit.CookieManager;
import android.webkit.ValueCallback;
import android.webkit.WebResourceRequest;
import android.net.Uri;
import android.content.Intent;
import android.graphics.Color;
import android.view.ViewGroup;
import android.widget.Toast;
import android.net.ConnectivityManager;
import android.net.Network;
import androidx.work.*;
import org.json.JSONObject;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;

public class MainActivity extends Activity {
    private static final String SITE = "https://refillshop.github.io/REFILLSHOP/";
    private static final int FILE_PICKER_REQUEST = 4219;
    private WebView web;
    private volatile String loadedPageUrl="";
    private long lastNotice=0;
    private static final String CHANNEL="refills_orders";
    private static final String MESSAGES_CHANNEL="refills_messages";
    private ValueCallback<Uri[]> fileCallback;
    private volatile boolean smsRequestInFlight=false,activationBusy=false;

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().setStatusBarColor(Color.rgb(6,20,42));
        getWindow().setNavigationBarColor(Color.rgb(6,20,42));
        web = new WebView(this);
        web.setBackgroundColor(Color.rgb(6,20,42));
        web.setLayoutParams(new ViewGroup.LayoutParams(-1,-1));
        setContentView(web);
        WebSettings settings = web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setUserAgentString(settings.getUserAgentString()+" RefillsShopAndroid/5");
        web.addJavascriptInterface(new Notices(),"RefillsAndroid");
        web.addJavascriptInterface(new PaymentBridge(),"RefillsPayments");
        android.app.NotificationManager manager=getSystemService(android.app.NotificationManager.class);
        manager.createNotificationChannel(new android.app.NotificationChannel(CHANNEL,"Pedidos Refills Shop",android.app.NotificationManager.IMPORTANCE_DEFAULT));
        manager.createNotificationChannel(new android.app.NotificationChannel(MESSAGES_CHANNEL,"Mensajes Refills Shop",android.app.NotificationManager.IMPORTANCE_HIGH));
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(true);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setJavaScriptCanOpenWindowsAutomatically(false);
        settings.setSupportMultipleWindows(false);
        settings.setCacheMode(WebSettings.LOAD_DEFAULT);
        if(getSharedPreferences("refills_payment",0).getInt("web_cache_version",0)!=9){web.clearCache(true);getSharedPreferences("refills_payment",0).edit().putInt("web_cache_version",9).apply();}
        settings.setMediaPlaybackRequiresUserGesture(true);
        settings.setBuiltInZoomControls(false);
        settings.setDisplayZoomControls(false);
        CookieManager.getInstance().setAcceptCookie(true);
        CookieManager.getInstance().setAcceptThirdPartyCookies(web,false);
        web.setWebViewClient(new WebViewClient() {
            @Override public void onPageStarted(WebView view,String url,android.graphics.Bitmap icon){loadedPageUrl=url==null?"":url;super.onPageStarted(view,url,icon);}
            @Override public void onPageFinished(WebView view,String url){super.onPageFinished(view,url);emitPaymentState();}
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                if (uri == null) return true;
                if (!"https".equalsIgnoreCase(uri.getScheme())) return true;
                String host = uri.getHost();
                if ("refillshop.github.io".equalsIgnoreCase(host) && uri.getPath()!=null && uri.getPath().startsWith("/REFILLSHOP/")) return false;
                if ("refillshop.github.io".equalsIgnoreCase(host)) return true;
                try {
                    Intent external = new Intent(Intent.ACTION_VIEW,uri);
                    external.addCategory(Intent.CATEGORY_BROWSABLE);
                    startActivity(external);
                } catch (Exception e) { Toast.makeText(MainActivity.this,"No se pudo abrir el enlace.",Toast.LENGTH_SHORT).show(); }
                return true;
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
                if (fileCallback != null) fileCallback.onReceiveValue(null);
                fileCallback = callback;
                try {
                    Intent pick = new Intent(Intent.ACTION_GET_CONTENT);
                    pick.addCategory(Intent.CATEGORY_OPENABLE);
                    pick.setType("image/*");
                    startActivityForResult(Intent.createChooser(pick,"Seleccionar imagen"),FILE_PICKER_REQUEST);
                    return true;
                } catch (Exception error) {
                    fileCallback = null;
                    callback.onReceiveValue(null);
                    return false;
                }
            }
        });
        web.loadUrl(getIntent().getBooleanExtra("work_alert",false)?SITE+(getIntent().getBooleanExtra("work_owner",false)?"admin/index.html":"admin/roles.html?screen=summary"):SITE);
    }

    private boolean trustedPage() {
        if(loadedPageUrl.isEmpty())return false;
        Uri u=Uri.parse(loadedPageUrl);return "https".equals(u.getScheme())&&"refillshop.github.io".equals(u.getHost())&&u.getPath()!=null&&u.getPath().startsWith("/REFILLSHOP/")&&!u.getPath().startsWith("/REFILLSHOP/admin/");
    }
    private boolean trustedPaymentPage() {
        if(loadedPageUrl.isEmpty())return false;
        Uri u=Uri.parse(loadedPageUrl);
        return "https".equals(u.getScheme())&&"refillshop.github.io".equals(u.getHost())&&"/REFILLSHOP/admin/roles.html".equals(u.getPath());
    }
    private void schedulePaymentHeartbeat() {
        if(getSharedPreferences("refills_payment",0).getBoolean("sms_enabled",false)||getSharedPreferences("refills_payment",0).getBoolean("work_alerts_enabled",false))PaymentPresenceService.start(this);
        PeriodicWorkRequest work=new PeriodicWorkRequest.Builder(PaymentHeartbeatWorker.class,15,java.util.concurrent.TimeUnit.MINUTES)
            .setConstraints(new Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build()).build();
        WorkManager.getInstance(this).enqueueUniquePeriodicWork("refills-payment-heartbeat",ExistingPeriodicWorkPolicy.UPDATE,work);
        OneTimeWorkRequest now=new OneTimeWorkRequest.Builder(PaymentHeartbeatWorker.class)
            .setConstraints(new Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build()).build();
        WorkManager.getInstance(this).enqueueUniqueWork("refills-payment-heartbeat-now",ExistingWorkPolicy.REPLACE,now);
    }

    private boolean pairedPaymentDevice(){
        try{return !PaymentVault.get(this).isEmpty()&&!getSharedPreferences("refills_payment",0).getBoolean("needs_pairing",false);}catch(Exception e){return false;}
    }
    private JSONObject paymentSnapshot(){
        JSONObject result=new JSONObject();
        try{
            var p=getSharedPreferences("refills_payment",0);
            boolean granted=checkSelfPermission("android.permission.RECEIVE_SMS")==android.content.pm.PackageManager.PERMISSION_GRANTED;
            ConnectivityManager cm=getSystemService(ConnectivityManager.class);Network n=cm==null?null:cm.getActiveNetwork();
            android.net.NetworkCapabilities caps=n==null?null:cm.getNetworkCapabilities(n);
            boolean online=caps!=null&&caps.hasCapability(android.net.NetworkCapabilities.NET_CAPABILITY_VALIDATED);
            result.put("apiVersion",8).put("smsGranted",granted).put("paired",pairedPaymentDevice()).put("enabled",granted&&pairedPaymentDevice()&&p.getBoolean("sms_enabled",false))
                .put("pairing",activationBusy).put("permissionPending",smsRequestInFlight).put("online",online)
                .put("permanentlyDenied",!smsRequestInFlight&&!granted&&p.getBoolean("sms_asked",false)&&!shouldShowRequestPermissionRationale("android.permission.RECEIVE_SMS"))
                .put("notificationsGranted",android.os.Build.VERSION.SDK_INT<33||checkSelfPermission("android.permission.POST_NOTIFICATIONS")==android.content.pm.PackageManager.PERMISSION_GRANTED)
                .put("error",p.getString("activation_error","")).put("lastEvent",p.getString("last_event",""))
                .put("lastSignalAt",p.getLong("last_heartbeat_at",0));
        }catch(Exception ignored){}
        return result;
    }
    private void emitPaymentState(){
        runOnUiThread(()->{if(web!=null&&trustedPaymentPage())web.evaluateJavascript("window.dispatchEvent(new CustomEvent('refills-pay-state',{detail:"+paymentSnapshot().toString()+"}));",null);});
    }
    private void syncSmsMonitoring(){
        var p=getSharedPreferences("refills_payment",0);
        boolean requested=p.getBoolean("sms_requested",p.getBoolean("sms_enabled",false));
        boolean granted=checkSelfPermission("android.permission.RECEIVE_SMS")==android.content.pm.PackageManager.PERMISSION_GRANTED;
        boolean enable=requested&&granted&&pairedPaymentDevice();
        p.edit().putBoolean("sms_enabled",enable).apply();
        if(enable)schedulePaymentHeartbeat();
        emitPaymentState();
    }
    private void openSmsSettings(){
        if(!trustedPaymentPage())return;
        startActivity(new Intent(android.provider.Settings.ACTION_APPLICATION_DETAILS_SETTINGS,Uri.parse("package:"+getPackageName())));
    }
    private void requestSmsAccess(){
        if(!trustedPaymentPage()||smsRequestInFlight)return;
        var p=getSharedPreferences("refills_payment",0);p.edit().putBoolean("sms_requested",true).putString("activation_error","").apply();
        boolean granted=checkSelfPermission("android.permission.RECEIVE_SMS")==android.content.pm.PackageManager.PERMISSION_GRANTED;
        if(!granted&&p.getBoolean("sms_asked",false)&&!shouldShowRequestPermissionRationale("android.permission.RECEIVE_SMS")){
            new android.app.AlertDialog.Builder(this).setTitle("Permitir recepción de SMS")
                .setMessage("Android ya no muestra la solicitud. Abre Permisos en los ajustes de Refills Shop y permite SMS para detectar las transferencias.")
                .setPositiveButton("Abrir permisos",(d,w)->openSmsSettings()).setNegativeButton("Ahora no",(d,w)->emitPaymentState()).show();
            emitPaymentState();return;
        }
        java.util.ArrayList<String> permissions=new java.util.ArrayList<>();
        if(!granted)permissions.add("android.permission.RECEIVE_SMS");
        if(android.os.Build.VERSION.SDK_INT>=33&&checkSelfPermission("android.permission.POST_NOTIFICATIONS")!=android.content.pm.PackageManager.PERMISSION_GRANTED)permissions.add("android.permission.POST_NOTIFICATIONS");
        if(!permissions.isEmpty()){smsRequestInFlight=true;if(!granted)p.edit().putBoolean("sms_asked",true).apply();emitPaymentState();requestPermissions(permissions.toArray(new String[0]),403);}
        else syncSmsMonitoring();
    }
    public final class PaymentBridge {
        @android.webkit.JavascriptInterface public void activate(String code){
            if(!trustedPaymentPage()||activationBusy)return;
            activationBusy=true;getSharedPreferences("refills_payment",0).edit().putString("activation_error","").apply();emitPaymentState();
            new Thread(()->{try{pairWithCode(code);}finally{activationBusy=false;emitPaymentState();}},"refills-pay-activate").start();
        }
        @android.webkit.JavascriptInterface public void openPermissionSettings(){runOnUiThread(()->openSmsSettings());}

        @android.webkit.JavascriptInterface public boolean pairWithCode(String code) {
            if(!trustedPaymentPage()||code==null||!code.matches("(?i)[a-f0-9]{24}"))return false;
            HttpURLConnection connection=null;
            try {
                URL url=new URL("https://kcgjlnymhmxylrjchcvl.supabase.co/functions/v1/rs40-staff/device/pair");
                connection=(HttpURLConnection)url.openConnection();connection.setConnectTimeout(9000);connection.setReadTimeout(12000);
                connection.setRequestMethod("POST");connection.setRequestProperty("Content-Type","application/json");
                connection.setRequestProperty("apikey","sb_publishable_sGK_1a5Tp8gY83KI8wiSZg_LP5uxGdc");connection.setDoOutput(true);
                byte[] payload=new JSONObject().put("code",code.toUpperCase(java.util.Locale.ROOT)).put("label","APK Refills Shop").toString().getBytes(StandardCharsets.UTF_8);
                try(java.io.OutputStream out=connection.getOutputStream()){out.write(payload);}
                if(connection.getResponseCode()<200||connection.getResponseCode()>=300)throw new IllegalStateException("El código venció o ya fue usado.");
                byte[] bytes;try(java.io.InputStream in=connection.getInputStream();java.io.ByteArrayOutputStream output=new java.io.ByteArrayOutputStream()){byte[] buffer=new byte[1024];int read;while((read=in.read(buffer))!=-1&&output.size()<8192)output.write(buffer,0,read);bytes=output.toByteArray();}
                String token=new JSONObject(new String(bytes,StandardCharsets.UTF_8)).optString("deviceToken","");
                if(!token.matches("[a-f0-9]{64}"))throw new IllegalStateException("Respuesta de vinculación inválida.");
                PaymentVault.put(MainActivity.this,token);
                getSharedPreferences("refills_payment",0).edit().putBoolean("sms_enabled",false).putBoolean("sms_requested",true).putBoolean("needs_pairing",false).putString("activation_error","").apply();
                runOnUiThread(()->{emitPaymentState();requestSmsAccess();});
                return true;
            } catch(Exception e) {
                getSharedPreferences("refills_payment",0).edit().putString("activation_error","No se pudo vincular el teléfono. Revisa Internet y genera otra clave si venció.").apply();emitPaymentState();return false;
            } finally {if(connection!=null)connection.disconnect();}
        }
        @android.webkit.JavascriptInterface public void requestSmsPermission(){runOnUiThread(()->requestSmsAccess());}
        @android.webkit.JavascriptInterface public boolean isOnline() {
            ConnectivityManager cm=getSystemService(ConnectivityManager.class);Network n=cm==null?null:cm.getActiveNetwork();android.net.NetworkCapabilities caps=n==null||cm==null?null:cm.getNetworkCapabilities(n);return caps!=null&&caps.hasCapability(android.net.NetworkCapabilities.NET_CAPABILITY_INTERNET)&&caps.hasCapability(android.net.NetworkCapabilities.NET_CAPABILITY_VALIDATED);
        }
        @android.webkit.JavascriptInterface public String status(){return trustedPaymentPage()?paymentSnapshot().toString():"{}";}
        @android.webkit.JavascriptInterface public void stopMonitoring() {
            runOnUiThread(()->{if(!trustedPaymentPage())return;getSharedPreferences("refills_payment",0).edit().putBoolean("sms_enabled",false).putBoolean("sms_requested",false).apply();emitPaymentState();WorkManager.getInstance(MainActivity.this).cancelUniqueWork("refills-payment-heartbeat");WorkManager.getInstance(MainActivity.this).cancelUniqueWork("refills-payment-heartbeat-now");if(!getSharedPreferences("refills_payment",0).getBoolean("work_alerts_enabled",false))stopService(new Intent(MainActivity.this,PaymentPresenceService.class));new Thread(()->PaymentPresenceService.send(MainActivity.this,false)).start();Toast.makeText(MainActivity.this,"Detección y señal de pagos detenidas.",Toast.LENGTH_SHORT).show();});
        }
    }
    private boolean trustedWorkPage(){Uri u=Uri.parse(loadedPageUrl);return "https".equals(u.getScheme())&&"refillshop.github.io".equals(u.getHost())&&("/REFILLSHOP/admin/roles.html".equals(u.getPath())||"/REFILLSHOP/admin/index.html".equals(u.getPath()));}
    public final class Notices {
        @android.webkit.JavascriptInterface public void enableWorkNotifications(){
            runOnUiThread(()->{if(!trustedWorkPage())return;getSharedPreferences("refills_payment",0).edit().putBoolean("work_alerts_enabled",true).apply();if(android.os.Build.VERSION.SDK_INT>=33&&checkSelfPermission("android.permission.POST_NOTIFICATIONS")!=android.content.pm.PackageManager.PERMISSION_GRANTED)requestPermissions(new String[]{"android.permission.POST_NOTIFICATIONS"},404);try{if(!PaymentVault.get(MainActivity.this).isEmpty())PaymentPresenceService.start(MainActivity.this);}catch(Exception e){Toast.makeText(MainActivity.this,"Vincula este teléfono en Refills Pay para activar los avisos en segundo plano.",Toast.LENGTH_LONG).show();}});
        }
        @android.webkit.JavascriptInterface public void workEvent(String id,String title){
            runOnUiThread(()->{if(!trustedWorkPage()||id==null||!id.matches("[0-9]{1,18}"))return;PaymentPresenceService.showWorkAlert(MainActivity.this,Long.parseLong(id),title==null?"Nueva actividad en tu panel":title,loadedPageUrl.contains("/admin/index.html"));});
        }
        @android.webkit.JavascriptInterface public void enable() {
            runOnUiThread(()->{if(!trustedPage())return;if(android.os.Build.VERSION.SDK_INT>=33&&checkSelfPermission("android.permission.POST_NOTIFICATIONS")!=android.content.pm.PackageManager.PERMISSION_GRANTED)requestPermissions(new String[]{"android.permission.POST_NOTIFICATIONS"},402);});
        }
        @android.webkit.JavascriptInterface public void orderEvent(String type) {
            runOnUiThread(()->{
                if(!trustedPage()||!("completed".equals(type)||"payment".equals(type)||"processing".equals(type)))return;
                if(android.os.Build.VERSION.SDK_INT>=33&&checkSelfPermission("android.permission.POST_NOTIFICATIONS")!=android.content.pm.PackageManager.PERMISSION_GRANTED)return;
                long now=android.os.SystemClock.elapsedRealtime();if(now-lastNotice<1500)return;lastNotice=now;
                String title="completed".equals(type)?"Recarga completada":"payment".equals(type)?"Pago confirmado":"Pedido en proceso";
                Intent open=new Intent(MainActivity.this,MainActivity.class);open.addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP|Intent.FLAG_ACTIVITY_CLEAR_TOP);
                android.app.PendingIntent pi=android.app.PendingIntent.getActivity(MainActivity.this,0,open,android.app.PendingIntent.FLAG_IMMUTABLE|android.app.PendingIntent.FLAG_UPDATE_CURRENT);
                android.app.Notification n=new android.app.Notification.Builder(MainActivity.this,CHANNEL).setSmallIcon(android.R.drawable.stat_notify_more).setContentTitle(title).setContentText("Abre Refills Shop para consultar tu pedido.").setContentIntent(pi).setAutoCancel(true).build();
                getSystemService(android.app.NotificationManager.class).notify((int)(now%Integer.MAX_VALUE),n);
            });
        }
        @android.webkit.JavascriptInterface public void messageEvent() {
            runOnUiThread(()->{
                if(!trustedPage())return;
                if(android.os.Build.VERSION.SDK_INT>=33&&checkSelfPermission("android.permission.POST_NOTIFICATIONS")!=android.content.pm.PackageManager.PERMISSION_GRANTED)return;
                long now=android.os.SystemClock.elapsedRealtime();
                if(now-lastNotice<1500)return;
                lastNotice=now;
                Intent open=new Intent(MainActivity.this,MainActivity.class);
                open.addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP|Intent.FLAG_ACTIVITY_CLEAR_TOP);
                android.app.PendingIntent pi=android.app.PendingIntent.getActivity(MainActivity.this,1,open,android.app.PendingIntent.FLAG_IMMUTABLE|android.app.PendingIntent.FLAG_UPDATE_CURRENT);
                android.app.Notification n=new android.app.Notification.Builder(MainActivity.this,MESSAGES_CHANNEL)
                    .setSmallIcon(android.R.drawable.stat_notify_chat).setContentTitle("Nuevo mensaje · Refills Shop")
                    .setContentText("Abre la tienda para leerlo.").setContentIntent(pi).setAutoCancel(true).build();
                getSystemService(android.app.NotificationManager.class).notify(1201,n);
            });
        }
    }
    @Override public void onRequestPermissionsResult(int requestCode,String[] permissions,int[] grantResults) {
        super.onRequestPermissionsResult(requestCode,permissions,grantResults);
        if(requestCode==403){smsRequestInFlight=false;syncSmsMonitoring();}
        if(requestCode==404)emitPaymentState();
    }

    @Override protected void onNewIntent(Intent intent){super.onNewIntent(intent);setIntent(intent);if(intent.getBooleanExtra("work_alert",false)&&web!=null)web.loadUrl(SITE+(intent.getBooleanExtra("work_owner",false)?"admin/index.html":"admin/roles.html?screen=summary"));}
    @Override protected void onResume(){super.onResume();syncSmsMonitoring();if(getSharedPreferences("refills_payment",0).getBoolean("work_alerts_enabled",false))PaymentPresenceService.start(this);}


    @Override protected void onActivityResult(int requestCode,int resultCode,Intent intent) {
        super.onActivityResult(requestCode,resultCode,intent);
        if (requestCode != FILE_PICKER_REQUEST) return;
        if (fileCallback == null) return;
        Uri[] result = WebChromeClient.FileChooserParams.parseResult(resultCode,intent);
        fileCallback.onReceiveValue(result);
        fileCallback = null;
    }

    @Override public void onBackPressed() {
        if (web != null && web.canGoBack()) web.goBack();
        else super.onBackPressed();
    }

    @Override protected void onDestroy() {
        if (fileCallback != null) {fileCallback.onReceiveValue(null); fileCallback = null;}
        if (web != null) {
            web.removeJavascriptInterface("RefillsAndroid");
            web.removeJavascriptInterface("RefillsPayments");
            web.loadUrl("about:blank");
            web.stopLoading();
            web.destroy();
            web = null;
        }
        super.onDestroy();
    }
}
