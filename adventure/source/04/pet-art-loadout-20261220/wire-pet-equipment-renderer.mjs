// Local-only build delta. This file contains no baked player bundle, model or atlas.
import {createHash} from 'node:crypto';
export const originalRendererSHA256='fac5f3e81f3c43d1ef8c5c18945e6a0b3fd2896bddff8d00c7e712b9e65048db';
export const petRendererURL='/ai21-render/player-pet-loadout.mjs';
export const rigArtURL='/adventure/starter-gear/rig-art.mjs';
export const dataURL='/adventure/starter-gear/starter-gear.mjs';
const once=(s,a,b)=>{
  const i=s.indexOf(a);
  if(i<0||i!==s.lastIndexOf(a))throw Error('exact pet equipment build anchor unavailable');
  return s.slice(0,i)+b+s.slice(i+a.length);
};
/** Supply only the source bytes of the validated original (non-transpiled) artifact.
 * The caller serves the derived module separately at petRendererURL in a local
 * single-player candidate, never under the default URL or as a tracked artifact. */
export function wirePetEquipmentRenderer(source){
  const raw=typeof source==='string'?Buffer.from(source,'utf8'):Buffer.from(source);
  if(createHash('sha256').update(raw).digest('hex')!==originalRendererSHA256)
    throw Error('unexpected frozen renderer digest');
  let s=raw.toString('utf8');
  s=once(s,'if(await vx(t),!s())return null;let r=i.width',
           'if(await vx(t),!s())return null;const __petOwner={};let __petFit=null;let r=i.width');
  s=once(s,'d=()=>{m=!0};i.addEventListener("webglcontextlost",d)',
           'd=()=>{m=!0;__petForget(i,__petOwner)};i.addEventListener("webglcontextlost",d)');
  s=once(s,'a.debug.onShaderError=()=>{m=!0};let T=Yu({heroOnly:!0,animal(_){let E=Wu(_);return E.dress([]),E}});',
           'a.debug.onShaderError=()=>{m=!0;__petForget(i,__petOwner)};let T=Yu({heroOnly:!0,animal(_){const E=Wu(_);E.dress([]);__petFit=__petMount(E,_,__petGear(_,__petContext),__petContext);return E}});');
  s=once(s,'reset(){T.reset()},draw(_,{scroll:E','reset(){__petForget(i,__petOwner);T.reset()},draw(_,{scroll:E');
  s=once(s,'a.render(l,c),!m},close:',
           'a.render(l,c),!m&&(__petMark(i,__petOwner,t,__petFit),!0)},close:');
  s=once(s,'if(v=!0,i.removeEventListener("webglcontextlost",d),g){',
           'if(v=!0,__petForget(i,__petOwner),__petFit?.dispose(),__petFit=null,i.removeEventListener("webglcontextlost",d),g){');
  const header=`import {mountPetLoadoutArt as __petMount} from "${rigArtURL}";
import {getAdventureStartingGear as __petGear} from "${dataURL}";
const __petContext=Object.freeze({mode:"story",transport:"local",ranked:false,seat:0});
const __petOwners=new WeakMap();
function __petForget(canvas,owner) {
  if(__petOwners.get(canvas)!==owner)return;
  __petOwners.delete(canvas);
  delete canvas.dataset.petLoadoutRole;delete canvas.dataset.petLoadoutMeshes;delete canvas.dataset.petLoadoutTriangles;
}
function __petMark(canvas,owner,role,fit) {
  if(!fit||!canvas.dataset||__petOwners.get(canvas)===owner)return;
  __petOwners.set(canvas,owner);canvas.dataset.petLoadoutRole=String(role);
  canvas.dataset.petLoadoutMeshes=String(fit.drawCalls);canvas.dataset.petLoadoutTriangles=String(fit.triangles);
}
`;
  return header+s;
}
/** Optional: decorate only explicit v2 workbench; five other roles still load
 * the original, byte-identical player.mjs and need no art imports at all. */
export function wirePetEquipmentWorkbench(source) {
 const anchor='import(artModule).then(c=>c.createOriginalPlayerLayer';
 return once(source,anchor,
   'import((id===0||id===3||id===4)&&artModule==="/ai21-render/player.mjs"?"'+petRendererURL+'":artModule).then(c=>c.createOriginalPlayerLayer');
}
