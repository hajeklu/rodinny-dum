// Page logic of rohy-zdiva.html. The drawing is turned so the front gable is on the left and the HS side at the bottom.
(function(){
'use strict';
const R=window.Rohy,RUNS=window.PRVNI_RADA,$=id=>document.getElementById(id),NS='http://www.w3.org/2000/svg';
// DRAWN = masonry of the drawings, SLAB = what the concrete should be: foundation drawing D1.1, width and passage as measured
const DRAWN={W:8300,L:11900,P:4200,T:2400},SLAB={W:8300,L:12030,P:4400,T:2600},KEY='hajek-rohy-zdiva',LIMIT=10,TOL=3;   // LIMIT = overhang shown as a problem, TOL = move not worth making
const GROUPS={dum:['w1','l1','l2','w2','u1','u2'],cela:['l3','l4','w4','u3','u4'],tech:['p1','p2','t1','t2','w3'],navic:['u5','u6'],techu:['u5','u6']};
const CORE=[...GROUPS.dum,...GROUPS.cela,...GROUPS.tech];
const NAME={w1:'Přední štít',w2:'Zadní stěna domu u průjezdu',l1:'Bok domu u příjezdu',l2:'Bok domu s HS',u1:'Úhlopříčka domu',u2:'Úhlopříčka domu, druhá',
 l3:'Celý bok u příjezdu',l4:'Celý bok na straně HS',w4:'Úplně zadní stěna',u3:'Velká úhlopříčka',u4:'Velká úhlopříčka, druhá',t1:'Bok technické u příjezdu',t2:'Bok technické na straně HS',
 w3:'Stěna technické k průjezdu',p1:'Průjezd u příjezdu',p2:'Průjezd na straně HS',u5:'Úhlopříčka technické',u6:'Úhlopříčka technické, druhá'};
const CORNER=['přední štít, příjezd','přední štít, HS','dům u průjezdu, HS','dům u průjezdu, příjezd','technická u průjezdu, příjezd','technická u průjezdu, HS','úplně vzadu, HS','úplně vzadu, příjezd'];
const SIDE=['k příjezdu','k HS','k HS','k příjezdu','k příjezdu','k HS','k HS','k příjezdu'],
 EDGE_END=['předního štítu','předního štítu','u průjezdu','u průjezdu','u průjezdu','u průjezdu','zadního štítu','zadního štítu'],EDGE_SIDE=['u příjezdu','u HS','u HS','u příjezdu','u příjezdu','u HS','u HS','u příjezdu'];
const M=Object.fromEntries(R.MEAS.map(m=>[m.id,m])),pair=id=>(M[id].a+1)+'–'+(M[id].b+1);
const fresh=()=>({v:2,slab:{u1:14900,u2:14920,u3:21000,u4:21060,p1:4200,p2:4200},laid:{},W:DRAWN.W,L:DRAWN.L,T:DRAWN.T,xps:100,over:1,ax:0,as:0,pin:[],step:1,diag:0,real:0});

// ---- state
let st=fresh(),active=null;
const clean=o=>{const f=fresh(),n=(v,d,lo,hi)=>Number.isFinite(+v)&&+v>=lo&&+v<=hi?+v:d,ms=q=>Object.fromEntries(Object.entries(q||{}).filter(([k,v])=>M[k]&&+v>500&&+v<40000).map(([k,v])=>[k,+v]));
 return {v:2,slab:ms(o.slab),laid:ms(o.laid),W:n(o.W,f.W,5000,12000),L:n(o.L,f.L,8000,16000),T:n(o.T,f.T,1000,6000),xps:n(o.xps,100,0,400),over:o.over?1:0,
  ax:n(o.ax,0,-1,1),as:n(o.as,0,-1,1),pin:(Array.isArray(o.pin)?o.pin:[]).filter(i=>i>=0&&i<8),step:n(o.step,1,1,3),diag:o.diag?1:0,real:o.real?1:0}};
const older=o=>{if(o.v===1&&o.slab&&!o.slab.p1&&!o.slab.p2)o.slab.p1=o.slab.p2=4200;return o};   // saved before the passage was measured
try{const h=location.hash.match(/^#m=(.+)$/),saved=localStorage.getItem(KEY);
 if(h){st=clean(older(JSON.parse(decodeURIComponent(h[1]))));if(saved)localStorage.setItem(KEY+'-zaloha',saved);history.replaceState(null,'',location.pathname+location.search)}
 else if(saved)st=clean(older(JSON.parse(saved)))}catch(e){}
let cloud=null;
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(st))}catch(e){}if(cloud)cloud.changed()};

// ---- text helpers
const NB='\u00a0',mm=v=>String(Math.round(v)).replace(/\B(?=(\d{3})+(?!\d))/g,NB),m3=v=>(v/1000).toFixed(3).replace('.',','),m2=v=>(v/1000).toFixed(2).replace('.',',');
const shown=v=>(v/1000).toFixed(3).replace(/0$/,'').replace('.',',');
const signed=v=>(v>0?'+':v<0?'−':'')+mm(Math.abs(v));
function parse(text,expect){   // metres, centimetres or millimetres, whichever is nearest to what the distance can be
 const v=parseFloat(String(text).replace(/\s/g,'').replace(',','.'));if(!(v>0))return null;
 const c=[v*1000,v*10,v].map(q=>[Math.abs(Math.log(q/expect)),q]).sort((a,b)=>a[0]-b[0])[0];
 return c[0]<Math.log(1.6)?Math.round(c[1]):NaN;
}

