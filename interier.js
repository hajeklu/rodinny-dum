'use strict';
// Visual details for the furnished model. Work in metres on the finished dimensions
// (after asBuilt, before reflection). Keep the original groups for cuts and floor plans.
const Interior=(()=>{
 const OAK=41,BOARD=42,CLOTH=43,MATT=44,METAL=45,GLASS=46,PORCELAIN=47,MIRROR=48,
   AMBER_GLASS=49,SMOKE=50,HEARTH=51,STAIR=52,WEAVE=53,OPAL=54,WOOL=55,BACKPLATE=56;
 const black=[.105,.105,.115],trim=[.21,.214,.215],joint=[.095,.084,.076],steel=[.57,.57,.565],
  white=[.95,.94,.91],linen=[.928,.91,.867],oak=[.66,.51,.35];
 const {sin,cos,PI}=Math,shade=(c,k)=>c.map(x=>x*k);
 function bounds(p){
  let x=Infinity,y=x,z=x,X=-x,Y=X,Z=X;
  for(const [a,b,c] of p.vertices){x=Math.min(x,a);y=Math.min(y,b);z=Math.min(z,c);X=Math.max(X,a);Y=Math.max(Y,b);Z=Math.max(Z,c);}
  return {x,y,z,X,Y,Z,w:X-x,h:Y-y,d:Z-z,cx:(x+X)/2,cy:(y+Y)/2,cz:(z+Z)/2};
 }
 function finish(fin){const p=parts[parts.length-1];p.fin=fin;return p;}
 function block(G,n,c,f,x,y,z,w,h,d){
  if(Math.min(w,h,d)<.0001)return;
  box(n,G,c,x,y,z,w,h,d);return finish(f);
 }
 function rod(G,n,c,a,b,r,k=12,f=METAL){pipe(n,G,c,a,b,r,k);return finish(f);}
 // Closed outlines from the bottom up. Continuing the profile back down inside
 // makes a proper hollow vessel, including the underside of the rim.
 function profile(G,name,color,fin,x,y,z,w,d,r,levels,segments=4){
  const vertices=[],faces=[],vn=[],N=(segments+1)*4;
  // A larger inset at the back leaves room for a tap without narrowing the front rim.
  for(const [h,i,j=i,rad=r,back=0] of levels){
   const start=vertices.length,R=Math.min(rad,w/2-i-.0001,(d-back)/2-j-.0001);
   for(let q=0;q<4;q++)for(let k=0;k<=segments;k++){
    const a=(q+k/segments)*PI/2;
    vertices.push([x+(q===0||q===3?w-R-i:R+i)+R*cos(a),y+h,z+(q<2?d-R-j:R+j+back)+R*sin(a)]);
    if(start){const u=vertices.length-1,v=start+(u+1)%N;faces.push([u-N,u,v,v-N]);}
    vn.push([cos(a),0,sin(a)]);
   }
  }
  faces.push(Array.from({length:N},(_,i)=>i),Array.from({length:N},(_,i)=>vertices.length-1-i));
  // Flat caps, smooth edges. Use the profile tangent on both sides of each ring.
  for(let i=0;i<vertices.length;i++){
   const a=vertices[Math.max(i-N,i%N)],b=vertices[i+N]||vertices[i],v=vn[i];
   vn[i]=i<N?[0,-1,0]:i>=vertices.length-N?[0,1,0]:NORM([-v[0]*(b[1]-a[1]),(a[0]-b[0])*v[0]+(a[2]-b[2])*v[2],v[2]*(b[1]-a[1])]);
  }
  const p={name,group:G,color,fin,vertices,faces,vn};parts.push(p);return p;
 }
 function rounded(G,n,c,f,x,y,z,w,h,d,r,edge){
  const e=Math.min(h*.465,w*.26,d*.26,edge),k=e*.28;
  return profile(G,n,c,f,x,y,z,w,d,r,[[0,e],[k,k],[e,0],[h-e,0],[h-k,k],[h,e]],3);
 }
 // Map a closed horizontal piece onto a new orientation without losing its shading.
 function orient(p,transform){
  p.vertices=p.vertices.map(transform);
  p.vn=p.vn.map(([x,y,z])=>{const [a,b,c]=SUB(transform([-x,y,z]),transform([0,0,0]));return [-a,b,c]});
 }
 // In a local vertical plane u runs along the wall, v projects into the room.
 function face(G,axis,side,origin){
  const point=(u,y,v)=>axis==='z'?[u,y,origin+side*v]:[origin+side*v,y,u];
  const panel=(name,c,f,u,y,v,w,h,d)=>{
   const [x0,,z0]=point(u,y,v),[x1,,z1]=point(u+w,y,v+d);
   return block(G,name,c,f,Math.min(x0,x1),y,Math.min(z0,z1),Math.abs(x1-x0),h,Math.abs(z1-z0));
  };
  const bar=(n,c,u,y,v,a,b,d,r,k,f)=>rod(G,n,c,point(u,y,v),point(a,b,d),r,k,f);
  const disc=(n,c,u,y,v,d,r,f=METAL,k=20)=>bar(n,c,u,y,v,u,y,v+d,r,k,f);
  return {panel,bar,disc,point};
 }
 function door(G,axis,lo,hi,a,b,y,hinge,side){
  const dir=hinge==='a'?-1:1,u=dir<0?b-.095:a+.095,edge=dir<0?a+.021:b-.021;
  for(const s of [-1,1]){
   const {disc,bar,panel}=face(G,axis,s,s===1?hi:lo);
   // Narrow dark reveal behind the leaf, with no view through the jamb.
   if(s===-side)panel('Door_stop',black,MATT,a+.018,y+.004,-.011,b-a-.036,2.097,.005);
   for(const v of [y+1.01,y+.92]){
    disc('Door_rosette',black,u,v,0,.006,.026);
    disc('Door_rose',trim,u,v,.006,.002,.023);
   }
   disc('Door_spindle',black,u,y+1.01,.008,.047,.01);
   bar('Door_handle',black,u-dir*.007,y+1.01,.055,u+dir*.116,y+1.01,.055,.0105);
   panel('Door_lock',joint,METAL,u-.002,y+.913,.008,.004,.014,.002);
   if(s===side)for(const h of [.22,1.04,1.88])bar('Door_hinge',trim,edge,y+h,0,edge,y+h+.071,0,.006);
  }
 }
 // Fabric with a stitched edge, compressed at the corners, in bed or sofa coordinates.
 function cushion(G,name,c,w,h,loft,at){
  const vertices=[],faces=[],nu=14,nv=10,stride=nu+1,off=stride*(nv+1);
  for(const side of [1,-1])for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++){
   const k=vertices.length,a=2*i/nu-1,b=2*j/nv-1,
    fill=Math.pow(Math.max(0,(1-a*a)*(1-b*b)),.52),crease=.004*(a*a*sin(17*b+a)+b*b*sin(18*a-b));
   vertices.push(at(a*w*.5*(1-.056*b*b),j/nv*h*(1-.048*a*a),side*(.007+loft*fill)+crease));
   if(i&&j){const q=[k-stride-1,k-stride,k,k-1];faces.push(side===1?q:q.reverse());}
  }
  const hem=(a,b)=>faces.push([b,a,a+off,b+off]);
  for(let i=0;i<nu;i++){hem(i,i+1);hem(off-1-i,off-2-i);}
  for(let j=0;j<nv;j++){const k=j*stride;hem(k+stride,k);hem(k+nu,k+nu+stride);}
  smooth(G,name,c,vertices,faces);
 }
 function smooth(G,name,c,vertices,faces){
  const vn=vertices.map(()=>[0,0,0]);
  for(const f of faces){
   const [a,b,c]=f.map(k=>vertices[k]),n=NORM(CROSS(SUB(b,a),SUB(c,a)));
   for(const k of f)for(let i=0;i<3;i++)vn[k][i]+=n[i];
  }
  parts.push({name,group:G,color:c,vertices,faces,vn:vn.map(([x,y,z])=>NORM([-x,y,z])),fin:CLOTH});
 }
 function sofa(G,b,c){
  const {x,y,z,X,Y,Z,w,d}=b;
  block(G,'Sofa_feet',joint,MATT,x+.04,y,z+.04,w-.08,.055,d-.08);
  rounded(G,'Sofa',shade(c,.84),CLOTH,x,y+.05,z,w,.21,d,.034,.014);
  for(let i=0;i<3;i++){
   const a=x+i*w/3,front=z-(i===0?.68:0),width=w/3;
   rounded(G,'Sofa_seat',c,CLOTH,a+.004,y+.261,front,width-.008,.189,Z-front,.054,.047);
   rounded(G,'Sofa_piping',shade(c,.91),CLOTH,a+.005,y+.402,front+.001,width-.01,.006,Z-front-.002,.054,.001);
   const p=rounded(G,'Sofa_pad',c,CLOTH,0,0,0,width-.012,.16,.414,.062,.047);
   orient(p,([u,v,s])=>[a+.006+u,Y-.014+s,Z-.008-.15*(1-s/.414)-v+.077]);
  }
  // Folded neutral cushions rest against the two ends of the KIVIK.
  for(const [i,tint] of [[0,[.61,.555,.49]],[1,[.88,.839,.765]]]){
   const cx=i?X-.245:x+.245;
   cushion(G,'Sofa_pillow',tint,.454,.404,.095,(u,v,t)=>[cx-u+(i?1:-1)*.075*v,Y+v,Z-.385+.32*v-t+u*(i?.27:-.27)]);
  }
 }
 function guestBed(G,n,b,c){
  const {x,X,y,z,Z,w,d,cx,cz}=b,wide=w>d,len=wide?w:d,width=wide?d:w;
  // A low head end supports the pillows without extending the bed footprint.
  if(wide)rounded(G,n+'_head',oak,BOARD,X-.037,y-.239,z-.018,.056,.705,d+.036,.016,.009);
  else rounded(G,n+'_head',oak,BOARD,x-.018,y-.219,z-.019,w+.036,.685,.056,.016,.009);
  const at=(u,v,t)=>wide?[X-.204+v*.35+t,y+v,Z-u]:[cx+u,y+v,z+.204-v*.35+t];
  for(const u of wide?[width*.265,width*.735]:[0]){
   cushion(G,n+'_pillow',linen,width*(wide?.445:.81),.39,.093,(a,v,t)=>at(u+a,v,t));
   cushion(G,n+'_cushion',shade(c,.86),width*(wide?.31:.55),.242,.064,(a,v,t)=>wide?[X-.384+v*.32+t,y+v,Z-u-a]:[cx+a,y+v,z+.384-v*.32+t]);
  }
  const start=wide?.487:.538;
  // A double surface with a narrow stitched hem, draped over each side.
  function layer(s,L,base,h,c,name,drop){
   const vertices=[],faces=[],nu=32,nv=base?5:19,stride=nu+1,off=stride*(nv+1);
   for(const side of [1,-1])for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++){
    const k=vertices.length,a=2*i/nu-1,t=j/nv,u=Math.abs(a),
     turn=Math.max(0,Math.min(1,(u-.6875)/.1875))*PI*.5,hang=Math.max(0,(u-.875)/.125),
     end=Math.min(1,Math.min(t,1-t)*nv),q=s+L*t+.008*cos(a*8+t*4),
     fold=.006*sin(17*a+5*q)+.004*cos(a*23-6*q)+.006*sin(q*21+a*5),
     lift=base+(side>0?h:0)-side*h*.295*(1-end),
     lat=Math.sign(a)*(Math.min(1,u/.6875)*(width/2-.055)+(.076+.54*lift)*sin(turn)+.011*hang*sin(16*q)),
     v=y+(.067+lift)*cos(turn)-.067-hang*(drop+.014*sin(q*13))+(base||side>0?fold:0);
    vertices.push(wide?[X-q,v,cz-lat]:[cx-lat,v,z+q]);
    if(i&&j){const f=[k-stride-1,k-stride,k,k-1];faces.push(side===1?f:f.reverse());}
   }
   const hem=(a,b)=>faces.push([b,a,a+off,b+off]);
   for(let i=0;i<nu;i++){hem(i,i+1);hem(off-1-i,off-2-i);}
   for(let j=0;j<nv;j++){const k=j*stride;hem(k+stride,k);hem(k+nu,k+nu+stride);}
   smooth(G,name,c,vertices,faces);
  }
  layer(start,len-start+.018,0,.068,c,n+'_duvet',.117);
  layer(start-.012,.204,.065,.037,shade(c,1.14),n+'_fold',.131);
 }
 function chair(G,n,b,c,across){
  const {cx,cz,y,Y,w,d}=b;
  rounded(G,n,c,CLOTH,cx-w/2,y,cz-d/2,w,Y-y,d,.08,.019);
  const at=(u,v,t)=>across?[cx+t,v,cz+u]:[cx+u,v,cz+t];
  for(const u of [-1,1])for(const v of [-1,1]){
   rod(G,n+'_leg',trim,at(u*.195,y-.45,v*.194),at(u*.15,y,v*.155),.014);
   if(v>0)rod(G,n+'_upright',trim,at(u*.15,y,.155),at(u*.15,Y+.338,.226),.012);
  }
  const p=across?rounded(G,n+'_back',c,CLOTH,cx+.182,Y+.146,cz-.21,.058,.238,.42,.024,.021):
   rounded(G,n+'_back',c,CLOTH,cx-.21,Y+.146,cz+.182,.42,.238,.058,.024,.021);
  for(const v of p.vertices)v[across?0:2]+=(v[1]-Y-.25)*.21;
 }
 // Fronts on an existing carcass. The reveals sit inside the front edges.
 function fronts(G,b,dir,count,rows=1,pulls=false,plinth=0){
  const ax=dir[0],s=dir[1]==='+'?1:-1,z=ax==='z',
   {panel,bar}=face(G,ax,s,z?(s<0?b.z:b.Z):(s<0?b.x:b.X)),
   u=z?b.x:b.z,w=z?b.w:b.d,y=b.y+plinth,h=b.h-plinth;
  const line=(u,y,w,h)=>panel('Joinery_seam',joint,MATT,u,y,0,w,h,.002);
  if(plinth)line(u,b.y,w,plinth);
  for(let i=1;i<count;i++)line(u+i*w/count-.002,y,.004,h);
  for(let k=1;k<rows;k++)line(u,y+k*h/rows-.0025,w,.005);
  if(pulls)for(let i=0;i<count;i++){
   const a=u+(i+(i%2===0?.91:.09))*w/count,mid=y+Math.min(.975,h*.72),l=h>.99?.235:.086;
   for(const v of [mid-l,mid+l])bar('Joinery_mount',black,a,v,0,a,v,.029,.006);
   bar('Joinery_pull',black,a,mid-l-.02,.029,a,mid+l+.02,.029,.007);
  }
 }
 function mixer(G,x,y,z,dx,dz,tall=false){
  const h=tall?.303:.248,r=tall?.086:.028,L=tall?.181:.148;
  const P=(u,v)=>[x+dx*u,y+v,z+dz*u],line=(a,b,c,d,w)=>rod(G,'Faucet',black,P(a,b),P(c,d),w,16);
  line(0,0,0,.01,.024);line(0,.01,0,h-r,.016);
  for(let i=0;i<6;i++){
   const a=i*PI/12,b=a+PI/12;
   line(r-r*cos(a),h-r+r*sin(a),r-r*cos(b),h-r+r*sin(b),.012);
  }
  line(r,h,L,h,.012);line(L,h+.003,L,h-.037,.0125);line(L,h-.037,L,h-.041,.009);
  rod(G,'Tap_control',black,P(0,.108),[x+dz*.045,y+.108,z-dx*.045],.014);
  rod(G,'Tap_lever',black,[x+dz*.04,y+.108,z-dx*.04],[x+dz*.04,y+.185,z-dx*.04],.005);
 }
 function vessel(G,n,b,c,type){
  const {x,y,z,w,h,d,cx,cz}=b,metal=type==='steel',tub=type==='bath',oval=n==='Bath207_tub',
   r=tub?(oval?.368:.028):metal?.012:.063,t=tub?(oval?.046:.067):.019,
   inner=oval?.327:tub?.126:metal?.025:.033,f=metal?METAL:PORCELAIN;
  const foot=oval?.068:tub?0:.012,deck=n==='WC_basin'?.048:0;
  profile(G,n,c,f,x,y,z,w,d,r,[
   [0,foot],[.012,foot],[h-.016,0],[h-.004,0],[h,.005],[h,t-.004,t-.004,inner,deck],[h-.005,t,t,inner,deck],
   [h-.022,t+.004,t+.004,inner,deck],[tub?.18:.047,t+.016,t+.016,inner,deck],[tub?.121:.029,t+.038,t+.038,inner,deck],
   [tub?.114:.024,t+.054,t+.054,inner,deck]],tub?7:4);
  const a=oval?cx:tub?x+.32:cx,v=tub?y+.115:y+.025,u=oval?z+.29:cz+deck/2;
  rod(G,'Drain',trim,[a,v,u],[a,v+.003,u],metal?.044:.025,24);
  rod(G,'Drain_cap',steel,[a,v+.003,u],[a,v+.006,u],metal?.034:.02,24);
 }
 // Terrace, facing out from the HS wall. The console hides the trap. Services are not routed in this study.
 function terraceBasin(spec,top){
  const {wall:x,basinZ:z,basinWidth:w,basinDepth:d}=spec,G='site',rim=top+.88,bottom=rim-.16,start=parts.length;
  const bowl=profile(G,'Bowl',white,PORCELAIN,0,bottom,0,w,d,.039,[
   [0,.025],[.012,.022],[.104,.001],[.152,0],[.16,.007],[.16,.032,.032,.043,.070],
   [.151,.039,.039,.043,.070],[.066,.054,.054,.040,.070],[.047,.070,.070,.043,.070],[.039,.094,.094,.051,.070]],6);
  orient(bowl,([u,y,v])=>[x+v,y,z+w/2-u]);
  const drain=x+d/2+.035;
  rod(G,'Drain',trim,[drain,bottom+.039,z],[drain,bottom+.042,z],.027,24);
  rod(G,'Stopper',steel,[drain,bottom+.042,z],[drain,bottom+.045,z],.021,24);
  mixer(G,x+.055,rim,z,1,0);
  block(G,'Mount',trim,MATT,x,top+.275,z-w/2+.035,.075,.43,w-.07);
  rounded(G,'Console',trim,MATT,x+.022,top+.245,z-w/2+.024,d-.061,.475,w-.048,.014,.006);
  const pitch=(w-.056)/14;
  for(let i=0;i<14;i++)block(G,'Slat',shade(oak,.83+.08*cos(i*4)),OAK,x+d-.039,top+.25,z-w/2+.028+i*pitch,.015,.443,pitch-.004);
  for(let i=start;i<parts.length;i++)parts[i].name='Terrace_basin_'+parts[i].name;
 }
 // Leave a real opening below the inset sinks, with a narrow overlap under the rim.
 function worktop(G,n,c,b,s){
  const {x,y,z,X,Z,w,h,d}=b,{x:a,X:A,z:q,Z:Q}=s,t=.012;
  for(const [u,v,l,m] of [[x,z,w,q-z+t],[x,Q-t,w,Z-Q+t],[x,q+t,a-x+t,Q-q-2*t],[A-t,q+t,X-A+t,Q-q-2*t]])
   block(G,n,c,BOARD,u,y,v,l,h,m);
 }
 function cooktop(G,b){
  const {x,y,z,w,d,cx,cz,Y}=b;
  for(const u of [-1,1])for(const v of [-1,1]){
   const X=cx+u*.113+.018,Z=cz+v*.143,R=u===v?.092:.074;
   // Narrow circular engraving, no opaque disc on the glass.
   const vertices=[],faces=[],N=40;
   for(let i=0;i<N;i++){
    const a=2*PI*i/N;
    for(const r of [R,R-.0017])vertices.push([X+r*cos(a),Y+.0006,Z+r*sin(a)]);
    faces.push([2*i,2*i+1,(2*i+3)%(2*N),(2*i+2)%(2*N)]);
   }
   parts.push({name:'Induction_zone',group:G,color:[.48,.48,.48],fin:MATT,vertices,faces});
  }
  for(let k=-4;k<=4;k++)block(G,'Hob_touch',steel,MATT,x+.027,Y+.0005,cz+k*.027,.006,.0005,.011);
 }
 function oven(G,b){
  const {x,y,z,cz,Y}=b,{panel,disc}=face(G,'x',-1,x);
  panel('Oven_window',[.115,.115,.12],SMOKE,z+.04,y+.045,0,.52,.408,.003);
  panel('Oven_controls',trim,METAL,z,Y-.085,0,.6,.085,.003);
  panel('Oven_display',black,SMOKE,cz-.08,Y-.074,.003,.16,.064,.002);
  for(const u of [z+.08,z+.52])disc('Oven_dial',steel,u,Y-.043,.003,.022,.025);
  for(const u of [z+.083,z+.517])panel('Oven_handle_mount',steel,METAL,u-.009,y+.52,0,.018,.016,.012);
 }
 function machine(G,b,upper){
  const {x,y,Z,w,cx,cz}=b,u=upper?cx:cz,{panel,disc}=upper?face(G,'z',1,Z):face(G,'x',-1,x);
  const mid=y+.368;
  for(const [v,r,c,f] of [[0,.23,trim,MATT],[.009,.217,steel,METAL],[.018,.195,black,METAL],[.027,.158,[.135,.153,.177],SMOKE]])
   disc('Laundry_port',c,u,mid,v,.009,r,f,36);
  panel('Laundry_kick',trim,MATT,u-.293,y+.06,0,.586,.005,.002);
  panel('Laundry_trim',steel,METAL,u-.3,y+.70,0,.6,.005,.002);
  panel('Laundry_controls',black,SMOKE,u+.035,y+.739,0,.227,.072,.003);
  panel('Laundry_drawer',[.79,.786,.77],MATT,u-.272,y+.72,0,.183,.092,.002);
  panel('Laundry_pull',white,MATT,u-.268,y+.73,.002,.175,.079,.014);
  disc('Laundry_dial',steel,u-.027,y+.774,0,.022,.044);disc('Laundry_dial',white,MATT,u-.027,y+.774,.022,.004,.039);
  for(let i=0;i<5;i++)disc('Laundry_button',steel,u+.074+i*.037,y+.753,.004,.001,.004);
 }
 function toilet(G,n,b,c){
  const {x,X,y,z,Y,w,d,cz}=b,s=n==='Ensuite_WC'?1:-1,back=s>0?x:X;
  profile(G,n,c,PORCELAIN,x,y-.142,z,w,d,.149,[[0,.087],[.032,.04],[.114,.012],[.237,0],[.255,0],[.262,.008]],6);
  block(G,'WC_mount',c,PORCELAIN,back-(s<0?.145:0),y-.11,z+.05,.145,.213,d-.1);
  rounded(G,'WC_seat',linen,PORCELAIN,x+.005,Y+.002,z+.005,w-.01,.023,d-.01,.155,.006);
  const {panel,disc}=face(G,'x',s,back),v=y+.536;
  if(n!=='WC_bowl')panel('Flush',trim,METAL,cz-.111,v,0,.222,.135,.008);
  for(const i of [-1,1])disc('Flush_button',steel,cz+i*.044,n==='WC_bowl'?y+.755:v+.068,.006,.005,i<0?.033:.024);
 }
 function mirror(G,b,dir,add=false){
  const {x,X,z,Z,y,h}=b,ax=dir[0],s=dir[1]==='+'?1:-1,along=ax==='z',
   {panel}=face(G,ax,s,along?(s<0?z:Z):(s<0?x:X)),u=along?x:z,w=along?X-x:Z-z;
  if(add){
   panel('Vanity_glow',[.97,.851,.663],OPAL,u-.017,y-.017,0,w+.034,h+.034,.012);
   panel('Vanity_reflection',[.8,.82,.83],MIRROR,u,y,.012,w,h,.012);
  }
  const v=add?.024:0;
  for(const a of [u-.009,u+w])panel('Mirror_frame',trim,METAL,a,y-.009,v-.01,.009,h+.018,.014);
  for(const a of [y-.009,y+h])panel('Mirror_frame',trim,METAL,u,a,v-.01,w,.009,.014);
 }
 function leaves(G,b){
  const {cx,cz,y,h,w}=b;
  for(let i=0;i<13;i++){
   const a=i*2.4,r=w*(.28+.32*(i%4)/3),v=h*(.41+.6*((i*7)%13)/13),
    P=(t,u,j)=>[cx+r*t*cos(a)-u*sin(a),y+v*t*(1.55-.55*t)+j,cz+r*t*sin(a)+u*cos(a)],
    vertices=[P(0,0,0),P(.55,-.026,0),P(.55,0,.018),P(.55,.026,0),P(1,0,0)];
   mesh('Herb_leaf',G,i%3?[.256,.43,.21]:[.42,.55,.27],vertices,[[0,1,2],[0,2,3],[1,4,2],[2,4,3]]);
  }
 }
 // Desk lamp: a small weighted foot, stem, angled arm and a diffused head.
 function desk(G,b){
  const {x,z,Z,X,Y,w,d}=b,along=w>d;
  const a=along?x+.16:x+.177,v=along?(Z>15?Z-.16:z+.16):z+.164;
  const P=(u,h)=>[a+(along?u:u*.43),Y+h,v+(along?0:u)];
  rod(G,'Task_foot',trim,P(0,0),P(0,.018),.085,24);
  rod(G,'Task_post',black,P(0,.017),P(0,.332),.008);
  rod(G,'Task_arm',black,P(0,.33),P(.19,.406),.007);
  rod(G,'Task_neck',steel,P(.19,.406),P(.19,.372),.016);
  rod(G,'Task_shade',trim,P(.19,.38),P(.19,.336),.071,24);
  rod(G,'Desk_light',[.98,.85,.66],P(.19,.336),P(.19,.332),.063,24,OPAL);
  const u=along?X-.376:x+.153,t=along?z+.165:Z-.36;
  for(const [dy,c] of [[0,[.435,.363,.303]],[.031,[.294,.317,.346]]]){
   const l=u+dy*.61;
   block(G,'Notebook',c,MATT,l,Y+dy,t,.243,.031,.176);
   block(G,'Notebook_paper',linen,MATT,l-.001,Y+dy+.004,t+.002,.245,.023,.174);
  }
 }
 // LED2 Bella Slim 78 B, 1271773DT. Modelled on the Ø780 x 60 mm section
 // (25 mm backing, 35 mm rim). The lens curvature is illustrative.
 function bella(G,x,y,z){
  const n=96;
  rod(G,'Bella_back',[.94,.935,.925],[x,y-.025,z],[x,y,z],.358,n,BACKPLATE);
  // Revolve a section specified by radius and drop below the ceiling.
  function ring(name,color,fin,section){
   const vertices=[],faces=[];
   for(const [r,h] of section){
    const base=vertices.length;
    for(let i=0;i<n;i++){
     const a=2*PI*i/n,u=base+i,v=base+(i+1)%n;
     vertices.push([x+r*cos(a),y-h,z+r*sin(a)]);
     if(base)faces.push([u-n,u,v,v-n]);
    }
   }
   parts.push({name,group:G,color,fin,vertices,faces});
  }
  ring('Bella_rim',black,MATT,[[.384,.060],[.389,.060],[.390,.059],[.390,.026],[.389,.025],[.358,.025]]);
  ring('Bella_diffuser',[.995,.975,.936],OPAL,[[.323,.025],[.337,.026],[.35,.03],[.363,.037],[.376,.048],[.384,.060]]);
 }

 function ceilingLights(){
  const G='eyeceil',opal=[1,.94,.824];
  function lamp(x,y,z,spot){
   // Smaller body at the WC outlet to keep the ventilation valve clear.
   const r=spot?.047:x===5.45&&z===10.6?.084:.174,H=spot?.009:.054;
   rod(G,'Ceiling_base',trim,[x,y,z],[x,y-H,z],r,32);
   rod(G,'Ceiling_ring',spot?black:white,[x,y-H+.003,z],[x,y-H-.003,z],r-.004,32);
   rod(G,'Ceiling_light',opal,[x,y-H-.003,z],[x,y-H-(spot?.005:.013),z],r-(spot?.019:.012),32,OPAL);
  }
  // Elektro uses final width, before reflection. Do not cover the circuit symbols.
  if($('elek').checked&&atticLayout!=='compact')return;
  for(const d of window.Elektro?.DEVICES||[]){
   if(!d.p||!['ceil','spot'].includes(d.k))continue;
   const [x,y,z]=d.p;
   if(!$('elek').checked&&d.c==='L2'&&y===2.64)lamp(x,y,z,d.k==='spot');
   if(d.c==='L3'||d.c==='L4'){
    if(atticLayout==='compact'&&z>=7.4)continue;
    lamp(x,y,z,d.k==='spot');
   }
  }
  // Indicative positions in the alternate attic. Stay inside the flat ceiling.
  if(atticLayout==='compact'){
   for(const [x,z] of [[2.74,7.17],[2.65,8.94],[5.41,8.11],[5.68,11.02],[2.52,12.42]])lamp(x,5.9,z,false);
   for(const z of [9.6,11.5])lamp(4.2,5.9,z,true);
  }
 }
 function rack(G,rails){
  const first=bounds(rails[0]),last=bounds(rails[rails.length-1]);
  for(const u of [first.x+.048,first.X-.048]){
   rod(G,'Drying_brace',steel,[u,first.cy+.012,first.cz-.03],[u,first.cy+.012,last.cz+.03],.014);
   for(const v of [first.cz,last.cz]){
    const top=Math.min(5.9,4.118+Math.min(u,8.3-u));
    rod(G,'Drying_wire',steel,[u,first.cy+.012,v],[u,top,v],.003);
    rod(G,'Drying_mount',white,[u,top-.026,v],[u,top+.018,v],.022);
   }
  }
 }
 function shower(G,n,b){
  const {x,X,z,Z,y,h}=b,axis=n==='Kidsbath_shower_glass'||n==='Bath_screen'?'z':'x',
   {panel}=face(G,axis,1,axis==='z'?Z:X),u=axis==='z'?x:z,L=axis==='z'?b.w:b.d;
  for(const a of [u,u+L-.007])panel('Screen_edge',steel,METAL,a,y,-.014,.007,h,.016);
  panel('Screen_seal',trim,METAL,u,y,-.014,L,.012,.016);
  if(n==='Bath_screen')return;
  const u0=axis==='z'?x+.23:x+.13,v=axis==='z'?z+.849:z+.84;
  block(G,'Shower_drain',trim,METAL,u0,y+.009,v,.49,.002,.048);
  block(G,'Shower_grate',steel,METAL,u0+.004,y+.011,v+.004,.482,.002,.04);
  const F=axis==='z'?face(G,'z',-1,z+.95):face(G,'x',-1,Math.min(x+1.01,8)),a=axis==='z'?x+.46:z+.47;
  F.panel('Shower_control',trim,METAL,a-.065,y+.95,0,.13,.22,.012);
  for(const k of [.998,1.103])F.disc('Shower_knob',black,a,y+k,.012,.04,.027);
  if(n!=='Ensuite_shower_glass'){
   // Keep fittings below the sloping roof.
   const wallX=axis==='z'?x+.46:Math.min(x+1.01,8);
   const top=Math.min(y+2.10,4.118+Math.min(wallX,8.3-wallX)-.055);
   F.bar('Shower_riser',black,a,y+1.166,.021,a,top,.021,.011);
   F.bar('Shower_arm',black,a,top,.021,a,top,.36,.011);
   F.bar('Shower_head',black,a,top,.36,a,top-.025,.36,.103,24);
  }
 }
 // The separate living-room study replaces its own furniture from the simple
 // scene. Keep those source meshes available to its iframe unchanged.
 let source=null;
 const room=p=>['interior','upperint','eyeceil'].includes(p.group);
 function bridge(all){return source?[...all.filter(p=>!room(p)),...source]:all;}
 function dress(){
  const raw=parts.filter(room),byName=n=>raw.find(p=>p.name===n),drop=new Set();
  source=window.parent===window?null:raw.map(p=>({...p,vertices:p.vertices.map(([x,y,z])=>[AB.W-x,y,z]),faces:p.faces.map(f=>[...f].reverse())}));
  // Exterior hardware stays in the glazing group and follows its visibility.
  for(const p of parts.filter(p=>p.group==='glass'&&p.name.endsWith('_door_leaf'))){
   const b=bounds(p),stem=p.name.slice(0,-10),lever=parts.find(q=>q.name===stem+'_lever'),pull=parts.find(q=>q.name===stem+'_handle_bar');
   if(!lever||!pull)continue;
   p.fin=MATT;pull.fin=METAL;drop.add(lever);
   const {cx:u,cz:v,y,Y}=bounds(pull),s=v>b.cz?-1:1,dir=u<b.cx?1:-1,F=face('glass','z',s,s<0?b.z:b.Z);
   for(const h of [y+.065,Y-.065])rod('glass','Pull_anchor',steel,[u,h,v],[u,h,b.cz],.013);
   F.disc('Entrance_rose',trim,u,b.y+1.01,0,.013,.036);
   F.disc('Entrance_lock',steel,u,b.y+.915,0,.011,.029);
   F.disc('Entrance_spindle',black,u,b.y+1.01,.013,.049,.013);
   F.bar('Entrance_lever',black,u,b.y+1.01,.062,u+dir*.14,b.y+1.01,.062,.012);
  }
  const carrier=byName('Mirror_glow'),backing=carrier&&bounds(carrier);
  const rails=raw.filter(p=>p.name==='Drying_rack');
  if(rails.length)rack('upperint',rails);
  for(const p of raw){
   const {name:n,group:G,color:c}=p;
   if(p.fin)continue;
   const b=bounds(p),{x,y,z,X,Y,Z,w,h,d,cx,cy,cz}=b;
   function replace(){drop.add(p)}
   function soften(f,r,e){replace();rounded(G,n,c,f,x,y,z,w,h,d,r,e)}
   if(/^Globe_glass|^Amber_globe/.test(n)){
    p.fin=AMBER_GLASS;
    p.vn=p.vertices.map(([u,v,t])=>NORM([cx-u,v-(Y-w*.5),t-cz]));
   }else if(/^(Pendant_(neck|canopy|shade)|Globe_gallery|Door_(lining|architrave)|Hood_filter|Stair_handrail|Towel_rail|Hall_hook|Bath_.*(arm|rail|head|mixer)|Switch_steel)/.test(n))p.fin=METAL;
   else if(n==='Switch_oak')p.fin=BOARD;   // real oak frame
   else if(n==='Switch_black')p.fin=MATT;
   else if(/^(Spot_lens|Downlight_lens|Ceiling_line_diffuser|Hood_light_strip)$/.test(n))p.fin=OPAL;
   else if(n==='Bath_accent_slat'&&backing&&x>=backing.x&&X<=backing.X){
    // Stop behind the mirror carrier to avoid thin slat edges bleeding through on mobile GPUs.
    replace();
    block(G,n,c,OAK,x,y,z,w,backing.y-y+.003,d);
    block(G,n,c,OAK,x,backing.Y-.003,z,w,Y-backing.Y+.003,d);
   }
   else if(/^(Door_leaf|TV_wall_slat|Stair_slat|Bath_accent_slat|Pier_slat|Screen_slat|Credenza_slat|Pod_slat|Attic_rail_slat|Hall_niche_(back|side)|Dining_leg|Chair_leg|Stool_leg|.*_shelf_(side|back))$/.test(n))p.fin=OAK;
   else if(/^(Room204|Room208|Kid1|Kid2)_desk$/.test(n)){p.fin=BOARD;desk(G,b)}
   else if(/^(Coffee_table.*|Chair_(back|rail)|Stool_rail|Kitchen_worktop_sill|Laundry_top|Credenza_(top|body)|Sideboard|Hall_niche_(seat|ceiling)|Landing_bench|Attic_rail_top|Bath_cabinet|Bath_shelf|Pantry_shelf|.*_shelf|.*_bed)$/.test(n))p.fin=BOARD;
   else if(n==='Stair_step')p.fin=STAIR;
   else if(/^Swing_(cushion|back_cushion|pillow)$/.test(n))p.fin=CLOTH;
   else if(/^(DHW_cylinder_300l|DHW_cylinder_cap|Buffer_100l|Buffer_cap|Sink|Sink_deck|DHW_cylinder_flange|HR_lock|Rack_handle)$/.test(n))p.fin=METAL;
   else if(n==='Ensuite_towel_bar'||n==='Kidsbath_towel_bar'){
    p.fin=METAL;
    if(byName(n)===p)for(const v of [z+.019,Z-.019]){
     rod(G,'Towel_upright',black,[cx,y-.021,v],[cx,y+(n==='Ensuite_towel_bar'?1.1:.945),v],.012);
     for(const height of [y+.056,y+.76])rod(G,'Towel_mount',black,[cx,height,v],[cx+(n==='Ensuite_towel_bar'?.03:-.03),height,v],.009);
    }
   }
   else if(n==='Loft_door'){p.fin=MATT;door(G,'z',z,Z,x-.02,X+.02,y,'a',-1)}
   else if(n==='Loft_door_handle')replace();
   else if(n==='Bath207_towel_rail'){
    replace();
    for(const a of [z+.014,Z-.014]){
     rod(G,'Radiator_post',black,[X+.022,y,a],[X+.022,Y,a],.012);
     for(const v of [y+.12,Y-.12])rod(G,'Radiator_fix',black,[x-.012,v,a],[X+.022,v,a],.009);
    }
    for(let i=0;i<11;i++)rod(G,n,black,[X+.026,y+.044+i*.08,z+.014],[X+.026,y+.044+i*.08,Z-.014],.009);
   }
   else if(n==='Sofa'){replace();sofa(G,b,c)}
   else if(n==='Sofa_chaise'){
    replace();block(G,'Sofa_foot',joint,MATT,x+.04,y,z+.04,w-.08,.055,d);
    rounded(G,n,shade(c,.84),CLOTH,x,y+.05,z,w,.21,d,.034,.014);
   }else if(n==='Sofa_back'||n==='Sofa_arm')soften(CLOTH,.04,.034);
   else if(n==='Stool_leg'){for(const v of p.vertices)if(v[1]===Y)v[1]+=.029;p.fin=OAK}
   else if(n==='Stool_seat'||n==='Stool_back'){
    replace();
    if(n==='Stool_seat')rounded(G,n,c,CLOTH,x,y,z,w,h,d,.067,.017);
    else{
     const back=rounded(G,n,c,CLOTH,0,0,0,d,w,h,.064,.017);
     orient(back,([u,v,s])=>[X-v,y+s,Z-u]);
    }
   }
   else if(n==='Dining_table'||n==='Chair_seat')soften(BOARD,n==='Dining_table'?.024:.049,.005);
   else if(n==='Mirror_glow'){
    // A solid spacer carries the mirror clear of all the oak slats.
    for(const v of p.vertices)if(v[2]===Z)v[2]+=.018;else v[2]=z-.022;
   }else if(n==='TV'){
    p.fin=METAL;block(G,'TV_screen',[.064,.067,.078],SMOKE,x+.009,y+.009,Z,w-.018,h-.018,.002);
    block(G,'TV_indicator',steel,METAL,cx-.017,y+.003,Z,.034,.002,.001);
   }else if(n==='TV_board'){p.fin=MATT;fronts(G,b,'z+',3)}
   else if(/^Fireplace_glow_/.test(n))replace();
   else if(/^Fireplace_glass_/.test(n))p.fin=HEARTH;
   else if(n==='Kitchen_hob'){p.fin=SMOKE;cooktop(G,b)}
   else if(n==='Kitchen_oven'){p.fin=SMOKE;oven(G,b)}
   else if(n==='Kitchen_sink'){
    replace();vessel(G,n,{...b,y:Y-.188,h:.188},steel,'steel');mixer(G,x-.046,Y-.004,cz,1,0,true);
   }else if(n==='Kitchen_worktop'||n==='Laundry_worktop'){
    replace();worktop(G,n,c,b,bounds(byName(n.replace('worktop','sink'))));
   }else if(n==='Kitchen_run'){
    replace();fronts(G,b,'x+',5,3,false,.086);
    block(G,n,c,MATT,x,y,z,w,.64,d);
    block(G,n,c,MATT,X-.025,y+.64,z,.025,h-.64,d);
    for(const v of [z,Z-.027])block(G,n,c,MATT,x,y+.64,v,w-.025,h-.64,.027);
   }else if(n==='Kitchen_island'){
    p.fin=MATT;fronts(G,b,'x+',3,1,false,.087);
    const F=face(G,'x',-1,x);
    for(const v of [z+.698,z+1.298])F.panel('Island_seam',joint,MATT,v,y,0,.004,h,.002);
    for(const v of [y+.09,y+.315,y+.518,y+.724]){
     for(const a of [z,z+1.3])F.panel('Island_drawer',joint,MATT,a,v,0,.7,.005,.002);
    }
   }else if(n==='Kitchen_island_top')soften(BOARD,.011,.004);
   else if(/^(Kitchen_(filler|fridge|upper)|Pantry_cladding|Credenza_front|Wardrobe|Hall_niche_top|Surface_spot|Rack_door|HR_door|Hrv_unit_front)$/.test(n))p.fin=MATT;
   else if(/^(Herb|Bath_plant)$/.test(n)){replace();leaves(G,b)}
   else if(/^(Bathtub_inside|Bath207_inside|WC_bowl_front|WC_seat|Ensuite_WC_seat|Basin_mixer|Basin_spout|Ensuite_mixer|Laundry_mixer|Utility_mixer)$/.test(n))replace();
   else if(n==='Bathtub'||n==='Bath207_tub'){
    replace();vessel(G,n,b,c,'bath');
    if(n==='Bath207_tub'){
     rod(G,'Bath_stand',black,[x-.09,y,cz],[x-.09,Y+.18,cz],.019);
     rod(G,'Bath_spout',black,[x-.09,Y+.18,cz],[x+.15,Y+.18,cz],.014);
     rod(G,'Bath_outlet',black,[x+.15,Y+.18,cz],[x+.15,Y+.14,cz],.014);
    }
   }else if(/^(Basin|.*_basin|Laundry_sink|Utility_sink)$/.test(n)){
    replace();vessel(G,n,b,c);
    if(n==='Bath207_basin')mixer(G,x-.034,y,cz,1,0);
    else if(n==='WC206_basin'){mixer(G,cx,Y-.015,Z-.026,0,-1);block(G,'WC206_support',c,PORCELAIN,x+.038,y+.008,Z-.033,w-.076,.075,.079);}
    else if(n==='Ensuite_basin')mixer(G,cx,y,Z+.026,0,-1);
    else if(n!=='WC_basin')mixer(G,cx,n==='Laundry_sink'?Y-.01:y,z-.032,0,1,n.endsWith('_sink'));
   }else if(/^(WC_bowl|WC206|.*_WC)$/.test(n)){replace();toilet(G,n,b,c)}
   else if(/^(Mirror|WC_mirror|Ensuite_mirror|Kidsbath_mirror)$/.test(n)){
    if(n==='Mirror')for(const v of p.vertices)v[2]+=.018;
    p.fin=MIRROR;mirror(G,bounds(p),n==='Ensuite_mirror'?'z-':'z+');
   }else if(/^(Vanity|.*_vanity)$/.test(n)){
    const dir=n==='Bath207_vanity'?'x+':n==='Ensuite_vanity'?'z-':'z+';
    fronts(G,b,dir,n==='Bath205_vanity'||n==='Bath207_vanity'?2:1,2);p.fin=BOARD;
    if(n==='Bath207_vanity')mirror(G,{X:x,z:z+.07,Z:Z-.07,y:Y+.362,h:.735},'x+',true);
    if(n==='Bath205_vanity')mirror(G,{Z:z,x:x+.08,X:X-.08,y:Y+.362,h:.705},'z+',true);
   }else if(/^(Bath_screen|.*_shower_glass|Bath205_glass)$/.test(n)){p.fin=GLASS;shower(G,n,b)}
   else if(/^(.*_)?(washer|dryer)$/i.test(n)){p.fin=PORCELAIN;machine(G,b,G==='upperint')}
   else if(/^(Bath_basket|Laundry_basket|Towel_roll)$/.test(n))p.fin=WEAVE;
   else if(/^(Room20[48]|Kid[12])_duvet$/.test(n)){
    const prefix=n.split('_')[0],m=bounds(byName(prefix+'_mattress'));
    replace();guestBed(G,prefix,{...m,y:m.Y},c);
   }else if(/_mattress$/.test(n))soften(CLOTH,.046,.026);
   else if(/^(Room204|Kid[12])_chair$/.test(n)){replace();chair(G,n,b,c,!n.startsWith('Kid2'))}
   else if(/^(Landing_cushion|Bath_seat_cushion|Room208_lounge|Room208_lounge_back)$/.test(n))soften(CLOTH,.073,.031);
   else if(n==='Landing_pillow'){replace();cushion(G,n,c,d,h,.061,(u,v,t)=>[x+.033+v*.19-t,y+v,cz+u])}
   else if(/^(Rug|Pod_rug|.*_rug)$/.test(n))p.fin=WOOL;
   else if(/^(Wardrobe209|Room20[48]_wardrobe|Kid[12]_wardrobe|Laundry_cupboard|WC_wall_cabinet|Utility_sink_cabinet)$/.test(n)){
    p.fin=OAK;
    const dir=n==='Wardrobe209'&&x<1?'x+':n==='Room208_wardrobe'||n==='Kid2_wardrobe'||n==='Laundry_cupboard'?'z-':n==='Utility_sink_cabinet'?'z+':'x-';
    fronts(G,b,dir,Math.max(1,Math.round((dir[0]==='z'?w:d)/.57)),h>2.25?1:2,true,.064);
   }
  }
  parts=parts.filter(p=>!drop.has(p));ceilingLights();
 }
 // Coarse indoor light field in mirrored coordinates, stored in a WebGL 1
 // slice atlas. Rebuild only with the scene, never while walking. R is local
 // occlusion and G is evening illumination. Neither changes the solar study.
 const W=88,D=188,H=64,S=W*D;
 let texture=null,enabled=false;
 function bake(shell){
  enabled=!shell;
  if(shell){source=null;return;}
  const data=new Uint8Array(S*H*2),ink=new Uint8Array(S*H),tmp=new Uint8Array(S*H);
  const index=(i,j,k)=>2*((j>>3)*S*8+k*W*8+(j&7)*W+i);
  function obstacle(x,y,z,X,Y,Z){
   const a=Math.max(0,Math.floor(x*10+.32)),b=Math.min(W,Math.ceil(X*10-.32)),
    c=Math.max(0,Math.floor(y*10+.32)),d=Math.min(H,Math.ceil(Y*10-.32)),
    e=Math.max(0,Math.floor(z*10+.32)),f=Math.min(D,Math.ceil(Z*10-.32));
   if(a>=b)return;
   for(let j=c;j<d;j++)for(let k=e;k<f;k++)ink.fill(255,j*S+k*W+a,j*S+k*W+b);
  }
  function light(b,r,strength){
   const {x,y,z,X,Y,Z}=b;
   for(let j=Math.max(0,Math.floor((y-r)*10));j<Math.min(H,(Y+r*.45)*10);j++){
    const dy=(j+.5)/10-Y;
    for(let k=Math.max(0,Math.floor((z-r)*10));k<Math.min(D,(Z+r)*10);k++){
     const v=(k+.5)/10,dz=Math.max(0,z-v,v-Z);
     for(let i=Math.max(0,Math.floor((x-r)*10));i<Math.min(W,(X+r)*10);i++){
      const u=(i+.5)/10,dx=Math.max(0,x-u,u-X),dist=(dx*dx+dz*dz+dy*dy*(dy>0?5:.48))/(r*r);
      if(dist>=1)continue;
      const a=index(i,j,k)+1;
      data[a]=Math.min(255,data[a]+strength*(1-dist)**2/(1+dist*5));
     }
    }
   }
  }
  for(const p of parts){
   if(!room(p)&&p.group!=='ground'&&p.group!=='upper')continue;
   if(p.group==='eyeceil'&&p.name.startsWith('Attic_ceiling_slope'))continue;
   const n=p.name,b=bounds(p);
   if(evening()){
    if(/^(Globe_bulb_glow|Pendant_light)$/.test(n)&&p.group==='interior')light(b,1.46,121);
    else if(/^(Ceiling_light|Plant_light|Downlight_lens|Spot_lens|Ceiling_line_diffuser)$/.test(n))light(b,2.05,119);
    else if(n==='Desk_light')light(b,.735,235);
    else if(/^(Kitchen_upper_led|.*[Mm]irror_glow|Vanity_glow|Hall_niche_led|Bath_niche_led)$/.test(n))light(b,.94,178);
    else if(n==='Bella_diffuser'){
     // Dimmed evening scene. A broad pool at seat level, with spill at the rim.
     light({...b,y:1.55,Y:1.6},1.66,59);
     light(b,1.28,76);
    }
   }
   if(/^(Floor_|Partition|Attic_partition|Door_leaf|Kitchen_(run|island|upper|fridge)|Pantry_cladding|Sofa|Credenza_body|Fireplace_surround|Stair_(step|wall|core)|TV_board|Vanity|Bathtub|.*_(vanity|bed|wardrobe|washer|dryer|WC_box)|Wardrobe|Bath_cabinet|Hall_niche|Wet_dropped|Podhled_ceiling|Dining_table|Bed_(frame|wall_panel)|WC_wall_box|Upper_(left|right)|.*_(ground|gable|upper)_\d)/.test(n)){
    if(b.w*b.h*b.d>.003)obstacle(b.x,b.y,b.z,b.X,b.Y,b.Z);
   }
  }
  obstacle(0,2.9,0,8.3,3.3,5.55);obstacle(3.1,2.9,5.55,8.3,3.3,7.23);obstacle(0,2.9,7.23,8.3,3.3,18.5);obstacle(0,5.9,0,8.3,6.2,18.5);
  // Separable five-tap blur. The extra space around the rooms is a guard band.
  function blur(src,dst,step){
   for(let i=2*step;i<src.length-2*step;i++)
    dst[i]=(src[i-step*2]+src[i+step*2]+4*(src[i-step]+src[i+step])+6*src[i]+8)>>4;
  }
  blur(ink,tmp,1);blur(tmp,ink,W);blur(ink,tmp,S);
  for(let j=0;j<H;j++)for(let k=0;k<D;k++)for(let i=0;i<W;i++)data[index(i,j,k)]=tmp[j*S+k*W+i];
  if(!texture)texture=gl.createTexture();
  gl.activeTexture(gl.TEXTURE3);gl.bindTexture(gl.TEXTURE_2D,texture);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.LUMINANCE_ALPHA,8*W,8*D,0,gl.LUMINANCE_ALPHA,gl.UNSIGNED_BYTE,data);
  gl.activeTexture(gl.TEXTURE0);
 }
 function bind(){
  gl.activeTexture(gl.TEXTURE3);gl.bindTexture(gl.TEXTURE_2D,texture||dummyTex);
  gl.uniform1i(uniform.roomField,3);gl.uniform1f(uniform.furnished,enabled?1:0);gl.activeTexture(gl.TEXTURE0);
 }
 return {dress,door,bella,terraceBasin,bake,bind,bridge,pane:p=>p.fin===GLASS||p.fin===AMBER_GLASS,
  opacity:p=>p.fin===GLASS?.126:p.fin===AMBER_GLASS?.57:0};
})();

