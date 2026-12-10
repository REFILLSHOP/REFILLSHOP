package com.refillshop.cuba;
import android.app.*;import android.content.*;import android.os.*;import android.net.*;import android.content.pm.PackageManager;import java.net.*;import java.nio.charset.StandardCharsets;import java.util.concurrent.*;import org.json.JSONObject;
public final class PaymentPresenceService extends Service {
 private final ScheduledExecutorService timer=Executors.newSingleThreadScheduledExecutor();
 private static final String CHANNEL="refills_payment_presence";private static final int ID=4401;private volatile boolean stopped=false;
 public static void start(Context c){try{c.startForegroundService(new Intent(c,PaymentPresenceService.class));}catch(Exception ignored){}}
 public static void send(Context context,boolean online){
  HttpURLConnection conn=null;
  try{String token=PaymentVault.get(context);if(token.isEmpty())return;
   conn=(HttpURLConnection)new URL("https://kcgjlnymhmxylrjchcvl.supabase.co/functions/v1/rs40-staff/device/heartbeat").openConnection();
   conn.setRequestMethod("POST");conn.setConnectTimeout(5000);conn.setReadTimeout(5000);conn.setRequestProperty("Content-Type","application/json");conn.setRequestProperty("Authorization","Bearer "+token);conn.setDoOutput(true);
   try(var out=conn.getOutputStream()){out.write(new JSONObject().put("online",online).put("protocol",2).toString().getBytes(StandardCharsets.UTF_8));}
   int code=conn.getResponseCode();if(code==401){context.getSharedPreferences("refills_payment",0).edit().putBoolean("sms_enabled",false).apply();}
  }catch(Exception ignored){}finally{if(conn!=null)conn.disconnect();}
 }
 private boolean ready(){if(!getSharedPreferences("refills_payment",0).getBoolean("sms_enabled",false)||checkSelfPermission("android.permission.RECEIVE_SMS")!=PackageManager.PERMISSION_GRANTED)return false;
 ConnectivityManager cm=getSystemService(ConnectivityManager.class);Network n=cm==null?null:cm.getActiveNetwork();NetworkCapabilities cap=n==null?null:cm.getNetworkCapabilities(n);return cap!=null&&cap.hasCapability(NetworkCapabilities.NET_CAPABILITY_VALIDATED);}
 @Override public void onCreate(){super.onCreate();NotificationManager nm=getSystemService(NotificationManager.class);NotificationChannel ch=new NotificationChannel(CHANNEL,"Refills Pay activo",NotificationManager.IMPORTANCE_LOW);ch.setSound(null,null);nm.createNotificationChannel(ch);
 Intent open=new Intent(this,MainActivity.class);PendingIntent pi=PendingIntent.getActivity(this,44,open,PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT);
 Notification note=new Notification.Builder(this,CHANNEL).setSmallIcon(android.R.drawable.stat_notify_sync).setContentTitle("Refills Pay activo").setContentText("Recepción de SMS de pago y conexión del teléfono").setOngoing(true).setContentIntent(pi).build();
 if(Build.VERSION.SDK_INT>=34)startForeground(ID,note,android.content.pm.ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE);else startForeground(ID,note);
 timer.scheduleWithFixedDelay(()->{if(stopped)return;boolean enabled=getSharedPreferences("refills_payment",0).getBoolean("sms_enabled",false);send(this,ready());if(!enabled)stopSelf();},0,30,TimeUnit.SECONDS);
 }
 @Override public int onStartCommand(Intent intent,int flags,int startId){if(!getSharedPreferences("refills_payment",0).getBoolean("sms_enabled",false)){stopSelf();return START_NOT_STICKY;}return START_STICKY;}
 @Override public void onDestroy(){stopped=true;timer.shutdownNow();new Thread(()->send(getApplicationContext(),false)).start();stopForeground(STOP_FOREGROUND_REMOVE);super.onDestroy();}
 @Override public IBinder onBind(Intent intent){return null;}
}