// ---- computation
const off=()=>st.over?st.xps:0;
function calc(){
 const o=off(),nominal={W:SLAB.W+2*o,L:SLAB.L+2*o,P:SLAB.P-2*o,T:SLAB.T+2*o};
 const slab=R.shape(st.slab,nominal),check=R.crossCheck(st.slab,nominal);
 const conc=R.inset(slab.pts,o),pl=R.place(conc,{W:st.W,L:st.L,T:st.T},{x:st.ax,s:st.as});
 const missing=CORE.filter(k=>!st.slab[k]),house=['w1','l1','l2','w2'].every(k=>slab.sd(k)<15),tech=['l3','l4','w4','t1','t2'].every(k=>slab.sd(k)<15);
 const laid=R.shape(st.laid,pl.dims,2),laidCheck=R.crossCheck(st.laid,pl.dims,2);
 // A laid corner can be judged once the tape fixes it against corners 1 and 2.
 const any=Object.keys(st.laid).length>0,fixed=i=>i<2?laid.sd('w1')<8:laid.sdPoint(i)<12;
 const idx=any?[...Array(8).keys()].filter(fixed):[];
 const mv=idx.length>2?R.moves(laid.pts,pl.dims,idx,st.pin,TOL):null;
 const conflict=R.MEAS.filter(m=>!check[m.id].ok);
 return {conflict,nominal,slab,check,conc,pl,missing,house,tech,laid,laidCheck,idx,mv};
}
let C;

// ---- forms
function fields(host,set){
 for(const id of GROUPS[host.dataset.group]){
  const f=document.createElement('div');f.className='f';f.dataset.id=id;f.dataset.set=set;
  f.innerHTML=`<label for="${set}-${id}"><span class="chip">${pair(id)}</span><span>${NAME[id]}</span></label><input id="${set}-${id}" inputmode="decimal" autocomplete="off" enterkeyhint="next"><div class="h" id="${set}-${id}-h"></div>`;
  const inp=f.querySelector('input');inp.setAttribute('aria-describedby',`${set}-${id}-h`);
  if(st[set][id])inp.value=shown(st[set][id]);
  inp.addEventListener('focus',()=>{active=id;markActive();draw()});
  inp.addEventListener('blur',()=>{active=null;markActive();draw()});
  inp.addEventListener('input',()=>{const t=inp.value.trim();
   if(!t)delete st[set][id];else{const v=parse(t,expect(set,id));if(v)st[set][id]=v;else delete st[set][id];f.dataset.nan=v?'':'1'}
   if(!t)f.dataset.nan='';update()});
  inp.addEventListener('keydown',e=>{if(e.key!=='Enter')return;const all=[...document.querySelectorAll('[data-panel]:not([hidden]) .f input')].filter(n=>n.offsetParent),n=all[all.indexOf(inp)+1];n?n.focus():inp.blur()});
  host.appendChild(f);
  if(set==='slab'&&(id==='u2'||id==='u4')){const b=document.createElement('button');b.type='button';b.className='swap';const [p,q]=id==='u2'?['u1','u2']:['u3','u4'];
   b.textContent=`Prohodit ${pair(p)} a ${pair(q)}`;b.addEventListener('click',()=>{swap(p,q);update()});host.appendChild(b)}
 }
}
const expect=(set,id)=>{const d=set==='slab'?C.nominal:C.pl.dims,Q=R.target(d);return R.dist(Q[M[id].a],Q[M[id].b])};
function swap(p,q){const a=st.slab[p],b=st.slab[q];b?st.slab[p]=b:delete st.slab[p];a?st.slab[q]=a:delete st.slab[q];fill('slab',[p,q])}
function fill(set,ids){for(const id of ids)document.querySelectorAll(`#${set}-${id}`).forEach(n=>{if(n===document.activeElement)return;n.value=st[set][id]?shown(st[set][id]):'';n.closest('.f').dataset.nan=''})}
const markActive=()=>document.querySelectorAll('.f').forEach(f=>f.classList.toggle('act',f.dataset.id===active));

function hints(){
 document.querySelectorAll('.f').forEach(f=>{
  const {id,set}=f.dataset,v=st[set][id],h=f.querySelector('.h'),inp=f.querySelector('input');let t='',no=false;
  if(f.dataset.nan){t='Tohle nevypadá jako metry ani milimetry.';no=true}
  else if(set==='slab'){const c=C.check[id];
   if(v&&!c.ok){t=`nesedí k ostatním, z nich vychází ${m3(c.pred)} (${signed(v-c.pred)} mm)`;no=true}
   else if(v)t=mm(v)+' mm';
   else t=`${c.sure?'dopočteno':'odhad'} ${c.sure?m3(c.pred):m2(c.pred)} m ± ${c.sure?Math.max(5,Math.round(2*c.sd))+' mm':Math.max(1,Math.round(c.sd/10))+' cm'}`}
  else{const g=Math.round(expect(set,id)),c=C.laidCheck[id];inp.placeholder=m3(g);
   if(v&&c.sure&&Math.abs(c.diff)>Math.max(8,3*Math.hypot(c.sd,2))){t=`nesedí k ostatním, z nich vychází ${m3(c.pred)}`;no=true}
   else if(v)t=Math.abs(v-g)<=2?'sedí':`má být ${m3(g)}, rozdíl ${signed(v-g)} mm`}
  h.textContent=t;f.classList.toggle('no',no)});
}

