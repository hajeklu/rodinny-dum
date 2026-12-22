// Zatížení 3D · aktivuje se jen pro index.html?zatizeni. Používá kameru, síť domu a picking z index.html.
window.zobrazZatizeni = function () {
'use strict';
const D=window.ZatizeniData, models=window.ZatizeniSteny;
let hmInit;
const original=document.createElement('div');
original.style.display='none';
original.append(...Array.from(document.body.children));
document.body.append(original);
document.querySelector('head style').disabled=true;
document.title='Zatížení 3D · Krásný Les';
document.body.insertAdjacentHTML('beforeend',`<style>
*{box-sizing:border-box}body{margin:0;color:#193743;background:#edf1f2;font:14px/1.48 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;font-variant-numeric:tabular-nums}button,select{background:white;border:1px solid #cdd9dc;border-radius:8px;font:inherit;color:inherit;padding:8px 12px;cursor:pointer}button:hover,select:hover{border-color:#12756e}button.on{color:white;background:#193f49;border-color:#193f49}button:disabled,select:disabled{opacity:.55;cursor:default}#hmHead{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:14px 26px;background:#fff;border-bottom:1px solid #ccd8db;flex-wrap:wrap}#hmHead h1{font-size:23px;margin:0;letter-spacing:-.7px}#hmHead small,label,.tag{font-weight:680;letter-spacing:.11em;color:#246965;font-size:11px;text-transform:uppercase}.row{display:flex;gap:6px;flex-wrap:wrap;align-items:center}#hmApp{display:grid;grid-template-rows:auto minmax(0,1fr);height:100dvh}#hmBody{display:grid;grid-template-columns:minmax(0,1fr) 315px;min-height:0}#hmScene{position:relative;min-width:0;min-height:0;overflow:hidden}#view{display:block;width:100%;height:100%;touch-action:none;cursor:grab}#view:active{cursor:grabbing}#hmSide{background:white;overflow:auto;padding:21px;border-left:1px solid #d6dfe0}#hmSide select{width:100%;display:block;margin:4px 0 11px;font-size:14px;text-transform:none;letter-spacing:normal;color:#193743;font-weight:500}#hmSide h2{font-size:16px;margin:3px 0 9px}#hmSide hr{border:0;border-bottom:1px solid #d6dfe0;margin:18px 0}#hmRead{background:#193e49;color:white;border-radius:11px;margin:18px 0;padding:15px;min-height:120px}#hmRead .tag{color:#abe4da}#hmRead b{font-size:27px;display:block;margin:2px 0 3px}#hmSide small,.hmNote,#hmRead span{font-size:12.5px}#hmInfo,.hmNote{color:#506672}#hmAlert{margin-top:16px;background:#fff5e3;border-left:3px solid #c48032;padding:10px 12px;font-size:12.5px;color:#66451e}#hmLegend{position:absolute;bottom:20px;left:22px;width:min(470px,calc(100% - 115px));background:#fffffff5;border-radius:12px;padding:12px 17px;border:1px solid #d4dfe2;box-shadow:0 3px 12px #163a4410;pointer-events:none}#hmScale{height:11px;border-radius:4px;margin:8px 0 2px}.dist{display:flex;justify-content:space-between;align-items:center;gap:5px;font-size:12px}#hmMenu{position:absolute;top:17px;left:20px;right:15px;pointer-events:none}#hmMenu button{pointer-events:auto;font-size:13px;padding:7px 10px}#hmZoom{position:absolute;bottom:21px;right:20px;display:grid;gap:4px}#hmZoom button{font-size:18px;width:40px;height:40px;padding:0}#hmTip{position:fixed;z-index:10;pointer-events:none;display:none;background:#12313c;color:white;border-radius:8px;padding:8px 12px;font-size:13px}#hmPins{position:absolute;inset:0;pointer-events:none}.pin{position:absolute;transform:translate(-50%,-100%);background:#193743ed;border-radius:6px;padding:4px 8px;color:white;font-size:12px;font-weight:600;white-space:nowrap;box-shadow:0 2px 5px #0002}.pin:after{content:'';position:absolute;top:100%;left:50%;height:19px;border-left:1.6px solid #193743}.pin:before{content:'';position:absolute;top:calc(100% + 15px);left:calc(50% - 4.5px);height:7px;width:7px;border-radius:50%;border:1.5px solid white;background:#193743}#hmSide .item{display:flex;justify-content:space-between;align-items:center;padding:8px 0;border-bottom:1px solid #e1e9e9;font-size:13px}#hmSide input{accent-color:#126860}#hmSide details{margin:13px 0;font-size:13px}summary{cursor:pointer;font-weight:600}a{color:#11635e}#hmSide .row button{flex:1;padding:7px;font-size:13px}
@media(max-width:850px){#hmApp{height:auto;display:block}#hmBody{display:block}#hmHead{padding:10px 12px;gap:7px}#hmHead h1{font-size:20px}#hmHead button{padding:7px 9px;font-size:13px}#hmScene{height:57dvh;min-height:370px}#hmSide{padding:15px;border:0}#hmMenu{top:9px;left:10px;right:8px;gap:4px}#hmMenu button{font-size:12px;padding:5px 7px}#hmLegend{left:10px;bottom:9px;width:calc(100% - 68px);font-size:12px;padding:8px 11px}#hmLegend .hmNote{font-size:11px}#hmZoom{right:10px;bottom:9px}#hmZoom button{height:33px;width:33px}.pin{font-size:10px}#hmSettings{display:grid;grid-template-columns:1fr 1fr;gap:0 10px}#hmSide select{padding:7px 4px;max-width:100%;font-size:13px}#hmSettings label{min-width:0}#hmRead{margin:8px 0;min-height:95px}}
.home{text-decoration:none;border:1px solid #d6dfe0;padding:7px 10px;border-radius:8px}.item button{padding:3px 6px;font-size:12px}#hmList{max-height:250px;overflow:auto}#hmList .item span{max-width:60%}#hmList .item b{white-space:nowrap}#hmFilter{display:grid;grid-template-columns:1fr}#hmFilter label{min-width:0}#hmRead{min-height:110px;margin:9px 0}#hmSide{padding:16px}#hmSide select{margin-bottom:8px;padding:7px 10px}#hmSide small{display:block}#hmMenu button[hidden],#hmFilter[hidden]{display:none}
@media(max-width:850px){#hmHead{position:relative}#hmHead .home{position:absolute;top:10px;right:9px;font-size:12px}#hmFilter{grid-template-columns:1fr 1fr;gap:8px}#hmSide select{max-width:100%;font-size:13px;padding:7px 4px}#hmMenu {max-width:calc(100% - 18px)}#hmSide{padding:12px}#hmLegend{bottom:8px}#hmHead h1{font-size:17px}} </style>
<div id="hmApp"><div id="hmHead"><div><small>Krásný Les &nbsp; / &nbsp; Hájek &nbsp; / &nbsp; studie v09</small><h1>Zatížení domu ve 3D</h1></div><div class="row" id="hmTabs"><button>Stěny</button><button>Strop</button><button>Stojky krovu</button><button>Pata stěn</button></div><a class="home" href="./index.html">← Zpět na dům</a></div>
<div id="hmBody"><div id="hmScene"><div id="hmPins"></div><div id="hmMenu" class="row"><button id="hmReset">Celý dům</button><button id="hmK">Příjezd</button><button id="hmT">Terasa</button><button id="hmPlan">Shora</button><button id="hmRoof">Střecha</button><button id="hmInner">Vnitřní 1NP</button><button id="hmLoft">Vnitřní 2NP</button></div><div id="hmLegend"><b id="hmTitle"></b><div id="hmScale"></div><div class="dist" id="hmTick"></div><div id="hmKey" class="hmNote"></div></div><div id="hmZoom"><button id="hmPlus" aria-label="Přiblížit">+</button><button id="hmMinus" aria-label="Oddálit">−</button><button id="hmSpin" aria-label="Otáčení">↻</button></div></div>
<div id="hmSide"><div id="hmFilter"><label>Zobrazené stěny<select id="hmGroup"><option value="all">Celý dům</option><option value="lower">Přízemí bez stropu</option><option value="upper">Podkroví se štíty</option><option value="in1">Vnitřní stěny 1NP</option><option value="in2">Příčky podkroví</option><option value="outer">Obvod a průjezd</option></select></label>
<label>Detail stěny<select id="hmWall"><option value="">Všechny ve výběru</option></select></label></div><div id="hmSettings"><label>Sníh na zemi<select id="hmSnow"><option value="1">1,0 kN/m²</option><option value="2">2,0 kN/m²</option></select></label><label>Zatížení<select id="hmLoad"><option value="-1">Návrhová obálka</option><option value="4">Jen stálé G</option><option value="0">6.10a</option><option value="1">6.10b · užitné</option><option value="2">6.10b · sníh</option><option value="3">6.10b · vítr</option></select></label><label>Pozednice<select id="hmFix"><option value="-1">Obě varianty</option><option value="0">Držené</option><option value="1">Volné</option></select></label><label>Překlady O2 a O3<select id="hmArch"><option value="A">A · se zdivem</option><option value="B">B · samotné IPE</option></select></label></div>
<div id="hmRead"></div><h2 id="hmHeading"></h2><div id="hmList"></div><p id="hmInfo" class="hmNote"></p><div id="hmAlert"></div><hr><div class="hmNote">Tažením otáčej, kolečkem nebo dvěma prsty přibližuj. Shift a tažení posouvá dům. Na barevné ploše ukáže kurzor nebo klepnutí hodnotu.</div>
<details><summary>Výpočet a omezení</summary><p>Otočný model hrubé stavby z index.html studie v09. Výchozí D1.3, schodiště A, technická místnost bez zkušební příčky. Stěny jsou samostatné rovinné modely, bez prostorové vazby na rozích. Podélné stěny domu jsou z PyNiteFEA 2.0.2, zbývající z výpočtu čtyřuzlovými prvky Q4. Vykresluje se svislé napětí uprostřed prvku. Kladné hodnoty znamenají tlak. Materiál zdiva je lineárně pružný, neuvažuje trhliny. Barevná stupnice je omezena shora, odečet uvádí i vyšší hodnoty.</p><p>V modelu A nad překlady O2 a O3 spolupůsobí zdivo. Ve variantě B jde zatížení nad otvorem přímo do oceli. HS má vždy variantu B. Výpočet věnce končí ve 2,915 m, jeho geometrie v modelu ve 2,900 m. V tomto pásu je výška barev přepočtena. Pata stěny vyjadřuje reakci do podpory po úsecích dlouhých nejvýše půl metru.</p><p>Obálka vybírá pro každé místo největší hodnotu ze zvolených kombinací. Sníh na zemi je zadaný ve dvou scénářích, součinitel střechy je 0,8. Krov s taškami, C24, kleštiny jako rozpěry. Pro stojky se reakce vaznice rozděluje podle ramen a ke každé stojce se přičítá polovina tíhy rámu 2,6 kN se součinitelem pro stálé zatížení.</p><p>Studie z 16. 12. 2026. Šedá místa nemají v aktivní vrstvě vypočtené hodnoty. Projektové předpoklady musí ověřit statik. Barvy nevyjadřují únosnost. Výpočet neověřuje tahovou únosnost, ztužení, základy ani vítr kolmo na zdi. U rohu FIX a HS jsou reakce ve dvou oddělených řezech. Nesčítej maxima stěn.</p><h3>Co nese která stěna</h3>
<p>Podélné stěny vycházejí z <a href="./zdeni.html#prepocet-zdi">přepočtu zdí</a>. Doplňkové řezy mají síť po nejvýše 105 mm, pružný materiál a pevně podepřenou patu. Šikmé hrany jsou ve výpočtu po stupních, v zobrazení krajní prvky dosahují až ke sklonu střechy. Svislá souřadnice se měří od desky 1NP. Souřadnice s roste od předního štítu a x od příjezdu k terase. Špičky napětí závisí na velikosti prvků a uložení.</p>
<p>Štíty A a F nesou reakce vaznice v pásu širokém 300 mm. Překlad FIX zastupuje prvek se stejnou ohybovou tuhostí. Překlady NS mají v modelu tuhost zdiva. U stěn D a E je započtené pole nad průjezdem a rozdělení sil stojek R3 podle vzdálenosti od podpor. E a F přebírají také pole C včetně plného betonu IP. Boky technické místnosti nesou i konec nosníku průjezdu.</p>
<p>Nadezdívky jsou posouzené samostatně na reakci pozednice a tíhu 4,5 kN/m. Na svislé stěny níže je v modelu přeneseno stejné zatížení. Příčky mají pouze vlastní tíhu s omítkou, bez přenosu stropu. Do stropu jsou příčky zahrnuty plošně. Stěny P7 a P9 mají v modelu navíc odhad reakcí z panelů 05–07 přes VM2 a VM1 podle ramen sil u varianty A. Chybí tíha výměn, reakce samotného schodiště na P9 a spolupůsobení panelů. Rozměry P7 a P9 jsou 250 a 200 mm podle P-01.</p>
<p>Zdroj geometrie je <a href="./pudorys-1np.html">P-01</a>, <a href="./pudorys-2np.html">P-02</a> a <a href="./stropni-panely.html">S-01</a>. Součinitele zatížení G, Q, S, W přebírá výpočet ze zdi_statika.py. V režimu G je pouze stálé zatížení bez součinitelů.</p>
</details></div></div></div><div id="hmTip"></div>
`);
document.getElementById('hmScene').prepend(canvas);
const cs=Array.from({length:6},(_,n)=>new Intl.NumberFormat('cs-CZ',{minimumFractionDigits:n,maximumFractionDigits:n}));const $=s=>document.getElementById(s),fmt=(v,n=1)=>cs[n].format(v),m=v=>fmt(v,2),sum=a=>a.reduce((x,y)=>x+y,0),max=(a,f)=>a.reduce((b,x)=>f(x)>f(b)?x:b),min=(a,f)=>max(a,x=>-f(x));
const palette=['#d7f0f3','#81c9cc','#3fa49b','#f2d371','#f18c48','#d84338','#891937'],ink='#193742',grey='#607783',blue='#5553a5';
function color(x){if(x<0)return blue;let t=Math.min(x,1)*5.99999,i=Math.floor(t);return 'rgb('+[1,3,5].map(k=>{let a=j=>parseInt(palette[j].slice(k,k+2),16);return Math.round(a(i)*(1-t+i)+a(i+1)*(t-i))}).join(',')+')'}
let sk,ids,W;
const combos=[[1.35,1.05,.75,.9],[1.1475,1.5,.75,.9],[1.1475,1.05,1.5,.9],[1.1475,1.05,.75,1.5],[1,0,0,0]];
function factors(i){return combos[i>=8?4:i%4]}
function name(i){return ['6.10a','6.10b užitné','6.10b sníh','6.10b vítr','Stálé G'][i>=8?4:i%4]+(free(i)?' · volné':' · držené')}
function free(i){return i>=8?i===9:i>=4}
function peak(f){let id=max(ids,f);return {v:f(id),id}}

let group='all',wall='';
const isWall=()=>mode===0||mode===3,isolated=()=>isWall()&&wall!=='';
const all=['k','t','A','D','E','F','TMK','TMT','NK','NT',...Object.keys(models).filter(k=>k.startsWith('P'))];
const names={k:'C · Příjezd O2 a O3',t:'B · Terasa HS a O1'};
const wallName=k=>names[k]||k+' · '+models[k].label;
const inner=k=>k.startsWith('P'),loft=k=>k.startsWith('PP'),knee=k=>k.startsWith('N');
const groups={
 all,outer:all.filter(k=>!inner(k)),lower:all.filter(k=>!loft(k)&&!knee(k)),
 upper:all.filter(k=>loft(k)||knee(k)||k==='A'||k==='F'),
 in1:all.filter(k=>inner(k)&&!loft(k)),in2:all.filter(loft)
};
// Štíty mají jedinou společnou patu dole. Do reakcí horního patra nepatří.
function available(){return mode===3&&group==='upper'?groups.upper.filter(k=>k!=='A'&&k!=='F'):groups[group]}
function idsShown(){return !isWall()?[]:wall?[wall]:available()}
function adjust(active){
 h('Filter').hidden=!isWall();
 h('Wall').innerHTML='<option value="">Všechny ve výběru</option>'+available().map(k=>'<option value="'+k+'">'+wallName(k)+'</option>').join('');
 h('Wall').value=wall;h('Group').value=group;
 const light=active.length&&active.every(k=>models[k]?.partition||knee(k));
 h('Group').querySelector('[value=upper]').textContent=mode===3?'Podkroví bez štítů':'Podkroví se štíty';
 h('Group').querySelector('[value=all]').textContent=mode===3?'Obě úrovně uložení':'Celý dům';
 ranges[0][1]=(light||group==='in1'&&!wall) ? .12 : 1.2;
 ranges[3][1]=light?60:360;
 h('Arch').disabled=!active.includes('k');
}
function detailView(){
 focus=7;drone=false;panX=panY=0;
 let w=models[wall],axis=w?.axis||'s',a=w?w.x[0]:0,b=w?w.x.at(-1):11.9,low=w?.level||0,high=low+(w?w.z.at(-1):2.9);
 if(mode===3)high=low+.23;
 else if(wall==='A'||wall==='F'){
   if(group==='lower')high=2.90;
   if(group==='upper')low=3.15;
 }
 let far=wall==='t'||wall==='TMT'||wall==='NT'||wall==='F'||wall==='D';
 let p=w?w.offset+w.t/2:wall==='k' ? .15 : 8.15;
 az=axis==='x'?(far?Math.PI:0):(far?-1:1)*Math.PI/2;
 el=mode===3 ? .79 : .025;
 const ratio=canvas.clientWidth/Math.max(1,canvas.clientHeight),h=Math.max(26.8,25/ratio);
 zoom=Math.min(28,.745*h/Math.max((b-a+.2)/ratio,high-low+.4));
 hmTarget=axis==='x'?[8.3-(a+b)/2,(low+high)/2,p]:[8.3-p,(low+high)/2,(a+b)/2];
 draw()
}

let mode=0,source=[],pins=[],isUpper=true,isRoof=true,focus=0,defaultRead=null;
const h=s=>$('hm'+s),btn=(s,f)=>h(s).onclick=f,shades=['Svislé napětí · MPa','Přímé zatížení panelů · kN/m²','Síla na patě stojky · kN','Reakce v patě stěny · kN/m'],units=[' MPa',' kN/m²',' kN',' kN/m'],ranges=[[0,1.2],[6,30],[0,90],[0,240]],title=k=>k==='k'?'Příjezd':'Terasa';
const val=r=>fmt(r.v,mode===0?3:1)+units[mode],tint=v=>{let [a,b]=ranges[mode],t=(v-a)/(b-a);if(t<0&&mode===0)return [.333,.326,.647];return color(Math.max(0,Math.round(t*180)/180)).match(/\d+/g).map(x=>x/255)};
function note(r){if(!r)return;h('Read').innerHTML='<div class="tag">'+r.label+'</div><b>'+val(r)+'</b><span>'+r.text+'<br>'+name(r.id)+'</span>'}
function item(label,text){h('List').insertAdjacentHTML('beforeend','<div class="item"><span>'+label+'</span><b>'+text+'</b></div>')}
function update(){
let load=+h('Load').value,f=+h('Fix').value,arch=h('Arch').value;sk=+h('Snow').value;ids=[];
for(let i=0;i<10;i++)if((f<0||Number(free(i))===f)&&(load<0?i<8:load===4?i>=8:i<8&&i%4===load))ids.push(i);
W={k:D.wall['k'+arch+sk],t:D.wall['tB'+sk]};
h('Snow').disabled=load===4;h('Arch').disabled=mode===1||mode===2;
h('Tip').style.display='none';h('List').innerHTML='';pins=[]; const active=idsShown(); adjust(active);let records=[];
h('Title').textContent=shades[mode];let [a,b]=ranges[mode];
h('Scale').style.background='linear-gradient(to right,'+palette.join(',')+')';
h('Tick').innerHTML=palette.map((p,i)=>'<span>'+fmt(a+i*(b-a)/6,mode===0?(b<1?2:1):0)+(i===6?'+':'')+'</span>').join('');
h('Key').textContent=['Fialová = tah · šedá bez výpočtu · barva neudává únosnost','Průměr na panel · tmavé body jsou stojky','Barevné jsou spodní stojky rámů R1 až R3','Barevný pás znázorňuje sílu na metr'][mode];
h('Heading').textContent=['Nejvyšší tlak ve zdivu','Panely se stojkami','Od příjezdu k terase','Nejvyšší reakce na metr'][mode];
h('Info').textContent=['Barevné plochy jsou na obou podélných stěnách přízemí. Hodnoty v betonu i ve zdivu mají stejnou stupnici. Špička v jediném prvku závisí na síti.','Zatížení jednotlivých panelů zahrnuje vlastní tíhu, skladbu podlahy, příčky a stojky. Chybí roznos přes spáry a síly od výměn a schodiště.','Čísla vyjadřují síly ve dvou stojkách každého rámu. Barva podél stojky označuje sílu v její patě.','Pás je pro přehlednost rozšířený před zdivo. Hodnoty jsou průměry po úsecích do 0,5 m. Tlak v zemině není součástí výpočtu.'][mode];
h('Alert').textContent=mode===0||mode===3?'Pilíř O2–O3 v celé návrhové obálce při sněhu '+fmt(sk)+' kN/m² vychází v modelu '+arch+' na '+fmt(W.k.res[0].u*100,0)+' % využití, ručně na '+(sk===1?82:86)+' %. Rozdíl musí prověřit statik.':'Pracovní studie. Výpočet neověřuje únosnost panelů ani detail uložení stojek.';
parts=source.filter(p=>{
if(p.group==='roof')return isRoof&&isUpper;
if(mode===0||mode===3){
 if(isolated())return false;
 if(mode===3)return (group==='upper'||group==='in2')?p.name.startsWith('Slab_'):p.name==='Shell_slab';
 if(group==='in1'||group==='in2')return p.name==='Shell_slab'&&group==='in1'||p.name.startsWith('Slab_')&&group==='in2';
 if(group==='upper')return p.group==='upper';
 if(group==='outer'&&p.group==='ground'&&p.name!=='Shell_slab')return false;
}
if(p.group==='upper'&&!isUpper)return p.name.startsWith('Slab_')?mode===1||mode===2:mode===2&&['Shell_frame','Shell_ridge'].includes(p.name);
return true
}).map(p=>({...p}));
function set(p,r){p.hm=r;p.fin=99;p.color=tint(r.v);return p}
function mark(label,point){pins.push({label,point})}
if(isWall()){
 const result=[],batches=new Map();
 function quad(verts,r){
   const rgb=tint(r.v),key=r.label+'|'+rgb.join(',');
   let batch=batches.get(key);
   if(!batch){
     batch={name:'Zatizeni',group:'ground',color:rgb,fin:99,vertices:[],faces:[],readings:[]};
     batches.set(key,batch);parts.push(batch);
   }
   const n=batch.vertices.length;
   batch.vertices.push(...verts);
   batch.faces.push([n,n+1,n+2,n+3]);batch.readings.push(r);
 }
 for(const k of active){
   const old=k==='k'||k==='t',w=old?W[k]:models[k];
   const offset=old?(k==='k'?0:8):w.offset,t=old ? .3 : w.t,axis=old?'s':w.axis;
   const level=w.level||0,x=w.S||w.x,y=w.Z||w.z;
   const xyz=(u,z,d)=>axis==='s'?[8.3-d,z,u]:[8.3-u,z,d];
   const id=old?(k==='k'?'C':'B'):k;
   const label=wallName(k),elements=[];
   const worldHeight=z=>{
     if(old||['A','D','E','F','TMK','TMT'].includes(k))
       return z<2.675?z:z<2.915?2.675+(z-2.675)*.225/.24:z-.015;
     return z+level;
   };
   const front=offset-.004,back=offset+t+.004;
   const gable=k==='A'||k==='F';
   const lower=group==='lower'&&gable,upper=group==='upper'&&gable;
   const limit=(v,u)=>w.slope==null?v:Math.min(v,worldHeight(w.slope+Math.min(u,8.3-u)));
   if(mode===0){
     const visible=[];
     const topRow=[];
     if(w.slope!=null)for(const [i,j] of w.cells)topRow[i]=Math.max(j,topRow[i]??-1);
     for(let c of w.cells){
       const [i,j,mat]=c;
       const l=x[i],r=x[i+1],b=worldHeight(y[j]),a=worldHeight(y[j+1]);
       if((lower&&b>2.89999)||(upper&&a<3.15001))continue;
       const pk=peak(n=>old?c[3+n]:w.g?c[3]*factors(n)[0]:c[3+n+10*(sk-1)]);
       const rec={v:pk.v/1000,id:pk.id,mat,label:id+' · '+['zdivo','beton','IPE','překlad'][mat],
        text:axis+' '+m((l+r)/2)+' m · výška '+m((a+b)/2)+' m',s:(l+r)/2,z:(a+b)/2};
       // Horní prvek stupňovité sítě dovést k šikmé hraně, bez změny jeho hodnoty.
       const zTop=u=>topRow[i]===j?limit(worldHeight(y.at(-1)),u):limit(a,u);
       const pts=[[l,limit(b,l)],[r,limit(b,r)],[r,zTop(r)],[l,zTop(l)]];
       quad(pts.map(([u,z])=>xyz(u,z,front)),rec);
       quad(pts.map(([u,z])=>xyz(u,z,back)),rec);
       elements.push(rec);
       if(inner(k)||isolated()||group==='outer'||group==='lower'||w.slope!=null)visible.push([i,j,pts,rec]);
     }
     // Odkryté konce, ostění a horní líc samostatné stěny nebo příčky.
     const present=new Set(visible.map(([i,j])=>i*1000+j));
     for(let [i,j,p,r] of visible)for(let [f,shift] of [[0,-1],[1,1000],[2,1],[3,-1000]]){
       if(!present.has(i*1000+j+shift)){
         // Mírné odsazení barevné vrstvy vůči šikmé hraně původního zdiva.
         const dz=f===2&&w.slope!=null&&j===topRow[i] ? .005 : 0;
         const lift=([u,z])=>[u,z+dz];
         const a=lift(p[f]),b=lift(p[(f+1)%4]);
         quad([xyz(...a,front),xyz(...b,front),xyz(...b,back),xyz(...a,back)],r);
       }
     }
     if(old){
      for(const p of w.spec.ipe)if(isolated()||group==='lower'||group==='outer'){
       box('IPE','ground',[.31,.38,.42],8.3-offset-t,p.z0,p.s0,t,worldHeight(p.z1)-p.z0,p.s1-p.s0)
      }
      if(k==='k'&&arch==='B')for(let p of w.spec.ipe)
       box('Bez sítě','ground',[.76,.79,.79],8.3-offset-t,p.z1,p.s0,t,2.9-p.z1,p.s1-p.s0)
     }
   }else{
     let bars;
     if(old){
       const segs=(()=>{let w=W[k],segs=[],id='base'+k;
 for(let [a,b] of (k==='t'?[[0,.3],[3.47,11.9]]:[[0,11.9]])){
 let n=Math.ceil((b-a)/.5),step=(b-a)/n;
 for(let j=0;j<n;j++){
 let l=a+j*step,h=l+step,calc=i=>sum(w.S.map((s,r)=>{
 if(s<a-1e-6||s>b+1e-6)return 0;
 let from=s<=a+.00001?a:(w.S[r-1]+s)/2,to=s>=b-.00001?b:(s+w.S[r+1])/2;
 return w.r[i][r]*Math.max(0,Math.min(h,to)-Math.max(l,from))/(to-from)
 }));segs.push({l,h,...peak(i=>calc(i)/step),calc})
 }}
 return segs})();
       bars=segs.map(s=>({l:s.l,r:s.h,v:s.v,id:s.id}));
     }else bars=w.bars.map(b=>({l:b[0],r:b[1],...peak(i=>b[2+(sk-1)*10+i])}));
     for(let p of bars){
       let rec={...p,label:id+' · pata',text:axis+' '+m(p.l)+'–'+m(p.r)+' m',s:(p.l+p.r)/2,z:level+.2};
       let d=inner(k) ? .045 : .15;
       if(axis==='s')box('Reakce','ground',C.concrete,8.3-offset-t-d,level-.035,p.l+.002,t+2*d,.23,p.r-p.l-.004);
       else box('Reakce','ground',C.concrete,8.3-p.r+.002,level-.035,offset-d,p.r-p.l-.004,.23,t+2*d);
       set(parts.at(-1),rec);elements.push(rec);
     }
   }
   let masonry=elements.filter(r=>!r.mat);
   if(!elements.length)continue;
   const hot=max(masonry.length?masonry:elements,r=>r.v);
   result.push([k,hot]);records.push(hot);
   if(isolated()||old)mark(val(hot),xyz(hot.s,hot.z,['t','TMT','NT','F','D'].includes(k)?back:front));
 }
 h('Heading').textContent=(mode===0?'Maxima ve zdivu':'Maxima reakcí')+' · '+result.length;
 result.sort((a,b)=>b[1].v-a[1].v);
 h('List').innerHTML=result.map(([k,r])=>'<div class="item"><span><button data-wall="'+k+'">'+wallName(k)+'</button></span><b>'+val(r)+'</b></div>').join('');
 h('Info').textContent=(mode===0?'Otáčej modelem nebo vyber stěnu. Na obou lících je napětí ze stejného rovinného řezu. ':'Průměr po úsecích do 0,50 m v úrovni uložení každé stěny. Reakce horních a dolních stěn nesčítej. ')+(active.some(inner)?'Příčky nesou vlastní tíhu. P7 a P9 navíc přenášejí odhadované reakce výměn bez schodišťového ramene. ':'')+'Šedá místa nemají výsledek ve zvolené vrstvě.';
 if(!active.includes('k'))h('Alert').textContent='Studie D1.3 · schodiště A. Výpočet oddělených stěn nezachycuje spolupůsobení v rozích. Výsledky nejsou posudkem únosnosti.';
}

if(mode===1||mode===2){
let F=D.floor,legs=[],posts=[[3660,4640],[3565,4825],[3660,4640]],q=i=>6.25*factors(i)[0]+1.5*factors(i)[1];
function reaction(j,i){let [g,s,w]=D.roof[sk][free(i)?'strut_free':'strut'][j],[a,b,c,d]=factors(i);return a*g+s*c+w*d}
posts.forEach(([a,b],j)=>[a,b].forEach((x,h)=>{let load=i=>reaction(j+1,i)*(h?(4150-a):(b-4150))/(b-a)+1.3*factors(i)[0];legs.push({x,s:D.geo.cols[j].s,label:'R'+(j+1),load,...peak(load)})}))
let cuts=[F.NOTCH_CH,F.NOTCH_SV],panels=F.PANELS.map(p=>{
 let on=legs.filter(l=>l.s>=p.s0&&l.s<=p.s1&&l.x>=p.x0&&l.x<=p.x1);
 let area=p.a-sum(cuts.map(([a,b,c,d])=>Math.max(0,Math.min(p.x1,b)-Math.max(p.x0,a))*Math.max(0,Math.min(p.s1,d)-Math.max(p.s0,c))/1e6));
 let force=i=>sum(on.map(l=>l.load(i)));
 let r=peak(i=>q(i)+force(i)/area);return {...p,on,area,force,v:r.v,idc:r.id}
});

if(mode===1){
 for(let p of panels){
 let rec={v:p.v,id:p.idc,label:'Panel '+p.id,text:'Plocha '+m(p.area)+' m² · celkem '+fmt(p.area*p.v)+' kN'};
 for(let obj of parts)if(obj.name==='Slab_panel_'+p.id)set(obj,rec);
 records.push(rec);
 if(p.on.length){item('Panel '+p.id+' · '+p.on[0].label,val(rec));mark(p.id+' · '+fmt(p.v),[8.3-(p.x0+p.x1)/2000,3.15,p.f==='A'?(p.s0+p.s1)/2000:13.6])}
 }
 for(let l of legs){box('hmPost','upper',C.concrete,8.3-l.x/1000-.087,3.15,l.s/1000-.087,.174,.085,.174);parts.at(-1).color=[.12,.18,.22]}
}else{
 for(let [i,l] of legs.entries()){
 let rec={v:l.v,id:l.id,label:l.label+' · '+(i%2?'terasa':'příjezd'),text:'s '+fmt(l.s/1000,3)+' m · x '+fmt(l.x/1000,3)+' m'};
 let p=parts.find(p=>p.name==='Shell_frame'&&Math.abs(sum(p.vertices.map(v=>v[0]))/p.vertices.length-(8.3-l.x/1000))<.01&&Math.abs(sum(p.vertices.map(v=>v[2]))/p.vertices.length-l.s/1000)<.01);
 if(p)set(p,rec);records.push(rec);
 if(i%2)item(l.label,fmt(legs[i-1].v)+' / '+fmt(l.v)+' kN');
 if(i%2===0)mark(l.label+' · '+fmt(l.v)+' / '+fmt(legs[i+1].v),[4.15,l.label==='R2'?6:5.5,l.s/1000]);
 }
}
}
defaultRead=max(records,r=>r.v);note(defaultRead);
Array.from(h('Tabs').children).forEach((el,i)=>el.classList.toggle('on',i===mode));
h('K').classList.toggle('on',wall==='k');h('T').classList.toggle('on',wall==='t');h('Roof').classList.toggle('on',isRoof);h('Inner').classList.toggle('on',group==='in1'&&isWall());
h('Loft').classList.toggle('on',group==='in2'&&isWall());
h('Roof').hidden=mode!==0||!['all','outer','upper'].includes(group)||isolated();
if(gl){upload();draw()}
}
function hmCapture(){source=parts.filter(p=>p.name.startsWith('Shell_')||p.name.startsWith('Slab_')||p.group==='roof');parts=[]};
function position(n){
 if(n===7)return detailView();
 focus=n;drone=false;panX=panY=0;let f=canvas.clientWidth/Math.max(1,canvas.clientHeight),aspect=Math.max(13.4,12.5/f)*2;
 let preset=[[1.08,.32,23.5,16], [Math.PI/2,.055,14.4,6],[-Math.PI/2,.055,14.4,6],[-Math.PI/2,1.568,21,11],[-1.28,.88,23,14],[-1.03,.47,23,16],[1.14,.90,23,14]][n];
 [az,el]=preset;zoom=Math.min(aspect*f/preset[2],aspect/preset[3])*.9;hmTarget=n===1||n===2?[4.15,1.55,5.95]:[4.15,n===0?4:n===6?1.5:n===5?3.7:2.4,9.25];draw()
}
hmPins=()=>{
 let vis=[];for(let p of pins){let [x,y]=toScreen(p.point),s=p.point[0];
 if(isWall()&&!isolated()&&((s>4)!==(Math.sin(az)>0)||Math.abs(Math.sin(az))<.3||el>1.3))continue;
 if(x<34||x>width-34||y<85||y>height-76||vis.some(v=>Math.abs(v[0]-x)<(mode===2?125:67)&&Math.abs(v[1]-y)<37))continue;
 vis.push([x,y,p.label])}
 h('Pins').innerHTML=vis.map(([x,y,t])=>'<span class="pin" style="left:'+x+'px;top:'+(y-19)+'px">'+t+'</span>').join('')
};
let pending,down;
function inspect(e){
 if(!lastM||pointers.size)return;
 let hit=castRay(...screenRay(e.clientX,e.clientY)),r=hit?.p.hm||hit?.p.readings?.[hit.face[0]/4],tip=h('Tip');
 if(!r){tip.style.display='none';return}note(r);tip.style.display='block';tip.textContent=r.label+' · '+val(r);
 tip.style.left=Math.max(3,Math.min(innerWidth-tip.offsetWidth-6,e.clientX+13))+'px';tip.style.top=Math.max(8,e.clientY-52)+'px'
}
function view(g,id='',preset){
 group=g;wall=id;
 if(!isWall())mode=0;
 isUpper=g==='upper'||g==='all'||g==='outer'||g==='in2';
 isRoof=false;
 position(wall?7:preset??(g==='lower'||g==='in1'||g==='in2'?4:g==='upper'?5:0));
 update()
}
function select(i){
 mode=i;wall='';group=i===3?'lower':'all';isUpper=i===0;isRoof=false;
 position([0,4,5,6][mode]);update()
}
hmInit=()=>{
 if(!gl){h('Read').textContent='Pro zobrazení modelu je potřeba WebGL. Otevři stránku v prohlížeči s podporou WebGL.';return}
 $('shell').checked=true;$('upper').checked=$('roof').checked=true;
 for(let id of ['site','spin','slab','xray','fence','labels','cornerWin','fixNarrow'])$(id).checked=false;
 techSplit=false;atticLayout='d13';slabStair='A';bathLayout='opt';hsOffset=.32;fixOffset=.52;
 build();hmCapture();select(0);
 Array.from(h('Tabs').children).forEach((el,i)=>el.onclick=()=>select(i));
 h('Settings').querySelectorAll('select').forEach(el=>el.onchange=update);
 h('Group').onchange=()=>view(h('Group').value);
 h('Wall').onchange=()=>view(group,h('Wall').value);
 h('List').onclick=e=>{let b=e.target.closest('button[data-wall]');if(b)view(group,b.dataset.wall)};
 btn('K',()=>view('all','k'));btn('T',()=>view('all','t'));
 btn('Inner',()=>view('in1'));btn('Loft',()=>view('in2'));
 btn('Reset',()=>{select(0);$('spin').checked=false;h('Spin').classList.remove('on')});
 btn('Plan',()=>{if(isWall())view(group==='all'||group==='outer'?'lower':group,'',3);else position(3)});
 btn('Roof',()=>{isRoof=!isRoof;update()});
 btn('Plus',()=>{zoom=Math.min(40,zoom*1.22);draw()});btn('Minus',()=>{zoom=Math.max(.4,zoom/1.22);draw()});
 btn('Spin',()=>{h('Spin').classList.toggle('on',$('spin').checked=!$('spin').checked)});
 canvas.addEventListener('pointermove',e=>{h('Tip').style.display='none';if(!pointers.size&&!pending&&e.pointerType!=='touch')pending=requestAnimationFrame(()=>{pending=0;inspect(e)})});
 canvas.addEventListener('pointerdown',e=>{down=[e.clientX,e.clientY];h('Tip').style.display='none'});
 canvas.addEventListener('pointerup',e=>{if(down&&Math.hypot(e.clientX-down[0],e.clientY-down[1])<5)inspect(e)});
 canvas.addEventListener('pointerleave',()=>h('Tip').style.display='none');
 canvas.addEventListener('wheel',()=>h('Tip').style.display='none',{passive:true});
 window.addEventListener('resize',()=>position(focus));
};
hmInit();
};
