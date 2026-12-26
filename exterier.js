// The house from outside in physically based materials (exterier.html), the counterpart of obyvak.html.
// Classic script with dynamic imports, so the page also opens by a double click from disk.
// The geometry is the studio's own `parts` list (final, mirrored, as-built coordinates, metres, y up; −z street, −x terrace and
// garden, +x driveway), read from index.html in a hidden frame, so the page never drifts from the model. On top of it this file only
// refines surfaces the studio draws in a shader or as blocks: roof tiles get their shape and glaze (and ridge tiles on top), the driveway real
// setts, the lawn blades, the trees leaves. Nothing else is added to the design; the surroundings are the studio's (ČÚZK terrain, orthophoto, neighbours, trees).
(async()=>{
const $=id=>document.getElementById(id),sleep=ms=>new Promise(r=>setTimeout(r,ms)),Q=new URLSearchParams(location.search);
const setLoad=(t,s='')=>{$('load').innerHTML=t+(s?`<small>${s}</small>`:'');};
let THREE,Sky,EffectComposer,RenderPass,GTAOPass,OutputPass;
try{
 THREE=await import('three');({Sky}=await import('three/addons/objects/Sky.js'));({EffectComposer}=await import('three/addons/postprocessing/EffectComposer.js'));
 ({RenderPass}=await import('three/addons/postprocessing/RenderPass.js'));({GTAOPass}=await import('three/addons/postprocessing/GTAOPass.js'));({OutputPass}=await import('three/addons/postprocessing/OutputPass.js'));
}catch(e){console.error(e);setLoad('Nenačetla se knihovna three.js.','Stránka potřebuje internet.');return;}

// AgX with a photographic look on top: a mild S-curve and a little saturation. Has to be in place before any material compiles.
THREE.ShaderChunk.tonemapping_pars_fragment=THREE.ShaderChunk.tonemapping_pars_fragment.replace(/vec3 CustomToneMapping\( vec3 color \) \{ return color; \}/,`
vec3 CustomToneMapping( vec3 color ) { vec3 c = pow( clamp( AgXToneMapping( color ), 0., 1. ), vec3( 1. / 2.2 ) );
 c = mix( c, c * c * ( 3. - 2. * c ), .44 ); c += .035 * c * ( 1. - c ) * ( 1. - c ) * 4.; float l = dot( c, vec3( .2126, .7152, .0722 ) ); c = clamp( mix( vec3( l ), c, mix( .98, 1.22, smoothstep( .05, .5, l ) ) ), 0., 1. ); return pow( c, vec3( 2.2 ) ); }`);

// ------------------------------------------------------------------------------------------------------------------------------
// 1. Source: parts and the sun from the studio (same bridge as obyvak.html), orthophoto from teren/okoli.js
// ------------------------------------------------------------------------------------------------------------------------------
function ask(fr,msg,timeout){return new Promise((res,rej)=>{const id=Math.random().toString(36).slice(2);
 const on=e=>{const d=e.data;if(e.source!==fr.contentWindow||!d||d.obyvak!==msg.obyvak||d.id!==id)return;removeEventListener('message',on);clearTimeout(t);res(d);};
 const t=setTimeout(()=>{removeEventListener('message',on);rej(new Error('3D studie neodpověděla (index.html ve stejné složce?).'));},timeout);
 addEventListener('message',on);fr.contentWindow.postMessage(Object.assign({id},msg),'*');});}
async function loadSource(){const fr=$('src');fr.src='index.html'+(Q.has('stit')?'?stit='+encodeURIComponent(Q.get('stit')):'');await new Promise(r=>{fr.onload=r;});
 const {parts}=await ask(fr,{obyvak:'parts'},120000);if(!parts||!parts.length)throw new Error('Model domu se nenačetl.');
 return {parts,sun:(day,min)=>ask(fr,{obyvak:'sun',day,min},15000)};}
const script=u=>new Promise(ok=>{const s=document.createElement('script');s.src=u;s.onload=()=>ok(true);s.onerror=()=>ok(false);document.head.append(s);});
const image=u=>new Promise(ok=>{if(!u)return ok(null);const i=new Image();i.onload=()=>ok(i);i.onerror=()=>ok(null);i.src=u;});

// Plan point → E, N metres from the centre of the building, as geoEN in index.html.
const RAD=Math.PI/180,GEO={SA:Math.sin(163.06*RAD),CA:Math.cos(163.06*RAD),SB:Math.sin(73.06*RAD),CB:Math.cos(73.06*RAD)};
const geoEN=(x,z)=>{const dx=4.15-x,dz=z-9.25;return [dx*GEO.SA+dz*GEO.SB,dx*GEO.CA+dz*GEO.CB];};
const geoXZ=(e,n)=>[4.15-(e*GEO.SA+n*GEO.CA),9.25+e*GEO.SB+n*GEO.CB];

// ------------------------------------------------------------------------------------------------------------------------------
// 2. Noise, colour, textures (neutral detail; the colour comes from the vertices)
// ------------------------------------------------------------------------------------------------------------------------------
const H32=(i,j,s)=>{let n=(Math.imul(i,374761393)+Math.imul(j,668265263)+Math.imul(s,1442695041))|0;n=Math.imul(n^(n>>>13),1274126177);n^=n>>>16;return (n>>>0)/4294967296;};
function vn(x,y,px,py,s){const xi=Math.floor(x),yi=Math.floor(y),xf=x-xi,yf=y-yi,u=xf*xf*(3-2*xf),v=yf*yf*(3-2*yf);
 const i0=((xi%px)+px)%px,i1=(i0+1)%px,j0=((yi%py)+py)%py,j1=(j0+1)%py,a=H32(i0,j0,s),b=H32(i1,j0,s),c=H32(i0,j1,s),d=H32(i1,j1,s);
 return a+(b-a)*u+(c-a)*v+(a-b-c+d)*u*v;}
function fbm(x,y,px,py,s,oct=4){let t=0,a=.5,f=1,n=0;for(let o=0;o<oct;o++){t+=a*vn(x*f,y*f,px*f,py*f,s+o*31);n+=a;a*=.5;f*=2;}return t/n;}
const nz=(x,z,k,s,oct=3)=>fbm(x/k+500,z/k+500,1<<16,1<<16,s,oct);   // aperiodic noise over the plan, feature size k metres
function rng(seed){let a=seed>>>0;return()=>{a=(a+0x6D2B79F5)|0;let t=Math.imul(a^(a>>>15),1|a);t=t+Math.imul(t^(t>>>7),61|t)^t;return((t^(t>>>14))>>>0)/4294967296;};}
const sstep=(a,b,x)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t);},clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),mix=(a,b,t)=>a+(b-a)*t,mix3=(a,b,t)=>[mix(a[0],b[0],t),mix(a[1],b[1],t),mix(a[2],b[2],t)];
const toLin=v=>v<=.04045?v/12.92:Math.pow((v+.055)/1.055,2.4),lin=(c,k=1)=>[toLin(c[0])*k,toLin(c[1])*k,toLin(c[2])*k];
let maxAniso=8;
function canvasTex(data,W,H,srgb){const cv=document.createElement('canvas');cv.width=W;cv.height=H;cv.getContext('2d').putImageData(new ImageData(data,W,H),0,0);
 const t=new THREE.CanvasTexture(cv);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.colorSpace=srgb?THREE.SRGBColorSpace:THREE.NoColorSpace;t.anisotropy=maxAniso;t.generateMipmaps=true;t.minFilter=THREE.LinearMipmapLinearFilter;return t;}
// fn(s,t,o) fills o=[r,g,b,height,rough] for tile coordinates 0..1; only the maps asked for in `want` are kept.
function makeTex(W,H,fn,normalStrength,want='anr'){
 const alb=new Uint8ClampedArray(W*H*4),rgh=new Uint8ClampedArray(W*H*4),hg=new Float32Array(W*H),o=[1,1,1,0,1];
 for(let y=0;y<H;y++){const t=(y+.5)/H;for(let x=0;x<W;x++){fn((x+.5)/W,t,o);const i=y*W+x,k=i*4;
  alb[k]=o[0]*255;alb[k+1]=o[1]*255;alb[k+2]=o[2]*255;alb[k+3]=255;hg[i]=o[3];rgh[k]=rgh[k+1]=rgh[k+2]=o[4]*255;rgh[k+3]=255;}}
 const nrm=new Uint8ClampedArray(W*H*4);
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){const xl=(x+W-1)%W,xr=(x+1)%W,yu=(y+H-1)%H,yd=(y+1)%H;
  const dx=(hg[y*W+xr]-hg[y*W+xl])*normalStrength,dy=(hg[yd*W+x]-hg[yu*W+x])*normalStrength,l=Math.hypot(dx,dy,1),k=(y*W+x)*4;
  nrm[k]=(-dx/l*.5+.5)*255;nrm[k+1]=(dy/l*.5+.5)*255;nrm[k+2]=(1/l*.5+.5)*255;nrm[k+3]=255;}
 return {map:want.includes('a')?canvasTex(alb,W,H,true):null,normal:want.includes('n')?canvasTex(nrm,W,H,false):null,rough:want.includes('r')?canvasTex(rgh,W,H,false):null};}
const TX={};
function textures(){
 // Silicone render, 1.5 mm grain, 0.8 m tile, with faint large clouds.
 TX.render=makeTex(1024,1024,(s,t,o)=>{const g=vn(s*420,t*420,420,420,61),g2=vn(s*260,t*260,260,260,62),a=fbm(s*4,t*4,4,4,63,4),h=Math.max(g,g2*.9);o[0]=o[1]=o[2]=.965+.03*a-.05*(1-h);o[3]=h;},1.5,'an');
 // Larch boards along s: 2.4 m × 0.3 m, flat-cut figure, a few knots.
 const K=[...Array(5)].map((_,i)=>({s:H32(i,1,7),t:.15+.7*H32(i,2,7),r:.016+.02*H32(i,3,7)}));
 TX.wood=makeTex(1024,512,(s,t,o)=>{let w=t*17+3.6*fbm(s*3,t*2,3,2,41,4)+.5*fbm(s*20,t*24,20,24,43,2),kn=0;
  for(const k of K){let ds=Math.abs(s-k.s);ds=Math.min(ds,1-ds);const d=Math.hypot(ds*2.4/.3*.55,t-k.t)/k.r/2.2;if(d<3){w+=1.6*Math.exp(-d*d*.7);kn=Math.max(kn,1-sstep(.35,.8,d));}}
  const ring=.5+.5*Math.sin(w*6.2832),dark=Math.pow(ring,4),f=vn(s*70,t*300,70,300,47),l=(.97-.26*dark-.10*f)*(.9+.16*fbm(s*2,t*3,2,3,49,3))*(1-.55*kn);
  o[0]=l;o[1]=l*(1-.07*dark-.05*kn);o[2]=l*(1-.15*dark-.10*kn);o[3]=.6-.35*dark-.25*f;o[4]=.72+.2*f;},5);
 // Slow waves for glazed tiles and large panes: normal map only.
 TX.wave=makeTex(512,512,(s,t,o)=>{o[3]=fbm(s*5,t*5,5,5,51,3)*3+.12*fbm(s*40,t*40,40,40,52,2);},1.6,'n');
 // Granite: dark and light crystals, 0.35 m tile. Concrete: soft clouds and pores, 1 m tile. Asphalt: stones in the binder, 1.2 m tile.
 TX.granite=makeTex(512,512,(s,t,o)=>{const a=vn(s*150,t*150,150,150,71),b=vn(s*90,t*90,90,90,72),c=fbm(s*6,t*6,6,6,73,3);const l=.72+.16*c+(a>.72?.24:0)-(b>.7?.3:0);o[0]=l;o[1]=l;o[2]=l*1.01;o[3]=.5*a+.5*c;},2.2,'an');
 TX.concrete=makeTex(1024,1024,(s,t,o)=>{const a=fbm(s*5,t*5,5,5,81,5),c=fbm(s*70,t*70,70,70,82,3),p=vn(s*300,t*300,300,300,83);const l=.93-.16*(a-.5)-.08*c-(p>.9?.16:0);o[0]=l;o[1]=l*.995;o[2]=l*.98;o[3]=.6-.15*c-(p>.9?.5:0);},2,'an');
 TX.asphalt=makeTex(1024,1024,(s,t,o)=>{const a=vn(s*190,t*190,190,190,91),b=vn(s*330,t*330,330,330,92),c=fbm(s*5,t*5,5,5,93,4);const l=.7+.22*c+.22*(a-.5)+(b>.8?.16:0);o[0]=l;o[1]=l*.995;o[2]=l*.985;o[3]=a*.7+b*.4;},2.6,'an');
 // Ground under the blades, 2 m tile. Neighbours' roofs: 0.33 m courses, 1.32 m tile.
 TX.lawn=makeTex(1024,1024,(s,t,o)=>{const a=fbm(s*12,t*12,12,12,101,4),b=vn(s*240,t*240,240,240,102),c=vn(s*430,t*110,430,110,103);const l=.55+.35*a+.3*(b-.5)+.18*(c-.5);o[0]=l;o[1]=l*1.02;o[2]=l*.9;o[3]=a*.5+b*.7+c*.5;},4.5,'an');
 TX.roof=makeTex(512,512,(s,t,o)=>{const r=t*4,f=r-Math.floor(r),q=s*6+(Math.floor(r)%2)*.5,g=q-Math.floor(q),w=.5+.5*Math.cos((g-.5)*6.2832);const l=(.8+.2*H32(Math.floor(q)%6,Math.floor(r),111))*(f<.1?.5:1)*(.78+.22*w);o[0]=o[1]=o[2]=l;o[3]=w*.6+(1-f)*.6;},9,'an');
}
// The orthophoto as ground colour: the haze and the brightness of the picture taken out, cut to a square of ±half metres round the house.
function orthoTex(img,full,half,N=1024){const cv=document.createElement('canvas');cv.width=cv.height=N;const g=cv.getContext('2d'),S=img.width,k=half/full,o=(1-k)/2*S;g.drawImage(img,o,o,S*k,S*k,0,0,N,N);
 const im=g.getImageData(0,0,N,N),d=im.data;for(let i=0;i<d.length;i+=4){const r=d[i]/255,gg=d[i+1]/255,b=d[i+2]/255,m=(r+gg+b)/3,f=v=>clamp((m+(v-m)*1.35-.10)*.80,.03,.8)*255;d[i]=f(r)*1.02;d[i+1]=f(gg);d[i+2]=f(b)*.82;}g.putImageData(im,0,0);
 const t=new THREE.CanvasTexture(cv);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=maxAniso;t.wrapS=t.wrapT=THREE.ClampToEdgeWrapping;return t;}

