// First course piece by piece, shared by zalozeni-zdiva.html (drawing) and rohy-zdiva.html (setting out the corners).
// As built on the measured slab 8 300 × 11 900: the gables run x 0–8 300, the long walls s 300–11 600 between them.
window.PRVNI_RADA=[
 {id:'A',name:'Přední štít u FIX',axis:'x',start:0,pieces:[...Array(4).fill(['full',590]),['cut',320],...Array(5).fill(['full',590]),['void',2170,'FIX'],['zb',500]],orientation:'h',y:1930},
 {id:'B',name:'Pravá boční stěna / HS',axis:'s',start:300,pieces:[['void',3170,'HS'],['cut',460],...Array(13).fill(['full',590])],orientation:'v',x:955,y:800},
 {id:'C',name:'Levá boční stěna',axis:'s',start:300,pieces:[...Array(9).fill(['full',590]),['cut',90],...Array(10).fill(['full',590])],orientation:'v',x:155,y:800},
 {id:'D',name:'Zadní hrana hlavní části',axis:'x',start:0,pieces:[...Array(2).fill(['full',590]),['cut',380],...Array(3).fill(['full',590]),['void',1840,'D1'],...Array(2).fill(['full',590]),['cut',180],...Array(3).fill(['full',590])],orientation:'h',y:770},
 {id:'E',name:'Technická část k průjezdu',axis:'x',start:0,pieces:[...Array(4).fill(['full',590]),['cut',30],...Array(6).fill(['full',590]),['void',1040,'D2'],['full',590],['full',590],['cut',150]],orientation:'h',y:320},
 {id:'F',name:'Zadní stěna technické části',axis:'x',start:0,pieces:[...Array(7).fill(['full',590]),['cut',40],...Array(7).fill(['full',590])],orientation:'h',y:110},
 {id:'G',name:'Levý bok technické části',axis:'s',start:16400,pieces:[['full',590],['cut',30],['full',590],['full',590]],orientation:'v',x:155,y:140},
 {id:'H',name:'Pravý bok technické části',axis:'s',start:16400,pieces:[['full',590],['cut',30],['full',590],['full',590]],orientation:'v',x:955,y:140}
];