// ---- step 1 text
function summary1(){
 const s=C.slab,p=s.pts,out=[],est=C.house?'':'asi ',o=off();
 const drift=(a,b,c,d)=>((p[a][0]-p[d][0])+(p[b][0]-p[c][0]))/2,dir=v=>v<0?'k příjezdu':'k HS';
 const d1=drift(3,2,1,0),d2=drift(7,6,1,0),has=(a,b)=>st.slab[a]&&st.slab[b];
 if(has('u1','u2'))out.push(`<p><strong>Dům:</strong> úhlopříčky se liší o ${mm(Math.abs(st.slab.u1-st.slab.u2))} mm. Zadní stěna je proti přední posunutá do strany ${est}o ${mm(Math.abs(d1))} mm ${dir(d1)}.</p>`);
 if(has('u3','u4'))out.push(`<p><strong>Celá stavba:</strong> úhlopříčky se liší o ${mm(Math.abs(st.slab.u3-st.slab.u4))} mm. Zadní konec je posunutý ${C.tech?'':'asi '}o ${mm(Math.abs(d2))} mm ${dir(d2)}.</p>`);
 const L=(s.dist('l1')+s.dist('l2'))/2-2*o,W=(s.dist('w1')+s.dist('w2'))/2-2*o,P=(s.dist('p1')+s.dist('p2'))/2+2*o,T=(s.dist('t1')+s.dist('t2'))/2-2*o,f=v=>C.house?mm(v)+' mm':m2(v)+' m';
 out.push(`<p><strong>Beton domu:</strong> ${est}${f(W)} × ${f(L)}. Výkresy počítají s ${mm(DRAWN.W)} × ${mm(DRAWN.L)} mm.</p><p><strong>Průjezd mezi betony:</strong> ${s.sd('p1')<15?mm(P)+' mm':'asi '+m2(P)+' m'}, výkresy ${mm(DRAWN.P)}. <strong>Beton technické:</strong> ${s.sd('t1')<15?mm(T)+' mm':'asi '+m2(T)+' m'}, výkresy ${mm(DRAWN.T)}.</p>`);
 const bad=C.conflict;
 if(bad.length)out.push('<p><strong>Míry spolu nesedí.</strong> Aspoň jedna z červených je špatně. Z čísel se nepozná která, přeměř je od nejdelší.</p>');
 const n=C.missing[0];
 if(n||!bad.length)out.push(n?`<p>Zbývá ${C.missing.length===1?'1 míra':C.missing.length<5?C.missing.length+' míry':C.missing.length+' měr'}. Teď změř <strong>${pair(n)}, ${NAME[n].toLowerCase().replace(/hs/g,'HS')}</strong>.</p>`:'<p><strong>Máš všechno.</strong> Pokračuj na rohy.</p>');
 $('sum1').innerHTML=out.join('');$('sum1').className='msg'+(bad.length?' bad':n?' warn':'');
 $('diagAsk').hidden=!!st.diag||!(st.slab.u1===14900&&st.slab.u2===14920&&st.slab.u3===21000&&st.slab.u4===21060);
 document.querySelectorAll('#over button').forEach(b=>{const on=+b.dataset.v===st.over;b.classList.toggle('on',on);b.setAttribute('aria-pressed',on)});
}

// ---- step 2
const DIMS=[['W','Šířka'],['L','Délka domu'],['T','Délka technické']];
function buildDims(){
 $('dims').innerHTML=DIMS.map(([k,n])=>`<tr><td><label for="d-${k}">${n}</label></td><td>${mm(DRAWN[k])}</td><td id="fit-${k}"></td><td><input id="d-${k}" inputmode="numeric" autocomplete="off"></td></tr>`).join('')+`<tr><td>Průjezd</td><td>${mm(DRAWN.P)}</td><td id="fit-P"></td><td id="use-P"></td></tr>`;
 for(const [k] of DIMS)$('d-'+k).addEventListener('change',e=>{const v=parse(e.target.value,DRAWN[k]);if(v)st[k]=v;update();e.target.value=mm(st[k])});
}
function layoutRun(run,D){   // pieces with the cut adjusted to the chosen wall length
 const delta=run.axis==='x'?D.W-DRAWN.W:'GH'.includes(run.id)?D.T-DRAWN.T:D.L-DRAWN.L,cut=R.cuts(run,delta);let pcs=run.pieces.map(p=>[...p]);
 if(cut){pcs[cut.i][1]=cut.to;if(cut.full>0)pcs.splice(cut.i,0,...Array(cut.full).fill(['full',590]));
  for(let k=cut.full;k<0;k++){let j=cut.i;while(j>0&&pcs[j]?.[0]!=='full')j--;if(pcs[j][0]==='full')pcs.splice(j,1)}}
 const s0={A:0,B:300,C:300,D:D.L-300,E:D.L+D.P,F:D.L+D.P+D.T-300,G:D.L+D.P+300,H:D.L+D.P+300}[run.id];let pos=run.axis==='x'?0:s0;
 return {cut,delta,list:pcs.filter(p=>p[1]>0).map(p=>{const a=pos;pos+=p[1];
  return run.axis==='x'?{type:p[0],code:p[2],x0:a,x1:pos,s0,s1:s0+300}:{type:p[0],code:p[2],x0:'BH'.includes(run.id)?D.W-300:0,x1:'BH'.includes(run.id)?D.W:300,s0:a,s1:pos}})};
}
const CORNER_RUN=[['A',0],['A',1],['D',1],['D',0],['E',0],['E',1],['F',1],['F',0]];
function cornerPiece(k,D){const [id,last]=CORNER_RUN[k],run=RUNS.find(r=>r.id===id),solid=run.pieces.filter(p=>p[0]!=='void'),n=last?solid.length:1,p=solid[n-1],l=layoutRun(run,D).list,q=last?l[l.length-1]:l[0];
 return {...q,len:p[1],label:p[0]==='zb'?'ZB 500 × 300':id+String(n).padStart(2,'0')+(p[0]==='cut'?' (dořez '+Math.round(q.x1-q.x0)+')':'')}}
