// Reads the measurements saved by rohy-zdiva.html from the house spreadsheet and works out the slab: node tools/miry.js
// The access key comes from soukrome/klic.txt (ignored by git) and is never printed. --json prints the raw data.
const fs=require('fs'),path=require('path'),os=require('os'),R=require('../rohy-vypocet.js');
const api=process.env.DUM_API||/const API='([^']+)'/.exec(fs.readFileSync(path.join(__dirname,'../navstevy.js'),'utf8'))[1];
const file=[path.join(__dirname,'../soukrome/klic.txt'),path.join(os.homedir(),'Homie/rodinny-dum/soukrome/klic.txt')].find(f=>fs.existsSync(f));
const key=process.env.DUM_KLIC||(file?fs.readFileSync(file,'utf8').trim():'');
const fail=t=>{console.error(t);process.exit(1)},mm=v=>String(Math.round(v)).padStart(6);
(async()=>{
 if(!key)fail('Chybí soukrome/klic.txt.');
 const r=await (await fetch(api,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify({action:'miry',key})})).json();
 if(!r.ok)fail({action:'Úložiště měr ještě není nasazené v Apps Scriptu.',key:'Klíč v soukrome/klic.txt neplatí.'}[r.error]||'Chyba: '+r.error);
 if(!r.data)return console.log('Na webu zatím nejsou žádné míry.');
 if(process.argv.includes('--json'))return console.log(JSON.stringify(r,null,1));
 const d=r.data,o=d.over?d.xps:0,N={W:8300+2*o,L:12030+2*o,P:4400-2*o,T:2600+2*o},s=R.shape(d.slab,N),c=R.crossCheck(d.slab,N);
 console.log(`Uloženo ${r.at}, verze ${r.rev}. Měřeno ${d.over?'přes XPS '+d.xps+' mm':'na beton'}. Úhlopříčky ${d.diag?'potvrzené':'zatím bez potvrzení, která je která'}.`);
 for(const m of R.MEAS)console.log(`${m.a+1}–${m.b+1} ${d.slab[m.id]?mm(d.slab[m.id]):'     –'}   ${d.slab[m.id]?c[m.id].ok?'':'NESEDÍ, z ostatních vychází'+mm(c[m.id].pred):'dopočet'+mm(s.dist(m.id))+' ± '+Math.round(2*s.sd(m.id))}`);
 const p=R.place(R.inset(s.pts,o),{W:d.W,L:d.L,T:d.T},{x:d.ax,s:d.as}),f=p.fits,over=-Math.min(0,...p.gaps.flatMap(g=>[g.side,g.end]));
 console.log(`Vejde se na beton: šířka${mm(f.W)}, dům${mm(f.L)}, průjezd${mm(f.P)}, technická${mm(f.T)}`);
 console.log(`Zvolené zdivo: ${d.W} × ${d.L}, technická ${d.T}, průjezd ${p.dims.P}, největší přesah ${Math.round(over)} mm`);
 const laid=Object.keys(d.laid);if(laid.length)console.log('Položené rohy: '+R.MEAS.filter(m=>d.laid[m.id]).map(m=>`${m.a+1}–${m.b+1}: ${d.laid[m.id]}`).join(', '));
})().catch(e=>fail('Nepodařilo se načíst: '+e.message));