// ------------------------------------------------------------------------------------------------------------------------------
// 3. Materials: a few shared ones, the colour of every part sits in the vertices
// ------------------------------------------------------------------------------------------------------------------------------
const M={},lamps=[];   // lamps: materials that glow in the evening, {mat,k}
function materials(){
 const std=(set,o={})=>{const m=new (o.phys?THREE.MeshPhysicalMaterial:THREE.MeshStandardMaterial)({color:0xffffff,vertexColors:true,side:THREE.DoubleSide,roughness:o.r??1,metalness:o.m??0,envMapIntensity:o.env??1,...(o.x||{})});
  if(set){m.map=set.map;m.normalMap=set.normal;m.roughnessMap=set.rough;if(o.ns!==undefined)m.normalScale.set(o.ns,o.ns);}return m;};
 M.render=std(TX.render,{r:.92,ns:.55});M.renderIn=std(null,{r:.9,env:.22});M.wood=std(TX.wood,{r:.95,ns:.5});M.woodIn=std(TX.wood,{r:.62,ns:.2,env:.22});
 M.fabric=std(TX.render,{r:.97,ns:.45});M.alu=std(null,{r:.42});M.metal=std(null,{r:.3,m:1});M.generic=std(null,{r:.7});M.genericIn=std(null,{r:.62,env:.22});
 M.tile=std({normal:TX.wave.normal},{r:.22,phys:true,ns:.09,x:{ior:1.5}});   // black glaze, as in the studio (Röben Bergamo)
 M.dark=std({normal:TX.wave.normal},{r:.05,ns:.05});                                     // panes with nothing to see behind them
 M.concrete=std(TX.concrete,{r:.9,ns:.5});M.granite=std(TX.granite,{r:.72,ns:.5});M.stone=std(null,{r:.85});M.asphalt=std(TX.asphalt,{r:.92,ns:.7});M.soil=std(TX.lawn,{r:1,ns:.8});
 M.lawn=std(TX.lawn,{r:1,ns:.7});M.leaf=std(null,{r:.62});M.grass=std(null,{r:.58});M.bark=std(TX.concrete,{r:.95,ns:.8});M.roofN=std(TX.roof,{r:.85,ns:.7});
 M.glass=new THREE.MeshPhysicalMaterial({color:0xffffff,roughness:0,metalness:0,transmission:1,thickness:0,ior:1.52,side:THREE.DoubleSide,normalMap:TX.wave.normal,normalScale:new THREE.Vector2(.012,.012)});
 M.glassFast=new THREE.MeshPhysicalMaterial({color:srgbC([.10,.13,.14]),roughness:.02,metalness:0,transparent:true,opacity:.3,side:THREE.DoubleSide,depthWrite:false,normalMap:TX.wave.normal,normalScale:new THREE.Vector2(.03,.03)});
 M.led=std(null,{r:.4});lamps.push({mat:M.led,c:[1,.70,.40],k:26});M.lampIn=std(null,{r:.4});lamps.push({mat:M.lampIn,c:[1,.76,.50],k:9});}
const srgbC=c=>new THREE.Color().setRGB(c[0],c[1],c[2],THREE.SRGBColorSpace);

// ------------------------------------------------------------------------------------------------------------------------------
// 4. Growing buffers
// ------------------------------------------------------------------------------------------------------------------------------
class Buf{constructor(n=4096){this.p=new Float32Array(n*3);this.n=new Float32Array(n*3);this.u=new Float32Array(n*2);this.c=new Float32Array(n*3);this.i=new Uint32Array(n*2);this.v=0;this.k=0;}
 grow(v,k){if((this.v+v)*3>this.p.length){const m=Math.max(this.p.length*2,(this.v+v)*3),g=(a,l)=>{const b=new Float32Array(l);b.set(a);return b;};this.p=g(this.p,m);this.n=g(this.n,m);this.c=g(this.c,m);this.u=g(this.u,m/3*2);}
  if(this.k+k>this.i.length){const b=new Uint32Array(Math.max(this.i.length*2,this.k+k));b.set(this.i);this.i=b;}}
 vert(x,y,z,nx,ny,nz,u,w,c){const v=this.v++,a=v*3;this.p[a]=x;this.p[a+1]=y;this.p[a+2]=z;this.n[a]=nx;this.n[a+1]=ny;this.n[a+2]=nz;this.u[v*2]=u;this.u[v*2+1]=w;this.c[a]=c[0];this.c[a+1]=c[1];this.c[a+2]=c[2];return v;}
 tri(a,b,c){this.i[this.k++]=a;this.i[this.k++]=b;this.i[this.k++]=c;}
 geo(){const g=new THREE.BufferGeometry(),A=(a,s,n)=>new THREE.BufferAttribute(a.slice(0,n*s),s);g.setAttribute('position',A(this.p,3,this.v));g.setAttribute('normal',A(this.n,3,this.v));g.setAttribute('uv',A(this.u,2,this.v));g.setAttribute('color',A(this.c,3,this.v));
  g.setIndex(new THREE.BufferAttribute(this.i.slice(0,this.k),1));g.computeBoundingSphere();return g;}}
const bufs=new Map(),buf=k=>{if(!bufs.has(k))bufs.set(k,new Buf());return bufs.get(k);};

// ------------------------------------------------------------------------------------------------------------------------------
// 5. Part → surface
// ------------------------------------------------------------------------------------------------------------------------------
// `s` surface (material), tu/tv metres per texture tile, t spread of the tone between parts, c colour override (sRGB).
const DROP=/^(Flat_tile_course_\d+_\d+|Ridge_cap|Sky|Far_terrain|Parcel_boundary|Terrain|Ground|Grass_bank|Road|Tree_crown|Tree_fir|Grass_blade|Tree_canopy|Tree_stem|Slope_block_plant|Roof_window_reflection|Sun_tunnel_reflection|Pod_slat|Pod_floor_rail|Amber_pod_rail|Pod_ceiling_led|Attic_hatch_gap|Herb|Herb_leaf|Lounge_(cushion|sofa|sofa_back|sofa_base|table|table_base)|Terrace_table|Terrace_chair_(seat|back|leg))$/;
const RX={wood:/(timber(?!.*(joint|backing|trim))|_soffit$|Timber_reveal|Deck_board|Deck_step_board|Deck_fascia|Eaves_fascia|Lounge_table$|Terrace_table$)/i,
 plaster:/^(Left_ground|Right_ground|Front_ground|Entrance_ground|Technical_(back|entry|left|right)|Upper_left|Upper_right|Front_gable|Back_gable)_\d/,
 concrete:/^(Kerb|Bank_step|Passage_step|Driveway_kerb|Garden_stepping|Heat_pump_footing|Septic_collar|Base_|Chimney_cap|Gate_footing|Fence_board|Slope_block$|Telephone_pole$)/,
 metal:/(handle_bar|Pull_anchor|_tap|rosette|Chimney_liner|Passage_drain_bar|_lever|_spindle)/,
 lampOut:/^(Lamp_|Deck_edge_led|Deck_step_led|Passage_step_led)/,
 lampIn:/(_led|_glow|_bulb|Lamp_globe|Desk_light|Vanity_glow|Bella_diffuser|Amber_|Globe_glass|Step_light|Downlight_lens|lamp_lens|_diffuser)/i,
 leaf:/(leaf|_mass|fern|pothos|vine|flower|tuft|Herb)/i};
function surface(p,bx){const n=p.name,g=p.group;
 const inside=bx.x0>.02&&bx.x1<8.28&&bx.z0>.02&&bx.z1<18.5&&bx.y0>-.05&&!(bx.z0>12&&bx.z1<16&&bx.y1<3)&&g!=='roof'&&g!=='glass'&&g!=='upperglass';
 let c=p.color&&p.color.every(Number.isFinite)?p.color:[.55,.42,.30];const [r,gg,b]=c,mx=Math.max(r,gg,b),mn=Math.min(r,gg,b),white=mn>.8&&mx-mn<.08,oak=r>gg&&gg>b&&r-b>.12&&mx>.38&&mx<.9&&(mx-mn)/mx>.25;
 const S=(s,o={})=>({s,c:o.c||c,tu:o.tu||1,tv:o.tv||1,t:o.t||0,smooth:o.smooth??true});
 if(RX.lampOut.test(n))return S('led');if(RX.lampIn.test(n))return S('lampIn');
 if(/(Roof_window|Sun_tunnel|Roof_hatch)_(glass|recess)$/.test(n))return S('dark',{c:n.endsWith('glass')?[.13,.16,.18]:[.05,.06,.07]});
 if(n==='Technical_entry_window0_glass'||/^Technical_entry_window\d*_glass$/.test(n))return S('alu',{c:[.17,.20,.21]});
 if(/(_glass|_sidelight)$|^(Fireplace_glass|Bath_screen$|Glass_)/.test(n))return S('glass');
 if(n==='TV'||n==='TV_screen'||/^(Kitchen_hob|Oven_window)/.test(n))return S('dark',{c:[.03,.03,.035]});
 if(/^Mirror|_mirror$/.test(n))return S('metal',{c:[.9,.9,.9]});
 if(/^Roof_(window|hatch)_flashing/.test(n))return S('alu',{c:[.17,.18,.185]});
 if(/^Roof_window_frame/.test(n))return S('alu',{c:[.19,.205,.21]});
 if(/^Roof_\d|_backing$|_joint$/.test(n)&&!inside)return S('generic',{c:[.07,.06,.055]});
 if(n==='Neighbour_roof'){const l=r*.35+gg*.45+b*.2;return S('roofN',{c:c.map(v=>mix(v,l,.42)*.86),tu:1.32,tv:1.32});}   // the orthophoto exaggerates fired clay
 if(n==='Neighbour_walls'||n==='Neighbour_garage'||n==='Neighbour_chimney')return S('render',{c:c.map(v=>v*.93),tu:.8,tv:.8});if(n==='Neighbour_windows')return S('dark',{c:[.10,.12,.14]});
 if(RX.plaster.test(n)||/^(Chimney_roof|Flush_eaves_closure|Fence_wall|Upper_slab)/.test(n))return S('render',{c:[.905,.905,.89],tu:.8,tv:.8});
 if(/^Cobble/.test(n))return S('soil',{c:[.30,.28,.25],tu:.5,tv:.5});if(/^Gravel/.test(n))return S('soil',{c:[.40,.38,.34],tu:.5,tv:.5});
 if(RX.concrete.test(n))return S('concrete',{c:/^Slope_block$/.test(n)?[.74,.73,.70]:c.map(v=>v*.97),t:.06});
 if(RX.wood.test(n)&&!inside){const deck=/^Deck|table/.test(n);return S('wood',{c:deck?[.50,.36,.25]:[.80,.60,.40],tu:2.4,tv:.3,t:deck?.16:.13});}
 if(n==='Tree_trunk'||n==='Olive_stem'||n==='Fig_trunk')return S('bark',{c:[.33,.29,.25]});
 if(/soil/i.test(n))return S('soil',{c:[.24,.19,.15],tu:.5,tv:.5});if(RX.leaf.test(n))return S('leaf');
 if(RX.metal.test(n))return S('metal',{c:mx<.3?[.3,.3,.31]:[.78,.78,.79]});
 if(inside)return white?S('renderIn',{c:c.map(v=>v*.93)}):oak?S('woodIn',{c:c.map(v=>mix(v,(r*.35+gg*.45+b*.2)*1.08,.25)),tu:2.4,tv:.3,t:.07}):S('genericIn');
 if(g==='roof'||g==='glass'||g==='fence'||mx<.34)return S('alu');
 return S('generic');}

// Turns one part into triangles: normals smoothed only across shallow edges (pipes round, boxes sharp), texture along the longest side.
const R0=rng(5);
function addPart(p){if(!p.vertices||p.vertices.length<3||!p.faces||!p.faces.length)return;const V=p.vertices,bx={x0:1e9,x1:-1e9,y0:1e9,y1:-1e9,z0:1e9,z1:-1e9};
 for(const v of V){bx.x0=Math.min(bx.x0,v[0]);bx.x1=Math.max(bx.x1,v[0]);bx.y0=Math.min(bx.y0,v[1]);bx.y1=Math.max(bx.y1,v[1]);bx.z0=Math.min(bx.z0,v[2]);bx.z1=Math.max(bx.z1,v[2]);}
 const S=surface(p,bx),B=buf(S.s),dims=[bx.x1-bx.x0,bx.y1-bx.y0,bx.z1-bx.z0],off=S.t?[R0()*7,R0()*7]:[0,0],sink=/^Cobble/.test(p.name)?.022:/^Gravel/.test(p.name)?Math.min(.015,Math.max(.002,bx.y1-G0-.003)):p.name==='Terrace'?.012:0;
 const tone=S.t>0?1+S.t*(R0()-.5)*2:1,warm=S.t>0?S.t*(R0()-.5)*.5:0,base=lin(S.c),col=[base[0]*tone*(1+warm),base[1]*tone,base[2]*tone*(1-warm)];
 const FN=[],vf=S.smooth&&p.faces.length>6?new Map():null;
 for(const f of p.faces){let x=0,y=0,z=0;for(let i=0;i<f.length;i++){const a=V[f[i]],b=V[f[(i+1)%f.length]];x+=(a[1]-b[1])*(a[2]+b[2]);y+=(a[2]-b[2])*(a[0]+b[0]);z+=(a[0]-b[0])*(a[1]+b[1]);}
  const l=Math.hypot(x,y,z);FN.push(l<1e-12?null:[x/l,y/l,z/l]);if(vf)for(const i of f){let q=vf.get(i);if(!q)vf.set(i,q=[]);q.push(FN.length-1);}}
 const tilt=[0,0,0];let tk=-1,tc=col;
 p.faces.forEach((f,fi)=>{const N=FN[fi];if(!N||f.length<3)return;
  if(S.t<0){const k=f[0]>>3;if(k!==tk){tk=k;const h=H32(k,p.name.length*7+V.length,Math.round(bx.y0*100)),q=.86+.28*h;tc=[base[0]*q*(1+.1*(H32(k,3,1)-.5)),base[1]*q,base[2]*q];for(let i=0;i<3;i++)tilt[i]=(H32(k+i*977,Math.round(bx.y0*100),9)-.5)*.022;}}
  const ax=Math.abs(N[1])>=Math.abs(N[0])&&Math.abs(N[1])>=Math.abs(N[2])?1:Math.abs(N[0])>=Math.abs(N[2])?0:2;let A=ax===1?0:ax===0?2:0,C=ax===1?2:1;if(dims[C]>dims[A]){const t=A;A=C;C=t;}
  B.grow(f.length,(f.length-2)*3);const id=[];
  for(const i of f){let n=N;if(vf){n=[0,0,0];for(const q of vf.get(i)){const m=FN[q];if(m&&m[0]*N[0]+m[1]*N[1]+m[2]*N[2]>.8){n[0]+=m[0];n[1]+=m[1];n[2]+=m[2];}}}else if(S.t<0)n=[N[0]+tilt[0],N[1]+tilt[1],N[2]+tilt[2]];
   const l=Math.hypot(n[0],n[1],n[2])||1,v=V[i];id.push(B.vert(v[0],v[1]-(sink&&v[1]>bx.y0+.018?sink:0),v[2],n[0]/l,n[1]/l,n[2]/l,v[A]/S.tu+off[0],v[C]/S.tv+off[1],S.t<0?tc:col));}
  for(let k=1;k<f.length-1;k++)B.tri(id[0],id[k],id[k+1]);});}

