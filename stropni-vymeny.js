// Strop nad schodištěm. Lokální výřez, geometrie v mm v pořadí s, x, výška.
// Profily, průřezy, výšky a řezy panelů slouží pouze k porovnání uložení.
(()=>{
const root=document.getElementById('vymeny'), $=id=>root.querySelector('#vz'+id), c=$('draw'),g=c.getContext('2d'),d=document.createElement('canvas'),dc=d.getContext('2d',{alpha:true}), PI=Math.PI, sin=Math.sin,cos=Math.cos,clamp=(n,a,b)=>Math.max(a,Math.min(n,b)),rows=(sel)=>Array.from(root.querySelectorAll(sel));
let w=0,h=0,mode=0,sep=50,yaw=-.5,el=.25,drag=null,quick=false,raf=0,labels=true,showPanels=false,variant=0,asModel=false,pal;

// 0 až 4 dvě zdi, 5 až 8 pohledy na závěsy, 9 přímá výměna, 10–12 monolit.
const preset=[[-.36,.218,62],[-.44,.125,0],[0,0,0],[0,PI/2,0],[0,PI/2,0],
 [PI+.39,.74,90],[PI-.44,.54,78],[PI+.42,.56,70],[0,PI/2,0],[PI-.36,.28,60],[-.62,.92,72],null,[-.42,.65,82]];
let seat=2,loadCase=0;
const flat=()=>mode===8 || mode===11 || (mode>=2 && mode<=4);
// Čelo A05 s výřezem začíná na s = 5150, celé čelo na s = 4445.
const beamStart=()=>variant===3?4445:5150;
const beamReach=()=>variant===3?'1 505 mm':'800 mm';
// D1.1 oproti FOOTING v index.html. Ani jedna varianta není zaměřením.
const footingStrip=()=>asModel?{end:7150,x:5180}:{end:7230,x:5150};
const mix=(a,b,f)=>a.map((v,i)=>Math.round(v+(b[i]-v)*f)),rgb=a=>'rgb('+a.join(',')+')';
function color(s){
 const t=document.createElement('span');t.style.color=s;root.appendChild(t);
 const clr=getComputedStyle(t).color;t.remove();
 dc.fillStyle=clr;dc.fillRect(0,0,1,1);return Array.from(dc.getImageData(0,0,1,1).data).slice(0,3)
}
function theme(){
 const bg=color('var(--background)'),fg=color('var(--foreground)'),p=(i)=>color('var(--viz-series-'+i+')');
 const dark=bg[0]+bg[1]+bg[2]<380,light=dark?fg:bg,shade=dark?bg:fg;
 pal={bg,fg,shade,light,dark,wall:p(1),steel:p(2),tie:p(3),found:p(4),mono:p(5),timber:mix(mix(p(2),shade,.25),light,.57),gray:mix(shade,light,.72),concrete:mix(shade,light,.88),slab:mix(mix(p(1),shade,.32),light,.77),dim:mix(fg,bg,.22),call:mix(p(2),fg,.42)};
}
let shapes,marks;
function shape(P,faces,col){shapes.push([P,faces,col])}
const faces=[[0,1,2,3],[4,7,6,5],[0,4,5,1],[1,5,6,2],[2,6,7,3],[3,7,4,0]];
function box(a,b,x,y,z,t,col){shape([[a,x,z],[b,x,z],[b,y,z],[a,y,z],[a,x,t],[b,x,t],[b,y,t],[a,y,t]],faces,col)}
function poly(points,bot,top,col){
 const f=points.map((a,i)=>i),n=f.length;
 shape([...points.map(p=>[...p,bot]),...points.map(p=>[...p,top])],[f,f.map(a=>a+n),...f.map((a,i)=>[i,(i+1)%n,n+(i+1)%n,n+i])],col)
}
function tag(a,x,z,s,side,c,priority=0){marks.push({p:[a,x,z],s,side,c,priority})}
function duct(s,x0,x1,z,col,notch=false){
 const dark=mix(pal.shade,col,.17),C=5;
 if(!notch)box(s,s+1160,x0+5,x1-5,z,z+320,col)
 else{
  const loop=[[4445,x0+5],[5605,x0+5],[5605,5220],[5150,5220],[5150,5700],[5605,5700],[5605,x1-5],[4445,x1-5]];
  const plane=[[0,1,2,3],[0,3,4,7],[7,4,5,6]];
  const ff=plane.concat(plane.map(f=>f.map(k=>k+8)),loop.map((_,i)=>[i,(i+1)%8,(i+1)%8+8,i+8]));
  shape([...loop.map(p=>[...p,z]),...loop.map(p=>[...p,z+320])],ff,col)
 }
 for(let x of [x0,x1]){
  let k=x===x0?1:-1;
  for(let i=0;i<C;i++){
   let a=s+232*i,b=a+232,mid=a+116;
   let P=[],Q=[],f=[],v=[];
   for(let j=0;j<20;j++){
    const A=j*PI/10+PI/20,u=cos(A),t=sin(A),fact=1/Math.max(Math.abs(u),Math.abs(t));
    P.push([mid+116*u*fact,x,z+160+t*160*fact],[mid+87*u,x,z+160+119*t])
    Q.push([mid+87*u,x,z+160+119*t],[mid+87*u,x+5*k,z+160+119*t]);
    let m=j*2,n=(m+2)%40;f.push([m,n,n+1,m+1]);v.push(m+1)
   }
   shape(P,f,col);shape(Q,f,mix(col,dark,.44));shape(Q,[v],dark)
  }
 }
}
let pr,sc;
function model(){
 const {wall,steel,tie,gray,concrete,slab,shade,light,timber,mono}=pal,
  cast=variant===3,open=mode===10||mode===12,hang=mode===12&&seat!==0,
  room=mode===1,all=mode===0||mode===5,plan=mode===8,dark=mix(shade,gray,.09),tile=mix(shade,light,.32),
  show=showPanels||room||plan,base=2925,level=base+(room||plan?0:sep*(mode===5?16:mode===0?10:12)),
  long=mix(gray,light,.37),ash=mix(timber,gray,.42);
 shapes=[];marks=[];
 function support(seven){
  const a=seven?5950:7390,b=seven?6200:7630,end=seven?6750:8000,
   color=seven?wall:steel,crown=mix(color,shade,.18),units=mix(color,light,.45);
  if(room)box(a,b,5100,end,0,2420,mix(concrete,light,.5))
  else{
   box(a+5,b-5,5105,end-5,5,2416,mix(units,shade,.34));
   for(let j=0;j<10;j++)for(let d=5100-(j%2?277:0);d<end-10;d+=554)
    box(a,b,Math.max(d,5100)+3,Math.min(end,d+554)-3,242*j+3,242*(j+1)-3,units)
  }
  box(a,b,5100,end,2420,2640,room?gray:crown)
  box(a,b,5270,end,2640,2855,room?gray:crown)
 }
 function beam(){
  const web=mix(tie,shade,.22),s=beamStart();
  box(s,7600,5108,5228,2640,2665,tie)
  box(s,7600,5155,5181,2665,2830,web)
  box(s,7600,5108,5228,2830,2855,tie)
  box(s,7230,5115,5215,2855,2925,mix(tie,light,.49))
 }
 // Symbolická výměna v tloušťce stropu. Rozměry plechů nejsou návrhem.
 function suspended(twoEnds){
  const web=mix(tie,shade,.12);
  box(4466,7214,5078,5232,2900,2925,tie);
  box(4456,7224,5211,5232,2925,3245,web);
  box(4469,7211,5180,5232,3225,3245,tie);
  const ends=[[4242,4481,4455,4481]];
  if(twoEnds)ends.push([7199,7438,7199,7225]);
  for(const [a,b,u,v] of ends){
   box(u,v,4922,5232,2900,3245,web);
   box(a,b,4922,5232,3245,3275,tie);
  }
 }
 function infill(near){
  duct(4490,near,5175,level,slab);
  box(5650,6030,near,5175,level,level+320,ash);
  duct(6030,near,5175,level,slab);
 }
 function chimney(z,top){
  const casing=mix(timber,shade,.39);
  box(5200,5600,5270,5650,z,top,casing)
  box(5200,5600,5270,5650,top,top+9,mix(casing,light,.27))
  const pp=[];for(let i=0;i<32;i++)pp.push([5400+119*cos(i*PI/16),5460+119*sin(i*PI/16),top+11])
  shape(pp,[pp.map((v,i)=>i)],dark)
 }
 function hearth(){
  const flame=mix(steel,light,.12),inner=mix(steel,light,.46);
  box(4200,5200,5250,6250,240,2590,dark)
  box(5200,5950,5250,6050,240,2590,dark)
  box(4200,5950,5250,6050,2640,2890,mix(gray,light,.57))
  box(4200,5200,6050,6250,2640,2890,mix(gray,light,.57))
  box(4230,5950,5280,6050,2590,2640,dark)
  box(4230,5200,6050,6250,2590,2640,dark)
  const joint=mix(tile,shade,.5),cl=mix(tile,light,.06);
  for(let j=0;j<4;j++){
   let z1=293+j*575,z2=z1+569
   for(let x=5250;x<6250;x+=500)box(4194,4200,x+3,x+497,z1,z2,mix(tile,light,.016*(j%3)))
   for(let [a,b] of [[4200,4505],[4505,5105],[5105,5705],[5705,5950]])
    box(a+3,b-3,5244,5250,z1,z2,mix(tile,light,.012*((j+a)%3)))
  }
  box(5105,5705,5234,5244,290,670,joint)
  box(5113,5697,5231,5234,298,663,mix(cl,gray,.21))
  box(5370,5440,5227,5231,630,645,dark)
  box(4180,4193,5230,5852,685,1122,dark)
  box(4180,4520,5230,5244,685,1122,dark)
  box(4176,4180,5230,5825,719,1089,mix(dark,shade,.8))
  box(4177,4495,5226,5230,719,1089,mix(dark,shade,.8))
  for(let side of [0,1]){
   const base=side?4210:5260,fin=side?4480:5810,loc=side?5222:4173;
   const p=(u,v,t)=>side?[u,t,v]:[t,u,v];
   for(let i=0;i<(side?4:9);i++){
    const u=base+12+60*i,ht=[99,180,118,225,164,103,198,154,92][i];
    let a=p(u,772,loc),b=p(Math.min(fin,u+75),772,loc),c=p(u+28,770+ht,loc),m=p(u+15,779+ht*.42,loc-1);
    shape([a,b,c,m],[[0,1,3],[1,2,3],[0,2,3]],flame)
    shape([p(u+2,780,loc-3),p(Math.min(fin,u+49),780,loc-3),p(u+32,776+ht*.57,loc-3)],[[0,1,2]],inner)
   }
  }
  box(4170,4173,5260,5790,744,781,mix(flame,shade,.45))
  box(4200,4480,5219,5221,744,781,mix(flame,shade,.45))
 }
 function stairs(){
  const a=room?mix(concrete,light,.58):mix(concrete,shade,.026)
  box(5570,6200,6750,6850,240,1380,a)
  const riser=room?mix(timber,shade,.21):cast?mix(mono,shade,.12):gray;
  const surface=cast&&!room?mix(mono,light,.33):timber;
  // U monolitu jsou oba běhy i podesta zakresleny bez podlahových vrstev.
  const rise=cast?(base+320-240)/18:3155/18;
  for(let j=0;j<6;j++){
    const z=240+rise*(j+1),x=5250+j*1600/6;
    box(6202,7382,x,x+1600/6,Math.max(240,z-285),z-31,riser)
    box(6202,7386,x-16,x+1600/6,z-31,z,mix(surface,light,j%2*.07))
  }
  function tread(pts,j){
   const z=240+rise*j;poly(pts,z-282,z-30,riser);poly(pts,z-30,z,surface)
  }
  for(let j=0;j<4;j++){
   let a=j*PI/8,b=a+PI/8,v=u=>{let k=Math.min(1190/Math.max(cos(u),.0001),1150/Math.max(sin(u),.0001));return[6200+k*cos(u),6850+k*sin(u)]};
   tread([[6200,6850],v(a),...(j===1?[[7390,8000]]:[]),v(b)],j+7);
  }
  for(let j=0;j<2;j++){let s=6200-j*315;tread([[s-315,6850],[s,6850],[s,8000],[s-315,8000]],11+j)}
  if(cast){
   // Zpáteční rameno podle půdorysu 2. NP. Poslední stupeň navazuje na podestu.
   const edge=u=>{
    const k=Math.min(1120/Math.max(sin(u),.0001),1150/Math.max(cos(u),.0001));
    return [5570-k*sin(u),6850+k*cos(u)];
   };
   for(let j=0;j<4;j++)tread([[5570,6850],edge(j*PI/8),...(j===1?[[4450,8000]]:[]),edge((j+1)*PI/8)],13+j);
   for(let j=0;j<2;j++){
    const x=6850-j*300;
    tread([[4450,x-300],[5570,x-300],[5570,x],[4450,x]],17+j);
   }
   return;
  }
  const P=[[5250,236],[6850,1288],[6850,1040],[5250,0]];
  shape([...P.map(q=>[7290,...q]),...P.map(q=>[7384,...q])],faces,mix(gray,shade,.3))
 }

 if(variant===1||variant===2){
  const first=mode===6,second=mode===7,unit=mix(wall,light,.52),cap=mix(wall,shade,.17);
  function wallUnit(is7){
   const low=room?0:all?1400:1810;
   const a=is7?5100:5200,b=is7?(second?5950:6750):5950;
   const f=(u,v,l,h,c,inset=0)=>is7?box(5950+inset,6200-inset,u,v,l,h,c):box(u,v,6050+inset,6250-inset,l,h,c);
   const top=!is7&&variant===2?3045:2878;
   if(room){f(a,b,low,top,mix(concrete,light,.36));return}
   const count=all?6:4,dh=(2680-low)/count
   f(a+4,b-4,low+4,2677,mix(unit,shade,.34),4)
   for(let j=0;j<count;j++)for(let u=a-(j%2?282:0);u<b-6;u+=566){
    f(Math.max(a,u)+3,Math.min(b,u+566)-3,low+dh*j+3,low+dh*(j+1)-3,unit)
   }
   f(a,b,2680,top,cap)
  }
  function header(is1){
   const co=is1?steel:tie,web=mix(co,shade,.13),hi=mix(co,light,.21),
    a=is1?4440:5150,b=is1?5635:7240,x=is1?6145:5115,y=is1?6245:5220,
    jointA=is1?4436:7235,jointB=is1?4444:7244;
   box(a,b,x,y+14,2878,2925,co)
   box(a,b,y,y+14,2925,3210,web)
   box(a,b,y-2,y+15,3191,3215,co)
   box(jointA,jointB,x-16,y+14,2879,3247,web)
   box(is1?4290:7235,is1?4444:7385,x-16,y+14,3245,3280,hi)
  }
  if(plan){
   const c=mix(timber,light,.24)
   for(let i=0;i<6;i++)box(6200,7390,5250+i*266.67,5250+(i+1)*266.67-2,1070+i*55,1110+i*55,c)
   for(let i=0;i<2;i++)box(4445,5570,6255+300*i,6553+300*i,1370-i*55,1410-i*55,c)
   box(7390,7540,5320,6980,200,1300,gray)
  }

  if(room){
   box(3780,7880,4410,8070,-150,0,gray)
   box(3780,7880,4410,8070,0,240,mix(concrete,shade,.09))
   for(let i=0;i<19;i++)box(3780,7880,4410+196*i,Math.min(4410+196*(i+1)-1,8070),237,241,mix(timber,light,.39+.033*(i%3)))
   box(3850,5200,4900,6100,241,253,mix(gray,shade,.35))
   hearth();stairs();wallUnit(true);wallUnit(false)
   box(7390,7540,5320,8000,240,2924,mix(concrete,light,.55))
   box(7390,7880,5170,5320,240,2900,mix(concrete,light,.51))
   box(4200,5950,5250,6050,2890,2924,gray)
   box(4200,5200,6050,6250,2890,2924,gray)
   tag(7520,5170,1350,'Koupelna',-1,gray,1)
   tag(6790,5250,410,'Schodiště',-1,timber)
   tag(6100,5100,1780,'P7',-1,wall)
   tag(4220,5225,900,'Rohové sklo',1,steel)
   tag(5410,5227,475,'Čištění|komína',-1,tie,1)
   tag(4800,4450,3050,'Strop',1,gray)
  }
  // Přímá výměna. Obě závěsné patky jsou nad sousedními dlouhými panely.
  if(variant===2){
   const detail=mode===9,near=detail?4490:room?4450:4090,far=detail?5660:7030;
   duct(3275,near,far,base,long);
   duct(7245,near,far,base,long);
   suspended(true);
   if(!detail){
    // Podesta kolem komína, její nosná konstrukce se řeší samostatně.
    box(4445,5150,5232,6250,3045,3245,concrete);
    box(5150,5950,5700,6250,3045,3245,concrete);
    box(5650,5950,5232,5700,3045,3245,concrete);
    chimney(room?2890:2010,3540);
    if(!room)wallUnit(false);
   }
   if(show){
    infill(near);
    if(room)return;
    tag(5060,5020,level+320,'A05',1,slab);
    tag(5850,4760,level+320,'A07',-1,ash,1);
    tag(6660,4680,level+320,'A06',-1,slab);
   }
   tag(3810,5080,3245,'A04',1,gray);
   tag(7860,5130,3245,'A08',-1,gray);
   tag(4350,5190,3275,'Závěs',1,tie,1);
   tag(7350,5190,3275,'Závěs',-1,tie,1);
   tag(5970,5232,3150,'Výměna',-1,tie);
   if(!detail){
    tag(4790,6030,3245,'Podesta',1,concrete);
    tag(5635,6250,2190,'P9',-1,wall);
    tag(5410,5630,3520,'Komín',-1,gray,1);
   }
   return;
  }
  if(room){
   box(3770,4435,4450,6510,2925,3245,long)
   duct(4445,4450,6245,2925,concrete,true)
   duct(5650,4450,5215,2925,concrete)
   box(5605,5650,4450,5215,2925,3245,long)
   box(6810,7245,4450,5215,2925,3245,ash)
   box(7245,7880,4450,6470,2925,3245,long)
   chimney(2890,3380)
   header(true);header(false)
   return
  }
  if(!second)wallUnit(false)
  if(!first)wallUnit(true)
  if(!second)duct(3275,first?5010:4090,first?6560:7030,base,long)
  if(!first)duct(7245,second?4190:4090,second?5640:7030,base,long)
  if(!second)header(true)
  if(!first)header(false)
  chimney(first||second?1790:1400,plan?3340:all?3500:3460)
  if(show){
   if(!second)duct(4445,first?5000:4090,6245,level,slab,true)
   else box(5150,5605,4190,5220,level,level+320,slab)
   if(!first){
    duct(5650,second?4190:4090,5215,level,slab)
    box(6810,7245,second?4190:4090,5215,level,level+320,ash)
   }
  }
  if(plan)return
  if(all){
   if(show){
    tag(4790,5260,level+320,'A05',1,slab)
    tag(6350,4650,level+320,'A06',-1,slab,1)
    tag(7020,4680,level+320,'Pás A07',-1,ash,1)
   }
   tag(3990,5480,3245,'A04',1,gray,1)
   tag(8010,5350,3245,'A08',-1,gray,1)
   tag(4840,6259,3075,'VM1',1,steel)
   tag(6690,5234,3080,'VM2',-1,tie)
   tag(5500,6250,2040,'P9',1,wall)
   tag(6100,6750,2070,'P7',-1,wall)
   tag(5340,5650,3320,'Komín',1,gray,1)
  }
  if(first){
   if(show)tag(4900,5950,level+320,'Podesta A05',-1,slab)
   tag(5480,5650,3230,'Komín',-1,gray,1)
   tag(3720,5970,3245,'A04',1,gray)
   tag(4350,6200,3280,'Závěs',1,steel,1)
   tag(4870,6259,3070,'VM1',1,steel)
   tag(5535,6250,2260,'P9 · 200 mm',-1,wall)
   tag(5570,6250,2760,'ŽB práh',-1,wall,1)
  }
  if(second){
   if(show){
    tag(5330,4640,level+320,'Část A05',1,slab,1)
    tag(6280,4620,level+320,'A06',1,slab)
    tag(7055,4740,level+320,'Pás A07',-1,ash,1)
   }
   tag(7970,5060,3245,'A08',-1,gray)
   tag(7320,5170,3280,'Závěs',-1,tie,1)
   tag(6590,5234,3060,'VM2',-1,tie)
   tag(6060,5950,2160,'P7 · 250 mm',1,wall)
   tag(show?5720:5520,5234,3070,'Přesah ke|komínu',1,tie,1)
  }
  return;
 }
 if(!open){
  box(3790,7910,4480,8070,-150,0,gray)
  box(3790,7910,4480,8070,0,240,mix(concrete,shade,.09))
  if(room)for(let i=0;i<19;i++)box(3790,7910,4480+190*i,Math.min(4480+190*(i+1)-1,8070),237,241,mix(timber,light,.41+.03*(i%3)))
  box(3850,5200,4900,6100,241,253,mix(gray,shade,.35))
  hearth();
  box(5200,5950,6050,6250,240,2878,mix(concrete,light,.27))
 }
 stairs();support(true);
 if(mode===12){
  duct(3275,4340,6400,base,long);
  duct(7245,4340,6400,base,long);
  // Pouze bližší noha R1, druhá je za hranicí výřezu.
  box(4295,4435,4570,4710,3245,3575,pal.found);
 }
 if(hang){
  box(7390,7540,5320,8000,240,2860,concrete);
  if(seat===1)box(5950,6200,5100,5270,2640,2900,mix(wall,shade,.18));
  suspended(seat===2);
 }else{
  support(false);beam();
 }
 if(cast){
  // Podesta je součástí ramene. V místě komína zůstává volný prostup.
  const fill=room?concrete:mono;
  const front=hang?5248:5228;
  box(4445,5150,front,6250,3045,3245,fill);
  box(5150,5650,5700,6250,3045,3245,fill);
  box(5650,6075,front,6250,3045,3245,fill);
  // Schématické napojení na korunu P7 za uložením VM2.
  box(5950,6200,5270,6250,2855,3045,room?gray:mix(wall,shade,.18));
 }
 if(room)box(7630,7910,5170,5320,240,2860,mix(concrete,light,.51))
 chimney(open?1920:2890,cast?3590:show?3480:3270);
 if(show&&hang)infill(4400);
 else if(show){
  const near=room?4580:4400;
  duct(4445,near,cast?5215:6245,level,slab,!cast)
  duct(5650,near,5215,level,slab)
  box(5605,5650,near,5215,level,level+320,long)
  box(6810,7245,near,5215,level,level+320,ash)
  if(!open){
   duct(7245,near,room?7040:8100,base,long)
   box(3790,4435,near,6810,base,base+320,long)
   if(!room)tag(7820,near,base+180,'Panel A08',-1,gray)
  }
  if(!cast){
   const c1=mix(gray,shade,.32)
   box(4438,5635,6145,6255,2878,2925,c1)
   box(4438,5635,6245,6258,2925,3210,c1)
   box(4436,4444,6130,6255,2880,base+323,c1)
   box(4290,4444,6130,6255,base+320,base+349,c1)
  }
 }
 if(open){
  if(mode===12){
   tag(3680,5230,3245,'A04',1,gray);
   tag(7960,5030,3245,'A08',-1,gray);
   tag(4365,4640,3575,'R1 · krov',1,pal.found);
   if(hang){
    tag(4350,5190,3275,'Závěs',1,tie,1);
    if(seat===2)tag(7350,5190,3275,'Závěs',-1,tie,1);
    else tag(7100,5160,2940,'Přesah',-1,tie);
   }
   if(show)tag(hang?5840:7027,4550,level+320,'A07',-1,ash,1);
  }
  if(!hang)tag(7510,5100,1420,'Zeď u|koupelny',-1,steel);
  tag(6030,5120,2140,hang&&seat===2?'Zeď pod|podestou':'Společná|zeď',-1,wall);
  tag(4830,5900,3245,'Podesta',1,mono);
  tag(5380,5460,3590,'Komín',1,gray,1);
  tag(4950,7030,2770,'Schody',1,mono,1);
  tag(6560,5110,hang?2910:2720,hang?'Výměna':'Nosník',-1,tie);
  if(show){
   tag(4820,4830,level+320,'A05',1,slab);
   tag(hang?6610:6280,4750,level+320,'A06',-1,slab,1);
  }
  return;
 }
 tag(7510,5100,1460,cast?'Zeď u|koupelny':room?'P6':'P6 · 240 mm',-1,steel)
 tag(6075,5100,1460,cast?'Společná|zeď':room?'P7':'P7 · 250 mm',1,wall)
 tag(6660,5148,2740,cast?'Nosník':'VM2',-1,tie)
 tag(6760,5240,400,'Schody',-1,timber)
 tag(4270,5224,905,'Rohový krb',1,gray)
 if(all){
  tag(7470,5100,2510,'ŽB věnec',-1,steel,1)
  tag(cast?4670:5470,5155,2750,'Přesah|'+beamReach(),1,tie,1)
  if(!show)tag(5460,5270,3100,'Komín',1,gray,1)
 }else{
  tag(5320,5231,488,'Čištění|komína',1,gray,1)
 }
}

// Rovnoběžné promítání a vykreslení ploch s hloubkovou pamětí.
function render(){
 raf=0;if(!w||!h)return;
 if(mode===11||(mode>=2&&mode<=4)){
  c.width=w*2;c.height=h*2;c.style.height=h+'px';g.setTransform(2,0,0,2,0,0);
  if(mode===11)directPlan();
  else if(mode===2)cut();
  else drawPlan();
  return;
 }
 model();
 const plan=mode===8,small=w<540,ratio=quick?1:2;
 const cw=Math.round(w*ratio),ch=Math.round(h*ratio);
 if(c.width!==cw||c.height!==ch){c.width=cw;c.height=ch;c.style.height=h+'px'}
 if(!pal)return;
 const sy=sin(yaw),cy=cos(yaw),se=sin(el),ce=cos(el);
 const project=([a,b,z])=>[-a*cy-b*sy,(a*sy-b*cy)*se-z*ce,(a*sy-b*cy)*ce+z*se];
 const pts=shapes.flatMap(o=>o[0].map(project));
 let x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity;
 for(let p of pts){x0=Math.min(x0,p[0]);x1=Math.max(x1,p[0]);y0=Math.min(y0,p[1]);y1=Math.max(y1,p[1])}
 const pad=plan?Math.min(28,w*.05):!labels?8:small?Math.min(72,w*.16):95;
 sc=Math.min((w-2*pad)/(x1-x0),(h-(plan?65:41))/(y1-y0));
 const centerX=(w-(x0+x1)*sc)/2,centerY=(h-(y0+y1)*sc)/2+(plan?-11:0);
 pr=p=>{let [x,y,z]=project(p);return [centerX+x*sc,centerY+y*sc,z*sc]};
 const img=g.createImageData(cw,ch),rgba=img.data,zb=new Float32Array(cw*ch),ids=new Uint16Array(cw*ch);
 zb.fill(-1e8);
 let face=0;
 function tri(A,B,C,col){
  const [ax,ay,az]=A,ux=B[0]-ax,uy=B[1]-ay,uz=B[2]-az,vx=C[0]-ax,vy=C[1]-ay,vz=C[2]-az,det=ux*vy-vx*uy;
  if(Math.abs(det)<.001)return;
  const left=Math.max(0,Math.ceil(Math.min(ax,B[0],C[0]))),right=Math.min(cw-1,Math.floor(Math.max(ax,B[0],C[0]))),
   top=Math.max(0,Math.ceil(Math.min(ay,B[1],C[1]))),bot=Math.min(ch-1,Math.floor(Math.max(ay,B[1],C[1])));
  const jx=vy/det,jy=-vx/det,kx=-uy/det,ky=ux/det;
  for(let y=top;y<=bot;y++){
   let j=(left-ax)*jx+(y-ay)*jy,k=(left-ax)*kx+(y-ay)*ky,i=y*cw+left;
   for(let x=left;x<=right;x++,i++,j+=jx,k+=kx){
    if(j<-.00001||k<-.00001||j+k>1.00001)continue;
    let z=az+j*uz+k*vz;if(z<zb[i]-.0002)continue;
    zb[i]=z;ids[i]=face;
    let b=i*4;rgba[b]=col[0];rgba[b+1]=col[1];rgba[b+2]=col[2];rgba[b+3]=255
   }
  }
 }
 for(let [pts,faces,col] of shapes){
  face++;
  const vs=pts.map(P=>pr(P).map(k=>k*ratio));
  for(const f of faces){
   if(faces.length!==20&&faces.length!==14)face++;
   const A=vs[f[0]],B=vs[f[1]],C=vs[f[2]],a=B[0]-A[0],b=B[1]-A[1],z=B[2]-A[2],d=C[0]-A[0],e=C[1]-A[1],k=C[2]-A[2];
   let nx=b*k-z*e,ny=z*d-a*k,nz=a*e-b*d;
   let light=(nz>=0?1:-1)*(-.43*nx-.81*ny+.38*nz)/(Math.hypot(nx,ny,nz)||1);
   let co=plan?col:light>.65?mix(col,pal.light,(light-.65)*.4):mix(col,pal.shade,(.65-light)*.265);
   for(let j=2;j<f.length;j++)tri(A,vs[f[j-1]],vs[f[j]],co)
  }
 }
 const ink=pal.shade;
 for(let y=1;y<ch-1;y++)for(let x=1,i=y*cw+1;x<cw-1;x++,i++){
  if(!ids[i])continue;
  const z=zb[i],id=ids[i],b=i*4;
  let fac=(id!==ids[i-1]||id!==ids[i-cw])?(plan?.32:.19):0;
  if(!quick&&!plan){
   let ao=0;
   for(let r=3;r<=15;r+=6){
    if(x<=r||x+r>=cw||y<r||y+r>=ch)break;
    const v=cw*r;
    for(let n of [i-r,i+r,i-v,i+v]){
     const dz=zb[n]-z;if(dz>r*1.1&&dz<r*11+19)ao+=.027
    }
   }
   fac+=ao;
  }
  if(fac>0)for(let j=0;j<3;j++)rgba[b+j]+=(ink[j]-rgba[b+j])*fac;
 }
 g.setTransform(1,0,0,1,0,0);g.putImageData(img,0,0);
 g.scale(ratio,ratio);
 if(plan)alternativePlan();
 else if(labels)label();
}
function segment(points,col=pal.dim,lw=1,ds=[]){
 g.strokeStyle=rgb(col);g.lineWidth=lw;g.setLineDash(ds);g.beginPath();points.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.stroke();g.setLineDash([])
}
const font=(sz,weight=500)=>{g.font=weight+' '+sz+'px '+getComputedStyle(root).fontFamily};
function text(s,x,y,al='center',sz=12,c=pal.fg,bg=false,weight=500){
 font(sz,weight);g.textAlign=al;g.textBaseline='middle';
 if(bg){let len=g.measureText(s).width;g.fillStyle=rgb(pal.bg);g.fillRect(x-(al==='left'?0:al==='center'?len/2:len)-3,y-sz*.63-1,len+6,sz*1.26+2)}
 g.fillStyle=rgb(c);g.fillText(s,x,y)
}
function label(){
 const small=w<540,size=small?11.5:13,flipped=cos(yaw)<0;
 const piles=[[],[]];
 for(let mark of marks){
  const [x,y]=pr(mark.p);
  if(small&&mark.priority>0)continue;
  const side=Math.abs(sin(yaw))>.92||Math.abs(cos(yaw))<.32||x<w*.23||x>w*.77?(x<w/2?-1:1):flipped?-mark.side:mark.side;
  if(small)mark.s=mark.s.replace('P6 · 240 mm','P6').replace('P7 · 250 mm','P7').replace('P9 · 200 mm','P9').replace('Podesta A05','A05').replace('Panel A08','A08').replace('Rohový krb','Krb');
  let lines=mark.s.split('|');
  font(size);const maxlen=w<390?50:small?69:91;
  if(lines.length===1&&g.measureText(mark.s).width>maxlen)lines=mark.s.split(' ');
  piles[side>0?1:0].push({...mark,x,y,lines,hh:(size+2)*lines.length/2,ly:y});
 }
 for(let [j,arr] of piles.entries()){
  let last=6;
  arr.sort((a,b)=>a.y-b.y)
  for(let m of arr){m.ly=Math.max(m.y,last+m.hh);last=m.ly+m.hh+12}
  last=h-6;
  for(let i=arr.length-1;i>=0;i--){let m=arr[i];m.ly=Math.min(m.ly,last-m.hh);last=m.ly-m.hh-12}
  for(let m of arr){
   const {x,y,ly,lines,c}=m,offset=5,anchor=j?w-offset:offset;
   font(size);const len=Math.max(...lines.map(a=>g.measureText(a).width));
   const end=j?w-offset-len-7:offset+len+7;
   const stroke=mix(c,pal.fg,.5);
   segment([[x,y],[end+(j?-10:10),ly],[end,ly]],stroke,1);
   g.beginPath();g.arc(x,y,2.7,0,PI*2);g.fillStyle=rgb(stroke);g.fill();g.strokeStyle=rgb(pal.light);g.lineWidth=1;g.stroke();
   for(let i=0;i<lines.length;i++)text(lines[i],anchor,ly+(i-(lines.length-1)/2)*(size+2),j?'right':'left',size,pal.fg,true)
  }
 }
}
function rec(x,y,b,d,f,stroke){
 g.fillStyle=rgb(f);g.fillRect(x,y,b,d);
 if(stroke){g.strokeStyle=rgb(stroke);g.lineWidth=.85;g.strokeRect(x,y,b,d)}
}
function mark(x,y,col){
 g.beginPath();g.arc(x,y,3.8,0,PI*2);g.fillStyle=rgb(col);g.fill();g.strokeStyle=rgb(pal.bg);g.lineWidth=1.2;g.stroke();
}
function dim(a,b,y,lab,size=12,tint=pal.dim){
 segment([[a,y],[b,y]],tint);
 for(let x of [a,b])segment([[x-3,y+3],[x+3,y-3]],tint,1.2)
 text(lab,(a+b)/2,y-11,'center',size,pal.fg,true)
}
// Průmět čel do přízemí. Šrafy jsou místa střetu, nikoli navržené zdivo.
function directPlan(){
 const {wall,steel,mono,slab,fg,bg,gray,found}=pal;
 const small=w<490,fs=small?11.5:13,k=Math.min((w-22)/3830,(h-86)/2690);
 const X=s=>w/2+(6015-s)*k,Y=x=>h/2+(5445-x)*k;
 const line=mix(fg,bg,.55),risk=mix(found,fg,.26);
 const area=(s,t,x,y,c)=>rec(X(t),Y(y),X(s)-X(t),Y(x)-Y(y),c,line);
 const tag=(s,x,label)=>{if(labels)text(label,X(s),Y(x),'center',fs,fg,true)};
 area(7390,7630,5100,6750,mix(steel,bg,.22));
 area(5950,6200,5100,6750,mix(wall,bg,.22));
 area(6200,7390,5250,6750,mix(mono,bg,.68));
 for(let i=1;i<=5;i++)segment([[X(6200),Y(5250+i*267)],[X(7390),Y(5250+i*267)]],line);
 area(4200,5950,5250,6250,mix(gray,bg,.18));
 area(5200,5600,5270,5650,bg);
 area(4445,5605,4100,5215,slab);
 area(5650,6810,4100,5215,slab);
 area(6810,7245,4100,5215,mix(gray,bg,.38));
 const axis=Y(5215),depth=clamp(170*k,16,30);
 function conflict(s,t){
  const left=X(t),right=X(s),top=axis-depth/2;
  rec(left,top,right-left,depth,mix(found,bg,.79),risk);
  for(let x=left;x<right-depth/2;x+=8)segment([[x,top+depth],[x+depth/2,top]],risk,1);
 }
 conflict(6200,7390);
 conflict(4445,5605);
 segment([[X(5105),Y(5244)-depth*.5],[X(5705),Y(5244)-depth*.5]],fg,4);
 segment([[X(7245),axis],[X(4445),axis]],fg,1.1,[5,4]);
 tag(7510,6180,'P6');tag(6075,6180,'P7');
 tag(6795,6250,small?'Schody':'První rameno');
 tag(6770,5640,'Nástup');
 tag(4670,5860,'Krb');
 tag(5400,6020,'Dvířka');
 segment([[X(5400),Y(5820)],[X(5400),Y(5244)-depth*.5]],fg,1);
 tag(5025,4570,'A05');tag(6230,4570,'A06');tag(7027,4570,'A07');
 if(labels){
  text('Pohled do přízemí',w/2,Y(6750)-22,'center',fs,fg);
  text('Čela panelů nad jídelnou',w/2,Y(4100)+20,'center',fs,fg);
 }
}
function drawPlan(){
 const foundations=mode===4,cast=variant===3,small=w<490,fs=small?11.5:13,eo=foundations?8270:8150,from=foundations?4690:4050,
  scale=Math.min((w-26)/(eo-from),(h-88)/(foundations?3600:3060)),
  x=s=>w/2+((from+eo)*.5-s)*scale,y=v=>24+(h-88-(foundations?3600:3060)*scale)/2+((foundations?8400:8150)-v)*scale,
  {wall:A,steel:B,tie:G,fg,bg,shade,light,gray,timber,found}=pal,edge=mix(fg,bg,.64),
  fill=(s,t,u,v,c,border=edge)=>rec(x(t),y(v),x(s)-x(t),y(u)-y(v),c,border),
  note=(s,p,v,sz=fs)=>text(v,x(s),y(p),'center',sz,fg,true),
  line=(s,p,t,q,col=edge,ds=[],wd=1)=>segment([[x(s),y(p)],[x(t),y(q)]],col,wd,ds);
 if(foundations){
  const {end,x:x0}=footingStrip();
  const c=mix(found,bg,.65);
  fill(5130,6130,4930,5930,c);
  fill(6130,end,x0,x0+500,c);
  if(!asModel)fill(6130,end,5250,5550,mix(found,bg,.38));
  fill(4720,8250,7900,8400,c);
  fill(4720,8250,8000,8300,mix(found,bg,.4));
 }else{
  fill(4200,5200,5250,6250,mix(shade,light,.41));fill(5200,5950,5250,6050,mix(shade,light,.41))
  fill(5200,5950,6050,6250,mix(gray,light,.26));
  fill(5200,5600,5270,5650,mix(gray,light,.12));
  fill(5570,6200,6750,6850,gray)
  fill(7630,8150,5170,5320,gray)
  const steps=cast?mix(pal.mono,light,.57):mix(timber,light,.35);
  fill(6200,7390,5250,8000,steps);
  fill(5570,6200,6850,8000,steps);
  for(let i=1;i<=6;i++)line(6200,5250+1600*i/6,7390,5250+1600*i/6);
  for(let [s,p] of [[7390,7343],[7350,8000],[6676,8000],[6200,8000]])line(6200,6850,s,p)
  for(let s of [5570,5885])line(s,6850,s,8000)
  fill(4445,5570,6250,8000,steps);
  line(4445,6550,5570,6550);line(4445,6850,5570,6850);
  for(let [s,p] of [[4445,7314],[4450,8000],[5094,8000]])line(5570,6850,s,p)
  line(4200,5828,4200,5250,pal.steel,[],3.2);line(4200,5250,4508,5250,pal.steel,[],3.2)
 }
 fill(5950,6200,5100,6750,mix(A,light,.2))
 fill(7390,7630,5100,8000,mix(B,light,.2))
 fill(7390,7630,5100,5320,mix(B,shade,.16))
 if(foundations){
  // P7 šíře 250 mm přechází přes hranu patky s=6130. Zobrazit ji i pod zdí.
  fill(5950,6130,5100,5930,mix(A,shade,.17));
  line(6130,4950,6130,5980,fg,[4,3],1.2);
  line(5950,5930,6200,5930,fg,[4,3],1.2);
  if(cast){
   line(6010,5270,6010,6250,pal.mono,[],Math.max(3,scale*62));
   mark(x(6010),y(5760),mix(pal.mono,shade,.5));
  }
 }else{
  if(cast){
   const pad=mix(pal.mono,light,.19);
   fill(4445,5150,5228,6250,pad,pad);
   fill(5150,5650,5700,6250,pad,pad);
   fill(5650,6075,5228,6250,pad,pad);
   fill(5150,5650,5228,5700,bg);
   fill(5200,5600,5270,5650,gray);
   line(5950,5270,5950,6250,mix(A,shade,.55),[4,3],1.6);
  }
  fill(beamStart(),7600,5108,5228,G)
  line(7245,4800,7245,8090,pal.dim,[5,4],1.3);
 }
 for(let s of [6075,7510])mark(x(s),y(5168),mix(G,shade,.53))
 if(cast&&!foundations)mark(x(6010),y(5760),mix(A,shade,.53));
 if(!labels)return;
 note(6075,cast&&!foundations?6475:6225,'P7');note(7510,6540,'P6');
 if(foundations){
  const {end,x:x0}=footingStrip();
  note(5515,5580,small?'Patka':'Patka komína')
  note(6700,5440,small?'Pás':'Krátký pás')
  note(6460,8150,'Obvodový pás')
  note(6790,7000,'Schodiště')
  const edgeX=x(5850),edgeY=y(5930),tipY=y(6750);
  segment([[edgeX,edgeY],[edgeX,tipY]],pal.dim);
  for(const yy of [edgeY,tipY])segment([[edgeX-4,yy+3],[edgeX+4,yy-3]],pal.dim);
  text('820 mm',edgeX+7,(edgeY+tipY)/2,'left',fs,fg,true);
  if(!small){
   segment([[x(6075),y(5168)],[x(5720),y(4950)],[x(5520),y(4950)]],pal.dim);
   text('55 mm od hrany',x(5510),y(4950),'left',fs,fg,true);
  }
  for(let [s,p] of [[end,x0],[7390,5100],[7510,5168]])line(s,p,s,4885,edge,[3,3])
  const yy=y(4800)+3;
  for(let [v,k,lab] of [[7390,yy,(7390-end)+' mm k líci P6'],[7510,yy+24,(7510-end)+' mm k ose P6']]){
   for(let s of [end,v])segment([[x(s),y(4885)],[x(s),k+4]],edge,1,[3,3])
   segment([[x(v),k],[x(end)+10,k]],pal.dim)
   for(let q of [v,end])segment([[x(q)-3,k+3],[x(q)+3,k-3]],pal.dim)
   text(lab,x(end)+15,k,'left',fs)
  }
 }else{
  note(6795,6040,small?'Schody':'První rameno')
  if(cast)note(4890,5990,'Podesta');
  else note(4680,5770,'Krb');
  note(5400,5460,small?'K':'Komín',small?11:12);
  if(!small){note(7870,6010,'Koupelna');if(!cast)note(5665,6135,'P9',12)}
  text('A08',x(7520),y(8000)-12,'center',fs,fg,true);
  const yy=y(5100)+25;
  for(let s of [6200,7390,5950,beamStart()])segment([[x(s),y(5100)],[x(s),yy+4]],edge,1,[3,3]);
  dim(x(7390),x(6200),yy,'1 190 mm',fs);
  dim(x(5950),x(beamStart()),yy,beamReach(),fs);
  text('Od jídelny',w/2,yy+21,'center',fs,pal.dim);
 }
}
function alternativePlan(){
 const X=s=>pr([s,5000,0])[0],Y=x=>pr([5000,x,0])[1],fs=w<500?11.5:13,small=w<490;
 const note=(s,x,l,size=fs,co=pal.fg)=>text(l,X(s),Y(x),'center',size,co,true)
 const outline=(s,t,x,y,co)=>segment([[X(s),Y(x)],[X(t),Y(x)],[X(t),Y(y)],[X(s),Y(y)],[X(s),Y(x)]],co,1.3,[4,3]);
 const wc=mix(pal.wall,pal.shade,.38);
 function drawBeam(s,t,x,c,one,two){
  segment([[X(s),Y(x)],[X(t),Y(x)]],c,Math.max(7,sc*126));
  for(let a of [one,two]){
   g.beginPath();g.arc(X(a),Y(x),small?3.4:5,0,PI*2);g.fillStyle=rgb(pal.light);g.fill();g.strokeStyle=rgb(pal.shade);g.lineWidth=1.3;g.stroke()
  }
 }

 if(variant===2){
  drawBeam(4342,7339,5125,pal.tie,4342,7339);
  if(!labels)return;
  note(3855,4830,'A04');note(5070,4530,'A05');note(5840,4530,'A07');
  note(6610,4530,'A06');note(7860,4830,'A08');
  note(5400,5460,small?'K':'Komín');
  note(4980,6000,'Podesta');
  note(6620,6200,small?'Schody':'Schodiště');
 }else{
  outline(5200,5950,6050,6250,wc);outline(5950,6200,5100,6750,wc);
  drawBeam(4365,5635,6200,pal.steel,4365,5415);
  drawBeam(5150,7320,5170,pal.tie,6075,7320);
  if(!labels)return;
  note(3855,5000,'A04');note(5000,4590,'A05');note(6230,4590,'A06');note(7030,4590,'A07');note(7860,5000,'A08')
  note(5400,5460,small?'K':'Komín',small?11:12);
  note(6710,5540,'VM2');note(4860,6510,'VM1');
  note(6075,5715,'P7',fs);note(5700,5950,'P9',fs)
  note(6700,6530,small?'Schody':'Schodiště')
  if(!small)note(4740,5670,'Podesta',fs-1);
 }
 const y=Y(4090)+19;
 const tint=pal.dim;
 segment([[X(4435),y],[X(7245),y]],tint);
 for(let v of [4435,7245]){
  segment([[X(v),Y(4090)+3],[X(v),y+6]],tint)
  segment([[X(v)-3,y+3],[X(v)+3,y-3]],tint,1.3)
 }
 text('2 810 mm',X(5840),y,'center',fs,pal.fg,true)
}

function cut(){
 const cast=variant===3,start=beamStart(),narrow=w<460,fs=narrow?11.5:13,scale=(w-32)/(8190-start),X=s=>16+(8190-s)*scale,
  {fg,bg,light,shade,wall,steel,tie,gray}=pal,edge=mix(fg,bg,.57),
  bottom=h-56,top=narrow?58:60,slabH=narrow?34:53,sill=top+slabH,
  b=sill+(narrow?13:18),end=b+(narrow?24:40),crown=end+(narrow?17:24),
  band=(s,t,v,h,col,stroke=edge)=>rec(X(t),v,X(s)-X(t),h,col,stroke);
 function support(s,t,col,name,size){
  const a=X(t),c=X(s),m=(a+c)*.5;
  band(s,t,end,crown-end,mix(col,shade,.14));
  band(s,t,crown,bottom-crown,mix(col,light,.51));
  for(let j=1;j<=4;j++){const v=crown+(bottom-crown)*j/5;segment([[a,v],[c,v]],edge,.75)}
  if(labels){
   text(name,m,crown+(bottom-crown)*.5,'center',fs,fg,true);
  text(size,m,bottom+13,'center',fs,fg,true);
  }
 }
 support(7390,7630,steel,'P6','240 mm')
 support(5950,6200,wall,'P7','250 mm')
 band(7245,8190,top,slabH,gray)
 for(let [s,t] of [[6810,7245],[5650,6810],[start,5605]])band(s,t,top,slabH,mix(gray,light,.38))
 band(start,7230,sill,b-sill,mix(tie,light,.58))
 band(start,7600,b,end-b,mix(tie,shade,.09));
 band(start,7600,b,4,tie);
 band(start,7600,end-4,4,tie);
 if(!labels)return;
 for(let [v,n] of [[7760,'A08'],[7027,'A07'],[6230,'A06'],[(start+5605)/2,'A05']])text(n,X(v),top+slabH*.51,'center',fs,fg,true);
 const m=(X(7390)+X(6200))/2;
 text('VM2',m,(b+end)*.5,'center',fs,fg,true)
 for(let s of [7245,7390])segment([[X(s),top-6],[X(s),s===7390?end:sill]],pal.dim,.7,[3,3]);
 const yy=top-16;
 segment([[X(7390)-5,yy],[X(7245)+15,yy]],pal.dim,1);
 for(let v of [7245,7390])segment([[X(v)-3,yy+3],[X(v)+3,yy-3]],pal.dim)
 text('145 mm',X(7245)+20,yy,'left',fs)
 const lx=X(7495),gy=(b+sill)/2;
 segment([[lx,gy],[X(8000),gy],[X(8000),end+35]],pal.dim);
 mark(lx,gy,pal.fg);
 text('Mezera',X(8000),end+47,'center',fs,fg,true);
 for(let s of [5950,start])segment([[X(s),end+1],[X(s),crown+26]],edge,1,[3,3])
 dim(X(5950),X(start),crown+22,beamReach(),fs);
 if(cast){
  segment([[X(5150),b],[X(5150),end]],shade,1.4,[4,3]);
  segment([[X(5150),end],[X(5150),crown+4]],edge,1,[3,3]);
  segment([[X(5150),crown+27],[X(5150),crown+54],[X(5950),crown+54]],edge,1,[3,3]);
  text('Dříve 800 mm',X(5198),crown+66,'center',fs,pal.dim,true);
 }
 for(let s of [7390,6200])segment([[X(s),bottom+21],[X(s),bottom+32]],edge,1,[3,3]);
 dim(X(7390),X(6200),bottom+32,'1 190 mm',fs)
 text(narrow?'Komín →':'Ke komínu →',X(5540),bottom-6,'center',fs,pal.dim)
}
function redraw(low=false){
 quick=low;
 if(!raf)raf=requestAnimationFrame(render)
}

const variants=[
 {
  views:[0,1,2,3,4],
  head:'Podesta je součástí panelu A05',
  path:'Zelený nosník VM2 spočívá na železobetonových prazích P6 u koupelny a P7 mezi schody a krbem. Pod panelem A08 jen prochází. Druhá výměna VM1 u podesty se opírá o A04 a krátkou zeď P9 za komínem.',
  check:'Založení P6 a P7, únosnost desky a prahů, přesah VM2 o 800 mm za P7, podchodnou výšku a uložení VM1. Krátký základový pás podle obou podkladů končí před P6.'
 },
 {
  views:[5,6,7,8,1],
  head:'VM2 se opírá o P7 a A08',
  path:'U koupelny přebírá konec zelené VM2 závěs na dlouhém panelu A08. U komína ji podepírá P7. Oranžová VM1 pod podestou přenáší síly do panelu A04 a zdi P9.',
  check:'Bodové reakce na hranách A04 a A08, souběh s rámem krovu R1, založení P7 a P9 a výřez v A05. Obě výměny potřebují návrh uložení na zdi i na panelu.'
 },
 {
  views:[5,9,8,1],
  head:'Oba konce nesou panely',
  path:'Jedna přímá výměna překlenuje otvor od A04 k A08. Krátké panely A05 a A06 končí před komínem ve stejné linii. Podestu kolem komína by tvořila samostatná železobetonová konstrukce.',
  check:'Únosnost obou krajních panelů pro soustředěné reakce, vliv rámu R1 na A04 a návrh obou závěsů. Zvlášť je potřeba vyřešit podestu, její podpory a návaznost na schodiště.'
 },
 {
  views:[10,12,4,0,1,3,2,11],
  head:'Jedna zeď pro podestu i nosník',
  path:'Na modré zdi mezi schody a krbem (P7) leží podesta se schody. Na předním konci téže zdi leží zelený nosník pod panely. Jeho druhou podporou je zeď u koupelny (P6). Krátká zeď za komínem (P9) tu podestu nenese.',
  check:'Když nosník dosáhne pod celé čelo A05, přesah za lícem zdi se prodlouží z 800 na 1 505 mm. Je třeba ověřit síly na obou podporách včetně možného nadzvednutí u koupelny, napojení a stabilitu podesty s otvorem i založení obou zdí.'
 }
];
const views=[
 ['3D','Pohled od jídelny','Mezi zdmi zbývá v hrubé stavbě 1 190 mm. P6 se rozšiřuje do koupelny na 240 mm. P7 má ve studii 250 mm.'],
 ['Interiér','Volný roh u krbu','Před rohovým sklem není sloup. V místě nástupu na schody je třeba zachovat průchod a přístup k čištění komína.'],
 ['Řez VM2','Proč je pod A08 mezera?','Líc P6 je v půdorysu 145 mm za hranou A08. VM2 musí dosáhnout pod panelem až na P6. Výšky i svislá vůle jsou schematické.'],
 ['Půdorys','Poloha stěn','P6 je prodloužená o 220 mm směrem k jídelně. Přerušovaná čára vyznačuje hranu A08. Dva body označují navržené podpory VM2.'],
 ['Základy','Kolik zbývá k pásu u koupelny?',''],
 ['3D','Uložení v otvoru','Kratší VM1 nese podestu za komínem. VM2 přebírá konce krátkých dílců a pokračuje přes P7 až k výřezu v A05.'],
 ['Detail VM1','Podesta na VM1','Jeden konec výměny je zavěšený na A04, druhý leží na železobetonovém prahu zdi P9. Výřez u komína je zatím jen prostorový návrh.'],
 ['Detail VM2','Závěs na A08','Na straně koupelny je patka závěsu nad A08. Na opačné straně přesahuje VM2 o 800 mm za líc P7 směrem ke komínu.'],
 ['Půdorys','Pohled shora','Kroužky označují podpory výměn. Přerušovaně je vyznačen půdorys P7 a P9. Jídelna je dole stejně jako v půdorysu dvou zdí.'],
 ['Detail závěsů','Dvě krajní patky','Patky nad A04 a A08 přenášejí zatížení do okrajů panelů. Rozložením dílů je vidět sedlo pod čely A05 a A06. Podesta je v detailu skrytá.'],
 ['Schody a podesta','Co se zjednoduší','Panely A05 a A06 končí před komínem v jedné linii. Odpadá výřez v A05 i druhá výměna VM1. Fialově je schodiště s podestou betonovanou kolem komína. Krb a dlouhé panely jsou pro přehlednost skryté.'],
 ['Přímo na zeď?','Kam by vyšla příčná zeď?','Čárkovaná čára ukazuje čela panelů nad přízemím. Souvislá zeď pod nimi by zavřela nástup na schody. Kratší zeď jen pod A05 by zasáhla před čisticí dvířka komína. Přímé uložení by vyžadovalo změnu dispozice nebo polohy čisticího otvoru.'],
 ['Porovnat uložení','Podpory výměny','']
];

// Reakce od čel dílců. Souřadnice s v mm, síly relativní k součtu v daném řádku.
const seats=[
 {
  name:'Dvě zdi',points:[6075,7510],ids:['P7','P6'],
  head:'Obě zdi nesou nosník',
  path:'P7 mezi schody a krbem nese i podestu. Nosník přesahuje 1 505 mm za líc P7 ke krbu. Na straně koupelny se opírá o zesílenou a prodlouženou P6.',
  check:'Přidržení na P6 a založení obou zdí. Krátký základový pás končí 160 až 240 mm před lícem P6. Rozšíření zdiva samo o sobě chybějící základ neřeší.',
  title:'Co se stane u koupelny',
  note:'Při rovnoměrném zatížení dílci leží výslednice 226 mm mimo osy podpor. I kdyby se tlak soustředil až na hranu P7 u krbu, chybí ještě asi 101 mm. Pouhý posun ložiska po zdi nestačí.'
 },
 {
  name:'Panel a zeď',points:[4342,6075],ids:['A04','P7'],
  head:'Přesah se otočí nad schody',
  path:'Jeden konec visí na dlouhém panelu A04 u krbu. Společná zeď P7 nese výměnu i podestu. Od líce zdi k okraji A06 zbývá 990 mm. U koupelny už není potřeba nosná zeď.',
  check:'Atypický závěs, zajištění proti nadzvednutí, uložení a kroucení výměny. Na P7 zůstává většina síly. Osa zdi má podle studie rezervu pouhých 55 mm k hraně patky.',
  title:'Kdy se závěs odlehčí',
  note:'Při samostatném zatížení od A06 by se konec u krbu zvedal. Dole přepni na „Jen A06“. K běžnému závěsu nelze automaticky přičíst schopnost zachytit tah.'
 },
 {
  name:'Dva panely',points:[4342,7339],ids:['A04','A08'],
  head:'Strop a schody mají vlastní podpory',
  path:'Jedna ocelová výměna visí na dlouhých panelech A04 a A08. Modrá zeď u krbu nese podestu se schody. Nad zdí musí zůstat vůle i po průhybu výměny. U koupelny může zůstat původní příčka.',
  check:'Na A04 vychází bližší noha rámu krovu R1 asi 440 mm od středu závěsu podél panelu. Na A08 je třeba připočítat příčku v patře. Ověřit oba panely, jejich koncové podpory a potřebnou vůli nad zdí i vedle podesty.',
  title:'První možnost k poptání',
  note:'Výměna nepřitěžuje přes novou zeď desku u koupelny. Oproti variantě „Jedna přímá výměna“ podpírá podestu zeď mezi schody a krbem. Za komínem proto nepřibývá další nosná zeď.'
 }
];
const pieces=[[[4445,5605],[5650,6810],[6810,7245]],[[4490,5650],[6030,7190],[5650,6030]]];
// Poslední řádek v kN/mm pro hypotetické prosté uložení, délka 5 m.
const panelWeight=400*9.81/1000,stripWeight=.32*25;
const loadFactors=[[1,1,1],[1,0,0],[0,1,0],[1,1,0],[1,2,1],
 [panelWeight,panelWeight,stripWeight].map(q=>q*5/2/1000)];
function equilibrium(i){
 const ranges=pieces[Number(i!==0)],weights=loadFactors[loadCase];
 let sum=0,moment=0;
 ranges.forEach(([a,b],j)=>{
  const f=(b-a)*weights[j];
  sum+=f;
  moment+=f*(a+b)/2;
 });
 const [a,b]=seats[i].points,center=moment/sum,right=(center-a)/(b-a);
 return {ranges,weights,center,sum,share:[1-right,right]};
}
const decimal=(n,digits=1)=>n.toFixed(digits).replace('.',',').replace('-','−');
function compare(){
 const opt=seats[seat],data=seats.map((_,i)=>equilibrium(i));
 const {ranges,weights,center,share,sum}=data[seat],example=loadCase===5;
 $('example').hidden=$('source').hidden=!example;
 const pct=n=>decimal(n*100)+' %';
 const tr=[2,1,0].map(i=>{
  const row=document.createElement('tr');
  if(i===seat)row.className='chosen';
  const button=document.createElement('button');
  button.type='button';
  button.textContent=seats[i].name;
  button.setAttribute('aria-pressed',String(i===seat));
  button.onclick=()=>{
   seat=i;sync();
   $('scores').querySelector('[aria-pressed=true]').focus({preventScroll:true});
  };
  row.insertCell().append(button);
  // Řazení podle pohledu od jídelny, souřadnice s roste doleva.
  for(const j of [1,0]){
   const v=data[i].share[j];
   const td=row.insertCell(),b=document.createElement('b'),caption=document.createElement('small');
   b.textContent=example?decimal(v*data[i].sum)+' kN':pct(v);
   caption.textContent=seats[i].ids[j]+' · '+(v<0?'přidržet':'tlak');
   if(v<0)td.className='lift';
   td.append(b,caption);
  }
  return row;
 });
 $('scores').replaceChildren(...tr);
 const plot=$('span');
 plot.replaceChildren();
 function block(cls,start,label,width){
  const el=document.createElement('span');
  el.className=cls;
  el.style.left=(7900-start-(width||0))/40+'%';
  if(width)el.style.width=width/40+'%';
  el.innerText=label;
  plot.append(el);
 }
 ranges.forEach(([a,b],j)=>block('piece'+(j===2?' strip':'')+(weights[j]?'':' idle'),a,
  'A0'+(j+5)+(weights[j]===2?' ×2':''),b-a));
 block('result',center,'Výslednice');
 block('cross',seat?4342:4445,'',seat===2?2997:seat?2882:3155);
 opt.points.forEach((s,j)=>block('bearing'+(share[j]<0?' lift':''),s,opt.ids[j]+'\n'+pct(share[j])));
 const outside=share.findIndex(v=>v<0);
 const result=outside<0?'Obě podpory jsou v tlaku.':
  'Na '+opt.ids[outside]+' by bylo nutné přidržení směrem dolů.';
 const amount=example?'Celkem '+decimal(sum)+' kN (tíha asi '+decimal(sum/9.81)+' t). Na jednotlivé podpory připadá ':
  'Na každých 10 kN vybraného zatížení vychází ';
 const desc=share.map((v,j)=>decimal((example?sum:10)*v)+' kN na '+opt.ids[j]+(example?' (≈ '+decimal(v*sum/9.81,2)+' t)':''));
 $('out').textContent=opt.name+' · '+amount+desc.join(' a ')+'. '+result;
 if(example&&seat===0)$('out').textContent+=' Těžší pás u koupelny posune výslednici ze vzdálenosti 226 mm na přibližně '+Math.round(opt.points[0]-center)+' mm od osy zdi u krbu. Znaménko je citlivé na skutečnou polohu ložiska a další zatížení.';
 for(const a of rows('[data-seat]'))a.setAttribute('aria-pressed',String(+a.dataset.seat===seat));
 for(const a of rows('[data-case]'))a.setAttribute('aria-pressed',String(+a.dataset.case===loadCase));
}
function size(){
 w=Math.round(c.getBoundingClientRect().width);
 const height=mode===2?clamp(w*.55+60,298,390):
  mode===3||mode===4||mode===11?clamp(w*.79+78,319,520):
  mode===8?clamp(w*.57+70,238,505):clamp(w*.61+54,260,512);
 h=Math.round(height);
 c.style.height=h+'px';
 redraw();
}
function sync(){
 const v=variants[variant],canToggle=!flat()&&mode!==1;
 for(const a of rows('[data-variant]'))a.setAttribute('aria-pressed',String(+a.dataset.variant===variant));
 for(const a of rows('[data-view]'))a.setAttribute('aria-pressed',String(+a.dataset.view===mode));
 c.classList.toggle('static',flat());
 $('orbit').hidden=flat();
 $('slider').hidden=!canToggle||!showPanels;
 $('case').hidden=!canToggle;
 $('bases').hidden=mode!==4;
 $('review').hidden=mode!==4;
 $('opts').hidden=$('study').hidden=mode!==12;
 $('balance').hidden=variant!==3;
 $('seat').hidden=variant!==3;
 $('sep').value=sep;
 $('percent').value=sep+' %';
 $('panels').checked=showPanels;
 $('labels').checked=labels;
 $('head').textContent=v.head;
 $('path').textContent=v.path;
 $('check').textContent=v.check;
 let [,title,note]=views[mode];
 if(mode===12){
  const opt=seats[seat];
  $('head').textContent=opt.head;
  $('path').textContent=opt.path;
  $('check').textContent=opt.check;
  title=opt.title;
  note=opt.note;
  compare();
 }
 if(variant===3&&mode===3){
  title='Dvě uložení na stejné zdi';
  note='Na modré zdi P7 jsou dva body. Přední označuje uložení nosníku, zadní ukazuje, kde se o zeď opírá podesta. Zeď vede podél schodů. Příčná zeď pod celou řadou panelů by zavřela nástup na schody.';
 }
 if(variant===3&&mode===2){
  title='Proč vychází delší přesah?';
  note='V této variantě končí A05 o 1 030 mm dřív než u podesty z panelu. Celé čelo pak vychází nad jediný nosník. Čárkovaně je původní konec nosníku. K okraji panelu chybí dalších 705 mm.';
 }
 if(variant===3&&mode===1)note='Sloup před rohovým sklem tu není. Zeď mezi krbem a schodištěm přebírá u čela nosník a dál za ním podestu. Přístup k čisticím dvířkům komína musí zůstat volný.';
 if(mode===4){
  const {end}=footingStrip();
  $('head').textContent='Kde leží zeď u krbu?';
  $('path').textContent='Tmavě modrá část zdi P7 leží v půdorysu nad patkou. Střed uložení nosníku vychází jen 55 mm od její hrany. Zadní konec zdi přesahuje patku o 820 mm.';
  $('check').textContent='Skutečnou polohu a šířku základů přímo pod deskou, zatížení obou zdí a roznos sil přes desku do podloží.'+(variant===3?' U nosníku s přesahem 1 505 mm hrozí nadzvednutí na straně koupelny.':'');
  note=(asModel?'V modelu podle fotek':'Ve výkresu D1.1')+' končí pás '+(7390-end)+' mm před lícem P6 a '+(7510-end)+' mm před její osou. Poloha podle fotek je odhad s přesností asi 100 mm.';
 }
 if(variant===2&&mode===5)note='Po skrytí krátkých panelů uvidíš obě patky výměny i samostatnou podestu. Komín zde prochází podestou mimo A05. Zeď P9 je zakreslená jako možná podpora podesty.';
 if(variant===2&&mode===8)note='Kroužky značí patky na dlouhých panelech. Mezi kratšími A05 a A06 je vložený pás A07. Jídelna je dole.';
 $('viewname').textContent=title;
 $('note').textContent=note;
 c.setAttribute('aria-label',$('head').textContent+' · '+title);
 $('hint').textContent=mode===11?'Šrafy označují místa střetu. Poloha čisticích dvířek je převzatá ze studie krbu.':
  mode===4?'Zelené body ukazují osy uložení nosníku.'+(variant===3?' Fialově je vyznačené uložení podesty na zdi.':''):
  mode===1||mode===3||mode===8?'Přepni variantu a porovnej stejný pohled.':
  flat()?'Kóty jsou v milimetrech.':canToggle&&showPanels?'Tažením otáčej. Při rozložení 0 % jsou panely usazené.':
  canToggle?'Tažením otáčej. Zapni krátké panely a posuvníkem je usaď na výměnu.':'Tažením změníš úhel pohledu.';
 const items=variant===2?[[3,'Přímá výměna'],[1,'P9 pod podestou']]:
  variant===1?[[2,'VM1'],[3,'VM2'],[1,'P7 a P9']]:
  [[2,'P6 · 240 mm'],[1,'P7 · 250 mm'],mode===4?[4,asModel?'Model podle fotek':'Základy D1.1']:[3,'VM2']];
 if(variant===3){
  items[0]=[2,'P6 · koupelna'];
  items[1]=[1,'P7 · společná zeď'];
  if(mode!==4)items[2]=[3,'VM2 · nosník'];
  if(mode===4)items.push([5,'Podesta']);
  if(mode===3||mode===10||mode===0)items.push([5,'Schody a podesta']);
 }
 if(mode===1)items.splice(0,items.length,[3,variant===2?'Přímá výměna':'Nosník nad nástupem']);
 if(mode===12){
  items.splice(0,items.length,[3,'Výměna'],[1,seat===2?'P7 · podesta':'P7 · společná zeď'],[5,'Schody a podesta'],[4,'R1 · krov']);
  if(!seat)items.push([2,'P6 · koupelna']);
 }
 if(mode===11)items.splice(2,1,[4,'Střet se zdí']);
 if(mode===6)items.splice(0,items.length,[2,'VM1'],[1,'P9 · 200 mm']);
 if(mode===7)items.splice(0,items.length,[3,'VM2'],[1,'P7 · 250 mm']);
 if(variant===2&&(mode===8||mode===9))items.pop();
 $('key').replaceChildren(...items.map(([number,name])=>{
  const span=document.createElement('span'),chip=document.createElement('i');
  chip.style.background='var(--viz-series-'+number+')';
  span.append(chip,name);
  return span;
 }));
 size();
}
function selectView(next){
 mode=next;
 if(preset[mode])[yaw,el,sep]=preset[mode];
 sync();
}
function choose(next){
 variant=next;
 const options=variants[variant].views;
 showPanels=variant===1||variant===2;
 $('views').replaceChildren(...options.map(i=>{
  const button=document.createElement('button');
  button.type='button';
  button.dataset.view=i;
  button.textContent=variant===3&&i===0?'S krbem':views[i][0];
  button.onclick=()=>selectView(i);
  return button;
 }));
 // Při porovnávání ponechat interiér nebo půdorys ve stejné orientaci.
 if(mode===1) sync();
 else if(mode===3||mode===8) selectView(options.includes(3)?3:8);
 else if((mode===2||mode===4)&&options.includes(mode))selectView(mode);
 else selectView(options[0]);
}
for(const a of rows('[data-variant]'))a.onclick=()=>choose(+a.dataset.variant);
for(const a of rows('[data-seat]'))a.onclick=()=>{seat=+a.dataset.seat;sync()};
for(const a of rows('[data-case]'))a.onclick=()=>{loadCase=+a.dataset.case;compare()};
for(const a of rows('[data-yaw]'))a.onclick=()=>{yaw+=PI*+a.dataset.yaw/6;redraw()};
for(const a of rows('[name=vzbase]'))a.onchange=()=>{asModel=a.value==='model';sync()};
$('sep').oninput=e=>{sep=Number(e.target.value);$('percent').value=sep+' %';redraw(true)};
$('sep').onchange=()=>redraw();
$('panels').onchange=e=>{showPanels=e.target.checked;sync()};
$('labels').onchange=e=>{labels=e.target.checked;redraw()};
c.onpointerdown=e=>{
 if(flat()||!e.isPrimary)return;
 drag=[e.clientX,e.clientY,yaw,el];
 c.setPointerCapture(e.pointerId);
};
c.onpointermove=e=>{
 if(!drag||!e.isPrimary)return;
 yaw=drag[2]+(e.clientX-drag[0])*.009;
 el=clamp(drag[3]+(e.clientY-drag[1])*.007,-.81,1.47);
 redraw(true);
};
c.onlostpointercapture=()=>{drag=null;redraw()};
theme();
const params=new URLSearchParams(location.search);
choose(params.get('varianta')==='panel'?0:3);
if(params.get('pohled')==='zaklady')selectView(4);
if(variant===3&&params.get('pohled')==='porovnani'){
 if(params.get('zatizeni')==='tiha')loadCase=5;
 selectView(12);
}
new ResizeObserver(()=>{if(Math.round(c.getBoundingClientRect().width)!==w)size()}).observe(c.parentElement);
})();
