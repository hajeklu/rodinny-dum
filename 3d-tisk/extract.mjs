// Runs the build() of rodinny-dum/index.html headless (no WebGL, stubbed DOM) and dumps every part
// (name, group, vertices, faces) after the as-built mapping and the mirror, exactly as the 3D model has them.
import fs from 'node:fs';
import vm from 'node:vm';

const [,, htmlPath, outPath, optsJson = '{}'] = process.argv;
const html = fs.readFileSync(htmlPath, 'utf8');
const opts = JSON.parse(optsJson);

// Default control state from the HTML inputs.
const inputs = {};
for (const m of html.matchAll(/<input([^>]*)>/g)) {
  const a = m[1], id = /id="([^"]+)"/.exec(a)?.[1];
  if (!id) continue;
  inputs[id] = { checked: /\schecked(\s|$|>)/.test(a + ' '), value: /value="([^"]*)"/.exec(a)?.[1] ?? '', disabled: /\sdisabled/.test(a) };
}
Object.assign(inputs, opts.inputs || {});

// Universal stub: any property is another stub, calling it returns a stub, it coerces to 0 / '' and iterates as empty.
function stubWithBag() { const f = function () {}; f.__props = {}; return new Proxy(f, {
  get(t, k) {
    if (k === Symbol.toPrimitive) return h => (h === 'number' ? 0 : '');
    if (k === Symbol.iterator) return function* () {};
    if (k === 'length') return 0;
    if (k === 'then') return undefined;
    if (k === '__props') return t.__props;
    if (!(k in t.__props)) t.__props[k] = stubWithBag();
    return t.__props[k];
  },
  set(t, k, v) { t.__props[k] = v; return true; },
  apply() { return stubWithBag(); },
  construct() { return stubWithBag(); },
}); }

const elements = {};
function element(id) {
  if (elements[id]) return elements[id];
  const base = stubWithBag();
  const st = inputs[id] || { checked: false, value: '', disabled: false };
  base.__props.checked = st.checked;
  base.__props.value = st.value;
  base.__props.disabled = st.disabled;
  base.__props.getContext = () => null;
  base.__props.getBoundingClientRect = () => ({ width: 1200, height: 800, left: 0, top: 0, right: 1200, bottom: 800 });
  base.__props.querySelectorAll = () => [];
  base.__props.querySelector = () => null;
  elements[id] = base;
  return base;
}

const document = stubWithBag();
document.__props.getElementById = id => element(id);
document.__props.createElement = () => stubWithBag();
document.__props.createElementNS = () => stubWithBag();
document.__props.querySelectorAll = () => [];
document.__props.querySelector = () => null;

const ctx = {
  console, Math, JSON, Date, Array, Object, Set, Map, Float32Array, Uint8Array, Uint16Array, Uint32Array, Int32Array, Number, String, Boolean, RegExp, Error, Symbol, Promise, Proxy, Reflect, Infinity, NaN, isFinite, parseFloat, parseInt,
  document,
  devicePixelRatio: 1,
  innerWidth: 1200, innerHeight: 800,
  location: { hash: '', search: '', href: 'http://localhost/' },
  navigator: { userAgent: 'node' },
  localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
  sessionStorage: { getItem: () => null, setItem() {}, removeItem() {} },
  requestAnimationFrame: () => 0, cancelAnimationFrame() {},
  setTimeout: () => 0, clearTimeout() {}, setInterval: () => 0, clearInterval() {},
  addEventListener() {}, removeEventListener() {},
  matchMedia: () => ({ matches: false, addEventListener() {}, addListener() {} }),
  getComputedStyle: () => stubWithBag(),
  ResizeObserver: class { observe() {} disconnect() {} },
  IntersectionObserver: class { observe() {} disconnect() {} },
  performance: { now: () => 0 },
  fetch: () => new Promise(() => {}),
  URLSearchParams,
};
ctx.window = ctx;
ctx.self = ctx;
ctx.globalThis = ctx;
vm.createContext(ctx);

// elektro.js is loaded before the model script.
const dir = htmlPath.replace(/[^/]+$/, '');
vm.runInContext(fs.readFileSync(dir + 'elektro.js', 'utf8'), ctx, { filename: 'elektro.js' });

const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]);
let main = scripts[scripts.length - 1];
// Expose the build state to the dump step (top-level let/const are not properties of the global object).
main += `\n;globalThis.__dump=()=>parts.map(p=>({name:p.name,group:p.group,vertices:p.vertices,faces:p.faces}));
globalThis.__set=(o)=>{for(const k in o){eval(k+'=o[k]');}};
globalThis.__build=()=>build();
globalThis.__consts=()=>({FLOOR,KNEE,EAVE,RIDGE,roofOver,AB});`;
vm.runInContext(main, ctx, { filename: 'index-main.js' });

if (opts.vars) { ctx.__set(opts.vars); ctx.__build(); }
const parts = ctx.__dump();
fs.writeFileSync(outPath, JSON.stringify({ consts: ctx.__consts(), parts }));
const groups = {};
for (const p of parts) { const k = p.group + ' :: ' + p.name.replace(/_\d+(_\d+)*$/, '_#'); groups[k] = (groups[k] || 0) + 1; }
console.log('parts', parts.length);
for (const [k, n] of Object.entries(groups).sort()) console.log(String(n).padStart(5), k);
