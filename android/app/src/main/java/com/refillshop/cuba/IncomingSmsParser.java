package com.refillshop.cuba;
import java.util.regex.*;import java.math.BigDecimal;import java.nio.charset.StandardCharsets;import java.security.MessageDigest;import java.util.Locale;
final class IncomingSmsParser {
 static final String DEFAULT_SENDER="ETECSA";private static final String WS="[ \\t\\r\\n\\u00a0]+";private static final String DATE="[0-9]{4}[-\\u2010\\u2011\\u2013][0-9]{2}[-\\u2010\\u2011\\u2013][0-9]{2}";
 private static final Pattern IN=Pattern.compile("\\AUsted"+WS+"ha"+WS+"recibido"+WS+"(?<amount>[0-9]{1,6}(?:[.,][0-9]{1,2})?)"+WS+"CUP"+WS+"del"+WS+"n[uú]mero"+WS+"(?<phone>(?:\\+53)?[56][0-9]{7})\\.[ \\t\\r\\n\\u00a0]*Saldo"+WS+"principal"+WS+"(?<balance>[0-9]{1,9}(?:[.,][0-9]{1,2})?)"+WS+"CUP,"+WS+"l[ií]nea"+WS+"activa"+WS+"hasta"+WS+DATE+","+WS+"vence"+WS+DATE+"\\.?\\z");
 static final class Payment{final String phone,amount;Payment(String p,String a){phone=p;amount=a;}}
 static Payment parse(String sender,String body){if(!DEFAULT_SENDER.equals(sender)||body==null||body.length()>600)return null;Matcher m=IN.matcher(body);if(!m.matches())return null;String phone=m.group("phone").replaceFirst("^\\+53","");BigDecimal a=new BigDecimal(m.group("amount").replace(',','.'));if(a.signum()<=0||a.compareTo(new BigDecimal("100000"))>0)return null;return new Payment(phone,a.stripTrailingZeros().toPlainString());}
 static String fingerprint(String sender,String body,long time)throws Exception{byte[] h=MessageDigest.getInstance("SHA-256").digest((sender+"\\n"+time+"\\n"+body).getBytes(StandardCharsets.UTF_8));StringBuilder b=new StringBuilder();for(byte x:h)b.append(String.format(Locale.ROOT,"%02x",x&255));return b.toString();}
}