const ROOM_UNIFORMS=`
uniform sampler2D roomField;
uniform float furnished;
vec2 layerAt(vec2 uv,float j){
 vec2 at=(vec2(mod(j,8.),floor(j*.125))+uv)/8.;
 return texture2D(roomField,at).ra;
}
vec2 roomAt(vec3 p){
 float h=clamp(p.y*10.-.5,0.,62.);
 vec2 uv=clamp(p.xz/vec2(8.8,18.8),vec2(.007),vec2(.993));
 return mix(layerAt(uv,floor(h)),layerAt(uv,floor(h)+1.),fract(h));
}
float paneLight(vec3 ray){
 float u=abs(ray.x*.87+ray.z*.52);
 float v=smoothstep(-.4,.05,ray.y)*(1.-smoothstep(.48,.53,ray.y));
 return v*(.63*smoothstep(.72,.76,u)*(1.-smoothstep(.9,.92,u))+.56*smoothstep(.94,.95,u));
}
`;

const ROOM_SURFACES=`
if(finish>=41.&&finish<=56.){
 vec3 p=worldPos,n=nn,r=reflect(-vv,n);
 vec2 uv=abs(n.y)>.6?p.xz:vec2(abs(n.z)>abs(n.x)?p.x:p.z,p.y);
 float facing=clamp(abs(dot(n,vv)),0.,1.);
 float rim=pow(1.-facing,3.),window=paneLight(r);
 float direct=max(0.,dot(n,normalize(vec3(p.x>4.15?.72:-.72,.84,-.54))));
 float fill=mix(.727+.224*direct+.087*n.y,light,sunMode);
 vec3 c=color;
 if(finish==41.||finish==42.||finish==52.){
  vec2 wood=finish==41.?uv:uv.yx;
  if(abs(n.y)>.6)wood=p.x<-.19||(p.z>6.18&&p.z<9.3&&p.x>5.1&&p.y<1.17)?p.xz:p.zx;   // deck and dining boards run along z
  float line=wood.x+.024*vnoise(wood*vec2(7.,1.24))+.007*sin(17.*wood.x+2.25*wood.y);
  float annual=vnoise(vec2(line*68.,wood.y*1.7)),fine=vnoise(vec2(line*252.,wood.y*13.));
  float pore=vnoise(vec2(wood.x*435.,wood.y*54.));
  float tone=.893+.13*annual+.07*fine+.039*pore;
  tone+=.016*sin(line*301.+annual*7.)+.022*sin(line*106.+fine);
  if(finish==52.&&abs(n.y)<.2)tone*=.73;
  base=c*fill*tone+vec3(1.,.86,.68)*(.044*window+.072*rim);
 }else if(finish==43.||finish==53.||finish==55.){
  float fuzz=hash(floor(uv*552.)),yarn=vnoise(uv*84.);
  float weft=sin(uv.x*246.)*sin(uv.y*241.);
  float thread=finish==53.?.085:.023;
  float detail=.934+.075*yarn+.059*fuzz+thread*weft;
  if(finish==53.)detail*=.91+.1*sin(p.y*430.);
  base=c*detail*(fill+.10*rim);
  if(finish==55.&&p.y<.27&&p.x>4.1){
   float edge=min(1.55-abs(p.x-5.7),1.325-abs(p.z-2.225));
   if(abs(edge-.043)<.005||abs(edge-.065)<.003)base*=.792;
   base*=.64+.36*smoothstep(.145,.435,distance(p.xz,vec2(5.39,1.87)));
  }
 }else if(finish==44.){
  base=c*(fill+.035*vnoise(uv*67.))+.024*window+.028*rim;
 }else if(finish==45.||finish==47.){
  float ceramic=finish==47.?1.:0.;
  float spec=pow(max(0.,dot(r,normalize(vec3(.58,.71,-.396)))),20.);
  float brush=.5+.5*sin(r.y*14.+r.z*.71);
  base=c*(fill+.126*brush*(1.-ceramic)+.039*ceramic)+vec3(.11,.115,.12)*(window+.71*rim)+.156*spec;
 }else if(finish==46.){
  base=vec3(.494,.647,.704)+.41*window+.21*rim;
 }else if(finish==48.){
  // A soft study reflection. Intersect the reflected ray with the opposite wall
  // and floor to keep the horizon and material transitions tied to the viewpoint.
  float y=p.y-(p.y>3.?3.3:.24);
  float span=p.z<7.?1.92:p.z<9.?2.73:p.z<11.?1.1:2.61;
  vec3 hit=p+r*span/max(.22,abs(dot(n,r)));
  float h=y+hit.y-p.y;
  float t=abs(n.z)>.5?hit.x:hit.z;
  vec3 wall=mix(vec3(.679,.649,.605),vec3(.938,.918,.872),smoothstep(.15,2.4,h));
  wall=mix(wall,vec3(.89,.88,.86),smoothstep(2.31,2.46,h));
  wall=mix(vec3(.58,.535,.47),wall,smoothstep(-.05,.08,h));
  if(p.y<3.&&p.z<8.){
   float niche=(1.-smoothstep(.39,.405,abs(t-2.05)))*(1.-smoothstep(.15,.168,abs(h-1.26)));
   vec2 lines=abs(fract(vec2(t/1.2,h/.6)+.5)-.5);
   wall*=.96+.04*smoothstep(.001,.009,min(lines.x,lines.y));
   wall=mix(wall,vec3(.535,.483,.425),niche);
   wall+=vec3(.19,.132,.066)*niche*smoothstep(1.23,1.42,h);
   float shower=(1.-smoothstep(.101,.12,abs(t-2.55)))*(1.-smoothstep(.009,.021,abs(h-2.08)));
   float riser=(1.-smoothstep(.006,.015,abs(t-2.8)))*(1.-smoothstep(.44,.462,abs(h-1.35)));
   wall=mix(wall,vec3(.233,.22,.21),max(shower,riser));
  }
  float side=smoothstep(1.13,1.4,abs(t-(abs(n.z)>.5?p.x:p.z)));
  if(p.y>3.&&abs(n.x)>.5&&p.z>11.){
   float dist=(p.x-1.12)/max(.15,-r.x);
   float u=p.z+r.z*dist-12.18,v=y+r.y*dist-1.83;
   float roof=1.-smoothstep(.37,.39,abs(u));
   roof*=1.-smoothstep(.53,.58,abs(v));
   wall=mix(vec3(.813,.804,.79)+.18*clamp(v,-1.,.51),vec3(.88,.947,.985),roof);
   side=.26;
  }
  base=mix(wall,vec3(.64,.705,.706),side)*vec3(.935,.966,1.)+.085*window+.049*rim;
 }else if(finish==49.){
  float lit=night>.5?(deep>.5&&color.x>.68?0.:1.):0.;
  float shine=pow(max(0.,dot(r,normalize(vec3(-.72,.54,.42)))),36.);
  base=mix(vec3(.735,.379,.096),vec3(1.18,.523,.128),lit)*(.83+.19*facing+.07*n.y);
  base+=vec3(1.,.93,.79)*(.375*window+.21*rim+.44*shine);
 }else if(finish==56.){
  // Light reflected from the curved diffuser onto the matte centre at L1.
  float d=distance(p.xz,vec2(5.75,2.75));
  float spill=pow(clamp(d/.323,0.,1.),4.);
  float lit=night>.5&&deep<.5?1.:0.;
  base=c*mix(.89-.1*spill+.21*lit*spill,light,sunMode);
 }else if(finish==50.){
  base=c*(.74+.39*r.y)+vec3(.072,.084,.093)*(window+.62*rim+.35*max(r.y+.4,0.));
 }else if(finish==51.){
  float u=abs(n.z)>.5?p.x-2.767:p.z-4.354;
  float w=abs(n.z)>.5?.295:.154;
  float h=p.y-.70;
  float a=vnoise(vec2(u*19.+h*2.,h*6.));
  float b=vnoise(vec2(u*45.+a*2.7,h*8.6));
  float fire=clamp((a*.53+b*.47)*1.31-2.34*h-2.2*abs(u),0.,1.);
  float border=smoothstep(.016,.029,min(w-abs(u),min(h,.407-h)));
  vec3 flame=mix(vec3(.116,.083,.061),vec3(1.,.312,.044),smoothstep(.07,.38,fire));
  flame+=vec3(.13,.525,.205)*smoothstep(.34,.68,fire);
  if(h<.075+.028*a)flame*=.32+.71*vnoise(uv*79.);
  base=mix(vec3(.082,.08,.08),flame+.067*window,border);
 }else base=c*light;
}else
`;

