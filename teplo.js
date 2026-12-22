// Krásný Les v09 · P-01, P-02 D1.3. Rozměry v metrech, výkony ve wattech.
// Výpočet a zobrazení používají stejné mnohoúhelníky. x roste od příjezdu k terase.
(function(){
'use strict';
const defaults={inside:20,out:-15,tech:15,soil:5,eps:200,lambda:.032,
  window:.90,door:1.20,sky:1.10,roof:.119,floor:.231,pass:.101,
  bridge:.020,flow:265,eta:85,leak:0,recovery:true};
const titles={wall:'Obvodové stěny',window:'Okna, FIX a HS',sky:'Střešní okna',door:'Venkovní dveře',
  roof:'Šikminy a strop',floor:'Podlahy na zemině',pass:'Podlaha nad průjezdem',
  bridge:'Tepelné vazby',air:'Větrání',leak:'Netěsnosti'};
const sum=(list,fn)=>list.reduce((s,r,i)=>s+fn(r,i),0);
const rt=Math.SQRT2,W=8.3,L=18.5,H=3.15,K=4.118,T=5.90,A=T-K;
function envelope(){
  const rows=[];
  const sides={
    front:(x,y,d)=>[W-x,y,-d], rear:(x,y,d)=>[W-x,y,L+d],
    entry:(x,y,d)=>[W-x,y,11.9+d], store:(x,y,d)=>[W-x,y,16.1-d],
    east:(s,y,d)=>[W+d,y,s], west:(s,y,d)=>[-d,y,s],
    rk:(s,t,d)=>[W-(t-d)/rt,K+(t+d)/rt,s],
    rt:(s,t,d)=>[(t-d)/rt,K+(t+d)/rt,s],
    ground:(s,x,d)=>[W-x,-d,s],pass:(s,x,d)=>[W-x,H-d,s],
    top:(s,x,d)=>[W-x,T+d,s]
  };
  function add(id,label,type,side,level,zone,polys){
    const area=sum(polys,p=>Math.abs(sum(p,([x,y],i)=>{
      const [a,b]=p[(i+1)%p.length];return x*b-y*a;
    }))/2);
    if(!(area>0)||rows.some(r=>r.id===id))throw Error('Chyba plochy '+id);
    rows.push({id,label,type,side,level,zone,polys,area,at:sides[side]});
  }
  const rect=(a,b,c,d)=>[[a,c],[b,c],[b,d],[a,d]];
  // Přesná plocha zbývající po odečtení otvorů. Pásy po obou stranách
  // horních štítů mají sklon 45°, mezi nimi je rovný podhled.
  function plane(id,label,side,level,a,b,c,d,open=[],zone='inside',type='wall',gable=false){
    const xs=[...new Set([a,b,...open.flatMap(o=>[o[2],o[2]+o[4]]),...(gable?[A,W-A]:[])])].sort((a,b)=>a-b);
    const top=x=>gable?Math.min(K+x,K+W-x,T):d;
    const polys=[];
    for(let i=1;i<xs.length;i++){
      const l=xs[i-1],r=xs[i];let y=c;
      for(const [,name,start,bottom,width,height] of open.filter(o=>o[2]<r&&o[2]+o[4]>l).sort((a,b)=>a[3]-b[3])){
        if(bottom<y||bottom+height>Math.min(top(l),top(r))+.00001)throw Error(name);
        if(bottom>y)polys.push(rect(l,r,y,bottom));
        y=bottom+height;
      }
      if(top(l)>y||top(r)>y)polys.push([[l,y],[r,y],[r,top(r)],[l,top(l)]]);
    }
    add(id,label,type,side,level,zone,polys);
    for(const [key,name,x,y,w,h,t='window'] of open)add(key,name,t,side,level,zone,[rect(x,x+w,y,y+h)]);
  }
  const small=(n,label,x)=>['O'+n,label,x,1.74,1,.7];
  plane('A','Přední štít · 1NP','front',1,0,W,0,H,[['FIX','Obývací pokoj',5.715,.24,2,2.4]]);
  plane('B','Fasáda k terase','west',1,0,11.9,0,H,[['HS','Posuvné dveře na terasu',.385,.24,3,2.4],small(1,'Koupelna',8)]);
  plane('C','Fasáda k příjezdu','east',1,0,11.9,0,H,[['O2','Obývací pokoj',1.485,1.14,2.83,.547],['O3','Kuchyň',6.285,1.14,2.83,.547]]);
  plane('D','Vstup z průjezdu','entry',1,0,W,0,H,[small(4,'Komora',1.15),['D1','Hlavní vstup',3.35,.24,1.8,2.2,'door'],small(5,'WC',6.15)]);
  plane('E','Technická · průjezd','store',1,0,W,0,H,[['D2','Vstup do technické',5.95,.24,1,2.2,'door']],'tech');
  plane('F','Technická · zadní štít','rear',1,0,W,0,H,[1.15,3.65,6.15].map((x,i)=>small(i+6,'Technická místnost',x)),'tech');
  for(const [code,side,name] of [['K','east','příjezd'],['T','west','terasa']]){
    plane('TM'+code,'Technická · '+name,side,1,16.1,L,0,H,[],'tech');
    plane('N'+code,'Nadezdívka · '+name,side,2,0,L,H,K);
  }
  for(const [id,side,n,name,room] of [['A2','front',9,'Přední štít','Ložnice'],['F2','rear',11,'Zadní štít','Zadní pokoj']]){
    plane(id,name+' · 2NP',side,2,0,W,H,T,[2.4,4.9].map((x,i)=>['O'+(n+i),room,x,3.3,1,2.2]),'inside','wall',true);
  }
  const slopes=[['S','rk','příjezd',[4.96,7.58,10.23],['Koupelna','Pokoj · stůl','Pokoj']],
                ['J','rt','terasa',[4.84,7.55,10.35,12.20],['Schodiště','Prádelna','WC','Koupelna']]];
  for(const [s,side,where,x,names] of slopes){
    plane('Š'+s,'Šikmina · '+where,side,2,0,L,0,A*rt,x.map((v,i)=>[s+(i+1),names[i],v,.5*rt,.66,1.4,'sky']),'inside','roof');
  }
  add('ST','Strop pod studenou půdou','roof','top',2,'inside',[rect(0,L,A,W-A)]);
  add('P1','Deska pod domem','floor','ground',1,'inside',[rect(0,11.9,0,W)]);
  add('P2','Deska pod technickou','floor','ground',1,'tech',[rect(16.1,L,0,W)]);
  add('P3','Nad otevřeným průjezdem','pass','pass',2,'inside',[rect(11.9,16.1,0,W)]);
  return rows;
}
const surfaces=envelope();
function calculate(p){
  const uWall=1/(.13+.30/.135+p.eps/1000/p.lambda+.04);
  const items=surfaces.map(r=>{
    const temp=p[r.zone],outside=r.type==='floor'?p.soil:p.out;
    const u=r.type==='wall'?uWall:p[r.type],dt=temp-outside,flux=u*dt;
    return {...r,temp,outside,dt,u,flux,w:flux*r.area};
  });
  const loss=Object.fromEntries(Object.keys(titles).map(t=>[t,sum(items.filter(r=>r.type===t),r=>r.w)]));
  loss.bridge=p.bridge*sum(items,r=>r.area*r.dt);
  const raw=.34*p.flow*(p.inside-p.out);
  loss.air=raw*(1-(p.recovery?p.eta/100:0));
  loss.leak=.34*p.leak*(p.inside-p.out);
  const total=sum(Object.values(loss),x=>x);
  return {items,loss,total,raw,uWall,area:sum(items,r=>r.area),fabric:sum(items,r=>r.w)};
}
window.TepelnyModel={defaults,calculate};
window.zobrazTeplo=function(){
 const old=document.createElement('div');
 old.hidden=true;old.append(...Array.from(document.body.children));document.body.append(old);
 document.querySelector('head style').disabled=true;
 document.title='Úniky tepla ve 3D · Dům Hájek';
 document.body.insertAdjacentHTML('beforeend',`<style>
*{box-sizing:border-box}body{margin:0;color:#163448;background:#edf2f4;font:14px/1.43 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;font-variant-numeric:tabular-nums}button,input,select{font:inherit;color:inherit}button,select,.back{border:1px solid #cfdbdf;background:#fff;border-radius:8px;cursor:pointer;padding:8px 11px}button:hover,select:hover,.back:hover{border-color:#168284;background:#eff9f9}button.on{color:white;background:#173c50;border-color:#173c50}button:focus-visible,select:focus-visible,input:focus-visible{outline:3px solid #e19a45}a{color:#006d71}.back{text-decoration:none}h1,h2,p{margin:0}h1{font-size:23px;letter-spacing:-.7px}h2{font-size:15px;letter-spacing:-.2px;margin:15px 0 7px}.tag,summary{font-size:11px;text-transform:uppercase;letter-spacing:.13em;font-weight:700;color:#0c7476}.small{font-size:12px;color:#516c7a}#thApp{display:grid;height:100dvh;grid-template-rows:auto minmax(0,1fr)}
#thHead,.row,.pair{display:flex;align-items:center;gap:7px;flex-wrap:wrap}#thHead,.pair{justify-content:space-between}#thHead{padding:14px 22px;background:white;border-bottom:1px solid #d5dfe2;gap:13px}#thBody{display:grid;grid-template-columns:minmax(0,1fr) 354px}#thScene{position:relative;overflow:hidden;background:#eaf0f3}#view{display:block;width:100%;height:100%;position:absolute;inset:0;cursor:grab;touch-action:none}#view:active{cursor:grabbing}
#thAngles,#thZoom,#thLegend,#thBadgeControls{position:absolute;z-index:1}#thAngles{top:16px;left:17px}#thAngles button,#thBadgeControls{font-size:13px}#thZoom{right:16px;bottom:18px;display:grid;gap:5px}#thZoom button{width:38px;height:38px;padding:0;font-size:19px}#thBadgeControls{top:17px;right:17px;padding:6px 9px;border-radius:8px;background:#ffffffec;display:flex;gap:10px}input{accent-color:#14777b}label{cursor:pointer;display:flex;align-items:center;gap:5px}input[type=checkbox]{width:15px;height:15px;margin:0}
#thLegend{left:18px;bottom:18px;max-width:calc(100% - 85px);width:431px;border:1px solid #d6e0e3;padding:11px 15px;border-radius:12px;background:#fffffff7;box-shadow:0 6px 20px #2b46520b}#thRamp{height:11px;border-radius:7px;margin:8px 0 3px}#thLegend select{font-size:13px;padding:5px 7px;font-weight:600;max-width:100%}#thLegend .small{margin-top:3px}#thLegend .pair{font-size:12px}
#thBadges{position:absolute;inset:0;pointer-events:none}.pin,#thTip{position:absolute;background:#112f40ed;color:white;box-shadow:0 3px 8px #18394a24;padding:4px 8px;font-size:12px;font-weight:650;white-space:nowrap;pointer-events:none;border-radius:6px;transform:translate(-50%,calc(-100% - 12px))}.pin:after{content:'';position:absolute;top:calc(100% + 8px);left:calc(50% - 4px);width:6px;height:6px;border-radius:50%;background:#102e41;border:1px solid white}#thTip{position:fixed;z-index:3;transform:none;padding:7px 10px}
#thSide{overflow:auto;background:white;border-left:1px solid #d6dfe3;padding:17px 18px 24px}#thTotalBox{background:#153a4d;border-radius:12px;padding:15px 16px;color:#fff}#thTotalBox .tag{color:#a7ded9}#thTotal{font-size:33px;font-weight:670;letter-spacing:-1px;line-height:1.26}#thDiff{color:#c8e7ed;font-size:12px;margin:4px 0 0}.temp{display:grid;grid-template-columns:1fr 1fr;gap:15px;margin:13px 0 8px}.temp label{font-size:13px;display:grid;grid-template-columns:auto 1fr}.temp b{text-align:right}.temp input{width:100%;grid-column:span 2;margin:3px 0}#thGain{color:#126766;font-size:12px;margin-top:3px}#thChoice{width:100%;font-size:14px;font-weight:600}#thDetail{background:#f0f5f6;padding:11px 12px;border-radius:9px;margin:6px 0 12px;font-size:13px}#thDetail strong{font-size:18px}
#thList>*{display:grid;grid-template-columns:1fr auto;align-items:center;border:0;text-align:left;width:100%;font-size:13px;border-radius:6px;padding:4px 3px 5px;line-height:1.35;gap:3px;background:none}#thList i{height:4px;border-radius:4px;background:#e6edef;grid-column:span 2}#thList em{display:block;height:100%;border-radius:4px;background:#248589}#thList button.on,#thList button:hover{background:#e8f4f4;color:#174654}#thList button.on em{background:#db6b38}
details{margin-top:14px;border-top:1px solid #d5dfe2;padding-top:13px}summary{cursor:pointer;font-size:12px;letter-spacing:.05em}details p{font-size:13px;margin:10px 0}#thFields label{justify-content:space-between;font-size:13px;margin:6px 0}#thFields input{width:84px;border:1px solid #cfdce1;border-radius:6px;padding:5px}#thReset,#thCSV,#thClear{font-size:12px;padding:5px 8px}#thClear[hidden]{display:none}
@media(min-width:861px) and (max-width:1120px){#thBody{grid-template-columns:minmax(0,1fr) 306px}#thBadgeControls{top:61px}#thHead button{padding:7px;font-size:13px}#thHead{padding:12px}h1{font-size:20px}}
@media(max-width:860px){#thApp,#thBody{display:block;height:auto}#thHead{padding:11px 12px;gap:8px}h1{font-size:19px}#thHead .tag{font-size:10px}#thHead .back{font-size:12px;padding:6px 8px}#thViews{order:3;flex-basis:100%;gap:4px}#thViews button,#thAngles button{padding:7px 8px;font-size:12px}#thScene{height:52dvh;min-height:367px}#thAngles{top:9px;left:9px;gap:4px}#thBadgeControls{top:50px;left:9px;right:auto;font-size:11px}#thSide{padding:12px}#thZoom{right:8px;bottom:8px}#thZoom button{width:32px;height:32px}#thLegend{left:8px;bottom:8px;max-width:calc(100% - 56px);padding:7px 10px}#thLegend .small{font-size:10px}#thRamp{margin:5px 0 1px;height:9px}.pin{font-size:10px;padding:3px 5px}#thTotalBox{padding:12px 15px}#thTotal{font-size:27px}#thTip{font-size:11px}}
@media(max-width:375px){#thViews button,#thAngles button{padding:6px 5px;font-size:11px}#thHead{padding:8px}#thHead .tag{font-size:8px}#thHead .back{font-size:11px}#thDetail{font-size:12px}}
</style>
<div id="thApp">
 <div id="thHead"><div><div class="tag">Krásný Les &nbsp; / &nbsp; Hájek &nbsp; / &nbsp; studie v09</div><h1>Úniky tepla ve 3D</h1></div>
 <div class="row" id="thViews"><button data-view="all">Celý dům</button><button data-view="low">Přízemí</button><button data-view="high">Podkroví</button><button data-view="gate">Průjezd</button><button data-view="base">Podlahy</button></div>
 <a class="back" href="./index.html">← Zpět na dům</a></div>
 <div id="thBody"><div id="thScene"><div id="thBadges"></div>
 <div id="thAngles" class="row"><button data-angle="terrace">Terasa</button><button data-angle="drive">Příjezd</button><button data-angle="back">Zadní štít</button><button data-angle="top">Shora</button></div>
 <div id="thBadgeControls"><label><input id="thLabels" type="checkbox" checked>Popisky</label><label id="thCoverRow"><input id="thCover" type="checkbox" checked>Studená půda</label></div>
 <div id="thZoom"><button id="thPlus" aria-label="Přiblížit">+</button><button id="thMinus" aria-label="Oddálit">−</button><button id="thSpin" aria-label="Otáčet">↻</button></div>
 <div id="thLegend"><div class="pair"><select id="thMetric" aria-label="Barevná stupnice"><option value="flux">Tepelný tok · W/m²</option><option value="w">Ztráta celé plochy · W</option></select><button id="thClear" hidden>Zrušit výběr</button></div>
 <div id="thRamp"></div><div id="thTicks" class="pair"></div><div class="small" id="thKey"></div></div></div>
 <div id="thSide">
 <div id="thTotalBox"><div class="tag">Ztráta celého domu · odhad</div><div id="thTotal"></div><div id="thSplit"></div><div id="thDiff"></div></div>
 <div class="temp"><label>Venku <b id="thOutVal"></b><input type="range" min="-25" max="10" step="1" value="-15" id="thOut"></label>
 <label>Doma <b id="thInVal"></b><input type="range" min="16" max="25" step=".5" value="20" id="thIn"></label></div>
 <div class="pair"><label><input type="checkbox" id="thHR" checked>Rekuperace</label><button id="thReset">Výchozí stav</button></div>
 <div id="thGain"></div>
 <h2>Detail plochy</h2><select id="thChoice" aria-label="Vybrat plochu"></select><div id="thDetail"></div>
 <div class="pair"><h2>Kam teplo uniká</h2><button id="thCSV">Stáhnout CSV</button></div>
 <div id="thList"></div><p class="small">Kliknutím na konstrukci zvýrazníš její plochy. Součet vždy platí pro celý dům.</p>
 <details><summary>Upravit vstupní hodnoty</summary><div id="thFields"></div></details>
 <details><summary>Podklady a omezení</summary>
 <p>Pracovní model v09 bez garáže s vytápěným podkrovím D1.3. Rozměry vycházejí z P-01 a P-02 na líci zdiva 8,30 × 18,50 m. Průjezd má mezi zdmi 4,20 m. Plochy otvorů jsou podle rozměrů uvedených v půdorysech. U skrytých rámů používáme pohledovou míru jako aproximaci. Výplně mají společné U pro sklo a rám.</p>
 <p>Prostup plochou Q = A × U × (Tᵢ − Tₑ). Barva zobrazuje průměr na m² nebo součet za vybranou plochu. Nejde o snímek termokamerou. Šedá půda je mimo vytápěnou obálku. Rovný strop a šikminy mají shodné předpokládané U. Půda se v zimě uvažuje na venkovní teplotě. Přenos mezi vnitřními místnostmi nepočítáme do ztráty domu.</p>
 <p>PENB, protokol str. 6–7, je pro starší návrh s garáží. Z něj pocházejí výchozí U oken, střešních oken, dveří, střechy, podlah a příspěvek vazeb. U dveří D1 používáme stejný odhad jako pro D2. Hodnoty z původních skladeb jsou pracovní náhrady. Obvodovou stěnu počítáme podle současné skladby, 300 mm SOLBET 500 a 200 mm šedého fasádního EPS (od 17. 12., λ 0,031–0,032, výchozí 0,032 je horší z obou; bílý EPS 70F má 0,039). U = 1 / (0,13 + 0,30 / 0,135 + tloušťka EPS v m / λ + 0,04), bez omítek. Zdroje pro <a href="https://www.solbet.pl/technologie/izolacyjnosc-termiczna/">SOLBET</a>, <a href="https://www.isover.cz/produkty/eps/isover-eps-70f">bílý EPS pro srovnání</a> a <a href="https://stavba.tzb-info.cz/prostup-tepla-stavebni-konstrukci/314-odpor-pri-prestupu-tepla">přestup tepla</a>.</p>
 <p>Výchozí teploty jsou 20 °C pro dům a 15 °C pro technickou podle zón PENB. Venkovní teplota −15 °C vychází ze zprávy vytápění D.1.4. U podlahy je 5 °C v zemině volitelný odhad. Není proveden dynamický výpočet podle <a href="https://www.iso.org/standard/65716.html">ISO 13370</a>. Paušál vazeb ΔU × Σ(A × ΔT) je oddělený. Přesné mosty v detailech, soklech, věncích a ostění mapa nelokalizuje.</p>
 <p>Větrání = 0,34 × průtok × rozdíl teplot domu a venku × (1 − účinnost). Průtok 265 m³/h a 85 % jsou návrh rekuperace, nikoli měření. Bez rekuperace zachováváme stejný průtok. Infiltrace je zvlášť, zpočátku nulová pro chybějící měření. <a href="https://www.vut.cz/www_base/zav_prace_soubor_verejne.php?file_id=271126#page=30">Vztah pro větrání</a>.</p>
 <p>Bilance je ustálená, bez zátopu, zisků, vlivu slunce, větru a odmrazování. Původní projekt uvádí 13,6 kW včetně garáže a zátopu. Návrh topení používá jinou variantu podkroví. Tyto výsledky nejsou přímo srovnatelné. Pro dimenzování vytápění je potřeba aktuální výpočet projektanta.</p></details>
 <p class="small" style="margin-top:14px">Tažením otáčej, kolečkem přibližuj. Shift a tažení posouvá. Klepnutím na plochu zobrazíš hodnoty.</p>
 </div></div></div><div id="thTip" hidden></div>
`);
 const get=id=>document.getElementById('th'+id);
 get('Scene').prepend(canvas);
 canvas.setAttribute('aria-label','Model tepelné obálky domu. Tažením otáčej, klepnutím vyber plochu.');
 if(!gl){get('Scene').textContent='Pro zobrazení mapy zapni WebGL v prohlížeči.';return}
 $('site').checked=$('spin').checked=$('labels').checked=false;
 drone=false;
 let p={...defaults},model,view='all',mode='flux',selected='HS',filter='',angle='terrace';
 const f=(v,n=0)=>v.toLocaleString('cs-CZ',{minimumFractionDigits:n,maximumFractionDigits:n});
 const watts=w=>f(w)+' W';
 const rgb=s=>s.match(/\w\w/g).map(v=>parseInt(v,16)/255);
 const palette=['#243c77','#2467a4','#2299b0','#62cfc0','#f2d472','#fc9949','#ef5232','#ad2144'];
 const scale=()=>mode==='flux'?[0,3,5,8,15,25,35,45]:[0,25,50,80,120,180,250,350];
 function paint(v){
   const stops=scale(),i=stops.findIndex(x=>x>=v);
   if(i<1)return rgb(palette[i<0?7:0]);
   const a=rgb(palette[i-1]),b=rgb(palette[i]),t=(v-stops[i-1])/(stops[i]-stops[i-1]);
   return b.map((x,j)=>a[j]*(1-t)+x*t);
 }
 const edge=rgb('213d50'),trim=rgb('d4e1e2'),mute=rgb('bacacf'),cold=rgb('a1b5bc');
 const paintRow=r=>filter&&r.type!==filter?mute:paint(r[mode]);
 const rect=(a,b,c,d)=>[[a,c],[b,c],[b,d],[a,d]];
 function face(vertices,color,r){
   mesh('TepelnaObalka','ground',color,vertices,[vertices.map((_,i)=>i)]);
   const element=parts.at(-1);element.fin=99;element.thermal=r;
 }
 function block(x,y,z,w,h,d,c,r){
   box('Profil','ground',c,x,y,z,w,h,d);
   const item=parts.at(-1);item.fin=99;item.thermal=r;
 }
 function panel(r,poly,color,dist=0){face(poly.map(([a,b])=>r.at(a,b,dist)),color,r)}
 function rim(r,poly,c,d1,d2){
   poly.forEach(([a,b],i)=>{
     const [x,y]=poly[(i+1)%poly.length];
     face([r.at(a,b,d1),r.at(x,y,d1),r.at(x,y,d2),r.at(a,b,d2)],c,r);
   });
 }
 function frame(r){
   const [[a,c],,[b,d]]=r.polys[0],sky=r.type==='sky',door=r.type==='door';
   const q=(u,v,x,y,z,col)=>panel(r,rect(u,v,x,y),col,z);
   const outline=(w,z,col)=>{
     q(a,a+w,c,d,z,col);q(b-w,b,c,d,z,col);
     q(a,b,c,c+w,z,col);q(a,b,d-w,d,z,col);
   };
   const offset=sky ? .068 : .018;
   rim(r,r.polys[0],edge,-.08,offset);
   outline(.052,offset,edge);
   outline(.013,offset+.003,trim);
   if(r.id==='HS'||r.id==='D1'){
     const x=r.id==='HS'?(a+b)/2:a+.58;
     q(x-.024,x+.024,c,d,offset+.001,edge);
   }
   if(door){
     q(b-.16,b-.13,c+.82,c+1.41,.03,edge);
     if(r.id==='D2')q(a+.15,a+.19,c+.8,c+1.5,.03,edge);
   }
   if(r.level===2&&!sky){
     q(a-.06,b+.06,c+.95,c+.988,.12,edge);
     for(const x of [a,b-.03])q(x,x+.03,c,c+.95,.12,edge);
   }
   if(!sky){
     const sill=rect(a-.045,b+.045,c-.043,c);
     panel(r,sill,edge,.105);rim(r,sill,trim,0,.105);
   }
 }
 // Střecha nad rovným stropem leží vně tepelné obálky.
 function coldRoof(){
   const ridge=K+W/2;
   for(const z of [0,L]){
     face([[A,T,z],[W-A,T,z],[W/2,ridge,z]],cold);
     const dz=z?z+.002:z-.002;
     for(let x=A+.08;x<W-A;x+=.128){
       const y=K+Math.min(x,W-x)-.05;
       if(y>T)face([[x,T,dz],[x+.014,T,dz],[x+.014,y,dz],[x,y,dz]],mute);
     }
   }
   for(const side of [-1,1]){
     const point=(v,s,h=0)=>[W/2+side*v,ridge-v+h,s];
     const sheet=(a,b,c,d,h,col)=>face([point(a,c,h),point(a,d,h),point(b,d,h),point(b,c,h)],col);
     const joint=W/2-A;
     sheet(0,joint,-.28,L+.28,0,side>0?rgb('8099a7'):rgb('708d9d'));
     for(let z=0;z<L;z+=.53)sheet(0,joint,z,z+.016,.005,trim);
     for(const [a,b] of [[-.28,0],[L,L+.28]])sheet(joint,W/2+.24,a,b,0,cold);
     sheet(W/2,W/2+.24,-.28,L+.28,0,cold);
     for(const s of [-.28,L+.28])face([point(0,s,.01),point(W/2+.24,s,.01),point(W/2+.24,s,-.1),point(0,s,-.1)],edge);
     block(side<0?-.265:W+.205,K-.32,-.28,.06,.085,L+.56,edge);
   }
   block(W/2-.055,ridge-.023,-.33,.11,.08,L+.66,edge);
 }
 const matches=r=>view==='all'||(view==='low'&&r.level===1)||(view==='high'&&r.level===2)||
   (view==='base'&&['floor','pass'].includes(r.type))||(view==='gate'&&['D','E','D1','D2','O4','O5','P3'].includes(r.id));
 function scene(){
   parts=[];
   for(const r of model.items.filter(matches)){
     const opening=['window','door','sky'].includes(r.type);
     for(const poly of r.polys)panel(r,poly,paintRow(r),r.type==='sky'?.046:0);
     if(opening)frame(r);
     if(['floor','pass'].includes(r.type))rim(r,r.polys[0],edge,0,.11);
     if(r.type==='wall'){
       // Tenké linky označují rohy a styk podlaží, bez přidané ztráty.
       const pts=r.polys.flat(),x=pts.map(p=>p[0]),y=pts.map(p=>p[1]),a=Math.min(...x),b=Math.max(...x),c=Math.min(...y);
       const h=r.level===1?H:K;
       for(const u of [a,b-.022])panel(r,rect(u,u+.022,c,h),edge,.003);
       panel(r,rect(a,b,c,c+.024),edge,.004);
       if(r.level===1)panel(r,rect(a,b,H-.018,H),edge,.004);
     }
   }
   if(view==='all'&&get('Cover').checked)coldRoof();
   if(view==='low'||view==='all'){
     for(const [z,d] of [[0,11.9],[16.1,2.4]]){
       block(-.035,-.14,z-.035,W+.07,.136,d+.07,edge);
       block(-.10,-.18,z-.10,W+.2,.04,d+.2,cold);
     }
   }
   upload();draw();
 }
 const presets={
   terrace:[-1.02,.37,23.5,17],drive:[1.11,.34,23.5,17],back:[2.38,.29,23.5,17],
   top:[-Math.PI/2,1.565,22,12],passage:[1.28,-.48,11,8],floor:[-1.24,1.09,23,14]
 };
 function pose(key){
   angle=key;
   let [a,e,w,h]=presets[key],ratio=canvas.clientWidth/Math.max(1,canvas.clientHeight);
   if(view==='low'&&key!=='top')h=13;
   const factor=Math.max(26.8,25/ratio);
   zoom=Math.min(factor*ratio/w,factor/h)*.93;
   az=a;el=e;panX=0;panY=canvas.clientWidth>650 ? .083 : .032;
   hmTarget=key==='passage'?[4.15,1.58,14]:[4.15,view==='low'?1.5:view==='high'?4.82:view==='base'?1.1:4.08,9.25];
   get('Angles').querySelectorAll('button').forEach(b=>b.classList.toggle('on',b.dataset.angle===angle));
 }
 const mid=r=>{
   const poly=r.polys.reduce((a,b)=>Math.abs(a[0][0]-a[1][0])>Math.abs(b[0][0]-b[1][0])?a:b);
   return r.at(...[0,1].map(i=>sum(poly,p=>p[i])/poly.length),.07);
 };
 hmPins=()=>{
   if(!model)return;
   let badges=[],used=[];
   const candidates=view==='base'?['P1','P2','P3']:view==='gate'?['D1','D2','P3']:['HS','FIX','O3','O6','O9','O11','S1','J4','J1','ST','P1'];
   if(get('Labels').checked)for(const id of new Set([selected,...candidates])){
     const r=model.items.find(m=>m.id===id);
     if(!r||!matches(r)||filter&&filter!==r.type)continue;
     // Skrýt popisky na odvrácených stěnách i při pohledu shora.
     const nx=Math.sin(az)*Math.cos(el),nz=-Math.cos(az)*Math.cos(el),ny=Math.sin(el);
     const dot={east:nx,west:-nx,front:-nz,entry:nz,store:-nz,rear:nz,
       top:ny,rt:(ny-nx)/rt,rk:(ny+nx)/rt,ground:Math.abs(ny),pass:Math.abs(ny)};
     if(dot[r.side]<.12&&view!=='gate')continue;
     const [x,y]=toScreen(mid(r)),rect=canvas.getBoundingClientRect();
     if(x<51||x>width-51||y<78||y>height-95||used.some(([a,b])=>Math.abs(x-a)<102&&Math.abs(y-b)<53))continue;
     const hit=castRay(...screenRay(x+rect.left,y+rect.top));
     if(hit?.p.thermal!==r)continue;
     badges.push('<span class="pin" style="left:'+x+'px;top:'+y+'px">'+id+' · '+watts(r.w)+'</span>');
     used.push([x,y]);if(used.length>=(width<560?2:4))break;
   }
   get('Badges').innerHTML=badges.join('');
 };
 const fields=[
   ['tech','Technická místnost · °C',12,24,.5],['soil','Zemina · °C',0,10,.5],
   ['flow','Větrání · m³/h',0,500,1],['eta','Účinnost · %',0,99,1],['leak','Netěsnosti · m³/h',0,500,1],
   ['eps','Fasádní EPS · mm',0,400,1],['lambda','λ EPS · W/(m·K)',.025,.060,.001],
   ['window','U oken, FIX a HS',.4,4,.01],['door','U dveří',.5,4,.01],['sky','U střešních oken',.4,4,.01],
   ['roof','U šikmin a stropu',.05,2,.001],['floor','U podlah na zemině',.05,2,.001],['pass','U nad průjezdem',.05,2,.001],['bridge','Přirážka vazeb ΔU',0,.3,.001]
 ];
 get('Fields').innerHTML='<p>Součinitele U jsou ve W/(m²·K). Změny platí do zavření nebo obnovení stránky.</p>'+fields.map(([id,n,a,b,s])=>'<label>'+n+'<input type="number" id="thParam'+id+'" min="'+a+'" max="'+b+'" step="'+s+'"></label>').join('');
 const current=()=>model.items.find(r=>r.id===selected);
 function detail(){
   const r=current();
   get('Choice').value=selected;
   get('Detail').innerHTML='<div class="pair"><strong>'+watts(r.w)+'</strong><b>'+f(r.flux,2)+' W/m²</b></div>'+
     '<div>'+f(r.area,2)+' m² &nbsp; × &nbsp; '+f(r.u,3)+' W/(m²·K) &nbsp; × &nbsp; '+f(r.dt,1)+' K</div>'+
     '<div class="small">'+f(r.temp,1)+' °C uvnitř · '+f(r.outside,1)+' °C '+(r.type==='floor'?'v zemině':r.side==='top'?'na půdě':'venku')+'</div>';
 }
 function legend(){
   get('Ramp').style.background='linear-gradient(to right,'+palette.join(',')+')';
   get('Ticks').innerHTML=scale().map((n,i)=>'<span>'+n+(i===7?'+':'')+'</span>').join('');
   get('Key').textContent=filter?'Výběr · '+titles[filter]:'Nerovnoměrná stupnice · šedá mimo výpočet · popisky ve W';
   get('Clear').hidden=!filter;
 }
 function fill(){
   model=calculate(p);
   const {total,loss,raw,fabric}=model;
   get('Total').textContent=f(total/1000,2)+' kW';
   get('Split').textContent='Prostup '+f((fabric+loss.bridge)/1000,2)+' kW · vzduch '+f((loss.air+loss.leak)/1000,2)+' kW';
   const diff=total-calculate({...defaults,out:p.out,inside:p.inside}).total;
   get('Diff').textContent=Math.abs(diff)<.5?'Vč. vazeb · bez zátopu · netěsnosti '+f(p.leak)+' m³/h':(diff>0?'+':'')+watts(diff)+' proti výchozí variantě při stejné teplotě domu a venku';
   get('OutVal').textContent=f(p.out)+' °C';get('InVal').textContent=f(p.inside,p.inside%1?1:0)+' °C';
   get('Gain').textContent=f(p.flow)+' m³/h · '+f(p.eta)+' % · '+(p.recovery?'úspora ':'možná úspora ')+watts(raw*p.eta/100);
   get('List').innerHTML=Object.entries(loss).sort((a,b)=>b[1]-a[1]).filter(([k,v])=>v>0).map(([k,v])=>{
     const tag=['bridge','air','leak'].includes(k)?'div':'button';
     return '<'+tag+' data-type="'+k+'" class="'+(filter===k?'on':'')+'"><span>'+titles[k]+'</span><b>'+watts(v)+' · '+f(v/total*100)+' %</b><i><em style="width:'+(v/Math.max(...Object.values(loss))*100)+'%"></em></i></'+tag+'>';
   }).join('');
   get('Choice').innerHTML=model.items.filter(r=>matches(r)&&(!filter||r.type===filter)).map(r=>'<option value="'+r.id+'">'+r.id+' · '+r.label+'</option>').join('');
   if(!get('Choice').querySelector('option[value="'+selected+'"]'))selected=get('Choice').value;
   get('Views').querySelectorAll('button').forEach(b=>b.classList.toggle('on',b.dataset.view===view));
   
   get('CoverRow').style.display=view==='all'?'':'none';
   get('Tip').hidden=true;
   detail();legend();scene();
 }
 const move=(v,key)=>{
   view=v;filter='';get('Cover').checked=v==='all';
   pose(key||({all:'terrace',low:'drive',high:'terrace',gate:'passage',base:'floor'})[v]);
   selected=({all:'HS',low:'O2',high:'J1',gate:'D1',base:'P1'})[v];fill();
 };
 function pick(id,aim){
   selected=id;const r=current();
   if(aim){
     if(r.side==='top')get('Cover').checked=false;
     if(r.side==='ground'||r.side==='pass'){view='base';pose('floor')}
     else if(['entry','store'].includes(r.side)){view='gate';pose('passage');az=r.side==='entry'?1.79:1.35;el=-.23}
     else pose(({east:'drive',rk:'drive',rear:'back',top:'top'})[r.side]||'terrace');
     fill();
   }else{detail();hmPins()}
 }
 get('Views').onclick=e=>{if(e.target.dataset.view)move(e.target.dataset.view)};
 get('Angles').onclick=e=>{if(e.target.dataset.angle){pose(e.target.dataset.angle);draw()}};
 get('Metric').onchange=e=>{mode=e.target.value;legend();scene()};
 get('Cover').onchange=scene;get('Labels').onchange=hmPins;
 get('Choice').onchange=e=>pick(e.target.value,true);
 get('List').onclick=e=>{
   const t=e.target.closest('button')?.dataset.type;if(!t)return;
   if(t===filter){filter='';fill();return}
   filter=t;view=({floor:'base',pass:'base',roof:'high',door:'gate'})[t]||'all';
   const best=model.items.filter(r=>r.type===t).sort((a,b)=>b.w-a.w)[0];
   get('Cover').checked=view==='all';pick(best.id,true);
 };
 get('Clear').onclick=()=>move('all');
 get('Plus').onclick=()=>{zoom=Math.min(15,zoom*1.22);draw()};
 get('Minus').onclick=()=>{zoom=Math.max(.4,zoom/1.22);draw()};
 get('Spin').onclick=()=>get('Spin').classList.toggle('on',$('spin').checked=!$('spin').checked);
 get('Out').oninput=e=>{p.out=+e.target.value;fill()};
 get('In').oninput=e=>{p.inside=+e.target.value;fill()};
 get('HR').onchange=e=>{p.recovery=e.target.checked;fill()};
 for(const [id] of fields)get('Param'+id).onchange=e=>{
   const input=e.target;
   if(input.value!==''&&input.validity.valid)p[id]=+input.value;
   input.value=p[id];fill();
 };
 function reset(){
   p={...defaults};get('Out').value=p.out;get('In').value=p.inside;get('HR').checked=p.recovery;
   get('Metric').value=mode='flux';get('Labels').checked=true;
   $('spin').checked=false;get('Spin').classList.remove('on');
   for(const [id] of fields)get('Param'+id).value=p[id];
   move('all');
 }
 get('Reset').onclick=reset;
 get('CSV').onclick=()=>{
   const rows=[['ID','Konstrukce','Plocha m²','U W/(m²·K)','Uvnitř °C','Vně °C','Tok W/m²','Ztráta W'],
     ...model.items.map(r=>[r.id,r.label,r.area,r.u,r.temp,r.outside,r.flux,r.w]),
     ...['bridge','air','leak'].map(k=>['',titles[k],'','','','','',model.loss[k]]),
     ['','Celkem','','','','','',model.total],[],['Model v09 · studie D1.3 bez garáže'],
     ['Doma °C',p.inside],['Venku °C',p.out],['Rekuperace',p.recovery?'ano':'ne'],...fields.map(([id,name])=>[name,p[id]])];
   const data=rows.map(row=>row.map(v=>typeof v==='number'?v.toFixed(5).replace('.',','):v).join(';')).join('\r\n');
   const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\ufeff'+data],{type:'text/csv;charset=utf-8'}));a.download='uniky-tepla.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000);
 };
 let down,pending;
 const tip=get('Tip');
 function inspect(e,tap){
   if(pointers.size||!lastM)return;
   const hit=castRay(...screenRay(e.clientX,e.clientY))?.p.thermal;
   if(!hit||filter&&hit.type!==filter){tip.hidden=true;return}
   if(tap)pick(hit.id,false);
   tip.textContent=hit.id+' · '+f(hit.flux,2)+' W/m² · '+watts(hit.w);
   tip.hidden=false;tip.style.left=Math.max(5,Math.min(innerWidth-tip.offsetWidth-5,e.clientX+10))+'px';tip.style.top=Math.max(5,e.clientY-45)+'px';
 }
 canvas.addEventListener('pointermove',e=>{if(pointers.size){tip.hidden=true;return}if(e.pointerType!=='touch'&&!pending)pending=requestAnimationFrame(()=>{pending=0;inspect(e,false)})});
 canvas.addEventListener('pointerdown',e=>{tip.hidden=true;down=[e.clientX,e.clientY]});
 canvas.addEventListener('pointerup',e=>{if(down&&Math.hypot(e.clientX-down[0],e.clientY-down[1])<5)inspect(e,true)});
 for(const evt of ['pointerleave','wheel'])canvas.addEventListener(evt,()=>tip.hidden=true,{passive:true});
 window.addEventListener('resize',()=>{pose(angle);draw()});
 reset();
};
})();