// Box with rounded edges between two corners: boards, cushions, frames. `o`: bulge of the top, lean [angle, pivot y, pivot z or x, axis].
function rbox(B,a,b,r,col,o={}){const h=[0,1,2].map(i=>(b[i]-a[i])/2),m=[0,1,2].map(i=>(a[i]+b[i])/2),k=o.soft?6:0,G=h.map(v=>{const q=Math.min(r,v*.98),l=[-v,-v+q*.35,-v+q];for(let i=1;i<=k;i++)l.push(mix(-v+q,v-q,i/(k+1)));l.push(v-q,v-q*.35,v);return l;});
 const L=h[0]>=h[1]&&h[0]>=h[2]?0:h[2]>=h[1]?2:1,W=L===1?0:1,off=[R0()*5,R0()*5],su=o.soft?.22:2.4,sv=o.soft?.22:.3,q=[0,0,0];
 for(let ax=0;ax<3;ax++)for(const sg of [-1,1]){const u=(ax+1)%3,w=(ax+2)%3,A=G[u],C=G[w],id=[];B.grow(A.length*C.length,(A.length-1)*(C.length-1)*6);
  for(const i of A)for(const j of C){q[ax]=sg*h[ax];q[u]=i;q[w]=j;const n=[0,0,0],p=[0,0,0];let l=0;for(let c=0;c<3;c++){const e=h[c]-Math.min(r,h[c]*.98),d=clamp(q[c],-e,e);n[c]=q[c]-d;p[c]=d;l+=n[c]*n[c];}l=Math.sqrt(l)||1;for(let c=0;c<3;c++){n[c]/=l;p[c]+=n[c]*Math.min(r,h[c]*.98);}
   if(o.bulge){const fa=o.face??1,g=[0,1,2].filter(c=>c!==fa),X=p[g[0]]/h[g[0]],Z=p[g[1]]/h[g[1]],s=Math.sign(p[fa]),am=o.bulge*(1-X*X)*(1-Z*Z)*Math.min(1,Math.abs(p[fa])/h[fa]*1.2);p[fa]+=s*am;n[g[0]]+=2*X*o.bulge/h[g[0]]*Math.abs(n[fa]);n[g[1]]+=2*Z*o.bulge/h[g[1]]*Math.abs(n[fa]);const t=Math.hypot(...n);for(let c=0;c<3;c++)n[c]/=t;}
   const P=[p[0]+m[0],p[1]+m[1],p[2]+m[2]];if(o.lean){const [an,py,pp,axis]=o.lean,c=Math.cos(an),s=Math.sin(an),e=axis;const y=P[1]-py,x=P[e]-pp;P[1]=py+y*c-x*s;P[e]=pp+y*s+x*c;const ny=n[1],nx=n[e];n[1]=ny*c-nx*s;n[e]=ny*s+nx*c;}
   id.push(B.vert(P[0],P[1],P[2],n[0],n[1],n[2],o.soft?(q[u]+m[u])/su:q[L]/su+off[0],o.soft?(q[w]+m[w])/sv:(ax===W?q[3-L-W]:q[W])/sv+off[1],col));}
  const N=C.length;for(let i=0;i<A.length-1;i++)for(let j=0;j<N-1;j++){const a0=id[i*N+j],a1=id[(i+1)*N+j],a2=id[(i+1)*N+j+1],a3=id[i*N+j+1];if(sg>0){B.tri(a0,a1,a2);B.tri(a0,a2,a3);}else{B.tri(a0,a2,a1);B.tri(a0,a3,a2);}}}}
// The roof: the studio's courses and columns, every tile shaped after Röben Bergamo: a rounded nose that catches the light, eased side
// edges, 6 mm joints, a slight tilt and bow of its own. Cut out round the windows, where the flashing lies lower than the tiles, with a
// pleated apron under each window and ridge tiles instead of the studio's plain cap. s runs up the slope from the eave, t square to it.
const GLAZE=[.122,.118,.119];
function roof(parts){const ext=p=>{const b=[1e9,-1e9,1e9,-1e9,1e9,-1e9];for(const v of p.vertices)for(let i=0;i<3;i++){b[2*i]=Math.min(b[2*i],v[i]);b[2*i+1]=Math.max(b[2*i+1],v[i]);}return b;};
 const decks=parts.filter(p=>/^Roof_\d$/.test(p.name)).map(ext),rows=parts.filter(p=>/^Flat_tile_course_/.test(p.name));if(decks.length<2||!rows.length)return;
 const ax=Math.max(...decks.map(b=>b[0])),yr=Math.max(...decks.map(b=>b[3])),run=Math.max(...decks.map(b=>b[1]))-ax,Q2=Math.SQRT1_2,TB=buf('tile'),GB=buf('generic'),AB=buf('alu'),R=rng(41);
 const at=(g,s,t,z)=>{const d=run-s*Q2;return [ax+g*(d+t*Q2),yr-d+t*Q2,z];},dir=(g,a,b,c)=>[g*(b-a)*Q2,(a+b)*Q2,c],sOf=x=>(run-Math.abs(x-ax))/Q2,black=lin([.05,.048,.046]);
 const lay=(B,g,S,Z,f,col,u0,v0,us=2)=>{const id=[];B.grow(S.length*Z.length,(S.length-1)*(Z.length-1)*6);
  for(const a of S)for(const b of Z){const [sv,t,zv,n]=f(a,b),l=Math.hypot(...n),q=at(g,sv,t,zv),m=dir(g,n[0]/l,n[1]/l,n[2]/l);id.push(B.vert(...q,...m,zv*us+u0,sv*us+v0,col));}
  const N=Z.length;for(let i=0;i<S.length-1;i++)for(let j=0;j<N-1;j++){const a=id[i*N+j],b=id[i*N+j+1],c=id[(i+1)*N+j+1],d=id[(i+1)*N+j];if(g<0){B.tri(a,b,c);B.tri(a,c,d);}else{B.tri(a,c,b);B.tri(a,d,c);}}};
 // openings in the tiles: frame of every window and the hatch, with a gutter 5.5 cm wide at the sides and 4.5 cm above
 const holes=[],frames=new Map();for(const p of parts){const m=/^Roof_(window|hatch)_recess/.exec(p.name);if(!m)continue;const b=ext(p),g=(b[0]+b[1])/2>ax?1:-1,lo=sOf(g>0?b[1]:b[0]),hi=sOf(g>0?b[0]:b[1]);holes.push({g,s0:lo-.008,s1:hi+.045,z0:b[4]-.055,z1:b[5]+.055});frames.set(p.name+b.join(),{g,s:lo,z0:b[4]-.085,z1:b[5]+.085});}
 const TN=.026,TR=.006,r=.009,e=.005;let P=.34;const starts=[];
 for(const p of rows){const V=p.vertices,g=/_1_\d+$/.test(p.name)?1:-1,side=(V[0][0]+V[1][0])/2>ax?1:-1,a=sOf(V[0][0]),b=sOf(V[1][0]),s0=Math.min(a,b),s1=Math.max(a,b)+.0085;if(side>0)starts.push(s0);
  for(let k=0;k+7<V.length;k+=8){const za=Math.min(V[k][2],V[k+2][2])+.0015,zb=Math.max(V[k][2],V[k+2][2])-.0015;
   const L=s1-s0,ks=(R()-.5)*.011,kz=(R()-.5)*.017,dt=(R()-.5)*.0012,ds=(R()-.5)*.0024,cr=.0003+.0013*R(),zc=(za+zb)/2,hw=(zb-za)/2,q=.94+.12*R(),base=lin(GLAZE,q),u0=R()*9,v0=R()*9;
   const T=s=>TR+dt+(TN-TR)*(1-(s-s0)/L)+ks*(s-s0-L/2),sl=(TN-TR)/L-ks;
   let bits=[[s0,s1+.03,za,zb,true]];for(const h of holes)if(h.g===side)bits=bits.flatMap(b=>{if(h.s0>=b[1]||h.s1<=b[0]||h.z0>=b[3]||h.z1<=b[2])return [b];const o=[],lo=Math.max(b[0],h.s0),hi=Math.min(b[1],h.s1);
     if(h.s0>b[0])o.push([b[0],h.s0,b[2],b[3],b[4]]);if(h.s1<b[1])o.push([h.s1,b[1],b[2],b[3],false]);const n=b[4]&&lo===b[0];if(h.z0>b[2])o.push([lo,hi,b[2],h.z0,n]);if(h.z1<b[3])o.push([lo,hi,h.z1,b[3],n]);return o;});
   for(const [a0,a1,z0,z1,nose] of bits){if(a1-a0<.012||z1-z0<.03)continue;const y0=z0+1e-4,y1=z1-1e-4;
    // stations: [s, t, normal s, normal t] along the slope, [z, drop, normal z, normal t] across it
    const S=[],n0=a0+ds;if(nose){const top=T(s0);S.push([n0+.0015,top-.0165,-1,0]);for(const th of [0,30,60,90]){const c=Math.cos(th*RAD),w=Math.sin(th*RAD);S.push([n0+r-r*c,top-r+r*w,-c+sl*w,w]);}}else S.push([a0,T(a0)-.012,-1,0],[a0,T(a0),sl,1]);
    if(a1-a0>.08)S.push([mix(a0,a1,.5),T(mix(a0,a1,.5)),sl,1]);S.push([a1,T(a1),sl,1]);
    const h=1-Math.SQRT1_2,Z=[[y0,e,-1,.05],[y0+e*h,e*h,-.7,.7],[y0+e,0,0,1],[(y0+y1)/2,0,0,1],[y1-e,0,0,1],[y1-e*h,e*h,.7,.7],[y1,e,1,.05]];
    lay(TB,side,S,Z,([sv,t,ns,nt],[z,d,nz,nn])=>{const y=(z-zc)/hw;return [sv,t-d-cr*y*y+kz*(z-zc),z,[ns*nn,nt*nn,nz+(2*cr*y/hw-kz)*nt*nn]];},base,u0,v0);
    for(const [y,d,k] of [[y0,.013,-1],[y1,e,1]])lay(GB,side,S,[[y,d],[y,.013+e-d]],([sv,t],[z,d])=>[sv,t-d+kz*(z-zc),z,[0,0,k]],black,0,0);   // the joint itself: matt and dark, also where the quick view has no shade
    if(nose)lay(GB,side,[[n0+.004,-.001],[n0+.004,T(s0)-.012]],[y0,y1],([sv,t],z)=>[sv,t,z,[-1,0,0]],black,0,0);}}}
 starts.sort((a,b)=>a-b);if(starts.length>1)P=(starts[starts.length-1]-starts[0])/(starts.length-1);const S0=starts[0]||0;
 // surface of the tiles, eased over the steps: the apron is dressed over it
 const surf=s=>{const f=(s-S0)/P;return TR+(TN-TR)*(1-(f-Math.floor(f)));},eased=s=>{let a=0;for(let i=-3;i<=3;i++)a+=surf(s+i*.007);return a/7;},grey=lin([.20,.21,.215]);
 for(const w of frames.values()){const St=[];for(let i=0;i<=17;i++)St.push(w.s+.012-i*.0095);St.reverse();const n=Math.round((w.z1-w.z0)/.012),Zt=[];for(let i=0;i<=n;i++)Zt.push(mix(w.z0,w.z1,i/n));
  lay(AB,w.g,[null,...St],Zt,(sv,z)=>{const edge=sv===null,q=edge?St[0]:sv,up=sstep(w.s-.022,w.s-.003,q),am=.0011*(1-up),pl=am*Math.sin(z*2*Math.PI/.048),d=(eased(q+.004)-eased(q-.004))/.008;return [q,mix(eased(q)+.0035,.030,up)+pl-(edge?.005:0),z,edge?[-1,.2,0]:[-d*(1-up)-(up>0&&up<1?.6:0),1,-am*2*Math.PI/.048*Math.cos(z*2*Math.PI/.048)]];},grey,0,0);}
 // ridge tiles: two legs parallel to the slopes over a rounded back, each laid 1 cm over the one before
 const v=rows[0].vertices,zA=Math.min(...decks.map(b=>b[4]))-.022,zB=Math.max(...decks.map(b=>b[5]))+.022,N=Math.round((zB-zA)/.40),C=(zB-zA)/N,leg=.165,rf=.062;
 const prof=t=>{const o=[],cy=yr+t/Q2-rf/Q2,p=(u,sg)=>[sg*(u*Q2+t*Q2),yr-u*Q2+t*Q2],u0=rf-t;for(const sg of [-1,1]){const A=[];const b=p(leg,sg),d=[sg*Q2,-Q2],m=[sg*Q2,Q2],k=.008;
   A.push([b[0]-m[0]*.030,b[1]-m[1]*.030,...d]);for(const th of [0,45,90]){const c=Math.cos(th*RAD),w=Math.sin(th*RAD);A.push([b[0]-d[0]*k-m[0]*k+(d[0]*c+m[0]*w)*k,b[1]-d[1]*k-m[1]*k+(d[1]*c+m[1]*w)*k,d[0]*c+m[0]*w,d[1]*c+m[1]*w]);}
   if(sg<0){o.push(...A);for(let i=0;i<=8;i++){const a=(-45+i*90/8)*RAD;o.push([Math.sin(a)*rf,cy+Math.cos(a)*rf,Math.sin(a),Math.cos(a)]);}}else o.push(...A.reverse());}return o;};
 const ring=(B,z,t,nz,k,col,u0)=>prof(t).map(([x,y,a,b])=>{const l=Math.hypot(k,nz);return B.vert(ax+x,y,z,a*k/l,b*k/l,nz/l,x*2+u0,z*2,col);});
 for(let i=0;i<N;i++){const a=zA+i*C,q=(R()-.5)*.0018,col=lin(GLAZE,.94+.12*R()),u0=R()*9,t0=.056+q,t1=.046+q,k=.008,n=prof(.05).length,Rg=[];TB.grow(n*7,(n-1)*6*6);
  Rg.push(ring(TB,a+.001,t0-.018,-1,0,col,u0));for(const th of [0,35,65,90]){const c=Math.cos(th*RAD),w=Math.sin(th*RAD);Rg.push(ring(TB,a+k-k*c,t0-k+k*w,-c,w,col,u0));}Rg.push(ring(TB,mix(a,a+C,.55),mix(t0,t1,.55),(R()-.5)*.012,1,col,u0),ring(TB,a+C+(i<N-1?.03:0),t1,0,1,col,u0));
  for(let j=0;j<Rg.length-1;j++)for(let m=0;m<n-1;m++){TB.tri(Rg[j][m],Rg[j+1][m],Rg[j+1][m+1]);TB.tri(Rg[j][m],Rg[j+1][m+1],Rg[j][m+1]);}}
 // closed ends at the gables, the dark ventilation strip under the ridge tiles
 for(const [z,sg,t] of [[zA+.004,-1,.048],[zB-.002,1,.046]]){const pr=prof(t),col=lin(GLAZE);TB.grow(pr.length+1,pr.length*3);const c=TB.vert(ax,yr-.05,z,0,0,sg,0,0,col),id=pr.map(([x,y])=>TB.vert(ax+x,y,z,0,0,sg,x*2,y*2,col));for(let i=0;i<id.length-1;i++){if(sg<0)TB.tri(c,id[i],id[i+1]);else TB.tri(c,id[i+1],id[i]);}}
 for(const g of [-1,1])lay(GB,g,[[run/Q2-leg+.012,-.002],[run/Q2-leg+.012,.045]],[zA+.01,zB-.01],([sv,t],z)=>[sv,t,z,[-1,0,0]],black,0,0);
 // what lies on the tiles or between them moves with their new thickness
 for(const p of parts){const d=/^Roof_(window|hatch)_flashing/.test(p.name)?-.018:/^Snow_guard/.test(p.name)?.013:/^Chimney_flashing/.test(p.name)?.008:0;if(d)p.vertices=p.vertices.map(v=>[v[0],v[1]+d,v[2]]);}}

