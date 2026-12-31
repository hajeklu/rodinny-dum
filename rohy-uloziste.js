// Keeps the measurements of rohy-zdiva.html in the house spreadsheet (apps-script/Code.gs, actions miry / miry-ulozit).
// The page always works from the browser's own copy; this only carries changes both ways once there is a key and a signal.
// Changes made in two places are merged value by value, a value changed here wins over the same one changed elsewhere.
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory();else root.RohyUloziste=factory()})(this,function(){
'use strict';
const PLAIN=['W','L','T','xps','over','ax','as','diag'];
// state <-> flat map, so that a merge can go value by value
const flat=s=>{const o={};for(const g of ['slab','laid'])for(const k in s[g]||{})o[g+'.'+k]=s[g][k];for(const k of PLAIN)if(s[k]!==undefined)o[k]=s[k];o.pin=(s.pin||[]).slice().sort().join();return o};
const build=o=>{const s={slab:{},laid:{},pin:o.pin?o.pin.split(',').map(Number):[]};for(const k in o){const m=k.match(/^(slab|laid)\.(.+)$/);if(m)s[m[1]][m[2]]=o[k];else if(k!=='pin')s[k]=o[k]}return s};
const equal=(a,b)=>{const x=flat(a),y=flat(b);return Object.keys({...x,...y}).every(k=>x[k]===y[k])};
function merge(base,mine,theirs){   // three-way; a value missing on one side counts as deleted there
 const b=flat(base),m=flat(mine),t=flat(theirs),o={};
 for(const k of Object.keys({...b,...m,...t})){const v=m[k]!==b[k]?m[k]:t[k];if(v!==undefined)o[k]=v}
 return build(o);
}
// get(): current state, set(state): take over a merged one, show(status): 'off' | 'wait' | 'busy' | 'ok' | 'offline' | 'key' | 'owner' | 'setup'
function start({api,store,fresh,get,set,show,device}){
 const K='hajek-rohy-sync',KEY='hajek-rohy-klic',read=k=>{try{return store.getItem(k)||''}catch(e){return ''}},write=(k,v)=>{try{v?store.setItem(k,v):store.removeItem(k)}catch(e){}};
 let key=read(KEY)||read('dum-klic'),sync={rev:0,at:'',base:fresh()},busy=false,again=false,pulled=false,timer=0,retry=0,status='';
 try{const s=JSON.parse(read(K));if(s&&s.base)sync=s}catch(e){}
 const tell=s=>{status=s;show(s,sync.at)},keep=()=>write(K,JSON.stringify(sync)),dirty=()=>!equal(get(),sync.base);
 async function call(body,keepalive){
  const ctl=typeof AbortController==='function'?new AbortController():null,t=ctl&&setTimeout(()=>ctl.abort(),25000);
  try{const r=await fetch(api(),{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify({...body,key}),cache:'no-store',keepalive:!!keepalive,signal:ctl?ctl.signal:undefined});return await r.json()}
  finally{clearTimeout(t)}
 }
 const take=(r,mine)=>{const theirs=r.data?build(flat(r.data)):sync.base,m=merge(sync.base,mine,theirs);sync={rev:r.rev,at:r.at,base:r.data?theirs:sync.base};keep();if(!equal(m,get()))set(m)};
 async function run(pull,keepalive){
  if(!api()||!key){tell('off');return}
  if(busy){again=true;if(pull)pulled=false;return}
  pull=pull||!pulled;                                       // also after a failed first load
  busy=true;clearTimeout(timer);let wait=0;
  try{
   if(dirty()||pull)tell('busy');
   if(pull){const r=await call({action:'miry'});if(!r.ok)throw r.error;pulled=true;if(r.rev!==sync.rev)take(r,get());else sync.at=r.at}
   for(let n=0;n<5&&(dirty()||!sync.rev);n++){
    const sent=JSON.parse(JSON.stringify(build(flat(get())))),r=await call({action:'miry-ulozit',rev:sync.rev,data:sent,device},keepalive);
    if(r.ok){sync={rev:r.rev,at:r.at,base:sent};keep()}
    else if(r.error==='rev')take(r,get());
    else throw r.error;
   }
   retry=0;tell(dirty()?'wait':'ok');if(dirty())wait=500;
  }catch(e){
   if(e==='key'||e==='owner')tell(e);else if(e==='action')tell('setup');
   else{tell('offline');wait=Math.min(120000,5000*2**retry++)}   // no signal, or the sheet is slow: the browser keeps the numbers
  }
  busy=false;if(again){again=false;wait=wait||300}
  if(wait)timer=setTimeout(()=>run(false),wait);
 }
 return {
  changed(){if(!key||!api())return;if(status==='key'||status==='owner'||status==='setup')return;if(dirty())tell('wait');clearTimeout(timer);timer=setTimeout(()=>run(false),1500)},
  pull:()=>run(true),
  leave(){if(key&&api()&&!busy&&dirty())run(false,true)},
  connect(text){const m=/[#&?]k=([^&#\s]+)/.exec(text);let k=(m?m[1]:text).trim();try{k=decodeURIComponent(k)}catch(e){}if(k.length<20)return false;key=k;write(KEY,k);retry=0;run(true);return true},
  disconnect(){key='';write(KEY,'');clearTimeout(timer);tell('off')},
  link:page=>key?page+'?od=ja#k='+encodeURIComponent(key):'',
  get status(){return status}
 };
}
return {start,merge,equal,flat,build};
});