const list=a=>a.length<2?a.join(''):a.slice(0,-1).join(', ')+' a '+a[a.length-1];
const where=v=>Math.abs(v)<.5?'na hraně':mm(Math.abs(v))+(v<0?' mm přes':' mm');
function render2(){
 const {pl}=C,D=pl.dims,g=pl.gaps,all=g.flatMap((q,k)=>[[q.side,k],[q.end,k]]),worst=all.reduce((a,b)=>b[0]<a[0]?b:a),over=Math.max(0,-worst[0]);
 for(const [k] of DIMS){$('fit-'+k).textContent=mm(pl.fits[k]);const i=$('d-'+k);if(document.activeElement!==i)i.value=mm(st[k])}
 $('fit-P').textContent=mm(pl.fits.P);$('use-P').innerHTML=`<strong>${mm(D.P)}</strong>`;
 const out=[],sure=C.house&&C.tech;
 if(C.conflict.length)out.push('<p><strong>Míry desky spolu nesedí.</strong> Nejdřív je oprav v kroku 1, jinak rohy vyjdou špatně.</p>');
 if(!sure)out.push(`<p><strong>Zatím jen orientačně.</strong> ${C.house?'U technické části':'Bez délek stran'} může být každé číslo jinde i o několik centimetrů. Zbývá změřit ${C.missing.map(pair).join(', ')}.</p>`);
 out.push(over<.5?`<p>Zdivo ${mm(D.W)} × ${mm(D.L)} stojí celé na betonu.</p>`:`<p>Zdivo ${mm(D.W)} × ${mm(D.L)} přečnívá přes beton nejvíc o <strong>${mm(over)} mm v rohu ${worst[1]+1}</strong>.${over>LIMIT?' To už je hodně, XPS zeď neunese. Zmenši rozměr, nebo se zeptej statika.':''}</p>`);
 const dP=D.P-DRAWN.P;if(Math.abs(dP)>20)out.push(`<p>Průjezd vychází <strong>${mm(D.P)}</strong> místo ${mm(DRAWN.P)} mm. S uložením 100 mm na každé straně by panely nad ním měly mít asi ${mm(D.P+200)} mm, v poptávce mají 4 400.</p>`);
 $('sum2').innerHTML=out.join('');$('sum2').className='msg'+(over>LIMIT||C.conflict.length?' bad':!sure||over>=.5||Math.abs(dP)>20?' warn':'');
 const seg=(key,label,slack,opts)=>slack>3?`<p style="margin:0 0 4px">${label} zbývá ${mm(slack)} mm. Zdivo dát:</p><div class="seg" data-key="${key}" style="margin-bottom:10px">${opts.map((o,i)=>`<button type="button" data-v="${i-1}" aria-pressed="${st[key]===i-1}" class="${st[key]===i-1?'on':''}">${o}</button>`).join('')}</div>`:'';
 $('align').innerHTML=seg('as','Na délku domu',pl.slackS,['k štítu','na střed','k průjezdu'])+seg('ax','Na šířku',pl.slackX,['k příjezdu','na střed','k HS']);
 $('corners').innerHTML=g.map((q,k)=>`<div class="corner"><h3><span class="no8">${k+1}</span>${cornerPiece(k,D).label}</h3><div class="small">${CORNER[k]}</div>${mini(k,q)}
  <dl><dt>od hrany ${EDGE_END[k]}</dt><dd class="${q.end<-.5?'over':''}">${where(q.end)}</dd><dt>od hrany ${EDGE_SIDE[k]}</dt><dd class="${q.side<-.5?'over':''}">${where(q.side)}</dd>${st.xps?`<dt>od kraje XPS</dt><dd>${mm(q.end+st.xps)} / ${mm(q.side+st.xps)}</dd>`:''}</dl></div>`).join('');
 const Q=R.target(D),d=id=>mm(R.dist(Q[M[id].a],Q[M[id].b]));
 $('check').innerHTML=[['Přední i zadní štít, 1–2 a 4–3','w1'],['Boky domu, 1–4 a 2–3','l1'],['Obě úhlopříčky domu, 1–3 a 2–4','u1'],['Celé boky, 1–8 a 2–7','l3'],['Obě velké úhlopříčky, 1–7 a 2–8','u3'],['Boky technické, 5–8 a 6–7','t1'],['Obě úhlopříčky technické, 5–7 a 6–8','u5']].map(([t,id])=>`<tr><td>${t}</td><td><strong>${d(id)}</strong></td></tr>`).join('');
 const ch=RUNS.map(r=>({r,...layoutRun(r,D)})).filter(q=>q.cut&&Math.abs(q.delta)>.5);
 $('cuts').innerHTML=ch.length?`<table><thead><tr><th>stěna</th><th>výkres</th><th>teď</th></tr></thead><tbody>${ch.map(({r,cut})=>`<tr><td>${r.id} · ${r.name}</td><td>${cut.from}</td><td><strong>${cut.to}</strong>${cut.full?`<br><span class="small">a ${cut.full>0?'+':'−'}${Math.abs(cut.full)} celá</span>`:''}${cut.to>0&&cut.to<50?`<br><span class="small">lépe o celou míň a dva po ${Math.round((590+cut.to)/2)}</span>`:''}</td></tr>`).join('')}</tbody></table><p class="small" style="margin-top:8px">Mění se největší dořez ve stěně. Kusy za ním se posunou i s otvory, které v nich jsou.</p>`:'<p>Rozměry jsou jako na výkresu, kusy i dořezy platí podle stránky <a href="zalozeni-zdiva.html">První řada zdiva</a>.</p>';
}
function mini(k,q){   // true-to-scale corner detail, turned the same way as the main drawing
 const e=.3,w=210,h=128,left=[0,1,4,5].includes(k),top=[0,3,4,7].includes(k),sx=left?1:-1,sy=top?1:-1,X=left?84:w-84,Y=top?56:h-56;
 const ex=X-sx*q.end*e,ey=Y-sy*q.side*e,far=300,o=st.xps*e,r=(x,y,f,s='')=>{const a=Math.min(x,x+sx*far),b=Math.min(y,y+sy*far);return `<rect x="${a}" y="${b}" width="${far}" height="${far}" fill="${f}" ${s}/>`};
 const t=(x,y,v,a)=>`<text x="${x}" y="${y}" text-anchor="${a}" font-size="13" font-weight="700" fill="${v<-.5?'#b8371b':'#26352f'}">${Math.round(v)}</text>`;
 return `<svg viewBox="0 0 ${w} ${h}" aria-hidden="true"><rect width="${w}" height="${h}" fill="#f6f8f5"/>${r(ex-sx*o,ey-sy*o,'#f6e3a8')}${r(ex,ey,'#cfd6d1')}${r(X,Y,'#fff','stroke="#254d3a" stroke-width="2" fill-opacity=".8"')}
 <path d="M${ex} ${top?h-14:14}H${X}M${left?w-14:14} ${ey}V${Y}" stroke="#c0532f" stroke-width="3"/>${t(Math.min(ex*sx,X*sx)*sx-sx*(o+6),top?h-10:19,q.end,left?'end':'start')}${t(left?w-14:14,top?Math.min(ey,Y)-o-5:Math.max(ey,Y)+o+15,q.side,'middle')}</svg>`;
}