// The terrace set at the studio's places and sizes, built properly: teak slats on steel frames, cushions, dining chairs with arms.
function furniture(parts){const box=n=>parts.filter(p=>p.name===n).map(p=>{const V=p.vertices,f=(i,g)=>g(...V.map(v=>v[i]));return [[f(0,Math.min),f(1,Math.min),f(2,Math.min)],[f(0,Math.max),f(1,Math.max),f(2,Math.max)]];});
 const WD=buf('wood'),AL=buf('alu'),FB=buf('fabric'),steel=lin([.17,.18,.19]),teak=()=>lin([.60,.44,.30],.82+.36*R0()),cream=lin([.80,.775,.72]),grey=lin([.36,.37,.37]),rust=lin([.62,.36,.22]);
 for(const [a,b] of box('Lounge_sofa')){const y0=a[1]-.12,x0=a[0],x1=b[0],z0=a[2],z1=b[2],w=(x1-x0)/3;
  for(const x of [x0,x1-.045])for(const z of [z0,z1-.045])rbox(AL,[x,y0,z],[x+.045,z<z0+.1?y0+.66:y0+.24,z+.045],.004,steel);for(const z of [z0,z1-.045])rbox(AL,[x0+.045,y0+.14,z],[x1-.045,y0+.19,z+.045],.004,steel);for(const x of [x0,x1-.045])rbox(AL,[x,y0+.14,z0+.045],[x+.045,y0+.19,z1-.045],.004,steel);
  for(let i=0;i<8;i++){const z=z0+.05+i*.093;rbox(WD,[x0+.047,y0+.19,z],[x1-.047,y0+.212,z+.085],.004,teak());}for(let i=0;i<6;i++){const y=y0+.235+i*.07;rbox(WD,[x0+.047,y,z0+.012],[x1-.047,y+.055,z0+.034],.004,teak());}
  for(let i=0;i<3;i++){const c=x0+.05+i*(w-.033);rbox(FB,[c,y0+.215,z0+.13],[c+w-.045,y0+.37,z1+.01],.045,cream,{soft:1,bulge:.022});rbox(FB,[c+.01,y0+.36,z0+.12],[c+w-.055,y0+.76,z0+.26],.055,cream,{soft:1,bulge:.03,face:2,lean:[-.09,y0+.36,z0+.12,2]});}
  rbox(FB,[x1-.60,y0+.385,z0+.34],[x1-.16,y0+.78,z0+.46],.05,rust,{soft:1,bulge:.035,face:2,lean:[-.22,y0+.385,z0+.34,2]});rbox(FB,[x0+.14,y0+.385,z0+.34],[x0+.56,y0+.76,z0+.45],.05,grey,{soft:1,bulge:.035,face:2,lean:[-.21,y0+.385,z0+.34,2]});}
 const top=(a,b,along,n,leg)=>{const c=2-along,W=(b[c]-a[c])/n;for(let i=0;i<n;i++){const p=[...a],q=[...b];p[c]=a[c]+i*W+.002;q[c]=a[c]+(i+1)*W-.002;rbox(WD,p,q,.004,teak());}
  const e=.06;for(const x of [a[0]+e,b[0]-e-.04])rbox(AL,[x,a[1]-.045,a[2]+e],[x+.04,a[1]-.001,b[2]-e],.003,steel);for(const z of [a[2]+e,b[2]-e-.04])rbox(AL,[a[0]+e,a[1]-.045,z],[b[0]-e,a[1]-.001,z+.04],.003,steel);
  if(leg!==undefined)for(const x of [a[0]+e,b[0]-e-.04])for(const z of [a[2]+e,b[2]-e-.04])rbox(AL,[x,leg,z],[x+.04,a[1]-.04,z+.04],.003,steel);};
 for(const [a,b] of box('Lounge_table')){top([a[0],b[1]-.12,a[2]],[b[0],b[1]-.095,b[2]],0,6,b[1]-.34);}
 for(const [a,b] of box('Terrace_table'))top([a[0],b[1]-.028,a[2]],b,2,8);
 const backs=box('Terrace_chair_back');for(const [a,b] of box('Terrace_chair_seat')){const y0=a[1]-.44,cz=(a[2]+b[2])/2,bk=backs.find(k=>Math.abs((k[0][2]+k[1][2])/2-cz)<.05&&k[0][0]>a[0]-.1&&k[1][0]<b[0]+.1),s=(bk[0][0]+bk[1][0])/2>(a[0]+b[0])/2?1:-1,bx=s>0?b[0]:a[0],X=d=>bx-s*d;
  const T=P=>tube(AL,P.map(p=>[p[0],p[1],p[2]]),.011,.011,8,steel);for(const z of [a[2]-.03,b[2]+.03]){T([[X(-.05),y0,z],[X(.03),y0+.42,z],[X(.05),y0+.63,z],[X(.10),y0+.65,z],[X(.42),y0+.645,z],[X(.455),y0+.62,z],[X(.45),y0+.42,z],[X(.50),y0,z]]);T([[X(.03),y0+.41,z],[X(.45),y0+.41,z]]);}T([[X(.03),y0+.41,a[2]-.03],[X(.03),y0+.41,b[2]+.03]]);T([[X(.45),y0+.41,a[2]-.03],[X(.45),y0+.41,b[2]+.03]]);
  const x=[X(.02),X(.49)].sort((p,q)=>p-q),q=[X(.0),X(.055)].sort((p,q)=>p-q);rbox(FB,[x[0],y0+.42,a[2]],[x[1],y0+.475,b[2]],.024,grey,{soft:1,bulge:.008});rbox(FB,[q[0],y0+.47,a[2]+.01],[q[1],y0+.86,b[2]-.01],.024,grey,{soft:1,bulge:.01,face:0,lean:[s*.17,y0+.47,X(.02),0]});}}

// ------------------------------------------------------------------------------------------------------------------------------
// 6. Ground: heights, what is covered, terrain mesh, roads, setts, gravel
// ------------------------------------------------------------------------------------------------------------------------------
const PLOT=[-8,16.3,-7,26.9],G0=-.16,GX=4.15-300,GZ=9.25-300;let PARCEL=null;const coarse=new Map(),fine=new Map(),gk=(i,j)=>i*100003+j;
function indexTerrain(parts){for(const p of parts)if(p.name==='Terrain')for(const f of p.faces){let x0=1e9,z0=1e9,x1=-1e9,z1=-1e9;for(const i of f){const v=p.vertices[i];x0=Math.min(x0,v[0]);x1=Math.max(x1,v[0]);z0=Math.min(z0,v[2]);z1=Math.max(z1,v[2]);}
   const s=x1-x0,h=[0,0,0,0];for(const i of f){const v=p.vertices[i];h[(v[0]>x0+s/2?1:0)+(v[2]>z0+s/2?2:0)]=v[1];}
   (s>1?coarse:fine).set(s>1?gk(Math.round((x0-GX)/3),Math.round((z0-GZ)/3)):gk(Math.round((x0-GX)*4),Math.round((z0-GZ)*4)),h);}}
function ground(x,z){if(x>PLOT[0]&&x<PLOT[1]&&z>PLOT[2]&&z<PLOT[3])return G0;
 let i=Math.floor((x-GX)*4),j=Math.floor((z-GZ)*4),h=fine.get(gk(i,j)),u,w;if(h){u=(x-GX)*4-i;w=(z-GZ)*4-j;}else{i=Math.floor((x-GX)/3);j=Math.floor((z-GZ)/3);h=coarse.get(gk(i,j));if(!h)return G0;u=(x-GX)/3-i;w=(z-GZ)/3-j;}
 return h[0]*(1-u)*(1-w)+h[1]*u*(1-w)+h[2]*(1-u)*w+h[3]*u*w;}
const inPoly=(P,x,z)=>{let c=false;for(let i=0,j=P.length-1;i<P.length;j=i++){const [a,b]=P[i],[e,f]=P[j];if((b>z)!==(f>z)&&x<(e-a)*(z-b)/(f-b)+a)c=!c;}return c;};
// Bitmap (5 cm) of everything that is not grass.
const MK={x0:-50,z0:-34,w:2100,h:1900,s:20};const mask=new Uint8Array(MK.w*MK.h),covered=(x,z)=>{const i=((x-MK.x0)*MK.s)|0,j=((z-MK.z0)*MK.s)|0;return i<0||j<0||i>=MK.w||j>=MK.h?0:mask[j*MK.w+i];};
function rasterTri(a,b,c){const P=[a,b,c].map(v=>[(v[0]-MK.x0)*MK.s,(v[2]-MK.z0)*MK.s]),x0=Math.max(0,Math.floor(Math.min(P[0][0],P[1][0],P[2][0]))),x1=Math.min(MK.w-1,Math.ceil(Math.max(P[0][0],P[1][0],P[2][0]))),y0=Math.max(0,Math.floor(Math.min(P[0][1],P[1][1],P[2][1]))),y1=Math.min(MK.h-1,Math.ceil(Math.max(P[0][1],P[1][1],P[2][1])));
 const E=(p,q,x,y)=>(q[0]-p[0])*(y-p[1])-(q[1]-p[1])*(x-p[0]),A=E(P[0],P[1],P[2][0],P[2][1]);if(Math.abs(A)<1e-6)return;const e=-.6*Math.sqrt(Math.abs(A))/Math.abs(A)*1.2;
 for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){const u=E(P[1],P[2],x+.5,y+.5)/A,v=E(P[2],P[0],x+.5,y+.5)/A,w=1-u-v;if(u>=e&&v>=e&&w>=e)mask[y*MK.w+x]=1;}}
function buildMask(parts){const RXM=/^(Cobble|Kerb|Driveway_kerb|Gravel|Deck_|Terrace$|Bank_step|Passage_step|Garden_stepping|Heat_pump_footing|Septic|Base_|Slope_block|Road$|Neighbour_roof|Neighbour_garage|Fence_wall|Fence_board|Gate_footing|Uplight_body|Downpipe_gully)/;
 for(const p of parts)if(RXM.test(p.name))for(const f of p.faces)for(let k=1;k<f.length-1;k++)rasterTri(p.vertices[f[0]],p.vertices[f[k]],p.vertices[f[k+1]]);}
// Tint of living grass at a plan point: broad patches of drier and richer green.
function grassTint(x,z,lawn){const a=nz(x,z,5.5,201),b=nz(x,z,1.1,202),d=nz(x,z,17,203),k=clamp((a-.5)*1.5+(b-.5)*.8+.5,0,1);
 return lawn?mix3([.27,.375,.135],[.40,.47,.20],k*.8+.2*d):mix3([.27,.36,.14],[.53,.52,.27],clamp(k*.75+(d-.5)*.9+.1,0,1));}
function terrainMesh(parts){const LB=buf('lawn'),DB=buf('orthoD'),NB=buf('orthoN'),HD=64,HN=310,white=[1,1,1];
 const quad=(B,q,uv,col)=>{const [a,b,c,d]=q;let nx=(b[1]-a[1])*(c[2]-a[2])-(b[2]-a[2])*(c[1]-a[1]),ny=(b[2]-a[2])*(c[0]-a[0])-(b[0]-a[0])*(c[2]-a[2]),nzz=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);const l=Math.hypot(nx,ny,nzz)*(ny<0?-1:1)||1;nx/=l;ny/=l;nzz/=l;
   B.grow(4,6);const id=q.map(v=>{const [u,w]=uv(v[0],v[2]);return B.vert(v[0],v[1],v[2],nx,ny,nzz,u,w,col(v[0],v[2]));});B.tri(id[0],id[1],id[2]);B.tri(id[0],id[2],id[3]);};
 const uvE=h=>(x,z)=>{const [e,n]=geoEN(x,z);return [.5+e/h/2,.5+n/h/2];},uvL=(x,z)=>[x/2,z/2],cl=(x,z)=>lin(grassTint(x,z,true),.62);
 const put=(q)=>{const cx=(q[0][0]+q[2][0])/2,cz=(q[0][2]+q[2][2])/2,own=inPoly(PARCEL,cx,cz)||(Math.abs(cx-4)<22&&cz>-7&&cz<-5);
  if(own)quad(LB,q,uvL,cl);else{const [e,n]=geoEN(cx,cz);if(Math.max(Math.abs(e),Math.abs(n))<HD-3)quad(DB,q,uvE(HD),()=>white);else quad(NB,q,uvE(HN),()=>white);}};
 for(const p of parts)if(p.name==='Terrain')for(const f of p.faces){const q=f.map(i=>p.vertices[i]),x0=Math.min(...q.map(v=>v[0])),x1=Math.max(...q.map(v=>v[0])),z0=Math.min(...q.map(v=>v[2])),z1=Math.max(...q.map(v=>v[2]));
   if(x1-x0<1||Math.hypot((x0+x1)/2-4,(z0+z1)/2-9)>62){put(q);continue;}
   const n=5,Y=(x,z)=>ground(clamp(x,x0+1e-4,x1-1e-4),clamp(z,z0+1e-4,z1-1e-4));for(let i=0;i<n;i++)for(let j=0;j<n;j++){const a=x0+(x1-x0)*i/n,b=x0+(x1-x0)*(i+1)/n,c=z0+(z1-z0)*j/n,d=z0+(z1-z0)*(j+1)/n;put([[a,Y(a,c),c],[a,Y(a,d),d],[b,Y(b,d),d],[b,Y(b,c),c]]);}}
 for(let x=PLOT[0];x<PLOT[1]-.01;x+=.9)for(let z=PLOT[2];z<PLOT[3]-.01;z+=.9){const b=Math.min(x+.9,PLOT[1]),d=Math.min(z+.9,PLOT[3]);quad(LB,[[x,G0,z],[x,G0,d],[b,G0,d],[b,G0,z]],uvL,cl);}
 for(const p of parts)if(p.name==='Grass_bank')for(const f of p.faces){const q=f.map(i=>p.vertices[i]);if(q.length===4)quad(LB,q,uvL,cl);}
 // Lanes: asphalt with a worn, slightly broken edge and a skirt down into the verge.
 for(const p of parts)if(p.name==='Road'){const g=p.color[0]>.6,B=buf('asphalt'),V=p.vertices,edge=new Map();
  for(const f of p.faces){const q=f.map(i=>V[i]);if(Math.hypot(q[0][0]-4,q[0][2]-9)>420)continue;quad(B,q.map(v=>[v[0],v[1]-.05,v[2]]),(x,z)=>[x/1.2,z/1.2],(x,z)=>lin(g?[.50,.47,.41]:[.36,.355,.35],.8+.45*nz(x,z,2.4,211)));
   for(let i=0;i<f.length;i++){const a=f[i],b=f[(i+1)%f.length],k=Math.min(a,b)*1e6+Math.max(a,b);edge.set(k,edge.has(k)?null:[a,b]);}}
  for(const e of edge.values())if(e){const a=V[e[0]],b=V[e[1]],dn=.35;quad(buf('soil'),[[a[0],a[1]-.05,a[2]],[b[0],b[1]-.05,b[2]],[b[0],b[1]-dn,b[2]],[a[0],a[1]-dn,a[2]]],(x,z)=>[x,z],()=>lin([.26,.28,.16]));}}}
