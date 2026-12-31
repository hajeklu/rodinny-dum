// Geometry behind rohy-zdiva.html: shape of the slab from taped distances, the masonry rectangle placed on it,
// and the moves that bring laid corner blocks to that rectangle. No DOM here, so tools/test-rohy.js can run it in Node.
// Everything is in millimetres. x runs along the front gable from the driveway side (north) to the HS side (south),
// s from the front gable back to the plant room. Corners 1–4 are the house, 5–8 the plant room behind the passage.
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory();else root.Rohy=factory()})(this,function(){
'use strict';
// [id, corner, corner]; the last four are optional refinements.
const MEAS=[['w1',1,2],['w2',4,3],['l1',1,4],['l2',2,3],['u1',1,3],['u2',2,4],
 ['l3',1,8],['l4',2,7],['w4',8,7],['u3',1,7],['u4',2,8],['t1',5,8],['t2',6,7],['w3',5,6],
 ['p1',4,5],['p2',3,6],['u5',5,7],['u6',6,8]].map(([id,a,b])=>({id,a:a-1,b:b-1}));
const byId=Object.fromEntries(MEAS.map(m=>[m.id,m]));
const N=16,X=i=>2*i,S=i=>2*i+1;

function solveLinear(A,b){   // Gauss–Jordan with pivoting; returns {x, inv}
 const n=b.length,M=A.map((r,i)=>[...r,...r.map((_,j)=>i===j?1:0),b[i]]);
 for(let c=0;c<n;c++){let p=c;for(let r=c+1;r<n;r++)if(Math.abs(M[r][c])>Math.abs(M[p][c]))p=r;
  [M[c],M[p]]=[M[p],M[c]];const d=M[c][c];for(let k=c;k<=2*n;k++)M[c][k]/=d;
  for(let r=0;r<n;r++)if(r!==c){const f=M[r][c];if(f)for(let k=c;k<=2*n;k++)M[r][k]-=f*M[c][k]}}
 return {x:M.map(r=>r[2*n]),inv:M.map(r=>r.slice(n,2*n))};
}
// Weak expectations that only matter where nothing was measured: lengths as drawn, opposite sides alike, sides straight and
// roughly square. Corner 1 is the origin and the front gable gives the direction.
function priors(d){
 const P=[],add=(sig,val,...t)=>P.push({sig,val,t}),r=d.P+d.T,L=d.L;
 add(.01,0,[X(0),1]);add(.01,0,[S(0),1]);add(.01,0,[S(1),1]);
 add(100,d.W,[X(1),1],[X(0),-1]);
 for(const [a,b] of [[3,2],[4,5],[7,6]]){add(30,0,[X(b),1],[X(a),-1],[X(1),-1],[X(0),1]);add(40,0,[S(b),1],[S(a),-1])}
 add(150,L,[S(3),1],[S(0),-1]);add(300,d.P,[S(4),1],[S(3),-1]);add(60,d.T,[S(7),1],[S(4),-1]);
 add(40,0,[X(3),1],[X(0),-1]);
 add(50,0,[X(7),1],[X(3),-1-r/L],[X(0),r/L]);
 add(25,0,[X(4),1],[X(3),-d.T/r],[X(7),-d.P/r]);
 return P;
}
// meas = {id: mm}. Returns corner positions and how sure each derived distance is.
function shape(meas,dims,sigma=4){
 const {W,L,P,T}=dims,s=[0,L,L+P,L+P+T];
 let v=[0,s[0],W,s[0],W,s[1],0,s[1],0,s[2],W,s[2],W,s[3],0,s[3]];
 const pri=priors(dims),obs=MEAS.filter(m=>meas[m.id]>0);let inv;
 // After the first solution the expectations are re-centred on it a few times: they keep deciding what nobody measured,
 // but stop pulling the measured corners by a few millimetres.
 for(let pass=0;pass<6;pass++){if(pass)for(const p of pri)p.val=p.t.reduce((q,[i,c])=>q+c*v[i],0);
 for(let it=0;it<25;it++){
  const A=Array.from({length:N},()=>new Array(N).fill(0)),b=new Array(N).fill(0);
  const row=(t,res,sig)=>{const w=1/(sig*sig);for(const [i,c] of t){b[i]+=w*c*res;for(const [j,e] of t)A[i][j]+=w*c*e}};
  for(const p of pri)row(p.t,p.val-p.t.reduce((q,[i,c])=>q+c*v[i],0),p.sig);
  for(const m of obs){const [t,d]=grad(v,m);row(t,meas[m.id]-d,sigma)}
  const r=solveLinear(A,b);inv=r.inv;v=v.map((q,i)=>q+r.x[i]);
  if(Math.max(...r.x.map(Math.abs))<1e-4)break;
 }}
 const pts=[...Array(8)].map((_,i)=>[v[X(i)],v[S(i)]]);
 const sd=m=>{const [t]=grad(v,m);let q=0;for(const [i,c] of t)for(const [j,e] of t)q+=c*e*inv[i][j];return Math.sqrt(Math.max(0,q))};
 return {pts,dist:id=>dist(pts[byId[id].a],pts[byId[id].b]),sd:id=>sd(byId[id]),
  sdPoint:i=>Math.sqrt(Math.max(0,inv[X(i)][X(i)]+inv[S(i)][S(i)]))};
}
function grad(v,m){const dx=v[X(m.b)]-v[X(m.a)],ds=v[S(m.b)]-v[S(m.a)],d=Math.hypot(dx,ds)||1;
 return [[[X(m.b),dx/d],[X(m.a),-dx/d],[S(m.b),ds/d],[S(m.a),-ds/d]],d]}
const dist=(p,q)=>Math.hypot(p[0]-q[0],p[1]-q[1]);

// What each distance should be according to all the others; ok=false when the tape reading contradicts them.
function crossCheck(meas,dims,sigma=4){
 const out={};
 for(const m of MEAS){const rest={...meas};delete rest[m.id];const s=shape(rest,dims,sigma),pred=s.dist(m.id),sd=s.sd(m.id);
  const has=meas[m.id]>0,diff=has?meas[m.id]-pred:null;
  out[m.id]={pred,sd,diff,sure:sd<15,ok:!has||Math.abs(diff)<=Math.max(10,3*Math.hypot(sd,sigma))}}
 return out;
}

// Move every edge of both rectangles inwards by d (outer XPS edge -> concrete edge).
function inset(pts,d){
 if(!d)return pts.map(p=>[...p]);
 const out=[];
 for(const base of [0,4]){const q=pts.slice(base,base+4),c=[(q[0][0]+q[2][0])/2,(q[0][1]+q[2][1])/2];
  const lines=q.map((p,i)=>{const r=q[(i+1)%4],l=dist(p,r);let n=[-(r[1]-p[1])/l,(r[0]-p[0])/l];
   if((c[0]-p[0])*n[0]+(c[1]-p[1])*n[1]<0)n=[-n[0],-n[1]];return {p:[p[0]+n[0]*d,p[1]+n[1]*d],u:[(r[0]-p[0])/l,(r[1]-p[1])/l]}});
  for(let i=0;i<4;i++)out.push(cross(lines[(i+3)%4],lines[i]));}
 return out;
}
function cross(a,b){const D=a.u[0]*b.u[1]-a.u[1]*b.u[0],t=((b.p[0]-a.p[0])*b.u[1]-(b.p[1]-a.p[1])*b.u[0])/D;return [a.p[0]+t*a.u[0],a.p[1]+t*a.u[1]]}
const rot=(p,th)=>{const c=Math.cos(th),s=Math.sin(th);return [p[0]*c+p[1]*s,-p[0]*s+p[1]*c]};   // into a frame turned by th
const unrot=(p,th)=>rot(p,-th);

// Straight masonry on the concrete: house and plant room share the direction and both long wall lines. The two slabs are separate,
// so the passage P comes out of where each of them lies, unless dims.P is given. align.x / align.s: -1 | 0 | 1 says where spare
// room goes (-1 = wall flush with the driveway side / front gable, 1 = flush with the HS side / the passage).
function place(conc,dims,align={x:0,s:0}){
 const {W,L,T}=dims;
 const at=th=>{
  const c=conc.map(p=>rot(p,th)),xAt=(i,j,s)=>c[i][0]+(c[j][0]-c[i][0])*(s-c[i][1])/(c[j][1]-c[i][1]),
   sAt=(i,j,x)=>c[i][1]+(c[j][1]-c[i][1])*(x-c[i][0])/(c[j][0]-c[i][0]);
  let x0=c[0][0],t=c[0][1],t2=c[4][1],r;
  for(let k=0;k<5;k++){
   const s=[t,t+L,t2,t2+T],x=[x0,x0+W];
   const xl=Math.max(xAt(0,3,s[0]),xAt(0,3,s[1]),xAt(4,7,s[2]),xAt(4,7,s[3])),xr=Math.min(xAt(1,2,s[0]),xAt(1,2,s[1]),xAt(5,6,s[2]),xAt(5,6,s[3]));
   const f=Math.max(sAt(0,1,x[0]),sAt(0,1,x[1])),b=Math.min(sAt(3,2,x[0]),sAt(3,2,x[1])),tf=Math.max(sAt(4,5,x[0]),sAt(4,5,x[1])),tb=Math.min(sAt(7,6,x[0]),sAt(7,6,x[1]));
   const fixed=dims.P>0,lo=fixed?Math.max(f,tf-L-dims.P):f,hi=fixed?Math.min(b-L,tb-L-dims.P-T):b-L,sx=xr-xl-W,ss=hi-lo,st=tb-tf-T;
   x0=align.x<0?xl:align.x>0?xr-W:xl+sx/2;t=align.s<0?lo:align.s>0?hi:lo+ss/2;
   t2=fixed?t+L+dims.P:tf+st/2;
   r={th,x0,t,P:t2-t-L,slackX:sx,slackS:ss,slackT:fixed?ss:st,fits:{W:xr-xl,L:b-f,P:tf-b,T:tb-tf}};
  }
  r.cost=Math.max(-r.slackX,-r.slackS,-r.slackT)-.02*(r.slackX+r.slackS+r.slackT);return r};
 let a=-.03,b=.03;const g=(Math.sqrt(5)-1)/2;
 for(let k=0;k<70;k++){const m=b-g*(b-a),n=a+g*(b-a);if(at(m).cost<at(n).cost)b=n;else a=m}
 const r=at((a+b)/2),P=dims.P>0?dims.P:Math.round(r.P/5)*5,used={W,L,P,T},th=r.th;
 const wall=target(used).map(([x,s])=>unrot([r.x0+x,r.t+s],th));
 return {...r,dims:used,wall,gaps:gaps(conc,wall,th)};
}
const target=({W,L,P,T})=>[[0,0],[W,0],[W,L],[0,L],[0,L+P],[W,L+P],[W,L+P+T],[0,L+P+T]];
// Distance of each masonry corner from the concrete edge: side = along the gable, end = along the house. Plus is inside, minus hangs over.
function gaps(conc,wall,th){
 const c=conc.map(p=>rot(p,th)),w=wall.map(p=>rot(p,th));
 const SIDE=[[0,3,1],[1,2,-1],[1,2,-1],[0,3,1],[4,7,1],[5,6,-1],[5,6,-1],[4,7,1]],END=[[0,1,1],[0,1,1],[3,2,-1],[3,2,-1],[4,5,1],[4,5,1],[7,6,-1],[7,6,-1]];
 return w.map((p,i)=>{const [a,b,q]=SIDE[i],[e,f,r]=END[i];
  const x=c[a][0]+(c[b][0]-c[a][0])*(p[1]-c[a][1])/(c[b][1]-c[a][1]),s=c[e][1]+(c[f][1]-c[e][1])*(p[0]-c[e][0])/(c[f][0]-c[e][0]);
  return {side:q*(p[0]-x),end:r*(p[1]-s)}});
}

// Laid corners -> moves onto the exact rectangle. Tries every pair of corners as the fixed base and keeps the one that leaves
// the most blocks alone. idx = corners to judge, pinned = corners that must not move.
function moves(pts,dims,idx,pinned=[],tol=3){
 const Q=target(dims);let best=null;
 const pin=pinned.filter(i=>idx.includes(i));
 for(const i of idx)for(const j of idx){
  if(i===j)continue;if(pin.length===1&&i!==pin[0])continue;if(pin.length>1&&!(pin.includes(i)&&pin.includes(j)))continue;
  const th=Math.atan2(pts[j][1]-pts[i][1],pts[j][0]-pts[i][0])-Math.atan2(Q[j][1]-Q[i][1],Q[j][0]-Q[i][0]);
  const c=Math.cos(th),s=Math.sin(th),map=q=>{const dx=q[0]-Q[i][0],ds=q[1]-Q[i][1];return [pts[i][0]+dx*c-ds*s,pts[i][1]+dx*s+ds*c]};
  const mv=idx.map(k=>{const g=map(Q[k]),d=[g[0]-pts[k][0],g[1]-pts[k][1]];return {k,goal:g,x:d[0]*c+d[1]*s,s:-d[0]*s+d[1]*c,len:Math.hypot(...d)}});
  const n=mv.filter(m=>m.len>tol).length,sum=mv.reduce((q,m)=>q+m.len,0);
  if(!best||n<best.n||(n===best.n&&sum<best.sum-1e-6))best={n,sum,mv,th,base:[i,j]};
 }
 return best;
}

// First-course cuts for other wall lengths: the largest cut of a run takes the difference, whole blocks go in or out when it runs over.
function cuts(run,delta,block=590){
 const list=run.pieces.map((p,i)=>({i,type:p[0],len:p[1]})).filter(p=>p.type==='cut');
 if(!list.length)return null;
 const big=list.reduce((a,b)=>b.len>a.len?b:a);let len=big.len+delta,full=0;
 while(len<0){len+=block;full--}while(len>block){len-=block;full++}
 return {i:big.i,from:big.len,to:Math.round(len),full};
}
return {MEAS,shape,crossCheck,inset,place,gaps,target,moves,cuts,dist,rot,unrot};
});
