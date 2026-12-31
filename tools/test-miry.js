// Runs the real apps-script/Code.gs over an in-memory spreadsheet and checks saving of the measurements:
//   node tools/test-miry.js                 checks
//   node tools/test-miry.js --server 8784   the website with that fake backend at /exec, for trying the page by hand
const fs=require('fs'),path=require('path'),vm=require('vm'),http=require('http'),assert=require('assert'),ROOT=path.join(__dirname,'..');
const OWNER='test-klic-majitele-0000000000',READER='test-klic-banky-000000000000';
let clock=Date.parse('2027-01-02T10:00:00Z');const tick=ms=>{clock+=ms};
class FakeDate extends Date{constructor(...a){a.length?super(...a):super(clock)}static now(){return clock}}
class Sheet{
 constructor(name){this.name=name;this.v=[];this.cols=26;this.rows=1000}
 getLastRow(){let n=this.v.length;while(n&&(this.v[n-1]||[]).every(x=>x===''||x==null))n--;return n}
 getLastColumn(){return Math.max(0,...this.v.map(r=>{let n=r.length;while(n&&(r[n-1]===''||r[n-1]==null))n--;return n}))}
 getMaxColumns(){return this.cols}getMaxRows(){return this.rows}insertRowsAfter(_,n){this.rows+=n}insertColumnsAfter(_,n){this.cols+=n}deleteColumns(a,n){this.cols-=n}deleteRows(a,n){this.v.splice(a-1,n)}setFrozenRows(){}
 getDataRange(){return this.getRange(1,1,Math.max(1,this.getLastRow()),Math.max(1,this.getLastColumn()))}
 appendRow(r){this.v[this.getLastRow()]=[...r]}
 getRange(r,c,h=1,w=1){const s=this,R={getValues:()=>Array.from({length:h},(_,i)=>Array.from({length:w},(_,j)=>{const x=(s.v[r-1+i]||[])[c-1+j];return x===undefined?'':x})),getValue:()=>R.getValues()[0][0],
  setValues(v){assert(v.length===h&&v.every(q=>q.length===w),'range size');v.forEach((q,i)=>q.forEach((x,j)=>{(s.v[r-1+i]=s.v[r-1+i]||[])[c-1+j]=typeof x==='string'?x.replace(/^'/,''):x}));return R},setValue:x=>{(s.v[r-1]=s.v[r-1]||[])[c-1]=x;return R},setFontWeight:()=>R,setNumberFormat:()=>R};return R}
}
function backend(){
 const sheets={},cache={},ss={getSheetByName:n=>sheets[n]||null,insertSheet:n=>sheets[n]=new Sheet(n),getSpreadsheetTimeZone:()=>'Europe/Prague'};
 const ctx={console,Date:FakeDate,JSON,Math,SpreadsheetApp:{getActive:()=>ss},LockService:{getScriptLock:()=>({waitLock(){},tryLock:()=>true,releaseLock(){}})},CacheService:{getScriptCache:()=>({get:k=>cache[k]||null,put:(k,v)=>{cache[k]=v}})},
  Utilities:{formatDate:(d,tz,f)=>f==='yyyy-MM-dd'?d.toISOString().slice(0,10):f==='yyyyMMdd'?d.toISOString().slice(0,10).replace(/-/g,''):d.toISOString()},ContentService:{MimeType:{JSON:1},createTextOutput:t=>({setMimeType:()=>t})},PropertiesService:{getScriptProperties:()=>({getProperty:()=>null})}};
 vm.createContext(ctx);vm.runInContext(fs.readFileSync(path.join(ROOT,'apps-script/Code.gs'),'utf8'),ctx);
 const k=ss.insertSheet('Přístupy');k.v=[['Komu','Klíč','Platí do','Plný přehled','Naposledy otevřeno','Počet otevření'],['Já',OWNER,'',true,'',0],['Banka',READER,'',false,'',0]];
 return {sheets,post:b=>JSON.parse(ctx.doPost({postData:{contents:typeof b==='string'?b:JSON.stringify(b)}}))};
}
const port=process.argv.indexOf('--server');
if(port>0)serve(+process.argv[port+1]||8784);else test().then(()=>console.log('ok'),e=>{console.error(e);process.exit(1)});

function serve(p){
 const B=backend(),TYPE={html:'text/html; charset=utf-8',js:'text/javascript; charset=utf-8',css:'text/css',webp:'image/webp',png:'image/png'};let down=false,real=true;
 http.createServer((q,r)=>{const u=new URL(q.url,'http://x');
  if(u.pathname==='/exec'){let b='';q.on('data',d=>b+=d).on('end',()=>{if(down){r.destroy();return}if(real)clock=Date.now();const o=B.post(b);r.writeHead(200,{'Content-Type':'application/json'});r.end(JSON.stringify(o))});return}
  if(u.pathname==='/test/sheet'){r.writeHead(200,{'Content-Type':'application/json; charset=utf-8'});r.end(JSON.stringify((B.sheets['Míry']||{v:[]}).v));return}
  if(u.pathname==='/test/down'){down=u.searchParams.get('v')==='1';r.end(String(down));return}
  const f=path.join(ROOT,path.normalize(decodeURIComponent(u.pathname)));if(!f.startsWith(ROOT)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.writeHead(404);r.end();return}
  let d=fs.readFileSync(f);const x=f.split('.').pop();if(x==='html')d=d.toString().replace('<head>',"<head><script>window.DUM_TEST=true;window.DUM_API='/exec'</script>");
  r.writeHead(200,{'Content-Type':TYPE[x]||'application/octet-stream','Cache-Control':'no-store'});r.end(d)}).listen(p,'127.0.0.1',()=>console.log('http://localhost:'+p+'/rohy-zdiva.html#k='+OWNER));
}

async function test(){
 const S=require('../rohy-uloziste.js'),plain=()=>({slab:{u1:14900,u2:14920},laid:{},W:8300,L:11900,T:2400,xps:100,over:1,ax:0,as:0,diag:0,pin:[]});
 // merge value by value: both sides' changes survive, a deletion counts, the local value wins a tie
 {const b=plain(),m=plain(),t=plain();m.slab.w1=8512;delete m.slab.u1;t.slab.l1=12240;t.L=12000;m.pin=[1];const r=S.merge(b,m,t);assert.deepStrictEqual(r.slab,{u2:14920,w1:8512,l1:12240});assert.strictEqual(r.L,12000);assert.deepStrictEqual(r.pin,[1]);
  m.slab.u2=1;t.slab.u2=2;assert.strictEqual(S.merge(b,m,t).slab.u2,1)}
 // backend: rights, bad input, versions, history
 {const B=backend(),d=plain(),save=(o={})=>B.post({action:'miry-ulozit',key:OWNER,rev:0,data:d,device:'telefon',...o}),rows=()=>B.sheets['Míry'].v;
  assert.strictEqual(B.post({action:'miry',key:'spatny-klic-0000000000000'}).error,'key');assert.strictEqual(B.post({action:'miry'}).error,'key');
  assert.deepStrictEqual([B.post({action:'miry',key:READER}).rev,B.post({action:'miry',key:OWNER}).data],[0,null]);
  assert.strictEqual(save({key:READER}).error,'owner');assert.strictEqual(save({data:null}).error,'data');assert.strictEqual(save({data:{x:'a'.repeat(5000)}}).error,'data');assert.strictEqual(B.sheets['Míry'],undefined,'nothing written yet');
  assert.strictEqual(save().rev,1);d.slab.w1=8512;tick(60000);assert.strictEqual(save({rev:1}).rev,2);assert.strictEqual(rows().length,2,'same device within 10 minutes rewrites its row');
  const old=save({rev:1});assert.strictEqual(old.error,'rev');assert.strictEqual(old.data.slab.w1,8512);
  assert.strictEqual(save({rev:2,device:'počítač'}).rev,3);assert.strictEqual(rows().length,3,'another device gets its own row');
  d.slab={u1:1};assert.strictEqual(save({rev:3,device:'počítač'}).rev,4);assert.strictEqual(rows().length,4,'losing values keeps the old row');assert(/1–2: 8512/.test(rows()[2][4]));
  tick(700000);save({rev:4,device:'počítač'});assert.strictEqual(rows().length,5,'new row after 10 minutes');assert.deepStrictEqual(B.post({action:'miry',key:READER}).data.slab,{u1:1});
  for(let i=5;i<560;i++){tick(700000);assert(save({rev:i}).ok)}assert.strictEqual(rows().length,501,'history is capped');assert.strictEqual(B.post({action:'miry',key:OWNER}).rev,560);
  assert.strictEqual(B.post({action:'jina'}).error,'action');}
 // two devices through the real sync module, with the signal dropping out
 {const B=backend();let down=false;global.fetch=async(u,o)=>{await new Promise(r=>setTimeout(r,2));if(down)throw new Error('offline');const x=B.post(o.body);return {json:async()=>x}};
  const dev=name=>{const mem={},d={st:plain(),log:[]};d.store={getItem:k=>k in mem?mem[k]:null,setItem:(k,v)=>{mem[k]=v},removeItem:k=>{delete mem[k]}};d.open=()=>{d.c=S.start({api:()=>'/exec',store:d.store,fresh:plain,get:()=>d.st,set:s=>{d.st=s},show:s=>d.log.push(s),device:name})};d.open();return d};
  const nap=ms=>new Promise(r=>setTimeout(r,ms)),A=dev('telefon'),C=dev('počítač');
  assert.strictEqual(A.c.connect('kratky'),false);A.c.connect('https://x/finance.html?od=ja#k='+OWNER);await nap(60);assert.strictEqual(A.c.status,'ok');
  C.c.connect(OWNER);await nap(60);assert.strictEqual(C.c.status,'ok');
  A.st.slab.w1=8512;A.c.changed();await nap(1600);assert.strictEqual(A.c.status,'ok');C.st.slab.l1=12240;C.c.pull();await nap(80);
  assert.deepStrictEqual(C.st.slab,{u1:14900,u2:14920,w1:8512,l1:12240});A.c.pull();await nap(60);assert.deepStrictEqual(A.st.slab,C.st.slab);
  down=true;A.st.slab.w2=8513;A.c.changed();await nap(1600);assert.strictEqual(A.c.status,'offline');C.c.pull();await nap(30);
  down=false;C.st.slab.l2=12242;C.c.pull();await nap(80);A.open();A.c.pull();await nap(80);assert.strictEqual(A.c.status,'ok','page reopened with signal');
  C.c.pull();await nap(60);assert.deepStrictEqual(C.st.slab,{u1:14900,u2:14920,w1:8512,l1:12240,w2:8513,l2:12242});
  const R=dev('banka');R.st.slab.w1=1;R.c.connect(READER);await nap(60);assert.strictEqual(R.c.status,'owner');A.c.pull();await nap(60);assert.strictEqual(A.st.slab.w1,8512);
  A.c.disconnect();assert.strictEqual(A.c.status,'off');C.c.leave();}
 process.exitCode=0;setTimeout(()=>process.exit(),10).unref();
}