// Height of an upward surface of the given parts at a plan point (setts and gravel lie on the studio's faces).
function topOf(parts,rx){const F=[];for(const p of parts)if(rx.test(p.name))for(const f of p.faces){const q=f.map(i=>p.vertices[i]);let x=0,y=0,z=0;for(let i=0;i<q.length;i++){const a=q[i],b=q[(i+1)%q.length];x+=(a[1]-b[1])*(a[2]+b[2]);y+=(a[2]-b[2])*(a[0]+b[0]);z+=(a[0]-b[0])*(a[1]+b[1]);}
   if(Math.abs(y)<.7*Math.hypot(x,y,z))continue;const m=q.reduce((s,v)=>s+v[1],0)/q.length;F.push({P:q.map(v=>[v[0],v[2]]),q,n:[x/y,1,z/y],m,top:m>Math.min(...p.vertices.map(v=>v[1]))+.02});}
 const T=F.filter(f=>f.top);return {F:T,at:(x,z)=>{for(const f of T)if(inPoly(f.P,x,z))return f.q[0][1]-f.n[0]*(x-f.q[0][0])-f.n[2]*(z-f.q[0][2]);return null;}};}
// Dark granite setts 10 × 10 cm in rows, every stone a little pillowed, turned and off level.
function setts(parts){const T=topOf(parts,/^Cobble/),B=buf('granite'),R=rng(77);let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9;for(const f of T.F)for(const [x,z] of f.P){x0=Math.min(x0,x);x1=Math.max(x1,x);z0=Math.min(z0,z);z1=Math.max(z1,z);}
 let row=0;for(let z=z0+.05;z<z1;z+=.1,row++)for(let x=x0+.05+(row%2?.05:0);x<x1;x+=.1){const y=T.at(x,z);if(y===null||T.at(x-.045,z)===null||T.at(x+.045,z)===null||T.at(x,z-.045)===null||T.at(x,z+.045)===null)continue;
  const a=(R()-.5)*.10,w=.0445+R()*.003,d=.0445+R()*.003,dy=(R()-.5)*.005,cx=x+(R()-.5)*.005,cz=z+(R()-.5)*.005,ca=Math.cos(a),sa=Math.sin(a),t=.55+.75*R(),c0=lin([.41,.415,.43],t),tx=(R()-.5)*.07,tz=(R()-.5)*.07;
  B.grow(9,48);const P=(u,v,h,k)=>{const nx=u*k+tx,nzz=v*k+tz,l=Math.hypot(nx,1,nzz);return B.vert(cx+(u*w)*ca-(v*d)*sa,y+dy+h+(u*w*tx+v*d*tz)*-1,cz+(u*w)*sa+(v*d)*ca,(nx*ca-nzz*sa)/l,1/l,(nx*sa+nzz*ca)/l,(cx+u*w)/.35+t*3,(cz+v*d)/.35,c0);};
  const m=P(0,0,.001,0),i=[P(-.72,-.72,-.0015,.28),P(.72,-.72,-.0015,.28),P(.72,.72,-.0015,.28),P(-.72,.72,-.0015,.28)],o=[P(-1,-1,-.016,1.6),P(1,-1,-.016,1.6),P(1,1,-.016,1.6),P(-1,1,-.016,1.6)];
  for(let k=0;k<4;k++){const n=(k+1)%4;B.tri(m,i[n],i[k]);B.tri(i[k],i[n],o[n]);B.tri(i[k],o[n],o[k]);}}}
function pebbles(parts){const T=topOf(parts,/^Gravel/),B=buf('stone'),R=rng(78);
 for(const f of T.F){const X=f.P.map(p=>p[0]),Z=f.P.map(p=>p[1]),x0=Math.min(...X),x1=Math.max(...X),z0=Math.min(...Z),z1=Math.max(...Z),n=(x1-x0)*(z1-z0)*1150;
  for(let k=0;k<n;k++){const x=x0+R()*(x1-x0),z=z0+R()*(z1-z0);if(!inPoly(f.P,x,z))continue;const y=T.at(x,z)-.008+R()*.008,s=.008+.010*R(),h=s*(.45+.3*R()),e=.7+.5*R(),a=R()*6.283,c=Math.cos(a),q=Math.sin(a),t=.62+.55*R(),w=R(),col=lin(w<.5?[.68,.66,.62]:w<.8?[.60,.56,.50]:[.52,.52,.53],t);
   B.grow(6,24);const V=(u,v,m)=>B.vert(x+(u*s*c-v*s*e*q),y+m*h,z+(u*s*q+v*s*e*c),u*c-v*q,m,u*q+v*c,0,0,col),A=[V(1,0,0),V(0,1,0),V(-1,0,0),V(0,-1,0)],t0=V(0,0,1),b0=V(0,0,-1);for(let i=0;i<4;i++){const j=(i+1)%4;B.tri(t0,A[j],A[i]);B.tri(b0,A[i],A[j]);}}}}

// ------------------------------------------------------------------------------------------------------------------------------
// 7. Plants
// ------------------------------------------------------------------------------------------------------------------------------
// One leaf (or, far away, a clump of leaves): a folded rhombus of two triangles.
function leaf(B,x,y,z,s,n,R,col){let ax=R()-.5,ay=R()-.5,az=R()-.5;const d=ax*n[0]+ay*n[1]+az*n[2];ax-=d*n[0];ay-=d*n[1];az-=d*n[2];const l=Math.hypot(ax,ay,az)||1;ax/=l;ay/=l;az/=l;
 const bx=n[1]*az-n[2]*ay,by=n[2]*ax-n[0]*az,bz=n[0]*ay-n[1]*ax,w=s*(.42+.2*R()),f=s*.16;B.grow(4,6);
 const v=(u,k,h)=>B.vert(x+ax*u*s+bx*k*w+n[0]*h,y+ay*u*s+by*k*w+n[1]*h,z+az*u*s+bz*k*w+n[2]*h,n[0]+bx*k*.35,n[1]+by*k*.35,n[2]+bz*k*.35,0,0,col),a=v(-1,0,-f*.5),b=v(-.1,1,f),c=v(1,0,-f),e=v(-.1,-1,f);B.tri(a,c,b);B.tri(a,e,c);}
const HOUSE=[4.15,2.5,9.25];
// Crowns of the studio's trees (ellipsoids from the ČÚZK surface model) as clouds of leaves on a few lobes round a dark core. Leaves
// grow with the distance from the house, so all of them stay a few pixels big; of the far trees only the side towards the house is made.
function crowns(parts){let q=0;const GREENS=[[.235,.34,.13],[.29,.385,.155],[.205,.305,.13],[.335,.41,.18],[.25,.345,.165],[.31,.37,.14]];
 for(const p of parts)if(p.name==='Tree_crown'||p.name==='Tree_fir'){const V=p.vertices,par=new Int32Array(V.length).map((_,i)=>i),find=i=>{while(par[i]!==i)i=par[i]=par[par[i]];return i;};
  for(const f of p.faces)for(let i=1;i<f.length;i++)par[find(f[i])]=find(f[0]);const C=new Map();V.forEach((v,i)=>{const k=find(i);let b=C.get(k);if(!b)C.set(k,b=[1e9,1e9,1e9,-1e9,-1e9,-1e9]);for(let a=0;a<3;a++){b[a]=Math.min(b[a],v[a]);b[a+3]=Math.max(b[a+3],v[a]);}});
  for(const b of C.values()){const cx=(b[0]+b[3])/2,cy=(b[1]+b[4])/2,cz=(b[2]+b[5])/2,rx=(b[3]-b[0]+b[5]-b[2])/4*1.08,ry=(b[4]-b[1])/2*1.04,D=Math.hypot(cx-HOUSE[0],cz-HOUSE[2]),R=rng((cx*131+cz*977)|0),far=D>45;
   const s=clamp((D-14)*.0046,.075,1.0),area=4*Math.PI*rx*(rx+ry)/2*(far?.58:1),N=Math.min(14000,area/(s*s)*(far?1.9:3.2)),B=buf(D<125?'leaf':'leafFar'),g=GREENS[(R()*GREENS.length)|0],sp=.8+.45*R();q+=N;
   const lobes=[...Array(5+(R()*4|0))].map(()=>{const a=R()*6.283,u=R()*1.7-.7,r=Math.sqrt(1-Math.min(1,u*u));return [Math.cos(a)*r*.48,u*.5,Math.sin(a)*r*.48,.48+.2*R(),.85+.3*R()];});lobes.push([0,0,0,.62,.95]);
   const hx=HOUSE[0]-cx,hz=HOUSE[2]-cz,hl=Math.hypot(hx,hz);
   for(let k=0;k<N;k++){const L=lobes[(R()*lobes.length)|0],a=R()*6.283,u=R()*2-1,r=Math.sqrt(1-u*u),dx=Math.cos(a)*r,dz=Math.sin(a)*r;if(far&&(dx*hx+dz*hz)/hl<-.3&&u<.55)continue;
    const m=L[3]*(.70+.40*R()),X=L[0]+dx*m,Y=L[1]+u*m,Z=L[2]+dz*m;if(Y<-.93)continue;let hid=false;for(const o of lobes)if(o!==L&&(X-o[0])**2+(Y-o[1])**2+(Z-o[2])**2<(o[3]*.72)**2){hid=true;break;}if(hid)continue;
    const n=[dx+(R()-.5)*1.1,u+.25+(R()-.5)*1.1,dz+(R()-.5)*1.1],l=Math.hypot(...n)||1;n[0]/=l;n[1]/=l;n[2]/=l;const t=sp*L[4]*(.62+.62*R())*(.82+.25*Y);leaf(B,cx+X*rx,cy+Y*ry,cz+Z*rx,s*(.7+.6*R())*.80,n,R,lin([g[0]*(1+.2*(R()-.5)),g[1],g[2]],t));}
   // dark core
   const CB=B,c=lin([.13,.19,.08],.55),NO=8,NL=5,id=[];CB.grow((NL+1)*NO,NL*NO*6);for(let i=0;i<=NL;i++)for(let j=0;j<NO;j++){const th=i/NL*Math.PI,ph=j/NO*6.283,sx=Math.sin(th)*Math.cos(ph),sy=Math.cos(th),sz=Math.sin(th)*Math.sin(ph);id.push(CB.vert(cx+rx*.50*sx,cy+ry*.56*sy,cz+rx*.50*sz,sx,sy,sz,0,0,c));}
   for(let i=0;i<NL;i++)for(let j=0;j<NO;j++){const a=id[i*NO+j],b2=id[i*NO+(j+1)%NO],d=id[(i+1)*NO+j],e=id[(i+1)*NO+(j+1)%NO];CB.tri(a,b2,e);CB.tri(a,e,d);}}}
 return q|0;}
// Tapered tube along a polyline.
function tube(B,P,r0,r1,n,col){let prev=null;B.grow(P.length*n,(P.length-1)*n*6);for(let i=0;i<P.length;i++){const a=P[Math.max(0,i-1)],b=P[Math.min(P.length-1,i+1)];let d=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],l=Math.hypot(...d)||1;d=d.map(v=>v/l);
  let u=Math.abs(d[1])<.9?[-d[2],0,d[0]]:[1,0,0];const k=u[0]*d[0]+u[1]*d[1]+u[2]*d[2];u=u.map((v,j)=>v-k*d[j]);l=Math.hypot(...u)||1;u=u.map(v=>v/l);const w=[d[1]*u[2]-d[2]*u[1],d[2]*u[0]-d[0]*u[2],d[0]*u[1]-d[1]*u[0]],r=r0+(r1-r0)*i/(P.length-1),ring=[];
  for(let j=0;j<n;j++){const t=j/n*6.283,c=Math.cos(t),s=Math.sin(t),N=[u[0]*c+w[0]*s,u[1]*c+w[1]*s,u[2]*c+w[2]*s];ring.push(B.vert(P[i][0]+N[0]*r,P[i][1]+N[1]*r,P[i][2]+N[2]*r,...N,j/n,i*.3,col));}
  if(prev)for(let j=0;j<n;j++){const m=(j+1)%n;B.tri(prev[j],prev[m],ring[m]);B.tri(prev[j],ring[m],ring[j]);}prev=ring;}}
