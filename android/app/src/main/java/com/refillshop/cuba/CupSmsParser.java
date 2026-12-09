package com.refillshop.cuba;
import java.math.BigDecimal;import java.util.regex.*;
final class CupSmsParser{
 static final String SENDER="PAGOxMOVIL";private static final String WS="[ \\t\\r\\n\\u00a0]+",AMT="(?<amount>[0-9]{1,7}(?:[.,][0-9]{1,2})?)",REF="(?<ref>[A-Z0-9]{6,40})";
 private static final Pattern CARD=Pattern.compile("\\ASe"+WS+"ha"+WS+"realizado"+WS+"una"+WS+"transferencia"+WS+"a"+WS+"la"+WS+"cuenta"+WS+"(?<account>[0-9]{8,24})"+WS+"de"+WS+AMT+WS+"CUP\\."+WS+"Nro\\."+WS+"Transacci[oó]n"+WS+REF+"\\."+WS+"Fecha:"+WS+"[0-9]{2}/[0-9]{2}/[0-9]{4}\\.?\\z");
 private static final Pattern WALLET=Pattern.compile("\\AMonedero"+WS+"MiTransfer:"+WS+"Su"+WS+"monedero"+WS+"CUP"+WS+"ha"+WS+"sido"+WS+"recargado"+WS+"con:"+WS+AMT+WS+"CUP\\."+WS+"Id"+WS+"Transacci[oó]n:"+WS+REF+"\\.?\\z");
 static final class Event{final String method,amount,reference,receiverAccount;Event(String m,String a,String r,String x){method=m;amount=a;reference=r;receiverAccount=x;}}
 static Event parse(String sender,String body){if(!SENDER.equals(sender)||body==null||body.length()>600)return null;Matcher m=CARD.matcher(body);String method="card";if(!m.matches()){m=WALLET.matcher(body);method="wallet";if(!m.matches())return null;}BigDecimal a=new BigDecimal(m.group("amount").replace(',','.'));if(a.signum()<=0||a.compareTo(new BigDecimal("1000000"))>0)return null;return new Event(method,a.stripTrailingZeros().toPlainString(),m.group("ref"),"card".equals(method)?m.group("account"):null);}
}