// ---- step 3
function words(m){const p=[];if(Math.abs(m.s)>=1.5)p.push(`<strong>${mm(Math.abs(m.s))} mm</strong> ${m.s>0?'dozadu, od předního štítu':'dopředu, k přednímu štítu'}`);
 if(Math.abs(m.x)>=1.5)p.push(`<strong>${mm(Math.abs(m.x))} mm</strong> ${m.x>0?'k HS':'k příjezdu'}`);return p.join(' a ')}
function render3(){
 const {mv,idx,pl}=C,n=Object.keys(st.laid).length,D=pl.dims;
 $('pins').innerHTML=[...Array(8)].map((_,k)=>`<button type="button" data-pin="${k}" aria-pressed="${st.pin.includes(k)}" class="${st.pin.includes(k)?'on':''}">${k+1}</button>`).join('');
 const bad=Object.keys(st.laid).filter(id=>{const c=C.laidCheck[id];return c.sure&&Math.abs(c.diff)>Math.max(8,3*Math.hypot(c.sd,2))});
 let s,cls='';
 if(!mv){const left=GROUPS.dum.filter(k=>!st.laid[k]);s=`<p><strong>${n?'Ještě pár měr.':'Polož rohové tvárnice a změř je.'}</strong> Pro dům stačí 4 strany a jedna úhlopříčka, druhá je kontrola. ${n?'Zbývá '+left.map(pair).join(', ')+'.':`Cíl je ${mm(D.W)} × ${mm(D.L)} mm.`}</p>`;cls=' warn'}
 else if(bad.length){s=`<p><strong>Míry ${list(bad.map(pair))} spolu nesedí.</strong> Přeměř je, než s čímkoli pohneš.</p>`;cls=' bad'}
 else{const c=mv.mv.filter(m=>m.len>TOL);s=c.length?`<p>Stačí pohnout ${c.length===1?'rohem':'rohy'} <strong>${list(c.map(m=>m.k+1))}</strong>. Potom přeměř úhlopříčky znovu.</p>`:'<p><strong>Rohy sedí.</strong> Všechny jsou do 3 mm od přesného obdélníku, můžeš mezi ně natáhnout šňůru.</p>';cls=c.length?' warn':'';
  const pinBad=st.pin.length>1&&c.some(m=>st.pin.includes(m.k));if(pinBad){s+='<p>Rohy, kterými nechceš hýbat, nemají mezi sebou správnou míru. Jeden z nich se pohnout musí.</p>';cls=' bad'}
  if(idx.length<8)s+=`<p>Hodnotím rohy ${list(idx.map(i=>i+1))}. Na ostatní chybí míry.</p>`}
 $('sum3').innerHTML=s;$('sum3').className='msg'+cls;$('movesCard').hidden=!mv||bad.length>0;
 if(mv){const go=mv.mv.filter(m=>m.len>TOL).sort((a,b)=>b.len-a.len),stay=mv.mv.filter(m=>m.len<=TOL).map(m=>m.k+1);
  $('moves').innerHTML=go.map(m=>`<div class="move"><span class="no8">${m.k+1}</span><div>${words(m)}<div class="small">${cornerPiece(m.k,D).label}, ${CORNER[m.k]}</div></div></div>`).join('')+(stay.length?`<p style="margin:${go.length?'10px':'0'} 0 0">${stay.length===1?'Roh':'Rohy'} ${list(stay)} nech být.</p>`:'')}
}

