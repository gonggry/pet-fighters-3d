import assert from "node:assert/strict";
import {createHash} from "node:crypto";

const SHARED="/ai21-render/player-pet-shared.mjs",BASE_RIG="/adventure/starter-gear/rig-art.mjs";
export const resilientRenderer="/ai21-render/player-pet-resilient.mjs";
export const resilientRig="/adventure/starter-gear/rig-art-resilient.mjs";
const SHA={
  [SHARED]:"8a2170b19315cb6fdd0b87d859b1c18d3ac92d3d56fb97b8f0b5b95325a49959",
  [BASE_RIG]:"bca36a9ecaa0ee280b566ffe31426748242647074de61f5eae15ab3044d60c8c"
};
const stable=(s,path)=>assert.equal(createHash("sha256").update(s).digest("hex"),SHA[path],path);
export function once(s,from,to){
  const a=s.indexOf(from);
  assert(a>=0&&a===s.lastIndexOf(from),"Optional art anchor moved: "+from);
  return s.slice(0,a)+to+s.slice(a+from.length);
}
export function wireOptionalWorkbench(s){
  return once(s,JSON.stringify(SHARED),JSON.stringify(resilientRenderer));
}
export function wireOptionalRenderer(s){
  stable(s,SHARED);
  s=once(s,JSON.stringify(BASE_RIG),JSON.stringify(resilientRig));
  return once(s,'__petFit=__petApi&&_===t?__petApi.mount(E,_,__petApi.read(_,__petContext),__petContext):null;',
    '__petFit=null;if(__petApi&&_===t){try{__petFit=__petApi.mount(E,_,__petApi.read(_,__petContext),__petContext);}catch{}}');
}
export function wireOptionalRig(s){
  stable(s,BASE_RIG);
  // Three detaches via Object3D.remove before dispatching a listener. If that
  // listener (or an optional geometry disposal listener) throws, continue
  // cleaning ONLY the meshes/geometries/material owned by this loadout.
  s=once(s,'  const close=()=>{if(closed)return;closed=true;\n'+
      '    for(const [anchor,mesh] of built){anchor.remove(mesh);mesh.geometry.dispose();}\n'+
      '    material.dispose();',
    '  const discard=fn=>{try{fn();}catch{}};\n'+
      '  const close=()=>{if(closed)return;closed=true;\n'+
      '    for(const [anchor,mesh] of built){discard(()=>anchor.remove(mesh));discard(()=>mesh.geometry.dispose());}\n'+
      '    discard(()=>material.dispose());');
  s=once(s,"      const g=new body.geometry.constructor(), Attr=body.geometry.getAttribute('position').constructor;\n      try {",
           "      const g=new body.geometry.constructor();\n      try {\n        const Attr=body.geometry.getAttribute('position').constructor;");
  return once(s,'}catch(e){g.dispose();throw e;}','}catch(e){discard(()=>g.dispose());throw e;}');
}