const ROOM_FIELD=`
// Stop the room field inside the insulated slope. The rectangular atlas extends
// above the eaves and would otherwise project attic partitions onto the tiles.
float atticCeiling=4.118+min(worldPos.x,8.3-worldPos.x);
if(furnished>.5&&sunMode<.5&&worldPos.x>.23&&worldPos.x<8.07&&worldPos.z>.23&&worldPos.z<18.27&&worldPos.y>.22&&worldPos.y<min(5.94,atticCeiling+.15)&&(worldPos.y>3.26||worldPos.z<11.63||worldPos.z>16.38)){
 vec2 field=roomAt(worldPos+nn*.12);
 if(finish<30.||finish>40.){
  float occlusion=clamp((field.r-.066)*.61,0.,.35);
  float h=worldPos.y-(worldPos.y>3.?3.3:.24);
  float low=(1.-smoothstep(-.052,.23,h))*(1.-abs(nn.y));
  float high=smoothstep(2.26,2.67,h)*(1.-abs(nn.y));
  float slope=worldPos.y>3.?1.-smoothstep(-.04,.28,atticCeiling-worldPos.y):0.;
  float ambient=1.012-occlusion-.076*low-.034*high-.048*slope;
  if(finish!=48.&&finish!=49.&&finish!=51.)base*=ambient;
  if(night>.5&&deep<.5&&finish!=49.&&finish!=51.)base+=base*field.g*vec3(1.36,.989,.64);
 }
}
if(finish==49.||finish==51.){
 if(deep>.5||night>.5&&finish==49.&&emissive<.5)base*=vec3(.435,.34,.23);
}else if(finish==54.&&night>.5&&deep<.5)base=vec3(1.,.919,.745);
else
`;
