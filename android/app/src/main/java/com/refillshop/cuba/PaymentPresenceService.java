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
   int code=conn.getResponseCode();if(code==401){context.getSharedPreferences("refills_payment",0).edit().putBoolean("sms_enabled",false).putBoolean("needs_pairing",true).apply();}else if(code>=200&&code<300&&online){context.getSharedPreferences("refills_payment",0).edit().putLong("last_heartbeat_at",System.currentTimeMillis()).apply();}
  }catch(Exception ignored){}finally{if(conn!=null)conn.disconnect();}
 }

 public static synchronized void showWorkAlert(Context c,long id,String title,boolean owner){
  var prefs=c.getSharedPreferences("refills_payment",0);
  if(!prefs.getBoolean("work_alerts_enabled",false)||id<=prefs.getLong("last_work_alert",0))return;
  if(Build.VERSION.SDK_INT>=33&&c.checkSelfPermission("android.permission.POST_NOTIFICATIONS")!=PackageManager.PERMISSION_GRANTED)return;
  NotificationManager nm=c.getSystemService(NotificationManager.class);nm.createNotificationChannel(new NotificationChannel("refills_work","Actividad de Refills Shop",NotificationManager.IMPORTANCE_DEFAULT));
  Intent open=new Intent(c,MainActivity.class).putExtra("work_alert",true).putExtra("work_owner",owner).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP|Intent.FLAG_ACTIVITY_CLEAR_TOP);
  PendingIntent pi=PendingIntent.getActivity(c,45,open,PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT);
  Notification note=new Notification.Builder(c,"refills_work").setSmallIcon(android.R.drawable.stat_notify_more).setContentTitle("Refills Shop").setContentText(title.length()>120?title.substring(0,120):title).setVisibility(Notification.VISIBILITY_PRIVATE).setContentIntent(pi).setAutoCancel(true).setOnlyAlertOnce(true).build();
  nm.notify(4402,note);prefs.edit().putLong("last_work_alert",id).apply();
 }
 private void fetchWorkAlerts(){
  if(!getSharedPreferences("refills_payment",0).getBoolean("work_alerts_enabled",false))return;
  HttpURLConnection conn=null;
  try{String token=PaymentVault.get(this);if(token.isEmpty())return;
   conn=(HttpURLConnection)new URL("https://kcgjlnymhmxylrjchcvl.supabase.co/functions/v1/rs40-staff/device/alerts").openConnection();
   conn.setConnectTimeout(5000);conn.setReadTimeout(5000);conn.setRequestProperty("Authorization","Bearer "+token);
   int response=conn.getResponseCode();if(response==401||response==403){getSharedPreferences("refills_payment",0).edit().putBoolean("work_alerts_enabled",false).apply();return;}if(response!=200)return;byte[] bytes;try(var in=conn.getInputStream();var out=new java.io.ByteArrayOutputStream()){byte[] buffer=new byte[1024];int n;while((n=in.read(buffer))!=-1&&out.size()<32768)out.write(buffer,0,n);bytes=out.toByteArray();}
   JSONObject data=new JSONObject(new String(bytes,StandardCharsets.UTF_8));long id=data.optLong("maxId",0);var events=data.optJSONArray("events");
   if(events!=null&&events.length()>0)showWorkAlert(this,id,events.getJSONObject(0).optString("title","Nueva actividad en tu panel"),data.optBoolean("isOwner",false));
  }catch(Exception ignored){}finally{if(conn!=null)conn.disconnect();}
 }

 private boolean ready(){if(!getSharedPreferences("refills_payment",0).getBoolean("sms_enabled",false)||checkSelfPermission("android.permission.RECEIVE_SMS")!=PackageManager.PERMISSION_GRANTED)return false;
 ConnectivityManager cm=getSystemService(ConnectivityManager.class);Network n=cm==null?null:cm.getActiveNetwork();NetworkCapabilities cap=n==null?null:cm.getNetworkCapabilities(n);return cap!=null&&cap.hasCapability(NetworkCapabilities.NET_CAPABILITY_VALIDATED);}
 @Override public void onCreate(){super.onCreate();NotificationManager nm=getSystemService(NotificationManager.class);NotificationChannel ch=new NotificationChannel(CHANNEL,"Refills Pay activo",NotificationManager.IMPORTANCE_LOW);ch.setSound(null,null);nm.createNotificationChannel(ch);
 Intent open=new Intent(this,MainActivity.class);PendingIntent pi=PendingIntent.getActivity(this,44,open,PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT);
 Notification note=new Notification.Builder(this,CHANNEL).setSmallIcon(android.R.drawable.stat_notify_sync).setContentTitle("Refills Shop activo").setContentText("Recepción de pagos y avisos de trabajo").setOngoing(true).setContentIntent(pi).build();
 if(Build.VERSION.SDK_INT>=34)startForeground(ID,note,android.content.pm.ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE);else startForeground(ID,note);
 timer.scheduleWithFixedDelay(()->{if(stopped)return;boolean enabled=getSharedPreferences("refills_payment",0).getBoolean("sms_enabled",false)||getSharedPreferences("refills_payment",0).getBoolean("work_alerts_enabled",false);send(this,ready());fetchWorkAlerts();if(!enabled)stopSelf();},0,30,TimeUnit.SECONDS);
 }
 @Override public int onStartCommand(Intent intent,int flags,int startId){if(!getSharedPreferences("refills_payment",0).getBoolean("sms_enabled",false)&&!getSharedPreferences("refills_payment",0).getBoolean("work_alerts_enabled",false)){stopSelf();return START_NOT_STICKY;}return START_STICKY;}
 @Override public void onDestroy(){stopped=true;timer.shutdownNow();new Thread(()->send(getApplicationContext(),false)).start();stopForeground(STOP_FOREGROUND_REMOVE);super.onDestroy();}
 @Override public IBinder onBind(Intent intent){return null;}
}