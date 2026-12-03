package com.refillshop.cuba;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Intent;
import com.google.firebase.messaging.FirebaseMessagingService;
import com.google.firebase.messaging.RemoteMessage;
import java.util.Map;

/** Activado únicamente cuando se añade la configuración de Firebase del proyecto. */
public final class RefillsPushService extends FirebaseMessagingService {
    private static final String CHANNEL="refills_important";
    @Override public void onMessageReceived(RemoteMessage message) {
        Map<String,String> data=message.getData();
        String kind=data.get("kind");
        if(kind==null)return;
        String title;
        switch(kind){
            case "completed": title="Recarga completada"; break;
            case "payment": title="Pago confirmado"; break;
            case "support": title="Mensaje de Refills Shop"; break;
            case "security": title="Aviso importante de tu cuenta"; break;
            default: return;
        }
        NotificationManager manager=getSystemService(NotificationManager.class);
        manager.createNotificationChannel(new NotificationChannel(CHANNEL,"Avisos importantes",NotificationManager.IMPORTANCE_HIGH));
        if(android.os.Build.VERSION.SDK_INT>=33&&checkSelfPermission("android.permission.POST_NOTIFICATIONS")!=android.content.pm.PackageManager.PERMISSION_GRANTED)return;
        Intent open=new Intent(this,MainActivity.class);
        open.addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP|Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent intent=PendingIntent.getActivity(this,2,open,PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT);
        Notification note=new Notification.Builder(this,CHANNEL)
            .setSmallIcon(android.R.drawable.stat_notify_chat).setContentTitle(title)
            .setContentText("Abre Refills Shop para ver los detalles.").setContentIntent(intent).setAutoCancel(true).build();
        manager.notify((int)(System.currentTimeMillis()%Integer.MAX_VALUE),note);
    }
}
