const {test}=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const vm=require('node:vm');
const source=fs.readFileSync('assets/refills-main-v96.js','utf8');
function fn(name,next){return source.slice(source.indexOf('function '+name+'('),source.indexOf('function '+next+'('));}
const context=vm.createContext({esc:x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])),itemBy:()=>null,ITEMS:[],I:()=>'',rsReserveActions:()=>'',fmtMoney:String,s:{orders:[]}});
vm.runInContext(fn('clientOrderStatus','recentTopupStatus')+fn('rsReceiptMarkup','rsOpenReceipt')+fn('orderSummaryText','rsReserved')+fn('rsPurchaseProgress','checkoutPaymentInstructions'),context);
const order={ref:'RS-TEST',gameName:'Prueba',offer:'Oferta de prueba',player:'123456',total:100,currency:'SM',date:'29/11/2026',payment:'Saldo móvil',paymentStatus:'unpaid',status:'pending'};
test('unpaid receipt is yellow and never claims payment received',()=>{const html=context.rsReceiptMarkup(order);assert.match(html,/#f6c453/);assert.match(html,/verificando pago/);assert.doesNotMatch(html,/TOTAL PAGADO/);});
test('paid pending order is blue, not completed',()=>{const html=context.rsReceiptMarkup({...order,paymentStatus:'paid'});assert.match(html,/#61b8ff/);assert.match(html,/entrega pendiente/);assert.doesNotMatch(html,/Entregado correctamente/);});
test('completed and paid order is green',()=>assert.match(context.rsReceiptMarkup({...order,status:'completed',paymentStatus:'paid'}),/#43dfa0/));
test('failed order is red',()=>assert.match(context.rsReceiptMarkup({...order,status:'failed'}),/#ff828c/));
test('refund is explicit',()=>assert.match(context.rsReceiptMarkup({...order,status:'refunded',paymentStatus:'refunded'}),/Pedido reembolsado/));
test('receipt escapes product and recipient strings',()=>{const html=context.rsReceiptMarkup({...order,offer:'<img src=x onerror=alert(1)>',player:'<script>'});assert.doesNotMatch(html,/<script>/);assert.match(html,/&lt;img/);});
test('receipt text includes payment state and date',()=>{const text=context.orderSummaryText(order);assert.match(text,/Estado del pago: Sin confirmar/);assert.match(text,/29\/11\/2026/);});
test('four purchase steps remain consistent',()=>{const html=context.rsPurchaseProgress(2);for(const label of ['Juego','Recarga','Pago','Listo'])assert.match(html,new RegExp(label));});
test('download and return controls exist',()=>{const html=context.rsReceiptMarkup(order);assert.match(html,/save-receipt/);assert.match(html,/data-page="inicio"/);});
