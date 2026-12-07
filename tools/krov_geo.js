// Vypíše geometrii krovu z krov.html jako JSON pro tools/krov_statika.py.
// Spouští přímo kód stránky (vstupy P, derive, layout), takže výpočet sedí s tím, co stránka kreslí.
const fs = require('fs'), path = require('path'), vm = require('vm');
const html = fs.readFileSync(path.join(__dirname, '..', 'krov.html'), 'utf8');
const a = html.indexOf("const NS='http"), b = html.indexOf('// ---------- 3D model ----------');
if (a < 0 || b < 0) throw new Error('krov.html: nenašel jsem začátek nebo konec výpočetní části skriptu');
const code = html.slice(a, b) + '\n;({P, layout, supports, r2Geo})';
const K = vm.runInNewContext(code, {Math, Map, Object, Array, String, Number, Infinity, JSON});
const L = K.layout();
console.log(JSON.stringify({
  P: K.P, D: L.D,
  pairs: L.pairs.map(p => ({n: p.n, s: p.s, kind: p.kind, kl: p.kl})),
  cols: L.cols.map(c => ({id: c.id, s: c.s, door: !!c.door})),
  supports: K.supports(L), r2: K.r2Geo()
}));
