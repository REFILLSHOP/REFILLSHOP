/* Anonymous, approximate page views and a three-minute active-session window. */
(()=>{
 const ENDPOINT='https://kcgjlnymhmxylrjchcvl.supabase.co/functions/v1/rs29-traffic/visit';
 const KEY='sb_publishable_sGK_1a5Tp8gY83KI8wiSZg_LP5uxGdc';
 const pages=new Set(['inicio','recargas','detalle','gift','revendedores']);
 let id,lastPage='inicio',lastSent=0;
 try{id=sessionStorage.getItem('rs-visit-session');if(!id){id=crypto.randomUUID();sessionStorage.setItem('rs-visit-session',id)}}catch{return}
 function track(page){
  if(page==='login')page='inicio';
  if(!pages.has(page)||navigator.doNotTrack==='1')return;
  lastPage=page;
  if(document.visibilityState==='hidden'||Date.now()-lastSent<45000)return;
  lastSent=Date.now();
  fetch(ENDPOINT,{method:'POST',headers:{apikey:KEY,'content-type':'application/json'},body:JSON.stringify({sessionId:id,page}),keepalive:true}).catch(()=>{});
 }
 window.rsTrackVisit=track;
 window.rsTrackStep=step=>{
  if(!['offer','account','payment','order'].includes(step)||navigator.doNotTrack==='1')return;
  fetch(ENDPOINT.replace('/visit','/step'),{method:'POST',headers:{apikey:KEY,'content-type':'application/json'},body:JSON.stringify({sessionId:id,step}),keepalive:true}).catch(()=>{});
 };
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>track(document.body.dataset.rsPage||'inicio'),{once:true});
 else track(document.body.dataset.rsPage||'inicio');
 window.setInterval(()=>track(lastPage),60000);
 document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')track(lastPage)});
})();
