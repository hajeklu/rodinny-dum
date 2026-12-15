// Offline bundle for the whole-house view. Run from the repository root with
// three@0.187.0 and esbuild@0.25.5 installed locally (no build needed to view).
import {build} from 'esbuild';
import {readFileSync} from 'node:fs';
const modules=['objects/Sky','postprocessing/EffectComposer','postprocessing/RenderPass',
  'postprocessing/GTAOPass','postprocessing/OutputPass','geometries/RoundedBoxGeometry','controls/OrbitControls'];
const inputs=modules.map(path=>'export { '+path.split('/')[1]+' } from "three/addons/'+path+'.js";');
const source=['export * as THREE from "three";',...inputs].join('\n');
await build({stdin:{contents:source,resolveDir:process.cwd()},bundle:true,format:'iife',
  globalName:'DumLib',minify:true,legalComments:'inline',outfile:'vendor/dum-three.min.js',
  banner:{js:'/* Three.js r187 and addons, built with tools/vizualizace-vendor.mjs\n'+readFileSync('node_modules/three/LICENSE','utf8')+'*/'}});
