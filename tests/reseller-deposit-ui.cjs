const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const source=fs.readFileSync('revendedores/portal.js','utf8');
const start=source.indexOf('function depositRate('),end=source.indexOf('function ordersRows(',start);
const S={instructions:{USDT:{address:'0xABC'},SM:{destination:'50234567'},CARD:{destination:'1234567890123456',confirmPhone:'51234567'},MITRANSFER:{destination:'50112233'}},rates:{buySmPerUsdt:300,cupPerSm:2},wallet:{USDT:9},membership:{planTier:'free',activationRequired:false},deposits:[],depositStage:'methods',depositMethod:'USDT',depositCurrency:'USDT'};
const c=vm.createContext({S,num:x=>Number(x)||0,usdt:x=>Number(x).toFixed(2),integer:x=>String(x),esc:x=>String(x??''),timestamp:String,status:String});
vm.runInContext(source.slice(start,end),c);
test('each wallet method displays the effective price of one USDT',()=>{
 const methods=c.wallet();
 for(const method of ['USDT','SM','CARD','MITRANSFER'])assert.match(methods,new RegExp('data-deposit-method="'+method+'"'));
 assert.match(methods,/1 USDT = 1 USDT/);
 assert.match(methods,/1 USDT = 309 SM/);
 assert.match(methods,/1 USDT = 618 CUP/);
 S.rates.buySmPerUsdt=329.2/1.03;
 assert.equal(c.depositRateText('SM'),'1 USDT ≈ 329 SM');
 S.rates.buySmPerUsdt=300;
});
test('card deposit presents card and confirmation number with adjacent copy buttons',()=>{
 S.depositStage='details';S.depositMethod='CARD';S.depositCurrency='CUP';
 const html=c.wallet();
 assert.match(html,/<small>Número de tarjeta<\/small><code>1234567890123456<\/code><\/span><button[^>]*data-copy="1234567890123456"/);
 assert.match(html,/<small>Número para confirmar la transferencia<\/small><code>51234567<\/code><\/span><button[^>]*data-copy="51234567"/);
 assert.match(html,/name="paymentReference"/);
 assert.doesNotMatch(html,/type="file"|comprobante/i);
});
test('mobile balance asks only for the sending line and USDT for its hash',()=>{
 S.depositMethod='SM';S.depositCurrency='SM';const sm=c.wallet();
 assert.match(sm,/name="senderPhone"/);assert.doesNotMatch(sm,/name="paymentReference"|name="txHash"/);
 S.depositMethod='USDT';S.depositCurrency='USDT';const usdt=c.wallet();
 assert.match(usdt,/name="txHash"/);assert.doesNotMatch(usdt,/name="senderPhone"|type="file"/);
});
test('portal submits supported payment method and reference to the deposit endpoint',()=>{
 assert.match(source,/body:\{currency,amount,paymentMethod,senderPhone,paymentReference\}/);
 assert.match(source,/\/wallet\/crypto\/create/);assert.match(source,/\/wallet\/crypto\/verify/);
 assert.doesNotMatch(source,/readProof|proofData/);
});