// ---- drawing
const el=(t,a,p,txt)=>{const n=document.createElementNS(NS,t);for(const k in a)n.setAttribute(k,a[k]);if(txt!=null)n.textContent=txt;if(p)p.appendChild(n);return n};
function draw(){
 const svg=$('svg'),w=svg.clientWidth||360,big=w>620;svg.replaceChildren();
 const {pl}=C,D=pl.dims,o=off(),frame=p=>{const q=R.rot(p,pl.th);return [q[0]-pl.x0,q[1]-pl.t]},Q=R.target(D),len=D.L+D.P+D.T;
 const conc=C.conc.map(frame);let ref=Q;
 if(st.step===1){   // against the mean rectangle of the slab, so only its skew is blown up
  const av=(i,a,b)=>(conc[a][i]+conc[b][i])/2,x0=(av(0,0,3)+av(0,4,7))/2,x1=(av(0,1,2)+av(0,5,6))/2,s=[av(1,0,1),av(1,2,3),av(1,4,5),av(1,6,7)];
  ref=[[x0,s[0]],[x1,s[0]],[x1,s[1]],[x0,s[1]],[x0,s[2]],[x1,s[2]],[x1,s[3]],[x0,s[3]]]}
 let dev=0,laidPts=null;
 if(st.step===3){if(C.mv){laidPts=C.mv.mv.map(m=>({k:m.k,d:[-m.x,-m.s],go:m.len>TOL}));dev=Math.max(...C.mv.mv.map(m=>m.len))}}
 else dev=Math.max(...conc.flatMap((p,i)=>[Math.abs(p[0]-ref[i][0]),Math.abs(p[1]-ref[i][1])]));
 const auto=st.step===3?[100,60,30,20,10,5,2,1].find(k=>k*dev<=1100)||1:[30,20,10,5,2,1].find(k=>k*dev<=750)||1,K=st.real?1:auto;
 const slabD=st.step===3?null:conc.map((p,i)=>[ref[i][0]+K*(p[0]-ref[i][0]),ref[i][1]+K*(p[1]-ref[i][1])]);
 const xpsD=slabD&&st.xps?R.inset(slabD,-st.xps):slabD,span=[...(xpsD||Q),...Q];
 const s0=Math.min(...span.map(p=>p[1])),s1=Math.max(...span.map(p=>p[1])),x0=Math.min(...span.map(p=>p[0])),x1=Math.max(...span.map(p=>p[0]));
 const pad=big?46:24,e=(w-2*pad)/(s1-s0),h=(x1-x0)*e+2*pad,P=p=>[pad+(p[1]-s0)*e,pad+(p[0]-x0)*e];
 svg.setAttribute('viewBox',`0 0 ${w} ${h}`);svg.style.height=h+'px';
 const poly=(pts,a)=>el('polygon',{points:pts.map(p=>P(p).map(v=>v.toFixed(1)).join()).join(' '),...a},svg);
 const text=(p,t,a={})=>el('text',{x:p[0],y:p[1],'text-anchor':'middle','dominant-baseline':'central','font-size':12,fill:'#4a5b51','paint-order':'stroke',stroke:'#fff','stroke-width':4,'stroke-linejoin':'round',...a},svg,t);
 el('rect',{width:w,height:h,fill:'#fbfcfa'},svg);
 if(xpsD&&st.xps)for(const b of [0,4])poly(xpsD.slice(b,b+4),{fill:'#f6e3a8',stroke:'#c9a94a','stroke-width':1});
 if(slabD)for(const b of [0,4])poly(slabD.slice(b,b+4),{fill:'#cfd6d1',stroke:'#7f8d84','stroke-width':1});
 if(st.step>1){
  for(const run of RUNS)for(const p of layoutRun(run,D).list){const a=P([p.x0,p.s0]),b=P([p.x1,p.s1]);
   if(p.type==='void'){if(big)text([(a[0]+b[0])/2,(a[1]+b[1])/2],p.code,{'font-size':11,fill:'#147b98',stroke:'none'});continue}
   el('rect',{x:a[0],y:a[1],width:b[0]-a[0],height:b[1]-a[1],fill:p.type==='zb'?'#e6dcf0':p.type==='cut'?'#f5e9c7':'#fff','fill-opacity':.86,stroke:'#7d9083','stroke-width':.7},svg)}
  if(!laidPts)for(let k=0;k<8;k++){const c=cornerPiece(k,D),a=P([c.x0,c.s0]),b=P([c.x1,c.s1]);el('rect',{x:a[0],y:a[1],width:b[0]-a[0],height:b[1]-a[1],fill:'#254d3a','fill-opacity':.9},svg)}
 }
 if(st.step===2){   // red where the wall hangs over the concrete
  const E=[[0,1,'end'],[3,2,'end'],[4,5,'end'],[7,6,'end'],[0,3,'side'],[1,2,'side'],[4,7,'side'],[5,6,'side']];
  for(const [a,b,k] of E){let u=pl.gaps[a][k],v=pl.gaps[b][k];if(u>=-.5&&v>=-.5)continue;let t0=0,t1=1;if(u>=0)t0=u/(u-v);if(v>=0)t1=u/(u-v);
   const at=t=>P([Q[a][0]+(Q[b][0]-Q[a][0])*t,Q[a][1]+(Q[b][1]-Q[a][1])*t]),m=at(t0),n=at(t1);el('line',{x1:m[0],y1:m[1],x2:n[0],y2:n[1],stroke:'#b8371b','stroke-width':big?5:3.5,'stroke-linecap':'round'},svg)}
 }
 const arrows=[];
 if(st.step===3&&laidPts){
  for(const l of laidPts){const c=cornerPiece(l.k,D),dx=l.d[0]*K,ds=l.d[1]*K,a=P([c.x0+dx,c.s0+ds]),b=P([c.x1+dx,c.s1+ds]),g=P(Q[l.k]),f=P([Q[l.k][0]+dx,Q[l.k][1]+ds]);
   el('rect',{x:a[0],y:a[1],width:b[0]-a[0],height:b[1]-a[1],fill:l.go?'#f0a07f':'#254d3a','fill-opacity':.85,stroke:l.go?'#c0532f':'#254d3a','stroke-width':1.5},svg);
   const q=Math.hypot(g[0]-f[0],g[1]-f[1]);if(l.go&&q>4)arrows.push(()=>{const u=[(g[0]-f[0])/q,(g[1]-f[1])/q],z=Math.min(8,q);el('line',{x1:f[0],y1:f[1],x2:g[0],y2:g[1],stroke:'#8c2f12','stroke-width':2.5},svg);
    el('path',{d:`M${g[0]} ${g[1]}l${-u[0]*z-u[1]*z*.55} ${-u[1]*z+u[0]*z*.55}l${u[1]*z*1.1} ${-u[0]*z*1.1}z`,fill:'#8c2f12'},svg)})}
 }
 const anchor=st.step===1?(st.over?xpsD:slabD):Q;
 if(st.step!==2){   // tape lines
  const set=st.step===1?'slab':'laid',shift={l3:-1,l4:1},far=big?20:9,ids=R.MEAS.map(m=>m.id).filter(id=>!'u5u6'.includes(id)||id===active||st[set][id]);
  for(const id of ids.sort((a,b)=>(a===active)-(b===active))){
   const on=id===active,v=st[set][id],y=(shift[id]||0)*far,a=P(anchor[M[id].a]),b=P(anchor[M[id].b]);a[1]+=y;b[1]+=y;
   if(st.step===3&&!v&&!on)continue;
   el('line',{x1:a[0],y1:a[1],x2:b[0],y2:b[1],stroke:on?'#c0532f':v?'#147b98':'#8d9b92','stroke-width':on?4:v?2:1.2,opacity:st.step===3&&!on?.35:1,...(v||on?{}:{'stroke-dasharray':'4 4'})},svg);
   if((big&&v&&st.step===1)||on){const long='u3u4'.includes(id),u=id[0]==='u'?(long?.86:.3):.5,q=[a[0]+(b[0]-a[0])*u,a[1]+(b[1]-a[1])*u];text(q,v?shown(v):pair(id),{fill:on?'#8c2f12':'#0f5f76','font-weight':700,'font-size':on?14:12})}
   const hit=el('line',{x1:a[0],y1:a[1],x2:b[0],y2:b[1],stroke:'transparent','stroke-width':16,style:'cursor:pointer'},svg);
   hit.addEventListener('click',()=>{const n=$(set+'-'+id);if(!n)return;const d=n.closest('details');if(d)d.open=true;n.focus({preventScroll:true});n.scrollIntoView({block:'center',behavior:'smooth'})})}
 }
 const r=big?12:9,mid=[0,0,1,1,0,0,1,1];
 for(let k=0;k<8;k++){const p=P(anchor[k]),sx=mid[k]?1:-1,sy=SIDE[k]==='k HS'?1:-1,inX=(k>1&&k<6)?0:sx*r*.9,c=st.step===3?[p[0]-sx*(k<4?r*2.6:Math.min(r*2.6,D.T*e/2-r*1.1)),p[1]-sy*r*2.3]:[p[0]+inX,p[1]+sy*r*1.05];
  c[0]=Math.min(w-r-1,Math.max(r+1,c[0]));c[1]=Math.min(h-r-1,Math.max(r+1,c[1]));
  const lit=active&&(M[active].a===k||M[active].b===k);el('circle',{cx:c[0],cy:c[1],r,fill:lit?'#c0532f':'#254d3a'},svg);text(c,k+1,{fill:'#fff',stroke:'none','font-weight':700,'font-size':big?13:11})}
 arrows.forEach(f=>f());
 if(big){const cx=P([0,D.L/2])[0],yT=P([D.W*.5,0])[1];text([cx,13],'příjezd');text([cx,h-12],'HS a terasa');text([13,yT],'přední štít (FIX)',{transform:`rotate(-90 13 ${yT})`});text([P([0,D.L+D.P/2])[0],yT],'průjezd');text([P([0,len-D.T/2])[0],yT],'technická',{transform:`rotate(-90 ${P([0,len-D.T/2])[0]} ${yT})`})}
 $('cap').textContent=st.step===3&&!laidPts?'Tmavě jsou rohové tvárnice.':K>1?`Odchylky jsou v obrázku ${K}× zvětšené.`:'Skutečné měřítko.';
 $('zoom').hidden=(st.step===3&&!laidPts)||auto===1;$('zoom').textContent=st.real?'Zvětšit odchylky':'Skutečné měřítko';
}

