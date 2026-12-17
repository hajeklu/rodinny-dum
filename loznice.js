'use strict';
// Room 2.02 · Dub a len. Design coordinates before asBuilt() and the final reflection.
// Bed, mattress, divider, sconces, power points and both routes to the wardrobe stay in place.
function furnishBedroom(G,floor,bedTop,bedding){
 const wood=[.68,.49,.32],walnut=[.36,.235,.155],linen=[.96,.935,.88],moss=[.365,.445,.375],
  ink=[.17,.145,.12],bronze=[.64,.45,.24],clay=[.73,.39,.255],cream=[.88,.82,.715];
 const FABRIC=30,WOOD=31,PLASTER=32,PRINT=33,RUG=34,THROW=35,DRAPE=36,ACCENT=37,SLAT=38;
 const finish=fin=>{parts[parts.length-1].fin=fin;};
 function block(name,col,fin,x,y,z,w,h,d){
  box(name,G,col,x,floor+y,z,w,h,d);finish(fin);
 }
 // Closed meshes with hand-oriented faces for draped cloth. The renderer mirrors positions, so
 // supply smooth normals in its final coordinate system (no additional rotation in this room).
 function cloth(name,color,fin,vertices,faces){
  const normals=vertices.map(()=>[0,0,0]);
  for(const f of faces){
   const a=vertices[f[0]],b=vertices[f[1]],c=vertices[f[2]],n=NORM(CROSS(SUB(b,a),SUB(c,a)));
   for(const k of f)for(let i=0;i<3;i++)normals[k][i]+=n[i];
  }
  const vn=normals.map(([x,y,z])=>NORM([-x,y,z]));
  parts.push({name,group:G,color,fin,vertices,faces,vn});
 }
 // Two sampled surfaces stitched along the four edges. First surface faces du × dv.
 function quilt(name,color,fin,nu,nv,point){
  const vertices=[],faces=[],stride=nu+1,offset=stride*(nv+1);
  for(const side of [1,-1])for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++){
   const k=vertices.length;vertices.push(point(i/nu,j/nv,side));
   if(i&&j){const q=[k-stride-1,k-stride,k,k-1];faces.push(side===1?q:q.reverse());}
  }
  const hem=(a,b)=>faces.push([b,a,a+offset,b+offset]);
  for(let i=0;i<nu;i++){hem(i,i+1);hem(offset-1-i,offset-2-i);}
  for(let j=0;j<nv;j++){const k=j*stride;hem(k+stride,k);hem(k+nu,k+nu+stride);}
  cloth(name,color,fin,vertices,faces);
 }
 // Limewash between two vertical oak strips, a framed landscape and an upholstered back.
 block('Bed_wall_backing',ink,WOOD,4.07,0,1.15,.016,2.30,2.2);
 block('Bed_wall_panel',[.86,.80,.70],PLASTER,4.086,0,1.44,.014,2.30,1.62);
 for(let i=0;i<7;i++)for(const z of [1.154+i*.041,3.073+i*.041])
  block('Bed_wall_slat',wood,SLAT,4.086,0,z,.044,2.30,.031);
 block('Bed_wall_trim',wood,WOOD,4.07,2.30,1.15,.065,.022,2.2);
 block('Bed_wall_led',[1,.83,.57],0,4.083,2.322,1.16,.037,.006,2.18);
 block('Bed_print_frame',walnut,WOOD,4.10,1.37,1.68,.032,.64,1.14);
 block('Bed_print_mat',linen,PLASTER,4.132,1.386,1.696,.001,.608,1.108);
 block('Bed_landscape',linen,PRINT,4.133,1.435,1.745,.001,.51,1.01);
 bedding('Bed_headboard',[.645,.59,.495],4.10,floor+.30,1.445,.05,1.61,.013,[[0,.003],[.01,0],[.74,0],[.77,.004],[.79,.011]]);
 finish(FABRIC);
 // Pillows lean towards the headboard. The bottom seam rests on the sheet even at the corners.
 function pillow(name,col,x,z,width,h,loft,lean,fin=FABRIC){
  quilt(name,col,fin,10,14,(u,v,side)=>{
   const a=2*u-1,b=2*v-1,bulge=Math.pow(Math.max(0,(1-a*a)*(1-b*b)),.54);
   const pucker=.008*Math.sin(b*13+z*7+a*2)*a*a+.004*Math.cos(a*17+b*4)*b*b;
   return [x-u*lean+side*(.008+loft*bulge+pucker*.55),bedTop+u*h*(1-.055*b*b),z+width*.5*b*(1-.064*a*a)];
  });
 }
 for(const z of [1.865,2.635])pillow('Bed_pillow',linen,4.350,z,.735,.46,.102,.136);
 pillow('Bed_cushion',moss,4.57,1.93,.55,.345,.098,.095);
 pillow('Bed_cushion',moss,4.57,2.57,.55,.345,.098,.095);
 pillow('Bed_lumbar',clay,4.723,2.25,.62,.207,.064,.05,ACCENT);
 // A common cross-section lets the blanket follow the duvet over both sides of the mattress.
 const {sin,cos,PI}=Math;
 function layer(name,col,fin,start,end,drop,extra,thickness){
  quilt(name,col,fin,40,name==='Bed_duvet'?20:10,(u,v,side)=>{
   const a=2*u-1,b=Math.abs(a),bend=Math.min(1,Math.max(0,(b-.7)/.15)),t=bend*PI/2,
    hang=Math.max(0,(b-.85)/.15),lift=side>0?thickness:0;
   const x=start+(end-start)*v;
   const ripple=.007*sin(20*x+3*a)+.006*cos(14*a+x*6)+.004*sin(33*a-6*x);
   const edge=Math.min(1,Math.min(v,1-v)*16),turn=(1-edge)*thickness*.33;
   // Offset both sides along the same curved normal, including the vertical part of the hem.
   const offset=extra+lift-side*turn-(extra>0 && side<0 ? .003 : 0);
   const z=2.25+Math.sign(a)*(Math.min(.735,b*1.05)+(.074+offset*.62)*sin(t)+hang*drop*(.19+.078*sin(20*x)));
   const y=bedTop+.074*(cos(t)-1)-hang*drop+offset*cos(t)
    +Math.min(1,extra*30+lift*20)*ripple*(.6+.4*cos(t));
   return [x+.008*sin(a*7+x*4)+.007*cos(a*3+9*x),y,z];
  });
 }
 layer('Bed_duvet',linen,FABRIC,4.80,6.16,.102,0,.074);
 layer('Bed_fold',[.86,.83,.755],FABRIC,4.81,5.035,.13,.074,.036);
 layer('Bed_throw',moss,THROW,5.49,6.035,.235,.074,.032);
 // Wall-hung drawers with a finger pull. Keep the sockets below and switches above accessible.
 for(const z of [1.08,3.07]){
  block('Nightstand',wood,WOOD,4.13,.418,z,.4,.166,.35);
  block('Nightstand_reveal',ink,WOOD,4.53,.425,z+.006,.003,.15,.338);
  block('Nightstand_drawer',wood,WOOD,4.533,.43,z+.011,.012,.135,.328);
  block('Nightstand_pull',bronze,WOOD,4.545,.548,z+.122,.012,.009,.106);
 }
 block('Bedroom_rug',[.805,.749,.655],RUG,4.40,.003,.90,2.4,.006,2.7);
 for(const z of [1.63,2.82])for(const x of [6.36,6.59])
  block('Bed_bench_leg',walnut,WOOD,x,.009,z,.046,.314,.046);
 block('Bed_bench',wood,WOOD,6.30,.323,1.55,.4,.042,1.4);
 bedding('Bed_bench_seat',cream,6.306,floor+.365,1.556,.388,1.388,.052,[[0,.026],[.02,0],[.073,0],[.09,.018]]);
 finish(FABRIC);
 // The wardrobe, seen through the passage, keeps its original footprint.
 for(let i=1;i<4;i++)block('Wardrobe_joint',walnut,WOOD,.85,.06,1.20+i*.725,.004,.84,.005);
 for(const y of [.325,.61])block('Wardrobe_joint',walnut,WOOD,.85,y,1.2,.004,.006,2.9);
 const axis=y=>[1.195,floor+y,3.775];
 pipe('Wardrobe_pouf_base',G,walnut,axis(.002),axis(.08),.177,28);
 pipe('Wardrobe_pouf',G,cream,axis(.08),axis(.38),.225,32);finish(FABRIC);
 pipe('Wardrobe_pouf_seat',G,linen,axis(.38),axis(.425),.223,32);finish(FABRIC);
 // Two books and a shallow brass dish.
 for(const [x,y,z,c] of [[4.201,.584,3.146,moss],[4.225,.616,3.128,clay]]){
  block('Bed_book',c,FABRIC,x,y,z,.222,.032,.157);
  block('Bed_pages',linen,PLASTER,x+.003,y+.004,z+.008,.221,.024,.143);
 }
 pipe('Bed_dish',G,bronze,[4.345,floor+.648,3.20],[4.345,floor+.664,3.20],.057,24);
 // Stoneware vase and three sprigs.
 const vx=4.32,vz=1.242,table=floor+.584;
 const vs=[],faces=[],n=20;
 for(const [h,r] of [[0,.047],[.012,.059],[.06,.075],[.104,.068],[.14,.033],[.18,.029]]){
  const k=vs.length;
  for(let i=0;i<n;i++){
   const a=2*PI*i/n;vs.push([vx+r*cos(a),table+h,vz+r*sin(a)]);
   if(k){const b=k+(i+1)%n;faces.push([k+i-n,k+i,b,b-n]);}
  }
 }
 faces.push(Array.from({length:n},(_,i)=>i),Array.from({length:n},(_,i)=>vs.length-1-i));
 cloth('Bed_vase',cream,PLASTER,vs,faces);
 for(const [dx,dz,dy] of [[.035,-.14,.216],[-.068,.022,.286],[.045,.136,.185]]){
  const twig=t=>[vx+t*dx,table+.177+dy*t,vz+t*dz];
  pipe('Bed_stem',G,walnut,twig(0),twig(1),.002,6);
  for(let i=1;i<=6;i++){
   const [x,y,z]=twig(i/6),s=i%2?1:-1;
   mesh('Bed_leaf',G,i%2?moss:[.46,.53,.39],[[x,y,z],[x+.014,y+.026,z+.024*s],[x+.02,y+.053,z+.061*s],[x-.01,y+.012,z+.04*s]],[[0,1,2],[0,2,3]]);
  }
 }
 // Gathered linen clears balcony door O10. A wall rail keeps its supports below the slope.
 pipe('Bed_rail',G,walnut,[4.43,floor+2.32,.39],[6.07,floor+2.32,.39],.012,12);
 for(const x of [4.57,5.93]){
  pipe('Bed_bracket',G,walnut,[x,floor+2.32,.30],[x,floor+2.32,.39],.008);
  quilt('Bed_curtain',linen,DRAPE,32,4,(u,v,side)=>{
   const a=u*8*PI+.17*sin(5*v+2*u);
   return [x+(u-.5)*(.27+.04*v),floor+2.32-2.295*v,.39+.037*sin(a)+side*.004];
  });
 }
}

