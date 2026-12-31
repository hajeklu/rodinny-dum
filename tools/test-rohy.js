// Checks of rohy-vypocet.js on made-up slabs with a known shape: node tools/test-rohy.js
const assert=require('assert'),R=require('../rohy-vypocet.js');
global.window={};require('../prvni-rada.js');
const D={W:8300,L:11900,P:4200,T:2400},O={W:8500,L:12100,P:4000,T:2600};
let seed=7;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647,ri=a=>(rnd()*2-1)*a;
const measure=(p,ids=R.MEAS.map(m=>m.id),noise=0)=>Object.fromEntries(R.MEAS.filter(m=>ids.includes(m.id)).map(m=>[m.id,R.dist(p[m.a],p[m.b])+ri(noise)]));
// turn a shape into the frame of the solver: corner 1 at the origin, corner 2 on the x axis
const norm=p=>{const th=Math.atan2(p[1][1]-p[0][1],p[1][0]-p[0][0]);return p.map(q=>R.rot([q[0]-p[0][0],q[1]-p[0][1]],th))};
const err=(a,b)=>Math.max(...a.map((p,i)=>R.dist(p,b[i])));
const jitter=(d,a)=>R.target(d).map(([x,s])=>[x+ri(a),s+ri(a)]);
const near=(a,b,t,m)=>assert(Math.abs(a-b)<=t,`${m}: ${a} vs ${b}`);

// 1. full measurement finds the slab again, also when it is 40 cm longer than drawn
for(let k=0;k<200;k++){const d={W:O.W+ri(60),L:O.L+ri(200),P:O.P+ri(400),T:O.T+ri(60)},p=norm(jitter(d,30)),s=R.shape(measure(p),O);assert(err(s.pts,p)<1.5,'shape '+err(s.pts,p))}
// 2. without the optional distances corners 1–4, 7, 8 still come out
const core=R.MEAS.map(m=>m.id).filter(i=>!['p1','p2','u5','u6'].includes(i));
for(let k=0;k<200;k++){const p=norm(jitter(O,25)),s=R.shape(measure(p,core),O);for(const i of [0,1,2,3,6,7])assert(R.dist(s.pts[i],p[i])<2,'core '+i+' '+R.dist(s.pts[i],p[i]))}
// 3. tape noise of 3 mm stays small and raises no false alarm; a 60 mm slip is caught
let alarms=0;for(let k=0;k<100;k++){const m=measure(norm(jitter(O,20)),core,3),c=R.crossCheck(m,O);if(Object.values(c).some(q=>!q.ok))alarms++}
assert(alarms===0,'false alarms '+alarms);
for(const id of ['w1','l1','l2','u1','u2']){const m=measure(norm(jitter(O,15)),core);m[id]+=60;assert(Object.values(R.crossCheck(m,O)).some(q=>!q.ok),'missed slip '+id)}
// 4. perfect slab: wall sits exactly on the concrete edge
{const c=R.inset(R.target(O).map(([x,s])=>[x,s]),100),p=R.place(c,{W:8300,L:11900,T:2400});for(const g of p.gaps){near(g.side,0,.6,'side');near(g.end,0,2.6,'end')}near(p.dims.P,4200,2.5,'passage')}
// 5. skewed slab: gaps equal a brute-force best over rotation, and the placed wall is an exact rectangle
for(let k=0;k<60;k++){const c=norm(jitter(D,20)),p=R.place(c,{W:8300,L:11900,T:2400}),w=p.wall;
 near(R.dist(w[0],w[2]),Math.hypot(8300,11900),.01,'diag');near(R.dist(w[1],w[7]),Math.hypot(8300,11900+p.dims.P+2400),.01,'diag8');
 const worst=q=>Math.min(...q.gaps.flatMap(g=>[g.side,g.end]));let best=-1e9;
 for(let t=-6;t<=6;t+=.25)for(let x=-40;x<=40;x+=4)for(let s=-40;s<=40;s+=4){const th=p.th+t/1e3,o=[w[0][0]+x,w[0][1]+s],W=R.target(p.dims).map(q=>{const z=R.unrot(q,th);return [z[0]+o[0],z[1]+o[1]]});best=Math.max(best,Math.min(...R.gaps(c,W,th).flatMap(g=>[g.side,g.end])))}
 assert(worst(p)>=best-3.5,`placement ${worst(p)} brute ${best}`)}
// 6. "to the edge of the slab" sizes never hang over
for(let k=0;k<60;k++){const c=norm(jitter({...D,L:12030},20)),f=R.place(c,D&&{W:8300,L:11900,T:2400}).fits,q={W:Math.floor(f.W/5)*5,L:Math.floor(f.L/5)*5,T:Math.floor(f.T/5)*5},p=R.place(c,q);
 for(const g of p.gaps){assert(g.side>-3,'side over '+g.side);assert(g.end>-4,'end over '+g.end)}}
// 7. one displaced block: only that block is told to move, back by the same amount and direction
for(let k=0;k<8;k++){const t=R.target(D),p=t.map(q=>[...q]),d=[ri(20),14];p[k]=[p[k][0]+d[0],p[k][1]+d[1]];
 const s=R.shape(measure(norm(p)),D,2),m=R.moves(s.pts,D,[0,1,2,3,4,5,6,7]),go=m.mv.filter(q=>q.len>3);
 assert.deepStrictEqual(go.map(q=>q.k),[k]);near(go[0].x,-d[0],1.5,'x');near(go[0].s,-d[1],1.5,'s')}
// 8. applying the advised moves gives the exact rectangle; a pinned corner stays put
for(let k=0;k<100;k++){const p=norm(jitter(D,15)),pin=[k%8],s=R.shape(measure(p),D,2),m=R.moves(s.pts,D,[0,1,2,3,4,5,6,7],pin);
 assert(m.mv.find(q=>q.k===pin[0]).len<.01,'pinned moved');
 const c=Math.cos(m.th),n=Math.sin(m.th),q=p.map((a,i)=>{const v=m.mv[i];return [a[0]+v.x*c-v.s*n,a[1]+v.x*n+v.s*c]});
 for(const e of R.MEAS){const T=R.target(D);near(R.dist(q[e.a],q[e.b]),R.dist(T[e.a],T[e.b]),3,'after move '+e.id)}}
// 9. first-course runs add up to the drawn walls and the adjusted cuts to the new ones
for(const r of window.PRVNI_RADA){const sum=r.pieces.reduce((q,p)=>q+p[1],0),want=r.axis==='x'?8300:'GH'.includes(r.id)?1800:11300;assert.strictEqual(sum,want,r.id);
 for(const d of [-400,-60,-5,0,37,130,600]){const c=R.cuts(r,d);assert.strictEqual(sum-c.from+c.to+590*c.full,want+d,r.id+' '+d);assert(c.to>=0&&c.to<=590)}}
console.log('ok');