// The planter by the terrace: the studio's small multi-stem tree and its tall grasses, in detail and at the same places.
function planter(parts){const R=rng(31),BB=buf('bark'),LB=buf('leaf'),bark=lin([.40,.35,.30]),stems=parts.filter(p=>p.name==='Tree_stem');
 for(const p of stems){const a=p.vertices[0],b=p.vertices[p.vertices.length-1],P=[];for(let i=0;i<=5;i++){const t=i/5;P.push([mix(a[0],b[0],t)+(R()-.5)*.03,mix(a[1],b[1]-.35,t),mix(a[2],b[2],t)+(R()-.5)*.03]);}tube(BB,P,.024,.011,8,bark);
  for(let k=0;k<13;k++){const t=.42+.58*k/12,q=P[Math.min(5,Math.round(t*5))],an=k*2.4+R(),L=.30+.30*R(),up=.5+.5*R(),W=[];for(let i=0;i<=4;i++){const s=i/4;W.push([q[0]+Math.cos(an)*L*s+(R()-.5)*.02,q[1]+L*up*s*(1.15-.3*s),q[2]+Math.sin(an)*L*s+(R()-.5)*.02]);}tube(BB,W,.008,.003,5,bark);
   for(let m=0;m<95;m++){const w=W[1+(R()*4|0)],x=w[0]+(R()-.5)*.26,y=w[1]+(R()-.4)*.24,z=w[2]+(R()-.5)*.26,n=[(R()-.5)*1.3,.7,(R()-.5)*1.3],l=Math.hypot(...n);leaf(LB,x,y,z,.022+.012*R(),n.map(v=>v/l),R,lin([.30,.40,.19],.7+.6*R()));}}}
 const base=parts.filter(p=>p.name==='Grass_blade').map(p=>p.vertices[0]).filter((_,i)=>i%5===0);
 for(const b of base)for(let k=0;k<44;k++){const a=R()*6.283,h=.45+.35*R(),l=.16+.26*R(),w=.0028+.0016*R(),x=b[0]+(R()-.5)*.10,z=clamp(b[2]+(R()-.5)*.10,5.8,6.64),y=b[1],c=Math.cos(a),s=Math.sin(a),head=R()<.22,col=lin(head?[.66,.58,.42]:[.46,.50,.27],.7+.55*R());
   LB.grow(8,18);const pt=t=>[x+c*l*t*t,y+h*(t*1.25-.25*t*t),z+s*l*t*t];let pr=null;for(let i=0;i<4;i++){const t=i/3,q=pt(t),ww=w*(i===3?.25:1)*(head&&i===2?3.2:1),n=[c*-.5,.75,s*-.5],id=[LB.vert(q[0]-s*ww,q[1],q[2]+c*ww,...n,0,0,col),LB.vert(q[0]+s*ww,q[1],q[2]-c*ww,...n,0,0,col)];if(pr){if(s*-.9+c*.35>0){LB.tri(pr[0],id[1],pr[1]);LB.tri(pr[0],id[0],id[1]);}else{LB.tri(pr[0],pr[1],id[1]);LB.tri(pr[0],id[1],id[0]);}}pr=id;}}
 // herbs behind the kitchen window: a loose bush over every pot
 for(const p of parts)if(p.name==='Herb_pot'||p.name==='Bath_plant_pot'){let x=0,y=-1e9,z=0;for(const v of p.vertices){x+=v[0]/p.vertices.length;z+=v[2]/p.vertices.length;y=Math.max(y,v[1]);}
  for(let m=0;m<230;m++){const a=R()*6.283,u=R()*1.5-.5,q=Math.cbrt(R()),r=Math.sqrt(Math.max(0,1-u*u)),n=[Math.cos(a)*r*.6,.75,Math.sin(a)*r*.6],l=Math.hypot(...n);leaf(LB,x+Math.cos(a)*r*q*.085,y+.075+u*q*.085,z+Math.sin(a)*r*q*.085,.011+.007*R(),n.map(v=>v/l),R,lin([.33,.45,.19],.65+.65*R()));}}
 // ground cover in the slope blocks
 for(const p of parts)if(p.name==='Slope_block_plant'){let x=0,y=1e9,z=0;for(const v of p.vertices){x+=v[0]/p.vertices.length;z+=v[2]/p.vertices.length;y=Math.min(y,v[1]);}const g=[[.30,.40,.20],[.36,.43,.24],[.27,.37,.21]][(R()*3)|0],fl=R()<.22?[.62,.45,.66]:R()<.3?[.86,.84,.78]:null;
   for(let m=0;m<46;m++){const a=R()*6.283,r=.12*Math.sqrt(R()),n=[Math.cos(a)*r*5,.8,Math.sin(a)*r*5],l=Math.hypot(...n),c=fl&&R()<.28;leaf(LB,x+Math.cos(a)*r,y+.02+(.11-r*.5)*R()+(c?.02:0),z+Math.sin(a)*r,c?.010:.017+.01*R(),n.map(v=>v/l),R,lin(c?fl:g,.65+.6*R()));}}}

// Grass for the current camera: every blade is geometry. The density falls and the blades widen with the distance, so the lawn stays
// closed and the count stays at a few hundred thousand; only what the camera can see is grown.
let grassMesh=null,grassAt=null;
function growGrass(scene,cam,dens=1){const B=new Buf(400000),R=rng(9),p=cam.position,F=new THREE.Vector3(),U=new THREE.Vector3(),S=new THREE.Vector3();cam.matrixWorld.extractBasis(S,U,F);F.negate();
 const ty=Math.tan(cam.fov*RAD/2)*1.12,tx=ty*cam.aspect,RM=74,sh=camera.projectionMatrix.elements[9];let n=0;
 for(let gx=Math.floor(p.x-RM);gx<p.x+RM;gx++)for(let gz=Math.floor(p.z-RM);gz<p.z+RM;gz++){const x=gx+.5,z=gz+.5,y=ground(x,z),dx=x-p.x,dy=y-p.y,dz=z-p.z,d=Math.hypot(dx,dy,dz);if(d>RM)continue;
  const fz=dx*F.x+dy*F.y+dz*F.z,ox=Math.abs(dx*S.x+dy*S.y+dz*S.z),oy=Math.abs(dx*U.x+dy*U.y+dz*U.z-fz*sh*ty/1.12);if(fz<-1.2||ox>Math.max(0,fz)*tx+1.6||oy>Math.max(0,fz)*ty+1.6)continue;
  const own=inPoly(PARCEL,x,z),rho=Math.min(2900,2900*Math.pow(5/Math.max(d,.1),1.55))*dens*(own?1:.62),wd=clamp(d*.00085,.0022,.05);
  for(let k=0;k<rho;k++){const bx=gx+R(),bz=gz+R();if(covered(bx,bz))continue;const lawn=own&&inPoly(PARCEL,bx,bz),hx=bx-4.15,hz=bz-9.25;if(Math.abs(hx)<4.4&&hz>-9.5&&hz<9.6)continue;
   const by=ground(bx,bz),pt=nz(bx,bz,.8,221),h=lawn?(.034+.034*R())*(.75+.6*pt):(.10+.26*R()*R())*(.55+.95*pt),a=R()*6.283,ln=h*(lawn?.25+.55*R():.2+.5*R()),c=Math.cos(a),s=Math.sin(a),w=wd*(.8+.5*R())*(lawn?1:1.25),g=grassTint(bx,bz,lawn),dry=R()<(lawn?.05:.16),t=.68+.62*R(),col=dry?lin([.58,.52,.33],t):lin(g,t),cb=[col[0]*.62,col[1]*.62,col[2]*.6];
   const nx=-c*.35,nzz=-s*.35,ny=.88,fc=((bx-p.x)*c+(bz-p.z)*s)>0?1:-1,sx=-s*w*fc,sz=c*w*fc;n++;
   if(d>15){B.grow(3,3);const q0=B.vert(bx-sx,by-.004,bz-sz,nx,ny,nzz,0,0,cb),q1=B.vert(bx+sx,by-.004,bz+sz,nx,ny,nzz,0,0,cb),q2=B.vert(bx+c*ln,by+h,bz+s*ln,nx,ny,nzz,0,0,col);B.tri(q0,q1,q2);}
   else{B.grow(5,9);const m=.55,q0=B.vert(bx-sx,by-.004,bz-sz,nx,ny,nzz,0,0,cb),q1=B.vert(bx+sx,by-.004,bz+sz,nx,ny,nzz,0,0,cb),q2=B.vert(bx-sx*.8+c*ln*.32,by+h*m,bz-sz*.8+s*ln*.32,nx,ny,nzz,0,0,col),q3=B.vert(bx+sx*.8+c*ln*.32,by+h*m,bz+sz*.8+s*ln*.32,nx,ny,nzz,0,0,col),q4=B.vert(bx+c*ln,by+h,bz+s*ln,nx*1.3,ny,nzz*1.3,0,0,[col[0]*1.15,col[1]*1.12,col[2]]);
    B.tri(q0,q1,q3);B.tri(q0,q3,q2);B.tri(q2,q3,q4);}}
  // daisies in patches of the lawn, a few seed heads and yellow flowers outside
  if(d<26){const f=(nz(x,z,3.4,231)-.52)*26*dens,K=own?Math.max(0,f):2.2*dens;for(let k=0;k<K-R();k++){const bx=gx+R(),bz=gz+R();if(covered(bx,bz))continue;const hx=bx-4.15,hz=bz-9.25;if(Math.abs(hx)<4.4&&hz>-9.5&&hz<9.6)continue;
    const r=own?.0085:.012,by=ground(bx,bz)+(own?.052+.02*R():.2+.15*R()),ye=!own&&R()<.7,cw=lin(ye?[.88,.72,.12]:[.90,.90,.87]),cy=lin([.85,.62,.10]),tx0=(R()-.5)*.5,tz0=(R()-.5)*.5;B.grow(14,36);const cc=B.vert(bx,by+.002,bz,tx0,1,tz0,0,0,cw),ring=[],in1=[];
    for(let i=0;i<6;i++){const a=i/6*6.283;ring.push(B.vert(bx+Math.cos(a)*r,by-(Math.cos(a)*tx0+Math.sin(a)*tz0)*r,bz+Math.sin(a)*r,tx0,1,tz0,0,0,cw));in1.push(B.vert(bx+Math.cos(a)*r*.36,by+.0025,bz+Math.sin(a)*r*.36,tx0,1,tz0,0,0,cy));}
    const ci=B.vert(bx,by+.004,bz,0,1,0,0,0,cy);for(let i=0;i<6;i++){const j=(i+1)%6;B.tri(cc,ring[j],ring[i]);B.tri(ci,in1[j],in1[i]);}}}}
 const g=B.geo();if(grassMesh){grassMesh.geometry.dispose();grassMesh.geometry=g;}else{grassMesh=new THREE.Mesh(g,M.grass);grassMesh.receiveShadow=true;grassMesh.castShadow=false;scene.add(grassMesh);}
 grassAt={p:p.clone(),f:F.clone(),fov:cam.fov};return n;}

// Hills up to 16 km: forests and fields by noise and height, dissolving into the haze ring by ring (the path tracer has no fog, so each
// ring loses colour and gains the glow of the horizon).
const HAZE=[];
function hills(parts){const F=parts.find(p=>p.name==='Far_terrain');if(!F)return;const V=F.vertices;
 for(const f of F.faces){const q=f.map(i=>V[i]),cx=q.reduce((s,v)=>s+v[0],0)/q.length,cz=q.reduce((s,v)=>s+v[2],0)/q.length,D=Math.hypot(cx-4,cz-9),r=clamp(Math.floor(Math.log2(D/300)*2),0,11),B=buf('far'+r),e=Math.exp(-Math.max(0,D-200)/7500);HAZE[r]=1-e;B.grow(q.length,(q.length-2)*3);
  let x=0,y=0,z=0;for(let i=0;i<q.length;i++){const a=q[i],b=q[(i+1)%q.length];x+=(a[1]-b[1])*(a[2]+b[2]);y+=(a[2]-b[2])*(a[0]+b[0]);z+=(a[0]-b[0])*(a[1]+b[1]);}const l=Math.hypot(x,y,z)*(y<0?-1:1)||1;
  const id=q.map(v=>{const n=nz(v[0],v[2],900,241,4),m=nz(v[0],v[2],260,242,3),fo=sstep(.50,.56,n+Math.max(0,v[1]-60)*.0012+(m-.5)*.25),c=mix3(m<.42?[.45,.47,.24]:m<.58?[.33,.42,.18]:[.50,.48,.27],[.13,.195,.10],fo);return B.vert(v[0],v[1],v[2],x/l,y/l,z/l,0,0,lin(c,e));});for(let k=1;k<q.length-1;k++)B.tri(id[0],id[k],id[k+1]);}}