// ---- wiring
function update(){C=calc();save();hints();summary1();render2();render3();draw()}
function go(n,scroll){st.step=n;active=null;document.querySelectorAll('[data-step]').forEach(b=>{const on=+b.dataset.step===n;b.classList.toggle('on',on);b.setAttribute('aria-selected',on)});
 document.querySelectorAll('[data-panel]').forEach(p=>p.hidden=+p.dataset.panel!==n);update();if(scroll)scrollTo({top:0})}
C=calc();
document.querySelectorAll('[data-group]').forEach(h=>fields(h,h.closest('[data-panel]').dataset.panel==='1'?'slab':'laid'));
buildDims();$('xps').value=st.xps;
document.querySelectorAll('[data-step]').forEach(b=>b.addEventListener('click',()=>go(+b.dataset.step)));
document.querySelectorAll('[data-go]').forEach(b=>b.addEventListener('click',()=>go(+b.dataset.go,true)));
document.querySelectorAll('#over button').forEach(b=>b.addEventListener('click',()=>{st.over=+b.dataset.v;update()}));
$('xps').addEventListener('input',e=>{const v=parseInt(e.target.value,10);if(v>=0&&v<=400){st.xps=v;update()}});
$('xps').addEventListener('blur',e=>{e.target.value=st.xps});
$('diagYes').addEventListener('click',()=>{st.diag=1;update()});
$('diagNo').addEventListener('click',()=>{st.diag=1;swap('u1','u2');swap('u3','u4');update()});
$('asDrawn').addEventListener('click',()=>{st.W=DRAWN.W;st.L=DRAWN.L;st.T=DRAWN.T;update()});
$('asSlab').addEventListener('click',()=>{for(const k of ['W','L','T'])st[k]=Math.floor(C.pl.fits[k]/5)*5;st.ax=st.as=0;update()});
$('align').addEventListener('click',e=>{const b=e.target.closest('button');if(b){st[b.parentNode.dataset.key]=+b.dataset.v;update()}});
$('pins').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const k=+b.dataset.pin;st.pin=st.pin.includes(k)?st.pin.filter(i=>i!==k):[...st.pin,k];update()});
$('zoom').addEventListener('click',()=>{st.real=st.real?0:1;save();draw()});
$('share').addEventListener('click',async e=>{const u=location.origin+location.pathname+'#m='+encodeURIComponent(JSON.stringify(st)),b=e.currentTarget;
 try{await navigator.clipboard.writeText(u);b.textContent='Zkopírováno';setTimeout(()=>{b.textContent='Zkopírovat odkaz s mírami'},2000)}catch(x){prompt('Odkaz s mírami:',u)}});
