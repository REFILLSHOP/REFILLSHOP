(()=>{'use strict';
const BASE='https://kcgjlnymhmxylrjchcvl.supabase.co/functions/v1/rs40-staff',KEY='sb_publishable_sGK_1a5Tp8gY83KI8wiSZg_LP5uxGdc';
const storageGet=k=>{try{return localStorage.getItem(k)}catch{return null}};const storageSet=(k,v)=>{try{localStorage.setItem(k,v)}catch{}};
let config=null,timer=null,busy=false,state={pending:{},unread:{},events:[],maxId:0},lastId=null;
const badge=(name)=>Math.max(Number(state.pending?.[name]||0),Number(state.unread?.[name]||0));
async function call(path,body){const token=await config.token();if(!token)throw Error('Sin sesión');const r=await fetch(BASE+path,{method:body?'POST':'GET',headers:{apikey:KEY,authorization:'Bearer '+token,'content-type':'application/json'},body:body?JSON.stringify(body):undefined,cache:'no-store'});if(!r.ok)throw Error('No se pudieron cargar avisos');return r.json()}
function paint(){document.querySelectorAll('[data-work-badge]').forEach(el=>{const names=el.dataset.workBadge.split(','),n=names.reduce((sum,k)=>sum+badge(k),0);el.hidden=n===0;el.textContent=n>99?'99+':String(n);el.setAttribute('aria-label',n+' pendientes')})}
async function poll(){if(!config||busy)return;busy=true;try{const data=await call('/staff/alerts'+(config.scope==='worker'?'?scope=worker':''));if(!config)return;state=data;paint();config.onChange?.(data);
 const max=Number(data.maxId||0),key='rs_work_notice_'+config.userId,seen=Number(storageGet(key)||0);
 if(max>seen&&max>0){const latest=data.events?.[0];if(lastId!==null&&latest){config.onNotify?.(latest.title);if(window.RefillsAndroid?.workEvent)window.RefillsAndroid.workEvent(String(max),latest.title);else if(window.Notification?.permission==='granted'&&storageGet('rs_work_notifications_'+config.userId)==='1')new Notification('Refills Shop',{body:latest.title,tag:'rs-work-'+max});}
 storageSet(key,String(max));}lastId=max;
 }catch{}finally{busy=false}}
async function mark(category){if(!config||!state.maxId||!Number(state.unread?.[category]||0))return;try{await call('/staff/alerts/read',{category,maxId:state.maxId});if(state.unread)state.unread[category]=0;paint()}catch{}}
async function enable(){if(!config)return false;
 if(window.RefillsAndroid?.enableWorkNotifications){window.RefillsAndroid.enableWorkNotifications();storageSet('rs_work_notifications_'+config.userId,'1');return true}
 if(!window.Notification)return false;const p=await Notification.requestPermission();if(p==='granted'){storageSet('rs_work_notifications_'+config.userId,'1');return true}return false}
window.RSWorkAlerts={start(opts){if(config?.userId===opts.userId){config=opts;paint();return}clearInterval(timer);config=opts;lastId=null;void poll();timer=setInterval(()=>{if(document.visibilityState==='visible')void poll()},20000)},stop(){clearInterval(timer);config=null;lastId=null;state={pending:{},unread:{},events:[],maxId:0}},poll,mark,paint,enable,get:()=>state,badge};
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')void poll()});
window.dispatchEvent(new Event('rs-work-alerts-ready'));
})();