// ------------------------------------------------------------------------------------------------------------------------------
// 8. Renderer, sky with clouds, sun, evening lights
// ------------------------------------------------------------------------------------------------------------------------------
const canvas=$('c'),renderer=new THREE.WebGLRenderer({canvas,antialias:true,preserveDrawingBuffer:true});maxAniso=renderer.capabilities.getMaxAnisotropy();
renderer.toneMapping=THREE.CustomToneMapping;renderer.shadowMap.enabled=true;renderer.shadowMap.autoUpdate=false;renderer.shadowMap.type=THREE.PCFShadowMap;
const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(45,1,.12,40000);
const sun=new THREE.DirectionalLight(0xffffff,3);sun.castShadow=true;sun.shadow.mapSize.set(4096,4096);sun.shadow.bias=-.0004;sun.shadow.normalBias=.03;sun.shadow.radius=2;
Object.assign(sun.shadow.camera,{left:-30,right:30,top:30,bottom:-30,near:1,far:220});sun.target.position.set(4,2,8);scene.add(sun,sun.target);
const bounce=new THREE.HemisphereLight(0x000000,0xffffff,0);scene.add(bounce);   // sunlight off the lawn and the paving for the quick view; the path tracer finds it by itself
let sunPT=null;   // the path tracer gets the sun as a distant disc 0.53° wide, so shadows soften with the distance
const sky=new Sky();sky.scale.setScalar(1000);const skyScene=new THREE.Scene();skyScene.add(sky);Object.assign(sky.material.uniforms.turbidity,{value:2.6});
Object.assign(sky.material.uniforms,{});sky.material.uniforms.rayleigh.value=1.25;sky.material.uniforms.mieCoefficient.value=.0035;sky.material.uniforms.mieDirectionalG.value=.8;sky.material.uniforms.cloudCoverage.value=0;sky.material.uniforms.showSunDisc.value=0;
const pmrem=new THREE.PMREMGenerator(renderer);let envTex=null,bgTex=null,envRT=null,skyL=1,hazeC=[1,1,1],expBase=1,expEV=0,evening=0;
// Cumulus by ray marching between 1.1 and 2.1 km over the clear sky of three.js; under the sun's horizon the clear sky gives way to a
// drawn twilight. The ground half carries a dull green for reflections from below.
const CLOUD=`uniform samplerCube env;uniform vec3 sunD;uniform vec3 sunC;uniform float cover,dusk;uniform vec2 seed;varying vec2 vUv;
float h3(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}
float vn3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fb(vec3 p,int n){float s=0.,a=.5,t=0.;for(int i=0;i<n;i++){s+=a*vn3(p);t+=a;a*=.5;p=p*2.03+vec3(17.1,9.2,5.7);}return s/t;}
const float LO=1100.,HI=2150.;
vec3 calm(vec3 c){float l=dot(c,vec3(.2126,.7152,.0722));return max(mix(vec3(l)*vec3(.98,1.,1.04),c,.68),0.);}
float dens(vec3 p,int n){float h=(p.y-LO)/(HI-LO);if(h<0.||h>1.)return 0.;vec3 q=p+vec3(seed.x,0.,seed.y);float c=fb(vec3(q.x,0.,q.z)/2300.,3);c=smoothstep(1.-cover,1.-cover+.22,c);if(c<=0.)return 0.;
 float top=mix(.25,1.,c),pr=smoothstep(0.,.10,h)*(1.-smoothstep(top*.45,top,h));float d=c*pr*1.25-(1.-fb(q/330.,n))*.95+.12;return clamp(d*2.2,0.,1.);}
void main(){float ph=(vUv.x-.5)*6.28318530718,th=(vUv.y-.5)*3.14159265359;vec3 d=vec3(cos(th)*cos(ph),sin(th),cos(th)*sin(ph));
 vec3 base=calm(textureCube(env,normalize(vec3(d.x,max(d.y,.012),d.z))).rgb);
 if(dusk>0.){float up=clamp(d.y,0.,1.),az=.5+.5*dot(normalize(d.xz+1e-5),normalize(sunD.xz));vec3 z=vec3(.030,.062,.150),m=vec3(.085,.140,.260),g=mix(vec3(.15,.17,.27),vec3(1.05,.50,.21),pow(az,3.));
  vec3 t=mix(g,m,smoothstep(0.,.20,up));t=mix(t,z,smoothstep(.12,.85,up));base=mix(base,t*.55,dusk);}
 vec3 grd=textureCube(env,vec3(0.,1.,0.)).rgb*vec3(.50,.48,.32);if(dusk>0.)grd=mix(grd,vec3(.018,.022,.022),dusk);
 if(d.y<=0.){gl_FragColor=vec4(mix(base,grd,smoothstep(0.,-.05,d.y)),1.);return;}
 float hz=pow(1.-d.y,6.);
 // cirrus
 {vec2 q=d.xz/(d.y+.12)*vec2(1.1,2.6)+seed*.0003;q=mat2(.86,.5,-.5,.86)*q;float c=fb(vec3(q*1.3,2.),5)*fb(vec3(q*vec2(5.,1.2),7.),5);c=smoothstep(.27,.62,c)*.42*(1.-hz);base=mix(base,(sunC*.34+base*1.1)*mix(1.,.55,dusk),c);}
 float t0=LO/max(d.y,.03),t1=min(HI/max(d.y,.03),26000.);
 if(d.y>.035&&t0<t1&&cover>0.){const int N=72;float dt=(t1-t0)/float(N),t=t0+dt*h3(vec3(gl_FragCoord.xy,1.));vec3 acc=vec3(0.);float T=1.;float mu=dot(d,sunD),hg=mix(.75/pow(1.5625-1.5*mu*.75,1.5)*.45,.9,.55);
  vec3 amb=calm(textureCube(env,vec3(0.,1.,0.)).rgb)*1.25+base*.35;if(dusk>0.)amb=mix(amb,vec3(.06,.075,.12),dusk);
  for(int i=0;i<N;i++){vec3 p=d*t;float r=dens(p,5);if(r>0.){float s=0.;for(int k=1;k<=5;k++)s+=dens(p+sunD*float(k*k)*14.,3)*float(2*k-1)*14.;float o=s*.022;float li=exp(-o)+.42*exp(-o*.28)+.16*exp(-o*.07);float hh=(p.y-LO)/(HI-LO);
    vec3 L=sunC*li*hg*.40+amb*(.95+.60*hh);float a=1.-exp(-r*dt*.016);float fog=exp(-t/15000.);acc+=T*a*mix(base*1.02,L,fog);T*=1.-a;if(T<.015)break;}t+=dt;}
  float f=smoothstep(.035,.09,d.y);base=mix(base,acc+base*T,f);}
 gl_FragColor=vec4(base,1.);}`;
let cover=.50,cloudSeed=[1300,4200];
function buildSky(dir,alt){const U=sky.material.uniforms;U.sunPosition.value.copy(dir);evening=sstep(1.5,-3,alt);
 const cubeRT=new THREE.WebGLCubeRenderTarget(256,{type:THREE.HalfFloatType}),cc=new THREE.CubeCamera(.1,2000,cubeRT);skyScene.add(cc);cc.update(renderer,skyScene);skyScene.remove(cc);
 // mean radiance of the clear sky first: the sunlight on the clouds is scaled to it
 const pass=(W,H,cov,sc,tp)=>{const rt=new THREE.WebGLRenderTarget(W,H,{type:tp,depthBuffer:false});rt.scissorTest=true;const mat=new THREE.ShaderMaterial({uniforms:{env:{value:cubeRT.texture},sunD:{value:dir},sunC:{value:new THREE.Vector3(...sc)},cover:{value:cov},dusk:{value:evening},seed:{value:new THREE.Vector2(...cloudSeed)}},depthTest:false,depthWrite:false,toneMapped:false,
   vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:CLOUD}),q=new THREE.Mesh(new THREE.PlaneGeometry(2,2),mat),s=new THREE.Scene();s.add(q);const oc=new THREE.OrthographicCamera(-1,1,1,-1,0,1),prev=renderer.getRenderTarget(),st=Math.ceil(H/16);
  for(let y=0;y<H;y+=st){rt.scissor.set(0,y,W,Math.min(st,H-y));renderer.setRenderTarget(rt);renderer.render(s,oc);renderer.getContext().flush();}renderer.setRenderTarget(prev);q.geometry.dispose();mat.dispose();return rt;};
 const read=(rt,W,H)=>{const b=new Float32Array(W*H*4);renderer.readRenderTargetPixels(rt,0,0,W,H,b);return b;};
 const stat=(b,W,H)=>{let s=[0,0,0],c=0,h=[0,0,0],hc=0;for(let y=H/2;y<H;y++){const e=(y+.5)/H*Math.PI-Math.PI/2,w=Math.cos(e)*Math.sin(e);for(let x=0;x<W;x+=2){const k=(y*W+x)*4;for(let i=0;i<3;i++)s[i]+=b[k+i]*w;c+=w;if(e>.02&&e<.07){for(let i=0;i<3;i++)h[i]+=b[k+i];hc++;}}}return {m:s.map(v=>v/c),h:h.map(v=>v/hc)};};
 const a=pass(256,128,0,[0,0,0],THREE.FloatType),sa=stat(read(a,256,128),256,128);a.dispose();const clear=.2126*sa.m[0]+.7152*sa.m[1]+.0722*sa.m[2],K=sunColour(alt),I=6*clear*sstep(-.5,10,alt);
 const W=1024,H=512,e=pass(W,H,cover,K.map(v=>v*I),THREE.FloatType),eb=read(e,W,H),se=stat(eb,W,H);e.dispose();skyL=clear;hazeC=se.h;
 if(envTex)envTex.dispose();envTex=new THREE.DataTexture(eb,W,H,THREE.RGBAFormat,THREE.FloatType);envTex.mapping=THREE.EquirectangularReflectionMapping;envTex.magFilter=envTex.minFilter=THREE.LinearFilter;envTex.wrapS=THREE.RepeatWrapping;envTex.needsUpdate=true;
 const BW=+(Q.get('obloha')||4096),b=pass(BW,BW/2,cover,K.map(v=>v*I),THREE.HalfFloatType);if(bgTex)bgTex.userData.rt.dispose();bgTex=b.texture;bgTex.userData={rt:b};bgTex.mapping=THREE.EquirectangularReflectionMapping;bgTex.magFilter=bgTex.minFilter=THREE.LinearFilter;bgTex.wrapS=THREE.RepeatWrapping;
 if(envRT)envRT.dispose();envRT=pmrem.fromEquirectangular(envTex);cubeRT.dispose();}
const sunColour=alt=>[1,.70+.25*sstep(3,32,alt),.42+.46*sstep(3,38,alt)];
let SRC=null,sunDay=248,sunMin=930;const hm=m=>Math.floor(m/60)+':'+String(Math.round(m%60)).padStart(2,'0');
let sunSeq=0;
async function updateSun(){const seq=++sunSeq,s=await SRC.sun(sunDay,sunMin);if(seq!==sunSeq)return;const a=s.alt*RAD,dir=new THREE.Vector3(s.h[0]*Math.cos(a),Math.sin(a),s.h[2]*Math.cos(a)).normalize();
 buildSky(new THREE.Vector3(dir.x,Math.max(dir.y,.02),dir.z).normalize(),s.alt);sun.position.copy(sun.target.position).addScaledVector(dir,110);
 const k=sstep(-.4,9,s.alt),c=sunColour(s.alt),I=6*Math.PI*skyL*k;sun.intensity=I;sun.color.setRGB(...c);bounce.intensity=I*Math.max(0,Math.sin(a))*.17;bounce.groundColor.setRGB(c[0],c[1]*.98,c[2]*.72);
 if(sunPT){const D=420;sunPT.position.copy(sunPT.target.position).addScaledVector(dir,D);sunPT.radius=D*Math.tan(.265*RAD);sunPT.angle=.22;sunPT.penumbra=0;sunPT.decay=0;sunPT.distance=0;sunPT.intensity=I;sunPT.color.setRGB(...c);}
 sunVisible();setExposure();eveningLights();
 HAZE.forEach((h,i)=>{const m=M['far'+i];if(m)m.emissive.setRGB(hazeC[0]*h*.92,hazeC[1]*h*.92,hazeC[2]*h*.95);});if(M.leafFar)M.leafFar.emissive.setRGB(hazeC[0]*.022,hazeC[1]*.022,hazeC[2]*.024);
 scene.background=bgTex;scene.environment=ptOn?envTex:envRT.texture;$('tval').textContent=hm(sunMin)+(s.dst?' SELČ':' SEČ');$('sunInfo').textContent=s.alt<=0?`Slunce je ${Math.round(-s.alt)}° pod obzorem, svítí venkovní světla.`:`Azimut ${Math.round(s.az)}°, výška ${Math.round(s.alt)}° nad obzorem.`;
 renderer.shadowMap.needsUpdate=true;if(pt&&ptOn){pt.updateMaterials();pt.updateLights();pt.updateEnvironment();pt.reset();}invalidate();}
function sunVisible(){const up=sun.intensity>0;sun.visible=up&&!ptOn;if(sunPT)sunPT.visible=up&&ptOn;const g=ptOn?1:.70;M.grass.color.setScalar(g);M.lawn.color.setScalar(g);}   // the quick view has no shade between the blades
// By day one stop fits all; in the evening the exposure follows the lamps, not the sky.
const EXP_DAY=1.22,EXP_EVE=6;
function setExposure(){expBase=mix(EXP_DAY/(Math.PI*skyL),EXP_EVE,evening);renderer.toneMappingExposure=expBase*Math.pow(2,expEV);$('expv').textContent=(expEV>0?'+':'')+expEV.toFixed(1);invalidate();}
// Lamps at the studio's fittings. Strengths are photographic: they balance against the twilight, not in lumens.
const lights=[];let PT=null;
function makeLights(parts,Spot){const mid=p=>[0,1,2].map(i=>p.vertices.reduce((s,v)=>s+v[i],0)/p.vertices.length),W=[1,.66,.36];
 const spot=(p,t,k,an,pen,r)=>{const l=new Spot(0xffffff,k,0,an,pen,2);l.color.setRGB(...W);l.position.set(...p);l.target.position.set(...t);if('radius' in l)l.radius=r;l.userData.k=k;scene.add(l,l.target);lights.push(l);},pointL=(p,k,c=W)=>{const l=new THREE.PointLight(0xffffff,k,0,2);l.color.setRGB(...c);l.position.set(...p);l.userData.k=k;scene.add(l);lights.push(l);};
 for(const p of parts){const n=p.name;if(!/^Lamp_/.test(n)||/globe/i.test(n))continue;const m=mid(p);if(n==='Lamp_uplight')spot([m[0],m[1]+.03,m[2]],[m[0]+(m[0]>4?-.35:.35),m[1]+3,m[2]],.34,.42,.8,.02);else spot([m[0],m[1]-.02,m[2]],[m[0],m[1]-3,m[2]],.42,.62,.9,.03);}
 for(const p of parts)if(p.name==='Deck_edge_led'||p.name==='Deck_step_led'){let z0=1e9,z1=-1e9;for(const v of p.vertices){z0=Math.min(z0,v[2]);z1=Math.max(z1,v[2]);}const m=mid(p);for(let i=0;i<3;i++)pointL([m[0]-.07,m[1]-.01,z0+(z1-z0)*(i+.5)/3],.010);}
 // rooms: one or two lamps each, seen from outside through the windows
 for(const [x,y,z,k] of [[5.6,2.45,2.4,.95],[2.2,2.45,2.4,.75],[5.2,1.95,5.6,.75],[6.4,2.4,8.6,.85],[2.0,2.4,9.0,.35],[4.0,2.4,10.6,.4],[3.0,5.3,2.2,.5],[5.4,5.3,2.2,.4],[2.9,5.3,16.6,.45],[5.4,5.3,16.6,.45]])pointL([x,y,z],k,[1,.72,.44]);}
function eveningLights(){const on=evening>.02;for(const l of lights){l.visible=on;l.intensity=l.userData.k*evening*(l.isSpotLight?1:1);}for(const L of lamps){L.mat.emissive.setRGB(...L.c);L.mat.emissiveIntensity=evening*L.k*.12;}}