$('reset').addEventListener('click',()=>{if(!confirm('Smazat zadané míry a začít znovu s úhlopříčkami ze zprávy?'+(cloud&&cloud.status==='ok'?' Smažou se i na webu, starší stav zůstane v listu Míry.':'')))return;st=fresh();for(const s of ['slab','laid'])fill(s,Object.keys(M));$('xps').value=st.xps;go(1,true)});
let lastW=0;new ResizeObserver(()=>{const w=$('svg').clientWidth;if(w!==lastW){lastW=w;draw()}}).observe($('svg'));
go(st.step);

// ---- saving to the house spreadsheet
(function(){
 const S=window.RohyUloziste,api=()=>window.DUM_TEST===true||/\.github\.io$/i.test(location.hostname)?window.DUM_API||'':'';
 const m=/(?:^#|&)k=([^&]+)/.exec(location.hash);if(m)history.replaceState(null,'',location.pathname+location.search);
 let id='';try{id=localStorage.getItem('hajek-rohy-zarizeni')||Math.random().toString(36).slice(2,6);localStorage.setItem('hajek-rohy-zarizeni',id)}catch(e){}
 const phone=/iPhone|iPad|Android|Mobi/.test(navigator.userAgent),device=(phone?'telefon':'počítač')+(id?' '+id:'');
 const when=t=>{const d=new Date(t);if(isNaN(d))return '';const h=d.toLocaleTimeString('cs-CZ',{hour:'2-digit',minute:'2-digit'});return d.toDateString()===new Date().toDateString()?' v '+h:' '+d.toLocaleDateString('cs-CZ')+' v '+h};
 const TEXT={off:['','Míry jsou zatím jen v tomhle zařízení.','Ukládat na web'],wait:['wait','Odesílám na web…',''],busy:['wait','Odesílám na web…',''],ok:['ok','Uloženo na webu','Další zařízení'],
  offline:['wait','Bez spojení. Míry drží tohle zařízení a odešlou se samy.',''],key:['bad','Klíč neplatí nebo už vypršel. Vlož nový odkaz.','Vložit odkaz'],owner:['bad','Tenhle klíč umí míry jen číst. Vlož svůj odkaz s plným přehledem.','Vložit odkaz'],
  setup:['wait','Ukládání na web ještě není zapnuté. Míry drží tohle zařízení.','']};
 let state='off';
 const show=(s,at)=>{state=s;const [dot,text,btn]=TEXT[s];$('sync').hidden=!api();$('syncDot').className=dot;$('syncText').textContent=text+(s==='ok'?when(at)+'.':'');$('syncBtn').textContent=btn;$('syncBtn').hidden=!btn;
  if(s==='ok')$('syncForm').hidden=true;else $('syncMore').hidden=true};
 const set=n=>{st=clean({...n,step:st.step,real:st.real});try{localStorage.setItem(KEY,JSON.stringify(st))}catch(e){}
  for(const s of ['slab','laid'])fill(s,Object.keys(M));if(document.activeElement!==$('xps'))$('xps').value=st.xps;update()};
 $('syncBtn').addEventListener('click',()=>{const p=$(state==='ok'?'syncMore':'syncForm');p.hidden=!p.hidden;if(!p.hidden&&p.id==='syncForm')$('syncKey').focus()});
 $('syncForm').addEventListener('submit',e=>{e.preventDefault();const ok=cloud.connect($('syncKey').value);$('syncNote').textContent=ok?'Připojuji…':'Tohle není celý odkaz ani klíč.';if(ok)$('syncKey').value=''});
 $('syncOff').addEventListener('click',()=>cloud.disconnect());
 $('syncLink').addEventListener('click',async e=>{const b=e.currentTarget,u=cloud.link(location.origin+location.pathname);try{await navigator.clipboard.writeText(u);b.textContent='Zkopírováno';setTimeout(()=>{b.textContent='Zkopírovat odkaz do telefonu'},2000)}catch(x){prompt('Odkaz do telefonu:',u)}});
 // navstevy.js (deferred) knows the address of the web app, so wait for it
 addEventListener('DOMContentLoaded',()=>{
  let store=null;try{store=localStorage}catch(e){}
  cloud=S.start({api,store,fresh:()=>clean(fresh()),get:()=>st,set,show,device});
  if(m)cloud.connect(m[0]);else cloud.pull();
  addEventListener('online',()=>cloud.pull());addEventListener('pagehide',()=>cloud.leave());
  document.addEventListener('visibilitychange',()=>document.visibilityState==='hidden'?cloud.leave():cloud.pull())});
})();
})();
