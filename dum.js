// Whole-house mode of obyvak.html. Geometry comes from the same model bridge as the living room.
// All camera coordinates are in metres after asBuilt() and the final reflection.
window.createHouse=function createHouse(api){
 const {THREE:T,OrbitControls,RoundedBoxGeometry}=window.DumLib;
 const {scene,camera,renderer,canvas,MAT,colorMat,piece,cushion,buildScene,buildProducts,
   invalidate,resize,keys,applyCam,cam,camDir,setFire,setDown,setTone,save,exposure,time}=api;
 const $=id=>document.getElementById(id);
 const layers={},hood=[],lamps=[],skylights=[];
 const layer=name=>{
   if(!layers[name]){const g=new T.Group();g.name=name;layers[name]=g;scene.add(g)}
   return layers[name];
 };
 const textile=/^(Bed_(pillow|duvet|mattress|bench)|Room20[48]_(mattress|duvet|lounge|lounge_back)|Landing_(pillow|cushion)|Lounge_(cushion|sofa|sofa_back)|Wardrobe_pouf)$/;
 function finish(p,L){
   const {name:n,color:c}=p;
   if(/^(Roof_window_pane|Sun_tunnel_lens)$/.test(n)){
     const m=colorMat('led',[.86,.94,1]);skylights.push(m);return L(m,'long',1,1,{cast:false});
   }
   if(/^(Bed_wall_led|Globe_bulb|Screen_rail_led|Vitrine_led|Lamp_globe|Pendant_light|Hall_niche_led|Podhled_led|Lamp_soffit|Lamp_passage|Ensuite_mirror_glow|Bed_pendant_light|Pod_ceiling_led|Hood_light_strip|Kitchen_upper_led)$/.test(n)){
     const m=colorMat('led',[1,.855,.665]);lamps.push(m);return L(m,'long',1,1,{cast:false});
   }
   if(/^(Flat_tile_course|Wave_tile_course|Ridge_cap|Roof_[01]$)/.test(n))return L(colorMat('dark',c),'long',1,.5);
   if(/^(Gutter|Verge_flashing|Roof_window_frame|Eaves_fascia|Chimney_flashing|Snow_guard|Downpipe)/.test(n))return L(colorMat('alu',c));
   if(/^(Bedroom_rug|Room20[48]_rug|Lounge_rug)$/.test(n))return L(colorMat('wool',c),'long',.5,.4);
   if(/^(Attic_partition|Attic_ceiling|Roof_window_lining|Bedroom_divider|Chimney_attic|Riser_box)/.test(n))return L(colorMat('plaster',c));
   if(/^(Wardrobe_mirror|Ensuite_mirror)$/.test(n))return L(MAT.mirror);
   if(/^(Bed_wall_slat|Screen_slat|Planter_slat|Pod_slat|Pier_slat|Stair_slat|Attic_rail_slat)$/.test(n))return L(MAT.oakStudio,'long',2,.5);
   if(/^(Room20[48]_desk|Bed_frame|Wardrobe_low_top|Wardrobe_island_top|Laundry_worktop|Stair_step|Landing_bench)$/.test(n))return L(MAT.oakSolid,'long',2.4,.6);
   if(/timber|soffit|Terrace_table$|Lounge_table$/.test(n))return L(colorMat('deck',c),'long',2.4,.6);
   if(/^(Slope_block_plant|Bath_plant)$/.test(n))return L(colorMat('leaf',c));
   if(/^(Ground|Grass_bank)$/.test(n))return L(colorMat('grass',[.45,.54,.35]),'long',3,3,{rand:false});
   if(/^(Ensuite_shower_head|Ensuite_towel_bar|Bath207_towel_rail|Drying_rack|Bath_shower|Bed_sconce)/.test(n))return L(colorMat('metal',c));
 }
 const keep=p=>!['sky','far','horizon','terrain','trees','houses','parcel','roads'].includes(p.group);
 function groupOf(p){
   if(p.group==='eyeceil')return p.vertices[0][1]>3.3?'atticCeiling':'ceiling';
   if(/^Sun_tunnel_(sleeve|seam)$/.test(p.name))return 'roof';
   if(/^Sterka_ceiling$|^Pendant_|^Globe_|^Lamp_globe/.test(p.name)&&p.group==='interior')return 'ceiling';
   if(p.group==='upperint')return 'upper';
   return p.group;
 }
 function softPart(p,g){
   const box=new T.Box3().setFromPoints(p.vertices.map(v=>new T.Vector3(...v)));
   const mid=box.getCenter(new T.Vector3()),d=box.getSize(new T.Vector3());
   const padded=/pillow|duvet|cushion/.test(p.name),r=Math.min(padded?.07:.038,d.y*.47);
   const geo=cushion(d.x,d.y,d.z,r,padded?.013:0,.003,6);
   piece(g,geo,colorMat('fabric',p.color),[mid.x,box.min.y,mid.z],null,{tu:.24,tv:.24});
 }
 // Refine the simple volumes used by the technical viewer, keeping their position and footprint.
 const ceramic=new T.MeshStandardMaterial({color:0xf7f6f1,roughness:.27,side:T.DoubleSide});
 const trim=colorMat('alu',[.28,.29,.29]),ink=colorMat('dark',[.09,.1,.11]);
 function detail(p,g){
   const n=p.name;
   if(/^(Bathtub_inside|Bath207_inside|WC_bowl_front)$/.test(n))return true;
   if(!/^(Tree_canopy|Bathtub|Bath207_tub|Basin|Bath207_basin|Ensuite_basin|WC206_basin|WC_basin|WC_bowl|WC_seat|Ensuite_WC|Ensuite_WC_seat|WC206|Bath207_WC|Laundry_washer|Laundry_dryer|Room204_chair)$/.test(n))return false;
   const box=new T.Box3().setFromPoints(p.vertices.map(v=>new T.Vector3(...v)));
   const {x,y,z}=box.getCenter(new T.Vector3()),{x:w,y:h,z:d}=box.getSize(new T.Vector3());
   if(n==='Tree_canopy'){
     const count=280,leaves=new T.InstancedMesh(new T.OctahedronGeometry(1),colorMat('leaf',p.color),count);
     const o=new T.Object3D();
     for(let i=0;i<count;i++){
       const a=i*2.39996,u=2*(i+.5)/count-1,r=Math.sqrt(1-u*u)*(.29+.22*random());
       o.position.set(x+w*r*Math.cos(a),y+h*u*.54,z+d*r*Math.sin(a));
       o.rotation.set(random()*2,random()*6,random()*1.8);
       o.scale.set(.033+random()*.035,.007,.022+random()*.02);
       o.updateMatrix();leaves.setMatrixAt(i,o.matrix);
       leaves.setColorAt(i,new T.Color().setScalar(.65+random()*.8));
     }
     leaves.castShadow=leaves.receiveShadow=true;g.add(leaves);
   }else if(n.startsWith('Laundry_')){
     piece(g,new RoundedBoxGeometry(w,h,d,2,.014),ceramic,[x,y,z]);
     for(const [r,offset,m] of [[.205,.01,trim],[.18,.022,ink],[.14,.026,MAT.glossBlack]]){
       piece(g,new T.CylinderGeometry(r,r,.018,40),m,[x,y-.025,box.max.z+offset],[Math.PI/2,0,0]);
     }
     piece(g,new T.BoxGeometry(.21,.065,.012),ink,[x+.124,y+.333,box.max.z]);
     piece(g,new T.CylinderGeometry(.036,.036,.024,24),trim,[x-.09,y+.33,box.max.z+.01],[Math.PI/2,0,0]);
   }else if(n==='Room204_chair'){
     for(const sx of [-1,1])for(const sz of [-1,1])
       piece(g,new T.CylinderGeometry(.014,.011,.45,10),ink,[x+sx*.18,box.min.y-.225,z+sz*.18]);
     piece(g,new RoundedBoxGeometry(.05,.35,.42,3,.023),ink,[x-.197,y+.18,z]);
     piece(g,new RoundedBoxGeometry(w,h,d,3,.022),ink,[x,y,z]);
   }else if(/WC/.test(n)&&!n.endsWith('basin')){
     piece(g,api.slab(w,d,h,.158,.005),ceramic,[x,box.min.y,z]);
   }else{
     const tub=n==='Bathtub'||n==='Bath207_tub',rim=tub?.063:.027,base=tub?.14:.025;
     const r=tub?(n==='Bathtub'?.055:.34):.082;
     const sh=api.rr(0,0,w-.008,d-.008,r);
     sh.holes.push(api.rr(0,0,w-2*rim,d-2*rim,Math.max(.043,r-rim),new T.Path()));
     piece(g,api.extUp(sh,h-.008,.004),ceramic,[x,box.min.y,z]);
     piece(g,api.slab(w-.014,d-.014,base,r,.003),ceramic,[x,box.min.y,z]);
     piece(g,new T.CylinderGeometry(.026,.026,.004,20),trim,[x,box.min.y+base,z]);
   }
   return true;
 }
 const random=api.rng(9401);
 function build(parts){
   const buckets=new Map();
   for(const p of parts){
     if(!keep(p))continue;
     const key=groupOf(p);
     if(detail(p,layer(key)))continue;
     if(textile.test(p.name)){softPart(p,layer(key));continue}
     if(!buckets.has(key))buckets.set(key,[]);
     buckets.get(key).push(p);
   }
   for(const [key,list] of buckets)buildScene(list,layer(key));
   const products=buildProducts(parts,layer('furniture'));
   // Extend the neutral grass study beyond the modelled plot, leaving the original slopes and steps intact.
   piece(layer('site'),new T.PlaneGeometry(780,780),colorMat('grass',[.45,.54,.35]),
     [4,-.168,9],[-Math.PI/2,0,0],{tu:3,tv:3,cast:false});
   scene.fog=new T.Fog(0xdce6e5,34,132);
   return products;
 }
 const fill=new T.DirectionalLight(0xfff8ea,0);
 fill.position.set(6,4,2);scene.add(fill);
 const windowLight=new T.PointLight(0xfff6e8,0,5.2,2);
 windowLight.position.set(8.7,1.53,3.32);scene.add(windowLight);
 let brightness=1,altitude=20,offset=0;
 function light(level,alt){
   brightness=level;altitude=alt;
   const inside=current?.kind==='walk',overview=current?.kind==='floor';
   fill.intensity=level*(inside?.94:overview?1.5:.33);
   api.sun.visible=alt>0&&!overview;
   windowLight.intensity=inside&&camera.position.y<3?level*2.1:0;
   for(const m of lamps)m.emissiveIntensity=level*(alt>4?.55:2.8);
   for(const m of skylights)m.emissiveIntensity=level*3.1;
   exposure((inside?1.45:overview?1.25:.35)+offset);
   renderer.shadowMap.needsUpdate=true;
   invalidate();
 }
 // Each zone can be viewed without a roof from above or explored at eye height.
 const views={
   dum:['Od terasy',[-17,10,-10],[3.6,3.3,8.6],43],
   ulice:['Od příjezdu',[17,4,-12],[4.3,3.6,7],47],
   zadni:['Od zahrady',[-13,6.6,28],[3.5,3.35,10.5],46],
   terasa:['Terasa',[-4.7,1.86,7.63],[-.65,1.54,2.4],62],
   prujezd:['Průjezd',[12.2,1.77,14.2],[2,1.53,13.97],56],
   prizemi:['Přízemí shora',[-4.4,22.4,5.4],[4.15,1,9.25],43],
   jidelna:['Jídelna',[3.48,1.89,5.97],[5.62,1.54,3.8],61],
   obyvak:['Obývák',[3.74,1.79,1.02],[5.68,1.45,3.64],54],
   okno:['Čtecí kout',[5.55,1.54,2.75],[1.2,1.32,1.52],62],
   krb:['Krb a schody',[5.18,1.72,2.22],[2.2,1.35,4.92],63],
   kuchyn:['Kuchyň',[3.76,1.87,5.48],[6.88,1.18,8.54],62],
   hala:['Předsíň',[3.17,1.86,11.31],[5.32,1.44,10.66],70],
   koupelna:['Koupelna',[2.63,1.84,7.91],[1.38,1.22,9.78],71],
   schody:['Schodiště',[4.8,1.9,6.91],[1.27,1.48,6.55],61],
   umyvadla:['Umyvadla',[2.07,1.8,9.52],[2,1.39,7.61],66],
   wc:['WC',[2.77,1.84,11.38],[1.27,1.02,10.96],70],
   spiz:['Komora',[6.21,1.82,10.28],[7.51,1.38,11.27],65],
   technicka:['Technická',[2.55,1.89,17.15],[7.35,1.15,17.65],68],
   podkrovi:['Podkroví shora',[-3.4,25.8,5.6],[4.15,4,9.24],43],
   loznice:['Ložnice',[1.24,4.74,3.88],[3.27,4.12,2.02],64],
   satna:['Šatna',[5.1,4.91,.73],[6.37,4.22,3.24],65],
   sprcha:['Koupelna u ložnice',[5.23,4.86,4.63],[6.4,4.49,6.23],76],
   chodba:['Chodba',[4.16,4.94,9.42],[3.74,4.51,5.13],63],
   pokoj204:['Pokoj 2.04',[5.04,4.83,6.99],[6.57,4.19,9.97],68],
   pokoj208:['Pokoj 2.08',[6.08,4.89,14.69],[2.74,4.21,16.56],64],
   pradelna:['Prádelna',[2.55,4.83,9.48],[1.96,4.41,7.64],69],
   wc206:['WC 2.06',[3.08,4.84,10.97],[1.24,4.02,10.62],63],
   satna209:['Šatna 2.09',[6.11,4.9,13.93],[6.36,4.29,11.86],69],
   vana:['Koupelna 2.07',[2.93,4.91,13.79],[1.42,4.17,12.02],73],
 };
 const zones=[['Exteriér','dum','ulice','zadni','terasa','prujezd'],
   ['Přízemí','prizemi','jidelna','obyvak','okno','krb','kuchyn','hala','schody','koupelna','umyvadla','wc','spiz','technicka'],
   ['Podkroví','podkrovi','loznice','satna','sprcha','chodba','pokoj204','pokoj208','pradelna','vana','wc206','satna209']];
 const orbit=new OrbitControls(camera,canvas);
 // During a gesture, skip the expensive ambient occlusion pass. Redraw it once motion ends.
 let moving=false,settle;
 function preview(){
   moving=true;clearTimeout(settle);
   settle=setTimeout(()=>{moving=false;invalidate()},130);
   invalidate();
 }
 orbit.addEventListener('change',preview);
 orbit.maxPolarAngle=Math.PI*.49;orbit.minDistance=1.5;orbit.maxDistance=65;
 let current,previous=0;
 function fit(){
   if(!current)return;
   const fov=current.fov,aspect=canvas.clientWidth/canvas.clientHeight;
   camera.fov=current.kind==='walk'?Math.min(90,fov+Math.max(0,1.14-aspect)*38):Math.min(96,2*Math.atan(Math.tan(fov*Math.PI/360)*Math.max(1,1.42/aspect))*180/Math.PI);
   resize();
 }
 function view(id){
   if(!Object.hasOwn(views,id))id='dum';
   const [label,p,t,fov]=views[id],floor=id==='prizemi'||id==='podkrovi',kind=floor?'floor':zones[0].includes(id)?'orbit':'walk';
   current={id,kind,fov};
   for(const [key,g] of Object.entries(layers)){
     g.visible=!(floor&&['roof','ceiling','atticCeiling'].includes(key)||id==='prizemi'&&['upper','upperglass'].includes(key));
   }
   for(const m of hood)m.visible=!floor;
   orbit.enabled=kind!=='walk';
   camera.position.fromArray(p);
   if(orbit.enabled){
     orbit.target.fromArray(t);orbit.update();
   }else{
     const d=new T.Vector3(...t).sub(camera.position).normalize();
     cam.p.copy(camera.position);cam.yaw=Math.atan2(d.x,-d.z);cam.pitch=Math.asin(d.y);applyCam();
   }
   moving=false;clearTimeout(settle);fit();light(brightness,altitude);
   $('houseTitle').textContent=label;
   $('movement').textContent=matchMedia('(pointer:coarse)').matches
     ?(orbit.enabled?'Jedním prstem otáčíš, dvěma přibližuješ nebo posouváš.':'Jedním prstem se rozhlížíš, dvěma se pohybuješ po místnosti.')
     :orbit.enabled?'Tažení otáčí pohled, kolečko přibližuje. Pravým tlačítkem posuneš celý záběr.':'Tažením se rozhlédneš. Kolečko nebo W a S tě posunou, A a D udělají úkrok.';
   document.querySelectorAll('[data-room]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.room===id)));
   keys.clear();fingers.clear();invalidate();
 }
 const fingers=new Map();
 function move(dx,dz){
   const d=camDir();d.y=0;d.normalize();
   cam.p.addScaledVector(d,dz).addScaledVector(new T.Vector3(-d.z,0,d.x),dx);
   cam.p.x=T.MathUtils.clamp(cam.p.x,-9,17);cam.p.z=T.MathUtils.clamp(cam.p.z,-7,26);
   applyCam();preview();
 }
 canvas.addEventListener('pointerdown',e=>{
   if(orbit.enabled)return;
   e.preventDefault();fingers.set(e.pointerId,{x:e.clientX,y:e.clientY});canvas.setPointerCapture(e.pointerId);
 });
 canvas.addEventListener('pointermove',e=>{
   const drag=fingers.get(e.pointerId);
   if(orbit.enabled||!drag)return;
   if(fingers.size>1){
     move((e.clientX-drag.x)*.0025,(drag.y-e.clientY)*.003);
     drag.x=e.clientX;drag.y=e.clientY;return;
   }
   cam.yaw-=(e.clientX-drag.x)*.0042;cam.pitch=T.MathUtils.clamp(cam.pitch+(e.clientY-drag.y)*.0042,-1.45,1.45);
   drag.x=e.clientX;drag.y=e.clientY;applyCam();preview();
 });
 canvas.addEventListener('lostpointercapture',e=>fingers.delete(e.pointerId));
 canvas.addEventListener('wheel',e=>{if(!orbit.enabled){e.preventDefault();move(0,-e.deltaY*.0025)}},{passive:false});
 window.addEventListener('blur',()=>keys.clear());
 function frame(now){
   const step=Math.min(.05,(now-previous)/1000);previous=now;
   if(orbit.enabled||!keys.size)return;
   const key=(a,b)=>Number(keys.has(a)||keys.has(b));
   const x=key('d')-key('a'),z=key('w','arrowup')-key('s','arrowdown'),yaw=key('arrowright')-key('arrowleft');
   if(x||z||yaw){cam.yaw+=yaw*step*1.35;move(x*step*1.7,z*step*1.7)}
 }
 function start(id){
   const style=document.createElement('style');
   style.textContent=`
    .whole body{display:grid;grid-template-columns:minmax(0,1fr) 316px;color:#30372d;background:#f8f6f1}
    .whole .card,.whole #hs{display:none}
    .whole #c{position:relative;width:100%;height:100%;min-height:0}
    .whole #menu{padding:24px;overflow:auto;min-height:0;font:14px/1.45 system-ui}
    .whole #menu h1{font:normal 32px Georgia;margin:5px 0 16px}
    .whole #menu h2,.whole .eyebrow{font:650 11px system-ui;letter-spacing:.13em;color:#686e5c;text-transform:uppercase}
    .whole #menu h2{margin:17px 0 8px}
    .whole #menu button,.whole #hideMenu{cursor:pointer;background:#f8f6f1;color:inherit;font:500 13px system-ui;border:1px solid #d5d4cb;border-radius:7px;padding:8px 10px}
    .whole #menu button:hover,.whole #hideMenu:hover{background:#e8e7df}
    .whole #menu button[aria-pressed=true]{color:white;background:#384e40;border-color:#384e40}
    .whole #menu .row,.whole #menu label{display:flex;justify-content:space-between;margin:9px 0 3px;align-items:center;font-size:13px}
    .whole #menu input{accent-color:#405e45;margin:4px 0}
    .whole #menu small{display:block;color:#656c60;margin-top:8px;line-height:1.55}
    .whole #menu a{font-size:13px;color:#405c4b}
    .whole #menu footer{border-top:1px solid #d5d4cb;padding-top:12px;margin-top:18px}
    .whole #menu .chips{gap:5px}
    .whole #hideMenu{position:fixed;left:15px;top:15px;z-index:3;box-shadow:0 2px 10px #0001}
    .whole body.noPanel{grid-template-columns:100%;grid-template-rows:100%}
    .whole .noPanel #menu{display:none}
    @media(max-width:850px){
      .whole body{grid-template-columns:100%;grid-template-rows:55% 45%}
      .whole #menu{padding:14px 18px}.whole #menu h1{font-size:24px;margin:2px 0 10px}
      .whole #menu h2{margin-top:11px}
    }`;
   document.head.append(style);
   canvas.setAttribute('aria-label','Rodinný dům ve 3D');
   const menu=document.createElement('aside');menu.id='menu';
   menu.innerHTML=`
    <div class="eyebrow">Krásný Les &nbsp; / &nbsp; 3D studie</div><h1 id="houseTitle" aria-live="polite"></h1>
    ${zones.map(([title,...ids])=>'<h2>'+title+'</h2><div class="chips">'+ids.map(k=>'<button data-room="'+k+'">'+views[k][0]+'</button>').join('')+'</div>').join('')}
    <small id="movement"></small>
    <h2>Světlo a materiály</h2>
    <div class="chips" id="season"><button data-day="80" aria-pressed="true">Jaro</button><button data-day="172">Léto</button><button data-day="264">Podzim</button><button data-day="355">Zima</button></div>
    <label for="hour">Denní doba <output id="clock"></output></label>
    <input id="hour" type="range" min="360" max="1200" value="900" step="5">
    <label for="brightness">Jas <output id="stops">0 EV</output></label>
    <input id="brightness" type="range" min="-1.5" max="1.5" step=".1" value="0">
    <div class="chips" id="wood"><button data-wood="natural" aria-pressed="true">Dub</button><button data-wood="light">Světlý</button><button data-wood="smoked">Kouřový</button></div>
    <div class="row"><button id="hearth" aria-pressed="true">Krb</button><button id="bulbs" aria-pressed="false">Bodovky</button><button id="picture">Uložit PNG</button></div>
    <footer><nav><a href="index.html">Technický model</a> · <a href="obyvak.html">Detail obýváku</a></nav>
    <small>Studie materiálů a světla. Okolí je zjednodušené. Jas se přizpůsobuje pohledu. Světlo je ilustrativní, v pohledech shora jsou vypnuté sluneční stíny.</small></footer>`;
   document.body.append(menu);
   const toggle=document.createElement('button');toggle.id='hideMenu';toggle.textContent='Skrýt panel';document.body.append(toggle);
   toggle.onclick=()=>{const hide=document.body.classList.toggle('noPanel');toggle.textContent=hide?'Zobrazit panel':'Skrýt panel';fit()};
   addEventListener('keydown',e=>{if(e.key==='Escape'&&document.body.classList.contains('noPanel'))toggle.click()});
   menu.querySelectorAll('[data-room]').forEach(b=>b.onclick=()=>view(b.dataset.room));
   let day=80,timer;
   function clock(){
     const minutes=+$('hour').value;
     $('clock').textContent=Math.floor(minutes/60)+':'+String(minutes%60).padStart(2,'0');
     clearTimeout(timer);timer=setTimeout(()=>time(day,minutes),120);
   }
   function pick(key,fn){
     const buttons=menu.querySelectorAll('[data-'+key+']');
     buttons.forEach(b=>b.onclick=()=>{
       buttons.forEach(o=>o.setAttribute('aria-pressed',String(o===b)));
       fn(b.dataset[key]);
     });
   }
   pick('day',v=>{day=+v;clock()});pick('wood',setTone);
   $('hour').oninput=clock;$('clock').textContent='15:00';
   $('brightness').oninput=e=>{offset=+e.target.value;$('stops').textContent=offset.toLocaleString('cs-CZ')+' EV';light(brightness,altitude)};
   for(const [key,fn] of [['hearth',setFire],['bulbs',setDown]]){
     const b=$(key);b.onclick=()=>{const on=b.getAttribute('aria-pressed')!=='true';b.setAttribute('aria-pressed',String(on));fn(on)};
   }
   setDown(false);
   $('picture').onclick=()=>{
     save();canvas.toBlob(blob=>{
       if(!blob)return;
       const link=document.createElement('a');link.download='dum-'+current.id+'.png';link.href=URL.createObjectURL(blob);
       link.click();setTimeout(()=>URL.revokeObjectURL(link.href),4000);
     });
   };
   addEventListener('resize',fit);
   view(id);
 }
 // Mirror the technical viewer without replacing its controls or picking geometry.
 function showIndex(v){
   const floor=!v.roof;
   current={kind:floor?'floor':v.inside?'walk':'orbit'};
   for(const [key,g] of Object.entries(layers)){
     if(key==='roof')g.visible=v.roof;
     else if(key==='site')g.visible=v.site;
     else if(key==='fence')g.visible=v.fence;
     else if(key==='glass')g.visible=v.glass;
     else if(key==='upperglass')g.visible=v.upper&&v.glass;
     else if(key==='upper')g.visible=v.upper;
     else if(key==='ceiling'||key==='atticCeiling')g.visible=!floor;
   }
   for(const m of hood)m.visible=!floor;
   light(brightness,altitude);
 }
 return {keep,finish,build,light,hood,start,frame,showIndex,get moving(){return moving}};
};