// ------------------------------------------------------------------------------------------------------------------------------
// 9. Camera and named views
// ------------------------------------------------------------------------------------------------------------------------------
const VIEWS={
 terasa:{n:'Terasa a štít',p:[-13.2,1.75,-4.6],t:[2.0,3.15,6.0],fov:44,d:248,m:930},
 zahrada:{n:'Ze zahrady',p:[-19.5,1.7,12.5],t:[3.0,4.1,8.9],fov:45,d:248,m:840},
 prijezd:{n:'Příjezd',p:[17.4,1.75,-5.4],t:[5.2,3.2,7.0],fov:50,d:172,m:1165},
 ulice:{n:'Z ulice',p:[1.5,2.0,-16.5],t:[4.6,3.2,2.0],fov:46,d:172,m:1050},
 prujezd:{n:'Průjezd',p:[15.6,1.55,10.4],t:[3,2.05,13.3],fov:48,d:172,m:1110},
 drevo:{n:'Dřevěný štít',p:[-9,1.7,32.4],t:[3.4,4.6,18.7],fov:30,d:172,m:570},
 roh:{n:'Prosklený roh',p:[-5.7,1.55,-5.5],t:[0.8,2.25,1.7],fov:51,d:248,m:930},
 vecer:{n:'Večer u terasy',p:[-11.2,1.7,-4.2],t:[2.2,2.75,6.0],fov:46,d:172,m:1318},
 umyvadlo:{n:'Umyvadlo na terase',p:[-3.3,1.55,2.0],t:[-.1,1.02,4.9],fov:46,d:248,m:930},
 dron:{n:'Z dronu',p:[-19,14.5,-17],t:[5.2,1.6,10.5],fov:42,d:248,m:930},
};
const cam={p:new THREE.Vector3(),yaw:0,pitch:0};let tween=null,viewName='terasa',grassTimer=0;
const lookFrom=(p,t)=>{const d=new THREE.Vector3(t[0]-p[0],t[1]-p[1],t[2]-p[2]).normalize();return {p:new THREE.Vector3(...p),yaw:Math.atan2(d.x,-d.z),pitch:Math.asin(d.y)};};
// Views are framed for a landscape picture; an upright screen gets a wider lens, so the house still fits.
const lens=f=>camera.aspect<1.3?Math.min(82,2*Math.atan(Math.tan(f*RAD/2)*1.3/camera.aspect)/RAD):f;
const camDir=()=>new THREE.Vector3(Math.sin(cam.yaw)*Math.cos(cam.pitch),Math.sin(cam.pitch),-Math.cos(cam.yaw)*Math.cos(cam.pitch));
// Small tilts are done by lens shift, as architects photograph houses: the camera stays level and verticals stay vertical.
function applyCam(){const k=1-sstep(.17,.42,Math.abs(cam.pitch)),pi=cam.pitch*(1-k),P=camera.projectionMatrix;camera.position.copy(cam.p);
 camera.lookAt(cam.p.x+Math.sin(cam.yaw)*Math.cos(pi),cam.p.y+Math.sin(pi),cam.p.z-Math.cos(cam.yaw)*Math.cos(pi));camera.updateMatrixWorld();
 camera.updateProjectionMatrix();P.elements[9]=Math.tan(cam.pitch-pi)/Math.tan(camera.fov*RAD/2);camera.projectionMatrixInverse.copy(P).invert();}
const above=(x,z)=>ground(x,z);
function setView(k,instant){instant=instant||ptOn;const v=VIEWS[k],p=[v.p[0],v.p[1]+(k==='dron'?0:Math.max(0,above(v.p[0],v.p[2])-G0)),v.p[2]],to=lookFrom(p,v.t);viewName=k;document.querySelectorAll('#views button').forEach(b=>b.classList.toggle('on',b.dataset.v===k));
 if(v.d!==sunDay||v.m!==sunMin){sunDay=v.d;sunMin=v.m;$('time').value=sunMin;document.querySelectorAll('#days button').forEach(b=>b.classList.toggle('on',+b.dataset.d===sunDay));if(SRC)updateSun();}
 if(instant){cam.p.copy(to.p);cam.yaw=to.yaw;cam.pitch=to.pitch;camera.fov=lens(v.fov);applyCam();regrow();invalidate();return;}
 let dy=to.yaw-cam.yaw;dy=Math.atan2(Math.sin(dy),Math.cos(dy));tween={t0:performance.now(),dur:1100,from:{p:cam.p.clone(),yaw:cam.yaw,pitch:cam.pitch,fov:camera.fov},to:{p:to.p,yaw:cam.yaw+dy,pitch:to.pitch,fov:lens(v.fov)}};}
function clampCam(){cam.p.x=clamp(cam.p.x,-34,34);cam.p.z=clamp(cam.p.z,-24,44);cam.p.y=clamp(cam.p.y,above(cam.p.x,cam.p.z)+.35,40);cam.pitch=clamp(cam.pitch,-1.4,1.3);}
let drag=null;
canvas.addEventListener('pointerdown',e=>{drag={x:e.clientX,y:e.clientY};canvas.setPointerCapture(e.pointerId);});
canvas.addEventListener('pointermove',e=>{if(!drag)return;const k=camera.fov/62*.0042;cam.yaw-=(e.clientX-drag.x)*k;cam.pitch+=(e.clientY-drag.y)*k;drag={x:e.clientX,y:e.clientY};clampCam();tween=null;moved();});
canvas.addEventListener('pointerup',()=>{drag=null;});
const step=(f,r,u)=>{const d=camDir();d.y=0;d.normalize();cam.p.addScaledVector(d,f);cam.p.addScaledVector(new THREE.Vector3(-d.z,0,d.x),r);cam.p.y+=u;const g=above(cam.p.x,cam.p.z);if(!u&&cam.p.y<6&&step.g!==undefined)cam.p.y+=g-step.g;step.g=g;clampCam();tween=null;moved();};
canvas.addEventListener('wheel',e=>{e.preventDefault();step.g=above(cam.p.x,cam.p.z);step(-e.deltaY*.006,0,0);},{passive:false});
const keys=new Set();addEventListener('keydown',e=>{if(e.target.tagName==='INPUT')return;if(!keys.size)step.g=above(cam.p.x,cam.p.z);keys.add(e.key.toLowerCase());});addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));addEventListener('blur',()=>keys.clear());
function walk(){const h=(...k)=>k.some(x=>keys.has(x))?1:0,f=h('w','arrowup')-h('s','arrowdown'),r=h('d')-h('a'),u=h('e')-h('q'),t=h('arrowright')-h('arrowleft');if(t){cam.yaw+=t*.02;tween=null;moved();}if(f||r||u)step(f*.09,r*.08,u*.06);}
function moved(){applyCam();invalidate();if(pt)ptCamDirty=true;clearTimeout(grassTimer);grassTimer=setTimeout(regrow,260);}
// New blades once the camera rests somewhere else.
function regrow(){if(!PARCEL)return;const F=camDir();if(grassAt&&grassAt.p.distanceTo(cam.p)<.6&&grassAt.f.dot(F)>.994&&grassAt.fov===camera.fov)return;growGrass(scene,camera,+(Q.get('trava')||1));if(ptOn)ptSceneDirty=true;invalidate();}

// ------------------------------------------------------------------------------------------------------------------------------
// 10. Quick view and path tracer
// ------------------------------------------------------------------------------------------------------------------------------
let composer=null,gtao=null,needs=true,ptOn=false,pt=null,ptCamDirty=false,ptSceneDirty=true,glassMeshes=[],fixed=null;
const invalidate=()=>{needs=true;};
function makeComposer(){composer=new EffectComposer(renderer,new THREE.WebGLRenderTarget(innerWidth,innerHeight,{type:THREE.HalfFloatType,samples:4}));composer.addPass(new RenderPass(scene,camera));
 gtao=new GTAOPass(scene,camera,innerWidth,innerHeight);gtao.updateGtaoMaterial({radius:.7,distanceExponent:1.4,thickness:1,scale:1.1,samples:16});gtao.blendIntensity=.9;composer.addPass(gtao);composer.addPass(new OutputPass());}
function resize(){const w=fixed?fixed[0]:innerWidth,h=fixed?fixed[1]:innerHeight,pr=fixed?1:Math.min(devicePixelRatio||1,ptOn?1.25:1.5);renderer.setPixelRatio(pr);renderer.setSize(w,h,false);if(composer){composer.setPixelRatio(pr);composer.setSize(w,h);}camera.aspect=w/h;applyCam();invalidate();if(pt)ptCamDirty=true;}
const PT_HINT='Fotka počítá odrazy světla v celé scéně. Nech obraz stát, šum během pár desítek vzorků zmizí.';
async function setPT(on){
 if(on&&!PT){$('ptInfo').textContent='Načítám path tracer…';try{PT=await import('three-gpu-pathtracer');}catch(e){console.error(e);$('ptInfo').textContent='Path tracer se nepodařilo načíst: '+(e&&e.message||e);return;}
  sunPT=new PT.PhysicalSpotLight(0xffffff,1);sunPT.target.position.copy(sun.target.position);scene.add(sunPT,sunPT.target);await updateSun();}
 ptOn=on;$('pt').classList.toggle('on',on);$('pt').setAttribute('aria-pressed',on);$('pt').textContent=on?'Zpět na rychlý náhled':'Spočítat fotku (path tracing)';
 scene.environment=on?envTex:envRT.texture;for(const m of glassMeshes)m.material=on?M.glass:M.glassFast;sunVisible();setExposure();
 if(!on){$('ptInfo').textContent=PT_HINT;resize();return;}
 if(!pt){pt=new PT.WebGLPathTracer(renderer);pt.bounces=+(Q.get('odrazy')||6);pt.transmissiveBounces=8;pt.filterGlossyFactor=.4;pt.minSamples=1;pt.tiles.set(3,3);pt.dynamicLowRes=true;pt.lowResScale=.25;pt.renderScale=1;pt.textureSize.set(1024,1024);}
 ptSceneDirty=true;resize();}
let ptShown=-1,ptPrep=0;
function ptFrame(){if(ptSceneDirty){if(ptPrep===0){ptPrep=1;$('ptInfo').textContent='Připravuji scénu, trvá to asi půl minuty…';return;}if(ptPrep<4){ptPrep++;return;}
  ptPrep=0;const t=performance.now();pt.setScene(scene,camera);console.log('scene for the path tracer',Math.round(performance.now()-t),'ms');ptSceneDirty=false;ptCamDirty=false;ptShown=-1;}
 else if(ptCamDirty){pt.updateCamera();ptCamDirty=false;}
 pt.renderSample();const n=Math.floor(pt.samples);if(n!==ptShown){ptShown=n;$('ptInfo').textContent=`Fotka: ${n} vzorků. Čím déle obraz stojí, tím méně šumu.`;}}
function loop(now){requestAnimationFrame(loop);walk();
 if(tween){const k=Math.min(1,(now-tween.t0)/tween.dur),e=k<.5?4*k*k*k:1-Math.pow(-2*k+2,3)/2,a=tween.from,b=tween.to;cam.p.lerpVectors(a.p,b.p,e);cam.yaw=a.yaw+(b.yaw-a.yaw)*e;cam.pitch=a.pitch+(b.pitch-a.pitch)*e;camera.fov=a.fov+(b.fov-a.fov)*e;if(k>=1)tween=null;moved();}
 if(ptOn&&pt){ptFrame();return;}
 if(!needs||!composer)return;needs=false;composer.render();}

// ------------------------------------------------------------------------------------------------------------------------------
// 11. Start
// ------------------------------------------------------------------------------------------------------------------------------
function initUI(){$('views').innerHTML=Object.entries(VIEWS).map(([k,v])=>`<button type="button" data-v="${k}">${v.n}</button>`).join('');document.querySelectorAll('#views button').forEach(b=>b.onclick=()=>setView(b.dataset.v));
 document.querySelectorAll('#days button').forEach(b=>b.onclick=()=>{document.querySelectorAll('#days button').forEach(x=>x.classList.toggle('on',x===b));sunDay=+b.dataset.d;updateSun();});
 let tm=null;$('time').oninput=()=>{sunMin=+$('time').value;clearTimeout(tm);tm=setTimeout(updateSun,60);};$('exp').oninput=()=>{expEV=+$('exp').value;setExposure();};$('pt').onclick=()=>setPT(!ptOn);
 $('save').onclick=()=>{if(!(ptOn&&pt)&&composer)composer.render();canvas.toBlob(b=>{const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download=`dum-${viewName}.png`;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),4000);},'image/png');};addEventListener('resize',resize);}
try{
 if(Q.has('cisty'))document.body.classList.add('cisty');
 const [src,ok]=await Promise.all([loadSource(),script('teren/okoli.js')]);SRC=src;const O=ok&&window.OKOLI,parts=SRC.parts;
 setLoad('Kreslím povrchy…','omítka, dřevo, žula, tráva');await sleep(30);textures();materials();
 const [near,det]=O?await Promise.all([image(O.ortho),image(O.detail)]):[null,null];
 PARCEL=O&&O.meta.parcel?O.meta.parcel.map(p=>geoXZ(...p)):[[-27,-6],[27,-6],[31,28],[-34,37]];
 for(const [k,img,full,half] of [['orthoD',det,128,64],['orthoN',near,512,310]]){M[k]=new THREE.MeshStandardMaterial({color:img?0xffffff:0x6f7f4a,vertexColors:true,roughness:1,side:THREE.DoubleSide,map:img?orthoTex(img,full,half):null,normalMap:null});}
 setLoad('Skládám dům a okolí…','střecha, kostky, stromy');await sleep(30);
 indexTerrain(parts);buildMask(parts);roof(parts);for(const p of parts)if(!DROP.test(p.name))addPart(p);
 terrainMesh(parts);setts(parts);pebbles(parts);await sleep(10);const leaves=crowns(parts);planter(parts);furniture(parts);hills(parts);
 M.leafFar=M.leaf.clone();for(const k of bufs.keys())if(/^far\d/.test(k))M[k]=new THREE.MeshStandardMaterial({color:0xffffff,vertexColors:true,roughness:1,side:THREE.DoubleSide});
 const stats={};for(const [k,B] of bufs){if(!B.k)continue;const m=new THREE.Mesh(B.geo(),k==='glass'?M.glassFast:M[k]);m.name=k;m.castShadow=!/^(glass|far|ortho|lawn|led|lampIn|leafFar)/.test(k);m.receiveShadow=!/^far/.test(k);if(k==='glass'){glassMeshes.push(m);m.renderOrder=2;}scene.add(m);stats[k]=B.k/3|0;}
 bufs.clear();SRC.parts=null;
 initUI();makeLights(parts,THREE.SpotLight);makeComposer();resize();
 const v=Q.get('pohled');setView(VIEWS[v]?v:'terasa',true);if(Q.has('den'))sunDay=+Q.get('den');if(Q.has('cas'))sunMin=+Q.get('cas');$('time').value=sunMin;document.querySelectorAll('#days button').forEach(b=>b.classList.toggle('on',+b.dataset.d===sunDay));
 await updateSun();$('load').remove();requestAnimationFrame(loop);if(Q.has('foto'))setPT(true);
 // for tools/fotky.py: fixed picture size, any camera, sample count
 window.__exterier={THREE,scene,camera,renderer,stats,leaves,VIEWS,setView,setPT,updateSun,samples:()=>pt?pt.samples:0,ready:true,size:(w,h)=>{fixed=w?[w,h]:null;resize();},exposure:v=>{expEV=v;setExposure();},clouds:(c,s)=>{cover=c;if(s)cloudSeed=s;return updateSun();},
  look:(p,t,fov)=>{const l=lookFrom(p,t);cam.p.copy(l.p);cam.yaw=l.yaw;cam.pitch=l.pitch;if(fov)camera.fov=fov;tween=null;moved();regrow();},sun:(d,m)=>{sunDay=d;sunMin=m;return updateSun();},grass:()=>grassMesh.geometry.index.count/3,ground,
  // quick view with white tiles and black joints: tells the denoiser of tools/fotky.py where a joint is
  joints:on=>{scene.traverse(o=>{if(o.isMesh&&(o.name==='tile'||o.name==='generic'))o.material=on?new THREE.MeshBasicMaterial({color:o.name==='tile'?0xffffff:0,side:THREE.DoubleSide}):M[o.name];});moved();}};
}catch(e){console.error(e);setLoad('Dům se nepodařilo načíst.',String(e&&e.message||e));}
})();