// Finishes used only by the study. Convert the final world position back to the room's
// local axes. Both sun study and the global night / orientation modes still apply.
const BEDROOM_MATERIAL=`
if(finish>=30.&&finish<=38.){
 vec3 p=vec3(8.15-worldPos.x,worldPos.y-3.30,worldPos.z);
 vec3 n=vec3(-nn.x,nn.y,nn.z);
 float dz=abs(p.z-2.25);
 vec2 uv=abs(n.y)>.65?p.xz:(abs(n.x)>.65?p.zy:p.xy);
 float grain=hash(floor(uv*346.));
 float weave=.5+.5*sin(uv.x*880.)*cos(uv.y*930.);
 vec3 albedo=color;
 float ao=1.;
 if(finish==33.){
  // An original landscape print, in layers from the pale ridge to the foreground.
  vec2 q=vec2(p.z-1.745,p.y-1.435);
  albedo=mix(vec3(.97,.855,.711),vec3(.785,.84,.811),q.y*2.);
  albedo=mix(vec3(.86,.456,.263),albedo,smoothstep(.072,.075,length(q-vec2(.698,.358))));
  float ridge=.258+.063*sin(q.x*7.+.7)+.035*sin(q.x*14.+.3)+.024*vnoise(q*44.);
  if(q.y<ridge)albedo=vec3(.62,.67,.595);
  if(q.y<.189+.056*cos(q.x*6.+1.2)+.024*vnoise(q*22.))albedo=vec3(.418,.54,.49);
  if(q.y<.129+.044*sin(q.x*6.+.55)+.011*vnoise(q*33.))albedo=vec3(.282,.405,.364);
  if(q.y<.046+.082*q.x*q.x*q.x+.014*vnoise(q*76.))albedo=vec3(.166,.278,.26);
  albedo*=.966+.068*grain;
 }else if(finish==31.||finish==38.){
  vec2 wood=finish==38.?uv:uv.yx;
  float g=vnoise(wood*vec2(108.,5.)+1.6*vnoise(wood*vec2(15.,3.)));
  albedo*=.88+.17*g+.04*grain;
  if(finish==38.)ao*=.70+.3*smoothstep(4.09,4.13,p.x);
 }else if(finish==32.){
  albedo*=.93+.094*vnoise(uv*6.)+.03*grain;
  if(p.x>4.09&&p.x<4.11){
   ao*=.84+.16*smoothstep(.0,.064,.81-dz);
   vec2 r=abs(vec2(p.z-2.25,p.y-1.675))-vec2(.57,.32);
   ao*=.70+.30*smoothstep(.0,.045,length(max(r,vec2(0.))));
  }
 }else{
  if(finish==34.){
   float edge=min(1.2-abs(p.x-5.6),1.35-dz);
   if(abs(edge-.054)<.009||abs(edge-.082)<.004)albedo*=.69;
   ao*=.48+.52*smoothstep(-.075,.28,max(p.x-6.16,dz-.81));
   albedo*=.95+.075*grain;
  }
  if(finish==35.||finish==37.){
   float band=finish==35.?abs(p.x-5.763):dz;
   if(abs(band-.195)<.009||abs(band-.22)<.003)albedo=mix(albedo,vec3(.91,.855,.76),.76);
  }
  if(finish==36.)ao=.82+.18*smoothstep(.35,.419,p.z);
  if(p.x>4.1&&p.x<4.8&&dz<.85)ao*=.76+.24*smoothstep(.514,.63,p.y);
  albedo*=.94+.043*grain+.022*weave+.052*vnoise(uv*34.);
 }
 // Soft window light, amber falloff at the two reading lights and the strip above the panel.
 float windowLight=max(0.,dot(n,normalize(vec3(.45,.75,-.86))));
 float shade=.675+.295*windowLight+.11*max(n.y,0.);
 float fill=mix(shade,light,sunMode);
 base=albedo*fill*ao*(1.-.10*smoothstep(1.4,3.35,p.z));
 if(night>.5&&deep<.5){
  vec3 d=vec3(p.x-4.33,p.y-1.078,dz-.995);
  float nearLamp=max(0.,dot(n,-d/max(.01,length(d))));
  float lamp=(.19+.81*nearLamp)/(1.+11.*dot(d,d));
  float strip=exp(-6.*length(vec2(p.x-4.1,p.y-2.32)));
  base+=albedo*vec3(1.,.72,.41)*ao*(lamp*2.35+strip*1.12);
 }
}else `;
