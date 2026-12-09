package com.refillshop.cuba;
import android.content.Context;import androidx.work.*;import org.json.JSONObject;import java.net.*;import java.nio.charset.StandardCharsets;
public final class PaymentHeartbeatWorker extends Worker{
 private static final String URL="https://kcgjlnymhmxylrjchcvl.supabase.co/functions/v1/rs40-staff/device/heartbeat";public PaymentHeartbeatWorker(Context c,WorkerParameters p){super(c,p);}
 @Override public Result doWork(){try{String token=PaymentVault.get(getApplicationContext());if(token.isEmpty())return Result.failure();HttpURLConnection c=(HttpURLConnection)new URL(URL).openConnection();c.setConnectTimeout(7000);c.setReadTimeout(9000);c.setRequestMethod("POST");c.setRequestProperty("Content-Type","application/json");c.setRequestProperty("Authorization","Bearer "+token);c.setDoOutput(true);try(var out=c.getOutputStream()){out.write(new JSONObject().put("online",true).toString().getBytes(StandardCharsets.UTF_8));}int status=c.getResponseCode();c.disconnect();if(status>=200&&status<300)return Result.success();return status>=500?Result.retry():Result.failure();}catch(Exception e){return Result.retry();}}
}
