// Electrical installation shared by the 3D model (index.html, toggle "Elektro") and the page elektro.html.
// Coordinates are the 3D model's pre-mirror space: x across the house (0.3 = inner face of the kitchen/driveway-side wall, 8.0 = inner face
// of the HS/terrace-side wall), z along it (0.3 = inner face of the front gable), y up with the ground floor finished floor at +0.24, the attic
// floor at +3.30 and the flat attic ceiling at +5.90. schema.js uses the same plan [z, x] with heights from ±0, so the page subtracts 0.24.
// All positions are as built (slab measured at 8.3 × 11.9 m): the interior layout as designed, 0.15 m further from the driveway-side wall,
// things on the terrace-side wall and outside it 0.3 m, everything from z 9.7 on 0.1 m closer to the front gable. The 3D model takes them as they are.
//
// Concept (9. 12. 2026, Luboš: one board, everything in the plant room): the feeder from the meter pillar already ends in the plant room
// 1.02, so the only board HR is there with the SLP rack next to it, cables on the walls and under the ceiling in trays, nothing chased, so
// any later change happens in one place. The house is reached two ways: the ground floor through the sleeves E3 (7× Ø 63) cast across the
// lower ring beam of both passage walls (house wall over the middle of the pantry window O4, plant-room wall straight opposite), in the
// passage soffit insulation and above the pantry's dropped ceiling into the hall, where the old RD place behind the seat niche is now an
// open cable shaft (down to the floor, up through E2); the attic straight up through E1 (2× Ø 110) in the cast installation field IP of the plant-room ceiling.
// Every room gets its own cables (a star per room): lighting in two separate systems, mains lights (230 V, relays and dimmers on DIN rails
// in HR) and night / orientation lights (24 V from two power supplies with a battery backup), sockets in radial circuits per room group,
// own circuits for appliances, one cable per blind motor. (Until 9. 12. 2026 there were two boards: HR here and RD in the hall.)
// Routes: "up" for lights, blinds and what sits on the ceiling (attic: above the flat ceiling, ground floor: in the dropped ceilings 2.40 of
// the hall, pantry, bathroom and WC straight from the cable shaft, elsewhere in the attic floor build-up and down through a panel core),
// "down" for sockets, appliances and night lights (in the floor insulation in conduits, then up the wall). Since 9. 12. 2026 the ceiling
// sensors, the push-buttons on the walls of the dropped-ceiling rooms and the fridge outlet above the cabinet come from above too.
(function(){
'use strict';
const Y0=.24,Y1=2.9,PY=2.64,U0=3.3,Uc=5.9;
// Route heights: gF ground-floor floor build-up, gC attic floor build-up (feeds the ground-floor ceiling), aF attic floor, aC above the flat
// attic ceiling, tC under the plant-room ceiling, oP in the passage soffit. Outdoor ground routes are plan polylines on the terrain.
// E3 the sleeves across the lower ring beam (+2 675…2 900, centre +2.79 between its top and bottom bars), hub the hall end of the link,
// gP the cable tray in the void of the dropped ceilings 2.40 (+2.64 to the panels at +2.925).
const H={Y0,Y1,PY,U0,Uc,gF:Y0+.015,gC:3.19,gP:2.8,aF:U0+.015,aC:Uc+.07,tC:2.78,oP:2.88,E3:2.79,hub:2.79};
// Rooms with the dropped ceiling 2.40 [x0,x1,z0,z1]: hall 1.03, pantry 1.08, bathroom 1.05, WC 1.04 (schema.js ROOMS).
const PODHLED=[[2.74,5.17,9.82,11.6],[.3,2.59,10.02,11.6],[5.32,8.0,7.54,10.33],[5.32,8.0,10.48,11.6]];
const inPodhled=(x,z)=>PODHLED.some(([a,b,c,e])=>x>=a-.02&&x<=b+.02&&z>=c-.02&&z<=e+.02);

const CAT={
 feed:{c:'#1f2427',t:'Svazek z HR do domu (E3 věncem přes průjezd, E1)'},
 done:{c:'#8b948f',t:'Hotovo: přívod z pilíře, HDO, brána'},
 light:{c:'#f0b400',t:'Hlavní světlo 230 V'},
 night:{c:'#7a4fd6',t:'Noční a orientační světlo 24 V'},
 sock:{c:'#e03131',t:'Zásuvky'},
 appl:{c:'#c2188b',t:'Spotřebiče (vlastní okruh)'},
 blind:{c:'#2f9e44',t:'Žaluzie a střešní okna'},
 tech:{c:'#7a4b2a',t:'Technika (TČ, VZT, regulace)'},
 out:{c:'#0c9bb0',t:'Venku (světla, zásuvky, ČOV)'},
 ctl:{c:'#4c8fd6',t:'Tlačítka a čidla (Cat6 do HR/SLP)'},
 trunk:{c:'#5b6460',t:'Svazek kabelů / chráničky'}};

// Boards. box: [x0,x1,y0,y1,z0,z1].
const BOARDS=[
 {id:'HR',fl:'t',t:'Rozvaděč HR',where:'technická místnost 1.02, stěna k průjezdu',box:[2.35,3.15,1.05,2.15,16.4,16.565],
  note:'Jediný rozvaděč domu: velká nástěnná skříň Hager FW, tři pole × 7 řad (FWB73N, asi 800 × 1 100 × 165 mm, 180 modulů na přístroje a 72 na svorky), s větráním. Hlavní vypínač, svodiče přepětí T1+T2, relé HDO, chrániče a jističe všech okruhů, relé a stmívače hlavních světel, ovladače žaluzií, dva zdroje 24 V se záložní baterií, moduly ESPHome pro tlačítka a čidla. Kabely vedou po zdi a pod stropem v žlabech, nic se nesekají, takže každá pozdější změna je na jednom místě.'},
 {id:'SLP',fl:'t',t:'Slaboproud SLP',where:'technická místnost 1.02, nástěnný rack vedle HR',box:[3.45,4.05,1.465,2.1,16.4,16.85],
  note:'Menší nástěnný rack 19″ 12U, 600 × 450 mm, výška 635 mm, se skleněnými dvířky: patch panel, switch s PoE, router, na polici mini-PC s Home Assistantem a Zigbee, dole UPS 2U. Sem vede Cat6 z tlačítek, čidel, tabletů na stěně, regulátorů R1 a R2, TČ, rekuperace a tabla u branky.'}];

// Circuits: board, category, breaker, cable, description. Lighting is two systems: L (mains) and N (24 V night lights).
const CIRCUITS=[
 // ---- house, mains lights (relays and dimmers in HR, push-buttons on Cat6)
 {id:'L1',b:'HR',cat:'light',brk:'B10',cab:'CYKY-J 5×1,5 do místnosti (3 spínané vývody)',t:'Světla přízemí · obývák, jídelna, kuchyň',
  n:'Bodovky v pásu u TV a u HS, římsy (zdroj 24 V v podhledu), LED2 Bella Slim 78 nad sedačkou, lamelová stěna, Sofian nad stolem, vitrína, bodovky a LED nad linkou, koule a římsa nad ostrůvkem.'},
 {id:'L2',b:'HR',cat:'light',brk:'B10',cab:'CYKY-J 5×1,5',t:'Světla přízemí · předsíň, chodba, schodiště, koupelna, WC, komora',n:'Bodovky v podhledech 2,40 m, nika v předsíni, nástěnné nad schody, zrcadlo a nika nad vanou.'},
 {id:'L3',b:'HR',cat:'light',brk:'B10',cab:'CYKY-J 5×1,5',t:'Světla podkroví · ložnice, šatna, koupelna u ložnice, pokoje 2.04 a 2.08, šatna 2.09',n:'Strop, nástěnná u postele, LED nad lamelami, zrcadlo.'},
 {id:'L4',b:'HR',cat:'light',brk:'B10',cab:'CYKY-J 3×1,5',t:'Světla podkroví · chodba, podesta, prádelna, WC, koupelna 2.07',n:'Bodovky v chodbě, zrcadlo v koupelně.'},
 // ---- house, night lights 24 V (SELV)
 {id:'N1',b:'HR',cat:'night',brk:'B6',cab:'2×1,5 (24 V), dvoubarevný pásek 3×1,5',t:'Noční světlo přízemí · zdroj 24 V + stmívač ESPHome',
  n:'Světla ve stěně 30 cm nad podlahou v chodbě a předsíni, LED pod schody, soklem linky a ostrůvku, stolkem TV, skříňkou za sedačkou, komodou, pod umyvadlem a WC.'},
 {id:'N2',b:'HR',cat:'night',brk:'B6',cab:'2×1,5 (24 V)',t:'Noční světlo podkroví · zdroj 24 V + stmívač ESPHome',
  n:'Světla ve stěnách chodby a ložnice, LED pod postelí, pod umyvadly a WC, příprava pod postelemi v pokojích.'},
 // ---- house, sockets
 {id:'Z1',b:'HR',cat:'sock',brk:'B16 s chráničem',cab:'CYKY-J 3×2,5',t:'Zásuvky · obývák a jídelna'},
 {id:'Z2',b:'HR',cat:'sock',brk:'B16 s chráničem',cab:'CYKY-J 3×2,5',t:'Zásuvky · kuchyňská linka'},
 {id:'Z3',b:'HR',cat:'sock',brk:'B16 s chráničem',cab:'CYKY-J 3×2,5',t:'Zásuvky · ostrůvek a digestoř'},
 {id:'Z4',b:'HR',cat:'sock',brk:'B16 s chráničem',cab:'CYKY-J 3×2,5',t:'Zásuvky · předsíň, chodba, komora, koupelna 1.05'},
 {id:'Z5',b:'HR',cat:'sock',brk:'B16 s chráničem',cab:'CYKY-J 3×2,5',t:'Zásuvky · ložnice a koupelna u ložnice'},
 {id:'Z6',b:'HR',cat:'sock',brk:'B16 s chráničem',cab:'CYKY-J 3×2,5',t:'Zásuvky · pokoje 2.04, 2.08 a šatna 2.09'},
 {id:'Z7',b:'HR',cat:'sock',brk:'B16 s chráničem',cab:'CYKY-J 3×2,5',t:'Zásuvky · chodba podkroví, prádelna, koupelna 2.07'},
 // ---- house, appliances
 {id:'S1',b:'HR',cat:'appl',brk:'B16/3 s chráničem',cab:'CYKY-J 5×2,5',t:'Varná deska 400 V (ostrůvek)'},
 {id:'S2',b:'HR',cat:'appl',brk:'B16 s chráničem',cab:'CYKY-J 3×2,5',t:'Trouba (ostrůvek)'},
 {id:'S3',b:'HR',cat:'appl',brk:'B16 s chráničem',cab:'CYKY-J 3×2,5',t:'Myčka'},
 {id:'S4',b:'HR',cat:'appl',brk:'B16, vlastní chránič (RCBO)',cab:'CYKY-J 3×2,5',t:'Lednice a mrazák v komoře',n:'Vlastní chránič, aby je nevypnula porucha jinde.'},
 {id:'S5',b:'HR',cat:'appl',brk:'B16 s chráničem',cab:'CYKY-J 3×2,5',t:'Pračka (prádelna 2.05)'},
 {id:'S6',b:'HR',cat:'appl',brk:'B16 s chráničem',cab:'CYKY-J 3×2,5',t:'Sušička (prádelna 2.05)'},
 {id:'S7',b:'HR',cat:'appl',brk:'B10 s chráničem',cab:'CYKY-J 3×1,5',t:'Elektrické žebříky v koupelnách (3×, přes relé)'},
 // ---- house, blinds
 {id:'Ž1',b:'HR',cat:'blind',brk:'B10',cab:'CYKY-J 4×1,5 ke každému motoru',t:'Žaluzie přízemí · HS a fix'},
 {id:'Ž2',b:'HR',cat:'blind',brk:'B10',cab:'CYKY-J 4×1,5',t:'Žaluzie podkroví · balkonové dveře ložnice, okna pokoje 2.08, rezerva ke střešním oknům'},
 // ---- house, technology
 {id:'T1',b:'HR',cat:'tech',brk:'B10',cab:'CYKY-J 3×1,5',t:'Regulátory R1 a R2, kazetový fancoil'},
 {id:'T2',b:'HR',cat:'tech',brk:'B10, vlastní chránič (RCBO)',cab:'CYKY-J 3×2,5',t:'SLP (router, switch, Home Assistant, UPS)'},
 // ---- plant room and outdoors
 {id:'H2',b:'HR',cat:'tech',brk:'B16/3',cab:'CYKY-J 5×2,5',t:'Tepelné čerpadlo · venkovní jednotka'},
 {id:'H3',b:'HR',cat:'tech',brk:'B16/3, blokuje HDO',cab:'CYKY-J 5×2,5',t:'Záložní ohřev 9 kW'},
 {id:'H4',b:'HR',cat:'tech',brk:'B10',cab:'CYKY-J 3×1,5',t:'Rekuperační jednotka'},
 {id:'H5',b:'HR',cat:'tech',brk:'B10 s chráničem',cab:'CYKY-J 3×1,5 / 3×2,5',t:'Technická místnost · světla, zásuvky, ESP32, cirkulační čerpadlo'},
 {id:'H6',b:'HR',cat:'tech',brk:'C16 s chráničem',cab:'CYKY-J 3×2,5',t:'Čerpadlo studny · ovládací skříňka a presostat'},
 {id:'V1',b:'HR',cat:'out',brk:'B10 s chráničem',cab:'CYKY-J 3×1,5',t:'Venkovní světla · průjezd'},
 {id:'V2',b:'HR',cat:'out',brk:'B10 s chráničem',cab:'CYKY-J 3×1,5 v zemi',t:'Venkovní světla · příjezdovka, terasa, schody do zahrady'},
 {id:'V3',b:'HR',cat:'out',brk:'B16 s chráničem',cab:'CYKY-J 3×2,5',t:'Venkovní zásuvky · roh u technické a terasa'},
 {id:'V4',b:'HR',cat:'done',brk:'B16 s chráničem',cab:'CYKY-J 5×2,5',t:'Pohon brány (natažené)'},
 {id:'V5',b:'HR',cat:'out',brk:'B16 s chráničem',cab:'CYKY-J 5×2,5',t:'ČOV (rozvaděč ČOV na štítu)'},
 {id:'V6',b:'HR',cat:'out',brk:'B16 s chráničem',cab:'CYKY-J 5×2,5',t:'Čerpadlo retenční nádrže'},
 {id:'V7',b:'HR',cat:'out',brk:'(zatím bez jističe)',cab:'CYKY-J 5×6',t:'Wallbox v průjezdu · jen kabel na později'}];

// Trunks (bundles of cables in conduits). 3D polylines; ground:true are plan polylines on the terrain (outdoor trenches).
const T=(y,p)=>p.map(([x,z])=>[x,y,z]);
const TRUNKS=[
 // risers and connectors: the cable shaft behind the seat niche (old RD place) down to the floor and E2 up from the hall
 {id:'E2',fl:'g',pts:[[2.95,H.hub,11.3],[2.95,H.aC,11.3]],t:'stoupačka E2: z kabelové šachty za sedací nikou do podlahy podkroví ke stropním světlům přízemí (2 chráničky v instalačním pásu Z2, roh skříně pokoje 2.04, druhá rezerva)'},
 {id:'gF0',fl:'g',pts:[[2.81,H.hub,11.2],[2.81,H.gF,11.2]],t:'kabelová šachta za zadní stěnou sedací niky (servisní dvířka), dolů do podlahy'},
 // E1: from the plant-room tray straight up into the wardrobe of room 2.08, to the attic floor and above the flat ceiling
 {id:'E1',fl:'a',pts:[[4.68,H.tC,16.58],[4.68,H.tC,18.0],[4.68,H.aF,18.0],[4.68,H.aC,18.0],[4.9,H.aC,17.95]],t:'stoupačka E1: 2× Ø 110 v instalačním poli IP u štítu, ve vestavěné skříni pokoje 2.08'},
 // ground floor: floor build-up from the cable shaft, attic floor build-up for the ceiling
 {id:'gF',fl:'g',mode:'f',pts:T(H.gF,[[2.81,11.2],[4.0,11.2],[4.0,1.2]])},
 {id:'gF',fl:'g',mode:'f',pts:T(H.gF,[[4.0,9.35],[5.75,9.35]])},
 {id:'gF',fl:'g',mode:'f',pts:T(H.gF,[[4.0,7.05],[1.0,7.05]])},
 {id:'gF',fl:'g',mode:'f',pts:T(H.gF,[[2.81,11.2],[1.45,11.2]])},
 {id:'gC',fl:'g',mode:'c',pts:T(H.gC,[[2.95,11.3],[3.65,11.3],[3.65,.8]])},
 {id:'gC',fl:'g',mode:'c',pts:T(H.gC,[[3.65,9.9],[6.55,9.9]])},
 // dropped ceilings 2.40: from the cable shaft over the pantry (to the kitchen partition) and over the hall, WC and bathroom
 {id:'gP',fl:'g',mode:'p',pts:T(H.gP,[[2.81,11.2],[.6,11.2],[.6,10.15]])},
 {id:'gP',fl:'g',mode:'p',pts:T(H.gP,[[2.81,11.2],[5.6,11.2],[5.6,7.8]])},
 // attic: floor and above the flat ceiling (warm space under the ridge)
 {id:'aF',fl:'a',mode:'f',pts:T(H.aF,[[2.95,11.3],[4.2,11.3]])},
 {id:'aF',fl:'a',mode:'f',pts:T(H.aF,[[4.2,3.8],[4.2,14.7]])},
 {id:'aF',fl:'a',mode:'f',pts:T(H.aF,[[4.68,18.0],[4.2,18.0],[4.2,14.7]])},
 {id:'aC',fl:'a',mode:'c',pts:T(H.aC,[[2.95,11.3],[4.9,11.3]])},
 {id:'aC',fl:'a',mode:'c',pts:T(H.aC,[[4.9,.9],[4.9,17.95]])},
 // plant room: trays under the ceiling, from the top of HR
 {id:'tC0',fl:'t',pts:[[2.75,2.15,16.5],[2.75,H.tC,16.58]]},
 {id:'tC',fl:'t',mode:'c',pts:T(H.tC,[[.6,16.58],[7.7,16.58]])},
 {id:'tC',fl:'t',mode:'c',pts:T(H.tC,[[3.05,16.58],[3.05,18.05]])},
 // outdoor: passage soffit and trenches
 {id:'oP0',fl:'o',pts:[[3.05,H.tC,16.58],[3.05,H.oP,16.3],[3.05,H.oP,15.85],[2.15,H.oP,15.85]]},
 {id:'oP',fl:'o',mode:'c',pts:T(H.oP,[[2.15,15.85],[2.15,13.35]])},
 {id:'oP',fl:'o',mode:'c',pts:T(H.oP,[[1.15,15.35],[7.15,15.35]])},
 {id:'oP',fl:'o',mode:'c',pts:T(H.oP,[[1.15,13.35],[7.15,13.35]])},
 {id:'oG0',fl:'o',pts:[[3.05,.95,16.5],[3.05,.05,16.5],[3.05,.05,15.8]]},
 {id:'oG',fl:'o',mode:'g',ground:true,pts:[[3.05,15.8],[-.45,15.8],[-.45,11.95]]},
 {id:'oG',fl:'o',mode:'g',ground:true,pts:[[3.05,15.8],[8.75,15.8],[8.75,6.95],[11.5,6.95]]},
 {id:'oG',fl:'o',mode:'g',ground:true,pts:[[-.45,15.8],[-5.45,15.8],[-5.45,-5.8]]}];

// Done: feeder from the meter pillar with the HDO pair, the gate cable in the same trench. The pillar stands right in the north corner of
// the plot by the street (he said so on 8. 12. 2026); the trench route is assumed: inside along the street to the driveway, then along it.
const DONE=[
 {t:'Přívod z elektroměrového pilíře CYKY-J 4×10 a HDO 3×1,5 (hotovo, pilíř v severním rohu, trasa výkopu odhadem)',ground:[[-18.5,-5.6],[-5.85,-5.6],[-5.85,16.65],[-.2,16.65]],pts:[[-.2,.05,16.65],[.4,.05,16.65],[.4,.05,16.5],[2.7,.05,16.5],[2.7,1.04,16.5]]},
 {t:'Kabel k bráně CYKY-J 5×2,5 (hotovo)',ground:[[-5.7,16.65],[-5.7,-6.9],[-5.5,-6.9]]}];

// Junctions (boxes where a room cable branches): id, floor, feed mode, point.
const JUNCTIONS=[
 {id:'Jband',fl:'g',mode:'c',p:[3.65,2.8,1.3],t:'krabice v pásu podhledu u TV'},
 {id:'Jisl',fl:'g',mode:'c',p:[2.525,2.8,7.7],t:'krabice v podhledu nad ostrůvkem'},
 {id:'Jhall',fl:'g',mode:'p',p:[4.45,2.78,10.75],t:'krabice v podhledu předsíně'},
 {id:'Jbath',fl:'g',mode:'p',p:[6.25,2.78,9.15],t:'krabice v podhledu koupelny'},
 {id:'Jbed',fl:'a',mode:'c',p:[4.75,H.aC,2.4],t:'krabice nad stropem ložnice'}];

// Devices: id, circuit, kind, position, options {n:[nx,nz] facing, t label, j junction, via [[x,z]] waypoints, drop [x,z] where the cable
// turns vertical, pts for strips, r explicit 3D route, far + g for remote equipment reached by a ground route, mode 'f'|'c'|'g' override}.
// Kinds: ceil, spot, pend, wall, strip, step, sock, sock2, btn, tab, pir, appl, motor, rez, tech, up, boll, gate, re, cov, ret, ev.
const DEVICES=[];
const D=(c,k,p,o={})=>DEVICES.push(Object.assign({c,k,p},o));
// Slats round the hanging chair in front of the fix (they move with the fix and the terrace-side wall). Optional and off in the 3D model since
// 24. 12. 2026, so their two LED strips are kept in PODLED, outside DEVICES: only the model draws them, with the slats on.
const arc=(y,s=1,n=7)=>Array.from({length:n},(_,i)=>{const t=1.8*i/(n-1);return [6.78-1.15*s*Math.cos(t),y,.3+1.35*s*Math.sin(t)];});
const PODLED=[{c:'L1',k:'strip',p:null,pts:arc(2.62,.97),j:'Jband',t:'LED v podhledu kopíruje oblouk lamel'},{c:'N1',k:'strip',p:null,pts:arc(.27,.95),t:'LED v liště v podlaze, nasvítí kulaté lamely zespodu'}];

// ---------------- ground floor
// L1 living, dining, kitchen
for(const x of [1.05,2.05,3.05,4.05,5.05])D('L1','spot',[x,PY,.975],{j:'Jband',t:'Bodovka v pásu u TV stěny (5×, stmívané)'});
for(const z of [1.975,2.975,3.975])D('L1','spot',[6.2,PY,z],{j:'Jband',t:'Bodovka v pásu u HS (3×)'});
D('L1','strip',null,{pts:[[.35,2.62,1.7],[5.72,2.62,1.7],[5.72,2.62,4.15]],j:'Jband',t:'Osvětlená římsa obýváku, LED 24 V, zdroj a stmívač v podhledu'});
D('L1','strip',null,{pts:[[1.23,.32,.33],[1.23,2.6,.33]],j:'Jband',t:'LED profil na boku lamelové stěny'});
D('L1','strip',null,{pts:[[3.87,.32,.33],[3.87,2.6,.33]],j:'Jband',t:'LED profil na boku lamelové stěny'});
D('L1','ceil',[2.55,Y1,2.75],{t:'LED2 Bella Slim 78 nad sedačkou (návrh, stmívání TRIAC)'});
D('L1','pend',[3.025,Y1,5.25],{t:'Závěsné Sofian nad stolem'});
D('L1','strip',null,{pts:[[.87,2.88,3.92],[4.05,2.88,3.92]],t:'LED v liště lamel nad skříňkou za sedačkou (časovač pro rostliny)'});
D('L1','strip',null,{pts:[[.62,1.95,4.85],[.62,1.95,5.75]],t:'LED ve vitríně v obkladu pilíře'});
for(const z of [6.85,8.65])D('L1','spot',[1.3,Y1,z],{t:'Přisazená bodovka nad linkou (vývrt do dutiny panelu)'});
D('L1','strip',null,{pts:[[.45,1.75,6.25],[.45,1.75,9.15]],t:'LED pod horními skříňkami'});
for(const z of [6.95,8.45])D('L1','pend',[2.525,PY,z],{j:'Jisl',t:'Jantarová koule nad ostrůvkem (v noci ztlumená)'});
D('L1','strip',null,{pts:[[2.0,2.62,6.65],[2.0,2.62,8.75]],j:'Jisl',t:'Římsa kolem podhledu nad ostrůvkem'});
// L2 hall, corridor, stair, bathroom, WC, pantry
for(const z of [10.25,11.25])D('L2','spot',[4.45,PY,z],{j:'Jhall',t:'Bodovka v podhledu předsíně'});
D('L2','strip',null,{pts:[[2.93,2.15,10.9],[2.93,2.15,11.52]],j:'Jhall',t:'LED ve stropě sedací niky'});
for(const z of [7.0,8.9])D('L2','spot',[4.1,Y1,z],{t:'Přisazená bodovka v chodbě'});
D('L2','wall',[7.98,2.55,6.3],{n:[-1,0],t:'Nástěnné svítidlo nad schodištěm'});
for(const z of [8.5,9.7])D('L2','spot',[6.25,PY,z],{j:'Jbath',t:'Bodovka v podhledu koupelny (IP44)'});
D('L2','wall',[6.25,1.6,7.575],{n:[0,1],j:'Jbath',t:'Podsvícené zrcadlo'});
D('L2','strip',null,{pts:[[5.87,1.65,10.32],[6.63,1.65,10.32]],j:'Jbath',t:'LED v nice nad vanou (24 V SELV, IP65, zdroj v podhledu mimo zóny)'});   // niche 0.8 m in P5, top +1.42 above the floor
D('L2','spot',[6.45,PY,11.05],{t:'Bodovka v podhledu WC'});
D('L2','ceil',[1.75,PY,10.85],{t:'Světlo v komoře (spíná kontakt dveří)'});
// N1 night lights, fed through the floor
for(const z of [7.9,9.4,10.3])D('N1','step',[5.16,Y0+.3,z],{n:[-1,0],t:'Orientační světlo ve stěně, 30 cm nad podlahou'});
D('N1','strip',null,{pts:[[.92,.27,6.25],[.92,.27,9.15]],t:'Dvoubarevný pásek v soklu linky (večer bílá, v noci jantar)'});
for(const x of [2.03,2.87])D('N1','strip',null,{pts:[[x,.27,6.75],[x,.27,8.65]],t:'Pásek v soklu ostrůvku'});
D('N1','strip',null,{pts:[[5.45,.45,7.05],[7.48,1.3,7.05],[7.6,1.95,5.6],[7.2,2.6,4.7],[6.25,3.2,4.85]],t:'LED pod hranou každého schodu'});
D('N1','strip',null,{pts:[[1.65,.36,.55],[3.45,.36,.55]],t:'LED pod televizním stolkem'});
D('N1','strip',null,{pts:[[.35,.27,3.91],[4.0,.27,3.91]],t:'LED pod skříňkou za sedačkou'});
D('N1','strip',null,{pts:[[.95,.3,4.8],[.95,.3,5.8]],t:'LED pod plovoucí komodou'});
D('N1','strip',null,{pts:[[5.5,.63,8.02],[7.0,.63,8.02]],t:'LED pod umyvadlovou skříňkou'});
D('N1','strip',null,{pts:[[7.68,.5,10.88],[7.68,.5,11.2]],t:'LED pod závěsným WC'});
// controls on the ground floor (Cat6 to HR / SLP, no route drawn)
// keys: buttons per gang of the frame (85 mm, 71 mm pitch), drawn in the 3D model; does: what the keys switch, for its labels; blind: a panel
// for blinds only, in each gang left = up, right = down (short press tilts the slats, long press runs the whole way).
// p is 1 cm in front of the wall face. Next to the entrance door there is only the oak seat niche and the sidelight, so the entrance panel
// sits on the hall side of the WC partition beside the WC button (17. 12. 2026); the living-room panels on the pier between the HS and the
// stair, where the HS socket is (the old place in front of the firewood niche had no wall).
// 26. 12. 2026: every switch hangs on the handle side of its door, 10 cm from the architrave (4,5 cm where the wall is narrower), and two
// frames next to each other are 8 cm apart. The blinds of the HS and of the fix have their own panel nearest to the HS.
D('ctl','btn',[5.16,1.44,10.435],{n:[-1,0],mode:'p',keys:[2,2],does:'předsíň · chodba · Odchod (vše vypnout, žaluzie) · Noc',t:'Panel u vchodu: předsíň, chodba, Odchod (vše vypnout, žaluzie), Noc'});
D('ctl','btn',[3.2,1.44,9.66],{n:[0,-1],mode:'p',keys:[2,1],does:'chodba · kuchyň · jídelna',t:'Panel u dveří z předsíně: chodba, kuchyň, jídelna'});
D('ctl','btn',[7.99,1.44,3.5],{n:[-1,0],keys:[2,2],blind:true,does:'HS nahoru a dolů · fix nahoru a dolů',t:'Žaluzie u HS: HS nahoru a dolů, fix nahoru a dolů'});
D('ctl','btn',[7.99,1.44,3.737],{n:[-1,0],keys:[2,2],does:'bodovky · římsa · lustr · terasa (dvojklik scény)',t:'Světla v obýváku u HS: bodovky, římsa, lustr, terasa, dvojklikem scény'});
D('ctl','btn',[5.16,1.44,7.53],{n:[-1,0],mode:'p',keys:[2],does:'schodiště · chodba v podkroví',t:'U schodů: schodiště, chodba v podkroví'});
D('ctl','btn',[5.16,1.44,8.09],{n:[-1,0],mode:'p',keys:[2],does:'koupelna: bodovky · zrcadlo a nika nad vanou',t:'Koupelna 1.05 (u dveří zvenku)'});
D('ctl','btn',[5.16,1.44,10.637],{n:[-1,0],mode:'p',keys:[1],does:'WC: bodovka',t:'WC 1.04 (u dveří zvenku)'});
// Wall tablets with Home Assistant (26. 12. 2026, Luboš: one place to control the house from, in the living room for sure). Each hangs over the
// switches that are already there, its middle 1.5 m above the floor, on one Cat6 from the PoE switch in SLP to a deep 68 mm box behind it.
// The switches keep working without it. He confirmed both places the same day and wants no more.
D('ctl','tab',[7.99,Y0+1.5,3.62],{n:[-1,0],does:'Home Assistant: celý dům',t:'Tablet v obýváku nad vypínači u HS: Home Assistant, celý dům na jednom místě'});
D('ctl','tab',[5.16,Y0+1.5,10.52],{n:[-1,0],mode:'p',does:'Home Assistant: odchod, okna, branka',t:'Tablet v předsíni nad panelem u vchodu: Home Assistant, co zůstalo otevřené a zapnuté, obraz od branky'});
D('ctl','pir',[4.25,PY,10.65],{mode:'p',t:'Čidlo pohybu · předsíň'});
D('ctl','pir',[4.55,Y1,7.6],{mode:'c',t:'Čidlo pohybu · chodba a schody'});
D('ctl','pir',[1.55,Y1,7.75],{mode:'c',t:'Čidlo pohybu · kuchyň'});
D('ctl','pir',[6.85,PY,9.15],{mode:'p',t:'Čidlo pohybu · koupelna'});
D('ctl','pir',[7.05,PY,11.05],{mode:'p',t:'Čidlo přítomnosti · WC'});
D('ctl','pir',[8.55,2.72,3.65],{mode:'c',j:'Jband',via:[[7.9,1.3],[7.9,3.65]],drop:[8.25,3.65],t:'Čidlo větru pro žaluzie (fasáda u konce HS, Cat6 s kabelem motoru HS chráničkou Ø 25 v patce)'});
// Z sockets and S appliances, through the floor. plain: hidden in furniture or in a utility room, so an ordinary white one is enough;
// tone 'dark': by the kitchen counter, matt black frame (one hangs on oak, one on black); ip: IP44 with a lid (bathrooms). The rest is Busch-art linear, oak and matt black.
D('Z1','sock2',[2.2,1.42,.33],{n:[0,1],plain:true,t:'Za televizí (2× + data), plochá zástrčka, za TV je asi 5 cm'});
D('Z1','sock2',[1.95,.62,.33],{n:[0,1],plain:true,t:'V televizním stolku'});
D('Z1','sock2',[4.06,.42,3.79],{n:[1,0],does:'bok skříňky vedle sedačky (+ USB)',t:'Bok skříňky vedle sedačky (+ USB), kabel z podlahy vede uvnitř skříňky'});
D('Z1','sock',[.31,Y0+.3,2.0],{n:[1,0],t:'Pod oknem obýváku'});
D('Z1','sock',[5.62,Y0+.3,.31],{n:[0,1],t:'U houpacího křesla (lampa na čtení)'});
D('Z1','sock',[7.99,Y0+.3,3.737],{n:[-1,0],t:'U HS'});
D('Z1','sock2',[.475,Y0+.3,4.305],{n:[0,-1],t:'Bok pilíře vedle komody'});
D('Z2','sock2',[.475,1.29,6.295],{n:[0,1],tone:'dark',t:'Linka u pilíře'});
D('Z2','sock2',[.62,1.29,9.19],{n:[0,-1],tone:'dark',does:'linka u lednice',t:'Linka u lednice (v boku vysoké skříně, krabice do dutiny)'});
D('Z3','sock2',[2.77,1.15,8.45],{up:true,t:'Výsuvná zásuvka v desce ostrůvku'});
D('Z3','appl',[2.525,PY,7.7],{j:'Jisl',mode:'c',t:'Digestoř v podhledu nad ostrůvkem'});
D('Z4','sock',[5.16,Y0+.3,9.95],{n:[-1,0],t:'Předsíň'});
D('Z4','sock',[5.16,Y0+.3,7.53],{n:[-1,0],t:'Chodba (vysavač)'});
D('Z4','sock',[2.58,Y0+.3,10.25],{n:[-1,0],plain:true,t:'Komora (robotický vysavač, nabíječky)'});
D('Z4','sock2',[7.348,1.44,7.55],{n:[0,1],ip:true,t:'U umyvadla v koupelně (IP44, mimo zóny)'});
D('S1','appl',[2.45,.75,7.7],{t:'Varná deska 400 V v ostrůvku'});
D('S2','appl',[2.55,.3,8.2],{t:'Trouba pod varnou deskou'});
D('S3','appl',[.33,.45,7.75],{n:[1,0],t:'Myčka (vývod ve skříňce dřezu)'});
D('S4','appl',[.33,2.45,9.5],{n:[1,0],mode:'p',t:'Lednice (vývod nad vestavnou lednicí, z podhledu komory přes příčku)'});
D('S4','appl',[2.35,Y0+.3,11.59],{n:[0,-1],t:'Mrazák v komoře'});
D('S7','appl',[5.34,1.0,9.38],{n:[1,0],t:'Elektrický žebřík v koupelně (přes relé)'});
// Ž1 ground-floor blinds: motor in the head box outside, cable down the wall
D('Ž1','motor',[8.6,2.72,1.82],{j:'Jband',via:[[7.9,1.3],[7.9,1.82]],drop:[8.25,1.82],t:'Žaluzie HS, motor v nadpraží'});
D('Ž1','motor',[6.78,2.72,-.33],{j:'Jband',via:[[6.78,1.3]],drop:[6.78,.05],t:'Žaluzie fixu'});
// T1 next to the cable shaft behind the seat niche
D('T1','tech',[2.76,1.3,10.35],{n:[1,0],r:[[2.81,1.3,10.88],[2.81,1.3,10.5],[2.76,1.3,10.35]],t:'Zónový regulátor R1 nad rozdělovačem'});

// ---------------- attic (D1.3 layout)
D('L3','ceil',[5.35,Uc,2.25],{fl:'a',j:'Jbed',t:'Stropní svítidlo ložnice'});
for(const z of [1.25,3.24])D('L3','wall',[4.29,U0+1.2,z],{fl:'a',n:[1,0],j:'Jbed',t:'Nástěnné u postele (jantarová koule)'});
D('L3','strip',null,{fl:'a',pts:[[4.25,U0+2.3,1.15],[4.25,U0+2.3,3.35]],j:'Jbed',t:'LED nad lamelami za postelí'});
D('L3','ceil',[2.75,Uc,2.6],{fl:'a',j:'Jbed',t:'Šatna v ložnici · strop'});
D('L3','ceil',[2.25,Uc,4.95],{fl:'a',t:'Koupelna u ložnice · strop'});
D('L3','wall',[1.92,U0+1.6,6.37],{fl:'a',n:[0,-1],t:'Podsvícené zrcadlo'});
D('L3','ceil',[2.65,Uc,8.3],{fl:'a',t:'Pokoj 2.04 · strop'});
D('L3','ceil',[2.65,Uc,12.9],{fl:'a',t:'Šatna 2.09 · strop'});
D('L3','ceil',[5.05,Uc,16.2],{fl:'a',t:'Pokoj 2.08 · strop'});
for(const z of [9.6,11.5,13.4])D('L4','spot',[4.2,Uc,z],{fl:'a',t:'Bodovka v chodbě'});
D('L4','spot',[4.0,Uc,4.85],{fl:'a',t:'Bodovka na podestě'});D('L4','spot',[4.45,Uc,6.8],{fl:'a',t:'Bodovka na podestě'});
D('L4','ceil',[5.55,Uc,8.9],{fl:'a',t:'Prádelna · strop'});
D('L4','ceil',[5.45,Uc,10.6],{fl:'a',t:'WC 2.06 · strop'});
D('L4','ceil',[5.65,Uc,12.1],{fl:'a',t:'Koupelna 2.07 · strop'});
D('L4','wall',[4.91,U0+1.6,12.25],{fl:'a',n:[1,0],t:'Podsvícené zrcadlo'});
// N2
D('N2','strip',null,{fl:'a',pts:[[4.45,U0+.03,1.57],[6.2,U0+.03,1.57],[6.2,U0+.03,2.93],[4.45,U0+.03,2.93]],t:'LED pod plovoucí postelí'});
for(const x of [3.15,5.15])D('N2','step',[x,U0+.3,4.28],{fl:'a',n:[0,-1],t:'Orientační světlo u dveří v ložnici'});
for(const z of [5.6,9.7,13.5])D('N2','step',[3.65,U0+.3,z],{fl:'a',n:[1,0],t:'Orientační světlo v chodbě'});
for(const z of [7.95,12.1])D('N2','step',[4.74,U0+.3,z],{fl:'a',n:[-1,0],t:'Orientační světlo v chodbě'});
D('N2','step',[5.05,U0+.3,4.45],{fl:'a',n:[0,1],t:'Orientační světlo nahoře u schodů'});
D('N2','strip',null,{fl:'a',pts:[[.6,U0+.28,4.94],[.6,U0+.28,5.26]],t:'LED pod WC v koupelně u ložnice'});
D('N2','strip',null,{fl:'a',pts:[[5.37,U0+.39,11.6],[5.37,U0+.39,12.9]],t:'LED pod umyvadly 2.07'});
D('N2','strip',null,{fl:'a',pts:[[7.55,U0+.28,13.54],[7.55,U0+.28,13.86]],t:'LED pod WC 2.07'});
D('N2','strip',null,{fl:'a',pts:[[7.55,U0+.28,10.44],[7.55,U0+.28,10.76]],t:'LED pod WC 2.06'});
D('N2','strip',null,{fl:'a',pts:[[1.38,U0+.03,8.85],[1.38,U0+.03,10.8]],t:'Pod postelí v pokoji 2.04 (příprava)'});
D('N2','strip',null,{fl:'a',pts:[[6.0,U0+.03,16.93],[7.9,U0+.03,16.93]],t:'Pod postelí v pokoji 2.08 (příprava)'});
// attic controls
D('ctl','btn',[3.54,U0+1.2,4.28],{fl:'a',n:[0,-1],keys:[2],does:'strop · LED nad lamelami',t:'Ložnice u dveří'});
// by the bed on the oak slats, 12 cm in from the ends of the free-standing wall so the frame does not overhang it
for(const z of [1.27,3.23])D('ctl','btn',[4.29,U0+.85,z],{fl:'a',n:[1,0],keys:[2,2],does:'nástěnné světlo · Noc (vše vypnout) · žaluzie nahoru a dolů',t:'U postele: světlo, Noc (vše vypnout), žaluzie nahoru a dolů'});
D('ctl','btn',[4.145,U0+1.2,3.36],{fl:'a',n:[0,1],keys:[1],does:'šatna: strop',t:'Šatna v ložnici (čelo volně stojící stěny u průchodu)'});
D('ctl','btn',[1.49,U0+1.2,4.45],{fl:'a',n:[0,1],keys:[2],does:'koupelna: strop · zrcadlo',t:'Koupelna u ložnice'});
D('ctl','btn',[3.65,U0+1.2,6.0],{fl:'a',n:[1,0],keys:[2],does:'chodba · schodiště',t:'Nahoře u schodů: chodba, schodiště'});
D('ctl','btn',[3.65,U0+1.2,13.85],{fl:'a',n:[1,0],keys:[1],does:'chodba',t:'Chodba u pokoje 2.08 (druhý konec)'});
D('ctl','btn',[3.48,U0+1.2,6.64],{fl:'a',n:[-1,0],keys:[1],does:'pokoj: strop',t:'Pokoj 2.04'});
D('ctl','btn',[2.715,U0+1.2,14.13],{fl:'a',n:[0,-1],keys:[1],does:'šatna: strop',t:'Šatna 2.09'});
D('ctl','btn',[3.505,U0+1.2,14.28],{fl:'a',n:[0,1],keys:[2,1],does:'pokoj: strop · žaluzie nahoru a dolů',t:'Pokoj 2.08: strop, žaluzie nahoru a dolů'});
D('ctl','btn',[4.74,U0+1.2,9.41],{fl:'a',n:[-1,0],keys:[1],does:'prádelna: strop',t:'Prádelna (zvenku, uvnitř je u kliky skříň)'});
D('ctl','btn',[4.74,U0+1.2,10.04],{fl:'a',n:[-1,0],keys:[1],does:'WC: strop',t:'WC 2.06 (zvenku)'});
D('ctl','btn',[4.74,U0+1.2,13.09],{fl:'a',n:[-1,0],keys:[2],does:'koupelna: strop · zrcadlo',t:'Koupelna 2.07 (zvenku)'});
for(const [p,t] of [[[4.05,Uc,6.2],'podesta'],[[4.2,Uc,12.5],'chodba'],[[4.45,Uc,3.9],'ložnice u dveří'],[[2.05,Uc,5.7],'koupelna u ložnice'],[[6.15,Uc,13.5],'koupelna 2.07'],[[6.55,Uc,10.6],'WC 2.06']])
 D('ctl','pir',p,{fl:'a',t:'Čidlo pohybu · '+t});
// sockets, appliances
for(const z of [1.3,3.2])D('Z5','sock2',[4.29,U0+.35,z],{fl:'a',n:[1,0],t:'U postele'});
D('Z5','sock',[1.45,U0+.3,4.28],{fl:'a',n:[0,-1],t:'U dveří do koupelny'});
D('Z5','sock',[7.05,U0+.3,4.28],{fl:'a',n:[0,-1],t:'U lavice'});
D('Z5','sock',[4.15,U0+.3,.31],{fl:'a',n:[0,1],t:'Mezi balkonovými dveřmi'});
D('Z5','sock',[1.15,U0+1.1,6.382],{fl:'a',n:[0,-1],ip:true,t:'U umyvadla (IP44)'});
D('Z6','sock2',[1.9,U0+.3,6.56],{fl:'a',n:[0,1],t:'Pokoj 2.04 · u stolu'});
D('Z6','sock',[.31,U0+.3,8.75],{fl:'a',n:[1,0],t:'Pokoj 2.04 · u postele'});
D('Z6','sock',[3.48,U0+.3,8.2],{fl:'a',n:[-1,0],t:'Pokoj 2.04 · u dveří'});
D('Z6','sock',[1.95,U0+.3,11.64],{fl:'a',n:[0,1],t:'Šatna 2.09'});
for(const z of [15.15,17.05])D('Z6','sock',[7.99,U0+.3,z],{fl:'a',n:[-1,0],t:'Pokoj 2.08 · u postele'});
D('Z6','sock2',[6.2,U0+.3,18.19],{fl:'a',n:[0,-1],t:'Pokoj 2.08 · u stolu'});
D('Z6','sock',[.31,U0+.3,16.5],{fl:'a',n:[1,0],t:'Pokoj 2.08 · u křesla'});
D('Z7','sock',[3.65,U0+.3,12.5],{fl:'a',n:[1,0],t:'Chodba'});
D('Z7','sock',[4.74,U0+.3,9.6],{fl:'a',n:[-1,0],t:'Chodba'});
D('Z7','sock',[7.15,U0+1.05,7.39],{fl:'a',n:[0,1],t:'Prádelna (žehlička)'});
D('Z7','sock2',[5.2,U0+1.35,11.36],{fl:'a',n:[0,1],ip:true,t:'U umyvadel 2.07, nad předstěnou (IP44)'});
D('S5','appl',[6.07,U0+1.05,7.39],{fl:'a',n:[0,1],t:'Pračka'});
D('S6','appl',[5.45,U0+1.05,7.39],{fl:'a',n:[0,1],t:'Sušička'});
D('S7','appl',[3.47,U0+1.1,4.8],{fl:'a',n:[-1,0],t:'Žebřík v koupelně u ložnice'});
D('S7','appl',[4.92,U0+1.3,13.12],{fl:'a',n:[1,0],t:'Žebřík v koupelně 2.07'});
// Ž2 attic blinds and the roof-window spares, from above the ceiling (roof windows as in schema.js ROOFWIN.d13, +0.33 to the middle)
for(const x of [2.9,5.4])D('Ž2','motor',[x,5.55,-.33],{fl:'a',drop:[x,.05],t:'Žaluzie balkonových dveří ložnice'});
for(const x of [2.9,5.4])D('Ž2','motor',[x,5.55,18.83],{fl:'a',drop:[x,18.45],t:'Žaluzie okna v pokoji 2.08'});
for(const z of [4.84,7.55,10.35,12.2])D('Ž2','rez',[6.45,5.82,z+.33],{fl:'a',t:'Rezerva ke střešnímu oknu (otevírání, markýza)'});
for(const z of [4.96,7.58,10.23])D('Ž2','rez',[1.85,5.82,z+.33],{fl:'a',t:'Rezerva ke střešnímu oknu (otevírání, markýza)'});
D('T1','tech',[4.45,Uc+.12,5.6],{fl:'a',t:'Kazetový fancoil FC'});
D('T1','tech',[3.65,U0+1.4,10.85],{fl:'a',n:[1,0],t:'Zónový regulátor R2'});

// ---------------- plant room and outdoors
D('H2','tech',[1.92,.9,18.98],{fl:'t',drop:[1.92,18.1],t:'Venkovní jednotka TČ 400 V'});
D('H3','tech',[3.5,1.4,18.18],{fl:'t',n:[0,-1],t:'Záložní ohřev 9 kW, blokovaný HDO'});
D('H4','tech',[5.53,2.0,17.9],{fl:'t',t:'Rekuperační jednotka'});
D('H5','tech',[1.7,1.5,18.18],{fl:'t',n:[0,-1],t:'ESP32, cirkulační čerpadlo, teploměry'});
D('H6','tech',[5.325,1.1,18.11],{fl:'t',n:[0,-1],r:[[2.85,1.05,16.48],[2.85,.2,16.48],[2.85,.2,18.17],[5.37,.2,18.17],[5.37,1.0,18.17]],t:'Ovládací skříňka ponorného čerpadla studny nad tlakovou nádobou vpravo od výlevky (kabel z HR chráničkou v podlaze)'});
D('H5','ceil',[2.15,Y1,16.95],{fl:'t',t:'Světlo technické místnosti'});D('H5','ceil',[5.65,Y1,16.9],{fl:'t',t:'Světlo technické místnosti'});
D('H5','sock',[4.45,1.44,16.56],{fl:'t',n:[0,1],t:'Zásuvka u HR a SLP'});D('H5','sock',[7.99,1.0,17.3],{fl:'t',n:[-1,0],t:'Zásuvka u rekuperace'});
D('ctl','btn',[5.8,1.44,16.41],{fl:'t',n:[0,1],keys:[1],does:'světla technické místnosti',t:'Vypínač u dveří technické místnosti'});
for(const x of [1.15,3.15,5.15,7.15])for(const z of [13.0,15.0])D('V1','spot',[x,2.86,z],{fl:'o',t:'Bodovka v podhledu průjezdu'});
for(const [x,z] of [[-.45,11.95],[8.75,11.95],[-.45,16.05],[8.75,16.05]])D('V1','up',[x,-.1,z],{fl:'o',t:'Zemní světlo, nasvítí dřevo na nároží'});
// The first one stands at the bevel of the widened mouth by the wicket (8. 12. 2026), it lights the way from the wicket too.
for(const [x,z] of [[-6.14,-4.37],[-5.45,0],[-5.45,5],[-5.45,9.9]])D('V2','boll',[x,-.095,z],{fl:'o',t:'Sloupkové světlo 60 cm u příjezdovky'});
// The standard terrace in E-03 and the model. x is measured from the masonry on the driveway side.
const TERRACE={wall:8.5,depth:4.2,originalDepth:3.3,basinZ:4.60,basinWidth:.60,basinDepth:.45};
const edge=TERRACE.wall+TERRACE.depth;
D('V2','strip',null,{fl:'o',terrace:true,pts:[[edge-.045,.08,0],[edge-.045,.08,6.5]],t:'LED pod okrajem terasy'});
D('V2','strip',null,{fl:'o',terrace:true,pts:[[edge+.34,-.03,.9],[edge+.34,-.03,5.4]],t:'LED pod plovoucím schodem terasy'});
for(const x of [8.87,9.29])D('V2','strip',null,{fl:'o',pts:[[x,.03,12.25],[x,.03,15.75]],t:'LED pod hranou schodů do zahrady'});
D('V3','sock',[-.3,1.42,18.0],{fl:'t',n:[-1,0],drop:[.45,18.0],mode:'c',t:'Venkovní zásuvka na rohu u technické, na servisním panelu nad ventilem Z1 (IP44 s víčkem)'});
D('V3','sock',[8.56,.45,3.7],{fl:'o',n:[1,0],t:'Venkovní zásuvka na terase (IP44)'});
// Gate drive (8. 12. 2026): the gate of the fence proposal runs south, so the drive stands behind the guide pillar by the house corner; the
// laid cable ends at the north edge of the driveway and is extended in a duct under the entrance (g, about 5.5 m, before the setts).
D('V4','gate',[-.26,.25,-5.76],{fl:'o',g:[[-5.7,-5.76],[-.26,-5.76]],t:'Pohon posuvné brány u vodicího pilíře u rohu domu; natažený kabel prodloužit asi o 5,5 m chráničkou pod vjezdem (před dlažbou)'});
D('V5','tech',[8.2,1.0,18.76],{fl:'t',n:[0,1],drop:[7.75,18.1],mode:'c',far:[9.9,-.16,22.9],g:[[8.2,18.8],[8.2,19.2],[9.9,19.2],[9.9,22.9]],t:'Rozvaděč ČOV na štítu, kabel k ČOV v zemi'});
D('V6','tech',[-.25,.1,17.85],{fl:'t',n:[-1,0],drop:[.45,17.85],mode:'c',far:[-3.0,-.16,23.4],g:[[-.25,17.85],[-3.0,17.85],[-3.0,23.4]],t:'Čerpadlo retenční nádrže (kabel v zemi)'});
D('V7','ev',[1.05,1.3,15.88],{fl:'o',n:[0,-1],r:[[2.65,1.3,16.46],[2.65,1.3,16.15],[1.05,1.3,16.15],[1.05,1.3,15.88]],t:'Wallbox v průjezdu, zatím jen kabel 5×6'});
D('ctl','btn',[-7.02,1.13,-6.44],{fl:'o',t:'Tablo zvonku v pilíři se schránkou u branky (IP, PoE, Cat6 ve výkopu)'});
D('done','re',[-18.5,.6,-6.35],{fl:'o',t:'Elektroměrový pilíř v severním rohu u silnice (v návrhu plotu obezděný)'});

// New penetrations for the panel drawing P-01 (all trades), [z, x] like schema.js PEN.
const PEN=[
 {id:'E1',who:'ele',at:[18.0,4.6],d:.11,t:'elektro HR → podkroví, chránička Ø 110 v instalačním poli IP u štítu (silové kabely podkroví)'},
 {id:'E1',who:'ele',at:[18.0,4.76],d:.11,t:'elektro HR → podkroví, druhá chránička Ø 110 (Cat6 a rezerva)'},
 {id:'E2',who:'ele',at:[11.3,2.95],d:.11,t:'elektro předsíň → podlaha podkroví, chránička Ø 110 v pásu Z2 nad kabelovou šachtou'},{id:'E2',who:'ele',at:[11.3,3.11],d:.11,t:'elektro předsíň → podkroví, druhá chránička Ø 110 (rezerva)'}];

// Sleeves through the walls to the passage (not through the ceiling): E3, a row of 7× Ø 63 cast across the lower ring beam, centre +2.79
// between its top and bottom bars (Ø 110 would not fit between them), 88 mm apart so a stirrup fits between two. House wall D over the middle
// of the pantry window O4 (x 1.15–2.15, lightly loaded part of the ring beam, low shear in mid-span), plant-room wall E straight opposite (no
// opening under it). Never over the entrance D1: there the ring beam carries the passage ceiling and two R3 posts. z: masonry + EPS 200.
const E3X=Array.from({length:7},(_,i)=>1.65+(i-3)*.088);
const WALLPEN=[
 {id:'E3',wall:'D',xs:E3X,y:H.E3,d:.063,z:[11.6,12.1],t:'dům: věnec nad oknem komory O4, do komory nad podhled'},
 {id:'E3',wall:'E',xs:E3X,y:H.E3,d:.063,z:[15.9,16.4],t:'technická místnost: věnec naproti, ke žlabu pod stropem'}];

// ---------------- routing
const byId=id=>CIRCUITS.find(c=>c.id===id);
const catOf=d=>d.c==='ctl'?'ctl':d.c==='done'?'done':(byId(d.c)||{}).cat||'tech';
const floorOf=d=>d.fl||'g';
const modeOf=d=>{if(d.mode)return d.mode;const c=catOf(d);if(floorOf(d)==='o')return d.k==='spot'?'c':'g';
 const m=c==='light'||c==='blind'||(c==='tech'&&floorOf(d)!=='t')||d.k==='rez'?'c':floorOf(d)==='t'?'c':'f';
 // ground floor "from above" in a room with the dropped ceiling 2.40 means its void, not a hole through the panel
 if(m==='c'&&floorOf(d)==='g'){const p=d.p||d.pts[0];if(inPodhled(p[0],p[2]))return 'p';}
 return m;};
const anchor=d=>d.p||d.pts[0];
// Nearest point on the trunks of a floor and mode (plan distance), with the segment direction.
function nearest(fl,mode,q){let best=null;
 for(const t of TRUNKS)if(t.fl===fl&&t.mode===mode)for(let i=1;i<t.pts.length;i++){const a=t.pts[i-1],b=t.pts[i],ax=a[0],az=t.ground?a[1]:a[2],bx=b[0],bz=t.ground?b[1]:b[2];
  const dx=bx-ax,dz=bz-az,L2=dx*dx+dz*dz||1,s=Math.max(0,Math.min(1,((q[0]-ax)*dx+(q[1]-az)*dz)/L2)),px=ax+s*dx,pz=az+s*dz,dd=Math.hypot(q[0]-px,q[1]-pz);
  if(!best||dd<best.d)best={d:dd,p:[px,pz],alongX:Math.abs(dx)>Math.abs(dz),y:t.ground?null:a[1]};}
 return best;}
// L-shaped path in plan from a to b: first along the given axis, then the other one.
const ell=(a,b,alongX)=>alongX?[a,[b[0],a[1]],b]:[a,[a[0],b[1]],b];
const dedupe=p=>p.filter((q,i)=>i===0||Math.hypot(...q.map((v,k)=>v-p[i-1][k]))>1e-6);
// 3D route of a device (array of [x,y,z]); outdoor ground routes come back as {ground:[[x,z]...], up:[[x,y,z]...]}.
function route(d){if(d.r)return {pts:d.r};const fl=floorOf(d),mode=modeOf(d),p=anchor(d),target=d.drop||[p[0],p[2]];
 let start,y,alongX;
 if(d.j){const J=JUNCTIONS.find(j=>j.id===d.j);start=[J.p[0],J.p[2]];y=J.p[1];alongX=true;}
 else{const n=nearest(fl,mode,target);if(!n)return null;start=n.p;y=n.y;alongX=n.alongX;}
 const plan=dedupe([...ell(start,(d.via||[])[0]||target,alongX),...(d.via||[]).slice(1),...(d.via?[target]:[])]);
 if(mode==='g')return {ground:dedupe([...plan,[p[0],p[2]]]),up:[[p[0],p[1]>.3?.05:p[1],p[2]],[p[0],p[1],p[2]]]};
 const pts=plan.map(([x,z])=>[x,y,z]);pts.push([target[0],p[1],target[1]]);if(d.drop)pts.push([p[0],p[1],p[2]]);return {pts:dedupe(pts)};}
// Junction feeds: trunk → junction.
function junctionRoute(J){const n=nearest(J.fl,J.mode,[J.p[0],J.p[2]]);const plan=ell(n.p,[J.p[0],J.p[2]],n.alongX);return dedupe([...plan.map(([x,z])=>[x,n.y,z]),J.p]);}
// Links from HR to the floors (cable bundles drawn black): g through E3 across the passage and over the pantry ceiling to the cable shaft
// behind the seat niche, a up E1. Their last point is where the floor's cables leave the bundle (cable lengths add the rest per device).
const LINKS={
 g:[[2.75,2.15,16.5],[2.75,H.tC,16.58],[1.65,H.tC,16.58],[1.65,H.E3,16.4],[1.65,H.E3,11.6],[1.65,H.hub,11.3],[2.81,H.hub,11.3]],
 a:[[2.75,2.15,16.5],[2.75,H.tC,16.58],[4.68,H.tC,16.58],[4.68,H.tC,18.0],[4.68,H.aF,18.0]]};
const hex=h=>h.match(/\w\w/g).map(v=>parseInt(v,16)/255);
window.Elektro={H,TERRACE,CAT,BOARDS,CIRCUITS,TRUNKS,DONE,JUNCTIONS,DEVICES,PODLED,PEN,WALLPEN,LINKS,circuit:byId,catOf,floorOf,modeOf,route,junctionRoute,color:d=>CAT[catOf(d)].c,rgb:k=>hex(CAT[k].c),hex};
})();
